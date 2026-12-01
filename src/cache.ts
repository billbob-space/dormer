/** Small local data. A full or missing storage is never an error. */
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void; }
export function createCache(m: Store | null, prefix: string) {
    return {
        read: function <T>(k: string): T | null {
            try { var s = m && m.getItem(prefix + k); return s ? JSON.parse(s) as T : null; } catch (e) { return null; }
        },
        write: function (k: string, v: any): boolean {
            try { if (!m) return false; m.setItem(prefix + k, JSON.stringify(v)); return true; } catch (e) { return false; }
        },
        forget: function (k: string) { try { if (m) m.removeItem(prefix + k); } catch (e) { /* nothing */ } }
    };
}
export type Cache = ReturnType<typeof createCache>;
