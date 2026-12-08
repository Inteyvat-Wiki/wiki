import assert from 'node:assert/strict';
import { createJiti } from 'jiti';
import { createSSRApp, h,reactive } from 'vue';
import { renderToString } from '@vue/server-renderer';
const j=createJiti(import.meta.url,{fsCache:false,alias:{'~~':process.cwd()}});
const {parse_inline_text}=await j.import('../app/utils/inline_text.ts');
const {make_session,field_hit,inherit_field,route_session,hit_position}=await j.import('../app/utils/page_search.ts');
const {resolve_page_relations}=await j.import('../shared/entry_page.ts');
const {ordinal,hit_fragment,fragment_ordinal}=await j.import('../app/utils/search_fragment.ts');
const {find_ranges,result_snippets,marked_nodes,visible_text}=await j.import('../app/utils/search_highlight.ts');
const samples=result_snippets('🙂花花---花',[{start:1,end:2},{start:2,end:3},{start:6,end:7}],1);
assert.deepEqual(samples.map(s=>s.marks.map(m=>[m.label,m.occurrence])),[[['花',1],['花',2]],[['花',3]]]);
assert.equal(samples[0].marks[0].before,'🙂');assert.equal(samples[0].after,'-…');
const raw='<b>Cafe\u0301</b><br>  桃 &lt;mark&gt; 🙂';
const nodes=parse_inline_text(raw), text=visible_text(nodes);
const rr=find_ranges(text,'CAFÉ 桃');
assert.equal(rr.length,1);assert.equal(text.slice(rr[0].start,rr[0].end),'Cafe\u0301\n  桃');
const html=await renderToString(createSSRApp({render:()=>h('div',marked_nodes(nodes,rr,'field',()=>null))}));
assert.equal(html.match(/data-wiki-hit="field:0"/g).length,2);
assert.match(html,/&lt;mark&gt;/);
assert.deepEqual(find_ranges('一一一一','一一'),[{start:0,end:2},{start:2,end:4}]);
const meta=(path,text,spans)=>({match_paths:[path],match_texts:[text],matches:spans.map(([start,end])=>({path,start,end}))});
const session=make_session('桃','book','group'), a={info:[{text:'桃子桃',type:'桃'}],...meta(['info',0,'text'],'桃子桃',[[0,1],[2,3]])},
      b=structuredClone(a), pristine=JSON.stringify(a);
session.set_members(['a','b']);
assert.equal(session.ready.value,false,'a directory does not supply search hits');
session.accept('item','b',b);session.accept('item','a',a);
assert.deepEqual(session.occurrences.value.map(o=>[o.field.id,o.index,o.itemHit]),[['a',0,1],['a',1,2],['b',0,1],['b',1,2]]);
assert.equal(hit_position(session.occurrences.value,{hash:'#hit=1',query:{q:'桃',item:'b'}}),2);
assert.equal(hit_position(session.occurrences.value,{hash:'#hit=2',query:{q:'桃',item:'b'}}),3);
assert.equal(hit_position(session.occurrences.value,{hash:'#hit=3',query:{q:'桃',item:'b'}}),-1);
assert.equal(field_hit([reactive(a).info[0],'text']).id,'a');
assert.equal(field_hit([a.info[0],'type']),undefined);assert.equal(JSON.stringify(a),pristine);
const owner={}; const route={path:'/en/book/group',query:{q:'桃'}};
assert.notEqual(route_session(owner,route),route_session(owner,{...route,query:{q:'花'}}));
// Two members with the same text remain distinct; a directory never adds a third hit.
assert.equal(hit_position(session.occurrences.value,{hash:'',query:{field:JSON.stringify(['page','a','info',0,'text'])}}),-1);
assert.equal(ordinal('-3'),undefined);assert.equal(ordinal('2'),2);
assert.equal(fragment_ordinal(hit_fragment(42)),42);
for (const hash of ['#skills','#hit=0','#hit=01','#hit=-1','#hit=9007199254740992','#hit=2x'])
    assert.equal(fragment_ordinal(hash),undefined);
const fieldQuery={...route.query,field:session.occurrences.value[0].field.key,occ:'1'};
assert.equal(hit_position(session.occurrences.value,{hash:'#hit=2',query:fieldQuery}),1);
assert.equal(hit_position(session.occurrences.value,{hash:'#skills',query:fieldQuery}),-1);
assert.equal(hit_position(session.occurrences.value,{hash:'',query:fieldQuery}),0);
assert.equal(route_session(owner,route),route_session(owner,{...route,hash:'#hit=2'}));
assert.equal(route_session(owner,route),route_session(owner,{...route,query:{...route.query,traveller:'aether'},hash:'#hit=3'}));
const relatedPath=['relations',0,'name'];
const record={relations:[{category:'misc',id:'stage-2',name:'源名称',role:'achievement'}],...meta(relatedPath,'源名称',[[1,3]])};
const relatedSession=make_session('名称','misc','collection');
relatedSession.accept('item','collection',record);
const resolved=resolve_page_relations(record,[{id:'stage-2',group:{id:'canonical'}}],'misc',
    (target,source)=>inherit_field(target,'name',source));
assert.equal(resolved.relations[0].id,'canonical');
const relatedHit=field_hit([resolved.relations[0],'name']);
assert.deepEqual(relatedHit?.path,relatedPath);
assert.equal(relatedHit,field_hit([record.relations[0],'name']));
const {grouped_target_route}=await j.import('../app/utils/grouped_navigation.ts');
assert.deepEqual(
    grouped_target_route('/material', 'agate-group', true, { id: 'agate_sliver', isGroup: false }, { query: { q: '火', regex: '1' }, hash: '#hit=2' }),
    { path: '/material/agate-group', query: { q: '火', regex: '1', item: 'agate_sliver' }, hash: '#hit=2' },
);
assert.deepEqual(
    grouped_target_route('/material', 'agate_chunk', false, { id: 'agate-group', isGroup: true }, { query: { q: '火', item: 'agate_chunk' }, hash: '#hit=2' }),
    { path: '/material/agate_chunk', query: { q: '火' }, hash: '#hit=2' },
);
assert.deepEqual(
    grouped_target_route('/material', 'agate_sliver', false, { id: 'agate-group', isGroup: true }, { query: { q: '火', item: 'agate_chunk' }, hash: '#hit=2' }),
    { path: '/material/agate_sliver', query: { q: '火' }, hash: '' },
);
assert.deepEqual(
    grouped_target_route('/material', 'agate_chunk', false, { id: 'agate_sliver', isGroup: false }, { query: { q: '火' }, hash: '#hit=1' }),
    { path: '/material/agate_chunk', query: { q: '火' }, hash: '' },
);
console.log('Page search UI: exact object/array paths, identical sibling text, Unicode/whitespace ranges, split marks, escaping and route lifetime passed.');
