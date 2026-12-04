<template>
    <readable-content :readable="readable" />
</template>

<script setup lang="ts">
import { get_page_data } from '~/utils/page';

const id = String(useRoute().params.name);
const { data: readable } = useSearchableContent(async () => (await get_page_data(id, get_readables, get_readable)).items[0]);

useEntryTitle(() => readable.value?.name);
</script>
