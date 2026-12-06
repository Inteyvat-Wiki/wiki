<template>
    <el-descriptions border :column="1">
        <template #title>
            <title-with-icon :title="weapon.name" :source="[weapon, 'name']" :icon="weapon.icon" />
        </template>
        <el-descriptions-item :label="$t('weapon.type')" :min-width="'100px'">
            {{ $t(`common.${weapon.type}`) }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('weapon.star')" :min-width="'100px'">
            <el-icon v-for="i in weapon.star" :key="i" style="color: #f7ba2a">
                <StarFilled />
            </el-icon>
        </el-descriptions-item>
        <el-descriptions-item :label="$t('common.description')" :min-width="'100px'">
            <div><InlineText :text="weapon.description" :source="[weapon, 'description']" /></div>
        </el-descriptions-item>
    </el-descriptions>
    <el-form v-if="stages.length" inline style="margin-top: 15px; text-align: center;">
        <el-form-item :label="$t('weapon.ascension')">
            <el-select v-model="ascension" style="width: 80px;">
                <el-option v-for="stage in stages" :key="stage.ascension" :value="stage.ascension" :label="stage.ascension" />
            </el-select>
        </el-form-item>
        <el-form-item :label="$t('weapon.level')">
            <el-select v-model="level" style="width: 80px;">
                <el-option v-for="option in levels" :key="option" :value="option" :label="option" />
            </el-select>
        </el-form-item>
    </el-form>
    <el-descriptions v-if="ascension !== undefined && level !== undefined" border :column="2" style="margin-top: 20px;" direction="vertical" label-width="1000px">
        <el-descriptions-item :label="$t('weapon.base')">
            {{ weapon.stats.base[ascension]?.[level] }}
        </el-descriptions-item>
        <el-descriptions-item>
            <template #label><InlineText :text="weapon.stats.substats_name ?? ''" :source="[weapon.stats,'substats_name']" /></template>
            {{ weapon.stats.substats?.[ascension]?.[level] }}
        </el-descriptions-item>
    </el-descriptions>
</template>

<script setup lang="ts">
import type { WeaponDisplayResponse as Weapon } from '@inteyvat-wiki/wiki-contracts/api';
import { use_weapon_levels } from '~/utils/weapon_levels';
import { StarFilled } from '@element-plus/icons-vue';

const props = defineProps<{
    weapon: Weapon;
}>();

const { stages, ascension, levels, level } = use_weapon_levels(() => props.weapon.stats.base);
</script>
