<template>
    <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px;"><InlineText :text="image.title" :source="[image,'title']" /></div>
    <EntryImagePreview :src="image.image" :alt="image.title" class="character-image" />
    <div v-if="image.description" style="margin-top: 8px;"><InlineText :text="image.description" :source="[image, 'description']" /></div>
</template>

<script setup lang="ts">
const props = defineProps<{
    image: {
        title: string,
        image: string,
        description: string | null,
    }
}>();
</script>

<style scoped>
.character-image { margin-top: 10px; }
</style>
