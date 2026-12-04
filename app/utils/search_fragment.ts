// A search occurrence is a client-side destination, not a document element id.
const prefix = '#hit=';
export const is_hit_fragment = (hash: string) => hash.startsWith(prefix);
export const hit_fragment = (n: number) => prefix + n;
export function ordinal(value: unknown) {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return;
    const n = Number(value);
    return Number.isSafeInteger(n) ? n : undefined;
}
export const fragment_ordinal = (hash: string) => is_hit_fragment(hash) ? ordinal(hash.slice(prefix.length)) : undefined;
