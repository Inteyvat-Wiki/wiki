<template>
    <title-with-icon :title="artifact_item.name" :source="[artifact_item, 'name']" :icon="artifact_item.icon" />
    <div><InlineText :text="artifact_item.description" :source="[artifact_item, 'description']" /></div>
    <normal-text :text="artifact_item.story" :source="[artifact_item, 'story']" :border="true" />
</template>

<script setup lang="ts">
import type { ArtifactItem } from '@inteyvat-wiki/wiki-contracts/artifact';

const props = defineProps<{
    artifact_item: ArtifactItem,
}>();
</script>
