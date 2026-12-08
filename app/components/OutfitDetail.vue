<template>
    <el-container v-loading="loading">
        <el-main class="outfit-detail-main">
            <el-alert v-if="failed" :title="$t('archive.load_failed')" type="error" :closable="false" />
            <template v-if="page">
                <EntryPageHeader :back="{ path: '/outfit', query: { type: page.type } }" :title="page_title" :group-nav="data?.navigation" base-path="/outfit" :on-copy="copy_all" />
                <template v-for="({ item, images, id }, sectionIndex) in sections" :key="id">
                    <hr v-if="page.items.length === 1 && sections.length > 1 && sectionIndex === 1" class="related-items-divider" />
                    <entry-media-layout class="outfit-section"
                        :images="images" :size="outfit_gallery_size(item.type, images)" :image-label="() => entry_plain_text(item.name)">
                    <el-card>
                        <el-descriptions :column="1" border>
                            <template #title><inline-text class="outfit-title" :text="item.name" :source="[item, 'name']" /></template>
                            <el-descriptions-item :label="$t('common.type')" :min-width="'100px'">{{ $t(`outfit.types.${item.type}`) }}</el-descriptions-item>
                            <el-descriptions-item v-if="item.description" :label="$t('common.description')"><inline-text :text="item.description" :source="[item, 'description']" /></el-descriptions-item>
                            <el-descriptions-item v-if="item.character" :label="$t('common.character')">
                                <EntryNameLink category="character" :id="item.character.id" :label="item.character.name"
                                    :source="[item.character, 'name']" />
                            </el-descriptions-item>
                            <el-descriptions-item v-if="item.weapon_type" :label="$t('outfit.weapon_type')">{{ $t(`common.${item.weapon_type}`) }}</el-descriptions-item>
                            <el-descriptions-item v-if="item.is_default" :label="$t('outfit.appearance')">{{ $t('outfit.default') }}</el-descriptions-item>
                            <el-descriptions-item v-if="item.sources.length" :label="$t('outfit.sources')">
                                <div v-for="(source, index) in item.sources" :key="index"><inline-text :text="source" :source="[item.sources,index]" /></div>
                            </el-descriptions-item>
                        </el-descriptions>
                    </el-card>
                    <el-card v-if="item.story" class="outfit-section">
                        <template #header>{{ $t('outfit.story') }}</template>
                        <normal-text :text="item.story" :source="[item, 'story']" :border="true" />
                    </el-card>
                    </entry-media-layout>
                </template>
            </template>
        </el-main>
    </el-container>
</template>

<script setup lang="ts">
import type { OutfitItem } from '@inteyvat-wiki/wiki-contracts/api';
import { outfit_detail_images, outfit_gallery_size } from '~~/shared/outfit';
import { entry_plain_text } from '~~/shared/archive_display';
import { get_page_data } from '~/utils/page';
import { copy_dialog_text } from '~/utils/dialog_copy';
import { outfit_copy_text } from '~/utils/page_copy';
const { t } = useI18n();
const route = useRoute();
const id = String(route.params.id);
const { data, loading, failed } = useSearchableContent(() =>
    get_page_data(id, get_outfit_pages, get_outfit_item), { handleError: true });
const page = computed(() => data.value?.page);
const items = computed(() => data.value?.items ?? []);
const sections = computed(() => {
    const ids = [...new Set([...(page.value?.items || []), ...(page.value?.related_items || [])])];
    return items.value.map((item, index) => ({ item, id: ids[index]!, images: outfit_detail_images(item) }));
});
const page_title = computed(() => format_grouped_title(page.value));
async function copy_all() {
    await copy_dialog_text(outfit_copy_text(items.value, page_title.value), key => t(key));
}
useEntryTitle(() => page_title.value);
</script>

<style scoped>
.outfit-detail-main { min-width: 0; width: 100%; box-sizing: border-box; }
.outfit-section { margin-top: 20px; }
.outfit-title { font-weight: bold; font-size: 1.2em; overflow-wrap: anywhere; }
:deep(.el-descriptions__label) { vertical-align: top; }
:deep(.el-descriptions__content) { overflow-wrap: anywhere; }
.related-items-divider { border: 0; border-top: 3px solid var(--el-color-primary-light-5); margin: 36px 0; }
</style>
