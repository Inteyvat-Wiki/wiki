// Run against a compiled Nitro server and disposable published releases, never the configured dataset.
import assert from 'node:assert/strict';
import { quest_fixture } from './quest_search_fixture.mjs';
import { check_search_regex } from './check_search_regex.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { randomBytes } from 'node:crypto';
import { CONTENT_CATEGORIES } from '@inteyvat-wiki/wiki-contracts/api';
import { PUBLISHED_LANGUAGE_CODES } from '@inteyvat-wiki/wiki-contracts/language';
import { intl_locale, localized_path } from '../shared/i18n.ts';

const entry = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '.output/server/index.mjs');
assert.ok(fs.existsSync(entry),'Build the production server first');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'wiki-search-'));
const base=path.join(temp,'data'), publish=base+'.publish';
const first='a'.repeat(64), second='b'.repeat(64), broken='c'.repeat(64);
const token=randomBytes(32).toString('hex'), auth={authorization:'Bearer '+token};
function write(file,value) {
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,JSON.stringify(value));
}
const switchTo=id=>write(path.join(publish,'current.json'),{schema:1,releaseId:id});
const shardWords = {
    zh_hans: '测试文本', zh_hant: '測試文字', de: 'Größe', en: 'Fixture',
    es: 'Ilustración', fr: 'Étoile', id: 'Bahasa', it: 'Località',
    ja: '試験の文章', ko: '테스트 문장', pt: 'Descrição', ru: 'Проверка',
    th: 'ข้อความทดสอบ', tr: 'Işık', vi: 'Tiếng Việt',
};
const shardText = lang => {
    assert(shardWords[lang], 'Missing language-specific search fixture: ' + lang);
    return shardWords[lang] + ' [' + lang + ']';
};
function fixture(release, unique, missingBookLocale) {
    const root=path.join(publish,'releases',release);
    const row=(id, name)=>({id,name,show:true,icon:null,star:null,items:[id],related_items:[]});
    for (const c of CONTENT_CATEGORIES) {
        const ids=c==='task' ? ['secret','fork'] : c==='book' ? ['volume-a','volume-b'] : [];
        write(path.join(root,'common',c,'ids.json'),ids);
        for(const lang of PUBLISHED_LANGUAGE_CODES) {
            const dir=path.join(root,lang,c);
            if(c==='task') {
                const task={...row('secret','Hidden quest'),hidden:true,type:'world_quests',description:'',chapter:''};
                const fork=quest_fixture();
                write(path.join(dir,'pages.json'),[task,{...row('fork',fork.name),description:fork.description,hidden:false,type:'world_quests',chapter:''}]);
                write(path.join(dir,'items/fork.json'),fork);
                write(path.join(dir,'items/secret.json'),{name:task.name,chapter:'',description:unique,previous_tasks:[],suggested_tasks:[],steps:{},talks:{
                    3:{dialogs:{12:{content:'{M#哥哥}{F#姐姐}：{NICKNAME}/{REALNAME[ID(1)]}/{REALNAME[ID(2)]} '+unique}},conditions:[{title:'A future condition'}]}
                }});
            } else if(c==='book') {
                const group={...row('collection','Anthology'),icon:'',set:'collection',items:ids};
                write(path.join(dir,'pages.json'),[group,...ids.map(id=>({...group,id,name:id,show:false,items:[id]}))]);
                for (const id of ids) {
                    if (lang===missingBookLocale && id==='volume-a') continue;
                    write(path.join(dir,'items',id+'.json'),{
                        type:null,star:null,icon:'',name:id,info:[{type:'description',title:'Title',description:'胡桃 '+id},
                            {type:'description',title:'Names',description:id==='volume-a'?'小雨':'🙂小雨/小雨/{NICKNAME}/{NICKNAME}'},
                            {type:'description',title:{$t:'exported.book.description'},description:id==='volume-a'?shardText(lang):''}],
                    });
                }
            } else write(path.join(dir,'pages.json'),[]);
        }
    }
    // One shared path with different text, plus a field exclusive to each traveller.
    const lanes={37:'{M#Regex lane dawn}{F#Regex lane dusk}',38:'{M#Regex lane dawn}',39:'{F#Regex lane dusk}'};
    const scene={id:'regex-isle',label:'🙂Regex Isle'};
    for(const lang of PUBLISHED_LANGUAGE_CODES){
        write(path.join(root,lang,'map/scenes.json'),{schema:1,scenes:[{...scene,placeIds:[],
            counts:{overlays:0,markers:0,regions:0,layers:0}}]});
        write(path.join(root,lang,'map/scenes',scene.id+'.json'),{schema:1,...scene,bounds:[{x:0,y:0},{x:1,y:1}],
            overlays:[],markers:[],regions:[],layers:[],states:[],issues:[]});
        write(path.join(root,lang,'map/catalogue.json'),{schema:1,items:Array.from({length:41},(_,i)=>({
            id:'map-'+i,kind:'ability-map',label:i===40?'末页地名':'other',description:lanes[i]??'',details:[],issues:[],texts:[],relations:[]
        }))});
    }
}
// Optional smoke test: sample one group per category and one small scene from
// an all-language export. Never open the source for writing or copy images.
const sampleArg = process.argv.indexOf('--sample');
const sampleRoot = sampleArg < 0 ? null : path.resolve(process.argv[sampleArg + 1]);
const overlayArg = process.argv.indexOf('--overlay');
const overlay = overlayArg < 0 ? null : path.resolve(process.argv[overlayArg + 1]);
function addSample(release) {
    const root = path.join(publish,'releases',release);
    const read = (base,...parts) => JSON.parse(fs.readFileSync(path.join(base,...parts),'utf8'));
    let objects = 0;
    for (const c of CONTENT_CATEGORIES) {
        const source = overlay && fs.existsSync(path.join(overlay,'zh_hans',c,'pages.json')) ? overlay : sampleRoot;
        const chosen = read(source,'zh_hans',c,'pages.json').find(row=>row.show && row.items.length);
        assert.ok(chosen,c);
        const ids = [...new Set([...chosen.items,...chosen.related_items])];
        const target = ['common',c,'ids.json'];
        write(path.join(root,...target),[...new Set([...read(root,...target),...ids])]);
        for (const lang of PUBLISHED_LANGUAGE_CODES) {
            const pages = [lang,c,'pages.json'];
            const row = read(source,...pages).find(row=>row.id===chosen.id);
            write(path.join(root,...pages),[...read(root,...pages),row]);
            for (const id of ids) {
                const file = [lang,c,'items',id+'.json'];
                write(path.join(root,...file),read(source,...file));
                objects++;
            }
        }
    }
    for (const lang of PUBLISHED_LANGUAGE_CODES) {
        const parts = [lang,'map','scenes.json'];
        const index = read(sampleRoot,...parts);
        const scenes = [...index.scenes].sort((a,b)=>fs.statSync(path.join(sampleRoot,lang,'map/scenes',a.id+'.json')).size -
            fs.statSync(path.join(sampleRoot,lang,'map/scenes',b.id+'.json')).size).slice(0,1);
        write(path.join(root,...parts),{...index,scenes});
        for (const scene of scenes) {
            const file = [lang,'map','scenes',scene.id+'.json'];
            write(path.join(root,...file),read(sampleRoot,...file));
        }
    }
    console.log('Sampled '+objects+' localized documents from '+CONTENT_CATEGORIES.length+' categories and a map scene.');
}
let child,logs='';
try {
    fixture(first,'initial');
    if (sampleRoot) addSample(first);
    switchTo(first);
    const probe=http.createServer(); probe.listen(0,'127.0.0.1'); await once(probe,'listening');
    const origin='http://127.0.0.1:'+probe.address().port; await new Promise(resolve=>probe.close(resolve));
    child=spawn(process.execPath,[entry],{cwd:temp,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{
        ...process.env,WIKI_DATA_ROOT:base,WIKI_UPLOAD_TOKEN:token,WIKI_SEARCH_AUTO:'1',
        NITRO_HOST:'127.0.0.1',NITRO_PORT:new URL(origin).port,
    }});
    for (const stream of [child.stderr,child.stdout]) stream.on('data',chunk=>{logs=(logs+chunk).slice(-7000)});
    async function request(route,params={},init) {
        const url=new URL(route,origin); url.search=new URLSearchParams(params);
        return fetch(url,init);
    }
    async function read(route,params={},init) {
        const res=await request(route,params,init), body=await res.text();
        assert.equal(res.status,200,route+' '+body+' '+logs);
        return JSON.parse(body);
    }
    async function until(fn,info) {
        const end=Date.now()+25_000; let error;
        while(Date.now()<end) {
            try { if(await fn()) return; } catch(e){error=e}
            if(child.exitCode!==null) break;
            await delay(100);
        }
        throw Error(info+': '+(error||'timeout')+' '+logs);
    }
    const status=()=>read('/api/admin/search',{},{headers:auth});
    const global=(q,extra={})=>read('/api/search',{q,...extra});
    await until(async()=>!!(await status()).current,'server startup');
    assert.equal((await request('/api/admin/search')).status,401);
    const one=await read('/api/book/volume-a',{q:'胡桃'}), two=await read('/api/book/volume-b',{q:'胡桃'});
    for(const obj of [one,two]) assert.deepEqual(obj.match_paths,[['info',0,'description']]);
    assert.equal((await read('/api/book/volume-a')).match_paths,undefined);
    assert.equal((await read('/api/book/volume-a',{q:'missing'})).match_paths,undefined);
    const settings=JSON.stringify({traveller:'lumine',traveller_name:'<代称>'});
    const task=await read('/api/task/secret',{q:'姐姐：{#0}',settings});
    assert.deepEqual(task.match_paths,[['talks','3','dialogs','12','content']]);
    assert.equal((await read('/api/task/secret',{q:'哥哥',settings})).match_paths,undefined);
    assert.deepEqual((await read('/api/map/catalogue',{q:'末页',offset:40})).items[0].match_paths,[['label']]);
    await until(async()=>(await status()).fresh,'automatic build');
    for (const lang of PUBLISHED_LANGUAGE_CODES) {
        const term=shardText(lang);
        const detail=await read('/api/book/volume-a',{lang,q:term});
        assert.equal(detail.info[2].description,term);
        assert.equal(detail.info[2].title,lang==='zh_hans'?'描述':'Description');
        assert.deepEqual(detail.match_paths,[['info',2,'description']]);
        const result=await global(term,{lang,category:'book'});
        assert.deepEqual(result.results.map(row=>row.href),[localized_path('/book/collection',lang)]);
        const query={q:term,category:'book',page:'collection',field:'["item","volume-a","info",2,"description"]',occ:1};
        assert.deepEqual(await read('/api/search/locate',{...query,lang}),{hit:1});
        assert.deepEqual((await global(term,{lang:lang==='en'?'ja':'en',category:'book'})).results,[]);
        const res=await request(localized_path('/book/collection',lang));
        assert.equal(res.status,200,'SSR '+lang);
        const html=await res.text();
        const tag=html.match(/<html\b[^>]*>/)?.[0];
        assert.equal(tag?.match(/\blang="([^"]+)"/)?.[1],intl_locale(lang),'HTML lang '+lang+': '+tag);
        const labels=JSON.parse(fs.readFileSync(new URL('../i18n/locales/'+(lang==='zh_hans'?lang:'en')+'.json',import.meta.url),'utf8'));
        assert.ok(html.includes(labels.menu.search),'SSR did not load the expected Wiki UI: '+lang);
        assert.ok(html.includes('href="'+localized_path('/book',lang)+'"'),'SSR navigation lost the locale: '+lang);
    }
    assert.equal((await read('/api/book/volume-a',{lang:'unsupported'})).info[2].description,shardText('zh_hans'));
    if (process.argv.includes('--locales-browser')) {
        const { ui }=await import('../tests/deployment/browser.mjs');
        const { reporter }=await import('../tests/deployment/harness.mjs');
        const report=reporter();
        await ui({origin,report,smoke:true,reference:lang=>({href:localized_path('/book/collection',lang),word:shardText(lang)})});
        assert.deepEqual(report.failures,[]);
        assert.deepEqual(report.stats,Object.fromEntries(PUBLISHED_LANGUAGE_CODES.map(lang=>[
            'ui/locales/'+lang,{passed:1,failed:0},
        ])));
        console.log('Browser smoke: search, localized routes and #hit resolution in 15 locales passed.');
    }
    if (process.argv.includes('--browser')) await (await import('./search_browser.mjs')).check_search_browser(origin);
    // The title still identifies the group, but directory-only text cannot produce a hit.
    const directory=await read('/api/books',{q:'Anthology'});
    assert.deepEqual(directory,await read('/api/books'),'directory responses ignore q');
    assert.ok(directory.every(row=>!('matches' in row) && !('match_paths' in row)));
    for(const extra of [{},{traveller:'lumine'},{view:'differences'}]){
        assert.deepEqual((await global('Anthology',extra)).results,[]);
        assert.deepEqual((await global('collection',{...extra,category:'book'})).results,[]);
    }
    const book=await global('胡桃',{category:'book'});
    assert.equal(book.indexRelease,first);assert.equal(book.stale,false);
    assert.equal(book.results.length,1);assert.equal(book.results[0].href,'/book/collection');
    assert.equal(book.results[0].name,'Anthology');
    assert.ok(book.results[0].fields.every(f=>f.kind==='item'));
    assert.deepEqual(book.results[0].fields.map(f=>f.objectId),['volume-a','volume-b']);
    assert.deepEqual(book.results[0].fields.flatMap(f=>f.ranges.map(r=>({path:f.path,...r}))),[...one.matches,...two.matches]);
    const rain=JSON.stringify({traveller:'lumine',traveller_name:'小雨'});
    const named=(await global('{#0}',{category:'book',settings:rain})).results[0].fields[0];
    assert.equal(named.text,'🙂小雨/小雨/小雨/小雨');
    assert.deepEqual(named.ranges,[{start:7,end:9},{start:10,end:12}]);
    const detail=await read('/api/book/volume-b',{q:'{#0}',settings:rain});
    const fieldPath=['info',1,'description'];
    assert.deepEqual(detail.matches,named.ranges.map(range=>({path:fieldPath,...range})));
    assert.deepEqual((await read('/api/book/volume-b',{q:'小雨',settings:rain})).matches,
        [[1,3],[4,6]].map(([start,end])=>({path:fieldPath,start,end})));
    const loc={q:'{#0}',traveller:'lumine',category:'book',page:'collection',field:JSON.stringify(['item','volume-b',...fieldPath]),occ:1};
    assert.deepEqual(await read('/api/search/locate',loc),{hit:1});
    assert.deepEqual(await read('/api/search/locate',{...loc,q:'Anthology',field:JSON.stringify(['page','collection','name'])}),{hit:null});
    assert.deepEqual(await read('/api/search/locate',{...loc,occ:2}),{hit:2});
    assert.deepEqual(await read('/api/search/locate',{...loc,occ:3}),{hit:null});
    const other=JSON.stringify({traveller:'lumine',traveller_name:'🌻{#1}<&'});
    const otherItem=await read('/api/book/volume-b',{q:'{#0}',settings:other});
    const otherGlobal=(await global('{#0}',{settings:other,category:'book'})).results[0].fields[0];
    assert.deepEqual(otherItem.match_paths,detail.match_paths);
    assert.deepEqual(otherItem.match_texts,[otherGlobal.text]);
    assert.deepEqual(otherItem.matches,otherGlobal.ranges.map(range=>({path:fieldPath,...range})));
    assert.deepEqual(otherGlobal.ranges,[{start:7,end:14},{start:15,end:22}]);
    assert.equal(otherGlobal.text,'🙂小雨/小雨/🌻{#1}<&/🌻{#1}<&');
    assert.equal((await read('/api/book/volume-b',{q:'0',settings:other})).matches,undefined);
    for(const q of ['{#','{#01}','#2']) for(const url of ['/api/search','/api/book/volume-b'])
        assert.equal((await request(url,{q})).status,400);
    assert.equal((await global('姐姐',{settings:rain})).results[0].fields[0].variants,2);
    assert.equal((await global('哥哥',{settings:rain})).results.length,0);
    assert.equal((await global('{#0}',{view:'differences'})).results.length,0);
    const different=(await global('哥哥',{view:'differences',traveller:'aether'})).results;
    assert.deepEqual(different.flatMap(page=>page.fields).map(r=>[r.variants,r.path]),[[1,['talks','3','dialogs','12','content']]]);
    assert.equal((await request('/api/search',{q:'桃',view:'unknown'})).status,400);
    const female=await global('姐姐',{lang:'en',traveller:'lumine'});
    assert.equal(female.results[0].href,'/en/travel-log/task/secret');
    assert.equal(female.results[0].fields[0].variants,2);
    assert.deepEqual(female.results[0].fields[0].path,task.match_paths[0]);
    assert.equal((await global('姐姐',{traveller:'aether'})).results.length,0);
    assert.equal((await global('哥哥',{traveller:'aether'})).results[0].fields[0].variants,1);
    assert.equal((await global('<代称>')).results.length,0);
    for (const traveller of ['aether','lumine']) {
        const rendered = await read('/api/task/secret',{lang:'en',settings:JSON.stringify({traveller})});
        const line = rendered.talks['3'].dialogs['12'].content;
        assert.match(line,/：[^/]+\/[^/]+\/[^/]+ initial$/);
        assert.equal((await global(line,{lang:'en',traveller})).results.length,0);
        const template=line.replace(/：.* initial$/,'：{#0}/{#1}/{#2} initial');
        const result=(await global(template,{lang:'en',traveller})).results[0].fields[0];
        assert.equal(result.text,line);assert.deepEqual(result.ranges,[{start:0,end:[...line].length}]);
    }
    assert.equal((await global('末页',{category:'map'})).results[0].fields[0].objectId,'map-40');
    for (const params of [{q:' '},{q:'a',limit:0},{q:'a',category:'fake'},{q:'a',traveller:'unknown'}])
        assert.equal((await request('/api/search',params)).status,400);
    assert.equal((await fetch(origin+'/api/book/volume-a?q=x&q=y')).status,400);
    fixture(broken,'incomplete','fr');switchTo(broken);
    assert.equal((await request('/api/book/volume-a',{lang:'fr'})).status,500,'Missing French payload must not fall back');
    assert.equal((await read('/api/book/volume-a',{lang:'en'})).info[2].description,shardText('en'));
    const rebuild=()=>request('/api/admin/search',{},{method:'POST',headers:auth});
    assert.equal((await rebuild()).status,202);
    await until(async()=>(await status()).failedRelease===broken,'failure recorded');
    const stale=await global('胡桃');assert.equal(stale.stale,true);assert.equal(stale.indexRelease,first);
    fixture(second,'replacement');switchTo(second);
    assert.equal((await rebuild()).status,202);
    await until(async()=>(await status()).fresh,'new index installed');
    assert.equal((await global('replacement')).indexRelease,second);
    // Always a small, synthetic corpus here, even with --sample.
    await check_search_regex({read,request});
    assert.equal((await global('initial')).results.length,0);
    if(process.argv.includes('--real-quest')){
        const id='an_ark_that_used_to_be_a_soul', real='e'.repeat(64);
        fixture(real,'real sample');
        const root=path.join(publish,'releases',real);
        const json=file=>JSON.parse(fs.readFileSync(file,'utf8'));
        const ids=path.join(root,'common/task/ids.json');write(ids,[...json(ids),id]);
        // The additional, explicitly requested bilingual quest witness uses a
        // local legacy sample. The surrounding index fixture still has all locales.
        for(const lang of ['zh_hans','en']){
            const dest=path.join(root,lang,'task'), source=path.join('data',lang,'task');
            const row=json(path.join(source,'pages.json')).find(x=>x.id===id);
            assert.ok(row);write(path.join(dest,'pages.json'),[...json(path.join(dest,'pages.json')),row]);
            write(path.join(dest,'items',id+'.json'),json(path.join(source,'items',id+'.json')));
        }
        switchTo(real);
        assert.equal((await rebuild()).status,202);
        await until(async()=>(await status()).fresh && (await global('庭院')).indexRelease===real,'real quest release');
        await (await import('./search_browser.mjs')).check_real_quest(origin,id);
    }
    console.log('Compiled search HTTP: 15 locales, SSR, both travellers, hidden dialogue, composite members, map pagination, authenticated rebuild and atomic replacement passed.');
} finally {
    if(child && child.exitCode===null && child.signalCode===null) { const ended=once(child,'exit');child.kill();await ended; }
    assert.equal(path.dirname(temp),os.tmpdir());assert.ok(path.basename(temp).startsWith('wiki-search-'));
    fs.rmSync(temp,{recursive:true,force:true});
}
