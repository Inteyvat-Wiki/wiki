import assert from 'node:assert/strict';
import { build_task_flow } from '../app/utils/task_flow';
import type { TaskTalk, TaskStep } from '@inteyvat-wiki/wiki-contracts/task';

const talk = (text: string, next_talks: number[] = [], extra: Partial<TaskTalk> = {}): TaskTalk => ({
    priority: 0, begin_way: 'auto', trigger_ids: [], trigger_points: [], objects: [], conditions: [], next_talks,
    dialogs: {1: {role: 'npc', content: text, next_dialogs: []}}, ...extra,
});
const talks = {
    1: talk('Opening', [2]), 2: talk('Required', [3]), 3: talk('Closing', [4]), 4: talk('Goodbye', [2]),
    5: talk('Unrelated entrance'),
};
const step: TaskStep = {hidden: false, description: '', talks: [1, 2], finish_conditions: [{type: 'talk', talk: 2}], fail_conditions: []};
const options = {task: {talks}, step, current_step: 1, step_keys: [1], selections: {}, input_values: {},
    state: {values: {}, assigned: new Set<string>(), completed: new Set<number>()}};
const result = build_task_flow(options);
assert.deepEqual(result.segments.map(segment => segment.talk_key), [1, 2, 3, 4]);
assert.equal(result.outcome, 'finished');
assert.equal(options.state.completed.size, 0, 'input state must remain unchanged');
assert.equal(build_task_flow({...options, state: {...options.state, completed: new Set([2])}}).segments.length, 0,
    'do not restart a step that was already completed before browsing');
const failed = build_task_flow({...options, step: {...step, fail_conditions: [{type: 'talk', talk: 2}]}});
assert.deepEqual(failed.segments.map(segment => segment.talk_key), [1, 2]);

const optional = {1: talk('Do you have a moment?', [2, 3]), 2: talk('Accept challenge'), 3: talk('Something else'),
    4: talk('Unrelated')};
const browse = {...options, task: {talks: optional}, step: undefined, initial_talk: 1, follow_successors: true};
const first = build_task_flow(browse);
assert.deepEqual(first.segments.map(segment => segment.talk_key), [1, 2]);
assert.deepEqual(first.segments[1]!.candidate_keys, [2, 3]);
const alternate = build_task_flow({...browse, selections: {[first.segments[1]!.selector_key]: 3}});
assert.deepEqual(alternate.segments.map(segment => segment.talk_key), [1, 3]);
assert.deepEqual(alternate.segments.flatMap(segment => segment.items).filter(item => item.kind === 'dialog')
    .map(item => item.dialog.content), ['Do you have a moment?', 'Something else']);
assert.deepEqual(build_task_flow({...browse, follow_successors: false}).segments.map(segment => segment.talk_key), [1]);
console.log('Task successors: closing chains, completed/failed boundaries, cycles and optional menu selections passed.');
