import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createJiti } from 'jiti';
import { createSSRApp, h } from 'vue';
import { parse } from 'vue/compiler-sfc';
import { renderToString } from '@vue/server-renderer';

const jiti = createJiti(import.meta.url, {fsCache:false, alias:{'~~':process.cwd()}});
const plain = '<img src=x onerror="bad()"> &amp;\n{NICKNAME} [[iw:material/meat]]';
const escaped = '&lt;img src=x onerror=&quot;bad()&quot;&gt; &amp;amp;\n{NICKNAME} [[iw:material/meat]]';

// Exercise the same DOM construction Leaflet receives. The stub accepts text
// and child elements only; an accidental switch to innerHTML fails the test.
const { map_popup } = await jiti.import('../app/utils/map_popup.ts');
globalThis.document = { createElement: tag => Object.seal({
    tag, className:'', textContent:'', children:[], append(child) { this.children.push(child); },
}) };
try {
    const popup = map_popup(plain, plain);
    assert.deepEqual(popup.children.map(node => [node.tag, node.textContent]), [['strong', plain], ['p', plain]]);
} finally {
    delete globalThis.document;
}

// Render the actual detail template and InlineText. Only the Nuxt navigation
// component is stubbed so the test needs no router, network or game dataset.
const link = { inheritAttrs:false, setup: (_, {slots}) => () => h('a', slots.default?.()) };
const require = createRequire(import.meta.url);
const linkPath = require.resolve('../app/components/InlineLink.vue');
const previousLink = require.cache[linkPath];
require.cache[linkPath] = { id:linkPath, filename:linkPath, loaded:true, exports:link };
let InlineText;
try { InlineText = jiti('../app/components/InlineText.ts').default; }
finally {
    if (previousLink) require.cache[linkPath] = previousLink;
    else delete require.cache[linkPath];
}
const { template } = parse(readFileSync(new URL('../app/components/MapRecordDetail.vue', import.meta.url), 'utf8')).descriptor;
for (const dungeonLink of [undefined, { category:'geography', id:'domain' }]) {
    const html = await renderToString(createSSRApp({ template:template.content, components:{InlineText, InlineLink:link},
        data:() => ({ item:{label:escaped, description:escaped}, dungeonLink, image:undefined, failure:false, loading:false }),
    }));
    const literal = '<span>' + escaped + '</span>';
    assert(html.includes('<p>' + literal + '</p>'), html);
    assert(html.includes('<h3>' + (dungeonLink ? '<a>' + literal + '</a>' : literal) + '</h3>'), html);
}
console.log('Map text: popup text nodes and catalogue detail SSR preserve literal markup, links and newlines.');
