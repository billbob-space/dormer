import { Context, Screen, Key } from './context';
import { bigImage, loadImage } from './cards';
import { setClass, el, pos, detach } from './dom';
import { decimal, hour, timeIn, episodeName } from './format';
import { Chapter, chapterAt, usefulChapters, Segment, segmentAt, usefulSegments, tileAt, Thumbnails, usefulThumbnails } from './extras';
import { AvPlay, Clock } from './player';
import { Choice, Group, Menu, openMenu } from './menu';
import { Command, createCommands } from './commands';
import { createSession, Session } from './session';
import { lines } from './subtitles';
import { trace } from './traces';
import { Stream, Item } from './types';
import { reason, T } from './texts';

declare var webapis: any;
export function playbackScreen(cx: Context, from: Item, ticks: number, h: Clock): Screen {
    var root = el('screen playback'), mask = el('mask', root), pauseImageEl = el('pauseimg', root), osd = el('osd', root), subEl = el('subtitles', root), spinner = el('spinner', root, T.loading);
    var title = pos(el('osdtitle', osd), 100, 776, 1200), subtitle = pos(el('osdsub', osd), 100, 830, 1200);
    var bar = pos(el('osdbar', osd), 100, 882, 1720, 8), cursor = el('osdcursor', bar);
    var leftTimeEl = pos(el('osdtime', osd), 100, 912, 300), rightTimeEl = pos(el('osdtime d', osd), 1520, 912, 300);
    var help = pos(el('osdhelp', osd, T.playbackHelp), 400, 914, 1120);
    var endEl = pos(el('osdsub d', osd), 1320, 830, 500), tickMarks = el('osdticks', bar), preview = el('preview', root);
    var barFrame = pos(el('commands inactive', osd), 0, 912, 1920), barButtonsView = createCommands(barFrame), barActive = false, onTimeline = false;
    pos(el('osdhelp jump', osd, T.jumpHelp), 240, 914, 490);
    var skipEl = el('skip', root), infoBoxEl = el('playinfo', root), skip: { act(): void } | null = null;
    var read = '', chapters: Chapter[] = [], segments: Segment[] = [], thumbnails: Thumbnails | null = null, before: Item | null = null, after: Item | null = null;
    var lastSegment: Segment | null = null, skipTimer = 0, infoTimer = 0, sheet = '', previewLoad: { cancel(): void } | null = null, stretched = false;
    var pauseStateEl = pos(el('osdstate', osd, ''), 1320, 776, 500), card = el('upcoming', root), upcoming: { item: Item; remaining: number; timer: number } | null = null;
    var object = document.createElement('object');
    var item = from, session: Session | null = null, menu: Menu | null = null;
    var timer = 0, jumpTimer = 0, target: number | null = null;
    var freePauseImage: (() => void) | null = null, imagePause = false;
    var lastTime = 0, startTime = 0, image = false, failure = '', dead = false;
    title.dir = subtitle.dir = 'auto';
    object.setAttribute('type', 'application/avplayer');
    object.className = 'avplayer';
    document.body.insertBefore(object, document.body.firstChild);
    document.documentElement.classList.add('video');

    /** The subtitle moves up above the banner. */
    function banner(yes: boolean) {
        setClass(osd, 'on', yes);
        setClass(subEl, 'up', yes);
        setClass(skipEl, 'up', yes);
        if (!yes) activateBar(false);
    }
    function showOsd(remaining?: boolean) {
        banner(true);
        if (timer) clearTimeout(timer);
        timer = remaining ? 0 : setTimeout(hideOsd, barActive ? 9000 : 4500);
    }
    function hideOsd() {
        timer = 0;
        /* Menu open: the banner stays, closing the menu restarts the delay. */
        if (!failure && !menu && target === null && !paused()) banner(false);
    }
    function paused(): boolean { return !!session && session.player.state() === 'pause'; }
    /** The video plays, is paused or seeks: the remote can act on it. */
    function controllable(s: Session): boolean { return ['playback', 'pause', 'forward'].indexOf(s.player.state()) >= 0; }
    function paint(ms: number) {
        var d = session ? session.player.duration() : 0;
        if (!d && item.RunTimeTicks) d = item.RunTimeTicks / 10000;
        leftTimeEl.textContent = hour(ms);
        endEl.textContent = d ? T.ends(timeIn(d - ms)) : '';
        rightTimeEl.textContent = d ? '-' + hour(d - ms) : '';
        cursor.style.width = (d ? Math.min(100, ms / d * 100) : 0) + '%';
    }
    function say(pause: boolean) {
        pauseStateEl.textContent = pause ? T.paused : '';
        /* While paused, the end time means nothing any more. */
        setClass(endEl, 'cache', pause);
        setClass(osd, 'failure', !!failure);
        putButtons(pause);
        updateHelp(pause);
    }
    /** While paused the stream is closed: the film's image replaces black, until the first frame after resuming. */
    function showPause() {
        if (freePauseImage) return;
        var u = bigImage(cx, item);
        if (!u) return;
        freePauseImage = loadImage(cx, pauseImageEl, u, 0, function (ok) {
            if (!ok) return;
            imagePause = true;
            pauseImageEl.style.display = 'block';
        });
    }
    function hidePause() {
        if (freePauseImage) freePauseImage();
        freePauseImage = null;
        imagePause = false;
        pauseImageEl.style.display = 'none';
        /* Heavy decoded image (~8 MB): released before the video starts again. */
        pauseImageEl.style.backgroundImage = '';
    }
    function begin(i: Item, ms: number) {
        closeUpcoming();
        closeMenu();
        hidePause();
        forgetExtras();
        activateBar(false);
        target = null;
        item = i;
        failure = '';
        startTime = Date.now();
        image = false;
        lastTime = ms;
        say(false);
        subEl.innerHTML = '';
        if (i.Type === 'Episode') {
            title.textContent = i.SeriesName || i.Name;
            subtitle.textContent = episodeName(i);
        } else {
            title.textContent = i.Name;
            subtitle.textContent = String(i.ProductionYear || '');
        }
        showOsd();
        paint(ms);
        var finalTicks = 0, s = session = createSession(cx.api, webapis.avplay as AvPlay, h, {
            state: function (e) {
                if (s !== session) return;
                say(e === 'pause');
                if (e === 'pause') showPause();
                else if (e !== 'forward' && !(e === 'preparing' && imagePause)) hidePause();
                /* Reconnecting: OK can no longer skip anything; offered again later if relevant. */
                /* The start of the film is never shown before the resume seek. */
                if (e === 'preparing' || e === 'playback' || e === 'pause') mask.style.display = e === 'preparing' ? 'block' : 'none';
                if (e === 'preparing') {
                    hideSkip();
                    lastSegment = null;
                }
                if (e === 'pause') showOsd(true);
                else if (e === 'playback') {
                    setClass(spinner, 'on', false);
                    showOsd();
                    readExtras();
                }
            },
            time: function (ms2) {
                if (s !== session) return;
                if (!image) {
                    image = true;
                    trace('image', (Date.now() - startTime) + 'ms');
                }
                watch(ms2);
                if (target !== null || Math.abs(ms2 - lastTime) < 500) return;
                lastTime = ms2;
                if (osd.className.indexOf('on') > 0) paint(ms2);
            },
            waiting: function (o) { if (s === session) setClass(spinner, 'on', o); },
            subtitle: function (t) { if (s === session) paintSubtitle(t); },
            trace: trace,
            onLeave: function (ms3, d) {
                finalTicks = d && ms3 > d * 0.9 ? 0 : Math.round(ms3 * 10000);
                cx.onLeave(i, finalTicks, Math.round(d * 10000));
            },
            saved: function () { cx.saved(i.Id, finalTicks); },
            message: cx.message,
            done: function () { if (s === session) next(); },
            failure: function (m) {
                if (s !== session) return;
                failure = m;
                closeMenu();
                activateBar(false);
                hideSkip();
                hideInfo();
                if (target !== null) lastTime = target;
                abandonJump();
                say(false);
                setClass(spinner, 'on', false);
                subtitle.textContent = T.playbackFailed(reason(m));
                showOsd(true);
            }
        }, i);
        setClass(spinner, 'on', true);
        s.player.stretch(stretched);
        s.start(ms);
    }
    function paintSubtitle(t: string) {
        subEl.innerHTML = '';
        if (!t) return;
        var b = document.createElement('span'), l = lines(t);
        b.dir = 'auto';
        for (var i = 0; i < l.length; i++) {
            if (i) b.appendChild(document.createElement('br'));
            b.appendChild(document.createTextNode(l[i]));
        }
        subEl.appendChild(b);
    }
    function next() {
        if (item.Type !== 'Episode' || !item.SeriesId) {
            cx.close();
            return;
        }
        var de = item.Id;
        abandonJump();
        hideSkip();
        closeMenu();
        setClass(spinner, 'on', true);
        cx.api.following(item.SeriesId, de, function (e, l) {
            if (dead || item.Id !== de) return;
            var n = !e && l && l.filter(function (x) { return x.Id !== de; })[0];
            setClass(spinner, 'on', false);
            if (n) announce(cx.freshen(n));
            else cx.close();
        });
    }
    /** Next episode: announced for 10 s, OK plays it at once, Back stops. */
    function announce(n: Item) {
        var a = upcoming = { item: n, remaining: 10, timer: 0 };
        subEl.innerHTML = '';
        banner(false);
        (function tic() {
            if (a !== upcoming) return;
            if (a.remaining <= 0) return launchUpcoming();
            card.innerHTML = '';
            el('upcoming-t', card, T.nextIn(a.remaining));
            el('upcoming-n', card, episodeName(n));
            el('upcoming-a', card, T.nextHelp);
            setClass(card, 'on', true);
            a.remaining--;
            a.timer = setTimeout(tic, 1000);
        })();
    }
    function closeUpcoming() {
        if (upcoming) clearTimeout(upcoming.timer);
        upcoming = null;
        setClass(card, 'on', false);
    }
    function launchUpcoming() {
        if (!upcoming) return;
        var n = upcoming.item;
        begin(n, (n.UserData && n.UserData.PlaybackPositionTicks || 0) / 10000);
    }
    function upcomingKey(t: Key): boolean {
        if (t === 'ok' || t === 'playback' || t === 'playpause') launchUpcoming();
        else if (t === 'back' || t === 'stop') cx.close();
        return true;
    }
    function jump(step: number) {
        if (!session || !controllable(session)) return;
        if (target === null) target = session.player.position();
        var d = session.player.duration();
        target = Math.max(0, d ? Math.min(target + step, d - 3000) : target + step);
        hideSkip();
        paint(target);
        showPreview(target);
        showOsd(true);
        if (jumpTimer) clearTimeout(jumpTimer);
        jumpTimer = setTimeout(function () {
            jumpTimer = 0;
            if (target !== null && session) {
                lastTime = target;
                session.player.seek(target);
                lastSegment = null;
            }
            target = null;
            hidePreview();
            showOsd();
        }, 700);
    }
    function toggle() {
        if (!session) return;
        if (failure) begin(item, lastTime);
        else if (controllable(session)) session.player.toggle();
        else if (session.started() || session.player.paused()) {
            session.player.toggle();
            cx.message(session.player.paused() ? T.pauseOnReturn : T.playOnReturn);
        }
    }
    function trackName(f: Stream) { return f.DisplayTitle || f.Language || f.Codec || T.track(f.Index); }
    function subtitleGroup(s: Session): Group {
        var t = s.tracks('Subtitle');
        var l: Choice[] = [{ key: 's-1', text: T.none, active: t.choice === undefined || t.choice < 0, act: function () { s.chooseSubtitle(-1); } }];
        return {
            title: T.subtitles, choice: l.concat(t.list.map(function (f) {
                return { key: 's' + f.Index, text: trackName(f), active: f.Index === t.choice, act: function () { s.chooseSubtitle(f.Index); } };
            }))
        };
    }
    function audioGroup(s: Session): Group {
        var a = s.tracks('Audio');
        return {
            title: T.audio, choice: a.list.map(function (f) {
                return { key: 'a' + f.Index, text: trackName(f), active: f.Index === a.choice, act: function () { s.chooseAudio(f.Index); } };
            })
        };
    }
    function openGroupMenu(groups: (s: Session) => Group[]) {
        if (!session || failure || menu || !controllable(session)) return;
        hideInfo();
        var s = session;
        menu = openMenu(root, function () { return groups(s).filter(function (g) { return g.choice.length > 0; }); }, menuClosed);
    }
    function menuClosed() {
        menu = null;
        if (!dead && osd.className.indexOf('on') > 0) showOsd(paused() || target !== null);
    }
    function chapterMenu() {
        openGroupMenu(function (s) {
            var here = chapterAt(chapters, s.player.position() * 10000);
            return [{
                title: T.chapters, choice: chapters.map(function (c, k) {
                    var ms = c.StartPositionTicks / 10000;
                    return { key: 'c' + k, text: hour(ms) + '   ' + (c.Name || T.chapterN(k + 1)), active: k === here, act: function () { goTo(ms); } };
                })
            }];
        });
    }
    function settingsMenu() {
        openGroupMenu(function (s) {
            var t = size(), d = s.shift(), watched = seeThumbnails(), l: Group[] = [];
            if (s.textAdjustable()) {
                l.push({
                    title: T.subtitleSize, choice: [T.small, T.normal, T.big, T.veryLarge].map(function (x, k) {
                        return { key: 't' + k, text: x, active: k === t, remaining: true, act: function () { chooseSize(k); } };
                    })
                });
            }
            l.push({
                title: T.pictureFormat, choice: [false, true].map(function (x) {
                    return {
                        key: 'f' + x, text: x ? T.stretched : T.fitted, active: x === stretched, remaining: true,
                        act: function () {
                            stretched = x;
                            s.player.stretch(x);
                        }
                    };
                })
            });
            if (thumbnails) {
                l.push({
                    title: T.thumbnails, choice: [true, false].map(function (x) {
                        return { key: 'v' + x, text: x ? T.yes : T.no, active: x === watched, remaining: true, act: function () { cx.cache.write('thumbnails', x); } };
                    })
                });
            }
            l.push({ title: T.playbackInfo, choice: [{ key: 'facts', text: T.show, act: showInfo }] });
            if (s.textAdjustable()) {
                l.push({
                    title: T.subtitleShift, columns: 3, choice: [-500, 0, 500].map(function (x) {
                        var v = (d > 0 ? '+' : '') + (d ? decimal(d / 1000) : '0');
                        return {
                            key: 'd' + x, text: x < 0 ? '− ' + T.seconds(decimal(0.5)) : x ? '+ ' + T.seconds(decimal(0.5)) : T.seconds(v), active: !x && !!d, remaining: true,
                            act: function () { s.shiftBy(x ? Math.max(-30000, Math.min(30000, d + x)) : 0); }
                        };
                    })
                });
            }
            return l;
        });
    }
    function seeThumbnails(): boolean { return cx.cache.read<boolean>('thumbnails') !== false; }
    function size(): number {
        var t = cx.cache.read<number>('subtitleSize');
        return t === 0 || t === 2 || t === 3 ? t : 1;
    }
    function chooseSize(k: number) {
        cx.cache.write('subtitleSize', k);
        applySize();
    }
    function applySize() { for (var k = 0; k < 4; k++) setClass(subEl, 't' + k, k === size()); }
    function showInfo() {
        if (!session) return;
        var i = session.facts(), s = i.source, l: string[] = [i.transcode ? T.converted : T.direct];
        if (s) {
            l.push((s.Container || '') + (s.Bitrate ? '   ' + T.bitrate(decimal(s.Bitrate / 1e6)) : ''));
            (s.MediaStreams || []).forEach(function (f) {
                if (f.Type === 'Video' || f.Type === 'Audio' && f.Index === i.audio) l.push((f.DisplayTitle || f.Codec || '') + (f.Width && f.Height ? '   ' + f.Width + ' × ' + f.Height : ''));
            });
        }
        infoBoxEl.innerHTML = '';
        l.forEach(function (t) { el('playinfo-l', infoBoxEl, t); });
        setClass(infoBoxEl, 'on', true);
        if (infoTimer) clearTimeout(infoTimer);
        infoTimer = setTimeout(hideInfo, 12000);
    }
    function hideInfo() {
        if (infoTimer) clearTimeout(infoTimer);
        infoTimer = 0;
        setClass(infoBoxEl, 'on', false);
    }

    /* --- Button bar --- */
    function barButtons(pause: boolean): Command[] {
        var l: Command[] = [];
        l.push({ key: 'start', icon: 'start', text: T.startB, act: function () { goTo(0); } });
        if (before) l.push({ key: 'before', icon: 'previous', text: T.previous, act: function () { if (before) changeEpisode(before, false); } });
        l.push({ key: 'pause', icon: pause ? 'play' : 'pause', text: pause ? T.playB : T.pauseB, act: toggle });
        if (after) l.push({ key: 'after', icon: 'next', text: T.nextB, act: function () { if (after) changeEpisode(after, false); } });
        l.push({ key: 'sub', icon: 'sub', text: T.subtitles, act: function () { openGroupMenu(function (s) { return [subtitleGroup(s)]; }); } });
        if (session && session.tracks('Audio').list.length) l.push({ key: 'audio', icon: 'audio', text: T.audio, act: function () { openGroupMenu(function (s) { return [audioGroup(s)]; }); } });
        if (chapters.length) l.push({ key: 'chapters', icon: 'chapters', text: T.chapters, act: chapterMenu });
        l.push({ key: 'settings', icon: 'settings', text: T.settings, act: settingsMenu });
        return l;
    }
    function putButtons(pause: boolean) { barButtonsView.put(barButtons(pause)); }
    function updateHelp(pause: boolean) {
        help.textContent = failure ? T.failureHelp : pause ? T.pauseHelp : skip ? T.skipHelp : T.playbackHelp;
    }
    function activateBar(yes: boolean) {
        barActive = yes;
        setClass(barFrame, 'inactive', !yes);
        setClass(osd, 'opened', yes);
        setClass(subEl, 'plus', yes);
        aimTimeline(yes && onTimeline);
        setClass(skipEl, 'retracted', yes);
        updateHelp(paused());
    }
    /** Timeline selected: left and right seek, as when the bar is closed. */
    function aimTimeline(yes: boolean) {
        onTimeline = yes;
        setClass(bar, 'selected', yes);
        setClass(osd, 'time', yes);
        setClass(barFrame, 'idle', yes);
    }
    /** ▲ opens on the timeline, ▼ on Pause; never on a button that changes the video. */
    function enterBar(time: boolean) {
        if (!session || failure || !controllable(session)) return showOsd(!!failure);
        putButtons(paused());
        barButtonsView.choose('pause');
        onTimeline = time;
        activateBar(true);
        showOsd(paused() || target !== null);
    }
    function barKey(t: Key): boolean {
        if (onTimeline && t !== 'up' && t !== 'down' && t !== 'back') {
            /* Timeline: same keys as when the bar is closed. */
            return false;
        }
        if (t === 'up' || onTimeline && t === 'down') {
            aimTimeline(t === 'up');
            showOsd(paused() || target !== null);
            return true;
        }
        if (t === 'left' || t === 'right') barButtonsView.move(t);
        else if (t === 'ok') {
            barButtonsView.act();
            if (dead || !barActive) return true;
        } else if (t === 'down' || t === 'back') activateBar(false);
        else return false;
        showOsd(paused() || target !== null);
        return true;
    }
    function abandonJump() {
        if (jumpTimer) clearTimeout(jumpTimer);
        jumpTimer = 0;
        target = null;
        hidePreview();
    }
    /** Direct jump (start, chapter, intro); a segment already skipped is not offered again if the TV lands slightly before its end. */
    function goTo(ms: number, alreadySkipped?: Segment) {
        if (!session || !controllable(session)) return;
        abandonJump();
        hideSkip();
        lastSegment = alreadySkipped || null;
        lastTime = ms;
        paint(ms);
        session.player.seek(ms);
        showOsd(paused());
    }
    /** `watched`: the credits have started, the episode being left counts as watched. */
    function changeEpisode(n: Item, watched: boolean) {
        if (!session) return;
        var s = session, end = watched ? s.player.duration() : 0, la = target;
        abandonJump();
        s.halt(end || (la === null ? undefined : la));
        begin(cx.freshen(n), (n.UserData && n.UserData.PlaybackPositionTicks || 0) / 10000);
    }

    /* --- Chapters, intro, thumbnails, neighbouring episodes: after the first frame, never blocking --- */
    function forgetExtras() {
        read = '';
        chapters = [];
        segments = [];
        thumbnails = before = after = null;
        lastSegment = null;
        tickMarks.innerHTML = '';
        hideSkip();
        hidePreview();
        hideInfo();
    }
    function readExtras() {
        var id = item.Id;
        if (read === id) return;
        read = id;
        cx.api.item(id, function (e, v) {
            if (dead || item.Id !== id || read !== id || e || !v) return;
            var i = session && session.facts().source;
            chapters = usefulChapters(v.Chapters);
            thumbnails = usefulThumbnails(v.Trickplay, i ? i.Id : id);
            paintTicks();
            putButtons(paused());
        });
        cx.api.segments(id, function (e, l) {
            if (!dead && item.Id === id && read === id && !e) segments = usefulSegments(l);
        });
        if (item.Type !== 'Episode' || !item.SeriesId) return;
        cx.api.neighbors(item.SeriesId, id, function (e, l) {
            if (dead || item.Id !== id || read !== id || e || !l) return;
            l.forEach(function (x, k) {
                if (x.Id !== id) return;
                before = l[k - 1] || null;
                after = l[k + 1] || null;
            });
            /* Already in the credits: the offer was waiting for this answer. */
            if (after && lastSegment && lastSegment.Type === 'Outro') lastSegment = null;
            putButtons(paused());
        });
    }
    function paintTicks() {
        var d = session ? session.player.duration() : 0;
        tickMarks.innerHTML = '';
        if (!d) return;
        chapters.forEach(function (c) {
            var p = c.StartPositionTicks / 10000 / d;
            if (p > 0.005 && p < 0.995) pos(el('osdtick', tickMarks), Math.round(p * 1720) - 1, 0, 3, 8);
        });
    }
    /** Offers to skip the intro or to go on at the credits, 12 s, once per pass. */
    function watch(ms: number) {
        if (target !== null) return;
        var s = segmentAt(segments, ms * 10000);
        if (s === lastSegment) return;
        lastSegment = s;
        hideSkip();
        if (!s) return;
        var seg = s, text = seg.Type === 'Intro' ? T.skipIntro : seg.Type === 'Recap' ? T.skipRecap : seg.Type === 'Commercial' ? T.skipAd : '';
        if (seg.Type === 'Outro' && after) {
            text = T.skipCredits;
            skip = { act: function () { if (after) changeEpisode(after, true); } };
        } else if (text) {
            skip = {
                act: function () {
                    goTo(seg.EndTicks / 10000, seg);
                }
            };
        } else return;
        skipEl.textContent = 'OK   ' + text;
        setClass(skipEl, 'on', true);
        updateHelp(paused());
        skipTimer = setTimeout(hideSkip, 12000);
    }
    function hideSkip() {
        if (skipTimer) clearTimeout(skipTimer);
        skipTimer = 0;
        skip = null;
        setClass(skipEl, 'on', false);
        updateHelp(paused());
    }
    function showPreview(ms: number) {
        var d = session ? session.player.duration() : 0;
        if (!thumbnails || !d || !seeThumbnails()) return;
        var v = thumbnails, t = tileAt(v, ms), url = cx.api.thumbnail(item.Id, v.width, t.n, v.source), s = preview.style;
        s.left = Math.round(Math.max(100, Math.min(1820 - v.g.Width, 100 + ms / d * 1720 - v.g.Width / 2))) + 'px';
        s.top = ((barActive ? 752 : 832) - v.g.Height) + 'px';
        s.width = v.g.Width + 'px';
        s.height = v.g.Height + 'px';
        s.backgroundPosition = -t.x + 'px ' + -t.y + 'px';
        setClass(subEl, 'cache', true);
        if (sheet === url) {
            setClass(preview, 'on', true);
            return;
        }
        setClass(preview, 'on', false);
        if (previewLoad) previewLoad.cancel();
        previewLoad = cx.images.ask(url, 0, function (ok) {
            previewLoad = null;
            if (!ok || dead || thumbnails !== v) return;
            sheet = url;
            s.backgroundImage = 'url("' + url + '")';
            setClass(preview, 'on', target !== null);
        });
    }
    function hidePreview() {
        if (previewLoad) previewLoad.cancel();
        previewLoad = null;
        /* Heavy decoded sheet (~23 MB): released as soon as the seek ends. */
        sheet = '';
        preview.style.backgroundImage = '';
        setClass(preview, 'on', false);
        setClass(subEl, 'cache', false);
    }
    function closeMenu() { if (menu) menu.close(); }
    function onKey(t: Key): boolean {
        if (upcoming) return upcomingKey(t);
        /* Pause and play also work with a menu open. */
        if (menu && t !== 'pause' && t !== 'playback' && t !== 'playpause') return menu.onKey(t);
        if (t === 'back' && infoBoxEl.className.indexOf(' on') > 0) {
            hideInfo();
            return true;
        }
        if (barActive && barKey(t)) return true;
        if (t === 'ok' && skip && !barActive && !failure && target === null && session && session.player.state() === 'playback') {
            skip.act();
            return true;
        }
        switch (t) {
            case 'back':
            case 'stop': cx.close(); break;
            case 'left': jump(-10000); break;
            case 'right': jump(30000); break;
            case 'rewind': jump(-60000); break;
            case 'forward': jump(60000); break;
            case 'ok':
            case 'playpause': toggle(); break;
            case 'playback':
                if (failure) toggle();
                else if (session) session.player.resume();
                break;
            case 'pause': if (session) session.player.pause(); break;
            case 'up': enterBar(true); break;
            case 'down': enterBar(false); break;
            default: showOsd();
        }
        return true;
    }
    help.style.textAlign = 'center';
    applySize();
    begin(from, ticks / 10000);
    return {
        el: root,
        name: 'playback',
        onKey: onKey,
        /* App hidden: AVPlay 2015 does not always survive; save and go back to the details. */
        hide: function () { cx.close(); },
        destroy: function () {
            dead = true;
            closeMenu();
            closeUpcoming();
            hidePause();
            forgetExtras();
            barButtonsView.clear();
            if (infoTimer) clearTimeout(infoTimer);
            if (timer) clearTimeout(timer);
            if (jumpTimer) clearTimeout(jumpTimer);
            if (session) session.halt(target === null ? undefined : target);
            session = null;
            /* The video surface stays in place until the native close. */
            setTimeout(function () { detach(object); }, 1000);
            document.documentElement.classList.remove('video');
        }
    };
}
