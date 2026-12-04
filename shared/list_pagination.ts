// Capacity depends on columns and presentation, never on image loading or viewport height.
const rows = { mini: 8, gallery: 5, portrait: 5, landscape: 4, media: 6, compact: 8, index: 10, text: 10 };
export type ListLayout = keyof typeof rows;

// Bound DOM work without ever splitting a row on ordinary wide/4K screens.
const max_entries = 120;
export function list_page_size(columns: number, layout: string): number {
    const count = Number.isFinite(columns) ? Math.max(1, Math.min(max_entries, Math.floor(columns))) : 1;
    return count * Math.min(Object.hasOwn(rows, layout) ? rows[layout as ListLayout] : 8, Math.floor(max_entries / count));
}

export function list_anchor_page(anchor: number, size: number): number {
    return Math.floor(anchor / size) + 1;
}
