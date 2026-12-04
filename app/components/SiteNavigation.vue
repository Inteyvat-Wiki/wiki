<template>
    <nav class="site-navigation" :aria-label="$t('menu.navigation')" @click="on_link_click">
        <div class="site-masthead">
            <NuxtLink :to="localePath('/')" class="site-brand" :title="$t('menu.home')"
                :aria-label="`${$t('menu.title')} · ${$t('menu.home')}`">
                {{ $t('menu.title') }}
            </NuxtLink>
            <el-button v-if="drawer" text circle :icon="Close" :aria-label="$t('menu.close_navigation')" @click="emit('navigate')" />
        </div>
        <button v-if="mode !== 'navigation'" type="button" class="back-link" @click="back">
            <el-icon><ArrowLeft /></el-icon>{{ $t('menu.navigation') }}
        </button>
        <div class="search-entries" :class="{ 'panel-open': mode !== 'navigation' }">
            <NuxtLink :to="localePath('/search')">
                <el-icon><Search /></el-icon>{{ $t('menu.search') }}
            </NuxtLink>
            <button ref="pageButton" type="button" :aria-pressed="mode === 'page'" :disabled="!entry" @click="showPage">
                <el-icon><Document /></el-icon>{{ $t('search.inPage') }}
            </button>
        </div>
        <MainMenu v-show="mode === 'navigation'" />
        <div v-show="mode !== 'navigation'" class="search-panel">
            <PageSearch v-if="entry" v-show="mode === 'page'" ref="pageFind" @close="back" />
        </div>
        <footer class="nav-footer">
            <NuxtLink :to="localePath('/settings')" class="settings-link">
                {{ $t('menu.settings') }}
            </NuxtLink>
            <LanguageSwitcher />
        </footer>
    </nav>
</template>

<script setup lang="ts">
import { ArrowLeft, Close, Document, Search } from '@element-plus/icons-vue';
import { entry_route } from '~/utils/page_search';
const mode = defineModel<'navigation'|'page'>({ required:true });
defineProps<{ drawer?: boolean }>();
const emit = defineEmits<{ navigate: [] }>();
const localePath = useLocalePath(), route = useRoute();
const entry = computed(() => !!entry_route(route));
const pageFind = useTemplateRef('pageFind'), pageButton = useTemplateRef('pageButton');
async function showPage() {
    mode.value = 'page';
    await nextTick();
    pageFind.value?.focus();
}
async function back() {
    mode.value = 'navigation';
    await nextTick();
    pageButton.value?.focus();
}
function on_link_click(event: MouseEvent) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
        && event.target instanceof Element) {
        const link = event.target.closest<HTMLAnchorElement>('a[href]');
        if (link && link.target !== '_blank') emit('navigate');
    }
}
</script>

<style scoped>
.site-navigation { display: flex; flex-direction: column; box-sizing: border-box; height: 100%; min-height: 0;
    background: var(--el-bg-color); border-inline-end: 1px solid var(--el-border-color-light); }
.site-masthead, .nav-footer { flex: none; display: flex; align-items: center; justify-content: space-between;
    gap: 8px; padding: 12px 16px; }
.site-masthead { min-height: 32px; }
.search-entries { flex:none; display:flex; flex-wrap:wrap; gap:2px; padding:0 12px 8px; }
.search-entries :is(button,a),.back-link { display:flex; align-items:center; justify-content:flex-start; gap:6px; min-height:32px;
    padding:4px 6px; border:0; border-radius:4px; background:transparent; color:var(--el-text-color-regular);
    cursor:pointer; text-decoration:none; box-sizing:border-box; font:inherit; font-size:var(--el-font-size-small); }
.search-entries :is(button,a):hover:not(:disabled),.back-link:hover { background:var(--el-fill-color-light); }
.search-entries button:disabled { color:var(--el-text-color-placeholder); cursor:default; }
.search-entries [aria-pressed="true"],.search-entries [aria-current="page"] { background:var(--el-color-primary-light-9); color:var(--el-color-primary); }
.search-entries.panel-open { border-block-end:1px solid var(--el-border-color-light); }
.back-link { align-self:flex-start; margin:0 12px 4px; }
.search-panel { flex:1; min-height:0; overflow:auto; overscroll-behavior:contain; padding:12px 16px; scrollbar-width:thin; }
.site-brand { font-size: 18px; font-weight: 600; color: var(--el-text-color-primary); text-decoration: none; }
.nav-footer { border-top: 1px solid var(--el-border-color-light); }
.settings-link { display: inline-flex; align-items: center; min-height: 32px;
    font-size: 14px; color: var(--el-text-color-regular); text-decoration: none; }
.site-brand:hover, .settings-link:hover, .settings-link[aria-current] { color: var(--el-color-primary); }
@media (max-width: 767px) {
    .site-navigation { border: 0; }
    .search-entries :is(button,a),.back-link,.settings-link, .site-masthead .el-button { min-height: 44px; min-width: 44px; }
    .nav-footer { padding-bottom: max(12px, env(safe-area-inset-bottom)); }
}
</style>
