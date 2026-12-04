import { entry_detail_content, type EntrySection } from '~~/shared/archive_display';
import { inherit_field } from './page_search';

/** Synthetic section wrappers still point to the API field they display. */
export function entry_search_content(item:{description:string;sections:EntrySection[]}) {
    const content=entry_detail_content(item);
    const original=new Set(item.sections);
    for(const section of [...content.fields,...content.blocks.flatMap(b=>b.sections)]) {
        if (!original.has(section)) inherit_field(section,'text',item,'description');
    }
    for(const block of content.blocks) if(block.sections[0]) inherit_field(block,'title',block.sections[0]);
    return content;
}
