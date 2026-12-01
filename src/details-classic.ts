/** "Classic" details layout: poster, banner, framed overview, episodes as a list. */
import { decorate, loadImage } from './cards';
import { Context } from './context';
import { el, pos } from './dom';
import { decimal, duration } from './format';
import { Row } from './stack';
import { T } from './texts';
import { Item } from './types';

export const XC = 624, CLASSIC_WIDTH = 1230;
export function classicHead(cx: Context, it: Item, free: (() => void)[]): HTMLElement {
    var t = el('head'), logo = cx.api.logo(it), af: HTMLElement;
    pos(el('banner', t), 0, 340, 1920, 190);
    af = pos(el('poster', t), 77, 190, 460, 690);
    free.push(loadImage(cx, af, cx.api.poster(it, 460, 690), 0));
    decorate(af, it);
    if (logo) free.push(loadImage(cx, pos(el('logo', t), 1390, 96, 460, 184), logo, 2));
    pos(el('title', t, it.Type === 'Episode' || it.Type === 'Season' ? it.SeriesName || it.Name : it.Name), XC, 348, CLASSIC_WIDTH);
    pos(el('facts', t), XC, 406, CLASSIC_WIDTH);
    if (it.Overview) el('overview-t', pos(el('overview', t), XC, 552, CLASSIC_WIDTH), it.Overview);
    return t;
}
export function classicSignature(cx: Context, it: Item, facts: string): string {
    var u = it.UserData || {};
    return [it.Name, it.Overview, facts, cx.api.poster(it, 460, 690), cx.api.logo(it), u.Played, u.UnplayedItemCount, u.PlayedPercentage].join('|');
}
export function classicEpisodeRow(cx: Context, ep: Item, act: () => void): Row {
    return {
        key: 'e' + ep.Id, n: 1, x: XC, y: 6, l: CLASSIC_WIDTH, h: 190, step: CLASSIC_WIDTH, visibles: 1, height: 208,
        render: function (e) {
            e.classList.add('episode');
            var v = pos(el('thumbnail', e), 4, 4, 324, 182), lib = loadImage(cx, v, cx.api.landscape(ep, 324, 182), 1);
            decorate(v, ep);
            pos(el('etitle', e, (ep.IndexNumber !== undefined ? ep.IndexNumber + '. ' : '') + ep.Name), 352, 10, CLASSIC_WIDTH - 380);
            pos(el('einfo', e, duration(ep.RunTimeTicks) + (ep.CommunityRating ? '   ★ ' + decimal(ep.CommunityRating) : '') + T.toDetails), 352, 52, CLASSIC_WIDTH - 380);
            pos(el('eoverview', e, ep.Overview || ''), 352, 86, CLASSIC_WIDTH - 380, 96);
            return lib;
        },
        act: act
    };
}
