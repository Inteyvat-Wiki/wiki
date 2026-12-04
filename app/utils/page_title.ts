import { entry_plain_text } from '../../shared/archive_display';

const section_keys: Readonly<Record<string, string>> = {
    index: 'menu.home',
    'travel-log-task': 'travel-log.tasks',
    'travel-log-chapter': 'travel-log.chapters',
    'travel-log-npc': 'travel-log.npcs',
    'travel-log-quest-item': 'travel-log.quest_item',
};

export function page_section_key(route_name: unknown) {
    const section = typeof route_name === 'string' ? route_name.replace(/-name$/, '') : '';
    return section ? section_keys[section] ?? `menu.${section}` : 'menu.title';
}

// Only labels, never HTML, reach the browser tab. Decode source markup exactly once.
export function plain_page_title(source?: string | null) {
    return source ? entry_plain_text(source).replace(/\s+/g, ' ').trim() : '';
}

export function entry_title_location(path: string, name?: string | null) {
    return name ? { path, state: { wikiTitlePath: path, wikiTitleSource: name } } : path;
}

export function history_title_source(path: string, state: unknown): string {
    if (!state || typeof state !== 'object' || !('wikiTitlePath' in state) || state.wikiTitlePath !== path
        || !('wikiTitleSource' in state) || typeof state.wikiTitleSource !== 'string') return '';
    return state.wikiTitleSource;
}

export function resolve_page_title(name: string | null | undefined, hint: string, section: string) {
    return plain_page_title(name) || plain_page_title(hint) || section;
}
