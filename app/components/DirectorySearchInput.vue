<template>
    <el-input v-model="query" :id="id" :placeholder="label" :aria-label="label" :prefix-icon="Search"
        clearable class="directory-search-field" />
</template>

<script setup lang="ts">
import { Search } from '@element-plus/icons-vue';

defineProps<{ label: string; id?: string }>();
const query = defineModel<string>({ required: true });
</script>
