interface Config {
    version: string;
    mode: 'prod' | 'readonly' | 'test';
    server: string;
    account: { token: string; user: string } | null;
    traces: string;
    scenario: string;
    /** empty: the TV's own */
    language: string;
}
declare var DORMER: Config;
export var config: Config = typeof DORMER !== 'undefined' ? DORMER : {
    version: 'test', mode: 'test', server: '', account: null, traces: '', scenario: '', language: ''
};
