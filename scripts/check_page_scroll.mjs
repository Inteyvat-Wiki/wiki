// Exercise route scroll decisions against delayed DOM/height changes (no game data required).
import assert from 'node:assert/strict';
import { createJiti } from 'jiti';
const { route_scroll } = await createJiti(import.meta.url, { fsCache: false }).import('../app/utils/page_scroll.ts');
const route = (path, hash = '', query = '') => ({ path, hash, fullPath: path + query + hash });
const list = route('/character'), entry = route('/character/example', '#技 能');
const target = { getBoundingClientRect: () => ({ top: 360 }) };
let id, height = 900, path = entry.path, outside = false, complete = false;
let reducedMotion = false;
globalThis.window = Object.assign(new EventTarget(), {
    scrollY: 200, innerHeight: 800,
    matchMedia: query => ({ matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion }),
});
globalThis.document = {
    body: {}, documentElement: { get scrollHeight() { return height; } },
    getElementById: key => key === id ? target : null,
    querySelector: () => ({ dataset: { pagePath: path }, contains: el => !outside && el === target, querySelector: () => complete }),
};
globalThis.getComputedStyle = () => ({ scrollPaddingTop: '66px' });
const observers = new Set();
globalThis.MutationObserver = globalThis.ResizeObserver = class {
    constructor(fn) { this.fn = fn; }
    observe() { observers.add(this); }
    disconnect() { observers.delete(this); }
};
function render() { for (const observer of [...observers]) observer.fn(); }

assert.equal(route_scroll(route('/character', '', '?search=a'), list, null), false);
const hit=route(entry.path,'#hit=2','?q=桃');
assert.equal(route_scroll(hit,entry,null),false,'the search component owns hit scrolling');
assert.equal(route_scroll(hit,list,{top:0,left:0}),false,'restoring history must not race hit reveal');
assert.equal(route_scroll(route(entry.path),hit,null),false,'closing a hit does not jump to page top');
assert.equal(observers.size,0,'never wait for an element with the search fragment as its id');
assert.deepEqual(route_scroll(list, entry, null), { top: 0, left: 0 });
let waiting = route_scroll(entry, list, null);
assert.equal(observers.size, 2);
id = '技 能'; outside = true; render();
assert.equal(observers.size, 2, 'never scroll to another page or a sidebar ID');
outside = false; render();
assert.deepEqual(await waiting, { top: 494, left: 0 }); assert.equal(observers.size, 0);
const samePage = route(entry.path, '#other'), offset = { top: 494, left: 0 };
assert.deepEqual(route_scroll(entry, samePage, null), { ...offset, behavior: 'smooth' });
assert.deepEqual(route_scroll(entry, entry, null), { ...offset, behavior: 'smooth' }, 'click the current anchor again');
assert.deepEqual(route_scroll(entry, samePage, { left: 0, top: 80 }), { left: 0, top: 80 }, 'Back restores its saved offset without animation');
reducedMotion = true;
assert.deepEqual(route_scroll(entry, samePage, null), offset, 'respect reduced motion');
reducedMotion = false;
id = undefined; waiting = route_scroll(entry, samePage, null);
id = '技 能'; render();
assert.deepEqual(await waiting, { ...offset, behavior: 'smooth' }, 'deferred same-page section');
waiting = route_scroll(list, entry, { left: 0, top: 600 });
path = list.path; render(); assert.equal(observers.size, 2);
height = 1700; render();
assert.deepEqual(await waiting, { left: 0, top: 600 }); assert.equal(observers.size, 0);
id = undefined; path = entry.path; complete = true;
assert.deepEqual(route_scroll(entry, list, null), { left: 0, top: 0 }, 'missing section on a loaded page');
assert.equal(route_scroll(entry, route(entry.path, '#other'), null), false);
assert.equal(observers.size, 0);
complete = false;
waiting = route_scroll(entry, list, null); window.dispatchEvent(new Event('wheel'));
assert.equal(await waiting, false); assert.equal(observers.size, 0);
waiting = route_scroll(entry, list, null); route_scroll(list, entry, null);
assert.equal(await waiting, false); assert.equal(observers.size, 0);
console.log('Page scroll: query stability, smooth anchors, reduced motion, async fragments, mobile inset, history and cancellation passed.');
