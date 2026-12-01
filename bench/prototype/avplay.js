/* Fake TV: AVPlay played by a muted <video> tag. Never shipped in the app. */
(function () {
    var host = window.parent, st = 'NONE', L = {}, v, ready = null, end = false;
    function tv() { return host.tvSettings || {}; }
    function note(t) { if (host.note) host.note(t); }
    function block(ms) { var d = Date.now(); while (tv().slow && Date.now() - d < ms) { /* the TV freezes too */ } }
    function video() {
        if (v) return v;
        v = document.createElement('video');
        v.muted = true;
        v.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:-1;background:#000;display:none';
        document.body.appendChild(v);
        v.addEventListener('ended', function () {
            if (st === 'NONE' || end) return;
            end = true;
            note('end of the video');
            if (L.onstreamcompleted) L.onstreamcompleted();
        });
        return v;
    }
    setInterval(function () { if (st === 'PLAYING' && L.oncurrentplaytime) L.oncurrentplaytime(Math.round(v.currentTime * 1000)); }, 250);
    window.webapis = { avplay: {
        getState: function () { return st; },
        open: function () {
            if (tv().refuse) { note('opening refused'); throw { name: 'PLAYER_ERROR_NOT_SUPPORTED_FILE' }; }
            video().src = '/film.mp4';
            end = false;
            st = 'IDLE';
            note('opening');
        },
        close: function () {
            block(900);
            if (st !== 'NONE') note('closing');
            st = 'NONE';
            if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.style.display = 'none'; }
        },
        stop: function () { if (v) v.pause(); st = 'IDLE'; },
        setListener: function (l) { L = l; },
        setDisplayRect: function () { /* full screen */ },
        setDisplayMethod: function (m) { video().style.objectFit = /FULL/.test(m) ? 'fill' : 'contain'; note(/FULL/.test(m) ? 'picture stretched' : 'picture fitted'); },
        prepareAsync: function (ok) {
            var e = video(), a = e.src;
            setTimeout(function rest() {
                if (st !== 'IDLE' || e.src !== a) return;
                if (e.readyState < 1) return setTimeout(rest, 50);
                st = 'READY';
                e.style.display = 'block';
                ok();
            }, tv().slow ? 2500 : 300);
        },
        seekTo: function (ms, ok) {
            note('seek to ' + Math.round(ms / 1000) + ' s');
            block(1500);
            var e = video(), src0 = e.src;
            function arrive() { e.removeEventListener('seeked', arrive); if (st !== 'NONE' && e.src === src0) ok(); }
            e.addEventListener('seeked', arrive);
            e.currentTime = ms / 1000;
        },
        play: function () { st = 'PLAYING'; note('play'); var p = v.play(); if (p && p.catch) p.catch(function () { /* closed meanwhile */ }); },
        pause: function () { note('pause'); block(400); v.pause(); st = 'PAUSED'; },
        getCurrentTime: function () { return v ? Math.round(v.currentTime * 1000) : 0; },
        getDuration: function () { return v && v.duration ? Math.round(v.duration * 1000) : 0; },
        getTotalTrackInfo: function () { return [{ type: 'AUDIO', index: 1 }, { type: 'AUDIO', index: 2 }]; },
        setSelectTrack: function (t, i) { note('audio track ' + i); }
    } };
    window.tizen = {
        application: { getCurrentApplication: function () { return { exit: function () { note('the app closes'); host.turnOff(); } }; } },
        tvinputdevice: { registerKey: function () { /* not needed */ } }
    };
    window.testTV = {
        fail: function () { if (st === 'NONE') return; st = 'IDLE'; v.pause(); note('playback failure'); if (L.onerror) L.onerror('PLAYER_ERROR_CONNECTION_FAILED'); },
        go: function (s) { if (v && st !== 'NONE') v.currentTime = s; }
    };
    /* Native TV object: Chrome would draw a missing-plugin icon. */
    var css = document.createElement('style');
    css.textContent = '.avplayer{visibility:hidden}';
    document.head.appendChild(css);
    window.onerror = function (m) { note('ERROR ' + m); };
})();
