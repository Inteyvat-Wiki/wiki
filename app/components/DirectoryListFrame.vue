<template>
    <el-container v-loading="loading">
        <el-main class="directory-surface">
            <h2>{{ title }}</h2>
            <el-alert v-if="failed" :title="$t('archive.load_failed')" type="error" :closable="false" />
            <template v-else>
                <DirectorySearchInput v-model="search" :label="searchLabel" />
                <slot name="filters" />
                <el-text type="info">{{ $t('archive.count', { count: total }) }}</el-text>
                <el-empty v-if="!loading && !total" :description="$t('archive.no_results')" />
                <slot />
            </template>
        </el-main>
    </el-container>
</template>

<script setup lang="ts">
defineProps<{ title: string; searchLabel: string; loading: boolean; failed: boolean; total: number }>();
const search = defineModel<string>('search', { required: true });
</script>
