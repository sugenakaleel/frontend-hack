import { tools, type Tool } from './courseStudioModel.ts';

export type Job = { kind:Tool; key:string; status:'queued'|'running'|'saved'|'failed'; error?:string };
export function planResources(selection:readonly Tool[], makeKey:()=>string):Job[] {
  return tools.filter(kind=>selection.includes(kind)).map(kind=>({kind,key:makeKey(),status:'queued'}));
}
export async function processResources(jobs:Job[], send:(job:Job)=>Promise<void>, changed:()=>void, active:()=>boolean) {
  for (const job of jobs) {
    if (!active()) break;
    if (job.status !== 'queued') continue;
    job.status='running'; changed();
    try { await send(job); job.status='saved'; delete job.error; }
    catch (error) { job.status='failed'; job.error=error instanceof Error ? error.message : undefined; }
    changed();
  }
}
