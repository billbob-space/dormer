import { Params } from './api';
import { Cancelable } from './network';
import { Button, card, buttonRow } from './cards';
import { Context, Screen } from './context';
import { el, pos } from './dom';
import { createRetry } from './retry';
import { Group, Menu, openMenu } from './menu';
import { createStack, Row } from './stack';
import { Item } from './types';
import { T } from './texts';

const COL = 7, PAGE = 49, L = 236, H = 354, STEP = 252, HR = 440;
interface Sort { key: string; name: 'sortByTitle' | 'sortByAdded' | 'sortByRelease' | 'sortByOldest' | 'sortByRating' | 'sortByLastWatched' | 'sortRandom'; by: string; direction: string; }
/** Random: a single page, otherwise the server reshuffles on every page. */
const SORTS: Sort[] = [
    { key: 'title', name: 'sortByTitle', by: 'SortName', direction: 'Ascending' },
    { key: 'added', name: 'sortByAdded', by: 'DateCreated,SortName', direction: 'Descending' },
    { key: 'release', name: 'sortByRelease', by: 'PremiereDate,SortName', direction: 'Descending' },
    { key: 'old', name: 'sortByOldest', by: 'PremiereDate,SortName', direction: 'Ascending' },
    { key: 'note', name: 'sortByRating', by: 'CommunityRating,SortName', direction: 'Descending' },
    { key: 'watched', name: 'sortByLastWatched', by: 'DatePlayed,SortName', direction: 'Descending' },
    { key: 'random', name: 'sortRandom', by: 'Random', direction: 'Ascending' }
];
function displays() {
    return [
        { key: '', text: T.all }, { key: 'IsUnplayed', text: T.unwatched }, { key: 'IsPlayed', text: T.watched },
        { key: 'IsResumable', text: T.inProgress }, { key: 'IsFavorite', text: T.favorites }
    ];
}
export function libraryScreen(cx: Context, title: string, cached: string, filter: Params): Screen {
    var root = el('screen');
    pos(el('header', root, title), 80, 36, 1500);
    var counter = pos(el('counter', root), 1640, 44, 200), frame = pos(el('frame', root), 0, 110, 1920, 970);
    var empty = pos(el('empty', frame, T.loading), 80, 150);
    var items: Item[] = [], total = -1, version = cx.version(), gen = 0, redo = false, inProgress: Cancelable[] = [];
    var sort = SORTS.filter(function (x) { return x.key === cx.cache.read<string>(cached); })[0] || SORTS[0];
    var display = '', genre = '', hd = false, genres: string[] = [], menu: Menu | null = null, opened = false, ready = false, dead = false, series = filter['includeItemTypes'] === 'Series';
    var requestedPages: { [p: number]: boolean } = {}, failedRows: { [p: number]: boolean } = {};
    var retry = createRetry(function () {
        for (var p in failedRows) {
            delete failedRows[p];
            delete requestedPages[p];
            page(+p, true);
        }
    });
    var stack = createStack(frame, 970, true, function (p) {
        counter.textContent = total > 0 ? (p.r ? ((p.r - 1) * COL + p.c + 1) + ' / ' : '') + total : '';
    });

    function state() {
        empty.textContent = total ? '' : isFiltered() ? T.noFilter : /IsFavorite/.test(String(filter['filters'])) ? T.emptyFavorites : T.nothingHere;
        if (!total) counter.textContent = '';
    }
    function isFiltered(): boolean { return !!(display || genre || hd); }
    function buttons(): Row {
        var nameList: string[] = [];
        displays().forEach(function (a) { if (a.key && a.key === display) nameList.push(a.text); });
        if (genre) nameList.push(genre);
        if (hd) nameList.push(T.hd);
        var l: Button[] = [
            { key: 'sort', text: T.sort(T[sort.name]), act: sortMenu },
            { key: 'filters', text: nameList.length ? nameList.join(', ') : T.filters, active: isFiltered(), act: filterMenu }
        ];
        if (sort.key === 'title' && total > COL * 4) l.push({ key: 'go', text: T.goTo, act: letterMenu });
        if (isFiltered()) l.push({ key: 'all', text: T.showAll, act: showAll });
        return buttonRow('options', l, 80, 10, 460, 96);
    }
    function showAll() {
        display = genre = '';
        hd = false;
        reload(0);
    }
    function closed() { menu = null; }
    function sortMenu() {
        menu = openMenu(root, function () { return [{
            title: T.sortByLabel, choice: SORTS.map(function (x) {
                return {
                    key: x.key, text: T[x.name], active: x === sort,
                    act: function () {
                        sort = x;
                        cx.cache.write(cached, x.key);
                        reload(0);
                    }
                };
            })
        }]; }, closed);
    }
    function filterMenu() { menu = openMenu(root, filterGroups, closed); }
    /** Filters can be tried without closing the menu. */
    function filterGroups(): Group[] {
        var groups: Group[] = [{
            title: T.show, choice: displays().filter(function (a) { return !series || a.key !== 'IsResumable'; }).map(function (a) {
                return { key: a.key, text: a.text, active: a.key === display, remaining: true, act: function () { display = a.key; reload(0); } };
            })
        }];
        /* A series has neither a resolution nor a position of its own. */
        if (!series) groups.push({ title: T.quality, choice: [{ key: 'hd', text: T.hdOnly, active: hd, remaining: true, act: function () { hd = !hd; reload(0); } }] });
        if (genres.length) {
            groups.push({
                title: T.genre, choice: [''].concat(genres).map(function (x) {
                    return { key: x, text: x || T.allGenres, active: x === genre, remaining: true, act: function () { genre = x; reload(0); } };
                })
            });
        }
        return groups;
    }
    function letterMenu() {
        menu = openMenu(root, function () {
            return [{
                title: T.goTo, columns: 6, choice: '#abcdefghijklmnopqrstuvwxyz'.split('').map(function (x) {
                    return { key: x, text: x.toUpperCase(), act: function () { goTo(x); } };
                })
            }];
        }, closed);
    }
    /** Rank of the letter: the number of titles sorted before it. */
    function goTo(x: string) {
        if (x === '#') return stack.choose(1, 0);
        var q = criteria(), g = gen;
        q['nameLessThan'] = x;
        q['limit'] = 1;
        q['enableTotalRecordCount'] = true;
        inProgress.push(cx.api.page(q, function (e, v) {
            if (g !== gen || dead) return;
            if (e || !v) return cx.message(T.loadFailed);
            var i = Math.max(0, Math.min(total - 1, v.TotalRecordCount));
            stack.choose(1 + Math.floor(i / COL), i % COL);
        }));
    }
    function criteria(): Params {
        var q: Params = {};
        for (var k in filter) q[k] = filter[k];
        q['sortBy'] = series && sort.key === 'watched' ? 'SeriesDatePlayed,SortName' : sort.by;
        q['sortOrder'] = sort.direction === 'Descending' ? 'Descending,Ascending' : sort.direction;
        if (display) q['filters'] = [q['filters'], display].filter(function (x) { return !!x; }).join(',');
        if (genre) q['genres'] = genre;
        if (hd) q['isHd'] = true;
        return q;
    }
    function reload(n: number) {
        halt();
        requestedPages = {};
        failedRows = {};
        redo = true;
        if (ready) {
            stack.refreshRow(0, buttons());
            empty.textContent = total > 0 ? '' : T.loading;
        }
        page(n, true);
    }
    function loadGenres() {
        if (opened) return;
        opened = true;
        cx.api.genres(filter, function (e, l) {
            if (e) opened = false;
            if (!dead && l) genres = l.filter(function (x) { return !!x; });
        });
    }
    function page(n: number, force?: boolean) {
        if (n && !force && (redo || sort.key === 'random')) return;
        if (n < 0 || requestedPages[n] || (total >= 0 && n * PAGE >= total && !(redo && !n))) return;
        requestedPages[n] = true;
        var q = criteria(), g = gen;
        q['startIndex'] = n * PAGE;
        q['limit'] = PAGE;
        q['enableTotalRecordCount'] = true;
        inProgress.push(cx.api.page(q, function (e, v) {
            if (g !== gen) return;
            if (e || !v) {
                failedRows[n] = true;
                cx.message(T.loadFailed);
                retry.failed();
                return;
            }
            delete failedRows[n];
            if (!Object.keys(failedRows).length) retry.succeeded();
            var nb = sort.key === 'random' ? v.Items.length : v.TotalRecordCount, fresh = total !== nb || redo;
            if (redo) items = [];
            redo = false;
            for (var i = 0; i < v.Items.length; i++) items[n * PAGE + i] = v.Items[i];
            total = nb;
            if (fresh) {
                stack.put(rows());
                if (!ready && total) stack.choose(1, 0);
                ready = true;
                state();
                loadGenres();
                return;
            }
            var last = Math.floor(((n + 1) * PAGE - 1) / COL);
            for (var r = Math.floor(n * PAGE / COL); r <= last; r++) stack.refresh(r + 1);
        }));
    }
    function rows(): Row[] {
        var l: Row[] = [buttons()];
        for (var r = 0; r * COL < total; r++) l.push(rank(r));
        return l;
    }
    function rank(r: number): Row {
        return {
            key: 'g' + r, n: Math.min(COL, total - r * COL), x: 80, y: 10, l: L, h: H + 50, step: STEP, visibles: COL, height: HR,
            render: function (e, c) {
                var i = r * COL + c, it = items[i];
                page(Math.floor(i / PAGE));
                page(Math.floor((i + COL * 4) / PAGE));
                if (it) return card(cx, e, it, false, L, H, true);
                pos(el('card', e), 0, 0, L, H);
                return undefined;
            },
            act: function (c) {
                var it = items[r * COL + c];
                if (it) cx.details(it);
            }
        };
    }
    function halt() {
        gen++;
        inProgress.forEach(function (a) { a.cancel(); });
        inProgress = [];
        retry.halt();
    }
    page(0);
    return {
        el: root,
        name: 'library ' + title,
        onKey: function (t) {
            if (menu) return menu.onKey(t);
            if (t === 'ok' || t === 'playback') {
                stack.act();
                return true;
            }
            if (t === 'forward' || t === 'rewind') {
                for (var k = 0; k < 3; k++) stack.move(t === 'forward' ? 'down' : 'up');
                return true;
            }
            return (t === 'up' || t === 'down' || t === 'left' || t === 'right') && stack.move(t);
        },
        hide: retry.suspend,
        show: function () {
            retry.proceed();
            if (version === cx.version()) return;
            version = cx.version();
            /* Random: the list is not reshuffled behind the user's back, unless one of its titles is gone. */
            if (sort.key === 'random' && !items.some(function (i) { return !!i && cx.isDeleted(i.Id); })) return;
            reload(Math.max(0, Math.floor(((stack.spot().r - 1) * COL) / PAGE)));
        },
        destroy: function () {
            dead = true;
            halt();
            stack.clear();
        }
    };
}
