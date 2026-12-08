<template>
    <item-common :item="items" :title="title" :primary-count="page?.items.length" :group-nav="navigation" base-path="/living-being" back="/living-being" />
</template>

<script setup lang="ts">
const { page, items, navigation, title } = useGroupedPage(get_living_beings, get_living_being);
</script>
