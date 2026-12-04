import assert from 'node:assert/strict';
import { list_page_size, list_anchor_page } from '../shared/list_pagination';

for (const columns of [13, 17, 21, 32, 57]) {
    for (const layout of ['gallery', 'index', 'text']) {
        const capacity = list_page_size(columns, layout);
        assert.equal(capacity % columns, 0, 'whole rows, even beyond 12 columns');
        assert(capacity >= columns && capacity <= 120);
    }
}
assert.equal(list_page_size(6, 'gallery'), 30);
assert.equal(list_page_size(2, 'gallery'), 10);
assert.equal(list_page_size(1, 'text'), 10);
assert.equal(list_page_size(2, 'compact'), 16);
assert.equal(list_page_size(4, 'index'), 40);
for (const columns of [0, 1, 2, 3, 4, 6, 12, Infinity, NaN]) {
    const size = list_page_size(columns, 'gallery');
    assert(Number.isSafeInteger(size) && size > 0 && size <= 120);
}
for (const size of [5, 10, 16, 30, 40]) {
    const anchor = 60;
    const page = list_anchor_page(anchor, size);
    assert((page - 1) * size <= anchor && anchor < page * size, 'resize keeps the bookmarked entry on screen');
}
console.log('Adaptive pagination: layout density, bounds and resize anchors passed.');
