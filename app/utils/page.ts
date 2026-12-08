import type { PageDataTrait } from '@inteyvat-wiki/wiki-contracts/common';
import { createError } from 'h3';
import { with_consistent_content, type ContentReadScope } from './content_snapshot';

export interface GroupedNavigation {
    group: { id: string; name: string };
    members: { id: string; name: string }[];
    currentId: string;
    isGroup: boolean;
}

export async function get_page_data<P extends PageDataTrait, T>(
    id: string,
    get_pages: (scope?: ContentReadScope) => Promise<P[]>,
    get_item: (id: string, scope?: ContentReadScope) => Promise<T>,
): Promise<{ page: P; items: T[]; navigation?: GroupedNavigation }> {
    return with_consistent_content(scope => read_page_data(id, get_pages, get_item, scope));
}

export async function read_page_data<P extends PageDataTrait, T>(
    id: string, get_pages: (scope?: ContentReadScope) => Promise<P[]>,
    get_item: (id: string, scope?: ContentReadScope) => Promise<T>, scope: ContentReadScope,
): Promise<{ page: P; items: T[]; navigation?: GroupedNavigation }> {
    const pages = await get_pages(scope);
    const page = pages.find(page => page.id === id);
    if (!page) throw createError({ statusCode: 404, statusMessage: 'Page not found' });
    const ids = [...new Set([...page.items, ...page.related_items])];
    const items: T[] = [];
    for (const item_id of ids) items.push(await get_item(item_id, scope));
    const groupPage = page.items.length > 1
        ? page
        : page.related_items.length > 0
            ? pages.find(p => p.items.length > 1 && p.items.includes(page.items[0]!))
            : undefined;
    let navigation: GroupedNavigation | undefined;
    if (groupPage) {
        const byId = new Map(pages.map(p => [p.id, p]));
        const loadedById = new Map(ids.map((itemId, i) => [itemId, items[i]]));
        navigation = {
            group: { id: groupPage.id, name: groupPage.name },
            members: groupPage.items.map(memberId => {
                const loaded = loadedById.get(memberId) as { name?: string } | undefined;
                return {
                    id: memberId,
                    name: byId.get(memberId)?.name || loaded?.name || memberId,
                };
            }),
            currentId: page.id,
            isGroup: page.id === groupPage.id,
        };
    }
    return { page, items, navigation };
}
