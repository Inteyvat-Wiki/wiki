<template>
    <section class="task-talk">
        <header class="talk-header">
            <button type="button" class="talk-title" :aria-expanded="expanded" :aria-controls="body_id" @click="expanded = !expanded">
                <el-icon class="talk-arrow" aria-hidden="true"><ElIconArrowRight /></el-icon>
                <span v-if="is_subtitle" class="narration-title">
                    <el-tag type="success" effect="plain">{{ $t(is_bubble ? 'travel-log.speech_bubble' : 'travel-log.narration') }}</el-tag>
                    <el-text type="info" size="small">{{ narration_context }}</el-text>
                </span>
                <span v-else class="talk-title-text">
                    <template v-if="'objects' in talk && talk.objects.length"><template v-for="(name,index) in talk.objects" :key="index">
                        <template v-if="index"> / </template><InlineText :text="name" :source="[talk.objects,index]" />
                    </template></template>
                    <template v-else>{{ $t('travel-log.dialog') }}</template>
                </span>
            </button>
            <el-popover v-if="trigger_points.length" trigger="click" placement="bottom-end"
                role="dialog" :aria-label="$t('travel-log.trigger_locations')"
                width="min(24rem, calc(100vw - 32px))" :persistent="false">
                <template #reference>
                    <el-button size="small" plain>{{ $t('travel-log.trigger_locations') }} ({{ trigger_points.length }})</el-button>
                </template>
                <ol class="trigger-points" :aria-label="$t('travel-log.trigger_locations')">
                    <li v-for="(point, index) in trigger_points" :key="index">
                        {{ $t('travel-log.trigger_scene_position', { scene: point.scene_id, position: point.position.join(', ') }) }}
                        <InlineText v-if="point.map_link" :text="point.map_link" :source="[point, 'map_link']" />
                    </li>
                </ol>
            </el-popover>
            <el-button :icon="ElIconDocumentCopy" size="small" circle class="copy-button"
                :title="$t('travel-log.copy_dialog')" :aria-label="$t('travel-log.copy_dialog')" @click="copy_dialog" />
        </header>
        <el-collapse-transition>
            <div v-show="expanded" :id="body_id" class="talk-body">
                <talk-dialogs ref="dialogs" :talk="dialog_talk" :mode="mode" :condition_values="condition_values"
                    :talks="talks" :talk_key="talk_key"
                    :current_step="current_step" :step_keys="step_keys"
                    :segment="dialog_segment" :input_values="input_values" :controlled_selections="controlled_selections"
                    :hide_initial_choice="segment?.selector_type === 'successor' && segment.candidate_keys.length > 1"
                    @initial_conditions="$emit('initial_conditions', $event)"
                    @select="(key, value) => $emit('select', key, value)"
                    @update:input_values="$emit('update:input_values', $event)" />
            </div>
        </el-collapse-transition>
    </section>
</template>

<script setup lang="ts">
import type { TalkDisplayMode, TaskBubbleSubtitle } from '~/types/travel_log';
import type { TaskTalk, TaskNarration } from '@inteyvat-wiki/wiki-contracts/task';
import type { TaskConditionValues } from '~/utils/task_condition';
import { copy_dialog_text } from '~/utils/dialog_copy';
import TalkDialogs from '~/components/TalkDialogs.vue';
import type { TaskFlowSegment } from '~/utils/task_flow';

const props = defineProps<{
    talk: TaskTalk | TaskNarration | TaskBubbleSubtitle,
    talks?: Record<number, TaskTalk>,
    talk_key?: number,
    extra?: boolean,
    mode?: TalkDisplayMode,
    condition_values: TaskConditionValues,
    current_step: number,
    step_keys: number[],
    segment?: TaskFlowSegment,
    controlled_selections?: import('~/utils/task_flow').TaskFlowSelections,
    input_values?: TaskConditionValues,
}>();
defineEmits<{
    initial_conditions: [conditions: import('@inteyvat-wiki/wiki-contracts/task').TaskCondition[]],
    select: [key: string, value: number],
    'update:input_values': [value: TaskConditionValues],
}>();

const expanded = ref(!props.extra);
const body_id = useId();
const trigger_points = computed(() => 'trigger_points' in props.talk ? props.talk.trigger_points : []);
const dialogs = ref<InstanceType<typeof TalkDialogs>>();
const is_bubble = computed(() => 'type' in props.talk && props.talk.type === 'speech_bubble');
const is_subtitle = computed(() => 'type' in props.talk);

const narration_context = computed(() => {
    if (!('event' in props.talk)) return '';
    const event = $t(`travel-log.narration_event.${props.talk.event}`);
    if ('delay_unknown' in props.talk && props.talk.delay_unknown) return `${event} · ${$t('travel-log.narration_delay_unknown')}`;
    return props.talk.delay ? `${event} · ${$t('travel-log.narration_delay', { seconds: props.talk.delay })}` : event;
});
const dialog_talk = computed<TaskTalk>(() => 'objects' in props.talk ? props.talk : {
    priority: 0, begin_way: null, next_talks: [], trigger_ids: [], conditions: [],
    objects: [], trigger_points: [], dialogs: props.talk.dialogs,
});
const dialog_segment = computed<TaskFlowSegment | undefined>(() => {
    if (!('type' in props.talk)) return props.segment;
    return {
        selector_key: body_id, selector_type: 'successor', candidate_keys: [],
        items: Object.entries(props.talk.dialogs).map(([key, dialog]) => ({ kind: 'dialog', key: Number(key), dialog })),
    };
});

function get_dialog_text() {
    return dialogs.value?.get_dialog_text() || '';
}

async function copy_dialog() {
    await copy_dialog_text(get_dialog_text(), key => $t(key));
}

defineExpose({ get_dialog_text, expanded, set_expanded(value:boolean){ expanded.value=value; } });
</script>

<style scoped>
.talk-header, .talk-title {
    display: flex;
    align-items: center;
    gap: 8px;
}

.talk-title {
    flex: 1;
    min-width: 0;
    min-height: 42px;
    padding: 6px 0;
    background: none;
    border: 0;
    color: inherit;
    cursor: pointer;
    text-align: start;
    font: inherit;
    font-size: var(--el-font-size-medium);
    line-height: 1.5;
    font-weight: bold;
}

.talk-arrow { flex-shrink: 0; transition: transform var(--el-transition-duration); }
.talk-title[aria-expanded="true"] .talk-arrow { transform: rotate(90deg); }

.talk-title-text {
    min-width: 0;
    overflow-wrap: anywhere;
}

.narration-title {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.copy-button {
    flex-shrink: 0;
    margin: 0;
}

.task-talk {
    padding: 14px;
    border: 1px solid var(--el-border-color-light);
    border-radius: 4px;
}

.talk-body {
    padding-top: 12px;
}

.trigger-points {
    margin: 0;
    padding-inline-start: 2em;
    max-height: min(50vh, 24rem);
    overflow: auto;
    overflow-wrap: anywhere;
}
.trigger-points li + li { margin-top: 6px; }
</style>
