<template>
    <ArchivePagination :page="page" :size="page_size" :total="items.length" @change="changePage" />
    <div ref="grid" class="directory-grid" :data-grid="profile ?? layout" @click.capture="rememberLink">
        <template v-for="item in visible" :key="item.id"><slot :item="item" /></template>
    </div>
    <ArchivePagination :page="page" :size="page_size" :total="items.length" @change="changePage" />
</template>

<script setup lang="ts" generic="T extends { id: string }">
import { list_anchor_page, type ListLayout } from '~~/shared/list_pagination';

const props = defineProps<{ items: readonly T[]; layout: ListLayout; profile?: string }>();
defineSlots<{ default(props: { item: T }): unknown }>();
const route = useRoute();
const { grid, page_size } = useDirectoryGridSize(toRef(props, 'items'), () => props.layout);
const anchor = ref(0);
const page = computed(() => list_anchor_page(Math.min(anchor.value, Math.max(0, props.items.length - 1)), page_size.value));
const start = computed(() => (page.value - 1) * page_size.value);
const visible = computed(() => props.items.slice(start.value, start.value + page_size.value));

// The URL describes the selection. Only this browser history entry remembers a card.
function remember(index: number) {
    const item = props.items[index];
    if (item) window.history.replaceState({ ...window.history.state,
        directoryCard: { path: route.fullPath, id: item.id } }, '');
}
function restore() {
    const saved = window.history.state?.directoryCard;
    anchor.value = saved?.path === route.fullPath ? Math.max(0, props.items.findIndex(item => item.id === saved.id)) : 0;
}
onMounted(() => {
    restore();
    watch([() => route.fullPath, () => props.items], restore, { flush: 'post' });
});
async function changePage(value: number) {
    anchor.value = (value - 1) * page_size.value;
    remember(anchor.value);
    await nextTick();
    scroll_directory_start(grid.value);
}
function rememberLink(event: MouseEvent) {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest('a');
    if (link && grid.value && link.parentElement === grid.value) {
        remember(start.value + Array.prototype.indexOf.call(grid.value.children, link));
    }
}
</script>
