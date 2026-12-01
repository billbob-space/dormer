/** Repeats a failed load: 5, 10, 20 then 30 s, until it succeeds or is stopped. */
export function createRetry(redo: () => void) {
    var n = 0, timer = 0, suspended = false, du = false;
    function stop() {
        if (timer) clearTimeout(timer);
        timer = 0;
    }
    return {
        failed: function () {
            if (suspended) {
                du = true;
                return;
            }
            if (timer) return;
            timer = setTimeout(function () {
                timer = 0;
                redo();
            }, Math.min(30000, 5000 << Math.min(3, n++)));
        },
        succeeded: function () {
            n = 0;
            du = false;
            stop();
        },
        /** Hidden screen: the due attempt waits for its return. */
        suspend: function () {
            suspended = true;
            if (timer) du = true;
            stop();
        },
        proceed: function () {
            var wasDu = du;
            suspended = du = false;
            if (wasDu) redo();
        },
        halt: function () {
            du = false;
            stop();
        }
    };
}
