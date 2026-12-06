import assert from 'node:assert/strict';
import fs from 'node:fs';
import { quest_fixture } from './quest_search_fixture.mjs';
import { find_task_hit, task_attribution, changed_state, type SearchState } from '../app/utils/task_search';
import type { Task } from '@inteyvat-wiki/wiki-contracts/task';
const task=quest_fixture() as Task;
const base:SearchState={step:1,values:{outcome:false,rank:0,elsewhere:'finished'},inputs:{},selections:{},extras:{}};
const find=(path:string[])=>find_task_hit(task,path,base);
const branch=find(['talks','1','dialogs','5','content']);
assert.equal(branch?.scope,'step-1-1');assert.equal(branch.changes.length,1);
const fork=changed_state(base,branch.changes);
assert.equal(find_task_hit(task,['talks','1','dialogs','5','content'],fork)?.changes.length,0);
assert.equal(find(['talks','2','dialogs','1','content'])?.scope,'extra-2');
assert.equal(find(['narrations','failure','dialogs','1','content'])?.changes[0]?.value,true);
assert.equal(find(['narrations','gated','dialogs','1','content'])?.changes.length,2);
assert.equal(find(['bubbles','camp','dialog','content'])?.scope,'bubble-camp');
const gated=structuredClone(task);
const first=gated.talks[1]!.dialogs[1]!;
first.operations=[{type:'variable',action:'input',id:'pick'}];
first.next_dialogs[1]!.conditions=[{type:'number',comparison:'greater',value:8,id:'pick',title:'Input',subtitle:''}];
const input=find_task_hit(gated,['talks','1','dialogs','5','content'],base);
assert.ok(input?.changes.some(c=>c.lane==='inputs'&&c.key==='pick'&&Number(c.value)>8));
assert.ok(input.changes.some(c=>c.lane==='selections'));
const unreachable=structuredClone(gated);
unreachable.talks[1]!.dialogs[1]!.operations=[{type:'variable',action:'set',id:'pick',value:0}];
assert.equal(find_task_hit(unreachable,['talks','1','dialogs','5','content'],base),undefined);
const duplicate=structuredClone(task);
duplicate.steps[2]=structuredClone(duplicate.steps[1]!);
assert.equal(task_attribution(duplicate)(['talks','1','dialogs','1','content']).group,'unknown');
assert.equal(find(['narrations','dead','dialogs','1','content']),undefined);
assert.deepEqual(base.selections,{});assert.equal(base.values.outcome,false);
const classify=task_attribution(task);assert.equal(classify(['talks','2','dialogs','1','content']).group,'unknown');
assert.equal(classify(['talks','1','dialogs','3','content']).kind,'choice');
const real='data/zh_hans/task/items/an_ark_that_used_to_be_a_soul.json';
if(fs.existsSync(real)){
    const t:Task=JSON.parse(fs.readFileSync(real,'utf8')), describe=task_attribution(t);
    let count=0;for(const [key,talk] of Object.entries(t.talks))for(const line of Object.keys(talk.dialogs)){
        assert.ok(describe(['talks',key,'dialogs',line,'content']).group);count++;
    }
    const alternate=find_task_hit(t,['talks','1','dialogs','5','content'],base);
    const attribution = describe(['talks','1','dialogs','5','content']);
    assert.equal(attribution.group,'unknown');
    assert.ok(attribution.candidates.includes(7) && attribution.candidates.length > 1);
    assert.equal(alternate?.scope,'extra-1');assert.equal(alternate.step,7);assert.ok(alternate.changes.some(c=>c.lane==='selections'));
    assert.ok(alternate.changes.every(c=>c.lane==='selections')); // step 7 needs no assumed quest state
    const id=Object.keys(t.narrations).find(k=>t.narrations[k]!.event==='start')!;
    const found=find_task_hit(t,['narrations',id,'dialogs',Object.keys(t.narrations[id]!.dialogs)[0]!,'content'],base);
    assert.equal(found?.step,t.narrations[id]!.step);
    console.log(t.name+': '+Object.keys(t.steps).length+' steps, '+count+' dialogue nodes, real narration replay passed.');
}
console.log('Quest witnesses: choices, optional pane, failed outcome, numeric/external gates, bubble and parent cycle passed.');
