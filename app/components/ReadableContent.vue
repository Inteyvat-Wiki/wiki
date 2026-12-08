<template>
    <el-container v-if="readable">
        <el-main>
            <EntryPageHeader back="/readable" :title="readable.name" :source="[readable, 'name']" :on-copy="copy_all" />
            <el-card>
                <template #header>
                    <title-with-icon :title="readable.name" :source="[readable, 'name']" />
                </template>
                <template v-for="(content, index) in readable.content" :key="index">
                    <normal-text :text="content" :source="[readable.content,index]" :border="true" />
                    <hr v-if="index < readable.content.length - 1" class="content-separator" />
                </template>
            </el-card>
        </el-main>
    </el-container>
</template>

<script setup lang="ts">
import type { Readable } from '@inteyvat-wiki/wiki-contracts/readable';
import { copy_dialog_text } from '~/utils/dialog_copy';
import { readable_copy_text } from '~/utils/page_copy';

const props = defineProps<{ readable: Readable | undefined }>();
const { t } = useI18n();
async function copy_all() {
    if (props.readable) await copy_dialog_text(readable_copy_text(props.readable), key => t(key));
}
</script>

<style scoped>
.content-separator {
    border: 0;
    border-top: 1px solid var(--el-border-color-light);
    margin: 20px 0;
}
</style>
