import type { PageDataTrait } from '@inteyvat-wiki/wiki-contracts/common';
import { read_page_data } from '~/utils/page';
import { with_consistent_content, type ContentReadScope } from './content_snapshot';
import { merge_entry_page, resolve_page_relations } from '~~/shared/entry_page';
import { entry_plain_text } from '~~/shared/archive_display';
import { createError } from 'h3';
import { inherit_field } from './page_search';

export async function get_entry_page<P extends PageDataTrait & { source_id?: string },
    T extends Parameters<typeof merge_entry_page>[1][number] & { id: string }>(
    id: string, get_pages: (scope?: ContentReadScope) => Promise<P[]>, get_item: (id: string, scope?: ContentReadScope) => Promise<T>, category?: string,
): Promise<T & { directory_source_id?: string }> {
    return with_consistent_content(async scope => {
        const pages = await get_pages(scope);
        const loaded = new Map<string, T>();
        let page = pages.find(page => page.id === id);
        if (!page) {
            // The item endpoint already resolves maintained aliases and stable source IDs.
            const item = await get_item(id, scope);
            page = pages.find(page => page.id === item.id);
            if (page) loaded.set(page.id, item);
        }
        if (!page) throw createError({ statusCode: 404, statusMessage: 'Page not found' });
        if (page.group) {
            const canonical = page.group.id;
            page = pages.find(value => value.id === canonical);
            if (!page) throw new Error('Missing canonical group page');
        }
        const result = await read_page_data(page.id, async () => pages, async key => loaded.get(key) || get_item(key, scope), scope);
        const merged = merge_entry_page(result.page, result.items);
        const resolved = category ? resolve_page_relations(merged, pages, category,
            (target, source) => inherit_field(target, 'name', source)) : merged;
        const source_id = category === 'misc' && !entry_plain_text(resolved.name) ? result.page.source_id : undefined;
        const view = { ...resolved, ...(source_id ? { directory_source_id: source_id } : {}) };
        const grouped = !!result.page.group && result.items.length > 1;
        inherit_field(view,'name',grouped ? result.page : result.items[0]!);
        if (!grouped) inherit_field(view,'description',result.items[0]!);
        else {
            let offset=0;
            for (const member of result.items) {
                const section=view.sections[offset];
                if (section) {
                    inherit_field(section,'text',member,'description');
                    if(section.title===member.name) inherit_field(section,'title',member,'name');
                }
                offset+=1+member.sections.length;
            }
        }
        return view;
    });
}
