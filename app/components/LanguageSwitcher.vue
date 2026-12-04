<template>
    <el-select v-model="currentLocale" class="language-switcher" :aria-label="$t('menu.language')">
        <el-option v-for="language in locales" :key="language.code" :value="language.code" :label="language.name" />
    </el-select>
</template>

<script setup lang="ts">
import type { LocaleCode } from '~~/shared/i18n';
const { locale, locales, setLocale } = useI18n();
const currentLocale = computed({
    get: () => locale.value as LocaleCode,
    set: (lang: LocaleCode) => { void setLocale(lang); },
});
</script>

<style scoped>
.language-switcher { width: 100px; }
</style>
