<template>
    <el-collapse>
        <el-descriptions border :column="1">
            <el-descriptions-item v-for="voiceover in voiceovers" :key="voiceover.title">
                <template #label><InlineText :text="voiceover.title || ''" :source="[voiceover,'title']" /></template>
                <normal-text :text="voiceover.content" :source="[voiceover, 'content']" />
            </el-descriptions-item>
        </el-descriptions>
    </el-collapse>
</template>

<script setup lang="ts">
const props = defineProps<{
    voiceovers: {
        title: string,
        content: string,
        tips: string[],
    }[]
}>();
</script>
