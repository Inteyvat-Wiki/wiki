import type { OutfitItem, OutfitPage } from '@inteyvat-wiki/wiki-contracts/api';
import { isOutfitType, type OutfitType } from '@inteyvat-wiki/wiki-contracts/outfit';
import type { WikiImage } from '@inteyvat-wiki/wiki-contracts/common';
import { directory_matcher } from './directory_search';
import { gallery_size, type GallerySize } from './gallery_layout';

export function outfit_selected_type(value: unknown): OutfitType {
    return isOutfitType(value) ? value : 'character';
}

export function filter_outfit_pages(items: readonly OutfitPage[], type: OutfitType, search: string): OutfitPage[] {
    const matches = directory_matcher(search);
    return items.filter(item => item.show && item.type === type && matches(item.name, item.description, item.character?.name));
}

// A single semantic variant is enough for the detail gallery; keep the richest available one.
export function outfit_detail_images(item: OutfitItem): WikiImage[] {
    const kind = (['splash', 'card', 'icon'] as const).find(kind => item.images.some(image => image.kind === kind));
    const images = kind ? item.images.filter(image => image.kind === kind) : item.icon ? [{ kind: 'icon', url: item.icon }] : [];
    return [...new Map(images.map(image => [image.url, { ...image, name: item.name }])).values()];
}

export function outfit_gallery_size(type: OutfitType, images: readonly WikiImage[]): GallerySize {
    // Even a high-resolution icon needs only a small column. Artwork keeps its category's aspect/size budget.
    return images.length && images.every(image => image.kind === 'icon')
        ? gallery_size('common', 'icon') : gallery_size('outfit', type);
}

export const OUTFIT_LIST_LAYOUT = Object.freeze({
    character: 'gallery',
    weapon: 'media',
    glider: 'landscape',
} as const);
