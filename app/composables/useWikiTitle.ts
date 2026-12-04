import { computed, inject, onMounted, onScopeDispose, provide, shallowRef, watch, type InjectionKey } from 'vue';
import { entry_title_location, history_title_source, page_section_key, resolve_page_title } from '../utils/page_title';

type Entry = { path: string; title: () => string | null | undefined };
const register: InjectionKey<(entry: Entry) => () => void> = Symbol('wiki-page-title');

/** The shell owns the head entry. A leaving page (or a late response) cannot rename its successor. */
export function provideWikiTitle() {
    const route = useRoute(), base_name = useRouteBaseName();
    const { t, te } = useI18n();
    const active = shallowRef<Entry>();
    provide(register, entry => {
        active.value = entry;
        return () => { if (active.value === entry) active.value = undefined; };
    });

    // History belongs to the client and its localized path must match, including on reload/back.
    const hint = shallowRef<{ path: string; source: string }>();
    onMounted(() => watch(() => route.path, path => {
        hint.value = { path, source: history_title_source(path, window.history.state) };
    }, { immediate: true, flush: 'post' }));
    useHead({ title: computed(() => {
        const key = page_section_key(base_name(route));
        return resolve_page_title(active.value?.path === route.path ? active.value.title() : '',
            hint.value?.path === route.path ? hint.value.source : '', t(te(key) ? key : 'menu.title'));
    }) });
}

export function useEntryTitle(title: Entry['title']) {
    const attach = inject(register);
    if (!attach) throw new Error('useEntryTitle requires the Wiki shell');
    onScopeDispose(attach({ path: useRoute().path, title }));
}

/** Keep normal localized hrefs, browser history and modifier-click/new-tab behavior. */
export function useEntryLink() {
    const localePath = useLocalePath();
    return (path: string, name?: string | null) => entry_title_location(localePath(path), name);
}
