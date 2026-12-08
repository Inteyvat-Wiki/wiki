<template>
    <el-page-header class="entry-page-header" @back="navigateTo(localePath(back))">
        <template #content>
            <slot name="content">
                <InlineText v-if="title" :text="title" :source="source" />
            </slot>
        </template>
        <template #extra>
            <div class="entry-page-header-extra">
                <template v-if="groupNav && basePath">
                    <el-button :disabled="groupNav.isGroup" @click="goGroup">{{ $t('common.view_collection') }}</el-button>
                    <el-dropdown trigger="click" @command="goMember">
                        <el-button>
                            {{ $t('common.select_item') }}
                            <el-icon class="el-icon--right"><ArrowDown /></el-icon>
                        </el-button>
                        <template #dropdown>
                            <el-dropdown-menu>
                                <el-dropdown-item v-for="member in groupNav.members" :key="member.id" :command="member.id"
                                    :disabled="!groupNav.isGroup && member.id === groupNav.currentId">
                                    <InlineText :text="member.name" :links="false" />
                                </el-dropdown-item>
                            </el-dropdown-menu>
                        </template>
                    </el-dropdown>
                </template>
                <slot name="extra" />
                <el-button v-if="onCopy" :icon="ElIconDocumentCopy" @click="onCopy">{{ $t('archive.copy_all') }}</el-button>
            </div>
        </template>
    </el-page-header>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import { ArrowDown } from '@element-plus/icons-vue';
import type { GroupedNavigation } from '~/utils/page';
import { grouped_target_route } from '~/utils/grouped_navigation';

const props = defineProps<{
    back: RouteLocationRaw;
    title?: string;
    source?: readonly [object, string | number];
    onCopy?: () => void | Promise<void>;
    groupNav?: GroupedNavigation;
    basePath?: string;
}>();

const route = useRoute();
const localePath = useLocalePath();

function goGroup() {
    if (!props.groupNav || !props.basePath || props.groupNav.isGroup) return;
    const to = grouped_target_route(props.basePath, props.groupNav.group.id, true,
        { id: props.groupNav.currentId, isGroup: props.groupNav.isGroup }, route);
    void navigateTo(localePath(to));
}

function goMember(id: string | number | object) {
    if (!props.groupNav || !props.basePath || typeof id !== 'string') return;
    if (!props.groupNav.isGroup && id === props.groupNav.currentId) return;
    const to = grouped_target_route(props.basePath, id, false,
        { id: props.groupNav.currentId, isGroup: props.groupNav.isGroup }, route);
    void navigateTo(localePath(to));
}
</script>

<style scoped>
.entry-page-header { margin-bottom: 20px; }
.entry-page-header :deep(.el-page-header__header) { flex-wrap: wrap; gap: 8px; }
.entry-page-header :deep(.el-page-header__left) { min-width: 0; max-width: 100%; }
.entry-page-header :deep(.el-page-header__content) { min-width: 0; overflow-wrap: anywhere; }
.entry-page-header-extra { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
</style>
