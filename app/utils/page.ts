import type { PageDataTrait } from '@inteyvat-wiki/wiki-contracts/common';
import { createError } from 'h3';
import { with_consistent_content, type ContentReadScope } from './content_snapshot';

export async function get_page_data<P extends PageDataTrait, T>(
    id: string,
    get_pages: (scope?: ContentReadScope) => Promise<P[]>,
    get_item: (id: string, scope?: ContentReadScope) => Promise<T>,
): Promise<{ page: P; items: T[] }> {
    return with_consistent_content(scope => read_page_data(id, get_pages, get_item, scope));
}

export async function read_page_data<P extends PageDataTrait, T>(
    id: string, get_pages: (scope?: ContentReadScope) => Promise<P[]>,
    get_item: (id: string, scope?: ContentReadScope) => Promise<T>, scope: ContentReadScope,
): Promise<{ page: P; items: T[] }> {
    const pages = await get_pages(scope);
    const page = pages.find(page => page.id === id);
    if (!page) throw createError({ statusCode: 404, statusMessage: 'Page not found' });
    const ids = [...new Set([...page.items, ...page.related_items])];
    const items: T[] = [];
    for (const item_id of ids) items.push(await get_item(item_id, scope));
    return { page, items };
}
