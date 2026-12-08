import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { LANGUAGE_CODES, PUBLISHED_LANGUAGE_CODES } from '@inteyvat-wiki/wiki-contracts/language';
import { createJiti } from 'jiti';

// Effective Wiki catalogues are complete; locale overlays need not be.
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
const reference = flatten(load('en'));
assert.deepEqual(PUBLISHED_LANGUAGE_CODES, LANGUAGE_CODES);
assert.equal(supported.size, 15);
const jiti = createJiti(import.meta.url, { fsCache: false });
const { DEFAULT_LOCALE, LOCALES, intl_locale, localized_path, split_locale_path } = await jiti.import('../shared/i18n.ts');
assert.equal(DEFAULT_LOCALE, 'zh_hans');
assert.deepEqual(LOCALES.map(({ code }) => code), PUBLISHED_LANGUAGE_CODES);
assert.equal(intl_locale('zh_hant'), 'zh-Hant');
assert.equal(intl_locale('pt'), 'pt-BR');
assert.equal(localized_path('/book/stable-id', 'en'), '/en/book/stable-id');
assert.equal(localized_path('/book/stable-id', DEFAULT_LOCALE), '/book/stable-id');
for (const path of ['/english/book/id', '/xx/book/id', '/zh_hans/book/id'])
    assert.deepEqual(split_locale_path(path), { path, locale: DEFAULT_LOCALE });
const { get_i18n, index_locale_messages, locale_messages } = await jiti.import('../server/utils/locale_messages.ts');
const { localize_export } = await jiti.import('../server/utils/export_i18n.ts');
for (const { code: lang, name, language, files } of LOCALES) {
    assert.ok(name);
    assert.equal(new Intl.NumberFormat(language).resolvedOptions().locale, language);
    const path = '/book/stable-id';
    assert.deepEqual(split_locale_path(localized_path(path, lang)), { path, locale: lang });
    const flat = new Map(files.flatMap(file => [...flatten(load(file.slice(0, -5)))]));
    compare(reference, flat, lang);
    assert.deepEqual(flatten(locale_messages[lang]), flat, 'Server and Nuxt overlays must agree');
    const { uiHelp, ...labels } = locale_messages[lang];
    assert.ok(uiHelp.search);
    assert.deepEqual(index_locale_messages[lang], labels, 'Display-only help must not invalidate the index');
    const { t } = get_i18n(lang).global;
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
    const wire = (key, params) => localize_export({ $t: 'exported.' + key, ...(params && { params }) }, lang);
    assert.equal(wire('book.description'), t('common.description'));
    assert.equal(wire('material.belong_character'), t('material.specialty_character'));
    assert.equal(wire('map.unnamed.scene', { id: 42 }), t('map.unnamed.scene', { id: 42 }));
    for (const key of ['menu.misc', 'common.description', 'map.settings'])
        assert.throws(() => wire(key), /Unknown exported message/);
    assert.throws(() => wire('book.__proto__'), /Malformed export message/);
    assert.throws(() => wire('map.unnamed.scene'), /parameters/);
    assert.throws(() => wire('book.description', { extra: 1 }), /parameters/);
    const payload = {name: '', description: '$t("not.a.label")'};
    assert.deepEqual(localize_export(payload, lang), payload);
}
assert.equal(get_i18n('en').global.t('common.description'), 'Description');
assert.equal(get_i18n('zh_hans').global.t('common.description'), '描述');
assert.equal(get_i18n('ja').global.t('common.description'), '説明');
assert.equal(get_i18n('ja').global.t('ingame.chapter_name.muskets_and_roses'), '薔薇と銃士');
console.log('Wiki UI overlays, routes, Intl and isolated export labels: ' + supported.size + ' locales passed');
