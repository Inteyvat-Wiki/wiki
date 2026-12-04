export type Traveller = 'aether' | 'lumine';
export function search_traveller(override: unknown, preferred?: Traveller): Traveller {
    return override==='aether' || override==='lumine' ? override : preferred ?? 'aether';
}
export type Settings = {
    traveller: Traveller | undefined,
    traveller_name: string | undefined,
    wanderer_name: string | undefined,
    littleone_name: string | undefined,
};

// Browser storage and API query settings use the same allowlist. A damaged or
// older saved value must not prevent content requests from starting.
export function parse_settings(value: unknown): Settings {
    let settings: Record<string, unknown> = {};
    if (typeof value === 'string') {
        try {
            const parsed: unknown = JSON.parse(value);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                settings = parsed as Record<string, unknown>;
            }
        } catch { /* Invalid saved JSON uses the same defaults as missing data. */ }
    }
    return {
        traveller: settings.traveller === 'aether' || settings.traveller === 'lumine' ? settings.traveller : undefined,
        traveller_name: typeof settings.traveller_name === 'string' ? settings.traveller_name : undefined,
        wanderer_name: typeof settings.wanderer_name === 'string' ? settings.wanderer_name : undefined,
        littleone_name: typeof settings.littleone_name === 'string' ? settings.littleone_name : undefined,
    };
}
