<template>
    <main class="directory-surface">
        <div style="display: flex; align-items: center;">
            <img src="/inteyvat.png" alt="" width="100" height="100" />
            <span style="font-size: 24px; font-weight: bold; margin-left: 20px;">{{ $t('menu.title') }}</span>
        </div>
        <div class="home-grid directory-grid" data-grid="media">
            <NuxtLink v-for="name in navigation_items" :key="name" :to="localePath('/' + name)" style="text-decoration: none;">
                <el-card>
                    <title-with-icon :icon="menu_icon?.[name]?.icon" :title="$t(`menu.${name}`)" />
                </el-card>
            </NuxtLink>
        </div>
    </main>
</template>

<script lang="ts" setup>
import type { Menu } from '@inteyvat-wiki/wiki-contracts/menu';
import { navigation_items } from '~/utils/site_navigation';
import { get_menu } from '~/utils/api';

const localePath = useLocalePath();

const menu_icon = ref<Menu>();

onMounted(async () => {
    menu_icon.value = await get_menu();
});
</script>

<style scoped>
.home-grid { margin-top: 24px; }
</style>
