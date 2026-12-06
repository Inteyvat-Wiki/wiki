<template>
    <el-container v-if="chapter_groups && tasks && quest_items && npcs">
        <el-main class="directory-surface">
            <div class="directory-toolbar travel-toolbar">
                <title-with-icon :title="$t('menu.travel-log')" />
                <el-segmented v-model="view_mode" :options="view_options" />
            </div>

            <el-tabs v-if="view_mode === 'tasks' || view_mode === 'chapters'" v-model="selected_type">
                <el-tab-pane v-for="type in type_list" :key="type" :name="type"
                    :label="$t(`travel-log.type.${type}`)" />
            </el-tabs>

            <div class="directory-toolbar task-filters">
                <DirectorySearchInput v-model="search_text" :label="$t(view_mode === 'tasks' ? 'travel-log.search_tasks'
                    : view_mode === 'npcs' ? 'travel-log.search_npcs' : 'common.search_by_name')" />
                <el-checkbox v-if="view_mode === 'tasks'" v-model="task_visibility" true-value="visible" false-value="all">
                    {{ $t('travel-log.hide_hidden_tasks') }}
                </el-checkbox>
            </div>
            <template v-if="view_mode === 'chapters'">
                <div v-if="shown_chapter_groups.length > 0" class="directory-grid" data-grid="media">
                    <NuxtLink v-for="group in shown_chapter_groups" :key="group.id" :to="entryLink(`/travel-log/chapter/${group.id}`, group.name)" class="card-link">
                        <el-card shadow="hover" class="chapter-group-card">
                            <div class="chapter-group-content">
                                <div v-if="group.icon" class="chapter-group-icon round_icon_with_bg">
                                    <el-image :src="group.icon" fit="contain" />
                                </div>
                                <div class="chapter-group-text">
                                    <span class="chapter-group-name"><InlineText :text="group.name" :links="false" /></span>
                                    <el-text type="info">
                                        {{ $t('travel-log.chapter_count', { count: group.chapter_count }) }}
                                    </el-text>
                                    <el-text v-if="group.task_count > 0" type="info">
                                        {{ $t('travel-log.task_count', { count: group.task_count }) }}
                                    </el-text>
                                </div>
                            </div>
                        </el-card>
                    </NuxtLink>
                </div>
                <el-empty v-else :description="$t('archive.no_results')" />
            </template>

            <template v-if="view_mode === 'tasks'">
                <PagedDirectoryGrid :items="shown_tasks" layout="media" v-slot="{ item: task }">
                    <NuxtLink :to="entryLink(`/travel-log/task/${task.id}`, get_task_title(task))" class="card-link">
                        <el-card shadow="hover" class="task-card">
                            <div class="task-card-content">
                                <div class="task-card-title" :class="{ 'task-card-title-hidden': task.hidden }">
                                    <InlineText :text="get_task_title(task)" :links="false" />
                                </div>
                                <el-text v-if="task.chapter" type="info"><InlineText :text="task.chapter" :links="false" /></el-text>
                                <el-text v-if="task.description" line-clamp="2">
                                    <InlineText :text="task.description" />
                                </el-text>
                            </div>
                        </el-card>
                    </NuxtLink>
                </PagedDirectoryGrid>
                <el-empty v-if="!shown_tasks.length" :description="$t('archive.no_results')" />
            </template>

            <template v-if="view_mode === 'npcs'">
                <PagedDirectoryGrid :items="shown_npcs" layout="index" v-slot="{ item: npc }">
                    <NuxtLink :to="entryLink(`/travel-log/npc/${npc.id}`, npc.name)" class="card-link">
                        <el-card shadow="hover" class="task-card">
                            <div class="task-card-content">
                                <span class="task-card-title"><InlineText :text="npc.name" :links="false" /></span>
                                <el-text type="info">{{ $t('travel-log.npc_talk_count', { count: npc.talk_count }) }}</el-text>
                            </div>
                        </el-card>
                    </NuxtLink>
                </PagedDirectoryGrid>
                <el-empty v-if="!shown_npcs.length" :description="$t('archive.no_results')" />
            </template>

            <template v-if="view_mode === 'quest_item'">
                <PagedDirectoryGrid :items="shown_quest_items" layout="mini" v-slot="{ item }">
                    <NuxtLink :to="entryLink(`/travel-log/quest-item/${item.id}`, item.name)" class="card-link">
                        <avatar-display-card :title="item.name" :icon="item.icon" :border_star="item.star || undefined" font_size="1.0em" />
                    </NuxtLink>
                </PagedDirectoryGrid>
                <el-empty v-if="!shown_quest_items.length" :description="$t('archive.no_results')" />
            </template>
        </el-main>
    </el-container>
</template>

<script setup lang="ts">
import type { ChapterGroupPages } from '@inteyvat-wiki/wiki-contracts/chapter_group';
import type { TaskPage, TaskPages, TaskType } from '@inteyvat-wiki/wiki-contracts/task';
import type { QuestItemPages } from '@inteyvat-wiki/wiki-contracts/quest_item';
import type { NpcPages } from '@inteyvat-wiki/wiki-contracts/npc';

const entryLink = useEntryLink();
const chapter_groups = ref<ChapterGroupPages>();
const tasks = ref<TaskPages>();
const quest_items = ref<QuestItemPages>();
const npcs = ref<NpcPages>();
type ViewMode = 'chapters' | 'tasks' | 'quest_item' | 'npcs';
const { search: search_text, matches, query_string, update_query } = useDirectoryQuery(useRoute(), useRouter());

const type_list: TaskType[] = [
    'archon_quests',
    'story_quests',
    'hangout_quests',
    'event_quests',
    'world_quests',
    'commission_quests',
];

const views: readonly ViewMode[] = ['chapters', 'tasks', 'quest_item', 'npcs'];
const view_mode = computed<ViewMode>({
    get: () => views.find(view => view === query_string('view')) ?? 'chapters',
    set: view => {
        const uses_type = view === 'tasks' || view === 'chapters';
        void update_query({ view: view === 'chapters' ? undefined : view,
            type: uses_type ? query_string('type') || undefined : undefined, hidden: undefined, search: undefined });
    },
});
const selected_type = computed<TaskType>({
    get: () => type_list.find(type => type === query_string('type')) ?? 'archon_quests',
    set: type => { void update_query({ type: type === 'archon_quests' ? undefined : type }); },
});
const task_visibility = computed({
    get: () => query_string('hidden') === '1' ? 'all' : 'visible',
    set: (value: string) => { void update_query({ hidden: value === 'all' ? '1' : undefined }); },
});

const view_options = computed(() => [
    { label: $t('travel-log.chapters'), value: 'chapters' },
    { label: $t('travel-log.tasks'), value: 'tasks' },
    { label: $t('travel-log.quest_item'), value: 'quest_item' },
    { label: $t('travel-log.npcs'), value: 'npcs' },
]);

const shown_quest_items = computed(() => (quest_items.value || []).filter(page => page.show && matches.value(page.name)));
const shown_npcs = computed(() => (npcs.value || []).filter(page => page.show
    && matches.value(page.name)));

const shown_chapter_groups = computed(() =>
    (chapter_groups.value || []).filter(group => group.show && group.type === selected_type.value && matches.value(group.name)));

const shown_tasks = computed(() => {
    return (tasks.value || []).filter(task => {
        if (!task.show || (task_visibility.value === 'visible' && task.hidden)) return false;
        if (task.type !== selected_type.value) return false;
        return matches.value(get_task_title(task), task.description, task.chapter);
    });
});

function get_task_title(task: TaskPage) {
    return task.name || $t('travel-log.hidden_task');
}

onMounted(async () => {
    [chapter_groups.value, tasks.value, quest_items.value, npcs.value] = await Promise.all([
        get_chapter_groups(),
        get_tasks(),
        get_quest_items(),
        get_npcs(),
    ]);
});
</script>

<style scoped>
.travel-toolbar { justify-content: space-between; }
.travel-toolbar :deep(.el-segmented) { max-width: 100%; overflow-x: auto; }
.task-filters .directory-search-field { flex: 1 1 16rem; }
/* Reserve the item icon's square before lazy images arrive during history restoration. */
:deep([data-grid="mini"] .avatar-cover) { aspect-ratio: 1; }

.card-link {
    display: block;
    height: 100%;
    color: inherit;
    text-decoration: none;
}

.chapter-group-card,
.task-card {
    height: 100%;
}

.chapter-group-content {
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 82px;
}

.chapter-group-icon {
    width: 72px;
    height: 72px;
    flex: 0 0 72px;
}

.chapter-group-text,
.task-card-content {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.task-card-content {
    align-items: flex-start;
}

.chapter-group-text {
    align-items: flex-start;
    text-align: left;
}

.chapter-group-name,
.task-card-title {
    font-weight: bold;
    line-height: 1.4;
}

.task-card-title-hidden {
    color: var(--el-text-color-placeholder);
}

@media (max-width: 767px) {
    .chapter-group-icon {
        width: 58px;
        height: 58px;
        flex-basis: 58px;
    }
}
</style>
