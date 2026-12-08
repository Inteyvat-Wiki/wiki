<template>
    <item-common :item="items" :title="title" :primary-count="page?.items.length" :group-nav="navigation" base-path="/book" back="/book" />
</template>

<script setup lang="ts">
const { page, items, navigation, title } = useGroupedPage(get_books, get_book);
</script>
