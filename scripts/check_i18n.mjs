import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Interface translations must remain complete in every supported locale. Game
// TextMap content has its own missing-language policy and is not checked here.
function flatten(value, prefix = '', result = new Map()) {
    assert.ok(value && typeof value === 'object' && !Array.isArray(value), `Invalid locale object: ${prefix}`);
    for (const [key, entry] of Object.entries(value)) {
        assert.ok(key && !key.includes('.'), `Invalid locale key: ${prefix}.${key}`);
        const path = prefix ? `${prefix}.${key}` : key;
        if (typeof entry === 'string') {
            assert.ok(entry.trim(), `Empty translation: ${path}`);
            result.set(path, entry);
        } else {
            flatten(entry, path, result);
        }
    }
    return result;
}

function placeholders(text) {
    return [...new Set([...text.matchAll(/\{([\w]+)\}/g)].map(match => match[1]))].sort();
}

function compare(reference, translated, locale) {
    assert.deepEqual([...translated.keys()].sort(), [...reference.keys()].sort(), `Translation keys differ: ${locale}`);
    for (const [key, text] of reference) {
        assert.deepEqual(placeholders(translated.get(key)), placeholders(text), `Translation placeholders differ: ${locale}:${key}`);
    }
}

assert.throws(() => flatten({ key: '' }), /Empty translation/);
assert.throws(() => flatten({ key: [] }), /Invalid locale object/);
assert.throws(() => compare(flatten({ a: 'A' }), flatten({ b: 'B' }), 'fixture'), /Translation keys differ/);
assert.throws(() => compare(flatten({ a: '{count} items' }), flatten({ a: '{number} items' }), 'fixture'), /Translation placeholders differ/);
compare(flatten({ a: '{name}: {count}' }), flatten({ a: '{count} ({name})' }), 'fixture');

const directory = new URL('../i18n/locales/', import.meta.url);
const reference = flatten(JSON.parse(readFileSync(new URL('zh_hans.json', directory), 'utf8')));
const files = readdirSync(directory).filter(file => file.endsWith('.json')).sort();
assert.ok(files.length >= 2, 'Expected at least two interface locales');
for (const file of files) compare(reference, flatten(JSON.parse(readFileSync(new URL(file, directory), 'utf8'))), file);
console.log(`Interface translations: ${reference.size} keys and matching placeholders in ${files.length} locales passed`);
