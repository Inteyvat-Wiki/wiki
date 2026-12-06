<template>
    <el-alert v-if="failed" :title="$t('archive.load_failed')" type="error" :closable="false" />
    <template v-else>
        <el-empty v-if="empty && !loading" :description="$t('archive.no_results')" />
        <slot v-if="!empty || loading || retainContent" />
    </template>
</template>

<script setup lang="ts">
defineProps<{ failed?: boolean; loading?: boolean; empty?: boolean; retainContent?: boolean }>();
</script>
