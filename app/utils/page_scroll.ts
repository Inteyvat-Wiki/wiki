import { is_hit_fragment } from './search_fragment';

/** All distances are relative to the document viewport, including the mobile header. */
export function page_inset() {
    return Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
}

export function page_target(root: Element, id: string) {
    const target = document.getElementById(id);
    return target && root.contains(target) ? target : null;
}

type Position = { left: number; top: number; behavior?: ScrollBehavior };
let pending: AbortController | undefined;

/** Vue Router saves document offsets. Detail and list content often arrives *after* route mount. */
export function route_scroll(to: { path: string; hash: string; fullPath: string },
    from: { path: string; hash: string; fullPath: string }, saved: Position | null) {
    pending?.abort();
    // PageSearch reveals the hit after rendering (including conditional dialogue).
    // Never restore a stale scroll position or start a second DOM-anchor scroll.
    if (is_hit_fragment(to.hash)) return false;
    if (saved?.top === 0) return saved;
    if (!saved && to.path === from.path && to.hash === from.hash && to.fullPath !== from.fullPath) return false;
    if (!saved && !to.hash) return to.path !== from.path || (from.hash && !is_hit_fragment(from.hash)) ? { top: 0, left: 0 } : false;

    function position(fallback = false): Position | false | undefined {
        const root = document.querySelector<HTMLElement>('[data-page-path]');
        if (root?.dataset.pagePath !== to.path) return undefined;
        if (saved) {
            const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            return saved.top <= max + 1 || fallback ? { ...saved, top: Math.min(saved.top, max) } : undefined;
        }
        // RouterLocation.hash is already decoded. IDs are not CSS selectors.
        const target = page_target(root, to.hash.slice(1));
        if (target) {
            const offset = { left: 0, top: window.scrollY + target.getBoundingClientRect().top - page_inset() };
            // Animate section changes within the current page, not initial loads or history restoration.
            if (to.path === from.path && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
                return { ...offset, behavior: 'smooth' };
            return offset;
        }
        // These pages render their entire set of anchor IDs together with their async data.
        if (root.querySelector('[data-page-anchors]')) return to.path === from.path ? false : { left: 0, top: 0 };
        return undefined;
    }

    const ready = position();
    if (ready !== undefined) return ready;
    const controller = new AbortController();
    pending = controller;
    return new Promise<Position | false>(resolve => {
        function finish(result: Position | false) {
            mutation.disconnect();
            resize.disconnect();
            clearTimeout(timer);
            if (pending === controller) pending = undefined;
            controller.signal.removeEventListener('abort', cancel);
            controller.abort(); // remove the user-input listeners
            resolve(result);
        }
        function cancel() { finish(false); }
        function check() { const result = position(); if (result !== undefined) finish(result); }
        const mutation = new MutationObserver(check);
        mutation.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['id', 'data-page-path'] });
        const resize = new ResizeObserver(check);
        resize.observe(document.body);
        // An invalid fragment/shorter dataset must not leave a pending observer behind.
        const timer = setTimeout(() => finish(position(true) || (to.path !== from.path && !saved ? { top: 0, left: 0 } : false)), saved ? 5000 : 30000);
        controller.signal.addEventListener('abort', cancel);
        for (const event of ['wheel', 'touchstart', 'pointerdown'] as const) {
            window.addEventListener(event, cancel, { passive: true, signal: controller.signal });
        }
        window.addEventListener('keydown', event => {
            if (['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', ' '].includes(event.key)) cancel();
        }, { signal: controller.signal });
    });
}
