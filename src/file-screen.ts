import { Screen } from './context';
import { el, pos } from './dom';
import { fileInfo } from './format';
import { Item } from './types';

/** File details: read only. */
export function fileScreen(i: Item): Screen {
    var root = el('screen');
    pos(el('header', root, i.SeriesName ? i.SeriesName + ' · ' + i.Name : i.Name), 80, 60, 1760);
    fileInfo(i).forEach(function (t, k) { pos(el('facts', root, t), 80, 170 + k * 46, 1760); });
    return { el: root, name: 'file', onKey: function () { return false; } };
}
