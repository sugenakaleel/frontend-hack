import test from 'node:test';
import assert from 'node:assert/strict';
import {navigatorMatches,mergeMatches,type Programme} from '../features/web/navigatorMatches.ts';
const profile={education_level:'higher_secondary',career_interests:['Robotics'],skills:['Python'],preferred_job_location:'Dubai'} as const;
const row:Programme={id:'a',title:'Entry scholarship',description:'For Grade 12 students',status:'recurring',source_url:'https://example.edu/aid',source_retrieval_status:'success',verification_status:'verified'};
test('empty main feed still surfaces verified entry pathways and separately identifiable Nafis records',()=>{
 const rows=navigatorMatches([row,{...row,id:'b',title:'NAFIS training programme',description:'Robotics training',application_url:'https://example.edu/apply'},{...row,id:'c',title:'Merit Scholarship - Year 2 Onwards'},{...row,id:'d',deadline:'2020-01-01'},{...row,id:'e',verification_status:'pending'}],profile);
 assert.deepEqual(rows.map(r=>r.id).sort(),['a','b']);assert.deepEqual(rows.filter(r=>r.nafis).map(r=>r.id),['b']);assert.equal(rows.find(r=>r.id==='b')?.application_url,undefined);assert.equal(mergeMatches([],rows,rows).length,2);assert.deepEqual(navigatorMatches([row],null),[]);
});
