import { computed, ref, watch } from 'vue';
import type { WeaponDisplayResponse as Weapon } from '@inteyvat-wiki/wiki-contracts/api';

export function use_weapon_levels(base: () => Weapon['stats']['base']) {
    const stages = computed(() => base().flatMap((row, ascension) => {
        const levels = Object.keys(row).map(Number).filter(Number.isSafeInteger).sort((a, b) => a - b);
        return levels.length ? [{ ascension, levels }] : [];
    }));
    const ascension = ref<number>();
    const level = ref<number>();
    const levels = computed(() => stages.value.find(stage => stage.ascension === ascension.value)?.levels);

    // A different stat table resets both controls, even if its last stage has the same number.
    watch(stages, rows => { ascension.value = rows.at(-1)?.ascension; }, { immediate: true });
    watch(levels, options => { level.value = options?.at(-1); }, { immediate: true });
    return { stages, ascension, levels, level };
}
