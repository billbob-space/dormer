/** What else the server knows about a video: chapters, intro and outro, thumbnails. Pure logic. */
export interface Chapter { StartPositionTicks: number; Name?: string; }
export interface Segment { Type: string; StartTicks: number; EndTicks: number; }
interface Grid { Width: number; Height: number; TileWidth: number; TileHeight: number; ThumbnailCount: number; Interval: number; }
export interface Thumbnails { source: string; width: number; g: Grid; }
export interface Tile { n: number; x: number; y: number; }

function count(v: any): boolean { return typeof v === 'number' && isFinite(v) && v > 0; }
/** At least two chapters, in order, without duplicates. */
export function usefulChapters(l: any): Chapter[] {
    if (!Array.isArray(l)) return [];
    var valid = l.filter(function (c) { return c && typeof c.StartPositionTicks === 'number'; });
    valid.sort(function (a, b) { return a.StartPositionTicks - b.StartPositionTicks; });
    valid = valid.filter(function (c, k) { return !k || c.StartPositionTicks > valid[k - 1].StartPositionTicks; });
    return valid.length > 1 ? valid.slice(0, 80) : [];
}
export function chapterAt(l: Chapter[], ticks: number): number {
    var k = -1;
    for (var i = 0; i < l.length; i++) if (l[i].StartPositionTicks <= ticks) k = i;
    return k;
}
export function usefulSegments(l: any): Segment[] {
    if (!Array.isArray(l)) return [];
    return l.filter(function (s) { return s && ['Intro', 'Recap', 'Commercial', 'Outro'].indexOf(s.Type) >= 0 && typeof s.StartTicks === 'number' && s.EndTicks > s.StartTicks + 50000000; });
}
/** Last second excluded: nothing to skip once it is already over. */
export function segmentAt(l: Segment[], ticks: number): Segment | null {
    for (var i = 0; i < l.length; i++) if (ticks >= l[i].StartTicks && ticks < l[i].EndTicks - 10000000) return l[i];
    return null;
}
/** Thumbnail sheet closest to 320 px, for the source being played when known. */
export function usefulThumbnails(t: any, source: string): Thumbnails | null {
    if (!t || typeof t !== 'object') return null;
    var id = t[source] ? source : Object.keys(t)[0], sizes = id && t[id], choice = '';
    if (!sizes || typeof sizes !== 'object') return null;
    Object.keys(sizes).forEach(function (w) {
        if (!choice || Math.abs(+w - 320) < Math.abs(+choice - 320)) choice = w;
    });
    var g = choice && sizes[choice];
    if (!g || ![g.Width, g.Height, g.TileWidth, g.TileHeight, g.ThumbnailCount, g.Interval].every(count)) return null;
    /* Sheet too heavy for the TV's memory. */
    if (g.Width * g.TileWidth * g.Height * g.TileHeight > 8e6) return null;
    return { source: id, width: +choice, g: g };
}
export function tileAt(v: Thumbnails, ms: number): Tile {
    var g = v.g, k = Math.max(0, Math.min(g.ThumbnailCount - 1, Math.floor(ms / g.Interval))), by = g.TileWidth * g.TileHeight, r = k % by;
    return { n: Math.floor(k / by), x: (r % g.TileWidth) * g.Width, y: Math.floor(r / g.TileWidth) * g.Height };
}
