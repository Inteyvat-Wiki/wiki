import type { RouteLocationRaw } from 'vue-router';
import { is_hit_fragment } from './search_fragment';

type RouteLike = { query: Record<string, unknown>; hash: string };

/** Build destination for jumping between a collection page and its member item pages, preserving/converting search params. */
export function grouped_target_route(
    basePath: string,
    targetId: string,
    targetIsGroup: boolean,
    current: { id: string; isGroup: boolean },
    route: RouteLike,
): RouteLocationRaw {
    const path = `${basePath}/${encodeURIComponent(targetId)}`;
    const query: Record<string, string> = {};
    for (const key of ['q', 'regex', 'traveller'] as const) {
        const value = route.query[key];
        if (typeof value === 'string' && value) query[key] = value;
    }
    let hash = '';
    if (query.q && is_hit_fragment(route.hash)) {
        if (targetIsGroup) {
            if (!current.isGroup) {
                query.item = current.id;
                hash = route.hash;
            } else {
                if (typeof route.query.item === 'string' && route.query.item) query.item = route.query.item;
                hash = route.hash;
            }
        } else {
            if (current.isGroup) {
                if (route.query.item === targetId) hash = route.hash;
            } else if (current.id === targetId) {
                hash = route.hash;
            }
        }
    }
    return { path, query, hash };
}
