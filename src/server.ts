/** Server address typed by the user: attempts in order, assuming nothing. */
import { Cancelable, HttpRequest } from './network';
import { header } from './api';
import { T } from './texts';

export interface ServerInfo { address: string; name: string; version: string; }
export function candidates(input: string): string[] {
    var s = input.trim().replace(/\/web([\/#?].*)?$/i, '').replace(/\/+$/, '');
    if (!s) return [];
    if (/^https?:\/\//i.test(s)) return [s];
    var host = s.split('/')[0], path = s.slice(host.length);
    if (/:\d+$/.test(host)) return ['http://' + s, 'https://' + s];
    return ['https://' + s, 'http://' + s, 'http://' + host + ':8096' + path];
}
/** Form checked before sending anything: an absurd address leaves the TV's WebKit silent until the timeout. */
export function valid(address: string): boolean {
    var m = /^https?:\/\/(\[[0-9a-f:.]+(?:%[0-9a-z]+)?\]|[^\s\/:@?#\[\]]+)(:(\d{1,5}))?(\/[^\s?#]*)?$/i.exec(address);
    return !!m && (!m[3] || (+m[3] > 0 && +m[3] < 65536));
}
export function findServer(httpRequest: HttpRequest, input: string, device: string, version: string, done: (i: ServerInfo | null, e: string) => void): Cancelable {
    var l = candidates(input), stopped = false, busy: Cancelable | null = null, last = T.emptyAddress;
    function rest() {
        if (stopped) return;
        var address = l.shift();
        if (!address) return done(null, last);
        if (!valid(address)) {
            last = 'address';
            return rest();
        }
        busy = httpRequest<any>({
            url: address + '/System/Info/Public', headers: { Authorization: header({ device: device }, version), Accept: 'application/json' }, timeout: 8000, tries: 1
        }, function (e, v) {
            if (stopped) return;
            if (e || !v || !v.Id) {
                last = e || T.notJellyfin;
                return rest();
            }
            done({ address: address!, name: v.ServerName || address!, version: v.Version || '' }, '');
        });
    }
    rest();
    return {
        cancel: function () {
            stopped = true;
            if (busy) busy.cancel();
        }
    };
}
