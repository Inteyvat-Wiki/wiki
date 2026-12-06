<template>
    <el-container v-loading="loading">
        <el-main class="directory-surface">
            <h2>{{ title }}</h2>
            <DirectoryListState :failed="failed">
                <DirectorySearchInput v-model="search" :label="searchLabel" />
                <slot name="filters" />
                <el-text type="info">{{ $t('archive.count', { count: total }) }}</el-text>
                <DirectoryListState :loading="loading" :empty="!total" retain-content><slot /></DirectoryListState>
            </DirectoryListState>
        </el-main>
    </el-container>
</template>

<script setup lang="ts">
defineProps<{ title: string; searchLabel: string; loading: boolean; failed: boolean; total: number }>();
const search = defineModel<string>('search', { required: true });
</script>
