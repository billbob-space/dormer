import { Context } from './context';
import { setClass, el, pos } from './dom';
import { episodeName } from './format';
import { drawing, Icon } from './icons';
import { Row } from './stack';
import { Item } from './types';

/** Background image of a box, loaded through the queue; returns its release function. */
export function loadImage(cx: Context, box: HTMLElement, url: string, prio: number, done?: (ok: boolean) => void): () => void {
    if (!url) {
        if (done) done(false);
        return function () { /* nothing */ };
    }
    var t = cx.images.ask(url, prio, function (ok) {
        if (ok) box.style.backgroundImage = 'url("' + url + '")';
        if (done) done(ok);
    });
    return t.cancel;
}
/** Large image of a film or an episode; the same URL everywhere, so the TV often has it already. */
export function bigImage(cx: Context, i: Item): string {
    return cx.api.backdrop(i, 1920, 1080) || (i.Type === 'Episode' ? cx.api.landscape(i, 1280, 720) : '');
}
export function decorate(e: HTMLElement, i: Item): void {
    var u = i.UserData || {};
    setClass(e, 'watched', !!u.Played);
    if (u.UnplayedItemCount) el('badge', e, String(u.UnplayedItemCount));
    else if (u.Played) el('badge', e, '✓');
    if (u.PlayedPercentage && !u.Played) el('bar-i', el('bar', e)).style.width = Math.min(100, u.PlayedPercentage) + '%';
}
export function card(cx: Context, e: HTMLElement, i: Item, landscape: boolean, l: number, h: number, withTitle: boolean): () => void {
    var box = pos(el('card', e), 0, 0, l, h), name = el('without', box, i.SeriesName || i.Name);
    var url = landscape ? cx.api.landscape(i, l, h) : cx.api.poster(i, l, h);
    var free = loadImage(cx, box, url, 1, function (ok) { if (ok) name.style.display = 'none'; });
    decorate(box, i);
    if (withTitle) {
        pos(el('name', e, i.Type === 'Episode' && i.SeriesName ? i.SeriesName : i.Name), 0, h + 16, l);
        if (i.Type === 'Episode') pos(el('name2', e, episodeName(i)), 0, h + 48, l);
    }
    return free;
}
export function cardRow(cx: Context, key: string, title: string, list: Item[], landscape: boolean, x: number, act: (i: Item) => void): Row {
    var l = landscape ? 400 : 240, h = landscape ? 225 : 360, step = l + 22;
    return {
        key: key, title: title, n: list.length, x: x, y: 64, l: l, h: h + 70, step: step,
        visibles: Math.floor((1920 - x - 40 + 22) / step), height: 64 + h + 92,
        render: function (e, k) { return card(cx, e, list[k], landscape, l, h, true); },
        colKey: function (k) { return list[k].Id; },
        act: function (k) { act(list[k]); }
    };
}
export interface Button { text: string; act(): void; active?: boolean; danger?: boolean; bare?: boolean; icon?: Icon; key?: string; }
export function buttonRow(key: string, l: Button[], x: number, y: number, wide: number, height: number): Row {
    var step = wide + 16;
    return {
        key: key, n: l.length, x: x, y: y, l: wide, h: 64, step: step,
        visibles: Math.max(1, Math.floor((1920 - x - 20 + 16) / step)), height: height,
        render: function (e, k) {
            e.classList.add('button');
            setClass(e, 'active', !!l[k].active);
            setClass(e, 'danger', !!l[k].danger);
            setClass(e, 'bare', !!l[k].bare);
            var b = el('bt', e, l[k].text), i = l[k].icon;
            if (i) b.insertBefore(el('bi'), b.firstChild).innerHTML = drawing(i);
        },
        fallback: 0,
        colKey: function (k) { return l[k].key || String(k); },
        act: function (k) { l[k].act(); }
    };
}
