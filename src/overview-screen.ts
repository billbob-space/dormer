import { Screen } from './context';
import { el, slide, pos } from './dom';
import { T } from './texts';

const VIEW = 792, STEP = 264;
/** Whole overview, scrolling. */
export function overviewScreen(title: string, text: string): Screen {
    var root = el('screen'), up = 0;
    pos(el('header', root, title), 80, 60, 1760);
    var t = pos(el('text', pos(el('frame', root), 80, 170, 1500, VIEW), text), 0, 0, 1500);
    pos(el('facts', root, T.overviewHelp), 80, 990, 1760);
    return {
        el: root,
        name: 'overview',
        onKey: function (s) {
            if (s !== 'up' && s !== 'down') return false;
            var max = Math.max(0, t.offsetHeight - VIEW);
            up = Math.max(0, Math.min(max, up + (s === 'down' ? STEP : -STEP)));
            slide(t, 0, -up);
            return true;
        }
    };
}
