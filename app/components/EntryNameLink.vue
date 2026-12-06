<template>
    <inline-link v-if="target" v-bind="target">
        <template v-if="hit" #default><inline-text :text="label" :source="source" :links="false" /></template>
    </inline-link>
    <inline-text v-else :text="label || fallback || ''" :source="source" />
</template>

<script setup lang="ts">
import { inline_link_category, is_inline_link_id, type InlineEntryLinkToken } from '@inteyvat-wiki/wiki-contracts/inline_link';
import { field_hit, type SearchField } from '~/utils/page_search';

const props = defineProps<{ category: string; id?: string | null; label: string; fallback?: string; source: SearchField }>();
const target = computed<InlineEntryLinkToken | null>(() => {
    const category = inline_link_category(props.category);
    return category && is_inline_link_id(props.id) ? { category, id: props.id, style: 'icon' } : null;
});
// Only the API's own label has the offsets returned for this field. Use it
// when matched; otherwise the inline link resolves its usual target label.
const hit = computed(() => field_hit(props.source));
</script>
