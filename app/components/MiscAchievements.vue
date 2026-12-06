<template>
    <el-card class="collection-members">
        <template #header>{{ $t('misc.members') }}</template>
        <el-alert v-if="failed" :title="$t('misc.members_failed')" type="warning" :closable="false" class="members-note">
            <el-button size="small" @click="load">{{ $t('common.retry') }}</el-button>
        </el-alert>
        <DirectorySearchInput v-model="search" :label="$t('misc.search')" />
        <el-text type="info">{{ $t('archive.count', { count: filtered.length }) }}</el-text>
        <div ref="grid" v-loading="loading" class="members-list directory-grid" data-grid="text">
            <NuxtLink v-for="member in visible" :key="member.id" :to="entryLink(`/misc/${member.id}`, member.name)" class="member-row">
                <div class="member-content">
                    <h3><inline-text :text="member.name || $t('archive.unnamed')" :source="[member, 'name']" /></h3>
                    <div v-if="member.description" class="member-description"><inline-text :text="member.description" :source="[member, 'description']" /></div>
                </div>
            </NuxtLink>
        </div>
        <el-empty v-if="!filtered.length && !loading" :description="$t('archive.no_results')" />
        <ArchivePagination :page="page" :size="page_size" :total="filtered.length" @change="change_page" />
    </el-card>
</template>

<script setup lang="ts">
import type { MiscItem } from '@inteyvat-wiki/wiki-contracts/misc';
import type { ContentPage } from '@inteyvat-wiki/wiki-contracts/api';
import { misc_collection_members } from '~/utils/misc';
import { directory_matcher } from '~~/shared/directory_search';

const props = defineProps<{ item: MiscItem }>();
const entryLink = useEntryLink();
const pages = ref<ContentPage<'misc'>[]>([]);
const loading = ref(false), failed = ref(false), search = ref('');
const members = computed(() => misc_collection_members(props.item, pages.value));
const filtered = computed(() => {
    const matches = directory_matcher(search.value);
    return members.value.filter(member => matches(member.id, member.source_id, member.name, member.description));
});
const { grid, page, page_size, visible, change_page } = useLocalDirectoryPagination(filtered, () => 'text');
async function load() {
    loading.value = true; failed.value = false;
    try { pages.value = await get_misc_pages(); }
    catch { failed.value = true; }
    finally { loading.value = false; }
}
onMounted(load);
</script>

<style scoped>
.collection-members { min-width: 0; container: directory / inline-size; }
.members-note { margin-bottom: 12px; }
.members-list { margin-top: 12px; }
.member-row { container: member / inline-size; padding: 12px 4px; border-bottom: 1px solid var(--el-border-color-lighter);
    color: inherit; text-decoration: none; }
.member-content { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 16px; }
.member-row:hover, .member-row:focus-visible { background: var(--el-fill-color-light); }
.member-row h3 { margin: 0; font-size: 14px; line-height: 1.7; overflow-wrap: anywhere; }
.member-description { min-width: 0; font-size: 14px; line-height: 1.7; overflow-wrap: anywhere; color: var(--el-text-color-regular); }
@container member (max-width: 28rem) { .member-content { grid-template-columns: minmax(0, 1fr); gap: 4px; } }
</style>
