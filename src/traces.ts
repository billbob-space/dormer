/** Send-only traces, off unless set at build time. Never a token, a URL parameter or a request body. */
var T0 = Date.now(), SID = T0.toString(36);
var file: string[] = [], busy = false, address = '', idle = 0, keys: number[] = [];
function clean(s: any): string {
    return String(s)
        .replace(/\?[^\s"')]*/g, '?…')
        .replace(/\b(token|api_?key|password|pw|secret|authorization)\b["']?\s*[:=]\s*["']?[^\s"',;]+/gi, '$1=x')
        .replace(/[0-9a-f]{32,}/gi, function (m) { return m.slice(0, 6) + '…'; })
        .slice(0, 400);
}
export function trace(k: string, v?: any): void {
    if (!address) return;
    var when = new Date().toTimeString().slice(0, 8) + ' ' + SID + ' +' + ((Date.now() - T0) / 1000).toFixed(2);
    file.push(when + ' S|' + k + ' ' + clean(v === undefined ? '' : v));
    if (file.length > 400) file.shift();
}
function send() {
    if (busy || !file.length || Date.now() < idle) return;
    var n = file.length, x = new XMLHttpRequest();
    busy = true;
    x.open('POST', address, true);
    x.timeout = 8000;
    x.setRequestHeader('Content-Type', 'text/plain');
    x.onload = function () {
        busy = false;
        if (x.status === 200) file.splice(0, n);
        else idle = Date.now() + 60000;
    };
    x.onerror = x.ontimeout = function () {
        busy = false;
        idle = Date.now() + 60000;
    };
    x.send(file.slice(0, n).join('\n'));
}
export function startTraces(url: string): void {
    address = url;
    if (!url) return;
    setInterval(send, 2000);
    window.onerror = function (m, u, l) {
        trace('error', m + ' ' + String(u).split('/').pop() + ':' + l);
        return false;
    };
    var der = Date.now();
    setInterval(function () {
        var n = Date.now(), g = n - der - 250;
        der = n;
        if (g > 300) trace('freeze', g + 'ms');
    }, 250);
}
export function measureKey(name: string): void {
    if (!address) return;
    var d = Date.now(), raf = window.requestAnimationFrame || (window as any).webkitRequestAnimationFrame;
    if (!raf) return;
    raf(function () {
        var computed = Date.now() - d;
        raf(function () {
            var ms = Date.now() - d;
            keys.push(ms);
            if (ms > 150) trace('slow', ms + ' computed=' + computed + ' ' + name);
            if (keys.length < 20) return;
            keys.sort(function (a, b) { return a - b; });
            trace('keys', 'n=20 med=' + keys[10] + ' p95=' + keys[18] + ' max=' + keys[19]);
            keys = [];
        });
    });
}
