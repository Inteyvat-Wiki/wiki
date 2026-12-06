import type { PageDataTrait } from '@inteyvat-wiki/wiki-contracts/common';
import type { EntrySection } from './archive_display';

type PageItem = { name: string; description: string; sections: EntrySection[];
    images: { url: string | null; kind?: string }[];
    relations: { category: string; id: string; name: string; role: string }[] };

/** Combine display content only. Exported item records retain their original identities. */
export function merge_entry_page<T extends PageItem>(page: PageDataTrait, items: T[]): T {
    const first = items[0];
    if (!first) throw new Error(`Empty page: ${page.id}`);
    if (!page.group || items.length < 2) return first;
    const stages = page.group.mode === 'stages';
    const seen = new Set<string>();
    const relations = (stages ? first.relations : items.flatMap(item => item.relations)).filter(relation => {
        if (stages && ['previous_stage', 'next_stage'].includes(relation.role)) return false;
        const key = `${relation.category}:${relation.role}:${relation.id}`;
        if (seen.has(key)) return false;
        seen.add(key); return true;
    });
    return { ...first, name: page.name, description: '', relations,
        sections: items.flatMap((item, index) => [
            { title: stages ? `${index + 1}. ${item.name}` : item.name,
                kind: stages ? 'achievement_stage' : 'hall_description', text: item.description }, ...item.sections,
        ]),
        images: stages ? first.images : items.flatMap(item => item.images),
    };
}

type Relation = PageItem['relations'][number];
export function resolve_page_relations<T extends PageItem>(item: T, pages: PageDataTrait[], category: string,
    inherit?: (target: Relation, source: Relation) => void): T {
    const index = new Map(pages.map(page => [page.id, page]));
    const seen = new Set<string>();
    const relations = item.relations.map(relation => {
        const id = relation.category === category ? index.get(relation.id)?.group?.id || relation.id : relation.id;
        if (id === relation.id) return relation;
        const target = { ...relation, id };
        inherit?.(target, relation);
        return target;
    }).filter(relation => {
        const key = `${relation.category}:${relation.role}:${relation.id}`;
        if (seen.has(key)) return false;
        seen.add(key); return true;
    });
    return { ...item, relations };
}
