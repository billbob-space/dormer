/** Built-in test scenarios, chosen at build time (never remotely). Empty in production. */
import { Key } from './context';
import { trace } from './traces';
var NAMES: { [k: string]: Key | undefined } = {
    h: 'up', b: 'down', g: 'left', d: 'right', o: 'ok', r: 'back', a: 'forward', l: 'rewind', p: 'pause', j: 'playback'
};
/** Sequence of steps: `b*3` keys, `=2000` wait in ms, `?details` expected screen, `!` quit. */
export function playScenario(s: string, onKey: (t: Key) => void, screen: () => string, quit: () => void): void {
    var l = s.split(' '), i = 0;
    (function rest() {
        if (i >= l.length) {
            trace('scenario_done', '');
            return;
        }
        var e = l[i++], k = e.charAt(0), arg = e.slice(1);
        if (k === '=') {
            setTimeout(rest, +arg);
            return;
        }
        if (k === '?') {
            trace('expected', (screen().indexOf(arg) === 0 ? 'OK ' : 'KO ') + arg + ' seen=' + screen());
            rest();
            return;
        }
        if (k === '!') {
            trace('scenario_done', '');
            setTimeout(quit, 4000);
            return;
        }
        var n = +(e.split('*')[1] || 1), t = NAMES[k];
        (function rep() {
            if (n-- <= 0 || !t) {
                rest();
                return;
            }
            onKey(t);
            setTimeout(rep, 180);
        })();
    })();
}
