<template>
    <item-common :item="material" />
</template>

<script setup lang="ts">
const material = useGroupedItems(get_materials, get_material);
</script>
