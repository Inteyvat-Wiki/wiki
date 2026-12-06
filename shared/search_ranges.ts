import type { SearchRange } from '@inteyvat-wiki/wiki-contracts/api';

export const normalize_text = (s:string) => s.normalize('NFC').toLowerCase().replace(/\s+/gu,' ').trim();
const clusters = new Intl.Segmenter(undefined,{granularity:'grapheme'});

/** Match the same folded string used by SQLite, then project back onto original code points. */
export function codepoint_ranges(text:string, query:string, template=false):SearchRange[] {
    const needle=normalize_text(query);
    if(!needle)return [];
    const nfc=text.normalize('NFC'), lower=nfc.toLowerCase();
    let folded=lower.replace(/\s+/gu,' ');
    // A bare digit may occur in prose, but is not a match inside an atomic {#n}.
    if(template && /^[012]$/.test(needle))folded=folded.replace(/\{#[012]\}/g,'{##}');
    if(!folded.includes(needle))return [];
    const result:SearchRange[]=[];
    const direct=nfc===text && lower.length===text.length && folded.length===lower.length && !/[\uD800-\uDFFF]/u.test(text) && !/[\u{10000}-\u{10FFFF}]/u.test(text);
    const source:SearchRange[]=[];
    if(!direct){
        let cp=0, white=false;
        const emit=(unit:string,start:number,end:number)=>{
            for(const c of unit.toLowerCase()){
                if(/\s/u.test(c)){
                    if(white)source[source.length-1]!.end=end;
                    else source.push({start,end});
                    white=true;
                }else {
                    for(let i=0;i<c.length;i++)source.push({start,end});
                    white=false;
                }
            }
        };
        const exact=(s:string)=>{for(const c of s){emit(c,cp,cp+1);cp++;}};
        if(nfc===text)exact(text);
        else for(const {segment} of clusters.segment(text)){
            const normalized=segment.normalize('NFC');
            if(segment===normalized)exact(segment);
            else{const end=cp+[...segment].length;emit(normalized,cp,end);cp=end;}
        }
    }
    for(let i=folded.indexOf(needle);i>=0;i=folded.indexOf(needle,i+needle.length)){
        const end=i+needle.length;
        result.push(direct?{start:i,end}:{start:source[i]!.start,end:source[end-1]!.end});
    }
    return result;
}

/** DOM text nodes and String#slice use UTF-16. Convert all ranges of a field in one pass. */
export function utf16_ranges(text:string,ranges:readonly SearchRange[]):SearchRange[]{
    if(!ranges.length || !/[\u{10000}-\u{10FFFF}]/u.test(text))return ranges.slice();
    const units=[0];let offset=0;
    for(const c of text){offset+=c.length;units.push(offset);}
    return ranges.map(r=>({start:units[r.start]!,end:units[r.end]!}));
}
