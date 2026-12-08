<template>
    <el-card shadow="hover" class="avatar-card" :style="{ '--card-border': border_star === undefined ? undefined : `var(--star-${border_star}-color-half)`, '--title-size': font_size }">
        <div v-if="left_top_subicon || extraCount || $slots.left_top" class="avatar-badge">
            <el-image v-if="left_top_subicon" :src="left_top_subicon" alt="" />
            <slot name="left_top"><el-tag v-if="extraCount" size="small">+{{ extraCount }}</el-tag></slot>
        </div>
        <el-image v-if="icon" :src="icon" alt="" loading="lazy" fit="contain" class="avatar-cover" />
        <div class="avatar-title">
            <el-image v-if="left_subicon" :src="left_subicon" alt="" class="title-icon" />
            <span><InlineText :text="title" /></span>
            <el-image v-if="right_subicon" :src="right_subicon" alt="" class="title-icon" />
        </div>
    </el-card>
</template>

<script setup lang="ts">
defineProps<{
    title: string; icon: string; border_star?: number; left_subicon?: string; right_subicon?: string;
    left_top_subicon?: string; font_size?: string; extraCount?: number;
}>();
</script>

<style scoped>
.avatar-card { --card-base-inset: 12px; position: relative; border-color: var(--card-border, var(--el-card-border-color)); }
.avatar-cover { display: block; width: 100%; max-width: 100%; overflow: hidden; }
.avatar-cover :deep(.el-image__inner) { width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: contain; }
.avatar-title { display: flex; align-items: center; justify-content: center; gap: 4px; margin-top: 6px;
    font-size: var(--title-size, 1.2em); font-weight: bold; text-align: center; }
.avatar-title span { min-width: 0; overflow-wrap: anywhere; }
.title-icon { width: 24px; height: 24px; flex: none; }
.avatar-badge { position: absolute; z-index: 1; top: calc(8px + var(--card-extra-inset)); left: calc(8px + var(--card-extra-inset)); }
.avatar-badge .el-image { width: 32px; height: 32px; }

/* Cap square icon tiles so tall or wide icons never stretch cards or overflow. */
:where([data-grid="avatar"]) .avatar-cover {
    max-width: 9rem;
    max-height: 9rem;
    margin-inline: auto;
    aspect-ratio: 1;
}
:where([data-grid="dense"]) .avatar-cover {
    max-width: 7.5rem;
    max-height: 7.5rem;
    margin-inline: auto;
    aspect-ratio: 1;
}
:where([data-grid="mini"]) .avatar-cover {
    max-width: 6rem;
    max-height: 6rem;
    margin-inline: auto;
    aspect-ratio: 1;
}
</style>
