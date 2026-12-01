/** Image queue: limited number, visible ones first, new request after a failure or silence. */
interface Loader { src: string; onload: any; onerror: any; }
/** Replaces the URL to interrupt a load without a request. */
const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
interface Task { url: string; prio: number; n: number; dead: boolean; token: number; halt: (() => void) | null; done: (ok: boolean) => void; }
export function createQueue(factory: () => Loader, wait: (f: () => void, ms: number) => void, max: number, timeout: number, tries: number) {
    var waiting: Task[] = [], running = 0;
    function take(): Task | null {
        var k = -1;
        for (var i = 0; i < waiting.length; i++) if (k < 0 || waiting[i].prio < waiting[k].prio) k = i;
        return k < 0 ? null : waiting.splice(k, 1)[0];
    }
    function rest() {
        while (running < max) {
            var t = take();
            if (!t) return;
            if (!t.dead) launch(t);
        }
    }
    function launch(t: Task) {
        var im = factory(), watched = false, self = ++t.token;
        running++;
        t.n++;
        function end(ok: boolean) {
            if (watched || self !== t.token) return;
            watched = true;
            running--;
            t.halt = null;
            im.onload = im.onerror = null;
            if (!ok) im.src = EMPTY;
            if (!t.dead) {
                if (ok || t.n >= tries) t.done(ok);
                else wait(restore, 800 * t.n);
            }
            rest();
        }
        function restore() {
            if (t.dead) return;
            waiting.push(t);
            rest();
        }
        t.halt = function () { end(false); };
        im.onload = function () { end(true); };
        im.onerror = function () { end(false); };
        wait(function () { end(false); }, timeout);
        im.src = t.url;
    }
    return {
        ask: function (url: string, prio: number, done: (ok: boolean) => void) {
            var t: Task = { url: url, prio: prio, n: 0, dead: false, token: 0, halt: null, done: done };
            waiting.push(t);
            rest();
            return {
                cancel: function () {
                    t.dead = true;
                    if (t.halt) {
                        t.halt();
                        return;
                    }
                    var k = waiting.indexOf(t);
                    if (k >= 0) waiting.splice(k, 1);
                }
            };
        },
        state: function () { return { running: running, waiting: waiting.length }; }
    };
}
export type Queue = ReturnType<typeof createQueue>;
