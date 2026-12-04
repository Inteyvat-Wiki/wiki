import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createJiti } from 'jiti';

const jiti = createJiti(import.meta.url, {fsCache: false});
const shared = await jiti.import('../shared/settings.ts');
const {parse_settings} = shared;
const defaults = parse_settings(undefined);
for (const saved of [undefined, null, '', '{bad', 'null', '[]', '42', '"name"']) {
    assert.deepEqual(parse_settings(saved), defaults);
}
assert.deepEqual(parse_settings(JSON.stringify({traveller: 'unknown', traveller_name: 42, extra: 'ignored'})), defaults);
assert.deepEqual(parse_settings(JSON.stringify({traveller: 'lumine', traveller_name: '<img>', extra: 'ignored'})),
    {...defaults, traveller: 'lumine', traveller_name: '<img>'});
const code = ts.transpileModule(fs.readFileSync(new URL('../app/utils/settings.ts', import.meta.url), 'utf8'), {
    compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS},
}).outputText;
for (const mode of ['valid', 'corrupt', 'unavailable', 'quota', 'server']) {
    const exports = {}, writes = [], watchers = [];
    const context = {
        exports, require: name => {
            if(name==='vue')return {ref:value=>({value}),watch:(_value,callback)=>watchers.push(callback)};
            assert.equal(name, '~~/shared/settings'); return shared;
        },
        ...(mode === 'server' ? {} : {window: {}}),
        localStorage: {
            getItem() {
                if (mode === 'server') assert.fail('SSR read browser preferences');
                if (mode === 'unavailable') throw new Error('SecurityError');
                return mode === 'corrupt' ? '{' : '{"traveller":"lumine","traveller_name":"Fixture"}';
            },
            setItem(_key, value) { if (mode === 'quota' || mode === 'unavailable') throw new Error('QuotaExceededError'); writes.push(value); },
        },
    };
    vm.runInNewContext(code, context);
    const value = await exports.get_settings_value(); // Must complete even before onMounted.
    assert.equal(value.traveller, ['valid', 'quota'].includes(mode) ? 'lumine' : undefined);
    exports.init_settings(); exports.init_settings();
    assert.equal(watchers.length, mode === 'server' ? 0 : 1);
    for (const callback of watchers) callback();
    if (mode === 'corrupt') assert.equal(writes[0], '{}');
}
console.log('Settings: shared validation, corrupt/blocked storage, quota failures, early requests and SSR passed');
