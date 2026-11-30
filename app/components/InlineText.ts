import { computed, defineComponent, h } from 'vue';
import InlineLink from './InlineLink.vue';
import { parse_inline_text, render_inline_text } from '../utils/inline_text';

export default defineComponent({
    props: {
        text: { type: String, required: true },
        // Link labels must not recursively resolve links embedded in their names.
        links: { type: Boolean, default: true },
    },
    setup(props) {
        const nodes = computed(() => parse_inline_text(props.text, props.links));
        return () => h('span', render_inline_text(nodes.value, token => h(InlineLink, token)));
    },
});
