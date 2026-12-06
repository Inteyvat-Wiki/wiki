import { selectedConditions, type InputCondition } from '@inteyvat-wiki/wiki-contracts/condition';
import type { MapDisplayCondition, MapMaskConditions, MapScene, MapStateChoice } from '@inteyvat-wiki/wiki-contracts/map';

/** Remove identical predicates, retaining different states/ranges of one control. */
export function unique_map_conditions(conditions: InputCondition[]): InputCondition[] {
    const seen = new Set<string>();
    return conditions.filter(condition => {
        const key = JSON.stringify(Object.entries(condition).filter(([, value]) => value !== undefined).sort(([a], [b]) => a.localeCompare(b)));
        if (seen.has(key)) return false;
        seen.add(key); return true;
    });
}

/** Select through exported group/layer identities, including currently hidden
 * images and sibling floors. No name, raw ID or image-path inference belongs here.
 */
export function map_condition_scope(scene: MapScene | undefined, maskId: string, layerId: string): {
    groups: MapMaskConditions[]; conditions: InputCondition[]; choices: MapStateChoice[];
    inferredNames: Map<string, Array<{ from: string; to: string; step: number }>>;
} {
    const inferredNames = new Map<string, Array<{ from: string; to: string; step: number }>>();
    if (!scene) return { groups: [], conditions: [], choices: [], inferredNames };
    const selectedMask = scene.maskGroups?.find(group => group.id === maskId);
    const selectedFloor = scene.layers.find(floor => floor.id === layerId);
    const floors = selectedFloor ? scene.layers.filter(floor => floor.groupId === selectedFloor.groupId) : [];
    const floorIds = new Set(floors.map(floor => floor.id));
    const overlayIds = new Set(selectedMask?.overlayIds || []);
    const maskOverlayIds = new Set((scene.maskGroups || []).flatMap(group => group.overlayIds));
    const groupIds = new Set(selectedMask?.conditionIds || []), keys = new Set<string>();
    const predicate = (value?: MapDisplayCondition) => {
        for (const { key } of selectedConditions(value)) keys.add(key);
    };
    const byChoice = new Map(scene.states.map(choice => [choice.id, choice.taskCondition]));
    const names = (feature: Pick<MapScene['markers'][number], 'label' | 'labelVariants'>) => {
        for (const variant of feature.labelVariants || []) {
            predicate(variant.condition);
            const [selected] = selectedConditions(variant.condition);
            if (variant.completionEvidence !== 'inferred' || variant.condition.length !== 1 || !selected) continue;
            const step = byChoice.get(selected.key);
            if (!step) continue;
            const id = step.id;
            const pairs = inferredNames.get(id) || [];
            if (!pairs.some(p => p.from === feature.label && p.to === variant.label)) pairs.push({ from:feature.label, to:variant.label, step:step.step });
            inferredNames.set(id, pairs);
        }
    };
    for (const floor of floors) {
        predicate(floor.condition);
        names(floor);
    }
    for (const overlay of scene.overlays) {
        if (overlay.layerId && floorIds.has(overlay.layerId)) overlayIds.add(overlay.id);
        // Unscoped scene/boundary images need controls even without a floor or
        // a clickable mask. Mask images retain their existing click-to-inspect scope.
        if (overlayIds.has(overlay.id) || !overlay.layerId && !maskOverlayIds.has(overlay.id)) predicate(overlay.condition);
    }
    // Group selection scopes the controls, never the display state of the names themselves.
    const renameIds = new Set(selectedMask?.renameIds || []);
    for (const marker of scene.markers) {
        const local = !marker.layerId || floorIds.has(marker.layerId);
        if (local) predicate(marker.condition);
        if (marker.kind === 'label' ? renameIds.has(marker.id) : local) names(marker);
    }
    for (const area of scene.areas || []) if (renameIds.has(area.id)) names(area);
    for (const region of scene.regions) if (!region.layerId || floorIds.has(region.layerId)) predicate(region.condition);
    const groups = (scene.maskConditions || []).filter(group => groupIds.has(group.id)
        || group.overlayIds.some(id => overlayIds.has(id)) || keys.has(group.previewKey));
    const choices = scene.states.filter(choice => keys.has(choice.id));
    const conditions = unique_map_conditions([
        ...groups.flatMap(group => group.rules.flatMap(rule => rule.when.filter(token => typeof token !== 'string'))),
        ...choices.flatMap(choice => choice.taskCondition ? [choice.taskCondition] : []),
    ]);
    const previewKeys = new Set((scene.maskConditions || []).map(group => group.previewKey));
    // An exported choice without a task binding stays an explicit choice. Do not
    // manufacture a quest identity or dependency by parsing its label/key.
    return { groups, conditions, inferredNames, choices: choices.filter(choice => !choice.taskCondition && !previewKeys.has(choice.id)) };
}
