import { Cancelable } from './network';
import { buttonRow, cardRow, Button } from './cards';
import { Context, Screen } from './context';
import { el, pos } from './dom';
import { createStack, Row } from './stack';
import { Item } from './types';
import { reason, T } from './texts';
import { end } from './input-screen';

var LINES = ['abcdefghijklm', 'nopqrstuvwxyz', '0123456789éèà'];
export function searchScreen(cx: Context): Screen {
    var root = el('screen'), field = pos(el('field', root), 80, 40, 1760, 70);
    var frame = pos(el('frame', root), 0, 130, 1920, 950), stack = createStack(frame, 950, false), nothing = pos(el('empty', frame), 80, 400);
    var text = '', state = '', forUser = '', found: Item[] = [];
    var timer = 0, request: Cancelable | null = null, version = cx.version();

    function onKey(c: string): Button { return { text: c, act: function () { type(text + c); } }; }
    function rows(): Row[] {
        var l: Row[] = [];
        LINES.forEach(function (s, k) { l.push(buttonRow('k' + k, s.split('').map(onKey), 80, 6, 112, 84)); });
        l.push(buttonRow('cmd', [
            { text: T.space, act: function () { type(text + ' '); } },
            { text: T.erase, act: function () { type(text.slice(0, -1)); } },
            { text: T.clearAll, act: function () { type(''); } }
        ], 80, 6, 280, 100));
        l.forEach(function (r) { r.grid = true; });
        function group(key: string, title: string, type: string, landscape: boolean) {
            var g = found.filter(function (i) { return i.Type === type; });
            if (g.length) l.push(cardRow(cx, key + ':' + forUser, title, g, landscape, 80, cx.details));
        }
        group('films', T.films, 'Movie', false);
        group('series', T.series, 'Series', false);
        group('episodes', T.episodes, 'Episode', true);
        return l;
    }
    function show() {
        field.textContent = text ? end(text) + '▏' + (state === '…' ? '   ' + state : '') : T.enterTitle;
        nothing.textContent = state === '…' ? '' : state;
        stack.put(rows(), function (c) { return c.charAt(0) === 'k' || c === 'cmd'; });
    }
    function type(s: string) {
        text = s;
        if (timer) clearTimeout(timer);
        if (request) request.cancel();
        request = null;
        timer = 0;
        var q = s.trim();
        if (q.length < 2) {
            forUser = '';
            found = [];
            state = '';
            show();
            return;
        }
        state = '…';
        field.textContent = end(text) + '▏   …';
        timer = setTimeout(function () {
            timer = 0;
            search(q);
        }, 450);
    }
    function search(q: string) {
        version = cx.version();
        request = cx.api.search(q, function (e, l) {
            request = null;
            forUser = q;
            if (l) found = l;
            else if (!e) found = [];
            state = '';
            if (e) state = T.searchFailed(reason(e));
            else if (!found.length) state = T.noResult;
            show();
        });
    }
    show();
    return {
        el: root,
        name: 'search',
        onKey: function (t) {
            if (t === 'ok') {
                stack.act();
                return true;
            }
            return (t === 'up' || t === 'down' || t === 'left' || t === 'right') && stack.move(t);
        },
        show: function () {
            if (version === cx.version()) return;
            var q = text.trim();
            if (q.length > 1) search(q);
            else version = cx.version();
        },
        destroy: function () {
            if (timer) clearTimeout(timer);
            if (request) request.cancel();
            stack.clear();
        }
    };
}
