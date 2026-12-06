<template>
    <section :aria-label="$t('menu.search')">
        <el-alert v-if="error" :title="$t(error)" type="warning" :closable="false" />
        <p v-else-if="state==='loading'" role="status">{{ $t('common.loading') }}</p>
        <template v-else-if="data">
            <el-alert v-if="data.stale" :title="$t('search.stale')" type="info" :closable="false" />
            <el-button v-if="comparable && differences?.results.length" class="diff-toggle" text type="primary" @click="open=true">
                {{ $t('search.travellerDifferences') }}
            </el-button>
            <p v-else-if="diffError || (differences && !comparable)" role="status">{{ diffMessage }}</p>
            <p v-if="!data.results.length" role="status">{{ $t('search.empty') }}</p>
            <ol v-else class="results" :start="data.offset+1">
                <li v-for="hit in data.results" :key="hit.category+':'+hit.pageId"><SearchResultGroup :hit="hit" :q="q" :regex="regex" /></li>
            </ol>
            <div v-if="data.offset || data.hasMore" class="pager">
                <el-button :disabled="!data.offset" @click="page(Math.max(0,data.offset-data.limit))">{{ $t('search.prevPage') }}</el-button>
                <el-button :disabled="!data.hasMore" @click="page(data.offset+data.limit)">{{ $t('search.nextPage') }}</el-button>
            </div>
            <el-dialog append-to-body v-model="open" :title="$t('search.travellerDifferences')" width="min(42rem,92vw)" destroy-on-close>
                <p v-if="diffError || (differences && !comparable)" role="status">{{ diffMessage }}</p>
                <p v-else-if="!differences" role="status">{{ $t('common.loading') }}</p>
                <template v-else>
                    <ul class="results diff-results">
                        <li v-for="hit in differences.results" :key="hit.category+':'+hit.pageId">
                            <SearchResultGroup :hit="hit" :q="q" :regex="regex" differences @choose="open=false" />
                        </li>
                    </ul>
                    <div v-if="diffOffset || differences.hasMore" class="pager">
                        <el-button :disabled="!diffOffset" @click="diffOffset=Math.max(0,diffOffset-differences.limit)">{{ $t('search.prevPage') }}</el-button>
                        <el-button :disabled="!differences.hasMore" @click="diffOffset+=differences.limit">{{ $t('search.nextPage') }}</el-button>
                    </div>
                </template>
            </el-dialog>
        </template>
    </section>
</template>
<script setup lang="ts">
import type { SearchResponse } from '@inteyvat-wiki/wiki-contracts/api';
import { active_search_traveller, init_settings } from '~/utils/settings';
import { search_error_key } from '~/utils/page_search';
const props=defineProps<{q:string;offset:number;regex:boolean}>();
const emit=defineEmits<{page:[number]}>();
const {locale,t}=useI18n();
const q=toRef(props,'q'),offset=toRef(props,'offset'),regex=toRef(props,'regex');
const current=computed(()=>active_search_traveller()),other=computed(()=>current.value==='aether'?'lumine':'aether');
const data=shallowRef<SearchResponse>(),state=ref<'idle'|'loading'>('idle'),error=ref('');
const differences=shallowRef<SearchResponse>(),diffOffset=ref(0),diffError=ref(''),open=ref(false);
const comparable=computed(()=>!!data.value && !!differences.value && differences.value.indexRelease===data.value.indexRelease);
const diffMessage=computed(()=>diffError.value && diffError.value!=='search.differencesUnavailable'
    ? t('uiHelp.search.diffFailed',{reason:t(diffError.value)}) : t('search.differencesUnavailable'));
function page(n:number){emit('page',n);}
onMounted(()=>{
    init_settings();
    watch([q,regex,current,locale],()=>{diffOffset.value=0;open.value=false;});
    watch([q,offset,current,regex,locale],async ([term,start,traveller,mode],_old,cleanup)=>{
        data.value=undefined;error.value='';state.value=term?'loading':'idle';
        if(!term)return;
        const abort=new AbortController();cleanup(()=>abort.abort());
        try{const res=await search_site(term,start,abort.signal,traveller,mode);
            if(!abort.signal.aborted){data.value=res;state.value='idle';}}
        catch(e){if(!abort.signal.aborted){error.value=search_error_key(e,mode);state.value='idle';}}
    },{immediate:true});
    watch([q,diffOffset,other,regex,locale],async ([term,start,traveller,mode],_old,cleanup)=>{
        differences.value=undefined;diffError.value='';
        if(!term)return;
        const abort=new AbortController();cleanup(()=>abort.abort());
        try{const res=await search_site(term,start,abort.signal,traveller,mode,'differences');
            if(!abort.signal.aborted)differences.value=res;}
        catch(e){if(!abort.signal.aborted)diffError.value=search_error_key(e,mode,'search.differencesUnavailable');}
    },{immediate:true});
});
</script>
<style scoped>
.results { padding:0; list-style:none; margin:0; }
.diff-toggle { margin-block-end:8px; white-space:normal; }
.diff-results { max-height:60dvh; overflow:auto; }
.pager { display:flex; gap:12px; align-items:center; justify-content:center; margin-block:20px; }
.pager .el-button { margin:0; }
</style>
