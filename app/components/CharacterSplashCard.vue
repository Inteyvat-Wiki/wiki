<template>
    <EntryImagePreview :src="character.splash" :alt="character.name" />
</template>

<script setup lang="ts">
import type { Character } from '~/types/character';

const props = defineProps<{
    character: Character;
}>();
</script>
