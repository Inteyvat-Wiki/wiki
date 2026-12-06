<template>
    <article class="result">
        <header><strong>{{ hit.name }}</strong>
            <el-text type="info" size="small">{{ $t('search.fields',{count:hit.fields.length}) }}</el-text>
        </header>
        <div v-for="source in sources" :key="source.key" class="source">
            <small>{{ source.field.objectId }} · {{ source.field.path.join(' › ') }}
                <span v-if="source.traveller"> · {{ $t('search.onlyTraveller',{name:$t('search.'+source.traveller)}) }}</span>
            </small>
            <p v-for="snippet in source.snippets" :key="snippet.marks[0]!.occurrence" class="snippet"><template
                v-for="mark in snippet.marks" :key="mark.occurrence">{{ mark.before }}<RouterLink
                    :to="{path:source.path,query:{...source.query,occ:String(mark.occurrence)}}" @click="choose"
                    :aria-label="hit.name+' · '+source.field.path.join(' › ')+' #'+mark.occurrence+' · '+mark.label"><mark
                        class="wiki-search-mark">{{ mark.label }}</mark></RouterLink></template>{{ snippet.after }}</p>
        </div>
    </article>
</template>
<script setup lang="ts">
import type { SearchResult } from '@inteyvat-wiki/wiki-contracts/api';
import { result_snippets } from '~/utils/search_highlight';
const props=defineProps<{hit:SearchResult;q:string;regex:boolean;differences?:boolean}>();
const emit=defineEmits<{choose:[]}>();
function choose(e:MouseEvent) {
    if(e.button===0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) emit('choose');
}
const sources=computed(()=>{
    const {hit,q,regex,differences}=props, url=new URL(hit.href,'https://wiki.invalid');
    const base=Object.fromEntries(url.searchParams);
    return hit.fields.map(field=>{
        const traveller=differences ? (field.variants===1?'aether':'lumine') : undefined;
        const identity=[field.kind,field.objectId,...field.path];
        return {key:JSON.stringify([identity,field.variants]),field,traveller,path:url.pathname,
            query:{...base,q,regex:regex?'1':undefined,field:JSON.stringify(identity),traveller,record:field.kind==='record'?field.objectId:undefined},
            snippets:result_snippets(field.text,field.ranges)};
    });
});
</script>
<style scoped>
.result { padding:14px 6px; border-block-end:1px solid var(--el-border-color-lighter); }
header { display:flex; gap:12px; align-items:baseline; justify-content:space-between; }
.source { margin-top:.65rem; content-visibility:auto; }
.source small { color:var(--el-text-color-secondary); overflow-wrap:anywhere; }
.snippet { margin:.2rem 0; color:var(--el-text-color-regular); overflow-wrap:anywhere; white-space:pre-line; line-height:1.65; }
.snippet a { text-decoration:none; }
.snippet a:hover mark,.snippet a:focus-visible mark { text-decoration:underline; }
</style>
