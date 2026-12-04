<template>
    <AvatarDirectoryLayout v-model:search="search" :loading="loading" :failed="failed" :empty="!show_weapon_list.length">
        <AvatarDirectoryGrid :items="show_weapon_list" base-path="/weapon" v-slot="{ item: weapon }">
            <avatar-display-card :title="weapon.name" :icon="weapon.icon" :border_star="weapon.star" :left_top_subicon="`/images/mess/${weapon.type}.png`" />
        </AvatarDirectoryGrid>
        <template #filters>
            <el-checkbox-group v-model="selected_types">
                <el-checkbox v-for="type in type_list" :value="type" :key="type" border>
                    <div class="round_icon">
                        <el-image :src="`/images/mess/${type}.png`" :alt="$t(`common.${type}`)" class="filter-icon" />
                    </div>
                </el-checkbox>
            </el-checkbox-group>
            <el-checkbox-group v-model="selected_stars">
                <el-checkbox v-for="star in star_list" :value="star" :key="star" :aria-label="`${$t('weapon.star')}: ${star}`" border>
                    <el-icon v-for="i in star" :key="i" aria-hidden="true" :style="{ color: `var(--star-${star}-color)` }">
                        <StarFilled />
                    </el-icon>
                </el-checkbox>
            </el-checkbox-group>
        </template>
    </AvatarDirectoryLayout>
</template>

<script setup lang="ts">
import { WEAPON_TYPES as type_list } from '@inteyvat-wiki/wiki-contracts/common';
import { StarFilled } from '@element-plus/icons-vue';

const { locale } = useI18n();
const { search, matches, multi_filter } = useDirectoryQuery(useRoute(), useRouter());
const { items: weapons, loading, failed } = useDirectoryPages(() => getWeapons(), [locale]);

const show_weapon_list = computed(() => {
    return weapons.value.filter((weapon) => {
        if (!weapon.show) return false;
        if (selected_types.value.length > 0 && !selected_types.value.includes(weapon.type)) {
            return false;
        }
        if (selected_stars.value.length > 0 && !selected_stars.value.includes(weapon.star)) {
            return false;
        }
        return matches.value(weapon.name);
    });
});

const star_list = [5, 4, 3, 2, 1];
const selected_types = multi_filter('type', () => type_list);
const selected_stars = multi_filter('star', () => star_list);
</script>
