<template>
    <el-descriptions :column="1" border>
        <el-descriptions-item v-if="effect['1-piece']" :label="$t('artifact.1-piece-effect')">
            <div><InlineText :text="effect['1-piece']" :source="[effect, '1-piece']" /></div>
        </el-descriptions-item>
        <el-descriptions-item v-if="effect['2-piece']" :label="$t('artifact.2-piece-effect')">
            <div><InlineText :text="effect['2-piece']" :source="[effect, '2-piece']" /></div>
        </el-descriptions-item>
        <el-descriptions-item v-if="effect['3-piece']" :label="$t('artifact.3-piece-effect')">
            <div><InlineText :text="effect['3-piece']" :source="[effect, '3-piece']" /></div>
        </el-descriptions-item>
        <el-descriptions-item v-if="effect['4-piece']" :label="$t('artifact.4-piece-effect')">
            <div><InlineText :text="effect['4-piece']" :source="[effect, '4-piece']" /></div>
        </el-descriptions-item>
        <el-descriptions-item v-if="effect['5-piece']" :label="$t('artifact.5-piece-effect')">
            <div><InlineText :text="effect['5-piece']" :source="[effect, '5-piece']" /></div>
        </el-descriptions-item>
    </el-descriptions>
</template>

<script setup lang="ts">
import type { Artifact } from '@inteyvat-wiki/wiki-contracts/artifact';

const props = defineProps<{
    effect: Artifact['effect'],
}>();
</script>
