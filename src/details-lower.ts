/** Lower part of a details screen: about, cast, similar titles. */
import { loadImage, cardRow } from './cards';
import { Context } from './context';
import { libraryScreen } from './library-screen';
import { overviewScreen } from './overview-screen';
import { el, pos } from './dom';
import { aboutTitle, Section } from './format';
import { Row } from './stack';
import { T } from './texts';
import { Item, Person } from './types';

const L = 200, H = 300, STEP = 224, WIDE = 1728, MAX = 24;
export const LOWER_KEYS = ['about', 'cast', 'similar'];
/** Year, running time, age rating in a frame, golden score, end time. */
export function paintInfo(e: HTMLElement, l: Section[]): void {
    e.textContent = '';
    l.forEach(function (p) {
        var s = document.createElement('span');
        s.className = 'info ' + (p.genre || '');
        s.textContent = p.text;
        e.appendChild(s);
    });
}
function aboutRow(cx: Context, it: Item, title: boolean): Row[] {
    var l = aboutTitle(it), h = 32 + l.length * 42, y = title ? 64 : 10;
    if (!l.length) return [];
    return [{
        key: 'about', title: title ? T.about : undefined, n: 1, x: 96, y: y, l: WIDE, h: h, step: WIDE, visibles: 1, height: y + h + 30,
        render: function (e) {
            e.classList.add('about');
            l.forEach(function (x, k) {
                pos(el('about-n', e, x.name), 26, 14 + k * 42, 220);
                pos(el('about-v', e, x.value), 260, 14 + k * 42, WIDE - 290);
            });
        },
        act: function () {
            cx.open(overviewScreen(it.Name, l.map(function (x) { return x.name + '\n' + x.value; }).join('\n\n')));
        }
    }];
}
/** Actors first, in the server's order; a person appears only once. */
export function cast(it: Item): Person[] {
    var people = it.People || [], watched: { [id: string]: boolean } = {};
    function actor(p: Person) { return p.Type === 'Actor' || p.Type === 'GuestStar'; }
    return people.filter(actor).concat(people.filter(function (p) { return !actor(p); })).filter(function (p) {
        if (watched[p.Id]) return false;
        return watched[p.Id] = true;
    }).slice(0, MAX);
}
function castRow(cx: Context, l: Person[]): Row {
    return {
        key: 'cast', title: T.cast, n: l.length, x: 96, y: 64, l: L, h: H + 80, step: STEP, visibles: 8, height: 64 + H + 100,
        render: function (e, k) {
            var p = l[k], b = pos(el('card', e), 0, 0, L, H), name = el('without', b, p.Name);
            pos(el('name', e, p.Name), 0, H + 16, L);
            pos(el('name2', e, p.Role || T.creditNames[p.Type || ''] || ''), 0, H + 48, L);
            return loadImage(cx, b, cx.api.portrait(p, L, H), 1, function (ok) { if (ok) name.style.display = 'none'; });
        },
        colKey: function (k) { return l[k].Id; },
        act: function (k) {
            cx.open(libraryScreen(cx, l[k].Name, 'sort.person', { personIds: l[k].Id, includeItemTypes: 'Movie,Series' }));
        }
    };
}
export function lowerRows(cx: Context, it: Item, similar: Item[], atTop?: boolean): Row[] {
    var l = aboutRow(cx, it, !!atTop), people = cast(it);
    if (people.length) l.push(castRow(cx, people));
    if (similar.length) l.push(cardRow(cx, 'similar', T.similar, similar, false, 96, function (i) { cx.details(i); }));
    l.forEach(function (R) { R.atTop = atTop; });
    return l;
}
