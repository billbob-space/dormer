import { Api } from './api';
import { Cache } from './cache';
import { Queue } from './images';
import { Account, Item } from './types';

export type Key = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'playback' | 'pause' | 'playpause' | 'stop' | 'forward' | 'rewind';
/** `backdrop`: image placed behind the screen, under the shared veil (`veil`) or with its own. */
/** Home and details layout: large image of the selected title, or rows and posters. */
export type Theme = 'cinema' | 'classic';
export interface Screen { el: HTMLElement; backdrop?: HTMLElement; veil?: boolean; name: string; onKey(t: Key): boolean; show?(): void; hide?(): void; destroy?(): void; }
export interface Context {
    api: Api;
    account: Account;
    appVersion: string;
    changeAccount(): void;
    signOut(): void;
    changeLanguage(): void;
    /** Switches to the other layout, applied at once. */
    changeTheme(): void;
    /** Plays the startup animation with this text. */
    animate(text: string): void;
    theme(): Theme;
    cache: Cache;
    images: Queue;
    open(e: Screen): void;
    close(): void;
    message(t: string): void;
    /** changes after a playback, a favourite or a "watched" mark */
    version(): number;
    changed(): void;
    /** position known here of a playback the server has not saved yet */
    onLeave(i: Item, ticks: number, duration: number): void;
    /** no local resume point left for this title */
    forget(id: string): void;
    saved(id: string, ticks: number): void;
    /** `cached`: data already displayed, not a fresh server answer */
    freshen(i: Item, cached?: boolean): Item;
    /** title deleted from the server */
    deleted(id: string): void;
    /** the server has just returned it */
    present(id: string): void;
    isDeleted(id: string): boolean;
    details(i: Item, fromSeries?: boolean): void;
    read(i: Item, ticks: number): void;
}
