import { page_inset } from '../utils/page_scroll';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref, type WatchSource } from 'vue';
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router';
import { list_page_size, list_anchor_page } from '~~/shared/list_pagination';
import { directory_matcher } from '~~/shared/directory_search';

type Query = Pick<RouteLocationNormalizedLoaded, 'query'>;
type Changes = Record<string, string | string[] | undefined>;

/** A late response from a previous locale/category must never replace the current list. */
export function useDirectoryPages<T>(load: () => Promise<T[]>, sources: WatchSource[]) {
    const items = shallowRef<T[]>([]), loading = ref(true), failed = ref(false);
    let request = 0;
    async function refresh() {
        const current = ++request;
        loading.value = true;
        failed.value = false;
        items.value = [];
        try {
            const result = await load();
            if (current === request) items.value = result;
        } catch { if (current === request) failed.value = true; }
        finally { if (current === request) loading.value = false; }
    }
    onMounted(() => { watch(sources, refresh); void refresh(); });
    onBeforeUnmount(() => { ++request; });
    return { items, loading, failed };
}

export function useDirectoryQuery(route: Query, router: Pick<Router, 'replace'>) {
    const query_string = (key: string) => typeof route.query[key] === 'string' ? route.query[key] as string : '';
    const search = ref(query_string('search'));
    function update_query(values: Changes) {
        return router.replace({ state: { directoryCard: null }, query: { ...route.query, page: undefined,
            size: undefined, search: search.value || undefined, ...values } });
    }
    // Navigation is asynchronous; do not overwrite new keystrokes with an earlier URL.
    let request = 0, pending = false, syncing = false;
    function sync() { syncing = true; search.value = query_string('search'); syncing = false; }
    watch(search, value => {
        if (syncing) return;
        const current = ++request;
        pending = true;
        void update_query({ search: value || undefined }).finally(() => {
            if (current === request) { pending = false; sync(); }
        });
    }, { flush: 'sync' });
    watch(() => route.query.search, () => { if (!pending) sync(); }, { flush: 'sync' });
    const matches = computed(() => directory_matcher(search.value));
    function multi_filter<T extends string | number>(key: string, choices: () => readonly T[]) {
        return computed<T[]>({
            get: () => {
                const raw = route.query[key];
                const selected = new Set(Array.isArray(raw) ? raw : [raw]);
                return choices().filter(choice => selected.has(String(choice)));
            },
            set: values => { void update_query({ [key]: values.length ? values.map(String) : undefined }); },
        });
    }
    // Remember the preferred category on bare visits. Explicit list links must be reproducible.
    function type_filter<T extends string>(choices: readonly T[], fallback: T, storageKey: string) {
        const selected = computed<T>({
            get: () => choices.find(value => value === query_string('type')) ?? fallback,
            set: value => {
                if (value === selected.value || !choices.includes(value)) return;
                try { localStorage.setItem(storageKey, value); } catch { /* Optional preference. */ }
                void update_query({ type: value === fallback ? undefined : value });
            },
        });
        onMounted(() => {
            if (Object.keys(route.query).length) return;
            try {
                const saved = localStorage.getItem(storageKey);
                if (saved && saved !== fallback && choices.some(value => value === saved)) void update_query({ type: saved });
            } catch { /* Optional preference. */ }
        });
        return selected;
    }
    return { search, matches, query_string, update_query, multi_filter, type_filter };
}

/** The CSS grid is the only source of column counts, including filtered and short last pages. */
export function useDirectoryGridSize<T>(items: Readonly<Ref<readonly T[]>>, layoutOf: () => string) {
    const grid = ref<HTMLElement>(), page_size = ref(48);
    function measure() {
        const element = grid.value;
        if (!element?.clientWidth) return;
        // auto-fill yields one resolved track per usable column, even on the last page.
        const tracks = getComputedStyle(element).gridTemplateColumns.trim();
        if (tracks && tracks !== 'none') page_size.value = list_page_size(tracks.split(/\s+/).length, layoutOf());
    }
    let observer: ResizeObserver | undefined;
    onMounted(() => {
        let width = 0;
        observer = new ResizeObserver(entries => {
            const current = entries.find(entry => entry.target === grid.value)?.contentRect.width;
            if (current !== undefined && current !== width) { width = current; measure(); }
        });
        watch(grid, (element, old) => {
            if (old) observer?.unobserve(old);
            width = 0;
            if (element) { observer?.observe(element); measure(); }
        }, { immediate: true, flush: 'post' });
        watch(items, measure, { flush: 'post' });
        window.addEventListener('resize', measure);
    });
    onBeforeUnmount(() => { observer?.disconnect(); window.removeEventListener('resize', measure); });
    return { grid, page_size };
}

export function scroll_directory_start(grid: HTMLElement | undefined) {
    if (grid && grid.getBoundingClientRect().top < page_inset()) grid.scrollIntoView({ block: 'start' });
}

/** Embedded/alternate views paginate locally, without overwriting the parent route query. */
export function useLocalDirectoryPagination<T>(items: Readonly<Ref<readonly T[]>>, layoutOf: () => string) {
    const { grid, page_size } = useDirectoryGridSize(items, layoutOf);
    const anchor = ref(0);
    const page = computed(() => list_anchor_page(anchor.value, page_size.value));
    const visible = computed(() => items.value.slice((page.value - 1) * page_size.value, page.value * page_size.value));
    watch(items, () => { anchor.value = 0; });
    async function change_page(value: number) {
        anchor.value = (value - 1) * page_size.value;
        await nextTick();
        scroll_directory_start(grid.value);
    }
    return { grid, page, page_size, visible, change_page };
}
