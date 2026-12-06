import { PUBLISHED_LANGUAGE_CODES, type LocaleCode } from '@inteyvat-wiki/wiki-contracts/language';

export { isLocaleCode } from '@inteyvat-wiki/wiki-contracts/language';
export type { LocaleCode } from '@inteyvat-wiki/wiki-contracts/language';

export const DEFAULT_LOCALE = 'zh_hans' satisfies LocaleCode;

const names = { zh_hans: '简体中文', en: 'English' } satisfies Record<LocaleCode, string>;
export const LOCALES = Object.freeze(PUBLISHED_LANGUAGE_CODES.map(code => Object.freeze({
    code, name: names[code], file: `${code}.json`,
})));
