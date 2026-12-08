<template>
    <PageSections v-if="artifact" :links="sections">
        <EntryPageHeader back="/artifact" :title="artifact.name" :source="[artifact, 'name']" :on-copy="copy_all" />
        <div id="basic-info">
            <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                <el-col :span="24" :lg="12">
                    <el-card>
                        <artifact-basic-info-card :artifact="artifact" />
                    </el-card>
                </el-col>
                <el-col :span="24" :lg="12">
                    <el-card>
                        <artifact-splash-card :artifact="artifact" />
                    </el-card>
                </el-col>
            </el-row>
        </div>
        <div v-if="artifact.effect" id="effect" style="margin-top: 20px;">
            <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                <el-col :span="24">
                    <el-card>
                        <artifact-effect-card :effect="artifact.effect" />
                    </el-card>
                </el-col>
            </el-row>
        </div>
        <div id="story" style="margin-top: 20px;">
            <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                <el-col v-for="item in artifact_item" :span="24">
                    <el-card>
                        <artifact-story-card :artifact_item="item" />
                    </el-card>
                </el-col>
            </el-row>
        </div>
    </PageSections>
</template>

<script setup lang="ts">
import { get_page_data } from '~/utils/page';
import ArtifactBasicInfoCard from '~/components/ArtifactBasicInfoCard.vue';
import type { Artifact, ArtifactItem } from '@inteyvat-wiki/wiki-contracts/artifact';
import { copy_dialog_text } from '~/utils/dialog_copy';
import { artifact_copy_text } from '~/utils/page_copy';

const { t } = useI18n();
const id = String(useRoute().params.name);
const { data: artifact } = useSearchableContent(async () => (await get_page_data(id, getArtifacts, getArtifact)).items[0]);

async function copy_all() {
    if (artifact.value) await copy_dialog_text(artifact_copy_text(artifact.value), key => t(key));
}

const sections = computed(() => [
    { id: 'basic-info', label: $t('artifact.basic-info') },
    ...(artifact.value?.effect ? [{ id: 'effect', label: $t('artifact.effect') }] : []),
    { id: 'story', label: $t('artifact.story') },
]);

const artifact_item_name = ['flower', 'plume', 'sands', 'goblet', 'circlet'];
const artifact_item = computed(() => {
    return artifact_item_name.reduce((result: ArtifactItem[], name) => {
        const item = artifact.value?.[name as keyof Artifact];
        if (item) {
            result.push(item as ArtifactItem);
        }
        return result;
    }, []);
});

useEntryTitle(() => artifact.value?.name);
</script>
