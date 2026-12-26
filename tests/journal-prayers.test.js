import test from 'node:test';
import assert from 'node:assert/strict';
import {counts,filterPrayers,csvPrayers,validateImport} from '../lib/journal-prayers.js';
import {createPrayerHandler,scanPrayers} from '../api/journal-prayers.js';
const samples=[{id:'1',prayed_on:'2026-01-01',prayer_text:'Pray for peace.',verdict:'yes',answer_note:'A good outcome.'},{id:'2',prayed_on:'2024-01-01',prayer_text:'Pray for a new job.',verdict:null,answer_note:''},{id:'3',prayed_on:null,prayer_text:'Pray for a friend.',verdict:'no',answer_note:''}];
test('counts and filters separate unmarked from no',()=>{
 assert.deepEqual(counts(samples),{total:3,yes:1,no:1,unmarked:1});assert.deepEqual(filterPrayers(samples,{status:'unmarked',year:'2024'}).map(p=>p.id),['2']);assert.deepEqual(filterPrayers(samples,{query:'PEACE'}).map(p=>p.id),['1']);
 assert.match(csvPrayers(samples),/"Yes","A good outcome\."/);assert.match(csvPrayers(samples),/"Not marked"/);
});
test('import validates source indices and assigns distinct request positions',()=>{
 assert.deepEqual(validateImport({requests:[{entry_index:0,prayer_text:'Pray for peace',context:''},{entry_index:0,prayer_text:'Pray for joy',context:''}]},[{text:'Journal'}]).map(x=>x.request_index),[0,1]);
 assert.throws(()=>validateImport({requests:[{entry_index:2,prayer_text:'Bad',context:''}]},[{text:'Journal'}]));
});
test('AI import does not send a verdict or store response',async()=>{
 const r=await scanPrayers([{text:'Pray for peace.'}],async(url,opts)=>{const b=JSON.parse(opts.body);assert.equal(b.store,false);assert.match(b.input[0].content,/Do not decide whether prayers came true/);assert.match(b.input[1].content,/Pray for peace/);return {ok:true,json:async()=>({status:'completed',output_text:JSON.stringify({requests:[{entry_index:0,prayer_text:'Pray for peace.',context:''}]})})};},'fake');
 assert.equal(r.length,1);assert.equal('verdict' in r[0],false);
});
const env={SUPABASE_URL:'x',SUPABASE_SERVICE_ROLE_KEY:'x',OPENAI_API_KEY:'x'};
function response(){return {setHeader(){},status(code){this.code=code;return this;},json(body){this.body=body;return this;}};}
test('unauthorized clients cannot read or update prayers',async()=>{
 const handler=createPrayerHandler({env,makeClient:()=>({auth:{getUser:async()=>({data:{user:{id:'wrong'}}})},from(){throw Error('must not reach db');}})});
 for(const headers of [{},{authorization:'Bearer test'}]){const res=response();await handler({method:'GET',headers},res);assert.equal(res.code,401);}
});
test('owner can save and clear verdict without changing source text',async()=>{
 let patch,ownerFilter;
 const db={auth:{getUser:async()=>({data:{user:{id:'b8edeee8-06f8-4a93-be63-03f4fb5a7f56'}}})},from(){return {update(p){patch=p;return this;},eq(k,v){if(k==='owner_id')ownerFilter=v;return this;},select(){return this;},maybeSingle:async()=>({data:{id:'test',...patch}})};}};
 const handler=createPrayerHandler({env,makeClient:()=>db});
 for(const verdict of ['yes','no',null]){const res=response();await handler({method:'POST',headers:{authorization:'Bearer test'},body:{action:'mark',id:'00000000-0000-0000-0000-000000000001',verdict}},res);assert.equal(res.code,200);assert.equal(patch.verdict,verdict);assert.equal(ownerFilter,'b8edeee8-06f8-4a93-be63-03f4fb5a7f56');assert.deepEqual(Object.keys(patch).sort(),['marked_at','verdict']);}
 const bad=response();await handler({method:'POST',headers:{authorization:'Bearer test'},body:{action:'mark',id:'00000000-0000-0000-0000-000000000001',verdict:'maybe'}},bad);assert.equal(bad.code,400);
});
