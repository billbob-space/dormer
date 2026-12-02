/** Details actions: one large button, then named round ones. */
import { Button, buttonRow } from './cards';
import { setClass, el, pos } from './dom';
import { drawing, Icon } from './icons';
import { textWidth } from './measure';
import { Row } from './stack';

export interface Action { key: string; text: string; icon: Icon; active?: boolean; danger?: boolean; act(): void; }
/** Positions of cells of unequal widths, separated by the same gap. */
function rest(wide: number[], space: number): number[] {
    var x = 0;
    return wide.map(function (l) {
        x += l + space;
        return x - l - space;
    });
}
export function mainWidth(text: string, mini: number): number { return Math.max(mini, Math.min(520, textWidth(text, 30, true) + 136)); }
export function actionRow(key: string, l: Action[], x: number, y: number, height: number, mini: number): Row {
    var wide = l.map(function (a, k) {
        return k ? Math.max(100, textWidth(a.text, 24, true) + 12) : mainWidth(a.text, mini);
    }), xs = rest(wide, 24);
    return {
        key: key, n: l.length, x: x, y: y, l: 210, h: 112, step: 220, visibles: l.length, height: height,
        render: function (e, k) {
            var a = l[k];
            e.classList.add('action');
            setClass(e, 'active', !!a.active);
            setClass(e, 'danger', !!a.danger);
            setClass(e, 'wide', !k);
            pos(e, xs[k], 0, wide[k]);
            el('action-i', e).innerHTML = drawing(a.icon);
            el('action-n', e, a.text);
        },
        fallback: 0,
        colKey: function (k) { return l[k].key; },
        act: function (k) { l[k].act(); }
    };
}
/** Links on one line: each takes the width of its text; when too long, the line slides to the left. */
export function linkRow(key: string, l: Button[], x: number, y: number, height: number): Row {
    var wide = l.map(function (b) { return textWidth(b.text, 26) + 48; }), xs = rest(wide, 16), k = l.length - 1, end = k < 0 ? 0 : xs[k] + wide[k];
    var R = buttonRow(key, l, Math.min(x, 1846 - end), y, 300, height), render = R.render;
    R.visibles = l.length;
    R.render = function (e, k) {
        pos(e, xs[k], 0, wide[k]);
        return render(e, k);
    };
    return R;
}
