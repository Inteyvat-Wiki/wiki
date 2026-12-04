<template>
    <div ref="scroller" class="site-menu">
        <section v-for="group in navigation_groups" :key="group.id" class="menu-group">
            <h2>{{ $t(`menu.groups.${group.id}`) }}</h2>
            <ul>
                <li v-for="name in group.items" :key="name">
                    <NuxtLink :to="localePath('/' + name)" class="wiki-nav-link" :aria-current="current(name)">
                        {{ $t(`menu.${name}`) }}
                    </NuxtLink>
                </li>
            </ul>
        </section>
    </div>
</template>

<script setup lang="ts">
import { navigation_groups } from '~/utils/site_navigation';
const localePath = useLocalePath(), route = useRoute(), baseName = useRouteBaseName();
const route_name = computed(() => String(baseName(route) ?? ''));
function current(section: string) {
    if (route_name.value === section) return 'page';
    if (route_name.value.startsWith(section + '-')) return 'location';
}
const scroller = ref<HTMLElement>();
onMounted(() => watch([route_name, scroller], () => {
    const root = scroller.value, link = root?.querySelector<HTMLElement>('[aria-current]');
    if (!root?.clientHeight || !link) return;
    // Reveal the active link on deep links, without scrolling the content page.
    const box = root.getBoundingClientRect(), item = link.getBoundingClientRect();
    if (item.top < box.top) root.scrollTop += item.top - box.top - 6;
    else if (item.bottom > box.bottom) root.scrollTop += item.bottom - box.bottom + 6;
}, { immediate: true, flush: 'post' }));
</script>

<style scoped>
.site-menu { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
    scrollbar-width: thin; padding: 6px 16px 16px; }
.menu-group + .menu-group { margin-top: 16px; }
h2 { margin: 0 0 6px; font-size: 13px; font-weight: normal; color: var(--el-text-color-secondary); }
ul { list-style: none; margin: 0; padding: 0; }
.wiki-nav-link { display: flex; align-items: center; box-sizing: border-box; min-height: 32px; }
@media (max-width: 767px), (pointer: coarse) {
    .wiki-nav-link { min-height: 44px; }
}
</style>
