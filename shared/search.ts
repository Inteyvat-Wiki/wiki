import type { ContentCategory } from '@inteyvat-wiki/wiki-contracts/registry';

/** Literal tokens accepted by both search inputs, before personalized display names are substituted. */
export const SEARCH_NAME_TOKENS={traveller_name:'{#0}',wanderer_name:'{#1}',littleone_name:'{#2}'} as const;

/** Arrays use numeric positions, id-keyed objects use strings (even for numeric ids). */
export type HitPath = readonly (string | number)[];
/** Zero-based, half-open Unicode code-point offsets into the returned visible plain text. */
export type SearchRange = { start: number; end: number };
export type FieldMatch = SearchRange & { path: HitPath };
export type WithSearchHits<T> = T & {
    match_paths?: HitPath[]; // unique fields, retained for API consumers
    match_texts?: string[]; // visible text, in the same order as match_paths
    match_templates?: (string | null)[]; // only when names changed; null means same as match_texts
    matches?: FieldMatch[]; // one entry per occurrence, including repeated field paths
};
/** Both search modes match detail payloads only. */
export type SearchKind = 'item' | 'scene' | 'record';
export type SearchCategory = ContentCategory | 'map';
/** Ranges are ordered within this source field; their one-based positions are link targets. */
export type SearchResultField = {
    kind: SearchKind; objectId: string; path: HitPath;
    text: string; ranges: SearchRange[]; variants: 1 | 2 | 3;
};
export type SearchResult = {
    category: SearchCategory; pageId: string; name: string; href: string;
    fields: SearchResultField[];
};
export type SearchResponse = {
    indexRelease: string; stale: boolean; limit: number; offset: number;
    hasMore: boolean; results: SearchResult[];
};
