<template>
    <nav class="page-results" :aria-label="$t('search.matches')"
        :style="{ '--number-width': (String(hits.length).length + 1) + 'ch' }">
        <div ref="list" class="results-scroll">
            <section v-for="group in groups" :key="group.key" class="results-group">
                <h3 v-if="group.title" class="results-heading">{{ group.title }}</h3>
                <ol class="results-list"><li v-for="row in group.rows" :key="row.hit.key">
                    <RouterLink :to="destination(row.hit)" replace custom v-slot="{ href, navigate }">
                        <a class="result-link" :href="href" :aria-current="position===row.index?'location':undefined" @click="navigate">
                            <span class="result-number">#{{ row.n }}</span>
                            <span class="result-excerpt">{{ row.text.before }}<mark class="wiki-search-mark">{{ row.text.mark }}</mark>{{ row.text.after }}</span>
                            <span v-if="row.label" class="result-source">{{ row.label }}</span>
                        </a>
                    </RouterLink>
                </li></ol>
            </section>
        </div>
        <el-pagination v-if="hits.length>pageSize" v-model:current-page="page" class="results-pager" size="small" layout="prev, pager, next"
            :total="hits.length" :page-size="pageSize" :pager-count="5" />
    </nav>
</template>
<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import type { Occurrence } from '~/utils/page_search';
import type { TaskSearchBridge } from '~/utils/task_search_bridge';
import { excerpt } from '~/utils/search_highlight';
import { entry_plain_text } from '~~/shared/archive_display';
const props=defineProps<{hits:Occurrence[];describe?:TaskSearchBridge['describe'];position:number;grouped?:boolean;destination:(hit:Occurrence)=>RouteLocationRaw}>();
const list=useTemplateRef('list');
// Broad regexes can match thousands of times; mount only a page of links.
const pageSize=80, page=ref(1);
watch([()=>props.hits,()=>props.position],()=>{
    page.value=Math.floor(Math.max(0,props.position)/pageSize)+1;
},{immediate:true});
const groups=computed(()=>{
    type Row={index:number;n:number;hit:Occurrence;text:ReturnType<typeof excerpt>;label:string};
    const buckets=new Map<string,{key:string;rank:number;title:string;rows:Row[]}>();
    const offset=(page.value-1)*pageSize;
    props.hits.slice(offset,offset+pageSize).forEach((hit,index)=>{
        const i=offset+index;
        const m=props.describe?.(hit.field.path), key=m ? m.group+':'+m.step : JSON.stringify([hit.field.kind,hit.field.id]);
        const title=!m ? hit.field.id : m.step!==undefined ? [$t('travel-log.step')+' '+m.step,m.title && entry_plain_text(m.title)].filter(Boolean).join(' · ') : $t('search.'+m.group);
        if(!buckets.has(key))buckets.set(key,{key,title,rank:m ? m.step??(m.group==='overview'?-Infinity:Infinity) : i,rows:[]});
        const label=m ? [m.kind && $t('search.taskKind.'+m.kind),m.event && $t('travel-log.narration_event.'+m.event),
            m.speaker && entry_plain_text(m.speaker)].filter(Boolean).join(' · ') : '';
        buckets.get(key)!.rows.push({index:i,n:props.grouped ? hit.itemHit : i+1,hit,label,text:excerpt(hit.field.text,hit.field.ranges[hit.index]!,32)});
    });
    const result=[...buckets.values()].sort((a,b)=>a.rank-b.rank);
    if(!props.describe && result.length===1) result[0]!.title='';
    return result;
});
// Keep the current row visible when stepping with the arrows, without scrolling the document.
watch([list,()=>props.position,groups],()=>{
    const nav=list.value;
    if(!nav || props.position<0) return;
    const row=nav.querySelector('a[aria-current="location"]');
    if(!row){nav.scrollTop=0;return;}
    if(!nav.clientHeight) return;
    const box=nav.getBoundingClientRect(), item=row.getBoundingClientRect();
    if(item.top<box.top) nav.scrollTop+=item.top-box.top;
    else if(item.bottom>box.bottom) nav.scrollTop+=item.bottom-box.bottom;
},{flush:'post',immediate:true});
</script>
<style scoped src="../assets/styles/page-search-results.css"></style>
