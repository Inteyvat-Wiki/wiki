<template>
    <item-common :item="quest_item" />
</template>

<script setup lang="ts">
const quest_item = useGroupedItems(get_quest_items, get_quest_item);
</script>
