/** JSON requests: timeout, retries of reads; a write is only retried when asked for. */
import { Callback } from './types';

export interface Request { method?: string; url: string; body?: any; headers: { [k: string]: string }; timeout?: number; tries?: number; }
export interface Cancelable { cancel(): void; }

export function createNetwork(factory: () => XMLHttpRequest, wait: (f: () => void, ms: number) => void) {
    return function httpRequest<T>(d: Request, cb: Callback<T>): Cancelable {
        var method = d.method || 'GET', remaining = d.tries || (method === 'GET' ? 3 : 1);
        var done = false, current: XMLHttpRequest | null = null, n = 0;
        function finishAll(e: string | null, v?: T) {
            if (done) return;
            done = true;
            current = null;
            cb(e, v);
        }
        function tryOnce() {
            if (done) return;
            var x = current = factory();
            remaining--;
            n++;
            var watched = false;
            try { x.open(method, d.url, true); } catch (e) { return failure('address', true); }
            x.timeout = d.timeout || 12000;
            for (var k in d.headers) x.setRequestHeader(k, d.headers[k]);
            if (d.body !== undefined) x.setRequestHeader('Content-Type', 'application/json');
            function failure(reason: string, permanent: boolean) {
                if (watched || done) return;
                watched = true;
                if (permanent || remaining <= 0) finishAll(reason);
                else wait(tryOnce, 400 * n);
            }
            x.onload = function () {
                if (watched || done) return;
                if (x.status < 200 || x.status >= 300) return failure('http ' + x.status, x.status >= 400 && x.status < 500 && x.status !== 408 && x.status !== 429);
                var v: any = undefined;
                if (x.responseText) {
                    try { v = JSON.parse(x.responseText); } catch (e) { return failure('json', true); }
                }
                watched = true;
                finishAll(null, v);
            };
            x.onerror = function () { failure('network', false); };
            x.ontimeout = function () { failure('timeout', false); };
            x.onabort = function () { failure('network', false); };
            try { x.send(d.body === undefined ? null : JSON.stringify(d.body)); } catch (e) { failure('network', false); }
        }
        tryOnce();
        return {
            cancel: function () {
                if (done) return;
                done = true;
                if (current) current.abort();
            }
        };
    };
}
export type HttpRequest = ReturnType<typeof createNetwork>;
