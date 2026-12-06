import { read_object, read_pages } from '../server/utils/page';
import { read_common, read_lang } from '../server/utils/read';
import { get_content_item, get_content_pages, get_archive_item, getCharacter, getWeapon, get_map_record, get_map_scene } from '../app/utils/api';
import { create_archive_processor } from '../server/utils/archive';
import type { ExportDocument, ExportPage, LocalizedDocument, LocalizedPages } from '@inteyvat-wiki/wiki-contracts/export';
import type { DisplayResponse, ContentPages, FieldMatch, MapCataloguePageDisplayResponse } from '@inteyvat-wiki/wiki-contracts/api';
import type { ArchiveItem, ArchivePage } from '@inteyvat-wiki/wiki-contracts/archive';
import type { LoadingSituation, MiscItem } from '@inteyvat-wiki/wiki-contracts/misc';

// Compile-only: do not import this file in the runtime suite.
async function contracts(wire: ExportDocument<'character'>, wirePage: ExportPage<'chapter_group'>, catalogue: MapCataloguePageDisplayResponse) {
    const raw: LocalizedDocument<'character'> = await read_object('character', 'amber', 'en');
    const pages: LocalizedPages<'weapon'> = await read_pages('weapon', 'en');
    const display = await getCharacter('amber');
    const card: DisplayResponse<'tcg'> = await get_archive_item('tcg', 'card-a');
    const clientPages: ContentPages<'task'> = await get_content_pages('task');
    const weapon = await getWeapon('bow');
    const hits: FieldMatch[] | undefined = display.matches;
    const label: string = raw.info[0]!.title;
    const chapterLabel: string = (await read_pages('chapter_group', 'en'))[0]!.name;
    // @ts-expect-error unresolved disk labels need localization first
    const unresolvedLabel: string = wire.info[0]!.title;
    // @ts-expect-error chapter_group page names can be export messages on disk
    const unresolvedPageName: string = wirePage.name;
    // @ts-expect-error a character response has resolved detail rows, not skill parameters
    display.skills[0]!.params;
    // @ts-expect-error a weapon response has resolved description text, not refinement parameters
    weapon.effect?.values;
    const recordHits: FieldMatch[] | undefined = (await get_map_record('place'))?.matches;
    const nestedHits: FieldMatch[] | undefined = catalogue.items[0]?.matches;
    // @ts-expect-error the matching record, not its enclosing page, owns the hit paths
    catalogue.match_paths;
    const sceneHits: FieldMatch[] | undefined = (await get_map_scene('teyvat')).matches;
    // @ts-expect-error content directory rows do not expose detail search hits
    clientPages[0]!.matches;
    void [hits, label, chapterLabel, unresolvedLabel, unresolvedPageName, recordHits, nestedHits, sceneHits];
    const outfit: DisplayResponse<'outfit'> = await get_content_item('outfit', 'glider-wings');
    const outfits: LocalizedPages<'outfit'> = await read_pages('outfit', 'en');
    // @ts-expect-error Outfit is not an archive/misc record.
    const wrongOutfit: MiscItem = outfit;
    // @ts-expect-error Unknown raw discriminants cannot enter outfit pages.
    const rawOutfitType: ContentPages<'outfit'>[number]['type'] = 'FLYCLOAK';
    void [outfits, wrongOutfit, rawOutfitType];
    // @ts-expect-error result is selected by category, not by the caller's requested type
    await read_object<DisplayResponse<'character'>>('character', 'amber', 'en');
    // @ts-expect-error ordinary content excludes map
    await read_pages('map', 'en');
    // @ts-expect-error directories and HTTP URL segments are different namespaces
    await read_object('quest-item', 'a', 'en');
    // @ts-expect-error localized characters still have unresolved skill details
    const wrongDisplay: DisplayResponse<'character'> = raw;
    // @ts-expect-error category-specific page result cannot be forged
    const wrongPages: ContentPages<'character'> = await read_pages('weapon', 'en');
    // @ts-expect-error category-specific client response cannot be forged
    const wrongClient: DisplayResponse<'character'> = await get_content_item('weapon', 'a');
    // @ts-expect-error API no longer accepts arbitrary route values
    await getCharacter(['amber']);
    // @ts-expect-error parsed JSON is unknown until it crosses an explicit boundary
    const unvalidated: MiscItem = await read_lang('misc/items/a', 'en');
    // @ts-expect-error common JSON is unknown too (apart from the validated map index)
    const unchecked: string[] = await read_common('misc/ids');
    const tcg: ArchivePage<'tcg'> = { id: 'a', name: '', type: 'card', description: '', icon: null, star: null, show: true, items: ['a'], related_items: [] };
    const processor = create_archive_processor({ traveller: undefined, traveller_name: undefined, wanderer_name: undefined, littleone_name: undefined }, (key: string) => key);
    const kept: ArchivePage<'tcg'> = processor.page(tcg);
    // @ts-expect-error processor preserves archive category, not a broad archive union
    const wrongArchive: ArchivePage<'serenitea'> = processor.page(tcg);
    // @ts-expect-error misc is not an archive page
    const wrongMisc: ArchivePage = { ...tcg, type: 'tutorial' };
    // @ts-expect-error invalid card ID cannot hide in a fixture
    const wrongCard: ArchiveItem['card_type'] = { id: 'equip', name: '' };
    // @ts-expect-error action owns its fields
    const wrongSituation: LoadingSituation = { id: '1', action: 'login', areas: [] };
    // @ts-expect-error finite tutorial categories
    const wrongTutorial: MiscItem['tutorial_category'] = 'unknown';
    // @ts-expect-error finite message kinds
    const wrongKind: NonNullable<MiscItem['message_thread']>['nodes'][number]['kind'] = 'unknown';
    void [pages, display, card, clientPages, wrongDisplay, wrongPages, wrongClient, unvalidated, unchecked, kept, wrongArchive, wrongMisc, wrongCard, wrongSituation, wrongTutorial, wrongKind];
}
void contracts;
