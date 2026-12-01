import { createApi } from './api';
import { createCache, Store } from './cache';
import { config } from './config';
import { createEarlyPositions } from './early-positions';
import { Context, Screen, Key, Theme } from './context';
import { setClass, el, slide, detach } from './dom';
import { homeScreen } from './home-screen';
import { signInScreen } from './signin-screen';
import { detailsScreen } from './details-screen';
import { playbackScreen } from './playback-screen';
import { Startup, playStartup, cleanStartup } from './startup';
import { createQueue } from './images';
import { Clock } from './player';
import { Cancelable, createNetwork, Request } from './network';
import { playScenario } from './scenario';
import { startTraces, measureKey, trace } from './traces';
import { Account, Callback } from './types';
import { chooseLanguage, T } from './texts';
import { accountScreen } from './account-screen';

declare var tizen: any;
var KEYS: { [k: number]: Key } = {
    37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 10009: 'back', 27: 'back', 8: 'back',
    415: 'playback', 19: 'pause', 10252: 'playpause', 413: 'stop', 417: 'forward', 412: 'rewind'
};
const STALE = 120000;
var MEDIA_KEYS = ['MediaPlay', 'MediaPause', 'MediaPlayPause', 'MediaStop', 'MediaFastForward', 'MediaRewind'];
function wait(f: () => void, ms: number) { setTimeout(f, ms); }
var clock: Clock = {
    now: function () { return Date.now(); },
    wait: function (f, ms) { return setTimeout(f, ms); },
    cancel: function (id) { clearTimeout(id); }
};
function store(): Store | null { try { return window.localStorage; } catch (e) { return null; } }

function language(code: string): string { return document.documentElement.lang = chooseLanguage(code); }

export function start(): void {
    startTraces(config.traces);
    trace('startup', config.version + ' ' + config.mode);
    var m = store(), cache = createCache(m, config.mode === 'test' ? 'dormer.test.' : 'dormer.');
    var earlyPositions = createEarlyPositions(cache, function () { return Date.now(); });
    var httpRequest = createNetwork(function () { return new XMLHttpRequest(); }, wait);
    var images = createQueue(function () { return new Image(); }, wait, 6, 12000, 3);
    var scene = document.getElementById('scene')!, veil = el('veil', scene), facts = el('message', document.body);
    cache.write('language', language(cache.read<string>('language') || config.language || navigator.language || 'en'));
    var screenStack: Screen[] = [], version = 0, freshAt = Date.now(), messageTimer = 0, positions: { [id: string]: number } = {}, deleted: { [id: string]: boolean } = {};
    var startup: Startup | null = null;
    var quit = 0, returnedAt = 0, cacheA = 0, held = 0, heldAt = 0;

    function top(): Screen | undefined { return screenStack[screenStack.length - 1]; }
    function topName(): string {
        var s = top();
        return s ? s.name : '';
    }
    function message(t: string) {
        facts.textContent = t;
        setClass(facts, 'on', true);
        if (messageTimer) clearTimeout(messageTimer);
        messageTimer = setTimeout(function () { setClass(facts, 'on', false); }, 4000);
        trace('message', t);
    }
    /** Hidden screen: already painted, out of sight, it comes back without being redrawn. Under the video it really disappears. */
    function conceal(e: Screen, video: boolean) {
        if (video) e.el.style.display = 'none';
        else slide(e.el, 0, -2000);
        if (e.backdrop) slide(e.backdrop, 0, -2000);
    }
    function show(e: Screen) {
        var d = Date.now();
        e.el.style.display = 'block';
        slide(e.el, 0, 0);
        if (e.backdrop) {
            setClass(e.backdrop, 'undervideo', false);
            slide(e.backdrop, 0, 0);
        }
        slide(veil, 0, e.veil ? 0 : -2000);
        if (e.show) e.show();
        trace('screen', e.name + ' ' + (Date.now() - d) + 'ms');
    }
    function open(e: Screen) {
        var s = top();
        if (s) {
            conceal(s, e.name === 'playback');
            if (s.hide) s.hide();
        }
        screenStack.push(e);
        /* No background image stays decoded while a video plays. */
        if (e.name === 'playback') screenStack.forEach(function (x) { if (x.backdrop) setClass(x.backdrop, 'undervideo', true); });
        /* From one similar title to the next: at most three decoded images and twelve screens. */
        screenStack.forEach(function (x, k) { if (x.backdrop && k < screenStack.length - 3) setClass(x.backdrop, 'undervideo', true); });
        if (screenStack.length > 12) unmount(screenStack.splice(1, 1)[0]);
        if (e.backdrop) scene.insertBefore(e.backdrop, veil);
        scene.appendChild(e.el);
        show(e);
    }
    function unmount(e: Screen) {
        if (e.destroy) e.destroy();
        detach(e.el);
    }
    function drop() {
        var e = screenStack.pop();
        if (!e) return;
        conceal(e, e.name === 'playback');
        /* Playback stops at once; an ordinary screen is torn down once the next one is displayed. */
        if (e.name === 'playback') unmount(e);
        else {
            if (e.hide) e.hide();
            setTimeout(function () { unmount(e!); }, 250);
        }
    }
    function close() {
        if (screenStack.length < 2) return;
        drop();
        returnedAt = Date.now();
        /* Titles also come and go from elsewhere: lists older than that are asked again when coming back to them. */
        if (returnedAt - freshAt > STALE) {
            freshAt = returnedAt;
            version++;
        }
        show(top()!);
    }
    /** Server data changed: the visible screen refreshes, the others will when they come back. */
    function changed() {
        version++;
        freshAt = Date.now();
        var s = top();
        if (s && s.show) s.show();
    }
    function exit() { try { tizen.application.getCurrentApplication().exit(); } catch (e) { /* not on a TV */ } }
    function animate(text: string) {
        if (startup) startup.finish();
        if (text) startup = playStartup(text, function () { startup = null; });
    }
    function onKey(t: Key): void {
        /* Any key skips the animation and does nothing else. */
        if (startup) return startup.finish();
        measureKey(t + ' ' + topName());
        var e = top();
        if (!e) return;
        if (e.onKey(t)) {
            if (quit && facts.textContent === T.quit) setClass(facts, 'on', false);
            quit = 0;
            return;
        }
        if (t !== 'back') return;
        if (screenStack.length > 1) {
            close();
            return;
        }
        if (Date.now() - returnedAt < 800) return;
        if (Date.now() - quit < 4000) exit();
        else {
            quit = Date.now();
            message(T.quit);
        }
    }
    /** Traces the end of the first images' loading. */
    function watchImages() {
        var e = images.state();
        if (e.running || e.waiting) setTimeout(watchImages, 100);
        else trace('images_ready', '');
    }
    function clear() { while (screenStack.length) unmount(screenStack.pop()!); }
    /** Another user or server: nothing of the previous one may remain. */
    function switchUser(c: Account) {
        var who = c.server + '|' + c.user, before = cache.read<string>('who');
        if (before && before !== who) {
            cache.forget('home');
            earlyPositions.clear();
            positions = {};
            deleted = {};
        }
        cache.write('who', who);
    }
    var played = false;
    var endSession = function () { /* first connection */ };
    function theme(): Theme { return cache.read('theme') === 'classic' ? 'classic' : 'cinema'; }
    /** `settings`: come back to the Settings screen, on top of the rebuilt home. */
    function connect(c: Account, settings?: string) {
        endSession();
        clear();
        switchUser(c);
        var done = false, checked = false;
        endSession = function () { done = true; };
        /** Session refused along the way: confirmed with the server before asking to sign in again. */
        function checking<V>(d: Request, cb: Callback<V>): Cancelable {
            return httpRequest<V>(d, function (e, v) {
                cb(e, v);
                if (e !== 'http 401' || d.method || checked || done || topName() === 'playback') return;
                checked = true;
                cx.api.self(function (e2) {
                    checked = false;
                    if (e2 === 'http 401' && !done && topName() !== 'playback') refused(e2);
                });
            });
        }
        var cx: Context = {
            api: createApi(checking, c, config.version, config.mode !== 'readonly'),
            account: c,
            appVersion: config.version,
            changeAccount: function () { askSignIn(c.server, true); },
            signOut: function () {
                cache.forget('account');
                askSignIn(c.server, false);
            },
            changeLanguage: function () {
                otherLanguage();
                connect(c, 'language');
            },
            theme: theme,
            changeTheme: function () {
                cache.write('theme', theme() === 'cinema' ? 'classic' : 'cinema');
                connect(c, 'theme');
                message(T.themeApplied);
            },
            animate: animate,
            cache: cache,
            images: images,
            open: open,
            close: close,
            message: message,
            version: function () { return version; },
            changed: changed,
            onLeave: function (i, ticks, duration) {
                positions[i.Id] = ticks;
                earlyPositions.note(i, ticks, duration);
                trace('position', ticks / 10000000 + 's / ' + Math.round(duration / 10000000) + 's');
            },
            forget: function (id) {
                delete positions[id];
                earlyPositions.forget(id);
            },
            saved: function (id, ticks) {
                if (positions[id] === ticks) delete positions[id];
                changed();
            },
            freshen: function (i, cached) {
                if (positions[i.Id] !== undefined) (i.UserData || (i.UserData = {})).PlaybackPositionTicks = positions[i.Id];
                else earlyPositions.complete(i, !cached);
                return i;
            },
            deleted: function (id) {
                deleted[id] = true;
                delete positions[id];
                earlyPositions.forget(id);
                version++;
            },
            present: function (id) { delete deleted[id]; },
            isDeleted: function (id) { return !!deleted[id]; },
            details: function (i, fromSeries) { open(detailsScreen(cx, i, fromSeries)); },
            read: function (i, ticks) { if (topName() !== 'playback') open(playbackScreen(cx, i, ticks, clock)); }
        };
        function ready() {
            trace('home_ready', '');
            watchImages();
            if (config.scenario && config.mode !== 'prod' && !played) {
                played = true;
                playScenario(config.scenario, onKey, topName, exit);
            }
        }
        function refused(e: string) {
            if (done) return;
            done = true;
            trace('refusal', e);
            cache.forget('account');
            askSignIn(c.server, false, T.sessionExpired);
        }
        setClass(document.documentElement, 'classic', theme() === 'classic');
        open(homeScreen(cx, ready, refused));
        if (settings) open(accountScreen(cx, settings));
    }
    function otherLanguage() {
        cache.write('language', language(document.documentElement.lang === 'fr' ? 'en' : 'fr'));
        cache.forget('home');
    }
    /** `cancelable`: the current account is kept until the new one is accepted. */
    function askSignIn(server: string, cancelable: boolean, notice?: string) {
        if (!cancelable) {
            endSession();
            clear();
        }
        open(signInScreen({ httpRequest: httpRequest, device: device, version: config.version, open: open, close: close, changeLanguage: function (address) {
            otherLanguage();
            askSignIn(address, cancelable, notice && T.sessionExpired);
        } }, server, function (c) {
            cache.write('account', c);
            connect(c);
        }, cancelable ? close : undefined, notice));
    }
    document.addEventListener('keydown', function (ev) {
        var t = KEYS[ev.keyCode];
        if (!t) return;
        ev.preventDefault();
        /* A key held down never confirms or quits several times. */
        var repeated = held === ev.keyCode && Date.now() - heldAt < 500;
        held = ev.keyCode;
        heldAt = Date.now();
        if (!repeated || t === 'up' || t === 'down' || t === 'left' || t === 'right') onKey(t);
    });
    document.addEventListener('keyup', function () { held = 0; });
    document.addEventListener('visibilitychange', function () {
        var e = top();
        if (document.hidden) {
            cacheA = Date.now();
            if (startup) startup.finish();
            if (e && e.hide) e.hide();
        } else if (cacheA && Date.now() - cacheA > 300000) changed();
        else if (e && e.show) e.show();
        trace('visible', String(!document.hidden));
    });
    MEDIA_KEYS.forEach(function (k) {
        try { tizen.tvinputdevice.registerKey(k); } catch (e) { /* not on a TV, or key missing on this TV */ }
    });
    var device = cache.read<string>('device') || 'dormer-' + Date.now().toString(36);
    cache.write('device', device);
    var c: Account | null;
    if (config.mode === 'test' && config.account) {
        c = { server: config.server, token: config.account.token, user: config.account.user, device: 'dormer-test' };
    } else c = cache.read<Account>('account');
    if (c && (!c.server || !c.token || !c.user)) c = null;
    if (c) connect(c);
    else askSignIn(config.server, false);
    if (!config.scenario) animate(cleanStartup(cache.read('startup')));
}
