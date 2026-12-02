/** Drawn icons (no font needed). */
export type Icon = 'previous' | 'start' | 'play' | 'pause' | 'next' | 'sub' | 'audio' | 'chapters' | 'settings' | 'heart' | 'filledHeart' | 'check' | 'circle' | 'trash';
function line(d: string): string { return '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'; }
function filled(d: string): string { return '<path d="' + d + '" fill="currentColor"/>'; }
function spinner(x: number, y: number, r: number): string { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="currentColor"/>'; }
var DRAWINGS: { [k in Icon]: string } = {
    play: filled('M8 4.5v15l12-7.5z'),
    pause: filled('M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z'),
    previous: filled('M18.5 5v14L8.5 12zM5 5h2.4v14H5z'),
    next: filled('M5.5 5v14l10-7zM16.6 5H19v14h-2.4z'),
    start: line('M6.2 8.2a7.5 7.5 0 1 1-1.4 6') + filled('M4 3.6v6.6h6.6z'),
    sub: line('M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM6.5 12h3.5M13.5 12h4M6.5 15.5h6M16 15.5h1.5'),
    audio: filled('M3.5 9.2v5.6h3.6l4.9 4.2V5L7.1 9.2z') + line('M15 9a4.2 4.2 0 0 1 0 6M17.8 6.3a8 8 0 0 1 0 11.4'),
    chapters: spinner(5, 6.5, 1.5) + spinner(5, 12, 1.5) + spinner(5, 17.5, 1.5) + line('M9.5 6.5H20M9.5 12H20M9.5 17.5H20'),
    heart: line('M12 20S4 15.2 4 9.4A4.4 4.4 0 0 1 12 7a4.400 4.400 0 0 1 8 2.400C20 15.200 12 20 12 20z'),
    filledHeart: filled('M12 20.500S3.500 15.500 3.500 9.400A4.900 4.900 0 0 1 12 6.300a4.900 4.900 0 0 1 8.500 3.100C20.500 15.500 12 20.500 12 20.500z'),
    circle: line('M12 4.500a7.500 7.500 0 1 1 0 15a7.500 7.500 0 0 1 0-15z'),
    trash: line('M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10.5 10.5v6M13.5 10.5v6'),
    check: line('M4.500 12.500l5 5L19.500 7'),
    settings: line('M4 7.5h7.5M18.5 7.5H20M4 16.5h1.5M12.5 16.5H20') + spinner(15, 7.5, 2.6) + spinner(9, 16.5, 2.6)
};
export function drawing(i: Icon): string { return '<svg viewBox="0 0 24 24" width="36" height="36">' + DRAWINGS[i] + '</svg>'; }
