// Run against a local Wiki with exported directories (no writes to Wiki data).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.WIKI_TEST_PLAYWRIGHT || 'playwright');
const origin = process.argv[2] || 'http://localhost:4000';
const browser = await chromium.launch({ executablePath: process.env.WIKI_TEST_BROWSER });
try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    for (const path of ['/character?element=electro', '/weapon?star=5&type=catalyst', '/artifact', '/geography?type=viewpoint&area=mondstadt',
        '/material?type=forge', '/living-being?type=enemy_elemental', '/travel-log?view=quest_item', '/travel-log?type=archon_quests',
        '/travel-log/chapter/hour_of_ruin']) {
        const page = await context.newPage();
        await page.goto(new URL(path, origin).href);
        const input = page.locator('.directory-search-field input');
        const cards = page.locator('.directory-grid > a');
        const title = (await cards.first().locator('.avatar-title span, .chapter-group-name, .task-card-title').first().innerText()).trim();
        const href = await cards.first().getAttribute('href');
        const originalCount = await cards.count();
        await input.fill('no-such-directory-entry-123456789');
        await page.locator('.el-empty').waitFor();
        assert.equal(await cards.count(), 0);
        await input.fill(title);
        await page.waitForURL(url => url.searchParams.get('search') === title);
        const expected = page.locator('.directory-grid > a').and(page.locator(`[href="${href}"]`));
        await expected.waitFor();
        await page.reload();
        await expected.waitFor();
        assert.equal(await input.inputValue(), title);
        await input.fill('');
        await page.waitForURL(new URL(path, origin).href);
        await page.waitForFunction(n => document.querySelectorAll('.directory-grid > a').length === n, originalCount);
        await page.close();
        console.log('Search and filter round trip:', path);
    }
    const books = await context.newPage();
    await books.goto(new URL('/book', origin).href);
    const firstBook = books.locator('.directory-grid > a').first();
    const firstHref = await firstBook.getAttribute('href');
    const title = (await firstBook.innerText()).trim().split('\n').filter(Boolean).at(-1).trim();
    const searchBox = books.locator('.directory-search-field');
    const input = searchBox.locator('input');
    assert.equal(await input.getAttribute('aria-label'), await input.getAttribute('placeholder'));
    await searchBox.locator('.el-input__prefix').waitFor();
    await input.fill(title);
    await books.waitForURL(url => url.searchParams.get('search') === title);
    const choice = books.locator('.catalogue-search-toolbar .el-select');
    await choice.click();
    const firstSet = books.locator('.el-select-dropdown__item:visible').first();
    const collection = (await firstSet.innerText()).trim();
    await firstSet.click();
    await books.waitForURL(url => url.searchParams.get('set') === collection && url.searchParams.get('search') === title);
    const shared = await context.newPage();
    await shared.goto(books.url());
    assert.equal(await shared.locator('.directory-search-field input').inputValue(), title);
    assert.equal(await shared.locator('.directory-grid > a').first().getAttribute('href'), firstHref);
    await searchBox.hover();
    await searchBox.locator('.el-input__clear').click();
    await books.waitForURL(url => !url.searchParams.has('search') && url.searchParams.get('set') === collection);
    await shared.close();
    await books.close();
    console.log('Book directory search: label, icon, URL filters, sharing, and clearing passed.');
    for (const path of ['/travel-log?view=tasks&type=world_quests', '/travel-log?view=quest_item', '/travel-log?view=npcs', '/readable',
        '/serenitea?type=furniture', '/tcg?type=card', '/miliastra?type=costume', '/misc?type=tutorial']) {
        const page = await context.newPage();
        const url = new URL(path, origin).href;
        await page.goto(url);
        const pagers = page.locator('.list-pagination');
        const cards = page.locator('.directory-grid > a');
        await pagers.nth(1).waitFor();
        const first = await cards.first().getAttribute('href');
        await pagers.last().locator('.btn-next').click();
        await page.waitForFunction(first => document.querySelector('.directory-grid > a')?.getAttribute('href') !== first, first);
        assert.equal(page.url(), url);
        const card = cards.nth(Math.floor(await cards.count() / 2));
        const href = await card.getAttribute('href');
        await card.scrollIntoViewIfNeeded();
        // A real click may scroll the target again after images or fonts arrive.
        await page.evaluate(() => document.addEventListener('click', () => {
            sessionStorage.setItem('directory-test-scroll', String(scrollY));
        }, { capture: true, once: true }));
        await card.click();
        await page.waitForURL(new URL(href, origin).href);
        await page.goBack();
        const restored = page.locator('.directory-grid > a').and(page.locator(`[href="${href}"]`));
        await restored.waitFor();
        await page.waitForFunction(() => Math.abs(scrollY - Number(sessionStorage.getItem('directory-test-scroll'))) <= 3);
        const grid = page.locator('.directory-grid');
        const columns = () => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(/\s+/).length);
        const desktopColumns = await columns(), desktopCount = await cards.count();
        await page.setViewportSize({ width: 420, height: 800 });
        if (await columns() < desktopColumns) {
            await page.waitForFunction(n => document.querySelectorAll('.directory-grid > a').length < n, desktopCount);
        }
        await restored.waitFor();
        const fresh = await context.newPage();
        await fresh.goto(url);
        await fresh.locator('.directory-grid > a').first().waitFor();
        assert.equal(await fresh.locator('.directory-grid > a').first().getAttribute('href'), first);
        await fresh.close();
        if (path.includes('type=world_quests')) {
            await page.locator('#tab-story_quests').click();
            await page.waitForURL(u => u.searchParams.get('type') === 'story_quests');
            await page.waitForFunction(() => document.querySelector('.page-range')?.textContent?.startsWith('1–'));
            await page.locator('.task-filters label.el-checkbox').click();
            await page.waitForURL(u => u.searchParams.get('hidden') === '1');
        }
        if (path === '/readable') {
            const input = page.locator('.directory-search-field input');
            await input.fill('no-such-readable-123456789');
            await page.waitForURL(u => u.searchParams.get('search') === 'no-such-readable-123456789');
            await page.locator('.el-empty').waitFor();
            await input.fill('');
            await page.waitForURL(url);
            await page.waitForFunction(() => document.querySelector('.page-range')?.textContent?.startsWith('1–'));
        }
        await page.close();
        console.log('Directory history passed:', path);
    }
    const outfit = await context.newPage();
    await outfit.goto(new URL('/outfit?type=character', origin).href);
    const rows = await (await outfit.request.get(new URL('/api/outfits', origin).href)).json();
    for (const type of ['character', 'weapon', 'glider']) {
        await outfit.locator('#tab-' + type).click();
        const count = rows.filter(row => row.show && row.type === type).length;
        await outfit.waitForFunction(n => document.querySelectorAll('.outfit-grid > a').length === n, count);
        assert.equal(await outfit.locator('.list-pagination').count(), 0);
    }
    console.log('Outfits: all filtered cards appear without pagination.');
} finally { await browser.close(); }
