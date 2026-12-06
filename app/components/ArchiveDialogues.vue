<template>
    <npc-dialogue-workspace :npc="item" :identity="identity" show-restart />
</template>

<script setup lang="ts">
import type { ArchiveItem } from '@inteyvat-wiki/wiki-contracts/archive';
defineProps<{ item: ArchiveItem; identity: string }>();
</script>
