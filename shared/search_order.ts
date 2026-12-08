import type { FieldMatch, HitPath, SearchKind } from '@inteyvat-wiki/wiki-contracts/api';

export type LocatedField = {kind:SearchKind; id:string; key:string; path:HitPath; text:string; points:FieldMatch[]};
export type HitDoc<F extends LocatedField=LocatedField> = {kind:SearchKind; id:string; fields:F[]};
export function response_fields(kind:SearchKind,id:string,row:Record<string,unknown>):LocatedField[]{
    const groups=new Map<string,FieldMatch[]>();
    for(const m of (Array.isArray(row.matches)?row.matches:[]) as FieldMatch[]){
        const key=JSON.stringify(m.path), group=groups.get(key);
        if(group)group.push(m);else groups.set(key,[m]);
    }
    return (Array.isArray(row.match_paths)?row.match_paths:[]).flatMap((path,i)=>{
        const points=groups.get(JSON.stringify(path)),text=Array.isArray(row.match_texts)?row.match_texts[i]:undefined;
        return points?.length && typeof text==='string' ? [{kind,id,key:JSON.stringify([kind,id,...path]),path,text,points}]:[];
    });
}

/** The resolver and page toolbar must number exactly the same occurrences. */
export function ordered_hits<F extends LocatedField>(docs:Iterable<HitDoc<F>>,members:string[]){
    const rank=(d:HitDoc<F>)=>members.includes(d.id)?members.indexOf(d.id):members.length;
    const list=[...docs].sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id,'en')||a.kind.localeCompare(b.kind,'en'));
    return list.flatMap(doc=>{
        let itemHit = 0;
        return doc.fields.flatMap(field=>field.points.map((_,index)=>({field,index,key:field.key+':'+index,itemHit:++itemHit})));
    });
}

/** One-based occurrence within this canonical field; never a personalized offset. */
export function field_position(hits:readonly {field:LocatedField;index:number}[],key:unknown,occurrence=1){
    return hits.findIndex(h=>h.field.key===key && h.index===occurrence-1);
}
