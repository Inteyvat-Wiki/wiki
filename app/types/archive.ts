import type { ContentPage } from '@inteyvat-wiki/wiki-contracts/api';
import type { ArchiveCategory } from '@inteyvat-wiki/wiki-contracts/archive';

// Shared presentation consumes either archive or misc pages, not a fictitious archive page.
export type DirectoryPage = ContentPage<ArchiveCategory | 'misc' | 'outfit'>;
