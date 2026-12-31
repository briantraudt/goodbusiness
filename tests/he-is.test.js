import test from 'node:test';
import assert from 'node:assert/strict';
import {createJournalHandler} from '../api/journal.js';
import {filterStudy,studySummary} from '../lib/he-is.js';
const owner='b8edeee8-06f8-4a93-be63-03f4fb5a7f56';
const fakeRows=[{entry_date:'2026-01-01',section:'God',scripture:'Genesis 1',observations:['God cares.']},{entry_date:'2026-12-31',section:'The Holy Spirit',scripture:'Revelation 22',observations:['Holy Spirit gives hope.','Holy Spirit comforts.']}];
const env={SUPABASE_URL:'test',SUPABASE_SERVICE_ROLE_KEY:'test'};
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v;},status(s){this.code=s;return this;},json(j){this.body=j;return this;}}}
test('He Is filters by study, month and Scripture or observations without mutating the archive',()=>{
 assert.deepEqual(filterStudy(fakeRows,{section:'God'}),[fakeRows[0]]);
 assert.deepEqual(filterStudy(fakeRows,{month:'2026-12',query:'revelation'}),[fakeRows[1]]);
 assert.deepEqual(filterStudy(fakeRows,{query:'comforts'}),[fakeRows[1]]);
 assert.equal(fakeRows.length,2);
 assert.deepEqual(studySummary(fakeRows),{days:2,total:365,observations:3});
 assert.equal(studySummary([],2024).total,366);
});
test('He Is is inaccessible without a valid journal-owner session',async()=>{
 const handler=createJournalHandler({env,makeClient:()=>({auth:{getUser:async()=>({data:{user:{id:'another-user'}}})},from(){throw Error('Data must not be accessed');}})});
 for(const headers of [{},{authorization:'Bearer invalid'}]){
  const res=response();await handler({method:'GET',headers,query:{view:'he-is'}},res);
  assert.equal(res.code,401);assert.equal(res.headers['Cache-Control'],'private, no-store');assert.equal(res.headers['X-Robots-Tag'],'noindex, nofollow');
 }
});
test('He Is reads only owner-scoped study rows, sorted by date, with pagination',async()=>{
 const db={auth:{getUser:async()=>({data:{user:{id:owner}}})},from(name){assert.equal(name,'gb_he_is_entries');return {select(fields){assert.equal(fields,'entry_date,section,scripture,observations');return this;},eq(key,value){assert.equal(key,'owner_id');assert.equal(value,owner);return this;},order(key,opts){assert.equal(key,'entry_date');assert.equal(opts.ascending,true);return this;},range(offset,to){assert.equal(to,offset+99);return Promise.resolve({data:offset===0?Array.from({length:100},()=>fakeRows[0]):[fakeRows[1]]});}}}};
 const handler=createJournalHandler({env,makeClient:()=>db});
 for(const offset of [0,100]){const res=response();await handler({method:'GET',headers:{authorization:'Bearer valid'},query:{view:'he-is',offset}},res);assert.equal(res.code,200);assert.equal(res.body.next,offset===0?100:null);}
});
