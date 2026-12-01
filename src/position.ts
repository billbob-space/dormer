/** Moving with the remote through a stack of rows. Pure logic. */
export interface Spot { r: number; c: number; }
export type Direction = 'up' | 'down' | 'left' | 'right';
/** `step`: two rows that have one share the column, at the same screen position; otherwise each row keeps its own. */
export function shiftTo(p: Spot, s: Direction, sizes: number[], cached: number[], step: number[]): Spot | null {
    if (s === 'left') return p.c > 0 ? { r: p.r, c: p.c - 1 } : null;
    if (s === 'right') return p.c < sizes[p.r] - 1 ? { r: p.r, c: p.c + 1 } : null;
    var direction = s === 'down' ? 1 : -1, r = p.r + direction;
    while (r >= 0 && r < sizes.length && !sizes[r]) r += direction;
    if (r < 0 || r >= sizes.length) return null;
    var c = step[p.r] && step[r] ? Math.floor((p.c + 0.5) * step[p.r] / step[r]) : (cached[r] || 0);
    return { r: r, c: Math.min(c, sizes[r] - 1) };
}
/** First item displayed so that the selected one stays visible, without moving needlessly. */
export function fit(first: number, selected: number, visibles: number, total: number): number {
    if (selected < first) first = selected;
    else if (selected > first + visibles - 1) first = selected - visibles + 1;
    return Math.max(0, Math.min(first, Math.max(0, total - visibles)));
}
