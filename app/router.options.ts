import type { RouterConfig } from '@nuxt/schema';
import { route_scroll } from './utils/page_scroll';

export default { scrollBehavior: route_scroll } satisfies RouterConfig;
