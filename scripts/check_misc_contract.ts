import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MISC_TYPES, is_misc_id, is_misc_type } from '../shared/misc';
import type { MiscItem, MiscPage as MiscPageData } from '@inteyvat-wiki/wiki-contracts/misc';
for (const id of ['tutorial-second_blooming', 'loading_tip-genius_invokation_tcg-0', 'achievement_group-genius_invokation_tcg']) assert(is_misc_id(id));
for (const id of ['tutorial--second_blooming', 'tutorial-../escape', 'mail_template-test']) assert(!is_misc_id(id));

type Assert<T extends true> = T;
export type ItemContract = Assert<Extract<'id' | 'order' | 'show' | 'version' | 'talks' | 'layout', keyof MiscItem> extends never ? true : false>;
export type NoSourceIdentity = Assert<Extract<'source' | 'source_id', keyof MiscItem | keyof MiscPageData> extends never ? true : false>;
export type PublishedRelationContract = Assert<Extract<'source_id', keyof MiscItem['relations'][number]> extends never ? true : false>;

export const misc_fixture: MiscItem = {
    type: 'tutorial', name: 'Tutorial', description: 'Summary',
    sections: [{ title: 'PC', kind: 'pc', text: 'Keyboard fragment' },
        { kind: 'mobile', text: 'Touch fragment' }, { title: 'PS', kind: 'ps', text: 'Controller fragment' }],
    images: [{ kind: 'preview', url: '/images/tutorial/preview.png' }],
    relations: [{ category: 'misc', id: 'achievement-80001', name: 'Achievement', role: 'related' }],
};

assert.equal(MISC_TYPES.length, 11);
assert.equal(new Set(MISC_TYPES).size, 11);
for (const type of MISC_TYPES) {
    assert(is_misc_type(type));
    assert(is_misc_id(`${type}-1771`));
    const item: MiscItem = { ...misc_fixture, type };
    const page: MiscPageData = { id: `${type}-1771`, type, name: item.name, description: item.description,
        icon: null, star: null, show: true, items: [`${type}-1771`], related_items: [] };
    assert.equal(page.type, item.type);
}
for (const value of ['achievement-80001', 'achievement_group-0', 'namecard-210001', 'tutorial-1771']) assert(is_misc_id(value));
assert(!is_misc_id('mail_template-1001'));
assert(!is_misc_type('mail_template'));
for (const value of ['the_wind_and_the_star_traveler', 'wonders_of_the_world', 'a_riotous_response-0']) assert(is_misc_id(value));
for (const value of [null, 1771, '1771', 'tutorial-', 'tutorial-../1771', 'tutorial-1/2', 'tutorial-1%2f2', 'tutorial-1.2']) assert(!is_misc_id(value));
assert(!is_misc_type('mail'));
const roundtrip: MiscItem = JSON.parse(JSON.stringify(misc_fixture));
assert.deepEqual(roundtrip.images, [{ kind: 'preview', url: '/images/tutorial/preview.png' }]);
for (const key of ['id', 'order', 'show', 'version', 'talks', 'layout', 'source']) assert(!Object.hasOwn(roundtrip, key));
for (const lang of ['en', 'zh_hans']) {
    const locale = JSON.parse(readFileSync(`i18n/locales/${lang}.json`, 'utf8'));
    for (const type of MISC_TYPES) assert(locale.misc.types[type]);
    assert(locale.menu.misc);
}
console.log('Misc contract: ten types, item/page separation, source strings and locale coverage passed.');
