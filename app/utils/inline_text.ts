import { parseDocument } from 'htmlparser2';
import { h, type VNodeChild } from 'vue';
import { parse_inline_links, type InlineLinkToken } from '@inteyvat-wiki/wiki-contracts/inline_link';
import { isUploadPath } from '@inteyvat-wiki/wiki-contracts/upload';

type ParsedNode = ReturnType<typeof parseDocument>['children'][number];
export type InlineTextNode = string | { kind: 'literal', text: string } | { kind: 'link', token: InlineLinkToken }
    | { kind: 'element', tag: string, attributes: Record<string, string>, children: InlineTextNode[] };

const tags = new Set(['span', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'del', 'small', 'sub', 'sup',
    'p', 'div', 'center', 'ruby', 'rt', 'rp', 'ul', 'ol', 'li', 'a', 'img']);
const blocked = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template',
    'textarea', 'xmp', 'noscript', 'plaintext']);
const classes = new Set(['colored_content', 'linked_content', 'ruby_annotation', 'inline_image', 'archive-unresolved-color']);

function safe_style(value: string): string {
    const declarations: string[] = [];
    for (const part of value.split(';')) {
        const colon = part.indexOf(':');
        if (colon < 0) continue;
        const key = part.slice(0, colon).trim().toLowerCase(), content = part.slice(colon + 1).trim();
        if (key === 'color' && /^(?:#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0(?:\.\d+)?|1(?:\.0+)?))?\s*\)|currentcolor|transparent)$/i.test(content)) {
            declarations.push(`color:${content}`);
        } else if (key === 'text-align' && /^(?:left|right|center|start|end)$/i.test(content)) {
            declarations.push(`text-align:${content}`);
        }
    }
    return declarations.join(';');
}

function safe_href(value: string): string | undefined {
    if (/[\u0000-\u0020\\]/.test(value) || value.startsWith('//')) return;
    if (value.startsWith('/') || value.startsWith('#')) return value;
    try {
        const parsed = new URL(value);
        if (['http:', 'https:'].includes(parsed.protocol)) return parsed.href;
    } catch { /* Invalid or executable URL schemes are not links. */ }
}

/** Parse once, using the same allowlist before SSR and in the browser. No HTML
 * string is handed back to innerHTML, and decoded text is escaped by Vue. */
export function parse_inline_text(text: string, links = true): InlineTextNode[] {
    function convert(node: ParsedNode, depth: number, allowLinks = links): InlineTextNode[] {
        if (depth > 64) return [];
        if (node.type === 'text') return !allowLinks ? [node.data] : parse_inline_links(node.data).map(part =>
            typeof part === 'string' ? part : {kind: 'link', token: part});
        if (node.type !== 'tag' || blocked.has(node.name)) return [];
        const children = node.children.flatMap(child => convert(child, depth + 1, allowLinks && node.name !== 'a'));
        if (!tags.has(node.name)) {
            // Preserve unrecognised source tags as inert VNode text, just like &lt;...&gt;.
            const raw = text.slice(node.startIndex!, node.endIndex! + 1);
            const open = /^<(?:[^>"']|"[^"]*"|'[^']*')*>/.exec(raw)?.[0];
            const close = /<\/([^<>\s]+)\s*>$/.exec(raw);
            return [...(open ? [{ kind:'literal' as const,text:open }] : []), ...children,
                ...(close?.[1]?.toLowerCase() === node.name ? [{kind:'literal' as const,text:close[0]}] : [])];
        }
        const attributes: Record<string, string> = {};
        const selected = (node.attribs.class || '').split(/\s+/).filter(name => classes.has(name));
        if (selected.length) attributes.class = selected.join(' ');
        const style = safe_style(node.attribs.style || '');
        if (style) attributes.style = style;
        for (const key of ['title', 'aria-label']) if (node.attribs[key]) attributes[key] = node.attribs[key];
        if (node.name === 'span') {
            if (node.attribs['data-ruby']) attributes['data-ruby'] = node.attribs['data-ruby'];
            if (node.attribs['data-source-color']) attributes['data-source-color'] = node.attribs['data-source-color'];
            if (/^\d+$/.test(node.attribs['data-id'] || '')) attributes['data-id'] = node.attribs['data-id']!;
        }
        if (node.name === 'img') {
            const src = node.attribs.src;
            if (!src?.startsWith('/images/') || !isUploadPath(src.slice(1))) return [];
            attributes.src = src; attributes.alt = node.attribs.alt || '';
        }
        if (node.name === 'a') {
            const href = safe_href(node.attribs.href || '');
            if (href) attributes.href = href;
            attributes.rel = 'noopener noreferrer';
        }
        return [{kind: 'element', tag: node.name, attributes, children}];
    }
    return parseDocument(text, {decodeEntities: true, withStartIndices:true, withEndIndices:true}).children.flatMap(node => convert(node, 0));
}

export function render_inline_text(nodes: InlineTextNode[], link: (token: InlineLinkToken) => VNodeChild): VNodeChild[] {
    return nodes.map(node => typeof node === 'string' ? node : node.kind === 'literal' ? node.text : node.kind === 'link' ? link(node.token)
        : h(node.tag, node.attributes, render_inline_text(node.children, link)));
}
