/** On-screen keyboard: address, name, password. The text goes nowhere but to `done`. */
import { Button, buttonRow } from './cards';
import { Screen } from './context';
import { el, pos } from './dom';
import { createStack, Row } from './stack';
import { T } from './texts';

/** Address fragments, to avoid typing them one character at a time. */
const PIECES = ['192.168.', ':8096', 'http://', 'https://'];
const DIGITS = ['0123456789.-_', ':/@~+=%#&!?*$[]'];
const LINES = ['abcdefghijklm', 'nopqrstuvwxyz', '0123456789.-_', ':/@~+=%#&!?*$', '\'"(),;<>[]{}', '|^`\\éèàçùêôîû'];
/** End of a text too long for the field. */
export function end(t: string): string { return t.length > 70 ? '…' + t.slice(-70) : t; }
export function inputScreen(title: string, value: string, mask: boolean, done: (text: string) => void, close: () => void, address?: boolean, max?: number): Screen {
    var root = el('screen'), text = value, caps = false;
    pos(el('header', root, title), 80, 40, 1760);
    var field = pos(el('field', root), 80, 120, 1760, 70), frame = pos(el('frame', root), 0, 220, 1920, 860), stack = createStack(frame, 860, false);
    function paint() {
        var t = text;
        if (mask) t = t.replace(/[\s\S]/g, '•');
        field.textContent = end(t) + '▏';
    }
    function button(c: string): Button {
        return {
            key: c.toLowerCase(), text: c,
            act: function () {
                if (!max || text.length < max) text += c;
                paint();
            }
        };
    }
    function rows(): Row[] {
        function line(s: string, k: number) { return buttonRow('k' + k + caps, (caps ? s.toUpperCase() : s).split('').map(button), 80, 6, 112, 84); }
        var l = (address ? DIGITS.concat(LINES.slice(0, 2)) : LINES).map(line);
        if (address) l.unshift(buttonRow('pieces', PIECES.map(button), 80, 6, 280, 84));
        l.push(buttonRow('cmd', [
            { key: 'confirm', text: T.confirm, act: function () {
                var t = text;
                text = '';
                close();
                done(t);
            } },
            { key: 'caps', text: T.capitals, active: caps, act: function () {
                caps = !caps;
                stack.put(rows());
            } },
            { key: 'space', text: T.space, act: function () {
                if (!max || text.length < max) text += ' ';
                paint();
            } },
            { key: 'erase', text: T.erase, act: function () {
                text = text.slice(0, -1);
                paint();
            } },
            { key: 'clear', text: T.clearAll, act: function () {
                text = '';
                paint();
            } }
        ], 80, 16, 280, 110));
        l.forEach(function (r) { r.grid = true; });
        return l;
    }
    paint();
    stack.put(rows());
    return {
        el: root,
        name: 'input',
        onKey: function (t) {
            if (t === 'ok') {
                stack.act();
                return true;
            }
            return (t === 'up' || t === 'down' || t === 'left' || t === 'right') && stack.move(t);
        },
        destroy: function () {
            text = '';
            stack.clear();
        }
    };
}
