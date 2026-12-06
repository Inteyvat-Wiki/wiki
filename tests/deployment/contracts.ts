import type { ContentCategory, ContentPage, DisplayResponse, MapSceneDisplayResponse, MapSceneIndexDisplayResponse, MapCataloguePageDisplayResponse, MapTaskDependencies, SearchResponse, Menu } from '@inteyvat-wiki/wiki-contracts/api';
/** Compile the installed public HTTP contracts, never the export/on-disk types. */
export interface Acceptance {
    pages: { [K in ContentCategory]: ContentPage<K> };
    details: { [K in ContentCategory]: DisplayResponse<K> };
    scenes: MapSceneIndexDisplayResponse;
    scene: MapSceneDisplayResponse;
    catalogue: MapCataloguePageDisplayResponse;
    dependencies: MapTaskDependencies;
    menu: Menu;
    search: SearchResponse;
}
