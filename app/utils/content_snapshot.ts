import { createError } from 'h3';
import { is_data_release } from '~~/shared/data_release';

export interface ContentReadScope {
    release?: string;
    changed: boolean;
}

export function observe_content_release(scope: ContentReadScope, release: string | null): void {
    if (!is_data_release(release)) throw new Error('Missing or invalid content release marker');
    if (scope.release === undefined) scope.release = release;
    else if (scope.release !== release) {
        scope.changed = true;
        throw new Error('Content release changed while loading');
    }
}

/** Every read has an explicit local scope: parallel pages cannot contaminate one
 * another. Retry the entire directory + items transaction only on a release change. */
export async function with_consistent_content<T>(read: (scope: ContentReadScope) => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt++) {
        const scope: ContentReadScope = { changed: false };
        try {
            const result = await read(scope);
            if (!scope.changed) return result;
        } catch (error) {
            if (!scope.changed) throw error;
        }
    }
    throw createError({ statusCode: 503, statusMessage: 'Data is being updated. Please try again.' });
}
