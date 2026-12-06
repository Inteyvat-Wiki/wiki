<template>
    <el-row>
        <el-col :span="2" />
        <el-col :span="8">
            <EntryImagePreview :src="weapon.icon" :alt="weapon.name" />
        </el-col>
        <el-col :span="4" />
        <el-col :span="8">
            <EntryImagePreview :src="weapon.awaken_icon" :alt="weapon.name" />
        </el-col>
        <el-col :span="2" />
    </el-row>
</template>

<script setup lang="ts">
import type { WeaponDisplayResponse as Weapon } from '@inteyvat-wiki/wiki-contracts/api';

const props = defineProps<{
    weapon: Weapon;
}>();
</script>
