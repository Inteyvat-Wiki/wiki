import { computed, defineComponent, h, type PropType } from 'vue';
import { field_hit, type SearchField } from '../utils/page_search';
import { marked_nodes, visible_text } from '../utils/search_highlight';
import InlineLink from './InlineLink.vue';
import { parse_inline_text, render_inline_text } from '../utils/inline_text';

export default defineComponent({
    props: {
        text: { type: String, required: true },
        source: Array as unknown as PropType<SearchField>,
        // Link labels must not recursively resolve links embedded in their names.
        links: { type: Boolean, default: true },
    },
    setup(props) {
        const nodes = computed(() => parse_inline_text(props.text, props.links));
        return () => {
            const hit = field_hit(props.source);
            const link = (token: Parameters<Parameters<typeof render_inline_text>[1]>[0]) => h(InlineLink,token);
            // A projected caption can differ from its source. Never apply stale string offsets.
            return h('span', hit && visible_text(nodes.value)===hit.text ? marked_nodes(nodes.value,hit.ranges,hit.key,link) : render_inline_text(nodes.value,link));
        };
    },
});
