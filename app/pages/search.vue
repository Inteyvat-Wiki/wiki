<template>
    <el-main class="search-page">
        <h1>{{ $t('menu.search') }}</h1>
        <form class="site-search-form" role="search" :aria-label="$t('menu.search')" aria-describedby="site-search-help" @submit.prevent="submit">
            <el-input v-model="draft" :type="draftRegex?'textarea':'text'" :autosize="{minRows:1,maxRows:5}" clearable :placeholder="$t('search.term')" :aria-label="$t('search.term')" />
            <el-checkbox v-model="draftRegex">{{ $t('uiHelp.search.regex') }}</el-checkbox>
            <el-button type="primary" native-type="submit">{{ $t('search.find') }}</el-button>
        </form>
        <SearchHelp id="site-search-help" site :regex="draftRegex" />
        <SiteSearchResults :q="q" :regex="regex" :offset="offset" @page="page" />
    </el-main>
</template>
<script setup lang="ts">
import { page_term } from '~/utils/search_highlight';
const route=useRoute(),router=useRouter();
const regex=computed(()=>route.query.regex==='1'),q=computed(()=>page_term(route.query.q,regex.value));
const draft=ref(q.value),draftRegex=ref(regex.value);
watch([q,regex],([term,mode])=>{draft.value=term;draftRegex.value=mode;});
function submit(){
    const term=page_term(draft.value,draftRegex.value);
    void router.push({path:route.path,query:{q:term||undefined,regex:term && draftRegex.value?'1':undefined}});
}
const offset=computed(()=>{const n=Number(route.query.offset);return Number.isSafeInteger(n)&&n>=0&&n<=1000000?n:0;});
function page(n:number){void router.push({path:route.path,query:{...route.query,offset:n||undefined}});}
</script>
<style scoped>
.search-page { max-width:68rem; margin-inline:auto; padding:clamp(16px,3vw,36px); }
h1 { margin:0 0 1rem; }
.site-search-form { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.site-search-form :is(.el-input,.el-textarea) { flex:1 1 16rem; min-width:0; }
</style>
