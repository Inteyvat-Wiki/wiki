<template>
    <AvatarDirectoryLayout v-model:search="search" :loading="loading" :failed="failed" :empty="!show_living_being_list.length">
        <AvatarDirectoryGrid :items="show_living_being_list" base-path="/living-being" density="dense" v-slot="{ item: living_being }">
            <avatar-display-card :title="living_being.name" :icon="living_being.icon" font_size="1.0em" :extra-count="living_being.items.length - 1" />
        </AvatarDirectoryGrid>
        <template #filters>
            <el-radio-group v-model="selected_type">
                <el-radio v-for="type in type_list" :value="type" :key="type" border>
                    {{ $t(`living-being.${type}`) }}
                </el-radio>
            </el-radio-group>
        </template>
    </AvatarDirectoryLayout>
</template>

<script setup lang="ts">
import { LIVING_BEING_TYPES as type_list } from '@inteyvat-wiki/wiki-contracts/common';
const { locale } = useI18n();
const { search, matches, type_filter } = useDirectoryQuery(useRoute(), useRouter());
const { items: living_beings, loading, failed } = useDirectoryPages(() => get_living_beings(), [locale]);

const show_living_being_list = computed(() => {
    return living_beings.value.filter((living_being) => {
        if (!living_being.show) return false;
        if (selected_type.value && selected_type.value !== living_being.type) {
            return false;
        }
        return matches.value(living_being.name);
    });
});

const selected_type = type_filter(type_list, 'enemy_elemental', 'living_being_selected_types');
</script>
