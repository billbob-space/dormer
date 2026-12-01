import { header } from './api';
import { Button, buttonRow } from './cards';
import { Screen } from './context';
import { el, pos } from './dom';
import { inputScreen } from './input-screen';
import { createStack } from './stack';
import { Cancelable, HttpRequest } from './network';
import { findServer } from './server';
import { Account } from './types';
import { reason, T } from './texts';

interface Tools { httpRequest: HttpRequest; device: string; version: string; open(e: Screen): void; close(): void; changeLanguage(address: string): void; }
/** Signing in to a server: address, then code (Quick Connect) or user name and password. Only the token is kept. */
export function signInScreen(o: Tools, address: string, done: (c: Account) => void, cancel?: () => void, notice?: string): Screen {
    var root = el('screen'), title = pos(el('header', root, T.signInTitle), 80, 60, 1760), state = pos(el('facts', root), 80, 140, 1760);
    if (notice) pos(el('facts', root, notice), 80, 178, 1760);
    var prompt = pos(el('prompt', root), 0, 690, 1920), code = pos(el('code', root), 0, 750, 1920), codeWait = pos(el('prompt', root), 0, 930, 1920), frame = pos(el('frame', root), 0, 220, 1920, 540), stack = createStack(frame, 540, false);
    var h = { Authorization: header({ device: o.device }, o.version), Accept: 'application/json' };
    var server = '', quick = false, busy = false, dead = false, gen = 0, timer = 0, search: Cancelable | null = null, name = '', touched = false;

    function say(t: string) { state.textContent = t; }
    function put() {
        var l: Button[] = [];
        if (quick) l.push({ key: 'code', text: T.withCode, act: askCode });
        if (server) l.push({ key: 'mdp', text: T.usernamePassword, act: editName });
        l.push({ key: 'server', text: server ? T.changeServer : T.serverAddress, act: editAddress });
        prompt.textContent = quick ? T.codeHint : '';
        if (!cancel) l.push({ key: 'language', text: T.language, act: function () { o.changeLanguage(address); } });
        if (cancel) l.push({ key: 'cancel', text: T.cancel, act: function () {
            dead = true;
            cancel!();
        } });
        stack.put(l.map(function (b) { return buttonRow(b.key!, [b], 80, 10, 640, 100); }));
    }
    function stopCode() {
        gen++;
        if (timer) clearTimeout(timer);
        timer = 0;
        code.textContent = codeWait.textContent = '';
        prompt.textContent = quick ? T.codeHint : '';
    }
    function editAddress() {
        if (busy) return;
        stopCode();
        o.open(inputScreen(T.addressExample, address, false, verify, o.close, true));
    }
    function verify(input: string) {
        address = input.trim();
        server = '';
        quick = touched = false;
        title.textContent = T.signInTitle;
        if (search) search.cancel();
        put();
        if (!address) return say(T.enterAddress);
        say(T.searchingServer);
        search = findServer(o.httpRequest, address, o.device, o.version, function (i, e) {
            if (dead) return;
            search = null;
            if (!i) return say(T.serverNotFound(reason(e)));
            server = address = i.address;
            title.textContent = i.name;
            say(server + (i.version ? '   Jellyfin ' + i.version : '') + (/^http:/.test(server) ? T.unencrypted : ''));
            put();
            stack.choose(0, 0);
            var s = server;
            o.httpRequest<any>({ url: s + '/QuickConnect/Enabled', headers: h, tries: 1 }, function (e2, v) {
                if (dead || s !== server || e2 || v !== true) return;
                quick = true;
                put();
                /* The code first, unless a choice is already under way. */
                if (!touched) stack.choose(0, 0);
            });
        });
    }
    function editName() {
        if (busy) return;
        stopCode();
        o.open(inputScreen(T.username, name, false, function (n) {
            name = n.trim();
            if (name) o.open(inputScreen(T.passwordOf(name), '', true, identifier, o.close));
        }, o.close));
    }
    function identifier(password: string) {
        say(T.signingIn);
        accept('/Users/AuthenticateByName', { Username: name, Pw: password }, function (e) {
            say(e === 'http 401' ? T.usernameRefused : T.signInFailed(reason(e)));
        });
    }
    function accept(path: string, body: any, refusal: (e: string) => void) {
        var s = server;
        busy = true;
        o.httpRequest<any>({ method: 'POST', url: s + path, headers: h, body: body }, function (e, r) {
            busy = false;
            if (dead) return;
            if (e || !r || !r.AccessToken || !r.User) return refusal(e || T.unexpectedAnswer);
            done({ server: s, token: r.AccessToken, user: r.User.Id, device: o.device, name: r.User.Name });
        });
    }
    function askCode() {
        if (busy) return;
        stopCode();
        var g = gen, s = server;
        say(T.requestCode);
        o.httpRequest<any>({ method: 'POST', url: s + '/QuickConnect/Initiate', headers: h }, function (e, v) {
            if (dead || g !== gen) return;
            if (e || !v || !v.Code) return say(T.noCode(reason(e)));
            code.textContent = v.Code;
            prompt.textContent = T.orTypeCode;
            codeWait.textContent = T.codePending;
            say(s);
            wait(v.Secret, g, s, 0);
        });
    }
    function wait(secret: string, g: number, s: string, n: number) {
        timer = setTimeout(function () {
            o.httpRequest<any>({ url: s + '/QuickConnect/Connect?secret=' + encodeURIComponent(secret), headers: h }, function (e, v) {
                if (dead || g !== gen) return;
                if (e === 'http 400' || e === 'http 401' || e === 'http 404' || n > 120) {
                    stopCode();
                    say(T.codeExpire);
                } else if (!v || !v.Authenticated) wait(secret, g, s, n + 1);
                else {
                    stopCode();
                    accept('/Users/AuthenticateWithQuickConnect', { Secret: secret }, function (e2) { say(T.signInRefused(reason(e2))); });
                }
            });
        }, 4000);
    }
    verify(address);
    return {
        el: root,
        name: 'signin',
        onKey: function (t) {
            touched = true;
            if (t === 'ok') {
                stack.act();
                return true;
            }
            /* Back: a late approval does not change the account. */
            if (t === 'back' && cancel) dead = true;
            return (t === 'up' || t === 'down') && stack.move(t);
        },
        destroy: function () {
            dead = true;
            stopCode();
            if (search) search.cancel();
            stack.clear();
        }
    };
}
