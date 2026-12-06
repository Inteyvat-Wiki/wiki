import { shallowRef } from 'vue';
import type { SearchSession, Occurrence } from './page_search';
import type { Change, RevealPlan, SearchState, TaskHitInfo } from './task_search';
import type { Task } from '@inteyvat-wiki/wiki-contracts/task';

export type TaskSearchBridge={
    describe:(path:Occurrence['field']['path'])=>TaskHitInfo;
    preferred_mark:(marks:HTMLElement[])=>HTMLElement|undefined;
    reveal:(hit:Occurrence,signal:AbortSignal)=>Promise<Change[]|undefined>;
};
const bridges=new WeakMap<SearchSession,ReturnType<typeof shallowRef<TaskSearchBridge>>>();
export function task_bridge(session:SearchSession){
    let slot=bridges.get(session);if(!slot){slot=shallowRef<TaskSearchBridge>();bridges.set(session,slot);}return slot;
}
export function hit_marks(hit:Occurrence){
    return [...document.querySelectorAll<HTMLElement>('mark[data-wiki-hit="'+CSS.escape(hit.key)+'"]')];
}
export const visible_mark=(el:HTMLElement)=>!!el.offsetHeight && !!el.getClientRects().length;
/** Terminating the dedicated worker also interrupts an expensive individual flow replay. */
export function witness(task:Task,hit:Occurrence,state:SearchState,signal:AbortSignal):Promise<RevealPlan|null>{
    return new Promise(resolve=>{
        if(signal.aborted)return resolve(null);
        const worker=new Worker(new URL('../workers/task_search.ts',import.meta.url),{type:'module'});
        const finish=(plan:RevealPlan|null)=>{clearTimeout(timer);worker.terminate();signal.removeEventListener('abort',cancel);resolve(plan);};
        const cancel=()=>finish(null), timer=setTimeout(cancel,5000);
        signal.addEventListener('abort',cancel,{once:true});
        worker.onmessage=e=>finish(e.data);worker.onerror=cancel;
        try{worker.postMessage({task,path:hit.field.path,state});}catch{cancel();}
    });
}
