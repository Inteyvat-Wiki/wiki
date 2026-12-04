import { createJiti } from 'jiti';
const jiti = createJiti(import.meta.url, {fsCache: false});
for (const file of ['check_task_priority.ts', 'check_task_narration.ts', 'check_task_successors.ts', 'check_task_search.ts']) {
    await jiti.import(`./${file}`);
}
