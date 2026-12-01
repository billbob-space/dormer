export function el(setClass: string, parent?: HTMLElement | null, text?: string): HTMLElement {
    var e = document.createElement('div');
    e.className = setClass;
    if (text !== undefined) {
        e.textContent = text;
        e.dir = 'auto';
    }
    if (parent) parent.appendChild(e);
    return e;
}
export function pos(e: HTMLElement, x: number, y: number, l?: number, h?: number): HTMLElement {
    var s = e.style;
    s.left = x + 'px';
    s.top = y + 'px';
    if (l !== undefined) s.width = l + 'px';
    if (h !== undefined) s.height = h + 'px';
    return e;
}
export function slide(e: HTMLElement, x: number, y: number): void {
    var t = 'translate3d(' + x + 'px,' + y + 'px,0)';
    e.style.webkitTransform = t;
    e.style.transform = t;
}
export function detach(e: HTMLElement | null): void { if (e && e.parentNode) e.parentNode.removeChild(e); }
export function setClass(e: HTMLElement, c: string, yes: boolean): void { if (yes) e.classList.add(c); else e.classList.remove(c); }
/** Once the next frame is really on screen. */
export function afterPaint(f: () => void): void {
    var raf = window.requestAnimationFrame || (window as any).webkitRequestAnimationFrame;
    if (raf) raf(function () { raf(f); });
    else f();
}
