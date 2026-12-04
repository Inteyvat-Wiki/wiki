<template>
    <item-common :item="living_being" />
</template>

<script setup lang="ts">
const living_being = useGroupedItems(get_living_beings, get_living_being);
</script>
