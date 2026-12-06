<template>
    <section class="map-record">
        <p v-if="failure" role="alert">{{ $t('map.record_failed') }}</p>
        <p v-else-if="loading" role="status">{{ $t('common.loading') }}</p>
        <article v-else-if="item">
            <h3 v-if="dungeonLink"><InlineLink v-bind="dungeonLink"><InlineText :text="item.label" :source="[item, 'label']" :links="false" /></InlineLink></h3>
            <h3 v-else-if="item.label"><InlineText :text="item.label" :source="[item, 'label']" :links="false" /></h3>
            <img v-if="image" :src="image" alt="" width="512" height="256" class="map-record-image" />
            <p v-if="item.description"><InlineText :text="item.description" :source="[item, 'description']" :links="false" /></p>
            <div v-for="(field,index) in item.texts" :key="index">
                <strong v-if="field.label"><InlineText :text="field.label" :source="[field,'label']" /></strong>
                <p v-if="field.text"><InlineText :text="field.text" :source="[field,'text']" /></p>
            </div>
        </article>
        <p v-else>{{ $t('map.record_missing') }}</p>
    </section>
</template>

<script setup lang="ts">
import type { MapCatalogueItemDisplayResponse } from '@inteyvat-wiki/wiki-contracts/api';
import { parse_inline_links } from '@inteyvat-wiki/wiki-contracts/inline_link';
import { search_page_key } from '~/utils/page_search';

const props = defineProps<{ recordId: string; image?: string }>();

const item = ref<MapCatalogueItemDisplayResponse>();
const loading = ref(false);
const failure = ref(false);
const dungeonLink = computed(() => {
    const relation = item.value?.relations.find(relation => relation.target.category === 'geography');
    if (!relation) return;
    const parts = parse_inline_links(relation.label), token = parts[0];
    return parts.length === 1 && typeof token === 'object' && token.category === 'geography' && token.id === relation.target.id ? token : undefined;
});
let request = 0;
async function load(retain = false) {
    const current = ++request;
    if (!retain) loading.value = true;
    failure.value = false;
    try {
        const result = await get_map_record(props.recordId);
        if (request === current) item.value = result;
    } catch {
        if (request === current && !retain) failure.value = true;
    } finally {
        if (request === current) loading.value = false;
    }
}
const { locale } = useI18n();
const route = useRoute();
onMounted(() => watch([locale, () => props.recordId, () => search_page_key(route)],
    ([lang, id], old) => load(lang === old?.[0] && id === old?.[1] && !loading.value), { immediate: true }));
onBeforeUnmount(() => { ++request; });
</script>

<style scoped>
.map-record { overflow-wrap: anywhere; }
.map-record-image { display: block; max-width: 100%; height: auto; margin: 12px 0; }
h3 { margin: 6px 0; }
h3, p { white-space: pre-wrap; }
</style>
