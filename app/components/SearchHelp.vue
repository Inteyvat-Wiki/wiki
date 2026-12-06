<template>
    <div class="search-help">
        <p v-if="regex">{{ $t('uiHelp.search.regexHelp') }}</p>
        <I18nT keypath="uiHelp.search.names" scope="global" tag="p">
            <template #traveller><code>{{ SEARCH_NAME_TOKENS.traveller_name }}</code></template>
            <template #wanderer><code>{{ SEARCH_NAME_TOKENS.wanderer_name }}</code></template>
            <template #littleOne><code>{{ SEARCH_NAME_TOKENS.littleone_name }}</code></template>
        </I18nT>
        <p v-if="site">{{ $t('uiHelp.search.traveller', {current:$t('search.' + active_search_traveller())}) }}</p>
    </div>
</template>

<script setup lang="ts">
import { Translation as I18nT } from 'vue-i18n';
import { active_search_traveller } from '~/utils/settings';
import { SEARCH_NAME_TOKENS } from '@inteyvat-wiki/wiki-contracts/api';
defineProps<{site?:boolean;regex?:boolean}>();
</script>

<style scoped>
.search-help { margin-block:.5rem .875rem; color:var(--el-text-color-regular); font-size:var(--el-font-size-small); line-height:1.6; }
.search-help p { margin:0; }
.search-help p + p { margin-top:.25rem; }
code { white-space:nowrap; }
</style>
