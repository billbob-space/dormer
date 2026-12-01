/** AVPlay player: a state machine. Order measured on the TV: prepare, play, wait for the first beat, seek, and only then report "playing".
    Never `pause`: after a seek it sometimes blocks the TV for 90 s, then the app may die (4 freezes on 2026-12-01, whatever we waited for beforehand).
    So pausing closes the stream; resuming reopens it at the same second. */
export interface AvPlay {
    open(u: string): void;
    close(): void;
    stop(): void;
    play(): void;
    getState(): string;
    prepareAsync(ok: () => void, ko: (e: any) => void): void;
    seekTo(ms: number, ok: () => void, ko: (e: any) => void): void;
    setListener(l: any): void;
    setDisplayRect(x: number, y: number, l: number, h: number): void;
    setDisplayMethod(m: string): void;
    getCurrentTime(): number;
    getDuration(): number;
    getTotalTrackInfo(): { type: string; index: number }[];
    setSelectTrack(t: string, i: number): void;
}
export type State = 'idle' | 'preparing' | 'playback' | 'pause' | 'forward' | 'finished' | 'error';
interface Tracking {
    state(e: State, detail?: string): void;
    time(ms: number): void;
    waiting(yes: boolean): void;
    trace(k: string, v: string): void;
}
export interface Clock { now(): number; wait(f: () => void, ms: number): number; cancel(id: number): void; }
interface Launch { url: string; from: number; audioTrack: number | null; transcode: boolean; knownDuration: number; pause: boolean; }

const SEEK_TIMEOUT = 15000, TRANSCODE_SEEK_TIMEOUT = 45000, PREPARE_TIMEOUT = 45000;
const STALL = 25000, TRANSCODE_STALL = 60000;
/** End of video: the TV sometimes stops a few seconds before the announced duration. */
export const END_MARGIN = 15000;

/** A single AVPlay on the TV: a player's pending release always runs before the next opening. */
var pendingRelease: (() => void) | null = null;

export function createPlayer(av: AvPlay, tracking: Tracking, h: Clock) {
    var stretched = false, mustFit = false;
    var state: State = 'idle', wanted: State = 'playback', gen = 0, plan: Launch | null = null;
    var duration = 0, last = 0, seenAt = 0;
    var target: number | null = null, aimed: number | null = null, enSeek = false, resumeTries = 0;
    /** Paused, stream closed. */
    var streamClosed = false;
    var wantedTrack: number | null = null, trackTries = 0;
    var timer = 0, alive = false, release = 0;

    function change(e: State, d?: string) {
        if (state === e && !d) return;
        state = e;
        /* Format chosen during a seek: applied on resuming. */
        if (mustFit && e === 'playback') fit();
        tracking.trace('state', e + (d ? ' ' + d : ''));
        tracking.state(e, d);
    }
    function attempt(f: () => void, name: string) {
        try {
            f();
            return true;
        } catch (e) {
            tracking.trace('refusal', name + ' ' + ((e as any).name || e));
            return false;
        }
    }
    /** Native calls sometimes block the TV: the trace says which one. */
    function nativeCall<T>(name: string, f: () => T): T {
        var d = h.now();
        try { return f(); } finally {
            d = h.now() - d;
            if (d > 250) tracking.trace('native', name + ' ' + d + 'ms');
        }
    }
    function tryPlay() { return attempt(function () { if (av.getState() !== 'PLAYING') nativeCall('play', av.play.bind(av)); }, 'play'); }
    function closeStream() {
        last = position();
        gen++;
        close();
        streamClosed = true;
        tracking.waiting(false);
        change('pause');
    }
    /** The native stop blocks the TV for ~0.3 s: the next screen is displayed first. */
    function close() {
        if (timer) h.cancel(timer);
        timer = 0;
        enSeek = false;
        target = null;
        aimed = null;
        wantedTrack = null;
        resumeTries = 0;
        streamClosed = false;
        if (!alive || release) return;
        pendingRelease = free;
        release = h.wait(free, 120);
    }
    function free() {
        if (release) h.cancel(release);
        release = 0;
        if (pendingRelease === free) pendingRelease = null;
        if (!alive) return;
        alive = false;
        var d = h.now();
        if (!attempt(function () { nativeCall('close', av.close.bind(av)); }, 'close')) {
            try {
                av.stop();
                av.close();
            } catch (e) { /* already closed */ }
        }
        tracking.trace('closing', (h.now() - d) + 'ms');
    }
    function failure(g: number, reason: string) {
        if (g !== gen) return;
        last = position();
        gen++;
        close();
        change('error', reason);
    }
    /** While preparing or seeking, the position is the requested one, never the one the TV reports. */
    function position(): number {
        if (target !== null) return target;
        if (aimed !== null) return aimed;
        if (state !== 'playback') return last;
        try {
            var p = nativeCall('getCurrentTime', av.getCurrentTime.bind(av));
            return p > 0 ? p : last;
        } catch (e) { return last; }
    }
    function watch(g: number) {
        timer = h.wait(function () {
            if (g !== gen || !plan) return;
            if (enSeek) seenAt = h.now();
            else if (h.now() - seenAt > (plan.transcode ? TRANSCODE_STALL : STALL)) return failure(g, 'stall');
            watch(g);
        }, 1000);
    }
    /** One seek at a time; the last requested wins. A refusal never stops playback. */
    function seekNative(g: number, ms: number, rest: (ok: boolean) => void) {
        var done = false;
        var guard = h.wait(function () { end('timeout'); }, plan && plan.transcode ? TRANSCODE_SEEK_TIMEOUT : SEEK_TIMEOUT);
        enSeek = true;
        aimed = ms;
        function end(r: string) {
            if (done) return;
            done = true;
            h.cancel(guard);
            if (g !== gen) return;
            if (r === 'ok') last = ms;
            enSeek = false;
            aimed = null;
            seenAt = h.now();
            tracking.trace('forward', Math.round(ms) + ' ' + r);
            rest(r === 'ok');
        }
        try {
            av.seekTo(Math.max(0, Math.floor(ms)), function () { end('ok'); }, function (e) { end('refusal ' + ((e && e.name) || e)); });
        } catch (e) { end('exception ' + ((e as any).name || e)); }
    }
    function clear(g: number) {
        if (g !== gen) return;
        if (target !== null) {
            var c = target;
            target = null;
            seekNative(g, c, function () { clear(g); });
            return;
        }
        if (state !== 'forward') return;
        if (wanted === 'pause') closeStream();
        else {
            tryPlay();
            change('playback');
        }
    }
    /** The TV sometimes refuses the track right after a seek: new attempt on every beat. */
    function track(rank: number) {
        if (plan) plan.audioTrack = rank;
        if (streamClosed) return;
        wantedTrack = rank;
        trackTries = 12;
        applyTrack();
    }
    function applyTrack() {
        if (wantedTrack === null || trackTries <= 0) return;
        trackTries--;
        try {
            var l = av.getTotalTrackInfo().filter(function (t) { return t.type === 'AUDIO'; });
            if (l[wantedTrack]) {
                av.setSelectTrack('AUDIO', l[wantedTrack].index);
                wantedTrack = null;
            } else if (!trackTries) tracking.trace('refusal', 'track missing');
        } catch (e) { if (!trackTries) tracking.trace('refusal', 'track ' + ((e as any).name || e)); }
    }
    function announce() {
        tracking.waiting(false);
        if (wanted === 'pause') return closeStream();
        change('playback');
        if (plan && plan.audioTrack !== null) track(plan.audioTrack);
    }
    /** Two attempts; without success, an error: the saved position is never lost. */
    function seekToResumePoint(g: number) {
        var tries = resumeTries - 1;
        resumeTries = 0;
        seekNative(g, plan!.from, function (ok) {
            if (ok) return announce();
            if (tries) {
                resumeTries = tries;
                return;
            }
            last = plan!.from;
            failure(g, 'resume refused');
        });
    }
    function start(g: number) {
        if (g !== gen || !plan) return;
        if (!tryPlay()) return failure(g, 'play');
        seenAt = h.now();
        watch(g);
        if (!resumeTries) announce();
    }
    function fit() {
        mustFit = false;
        attempt(function () { av.setDisplayMethod(stretched ? 'PLAYER_DISPLAY_MODE_FULL_SCREEN' : 'PLAYER_DISPLAY_MODE_LETTER_BOX'); }, 'display');
    }
    return {
        /** Image fitted, or stretched to the whole screen; kept from one restart to the next. */
        stretch: function (yes: boolean) {
            stretched = yes;
            if (state === 'playback') fit();
            else mustFit = true;
        },
        state: function () { return state; },
        position: position,
        duration: function () { return duration; },
        paused: function () { return wanted === 'pause'; },
        launch: function (p: Launch) {
            var g = ++gen;
            close();
            free();
            if (pendingRelease) pendingRelease();
            plan = p;
            duration = p.knownDuration;
            last = p.from;
            wanted = p.pause ? 'pause' : 'playback';
            state = 'idle';
            /* Restarted while paused: nothing to open before resuming. */
            if (p.pause) {
                streamClosed = true;
                tracking.waiting(false);
                change('pause');
                return;
            }
            change('preparing');
            tracking.waiting(true);
            var ready = false;
            var listening = {
                onbufferingstart: function () { if (g === gen) tracking.waiting(true); },
                onbufferingprogress: function () { if (g === gen) seenAt = h.now(); },
                onbufferingcomplete: function () { if (g === gen) tracking.waiting(false); },
                onstreamcompleted: function () {
                    if (g !== gen) return;
                    var pos = Math.max(last, position());
                    tracking.trace('stream_end', pos + '/' + duration);
                    if (pos < duration - END_MARGIN || duration <= 0) return failure(g, 'early end');
                    gen++;
                    last = duration || pos;
                    close();
                    change('finished');
                },
                oncurrentplaytime: function () {
                    if (g !== gen || enSeek) return;
                    if (resumeTries) return seekToResumePoint(g);
                    if (state === 'playback') applyTrack();
                    var pos = position();
                    if (pos !== last) {
                        seenAt = h.now();
                        last = pos;
                    }
                    tracking.time(pos);
                },
                onerror: function (e: any) { failure(g, String(e)); },
                onevent: function () { /* not applicable */ },
                onsubtitlechange: function () { /* subtitles provided by Jellyfin */ },
                ondrmevent: function () { /* not applicable */ }
            };
            var guard = h.wait(function () { if (!ready) failure(g, 'preparing too long'); }, PREPARE_TIMEOUT);
            try {
                alive = true;
                nativeCall('open', function () { av.open(p.url); });
                av.setListener(listening);
                av.setDisplayRect(0, 0, 1920, 1080);
                fit();
                av.prepareAsync(function () {
                    if (g !== gen) return;
                    ready = true;
                    h.cancel(guard);
                    try { duration = av.getDuration() || duration; } catch (e) { /* duration announced by Jellyfin */ }
                    if (duration) p.from = Math.max(0, Math.min(p.from, duration - 5000));
                    last = p.from;
                    resumeTries = p.from > 0 ? 2 : 0;
                    start(g);
                }, function (e) {
                    h.cancel(guard);
                    failure(g, 'preparing ' + ((e && e.name) || e));
                });
            } catch (e) {
                h.cancel(guard);
                failure(g, 'opening ' + ((e as any).name || e));
            }
        },
        pause: function () {
            wanted = 'pause';
            if (state === 'playback') closeStream();
        },
        resume: function () {
            wanted = 'playback';
            if (streamClosed && plan) this.launch({ url: plan.url, from: last, audioTrack: plan.audioTrack, transcode: plan.transcode, knownDuration: duration || plan.knownDuration, pause: false });
        },
        seek: function (ms: number) {
            if (state !== 'playback' && state !== 'pause' && state !== 'forward') return;
            target = Math.max(0, duration ? Math.min(ms, duration - 3000) : ms);
            change('forward');
            if (streamClosed) {
                last = target;
                target = null;
                tracking.time(last);
                change('pause');
            } else if (!enSeek) clear(gen);
        },
        toggle: function () {
            if (wanted === 'pause') this.resume();
            else this.pause();
        },
        audioTrack: track,
        /** `ms`: jump requested but not started yet. */
        halt: function (ms?: number) {
            /* Last position received: asking for it now could block the TV. */
            var pos = last;
            if (ms !== undefined) pos = ms;
            else if (target !== null) pos = target;
            else if (aimed !== null) pos = aimed;
            gen++;
            last = pos;
            close();
            change('idle');
            return pos;
        }
    };
}
