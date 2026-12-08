<template>
    <PageSections v-if="weapon" :links="sections">
        <EntryPageHeader back="/weapon" :title="weapon.name" :source="[weapon, 'name']" :on-copy="copy_all" />
        <div id="basic-info">
            <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                <el-col :span="24" :lg="12">
                    <el-card>
                        <weapon-basic-info-card :weapon="weapon" />
                    </el-card>
                </el-col>
                <el-col :span="24" :lg="12">
                    <el-card>
                        <weapon-splash-card :weapon="weapon" />
                    </el-card>
                </el-col>
            </el-row>
        </div>
        <div v-if="weapon.effect" id="effect" style="margin-top: 20px;">
            <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                <el-col :span="24">
                    <el-card>
                        <weapon-effect-card :effect="weapon.effect" />
                    </el-card>
                </el-col>
            </el-row>
        </div>
        <div id="story" style="margin-top: 20px;">
            <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                <el-col :span="24">
                    <el-card>
                        <weapon-story-card :story="weapon.story" />
                    </el-card>
                </el-col>
            </el-row>
        </div>
        <div v-if="weapon.refine_material" id="refine_material" style="margin-top: 20px;">
            <entry-media-layout :images="weapon.refine_material.icon ? [{ url: weapon.refine_material.icon }] : []" :size="gallery_size('common', 'icon')">
                    <el-card>
                        <el-descriptions border :column="1">
                            <template #title>
                                <title-with-icon :title="weapon.refine_material.name" :source="[weapon.refine_material, 'name']"
                                    :icon="weapon.refine_material.icon" />
                            </template>
                            <el-descriptions-item :label="$t('common.description')"
                                :min-width="'100px'">
                                <div><InlineText :text="weapon.refine_material.description" :source="[weapon.refine_material, 'description']" /></div>
                            </el-descriptions-item>
                        </el-descriptions>
                    </el-card>
            </entry-media-layout>
        </div>
    </PageSections>
</template>

<script setup lang="ts">
import { get_page_data } from '~/utils/page';
import { gallery_size } from '~~/shared/gallery_layout';
import { copy_dialog_text } from '~/utils/dialog_copy';
import { weapon_copy_text } from '~/utils/page_copy';

const { t } = useI18n();
const id = String(useRoute().params.name);
const { data: weapon } = useSearchableContent(async () => (await get_page_data(id, getWeapons, getWeapon)).items[0]);

async function copy_all() {
    if (weapon.value) await copy_dialog_text(weapon_copy_text(weapon.value), key => t(key));
}

const sections = computed(() => [
    { id: 'basic-info', label: $t('weapon.basic-info') },
    ...(weapon.value?.effect ? [{ id: 'effect', label: $t('weapon.effect') }] : []),
    { id: 'story', label: $t('weapon.story') },
    ...(weapon.value?.refine_material ? [{ id: 'refine_material', label: $t('weapon.refine_material') }] : []),
]);

useEntryTitle(() => weapon.value?.name);
</script>
