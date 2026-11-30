import { is_map_place_id, parse_map_location, type MapLinkLocation } from '@inteyvat-wiki/wiki-contracts/inline_link';
import type { MapCoordinate, MapScene, MapSceneIndex } from '@inteyvat-wiki/wiki-contracts/map';

type PlaceLocation = { scene: string; place: string };

/** An unknown scene never lends its coordinates to whichever scene is currently open. */
export function resolve_map_location(query: Record<string, unknown>, scenes: MapSceneIndex['scenes']): { location: MapLinkLocation | PlaceLocation | null; invalid: boolean } {
    if (query.place !== undefined) {
        const place = query.place;
        if (!is_map_place_id(place) || ['scene','x','z'].some(key => query[key] !== undefined)) return {location:null, invalid:true};
        const owner = scenes.find(scene => scene.placeIds?.includes(place));
        return owner ? {location:{scene:owner.id, place}, invalid:false} : {location:null, invalid:true};
    }
    if (!['scene', 'x', 'z'].some(key => query[key] !== undefined)) return { location: null, invalid: false };
    const location = parse_map_location(query);
    if (!location || !scenes.some(scene => scene.id === location.scene)) return { location: null, invalid: true };
    return { location, invalid: false };
}
export function map_location_position(location: MapLinkLocation): MapCoordinate {
    return { x: location.x, y: location.z };
}
export function map_place_marker(location: PlaceLocation, scene: MapScene | undefined) {
    return scene?.id === location.scene ? scene.markers.find(marker => marker.kind !== 'label' && marker.id === location.place) : undefined;
}
