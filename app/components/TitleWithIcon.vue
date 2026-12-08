<template>
    <div class="title-with-icon">
        <div v-if="icon" :class="need_background ? 'round_icon_with_bg' : 'round_icon'" class="title-with-icon-box">
            <el-image v-if="preview" :src="icon" :preview-src-list="[icon]" hide-on-click-modal fit="contain" class="title-with-icon-image" />
            <el-image v-else :src="icon" fit="contain" class="title-with-icon-image" />
        </div>
        <span class="title-with-icon-text">
            <InlineText :text="title" :source="source" />
        </span>
    </div>
</template>

<script setup lang="ts">
defineProps<{
    title: string;
    source?: readonly [object, string | number];
    icon?: string | null;
    preview?: boolean;
    need_background?: boolean;
}>();
</script>

<style scoped>
.title-with-icon { display: flex; align-items: center; min-width: 0; }
.title-with-icon-box { width: 50px; height: 50px; max-width: 50px; max-height: 50px; flex: none;
    display: flex; align-items: center; justify-content: center; }
.title-with-icon-image { display: block; width: 100%; height: 100%; max-width: 50px; max-height: 50px; }
.title-with-icon-image :deep(.el-image__inner) { width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: contain; }
.title-with-icon-text { font-weight: bold; font-size: 1.2em; margin-left: 10px; min-width: 0; overflow-wrap: anywhere; }
</style>
