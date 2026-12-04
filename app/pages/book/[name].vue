<template>
    <item-common :item="book" />
</template>

<script setup lang="ts">
const book = useGroupedItems(get_books, get_book);
</script>
