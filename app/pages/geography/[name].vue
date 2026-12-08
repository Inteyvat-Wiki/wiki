<template>
    <PageSections v-if="geography" :links="sections">
        <EntryPageHeader back="/geography" :title="geography.name" :source="[geography, 'name']" :on-copy="copy_all" />
        <EntryMediaLayout id="basic-info" :images="images" :size="gallery_size('geography', geography.type)">
            <el-card>
                <el-descriptions border :column="1">
                    <template #title>
                        <title-with-icon :title="geography.name || id" :source="geography.name ? [geography, 'name'] : undefined" />
                    </template>
                    <el-descriptions-item :label="$t('common.type')"
                        :min-width="'100px'">
                        {{ $t(`geography.${geography.type}`) }}
                    </el-descriptions-item>
                    <el-descriptions-item v-if="geography.type !== 'region_intro'" :label="$t('common.region')"
                        :min-width="'100px'">
                        {{ $t(`geography.${geography.area}`) }}
                    </el-descriptions-item>
                    <el-descriptions-item v-if="geography.description" :label="$t('common.description')">
                        <div><InlineText :text="geography.description" :source="[geography, 'description']" /></div>
                    </el-descriptions-item>
                    <el-descriptions-item v-if="geography.type !== 'region_intro' && geography.map_link" :label="$t('geography.location')">
                        <InlineText :text="geography.map_link" :source="[geography, 'map_link']" />
                    </el-descriptions-item>
                </el-descriptions>
            </el-card>
            </EntryMediaLayout>
        <div v-if="tabs.length" id="tabs" style="margin-top: 20px;">
            <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                <el-col :span="24">
                    <el-card>
                        <el-descriptions border :column="1">
                            <el-descriptions-item v-for="tab in tabs" :key="tab.name">
                                <template #label><InlineText :text="tab.name" :source="[tab,'name']" /></template>
                                <div><InlineText :text="tab.description" :source="[tab, 'description']" /></div>
                            </el-descriptions-item>
                        </el-descriptions>
                    </el-card>
                </el-col>
            </el-row>
        </div>
    </PageSections>
</template>

<script setup lang="ts">
import { get_page_data } from '~/utils/page';
import { gallery_size } from '~~/shared/gallery_layout';
import { copy_dialog_text } from '~/utils/dialog_copy';
import { geography_copy_text } from '~/utils/page_copy';

const { t } = useI18n();
const id = String(useRoute().params.name);
const { data: geography } = useSearchableContent(async () => (await get_page_data(id, get_geographies, get_geography)).items[0]);

async function copy_all() {
    if (geography.value) await copy_dialog_text(geography_copy_text(geography.value), key => t(key));
}
const tabs = computed(() => geography.value && geography.value.type !== 'region_intro' ? geography.value.tabs : []);
const images = computed(() => {
    const item = geography.value;
    if (!item) return [];
    return (item.type === 'region_intro' ? item.backgrounds : [item.image])
        .filter(Boolean).map(url => ({ url, name: '' }));
});

const sections = computed(() => [
    { id: 'basic-info', label: $t('geography.basic-info') },
    ...(tabs.value.length ? [{ id: 'tabs', label: $t('geography.tabs') }] : []),
]);

useEntryTitle(() => geography.value ? geography.value.name || id : undefined);
</script>
