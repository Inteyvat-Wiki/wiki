import type { Settings } from "~/types/settings";
import { ref, watch, type Ref } from 'vue';
import { parse_settings, search_traveller } from '~~/shared/settings';

const settings: Ref<Settings> = ref(parse_settings(undefined));
let initialized = false;

export function init_settings() {
    if (initialized || typeof window === 'undefined') return;

    try { settings.value = parse_settings(localStorage.getItem('settings')); }
    catch { /* Storage can be blocked by browser policy; keep in-memory defaults. */ }

    initialized = true;
    const save = () => {
        try { localStorage.setItem('settings', JSON.stringify(settings.value)); }
        catch { /* Quota or privacy errors must not block content rendering. */ }
    };
    save();
    watch(settings, save, { deep: true });
}

export function active_search_traveller(override?:unknown) {
    return search_traveller(override,settings.value.traveller);
}

export function get_settings() {
    return settings;
}

export async function get_settings_value() {
    // SSR never reads browser preferences or waits for an onMounted callback.
    if (typeof window === 'undefined') return parse_settings(undefined);
    init_settings();
    return settings.value;
}
