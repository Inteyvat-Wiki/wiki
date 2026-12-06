<template>
    <template v-for="part in segments" :key="part.selector_key">
        <talk-flow-selector v-if="!segment && talks" :talks="talks" :segment="part" @select="select" />
        <dialog-path :ref="instance => set_path(part.selector_key, instance)" :items="part.items"
            :mode="mode" :input_values="active_input_values"
            :hide_initial_choice="hide_initial_choice || !segment && part.selector_type === 'successor' && part.candidate_keys.length > 1"
            @select="select" @update:input_values="update_input_values" />
    </template>
</template>

<script setup lang="ts">
import type { TalkDisplayMode } from '~/types/travel_log';
import type { TaskCondition, TaskTalk } from '@inteyvat-wiki/wiki-contracts/task';
import type { TaskConditionValues } from '~/utils/task_condition';
import { build_task_flow, type TaskFlowSegment, type TaskFlowSelections } from '~/utils/task_flow';
import DialogPath from '~/components/DialogPath.vue';
import TalkFlowSelector from '~/components/TalkFlowSelector.vue';

const props = defineProps<{
    talk: TaskTalk,
    talks?: Record<number, TaskTalk>,
    talk_key?: number,
    mode?: TalkDisplayMode,
    condition_values: TaskConditionValues,
    current_step: number,
    step_keys: number[],
    segment?: TaskFlowSegment,
    input_values?: TaskConditionValues,
    controlled_selections?: TaskFlowSelections,
    hide_initial_choice?: boolean,
}>();
const emit = defineEmits<{
    initial_conditions: [conditions: TaskCondition[]],
    select: [key: string, value: number],
    'update:input_values': [value: TaskConditionValues],
}>();
const selections = ref<TaskFlowSelections>({});
const local_input_values = ref<TaskConditionValues>({});
const active_input_values = computed(() => props.input_values ?? local_input_values.value);
const local_flow = computed(() => build_task_flow({
    task: { talks: props.talks ?? { 1: props.talk } },
    initial_talk: props.talk_key ?? 1,
    follow_successors: props.talks !== undefined,
    current_step: props.current_step,
    step_keys: props.step_keys,
    state: { values: { ...props.condition_values }, assigned: new Set(), completed: new Set() },
    selections: props.controlled_selections ?? selections.value,
    input_values: active_input_values.value,
}));
const segments = computed(() => props.segment ? [props.segment] : local_flow.value.segments);
watch(() => props.segment ? [] : local_flow.value.initial_conditions,
    conditions => { if (!props.segment) emit('initial_conditions', conditions); }, { immediate: true });

function select(key: string, value: number) {
    if (props.segment || props.controlled_selections) emit('select', key, value);
    else selections.value = { ...selections.value, [key]: value };
}

function update_input_values(value: TaskConditionValues) {
    if (props.segment || props.input_values) emit('update:input_values', value);
    else local_input_values.value = value;
}

const paths = new Map<string, () => string>();
function set_path(key: string, instance: unknown) {
    if (instance && typeof instance === 'object' && 'get_dialog_text' in instance && typeof instance.get_dialog_text === 'function') {
        const path = instance as InstanceType<typeof DialogPath>;
        paths.set(key, () => path.get_dialog_text());
    } else paths.delete(key);
}
function get_dialog_text() {
    return segments.value.map(part => paths.get(part.selector_key)?.() || '').filter(Boolean).join('\n');
}
defineExpose({ get_dialog_text });
</script>
