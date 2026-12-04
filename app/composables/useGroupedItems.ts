import type { PageDataTrait } from '@inteyvat-wiki/wiki-contracts/common';
import { get_page_data } from '~/utils/page';
import type { ContentReadScope } from '~/utils/content_snapshot';
import { useSearchableContent } from './useSearchableContent';

/** A grouped entry's title is the directory page name, not its first member's name. */
export function useGroupedItems<P extends PageDataTrait, T>(
    get_pages: (scope?: ContentReadScope) => Promise<P[]>,
    get_item: (id: string, scope?: ContentReadScope) => Promise<T>,
) {
    const id = String(useRoute().params.name);
    const { data: result } = useSearchableContent(() => get_page_data(id, get_pages, get_item));
    useEntryTitle(() => result.value?.page.name);
    return computed(() => result.value?.items);
}
