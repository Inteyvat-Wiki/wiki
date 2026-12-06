<template>
    <EntryImagePreview :src="character.splash" :alt="character.name" />
</template>

<script setup lang="ts">
import type { CharacterDisplayResponse as Character } from '@inteyvat-wiki/wiki-contracts/api';

const props = defineProps<{
    character: Character;
}>();
</script>
