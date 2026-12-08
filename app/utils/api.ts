import type { ContentCategory, ContentPages, DisplayResponse, MapCatalogueItemDisplayResponse, MapCataloguePageDisplayResponse,
    MapSceneDisplayResponse, MapSceneIndexDisplayResponse, MapTaskDependencies, SearchKind, SearchResponse } from '@inteyvat-wiki/wiki-contracts/api';
import type { ArchiveCategory } from '@inteyvat-wiki/wiki-contracts/archive';
import { DEFAULT_LOCALE, isLocaleCode } from '~~/shared/i18n';
import { CONTENT_ROUTES, content_item_path } from '~~/shared/content_routes';
import type { InlineLinkCategory, InlineLinkInfo } from '@inteyvat-wiki/wiki-contracts/inline_link';
import { observe_content_response, type ContentReadScope } from './content_snapshot';

import { route_session, search_error_key, type SearchSession } from './page_search';
import { search_traveller, type Traveller } from '~~/shared/settings';

function search_context(category: string, scope?: ContentReadScope): SearchSession | undefined {
    if (typeof window === 'undefined') return;
    const router = useNuxtApp().$router;
    const session = route_session(router, router.currentRoute.value);
    if (scope) {
        if (!captures.has(scope)) captures.set(scope,session);
        const captured = captures.get(scope);
        return captured?.category === category ? captured : undefined;
    }
    return session?.category === category ? session : undefined;
}
const captures = new WeakMap<ContentReadScope, SearchSession | undefined>();
const api = $fetch.create({
    async onRequest({ options }) {
        const nuxt = useNuxtApp();
        const locale = nuxt.$i18n.locale;
        const lang = isLocaleCode(locale.value) ? locale.value : DEFAULT_LOCALE;
        const settings = await get_settings_value();

        options.query = {
            ...options.query,
            lang,
            settings: JSON.stringify(options.query?.q || options.query?.traveller ? {...settings, traveller:search_traveller(
                options.query.traveller ?? nuxt.$router.currentRoute.value.query.traveller,settings.traveller)} : settings),
        }
    }
})


// Transport annotations describe the same-origin server contract, NOT JSON validation.
// Export trust checks live on the server; nested response validation is not provided here.
// A failed search overlay must not prevent reading the underlying detail.
async function read_searchable<T>(search:SearchSession|undefined, kind:SearchKind, id:string,
    read:(query?:{q?:string;regex?:string;traveller:Traveller})=>Promise<T>,
    scope?:ContentReadScope, canonical_id?: (value: T) => string | undefined) {
    if (!search) return read();
    const {term:q,regex,traveller}=search;
    const finish=search.begin_read(kind,id);
    try {
        const value=await read({q,regex:regex?'1':undefined,traveller});
        finish(value, '', canonical_id?.(value));
        return value;
    } catch (error) {
        if (scope?.changed) { finish(undefined); throw error; } // retry the entire snapshot
        const rejection = search_error_key(error,regex,'');
        finish(undefined,rejection || undefined);
        if (!rejection) throw error;
        return read({traveller}); // same display settings; no q, regex or synthetic hits
    }
}

export async function get_content_item<C extends ContentCategory>(category: C, id: string, scope?: ContentReadScope): Promise<DisplayResponse<C>> {
    const search = search_context(category,scope);
    if (search?.is_member && !search.is_member(id)) {
        return api<DisplayResponse<C>>(content_item_path(category, id), {
            query: { traveller: search.traveller },
            retry: scope ? 0 : undefined,
            onResponse: scope ? ({ response }) => observe_content_response(scope, response) : undefined,
        });
    }
    return read_searchable(search,'item',id, query=>api<DisplayResponse<C>>(content_item_path(category, id), {
        query,
        retry: scope ? 0 : undefined,
        onResponse: scope ? ({ response }) => observe_content_response(scope, response) : undefined,
    }),scope, value => 'id' in value && typeof value.id === 'string' ? value.id : undefined);
}

export async function get_content_pages<C extends ContentCategory>(category: C, scope?: ContentReadScope): Promise<ContentPages<C>> {
    const search = search_context(category,scope);
    const value = await api<ContentPages<C>>(CONTENT_ROUTES[category].pages, {
        query: search && {traveller:search.traveller},
        retry: scope ? 0 : undefined,
        onResponse: scope ? ({ response }) => observe_content_response(scope, response) : undefined,
    });
    if (search) {
        const row = value.find(row=>row.id===search.pageId);
        // Only primary page items participate in in-page search; related_items on single-item pages are not queried.
        if (row) search.set_members([...row.items]);
    }
    return value;
}

export function search_site(q: string, offset: number, signal: AbortSignal, traveller: Traveller, regex=false, view?: 'differences') {
    return api<SearchResponse>('/api/search',{query:{q,offset,traveller,view,regex:regex?'1':undefined},signal,retry:0});
}

export async function get_map_record(id: string): Promise<MapCatalogueItemDisplayResponse | undefined> {
    if (!id) return undefined;
    const search = search_context('map');
    return read_searchable(search,'record',id, async query=>(await api<MapCataloguePageDisplayResponse>('/api/map/catalogue', {query:{id,...query}})).items[0]);
}

export async function get_map_scene_index(): Promise<MapSceneIndexDisplayResponse> {
    return api<MapSceneIndexDisplayResponse>('/api/map/scenes');
}
export async function get_map_task_dependencies(): Promise<MapTaskDependencies> {
    return api<MapTaskDependencies>('/api/map/task_dependencies');
}
export async function get_map_scene(id: string): Promise<MapSceneDisplayResponse> {
    const search = search_context('map');
    return read_searchable(search,'scene',id, query=>api<MapSceneDisplayResponse>(`/api/map/scenes/${encodeURIComponent(id)}`, {query}));
}

export async function get_misc_pages(scope?: ContentReadScope): Promise<ContentPages<'misc'>> {
    return get_content_pages('misc', scope);
}

export async function get_outfit_pages(scope?: ContentReadScope): Promise<ContentPages<'outfit'>> {
    return get_content_pages('outfit', scope);
}

export async function get_outfit_item(id: string, scope?: ContentReadScope): Promise<DisplayResponse<'outfit'>> {
    return get_content_item('outfit', id, scope);
}

export async function get_misc_item(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'misc'>> {
    return get_content_item('misc', name, scope);
}

export async function get_archive_pages<C extends ArchiveCategory>(category: C, scope?: ContentReadScope): Promise<ContentPages<C>> {
    return get_content_pages(category, scope);
}

export async function get_archive_item<C extends ArchiveCategory>(category: C, id: string, scope?: ContentReadScope): Promise<DisplayResponse<C>> {
    return get_content_item(category, id, scope);
}

export async function get_inline_link(category: InlineLinkCategory, id: string): Promise<InlineLinkInfo> {
    const path: string = `/api/inline-link/${category}/${encodeURIComponent(id)}`;
    return await api<InlineLinkInfo>(path);
}

export async function getCharacter(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'character'>> {
    return get_content_item('character', name, scope);
}

export async function getCharacters(scope?: ContentReadScope): Promise<ContentPages<'character'>> {
    return get_content_pages('character', scope);
}

export async function getWeapon(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'weapon'>> {
    return get_content_item('weapon', name, scope);
}

export async function getWeapons(scope?: ContentReadScope): Promise<ContentPages<'weapon'>> {
    return get_content_pages('weapon', scope);
}

export async function getArtifact(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'artifact'>> {
    return get_content_item('artifact', name, scope);
}

export async function getArtifacts(scope?: ContentReadScope): Promise<ContentPages<'artifact'>> {
    return get_content_pages('artifact', scope);
}

export async function get_material(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'material'>> {
    return get_content_item('material', name, scope);
}

export async function get_materials(scope?: ContentReadScope): Promise<ContentPages<'material'>> {
    return get_content_pages('material', scope);
}

export async function get_book(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'book'>> {
    return get_content_item('book', name, scope);
}

export async function get_books(scope?: ContentReadScope): Promise<ContentPages<'book'>> {
    return get_content_pages('book', scope);
}

export async function get_readable(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'readable'>> {
    return get_content_item('readable', name, scope);
}

export async function get_readables(scope?: ContentReadScope): Promise<ContentPages<'readable'>> {
    return get_content_pages('readable', scope);
}

export async function get_living_being(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'living_being'>> {
    return get_content_item('living_being', name, scope);
}

export async function get_living_beings(scope?: ContentReadScope): Promise<ContentPages<'living_being'>> {
    return get_content_pages('living_being', scope);
}

export async function get_geography(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'geography'>> {
    return get_content_item('geography', name, scope);
}

export async function get_geographies(scope?: ContentReadScope): Promise<ContentPages<'geography'>> {
    return get_content_pages('geography', scope);
}

export async function get_npcs(scope?: ContentReadScope): Promise<ContentPages<'npc'>> {
    return get_content_pages('npc', scope);
}

export async function get_npc(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'npc'>> {
    return get_content_item('npc', name, scope);
}

export async function get_chapter_groups(scope?: ContentReadScope): Promise<ContentPages<'chapter_group'>> {
    return get_content_pages('chapter_group', scope);
}

export async function get_chapter_group(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'chapter_group'>> {
    return get_content_item('chapter_group', name, scope);
}

export async function get_tasks(scope?: ContentReadScope): Promise<ContentPages<'task'>> {
    return get_content_pages('task', scope);
}

export async function get_task(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'task'>> {
    return get_content_item('task', name, scope);
}

export async function get_quest_items(scope?: ContentReadScope): Promise<ContentPages<'quest_item'>> {
    return get_content_pages('quest_item', scope);
}

export async function get_quest_item(name: string, scope?: ContentReadScope): Promise<DisplayResponse<'quest_item'>> {
    return get_content_item('quest_item', name, scope);
}
