import type { Task, TaskCondition, TaskStep } from '@inteyvat-wiki/wiki-contracts/task';
import { build_task_flow, get_linked_talks, type TaskFlow, type TaskFlowState, type TaskFlowSelections } from './task_flow';
import { condition_input_key, create_number_intervals, evaluate_task_conditions, missing_step_state, type TaskConditionValues } from './task_condition';
import { get_step_bubbles, get_step_narrations } from './task_narration';

type Path = readonly (string | number)[];
export function task_attribution(task: Task) {
    const steps = Object.keys(task.steps).map(Number).sort((a,b)=>a-b);
    const owners = new Map<number,number[]>();
    for (const step of steps) {
        const row = task.steps[step]!;
        const ends = [...row.talks, ...[...row.finish_conditions,...(row.fail_conditions || [])]
            .flatMap(c=>typeof c !== 'string' && c.type === 'talk' ? [c.talk] : [])];
        for (const talk of get_linked_talks(task, ends)) {
            const list=owners.get(talk) || []; list.push(step); owners.set(talk,list);
        }
    }
    // Optional talks need not be listed in step.talks. A local step guard can still
    // rule out steps. Leave external operands unknown; do not infer a player's state.
    for(const [id,talk] of Object.entries(task.talks)){
        const local=talk.conditions.some(c=>typeof c!=='string' && c.type==='step' && !c.task);
        if(!local)continue;
        const key=Number(id), candidates=owners.get(key) || steps;
        owners.set(key,candidates.filter(step=>evaluate_task_conditions(talk.conditions,step,steps,{})!==false));
    }
    return (path:Path) => {
        const [area,id,part,line]=path;
        const talk=area==='talks' ? task.talks[String(id)] : undefined;
        const sub=area==='narrations' ? task.narrations?.[String(id)] : area==='bubbles' ? task.bubbles?.[String(id)] : undefined;
        const dialog=part==='dialogs' ? (talk || (sub && 'dialogs' in sub ? sub : undefined))?.dialogs[String(line)]
            : sub && 'dialog' in sub && part==='dialog' ? sub.dialog : undefined;
        const candidates=area==='steps' ? [Number(id)] : sub ? [sub.step] : talk ? owners.get(Number(id)) || [] : [];
        const step=candidates.length===1 ? candidates[0] : undefined;
        return {group:step!==undefined ? 'step' : ['steps','talks','narrations','bubbles'].includes(String(area)) ? 'unknown' : 'overview',
            step, candidates, speaker:dialog?.speaker, title:step===undefined ? undefined : task.steps[step]?.description,
            kind:sub ? area==='bubbles' ? 'bubble' : 'narration' : dialog?.role==='select' ? 'choice' : talk ? 'dialog' : undefined,
            event:sub?.event};
    };
}
export type TaskHitInfo=ReturnType<ReturnType<typeof task_attribution>>;
export type Controls={ selections:TaskFlowSelections; inputs:TaskConditionValues };
export type SearchState=Controls & {values:TaskConditionValues; extras:Record<string,Controls>; step:number};
export type Change={ lane:'values'|'inputs'|'selections'; key:string; value:NonNullable<TaskConditionValues[string]>; label:string; root?:number };
export type RevealPlan={step:number; scope?:string; changes:Change[]};

export function changed_state(base:SearchState, changes:Change[]):SearchState {
    const state={...base,values:{...base.values},inputs:{...base.inputs},selections:{...base.selections},extras:{...base.extras}};
    for(const c of changes){
        let controls:Controls=state;
        if(c.root!==undefined){
            const old=state.extras[c.root];
            controls=state.extras[c.root]={inputs:{...old?.inputs},selections:{...old?.selections}};
        }
        if(c.lane==='selections') controls.selections[c.key]=Number(c.value);
        else if(c.lane==='inputs') controls.inputs[c.key]=c.value;
        else state.values[c.key]=c.value;
    }
    return state;
}

/** Bounded witness search. Only offer selectors/inputs from a real replay; never synthesize an internal step state. */
export function find_task_hit(task:Task,path:Path,base:SearchState,budget=260):RevealPlan|undefined {
    const [area,id,part,line]=path, talkId=Number(id), targetLine=Number(line);
    if(!['talks','narrations','bubbles','steps'].includes(String(area))) return;
    const steps=Object.keys(task.steps).map(Number).sort((a,b)=>a-b);
    const prop=path.at(-1);
    let parent:unknown=task;
    for(const key of path.slice(0,-1)){
        if(!parent || typeof parent!=='object' || !Object.hasOwn(parent,key))return;
        parent=(parent as Record<string,unknown>)[key];
    }
    if(!parent || typeof parent!=='object'||prop===undefined||typeof (parent as Record<string,unknown>)[prop]!=='string')return;
    const dialog_field=(dialog:{role:string})=>dialog===parent && (prop==='content' ||
        dialog.role!=='select' && dialog.role!=='black_screen' && (prop==='speaker'||prop==='speaker_subtitle'));
    const item_field=(op:{items:object[];choices?:object[]})=>prop==='name' && [...op.items,...(op.choices||[])].some(i=>i===parent);
    if(!steps.length)return;
    const meta=task_attribution(task)(path);
    const stepsToTry=[...new Set([...(meta.candidates.includes(base.step)?[base.step]:[]),...meta.candidates,base.step,...steps])].filter(k=>steps.includes(k));
    const ancestors=new Set<number>();
    if(area==='talks' && part==='dialogs'){
        const rev=new Map<number,number[]>();
        for(const [k,d] of Object.entries(task.talks[talkId]?.dialogs || {}))
            for(const edge of d.next_dialogs) rev.set(edge.dialog,[...(rev.get(edge.dialog)||[]),Number(k)]);
        const stack=[targetLine];while(stack.length){const k=stack.pop()!;if(ancestors.has(k))continue;ancestors.add(k);stack.push(...rev.get(k)||[]);}
    }
    const linked=area==='talks'? get_linked_talks(task,[talkId]):new Set<number>();
    function replay(changes:Change[], allowConditions:boolean) {
        const s=changed_state(base,changes), next:{c:Change;rank:number}[]=[];
        const seen=new Set<string>();
        const offer=(c:Change,rank:number)=>{
            const key=JSON.stringify([c.root,c.lane,c.key]);
            if(changes.some(old=>old.root===c.root && old.lane===c.lane && old.key===c.key))return;
            const identity=key+JSON.stringify(c.value);
            if(!seen.has(identity)){seen.add(identity);next.push({c,rank});}
        };
        function conditions(rows:TaskCondition[],lane:'values'|'inputs',root?:number,rank=3){
            if(!allowConditions)return;
            const values=lane==='values'?s.values:root===undefined?s.inputs:s.extras[root]?.inputs || {};
            for(const c of rows){
                if(c.type==='step'&&!c.task&&!missing_step_state(c))continue;
                const key=condition_input_key(c);
                const vals=c.type==='number'?create_number_intervals(rows.filter((x):x is Extract<TaskCondition,{type:'number'}>=>x.type==='number'&&x.id===c.id)).map(x=>x.sample)
                    :c.type==='step'&&!missing_step_state(c)? ['unstarted','ongoing','finished','failed'] as const:[true,false];
                for(const value of vals) if(value!==(values[key]??(missing_step_state(c)?undefined:c.type==='step'?'finished':c.type==='boolean'?false:0)))
                    offer({lane,key,label:c.title||c.id,value,root},rank);
            }
        }
        const flows=new Map<number,TaskFlow>();
        let state:TaskFlowState={values:{...s.values},assigned:new Set(),completed:new Set()};
        for(const step of steps){
            const row=task.steps[step]!;
            const flow=build_task_flow({task,step:row,current_step:step,step_keys:steps,state,selections:s.selections,input_values:s.inputs,include_optional:area==='talks'});
            flows.set(step,flow);state=flow.state;
            if(meta.step===step && area!=='talks')break;
        }
        function inspect(f:TaskFlow,step:number,root?:number):RevealPlan|undefined{
            if((prop==='title'||prop==='subtitle')&&f.initial_conditions.some(c=>c===parent))return {step,changes};
            conditions(f.initial_conditions,'values');
            for(const seg of f.segments){
                const onTarget=area==='talks'&&seg.talk_key===talkId;
                const scope=root===undefined?'step-'+step+'-'+seg.talk_key:'extra-'+root;
                if(onTarget && parent===task.talks[talkId]?.objects && (root===undefined||root===talkId))return {step,scope,changes};
                for(const value of seg.candidate_keys)if(value!==seg.talk_key)
                    offer({lane:'selections',key:seg.selector_key,value,label:task.talks[value]?.objects.join(' / ')||String(value),root},linked.has(value)?0:4);
                for(const item of seg.items){
                    if(onTarget && (item.kind==='dialog' && dialog_field(item.dialog) ||
                        item.kind==='choice' && item.options.some(o=>o.key===item.selected_key&&dialog_field(o.dialog)) ||
                        item.kind==='items' && item_field(item.operation) ||
                        item.kind==='conditions' && item.conditions.some(c=>c===parent)))return {step,scope,changes};
                    if(item.kind==='conditions') conditions(item.conditions,'inputs',root,1);
                    if(item.kind==='choice')for(const o of item.options)if(o.key!==item.selected_key)
                        offer({lane:'selections',key:item.dialog_key,value:o.key,label:o.dialog.content,root},onTarget && ancestors.has(o.key)?0:4);
                    if(item.kind==='branch')for(const value of item.options)if(value!==item.selected_key)
                        offer({lane:'selections',key:item.branch_id,value,label:item.branch_id,root},onTarget?0:3);
                }
            }
        }
        for(const step of stepsToTry){
            const flow=flows.get(step);if(!flow)continue;
            const stepRow=task.steps[step]!;
            if(area==='steps' && Number(id)===step &&
                (prop==='description' && !stepRow.hidden ||
                 (stepRow.operations||[]).some(op=>op.type==='item'&&item_field(op)) ||
                 [...stepRow.finish_conditions,...(stepRow.fail_conditions||[])].some(c=>c===parent)))
                return {result:{step,changes},next};
            if((area==='bubbles'||area==='narrations') && meta.step===step){
                const sub=(area==='bubbles'?task.bubbles:task.narrations)?.[String(id)];
                if(sub){
                    const entries=area==='bubbles'?get_step_bubbles(task.bubbles||{},task.narrations,flows,steps,s.values,step,[sub.event])
                        :get_step_narrations(task.narrations,flows,steps,s.values,step,[sub.event]);
                    const subtitle='dialogs' in sub ? Object.values(sub.dialogs) : sub.dialog ? [sub.dialog] : [];
                    if(subtitle.some(dialog_field) && entries.some(e=>e.key===String(id)))
                        return {result:{step,scope:(area==='bubbles'?'bubble-':'narration-')+id,changes},next};
                    const visited=new Set<string>();
                    let key=area+':'+id;
                    for(let cur:typeof sub|undefined=sub;cur;){
                        if(visited.has(key))break;visited.add(key);
                        conditions(cur.conditions.filter(c=>typeof c!=='string'),'values',undefined,0);
                        const after:string|undefined=cur.after;
                        if(!after)break;
                        key='narrations:'+after;
                        cur=task.narrations[after];
                    }
                }
            }
            const main=inspect(flow,step);
            if(main)return {result:main,next};
            if(area==='talks') for(const root of flow.optional_talk_keys.filter(k=>linked.has(k))){
                const extra=s.extras[root];
                const other=build_task_flow({task:{talks:task.talks},initial_talk:root,follow_successors:true,current_step:step,step_keys:steps,
                    state:{values:{...flow.state.values},assigned:new Set(),completed:new Set()},selections:extra?.selections||{},input_values:extra?.inputs||{}});
                const found=inspect(other,step,root);if(found)return {result:found,next};
            }
            const row:TaskStep=task.steps[step]!;
            conditions([...row.finish_conditions,...(row.fail_conditions||[])].filter((c):c is TaskCondition=>typeof c!=='string'&&c.type!=='talk'&&!flow.state.assigned.has(condition_input_key(c))),'values');
        }
        if(area==='talks') for(const key of linked) conditions((task.talks[key]?.conditions||[]).filter(c=>typeof c!=='string'),'values',undefined,1);
        return {result:undefined,next};
    }
    for(const allow of [false,true]){
        const queue:Change[][]=[[]],visited=new Set<string>();
        for(let i=0;i<queue.length && i<(allow?budget:Math.min(32,budget));i++){
            const changes=queue[i]!, {result,next}=replay(changes,allow);
            if(result)return result;
            for(const {c} of next.sort((a,b)=>a.rank-b.rank)){
                const plan=[...changes,c];
                const key=JSON.stringify(plan.map(x=>[x.root,x.lane,x.key,x.value]).sort());
                if(!visited.has(key)&&queue.length<budget*3){visited.add(key);queue.push(plan);}
            }
        }
    }
}
