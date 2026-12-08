<template>
    <el-container v-if="npc">
        <el-main>
            <EntryPageHeader :back="{ path: '/travel-log', query: { view: 'npcs' } }" :title="npc.name" :source="[npc,'name']" :on-copy="copy_all">
                <template #extra>
                    <el-button @click="dialogue_workspace?.restart()">{{ $t('travel-log.npc_restart') }}</el-button>
                </template>
            </EntryPageHeader>
            <el-card class="npc-info">
                <el-descriptions :column="1" border>
                    <el-descriptions-item :label="$t('travel-log.npc_name')"><InlineText :text="npc.name" :source="[npc,'name']" /></el-descriptions-item>
                    <el-descriptions-item v-if="npc.title" :label="$t('travel-log.npc_title')">
                        <InlineText :text="npc.title" :source="[npc, 'title']" />
                    </el-descriptions-item>
                    <el-descriptions-item v-if="birth_links.length" :label="$t('travel-log.birth_points')">
                        <MapPointLinks :links="birth_links" />
                    </el-descriptions-item>
                </el-descriptions>
            </el-card>
            <el-text class="npc-description" type="info">{{ $t('travel-log.npc_description') }}</el-text>
            <npc-dialogue-workspace ref="dialogue_workspace" :npc="npc" :identity="id" show-related-task class="npc-workspace" />
        </el-main>
    </el-container>
</template>

<script setup lang="ts">
import { copy_dialog_text } from '~/utils/dialog_copy';
import { npc_copy_text } from '~/utils/page_copy';

const { t } = useI18n();
const route = useRoute();
const id = String(route.params.name);
const { data: npc } = useSearchableContent(() => get_npc(id));
const birth_links = computed(() => npc.value?.birth_points.flatMap(point => point.map_link ? [point.map_link] : []) ?? []);
const dialogue_workspace = ref<{ restart: () => void }>();

async function copy_all() {
    if (npc.value) await copy_dialog_text(npc_copy_text(npc.value), key => t(key));
}

useEntryTitle(() => npc.value?.name);
</script>

<style scoped>
.npc-info {
    margin-top: 20px;
}

.npc-description {
    display: block;
    margin: 20px 0;
}
.npc-workspace {
    margin-top: 20px;
}
</style>
