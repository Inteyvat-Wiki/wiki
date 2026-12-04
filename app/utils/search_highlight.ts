import { h, type VNodeChild } from 'vue';
import type { InlineLinkToken } from '@inteyvat-wiki/wiki-contracts/inline_link';
import type { InlineTextNode } from './inline_text';

import { codepoint_ranges, utf16_ranges } from '~~/shared/search_ranges';
export function page_term(value: unknown, regex = false) {
    // The server validates the pattern and its length. Never normalize a regex
    // or turn a rejected query into a successful empty search.
    return typeof value === 'string' ? (regex ? value : value.trim()) : '';
}
export interface Range { start: number; end: number }
export function find_ranges(text:string,term:string):Range[] {
    return utf16_ranges(text,codepoint_ranges(text,term));
}

const blocks = new Set(['p','div','li','center']);
function visible(node: InlineTextNode): string {
    if (typeof node === 'string') return node;
    if (node.kind === 'literal') return ''; // literal tag delimiters are not indexed by the public API
    if (node.kind === 'link') return ' ';
    if (node.tag === 'br') return '\n';
    const text = node.children.map(visible).join('');
    return blocks.has(node.tag) ? '\n'+text+'\n' : text;
}
export const visible_text = (nodes: InlineTextNode[]) => nodes.map(visible).join('');
export function marked_nodes(nodes: InlineTextNode[], ranges: Range[], field: string,
    link: (token: InlineLinkToken) => VNodeChild): VNodeChild[] {
    let offset=0, ri=0;
    function render(node: InlineTextNode): VNodeChild {
        if (typeof node === 'string') {
            const start=offset; offset+=node.length;
            const parts: VNodeChild[]=[]; let cursor=0;
            while (ri<ranges.length && ranges[ri]!.end<=start) ri++;
            for (let i=ri; i<ranges.length && ranges[i]!.start<offset; i++) {
                const a=Math.max(0,ranges[i]!.start-start), b=Math.min(node.length,ranges[i]!.end-start);
                if (b<=a) continue;
                if (a>cursor) parts.push(node.slice(cursor,a));
                parts.push(h('mark',{'class':'wiki-search-mark','data-wiki-hit':field+':'+i},node.slice(a,b)));
                cursor=b;
            }
            if (cursor<node.length) parts.push(node.slice(cursor));
            return parts;
        }
        if (node.kind==='literal') return node.text;
        if (node.kind==='link') { offset++; return link(node.token); }
        if (node.tag==='br') { offset++;return h('br'); }
        if (blocks.has(node.tag)) offset++;
        const children=node.children.map(render);
        if (blocks.has(node.tag)) offset++;
        return h(node.tag,node.attributes,children);
    }
    return nodes.map(render);
}
export function excerpt(text:string,range:Range, radius=65) {
    const a=Math.max(0,range.start-radius), b=Math.min(text.length,range.end+radius);
    return {before:(a?'…':'')+text.slice(a,range.start), mark:text.slice(range.start,range.end),
        after:text.slice(range.end,b)+(b<text.length?'…':'')};
}

/** Keep nearby matches in one readable snippet, but give each mark its own link. */
export function result_snippets(text:string,ranges:readonly Range[],radius=60) {
    type Snippet = { marks:{ before:string; label:string; occurrence:number }[]; after:string };
    const snippets:Snippet[]=[];
    let snippet:Snippet|undefined, cursor=0, right=0;
    const atStart=(i:number)=>i>0 && /[\uDC00-\uDFFF]/.test(text[i]??'') ? i-1 : i;
    const atEnd=(i:number)=>i<text.length && /[\uDC00-\uDFFF]/.test(text[i]??'') ? i+1 : i;
    const tail=()=>text.slice(cursor,right)+(right<text.length?'…':'');
    for (const [i,{start,end}] of utf16_ranges(text,ranges).entries()) {
        const left=atStart(Math.max(0,start-radius));
        let prefix='';
        if(!snippet || left>right){
            if(snippet)snippet.after=tail();
            snippet={marks:[],after:''};snippets.push(snippet);
            cursor=left;if(left)prefix='…';
        }
        snippet.marks.push({before:prefix+text.slice(cursor,start),label:text.slice(start,end),occurrence:i+1});
        cursor=end;right=atEnd(Math.min(text.length,end+radius));
    }
    if(snippet)snippet.after=tail();
    return snippets;
}
