<template>
    <PageSections v-if="props.item" :links="sections">
        <EntryPageHeader v-if="props.back" :back="props.back" :title="header_title" :group-nav="props.groupNav" :base-path="props.basePath" :on-copy="copy_all" />
        <template v-for="({ item, anchorId }, itemIndex) in anchorItems" :key="anchorId">
            <hr v-if="showRelatedDivider && itemIndex === 1" class="related-items-divider" />
            <div style="margin-top: 20px; margin-bottom: 20px;">
                <div :id="anchorId">
                    <entry-media-layout :images="item.icon ? [{ url: item.icon }] : []" :size="gallery_size('common', 'icon')">
                            <el-card>
                                <el-descriptions border :column="1">
                                    <template #title>
                                        <title-with-icon :title="item.name" :source="[item, 'name']" :icon="item.icon" />
                                    </template>
                                    <el-descriptions-item v-if="item.star" :label="$t('item.star')"
                                        :min-width="'100px'">
                                        <el-icon v-for="i in item.star" :key="i" style="color: #f7ba2a">
                                            <StarFilled />
                                        </el-icon>
                                    </el-descriptions-item>
                                    <template v-for="info in item.info">
                                        <el-descriptions-item v-if="info.type == 'description'"
                                            :min-width="'100px'">
                                            <template #label><InlineText :text="info.title || ''" :source="[info,'title']" /></template>
                                            <inline-text :text="info.description" :source="[info, 'description']" />
                                        </el-descriptions-item>
                                    </template>
                                </el-descriptions>
                            </el-card>
                    </entry-media-layout>
                </div>
                <template v-for="info in item.info">
                    <div v-if="info.type == 'normal'" style="margin-top: 20px;">
                        <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                            <el-col :span="24">
                                <el-card>
                                    <template #header v-if="info.title">
                                        <span><InlineText :text="info.title" :source="[info,'title']" /></span>
                                    </template>
                                    <div class="el-descriptions"><inline-text :text="info.description" :source="[info, 'description']" /></div>
                                </el-card>
                            </el-col>
                        </el-row>
                    </div>
                    <div v-if="info.type == 'text'" style="margin-top: 20px;">
                        <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                            <el-col :span="24">
                                <el-card>
                                    <template #header v-if="info.title">
                                        <span><InlineText :text="info.title" :source="[info,'title']" /></span>
                                    </template>
                                    <normal-text :text="info.description" :source="[info, 'description']" :border="true" />
                                </el-card>
                            </el-col>
                        </el-row>
                    </div>
                    <div v-if="info.type == 'text-list'" style="margin-top: 20px;">
                        <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                            <el-col :span="24">
                                <el-card>
                                    <template #header v-if="info.title">
                                        <span><InlineText :text="info.title" :source="[info,'title']" /></span>
                                    </template>
                                    <template v-for="(description, index) in info.description" :key="index">
                                        <normal-text :text="description" :source="[info.description,index]" :border="true" />
                                        <hr v-if="index < info.description.length - 1" class="content-separator" />
                                    </template>
                                </el-card>
                            </el-col>
                        </el-row>
                    </div>
                </template>
            </div>
        </template>
    </PageSections>
</template>

<script setup lang="ts" generic="ItemTypes extends string | null">
import type { ItemCommon } from '@inteyvat-wiki/wiki-contracts/common';
import { StarFilled } from '@element-plus/icons-vue';
import { gallery_size } from '~~/shared/gallery_layout';
import type { RouteLocationRaw } from 'vue-router';
import type { GroupedNavigation } from '~/utils/page';
import { copy_dialog_text } from '~/utils/dialog_copy';
import { item_common_copy_text } from '~/utils/page_copy';

const props = defineProps<{
    item: ItemCommon<ItemTypes> | ItemCommon<ItemTypes>[] | undefined;
    title?: string;
    back?: RouteLocationRaw;
    primaryCount?: number;
    groupNav?: GroupedNavigation;
    basePath?: string;
}>();

const items = computed(() => {
    if (!props.item) {
        return [];
    } else if (Array.isArray(props.item)) {
        return props.item;
    } else {
        return [props.item];
    }
});

const anchorItems = computed(() => items.value.map((item, index) => ({
    item,
    anchorId: getAnchorId(item.name, index),
})));

const sections = computed(() => anchorItems.value.map(({ anchorId, item }) => ({ id: anchorId, label: item.name })));
const showRelatedDivider = computed(() => props.primaryCount === 1 && items.value.length > 1);
const { t } = useI18n();
const header_title = computed(() => props.title || items.value[0]?.name || '');
async function copy_all() {
    await copy_dialog_text(item_common_copy_text(items.value, header_title.value), key => t(key));
}

function getAnchorId(name: string, index: number) {
    const slug = name
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9_-]/g, '');

    return slug ? `item-${index}-${slug}` : `item-${index}`;
}
</script>

<style scoped>
.content-separator {
    border: 0;
    border-top: 1px solid var(--el-border-color-light);
    margin: 20px 0;
}
.related-items-divider {
    border: 0;
    border-top: 3px solid var(--el-color-primary-light-5);
    margin: 36px 0;
}
</style>
