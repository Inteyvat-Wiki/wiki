<template>
    <DirectoryListFrame v-model:search="search" :title="$t('menu.outfit')"
        :search-label="$t('archive.search')" :loading="loading" :failed="failed"
        :total="filtered.length">
        <template #filters>
            <el-tabs v-model="selected_type">
                <el-tab-pane v-for="type in OUTFIT_TYPES" :key="type" :name="type" :label="$t(`outfit.types.${type}`)" />
            </el-tabs>
        </template>
        <div class="outfit-grid directory-grid" :data-grid="layout">
            <outfit-list-entry v-for="item in filtered" :key="item.id" :item="item" />
        </div>
    </DirectoryListFrame>
</template>

<script setup lang="ts">
import type { OutfitPage } from '@inteyvat-wiki/wiki-contracts/api';
import { OUTFIT_TYPES } from '@inteyvat-wiki/wiki-contracts/outfit';
import { filter_outfit_pages, outfit_selected_type, OUTFIT_LIST_LAYOUT } from '~~/shared/outfit';

const route = useRoute();
const { locale } = useI18n();
const { items, loading, failed } = useDirectoryPages<OutfitPage>(() => get_outfit_pages(), [locale]);
const { search, update_query } = useDirectoryQuery(route, useRouter());
const selected_type = computed({
    get: () => outfit_selected_type(route.query.type),
    set: (value: string) => {
        const type = outfit_selected_type(value);
        if (type !== selected_type.value) void update_query({ type });
    },
});
const layout = computed(() => OUTFIT_LIST_LAYOUT[selected_type.value]);
const filtered = computed(() => filter_outfit_pages(items.value, selected_type.value, search.value));

</script>

<style scoped>
.outfit-grid { margin-top: 14px; }
</style>
