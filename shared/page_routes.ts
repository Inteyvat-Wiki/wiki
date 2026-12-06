import type { ContentCategory } from '@inteyvat-wiki/wiki-contracts/api';
import { INLINE_LINK_FOLDERS, is_map_link_location, is_map_place_id,
    type InlineLinkCategory, type MapLinkLocation } from '@inteyvat-wiki/wiki-contracts/inline_link';

// Public site pages, distinct from the API paths and the document token syntax.
export const ENTRY_PAGE_ROUTES = Object.freeze({
    character: '/character',
    weapon: '/weapon',
    artifact: '/artifact',
    material: '/material',
    book: '/book',
    readable: '/readable',
    living_being: '/living-being',
    geography: '/geography',
    chapter_group: '/travel-log/chapter',
    task: '/travel-log/task',
    npc: '/travel-log/npc',
    quest_item: '/travel-log/quest-item',
    serenitea: '/serenitea',
    tcg: '/tcg',
    miliastra: '/miliastra',
    misc: '/misc',
    outfit: '/outfit',
} as const satisfies Record<ContentCategory, `/${string}`>);

export function entry_page_path(folder: ContentCategory, id: string): string {
    return `${ENTRY_PAGE_ROUTES[folder]}/${encodeURIComponent(id)}`;
}

export function inline_entry_path(category: InlineLinkCategory, id: string): string {
    return entry_page_path(INLINE_LINK_FOLDERS[category], id);
}

export const MAP_PAGE_PATH = '/map';

export function map_place_path(id: string): string | null {
    return is_map_place_id(id) ? `${MAP_PAGE_PATH}?place=${id}` : null;
}

export function map_location_path(location: MapLinkLocation): string | null {
    return is_map_link_location(location)
        ? `${MAP_PAGE_PATH}?scene=${encodeURIComponent(location.scene)}&x=${encodeURIComponent(location.x)}&z=${encodeURIComponent(location.z)}` : null;
}
