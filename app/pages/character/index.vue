<template>
    <AvatarDirectoryLayout v-model:search="search" :loading="loading" :failed="failed" :empty="!show_character_list.length">
        <AvatarDirectoryGrid :items="show_character_list" base-path="/character" v-slot="{ item: character }">
            <avatar-display-card :title="character.name" :icon="character.icon" :border_star="character.star"
                :left_subicon="`/images/mess/${character.element}.png`" :right_subicon="`/images/mess/${character.weapon}.png`" />
        </AvatarDirectoryGrid>
        <template #filters>
            <el-checkbox-group v-model="selected_elements">
                <el-checkbox v-for="element in element_list" :value="element" :key="element" border>
                    <div class="round_icon">
                        <el-image :src="`/images/mess/${element}.png`" :alt="$t(`common.${element}`)" class="filter-icon" />
                    </div>
                </el-checkbox>
            </el-checkbox-group>
            <el-checkbox-group v-model="selected_weapons">
                <el-checkbox v-for="weapon in weapon_list" :value="weapon" :key="weapon" border>
                    <div class="round_icon">
                        <el-image :src="`/images/mess/${weapon}.png`" :alt="$t(`common.${weapon}`)" class="filter-icon" />
                    </div>
                </el-checkbox>
            </el-checkbox-group>
        </template>
    </AvatarDirectoryLayout>
</template>

<script setup lang="ts">
import { ELEMENT_TYPES as element_list, WEAPON_TYPES as weapon_list } from '@inteyvat-wiki/wiki-contracts/common';
const { locale } = useI18n();
const { search, matches, multi_filter } = useDirectoryQuery(useRoute(), useRouter());
const { items: characters, loading, failed } = useDirectoryPages(() => getCharacters(), [locale]);

const show_character_list = computed(() => {
    return characters.value.filter((character) => {
        if (!character.show) return false;
        if (selected_elements.value.length > 0 && !selected_elements.value.includes(character.element)) {
            return false;
        }
        if (selected_weapons.value.length > 0 && !selected_weapons.value.includes(character.weapon)) {
            return false;
        }
        return matches.value(character.name);
    });
});

const selected_elements = multi_filter('element', () => element_list);
const selected_weapons = multi_filter('weapon', () => weapon_list);
</script>
