import { computed, shallowReactive, shallowRef, toRaw } from 'vue';
import { field_position, ordered_hits, response_fields } from '~~/shared/search_order';
import { ENTRY_PAGE_ROUTES, MAP_PAGE_PATH } from '~~/shared/page_routes';
import { split_locale_path } from '~~/shared/i18n';
import { CONTENT_CATEGORIES, type FieldMatch, type HitPath, type SearchKind } from '@inteyvat-wiki/wiki-contracts/api';

import { page_term, type Range } from './search_highlight';
import { fragment_ordinal, ordinal } from './search_fragment';
import { active_search_traveller } from './settings';
import { utf16_ranges } from '~~/shared/search_ranges';

type SearchRoute = { path:string; query:Record<string,unknown> };
export function entry_route(route: SearchRoute) {
    const { path: unprefixed, locale } = split_locale_path(route.path);
    const path = unprefixed.replace(/\/$/,'');
    if (path===MAP_PAGE_PATH) return {category:'map' as const,id:'',locale};
    for (const category of CONTENT_CATEGORIES) {
        const prefix = ENTRY_PAGE_ROUTES[category];
        if (!path.startsWith(prefix+'/')) continue;
        const id=path.slice(prefix.length+1);
        if (id && !id.includes('/')) {
            try { return {category,id:decodeURIComponent(id),locale}; } catch { return; }
        }
    }
}
export function search_page_key(route: SearchRoute) {
    const regex=route.query.regex==='1', q=page_term(route.query.q,regex);
    // A hand-written search link and its explicitly pinned default variant read the same data.
    return entry_route(route) ? JSON.stringify([route.path,q,!!q && regex,q ? active_search_traveller(route.query.traveller) : undefined]) : route.path;
}
/** Query rejections are actionable; an unavailable service is not an empty result. */
export function search_error_key(error:unknown, regex:boolean, fallback='search.failed') {
    const e=error as {response?:{status:number};statusCode?:number} | null;
    switch(e?.response?.status ?? e?.statusCode){
        case 400: return regex ? 'uiHelp.search.invalidRegex' : 'uiHelp.search.invalidTerm';
        case 422: return 'uiHelp.search.tooBroad';
        default: return fallback;
    }
}
export type SearchField = readonly [object, string | number];
export type FieldHit = {key:string; path:HitPath; kind:SearchKind; id:string; text:string; ranges:Range[]; points:FieldMatch[]};
export type Occurrence = {field:FieldHit; index:number; key:string; itemHit:number;};
const origins = new WeakMap<object,Map<string|number,()=>FieldHit|undefined>>();
export function field_hit(source?:SearchField) {
    return source && origins.get(toRaw(source[0]))?.get(source[1])?.();
}
/** Carry a field's identity through an explicit view projection, never through text equality. */
export function inherit_field(target:object, key:string, parent:object, prop=key) {
    const hit=origins.get(toRaw(parent))?.get(prop);
    if (!hit) return;
    target=toRaw(target);
    if(!origins.has(target)) origins.set(target,new Map());
    origins.get(target)!.set(key,hit);
}
export function make_session(term:string, category:string, pageId:string, traveller=active_search_traveller(), regex=false) {
    // A map session can replace its record or scene without changing the query.
    // Track the current request per source, so an old rejection cannot poison it.
    const reads=shallowReactive(new Map<string,{pending:boolean;error:string}>());
    const error=computed(()=>[...reads.values()].find(read=>read.error)?.error || '');
    const docs=shallowReactive(new Map<string,{kind:SearchKind; id:string; fields:FieldHit[]}>());
    const members=shallowRef<string[]>([]);
    const members_set=shallowRef(false);
    function set_members(ids:string[]){members.value=[...new Set(ids)]; members_set.value=true;}
    function is_member(id:string){return !members_set.value || members.value.includes(id);}
    function accept(kind:SearchKind,id:string,obj:unknown) {
        if (!obj || typeof obj!=='object') return;
        const row=obj as Record<string,unknown>;
        const key=JSON.stringify([kind,id]);
        const fields:FieldHit[]=[];
        for (const source of response_fields(kind,id,row)) {
            const {path,text,points}=source;
            if (!Array.isArray(path)||!path.length) continue;
            let parent:unknown=obj, last:string|number='';
            for(let i=0;i<path.length;i++) {
                last=path[i];
                if (!parent || typeof parent!=='object' || !(typeof last==='string'||typeof last==='number') ||
                    !Object.hasOwn(parent,last)) {parent=null;break;}
                if(i<path.length-1) parent=(parent as Record<string,unknown>)[last];
            }
            if(!parent || typeof parent!=='object') continue;
            const raw=(parent as Record<string,unknown>)[last];
            if(typeof raw!=='string') continue;
            const field={...source,ranges:utf16_ranges(text,points)};
            fields.push(field);
            const target=toRaw(parent);
            if(!origins.has(target)) origins.set(target,new Map());
            origins.get(target)!.set(last,()=>error.value ? undefined : field);
        }
        if(kind==='scene'||kind==='record')
            for(const [k,doc] of docs) if(doc.kind===kind && doc.id!==id) docs.delete(k);
        docs.set(key,{kind,id,fields});
    }
    function begin_read(kind:SearchKind,id:string) {
        const key=kind==='item'?id:kind, ticket={pending:true,error:''};
        reads.set(key,ticket);
        for (const [k,doc] of docs) if(doc.kind===kind && (kind!=='item' || doc.id===id)) docs.delete(k);
        return (value:unknown, failure='', objectId=id)=>{
            if(reads.get(key)!==ticket)return;
            if(!failure)accept(kind,objectId,value);
            reads.set(key,{pending:false,error:failure});
        };
    }
    const ready=computed(()=>!error.value && docs.size>0 && ![...reads.values()].some(read=>read.pending)
        && members.value.every(id=>docs.has(JSON.stringify(['item',id]))));
    const occurrences=computed(()=>ready.value ? ordered_hits(docs.values(),members.value) : []);
    return {term,category,pageId,traveller,regex,error,members,set_members,is_member,accept,begin_read,occurrences,ready};
}
export type SearchSession=ReturnType<typeof make_session>;
export function hit_position(hits:Occurrence[], {query,hash}: {query:SearchRoute['query'];hash:string}) {
    // A section fragment takes precedence even if a provisional field link is still present.
    if(hash) {
        const n = fragment_ordinal(hash);
        if (n === undefined) return -1;
        if (typeof query.item === 'string' && query.item) {
            return hits.findIndex(h => h.field.kind === 'item' && h.field.id === query.item && h.itemHit === n);
        }
        return n - 1;
    }
    return field_position(hits,query.field,query.occ===undefined?1:ordinal(query.occ)??NaN);
}

const scopes=new WeakMap<object,{key:string;session?:SearchSession}>();
export function route_session(owner:object,route:SearchRoute) {
    const key=search_page_key(route), current=scopes.get(owner);
    if(current?.key===key) return current.session;
    const entry=entry_route(route), regex=route.query.regex==='1', q=page_term(route.query.q,regex);
    const session=entry && q ? make_session(q,entry.category,entry.id,active_search_traveller(route.query.traveller),regex):undefined;
    scopes.set(owner,{key,session});
    return session;
}
