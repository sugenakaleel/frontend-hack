import assert from 'node:assert/strict';
import test from 'node:test';
import { planResources, processResources } from '../features/learning/journeyResourceQueue.ts';

test('requests only selected formats once, and retries only failures with the same key',async()=>{
  let seq=0; const jobs=planResources(['video','slides','slides'],()=>String(++seq));
  const calls:string[]=[];
  await processResources(jobs,async j=>{calls.push(`${j.kind}:${j.key}`);if(j.kind==='slides')throw Error('quota');},()=>{},()=>true);
  assert.deepEqual(jobs.map(j=>j.status),['failed','saved']);
  jobs[0]!.status='queued';
  await processResources(jobs,async j=>{calls.push(`${j.kind}:${j.key}`);},()=>{},()=>true);
  assert.deepEqual(calls,['slides:1','video:2','slides:1']);
  assert.deepEqual(planResources([],()=>String(++seq)),[]);
});
