<template>
    <el-space wrap>
        <slot />
        <span v-for="(link, index) in links" :key="index">
            <template v-if="links.length > 1">{{ index + 1 }}. </template><InlineText :text="link" />
        </span>
    </el-space>
</template>

<script setup lang="ts">
defineProps<{ links: string[] }>();
</script>
