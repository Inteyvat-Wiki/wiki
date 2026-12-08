import { entry_route, search_error_key } from '~/utils/page_search';
import { init_settings, active_search_traveller } from '~/utils/settings';
import { hit_fragment } from '~/utils/search_fragment';

// Also runs on hydration of a copied link / native new tab. Nothing is resolved
// while listing or prefetching results, or when following a finished #hit=N URL.
export default defineNuxtRouteMiddleware(async to=>{
    if(import.meta.server)return;
    const {q,field,occ}=to.query,entry=entry_route(to);
    if(!entry || to.hash || typeof q!=='string' || !q || typeof field!=='string' || typeof occ!=='string')return;
    init_settings(); // middleware may run before the first page mounts
    const hydration=useNuxtApp().isHydrating;
    try {
        const result=await $fetch<{hit:number|null;item?:string}>('/api/search/locate',{retry:0,query:{
            q,field,occ,regex:to.query.regex==='1'?'1':undefined,category:entry.category,page:entry.id,
            lang:to.path.startsWith('/en/')?'en':'zh_hans',traveller:active_search_traveller(to.query.traveller),
            record:to.query.record,place:to.query.place,scene:to.query.scene,x:to.query.x,z:to.query.z,
        }});
        // If current data no longer contains this occurrence the field link
        // stays intact; the toolbar can explain the missing match without guessing.
        if(result.hit!==null){
            const query={...to.query};delete query.field;delete query.occ;delete query.item;
            if(result.item)query.item=result.item;
            return navigateTo({path:to.path,query,hash:hit_fragment(result.hit)},{replace:hydration});
        }
    }catch(error){
        // Preserve the exact field link on a transient outage. A rejected query
        // belongs to this navigation only, not to the page being left.
        const rejection=search_error_key(error,to.query.regex==='1','');
        if(rejection)to.meta.searchLocateError=rejection;
    }
});
