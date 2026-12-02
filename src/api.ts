/** Jellyfin API as used by Dormer. With `writable` = false, every write is dropped before leaving. */
import { Account, Item, PlaybackInfo, List, Person, Callback, Source } from './types';
import { Cancelable, HttpRequest } from './network';
import { profile } from './profile';
import { T } from './texts';

export type Params = { [k: string]: string | number | boolean | undefined };
export function queryString(p: Params): string {
    var l: string[] = [];
    for (var k in p) if (p[k] !== undefined && p[k] !== '') l.push(k + '=' + encodeURIComponent(String(p[k])));
    return l.length ? '?' + l.join('&') : '';
}
export function header(c: { device: string; token?: string }, version: string): string {
    var token = c.token ? ', Token="' + c.token + '"' : '';
    return 'MediaBrowser Client="Dormer", Device="Samsung Smart TV", DeviceId="' + c.device + '", Version="' + version + '"' + token;
}
var RICH = 'PrimaryImageAspectRatio,Overview,Genres', FIELDS = 'PrimaryImageAspectRatio', IMAGES = 'Primary,Backdrop,Thumb,Logo';
interface PlaybackRequest { from: number; audio?: number; sub?: number; source?: string; direct?: boolean; }
export interface Progression {
    item: string;
    source: string;
    session: string;
    ticks: number;
    pause: boolean;
    method: string;
    audio?: number;
    sub?: number;
}

function named(x: any): boolean { return !!x && typeof x === 'object' && typeof x.Name === 'string' && !!x.Name.trim(); }
function cleanList(l: any, ok: (x: any) => boolean): any { return Array.isArray(l) ? l.filter(ok) : undefined; }
/** What the display always relies on: an id, a name, no `null`. */
export function sanitize(i: any): Item | null {
    if (!i || typeof i !== 'object' || typeof i.Id !== 'string' || !i.Id) return null;
    for (var k in i) if (i[k] === null) delete i[k];
    if (typeof i.Name !== 'string' || !i.Name.trim()) i.Name = T.untitled;
    if (i.MediaSources) i.MediaSources = Array.isArray(i.MediaSources) ? i.MediaSources.filter(function (s: any) { return !!s && typeof s === 'object'; }) : undefined;
    ['Genres', 'Tags'].forEach(function (c) { if (i[c]) i[c] = cleanList(i[c], function (x) { return typeof x === 'string' && !!x; }); });
    if (i.People) i.People = cleanList(i.People, function (x) { return named(x) && typeof x.Id === 'string'; });
    if (i.Studios) i.Studios = cleanList(i.Studios, named);
    return i;
}
function cleanAll(v: any): Item[] | undefined {
    var l = v && (Array.isArray(v) ? v : v.Items);
    return Array.isArray(l) ? l.map(sanitize).filter(function (x) { return !!x; }) as Item[] : undefined;
}
function render(cb: Callback<Item[]>) {
    return function (e: string | null, v?: any) {
        var l = e ? undefined : cleanAll(v);
        cb(e || (l ? null : 'json'), l);
    };
}
export function createApi(httpRequest: HttpRequest, c: Account, version: string, writable: boolean) {
    var h = { Authorization: header(c, version), Accept: 'application/json' };
    function read<T>(path: string, p: Params, cb: Callback<T>): Cancelable {
        return httpRequest<T>({ url: c.server + path + queryString(p), headers: h }, cb);
    }
    function write<T>(method: string, path: string, body: any, cb: Callback<T>, timeout?: number, tries?: number): void {
        if (!writable) {
            cb(null);
            return;
        }
        httpRequest<T>({ method: method, url: c.server + path, body: body, headers: h, timeout: timeout, tries: tries }, cb);
    }
    function mark(path: string, id: string, yes: boolean, cb: Callback<any>): void {
        write(yes ? 'POST' : 'DELETE', path + id + '?userId=' + c.user, undefined, cb);
    }
    function list(path: string, p: Params, cb: Callback<Item[]>): Cancelable {
        p.userId = c.user;
        p.fields = p.fields || FIELDS;
        p.enableImageTypes = IMAGES;
        p.imageTypeLimit = 1;
        return read<List | Item[]>(path, p, render(cb));
    }
    function image(id: string, type: string, p: Params): string { return c.server + '/Items/' + id + '/Images/' + type + queryString(p); }
    /** Image filling a frame of the given size. */
    function filled(id: string, type: string, l: number, ht: number, quality: number, tag: string): string {
        return image(id, type, { fillWidth: l, fillHeight: ht, quality: quality, tag: tag });
    }
    function logo(id: string, tag: string): string { return image(id, 'Logo', { maxWidth: 640, maxHeight: 200, quality: 90, tag: tag }); }
    return {
        self: function (cb: Callback<{ Name?: string }>) { return read<{ Name?: string }>('/Users/Me', {}, cb); },
        views: function (cb: Callback<Item[]>) {
            return read<List>('/UserViews', { userId: c.user }, render(cb));
        },
        resume: function (cb: Callback<Item[]>) {
            return list('/UserItems/Resume', { fields: RICH, limit: 16, mediaTypes: 'Video', enableTotalRecordCount: false }, cb);
        },
        nextUp: function (cb: Callback<Item[]>, series?: string) {
            return list('/Shows/NextUp', { fields: RICH, limit: series ? 1 : 16, seriesId: series, enableResumable: !!series, enableTotalRecordCount: false }, cb);
        },
        recent: function (parent: string, cb: Callback<Item[]>) {
            return list('/Items/Latest', { fields: RICH, parentId: parent, limit: 16 }, cb);
        },
        page: function (p: Params, cb: Callback<List>) {
            p.userId = c.user;
            p.fields = FIELDS;
            p.enableImageTypes = IMAGES;
            p.imageTypeLimit = 1;
            p.recursive = true;
            p.collapseBoxSetItems = false;
            return read<List>('/Items', p, function (e, v) {
                if (e || !v || !Array.isArray(v.Items)) return cb(e || 'json');
                /* An unreadable title keeps its slot: the ones after it do not shift. */
                var l = v.Items.map(sanitize) as Item[];
                cb(null, { Items: l, TotalRecordCount: typeof v.TotalRecordCount === 'number' ? v.TotalRecordCount : l.length });
            });
        },
        item: function (id: string, cb: Callback<Item>) {
            return read<Item>('/Items/' + id, { userId: c.user }, function (e, v) {
                var i = e ? null : sanitize(v);
                cb(e || (i ? null : 'json'), i || undefined);
            });
        },
        similar: function (id: string, cb: Callback<Item[]>) { return list('/Items/' + id + '/Similar', { limit: 12 }, cb); },
        seasons: function (series: string, cb: Callback<Item[]>) {
            return list('/Shows/' + series + '/Seasons', {}, cb);
        },
        episodes: function (series: string, season: string | undefined, cb: Callback<Item[]>) {
            return list('/Shows/' + series + '/Episodes', { seasonId: season, fields: 'Overview,PrimaryImageAspectRatio' }, cb);
        },
        /** Everything a deletion of the show or season would erase, with the files. */
        contents: function (series: string, season: string | undefined, cb: Callback<Item[]>) {
            return list('/Shows/' + series + '/Episodes', { seasonId: season, fields: 'MediaSources', isMissing: 'false' }, cb);
        },
        following: function (series: string, episode: string, cb: Callback<Item[]>) {
            return list('/Shows/' + series + '/Episodes', { startItemId: episode, limit: 2, isMissing: 'false' }, cb);
        },
        /** The episode and its two neighbours, across seasons. */
        neighbors: function (series: string, episode: string, cb: Callback<Item[]>) {
            return list('/Shows/' + series + '/Episodes', { adjacentTo: episode, isMissing: 'false' }, cb);
        },
        /** Intro, recap, outro; unknown to older servers. */
        segments: function (id: string, cb: Callback<any[]>) {
            return httpRequest<any>({ url: c.server + '/MediaSegments/' + id, headers: h, tries: 1 }, function (e, v) { cb(e, v && v.Items); });
        },
        thumbnail: function (id: string, width: number, n: number, source: string): string {
            return c.server + '/Videos/' + id + '/Trickplay/' + width + '/' + n + '.jpg' + queryString({ mediaSourceId: source, ApiKey: c.token });
        },
        search: function (text: string, cb: Callback<Item[]>) {
            return list('/Items', {
                searchTerm: text, recursive: true, includeItemTypes: 'Movie,Series,Episode', limit: 48, enableTotalRecordCount: false
            }, cb);
        },
        genres: function (p: Params, cb: Callback<string[]>) {
            return read<{ Genres?: string[] }>('/Items/Filters', {
                userId: c.user, parentId: p['parentId'], includeItemTypes: p['includeItemTypes']
            }, function (e, v) { cb(e, v && v.Genres || []); });
        },
        /** Permanent. Sent once, never retried. */
        remove: function (id: string, cb: Callback<any>) {
            if (writable) write('DELETE', '/Items/' + id, undefined, cb, 60000, 1);
            else cb('writes disabled');
        },
        favorite: function (id: string, yes: boolean, cb: Callback<any>) { mark('/UserFavoriteItems/', id, yes, cb); },
        watched: function (id: string, yes: boolean, cb: Callback<any>) { mark('/UserPlayedItems/', id, yes, cb); },
        playbackInfo: function (id: string, d: PlaybackRequest, cb: Callback<PlaybackInfo>) {
            write<PlaybackInfo>('POST', '/Items/' + id + '/PlaybackInfo?userId=' + c.user, {
                UserId: c.user,
                DeviceProfile: profile,
                StartTimeTicks: d.from,
                AutoOpenLiveStream: true,
                MaxStreamingBitrate: profile.MaxStreamingBitrate,
                AudioStreamIndex: d.audio,
                SubtitleStreamIndex: d.sub,
                MediaSourceId: d.source,
                EnableDirectPlay: d.direct !== false,
                EnableDirectStream: d.direct !== false
            }, cb, 30000);
        },
        playbackUrl: function (id: string, s: Source, session: string): { url: string; transcode: boolean } | null {
            if (s.SupportsDirectPlay) {
                var path = '/Videos/' + id + '/stream.' + (s.Container || 'mkv').split(',')[0];
                var p = { static: true, mediaSourceId: s.Id, deviceId: c.device, ApiKey: c.token, playSessionId: session, Tag: s.ETag };
                return { transcode: false, url: c.server + path + queryString(p) };
            }
            return s.TranscodingUrl ? { transcode: true, url: c.server + s.TranscodingUrl } : null;
        },
        subtitles: function (id: string, source: string, n: number, cb: Callback<{ TrackEvents: any[] }>) {
            return httpRequest<{ TrackEvents: any[] }>({
                url: c.server + '/Videos/' + id + '/' + source + '/Subtitles/' + n + '/0/Stream.js', headers: h, timeout: 120000, tries: 1
            }, cb);
        },
        signal: function (what: '' | '/Progress' | '/Stopped', p: Progression, done?: (e: string | null) => void) {
            write('POST', '/Sessions/Playing' + what, {
                ItemId: p.item,
                MediaSourceId: p.source,
                PlaySessionId: p.session,
                PositionTicks: p.ticks,
                IsPaused: p.pause,
                PlayMethod: p.method,
                AudioStreamIndex: p.audio,
                SubtitleStreamIndex: p.sub,
                CanSeek: true,
                EventName: what === '/Progress' ? 'timeupdate' : undefined
            }, function (e) { if (done) done(e); }, undefined, what === '/Stopped' ? 3 : 1);
        },
        stopTranscoding: function (session: string) {
            var p = { deviceId: c.device, playSessionId: session };
            write('DELETE', '/Videos/ActiveEncodings' + queryString(p), undefined, function () { /* nothing to follow up */ });
        },
        portrait: function (p: Person, l: number, ht: number): string {
            return p.PrimaryImageTag ? filled(p.Id, 'Primary', l, ht, 90, p.PrimaryImageTag) : '';
        },
        poster: function (i: Item, l: number, ht: number): string {
            var tag = i.ImageTags && i.ImageTags['Primary'], seriesUrl = '';
            if (i.SeriesId && i.SeriesPrimaryImageTag) seriesUrl = filled(i.SeriesId, 'Primary', l, ht, 96, i.SeriesPrimaryImageTag);
            if (i.Type === 'Episode' && seriesUrl) return seriesUrl;
            if (tag) return filled(i.Id, 'Primary', l, ht, 96, tag);
            return i.Type === 'Season' ? seriesUrl : '';
        },
        landscape: function (i: Item, l: number, ht: number): string {
            var t = i.ImageTags || {};
            if (i.Type === 'Episode' && t['Primary']) return filled(i.Id, 'Primary', l, ht, 96, t['Primary']);
            if (t['Thumb']) return filled(i.Id, 'Thumb', l, ht, 96, t['Thumb']);
            if (i.BackdropImageTags && i.BackdropImageTags[0]) return filled(i.Id, 'Backdrop/0', l, ht, 96, i.BackdropImageTags[0]);
            return t['Primary'] ? filled(i.Id, 'Primary', l, ht, 96, t['Primary']) : '';
        },
        backdrop: function (i: Item, l: number, ht: number): string {
            var parent = i.ParentBackdropItemId, tags = i.ParentBackdropImageTags;
            if (i.BackdropImageTags && i.BackdropImageTags[0]) return filled(i.Id, 'Backdrop/0', l, ht, 90, i.BackdropImageTags[0]);
            return parent && tags && tags[0] ? filled(parent, 'Backdrop/0', l, ht, 90, tags[0]) : '';
        },
        logo: function (i: Item): string {
            var t = i.ImageTags && i.ImageTags['Logo'];
            if (t) return logo(i.Id, t);
            return i.ParentLogoItemId && i.ParentLogoImageTag ? logo(i.ParentLogoItemId, i.ParentLogoImageTag) : '';
        }
    };
}
export type Api = ReturnType<typeof createApi>;
