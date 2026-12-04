<template>
    <el-row justify="center">
        <el-col v-for="item in artifact_item" :key="item.name" :span="4">
            <EntryImagePreview :src="item.icon" :alt="item.name" />
        </el-col>
    </el-row>
</template>

<script setup lang="ts">
import type { Artifact, ArtifactItem } from '@inteyvat-wiki/wiki-contracts/artifact';

const props = defineProps<{
    artifact: Artifact;
}>();

const artifact_item_name = ['flower', 'plume', 'sands', 'goblet', 'circlet'];
const artifact_item = computed(() => {
    return artifact_item_name.reduce((result: ArtifactItem[], name) => {
        const item = props.artifact[name as keyof Artifact];
        if (item) {
            result.push(item as ArtifactItem);
        }
        return result;
    }, []);
});

</script>
