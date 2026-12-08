import type { ItemCommon } from '@inteyvat-wiki/wiki-contracts/common';
import type { CharacterDisplayResponse as Character } from '@inteyvat-wiki/wiki-contracts/character';
import type { WeaponDisplayResponse as Weapon } from '@inteyvat-wiki/wiki-contracts/weapon';
import type { Artifact, ArtifactItem } from '@inteyvat-wiki/wiki-contracts/artifact';
import type { Geography } from '@inteyvat-wiki/wiki-contracts/geography';
import type { Readable } from '@inteyvat-wiki/wiki-contracts/readable';
import type { OutfitItem } from '@inteyvat-wiki/wiki-contracts/api';
import type { ChapterGroup } from '@inteyvat-wiki/wiki-contracts/chapter_group';
import type { TaskPage } from '@inteyvat-wiki/wiki-contracts/task';
import type { Npc } from '@inteyvat-wiki/wiki-contracts/npc';
import { entry_plain_text } from '~~/shared/archive_display';
import { format_dialog } from './dialog_copy';

function join_blocks(parts: (string | null | undefined)[]): string {
    return parts.map(part => part ? entry_plain_text(part) : '').filter(Boolean).join('\n\n');
}

export function item_common_copy_text<T extends string | null>(items: readonly ItemCommon<T>[], title?: string): string {
    const sections: (string | null | undefined)[] = [];
    if (title && (items.length !== 1 || entry_plain_text(title) !== entry_plain_text(items[0]?.name || ''))) {
        sections.push(title);
    }
    for (const item of items) {
        sections.push(item.name);
        for (const info of item.info) {
            if (info.type === 'text-list') {
                if (info.title) sections.push(info.title);
                sections.push(...info.description);
            } else {
                const label = info.title ? entry_plain_text(info.title) : '';
                const text = entry_plain_text(info.description);
                if (text) sections.push(label ? `${label}：${text}` : text);
            }
        }
    }
    return join_blocks(sections);
}

export function character_copy_text(character: Character): string {
    const parts: (string | null | undefined)[] = [character.name];
    for (const skill of character.skills) {
        parts.push(skill.title, skill.description);
    }
    for (const talent of character.talents) {
        parts.push(talent.title, talent.description);
    }
    for (const constellation of character.constellations) {
        parts.push(constellation.title, constellation.description);
    }
    for (const story of character.stories) {
        parts.push(story.title, story.content);
    }
    for (const voice of character.voiceovers) {
        parts.push(voice.title, voice.content);
    }
    return join_blocks(parts);
}

export function weapon_copy_text(weapon: Weapon): string {
    const parts: (string | null | undefined)[] = [weapon.name, weapon.description];
    if (weapon.effect) parts.push(weapon.effect.name, weapon.effect.description);
    parts.push(...weapon.story);
    if (weapon.refine_material) parts.push(weapon.refine_material.name, weapon.refine_material.description);
    return join_blocks(parts);
}

export function artifact_copy_text(artifact: Artifact): string {
    const parts: (string | null | undefined)[] = [artifact.name];
    if (artifact.effect) {
        for (const text of Object.values(artifact.effect)) {
            if (typeof text === 'string') parts.push(text);
        }
    }
    for (const slot of ['flower', 'plume', 'sands', 'goblet', 'circlet'] as const) {
        const piece = artifact[slot] as ArtifactItem | undefined;
        if (piece) parts.push(piece.name, piece.description, piece.story);
    }
    return join_blocks(parts);
}

export function geography_copy_text(geography: Geography): string {
    const parts: (string | null | undefined)[] = [geography.name, geography.description];
    if (geography.type !== 'region_intro') {
        for (const tab of geography.tabs) parts.push(tab.name, tab.description);
    }
    return join_blocks(parts);
}

export function readable_copy_text(readable: Readable): string {
    return join_blocks([readable.name, ...readable.content]);
}

export function outfit_copy_text(items: readonly OutfitItem[], title?: string): string {
    const parts: (string | null | undefined)[] = [];
    if (title && (items.length !== 1 || entry_plain_text(title) !== entry_plain_text(items[0]?.name || ''))) {
        parts.push(title);
    }
    for (const item of items) {
        parts.push(item.name, item.description, ...item.sources, item.story);
    }
    return join_blocks(parts);
}

export function chapter_group_copy_text(group: ChapterGroup, taskMap: Record<string, TaskPage>): string {
    const parts: (string | null | undefined)[] = [group.name];
    for (const chapter of group.chapters) {
        parts.push(chapter.name);
        for (const taskId of chapter.tasks) {
            const task = taskMap[taskId];
            if (task) parts.push(task.name || taskId, task.description);
            else parts.push(taskId);
        }
    }
    return join_blocks(parts);
}

export function npc_copy_text(npc: Npc): string {
    const parts: (string | null | undefined)[] = [npc.name, npc.title];
    for (const talk of Object.values(npc.talks)) {
        const lines: string[] = [];
        for (const dialog of Object.values(talk.dialogs)) {
            const line = format_dialog(dialog);
            if (line) lines.push(line);
        }
        if (lines.length) parts.push(lines.join('\n'));
    }
    return join_blocks(parts);
}
