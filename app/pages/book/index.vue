<template>
    <AvatarDirectoryLayout v-model:search="search" :search-label="$t('book.search')" :loading="loading" :failed="failed" :empty="!show_book_list.length">
        <template #searchFilters>
            <el-select v-model="selected_set" :placeholder="$t('book.all_collections')" clearable filterable>
                <el-option v-for="set in sets" :key="set" :label="set" :value="set" />
            </el-select>
        </template>
        <AvatarDirectoryGrid :items="show_book_list" base-path="/book" density="dense" v-slot="{ item: book }">
            <avatar-display-card :title="book.name" :icon="book.icon" font_size="1.0em" :extra-count="book.items.length - 1" />
        </AvatarDirectoryGrid>
    </AvatarDirectoryLayout>
</template>

<script setup lang="ts">
const { locale } = useI18n();
const { items: books, loading, failed } = useDirectoryPages(() => get_books(), [locale]);
const { search, matches, query_string, update_query } = useDirectoryQuery(useRoute(), useRouter());
const selected_set = computed({
    get: () => query_string('set'),
    set: (value: string) => { void update_query({ set: value || undefined }); },
});
const sets = computed(() => [...new Set(books.value.filter(book => book.show).map(book => book.set).filter(Boolean))]);
const show_book_list = computed(() => {
    return books.value.filter(book => book.show && (!selected_set.value || book.set === selected_set.value)
        && matches.value(book.name, book.set));
});
</script>
