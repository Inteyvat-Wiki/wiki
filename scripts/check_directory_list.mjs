// Exercise the real Vue watchers and component lifecycle, without a running data server.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRenderer, createSSRApp, effectScope, h, markRaw, nextTick, reactive, ref } from 'vue';
import { parse } from 'vue/compiler-sfc';
import { renderToString } from '@vue/server-renderer';
import { createJiti } from 'jiti';
import { fileURLToPath } from 'node:url';

function directory_template(name) {
    const filename = new URL(`../app/components/${name}.vue`, import.meta.url);
    return parse(readFileSync(filename, 'utf8')).descriptor.template.content;
}
const directory_state = {
    template: directory_template('DirectoryListState'),
    props: { failed: Boolean, loading: Boolean, empty: Boolean, retainContent: Boolean },
};
async function directory_markup(name, data) {
    const shell = {
        template: directory_template(name),
        data: () => ({ search: '', searchLabel: 'Search', title: 'Directory', ...data }),
    };
    // Render both real directory templates with the same search/filter/result slots.
    const app = createSSRApp({ render: () => h(shell, {}, {
        filters: () => h('span', 'fixture filter'),
        default: () => h('div', 'fixture cards'),
    }) });
    app.config.globalProperties.$t = key => key;
    app.directive('loading', {});
    for (const tag of ['el-main', 'el-container', 'el-text']) {
        app.component(tag, (_, {slots}) => h('section', slots.default?.()));
    }
    app.component('el-alert', ({title}) => h('div', title));
    app.component('el-empty', ({description}) => h('div', description));
    app.component('DirectoryListState', directory_state);
    app.component('DirectorySearchInput', () => h('input', {'data-test': 'directory-search'}));
    return renderToString(app);
}

for (const name of ['AvatarDirectoryLayout', 'DirectoryListFrame']) {
    const view = (total, extra = {}) => directory_markup(name, { total, empty: !total, failed: false, loading: false, ...extra });
    const ready = await view(1);
    assert.match(ready, /directory-search/);
    assert.match(ready, /fixture filter/);
    assert.match(ready, /fixture cards/);
    assert.doesNotMatch(ready, /archive\.no_results|archive\.load_failed/);
    const empty = await view(0);
    assert.match(empty, /directory-search/);
    assert.match(empty, /fixture filter/);
    assert.match(empty, /archive\.no_results/);
    assert.equal(empty.includes('fixture cards'), name === 'DirectoryListFrame', 'Keep the paged grid mounted when filtering to zero');
    assert.doesNotMatch(await view(0, {loading: true}), /archive\.no_results/);
    const failure = await view(0, {failed: true});
    assert.match(failure, /archive\.load_failed/);
    assert.doesNotMatch(failure, /directory-search|fixture filter|fixture cards|archive\.no_results/);
}

const { directory_matcher } = await createJiti(import.meta.url, { fsCache: false }).import('../shared/directory_search.ts');
assert.ok(directory_matcher('  CAFÉ au  lait ')(null, 'Cafe\u0301<br>au <b>lait</b>'));
assert.ok(directory_matcher('A & B')('A &amp; B'));
assert.ok(directory_matcher('[.*]')('A [.*] B'), 'directory searches are literal');
assert.ok(directory_matcher('<name>')('&lt;name&gt;'), 'the query is not markup');
assert.ok(!directory_matcher('colored_content')('<span class="colored_content">name</span>'));
assert.ok(!directory_matcher('alpha beta')('alpha', 'beta'), 'unrelated fields do not create an artificial phrase');
assert.ok(directory_matcher('  ')(null), 'empty searches keep all rows');

const { useDirectoryQuery, useLocalDirectoryPagination, useDirectoryPages } =
    await createJiti(import.meta.url, { fsCache: false, alias: { '~~': fileURLToPath(new URL('../', import.meta.url)) } })
        .import('../app/composables/useDirectoryList.ts');
const route = reactive({ query: { group: 'existing', page: '3', size: '48' } });
const pending = [];
const router = { replace({query}) { return new Promise(resolve => pending.push(() => {
    route.query = Object.fromEntries(Object.entries(query).filter(([,v]) => v !== undefined)); resolve();
})); } };
const scope = effectScope(), query = scope.run(() => useDirectoryQuery(route, router));
query.search.value = 'a';
query.search.value = 'ab';
pending.shift()(); await nextTick();
assert.equal(query.search.value, 'ab');
pending.shift()(); await nextTick();
assert.deepEqual(route.query, { group: 'existing', search: 'ab' });
route.query = { group: 'existing', search: 'back', page: '3', size: '48' };
assert.equal(query.search.value, 'back', 'history navigation updates the input');

let width = 600, activeTarget, onResize, disconnected = false, scrolled = false;
globalThis.window = { addEventListener: (_, fn) => onResize = fn, removeEventListener: (_, fn) => { assert.equal(fn, onResize); onResize = undefined; } };
globalThis.ResizeObserver = class {
    observe(target) { activeTarget = target; }
    unobserve(target) { assert.equal(activeTarget, target); activeTarget = undefined; }
    disconnect() { disconnected = true; }
};
const makeGrid = () => markRaw({ clientWidth: 640,
    getBoundingClientRect: () => ({top: 20}), scrollIntoView: () => { scrolled = true; } });
globalThis.document = { documentElement: {} };
globalThis.getComputedStyle = el => el === document.documentElement ? { scrollPaddingTop: '66px' } : 
    {gridTemplateColumns: Array(width >= 3000 ? 21 : width >= 600 ? 6 : 3).fill('50px').join(' ')};

const renderer = createRenderer({
    createElement: () => ({}), insert: () => {}, remove: () => {}, patchProp: () => {},
    createText: () => ({}), createComment: () => ({}), setText: () => {}, setElementText: () => {},
    parentNode: () => null, nextSibling: () => null,
});
const locale = ref('en'), requests = [], rows = ref(Array.from({length: 180}, (_, i) => i));
globalThis.localStorage = { getItem: key => {
    if (key === 'blocked') throw Error('blocked');
    return key === 'invalid' ? 'retired' : 'b';
}, setItem() { throw Error('read-only'); } };
let pager, data, remembered, invalid, blocked, shared;
function category(key, initial = {}) {
    const location = reactive({ query: initial });
    const directory = useDirectoryQuery(location, { replace: async ({query}) => {
        location.query = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined));
    } });
    return directory.type_filter(['a', 'b'], 'a', key);
}
const app = renderer.createApp({ setup() {
    remembered = category('valid');
    invalid = category('invalid');
    blocked = category('blocked');
    shared = category('valid', { search: 'keyword' });
    data = useDirectoryPages(() => new Promise((resolve,reject) => requests.push({resolve,reject})), [locale]);
    pager = useLocalDirectoryPagination(rows, () => 'gallery');
    pager.grid.value = makeGrid();
    return () => h('div');
} });
app.mount({});
assert.equal(shared.value, 'a', 'shared searches ignore local category preferences');
assert.deepEqual([remembered.value, invalid.value, blocked.value], ['b','a','a']);
blocked.value = 'b'; await nextTick(); assert.equal(blocked.value, 'b');
assert.equal(data.loading.value, true);
locale.value = 'zh_hans'; await nextTick();
requests[1].resolve(['中文']); await nextTick();
requests[0].reject(Error('stale')); await nextTick();
assert.deepEqual(data.items.value, ['中文']); assert.equal(data.failed.value, false); assert.equal(data.loading.value, false);
await pager.change_page(4);
assert.equal(pager.page_size.value, 30); assert.ok(pager.visible.value.includes(90));
width = 320; onResize(); assert.equal(pager.page_size.value, 15); assert.ok(pager.visible.value.includes(90), 'resizing retains the first card');
width = 3840; onResize(); assert.equal(pager.page_size.value, 105); assert.ok(pager.visible.value.includes(90));
await pager.change_page(1);
assert.equal(pending.length, 0, 'changing page never navigates'); assert.ok(scrolled);
pager.grid.value = makeGrid(); await nextTick(); assert.equal(activeTarget, pager.grid.value);
locale.value = 'en'; await nextTick(); requests[2].reject(Error('failed')); await nextTick();
assert.ok(data.failed.value); assert.deepEqual(data.items.value, []);
locale.value = 'zh_hans'; await nextTick(); app.unmount(); requests[3].resolve(['late']); await nextTick();
assert.deepEqual(data.items.value, []); assert.ok(disconnected); assert.equal(onResize, undefined);
// Embedded member lists keep the same entry through resize without changing the parent URL.
let local;
const embedded = renderer.createApp({ setup() {
    local = useLocalDirectoryPagination(rows, () => 'index');
    local.grid.value = makeGrid();
    return () => h('div');
} });
width = 320; embedded.mount({});
await local.change_page(3);
const anchor = local.visible.value[0];
assert.equal(anchor, 60);
width = 3840; onResize(); assert.ok(local.visible.value.includes(anchor));
rows.value = [17]; await nextTick(); assert.equal(local.page.value, 1); assert.deepEqual(local.visible.value, [17]);
assert.equal(pending.length, 0); embedded.unmount();
scope.stop();
console.log('Directory lists: pending search, history, anchor-preserving resize, locale races and cleanup passed.');
