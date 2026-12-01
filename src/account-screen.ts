import { Button, buttonRow } from './cards';
import { Context, Screen } from './context';
import { STARTUP_MAX_LENGTH, cleanStartup } from './startup';
import { el, pos } from './dom';
import { inputScreen } from './input-screen';
import { createStack } from './stack';
import { T } from './texts';

/** Settings of this TV and signed-in account. `choice`: button selected on opening. */
export function accountScreen(cx: Context, choice?: string): Screen {
    var root = el('screen'), c = cx.account, dead = false, confirmed = false;
    pos(el('header', root, T.account), 80, 60);
    var who = pos(el('facts', root, T.user(c.name || '…')), 80, 160, 1760);
    pos(el('facts', root, T.server(c.server)), 80, 206, 1760);
    pos(el('facts', root, T.version(cx.appVersion)), 80, 252, 1760);
    var frame = pos(el('frame', root), 0, 340, 1920, 600), stack = createStack(frame, 600, false);
    if (!c.name) {
        cx.api.self(function (_, u) {
            if (!dead && u && u.Name) who.textContent = T.user(u.Name);
        });
    }
    function put(targeted?: string) {
        var l: Button[] = confirmed ? [
            { key: 'no', text: T.cancel, act: function () { ask(false); } },
            { key: 'yes', text: T.yesSignOut, act: cx.signOut }
        ] : [
            { key: 'theme', text: T.theme(cx.theme()), act: cx.changeTheme },
            {
                key: 'backdrop', text: cx.cache.read<boolean>('noBackdrop') ? T.backdropOff : T.backdropOn,
                act: function () {
                    cx.cache.write('noBackdrop', !cx.cache.read<boolean>('noBackdrop'));
                    put('backdrop');
                }
            },
            { key: 'language', text: T.language, act: cx.changeLanguage },
            { key: 'startup', text: T.startupAnimation(cleanStartup(cx.cache.read('startup'))), act: editStartup },
            { key: 'change', text: T.changeAccount, act: cx.changeAccount },
            { key: 'exit', text: T.signOut, act: function () { ask(true); } }
        ];
        /* Not applicable: the Classic theme has no image on the home screen. */
        l = l.filter(function (b) { return b.key !== 'backdrop' || cx.theme() === 'cinema'; });
        stack.put(l.map(function (b) { return buttonRow(b.key!, [b], 80, 10, 640, 100); }));
        l.forEach(function (b, k) { if (k === 0 || b.key === targeted) stack.choose(k, 0); });
    }
    function editStartup() {
        cx.open(inputScreen(T.startupTitle, cleanStartup(cx.cache.read('startup')), false, function (s) {
            var t = cleanStartup(s);
            cx.cache.write('startup', t);
            put('startup');
            cx.animate(t);
        }, cx.close, false, STARTUP_MAX_LENGTH));
    }
    function ask(yes: boolean) {
        confirmed = yes;
        /* Cancelled: back to "Sign out". */
        put(yes ? undefined : 'exit');
    }
    put(choice);
    return {
        el: root,
        name: 'account',
        onKey: function (t) {
            if (t === 'ok') {
                stack.act();
                return true;
            }
            return (t === 'up' || t === 'down') && stack.move(t);
        },
        destroy: function () {
            dead = true;
            stack.clear();
        }
    };
}
