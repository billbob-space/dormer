/** Text subtitles provided by Jellyfin (Stream.js). */
export interface Mark { StartPositionTicks: number; EndPositionTicks: number; Text: string; }
export function textAt(list: Mark[], ticks: number): string {
    var a = 0, b = list.length - 1, k = -1;
    while (a <= b) {
        var m = (a + b) >> 1;
        if (list[m].StartPositionTicks <= ticks) {
            k = m;
            a = m + 1;
        } else b = m - 1;
    }
    for (var i = k; i >= 0 && i > k - 4; i--) if (list[i].EndPositionTicks >= ticks) return list[i].Text;
    return '';
}
export function lines(text: string): string[] {
    return text.replace(/\{\\[^}]*\}/g, '').replace(/<[^>]*>/g, '').split(/\r?\n|\\N/);
}
