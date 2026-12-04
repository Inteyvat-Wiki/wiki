// Shared by the sidebar and the homepage directory.
export const navigation_groups = [
    { id: 'equipment', items: ['character', 'weapon', 'outfit', 'artifact'] },
    { id: 'exploration', items: ['material', 'living-being', 'geography', 'map'] },
    { id: 'library', items: ['travel-log', 'book', 'readable'] },
    { id: 'features', items: ['serenitea', 'tcg', 'miliastra', 'misc'] },
] as const;

type NavigationItem = typeof navigation_groups[number]['items'][number];
export const navigation_items = navigation_groups.flatMap<NavigationItem>(group => group.items);
