<template>
    <div class="site-shell" :class="{ 'map-shell': is_map }">
        <header class="mobile-bar">
            <button class="mobile-menu-toggle" :aria-label="$t('menu.navigation')" :aria-expanded="navigation_open"
                aria-haspopup="dialog" @click="navigation_open = true"><el-icon aria-hidden="true"><Expand /></el-icon></button>
            <span>{{ $t('menu.title') }}</span>
        </header>
        <el-container class="site-body">
            <el-aside :width="sidebar === 'navigation' ? '200px' : 'clamp(17rem, 26vw, 24rem)'" class="desktop-navigation">
                <Teleport :to="drawerHost || 'body'" :disabled="!inDrawer">
                    <SiteNavigation v-model="sidebar" :drawer="inDrawer" @navigate="navigation_open = false" />
                </Teleport>
            </el-aside>
            <div :class="is_map ? 'map-content' : 'page-content'" :data-page-path="is_map ? undefined : route.path">
                <NuxtPage :page-key="r => r.path" />
            </div>
        </el-container>
        <el-drawer v-model="navigation_open" direction="ltr" :size="sidebar === 'navigation' ? 'min(18rem, 86vw)' : 'min(24rem, 92vw)'"
            :title="$t('menu.navigation')" :with-header="false" body-class="navigation-drawer-body">
            <div ref="drawerHost" class="drawer-navigation-host" />
        </el-drawer>
    </div>
</template>

<script setup lang="ts">
import { Expand } from '@element-plus/icons-vue';
import { entry_route } from '~/utils/page_search';
import { init_settings } from '~/utils/settings';
import { intl_locale } from '~~/shared/i18n';
const { locale } = useI18n();
useHead({ htmlAttrs: { lang: computed(() => intl_locale(locale.value)) } });
provideWikiTitle();
const routeBaseName = useRouteBaseName();
const route = useRoute();
const is_map = computed(() => routeBaseName(route) === 'map');
const navigation_open = ref(false), mobile = ref(false);
const drawerHost = ref<HTMLElement>();
const inDrawer = computed(() => mobile.value && !!drawerHost.value);
const sidebar = ref<'navigation'|'page'>('navigation');
watch([() => route.path, () => route.query.q], ([path, q], previous) => {
    if (entry_route(route) && q) sidebar.value = 'page';
    else if (path !== previous?.[0]) sidebar.value = 'navigation';
    if (path !== previous?.[0]) navigation_open.value = false;
}, { immediate: true });
onMounted(() => {
    init_settings();
    const desktop = window.matchMedia('(min-width: 768px)');
    const sync_viewport = () => {
        mobile.value = !desktop.matches;
        if (!mobile.value) navigation_open.value = false;
    };
    sync_viewport();
    desktop.addEventListener('change', sync_viewport);
    onBeforeUnmount(() => desktop.removeEventListener('change', sync_viewport));
});
</script>

<style>
:root {
    --site-header-height: 0px;
    --page-inset: calc(var(--site-header-height) + 16px);
    scroll-padding-top: var(--page-inset);
}
body { margin: 0; }
.site-shell { display: flex; flex-direction: column; min-height: 100dvh; }
.site-body { flex: 1; min-height: 0; align-items: flex-start; }
.desktop-navigation { position: sticky; top: 0; height: 100dvh; overflow: hidden; }
.el-drawer__body.navigation-drawer-body { min-height: 0; padding: 0; overflow: hidden; }
.drawer-navigation-host { height: 100%; }
.mobile-bar { display: none; }
.page-content { flex: 1; min-width: 0; }
.page-content .el-main { overflow: visible; min-width: 0; }
/* The map owns its viewport and gestures; content routes scroll the document. */
.map-shell { height: 100dvh; overflow: clip; }
.map-shell .site-body { align-items: stretch; }
.map-content { flex: 1; min-width: 0; min-height: 0; display:flex; flex-direction:column; }
.map-content > * { min-height:0; flex:1; }
.wiki-search-mark { background:#ffe39b; color:#35270c; border-radius:2px; }
.wiki-search-mark.active { background:#ffc254; }
@media (max-width: 767px) {
    :root { --site-header-height: 50px; }
    .desktop-navigation { display: none; }
    .mobile-bar { position: sticky; top: 0; z-index: 50; box-sizing: border-box; height: var(--site-header-height);
        flex: none; display: flex; align-items: center; gap: 12px; padding: 8px 12px;
        background: var(--el-bg-color); border-bottom: 1px solid var(--el-border-color-light); font-weight: 600; }
    .mobile-menu-toggle { display: grid; place-items: center; width: 44px; height: 44px; margin-inline-start: -6px;
        border: 0; border-radius: 6px; background: transparent; color: var(--el-text-color-primary); font-size: 21px; cursor: pointer; }
    .mobile-menu-toggle:hover { background: var(--el-fill-color-light); }
}
</style>
