import assert from 'node:assert/strict';
import { createJiti } from 'jiti';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const jiti = createJiti(import.meta.url, { fsCache: false, alias: { '#server': `${root}/server`, '~': `${root}/app`, '~~': root } });
const { process_text } = await jiti.import('../server/utils/text.ts');
const { create_archive_text_processor } = await jiti.import('../server/utils/archive_text.ts');
const { convertDarkHexToLightRGBA } = await jiti.import('../server/utils/color.ts');
const settings = { traveller: 'aether', traveller_name: '', wanderer_name: '', littleone_name: '' };
const translate = key => key;
for (const hex of ['#FFCC33', '#112233', '#FFFFFF', '#000000']) {
    const color = convertDarkHexToLightRGBA(hex);
    assert.match(color, /^rgba\(\d+, \d+, \d+, 1\.00\)$/);
    assert.equal(color, convertDarkHexToLightRGBA(`${hex}FF`));
    const expected = `<span class="colored_content" style="color:${color}">text</span>`;
    assert.equal(process_text(`<color=${hex}>text</color>`, settings, translate), expected);
    assert.equal(create_archive_text_processor(settings, translate)(`<color=${hex}>text</color>`), expected);
}
assert.match(convertDarkHexToLightRGBA('#FFCC3380'), /, 0\.50\)$/);
assert.equal(convertDarkHexToLightRGBA('#1234567'), '#1234567');
const name = '<img src=x onerror="alert(1)"> & #1 {F#literal}';
const escaped = '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; #1 {F#literal}';
const named = { ...settings, traveller_name: name, wanderer_name: name, littleone_name: name };
for (const token of ['{NICKNAME}', '{REALNAME[ID(1)]}', '{REALNAME[ID(2)|HOSTONLY(true)|DELAYHANDLE(false)]}']) {
    assert.equal(process_text(token, named, translate), escaped);
    assert.equal(create_archive_text_processor(named, translate)(token), escaped);
    assert.equal(process_text(token, settings, () => name), escaped, 'default names are escaped once too');
}
assert.equal(process_text('A {M#brother}{F#sister}\n{NICKNAME}', named, translate), `A brother<br>${escaped}`);
assert.equal(process_text(null, settings, translate), null);
console.log('Text rendering: six/eight-digit colors and literal escaped personal names passed');
