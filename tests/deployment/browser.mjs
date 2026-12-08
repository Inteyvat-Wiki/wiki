import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { intl_locale, localized_path, split_locale_path } from '../../shared/i18n.ts';
import { CONTENT_CATEGORIES, locales, referencePath } from './harness.mjs';

const travel={chapter_group:'chapters', task:'tasks', quest_item:'quest_item', npc:'npcs'};
const view=category=>travel[category]?'/travel-log?view='+travel[category]:'/'+category.replaceAll('_','-');
const grid='.directory-grid a[href]';
const show=(p,s)=>p.waitForSelector(s,{visible:true});
async function click(p,s){
    try{await p.locator(s).click();}
    catch(e){throw Error('Click '+s+': '+e.message);}
}
async function openSelect(p,root){
    await click(p,root+' .el-select__wrapper');
    const popup=await p.$eval(root+' [role=combobox]',el=>'#'+CSS.escape(el.getAttribute('aria-controls')));
    await show(p,popup+' [role=option]');return popup;
}
async function fill(p,s,value){await click(p,s);const modifier=process.platform==='darwin'?'Meta':'Control';
    await p.keyboard.down(modifier);await p.keyboard.press('a');await p.keyboard.up(modifier);
    await p.keyboard.press('Backspace');if(value)await p.keyboard.type(value);}
async function goto(p,url){const res=await p.goto(url,{waitUntil:'domcontentloaded'});assert.equal(res?.status(),200,'Document '+url);}
async function query(p,key,value){await p.waitForFunction((k,v)=>new URL(location.href).searchParams.get(k)===v,{},key,value);}
async function distinctCard(p,n,category){
    await show(p,grid);
    const links=await p.$$(grid), a=links[n];assert(a,'Missing representative '+(n+1));
    const [href,selector]=await a.evaluate(el=>[el.href,'a[href="'+CSS.escape(el.getAttribute('href'))+'"]']);
    assert.equal(new URL(href).origin,new URL(p.url()).origin);
    const slug=category.replaceAll('_','-');
    const base=travel[category]?'/travel-log/'+(category==='chapter_group'?'chapter':slug):'/'+slug;
    const target=split_locale_path(new URL(href).pathname);
    assert.equal(target.locale,split_locale_path(new URL(p.url()).pathname).locale,'Detail link changed locale');
    assert(target.path.startsWith(base+'/'),'Unexpected detail route: '+href);
    await click(p,'.directory-grid '+selector);
    await p.waitForFunction(url=>location.pathname===new URL(url).pathname,{},href);
    // Require loaded detail content, not just the navigation shell or prefilled browser title.
    await p.waitForFunction(el=>!el.isConnected,{},a);
    await show(p,'.page-content .el-card');
    await p.waitForFunction(()=>!!document.querySelector('.page-content')?.innerText.trim());
}
async function clearRoundTrip(p) {
    const input='.directory-search-field input';await show(p,grid);
    await fill(p,input,'zz-no-such-acceptance-entry-9876');
    await p.waitForFunction(s=>!document.querySelector(s),{},grid);
    await fill(p,input,'');await show(p,grid);
}
function observe(p,origin) {
    const faults=new Set();let seen=0;
    const bad=text=>{seen++;if(faults.size<6)faults.add(String(text).slice(0,240));};
    p.on('pageerror',e=>bad('pageerror '+e.message));
    p.on('error',e=>bad('browser '+e.message));
    p.on('console',m=>{if(m.type()==='error'||(/hydrat(?:ion|e).*mismatch/i.test(m.text())))bad('console '+m.text());});
    p.on('response',r=>{if(r.url().startsWith(origin+'/')&&r.status()>=400)bad('HTTP '+r.status()+' '+new URL(r.url()).pathname);});
    p.on('requestfailed',r=>{const why=r.failure()?.errorText;if(r.url().startsWith(origin+'/')&&why!=='net::ERR_ABORTED')bad('network '+why+' '+new URL(r.url()).pathname);});
    return ()=>seen ? seen+' browser event(s): '+[...faults].join('; '):'';
}
async function deployedReference(lang,p){
    const word=await p.evaluate(async(path,lang)=>{
        const response=await fetch('/api'+path+'?lang='+lang);
        if(!response.ok)throw Error('Reference detail HTTP '+response.status);
        return (await response.json()).name;
    },referencePath,lang);
    return {href:localized_path(referencePath,lang),word};
}
export async function ui({origin,report,caseName,smoke,reference=deployedReference}) {
    const browser=await puppeteer.launch({headless:true,...(process.env.WIKI_TEST_BROWSER?
        {executablePath:process.env.WIKI_TEST_BROWSER}:{channel:'chrome'})});
    let executed=0;
    async function scenario(name,route,fn,mobile=false){
        if(caseName && name!==caseName)return;
        executed++;
        await report.check('ui/'+name,route,async()=>{
            const ctx=await browser.createBrowserContext();
            try{
                const p=await ctx.newPage();p.setDefaultTimeout(6500);p.setDefaultNavigationTimeout(30000);
                await p.setViewport(mobile?{width:390,height:844,isMobile:true,hasTouch:true}:{width:1440,height:960});
                const faults=observe(p,origin);let error='';
                try{
                    await goto(p,origin+route);
                    await p.waitForFunction(()=>!!document.querySelector('#__nuxt')?.__vue_app__ &&
                        document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$nuxt?.isHydrating===false);
                    await p.waitForNetworkIdle({idleTime:200,timeout:12000});
                    await fn(p);await p.waitForNetworkIdle({idleTime:200,timeout:12000});
                    assert.equal(await p.$('.el-alert--error'),null,'Rendered an application error alert');
                }catch(e){error=e.message+' [at '+p.url()+']';}
                const issues=[error,faults()].filter(Boolean);
                if(issues.length)throw Error(issues.join(' | '));
            }finally{await ctx.close();}
        });
    }
    try {
        for(const lang of locales)await scenario('locales/'+lang,localized_path('/search',lang),async p=>{
            assert.equal(await p.$eval('html',el=>el.lang),intl_locale(lang));
            const {href,word}=await reference(lang,p);
            assert(word?.trim(),'Expected a localized reference name');
            // Insert the complete name via the keyboard: some names use non-Latin scripts.
            const input='.site-search-form input';
            await click(p,input);await p.keyboard.sendCharacter(word);
            await click(p,'.site-search-form button[type=submit]');await query(p,'q',word);
            const snippet=await p.waitForFunction(path=>Array.from(document.querySelectorAll('.snippet a'))
                .find(a=>a.pathname===path),{},href);
            await snippet.asElement().click();
            await p.waitForFunction(path=>location.pathname===path&&/^#hit=\d+$/.test(location.hash),{},href);
            await show(p,'.page-content .el-card');
        });
        if(smoke){assert(executed,'Unknown smoke UI case: '+caseName);return;}
        // Two real examples per category; the non-default language also exercises locale routing.
        for(const category of CONTENT_CATEGORIES){
            for(const [prefix,n] of [['',0],['/en',1]]){
                await scenario(category+(n?'-en':'-zh'),prefix+view(category),async p=>{
                    if(n===0)await clearRoundTrip(p);
                    await distinctCard(p,n,category);
                });
            }
        }
        // Cover alternate layouts not exercised by the default tab.
        for(const [category,types] of Object.entries({
            serenitea:['furniture','companion','suite'],tcg:['card','player','stage'],
            miliastra:['costume','catalog','hall'],misc:['achievement_group','tutorial','graeae_message'],
            outfit:['weapon','glider']})){
            for(const type of types)await scenario(category+'-'+type,'/'+category,async p=>{
                await click(p,'#tab-'+type);await p.waitForFunction(id=>document.querySelector('#tab-'+id)?.getAttribute('aria-selected')==='true',{},type);
                if(category!=='outfit')await show(p,'.entry-'+category+'-'+type);
                else await query(p,'type',type);
                await p.waitForNetworkIdle({idleTime:200,timeout:12000});
                await distinctCard(p,0,category);
            });
        }
        for(const category of ['character','weapon'])await scenario(category+'-filter',view(category),async p=>{
            await show(p,grid);const before=await p.$$eval(grid,a=>a.length);
            await click(p,'.el-checkbox-group .el-checkbox');await p.waitForFunction((s,n)=>{const k=document.querySelectorAll(s).length;return k>0&&k<n;},{},grid,before);
            await distinctCard(p,0,category);
        });
        for(const route of ['/readable','/travel-log?view=npcs'])await scenario(route==='/readable'?'readable-pagination':'npc-pagination',route,async p=>{
            const first=await (await show(p,grid)).evaluate(el=>el.href);
            await click(p,'.list-pagination .btn-next');await p.waitForFunction((s,v)=>document.querySelector(s)?.href!==v&&!!document.querySelector(s),{},grid,first);
            await click(p,'.list-pagination .btn-prev');await p.waitForFunction((s,v)=>document.querySelector(s)?.href===v,{},grid,first);
        });
        await scenario('task-step','/travel-log/task/an_ark_that_used_to_be_a_soul',async p=>{
            const s='.task-steps .el-collapse-item:not(.task-step-current) .step-current-button';
            const button=await show(p,s);const id=await button.evaluate(b=>b.closest('.el-collapse-item').id);
            await button.click();await p.waitForFunction(id=>document.getElementById(id)?.classList.contains('task-step-current'),{},id);
        });
        await scenario('npc-option','/travel-log/npc/timmie',async p=>{
            const el=await show(p,'.talk-flow-options .el-radio:not(.is-checked)');await el.click();
            await p.waitForFunction(n=>n.classList.contains('is-checked'),{},el);
        });
        for(const [lang,word] of [['','胡桃'],['/en','Hu Tao']])await scenario('global-search'+(lang?'-en':'-zh'),lang+'/search',async p=>{
            await click(p,'.site-search-form .el-checkbox');await fill(p,'.site-search-form textarea',word);
            await click(p,'.site-search-form button[type=submit]');await query(p,'regex','1');
            await click(p,'.snippet a');await p.waitForFunction(()=>/^#hit=\d+$/.test(location.hash));
        });
        await scenario('page-search','/character/hu_tao',async p=>{
            await show(p,'#basic-info');await click(p,'.search-entries button');await fill(p,'.find-form input:not([type=checkbox])','胡桃');
            await click(p,'.find-form button[type=submit]');await show(p,'.page-results .result-link:nth-of-type(1)');
            const rows=await p.$$('.page-results .result-link');assert(rows.length>=2);await rows[1].click();
            await p.waitForFunction(()=>location.hash==='#hit=2'&&!!document.querySelector('main mark.wiki-search-mark'));
        });
        await scenario('section-anchor','/character/hu_tao',async p=>{
            const a=await show(p,'.section-nav li:nth-child(2) a, .section-nav a:nth-of-type(2)');
            const hash=await a.evaluate(el=>el.hash);assert(hash);await a.click();
            await p.waitForFunction(h=>location.hash===h&&document.getElementById(h.slice(1))?.getBoundingClientRect().top<innerHeight,{},hash);
        });
        await scenario('tcg-combined-filters','/tcg?type=card',async p=>{
            await click(p,'.card-tags-field .el-cascader');
            await click(p,'.tcg-tag-cascader .el-cascader-node[aria-haspopup=true] .el-cascader-node__label');
            const menu='.tcg-tag-cascader .el-cascader-menu:nth-of-type(2) .el-cascader-node';
            for(const n of [1,2]){
                await click(p,menu+':nth-child('+n+') .el-checkbox');
                await p.waitForFunction(k=>new URL(location.href).searchParams.getAll('tags').length===k,{},n);
            }
            const popup=await openSelect(p,'.classification-field .el-select');
            await click(p,popup+' [role=option]:nth-child(2)');
            await p.waitForFunction(()=>{const q=new URL(location.href).searchParams;return q.has('card_type')&&q.getAll('tags').length===2;});
        });
        await scenario('map-default','/map',async p=>{await show(p,'.leaflet-container');});
        await scenario('map-controls','/map?scene=enkanomiya&x=0&z=0',async p=>{
            const map='.leaflet-container';await show(p,map);
            await openSelect(p,'.scene-select');
            await p.keyboard.press('Escape');
            await click(p,'.map-toolbar button[aria-haspopup=dialog]');await show(p,'.map-settings');
            const box=await show(p,'.map-settings .el-checkbox');
            const initial=await box.evaluate(el=>el.querySelector('input').checked);
            await box.click();await p.waitForFunction((el,v)=>el.querySelector('input').checked!==v,{},box,initial);
        });
        await scenario('settings-mobile','/settings',async p=>{
            await click(p,'.el-radio-group .el-radio:last-child');await fill(p,'.el-input input','Wiki QA');
            await p.keyboard.press('Tab');await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.querySelector('.el-input input')?.value==='Wiki QA');
            await click(p,'.mobile-menu-toggle');await show(p,'.el-drawer .site-navigation');
        },true);
        assert(executed,'Unknown UI case: '+caseName);
    }finally{await browser.close();}
}
