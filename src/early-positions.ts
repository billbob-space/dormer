/** Early positions the server forgets (it saves nothing below 5% of the running time): kept on the TV. */
import { Cache } from './cache';
import { Item } from './types';

interface EarlyPosition { t: number; le: number; s?: string; }
const KEY = 'earlyPositions', PART = 0.1, MINIMUM = 100000000, MAX = 60, DAYS = 60 * 86400000;

export function createEarlyPositions(cache: Cache, now: () => number) {
    var l: { [id: string]: EarlyPosition } = cache.read<{ [id: string]: EarlyPosition }>(KEY) || {};
    function forget(id: string) {
        var n = 0;
        for (var k in l) {
            if (k !== id && l[k].s !== id) continue;
            delete l[k];
            n++;
        }
        if (n) cache.write(KEY, l);
    }
    return {
        /** A title, or every episode of a series. */
        forget: forget,
        clear: function () {
            l = {};
            cache.forget(KEY);
        },
        note: function (i: Item, ticks: number, duration: number) {
            var id = i.Id;
            if (ticks < MINIMUM || !duration || ticks > duration * PART) return forget(id);
            l[id] = { t: ticks, le: now(), s: i.SeriesId };
            var ids = Object.keys(l).sort(function (a, b) { return l[b].le - l[a].le; });
            ids.forEach(function (k, n) { if (n >= MAX || now() - l[k].le > DAYS) delete l[k]; });
            cache.write(KEY, l);
        },
        /** The server is always right, unless it has nothing and the title is not watched. */
        complete: function (i: Item, recentEnough: boolean) {
            var c = l[i.Id], u = i.UserData || (i.UserData = {});
            if (c && (now() - c.le > DAYS || recentEnough && (u.Played || u.PlaybackPositionTicks && u.PlaybackPositionTicks !== c.t))) {
                forget(i.Id);
                return;
            }
            if (c && !u.PlaybackPositionTicks && !u.Played) u.PlaybackPositionTicks = c.t;
        }
    };
}
