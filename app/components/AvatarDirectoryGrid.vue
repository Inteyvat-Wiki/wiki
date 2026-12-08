<template>
    <div class="avatar-grid directory-grid" :data-grid="density || 'avatar'">
        <NuxtLink v-for="item in items" :key="item.id" :to="entryLink(`${basePath}/${item.id}`, item.name)" class="avatar-link">
            <slot :item="item" />
        </NuxtLink>
    </div>
</template>

<script setup lang="ts" generic="T extends { id: string; name: string }">
defineProps<{ items: readonly T[]; basePath: string; density?: 'dense' | 'landscape' | 'mini' }>();
defineSlots<{ default(props: { item: T }): unknown }>();
const entryLink = useEntryLink();
</script>

<style scoped>
.avatar-grid { align-items: start; }
.avatar-grid[data-grid="avatar"],
.avatar-grid[data-grid="dense"],
.avatar-grid[data-grid="mini"] { align-items: stretch; }
.avatar-grid[data-grid="avatar"] > .avatar-link,
.avatar-grid[data-grid="dense"] > .avatar-link,
.avatar-grid[data-grid="mini"] > .avatar-link { display: grid; }
.avatar-link { min-width: 0; color: inherit; text-decoration: none; }
.avatar-link:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 3px; }
</style>
