// Exercise the actual HTTP client's response hooks; in-memory fixtures cannot
// catch ofetch error handling or release changes between separate requests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import vm from 'node:vm';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { $fetch } from 'ofetch';
import { createJiti } from 'jiti';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const jiti = createJiti(import.meta.url, { fsCache: false, alias: { '~~': root, '~': `${root}/app` } });
const snapshot = await jiti.import('../app/utils/content_snapshot.ts');
const { get_page_data } = await jiti.import('../app/utils/page.ts');
const { get_entry_page } = await jiti.import('../app/utils/entry_page.ts');
const release = await jiti.import('../shared/data_release.ts');
const A = 'a'.repeat(64), B = 'b'.repeat(64);
const scope = { changed: false };
snapshot.observe_content_release(scope, A);
snapshot.observe_content_release(scope, A);
assert.throws(() => snapshot.observe_content_release(scope, B), /release changed/);
assert.equal(scope.changed, true);
for (const marker of [null, '', '../outside', 'A'.repeat(64)]) {
    assert.throws(() => snapshot.observe_content_release({ changed: false }, marker), /invalid content release/);
}
snapshot.observe_content_release({ changed: false }, 'legacy');

let respond;
const requests = [];
const server = http.createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    requests.push(path);
    const result = respond(path);
    res.statusCode = result.status || 200;
    if (result.release !== undefined) res.setHeader(release.DATA_RELEASE_HEADER, result.release);
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(result.body));
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
    const exports = {};
    const mocks = {
        '~~/shared/content_routes': await jiti.import('../shared/content_routes.ts'),
        '~~/shared/i18n': require('@inteyvat-wiki/wiki-contracts/language'),
        '~~/shared/data_release': release, './content_snapshot': snapshot,
        './page_search': await jiti.import('../app/utils/page_search.ts'),
        '~~/shared/settings': await jiti.import('../shared/settings.ts'),
    };
    const { outputText } = ts.transpileModule(fs.readFileSync(`${root}/app/utils/api.ts`, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    vm.runInNewContext(outputText, { exports,
        require: key => Object.hasOwn(mocks, key) ? mocks[key] : require(key),
        $fetch: { create: options => $fetch.create({ ...options, baseURL: `http://127.0.0.1:${server.address().port}` }) },
        useNuxtApp: () => ({ $i18n: { locale: { value: 'en' } } }), get_settings_value: async () => ({}),
    });
    const page = (id, item = id) => ({ id, name: id, items: [item], related_items: [] });
    let lists = 0;
    respond = path => path === '/api/characters'
        ? { release: ++lists === 1 ? A : B, body: [page('amber', lists === 1 ? 'removed' : 'amber')] }
        : { release: B, status: path.endsWith('/removed') ? 404 : 200, body: { name: 'new character' } };
    const loaded = await get_page_data('amber', exports.getCharacters, exports.getCharacter);
    assert.equal(loaded.items[0].name, 'new character');
    assert.equal(lists, 2, 'directory and all items must restart after a changed-release 404');
    assert.deepEqual(requests, ['/api/characters', '/api/character/removed', '/api/characters', '/api/character/amber']);

    // Every public content wrapper must forward its scope, not just generic helpers.
    const wrapperPairs = [['getCharacters', 'getCharacter'], ['getWeapons', 'getWeapon'], ['getArtifacts', 'getArtifact'],
        ['get_materials', 'get_material'], ['get_books', 'get_book'], ['get_readables', 'get_readable'],
        ['get_living_beings', 'get_living_being'], ['get_geographies', 'get_geography'], ['get_npcs', 'get_npc'],
        ['get_chapter_groups', 'get_chapter_group'], ['get_tasks', 'get_task'], ['get_quest_items', 'get_quest_item'],
        ['get_misc_pages', 'get_misc_item'], ['get_outfit_pages', 'get_outfit_item']];
    respond = () => ({ release: A, body: [] });
    for (const [pages, item] of wrapperPairs) {
        const read = { changed: false };
        await exports[pages](read);
        assert.equal(read.release, A, pages);
        await exports[item]('test', read);
        assert.equal(read.changed, false, item);
    }
    for (const category of ['serenitea', 'tcg', 'miliastra']) {
        const read = { changed: false };
        await exports.get_archive_pages(category, read);
        await exports.get_archive_item(category, 'test', read);
        assert.equal(read.release, A);
    }

    lists = 0;
    respond = path => path === '/api/characters'
        ? { release: A, body: (++lists, [page('amber')]) }
        : { release: A, status: 404, body: { message: 'missing' } };
    await assert.rejects(get_page_data('amber', exports.getCharacters, exports.getCharacter));
    assert.equal(lists, 1, 'ordinary missing records must not be mistaken for a release switch');
    respond = path => ({ release: path === '/api/characters' ? A : B,
        body: path === '/api/characters' ? [page('amber')] : {} });
    await assert.rejects(get_page_data('amber', exports.getCharacters, exports.getCharacter), error => error.statusCode === 503);
    respond = () => ({ body: [page('amber')] });
    await assert.rejects(get_page_data('amber', exports.getCharacters, exports.getCharacter), /invalid content release/);

    for (const [status, read] of [[503, s => exports.getCharacters(s)], [404, s => exports.getCharacter('missing', s)]]) {
        respond = () => ({ status, body: { message: 'upstream HTTP error' } });
        const scope = { changed: false };
        await assert.rejects(read(scope), e => e.statusCode === status);
        assert.equal(scope.changed, false);
    }

    // Entry aliases and grouped records must share the same outer transaction.
    lists = 0;
    const entry = name => ({ id: 'hall', name, type: 'hall', description: name, sections: [], images: [], relations: [] });
    respond = path => path === '/api/misc'
        ? { release: ++lists === 1 ? A : B, body: [{ ...page('hall'), source_id: 'hall-1' }] }
        : { release: B, body: entry('new hall') };
    const aliased = await get_entry_page('old-alias', exports.get_misc_pages, exports.get_misc_item, 'misc');
    assert.equal(aliased.name, 'new hall');
    assert.equal(aliased.id, 'hall');
    assert.equal(lists, 2);
    respond = route => route === '/api/misc'
        ? { release: B, body: [{ ...page('hall'), name: '', source_id: 'hall-1' }] }
        : { release: B, body: entry('') };
    assert.equal((await get_entry_page('hall', exports.get_misc_pages, exports.get_misc_item, 'misc')).directory_source_id, 'hall-1');

    // Independent concurrent scopes may legitimately read different releases.
    const values = await Promise.all([A, B].map(marker => snapshot.with_consistent_content(async read => {
        snapshot.observe_content_release(read, marker);
        await Promise.resolve();
        snapshot.observe_content_release(read, marker);
        return marker;
    })));
    assert.deepEqual(values, [A, B]);
    console.log('Content snapshots: real HTTP hooks, all 17 category wrappers, switch retry, aliases, ordinary failures, bounded retries and concurrent scopes passed');
} finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
}
