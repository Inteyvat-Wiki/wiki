<template>
    <div data-page-anchors class="page-sections" :class="{ 'has-contents': links.length > 1 }">
        <nav v-if="links.length > 1" class="section-nav" :aria-label="$t('menu.contents')">
            <RouterLink v-for="link in links" :key="link.id"
                :to="{ path: route.path, query: route.query, hash: '#' + link.id }"
                custom v-slot="{ href, navigate }">
                <a class="wiki-nav-link" :href="href" :aria-current="active === link.id ? 'location' : undefined" @click="follow($event, navigate, link.id)"><InlineText :text="link.label" :links="false" /></a>
            </RouterLink>
        </nav>
        <main ref="content" class="section-content"><slot /></main>
    </div>
</template>

<script setup lang="ts">
import { page_inset, page_target } from '~/utils/page_scroll';
const props = defineProps<{ links: { id: string; label: string }[] }>();
const route = useRoute();
const content = ref<HTMLElement>();
const active = ref('');
function follow(event: MouseEvent, navigate: (event: MouseEvent) => Promise<unknown>, id: string) {
    void navigate(event);
    // RouterLink leaves modified clicks to the browser. A keyboard activation should
    // move the reading/tab position to the section, without doing a second scroll.
    if (event.detail !== 0 || !event.defaultPrevented || !content.value) return;
    const target = page_target(content.value, id);
    if (target) {
        if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
        target.focus({ preventScroll: true });
    }
}

// Following the reader must not push history entries or change the URL.
onMounted(() => {
    let frame = 0;
    function update() {
        frame = 0;
        if (!content.value || props.links.length < 2) return;
        const line = page_inset() + 1;
        let current = props.links[0]!.id;
        for (const { id } of props.links) {
            const target = page_target(content.value, id);
            if (!target) continue;
            if (target.getBoundingClientRect().top > line) break;
            current = id;
        }
        if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1)
            current = props.links.at(-1)!.id;
        active.value = current;
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(update); }
    const resize = new ResizeObserver(schedule);
    resize.observe(content.value!);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    watch(() => props.links, schedule, { flush: 'post' });
    schedule();
    onBeforeUnmount(() => {
        resize.disconnect();
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
    });
});
</script>

<style scoped>
.page-sections { display: grid; padding: 20px; gap: 16px; }
.page-sections.has-contents { grid-template-columns: minmax(0, 1fr) minmax(7rem, 10rem); }
.section-content { grid-area: 1 / 1; min-width: 0; }
.section-nav { grid-area: 1 / 2; align-self: start; position: sticky; top: var(--page-inset);
    display: grid; max-height: calc(100dvh - var(--page-inset) - 16px); overflow: auto; }
@media (max-width: 767px) {
    .page-sections, .page-sections.has-contents { display: flex; flex-direction: column; padding: 12px; }
    .section-nav { position: static; display: flex; flex-wrap: wrap; gap: 4px; max-height: 30dvh; }
}
</style>
