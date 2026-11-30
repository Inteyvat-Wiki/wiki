import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createJiti } from 'jiti';
import { effectScope, nextTick, shallowRef } from 'vue';

const jiti = createJiti(import.meta.url, { fsCache: false });
const { use_weapon_levels } = await jiti.import('../app/utils/weapon_levels.ts');
const base = shallowRef([]);
const scope = effectScope();
const { stages, ascension, levels, level } = scope.run(() => use_weapon_levels(() => base.value));
const selected = () => [ascension.value, level.value];
assert.deepEqual(selected(), [undefined, undefined]);

// Stage IDs are the original row indices, not the indices after removing empty rows.
base.value = [{ 1: 'a', 20: 'b' }, {}, { 9: 'c', 100: 'd' }, {}];
await nextTick();
assert.deepEqual(stages.value.map(s => s.ascension), [0, 2]);
assert.deepEqual(levels.value, [9, 100]);
assert.deepEqual(selected(), [2, 100]);
ascension.value = 0;
await nextTick();
assert.deepEqual(levels.value, [1, 20]);
assert.deepEqual(selected(), [0, 20]);
level.value = 1;
base.value = [{ 3: 'e', 12: 'f' }];
await nextTick();
assert.deepEqual(selected(), [0, 12]);
base.value = [{}];
await nextTick();
assert.deepEqual(selected(), [undefined, undefined]);

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
for (const locale of ['zh_hans', 'en']) {
    const directory = `../data/${locale}/weapon`;
    const ids = new Set(read(`${directory}/pages.json`).flatMap(page => page.items));
    let lowRarity = 0;
    for (const id of ids) {
        const weapon = read(`${directory}/items/${id}.json`);
        base.value = weapon.stats.base;
        await nextTick();
        const rows = Object.entries(base.value).filter(([, row]) => Object.keys(row).length);
        assert.deepEqual(stages.value.map(s => s.ascension), rows.map(([i]) => Number(i)), id);
        assert.equal(ascension.value, Number(rows.at(-1)[0]), id);
        assert.equal(level.value, Math.max(...Object.keys(rows.at(-1)[1]).map(Number)), id);
        for (const [index, row] of rows) {
            ascension.value = Number(index);
            await nextTick();
            assert.deepEqual(levels.value, Object.keys(row).map(Number).sort((a, b) => a - b), id);
            assert.equal(level.value, Math.max(...levels.value), id);
            assert.ok(row[level.value], id);
        }
        if (weapon.star <= 2) lowRarity++;
    }
    assert(lowRarity > 0 && ids.size > lowRarity);
    console.log(`${locale}: verified all stages and defaults of ${ids.size} weapons (${lowRarity} low-rarity).`);
}
scope.stop();
