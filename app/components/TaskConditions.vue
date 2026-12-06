<template>
    <div class="task-conditions">
        <div v-for="group in groups" :key="group.id" class="task-condition" :title="availability?.[group.id]?.title">
            <NuxtLink v-if="is_step_condition(group.sample) && (group.sample.task || missing_step_state(group.sample))"
                :to="get_step_path(group.sample)" class="condition-title step-link">
                <inline-text :text="group.sample.title" :source="[group.sample, 'title']" />
                <el-text type="info"><inline-text :text="group.sample.subtitle" :source="[group.sample, 'subtitle']" /></el-text>
            </NuxtLink>
            <div v-else class="condition-title">
                <inline-text :text="group.sample.title" :source="[group.sample, 'title']" />
                <el-text type="info"><inline-text :text="group.sample.subtitle" :source="[group.sample, 'subtitle']" /></el-text>
            </div>

            <el-text v-if="missing_step_state(group.sample)" type="info">{{ $t('task_condition.incomplete_step') }}</el-text>
            <el-radio-group :model-value="displayValues?.[group.id] ?? model[group.id] ?? ''" :disabled="availability?.[group.id]?.disabled" @update:model-value="set_condition(group.id, $event)" size="small">
                <el-radio-button v-if="allowUnknown || missing_step_state(group.sample)" value="">{{ $t('map.unspecified') }}</el-radio-button>
                <template v-if="is_step_condition(group.sample) && !missing_step_state(group.sample)">
                    <el-radio-button v-for="state in state_options" :key="state" :value="state">
                        {{ $t(`travel-log.state.${state}`) }}
                    </el-radio-button>
                </template>
                <template v-else-if="group.sample.type === 'number'">
                    <el-radio-button v-for="interval in group.intervals" :key="interval.sample"
                        :value="interval.sample">
                        {{ format_interval(interval) }}
                    </el-radio-button>
                </template>
                <template v-else>
                    <el-radio-button :value="true">{{ $t('travel-log.yes') }}</el-radio-button>
                    <el-radio-button :value="false">{{ $t('travel-log.no') }}</el-radio-button>
                </template>
            </el-radio-group>
            <slot name="note" :id="group.id" />
        </div>
    </div>
</template>

<script setup lang="ts">
import type {
    TaskCondition,
    TaskState,
    TaskStepCondition,
} from '@inteyvat-wiki/wiki-contracts/task';
import {
    is_number_condition,
    is_step_condition,
    missing_step_state, condition_input_key,
    create_number_intervals,
    format_number_interval,
    type TaskConditionValues,
    type TaskNumberInterval,
} from '~/utils/task_condition';

const props = defineProps<{
    conditions: TaskCondition[],
    initialize?: boolean,
    allowUnknown?: boolean,
    availability?: Record<string, { disabled?: boolean; title: string }>,
    displayValues?: TaskConditionValues,
}>();
const model = defineModel<TaskConditionValues>({ required: true });
const localePath = useLocalePath();
const state_options: TaskState[] = ['unstarted', 'ongoing', 'finished', 'failed'];

const route = useRoute();

const groups = computed(() => {
    const result = new Map<string, {
        id: string,
        sample: TaskCondition,
        conditions: TaskCondition[],
        intervals: TaskNumberInterval[],
    }>();
    for (const condition of props.conditions) {
        const id = condition_input_key(condition);
        let group = result.get(id);
        if (!group) {
            group = { id, sample: condition, conditions: [], intervals: [] };
            result.set(id, group);
        }
        group.conditions.push(condition);
    }
    for (const group of result.values()) {
        if (is_number_condition(group.sample)) {
            group.intervals = create_number_intervals(group.conditions.filter(is_number_condition));
        }
    }
    return [...result.values()];
});

watch(groups, current_groups => {
    if (props.initialize === false) return;
    const values = { ...model.value };
    for (const group of current_groups) {
        if (values[group.id] !== undefined || missing_step_state(group.sample)) continue;
        if (is_step_condition(group.sample)) {
            values[group.id] = 'finished';
        } else if (is_number_condition(group.sample)) {
            values[group.id] = group.intervals.find(interval => interval.sample === 0)?.sample
                ?? group.intervals[0]?.sample;
        } else {
            values[group.id] = false;
        }
    }

    const current_keys = Object.keys(model.value);
    const next_keys = Object.keys(values);
    if (current_keys.length === next_keys.length
        && current_keys.every(key => model.value[key] === values[key])) return;
    model.value = values;
}, { immediate: true });

function set_condition(id: string, value: string | number | boolean | undefined) {
    const next = { ...model.value };
    if (value === '' || value === undefined) delete next[id];
    else if (typeof value !== 'string' || state_options.includes(value as TaskState)) next[id] = value as TaskState | number | boolean;
    model.value = next;
}

function format_interval(interval: TaskNumberInterval) {
    return format_number_interval(interval, $t('travel-log.other'));
}

function get_step_path(condition: TaskStepCondition) {
    return condition.task ? localePath(`/travel-log/task/${condition.task}?step=${condition.step}#step-${condition.step}`)
        : { path: route.path, query: { ...route.query, step: String(condition.step) }, hash: '#step-' + condition.step };
}
</script>

<style scoped>
.task-conditions,
.task-condition,
.condition-title {
    display: flex;
    flex-direction: column;
}

.task-conditions {
    gap: 12px;
}

.task-condition {
    gap: 8px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--el-border-color-lighter);
}

.task-condition:last-child {
    padding-bottom: 0;
    border-bottom: none;
}

.condition-title {
    align-items: baseline;
    flex-direction: row;
    flex-wrap: wrap;
    gap: 2px 8px;
    min-width: 0;
}

.condition-title > span,
.condition-title :deep(.el-text) {
    min-width: 0;
    overflow-wrap: anywhere;
}

.step-link {
    color: var(--el-color-primary);
    text-decoration: none;
}

.task-condition :deep(.el-radio-group) {
    display: flex;
    flex-wrap: wrap;
}
</style>
