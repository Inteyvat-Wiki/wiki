<template>
    <item-common :item="items" :title="title" :primary-count="page?.items.length" :group-nav="navigation" base-path="/travel-log/quest-item" :back="{ path: '/travel-log', query: { view: 'quest_item' } }" />
</template>

<script setup lang="ts">
const { page, items, navigation, title } = useGroupedPage(get_quest_items, get_quest_item);
</script>
