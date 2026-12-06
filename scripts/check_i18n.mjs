import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { LANGUAGE_CODES, PUBLISHED_LANGUAGE_CODES } from '@inteyvat-wiki/wiki-contracts/language';
import { createJiti } from 'jiti';
import { createI18n } from 'vue-i18n';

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
const load = lang => JSON.parse(readFileSync(new URL(`${lang}.json`, directory), 'utf8'));
const files = readdirSync(directory).filter(file => file.endsWith('.json')).sort();
assert.deepEqual(files, LANGUAGE_CODES.map(lang => `${lang}.json`).sort());
const supported = new Set(PUBLISHED_LANGUAGE_CODES);
const reference = flatten(load('zh_hans'));
const limitedChapter = 'ingame.chapter_name.her_palace_collapses_into_the_blizzard';
const partialKeys = [...reference.keys()].filter(key => key.startsWith('ingame.') && key !== limitedChapter).sort();
const jiti = createJiti(import.meta.url, { fsCache: false });
const { DEFAULT_LOCALE, LOCALES } = await jiti.import('../shared/i18n.ts');
assert.equal(DEFAULT_LOCALE, 'zh_hans');
assert.deepEqual(LOCALES, [
    {code: 'zh_hans', name: '简体中文', file: 'zh_hans.json'},
    {code: 'en', name: 'English', file: 'en.json'},
]);
const { get_i18n, index_locale_messages } = await jiti.import('../server/utils/locale_messages.ts');
for (const lang of supported) {
    const { uiHelp, ...previousCatalogue } = load(lang);
    assert.ok(uiHelp.search);
    assert.deepEqual(index_locale_messages[lang],previousCatalogue,'Display-only help must not invalidate an existing index');
}
const { localize_export } = await jiti.import('../server/utils/export_i18n.ts');
for (const lang of LANGUAGE_CODES) {
    const tree = load(lang);
    const flat = flatten(tree);
    if (supported.has(lang)) compare(reference, flat, lang);
    else assert.deepEqual([...flat.keys()].sort(), partialKeys, `${lang}: partial game supplement`);
    const { t } = supported.has(lang) ? get_i18n(lang).global : createI18n({
        legacy: false, locale: lang, fallbackLocale: false, messages: { [lang]: tree },
    }).global;
    for (const [key, source] of flat) {
        if (key === 'ingame.mate_name') {
            assert.match(t(key), /^\{M#[^{}]+\}\{F#[^{}]+\}$/, lang);
        } else if (source.startsWith('@:')) {
            const target = source.slice(2);
            assert.ok(flat.has(target) && !flat.get(target).startsWith('@:'), `Invalid linked label ${lang}:${key}`);
            assert.equal(t(key), t(target), `${lang}:${key}`);
        } else {
            const params = Object.fromEntries(placeholders(source).map(name => [name, `<${name} & '>`]));
            assert.equal(t(key, params), source.replace(/\{(\w+)\}/g, (_match, name) => params[name]), `${lang}:${key}`);
        }
    }
    if (supported.has(lang)) {
        const wire = (key, params) => localize_export({ $t: 'exported.' + key, ...(params && { params }) }, lang);
        assert.equal(wire('book.description'), t('common.description'));
        assert.equal(wire('material.belong_character'), t('material.specialty_character'));
        assert.equal(wire('map.unnamed.scene', { id: 42 }), t('map.unnamed.scene', { id: 42 }));
        for (const key of ['menu.misc', 'common.description', 'map.settings'])
            assert.throws(() => wire(key), /Unknown exported message/);
        assert.throws(() => wire('book.__proto__'), /Malformed export message/);
        assert.throws(() => wire('map.unnamed.scene'), /parameters/);
        assert.throws(() => wire('book.description', { extra: 1 }), /parameters/);
    }
}
assert.equal(get_i18n('en').global.t('common.description'), 'Description');
assert.equal(get_i18n('zh_hans').global.t('common.description'), '描述');
console.log(`Unified catalogue: ${reference.size} keys in ${supported.size} UI locales, ${files.length - supported.size} partial game supplements, and isolated export references passed`);
