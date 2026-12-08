<template>
    <PageSections v-if="character" :links="sections">
        <EntryPageHeader back="/character" :title="character.name" :source="[character, 'name']" :on-copy="copy_all" />
        <div ref="show_links_element_container">
            <div id="basic-info">
                <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                    <el-col :span="24" :lg="12">
                        <el-card>
                            <character-basic-info-card :character="character" />
                        </el-card>
                    </el-col>
                    <el-col :span="24" :lg="12">
                        <el-card>
                            <character-splash-card :character="character" />
                        </el-card>
                    </el-col>
                </el-row>
            </div>
            <div v-if="character.skills.length" id="skills" style="margin-top: 20px;">
                <character-skill-cards v-for="skill in character.skills" :key="skill.title" :skill="skill"
                    style="margin-top: 20px;" />
            </div>
            <div v-if="character.talents.length" id="talents" style="margin-top: 20px;">
                <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                    <el-col :span="24" :lg="12" v-for="talent in character.talents" :key="talent.title">
                        <el-card style="height: 100%;">
                            <character-talent-card :talent="talent" />
                        </el-card>
                    </el-col>
                </el-row>
            </div>
            <div v-if="character.constellations.length" id="constellations" style="margin-top: 20px;">
                <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                    <el-col :span="24" :lg="12" v-for="constellation in character.constellations"
                        :key="constellation.title">
                        <el-card style="height: 100%;">
                            <character-talent-card :talent="constellation" />
                        </el-card>
                    </el-col>
                </el-row>
            </div>
            <div v-if="character.stories.length" id="stories" style="margin-top: 20px;">
                <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                    <el-col :span="24">
                        <el-card>
                            <title-with-icon :icon="null" :title="$t('character.stories')" />
                            <character-stories-card :stories="character.stories" style="margin-top: 10px;" />
                        </el-card>
                    </el-col>
                </el-row>
            </div>
            <div v-if="character.voiceovers.length" id="voiceovers" style="margin-top: 20px;">
                <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                    <el-col :span="24">
                        <el-card>
                            <title-with-icon :icon="null" :title="$t('character.voiceovers')" />
                            <character-voiceovers-card :voiceovers="character.voiceovers"
                                style="margin-top: 10px;" />
                        </el-card>
                    </el-col>
                </el-row>
            </div>
            <div v-if="character.images.length" id="images" style="margin-top: 20px;">
                <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                    <el-col :span="24" :lg="12" v-for="image in character.images" :key="image.title">
                        <el-card>
                            <character-image-card :image="image" style="margin-top: 10px;" />
                        </el-card>
                    </el-col>
                </el-row>
            </div>
        </div>
    </PageSections>
    <el-popover :visible="popover_visible" :virtual-ref="popover_ref" virtual-triggering trigger="click" placement="top"
        width="400">
        <title-with-icon :title="popover_content.title" :source="[popover_content, 'title']" :icon="null"
            style="transform-origin: left center; transform: scale(0.8)" />
        <br>
        <div><InlineText :text="popover_content.description" :source="[popover_content, 'description']" /></div>
    </el-popover>
</template>

<script setup lang="ts">
import { get_page_data } from '~/utils/page';
import { copy_dialog_text } from '~/utils/dialog_copy';
import { character_copy_text } from '~/utils/page_copy';

const { t } = useI18n();
const id = String(useRoute().params.name);
const { data: character } = useSearchableContent(async () => (await get_page_data(id, getCharacters, getCharacter)).items[0]);

async function copy_all() {
    if (character.value) await copy_dialog_text(character_copy_text(character.value), key => t(key));
}

const show_links_element_container = ref();
const popover_visible = ref(false);
const popover_ref = ref();
const popover_content = ref({
    title: '',
    description: '',
});

const sections = computed(() => [
    { id: 'basic-info', label: $t('character.basic-info') },
    ...(character.value?.skills.length ? [{ id: 'skills', label: $t('character.skills') }] : []),
    ...(character.value?.talents.length ? [{ id: 'talents', label: $t('character.talents') }] : []),
    ...(character.value?.constellations.length ? [{ id: 'constellations', label: $t('character.constellations') }] : []),
    ...(character.value?.stories.length ? [{ id: 'stories', label: $t('character.stories') }] : []),
    ...(character.value?.voiceovers.length ? [{ id: 'voiceovers', label: $t('character.voiceovers') }] : []),
    ...(character.value?.images.length ? [{ id: 'images', label: $t('character.images') }] : []),
]);

watch([show_links_element_container, character], ([container], _previous, onCleanup) => {
    if (!character.value || !container) return;
    
    const link_contents: Record<number, any> = {}

    for (let i of character.value.skills) if (i.id) link_contents[i.id] = i;
    for (let i of character.value.talents) if (i.id) link_contents[i.id] = i;
    for (let i of character.value.constellations) if (i.id) link_contents[i.id] = i;
    for (let i of character.value.link_description) if (i.id) link_contents[i.id] = i;

    function show_link(event: Event) {
        const target = (event.target as HTMLElement).closest('.linked_content') as HTMLElement;

        if (target?.dataset?.id) {
            popover_content.value = link_contents[parseInt(target.dataset.id)] || {
                title: '',
                description: '',
            };
            popover_visible.value = true;
            popover_ref.value = target;
        } else {
            popover_visible.value = false;
        }
    }
    container.addEventListener('click', show_link);
    onCleanup(() => container.removeEventListener('click', show_link));
})

useEntryTitle(() => character.value?.name);
</script>

<style lang="css">
.linked_content {
    text-decoration: underline;
}

.linked_content .colored_content {
    text-decoration: underline;
    text-decoration-color: currentColor;
}
</style>
