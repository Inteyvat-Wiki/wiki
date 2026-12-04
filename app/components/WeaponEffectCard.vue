<template>
    <el-descriptions direction="vertical" border>
        <el-descriptions-item>
            <template #label><InlineText :text="effect.name || ''" :source="[effect,'name']" /></template>
            <div><InlineText :text="effect.description" :source="[effect, 'description']" /></div>
        </el-descriptions-item>
    </el-descriptions>
</template>

<script setup lang="ts">
const props = defineProps<{
    effect: {
        name: string,
        description: string,
    };
}>();
</script>
