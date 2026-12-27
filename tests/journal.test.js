import test from 'node:test';
import assert from 'node:assert/strict';
import {validDate,normalizeEntries,chronological,markdown} from '../lib/journal.js';
import {createJournalHandler,transcribe} from '../api/journal.js';
test('validates real dates, preserves line breaks and flags incomplete dates',()=>{
 assert.equal(validDate('2026-02-29'),false);assert.equal(validDate('2024-02-29'),true);
 const results=normalizeEntries([{date:'2026-11-28',text:'He Is\nPsalm 1',date_note:'Year supplied',notes:'',reviewed:true},{date:'2026-02-31',text:'[illegible]'}],true);
 assert.equal(results[0].text,'He Is\nPsalm 1');assert.equal(results[0].reviewed,false);assert.equal(results[1].date,null);
 assert.throws(()=>normalizeEntries([{date:'2026-02-31',text:'Entry'}]));
});
test('exports chronologically including undated entries without review labels',()=>{
 const pages=[{id:'b',file_name:'B.jpg',created_at:'2026-12-01',entries:[{date:null,text:'Undated',reviewed:false},{date:'2026-12-03',text:'Later',reviewed:true}]},{id:'a',file_name:'A.jpg',created_at:'2026-12-02',entries:[{date:'2026-12-01',text:'Earlier',reviewed:true}]}];
 assert.deepEqual(chronological(pages).map(x=>x.entry.text),['Earlier','Later','Undated']);assert.doesNotMatch(markdown(pages),/not yet reviewed|_Review:/);assert.match(markdown(pages),/Undated/);
});
test('vision request uses image, strict schema, year hint and no response storage',async()=>{
 const result=await transcribe('test',2026,async (url,opts)=>{
 assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(opts.body);assert.equal(body.store,false);assert.equal(body.text.format.strict,true);
 assert.match(body.input[1].content[0].text,/2026/);assert.equal(body.input[1].content[1].image_url,'data:image/jpeg;base64,test');
 return {ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({entries:[{date:'2026-12-26',text:'Journal',date_note:'',notes:''}]})}]}]})};
 },'fake');
 assert.equal(result[0].date,'2026-12-26');assert.equal(result[0].reviewed,false);
});
function response(){const out={headers:{},setHeader(k,v){this.headers[k]=v;},status(s){this.code=s;return this;},json(j){this.body=j;return this;}};return out;}
const env={SUPABASE_URL:'test',SUPABASE_SERVICE_ROLE_KEY:'test',OPENAI_API_KEY:'test'};
test('anonymous and wrong-user requests never reach journal database or AI',async()=>{
 const handler=createJournalHandler({env,makeClient:()=>({auth:{getUser:async()=>({data:{user:{id:'wrong'}}})},from(){throw Error('Should not touch database');}}),recognize(){throw Error('Should not call AI');}});
 for(const headers of [{},{authorization:'Bearer invalid'}]){const res=response();await handler({method:'POST',headers,body:{action:'upload'}},res);assert.equal(res.code,401);assert.equal(res.headers['Cache-Control'],'private, no-store');}
});
test('valid owner upload is saved and repeated image returns existing page without extra AI calls',async()=>{
 const row={id:'123',file_name:'test.jpg',entries:[{date:'2026-12-26',text:'Journal'}]};let exists=false,called=0;
 const db={auth:{getUser:async()=>({data:{user:{id:'b8edeee8-06f8-4a93-be63-03f4fb5a7f56'}}})},from(){return {select(){return this;},eq(){return this;},maybeSingle:async()=>({data:exists?row:null}),insert(value){assert.equal(value.owner_id,'b8edeee8-06f8-4a93-be63-03f4fb5a7f56');assert.equal(value.entries[0].text,'Journal');assert.equal('image_base64' in value,false);exists=true;return this;},single:async()=>({data:row})};}};
 const handler=createJournalHandler({env,makeClient:()=>db,recognize:async()=>{called++;return row.entries;}});
 const req={method:'POST',headers:{authorization:'Bearer test'},body:{action:'upload',file_name:'test.jpg',image_base64:Buffer.from([255,216,255,1]).toString('base64'),year:2026}};
 const first=response();await handler(req,first);assert.equal(first.code,201);const second=response();await handler(req,second);assert.equal(second.code,200);assert.equal(second.body.duplicate,true);assert.equal(called,1);
 const invalid=response();await handler({...req,body:{...req.body,image_base64:'AAAA'}},invalid);assert.equal(invalid.code,400);
});

