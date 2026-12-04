import { find_task_hit } from '../utils/task_search';
self.onmessage=({data})=>{
    try { self.postMessage(find_task_hit(data.task,data.path,data.state) ?? null); }
    catch { self.postMessage(null); }
};
