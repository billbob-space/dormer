/** Width of a text in the device's font; failing that, a generous estimate. */
import { length } from './format';

var canvas: CanvasRenderingContext2D | null | undefined;
export function textWidth(text: string, size: number, bold?: boolean): number {
    if (canvas === undefined) {
        var c = document.createElement('canvas');
        canvas = c.getContext ? c.getContext('2d') : null;
    }
    if (!canvas) return Math.ceil(length(text) * size * .6);
    canvas.font = (bold ? 'bold ' : '') + size + 'px sans-serif';
    return Math.ceil(canvas.measureText(text).width);
}
