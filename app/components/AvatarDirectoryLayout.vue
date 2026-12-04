<template>
    <el-main v-loading="loading" class="catalogue directory-surface">
        <el-alert v-if="failed" :title="$t('archive.load_failed')" type="error" :closable="false" />
        <div v-else class="catalogue-layout">
            <aside v-if="$slots.filters" class="catalogue-filters"><slot name="filters" /></aside>
            <div class="catalogue-content">
                <div :class="{ 'directory-toolbar catalogue-search-toolbar': $slots.searchFilters }">
                    <DirectorySearchInput v-model="search" :label="searchLabel || $t('common.search_by_name')" />
                    <slot name="searchFilters" />
                </div>
                <slot name="toolbar" />
                <el-empty v-if="!loading && empty" :description="$t('archive.no_results')" />
                <slot v-else />
            </div>
        </div>
    </el-main>
</template>

<script setup lang="ts">
defineProps<{ loading: boolean; failed: boolean; empty: boolean; searchLabel?: string }>();
const search = defineModel<string>('search', { required: true });
</script>

<style scoped>
.catalogue { min-width: 0; width: 100%; }
.catalogue-layout { display: flex; align-items: start; gap: 20px; }
.catalogue-content { flex: 1; min-width: 0; }
.catalogue-search-toolbar > :deep(*) { flex: 1 1 14rem; min-width: 0; max-width: 32rem; }
.catalogue-filters {
    display: grid; grid-template-columns: minmax(0, 1fr); order: 1; gap: 20px;
    flex: none; width: max-content; max-width: min(100%, 14rem);
    position: sticky; top: var(--page-inset);
}
.catalogue-filters :deep(.el-checkbox), .catalogue-filters :deep(.el-radio) {
    margin: 0; min-height: 42px; height: auto; max-width: 100%; box-sizing: border-box;
}
.catalogue-filters :deep(.el-checkbox__label), .catalogue-filters :deep(.el-radio__label) {
    min-width: 0; white-space: normal; overflow-wrap: anywhere;
}
.catalogue-filters :deep(.el-checkbox-group), .catalogue-filters :deep(.el-radio-group) {
    display: grid; grid-template-columns: minmax(0, 1fr); justify-items: start; gap: 6px;
}
.catalogue-filters :deep(.filter-icon) { display: block; width: 40px; height: 40px; }
/* On short screens, scroll the whole page so the last option is reachable. */
@media (max-height: 42rem) {
    .catalogue-filters { position: static; }
}
@container directory (max-width: 46rem) {
    .catalogue-layout { flex-direction: column; }
    .catalogue-content { width: 100%; }
    .catalogue-filters { order: -1; position: static; max-width: 100%; }
}
</style>
