/** Startup animation: a short text, drawn letter by letter, then crossed by beams of light. */
import { afterPaint, el, pos, detach } from './dom';
import { trace } from './traces';

export const STARTUP_DURATION = 3400, STARTUP_MAX_LENGTH = 14;
const ROUND_SIZE = 'M47.5 28Q47.5 8.5 28 8.5Q8.5 8.5 8.5 28L8.5 72Q8.5 91.5 28 91.5Q47.5 91.5 47.5 72Z';
/* Condensed capitals drawn for this app, as 17-wide strokes on a height of 100: width, then path. */
const LETTERS: { [c: string]: [number, string] } = {
    A: [60, 'M8 104L26 6L34 6L52 104M16 69L44 69'],
    B: [56, 'M8.5 48L34 48Q46 48 46 36L46 22Q46 8.5 34 8.5L8.5 8.5L8.5 91.5L34 91.5Q47.5 91.5 47.5 78L47.5 62Q47.5 48 34 48'],
    C: [56, 'M47.5 36L47.5 28Q47.5 8.5 28 8.5Q8.5 8.5 8.5 28L8.5 72Q8.5 91.5 28 91.5Q47.5 91.5 47.5 72L47.5 64'],
    D: [56, 'M8.5 8.5L28 8.5Q47.5 8.5 47.5 28L47.5 72Q47.5 91.5 28 91.5L8.5 91.5Z'],
    E: [50, 'M50 8.5L8.5 8.5L8.5 91.5L50 91.5M8.5 49L44 49'],
    F: [49, 'M49 8.5L8.5 8.5L8.5 104M8.5 50L42 50'],
    G: [56, 'M47.5 34L47.5 28Q47.5 8.5 28 8.5Q8.5 8.5 8.5 28L8.5 72Q8.5 91.5 28 91.5Q47.5 91.5 47.5 72L47.5 54L28 54'],
    H: [56, 'M8.5 0L8.5 104M47.5 0L47.5 104M8.5 50L47.5 50'],
    I: [17, 'M8.5 0L8.5 104'],
    J: [50, 'M41.5 0L41.5 72Q41.5 91.5 25 91.5Q8.5 91.5 8.5 72L8.5 64'],
    K: [58, 'M8.5 0L8.5 104M50 -6L14 54M22 42L50 106'],
    L: [48, 'M8.5 0L8.5 91.5L48 91.5'],
    M: [76, 'M8.5 104L8.5 0L38 72L67.5 0L67.5 104'],
    N: [60, 'M8.5 104L8.5 0L51.5 100L51.5 -4'],
    O: [56, ROUND_SIZE],
    P: [55, 'M8.5 104L8.5 8.5L31 8.5Q46.5 8.5 46.5 24L46.5 40Q46.5 56 31 56L8.5 56'],
    Q: [58, ROUND_SIZE + 'M30 70L54 104'],
    R: [56, 'M8.5 104L8.5 8.5L31 8.5Q46.5 8.5 46.5 24L46.5 38Q46.5 54 31 54L8.5 54M28 54L49 106'],
    S: [56, 'M47.5 34L47.5 28Q47.5 8.5 28 8.5Q8.5 8.5 8.5 27Q8.5 41 28 50Q47.5 59 47.5 73Q47.5 91.5 28 91.5Q8.5 91.5 8.5 72L8.5 66'],
    T: [54, 'M0 8.5L54 8.5M27 8.5L27 104'],
    U: [56, 'M8.5 0L8.5 72Q8.5 91.5 28 91.5Q47.5 91.5 47.5 72L47.5 0'],
    V: [58, 'M8 -6L29 92L50 -6'],
    W: [82, 'M8 -6L25 92L41 16L57 92L74 -6'],
    X: [58, 'M8 -6L50 106M50 -6L8 106'],
    Y: [58, 'M8 -6L29 54L50 -6M29 48L29 104'],
    Z: [52, 'M4 8.5L42 8.5L10 91.5L50 91.5'],
    0: [56, ROUND_SIZE],
    1: [34, 'M2 22L25.500 10L25.500 104'],
    2: [54, 'M8.5 32Q8.5 8.5 27 8.5Q45.500 8.5 45.500 28Q45.500 46 12 91.5L50 91.5'],
    3: [56, 'M8.5 28Q8.5 8.5 28 8.5Q46 8.5 46 28Q46 47 24 47Q47.5 47 47.5 70Q47.5 91.5 28 91.5Q8.5 91.5 8.5 72'],
    4: [56, 'M40 104L40 6L8 68L54 68'],
    5: [56, 'M48 8.5L12 8.5L12 46L28 43Q47.5 43 47.5 67Q47.5 91.5 28 91.5Q8.5 91.5 8.5 74'],
    6: [56, 'M46 28Q46 8.5 28 8.5Q8.5 8.5 8.5 30L8.5 72Q8.5 91.5 28 91.5Q47.5 91.5 47.5 70Q47.5 48 28 48Q8.5 48 8.5 68'],
    7: [52, 'M2 8.5L44 8.5L22 106'],
    8: [56, 'M28 47Q10 47 10 28Q10 8.5 28 8.5Q46 8.5 46 28Q46 47 28 47Q8.5 47 8.5 69Q8.5 91.5 28 91.5Q47.5 91.5 47.5 69Q47.5 47 28 47'],
    9: [56, 'M10 72Q10 91.5 28 91.5Q47.5 91.5 47.5 70L47.5 28Q47.5 8.5 28 8.5Q8.5 8.5 8.5 30Q8.5 52 28 52Q47.5 52 47.5 32'],
    '-': [36, 'M2 52L34 52'],
    '.': [17, 'M0 91.5L17 91.5'],
    '!': [17, 'M8.5 0L8.5 66M0 91.5L17 91.5'],
    ' ': [26, '']
};
const UNACCENTED: { [c: string]: string } = {};
['AÀÁÂÃÄÅ', 'CÇ', 'EÈÉÊË', 'IÌÍÎÏ', 'NÑ', 'OÒÓÔÕÖ', 'UÙÚÛÜ', 'YŸÝ'].forEach(function (s) {
    s.split('').forEach(function (c) { UNACCENTED[c] = s.charAt(0); });
});

/** Never set, or emptied: no animation. */
export function cleanStartup(t: any): string {
    return typeof t === 'string' ? t.replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, STARTUP_MAX_LENGTH) : '';
}
export interface Letter { x: number; l: number; trace: string; down: [number, number]; }
/** Letters placed side by side, shorter towards the centre (arched bottom). Nothing if a sign is not drawn. */
export function lettersOf(text: string): { wide: number; letters: Letter[] } | null {
    var chars = text.toUpperCase().split(''), x = 0, l: Letter[] = [];
    for (var k = 0; k < chars.length; k++) {
        var d = LETTERS[UNACCENTED[chars[k]] || chars[k]];
        if (!d) return null;
        l.push({ x: x, l: d[0], trace: d[1], down: [0, 0] });
        x += d[0] + 10;
    }
    var wide = x - 10, middle = wide / 2;
    function height(a: number) { return 1 - 0.2 * (1 - Math.pow((a - middle) / middle, 2)); }
    l.forEach(function (e) {
        e.down = [100 * height(e.x), 100 * height(e.x + e.l)];
        e.trace = e.trace.replace(/(-?[\d.]+) (-?[\d.]+)/g, function (_, a, b) { return a + ' ' + (+b * height(e.x + +a)).toFixed(1); });
    });
    return { wide: wide, letters: l };
}
/** Beams: same places every time, no randomness. */
const TINTS = ['255,60,50', '255,120,60', '225,30,90', '150,40,200', '60,90,255', '255,200,120'];
export interface Startup { finish(): void; }
export function playStartup(text: string, done: () => void): Startup {
    var root = el('startup', document.body), word = el('sword', root), d = lettersOf(text), dead = false, timer = setTimeout(finish, STARTUP_DURATION);
    var startTime = Date.now(), images = 0, worst = 0, last = startTime;
    (function countItems() {
        afterPaint(function () {
            var d = Date.now();
            images++;
            worst = Math.max(worst, d - last);
            last = d;
            if (!dead) countItems();
        });
    })();
    function finish() {
        if (dead) return;
        dead = true;
        trace('startup_animation', images * 2 + ' images ' + (Date.now() - startTime) + 'ms worst ' + worst + 'ms');
        clearTimeout(timer);
        detach(root);
        done();
    }
    if (d) {
        var e = Math.min(3, 1400 / d.wide), h = e * 1.35, wide = d.wide * e, n = d.letters.length;
        pos(word, (1920 - wide) / 2, 540 - 45 * h, wide, 100 * h);
        d.letters.forEach(function (x, k) {
            if (!x.trace) return;
            var c = pos(el('sletter', word), x.x * e, 0, x.l * e, 100 * h);
            c.style.webkitAnimationDelay = (200 + 70 * Math.abs(k - (n - 1) / 2)) + 'ms';
            c.innerHTML = '<svg width="' + (x.l * e).toFixed(1) + '" height="' + (100 * h).toFixed(1) + '" preserveAspectRatio="none" viewBox="0 0 ' + x.l + ' 100"><clipPath id="dl' + k + '"><path d="M0 0H' + x.l + 'V' + x.down[1].toFixed(1) + 'L0 ' + x.down[0].toFixed(1) + 'Z"/></clipPath><path clip-path="url(#dl' + k + ')" d="' + x.trace + '" fill="none" stroke="currentColor" stroke-width="17" stroke-miterlimit="12"/></svg>';
        });
    } else {
        /* Alphabet not drawn: the TV's own font. */
        pos(word, 0, 440, 1920, 200);
        el('stext', word, text);
    }
    for (var k = 0; k < 26; k++) {
        var f = pos(el('sbeam ' + (k % 2 ? 'g' : 'd'), root), 130 + k * 64 + k * 37 % 41, 0, 5 + k * 23 % 30, 1080), t = TINTS[k * 5 % 6];
        f.style.background = '-webkit-linear-gradient(top,rgba(' + t + ',0),rgba(' + t + ',.85) ' + (20 + k * 13 % 25) + '%,rgba(' + t + ',.85) ' + (55 + k * 17 % 25) + '%,rgba(' + t + ',0))';
        f.style.webkitAnimationDelay = (1750 + k * 29 % 260) + 'ms';
    }
    return { finish: finish };
}
