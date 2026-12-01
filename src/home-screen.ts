import { sanitize } from './api';
import { Context, Screen } from './context';
import { card, loadImage, buttonRow, cardRow } from './cards';
import { afterPaint, setClass, el, pos } from './dom';
import { details, duration, length, episodeName } from './format';
import { createRetry } from './retry';
import { createStack, Row } from './stack';
import { trace } from './traces';
import { Item } from './types';
import { libraryScreen } from './library-screen';
import { accountScreen } from './account-screen';
import { searchScreen } from './search-screen';
import { reason, T } from './texts';

interface Block { key: string; title: string; landscape: boolean; items: Item[]; sig?: string; }
var VISIBLES = ['movies', 'tvshows', 'homevideos', undefined];

export function homeScreen(cx: Context, ready: () => void, refused: (e: string) => void): Screen {
    var classic = cx.theme() === 'classic', root = el('screen home'), menu = createStack(pos(el('frame', root), 0, 0, 1920, 130), 130, false);
    var backdrop = el('hero'), backdropEl = el('hero-i', backdrop), heads = el('hero-t', root), titleEl = el('hero-n', heads), infoEl = el('hero-d', heads), overviewEl = el('hero-r', heads), remainingEl = el('hero-p', heads);
    var stack = createStack(pos(el('frame', root), 0, classic ? 130 : 556, 1920, classic ? 950 : 524), classic ? 950 : 524, false, aim, undefined, !classic), inMenu = true, targeted: Item | null = null, focusTimer = 0, backdropUrl = '', freeBackdrop: (() => void) | null = null, visible = true, inProgress = false, returned = 0, painted = false;
    el('hero-v', backdrop);
    var blocks: { [key: string]: Block } = {}, order: string[] = [], views: Item[] = [], viewsSig = '', rendered: { [key: string]: string } = {};
    var version = -1, turn = 0, waiting = true, missingRows = '', touched = false, notice = pos(el('notice', root), 80, 190, 1760), upcoming = false, retry = createRetry(load);

    function openView(v: Item) {
        var types = 'Movie,Series,Video';
        if (v.CollectionType === 'movies') types = 'Movie';
        else if (v.CollectionType === 'tvshows') types = 'Series';
        cx.open(libraryScreen(cx, v.Name, 'sort.' + v.Id, { parentId: v.Id, includeItemTypes: types, sortBy: 'SortName', sortOrder: 'Ascending' }));
    }
    function openFavorites() {
        cx.open(libraryScreen(cx, T.favorites, 'sort.favorites', {
            filters: 'IsFavorite', includeItemTypes: 'Movie,Series,Episode', sortBy: 'SortName', sortOrder: 'Ascending'
        }));
    }
    menu.put([buttonRow('menu', [
        { bare: !classic, text: T.search, act: function () { cx.open(searchScreen(cx)); } },
        { bare: !classic, text: T.favorites, act: openFavorites },
        { bare: !classic, text: T.account, act: function () { cx.open(accountScreen(cx)); } }
    ], classic ? 80 : 58, 40, classic ? 260 : 200, 130)]);
    function aimMenu(yes: boolean) {
        inMenu = yes;
        menu.activate(yes);
        stack.activate(!yes);
    }
    /** Selected title: its text at once, its image once the selection settles. */
    function aim() {
        if (classic) return;
        var r = stack && stack.rows()[stack.spot().r], c = stack && stack.spot().c, i: Item | null = null;
        if (r && r.key === 'views') i = views[c];
        else if (r && blocks[r.key]) i = blocks[r.key].items[c];
        if (i === targeted) return;
        targeted = i;
        setClass(heads, 'on', !!i);
        if (focusTimer) clearTimeout(focusTimer);
        if (!i) return showImage('');
        /* The selection on screen first, its text on the next frame: measured on the TV. */
        if (!painted) afterPaint(paintTitle);
        painted = true;
        focusTimer = setTimeout(chooseImage, 450);
    }
    function paintTitle() {
        var i = targeted;
        painted = false;
        if (!i) return;
        var u = i.UserData || {}, p = u.PlaybackPositionTicks || 0, name = i.Type === 'Episode' ? i.SeriesName || i.Name : i.Name, facts = details(i);
        titleEl.textContent = name;
        titleEl.className = 'hero-n' + (length(name) > 26 ? ' small' : length(name) > 17 ? ' medium' : '');
        infoEl.textContent = i.Type === 'Episode' ? episodeName(i) + (facts ? '   ' + facts : '') : facts;
        overviewEl.textContent = i.Overview || '';
        remainingEl.textContent = p && i.RunTimeTicks && i.RunTimeTicks > p ? T.timeLeft(duration(i.RunTimeTicks - p)) : '';
    }
    function chooseImage() {
        focusTimer = 0;
        if (!visible) return;
        var i = targeted;
        showImage(!i || cx.cache.read<boolean>('noBackdrop') ? '' : cx.api.backdrop(i, 1280, 720) || cx.api.landscape(i, 1280, 720));
    }
    function showImage(u: string) {
        if (u === backdropUrl) return;
        if (freeBackdrop) freeBackdrop();
        freeBackdrop = null;
        inProgress = false;
        backdropUrl = u;
        if (!u) {
            backdropEl.style.backgroundImage = '';
            return;
        }
        /* The old one stays until the new one arrives; never a gap. */
        inProgress = true;
        freeBackdrop = loadImage(cx, backdropEl, u, 3, function (ok) {
            inProgress = false;
            if (ok || backdropUrl !== u) return;
            backdropUrl = '';
            backdropEl.style.backgroundImage = '';
        });
    }
    function rows(): Row[] {
        var l: Row[] = [];
        if (waiting) return l;
        if (missingRows || !filled()) l.push(buttonRow('test', [{ text: T.tryAgain, act: rerun }], 80, classic ? 260 : 64, 400, 400));
        rest(l, true);
        if (views.length) {
            l.push({
                key: 'views', title: T.libraries, n: views.length, x: 80, y: 64, l: 400, h: 225, step: 422, visibles: 4, height: 360,
                render: function (e, k) { return card(cx, e, views[k], true, 400, 225, true); },
                act: function (k) { openView(views[k]); }
            });
        }
        rest(l, false);
        return l;
    }
    /** What is being watched first, then the libraries, then the latest additions. */
    function rest(l: Row[], inHeader: boolean) {
        for (var i = 0; i < order.length; i++) {
            if (inHeader !== (order[i] === 'resume' || order[i] === 'follow')) continue;
            var b = blocks[order[i]];
            if (b && b.items.length) l.push(cardRow(cx, b.key, b.title, b.items, b.landscape, 80, cx.details));
        }
    }
    function rerun() {
        retry.halt();
        missingRows = '';
        touched = false;
        waiting = true;
        state();
        load();
    }
    function filled(): boolean {
        for (var k in blocks) if (blocks[k].items.length) return true;
        return views.length > 0;
    }
    /** Empty screen: always say why. */
    function state() {
        if (filled() && !waiting) notice.textContent = '';
        else if (missingRows) notice.textContent = T.unreachable(cx.account.server, reason(missingRows)) + '\n' + T.autoRetry;
        else notice.textContent = waiting ? T.loading : T.noLibrary;
    }
    function signature(key: string): string {
        if (key === 'views') return viewsSig;
        return blocks[key] && blocks[key].sig || '';
    }
    function show() {
        var l = rows(), oldRows = rendered, newRows: { [c: string]: string } = {};
        for (var i = 0; i < l.length; i++) newRows[l[i].key] = signature(l[i].key);
        rendered = newRows;
        stack.put(l, function (key) { return oldRows[key] === newRows[key]; });
        aim();
        state();
        /* Never snatched away: only if nothing has been touched yet. */
        if (!l.length) aimMenu(true);
        else if (!touched) {
            /* A row arriving above would stay out of sight. */
            aimMenu(false);
            stack.choose(0, 0);
        }
        if (filled() && l.length && !upcoming) {
            upcoming = true;
            ready();
        }
    }
    function keep() {
        var l: { [c: string]: Block } = {};
        for (var k in blocks) l[k] = { key: k, title: blocks[k].title, landscape: blocks[k].landscape, items: blocks[k].items };
        cx.cache.write('home', { views: views, order: order, blocks: l });
    }
    function load() {
        var v0 = cx.version(), t = ++turn;
        cx.api.views(function (e, v) {
            if (t !== turn) return;
            if (e || !v) {
                trace('home', 'views ' + e);
                if (e === 'http 401') {
                    refused(e);
                    return;
                }
                if (filled()) cx.message(T.serverUnreachable);
                else {
                    missingRows = e || 'json';
                    waiting = false;
                    show();
                }
                retry.failed();
                return;
            }
            version = v0;
            missingRows = '';
            if (!filled()) waiting = true;
            views = v.filter(function (x) { return VISIBLES.indexOf(x.CollectionType) >= 0; });
            viewsSig = JSON.stringify(views);
            order = ['resume', 'follow'];
            views.forEach(function (x) { if (x.CollectionType === 'movies' || x.CollectionType === 'tvshows') order.push('r' + x.Id); });
            for (var k in blocks) if (order.indexOf(k) < 0) delete blocks[k];
            var remaining = order.length, failedParts = 0, heads = 2;
            function received(key: string, title: string, landscape: boolean) {
                return function (er: string | null, l?: Item[]) {
                    if (t !== turn) return;
                    /* Two lines are enough here, and the home screen is kept in memory. */
                    if (l) l.forEach(function (x) { if (x.Overview && x.Overview.length > 220) x.Overview = x.Overview.slice(0, 220) + '…'; });
                    if (!er && l) blocks[key] = { key: key, title: title, landscape: landscape, items: l, sig: JSON.stringify(l) };
                    else {
                        failedParts++;
                        trace('home', key.slice(0, 6) + ' ' + er);
                    }
                    remaining--;
                    /* First display: what to keep watching comes first, nothing is inserted above the selection afterwards. */
                    if ((key === 'resume' || key === 'follow') && !--heads) waiting = false;
                    if (!remaining) {
                        keep();
                        if (failedParts) retry.failed();
                        else retry.succeeded();
                    }
                    show();
                };
            }
            /* A slow answer does not hold back the libraries. */
            setTimeout(function () {
                if (t !== turn || !waiting) return;
                waiting = false;
                show();
            }, 3500);
            cx.api.resume(received('resume', T.resumeTitle, true));
            cx.api.nextUp(received('follow', T.nextUp, true));
            views.forEach(function (x) {
                var key = 'r' + x.Id;
                if (order.indexOf(key) >= 0) cx.api.recent(x.Id, received(key, T.recentAdditions(x.Name), false));
            });
        });
    }
    var m = cx.cache.read<{ views: Item[]; order: string[]; blocks: { [c: string]: Block } }>('home');
    if (m && Array.isArray(m.views) && m.blocks && Array.isArray(m.order)) {
        views = m.views.filter(sanitize);
        order = m.order;
        blocks = m.blocks;
        viewsSig = JSON.stringify(views);
        for (var k in blocks) {
            if (!blocks[k] || !Array.isArray(blocks[k].items)) delete blocks[k];
            else {
                blocks[k].items = blocks[k].items.filter(sanitize);
                blocks[k].sig = JSON.stringify(blocks[k].items);
            }
        }
        waiting = !filled();
    }
    show();
    load();
    return {
        el: root,
        name: 'home',
        onKey: function (t) {
            touched = true;
            var where = inMenu ? menu : stack;
            if (t === 'ok' || t === 'playback') {
                where.act();
                return true;
            }
            /* Back first goes to the top; not the one from a double press when leaving a details screen. */
            if (t === 'back' && !inMenu && stack.spot().r > 0 && Date.now() - returned > 800) {
                stack.choose(0, 0);
                return true;
            }
            if (t !== 'up' && t !== 'down' && t !== 'left' && t !== 'right') return false;
            if (inMenu && t === 'down' && stack.rows().length) aimMenu(false);
            else if (!where.move(t) && t === 'up' && !inMenu) aimMenu(true);
            return true;
        },
        backdrop: backdrop,
        hide: function () {
            visible = false;
            if (inProgress) showImage('');
            retry.suspend();
        },
        show: function () {
            retry.proceed();
            visible = true;
            returned = Date.now();
            chooseImage();
            if (version >= 0 && version !== cx.version()) load();
        },
        destroy: function () {
            turn++;
            retry.halt();
            if (focusTimer) clearTimeout(focusTimer);
            showImage('');
            menu.clear();
            stack.clear();
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        }
    };
}
