<template>
    <main class="map-workspace">
        <MapSceneCanvas v-if="scene" :key="scene.id" :scene="scene" :states="display_states" :layer="layer" :marker-kinds="marker_kinds"
            :show-regions="show_regions" :area-levels="area_levels" :show-boundaries="show_boundaries" :show-layer-extents="show_layer_extents" :show-unknown="show_unknown" :all-levels="all_levels" :target="target" :target-bounds="target_bounds"
            :inspect-height="show_heights" :height-point="height_point" :height-radius="height_radius" :height-polygon="height_hits.find(hit => hit.id === height_selected)?.polygon"
            :inspect-masks="show_map_conditions" :selected-mask="selected_mask_id" :location-point="location_point" :search-marker-id="search_marker_id"
            @floor="focus_floor" @record="open_record" @destination="open_destination" @center="view_center = $event" @probe="height_point = $event" @mask="open_mask" />
        <div class="map-toolbar">
            <el-select v-model="scene_id" :aria-label="$t('map.select_scene')" :placeholder="$t('map.select_scene')" class="scene-select" @change="change_scene">
                <el-option v-for="entry in index?.scenes" :key="entry.id" :value="entry.id" :label="entry.label" />
            </el-select>
            <el-button aria-haspopup="dialog" :disabled="loading || !scene" @click="show_settings = true">{{ $t('map.settings') }}</el-button>
            <el-button :type="show_heights ? 'primary' : 'default'" @click="show_heights = !show_heights">{{ $t('map.height.title') }}</el-button>
            <el-button :type="show_map_conditions ? 'primary' : 'default'" :aria-pressed="show_map_conditions" :disabled="!has_map_conditions" @click="show_map_conditions = !show_map_conditions">{{ $t('map.mask_groups.title') }}</el-button>
            <el-select v-if="available_layers.length" :model-value="layer" clearable @update:model-value="layer = $event || ''" :placeholder="$t('map.surface')" class="floor-select">
                <el-option value="" :label="$t('map.surface')" />
                <el-option v-for="floor in available_layers" :key="floor.id" :value="floor.id" :disabled="!map_visible(floor.condition, display_states, show_unknown)" :label="map_layer_label(floor, display_states)" />
            </el-select>
        </div>
        <MapAreaHeights v-if="show_heights && scene" :point="height_point" :radius="height_radius" :levels="height_levels" :hits="height_hits" :states="display_states" :selected="height_selected"
            @close="show_heights = false" @radius="height_radius = $event" @levels="height_levels = $event" @select="height_selected = $event" />
        <div v-if="loading || failure" class="map-status" role="status">
            <template v-if="failure">{{ $t('map.scene_failed') }} <el-button link @click="index ? load_scene() : initialize()">{{ $t('common.retry') }}</el-button></template>
            <template v-else>{{ $t('common.loading') }}</template>
        </div>
        <div v-else-if="location_request.invalid || missing_place" class="map-status" role="status">{{ $t('map.location_invalid') }}</div>
        <el-drawer v-model="show_settings" :title="$t('map.settings')" size="min(28rem, 96vw)"
            header-class="map-settings-header" body-class="map-settings-body">
            <div v-if="scene" class="map-settings">
                <section aria-labelledby="map-place-heading">
                    <h3 id="map-place-heading"><label for="map-place-search">{{ $t('uiHelp.mapSettings.find') }}</label></h3>
                    <DirectorySearchInput id="map-place-search" v-model="search" :label="$t('map.place_search')" />
                    <ul v-if="search_results.length" class="map-results" aria-labelledby="map-place-heading">
                        <li v-for="entry in search_results" :key="entry.id">
                            <button type="button" @click="locate_result(entry)">
                                <span>{{ entry.label }}</span>
                                <small v-if="entry.area">{{ $t(entry.area.level === 1 ? 'map.primary_areas' : 'map.secondary_areas') }}</small>
                                <small v-else-if="entry.marker">{{ $t(`map.marker_kinds.${entry.marker.kind}`) }}</small>
                            </button>
                        </li>
                    </ul>
                    <p v-else-if="search.trim()" class="map-no-results" role="status">{{ $t('map.no_results') }}</p>
                </section>
                <section aria-labelledby="map-markers-heading">
                    <h3 id="map-markers-heading">{{ $t('map.markers') }}</h3>
                    <el-checkbox-group v-model="marker_kinds" class="map-option-grid" :aria-label="$t('map.markers')">
                        <el-checkbox v-for="kind in kinds" :key="kind" :value="kind">{{ $t(`map.marker_kinds.${kind}`) }}</el-checkbox>
                    </el-checkbox-group>
                </section>
                <section aria-labelledby="map-overlays-heading">
                    <h3 id="map-overlays-heading">{{ $t('uiHelp.mapSettings.overlays') }}</h3>
                    <el-switch id="map-region-ranges" v-model="show_regions" class="map-setting-row"
                        :active-text="$t('map.region_ranges')" :aria-label="$t('map.region_ranges')" />
                    <el-checkbox-group v-if="show_regions" v-model="area_levels" class="map-option-grid area-levels" :aria-label="$t('map.region_ranges')">
                        <el-checkbox :value="1"><span class="area-swatch primary" aria-hidden="true"></span>{{ $t('map.primary_areas') }}</el-checkbox>
                        <el-checkbox :value="2"><span class="area-swatch secondary" aria-hidden="true"></span>{{ $t('map.secondary_areas') }}</el-checkbox>
                    </el-checkbox-group>
                    <el-switch id="map-boundary-ranges" v-model="show_boundaries" class="map-setting-row"
                        :active-text="$t('map.boundary_ranges')" :aria-label="$t('map.boundary_ranges')" />
                    <el-switch id="map-layer-ranges" v-model="show_layer_extents" class="map-setting-row"
                        :active-text="$t('map.layer_ranges')" :aria-label="$t('map.layer_ranges')" />
                </section>
                <section aria-labelledby="map-visibility-heading">
                    <h3 id="map-visibility-heading">{{ $t('uiHelp.mapSettings.visibility') }}</h3>
                    <el-switch id="map-all-levels" v-model="all_levels" class="map-setting-row"
                        :active-text="$t('map.all_levels')" :aria-label="$t('map.all_levels')" />
                    <el-switch id="map-unknown" v-model="show_unknown" class="map-setting-row"
                        :active-text="$t('map.include_unknown')" :aria-label="$t('map.include_unknown')" />
                </section>
            </div>
        </el-drawer>
        <el-drawer v-model="show_condition_details" :title="$t('map.mask_groups.title')" direction="rtl" size="min(520px, 95vw)"
            :modal="false" :lock-scroll="false" modal-class="map-mask-drawer-overlay" destroy-on-close>
            <template v-if="scene">
                <MapMaskConditions v-model="condition_values" :groups="condition_scope.groups" :conditions="condition_scope.conditions" :inferred-names="condition_scope.inferredNames" :all-groups="scene.maskConditions" :dependencies="task_dependencies" :states="scene.states" />
                <div v-for="choice in condition_scope.choices" :key="choice.id" class="map-state">
                    <label>{{ choice.label }}</label>
                    <el-radio-group :model-value="selections[choice.id] || ''" :aria-label="choice.label" size="small" @update:model-value="select_state(choice.id, String($event))">
                        <el-radio-button v-for="option in choice.options" :key="option.id" :value="option.id">{{ option.label }}</el-radio-button>
                    </el-radio-group>
                </div>
            </template>
            <template #footer>
                <el-button :disabled="!scene || loading" @click="reset_map_conditions">{{ $t('map.mask_groups.reset_all') }}</el-button>
            </template>
        </el-drawer>
        <el-drawer v-model="show_record" :title="$t('map.record_detail')" size="min(720px, 95vw)" destroy-on-close>
            <MapRecordDetail v-if="record_id" :record-id="record_id" :image="record_image" />
        </el-drawer>
    </main>
</template>

<script setup lang="ts">
import { map_layer_label, map_visible, valid_map_selections, valid_map_condition_values, map_group_centers, map_nearest_group, map_area_bounds } from '~~/shared/map_display';
import type { ConditionValues } from '@inteyvat-wiki/wiki-contracts/condition';
import { resolve_map_mask_previews } from '~/utils/map_mask_conditions';
import { map_condition_scope } from '~/utils/map_condition_scope';
import { map_height_hits } from '~~/shared/map_heights';
import { resolve_map_location, map_location_position, map_place_marker } from '~~/shared/map_location';
import { route_session, hit_position, search_page_key } from '~/utils/page_search';
import type { MapArea, MapCoordinate, MapMarker, MapRegion } from '@inteyvat-wiki/wiki-contracts/map';
import type { MapSceneDisplayResponse, MapSceneIndexDisplayResponse, MapTaskDependencies } from '@inteyvat-wiki/wiki-contracts/api';
const { locale } = useI18n();
const route = useRoute(), router = useRouter();
const index = ref<MapSceneIndexDisplayResponse>(), scene = shallowRef<MapSceneDisplayResponse>();
const location_request = computed(() => index.value ? resolve_map_location(route.query, index.value.scenes) : { location: null, invalid: false });
const location_point = shallowRef<MapCoordinate | null>(null);
const missing_place = computed(() => {
    const location = location_request.value.location;
    return location && 'place' in location && scene.value?.id === location.scene && !map_place_marker(location, scene.value);
});
const task_dependencies = shallowRef<MapTaskDependencies>();
const scene_id = ref('teyvat'), selections = ref<Record<string, string>>({}), layer = ref(''), target = ref<MapCoordinate | null>(null);
const target_bounds = ref<MapSceneDisplayResponse['bounds'] | null>(null);
const view_center = ref<MapCoordinate | null>(null);
const show_heights = ref(false), height_point = ref<MapCoordinate | null>(null), height_radius = ref(100), height_levels = ref<number[]>([1, 2]), height_selected = ref('');
const height_hits = computed(() => scene.value && height_point.value ? map_height_hits(scene.value.areas || [], height_point.value, height_radius.value, height_levels.value) : []);
watch(height_hits, hits => { if (!hits.some(hit => hit.id === height_selected.value)) height_selected.value = ''; });
const kinds: MapMarker['kind'][] = ['label', 'place', 'teleport', 'statue', 'domain', 'cross-scene-entry', 'npc'];
const marker_kinds = ref<MapMarker['kind'][]>(kinds.filter(kind => kind !== 'npc'));
const show_regions = ref(false), show_boundaries = ref(true), show_layer_extents = ref(false), show_unknown = ref(true), all_levels = ref(true);
const area_levels = ref<number[]>([1, 2]);
const show_settings = ref(false), show_record = ref(false), loading = ref(false), failure = ref(false);
const show_map_conditions = ref(false), show_condition_details = ref(false), selected_mask_id = ref('');
const selected_mask = computed(() => scene.value?.maskGroups?.find(group => group.id === selected_mask_id.value));
const condition_scope = computed(() => map_condition_scope(scene.value, selected_mask_id.value, layer.value));
const has_map_conditions = computed(() => !!(scene.value?.maskGroups?.length || scene.value?.maskConditions?.length
    || scene.value?.layers.some(floor => floor.condition || floor.labelVariants?.length)
    || condition_scope.value.conditions.length || condition_scope.value.choices.length));
const has_scoped_conditions = computed(() => !!(condition_scope.value.conditions.length || condition_scope.value.choices.length));
watch(show_map_conditions, enabled => {
    if (!enabled) { show_condition_details.value = false; selected_mask_id.value = ''; }
    else show_condition_details.value = has_scoped_conditions.value;
});
watch(layer, () => {
    if (show_map_conditions.value) show_condition_details.value = !!selected_mask.value || has_scoped_conditions.value;
});
watch(show_condition_details, open => { if (!open) selected_mask_id.value = ''; });
const search = ref(''), record_id = ref('');
const record_image = computed(() => scene.value?.markers.find(marker => marker.recordId === record_id.value && marker.image)?.image);
const condition_values = ref<ConditionValues>({});
const display_states = computed(() => resolve_map_mask_previews(scene.value?.maskConditions, selections.value, condition_values.value, task_dependencies.value, scene.value?.states).states);
let request = 0;
const state_key = () => `wiki-map-states-v1:${scene_id.value}`;
const condition_key = () => `wiki-map-source-conditions-v1:${scene.value?.id}`;
const group_centers = computed(() => scene.value ? map_group_centers(scene.value) : []);
const eligible_layers = computed(() => (scene.value?.layers || []).filter(floor => map_visible(floor.condition, display_states.value, show_unknown.value)));
const nearby_group = computed(() => {
    const eligible = new Set(eligible_layers.value.map(floor => floor.groupId));
    return map_nearest_group(group_centers.value.filter(group => eligible.has(group.id)), view_center.value);
});
// Only the surface picker follows the camera. A selected floor owns its group until explicitly changed.
const available_layers = computed(() => {
    const selected = scene.value?.layers.find(floor => floor.id === layer.value);
    const group = selected?.groupId ?? nearby_group.value;
    const floors = eligible_layers.value.filter(floor => floor.groupId === group);
    // Keep the selection available for navigation if a task condition temporarily hides its artwork.
    if (selected && !floors.includes(selected)) floors.push(selected);
    return floors.sort((a, b) => b.order - a.order);
});
function focus_floor(id?: string) {
    // An explicit surface selection is ''; locating a target without floor information leaves selection alone.
    if (id !== undefined && (id === '' || eligible_layers.value.some(floor => floor.id === id))) layer.value = id;
}
const search_results = computed(() => {
    const needle = search.value.trim().toLocaleLowerCase();
    if (!needle || !scene.value) return [];
    const results: Array<{ id: string; label: string; marker?: MapMarker; region?: MapRegion; area?: MapArea }> = [];
    for (const area of scene.value.areas || []) {
        const label = map_layer_label(area, display_states.value);
        if (label.toLocaleLowerCase().includes(needle) || area.description.toLocaleLowerCase().includes(needle))
            results.push({ id: area.id, label, area });
    }
    for (const marker of scene.value.markers) {
        if (!kinds.includes(marker.kind) || !map_visible(marker.condition, display_states.value, show_unknown.value)) continue;
        const label = map_layer_label(marker, display_states.value);
        if (label.toLocaleLowerCase().includes(needle) || marker.description.toLocaleLowerCase().includes(needle))
            results.push({ id: marker.id, label, marker });
    }
    for (const region of scene.value.regions) if (region.label.toLocaleLowerCase().includes(needle)) results.push({ id: region.id, label: region.label, region });
    return results.slice(0, 60);
});
function persist_states() {
    if (!scene.value) return;
    try { localStorage.setItem(state_key(), JSON.stringify(Object.fromEntries(scene.value.states.map(choice => [choice.id, selections.value[choice.id] ?? null])))); } catch { /* Optional storage. */ }
}
function select_state(id: string, value: string) {
    const next = { ...selections.value }; if (value) next[id] = value; else delete next[id]; selections.value = next; persist_states();
}
function reset_map_conditions() {
    if (!scene.value) return;
    selections.value = valid_map_selections(scene.value.states, null);
    condition_values.value = valid_map_condition_values(scene.value.maskConditions, null, scene.value.states);
    persist_states();
}
watch(condition_values, value => {
    if (!scene.value) return;
    try { localStorage.setItem(condition_key(), JSON.stringify(valid_map_condition_values(scene.value.maskConditions, value, scene.value.states))); } catch { /* Optional storage. */ }
});
async function load_scene(keep_view = false) {
    if (!scene_id.value) return;
    const retain = keep_view && scene.value?.id === scene_id.value;
    if (!retain) {
        show_condition_details.value = false; selected_mask_id.value = ''; location_point.value = null;
        loading.value = true; failure.value = false;
    }
    const current = ++request;
    try {
        const value = await get_map_scene(scene_id.value); if (current !== request) return;
        if (retain) { scene.value = value; return; }
        let stored: unknown; try { stored = JSON.parse(localStorage.getItem(state_key()) || 'null'); } catch { stored = null; }
        selections.value = valid_map_selections(value.states, stored);
        if (scene.value?.id !== value.id) {
            view_center.value = null; height_point.value = null; height_selected.value = ''; layer.value = '';
        } else if (!value.layers.some(floor => floor.id === layer.value)) layer.value = '';
        target.value = null; target_bounds.value = null; search.value = ''; scene.value = value;
        let conditions: unknown; try { conditions = JSON.parse(localStorage.getItem(condition_key()) || 'null'); } catch { conditions = null; }
        condition_values.value = valid_map_condition_values(value.maskConditions, conditions, value.states);
        show_condition_details.value = show_map_conditions.value && has_scoped_conditions.value;
        apply_location();
    } catch { if (current === request && !retain) { failure.value = true; scene.value = undefined; } }
    finally { if (current === request) loading.value = false; }
}
async function initialize() {
    loading.value = true;
    try { [index.value, task_dependencies.value] = await Promise.all([get_map_scene_index(), get_map_task_dependencies()]);
        if (location_request.value.location) scene_id.value = location_request.value.location.scene;
        if (!index.value.scenes.some(entry => entry.id === scene_id.value)) scene_id.value = index.value.scenes[0]?.id || '';
        await load_scene();
    } catch { failure.value = true; loading.value = false; }
}
function apply_location() {
    const location = location_request.value.location;
    location_point.value = null;
    if (!location || location.scene !== scene.value?.id) return;
    if ('place' in location) {
        const marker = map_place_marker(location, scene.value);
        if (marker) { locate(marker); location_point.value = marker.position; }
        else target.value = null;
        return;
    }
    location_point.value = map_location_position(location);
    if (location_point.value) { target_bounds.value = null; target.value = { ...location_point.value }; }
}
async function sync_location() {
    if (!index.value) return;
    const location = location_request.value.location;
    if (!location) { location_point.value = null; target.value = null; return; }
    if (scene_id.value !== location.scene || scene.value?.id !== location.scene || loading.value) {
        scene_id.value = location.scene; await load_scene();
    } else apply_location();
}
async function change_scene() {
    location_point.value = null;
    if (['scene', 'x', 'z', 'place'].some(key => route.query[key] !== undefined)) {
        const query = { ...route.query }; delete query.scene; delete query.x; delete query.z; delete query.place;
        await router.replace({ query });
    }
    await load_scene();
}
async function open_destination(id: string) {
    if (!index.value?.scenes.some(entry => entry.id === id)) return;
    scene_id.value = id;
    await change_scene();
}
watch(() => [route.query.scene, route.query.x, route.query.z, route.query.place], sync_location);
function locate(marker: MapMarker) {
    if (kinds.includes(marker.kind) && !marker_kinds.value.includes(marker.kind)) marker_kinds.value.push(marker.kind);
    focus_floor(marker.layerId); target_bounds.value = null; target.value = { x: marker.position.x, y: marker.position.y }; show_settings.value = false;
}
function locate_result(entry: { marker?: MapMarker; region?: MapRegion; area?: MapArea }) {
    if (entry.area) {
        const bounds = map_area_bounds(entry.area);
        show_settings.value = false;
        if (!bounds) { open_record(entry.area.recordId); return; }
        show_regions.value = true;
        if (!area_levels.value.includes(entry.area.level)) area_levels.value.push(entry.area.level);
        target.value = null; target_bounds.value = bounds;
        return;
    }
    if (entry.marker) { locate(entry.marker); return; }
    const region = entry.region; if (!region) return;
    const points = [...region.rings.flat(), ...(region.mesh?.vertices || []), ...(region.circles || []).flatMap(circle => [
        { x: circle.center.x - circle.radius, y: circle.center.y - circle.radius }, { x: circle.center.x + circle.radius, y: circle.center.y + circle.radius }])];
    if (!points.length) return;
    if (region.kind === 'region') show_regions.value = true;
    else if (region.kind === 'layer-extent') show_layer_extents.value = true;
    else show_boundaries.value = true;
    focus_floor(region.layerId); target.value = null;
    target_bounds.value = [{ x: Math.min(...points.map(point => point.x)), y: Math.min(...points.map(point => point.y)) },
        { x: Math.max(...points.map(point => point.x)), y: Math.max(...points.map(point => point.y)) }];
    show_settings.value = false;
}
function open_record(id: string) { record_id.value = id; show_record.value = true; }
function open_mask(id: string) {
    if (!show_map_conditions.value || !scene.value?.maskGroups?.some(group => group.id === id)) return;
    selected_mask_id.value = id; show_condition_details.value = true; show_settings.value = false;
}
watch(()=>route.query.record, id=>{if(typeof id==='string' && /^[a-zA-Z0-9_-]+$/.test(id)) open_record(id);},{immediate:true});
// Scene field paths refer to the unfiltered scene arrays, not the visible map layers.
const search_scene_field = computed(() => {
    if (!import.meta.client) return;
    const hits=route_session(router,route)?.occurrences.value || [];
    const field = hits[hit_position(hits,route)]?.field;
    return field?.kind === 'scene' && field.id === scene.value?.id ? field : undefined;
});
const search_marker_id = computed(() => {
    const path = search_scene_field.value?.path;
    return path?.[0] === 'markers' && typeof path[1] === 'number' ? scene.value?.markers[path[1]]?.id : undefined;
});
onMounted(()=>watch([scene, search_scene_field],([value,field])=>{
    if(!value || !field) return;
    const [group,index]=field.path;
    if(typeof index!=='number') return;
    if(group==='markers') locate_result({marker:value.markers[index]});
    if(group==='areas') locate_result({area:value.areas?.[index]});
    if(group==='regions') locate_result({region:value.regions[index]});
},{immediate:true,flush:'post'}));
watch(locale, initialize);
onMounted(() => {
    watch(() => search_page_key(route), () => { if (index.value && scene_id.value) void load_scene(true); });
    void initialize();
});
</script>

<style scoped>
.map-workspace {
    --control-inset: 10px; --control-gap: 8px; --zoom-width: 34px;
    position: relative; height: 100%; width: 100%; min-height: 0; min-width: 0;
}
.map-workspace :deep(.leaflet-control-zoom) {
    box-sizing: border-box; width: var(--zoom-width); margin: var(--control-inset) 0 0 var(--control-inset);
}
.map-workspace :deep(.leaflet-control-zoom a) { width: 100%; }
.map-toolbar {
    position: absolute; inset: var(--control-inset) var(--control-inset) auto calc(var(--control-inset) + var(--zoom-width) + var(--control-gap));
    z-index: 800; display: flex; flex-wrap: wrap; align-items: center; gap: var(--control-gap); pointer-events: none;
}
.map-toolbar > * { pointer-events: auto; }
.map-toolbar > .el-button + .el-button { margin-left: 0; }
.scene-select, .floor-select { width: min(300px, 70vw); }
.map-status { position: absolute; top: 90px; left: 50%; transform: translateX(-50%); z-index: 900; background: var(--el-bg-color); padding: 12px 20px; border-radius: 6px; }
.map-settings { color: var(--el-text-color-regular); font-size: var(--el-font-size-base); }
:global(.el-drawer__header.map-settings-header) { margin-bottom: 0; padding-bottom: 16px; border-bottom: 1px solid var(--el-border-color-lighter); }
:global(.el-drawer__body.map-settings-body) { overscroll-behavior: contain; padding-block: 0 max(16px, env(safe-area-inset-bottom)); }
.map-settings section { padding-block: 16px; }
.map-settings section + section { border-top: 1px solid var(--el-border-color-lighter); }
.map-settings h3 { margin: 0 0 8px; font-size: var(--el-font-size-base); font-weight: 600; color: var(--el-text-color-primary); }
.map-settings .directory-search-field { margin-bottom: 0; }
.map-option-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(9.5rem, 100%), 1fr)); gap: 2px 12px; }
.map-option-grid :deep(.el-checkbox) { margin: 0; min-width: 0; min-height: 32px; height: auto; white-space: normal; }
.map-option-grid :deep(.el-checkbox__label) { line-height: 1.45; overflow-wrap: anywhere; }
.map-setting-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 36px; height: auto; }
.map-setting-row :deep(.el-switch__label--right) { order: -1; flex: 1; min-width: 0; height: auto; margin: 0;
    line-height: 1.5; white-space: normal; color: var(--el-text-color-regular); }
.area-levels { padding-inline-start: 12px; margin-block: 2px 6px; border-inline-start: 2px solid var(--el-border-color-light); }
.area-swatch { display: inline-block; width: 16px; margin-inline-end: 6px; vertical-align: middle; }
.area-swatch.primary { border-top: 3px solid #e4b85c; }
.area-swatch.secondary { border-top: 2px solid #70cbd4; }
.map-state { display: grid; gap: 6px; margin: 18px 0; }
.map-results { list-style: none; margin: 6px 0 0; padding: 0; max-height: min(15rem, 32dvh); overflow-y: auto; scrollbar-width: thin; }
.map-results button { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; width: 100%; min-height: 36px;
    padding: 6px 8px; border: 0; border-radius: var(--el-border-radius-base); background: transparent; color: inherit; font: inherit; text-align: start; cursor: pointer; }
.map-results button span { min-width: 0; overflow-wrap: anywhere; }
.map-results button small { flex: none; color: var(--el-text-color-secondary); }
.map-results button:hover, .map-results button:focus-visible { background: var(--el-fill-color-light); }
.map-results button:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
.map-no-results { margin: 8px 0 0; color: var(--el-text-color-secondary); font-size: var(--el-font-size-small); }
@media (max-width: 767px), (pointer: coarse) {
    .map-option-grid :deep(.el-checkbox), .map-setting-row, .map-results button { min-height: 44px; }
}
:global(.map-mask-drawer-overlay) { pointer-events:none; }
:global(.map-mask-drawer-overlay .el-drawer) { pointer-events:auto; }
</style>
