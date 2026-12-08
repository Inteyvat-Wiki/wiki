<template>
    <section class="page-find" :aria-label="$t('search.inPage')">
        <form class="find-form" aria-describedby="page-find-help" @submit.prevent="submit">
            <el-input ref="input" v-model="draft" :type="draftRegex?'textarea':'text'" :autosize="{minRows:1,maxRows:5}" size="small" :aria-label="$t('search.term')" clearable />
            <el-checkbox v-model="draftRegex" size="small">{{ $t('uiHelp.search.regex') }}</el-checkbox>
            <el-button native-type="submit" size="small">{{ $t('search.find') }}</el-button>
            <NuxtLink v-if="isTask && draftTerm" :to="destination(draftTerm,1,draftRegex)" target="_blank" rel="noopener" class="find-new">{{ $t('search.newTab') }}</NuxtLink>
            <span v-if="ready" role="status">{{ selected ? position + 1 : '–' }} / {{ hits.length }}</span>
            <el-button size="small" :icon="ArrowUp" :aria-label="$t('search.prev')" :disabled="!ready || position<=0" @click="go(position-1)" />
            <el-button size="small" :icon="ArrowDown" :aria-label="$t('search.next')" :disabled="!ready || position+1>=hits.length" @click="go(position+1)" />
            <el-button size="small" text :icon="Close" :aria-label="$t('search.close')" @click="close" />
        </form>
        <SearchHelp id="page-find-help" :regex="draftRegex" />
        <p v-if="error" role="alert">{{ $t(error) }}</p>
        <small v-if="busy" role="status">{{ $t('search.locating') }}</small>
        <details v-if="changes.length" class="find-adjustments"><summary>{{ $t('search.adjusted',{count:changes.length}) }}</summary>
            <div v-for="(change,i) in changes" :key="i">{{ plain(change.label) }}<template v-if="change.lane!=='selections' || change.label===change.key"> → {{ change.value }}</template></div>
        </details>
        <p v-if="missing" role="status">{{ $t('search.outside') }}</p>
        <div v-if="fallback && preview" class="find-fallback">
            <small>{{ $t(isTask?'search.noWitness':'search.hidden') }}<template v-if="context"> · {{ context }}</template></small>
            <p>{{ preview.before }}<mark class="wiki-search-mark active">{{ preview.mark }}</mark>{{ preview.after }}</p>
        </div>
        <PageSearchResults v-if="ready && hits.length" :hits="hits" :describe="bridge?.describe" :position="position"
            :grouped="isGrouped" :destination="hit=>destination(q,hit)" />
    </section>
</template>
<script setup lang="ts">
import { Close, ArrowUp, ArrowDown } from '@element-plus/icons-vue';
import { entry_route, route_session, hit_position, type Occurrence } from '~/utils/page_search';
import { hit_fragment, is_hit_fragment } from '~/utils/search_fragment';
import { task_bridge, hit_marks, visible_mark } from '~/utils/task_search_bridge';
import type { Change } from '~/utils/task_search';
import { entry_plain_text as plain } from '~~/shared/archive_display';
import { excerpt, page_term } from '~/utils/search_highlight';
const router=useRouter(), route=useRoute();
const regex=computed(()=>route.query.regex==='1'),q=computed(()=>page_term(route.query.q,regex.value));
const emit=defineEmits<{close:[]}>();
const session=computed(()=>import.meta.client ? route_session(router,route) : undefined);
const error=computed(()=>session.value?.error.value || (typeof route.meta.searchLocateError==='string' ? route.meta.searchLocateError : ''));
const ready=computed(()=>!error.value && !!session.value?.ready.value);
const isTask=computed(()=>entry_route(route)?.category==='task');
const isGrouped=computed(()=>(session.value?.members.value.length ?? 0)>1);
const bridge=computed(()=>isTask.value && session.value ? task_bridge(session.value).value : undefined);
const busy=ref(false), changes=ref<Change[]>([]);
const hits=computed(()=>session.value?.occurrences.value || []);
const position=computed(()=>hit_position(hits.value,route));
const selected=computed(()=>ready.value ? hits.value[position.value] : undefined);
const context=computed(()=>{
    const m=selected.value && bridge.value?.describe(selected.value.field.path);
    return m && [m.step===undefined?undefined:$t('travel-log.step')+' '+m.step,m.kind && $t('search.taskKind.'+m.kind),
        m.event && $t('travel-log.narration_event.'+m.event),m.speaker && plain(m.speaker)].filter(Boolean).join(' · ');
});
const missing=computed(()=>ready.value && (is_hit_fragment(route.hash) || (!route.hash && !!route.query.field)) && !selected.value);
const preview=computed(()=>{const h=selected.value;return h && excerpt(h.field.text,h.field.ranges[h.index]!);});
const input=ref<{focus:()=>void}>(),draft=ref(q.value),fallback=ref(false);
const draftRegex=ref(regex.value),draftTerm=computed(()=>page_term(draft.value,draftRegex.value));
watch([()=>route.path,q,regex],()=>{draft.value=q.value;draftRegex.value=regex.value;});
defineExpose({focus:()=>input.value?.focus()});
function destination(term:string, target?:number|Occurrence, mode=regex.value){
    const query={...route.query};delete query.q;delete query.regex;delete query.field;delete query.occ;delete query.item;
    if(term && mode)query.regex='1';
    if(term)query.q=term;
    else {delete query.traveller;delete query.preset;}
    let hitNumber: number | undefined;
    if (typeof target === 'number') {
        hitNumber = target;
    } else if (target) {
        hitNumber = target.itemHit;
        if (isGrouped.value && target.field.kind === 'item') query.item = target.field.id;
    }
    const hash=term && hitNumber ? hit_fragment(hitNumber) : is_hit_fragment(route.hash) ? '' : route.hash;
    return {path:route.path,query,hash};
}
function update(term:string,target?:number|Occurrence){return router.replace(destination(term,target));}
function submit(){ if(draftTerm.value) void router.replace(destination(draftTerm.value,undefined,draftRegex.value)); else close(); }
function go(index:number){const hit=hits.value[index]; if(hit) void update(q.value,hit);}
function close(){draft.value='';draftRegex.value=false;if(route.query.q!==undefined || route.query.regex!==undefined)void update('');emit('close');}
onMounted(()=>{
    watch(()=>[selected.value?.key,bridge.value,route.path,q.value,regex.value],(_now,_old,cleanup)=>{
        fallback.value=false;changes.value=[];busy.value=false;
        const selectedKey=selected.value?.key;
        if(!selectedKey) return;
        let frame=0, current:Element|undefined, stopped=false;
        const controller=new AbortController(), quest=bridge.value;
        let waiting=isTask.value;
        if(quest && selected.value){
            busy.value=true;
            void quest.reveal(selected.value,controller.signal).then(result=>{
                if(!controller.signal.aborted)changes.value=result||[];
            }).catch(()=>{/* The source excerpt remains available if replay fails. */}).finally(()=>{
                if(controller.signal.aborted)return;waiting=false;busy.value=false;schedule();
            });
        }
        const marked=new Set<Element>();
        const scroll=(el:Element)=>el.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
        function locate(){
            const hit=selected.value;
            if (!hit) return;
            if(waiting)return;
            const marks=hit_marks(hit);
            let visible=quest ? quest.preferred_mark(marks.filter(visible_mark)) : marks.find(visible_mark);
            if(!visible && !stopped && !current && marks[0]) {
                // Reveal a rendered but inactive story tab. Never change a quest condition or dialogue choice.
                const panel=marks[0].closest<HTMLElement>('[role=tabpanel][aria-hidden=true]');
                const tab=panel?.getAttribute('aria-labelledby');
                if(tab) document.getElementById(tab)?.click();
                visible=marks.find(m=>m.getClientRects().length && m.offsetHeight>0);
            }
            for(const m of marks){if(!marked.has(m)){marked.add(m);m.classList.add('active');m.setAttribute('aria-current','true');}}
            fallback.value=!visible;
            const next=visible; // The fallback excerpt belongs to the sidebar, not the document scroll.
            if(next && next!==current && !stopped){current=next;scroll(next);}
        }
        const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;locate();});};
        const observer=new MutationObserver(schedule);
        observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','style','aria-hidden']});
        const cancel=(event:Event)=>{if(!(event.target instanceof Element && event.target.closest('.site-navigation')))stopped=true;};
        window.addEventListener('wheel',cancel,{passive:true});window.addEventListener('touchstart',cancel,{passive:true});
        schedule();
        cleanup(()=>{controller.abort();observer.disconnect();cancelAnimationFrame(frame);window.removeEventListener('wheel',cancel);
            window.removeEventListener('touchstart',cancel);for(const m of marked){m.classList.remove('active');m.removeAttribute('aria-current');}});
    },{immediate:true,flush:'post'});
});
</script>
<style scoped>
.page-find { min-width:0; max-height:100%; display:flex; flex-direction:column; }
.page-find > :not(.page-results) { flex:none; }
.find-form { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
.find-form :is(.el-input,.el-textarea) { flex:1 0 100%; }
.find-form .el-button { margin:0; }
.find-new { margin-inline-end:auto; font-size:var(--el-font-size-small); color:var(--el-color-primary); }
.find-adjustments { font-size:var(--el-font-size-small); color:var(--el-text-color-secondary); }
.find-adjustments summary { cursor:pointer; }
.find-form span,small { color:var(--el-text-color-secondary); font-size:var(--el-font-size-small); }
.find-fallback { margin:8px 0; padding:10px 14px; text-align:start; border-inline-start:3px solid var(--el-color-warning); background:var(--el-fill-color-light); }
.find-fallback p { margin:4px 0; overflow-wrap:anywhere; }
</style>
