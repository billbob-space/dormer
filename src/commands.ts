/** Playback commands: drawn icons, a single choice, left and right. */
import { setClass, el, pos, detach } from './dom';
import { drawing, Icon } from './icons';
import { Direction } from './position';

export interface Command { key: string; text: string; icon: Icon; act(): void; }

/** Playback stays at the centre of the screen; the others sit around it, options on the right. */
export function places(keys: string[]): number[] {
    var m = keys.indexOf('pause'), options = keys.filter(function (c) { return c === 'sub' || c === 'audio' || c === 'chapters' || c === 'settings'; }).length;
    return keys.map(function (_c, k) { return k <= m || k < keys.length - options ? 960 + (k - m) * 140 : 1750 - (keys.length - 1 - k) * 140; });
}
export function createCommands(parent: HTMLElement) {
    var l: Command[] = [], nodes: { e: HTMLElement; spinner: HTMLElement; name: HTMLElement; icon: string }[] = [], here = 'pause';
    function rank(): number {
        for (var k = 0; k < l.length; k++) if (l[k].key === here) return k;
        return -1;
    }
    function choose(c: string) {
        here = c;
        nodes.forEach(function (n, k) { setClass(n.e, 'f', l[k].key === c); });
    }
    function clear() {
        nodes.forEach(function (n) { detach(n.e); });
        nodes = [];
        l = [];
    }
    return {
        choose: choose,
        clear: clear,
        /** Same list: only the icon and the name change. Choice gone: back to playback. */
        put: function (n: Command[]) {
            function keys(x: Command[]) { return x.map(function (c) { return c.key; }).join(); }
            if (keys(n) !== keys(l)) {
                clear();
                places(n.map(function (c) { return c.key; })).forEach(function (x, k) {
                    var e = pos(el('command' + (n[k].key === 'pause' ? ' big' : ''), parent), x - 70, 0, 140);
                    nodes.push({ e: e, spinner: el('command-i', e), name: el('command-n', e), icon: '' });
                });
            }
            l = n;
            l.forEach(function (c, k) {
                var v = nodes[k];
                v.name.textContent = c.text;
                if (v.icon !== c.icon) v.spinner.innerHTML = drawing(c.icon);
                v.icon = c.icon;
            });
            choose(rank() < 0 ? 'pause' : here);
        },
        move: function (s: Direction) {
            var k = rank() + (s === 'right' ? 1 : -1);
            if (l[k]) choose(l[k].key);
        },
        act: function () {
            var k = rank();
            if (k >= 0) l[k].act();
        }
    };
}
