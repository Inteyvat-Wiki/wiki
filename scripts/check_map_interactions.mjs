// Against a running local Wiki; intercept only this browser's map reads. No game release is required.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.WIKI_TEST_PLAYWRIGHT || 'playwright');
const origin=process.argv[2] || 'http://localhost:4000';
const bounds=[{x:-800,y:-800},{x:800,y:800}], image='/favicon-32x32.png';
const detailImage='/images/map/cross-scene-entries/detail-test.png';
const predicate=[{type:'selected',key:'chapter',values:['fulfilled']}];
const scene={schema:1,id:'teyvat',label:'Map',bounds,issues:[],regions:[],
    areas:[{id:'area',recordId:'area',level:1,polygons:[],label:'Old name',description:'',
        labelVariants:[{label:'New name',condition:predicate,completionEvidence:'inferred'}]}],
    // Marker B lies closer to group A's center. Choosing the camera group would display the wrong floor.
    layers:['a','b'].map(id=>({id,groupId:id,order:1,label:'Floor '+id})),
    overlays:['a','b'].map((id,i)=>({id,kind:'layer',layerId:id,image,label:id,zIndex:i,
        bounds:[{x:i*300-800,y:-800},{x:i*300+800,y:800}]})),
    markers:[{id:'layered',kind:'place',label:'Layered place',description:'Popup stays open',position:{x:40,y:40},layerId:'b',icon:image},
        {id:'other',kind:'place',label:'Place A',description:'',position:{x:-160,y:120},layerId:'a',icon:image},
        {id:'surface',kind:'teleport',label:'Surface waypoint',description:'On the surface',position:{x:-200,y:-250},icon:image},
        {id:'entrance',recordId:'entrance',kind:'cross-scene-entry',label:'Map entrance',description:'Entrance description',
            position:{x:-180,y:350},icon:image,image:detailImage,destination:'destination'},
        ...['point','viewpoint'].map(kind=>({id:kind,kind,label:'Old name',description:'',position:{x:5,y:5},icon:image})),
        {id:'text',kind:'label',label:'Old name',description:'',position:{x:-40,y:10},
            labelVariants:[{label:'New name',condition:predicate,completionEvidence:'inferred'}]},
        {id:'text-copy',kind:'label',label:'Old name',description:'',position:{x:-40.21,y:10.42},
            labelVariants:[{label:'New name',condition:predicate,completionEvidence:'inferred'}]}],
    maskGroups:[{id:'name-group',label:'Name group',position:{x:-40,y:10},overlayIds:[],conditionIds:[],renameIds:['text','text-copy','area']}],
    layerMarkerIcons:{normal:image,active:'/favicon-96x96.png'},
    states:[{id:'chapter',label:'Test quest',options:[{id:'fulfilled',label:'Done'},{id:'unfulfilled',label:'Pending'}],
        taskCondition:{id:'quest-step',type:'step',task:'test',step:1,state:'finished',title:'Test quest',subtitle:''}}]};
const browser=await chromium.launch({executablePath:process.env.WIKI_TEST_BROWSER,headless:true});
try {
    const page=await browser.newPage({viewport:{width:1200,height:800},reducedMotion:'reduce'});
    const destination={...scene,id:'destination',label:'Destination map',markers:[],layers:[],overlays:[],areas:[],maskGroups:[]};
    const responses={'/api/map/scenes':{schema:1,scenes:[{id:scene.id,label:scene.label},{id:destination.id,label:destination.label}]},
        '/api/map/task_dependencies':{schema:1,sameTaskOrder:'ascending',edges:[]},'/api/map/scenes/teyvat':scene,
        '/api/map/scenes/destination':destination,
        '/api/map/catalogue':{schema:1,total:1,offset:0,items:[{id:'entrance',kind:'cross-scene-entry',label:'Map entrance',
            description:'Entrance description',relations:[],texts:[],details:[],issues:[]}]}};
    let detailRequests=0;
    await page.route(`**${detailImage}`,async route=>{
        detailRequests++;
        await route.fulfill({response:await page.request.get(origin+'/favicon-96x96.png')});
    });
    await page.route('**/api/map/**',r=>{
        const body=responses[new URL(r.request().url()).pathname];
        return body ? r.fulfill({json:body}) : r.continue();
    });
    await page.goto(origin+'/map?scene=teyvat&x=0&z=0');
    const marker=page.locator('.leaflet-marker-icon[title="Layered place"]');
    await marker.waitFor();
    assert.ok(await page.locator('.scene-select input').evaluate(el=>el.readOnly));
    const picker=page.locator('.floor-select'), canvas=page.locator('.leaflet-container');
    const surface='地表 / 选择楼层';
    async function chooseFloor(name) {
        await picker.click(); await page.getByRole('option',{name,exact:true}).click();
    }
    const selected=name=>picker.getByText(name,{exact:true}).waitFor();
    // Dropdown selections survive a keyboard pan well outside the 1024-unit discovery radius.
    await chooseFloor('Floor a'); await selected('Floor a');
    await canvas.focus();
    for(let i=0;i<5;i++) {
        await canvas.press('Shift+ArrowDown');
        await page.waitForFunction(()=>!document.querySelector('.leaflet-pan-anim'));
    }
    await selected('Floor a');
    await chooseFloor(surface); await picker.waitFor({state:'hidden'});
    // Start at A again; B's marker explicitly selects its own overlapping group.
    await page.reload(); await marker.waitFor();
    await marker.click();
    await page.locator('.floor-select').getByText('Floor b',{exact:true}).waitFor();
    await page.locator('[class*="map-focus-pane"] [data-map-floor-id="b"]').waitFor({state:'attached'});
    await page.locator('.leaflet-popup-content').getByText('Popup stays open').waitFor();
    assert.match(await marker.locator('.map-marker-layer-badge').getAttribute('src'),/96x96/);
    await page.locator('.leaflet-popup-close-button').click();
    const label=page.locator('.leaflet-tooltip.map-place-label');
    await label.filter({hasText:'New name'}).waitFor();
    assert.equal(await label.filter({hasText:'New name'}).count(),1,'overlapping labels should draw only once');
    async function find(name){
        await page.getByRole('button',{name:'地图设置',exact:true}).click();
        const drawer=page.getByRole('dialog',{name:'地图设置'});
        const options=drawer.locator('section[aria-labelledby="map-markers-heading"]');
        await options.getByText('地点图标',{exact:true}).waitFor();
        assert.equal(await options.getByText(/^(其他地点|观景点)$/).count(),0);
        await drawer.locator('#map-place-search').fill(name);
        const results=drawer.locator('.map-results button').getByText(name,{exact:true});
        await results.nth(2).waitFor();
        assert.equal(await results.count(),3,'both source labels and the area remain searchable');
        await page.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});
    }
    await find('New name');
    await page.getByRole('button',{name:'查看地图条件',exact:true}).click();
    const conditions=page.getByRole('dialog',{name:'查看地图条件'});
    const pin=page.getByRole('button',{name:'Name group',exact:true});
    await pin.waitFor(); assert.equal(await conditions.count(),0);
    await pin.click();
    const notes=conditions.getByText('Old name → New name（推断在第 1 步完成后更名）',{exact:true});
    await notes.waitFor(); assert.equal(await notes.count(),1);
    await conditions.locator('label:has(input[value=unstarted])').click();
    await label.filter({hasText:'Old name'}).waitFor();
    await label.filter({hasText:'New name'}).waitFor({state:'detached'}); // Leaflet fades out the retired tooltip.
    await page.keyboard.press('Escape');await conditions.waitFor({state:'hidden'});
    await find('Old name');
    const boundsOnScreen=await canvas.boundingBox(); assert.ok(boundsOnScreen);
    const x=boundsOnScreen.x+boundsOnScreen.width/2+120, y=boundsOnScreen.y+boundsOnScreen.height/2;
    await page.mouse.move(x,y); await page.mouse.down(); await page.mouse.move(x+24,y,{steps:8}); await page.mouse.up();
    await page.waitForFunction(()=>!document.querySelector('.leaflet-pan-anim'));
    await selected('Floor b');
    await page.locator('[class*="map-focus-pane"] [data-map-floor-id="b"]').waitFor({state:'attached'});
    await picker.click(); await page.getByRole('option',{name:'Floor b',exact:true}).waitFor();
    assert.equal(await page.getByRole('option',{name:'Floor a',exact:true}).count(),0);
    await page.keyboard.press('Escape');
    await page.locator('.leaflet-marker-icon[title="Place A"]').click(); await selected('Floor a');
    await page.locator('.leaflet-popup-close-button').click();
    await marker.click(); await selected('Floor b');
    await page.locator('.leaflet-marker-icon[title="Surface waypoint"]').click();
    await selected(surface);
    await page.locator('.leaflet-popup-content').getByText('On the surface',{exact:true}).waitFor();
    await page.locator('[class*="map-focus-pane"] [data-map-floor-id]').waitFor({state:'detached'});
    await picker.click(); await page.getByRole('option',{name:'Floor a',exact:true}).waitFor();
    assert.equal(await page.getByRole('option',{name:'Floor b',exact:true}).count(),0);
    console.log('Map floors: pinned across keyboard and drag; explicit marker switches group; surface resumes nearby discovery.');
    console.log('Map UI: read-only scene picker, explicit floor over nearest group, retained popup, live task labels and search passed.');
    await page.goto(origin+'/map?scene=teyvat&x=0&z=0');
    const entrance=page.locator('.leaflet-marker-icon[title="Map entrance"]');
    await entrance.click();
    const popup=page.locator('.leaflet-popup-content');
    await popup.getByText('Entrance description',{exact:true}).waitFor();
    assert.equal(await popup.locator('img').count(),0);
    assert.equal(detailRequests,0,'Opening the entrance must not request its detail picture');
    await popup.getByRole('button',{name:'查看相关资料',exact:true}).click();
    const details=page.locator('.map-record');
    const picture=details.locator(`img[src="${detailImage}"]`);
    await picture.waitFor();
    assert.ok(await picture.evaluate(async el=>{await el.decode();return el.naturalWidth>0;}));
    assert.equal(detailRequests,1);
    await page.keyboard.press('Escape');
    await details.waitFor({state:'hidden'});
    await popup.getByRole('button',{name:'查看地图',exact:true}).click();
    await page.locator('.scene-select').getByText('Destination map',{exact:true}).waitFor();
    await entrance.waitFor({state:'detached'});
    console.log('Map entrances: detail picture loads only in the related-record drawer, and the map link still opens its destination.');
} finally {await browser.close();}
