// A response marker, never a filesystem path or a client-selected server snapshot.
export const DATA_RELEASE_HEADER = 'x-inteyvat-data-release';
export function is_data_release(value: unknown): value is string {
    return value === 'legacy' || (typeof value === 'string' && /^[a-f0-9]{64}$/.test(value));
}
