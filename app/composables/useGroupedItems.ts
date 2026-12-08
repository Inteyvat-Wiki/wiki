import type { PageDataTrait } from '@inteyvat-wiki/wiki-contracts/common';
import { get_page_data } from '~/utils/page';
import type { ContentReadScope } from '~/utils/content_snapshot';
import { useSearchableContent } from './useSearchableContent';
import { useEntryTitle } from './useWikiTitle';

export function format_grouped_title(page: Pick<PageDataTrait, 'name' | 'items'> | undefined): string {
    if (!page) return '';
    return page.items.length > 1 ? `${page.name} (+${page.items.length - 1})` : page.name;
}

/** A grouped entry's title is the directory page name, not its first member's name. */
export function useGroupedPage<P extends PageDataTrait, T>(
    get_pages: (scope?: ContentReadScope) => Promise<P[]>,
    get_item: (id: string, scope?: ContentReadScope) => Promise<T>,
) {
    const id = String(useRoute().params.name);
    const { data: result } = useSearchableContent(() => get_page_data(id, get_pages, get_item));
    const title = computed(() => format_grouped_title(result.value?.page));
    useEntryTitle(() => title.value);
    return {
        page: computed(() => result.value?.page),
        items: computed(() => result.value?.items),
        navigation: computed(() => result.value?.navigation),
        title,
    };
}

export function useGroupedItems<P extends PageDataTrait, T>(
    get_pages: (scope?: ContentReadScope) => Promise<P[]>,
    get_item: (id: string, scope?: ContentReadScope) => Promise<T>,
) {
    return useGroupedPage(get_pages, get_item).items;
}
