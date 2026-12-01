/** Stack of rows: only the rows and cells close to the screen exist in the page. */
import { fit, shiftTo, Spot, Direction } from './position';
import { afterPaint, el, slide, pos, detach, setClass } from './dom';

interface Cell { el: HTMLElement; free: () => void; }
export interface Row {
    key: string;
    title?: string;
    n: number;
    x: number;
    y: number;
    l: number;
    h: number;
    step: number;
    visibles: number;
    height: number;
    render(e: HTMLElement, i: number): (() => void) | void;
    act(i: number): void;
    /** keyboard: moving up and down keeps the same place */
    grid?: boolean;
    /** column selected if the selected item disappears (otherwise: the same place) */
    fallback?: number;
    colKey?(i: number): string;
    decor?(e: HTMLElement): void;
    /** selected, it moves to the top of the view instead of entering from the bottom */
    atTop?: boolean;
}
interface ViewState { el: HTMLElement; track: HTMLElement; cells: { [c: number]: Cell }; }
const MARGIN = 1;

export function createStack(parent: HTMLElement, viewHeight: number, grid: boolean, change?: (p: Spot) => void, visible?: () => void, pinned?: boolean) {
    var backdrop = el('stack', parent);
    /* Opened over two frames: the screen answers at once, the rows (slow to paint) follow. */
    backdrop.style.display = 'none';
    afterPaint(function () {
        backdrop.style.display = 'block';
        if (visible) visible();
    });
    var rows: Row[] = [], views: { [r: number]: ViewState } = {}, tops: number[] = [];
    var cached: number[] = [], firsts: number[] = [];
    var spot: Spot = { r: 0, c: 0 }, shifted = 0, selected: HTMLElement | null = null, active = true;

    /** Column of the same item in the new row (by key if it has one, otherwise same rank). */
    function findAgain(av: Row, ap: Row, c: number): number {
        if (av.colKey && ap.colKey && c < av.n) {
            for (var k = 0; k < ap.n; k++) if (ap.colKey(k) === av.colKey(c)) return k;
            if (ap.fallback !== undefined) return ap.fallback;
        }
        return Math.max(0, Math.min(c, ap.n - 1));
    }
    function dropCell(v: ViewState, c: number) {
        v.cells[c].free();
        detach(v.cells[c].el);
        delete v.cells[c];
    }
    function destroyView(v: ViewState) {
        for (var c in v.cells) v.cells[c].free();
        detach(v.el);
    }
    function dropView(r: number) {
        if (!views[r]) return;
        destroyView(views[r]);
        delete views[r];
    }
    function createView(r: number): ViewState {
        var R = rows[r], e = pos(el('row', backdrop), 0, tops[r]);
        if (R.title) pos(el('rowtitle', e, R.title), R.x, R.y - 54);
        if (R.decor) R.decor(e);
        var v: ViewState = { el: e, track: pos(el('track', e), R.x, R.y), cells: {} };
        views[r] = v;
        return v;
    }
    function fill(r: number) {
        var R = rows[r], v = views[r] || createView(r), first = firsts[r] || 0;
        var a = Math.max(0, first - MARGIN), b = Math.min(R.n - 1, first + R.visibles + MARGIN), c: any;
        for (c in v.cells) if (+c < a || +c > b) dropCell(v, +c);
        for (c = a; c <= b; c++) {
            if (v.cells[c]) continue;
            var e = pos(el('cell', v.track), c * R.step, 0, R.l, R.h);
            v.cells[c] = { el: e, free: R.render(e, c) || nothing };
        }
        slide(v.track, -first * R.step, 0);
    }
    function nothing() { /* nothing to release */ }
    function draw() {
        if (!rows.length) return;
        var R = rows[spot.r], up = tops[spot.r], down = up + R.height;
        /* Pinned: the selected row is always the first visible one. */
        if (pinned) shifted = up;
        else if (spot.r === 0) shifted = 0;
        else if (up - shifted < 0) shifted = Math.max(0, up - 60);
        else if (down - shifted > viewHeight) {
            var end = rows.length - 1;
            shifted = R.atTop ? Math.max(down - viewHeight, Math.min(up - 34, tops[end] + rows[end].height - viewHeight)) : down - viewHeight;
        }
        firsts[spot.r] = fit(firsts[spot.r] || 0, spot.c, R.visibles, R.n);
        var r: any;
        for (r in views) if (!near(+r)) dropView(+r);
        for (r = 0; r < rows.length; r++) if (near(r)) fill(r);
        slide(backdrop, 0, -shifted);
        if (selected) setClass(selected, 'f', false);
        var v = views[spot.r], cel = v && v.cells[spot.c];
        selected = cel ? cel.el : null;
        if (selected && active) setClass(selected, 'f', true);
    }
    function near(r: number) { return tops[r] < shifted + viewHeight + 260 && tops[r] + rows[r].height > shifted - 260; }
    function placeAt(p: Spot) {
        spot = p;
        cached[p.r] = p.c;
        draw();
        if (change) change(p);
    }
    function recompute() {
        var y = 0;
        tops = [];
        for (var i = 0; i < rows.length; i++) {
            tops.push(y);
            y += rows[i].height;
        }
    }
    return {
        /** Replaces the rows; keeps those with the same key and the current selection when possible. */
        put: function (l: Row[], keep?: (key: string) => boolean) {
            var key = rows[spot.r] && rows[spot.r].key, old = spot.r;
            var oldRows = rows, am = cached, ap = firsts, av = views, i: number, k: number, nr = -1, rank: { [c: string]: number } = {};
            function filled(r: number) { return l[r] && l[r].n; }
            rows = l;
            cached = [];
            firsts = [];
            views = {};
            recompute();
            for (k = 0; k < oldRows.length; k++) rank['c' + oldRows[k].key] = k;
            for (i = 0; i < l.length; i++) {
                k = rank['c' + l[i].key];
                if (k !== undefined) {
                    cached[i] = findAgain(oldRows[k], l[i], am[k] || 0);
                    firsts[i] = fit(ap[k] || 0, cached[i], l[i].visibles, l[i].n);
                    if (av[k] && keep && keep(l[i].key)) {
                        views[i] = av[k];
                        pos(av[k].el, 0, tops[i]);
                        delete av[k];
                    }
                    if (l[i].key === key && l[i].n) nr = i;
                }
            }
            for (k = 0; k < oldRows.length; k++) if (av[k]) destroyView(av[k]);
            selected = null;
            /* Row gone or empty: the closest one that is not, the one above first. */
            for (var d = 0; nr < 0 && d <= Math.max(old, l.length); d++) {
                if (filled(old - d)) nr = old - d;
                else if (filled(old + d)) nr = old + d;
            }
            if (nr >= 0) {
                spot = { r: nr, c: Math.min(cached[nr] || 0, l[nr].n - 1) };
                draw();
                if (change) change(spot);
            } else spot = { r: 0, c: 0 };
        },
        move: function (s: Direction): boolean {
            if (!rows.length) return false;
            var p = shiftTo(spot, s, rows.map(function (R) { return R.n; }), cached, rows.map(function (R) { return grid || R.grid ? R.step : 0; }));
            if (!p) return false;
            placeAt(p);
            return true;
        },
        choose: function (r: number, c: number) { if (rows[r] && c < rows[r].n) placeAt({ r: r, c: c }); },
        /** Prepares a row's column without selecting it. */
        aim: function (key: string, c: number) {
            for (var i = 0; i < rows.length; i++) {
                var R = rows[i];
                if (R.key !== key || i === spot.r || c >= R.n) continue;
                cached[i] = c;
                firsts[i] = fit(firsts[i] || 0, c, R.visibles, R.n);
                if (views[i]) fill(i);
            }
        },
        act: function () {
            var R = rows[spot.r];
            if (R && spot.c < R.n) R.act(spot.c);
        },
        /** A single stack shows its selection when a screen has two. */
        activate: function (yes: boolean) {
            active = yes;
            if (selected) setClass(selected, 'f', yes);
        },
        spot: function () { return spot; },
        rows: function () { return rows; },
        /** Replaces the content of a row with the same key, leaving the others alone. */
        refreshRow: function (r: number, R: Row) {
            if (r === spot.r) {
                spot = { r: r, c: findAgain(rows[r], R, spot.c) };
                cached[r] = spot.c;
            }
            rows[r] = R;
            dropView(r);
            draw();
        },
        refresh: function (r: number) {
            if (!views[r]) return;
            dropView(r);
            draw();
        },
        clear: function () {
            for (var r in views) dropView(+r);
            rows = [];
            selected = null;
        }
    };
}
export type Stack = ReturnType<typeof createStack>;
