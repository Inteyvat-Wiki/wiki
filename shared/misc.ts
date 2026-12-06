export * from '@inteyvat-wiki/wiki-contracts/misc';

export function filter_tutorial_category<T extends object>(items: T[], category: string): T[] {
    return category === 'all' ? items : items.filter(item => 'tutorial_category' in item && item.tutorial_category === category);
}
