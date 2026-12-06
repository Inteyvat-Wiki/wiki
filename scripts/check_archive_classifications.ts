import assert from 'node:assert/strict';
import fs from 'node:fs';
import { archive_classification_groups, archive_classification_children, filter_archive_classifications,
    filter_archive_pages } from '../app/utils/archive_list';
import type { ArchivePage } from '@inteyvat-wiki/wiki-contracts/archive';

const animal = { id: '9002', group_id: '11', group_name: 'Animal', name: 'Outdoor Creature' };
const indoor = { id: '9001', group_id: '16', group_name: 'Animal', name: 'Indoor Creature' };
const fixture = [
    { id: 'cat', type: 'furniture', name: 'Cat', description: '', show: true, classifications: [animal, indoor] },
    { id: 'unknown', type: 'furniture', name: '', description: '', show: true, classifications: [] },
    { id: 'old', type: 'furniture', name: 'Old', description: '', show: false,
        classifications: [{ ...animal, id: '999', group_id: '99' }] },
    { id: 'suite', type: 'suite', name: '', description: '', show: true, classifications: [animal] },
];
const snapshot = JSON.stringify(fixture);
const template = fs.readFileSync('app/components/ArchiveList.vue', 'utf8');
assert(template.includes('$t(classification_group_label)') && template.includes('$t(classification_child_label)'));
for (const lang of ['zh_hans', 'en']) {
    const labels = JSON.parse(fs.readFileSync(`i18n/locales/${lang}.json`, 'utf8')).archive;
    assert(labels.costume_classification_group && labels.costume_classification_child);
    assert.notEqual(labels.costume_classification_group, labels.classification_group);
    assert.notEqual(labels.costume_classification_child, labels.classification_child);
}
const visible = filter_archive_pages(fixture, '', 'furniture');
assert.deepEqual(archive_classification_groups(fixture).map(value => [value.id, value.duplicate_name]), [['11', true], ['16', true]]);
assert.deepEqual(archive_classification_children(fixture, '11').map(value => value.id), ['9002']);
assert.deepEqual(archive_classification_children([{ type: 'costume', show: true, classifications: [
    { id: '2', group_id: '1', group_name: 'Costume', name: 'Top', order: 3 },
    { id: '29', group_id: '1', group_name: 'Costume', name: 'Multi-slot', order: 2 },
    { id: '1', group_id: '1', group_name: 'Costume', name: 'No source order' },
] }], '1').map(value => value.id), ['29', '2', '1']);
assert.equal(filter_archive_classifications(visible, '11', '9002')[0]!.id, 'cat');
assert.equal(filter_archive_classifications(visible, '16', '9001')[0]!.id, 'cat');
assert.equal(filter_archive_classifications(visible, '11', '9001').length, 0, 'a child must match the same classification path');
assert.deepEqual(filter_archive_classifications(visible, 'unclassified').map(value => value.id), ['unknown']);
assert.equal(filter_archive_classifications(filter_archive_pages(fixture, 'cat', 'furniture'), '16').length, 1);
assert.equal(JSON.stringify(fixture), snapshot);

let identities: string | undefined;
for (const lang of ['zh_hans', 'en']) {
    const pages: ArchivePage[] = JSON.parse(fs.readFileSync(`data/${lang}/serenitea/pages.json`, 'utf8'));
    const furniture = filter_archive_pages(pages, '', 'furniture');
    const groups = archive_classification_groups(pages);
    assert(furniture.length);
    const paths = furniture.flatMap(page => page.classifications!);
    assert.deepEqual(new Set(groups.map(group => group.id)), new Set(paths.map(value => value.group_id)),
        'same-name parent IDs must not be merged');
    assert.deepEqual(filter_archive_classifications(furniture, 'unclassified'), furniture.filter(page => !page.classifications!.length));
    const classified = new Set<string>();
    const types = new Set<string>();
    for (const group of groups) {
        const parent = filter_archive_classifications(furniture, group.id);
        const children = archive_classification_children(pages, group.id);
        const joined = new Set<string>();
        for (const child of children) {
            types.add(child.id);
            for (const item of filter_archive_classifications(furniture, group.id, child.id)) joined.add(item.id);
        }
        assert.deepEqual([...joined].sort(), parent.map(item => item.id).sort());
        for (const id of joined) classified.add(id);
    }
    assert.deepEqual(types, new Set(paths.map(value => value.id)));
    assert.deepEqual(classified, new Set(furniture.filter(page => page.classifications!.length).map(page => page.id)));
    const source_ids = JSON.parse(fs.readFileSync('data/common/serenitea/source_ids.json', 'utf8'));
    const cat = furniture.find(item => item.id === source_ids['furniture-369101'])!;
    for (const value of cat.classifications!) {
        assert(filter_archive_classifications(furniture, value.group_id, value.id).some(item => item.id === cat.id));
    }
    const ids = JSON.stringify(furniture.map(item => [item.id, item.classifications!.map(value => [value.group_id, value.id])]));
    if (identities) assert.equal(ids, identities, 'classification paths must survive language switching');
    identities = ids;
    console.log(`${lang}: ${groups.length} parent IDs, ${types.size} subcategories, ${classified.size} classified furnishings passed.`);
}
console.log('Two-level classifications: source IDs, same-name groups, multi-membership, search and source immutability passed.');

let costume_paths: string | undefined;
for (const lang of ['zh_hans', 'en']) {
    const pages: ArchivePage[] = JSON.parse(fs.readFileSync(`data/${lang}/miliastra/pages.json`, 'utf8'));
    const costumes = filter_archive_pages(pages, '', 'costume');
    const before = JSON.stringify(costumes);
    const groups = archive_classification_groups(costumes);
    assert(costumes.length);
    assert.deepEqual(new Set(groups.map(group => group.id)), new Set(costumes.flatMap(page => page.classifications!.map(c => c.group_id))));
    for (const group of groups) assert.deepEqual(filter_archive_classifications(costumes, group.id),
        costumes.filter(page => page.classifications!.some(c => c.group_id === group.id)));
    assert.deepEqual(filter_archive_classifications(costumes, 'unclassified'), costumes.filter(page => !page.classifications!.length));
    const multi = costumes.filter(page => page.classifications!.length > 1);
    assert(multi.length, 'exercise costumes with multiple slots');
    for (const page of multi) for (const value of page.classifications!) {
        assert(filter_archive_classifications(costumes, value.group_id, value.id).includes(page));
    }
    for (const group of groups) {
        const children = archive_classification_children(costumes, group.id);
        const union = new Set(children.flatMap(child => filter_archive_classifications(costumes, group.id, child.id).map(page => page.id)));
        assert.deepEqual([...union].sort(), filter_archive_classifications(costumes, group.id).map(page => page.id).sort());
    }
    const paths = JSON.stringify(costumes.map(page => [page.id, page.classifications!.map(value => [value.group_id, value.id])]));
    if (costume_paths) assert.equal(paths, costume_paths);
    costume_paths = paths;
    assert.equal(JSON.stringify(costumes), before);
    console.log(`${lang}: ${groups.length} costume groups and ${multi.length} multi-slot entries passed.`);
}
