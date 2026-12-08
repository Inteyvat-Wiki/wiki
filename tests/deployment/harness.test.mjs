import test from 'node:test';
import assert from 'node:assert/strict';
import { client, contracts, locales, options, reporter } from './harness.mjs';
import { api, contentCategory, maps } from './api.mjs';

const validate=contracts();
const book={name:'sample',icon:'',star:null,type:null,info:[{title:'title',type:'text-list',description:['text']}]};
test('smoke uses each shard’s name and checks its search URL and occurrence, without crawling',async()=>{
    const names=locales.map((lang,i)=>'name-'+i+'-'+lang);
    const requested=[],report=reporter();
    const get=async(path,params)=>{
        if(path==='/api/menu')return {sample:{}};
        if(path==='/api/map/task_dependencies')return {};
        const {lang,q}=params;
        const name=names[locales.indexOf(lang)];
        assert(name,'Unrecognized locale');
        requested.push([lang,path]);
        if(path==='/api/character/hu_tao')return {name};
        assert.equal(q,name);
        if(path==='/api/search')return {stale:false,results:[{pageId:'hu_tao',
            href:(lang==='zh_hans'?'':'/'+lang)+'/character/hu_tao',
            fields:[{kind:'item',objectId:'hu_tao',path:['name']}]}]};
        assert.equal(path,'/api/search/locate');
        assert.equal(params.page,'hu_tao');
        assert.equal(params.field,'["item","hu_tao","name"]');
        return {hit:1};
    };
    await api({get,report,validate(){},smoke:true});
    assert.deepEqual(report.failures,[]);
    assert.equal(locales.length,15);
    assert.deepEqual(requested,locales.flatMap(lang=>['/api/character/hu_tao','/api/search','/api/search/locate'].map(path=>[lang,path])));
});
test('uses public nested response types, not just name or a shallow guard',()=>{
    validate('details',book,'book');
    assert.throws(()=>validate('details',{...book,info:[{...book.info[0],description:[7]}]},'book'),/info\/0/);
    assert.throws(()=>validate('pages',book,'book'));
});
test('directory members (including hidden, grouped and related), once each, despite a broken sibling',async()=>{
    const page={id:'group',name:'heading',icon:'',set:'books',star:null,show:false,items:['book_a','broken'],related_items:['shared']};
    const requested=[],report=reporter();
    const get=async(path,{lang})=>{
        assert.equal(lang,'en');
        if(path==='/api/books')return [page,{...page,id:'second',show:true,items:['shared','book_b','../bad'],related_items:[]}];
        requested.push(path);if(path.endsWith('/broken'))throw Error('HTTP 500');
        return book;
    };
    await contentCategory({category:'book',lang:'en',get,report,validate,concurrency:2});
    assert.deepEqual(requested.sort(),['book_a','book_b','broken','shared'].map(id=>'/api/book/'+id));
    assert.deepEqual(report.stats['en/book/details'],{passed:3,failed:1});
    assert.deepEqual(report.stats['en/book/rows'],{passed:1,failed:1});
});
test('malformed map record fails individually; subsequent pages and exact-id filters still run',async()=>{
    const row={kind:'map-place',label:'',description:'',texts:[],relations:[],issues:[],details:[]};
    const items=Array.from({length:41},(_,i)=>({...row,id:'r'+i}));
    items[10].details=123;
    const report=reporter(),offsets=[],filtered=[];
    const get=async(path,params)=>{
        if(path==='/api/map/scenes')throw Error('index unavailable'); // catalogue is independent
        if(params.id){filtered.push(params.id);return {schema:1,total:1,offset:0,items:[items.find(r=>r.id===params.id)]};}
        offsets.push(params.offset);
        return {schema:1,total:items.length,offset:params.offset,items:items.slice(params.offset,params.offset+40)};
    };
    await maps({lang:'en',get,report,validate,concurrency:1});
    assert.deepEqual(offsets,[0,40]);assert.deepEqual(filtered,['r0']);
    assert.deepEqual(report.stats['en/map/records'],{passed:40,failed:1});
    assert.match(report.failures.find(f=>f.group==='en/map/records').subject,/r10/);
});
test('bad scene metadata or an unavailable middle batch do not hide later objects',async()=>{
    const row={id:'',kind:'point',label:'',description:'',details:[],issues:[],texts:[],relations:[]};
    const items=Array.from({length:81},(_,i)=>({...row,id:'point-'+i}));
    const index={schema:1,scenes:[{id:'first',label:9},{id:'second',label:'Second',
        counts:{overlays:0,markers:0,regions:0,layers:0}}]};
    const report=reporter(),visited=[];
    const get=async(path,{id,offset})=>{
        if(path==='/api/map/scenes')return index;
        if(path.startsWith('/api/map/scenes/')){visited.push(path);throw Error('fixture: no scene detail');}
        if(id)return {schema:1,total:1,offset:0,items:[items[0]]};
        if(offset===40)throw Error('fixture: unavailable page');
        return {schema:1,total:81,offset,items:items.slice(offset,offset+40)};
    };
    await maps({lang:'en',get,report,validate,concurrency:1});
    assert.deepEqual(visited,['/api/map/scenes/first','/api/map/scenes/second']);
    assert.deepEqual(report.stats['en/map/index-rows'],{passed:1,failed:1});
    assert.deepEqual(report.stats['en/map/catalogue'],{passed:2,failed:1});
    assert.deepEqual(report.stats['en/map/records'],{passed:41,failed:0});
});
test('checks status, JSON, pinned deployment and request origin',async()=>{
    const origin='https://wiki.example',body=(release,status=200,type='application/json')=>new Response('{}',
        {status,headers:{'Content-Type':type,'x-inteyvat-data-release':release}});
    const queue=[body('legacy'),body('legacy',500),body('legacy',200,'text/html'),body(''),body('a'.repeat(64))];
    const get=client(origin,async url=>{assert.equal(url.pathname,'/api/books');return queue.shift();});
    assert.deepEqual(await get('/api/books'),{});
    for(const error of [/HTTP 500/,/text\/html/,/Missing or changed/,/Missing or changed/])
        await assert.rejects(get('/api/books'),error);
    await assert.rejects(get('https://another.example/'));
});
test('scope and concurrency must be explicit and bounded',()=>{
    assert.equal(options(['https://wiki.example']).phase,'all');
    assert.equal(options(['https://wiki.example','--smoke','--phase','api']).smoke,true);
    assert.throws(()=>options(['https://wiki.example/path']));
    assert.throws(()=>options(['https://wiki.example','--concurrency','20']));
    assert.throws(()=>options(['https://wiki.example','--case','map-default']));
    assert.throws(()=>options(['https://wiki.example','--report',import.meta.filename]),/already exists/);
    assert.equal(options(['https://wiki.example','--phase','ui','--case','map-default']).caseName,'map-default');
});
