import { buttonRow } from './cards';
import { Context, Screen } from './context';
import { el, pos } from './dom';
import { episodeName, size } from './format';
import { createStack } from './stack';
import { trace } from './traces';
import { Cancelable } from './network';
import { Item } from './types';
import { reason, T } from './texts';

/** Only a film or an episode, a single file, and only if the server grants the right. */
export function deletable(i: Item): boolean {
    return (i.Type === 'Movie' || i.Type === 'Episode') && i.CanDelete === true && !!i.MediaSources && i.MediaSources.length === 1 && !!i.MediaSources[0] &&
        !(i.PartCount && i.PartCount > 1) && i.IndexNumberEnd === undefined;
}
/** A whole show or season, only if the server grants the right. */
export function groupDeletable(i: Item): boolean {
    return (i.Type === 'Series' || i.Type === 'Season') && i.CanDelete === true;
}
/** Two confirmations, "Cancel" selected by default each time, the second on another line. Never resent by itself. */
export function deletionScreen(cx: Context, i: Item, done: () => void): Screen {
    var root = el('screen'), group = groupDeletable(i), s = group ? null : i.MediaSources![0], pieces = (s && s.Path || '').split(/[\\/]/), file = pieces.pop() || '';
    pos(el('header', root, T.removeQuestion), 80, 90, 1760);
    pos(el('title', root, i.Type === 'Episode' ? (i.SeriesName || '') + ' · ' + episodeName(i)
        : i.Type === 'Season' ? (i.SeriesName ? i.SeriesName + ' · ' : '') + i.Name
        : i.Name + (i.ProductionYear && i.Name.indexOf('(' + i.ProductionYear + ')') < 0 ? ' (' + i.ProductionYear + ')' : '')), 80, 190, 1760);
    var count = pos(el('facts', root, s ? size(s.Size) + '   ' + file : T.counting), 80, 258, 1760);
    pos(el('facts', root, s ? pieces.join('/') : i.Path || ''), 80, 296, 1760);
    pos(el('facts', root, group ? T.eraseGroup : i.Type === 'Movie' ? T.eraseFilm : T.eraseEpisode), 80, 346, 1760);
    var state = pos(el('facts', root, T.noTrash), 80, 388, 1760), frame = pos(el('frame', root), 0, 460, 1920, 500);
    /* A show or season: nothing can be confirmed before its episodes are counted. */
    var stack = createStack(frame, 500, false), stage = group ? 3 : 0, elapsed = 0, sending = false, dead = false, episodes = 0, counting: Cancelable | null = null;

    function put() {
        elapsed = Date.now();
        var l = [buttonRow('a' + stage, [{ text: stage === 2 ? T.close : T.cancel, act: cancel }], 80, 10, 500, 110)];
        if (stage === 3) { stack.put(l); stack.choose(0, 0); return; }
        if (stage === 0) l.push(buttonRow('c', [{ text: T.proceed, act: proceed }], 80, 10, 500, 110));
        /* Reversed direction: the gesture of the first confirmation, repeated, cancels. */
        else if (stage === 1) l.unshift(buttonRow('s', [{ text: group ? T.yesRemoveEpisodes(episodes) : T.yesRemove, danger: true, act: remove }], 80, 10, 500, 110));
        stack.put(l);
        stack.choose(stage === 1 ? 1 : 0, 0);
    }
    function tooEarly(): boolean { return Date.now() - elapsed < 1000; }
    function cancel() { if (!sending && !(stage === 2 && tooEarly())) cx.close(); }
    function proceed() {
        if (tooEarly()) return;
        stage = 1;
        state.textContent = T.lastConfirmation;
        put();
    }
    function remove() {
        if (sending || tooEarly()) return;
        sending = true;
        state.textContent = T.deleting;
        trace('deletion', 'request ' + i.Type);
        cx.api.remove(i.Id, function (e) {
            trace('deletion', e || 'ok');
            sending = false;
            var missing = !e || e === 'http 404', refusal = e === 'http 401' || e === 'http 403' || e === 'writes disabled';
            if (missing) {
                cx.deleted(i.Id);
                /* Its episodes were in other lists too. */
                if (group) cx.changed();
            }
            /* Uncertain result: everything will be read again from the server. */
            else if (!refusal) cx.changed();
            if (dead) return;
            if (missing) {
                cx.message(e ? T.alreadyGone : T.deleted);
                done();
                return;
            }
            stage = 2;
            if (refusal) state.textContent = T.deletionRefused;
            else if (e === 'http 500') state.textContent = T.deletionFailed;
            else state.textContent = T.serverAnswer(reason(e));
            put();
        });
    }
    if (group) {
        var series = i.Type === 'Season' ? i.SeriesId || '' : i.Id;
        counting = cx.api.contents(series, i.Type === 'Season' ? i.Id : undefined, function (e, l) {
            counting = null;
            if (dead) return;
            if (e || !l || !series) {
                count.textContent = '';
                state.textContent = T.countFailed;
                stage = 2;
            } else {
                var seasons: { [id: string]: boolean } = {}, n = 0, bytes = 0;
                l.forEach(function (x) {
                    if (!x) return;
                    n++;
                    if (x.SeasonId) seasons[x.SeasonId] = true;
                    (x.MediaSources || []).forEach(function (m) { bytes += m && m.Size || 0; });
                });
                episodes = n;
                count.textContent = T.groupCount(i.Type === 'Series' ? Object.keys(seasons).length : 0, n, size(bytes));
                stage = 0;
            }
            put();
        });
    }
    put();
    return {
        el: root,
        name: 'deletion',
        onKey: function (t) {
            if (sending) return true;
            if (t === 'ok') stack.act();
            else if (t === 'up' || t === 'down') stack.move(t);
            else return false;
            return true;
        },
        destroy: function () {
            dead = true;
            if (counting) counting.cancel();
            stack.clear();
        }
    };
}
