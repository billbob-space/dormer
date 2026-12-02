import { Cancelable } from './network';
import { Action, mainWidth, actionRow, linkRow } from './actions';
import { Button, decorate, bigImage, loadImage, buttonRow } from './cards';
import { Context, Screen } from './context';
import { overviewScreen } from './overview-screen';
import { fileScreen } from './file-screen';
import { deletionScreen, deletable, groupDeletable } from './deletion-screen';
import { afterPaint, setClass, el, pos, detach } from './dom';
import { LOWER_KEYS, paintInfo, lowerRows } from './details-lower';
import { decimal, duration, hour, Section, sections, length, episodeName } from './format';
import { createRetry } from './retry';
import { CLASSIC_WIDTH, classicEpisodeRow, classicSignature, classicHead, XC } from './details-classic';
import { createStack, Row } from './stack';
import { trace } from './traces';
import { Item } from './types';
import { reason, T } from './texts';

/** Film or episode: texts end at Y_TEXT, buttons start at Y_ACTIONS, what follows is below the screen. */
const X = 96, WIDE = 900, Y_TEXT = 694, Y_ACTIONS = 730, Y_REST = 1016, X_RIGHT = 1100;
export function detailsScreen(cx: Context, from: Item, fromSeries?: boolean): Screen {
    var classic = cx.theme() === 'classic', root = el('screen details'), backdrop = el('backdrop'), series = from.Type === 'Series' || from.Type === 'Season';
    var it = from, full = false, primed = classic || series ? putTitle(root, from) : root.appendChild(filmHead('', [])), hint = pos(el('hint', root, T.episodeHint), X, 1034);
    var stack = createStack(root, 1080, false, detail, function () { detach(primed); });
    var seasons: Item[] = [], season: string | undefined, requested = '', aimed = '';
    var episodes: Item[] = [], episodesSig = '', placedEls = '', sigs: { [id: string]: string } = {}, placed: { [id: string]: string } = {};
    var next: Item | null = null, seriesRead = !series, nextUpRead = !series, wants = '';
    var version = -1, gen = 0, seasonGen = 0, active: Cancelable[] = [], dead = false, startTime = Date.now();
    var failedParts: { [section: string]: boolean } = {}, retry = createRetry(load);
    var head: HTMLElement | null = null, headSig = '', freeHead: (() => void)[] = [];
    var infoBoxEl: HTMLElement | null = null, overviewTextEl: HTMLElement | null = null, targeted: Item | null = null, painted = false;
    var sendings: { [field: string]: boolean } = {}, armedAt = 0, forbidden = '';
    var similar: Item[] = [], lowerSig = '', cache = false;
    if (!classic && !series) el('veil-down', backdrop);
    var shade = el('shade', backdrop), minute = setInterval(function () { if (!cache && infoBoxEl) paintInfo(infoBoxEl, factsOf(targeted || it)); }, 20000);
    var shownBackdrop = '', libBackdrop: (() => void) | null = null;

    function seriesId(): string { return it.Type === 'Season' ? it.SeriesId || it.Id : it.Id; }
    function resumePoint(i: Item): number { return i.UserData && i.UserData.PlaybackPositionTicks || 0; }
    function playable(): Item | null { return series ? next || nextUpRead && episodes[0] || null : it; }
    /** Film or episode: wait for the server's up-to-date position before playing. */
    function read(i: Item | null, ticks: number) {
        if (!i) return;
        if (forbidden) return cx.message(forbidden);
        if (!series && !full) {
            wants = ticks ? 'resume' : 'start';
            cx.message(T.loadingNow);
            return;
        }
        cx.read(i, ticks);
    }

    /** "Play" is always the first button, even before knowing which episode: nothing slides under the finger. */
    function buttons(): Action[] {
        var j = playable(), u = it.UserData || {}, p = j ? resumePoint(j) : 0, l: Action[] = [], text = T.play;
        if (p) text = T.seekToResumePoint(hour(p / 10000));
        else if (series && j) text += ' ' + episodeName(j).split(' ')[0];
        l.push({
            key: 'play', text: text, icon: 'play',
            act: function () {
                if (j) read(j, p);
                else cx.message(seriesRead && nextUpRead ? T.nothingToPlay : T.loadingNow);
            }
        });
        if (p) l.push({ key: 'start', text: T.fromStart, icon: 'start', act: function () { read(j, 0); } });
        l.push({ key: 'favorite', text: T.favorite, icon: u.IsFavorite ? 'filledHeart' : 'heart', active: u.IsFavorite, act: function () { toggle('IsFavorite'); } });
        l.push({ key: 'watched', text: u.Played ? T.markUnwatched : T.markWatched, icon: u.Played ? 'check' : 'circle', active: u.Played, act: function () { toggle('Played'); } });
        return l;
    }
    /** Bottom line, away from "Play". */
    function manage(): Button[] {
        var l: Button[] = [], overview = it.Overview || '', bare = !classic, short = classic ? 400 : 170;
        if (it.Type === 'Episode' && it.SeriesId && !fromSeries) l.push({ key: 'series', bare: bare, text: T.allEpisodes, act: openSeries });
        if (!classic && series && episodes.length) l.push({ key: 'episode', bare: true, text: T.detailsEpisode, act: function () { cx.details(targeted || episodes[0], true); } });
        if (length(overview) > short || !classic && series && episodes.some(function (x) { return length(x.Overview || '') > 170; })) {
            /* The opened overview is the one shown by the header. */
            l.push({
                key: 'overview', bare: bare, text: T.overviewFull,
                act: function () {
                    var i = targeted && targeted.Overview ? targeted : it;
                    cx.open(overviewScreen(i.Name, i.Overview || ''));
                }
            });
        }
        if (!full || series || !it.MediaSources || !it.MediaSources.length) return l;
        l.push({ key: 'file', bare: bare, text: T.fileInfo, act: function () { cx.open(fileScreen(it)); } });
        if (deletable(it)) l.push(removeButton(bare));
        return l;
    }
    function removeButton(bare: boolean): Button {
        return {
            key: 'remove', bare: bare, text: T.removeDots, danger: true,
            act: function () {
                cx.open(deletionScreen(cx, it, function () {
                    cx.close();
                    cx.close();
                }));
            }
        };
    }
    function openSeries() {
        var s: Item = { Id: it.SeriesId!, Name: it.SeriesName || it.Name, Type: 'Series' };
        if (it.SeasonId) s = { Id: it.SeasonId, Name: it.SeriesName || it.Name, Type: 'Season', SeriesId: it.SeriesId, SeriesName: it.SeriesName };
        cx.details(s);
    }
    function toggle(field: 'IsFavorite' | 'Played') {
        if (sendings[field]) return;
        /* A whole series, or a resume point that would be lost: a second press, never by accident. */
        if (field === 'Played' && (series || resumePoint(it))) {
            var elapsed = Date.now() - armedAt;
            if (elapsed < 600) return;
            if (elapsed > 4000) {
                armedAt = Date.now();
                cx.message(!series ? T.confirmResume(hour(resumePoint(it) / 10000)) : it.Type === 'Season' ? T.confirmSeason : T.confirmSeries);
                return;
            }
        }
        armedAt = 0;
        sendings[field] = true;
        var target = it, u = target.UserData || (target.UserData = {}), yes = !u[field], ticks = u.PlaybackPositionTicks;
        u[field] = yes;
        if (field === 'Played') u.PlaybackPositionTicks = 0;
        show();
        function end(e: string | null) {
            sendings[field] = false;
            if (!e) {
                if (field === 'Played') cx.forget(target.Id);
                cx.changed();
                return;
            }
            u[field] = !yes;
            u.PlaybackPositionTicks = ticks;
            cx.message(T.updateFailed(reason(e)));
            show();
        }
        if (field === 'IsFavorite') cx.api.favorite(target.Id, yes, end);
        else cx.api.watched(target.Id, yes, end);
    }
    function factsOf(i: Item): Section[] {
        var l = sections(i), u = i.UserData || {};
        if (i.Type === 'Season') l.unshift({ text: i.Name });
        if (i.Type === 'Episode') l.unshift({ text: episodeName(i) });
        else if (u.UnplayedItemCount) l.push({ text: T.toWatch(u.UnplayedItemCount) });
        return l;
    }
    /** Without the end time, which changes every minute. */
    function factsText(): string {
        return factsOf(it).filter(function (p) { return p.genre !== 'end'; }).map(function (p) { return p.text; }).join('   ');
    }
    /** Title at a size that fits; the logo replaces it once it arrives. */
    function putTitle(e: HTMLElement, i: Item): HTMLElement {
        var name = i.Type === 'Episode' || i.Type === 'Season' ? i.SeriesName || i.Name : i.Name, n = length(name);
        if (classic) return pos(el('title', e, name), XC, 348, CLASSIC_WIDTH);
        return pos(el('title ' + (n > 23 ? 'small' : n > 15 ? 'medium' : 'large'), e, name), X, 84, WIDE);
    }
    /** Film or episode: title on the left, overview on the right, on the same line; the top of the image stays clear. */
    function filmHead(logo: string, lib: (() => void)[]): HTMLElement {
        var t = el('head'), b = el('block', t), h = el('block-h', b), name = putTitle(h, it), p = resumePoint(it), d = it.RunTimeTicks || 0;
        b.style.bottom = -Y_TEXT + 'px';
        name.style.left = name.style.top = '';
        if (logo) lib.push(loadImage(cx, el('logo', h), logo, 2, function (ok) { if (ok) name.style.visibility = 'hidden'; }));
        infoBoxEl = el('facts', b);
        var v = el('overview right', t);
        v.style.bottom = -Y_TEXT + 'px';
        overviewTextEl = el('overview-t', v);
        if (p && d > p) {
            /* As wide as the button before it. */
            var r = pos(el('block-p', t), X, Y_ACTIONS + 166), l = mainWidth(T.seekToResumePoint(hour(p / 10000)), 240);
            pos(el('forward-i', pos(el('forward', r), 0, 12, l)), 0, 0, Math.round(l * p / d));
            el('block-r', r, T.timeLeft(duration(d - p))).style.marginLeft = l + 24 + 'px';
        }
        paintDetail();
        return t;
    }
    /** Header kept from one display to the next; rebuilt only if its content changes. */
    function decor(e: HTMLElement) {
        var sig = [it.Name, cx.api.logo(it), resumePoint(it), it.RunTimeTicks].join('|');
        if (classic) sig = classicSignature(cx, it, factsText());
        if (!head || sig !== headSig) {
            releaseHead();
            headSig = sig;
            head = classic ? classicHead(cx, it, freeHead) : buildHead(cx.api.logo(it));
        }
        if (classic) infoBoxEl = head.querySelector('.facts') as HTMLElement;
        paintDetail();
        e.appendChild(head);
    }
    function buildHead(logo: string): HTMLElement {
        if (!series) return filmHead(logo, freeHead);
        var t = el('head'), y = 84, name = putTitle(t, it);
        if (logo) {
            var l = pos(el('logo', t), X, y - 10, 640, 136);
            freeHead.push(loadImage(cx, l, logo, 2, function (ok) { if (ok) name.style.visibility = 'hidden'; }));
        }
        infoBoxEl = pos(el('facts', t), X, y + 140, WIDE);
        overviewTextEl = el('overview-t', pos(el('overview', t), X, y + 190, WIDE - 40));
        return t;
    }
    /** Selected episode: its own facts and overview, in the series header. */
    function paintDetail() {
        var i = targeted || it;
        if (infoBoxEl) paintInfo(infoBoxEl, factsOf(i));
        if (overviewTextEl) {
            overviewTextEl.textContent = i.Overview || '';
            overviewTextEl.className = 'overview-t' + (series ? ' short' : '');
        }
    }
    function detail() {
        if (!stack) return;
        var r = stack.rows()[stack.spot().r], before = targeted;
        /* Lower down, the rows pass over the image: it darkens. */
        var below = !!r && LOWER_KEYS.indexOf(r.key) >= 0;
        setClass(shade, 'on', below);
        setClass(root, 'below', below && !classic);
        if (classic) return;
        if (r && r.key === 'episodes') targeted = episodes[stack.spot().c] || null;
        else if (r && r.key !== 'manage') targeted = null;
        /* A single season: the line of links is already on screen. */
        setClass(hint, 'on', !!r && r.key === 'episodes' && seasons.length > 1);
        if (targeted === before || painted) return;
        painted = true;
        afterPaint(function () {
            painted = false;
            paintDetail();
        });
    }
    function releaseHead() {
        freeHead.forEach(function (f) { f(); });
        freeHead = [];
        detach(head);
        head = infoBoxEl = overviewTextEl = null;
    }
    function episodeRow(): Row {
        var l = episodes;
        return {
            key: 'episodes', n: l.length, x: X, y: 20, l: 400, h: 320, step: 424, visibles: 4, height: 350,
            render: function (e, k) {
                var ep = l[k], v = pos(el('card', e), 0, 0, 400, 225), lib = loadImage(cx, v, cx.api.landscape(ep, 400, 225), 1);
                decorate(v, ep);
                pos(el('name', e, (ep.IndexNumber !== undefined ? ep.IndexNumber + '. ' : '') + ep.Name), 0, 243, 400);
                pos(el('name2', e, duration(ep.RunTimeTicks) + (ep.CommunityRating ? '   ★ ' + decimal(ep.CommunityRating) : '')), 0, 277, 400);
                return lib;
            },
            colKey: function (k) { return l[k].Id; },
            act: function (k) { read(l[k], resumePoint(l[k])); }
        };
    }
    function seasonButton(s: Item): Button {
        return { key: s.Id, bare: !classic, text: s.Name, active: s.Id === season, act: function () { chooseSeason(s.Id, true); } };
    }
    function selectedEpisode(): Item | undefined {
        var r = stack.rows()[stack.spot().r];
        return classic && r ? episodes.filter(function (x) { return 'e' + x.Id === r.key; })[0] : undefined;
    }
    function classicRows(): Row[] {
        var l: Row[] = [buttonRow('buttons', buttons(), XC, 452, 292, series ? 800 : 890)], down = manage();
        l[0].decor = decor;
        if (down.length) l.push(buttonRow('manage', down, XC, 10, 292, series ? 100 : 180));
        if (seasons.length > 1) l.push(buttonRow('seasons', seasons.map(seasonButton), XC, 16, seasons.some(function (s) { return length(s.Name) > 14; }) ? 402 : 240, 110));
        l = l.concat(episodes.map(function (x) { return classicEpisodeRow(cx, x, function () { read(x, resumePoint(x)); }); }));
        return full ? l.concat(lowerRows(cx, it, similar), removeRow()) : l;
    }
    function rows(): Row[] {
        if (classic) return classicRows();
        var b = actionRow('buttons', buttons(), X, series ? 452 : Y_ACTIONS, series ? 590 : 870, series ? 340 : 240), l: Row[] = [b], down = manage();
        b.decor = decor;
        if (seasons.length > 1) l.push(buttonRow('seasons', seasons.map(seasonButton), X - 22, 16, seasons.some(function (s) { return length(s.Name) > 11; }) ? 402 : 200, 100));
        if (episodes.length) l.push(episodeRow());
        if (down.length) l.push(linkRow('manage', down, series ? X - 22 : X_RIGHT - 22, series ? 50 : 10, series ? 150 : Y_REST - 870));
        else if (!series) b.height = Y_REST;
        return full ? l.concat(lowerRows(cx, it, similar, true), removeRow()) : l;
    }
    /** A whole show or season: at the very bottom, never one key away from an episode. */
    function removeRow(): Row[] {
        if (!series || !groupDeletable(it)) return [];
        return [classic ? buttonRow('remove', [removeButton(false)], XC, 40, 292, 140) : linkRow('remove', [removeButton(true)], X - 22, 50, 150)];
    }
    function show() {
        if (dead) return;
        var before = placedEls, olds = placed, down = JSON.stringify([it.People, it.Studios, it.Tags, it.Genres, similar]), sameLower = down === lowerSig;
        lowerSig = down;
        placedEls = episodesSig;
        placed = sigs;
        stack.put(rows(), function (c) { return sameLower && LOWER_KEYS.indexOf(c) >= 0 || c === 'episodes' && before === placedEls || c.charAt(0) === 'e' && placed[c] !== undefined && olds[c] === placed[c]; });
        if (season && aimed !== season) {
            aimed = season;
            seasons.forEach(function (s, k) { if (s.Id === season) stack.aim('seasons', k); });
            /* New season: the next episode to watch, otherwise the first one. */
            var rank = 0;
            episodes.forEach(function (x, k) { if (next && x.Id === next.Id) rank = k; });
            stack.aim('episodes', rank);
        }
        putBackdrop();
    }
    function putBackdrop() {
        var u = bigImage(cx, it);
        if (!u || u === shownBackdrop) return;
        if (libBackdrop) libBackdrop();
        shownBackdrop = u;
        libBackdrop = loadImage(cx, backdrop, u, 3, function (ok) {
            if (dead || shownBackdrop !== u) return;
            if (ok) backdrop.style.display = 'block';
            else shownBackdrop = '';
        });
    }
    function fail(section: string, message: string) {
        failedParts[section] = true;
        cx.message(message);
        retry.failed();
    }
    function succeed(section: string) {
        delete failedParts[section];
        if (!Object.keys(failedParts).length) retry.succeeded();
    }
    function chooseSeason(id: string, byUser: boolean) {
        var g = ++seasonGen;
        if (byUser) requested = id;
        active.push(cx.api.episodes(seriesId(), id, function (e, l) {
            if (dead || g !== seasonGen) return;
            if (e || !l) return fail('episodes', T.episodesUnavailable);
            succeed('episodes');
            /* Without the next episode to watch, this is only a provisional choice. */
            if (nextUpRead) requested = id;
            season = id;
            episodes = l.map(function (x) { return cx.freshen(x); });
            episodesSig = JSON.stringify(episodes);
            sigs = {};
            episodes.forEach(function (x) { sigs['e' + x.Id] = JSON.stringify(x); });
            /* The selected episode stays the same as long as it still exists. */
            var watched = targeted && targeted.Id;
            targeted = null;
            episodes.forEach(function (x) { if (x.Id === watched) targeted = x; });
            show();
        }));
    }
    /** Title missing or refused: nothing can be played or managed any more. */
    function closed(message: string) {
        forbidden = message;
        wants = '';
        full = false;
        cx.message(message);
        succeed('details');
        show();
    }
    function load() {
        var g = ++gen;
        version = cx.version();
        active = [];
        failedParts = {};
        active.push(cx.api.item(from.Id, function (e, v) {
            if (dead || g !== gen) return;
            if (e === 'http 404') {
                cx.deleted(from.Id);
                return closed(T.titleMissing);
            }
            if (e === 'http 403') {
                return closed(T.accessRefused);
            }
            if (e || !v) return fail('details', T.detailsIncomplete);
            if (!full) trace('details_ready', (Date.now() - startTime) + 'ms');
            full = true;
            forbidden = '';
            cx.present(v.Id);
            it = cx.freshen(v);
            succeed('details');
            show();
            if (it.Type === 'Movie' || it.Type === 'Series') loadSimilar(g);
            if (wants) launchWanted();
            if (from.Type === 'Season' && !from.SeriesId) loadSeries(g);
        }));
        if (series && (from.Type === 'Series' || from.SeriesId)) loadSeries(g);
    }
    /** Optional: a failure is not shown. */
    function loadSimilar(g: number) {
        active.push(cx.api.similar(it.Id, function (e, l) {
            if (dead || g !== gen || e || !l) return;
            similar = l.filter(function (x) { return x.Id !== it.Id; });
            show();
        }));
    }
    /** Playback requested while loading. */
    function launchWanted() {
        var ticks = wants === 'resume' ? resumePoint(it) : 0;
        wants = '';
        cx.read(it, ticks);
    }
    function loadSeries(g: number) {
        active.push(cx.api.nextUp(function (e, l) {
            if (dead || g !== gen) return;
            if (e) fail('follow', T.loadIncomplete);
            else {
                next = l && l[0] ? cx.freshen(l[0]) : null;
                nextUpRead = true;
                succeed('follow');
            }
            active.push(cx.api.seasons(seriesId(), function (e2, s) {
                if (dead || g !== gen) return;
                if (e2 || !s) return fail('seasons', T.seasonsUnavailable);
                succeed('seasons');
                seriesRead = true;
                seasons = s;
                if (s.length) chooseSeason(wantedSeason(), false);
                else {
                    episodes = [];
                    show();
                }
            }));
        }, seriesId()));
    }
    /** Season already selected, otherwise the starting one or that of the next episode, otherwise the first one. */
    function wantedSeason(): string {
        var ids = seasons.map(function (x) { return x.Id; }), wanted: string | undefined = requested;
        if (!wanted && from.Type === 'Season') wanted = from.Id;
        else if (!wanted && next) wanted = next.SeasonId;
        return wanted && ids.indexOf(wanted) >= 0 ? wanted : ids[0];
    }
    show();
    load();
    return {
        el: root,
        backdrop: backdrop,
        veil: classic || series,
        name: 'details ' + from.Type,
        onKey: function (t) {
            if (t === 'ok') {
                stack.act();
                return true;
            }
            if (t === 'playback' || t === 'playpause') {
                var j = selectedEpisode() || series && targeted || playable();
                if (j) read(j, resumePoint(j));
                return true;
            }
            var selected = t === 'right' && selectedEpisode();
            if (selected) {
                cx.details(selected, true);
                return true;
            }
            return (t === 'up' || t === 'down' || t === 'left' || t === 'right') && stack.move(t);
        },
        hide: function () {
            cache = true;
            wants = '';
            retry.suspend();
        },
        show: function () {
            cache = false;
            /* Deleted from another screen: nothing left to play or manage here. */
            if (cx.isDeleted(from.Id)) {
                forbidden = T.titleMissing;
                full = false;
                show();
                return;
            }
            retry.proceed();
            var j = playable(), before = j && resumePoint(j);
            [it].concat(next || [], episodes).forEach(function (x) { cx.freshen(x, true); });
            if (version !== cx.version()) load();
            else if (j && resumePoint(j) !== before) show();
        },
        destroy: function () {
            dead = true;
            clearInterval(minute);
            retry.halt();
            active.forEach(function (a) { a.cancel(); });
            releaseHead();
            if (libBackdrop) libBackdrop();
            stack.clear();
            detach(backdrop);
        }
    };
}
