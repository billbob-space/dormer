import { Item } from './types';
import { T } from './texts';
function two(n: number): string { return (n < 10 ? '0' : '') + n; }
export function decimal(x: number): string { return x.toFixed(1).replace('.', T.comma); }
/** Length on screen: a Chinese, Japanese or Korean character counts double. */
export function length(s: string): number { return s.length + (s.match(/[\u1100-\u11ff\u2e80-\ud7ff\uf900-\ufaff\uff00-\uffef]/g) || []).length; }
export function hour(ms: number): string {
    var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ':' + two(m) : m) + ':' + two(s % 60);
}
/** Time of day in `ms` milliseconds. */
export function timeIn(ms: number): string {
    var d = new Date(Date.now() + ms);
    return d.getHours() + ':' + two(d.getMinutes());
}
export function duration(ticks?: number): string {
    if (!ticks) return '';
    var m = Math.round(ticks / 6e8), h = Math.floor(m / 60);
    return h ? T.hours(h, two(m % 60)) : T.minutes(m);
}
export function episodeName(i: Item): string {
    if (i.Type !== 'Episode') return i.Name;
    if (i.IndexNumber === undefined) return i.Name;
    if (i.ParentIndexNumber === undefined) return i.IndexNumber + '. ' + i.Name;
    return 'S' + i.ParentIndexNumber + ':E' + i.IndexNumber + ' ' + i.Name;
}
export function details(i: Item): string {
    var l: string[] = [];
    if (i.ProductionYear) l.push(String(i.ProductionYear));
    if (i.RunTimeTicks) l.push(duration(i.RunTimeTicks));
    if (i.OfficialRating) l.push(i.OfficialRating);
    if (i.CommunityRating) l.push('★ ' + decimal(i.CommunityRating));
    if (i.Genres && i.Genres.length) l.push(i.Genres.slice(0, 3).join(', '));
    return l.join('   ');
}
export interface Section { text: string; genre?: 'age' | 'note' | 'end'; }
/** A details line: year, running time, age rating, score, end time if played now. */
export function sections(i: Item): Section[] {
    var l: Section[] = [], p = i.UserData && i.UserData.PlaybackPositionTicks || 0, remaining = (i.RunTimeTicks || 0) - p;
    if (i.ProductionYear) l.push({ text: String(i.ProductionYear) });
    if (i.RunTimeTicks && i.Type !== 'Series' && i.Type !== 'Season') l.push({ text: duration(i.RunTimeTicks) });
    if (i.OfficialRating) l.push({ text: i.OfficialRating, genre: 'age' });
    if (i.CommunityRating) l.push({ text: '★ ' + decimal(i.CommunityRating), genre: 'note' });
    if ((i.Type === 'Movie' || i.Type === 'Episode') && i.RunTimeTicks && remaining > 0) l.push({ text: T.endsAt(timeIn(remaining / 10000)), genre: 'end' });
    return l;
}
function nameList(l: { Name: string }[]): string {
    var watched: { [n: string]: boolean } = {};
    return l.map(function (x) { return x.Name.trim(); }).filter(function (n) {
        if (watched['n' + n]) return false;
        return watched['n' + n] = true;
    }).join(', ');
}
/** Directing, writing, studios, genres, tags: what the server knows. */
export function aboutTitle(i: Item): { name: string; value: string }[] {
    var people = i.People || [];
    function creditName(t: string) { return nameList(people.filter(function (p) { return p.Type === t; })); }
    return [
        { name: T.directing, value: creditName('Director') },
        { name: T.scenario, value: creditName('Writer') },
        { name: T.studios, value: nameList(i.Studios || []) },
        { name: T.genres, value: (i.Genres || []).join(', ') },
        { name: T.labels, value: (i.Tags || []).join(', ') }
    ].filter(function (x) { return !!x.value; });
}
export function size(bytes?: number): string {
    if (!bytes) return T.unknownSize;
    return bytes >= 1e9 ? T.go(decimal(bytes / 1e9)) : T.mo(Math.round(bytes / 1e6));
}
export function fileInfo(i: Item): string[] {
    var l: string[] = [], sources = i.MediaSources || [];
    sources.forEach(function (s, k) {
        if (sources.length > 1) l.push(T.versionN(k + 1));
        l.push((s.Path || '').split(/[\\/]/).pop() || '');
        l.push((s.Container || '') + '   ' + size(s.Size) + (s.Bitrate ? '   ' + decimal(s.Bitrate / 1e6) + ' Mbit/s' : ''));
        (s.MediaStreams || []).forEach(function (f) {
            var name = { Video: T.video, Audio: T.audio, Subtitle: T.subtitles }[f.Type as 'Video' | 'Audio' | 'Subtitle'];
            if (!name) return;
            var dim = f.Width && f.Height ? '   ' + f.Width + ' × ' + f.Height : '';
            l.push(name + T.colon + (f.DisplayTitle || f.Language || '') + (f.Codec ? '   ' + f.Codec : '') + dim);
        });
    });
    return l.length > 19 ? l.slice(0, 18).concat('…') : l;
}
