<template>
    <el-container v-if="task" data-page-anchors>
        <el-main>
            <el-page-header @back="navigateTo(localePath('/travel-log'))">
                <template #content>
                    <div class="page-title">
                        <span><InlineText :text="task_title" :source="[task,'name']" /></span>
                        <el-button :icon="ElIconDocumentCopy" size="small" circle class="copy-button"
                            :title="$t('travel-log.copy_task')" :aria-label="$t('travel-log.copy_task')"
                            @click="copy_task_dialogs" />
                    </div>
                </template>
                <template #extra>
                    <div class="page-header-extra">
                        <el-tag v-if="task_list_item">{{ $t(`travel-log.type.${task_list_item.type}`) }}</el-tag>
                        <el-segmented v-model="talk_display_mode" :options="display_mode_options" />
                    </div>
                </template>
            </el-page-header>

            <el-card style="margin-top: 20px;">
                <el-descriptions border :column="1">
                    <el-descriptions-item v-if="task.chapter" :label="$t('travel-log.chapter')">
                        <InlineText :text="task.chapter" :source="[task,'chapter']" />
                    </el-descriptions-item>
                    <el-descriptions-item v-if="task.description" :label="$t('travel-log.description')">
                        <div><InlineText :text="task.description" :source="[task, 'description']" /></div>
                    </el-descriptions-item>
                    <el-descriptions-item v-if="task.unlock_description" :label="$t('travel-log.unlock_description')">
                        <div><InlineText :text="task.unlock_description" :source="[task, 'unlock_description']" /></div>
                    </el-descriptions-item>
                    <el-descriptions-item v-if="task.previous_tasks.length > 0" :label="$t('travel-log.prev_tasks')">
                        <div class="task-links">
                            <NuxtLink v-for="task_name in task.previous_tasks" :key="task_name"
                                :to="entryLink(`/travel-log/task/${task_name}`, task_names[task_name])">
                                {{ task_names[task_name] || task_name }}
                            </NuxtLink>
                        </div>
                    </el-descriptions-item>
                    <el-descriptions-item v-if="task.suggested_tasks.length > 0" :label="$t('travel-log.suggest_tasks')">
                        <div class="task-links">
                            <NuxtLink v-for="task_name in task.suggested_tasks" :key="task_name"
                                :to="entryLink(`/travel-log/task/${task_name}`, task_names[task_name])">
                                {{ task_names[task_name] || task_name }}
                            </NuxtLink>
                        </div>
                    </el-descriptions-item>
                </el-descriptions>
            </el-card>

            <el-row :gutter="20" class="task-workspace">
                <el-col :span="24" :lg="16">
                    <el-card>
                        <template #header>
                            <span style="font-weight: bold;">{{ $t('travel-log.steps') }}</span>
                        </template>
                        <el-collapse v-model="expanded_step_keys" class="task-steps">
                            <el-collapse-item v-for="item in steps" :key="item.key" :name="String(item.key)"
                                :id="`step-${item.key}`" :class="{
                                    'task-step-current': item.key === current_step_key,
                                    'task-step-hidden': item.step.hidden,
                                }">
                                <template #title>
                                    <div class="task-step-title"
                                        :class="{ 'task-step-title-hidden': item.step.hidden }">
                                        <span class="task-step-name"><InlineText :text="get_step_title(item)" :source="[item.step,'description']" /></span>
                                        <el-tag v-if="item.key === current_step_key" type="primary" size="small">
                                            {{ $t('travel-log.current_step') }}
                                        </el-tag>
                                        <div style="padding-right: 10px;">
                                            <el-button :type="get_step_button_type(item.key)"
                                                :icon="get_step_button_icon(item.key)"
                                                :title="get_step_button_title(item.key)"
                                                :aria-label="get_step_button_title(item.key)" size="small" circle plain
                                                class="step-current-button" @mousedown.stop
                                                @click.stop="select_current_step(item.key)" />
                                        </div>
                                    </div>
                                </template>
                                <task-talk v-for="entry in get_narrations(item.key, 'start')" :key="entry.key"
                                    class="step-talks" :talk="entry.narration"
                                    :ref="instance => set_talk_ref(`narration-${entry.key}`, instance)" :data-search-scope="`narration-${entry.key}`"
                                    :condition_values="condition_values" :current_step="item.key" :step_keys="step_keys" />
                                <task-talk v-for="entry in get_bubbles(item.key, 'start')" :key="`bubble-${entry.key}`"
                                    class="step-talks" :talk="entry.bubble"
                                    :ref="instance => set_talk_ref(`bubble-${entry.key}`, instance)" :data-search-scope="`bubble-${entry.key}`"
                                    :condition_values="condition_values" :current_step="item.key" :step_keys="step_keys" />
                                <div v-for="segment in get_step_talk_state(item).segments" :key="segment.selector_key"
                                    class="step-talks">
                                    <talk-flow-selector :talks="task.talks" :segment="segment" class="step-talk-selector"
                                        @select="select_flow_option" />
                                    <task-talk v-if="segment.talk_key !== undefined" :key="segment.talk_key"
                                        :ref="instance => set_talk_ref(`step-${item.key}-${segment.talk_key}`, instance)" :data-search-scope="`step-${item.key}-${segment.talk_key}`"
                                        :talk="task.talks[segment.talk_key]!" :segment="segment"
                                        v-model:input_values="flow_input_values"
                                        :mode="mode_for('step-'+item.key+'-'+segment.talk_key)" :condition_values="condition_values"
                                        :current_step="item.key" :step_keys="step_keys"
                                        @select="select_flow_option" />
                                </div>
                                <task-item-operations :operations="item.step.operations" />
                                <task-talk v-for="entry in get_narrations(item.key, 'finish', 'failed')" :key="entry.key"
                                    class="step-talks" :talk="entry.narration"
                                    :ref="instance => set_talk_ref(`narration-${entry.key}`, instance)" :data-search-scope="`narration-${entry.key}`"
                                    :condition_values="condition_values" :current_step="item.key" :step_keys="step_keys" />
                                <task-talk v-for="entry in get_bubbles(item.key, 'finish', 'failed')" :key="`bubble-${entry.key}`"
                                    class="step-talks" :talk="entry.bubble"
                                    :ref="instance => set_talk_ref(`bubble-${entry.key}`, instance)" :data-search-scope="`bubble-${entry.key}`"
                                    :condition_values="condition_values" :current_step="item.key" :step_keys="step_keys" />
                            </el-collapse-item>
                        </el-collapse>
                    </el-card>
                </el-col>

                <el-col :span="24" :lg="8">
                    <div class="side-panel-sticky">
                        <div class="side-panel">
                            <el-splitter layout="vertical" class="side-panel-splitter">
                                <el-splitter-panel v-if="selectable_conditions.length > 0"
                                    v-model:size="conditions_panel_size" :min="0" collapsible
                                    class="side-panel-section">
                                    <el-card class="side-panel-card">
                                        <template #header>
                                            <span style="font-weight: bold;">{{ $t('travel-log.conditions') }}</span>
                                        </template>
                                        <task-conditions v-model="condition_values"
                                            :conditions="selectable_conditions" />
                                    </el-card>
                                </el-splitter-panel>
                                <el-splitter-panel v-model:size="extra_talks_panel_size" :min="0" collapsible
                                    class="side-panel-section">
                                    <el-card class="side-panel-card">
                                        <template #header>
                                            <div class="extra-header">
                                                <span style="font-weight: bold;">{{ $t('travel-log.optional_dialogs') }}</span>
                                                <el-tag type="info" size="small">{{ visible_extra_talks.length }}</el-tag>
                                            </div>
                                        </template>
                                        <div v-if="visible_extra_talks.length > 0" class="extra-talks">
                                            <task-talk v-for="item in visible_extra_talks" :key="item.key"
                                                :ref="instance => set_talk_ref(`extra-${item.key}`, instance)" :data-search-scope="`extra-${item.key}`"
                                                :talk="item.talk" :extra="true"
                                                :talks="task.talks" :talk_key="item.key"
                                                :controlled_selections="(extras[item.key] || empty_controls).selections" :input_values="(extras[item.key] || empty_controls).inputs"
                                                @select="(k,v)=>update_extra(item.key,{selections:{...extras[item.key]?.selections,[k]:v}})"
                                                @update:input_values="v=>update_extra(item.key,{inputs:v})"
                                                :mode="mode_for('extra-'+item.key)" :condition_values="optional_condition_values"
                                                :current_step="current_step_key" :step_keys="step_keys"
                                                @initial_conditions="set_talk_initial_conditions(`extra-${item.key}`, $event)" />
                                        </div>
                                    </el-card>
                                </el-splitter-panel>
                            </el-splitter>
                        </div>
                    </div>
                </el-col>
            </el-row>
            <el-card v-if="task.operations?.some(operation => operation.type === 'item')" style="margin-top: 20px;">
                <template #header>{{ $t('travel-log.item_operation.rewards') }}</template>
                <task-item-operations :operations="task.operations" />
            </el-card>
        </el-main>
    </el-container>
</template>

<script setup lang="ts">
import { page_inset } from '~/utils/page_scroll';
import { route_session, search_page_key, type Occurrence } from '~/utils/page_search';
import { task_attribution, changed_state, type SearchState, type Controls } from '~/utils/task_search';
import { task_bridge, hit_marks, visible_mark, witness } from '~/utils/task_search_bridge';
import { read_page_data } from '~/utils/page';
import { with_consistent_content } from '~/utils/content_snapshot';
import type { Task, TaskPage, TaskStep, TaskCondition, TaskTalk, TaskNarration, TaskPages } from '@inteyvat-wiki/wiki-contracts/task';
import type { TalkDisplayMode } from '~/types/travel_log';
import { condition_input_key, type TaskConditionValues } from '~/utils/task_condition';
import { get_step_narrations, get_step_bubbles } from '~/utils/task_narration';
import { build_task_flow, type TaskFlow, type TaskFlowSelections,
    type TaskFlowState } from '~/utils/task_flow';
import { Aim, Location, Lock } from '@element-plus/icons-vue';
import TaskTalkComponent from '~/components/TaskTalk.vue';
import { copy_dialog_text } from '~/utils/dialog_copy';

const route = useRoute();
const router = useRouter();
const localePath = useLocalePath();
const entryLink = useEntryLink();
const task = ref<Task>();
const tasks = ref<TaskPages>([]);
const current_step_key = ref(0);
const current_step_fixed = ref(false);
const expanded_step_keys = ref<string[]>([]);
const condition_values = ref<TaskConditionValues>({});
const dialog_initial_conditions = ref<Record<string, TaskCondition[]>>({});
const flow_selections = ref<TaskFlowSelections>({});
const flow_input_values = ref<TaskConditionValues>({});

const extras = ref<Record<string,Controls>>({});
const empty_controls:Controls={selections:{},inputs:{}};
function update_extra(root:number, patch:Partial<Controls>){
    extras.value={...extras.value,[root]:{...(extras.value[root]||empty_controls),...patch}};
}
const search_scope=ref('');
const search_step=ref<number>();
function mode_for(scope:string){return search_scope.value===scope?'both':talk_display_mode.value;}
const talk_display_mode = ref<TalkDisplayMode>('both');
const conditions_panel_size = ref<string | number>('45%');
const extra_talks_panel_size = ref<string | number>('55%');
const talk_display_mode_storage_key = 'travel_log_talk_display_mode_v2';
const talk_refs = new Map<string, InstanceType<typeof TaskTalkComponent>>();

function set_talk_ref(scope: string, instance: unknown) {
    if (instance) talk_refs.set(scope, instance as InstanceType<typeof TaskTalkComponent>);
    else talk_refs.delete(scope);
}

async function copy_task_dialogs() {
    await nextTick();
    const scopes = [
        ...steps.value.flatMap(item => [
            ...get_narrations(item.key, 'start').map(entry => `narration-${entry.key}`),
            ...get_bubbles(item.key, 'start').map(entry => `bubble-${entry.key}`),
            ...get_step_talk_state(item).segments.filter(segment => segment.talk_key !== undefined)
                .map(segment => `step-${item.key}-${segment.talk_key}`),
            ...get_narrations(item.key, 'finish', 'failed').map(entry => `narration-${entry.key}`),
            ...get_bubbles(item.key, 'finish', 'failed').map(entry => `bubble-${entry.key}`),
        ]),
        ...visible_extra_talks.value.map(item => `extra-${item.key}`),
    ];
    const text = scopes.map(scope => talk_refs.get(scope)?.get_dialog_text())
        .filter(Boolean).join('\n\n');
    await copy_dialog_text(text, key => $t(key));
}

const task_names = computed<Record<string, string>>(() =>
    Object.fromEntries(tasks.value.map(item => [
        item.id,
        item.name || $t('travel-log.hidden_task'),
    ])));
const task_list_item = computed<TaskPage | undefined>(() =>
    tasks.value.find(item => item.id === route.params.name));

const display_mode_options = computed(() => [
    { label: $t('travel-log.display_mode.both'), value: 'both' },
    { label: $t('travel-log.display_mode.options'), value: 'options_only' },
    { label: $t('travel-log.display_mode.bubbles'), value: 'bubbles_only' },
]);

const steps = computed(() => {
    if (!task.value) return [];
    return Object.entries(task.value.steps)
        .map(([key, step]) => ({ key: Number(key), step }))
        .sort((left, right) => left.key - right.key);
});
const step_keys = computed(() => steps.value.map(item => item.key));

const selectable_conditions = computed<TaskCondition[]>(() => {
    const result = new Map<string, TaskCondition>();
    for (const narration of Object.values(task.value?.narrations || {})) {
        for (const token of narration.conditions) {
            if (typeof token !== 'string') result.set(JSON.stringify(token), token);
        }
    }
    for (const bubble of Object.values(task.value?.bubbles || {})) {
        if (bubble.action !== 'create' && bubble.action !== 'trigger') continue;
        for (const token of bubble.conditions) {
            if (typeof token !== 'string') result.set(JSON.stringify(token), token);
        }
    }
    for (const talk of Object.values(task.value?.talks || {})) {
        for (const token of talk.conditions) {
            if (typeof token === 'string') continue;
            if (token.type === 'step' && !token.task && token.state !== undefined) continue;
            result.set(JSON.stringify(token), token);
        }
    }
    for (const item of steps.value) {
        for (const token of [...item.step.finish_conditions, ...(item.step.fail_conditions || [])]) {
            if (item.key !== current_step_key.value) continue;
            if (typeof token === 'string' || token.type === 'talk') continue;
            if (token.type === 'step' && !token.task && token.state !== undefined) continue;
            if (step_talk_states.value.get(item.key)?.state.assigned.has(condition_input_key(token))) continue;
            result.set(JSON.stringify(token), token);
        }
        for (const condition of get_step_talk_state(item).initial_conditions) {
            if (condition.type === 'step' && !condition.task && condition.state !== undefined) continue;
            result.set(JSON.stringify(condition), condition);
        }
    }
    for (const scope of active_condition_scopes.value) {
        for (const condition of dialog_initial_conditions.value[scope] || []) {
            if (step_talk_states.value.get(current_step_key.value)?.state.assigned.has(condition_input_key(condition))) continue;
            result.set(JSON.stringify(condition), condition);
        }
    }
    return [...result.values()];
});

function get_narrations(step: number, ...events: TaskNarration['event'][]) {
    return get_step_narrations(task.value?.narrations || {}, step_talk_states.value,
        step_keys.value, condition_values.value, step, events);
}

function get_bubbles(step: number, ...events: TaskNarration['event'][]) {
    return get_step_bubbles(task.value?.bubbles || {}, task.value?.narrations || {}, step_talk_states.value,
        step_keys.value, condition_values.value, step, events);
}

const active_condition_scopes = computed(() => new Set([
    ...visible_extra_talks.value.map(item => `extra-${item.key}`),
]));

function set_talk_initial_conditions(scope: string, conditions: TaskCondition[]) {
    dialog_initial_conditions.value = {
        ...dialog_initial_conditions.value,
        [scope]: conditions,
    };
}

const visible_extra_talks = computed<{ key: number, talk: TaskTalk }[]>(() => {
    if (!task.value) return [];
    const keys = step_talk_states.value.get(current_step_key.value)?.optional_talk_keys || [];
    return keys.map(key => ({ key, talk: task.value!.talks[key]! }));
});

const optional_condition_values = computed(() =>
    step_talk_states.value.get(current_step_key.value)?.state.values || condition_values.value);

const step_talk_states = computed(() => {
    const result = new Map<number, TaskFlow>();
    if (!task.value) return result;
    let state: TaskFlowState = { values: { ...condition_values.value }, assigned: new Set(), completed: new Set() };
    for (const item of steps.value) {
        const flow = build_task_flow({
            task: task.value,
            step: item.step,
            current_step: item.key,
            step_keys: step_keys.value,
            state,
            selections: flow_selections.value,
            input_values: flow_input_values.value,
            include_optional: item.key === current_step_key.value,
        });
        state = flow.state;
        result.set(item.key, flow);
    }

    return result;
});

function get_step_talk_state(item: { key: number, step: TaskStep }) {
    return step_talk_states.value.get(item.key) || { segments: [], initial_conditions: [] };
}

function select_flow_option(key: string, value: unknown) {
    if (typeof value !== 'number') return;
    flow_selections.value = { ...flow_selections.value, [key]: value };
}

function select_current_step(step_key: number) {
    search_step.value=undefined;
    if (step_key !== current_step_key.value) {
        current_step_key.value = step_key;
        current_step_fixed.value = false;
        return;
    }
    current_step_fixed.value = !current_step_fixed.value;
}

function get_step_button_type(step_key: number) {
    if (step_key !== current_step_key.value) return 'default';
    return current_step_fixed.value ? 'warning' : 'primary';
}

function get_step_button_icon(step_key: number) {
    if (step_key !== current_step_key.value) return Aim;
    return current_step_fixed.value ? Lock : Location;
}

function get_step_button_title(step_key: number) {
    if (step_key !== current_step_key.value) return $t('travel-log.set_current_step');
    return current_step_fixed.value
        ? $t('travel-log.unfix_current_step')
        : $t('travel-log.fix_current_step');
}

function update_current_step_from_scroll() {
    if (current_step_fixed.value || search_step.value!==undefined || !task.value) return;
    const inset = page_inset();
    const activation_line = inset + (window.innerHeight - inset) * 0.2;
    let current_key: number | undefined;

    for (const item of steps.value) {
        const el = document.getElementById(`step-${item.key}`);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= activation_line) {
            current_key = item.key;
        } else {
            break;
        }
    }

    if (current_key !== undefined && current_key !== current_step_key.value) {
        current_step_key.value = current_key;
    }
}

function get_step_title(item: { key: number, step: TaskStep }) {
    if (item.step.hidden) return $t('travel-log.hidden_step');
    return item.step.description || `${$t('travel-log.step')} ${item.key}`;
}

const task_title = computed(() => task.value ? task.value.name || $t('travel-log.hidden_task') : '');

function set_initial_step() {
    expanded_step_keys.value = steps.value.map(item => item.key.toString());
    const hash_step = /^#step-(\d+)$/.exec(route.hash);
    const query_step = Number(hash_step?.[1] ?? route.query.step);
    const key = step_keys.value.includes(query_step) ? query_step : step_keys.value[0];
    if (key === undefined) return;

    current_step_key.value = key;
    current_step_fixed.value = false;
}

function capture():SearchState {
    return {values:toRaw(condition_values.value),selections:toRaw(flow_selections.value),inputs:toRaw(flow_input_values.value),
        extras:toRaw(extras.value),step:current_step_key.value};
}
function restore(s:SearchState){
    condition_values.value=s.values;flow_selections.value=s.selections;flow_input_values.value=s.inputs;extras.value=s.extras;
    current_step_key.value=s.step;
}
function open_target(step:number|undefined,scope?:string){
    if(step!==undefined){
        search_step.value=current_step_key.value=step;
        if(!expanded_step_keys.value.includes(String(step))) expanded_step_keys.value=[...expanded_step_keys.value,String(step)];
    }
    if(scope?.startsWith('extra-') && parseFloat(String(extra_talks_panel_size.value))===0){
        conditions_panel_size.value='45%';extra_talks_panel_size.value='55%';
    }
    if(scope)talk_refs.get(scope)?.set_expanded(true);
}
function preferred_mark(marks:HTMLElement[]){
    const current=String(current_step_key.value);
    const local=marks.filter(m=>m.closest('.el-collapse-item')?.id==='step-'+current ||
        m.closest<HTMLElement>('[data-search-scope]')?.dataset.searchScope?.startsWith('extra-'));
    return local.find(m=>search_scope.value && m.closest<HTMLElement>('[data-search-scope]')?.dataset.searchScope===search_scope.value)
        || local[0] || marks[0];
}
async function reveal(hit:Occurrence,signal:AbortSignal){
    const doc=task.value;if(!doc||signal.aborted)return;
    const before=capture(), signature=JSON.stringify(before);
    const oldExpansion=expanded_step_keys.value, oldScope=search_scope.value,oldStep=search_step.value;
    const oldSizes=[conditions_panel_size.value,extra_talks_panel_size.value] as const;
    function checkpoint(scope?:string){
        const oldOpen=scope?talk_refs.get(scope)?.expanded:undefined;
        return ()=>{
            restore(before);expanded_step_keys.value=oldExpansion;search_scope.value=oldScope;search_step.value=oldStep;
            [conditions_panel_size.value,extra_talks_panel_size.value]=oldSizes;
            if(oldOpen!==undefined && scope)talk_refs.get(scope)?.set_expanded(oldOpen);
        };
    }
    const marks=hit_marks(hit),existing=preferred_mark(marks.filter(visible_mark))||preferred_mark(marks);
    if(existing){
        const scope=existing.closest<HTMLElement>('[data-search-scope]')?.dataset.searchScope;
        const step=existing.closest<HTMLElement>('.el-collapse-item[id^="step-"]')?.id.slice(5);
        const rollback=checkpoint(scope);
        open_target(step?Number(step):scope?.startsWith('extra-')?current_step_key.value:undefined,scope);
        await nextTick();
        if(!signal.aborted && existing.isConnected && visible_mark(existing))return [];
        rollback();await nextTick();
        if(signal.aborted)return;
    }
    const plan=await witness(toRaw(doc),hit,JSON.parse(signature) as SearchState,signal);
    if(!plan || signal.aborted || task.value!==doc || signature!==JSON.stringify(capture()))return;
    const rollback=checkpoint(plan.scope);
    const state=changed_state(before,plan.changes);
    search_step.value=plan.step;restore({...state,step:plan.step});search_scope.value=plan.scope||'';
    await nextTick();
    open_target(plan.step,plan.scope);
    await nextTick();
    // A flow witness alone is insufficient: the exact API field and occurrence must render in that pane.
    if(!signal.aborted && hit_marks(hit).some(m=>visible_mark(m) && (!plan.scope ||
        m.closest<HTMLElement>('[data-search-scope]')?.dataset.searchScope===plan.scope)))return plan.changes;
    rollback();
}

function release_search_step(event:Event){
    if(!(event.target instanceof Element) || !event.target.closest('.side-panel,.site-navigation'))search_step.value=undefined;
}
onMounted(() => {
    window.addEventListener('wheel',release_search_step,{passive:true});
    window.addEventListener('touchstart',release_search_step,{passive:true});
    window.addEventListener('scroll', update_current_step_from_scroll, { passive: true });
    const saved_mode = localStorage.getItem(talk_display_mode_storage_key) as TalkDisplayMode | null;
    if (saved_mode === 'both' || saved_mode === 'options_only' || saved_mode === 'bubbles_only') {
        talk_display_mode.value = saved_mode;
    }
    watch(()=>search_page_key(route),async (_key,_old,onCleanup)=>{
        let active=true;
        const session=route_session(router,route);
        const slot=session?task_bridge(session):undefined;
        onCleanup(()=>{active=false;if(slot)slot.value=undefined;});
        search_step.value=undefined;search_scope.value='';
        const id=String(route.params.name);
        const loaded = await with_consistent_content(async scope => {
            const pages = await get_tasks(scope);
            const { items } = await read_page_data(id, async () => pages, get_task, scope);
            return { pages, task: items[0] };
        });
        if(!active)return;
        const initial=!task.value;
        tasks.value=loaded.pages;task.value=loaded.task;
        if(initial)set_initial_step();
        if(slot && loaded.task)slot.value={describe:task_attribution(loaded.task),preferred_mark,reveal};
    },{immediate:true});
});

onBeforeUnmount(() => {
    window.removeEventListener('wheel',release_search_step);
    window.removeEventListener('touchstart',release_search_step);
    window.removeEventListener('scroll', update_current_step_from_scroll);
});

watch([() => route.query.step, () => /^#step-\d+$/.test(route.hash) ? route.hash : ''],
    ([step, hash], [oldStep]) => { if (!route.query.q && (hash || step !== oldStep)) set_initial_step(); });
watch(talk_display_mode, value => localStorage.setItem(talk_display_mode_storage_key, value));

useEntryTitle(() => task_title.value);
</script>

<style scoped>
.page-title {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: bold;
    font-size: 1.2em;
}

.copy-button {
    flex-shrink: 0;
    margin: 0;
}

.page-header-extra {
    display: flex;
    align-items: center;
    gap: 10px;
}

.task-links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
}

.task-links a {
    color: var(--el-color-primary);
    text-decoration: none;
}

.task-workspace {
    width: 100%;
    row-gap: 20px;
    margin-top: 20px;
}

.task-steps {
    border-top: 0;
    border-bottom: 0;
}

.task-step-title {
    display: flex;
    align-items: baseline;
    gap: 10px;
    width: 100%;
    padding-right: 8px;
    color: var(--el-text-color-primary);
}

.task-step-name {
    min-width: 0;
    flex: 1 1 auto;
    overflow-wrap: anywhere;
}

.step-current-button {
    flex: 0 0 auto;
    margin-left: auto;
}

.task-step-title-hidden {
    color: var(--el-text-color-placeholder);
}

.step-talks,
.extra-talks {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.step-talks {
    margin-top: 12px;
}

.step-talk-selector {
    margin-bottom: 12px;
}

.extra-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
}

.side-panel {
    box-sizing: border-box;
    width: 100%;
    height: calc(100dvh - var(--page-inset) - 16px);
    max-height: calc(100dvh - var(--page-inset) - 16px);
    overflow: hidden;
    padding-right: 4px;
}

.side-panel-splitter {
    width: 100%;
    height: 100%;
    min-height: 0;
}

.side-panel-section {
    box-sizing: border-box;
    min-height: 0;
    overflow: hidden !important;
}

.side-panel-card {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    min-height: 0;
}

.side-panel-card :deep(.el-card__body) {
    box-sizing: border-box;
    flex: 1;
    min-height: 0;
    min-width: 0;
    overflow-x: hidden;
    overflow-y: auto;
}

.side-panel-sticky { position: sticky; top: var(--page-inset); }

:deep(.el-collapse-item__content) {
    padding-bottom: 20px;
}

@media (max-width: 1199px) {
    .side-panel-sticky { position: static; }
    .side-panel {
        height: auto;
        max-height: none;
        overflow: visible;
        padding-right: 0;
    }

    .side-panel-splitter {
        height: min(600px, 70vh);
        min-height: 360px;
    }
}
</style>
