import assert from 'node:assert/strict';
import { createJiti } from 'jiti';
import { createSSRApp, h } from 'vue';
import { renderToString } from '@vue/server-renderer';

const jiti = createJiti(import.meta.url, { fsCache: false });
const { parse_inline_text, render_inline_text } = await jiti.import('../app/utils/inline_text.ts');
const render = (text, links = true) => renderToString(createSSRApp({ render: () =>
    h('span', render_inline_text(parse_inline_text(text, links), token => h('a', { 'data-category': token.category },
        token.category === 'map' ? token.scene : token.id))) }));

assert.equal(await render('A &amp; &lt;img src=x onerror=&quot;bad()&quot;&gt;'),
    '<span>A &amp; &lt;img src=x onerror=&quot;bad()&quot;&gt;</span>', 'entities remain text, never reinterpreted as markup');
assert.equal(await render('<script>alert(1)</script><style>body{display:none}</style><!--hidden--><iframe>bad</iframe><svg><a>bad</a></svg>ok'),
    '<span>ok</span>');
assert.equal(await render('<unknown>visible <b>bold</b></unknown>'), '<span>&lt;unknown&gt;visible <b>bold</b>&lt;/unknown&gt;</span>');
const attributes = await render('<span id="x" onclick="bad()" v-html="bad" class="colored_content hidden" style="color:#12345678;position:fixed;background:url(x);text-align:center" data-ruby="&quot;&lt;img&gt;" data-id="108">text</span>');
assert.equal(attributes, '<span><span class="colored_content" style="color:#12345678;text-align:center" data-ruby="&quot;&lt;img&gt;" data-id="108">text</span></span>');
assert.equal(await render('<span style="color:expression(bad);text-align:url(x)" data-id="javascript:bad">text</span>'), '<span><span>text</span></span>');
assert.match(await render('<span class="archive-unresolved-color" data-source-color="future">text</span>'), /data-source-color="future"/);
for (const href of ['javascript:bad()', 'java&#x09;script:bad()', 'data:text/html,bad', '//example.org', '/\\example.org', 'vbscript:bad()']) {
    assert.doesNotMatch(await render(`<a href="${href}" target="_blank" onclick="bad()">x</a>`), /href=|target=|onclick=/);
}
assert.match(await render('<a href="https://example.org/?a=1&amp;b=2">x</a>'), /href="https:\/\/example.org\/\?a=1&amp;b=2" rel="noopener noreferrer"/);
assert.match(await render('<a href="/zh-cn/material/meat">x</a>'), /href="\/zh-cn\/material\/meat"/);
assert.match(await render('<img class="inline_image" src="/images/material/meat.png" alt="&quot;meat" onerror="bad()">'), /src="\/images\/material\/meat.png" alt="&quot;meat"/);
for (const src of ['https://example.org/image.png', '//example.org/image.png', '/images/../secret.png', '/images/a.svg', '/images/%2e%2e/x.png', 'data:image/png;base64,abc']) {
    assert.equal(await render(`<img src="${src}">`), '<span></span>');
}
assert.equal(await render('A [[iw:material/meat?style=icon]] B <b>[[iw:map/world?x=1&z=-2]]</b>'),
    '<span>A <a data-category="material">meat</a> B <b><a data-category="map">world</a></b></span>');
assert.equal(await render('[[iw:material/meat]]', false), '<span>[[iw:material/meat]]</span>', 'link names cannot recursively resolve links');
assert.equal(await render('[[iw:map-place/point-3-1]]'), '<span><a data-category="map-place">point-3-1</a></span>');
assert.equal(await render('<a href="/target"><b>[[iw:material/meat]]</b></a>'),
    '<span><a href="/target" rel="noopener noreferrer"><b>[[iw:material/meat]]</b></a></span>', 'existing anchors cannot contain another link component');
assert.equal(await render('\\[[iw:material/meat]] [[iw:unknown/test]]'), '<span>[[iw:material/meat]] [[iw:unknown/test]]</span>');
assert.equal(await render('<b>unclosed'), '<span><b>unclosed</b></span>');
assert.doesNotThrow(() => parse_inline_text('<span>'.repeat(1000) + 'deep' + '</span>'.repeat(1000)));
console.log('Inline text: shared SSR/client parsing, literal names, safe formatting, links and images passed');
