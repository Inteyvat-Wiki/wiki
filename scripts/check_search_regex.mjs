import assert from 'node:assert/strict';

// Black-box checks on check_search_http's second (synthetic-only) release.
export async function check_search_regex({read,request}) {
    const site=(q,category,extra={})=>read('/api/search',{q,category,regex:1,...extra});
    const book='/api/book/volume-b', quest='/api/task/fork', scene='/api/map/scenes/regex-isle';
    const record='/api/map/catalogue', locate='/api/search/locate';
    const description=['info',0,'description'], names=['info',1,'description'];
    const fork=['talks','1','dialogs','5','content'], dead=['narrations','dead','dialogs','1','content'];
    const target={category:'book',page:'collection',field:JSON.stringify(['item','volume-b',...description]),occ:1};
    const rx=q=>({regex:1,q});
    const spans=pairs=>pairs.map(([start,end])=>({start,end}));
    // Check the complete field set and ranges independently on both sides, not just hit counts.
    function sameFields(detail,fields,expected) {
        assert.equal(fields.length,expected.length);
        assert.equal(detail.match_paths?.length??0,expected.length);
        assert.equal(detail.matches?.length??0,expected.reduce((n,[,,pairs])=>n+pairs.length,0));
        for(const [path,text,pairs] of expected){
            const same=p=>JSON.stringify(p)===JSON.stringify(path);
            const i=detail.match_paths.findIndex(same), field=fields.find(f=>same(f.path));
            assert.ok(i>=0 && field,'missing field '+JSON.stringify(path));
            assert.equal(detail.match_texts[i],text);assert.equal(field.text,text);
            assert.deepEqual(field.ranges,spans(pairs));
            assert.deepEqual(detail.matches.filter(m=>same(m.path)),spans(pairs).map(r=>({path,...r})));
        }
    }
    const term='胡[桃]';
    assert.equal((await read(book,{q:term})).matches,undefined);
    assert.deepEqual((await read('/api/search',{q:term,category:'book'})).results,[]);
    assert.deepEqual(await read(locate,{...target,q:term}),{hit:null});
    const [group]=(await site(term,'book')).results;
    assert.equal(group.pageId,'collection');
    assert.deepEqual(group.fields.map(f=>f.objectId).sort(),['volume-a','volume-b']);
    for(const id of ['volume-a','volume-b'])
        sameFields(await read('/api/book/'+id,rx(term)),group.fields.filter(f=>f.objectId===id),
            [[description,'胡桃 '+id,[[0,2]]]]);
    assert.deepEqual(await read(locate,{...target,...rx(term)}),{hit:2});

    const line='Quest needle fork / Quest needle fork';
    async function checkQuest(q,expected){
        const {results}=await site(q,'task');
        assert.deepEqual(results.map(r=>r.pageId),expected.length?['fork']:[]);
        sameFields(await read(quest,rx(q)),results.flatMap(r=>r.fields),expected);
    }
    await checkQuest('Quest needle (fork|dead)',[[fork,line,[[0,17],[20,37]]],[dead,'Quest needle dead',[[0,17]]]]);
    await checkQuest(' fork ',[[fork,line,[[12,18]]]]); // neither trim the term nor collapse spaces
    await checkQuest('Quest  needle',[]);
    await checkQuest('quest needle fork',[]);
    assert.ok((await read(quest,{q:'quest needle fork'})).matches.length);
    await checkQuest('Quest needle fork|$',[[fork,line,[[0,17],[20,37]]]]);

    const settings=JSON.stringify({traveller:'lumine',traveller_name:'Named🌙',wanderer_name:'W🌟',littleone_name:'L🌻'});
    const slot='{#0}+', slotFields=(await site(slot,'book',{settings})).results[0].fields;
    sameFields(await read(book,{...rx(slot),settings}),slotFields,[[names,'🙂小雨/小雨/Named🌙/Named🌙',[[7,13],[14,20]]]]);
    const atom='小雨/./{#0}$'; // a wildcard consumes one template atom, not one brace or display character
    sameFields(await read(book,{...rx(atom),settings}),(await site(atom,'book',{settings})).results[0].fields,
        [[names,'🙂小雨/小雨/Named🌙/Named🌙',[[4,20]]]]);
    for(const q of ['Named','[0-2]']){
        sameFields(await read(book,{...rx(q),settings}),(await site(q,'book',{settings})).results.flatMap(r=>r.fields),[]);
    }
    const triple='{#0}/{#1}/{#2}', path=['talks','3','dialogs','12','content'];
    sameFields(await read('/api/task/secret',{...rx(triple),settings}),(await site(triple,'task',{settings})).results[0].fields,
        [[path,'姐姐：Named🌙/W🌟/L🌻 replacement',[[3,15]]]]);

    // No extractable literal does not make an expression invalid or over-budget on this dataset.
    await checkQuest('^',[]);
    const wide=(await site('.*','book')).results;
    assert.deepEqual(wide.map(p=>p.pageId),['collection']);
    const title=wide[0].fields.find(f=>f.objectId==='volume-b' && f.path.length===1 && f.path[0]==='name');
    assert.deepEqual(title?.ranges,spans([[0,8]]));
    for(const field of wide.flatMap(p=>p.fields)){
        assert.ok(field.ranges.length);
        assert.ok(field.ranges.every(r=>r.end>r.start),'zero-length match in '+field.text);
    }

    for(const [q,kind,id,route,params,text,pairs] of [
        ['Regex [I]sle','scene','regex-isle',scene,{},'🙂Regex Isle',[[1,11]]],
        ['末页[地]名','record','map-40',record,{offset:40},'末页地名',[[0,4]]],
    ]){
        const body=await read(route,{...rx(q),...params}), results=(await site(q,'map')).results;
        assert.deepEqual(results.map(p=>p.pageId),[kind+'/'+id]);
        assert.deepEqual(results[0].fields.map(f=>[f.kind,f.objectId]),[[kind,id]]);
        sameFields(kind==='scene'?body:body.items[0],results[0].fields,[[['label'],text,pairs]]);
        const mapTarget=kind==='scene'?{scene:id,x:0,z:0}:{record:id};
        assert.deepEqual(await read(locate,{...mapTarget,...rx(q),category:'map',field:JSON.stringify([kind,id,'label']),occ:1}),{hit:1});
    }
    // Page 37 matches both travellers on the same path, with different wording.
    const lane='Regex lane (dawn|dusk)';
    for(const [traveller,view,expected] of [
        ['aether',undefined,['map-37','map-38']],
        ['aether','differences',['map-38','map-39']],
        ['lumine','differences',['map-39','map-38']],
    ]){
        const pages=offset=>site(lane,'map',{traveller,...(view && {view}),offset,limit:1});
        for(const [offset,id] of expected.entries()){
            const page=await pages(offset);
            assert.equal(page.offset,offset);assert.equal(page.hasMore,offset===0);
            assert.deepEqual(page.results.map(r=>r.pageId),['record/'+id]);
            const female=id==='map-39', text='Regex lane '+(female?'dusk':'dawn');
            const body=await read(record,{id,...rx(lane),settings:JSON.stringify({traveller:female?'lumine':'aether'})});
            const fields=page.results[0].fields;
            assert.deepEqual(fields.map(f=>[f.objectId,f.variants]),[[id,female?2:1]]);
            sameFields(body.items[0],fields,[[['description'],text,[[0,15]]]]);
        }
        const end=await pages(2);
        assert.deepEqual(end.results,[]);assert.equal(end.hasMore,false);
    }
    for(const q of ['[','(Quest)\\1','Quest(?= needle)','(?<=Quest) needle']){
        for(const [route,params] of [[book,{}],[scene,{}],[record,{id:'map-40'}],['/api/search',{}],[locate,target]]){
            const res=await request(route,{...params,...rx(q)});
            await res.arrayBuffer();
            assert.equal(res.status,400,route+' accepted '+q);
        }
    }
    // A syntax error must not poison the next good query or location lookup.
    assert.equal((await site(term,'book')).results[0].fields.length,2);
    assert.deepEqual(await read(locate,{...target,...rx(term)}),{hit:2});
}
