<template>
    <div class="entry-media-layout" :class="{ 'with-gallery': images.length }" :style="{ '--gallery-width': `${width}px` }">
        <div class="entry-media-main"><slot /></div>
        <archive-gallery v-if="images.length" :images="images" :image-label="imageLabel" :size="size" @width="width = $event" />
    </div>
</template>

<script setup lang="ts">
import type { ArchiveImage } from '@inteyvat-wiki/wiki-contracts/archive';
import { display_images } from '~~/shared/archive_display';
import type { GallerySize } from '~~/shared/gallery_layout';
const props = defineProps<{ images: ArchiveImage[]; size: GallerySize; imageLabel?: (image: ArchiveImage, index: number) => string }>();
const images = computed(() => display_images(props.images));
const width = ref(props.size.width);
watch(() => `${props.size.width}:${images.value.map(image => image.url).join('\n')}`, () => { width.value = props.size.width; });
</script>

<style scoped>
.entry-media-layout { --gallery-outer-width: calc(var(--gallery-width) + 2 * var(--card-extra-inset));
    display: grid; gap: 20px; align-items: start; min-width: 0; }
.entry-media-layout.with-gallery { grid-template-columns: minmax(0, 1fr) min(45%, var(--gallery-outer-width)); }
.entry-media-main { min-width: 0; }
.archive-gallery { position: sticky; top: 20px; min-width: 0; width: 100%; box-sizing: border-box; }
@media (max-width: 1199px) {
    .entry-media-layout.with-gallery { grid-template-columns: minmax(0, 1fr); }
    .archive-gallery { position: static; grid-row: 1; width: min(100%, var(--gallery-outer-width)); justify-self: center; }
}
</style>
