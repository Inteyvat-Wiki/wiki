import assert from 'node:assert/strict';
import { createRenderer, h, nextTick, reactive, ref } from 'vue';
import { createJiti } from 'jiti';

const { page_section_key, resolve_page_title, history_title_source, entry_title_location } =
    await createJiti(import.meta.url, { fsCache: false }).import('../app/utils/page_title.ts');
for (const [route, key] of Object.entries({ index: 'menu.home', map: 'menu.map', settings: 'menu.settings',
    'living-being-name': 'menu.living-being', 'travel-log-task-name': 'travel-log.tasks', 'travel-log': 'menu.travel-log',
    'travel-log-npc-name': 'travel-log.npcs', 'travel-log-quest-item-name': 'travel-log.quest_item' })) {
    assert.equal(page_section_key(route), key);
}
const path = '/en/weapon/example';
const link = entry_title_location(path, '<b>List</b><br>name &amp; detail');
assert.equal(link.path, path);
assert.equal(link.query, undefined);
const hint = history_title_source(path, link.state);
assert.equal(resolve_page_title(undefined, hint, 'Weapons'), 'List name & detail');
assert.equal(resolve_page_title('<i>Canonical</i> &lt;text&gt;', hint, 'Weapons'), 'Canonical <text>');
assert.equal(resolve_page_title('&amp;lt;', '', 'Weapons'), '&lt;', 'do not decode twice');
for (const state of [null, 0, {}, { ...link.state, wikiTitleSource: 42 }]) assert.equal(history_title_source(path, state), '');
assert.equal(history_title_source('/weapon/example', link.state), '', 'never use a label from another locale');
assert.equal(history_title_source(path + '-other', link.state), '');
assert.equal(entry_title_location(path, ''), path, 'unknown labels do not prefill with IDs');
assert.equal(resolve_page_title('<br>', '', 'Weapons'), 'Weapons');
console.log('Page titles: section keys, localized history, canonical priority, literal markup and unnamed fallbacks passed.');

// Simulate two overlapping page scopes, as can happen during Nuxt navigation.
const { provideWikiTitle, useEntryTitle } = await createJiti(import.meta.url, { fsCache: false }).import('../app/composables/useWikiTitle.ts');
const route = reactive({ path, name: 'weapon-name' });
globalThis.useRoute = () => route;
globalThis.useRouteBaseName = () => r => r.name;
globalThis.useI18n = () => ({ t: k => k, te: () => true });
globalThis.window = { history: { state: link.state } };
let title;
globalThis.useHead = head => { title = head.title; };
const renderer = createRenderer({
    createElement: () => ({}), insert() {}, remove() {}, patchProp() {}, createText: () => ({}),
    createComment: () => ({}), setText() {}, setElementText() {}, parentNode: () => null, nextSibling: () => null,
});
const old = ref(true), newer = ref(false), oldTitle = ref(''), newTitle = ref('');
const entry = source => ({ setup() { useEntryTitle(() => source.value); return () => h('span'); } });
const A = entry(oldTitle), B = entry(newTitle);
const app = renderer.createApp({ setup() {
    provideWikiTitle();
    return () => h('div', [old.value && h(A, { key: 'old' }), newer.value && h(B, { key: 'new' })]);
} });
app.mount({});
assert.equal(title.value, 'List name & detail');
oldTitle.value = 'Old official'; assert.equal(title.value, 'Old official');
route.path = '/en/weapon/new'; newer.value = true; await nextTick();
assert.equal(title.value, 'menu.weapon', 'discard previous link and entry');
newTitle.value = 'New official'; oldTitle.value = 'Late result';
old.value = false; await nextTick(); assert.equal(title.value, 'New official', 'disposing the old scope preserves its successor');
newer.value = false; route.path = '/en/settings'; route.name = 'settings'; await nextTick();
assert.equal(title.value, 'menu.settings'); app.unmount();
console.log('Page title lifecycle: stale response, overlapping scopes and route cleanup passed.');
