<template>
    <AvatarDirectoryLayout v-model:search="search" :loading="loading" :failed="failed" :empty="!show_geography_list.length">
        <template #toolbar>
            <el-tabs v-model="selected_type">
                <el-tab-pane v-for="type in type_list" :key="type" :label="$t(`geography.${type}`)" :name="type" />
            </el-tabs>
        </template>
        <AvatarDirectoryGrid :items="show_geography_list" base-path="/geography" density="landscape" v-slot="{ item: geography }">
            <avatar-display-card :title="geography.name || geography.id" :icon="geography.icon" font_size="1.0em" />
        </AvatarDirectoryGrid>
        <template v-if="selected_type !== 'region_intro'" #filters>
            <el-checkbox-group v-model="selected_areas">
                <el-checkbox v-for="area in area_list" :value="area" :key="area" border>
                    {{ $t(`geography.${area}`) }}
                </el-checkbox>
            </el-checkbox-group>
        </template>
    </AvatarDirectoryLayout>
</template>

<script setup lang="ts">
import { GEOGRAPHY_TYPES as type_list } from '@inteyvat-wiki/wiki-contracts/common';
import type { GeographyArea } from '@inteyvat-wiki/wiki-contracts/common';

const { locale } = useI18n();
const { search, matches, type_filter, multi_filter } = useDirectoryQuery(useRoute(), useRouter());
const { items: geographies, loading, failed } = useDirectoryPages(() => get_geographies(), [locale]);

const selected_type = type_filter(type_list, 'viewpoint', 'geography_selected_types');
const category_items = computed(() => geographies.value.filter(item => item.show && item.type === selected_type.value));
const area_list = computed(() => [...new Set(category_items.value.flatMap(item => item.type === 'region_intro' ? [] : [item.area]))]);
const selected_areas = multi_filter<GeographyArea>('area', () => area_list.value);
const active_areas = computed(() => new Set(selected_areas.value.filter(area => area_list.value.includes(area))));
const show_geography_list = computed(() => category_items.value.filter(item =>
    (item.type === 'region_intro' || !active_areas.value.size || active_areas.value.has(item.area)) && matches.value(item.name || item.id)));
</script>
