import { search_page_key } from '~/utils/page_search';

/** Refresh the API's search overlay without unmounting the detail or hiding its body. */
export function useSearchableContent<T>(read: () => Promise<T>, options: {
    handleError?: boolean;
} = {}) {
    const route = useRoute();
    const path = route.path;
    const data = shallowRef<T>();
    const loading = ref(true), failed = ref(false);
    onMounted(() => watch(() => search_page_key(route), async (_, __, onCleanup) => {
        if (route.path !== path) return;
        let active = true;
        onCleanup(() => { active = false; });
        failed.value = false;
        try {
            const next = await read();
            if (active) data.value = next;
        } catch (error) {
            if (!active) return;
            failed.value = true;
            if (data.value === undefined && !options.handleError) throw error;
        } finally {
            if (active) loading.value = false;
        }
    }, { immediate: true }));
    return { data, loading, failed };
}
