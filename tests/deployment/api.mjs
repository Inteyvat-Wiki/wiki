import assert from 'node:assert/strict';
import { isWikiId } from '@inteyvat-wiki/wiki-contracts/ids';
import { localized_path } from '../../shared/i18n.ts';
import { CONTENT_CATEGORIES, CONTENT_ROUTES, locales, pool, referencePath } from './harness.mjs';

export async function contentCategory({category,lang,get,validate,report,concurrency}) {
    const {pages,item}=CONTENT_ROUTES[category], group=lang+'/'+category;
    const rows=await report.check(group+'/list',pages,async()=>{
        const v=await get(pages,{lang});assert(Array.isArray(v)&&v.length,'Expected non-empty page directory');return v;
    });
    if(!rows)return;
    const members=new Set(), pageIds=new Set();
    for(const [index,row] of rows.entries()){
        await report.check(group+'/rows',pages+'#'+index+' '+(row?.id??''),()=>{
            validate('pages',row,category);assert(isWikiId(row.id)&&!pageIds.has(row.id),'Invalid/duplicate page ID');
            pageIds.add(row.id);
            for(const id of [...row.items,...row.related_items])assert(isWikiId(id),'Invalid member ID: '+id);
        });
        // A malformed sibling must not conceal otherwise discoverable details.
        for(const field of ['items','related_items'])if(Array.isArray(row?.[field]))
            for(const id of row[field])if(isWikiId(id))members.add(id);
    }
    await report.check(group+'/coverage',pages,()=>assert(members.size,'No object IDs discovered'));
    await pool([...members],concurrency,async id=>{
        const route=item+'/'+encodeURIComponent(id);
        await report.check(group+'/details',route,async()=>validate('details',await get(route,{lang}),category));
    });
    console.error('[API]',group,rows.length,'pages,',members.size,'distinct objects');
}
export async function maps({lang,get,validate,report,concurrency}){
    const key=lang+'/map', scenes='/api/map/scenes', catalogue='/api/map/catalogue';
    const index=await report.check(key,scenes,async()=>{
        const v=await get(scenes,{lang});
        assert(Array.isArray(v.scenes)&&v.scenes.length,'Empty/invalid scene index');validate('scenes',{...v,scenes:[]});return v;
    });
    const ids=new Set();
    for(const [i,row] of (index?.scenes??[]).entries()){
        await report.check(key+'/index-rows',scenes+'#'+i,()=>{
            validate('scenes',{...index,scenes:[row]});assert(isWikiId(row.id)&&!ids.has(row.id),'Invalid/duplicate scene ID');
        });
        if(isWikiId(row?.id))ids.add(row.id);
    }
    await pool([...ids],concurrency,async id=>{
        const route=scenes+'/'+encodeURIComponent(id);
        await report.check(key+'/scenes',route,async()=>{const v=await get(route,{lang});validate('scene',v);assert.equal(v.id,id);});
    });
    // The catalogue returns complete record objects. Visit every page once; don't
    // reread a multi-MB source catalogue once per record on a live deployment.
    let offset=0,total;const seen=new Set(), representatives=new Map();
    do {
        const page=await report.check(key+'/catalogue',catalogue+'?offset='+offset,async()=>{
            const v=await get(catalogue,{lang,offset});assert(Array.isArray(v.items),'Missing catalogue items');
            validate('catalogue',{...v,items:[]});
            assert(Number.isSafeInteger(v.total)&&v.total>0,'Empty/invalid deployment catalogue');
            assert.equal(v.offset,offset);assert.equal(v.total,total??v.total);
            assert(v.items.length>0&&v.items.length<=40&&offset+v.items.length<=v.total,'Invalid catalogue page boundary');
            return v;
        });
        if(!page){
            // Once total is known, a failed batch must not hide later batches.
            if(total===undefined)break;
            offset+=40;continue;
        }
        for(const [i,row] of page.items.entries())await report.check(key+'/records',catalogue+'#'+(offset+i)+' '+(row?.id??''),()=>{
            validate('catalogue',{...page,items:[row]});assert(!seen.has(row.id),'Duplicate map record '+row.id);
            seen.add(row.id);if(!representatives.has(row.kind))representatives.set(row.kind,row.id);
        });
        total=page.total;offset+=page.items.length;
    }while(offset<total);
    await pool([...representatives.values()],concurrency,async id=>{
        await report.check(key+'/by-id',id,async()=>{const v=await get(catalogue,{lang,id});validate('catalogue',v);
            assert(v.total===1&&v.items.length===1&&v.items[0].id===id,'Wrong filtered record');});
    });
}
export async function api(opts){
    const {get,validate,report}=opts;
    await report.check('menu','/api/menu',async()=>{const v=await get('/api/menu');validate('menu',v);assert(Object.keys(v).length);});
    await report.check('map/dependencies','/api/map/task_dependencies',async()=>validate('dependencies',await get('/api/map/task_dependencies')));
    for(const lang of locales){
        const path='/api'+referencePath;
        const detail=await report.check(lang+'/reference',path,async()=>{
            const v=await get(path,{lang});validate('details',v,'character');
            assert(v.name.trim(),'Expected a localized name for the reference character');return v;
        });
        await report.check(lang+'/search','/api/search',async()=>{
            assert(detail,'Reference detail unavailable');
            const { name:q }=detail;
            const category='character';
            const v=await get('/api/search',{lang,q,category,limit:20});validate('search',v);
            assert.equal(v.stale,false,'Search index is for a different data release');
            const href=localized_path(referencePath,lang);
            const result=v.results.find(row=>row.href===href);
            assert(result?.fields.length,'No reference matches with localized link '+href);
            const field=result.fields[0];
            const hit=await get('/api/search/locate',{
                lang,q,category,page:result.pageId,field:JSON.stringify([field.kind,field.objectId,...field.path]),occ:1,
            });
            assert(Number.isSafeInteger(hit.hit)&&hit.hit>0,'Reference search occurrence could not be located');
        });
        if(opts.smoke)continue;
        for(const category of CONTENT_CATEGORIES)await contentCategory({...opts,lang,category});
        await maps({...opts,lang});
    }
}
