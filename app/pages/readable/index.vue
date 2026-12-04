<template>
    <el-container v-if="readables">
        <el-main class="directory-surface">
            <DirectorySearchInput v-model="search" :label="$t('readable.search')" />
            <PagedDirectoryGrid :items="show_readable_list" layout="index" v-slot="{ item: readable }">
                <NuxtLink :to="entryLink(`/readable/${readable.id}`, readable.name)" style="text-decoration: none;">
                    <el-card shadow="hover">
                        <inline-text :text="readable.name" />
                    </el-card>
                </NuxtLink>
            </PagedDirectoryGrid>
            <el-empty v-if="show_readable_list.length === 0" :description="$t('readable.no_results')" />
        </el-main>
    </el-container>
</template>

<script setup lang="ts">
import type { ReadablePages } from '@inteyvat-wiki/wiki-contracts/readable';
import { directory_matcher } from '~~/shared/directory_search';

const entryLink = useEntryLink();
const readables = ref<ReadablePages>();
const { search } = useDirectoryQuery(useRoute(), useRouter());
const show_readable_list = computed(() => {
    const matches = directory_matcher(search.value);
    return (readables.value || []).filter(readable => readable.show && matches(readable.name));
});

onMounted(async () => {
    readables.value = await get_readables();
});
</script>
