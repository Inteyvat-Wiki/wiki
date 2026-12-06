import { conditionInputKey, evaluateCondition, isConditionStepState, type ConditionValues } from '@inteyvat-wiki/wiki-contracts/condition';
import type { MapArea, MapCoordinate, MapDisplayCondition, MapOverlay, MapScene, MapStateChoice } from '@inteyvat-wiki/wiki-contracts/map';

export function valid_map_condition_values(groups: MapScene['maskConditions'], stored: unknown, choices: MapScene['states'] = []): ConditionValues {
    const result: Record<string, ConditionValues[string]> = {};
    const saved = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored as Record<string, unknown> : {};
    for (const token of [...(groups || []).flatMap(group => group.rules.flatMap(rule => rule.when)), ...choices.flatMap(choice => choice.taskCondition ? [choice.taskCondition] : [])]) {
        if (typeof token === 'string') continue;
        const key = conditionInputKey(token);
        const value = Object.hasOwn(saved, key) ? saved[key] : undefined;
        if (token.type === 'step' && token.state !== undefined) {
            // Actual step controls start finished even when the drawer has never been opened.
            result[key] = isConditionStepState(value) ? value : 'finished';
        } else if (token.type === 'number') {
            if (typeof value === 'number' && Number.isFinite(value)) result[key] = value;
        } else if (typeof value === 'boolean') {
            result[key] = value;
        }
    }
    return result;
}

/** Frame every independent footprint. Height metadata does not affect this 2D view. */
export function map_area_bounds(area: MapArea): MapScene['bounds'] | undefined {
    const points = area.polygons.flatMap(polygon => polygon.points);
    if (!points.length) return undefined;
    return [{ x: Math.min(...points.map(point => point.x)), y: Math.min(...points.map(point => point.y)) },
        { x: Math.max(...points.map(point => point.x)), y: Math.max(...points.map(point => point.y)) }];
}

export function map_defaults(choices: MapStateChoice[]): Record<string, string> {
    return Object.fromEntries(choices.filter(choice => choice.default !== undefined).map(choice => [choice.id, choice.default!]));
}
export function valid_map_selections(choices: MapStateChoice[], stored: unknown): Record<string, string> {
    const result = map_defaults(choices);
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return result;
    for (const choice of choices) {
        const value = (stored as Record<string, unknown>)[choice.id];
        if (typeof value === 'string' && choice.options.some(option => option.id === value)) result[choice.id] = value;
        // An explicit null is the user's "unknown" choice, even for a preset.
        if (value === null) delete result[choice.id];
    }
    return result;
}
export function map_visible(condition: MapDisplayCondition | undefined, values: Record<string, string>, include_unknown: boolean) {
    const status = evaluateCondition(condition || [], { selections: values }, true);
    return status === true || (status === undefined && include_unknown);
}
export function map_marker_visible_at_zoom(marker: MapScene['markers'][number], zoom: number): boolean {
    if (marker.minZoom !== undefined && zoom < marker.minZoom) return false;
    switch (marker.kind) {
        case 'statue': return true;
        case 'label': return zoom >= (marker.labelMinZoom ?? -2);
        case 'place': return zoom >= -1;
        default: return zoom >= -3;
    }
}
type NamedFeature = Pick<MapScene['layers'][number], 'label' | 'labelVariants'>;
export function map_label_source(feature: NamedFeature, states: Record<string, string>): { label: string } {
    const matched = (feature.labelVariants || []).filter(variant => evaluateCondition(variant.condition, { selections: states }) === true);
    return matched.length === 1 ? matched[0]! : feature;
}
export function map_layer_label(feature: NamedFeature, states: Record<string, string>): string {
    return map_label_source(feature, states).label;
}
/** Draw coincident text once; keep the actual source object for page-search highlighting. */
export function map_display_markers(visible: MapScene['markers'], states: Record<string, string>, searchMarkerId?: string) {
    const result: MapScene['markers'] = [];
    const groups = new Map<string, { anchor: MapScene['markers'][number]; index: number }[]>();
    for (const marker of visible) {
        if (marker.kind !== 'label') { result.push(marker); continue; }
        const label = map_layer_label(marker, states);
        if (!label) continue;
        const sameName = groups.get(label) || [];
        // Compare with the first anchor, not the last duplicate: a chain must not merge distant labels.
        // The surface and layered resources can differ by just under half a world unit.
        const match = sameName.find(({ anchor }) => anchor.layerId === marker.layerId &&
            Math.hypot(anchor.position.x - marker.position.x, anchor.position.y - marker.position.y) <= 0.5);
        if (match) {
            if (marker.id === searchMarkerId) result[match.index] = marker;
        } else {
            sameName.push({ anchor: marker, index: result.length });
            groups.set(label, sameName);
            result.push(marker);
        }
    }
    return result;
}
/** Converted group IDs define context; equal floor names never join unrelated groups. */
export function map_layer_context(layers: MapScene['layers'], selected: string, states: Record<string, string>, include_unknown: boolean) {
    const focus = layers.find(layer => layer.id === selected && map_visible(layer.condition, states, include_unknown));
    return focus ? layers.filter(layer => layer.groupId === focus.groupId && map_visible(layer.condition, states, include_unknown)) : [];
}
export function map_overlay_bounds(overlays: MapOverlay[]): MapScene['bounds'] | undefined {
    if (!overlays.length) return undefined;
    const points = overlays.flatMap(overlay => overlay.corners || overlay.bounds);
    return [{ x: Math.min(...points.map(point => point.x)), y: Math.min(...points.map(point => point.y)) },
        { x: Math.max(...points.map(point => point.x)), y: Math.max(...points.map(point => point.y)) }];
}
/** The old picker used the midpoint of each group's complete image bounds. */
export function map_group_centers(scene: Pick<MapScene, 'layers' | 'overlays'>) {
    const floorGroups = new Map(scene.layers.map(layer => [layer.id, layer.groupId]));
    const groups = new Map<string, MapOverlay[]>();
    for (const overlay of scene.overlays) {
        if (overlay.kind !== 'layer' || !overlay.layerId) continue;
        const id = floorGroups.get(overlay.layerId); if (!id) continue;
        const images = groups.get(id) || []; images.push(overlay); groups.set(id, images);
    }
    return [...groups].map(([id, images]) => {
        const bounds = map_overlay_bounds(images)!;
        return { id, position: { x: (bounds[0].x + bounds[1].x) / 2, y: (bounds[0].y + bounds[1].y) / 2 } };
    });
}
export function map_nearest_group(groups: ReturnType<typeof map_group_centers>, center: MapCoordinate | null) {
    if (!center) return null;
    let selected: string | null = null, distance = 1024;
    for (const group of groups) {
        const next = Math.hypot(center.x - group.position.x, center.y - group.position.y);
        if (next < distance) { selected = group.id; distance = next; }
    }
    return selected;
}
export function map_image_corners(overlay: MapOverlay): [MapCoordinate, MapCoordinate, MapCoordinate, MapCoordinate] {
    if (overlay.corners) return overlay.corners;
    const [a, b] = overlay.bounds;
    const low_x = Math.min(a.x, b.x), high_x = Math.max(a.x, b.x);
    const low_y = Math.min(a.y, b.y), high_y = Math.max(a.y, b.y);
    // Display convention: Leaflet latitude=x, longitude=-y.
    return [{ x: high_x, y: high_y }, { x: high_x, y: low_y }, { x: low_x, y: low_y }, { x: low_x, y: high_y }];
}
export function image_affine(corners: Array<{ x: number; y: number }>, size = 1000): string {
    const [origin, right, opposite, down] = corners;
    if (!origin || !right || !opposite || !down || corners.some(point => !Number.isFinite(point.x) || !Number.isFinite(point.y))) throw new Error('Invalid image corners');
    const dx = right.x - origin.x, dy = right.y - origin.y, vx = down.x - origin.x, vy = down.y - origin.y;
    if (Math.abs(opposite.x - origin.x - dx - vx) > 0.02 || Math.abs(opposite.y - origin.y - dy - vy) > 0.02) throw new Error('Non-affine map image');
    return `matrix(${dx / size},${dy / size},${vx / size},${vy / size},${origin.x},${origin.y})`;
}
export function map_edge_mask(edge?: MapOverlay['edgeFade']): string {
    if (!edge) return 'none';
    const gradient = (axis: string, fraction: number) => fraction === 0 ? 'linear-gradient(#000,#000)'
        : `linear-gradient(${axis},transparent 0%,#000 ${fraction * 100}%,#000 ${(1 - fraction) * 100}%,transparent 100%)`;
    return `${gradient('to right', edge.horizontal)},${gradient('to bottom', edge.vertical)}`;
}
