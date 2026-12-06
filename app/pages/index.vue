<template>
    <main class="home directory-surface">
        <header class="home-title">
            <img src="/inteyvat.png" alt="" width="64" height="64" />
            <h1>{{ $t('menu.title') }}</h1>
        </header>
        <section v-for="group in navigation_groups" :key="group.id" :aria-labelledby="'home-' + group.id">
            <h2 :id="'home-' + group.id">{{ $t(`menu.groups.${group.id}`) }}</h2>
            <div class="directory-grid" data-grid="index">
                <NuxtLink v-for="name in group.items" :key="name" class="home-link" :to="localePath('/' + name)">
                    <img v-if="menu?.[name]?.icon" class="home-icon" :src="menu[name]?.icon" alt="" width="48" height="48" />
                    <span>{{ $t(`menu.${name}`) }}</span>
                </NuxtLink>
            </div>
        </section>
    </main>
</template>

<script lang="ts" setup>
import type { Menu } from '@inteyvat-wiki/wiki-contracts/api';
import { navigation_groups } from '~/utils/site_navigation';

const localePath = useLocalePath();

// The static sprite manifest is shared by all locales.
const { data: menu } = await useFetch<Menu>('/api/menu');
</script>

<style scoped>
.home { color: var(--el-text-color-primary); }
.home-title, .home-link { display: flex; align-items: center; gap: 14px; }
.home-title h1 { margin: 0; font-size: clamp(1.4rem, 3cqi, 1.8rem); }
.home section { margin-top: clamp(20px, 2.5cqi, 32px); }
.home h2 { margin: 0 0 10px; font-size: 1.1rem; }
.home-link {
    padding: 10px 14px;
    min-height: 48px;
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--el-border-radius-base);
    background: var(--el-bg-color);
    color: inherit;
    text-decoration: none;
    font-weight: 600;
    line-height: 1.35;
}
.home-link:hover { color: var(--el-color-primary); border-color: var(--el-color-primary-light-5); }
.home-link:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
.home-icon {
    width: 48px;
    height: 48px;
    flex: none;
    box-sizing: border-box;
    padding: 4px;
    object-fit: contain;
}
@container directory (min-width: 66rem) {
    .home .directory-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@container directory (max-width: 38rem) {
    .home .directory-grid { --tile-min: 9rem; --tile-frame: 0px; }
    .home-link { padding: 8px 10px; gap: 8px; }
    .home-icon { width: 40px; height: 40px; }
}
</style>
