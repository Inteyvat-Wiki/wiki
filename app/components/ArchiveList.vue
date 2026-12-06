<template>
    <DirectoryListFrame class="archive-directory" v-model:search="search" :title="$t(`menu.${category}`)"
        :search-label="$t(category === 'misc' ? 'misc.search' : 'archive.search')" :loading="loading" :failed="failed"
        :total="filtered.length">
        <template #filters>
            <el-tabs v-model="selected_type">
                <el-tab-pane v-for="type in types" :key="type" :name="type" :label="$t(`${namespace}.types.${type}`)" />
            </el-tabs>
            <div v-if="tutorial_mode" class="archive-classifications">
                <label class="classification-field"><span>{{ $t('misc.tutorial_category') }}</span>
                    <el-select v-model="tutorial_category" :aria-label="$t('misc.tutorial_category')">
                        <el-option :label="$t('archive.all')" value="all" />
                        <el-option v-for="category in TUTORIAL_CATEGORIES" :key="category" :value="category" :label="$t(`misc.tutorial_categories.${category}`)" />
                    </el-select>
                </label>
            </div>
            <div v-if="classification_mode" class="archive-classifications">
                <label class="classification-field">
                    <span>{{ $t(classification_group_label) }}</span>
                    <el-select v-model="classification_group" :aria-label="$t(classification_group_label)">
                        <el-option :label="$t('archive.all')" value="all" />
                        <el-option v-for="group in classification_groups" :key="group.id" :label="classification_label(group)" :value="group.id" />
                        <el-option v-if="unclassified_count" :label="$t('archive.unclassified')" value="unclassified" />
                    </el-select>
                </label>
                <label class="classification-field">
                    <span>{{ $t(classification_child_label) }}</span>
                    <el-select v-model="classification_child" :disabled="classification_group === 'all' || classification_group === 'unclassified'"
                        :aria-label="$t(classification_child_label)">
                        <el-option :label="$t('archive.all')" value="all" />
                        <el-option v-for="child in classification_children" :key="child.id" :label="classification_label(child)" :value="child.id" />
                    </el-select>
                </label>
            </div>
            <div v-if="card_mode" class="archive-classifications">
                <label class="classification-field">
                    <span>{{ $t('archive.card_type') }}</span>
                    <el-select v-model="card_type" :aria-label="$t('archive.card_type')">
                        <el-option :label="$t('archive.all')" value="all" />
                        <el-option v-for="option in card_types" :key="option.id" :label="option.name" :value="option.id" />
                    </el-select>
                </label>
                <label class="classification-field card-tags-field">
                    <span :title="$t('archive.card_tags_hint')">{{ $t('archive.card_tags') }}</span>
                    <el-cascader v-model="card_tags" :options="tag_groups" :props="archive_tag_cascader_props"
                        clearable filterable :show-all-levels="false" popper-class="tcg-tag-cascader"
                        :aria-label="$t('archive.card_tags')" :placeholder="$t('archive.all')" />
                </label>
            </div>
        </template>
        <PagedDirectoryGrid :items="filtered" :layout="archive_type_layout(category, selected_type)"
            :profile="archive_grid_profile(category, selected_type)" v-slot="{ item }">
            <archive-list-entry :category="category" :item="item" :show-type="false" />
        </PagedDirectoryGrid>
    </DirectoryListFrame>
</template>

<script setup lang="ts">
import type { ArchiveCategory } from '@inteyvat-wiki/wiki-contracts/archive';
import type { DirectoryPage } from '~/types/archive';
import { filter_archive_pages, archive_classification_groups, archive_classification_children,
    filter_archive_classifications, archive_card_options, archive_card_tag_groups, archive_tag_cascader_props,
    filter_archive_cards, archive_selected_type, type ArchiveClassificationOption } from '~/utils/archive_list';
import { archive_grid_profile, archive_type_layout } from '~/utils/archive_list_layout';
import { TUTORIAL_CATEGORIES, filter_tutorial_category } from '~~/shared/misc';

const props = defineProps<{ category: ArchiveCategory | 'misc'; typeOrder?: readonly string[] }>();
const namespace = computed(() => props.category === 'misc' ? 'misc' : 'archive');
const route = useRoute();
const { locale } = useI18n();
const { items, loading, failed } = useDirectoryPages<DirectoryPage>(
    () => props.category === 'misc' ? get_misc_pages() : get_archive_pages(props.category), [locale, () => props.category]);
const types = computed(() => props.typeOrder || [...new Set(items.value.map(item => item.type))]);
const { search, update_query, query_string } = useDirectoryQuery(route, useRouter());
const selected_type = computed({
    get: () => archive_selected_type(types.value, route.query.type),
    set: (value: string) => {
        // Tabs also emit while their async options initialize; this isn't a user filter change.
        if (!types.value.includes(value) || value === archive_selected_type(types.value, route.query.type)) return;
        return update_query({ type: value,
            group: undefined, subcategory: undefined, card_type: undefined, tags: undefined, tutorial_category: undefined });
    },
});
const card_mode = computed(() => props.category === 'tcg' && selected_type.value === 'card');
const tutorial_mode = computed(() => props.category === 'misc' && selected_type.value === 'tutorial');
const tutorial_category = computed({
    get: () => TUTORIAL_CATEGORIES.some(category => category === query_string('tutorial_category')) ? query_string('tutorial_category') : 'all',
    set: (value: string) => update_query({ tutorial_category: value === 'all' ? undefined : value }),
});
const card_types = computed(() => archive_card_options(items.value, 'card_type'));
const tag_options = computed(() => archive_card_options(items.value, 'tags'));
const tag_groups = computed(() => archive_card_tag_groups(items.value, key => $t(`archive.tag_groups.${key}`)));
const card_type = computed({
    get: () => card_types.value.some(option => option.id === query_string('card_type')) ? query_string('card_type') : 'all',
    set: (value: string) => update_query({ card_type: value === 'all' ? undefined : value }),
});
const card_tags = computed({
    get: () => {
        const value = route.query.tags;
        const values = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
        return [...new Set(values.filter((id): id is string => typeof id === 'string' && tag_options.value.some(option => option.id === id)))];
    },
    set: (value: unknown) => {
        const values = Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string' && tag_options.value.some(option => option.id === id)) : [];
        return update_query({ tags: values.length ? [...new Set(values)] : undefined });
    },
});
const classification_mode = computed(() => props.category === 'serenitea' && selected_type.value === 'furniture'
    || props.category === 'miliastra' && selected_type.value === 'costume');
const classification_group_label = computed(() => props.category === 'miliastra'
    ? 'archive.costume_classification_group' : 'archive.classification_group');
const classification_child_label = computed(() => props.category === 'miliastra'
    ? 'archive.costume_classification_child' : 'archive.classification_child');
const classification_items = computed(() => items.value.filter(item => item.type === selected_type.value));
const classification_groups = computed(() => archive_classification_groups(classification_items.value));
const unclassified_count = computed(() => filter_archive_classifications(classification_items.value.filter(item => item.show), 'unclassified').length);
const classification_group = computed({
    get: () => classification_mode.value && (query_string('group') === 'unclassified'
        || classification_groups.value.some(value => value.id === query_string('group'))) ? query_string('group') : 'all',
    set: (value: string) => update_query({ group: value === 'all' ? undefined : value, subcategory: undefined }),
});
const classification_children = computed(() => archive_classification_children(classification_items.value, classification_group.value));
const classification_child = computed({
    get: () => classification_children.value.some(value => value.id === query_string('subcategory')) ? query_string('subcategory') : 'all',
    set: (value: string) => update_query({ subcategory: value === 'all' ? undefined : value }),
});
const classification_label = (value: ArchiveClassificationOption) => value.name && !value.duplicate_name
    ? value.name : `${value.name || $t('archive.unnamed')} · ${value.id}`;
const filtered = computed(() => {
    const pages = filter_archive_pages(items.value, search.value, selected_type.value);
    if (tutorial_mode.value) return filter_tutorial_category(pages, tutorial_category.value);
    if (card_mode.value) return filter_archive_cards(pages, card_type.value, card_tags.value);
    return classification_mode.value ? filter_archive_classifications(pages, classification_group.value, classification_child.value) : pages;
});

</script>

<style scoped>
.archive-classifications { display: flex; flex-wrap: wrap; gap: 16px; margin: 0 0 20px; }
.classification-field { display: flex; flex-direction: column; gap: 8px; width: 240px; max-width: 100%; }
.classification-field > span { color: var(--el-text-color-regular); font-size: 14px; }
.card-tags-field { width: 480px; }
.card-tags-field :deep(.el-cascader) { width: 100%; }
/* Group rows only expand: no disabled checkbox or whole-group selection. */
:global(.tcg-tag-cascader .el-cascader-node[aria-haspopup="true"] > .el-checkbox) { display: none; }
.archive-directory :deep(.directory-grid) { margin-top: 14px; align-items: start; }
</style>
