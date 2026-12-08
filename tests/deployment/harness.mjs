import assert from 'node:assert/strict';
import { accessSync, constants, existsSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { createGenerator } from 'ts-json-schema-generator';
import { CONTENT_CATEGORIES } from '@inteyvat-wiki/wiki-contracts/api';
import { CONTENT_ROUTES } from '../../shared/content_routes.ts';
import { DATA_RELEASE_HEADER, is_data_release } from '../../shared/data_release.ts';
import { PUBLISHED_LANGUAGE_CODES } from '../../shared/i18n.ts';

export { CONTENT_CATEGORIES, CONTENT_ROUTES };
export const locales = PUBLISHED_LANGUAGE_CODES;
export const referencePath = '/character/hu_tao';
export function contracts() {
    const here = name => fileURLToPath(new URL(name, import.meta.url));
    const schema = createGenerator({path:here('contracts.ts'), tsconfig:here('tsconfig.json'),
        type:'Acceptance', additionalProperties:true}).createSchema('Acceptance');
    const ajv = new Ajv({strict:false, inlineRefs:false, ownProperties:true});
    const id = 'urn:inteyvat:acceptance';
    ajv.addSchema(schema, id);
    assert.deepEqual(Object.keys(CONTENT_ROUTES).sort(), [...CONTENT_CATEGORIES].sort());
    return function validate(kind, value, category) {
        const key = id+'#/definitions/Acceptance/properties/'+kind+(category ? '/properties/'+category : '');
        const check = ajv.getSchema(key);
        assert(check,'No declared schema: '+key);
        if (!check(value)) throw Error(check.errors.slice(0,4).map(e=>
            (e.instancePath||'/')+' '+e.message+' '+JSON.stringify(e.params)).join('; '));
    };
}

export function options(args) {
    const [address,...rest]=args;
    assert(address, 'Usage: npm run test:deployment -- ORIGIN [--smoke] [--phase api|ui|all] [--case UI-NAME] [--concurrency 1..8] [--report FILE]');
    const url = new URL(address);
    assert(['https:','http:'].includes(url.protocol) && !url.username && !url.password &&
        url.pathname==='/' && !url.search && !url.hash,'Expected credential-free HTTP(S) origin');
    const opts={origin:url.origin, phase:'all', concurrency:3, report:null, smoke:false};
    for(let i=0;i<rest.length;){
        const key=rest[i++];
        if(key==='--smoke'){opts.smoke=true;continue;}
        const value=rest[i++];
        assert(value && !value.startsWith('--'),'Missing value: '+key);
        if(key==='--phase' && ['api','ui','all'].includes(value))opts.phase=value;
        else if(key==='--concurrency' && /^[1-8]$/.test(value))opts.concurrency=Number(value);
        else if(key==='--report')opts.report=value;
        else if(key==='--case')opts.caseName=value;
        else throw Error('Invalid option: '+key);
    }
    assert(!opts.caseName||opts.phase==='ui','--case requires --phase ui');
    if(opts.report){
        assert(!existsSync(opts.report),'Report already exists: '+opts.report);
        accessSync(dirname(opts.report),constants.W_OK);
    }
    return opts;
}
export function reporter(){
    const stats={},failures=[];
    return {stats,failures,async check(group,subject,fn){
        const count=stats[group]??={passed:0,failed:0};
        try { const value=await fn(); count.passed++;return value; }
        catch(e){count.failed++; failures.push({group,subject,error:String(e.message||e).slice(0,1600)});
            if(count.failed<=2)console.error('[FAIL]',group,subject,String(e.message||e).slice(0,350));}
    }};
}
export function client(origin,request=fetch){
    let release;
    return async (path,params={})=>{
        const url=new URL(path,origin);assert.equal(url.origin,origin);
        for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
        const res=await request(url,{redirect:'error',signal:AbortSignal.timeout(60000)});
        const type=res.headers.get('content-type')||'', json=/^application\/json\b/i.test(type);
        if(res.status!==200 || !json){
            let reason='';
            if(json){const body=await res.json().catch(()=>null);if(typeof body?.message==='string')reason=': '+body.message.slice(0,240);}
            else await res.body?.cancel();
            throw Error('HTTP '+res.status+' '+type+reason);}
        const pinned=res.headers.get(DATA_RELEASE_HEADER);
        if(!is_data_release(pinned) || (release && pinned!==release)){await res.body?.cancel();throw Error('Missing or changed data release: '+release+' -> '+pinned);}
        release=pinned;return res.json();
    };
}
export async function pool(items,limit,work){
    let next=0; await Promise.all(Array.from({length:Math.min(items.length,limit)},async()=>{
        while(next<items.length)await work(items[next++]);
    }));
}
export function finish(opts,report,start){
    const result={origin:opts.origin,phase:opts.phase,caseName:opts.caseName,smoke:opts.smoke,concurrency:opts.concurrency,startedAt:new Date(start).toISOString(),durationMs:Date.now()-start,
        stats:report.stats,failed:Object.values(report.stats).reduce((n,r)=>n+r.failed,0),failures:report.failures};
    const json=JSON.stringify(result,null,2);
    if(opts.report)writeFileSync(opts.report,json+'\n',{flag:'wx'});
    if(opts.report)console.log('Report:',opts.report,'Failed:',result.failed,'Duration:',result.durationMs+'ms');
    else console.log(json);
    return result.failed;
}
