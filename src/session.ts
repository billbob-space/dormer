/** A session: PlaybackInfo, start, progress, tracks, transcoding fallback, next episode. No display. */
import { Api, Progression } from './api';
import { AvPlay, createPlayer, State, Clock, END_MARGIN } from './player';
import { Mark, textAt } from './subtitles';
import { Stream, PlaybackInfo, Item, Source } from './types';
import { reason, T } from './texts';

interface ViewState {
    state(e: State, detail: string): void;
    time(ms: number): void;
    waiting(yes: boolean): void;
    subtitle(t: string): void;
    trace(k: string, v: string): void;
    done(): void;
    /** final position, known before the server has received it */
    onLeave(ms: number, duration: number): void;
    /** the server has received the final position */
    saved(): void;
    message(t: string): void;
    failure(m: string): void;
}
/** Network failures during playback: retry at the same place, 12 times at most. */
const OUTAGE = /CONNECTION|network|timeout|http (5|408|429)/i, RECONNECTIONS = 12, RECONNECT_DELAY = 4000;
/** Stops without a known cause, network, file or blocked native `pause` (INVALID_OPERATION, measured on the TV): a single retry at the same place, then the fallback. */
const RESEND_DELAY = 30000, SENDINGS = 20;
const STOP = /stall|early end|preparing too long|INVALID_OPERATION/;

/** Final position not received by the server: resent later, never during a playback nor after a more recent one of the same title. */
var nowPlaying = 0, number = 0, last: { [item: string]: number } = {};

export function createSession(api: Api, av: AvPlay, h: Clock, view: ViewState, item: Item) {
    var source: Source | null = null, session = '', transcode = false, direct = true, rescue = false;
    var audio: number | undefined, sub = -1, subtitleChoice: number | undefined, marks: Mark[] = [], text = '';
    var shift = 0;
    var self = ++number, close = false, announced = false, gen = 0, timer = 0, reconnections = 0, stops = 0, networkWait = 0, resumedAt = 0;
    var l = createPlayer(av, {
        state: function (e, d) {
            if (close) return;
            if ((e === 'playback' || e === 'pause') && !announced) {
                announced = true;
                nowPlaying++;
                last[item.Id] = self;
                api.signal('', report());
                beat();
            } else if (e === 'pause' || e === 'playback') progression();
            if (e === 'error') return error(d || '');
            if (e === 'finished') {
                finish(l.duration() || l.position());
                view.done();
                return;
            }
            view.state(e, d || '');
        },
        time: function (ms) {
            if (close) return;
            if (ms > resumedAt + 10000) reconnections = 0;
            if (ms > resumedAt + 60000) stops = 0;
            view.time(ms);
            subtitleAt(ms);
        },
        waiting: function (o) { if (!close) view.waiting(o); },
        trace: view.trace
    }, h);

    function stream(type: string): Stream[] {
        return (source && source.MediaStreams || []).filter(function (f) { return f.Type === type; });
    }
    /** Rank of stream `n` among the audio tracks; -1 if it is not there. */
    function audioRank(n: number | undefined): number {
        var rank = -1;
        stream('Audio').forEach(function (f, k) { if (f.Index === n) rank = k; });
        return rank;
    }
    function report(ms?: number): Progression {
        return {
            item: item.Id,
            source: source ? source.Id : '',
            session: session,
            ticks: Math.round((ms === undefined ? l.position() : ms) * 10000),
            pause: l.state() === 'pause',
            method: transcode ? 'Transcode' : 'DirectPlay',
            audio: audio,
            sub: sub
        };
    }
    function progression() { if (announced && !close) api.signal('/Progress', report()); }
    /** Report every 10 s, pause included: otherwise the server ends the session. */
    function beat() {
        timer = h.wait(function () {
            if (close) return;
            progression();
            beat();
        }, 10000);
    }
    function showText(t: string) {
        if (t === text) return;
        text = t;
        view.subtitle(t);
    }
    function subtitleAt(ms: number) { showText(marks.length ? textAt(marks, (ms - shift) * 10000) : ''); }
    function save(r: Progression, remaining: number) {
        api.signal('/Stopped', r, function (e) {
            if (e && OUTAGE.test(e) && remaining > 0) waitForSend(r, remaining);
            else view.saved();
        });
    }
    function waitForSend(r: Progression, remaining: number) {
        h.wait(function () {
            if (last[item.Id] !== self) return;
            if (nowPlaying) waitForSend(r, remaining);
            else save(r, remaining - 1);
        }, RESEND_DELAY);
    }
    function finish(ms: number) {
        if (close) return;
        close = true;
        gen++;
        if (timer) h.cancel(timer);
        cancelWait();
        if (announced) {
            nowPlaying--;
            view.onLeave(ms, l.duration());
            save(report(ms), SENDINGS);
        }
        if (transcode && session) api.stopTranscoding(session);
    }
    function cancelWait() {
        if (networkWait) h.cancel(networkWait);
        networkWait = 0;
    }
    /** Cut during a playback already started: retry at the same place. False if the error must be handled otherwise. */
    function reconnect(r: string, ms: number): boolean {
        if (!announced) return false;
        if (STOP.test(r)) {
            if (stops++) return false;
        } else if (!OUTAGE.test(r) || reconnections++ >= RECONNECTIONS) return false;
        cancelWait();
        resumedAt = ms;
        view.message(T.connectionLost);
        view.waiting(true);
        networkWait = h.wait(function () {
            networkWait = 0;
            if (!close) start(ms);
        }, RECONNECT_DELAY);
        return true;
    }
    function error(r: string) {
        view.trace('failure', (transcode ? 'transcode ' : 'direct ') + r);
        var ms = l.position(), d = l.duration();
        /* Cut during the last seconds: the video counts as watched. */
        if (announced && d > 0 && ms >= Math.max(d - END_MARGIN, d * 0.9)) {
            finish(d);
            view.done();
            return;
        }
        if (reconnect(r, ms)) return;
        if (direct && !rescue && !transcode) {
            rescue = true;
            direct = false;
            start(ms);
            return;
        }
        finish(ms);
        view.failure(r);
    }
    /** `back` restores the previous choices if the restart fails: the current playback goes on. */
    function start(ms: number, back?: () => void) {
        var g = ++gen, old = transcode ? session : '';
        cancelWait();
        function failed(m: string) {
            var e = l.state();
            if (back) {
                back();
                view.message(T.changeFailed(reason(m)));
                if (e === 'playback' || e === 'pause' || e === 'forward') view.waiting(false);
                else start(ms);
                return;
            }
            if (reconnect(m, ms)) return;
            l.halt();
            finish(ms);
            view.failure(m);
        }
        view.waiting(true);
        api.playbackInfo(item.Id, {
            from: Math.round(ms * 10000),
            audio: audio,
            sub: subtitleChoice,
            source: source ? source.Id : undefined,
            direct: direct
        }, function (e, v) {
            if (close || g !== gen) return;
            var i = v as PlaybackInfo | undefined, s = i && i.MediaSources && i.MediaSources[0];
            if (e || !i || !s || i.ErrorCode) {
                failed(e || (i && i.ErrorCode) || T.noSource);
                return;
            }
            var u = api.playbackUrl(item.Id, s, i.PlaySessionId);
            if (!u) {
                failed(T.unreadableFormat);
                return;
            }
            cancelWait();
            if (old && old !== i.PlaySessionId) api.stopTranscoding(old);
            source = s;
            session = i.PlaySessionId;
            transcode = u.transcode;
            if (audio === undefined) audio = s.DefaultAudioStreamIndex;
            var rank = audioRank(audio), wantedSubtitle = subtitleChoice;
            if (wantedSubtitle === undefined) wantedSubtitle = s.DefaultSubtitleStreamIndex;
            loadSubtitles(wantedSubtitle === undefined ? -1 : wantedSubtitle);
            view.trace('source', (transcode ? 'transcode' : 'direct') + ' ' + s.Container + ' from=' + Math.round(ms));
            l.launch({
                url: u.url,
                from: ms,
                audioTrack: transcode || rank < 0 || stream('Audio').length < 2 ? null : rank,
                transcode: transcode,
                pause: l.paused(),
                knownDuration: (item.RunTimeTicks || 0) / 10000
            });
        });
    }
    function loadSubtitles(n: number) {
        sub = n;
        marks = [];
        showText('');
        var f = stream('Subtitle').filter(function (x) { return x.Index === n; })[0], g = gen;
        if (!f || !source || f.DeliveryMethod !== 'External') return;
        api.subtitles(item.Id, source.Id, n, function (e, v) {
            if (close || g !== gen || sub !== n) return;
            if (e || !v) {
                view.trace('subtitles', String(e));
                view.message(T.subtitlesUnavailable);
                return;
            }
            marks = v.TrackEvents || [];
            subtitleAt(l.position());
        });
    }
    function burned(n: number) {
        return stream('Subtitle').some(function (x) { return x.Index === n && x.DeliveryMethod === 'Encode'; });
    }
    return {
        player: l,
        start: start,
        started: function () { return announced && !close; },
        tracks: function (type: 'Audio' | 'Subtitle') { return { list: stream(type), choice: type === 'Audio' ? audio : sub }; },
        chooseAudio: function (n: number) {
            if (close || !announced || n === audio) return;
            var before = audio;
            audio = n;
            if (transcode) {
                start(l.position(), function () { audio = before; });
                return;
            }
            var rank = audioRank(n);
            if (rank >= 0) l.audioTrack(rank);
            progression();
        },
        chooseSubtitle: function (n: number) {
            if (close || !announced || n === sub) return;
            var before = subtitleChoice, relaunch = burned(n) || burned(sub);
            subtitleChoice = n;
            if (relaunch) start(l.position(), function () { subtitleChoice = before; });
            else {
                loadSubtitles(n);
                progression();
            }
        },
        /** Text subtitles later (positive) or earlier, in ms. */
        shiftBy: function (ms: number) {
            shift = ms;
            subtitleAt(l.position());
        },
        shift: function () { return shift; },
        /** Subtitles burned in by the server cannot be adjusted. */
        textAdjustable: function () { return sub >= 0 && !burned(sub); },
        facts: function () { return { transcode: transcode, source: source, audio: audio }; },
        halt: function (ms?: number) { finish(l.halt(ms)); }
    };
}
export type Session = ReturnType<typeof createSession>;
