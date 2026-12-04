import { entry_plain_text } from './archive_display';

function normalize(text: string) {
    return text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

/** Literal substring matching within one displayed field; never parse the user's query as markup. */
export function directory_matcher(search: string) {
    const query = normalize(search);
    return (...fields: (string | null | undefined)[]) => !query || fields.some(field =>
        field != null && normalize(entry_plain_text(field)).includes(query));
}
