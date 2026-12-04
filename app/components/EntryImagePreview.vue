<template>
    <el-image v-if="src" class="entry-preview" :src="src" :alt="alt" :preview-src-list="[src]"
        fit="contain" preview-teleported hide-on-click-modal />
</template>

<script setup lang="ts">
defineProps<{ src: string; alt: string }>();
</script>

<style scoped>
.entry-preview { display: block; width: 100%; height: auto; }
</style>
