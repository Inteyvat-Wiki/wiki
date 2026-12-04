import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);

async function check_regex_navigation(page,origin) {
    const term='胡[桃] ', hasMode=(url,q)=>url.searchParams.get('regex')==='1' && url.searchParams.get('q')===q;
    const search=page.locator('.site-search-form'), find=page.locator('.find-form:visible');
    const submit=async(form,q)=>{
        await form.getByRole('textbox').fill(q);
        await form.locator('button[type=submit]').click();
    };
    await page.goto(origin+'/search');
    await submit(search,term);
    await page.getByText('没有找到匹配的文字。',{exact:true}).waitFor();
    assert.ok(!new URL(page.url()).searchParams.has('regex'));
    await search.getByText('正则表达式',{exact:true}).click();
    await submit(search,'[');
    await page.waitForURL(u=>hasMode(u,'['));
    await page.locator('.search-page').getByRole('alert').waitFor();
    const many='^othe[r]$'; // 40 catalogue labels, 20 results per page
    await submit(search,many);
    const pager=page.locator('.search-page .pager');
    await pager.getByRole('button').last().click();
    await page.waitForURL(u=>hasMode(u,many) && u.searchParams.get('offset')==='20');
    await page.locator('.search-page ol.results[start="21"] mark').first().waitFor();
    await pager.getByRole('button').first().click();
    await page.waitForURL(u=>hasMode(u,many) && !u.searchParams.has('offset'));
    await submit(search,term);
    await page.waitForURL(u=>hasMode(u,term));
    const result=page.locator('.results article').filter({hasText:'Anthology'}).getByRole('link').nth(1);
    await result.waitFor();
    assert.equal(await result.locator('mark').textContent(),'胡桃 ');
    const href=new URL(await result.getAttribute('href'),origin);
    assert.ok(hasMode(href,term));
    assert.deepEqual(JSON.parse(href.searchParams.get('field')),['item','volume-b','info',0,'description']);
    const [lookup]=await Promise.all([
        page.waitForRequest(req=>new URL(req.url()).pathname==='/api/search/locate'),result.click(),
    ]);
    assert.ok(hasMode(new URL(lookup.url()),term));
    const second=u=>hasMode(u,term) && u.hash==='#hit=2' && !u.searchParams.has('field') && !u.searchParams.has('occ');
    await page.waitForURL(second);
    const active=page.locator('mark.active[data-wiki-hit]:visible').first();
    await active.waitFor();assert.equal(await active.textContent(),'胡桃 ');
    const list=page.getByRole('navigation',{name:'本页匹配结果'});
    const links=list.getByRole('link');
    assert.equal(await links.count(),2);
    await links.first().click();
    await page.waitForURL(u=>hasMode(u,term) && u.hash==='#hit=1');
    assert.equal(await links.first().getAttribute('aria-current'),'location');
    await links.nth(1).click();await page.waitForURL(second);
    await page.reload();await page.waitForURL(second);await active.waitFor();
    assert.ok(await find.getByRole('checkbox').isChecked());
    const main=await page.locator('.page-content main').first().elementHandle();
    await page.addStyleTag({content:'.page-content { min-height: 2400px; }'});
    const before=await page.evaluate(()=>{window.scrollTo(0,450);return window.scrollY;});
    assert.ok(before>0);
    // Recover in place: a bad pattern must not leave stale marks or a broken detail page.
    await submit(find,'[');
    await page.locator('.page-find:visible').getByRole('alert').waitFor();
    await active.waitFor({state:'hidden'});
    await list.waitFor({state:'hidden'});
    await submit(find,term);
    await page.waitForURL(u=>hasMode(u,term) && !u.hash);
    await links.nth(1).waitFor();
    assert.equal(await active.count(),0,'searching does not select or reveal the first match');
    assert.ok(await main.evaluate(element=>element===document.querySelector('.page-content main')),'changing the query keeps the same body');
    assert.equal(await page.evaluate(()=>window.scrollY),before);
    await links.nth(1).click();
    await page.waitForURL(second);
    await active.waitFor();
    await find.getByRole('button',{name:'关闭',exact:true}).click();
    await page.waitForURL(u=>!u.searchParams.has('regex') && !u.searchParams.has('q') && !u.hash);

    // A draft opened in a new tab carries its mode without changing the original task URL.
    await page.goto(origin+'/travel-log/task/fork');
    await page.getByRole('button',{name:'在本页查找',exact:true}).click();
    await find.getByText('正则表达式',{exact:true}).click();
    const branch='Quest needle (fork|dead)';
    await find.getByRole('textbox').fill(branch);
    const [tab]=await Promise.all([page.waitForEvent('popup'),find.locator('.find-new').click()]);
    try {
        await tab.waitForURL(u=>hasMode(u,branch) && u.hash==='#hit=1');
        assert.equal(new URL(page.url()).search,'');
        const rows=tab.locator('.page-results a');
        const unreachable=rows.filter({hasText:'Quest needle dead'});
        await unreachable.waitFor();
        assert.equal(await rows.count(),3);
        assert.equal(await rows.filter({hasText:'Quest needle fork'}).count(),2);
        await unreachable.click();
        await tab.waitForURL(u=>hasMode(u,branch) && u.hash==='#hit=3');
        const fallback=tab.locator('.find-fallback mark');
        await fallback.waitFor();assert.equal(await fallback.innerText(),'Quest needle dead');
    } finally {await tab.close();}
}

export async function check_real_quest(origin,id){
    const {chromium}=require(process.env.WIKI_TEST_PLAYWRIGHT || 'playwright');
    const browser=await chromium.launch({executablePath:process.env.WIKI_TEST_BROWSER,headless:true});
    try{
        const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:800}});
        await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
        for(const [term,scope] of [['或许再做些准备比较好','extra-1'],['刚才真的好冷哦','step-8-2'],['唯一的弱点在其背后','narration-']]){
            await page.goto(origin+'/travel-log/task/'+id+'?q='+encodeURIComponent(term)+'#hit=1');
            const marks=page.locator('[data-search-scope^="'+scope+'"] mark.active:visible');
            try {await marks.first().waitFor({timeout:12000});}
            catch(error){throw new Error(term+': '+await page.locator('.page-find').innerText(),{cause:error});}
        }
        console.log('Chromium: real quest step 7 optional choice, step 8 main dialogue and step 24 narration deep links passed.');
    }finally{await browser.close();}
}
/** Optional real browser pass inside check_search_http's isolated release and server. */
export async function check_search_browser(origin) {
    const {chromium}=require(process.env.WIKI_TEST_PLAYWRIGHT || 'playwright');
    const browser=await chromium.launch({executablePath:process.env.WIKI_TEST_BROWSER,headless:true});
    try {
        const page=await browser.newPage({viewport:{width:1100,height:700},reducedMotion:'reduce'});
        await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
        const errors=[];page.on('pageerror',e=>errors.push(e.message));
        await page.addInitScript(()=>localStorage.setItem('settings',JSON.stringify({traveller:'lumine',traveller_name:'小雨'})));
        await check_regex_navigation(page,origin);
        await page.goto(origin+'/search?q='+encodeURIComponent('{#0}'));
        const namedLinks=page.locator('.results article').filter({hasText:'Anthology'}).getByRole('link');
        await namedLinks.first().waitFor();assert.equal(await namedLinks.count(),2);
        const named=namedLinks.nth(1);
        await named.scrollIntoViewIfNeeded();assert.equal(await named.locator('mark').textContent(),'小雨');
        const href=await named.getAttribute('href');
        assert.equal(new URL(href,origin).searchParams.has('traveller'),false);
        await named.click();await page.waitForURL(u=>u.hash==='#hit=2' && !u.searchParams.has('hit') && !u.searchParams.has('field'));
        const current=page.locator('mark.active[data-wiki-hit]');
        await current.first().waitFor();assert.match(await current.first().getAttribute('data-wiki-hit'),/:1$/);
        const copy=page.url(),other=await browser.newPage();
        await other.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
        await other.addInitScript(()=>localStorage.setItem('settings',JSON.stringify({traveller:'aether',traveller_name:'月🌙光'})));
        for (const link of [copy,new URL(href,origin).href]) {
            await other.goto(link);await other.waitForURL(u=>u.hash==='#hit=2' && !u.searchParams.has('hit') && !u.searchParams.has('field'));
            const mark=other.locator('mark.active[data-wiki-hit]').first();await mark.waitFor();
            assert.equal(await mark.innerText(),'月🌙光');assert.equal(await mark.getAttribute('data-wiki-hit'),await current.first().getAttribute('data-wiki-hit'));
        }
        await other.close();
        const brother='哥[哥]';
        await page.goto(origin+'/search?'+new URLSearchParams({q:brother,regex:'1'}));
        await page.getByText('没有找到匹配的文字。',{exact:true}).waitFor();
        await page.getByRole('button',{name:'查看空与荧的命中差异'}).click();
        const alternate=page.getByRole('dialog').locator('.source').filter({hasText:'仅空命中'}).getByRole('link');
        const diffURL=new URL(await alternate.getAttribute('href'),origin);
        assert.equal(diffURL.searchParams.get('traveller'),'aether');assert.equal(diffURL.searchParams.get('regex'),'1');
        await alternate.click();await page.waitForURL(u=>u.hash==='#hit=1' && u.searchParams.get('q')===brother &&
            u.searchParams.get('regex')==='1' && u.searchParams.get('traveller')==='aether');
        await page.locator('.find-fallback mark').waitFor();
        assert.equal(await page.locator('.find-fallback mark').innerText(),'哥哥');
        await page.goto(origin+'/search?q='+encodeURIComponent('姐姐'));
        const preferred=page.locator('.results article').filter({hasText:'Hidden quest'}).getByRole('link').first();
        await preferred.click();await page.waitForURL(u=>u.hash==='#hit=1' && !u.searchParams.has('traveller'));
        await page.locator('.find-fallback mark').waitFor();
        assert.equal(await page.locator('.find-fallback mark').innerText(),'姐姐');
        await page.goto(origin+'/search?q='+encodeURIComponent('胡桃'));
        const results=page.locator('.results article').filter({hasText:'Anthology'}).getByRole('link');
        await results.first().waitFor();assert.equal(await results.count(),2);
        assert.equal(JSON.parse(new URL(await results.nth(1).getAttribute('href'),origin).searchParams.get('field'))[1],'volume-b');
        const result=results.first();
        await result.waitFor();await result.click();
        await page.locator('mark[data-wiki-hit].active').first().waitFor({timeout:10000});
        assert.equal(await page.locator('mark[data-wiki-hit]').count(),2);
        const details=[];page.on('request',req=>{if(new URL(req.url()).pathname.startsWith('/api/book/'))details.push(req.url());});
        await page.getByRole('button',{name:'下一处',exact:true}).click();
        await page.waitForURL(url=>url.hash==='#hit=2' && !url.searchParams.has('hit'));
        await page.waitForFunction(()=>document.querySelector('mark[data-wiki-hit].active')?.parentElement?.textContent.includes('volume-b'));
        assert.deepEqual(details,[],'changing the hit must not refetch the document');
        await page.reload();await page.waitForFunction(()=>document.querySelector('mark[data-wiki-hit].active')?.parentElement?.textContent.includes('volume-b'));
        const payload=await (await page.request.get(origin+'/api/book/volume-b?q='+encodeURIComponent('胡桃'))).json();
        assert.deepEqual(payload.match_paths,[['info',0,'description']]);assert.doesNotMatch(payload.info[0].description,/<mark/);
        await page.goto(origin+'/travel-log/task/secret?q='+encodeURIComponent('姐姐')+'&traveller=lumine#hit=1');
        await page.locator('.find-fallback mark').waitFor();
        assert.equal(await page.locator('.find-fallback mark').innerText(),'姐姐');
        await page.getByRole('button',{name:'关闭',exact:true}).click();
        await page.waitForURL(url=>!url.searchParams.has('q'));
        assert.equal(await page.locator('.wiki-search-mark').count(),0);
        await page.goto(origin+'/travel-log/task/fork');
        await page.getByText('Sunlit trail',{exact:true}).waitFor();
        await page.getByRole('button',{name:'在本页查找',exact:true}).click();
        await page.locator('.find-form').getByRole('textbox').fill('Quest needle');
        const popupPromise=page.waitForEvent('popup');
        await page.locator('.find-new').click();
        const tab=await popupPromise;
        assert.equal(new URL(page.url()).searchParams.has('q'),false);
        const rows=tab.locator('.page-results a');
        await rows.filter({hasText:'Quest needle fork'}).first().waitFor();
        assert.equal(await tab.locator('.desktop-navigation .page-results:visible').count(),1);
        const inset=()=>tab.evaluate(()=>getComputedStyle(document.documentElement).scrollPaddingTop);
        assert.equal(await inset(),'16px');
        assert.equal(await rows.filter({hasText:'Quest needle fork'}).count(),2);
        assert.equal(await tab.locator('.page-results section').count(),3);
        await rows.filter({hasText:'Quest needle fork'}).last().click();
        assert.equal(await inset(),'16px','opening and closing sidebar results must not shift document anchors');
        await tab.locator('.talk-body mark.active:visible').first().waitFor();
        assert.match(await tab.locator('.talk-body mark.active:visible').first().getAttribute('data-wiki-hit'),/:1$/);
        await tab.locator('.find-adjustments').waitFor();
        await tab.reload();
        await tab.locator('.talk-body mark.active:visible').first().waitFor();
        await rows.filter({hasText:'Quest needle dead'}).click();
        await tab.locator('.find-fallback mark').waitFor();
        assert.equal(await tab.getByText('Other road',{exact:true}).first().isVisible(),true);
        assert.ok(await tab.getByText('Quest needle fork / Quest needle fork',{exact:true}).first().isVisible());
        await rows.filter({hasText:'Quest needle optional'}).click();
        await tab.locator('[data-search-scope="extra-2"] mark.active:visible').waitFor();
        // Collapse the optional talk, then revisit its occurrence: only that talk should reopen.
        await tab.locator('[data-search-scope="extra-2"] .talk-title').click();
        await rows.filter({hasText:'Quest needle fork'}).first().click();
        await tab.locator('.talk-body mark.active:visible').first().waitFor();
        await rows.filter({hasText:'Quest needle optional'}).click();
        await tab.locator('[data-search-scope="extra-2"] mark.active:visible').waitFor();
        await rows.filter({hasText:'Quest needle gated'}).click();
        await tab.locator('[data-search-scope="narration-gated"] mark.active:visible').waitFor();
        // Supersede an in-flight solve; a late worker must never switch the new selection back.
        await tab.evaluate(()=>{
            const Native=window.Worker;
            window.Worker=class extends Native{
                postMessage(data){if(data.path?.[1]==='failure')setTimeout(()=>super.postMessage(data),300);else super.postMessage(data);}
            };
        });
        await rows.filter({hasText:'Quest needle failure'}).click();
        await rows.filter({hasText:'Quest needle bubble'}).click();
        await tab.locator('[data-search-scope="bubble-camp"] mark.active:visible').waitFor();
        await tab.waitForTimeout(350);
        assert.ok(await tab.locator('[data-search-scope="bubble-camp"] mark.active:visible').isVisible());
        await tab.close();
        await page.getByText('Sunlit trail',{exact:true}).waitFor();
        await page.locator('.dialog-choice-option').filter({hasText:'Other road'}).click();
        await page.getByText('Quest needle fork / Quest needle fork',{exact:true}).waitFor();
        await page.locator('.find-form').getByRole('textbox').fill('Quest needle fork');
        await page.locator('.find-form').getByRole('textbox').press('Enter');
        const matches=page.locator('.page-results a');
        await matches.first().waitFor();
        assert.equal(new URL(page.url()).hash,'');
        assert.ok(await page.getByText('Quest needle fork / Quest needle fork',{exact:true}).first().isVisible());
        await matches.first().click();
        await page.locator('.talk-body mark.active:visible').first().waitFor();
        assert.equal(await page.locator('.find-adjustments').count(),0,'same-tab search must retain the manual choice');
        // The global entry navigates, while only Find on page replaces the sidebar.
        const sidebar=page.locator('.desktop-navigation');
        await sidebar.getByRole('link',{name:'全站搜索',exact:true}).click();
        await page.waitForURL(u=>u.pathname==='/search'&&!u.search);
        const form=page.locator('.search-page .site-search-form').getByRole('textbox');
        const anthology=page.locator('.search-page .results article').filter({hasText:'Anthology'}).getByRole('link');
        assert.ok(await sidebar.locator('.site-menu').isVisible());
        assert.equal(await sidebar.getByRole('search').count(),0);
        const slots=['{#0}','{#1}','{#2}'];
        assert.deepEqual(await page.locator('#site-search-help code').allTextContents(),slots);
        assert.match(await page.locator('#site-search-help').innerText(),/主角为荧/);
        await form.fill('胡桃');await form.press('Enter');
        await page.waitForURL(u=>u.pathname==='/search'&&u.searchParams.get('q')==='胡桃');
        await anthology.nth(1).click();
        await page.waitForURL(u=>u.hash==='#hit=2'&&u.searchParams.get('q')==='胡桃');
        await sidebar.locator('.find-form:visible').waitFor();
        await page.locator('mark[data-wiki-hit].active').first().waitFor();
        await page.goBack();await anthology.first().waitFor();
        assert.equal(await form.inputValue(),'胡桃');
        // An empty global search is usable on mobile without opening the navigation drawer.
        await page.setViewportSize({width:390,height:780});
        await page.goto(origin+'/search');
        const toggle=page.locator('.mobile-menu-toggle');
        await form.fill('胡桃');await form.press('Enter');
        assert.equal(await toggle.getAttribute('aria-expanded'),'false');
        await anthology.first().click();
        await page.locator('mark[data-wiki-hit].active').first().waitFor();
        await toggle.click();
        const drawer=page.locator('.drawer-navigation-host');
        await drawer.locator('.find-form:visible').waitFor();
        assert.deepEqual(await drawer.locator('#page-find-help code').allTextContents(),slots);
        assert.equal(await drawer.locator('#page-find-help p').count(),1,'traveller comparison is global-only');
        const footer=drawer.locator('.nav-footer');
        await footer.getByRole('link',{name:'设置',exact:true}).waitFor();
        await footer.getByRole('combobox').waitFor();
        const box=await footer.boundingBox();
        assert.ok(box && box.y>=0 && box.y+box.height<=780.5,'mobile footer fits below the search panel');
        assert.equal(await page.locator('.find-form').count(),1);
        await drawer.locator('.page-results a').nth(1).click();
        await page.waitForURL(u=>u.hash==='#hit=2');
        await drawer.waitFor({state:'hidden'});
        await page.waitForFunction(()=>document.querySelector('mark[data-wiki-hit].active')?.parentElement?.textContent.includes('volume-b'));
        await toggle.click();
        await drawer.getByRole('link',{name:'全站搜索',exact:true}).click();
        await page.waitForURL(u=>u.pathname==='/search'&&!u.search);
        await drawer.waitFor({state:'hidden'});
        await form.waitFor();
        assert.equal(await form.inputValue(),'');
        const defaults=await browser.newPage();
        await defaults.goto(origin+'/en/search');
        assert.deepEqual(await defaults.locator('#site-search-help code').allTextContents(),slots);
        assert.match(await defaults.locator('#site-search-help').innerText(),/Results are shown for Aether/);
        await defaults.close();
        assert.deepEqual(errors,[]);
        console.log('Chromium: standalone global search, page-find sidebar, mobile navigation, history, deep links, quest branch replay and fallback passed.');
    } finally {await browser.close();}
}
