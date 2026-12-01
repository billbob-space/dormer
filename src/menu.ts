/** Choice panel on the right of the screen (sorting, filters, tracks, settings). */
import { setClass, el, pos, detach } from './dom';
import { Button, buttonRow } from './cards';
import { Key } from './context';
import { createStack, Row } from './stack';
import { T } from './texts';

/** `remaining`: the menu stays open after the choice, to try several. */
export interface Choice { key: string; text: string; active?: boolean; remaining?: boolean; act(): void; }
/** `columns`: choices side by side, several per line. */
export interface Group { title: string; choice: Choice[]; columns?: number; }
const WIDE = 700, VIEW = 920;
export function openMenu(root: HTMLElement, groups: () => Group[], closed: () => void) {
    var box = el('menu', root), help = pos(el('osdhelp', box), 60, 1024), dead = false, total = 0;
    var stack = createStack(pos(el('frame', box), 0, 48, 820, 960), VIEW, false, setHelp);
    function setHelp() {
        if (stack) help.textContent = (total > VIEW && stack.spot().r < stack.rows().length - 1 ? T.rest + '   ' : '') + T.menuHelp;
    }
    function close() {
        if (dead) return;
        dead = true;
        stack.clear();
        detach(box);
        setClass(root, 'menu-opened', false);
        closed();
    }
    function button(c: Choice): Button {
        return {
            key: c.key, text: (c.active ? '✓ ' : '') + c.text, active: c.active,
            act: function () {
                if (!c.remaining) close();
                c.act();
                if (c.remaining && !dead) put(false);
            }
        };
    }
    function put(startTime: boolean) {
        var l: Row[] = [], from = -1;
        groups().forEach(function (g) {
            var n = g.columns || 1;
            for (var k = 0; k < g.choice.length; k += n) {
                var c = g.choice.slice(k, k + n), r = buttonRow(g.title + c[0].key, c.map(button), 60, k ? 4 : 70, Math.floor((WIDE + 16) / n) - 16, k ? 76 : 140);
                r.grid = n > 1;
                if (!k) r.title = g.title;
                if (n === 1 && c[0].active && from < 0) from = l.length;
                l.push(r);
            }
        });
        total = l.reduce(function (s, r) { return s + r.height; }, 0);
        stack.put(l);
        if (startTime && from >= 0) stack.choose(from, 0);
        setHelp();
    }
    /* A single coloured element: the menu's. */
    setClass(root, 'menu-opened', true);
    put(true);
    return {
        close: close,
        onKey: function (t: Key) {
            if (t === 'back') close();
            else if (t === 'ok') stack.act();
            else if (t === 'up' || t === 'down' || t === 'left' || t === 'right') stack.move(t);
            return true;
        }
    };
}
export type Menu = ReturnType<typeof openMenu>;
