import { isLocaleCode, PUBLISHED_LANGUAGE_CODES, type LocaleCode } from '@inteyvat-wiki/wiki-contracts/language';

export { isLocaleCode, PUBLISHED_LANGUAGE_CODES };
export type { LocaleCode } from '@inteyvat-wiki/wiki-contracts/language';

export const DEFAULT_LOCALE = 'zh_hans' satisfies LocaleCode;
export const FALLBACK_LOCALE = 'en' satisfies LocaleCode;

const metadata = {
    zh_hans: ['简体中文', 'zh-Hans'],
    zh_hant: ['繁體中文', 'zh-Hant'],
    de: ['Deutsch', 'de'],
    en: ['English', 'en'],
    es: ['Español', 'es'],
    fr: ['Français', 'fr'],
    id: ['Bahasa Indonesia', 'id'],
    it: ['Italiano', 'it'],
    ja: ['日本語', 'ja'],
    ko: ['한국어', 'ko'],
    pt: ['Português', 'pt-BR'],
    ru: ['Русский', 'ru'],
    th: ['ไทย', 'th'],
    tr: ['Türkçe', 'tr'],
    vi: ['Tiếng Việt', 'vi'],
} as const satisfies Record<LocaleCode, readonly [string, string]>;

export function catalogue_codes(code: LocaleCode): readonly LocaleCode[] {
    return code === FALLBACK_LOCALE || code === DEFAULT_LOCALE ? [code] : [FALLBACK_LOCALE, code];
}

export const LOCALES = Object.freeze(PUBLISHED_LANGUAGE_CODES.map(code => Object.freeze({
    code, name: metadata[code][0], language: metadata[code][1],
    files: catalogue_codes(code).map(lang => lang + '.json'),
})));

export function intl_locale(code: unknown): string {
    return metadata[isLocaleCode(code) ? code : DEFAULT_LOCALE][1];
}

export function localized_path(path: string, locale: LocaleCode): string {
    return locale === DEFAULT_LOCALE ? path : '/' + locale + path;
}

/** Nuxt uses prefix_except_default; match a complete prefix segment only. */
export function split_locale_path(path: string): { locale: LocaleCode; path: string } {
    const end = path.indexOf('/', 1);
    const code = path.slice(1, end === -1 ? undefined : end);
    if (path.startsWith('/') && code !== DEFAULT_LOCALE && isLocaleCode(code)) {
        return { locale: code, path: end === -1 ? '/' : path.slice(end) };
    }
    return { locale: DEFAULT_LOCALE, path };
}
