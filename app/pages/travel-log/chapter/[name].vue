<template>
    <el-container v-if="chapter_group">
        <el-main class="directory-surface">
            <EntryPageHeader back="/travel-log" :title="chapter_group.name" :source="[chapter_group, 'name']" :on-copy="copy_all" />
            <div id="basic-info">
                <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                    <el-col :span="24">
                        <el-card>
                            <div class="basic-info-header">
                                <title-with-icon :title="chapter_group.name" :source="[chapter_group, 'name']" :icon="group_icon"
                                    need_background />
                                <el-tag>{{ $t(`travel-log.type.${chapter_group.type}`) }}</el-tag>
                            </div>
                        </el-card>
                    </el-col>
                </el-row>
            </div>

            <div class="chapter-search">
                <DirectorySearchInput v-model="search" :label="$t('travel-log.search_tasks')" />
                <el-empty v-if="!shown_chapters.length" :description="$t('archive.no_results')" />
            </div>
            <div v-for="{ chapter, task_ids } in shown_chapters" :id="chapter.id" :key="chapter.id"
                style="margin-top: 20px;">
                <el-row :gutter="20" style="row-gap: 20px; width: 100%;">
                    <el-col :span="24">
                        <el-card>
                            <template #header>
                                <div class="chapter-card-header">
                                    <div v-if="chapter.icon" class="chapter-icon round_icon_with_bg">
                                        <el-image :src="chapter.icon" fit="contain" />
                                    </div>
                                    <div class="chapter-card-info">
                                        <span class="chapter-card-name"><InlineText :text="chapter.name" :source="[chapter,'name']" /></span>
                                        <el-text type="info" size="small">
                                            {{ $t('travel-log.task_count', { count: task_ids.length }) }}
                                        </el-text>
                                    </div>
                                </div>
                            </template>
                            <div v-if="task_ids.length" class="directory-grid" data-grid="media">
                                <NuxtLink v-for="task_name in task_ids" :key="task_name"
                                    :to="entryLink(`/travel-log/task/${task_name}`, task_map[task_name] && get_task_title(task_map[task_name], task_name))" class="card-link">
                                    <el-card shadow="hover" class="task-card">
                                        <div class="task-card-content">
                                            <div class="task-card-title"
                                                :class="{ 'task-card-title-hidden': task_map[task_name]?.hidden }">
                                                <InlineText :text="get_task_title(task_map[task_name], task_name)" :links="false" />
                                            </div>
                                            <el-text v-if="task_map[task_name]?.description" type="info" line-clamp="2">
                                                <InlineText :text="task_map[task_name]?.description ?? ''" />
                                            </el-text>
                                        </div>
                                    </el-card>
                                </NuxtLink>
                            </div>
                        </el-card>
                    </el-col>
                </el-row>
            </div>
        </el-main>
    </el-container>
</template>

<script setup lang="ts">
import { read_page_data } from '~/utils/page';
import { with_consistent_content } from '~/utils/content_snapshot';
import type { TaskPage } from '@inteyvat-wiki/wiki-contracts/task';
import { copy_dialog_text } from '~/utils/dialog_copy';
import { chapter_group_copy_text } from '~/utils/page_copy';

const { t } = useI18n();
const entryLink = useEntryLink();
const id = String(useRoute().params.name);
const { data } = useSearchableContent(() => with_consistent_content(scope => Promise.all([
    read_page_data(id, get_chapter_groups, get_chapter_group, scope).then(({ items }) => items[0]),
    get_tasks(scope),
])));
const chapter_group = computed(() => data.value?.[0]);
const tasks = computed(() => data.value?.[1] ?? []);
const task_map = computed<Record<string, TaskPage>>(() =>
    Object.fromEntries(tasks.value.map(task => [task.id, task])));
const { search, matches } = useDirectoryQuery(useRoute(), useRouter());
const shown_chapters = computed(() => (chapter_group.value?.chapters ?? []).flatMap(chapter => {
    if (matches.value(chapter.name)) return [{ chapter, task_ids: chapter.tasks }];
    const task_ids = chapter.tasks.filter(id => {
        const task = task_map.value[id];
        return matches.value(get_task_title(task, id), task?.description);
    });
    return task_ids.length ? [{ chapter, task_ids }] : [];
}));

const group_icon = computed(() => chapter_group.value?.chapters[0]?.icon || null);

function get_task_title(task: TaskPage | undefined, fallback: string) {
    return task?.name || (task ? $t('travel-log.hidden_task') : fallback);
}

async function copy_all() {
    if (chapter_group.value) await copy_dialog_text(chapter_group_copy_text(chapter_group.value, task_map.value), key => t(key));
}

useEntryTitle(() => chapter_group.value?.name);
</script>

<style scoped>
.chapter-search { margin-top: 20px; }
.basic-info-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
}

.chapter-card-header {
    display: flex;
    align-items: center;
    gap: 12px;
}

.chapter-icon {
    width: 50px;
    height: 50px;
    flex: 0 0 50px;
}

.chapter-card-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
}

.chapter-card-name {
    font-weight: bold;
    font-size: 1.1em;
    line-height: 1.4;
}


.card-link {
    display: block;
    height: 100%;
    color: inherit;
    text-decoration: none;
}

.task-card {
    height: 100%;
}

.task-card-content {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
}

.task-card-title {
    font-weight: bold;
    line-height: 1.4;
}

.task-card-title-hidden {
    color: var(--el-text-color-placeholder);
}
</style>
