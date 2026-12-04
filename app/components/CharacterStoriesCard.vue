<template>
    <el-collapse>
        <el-tabs>
            <el-tab-pane v-for="(story, index) in stories" :key="index">
                <template #label><InlineText :text="story.title || ''" :source="[story,'title']" /></template>
                <normal-text :text="story.content" :source="[story, 'content']" :border="true" />
            </el-tab-pane>
        </el-tabs>
    </el-collapse>
</template>

<script setup lang="ts">
const props = defineProps<{
    stories: {
        title: string,
        content: string,
        tips: string[],
    }[]
}>();
</script>
