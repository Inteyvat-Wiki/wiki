<template>
    <item-common :item="items" :title="title" :primary-count="page?.items.length" :group-nav="navigation" base-path="/material" back="/material" />
</template>

<script setup lang="ts">
const { page, items, navigation, title } = useGroupedPage(get_materials, get_material);
</script>
