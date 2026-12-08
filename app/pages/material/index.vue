<template>
    <AvatarDirectoryLayout v-model:search="search" :loading="loading" :failed="failed" :empty="!show_material_list.length">
        <AvatarDirectoryGrid :items="show_material_list" base-path="/material" density="dense" v-slot="{ item: material }">
            <avatar-display-card :title="material.name" :icon="material.icon" font_size="1.0em" :extra-count="material.items.length - 1" />
        </AvatarDirectoryGrid>
        <template #filters>
            <el-radio-group v-model="selected_type">
                <el-radio v-for="type in type_list" :value="type" :key="type" border>
                    <div class="round_icon">
                        <el-image :src="type_icon[type]" :alt="$t(`material_types.${type}`)" fit="contain" class="filter-icon" />
                    </div>
                </el-radio>
            </el-radio-group>
        </template>
    </AvatarDirectoryLayout>
</template>

<script setup lang="ts">
import { MATERIAL_TYPES as type_list } from '@inteyvat-wiki/wiki-contracts/common';
const { locale } = useI18n();
const { search, matches, type_filter } = useDirectoryQuery(useRoute(), useRouter());
const { items: materials, loading, failed } = useDirectoryPages(() => get_materials(), [locale]);

const show_material_list = computed(() => {
    return materials.value.filter((material) => {
        if (!material.show) return false;
        if (selected_type.value && selected_type.value !== material.type) {
            return false;
        }
        return matches.value(material.name);
    });
});

const selected_type = type_filter(type_list, 'material', 'material_selected_types');
const type_icon = computed(() => {
    const icons: Record<string, string> = {};
    for (const item of materials.value) icons[item.type] ||= item.icon;
    return icons;
});
</script>
