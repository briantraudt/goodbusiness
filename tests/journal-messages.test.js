import test from 'node:test';
import assert from 'node:assert/strict';
import {validateMessageImport,sortMessages,themeCounts} from '../lib/journal-messages.js';
import {createMessageHandler} from '../api/journal-messages.js';
const entries=[{date:'2026-01-01',text:'Feeling rested.\nStay hopeful.\nKeep going.\nThankful for today.'}];
const message={entry_index:0,message_text:'Stay hopeful.\nKeep going.',review_note:'',theme:'peace'};
test('keeps exact multiline excerpts and rejects invented words',()=>{
 assert.deepEqual(validateMessageImport({messages:[message]},entries),[message]);
 assert.throws(()=>validateMessageImport({messages:[{...message,message_text:'God said to do this.'}]},entries));
 assert.throws(()=>validateMessageImport({messages:[message,message]},entries));
 assert.throws(()=>validateMessageImport({messages:[{...message,theme:'invalid'}]},entries));
 assert.throws(()=>validateMessageImport({messages:[{...message,entry_index:1}]},entries));
 assert.deepEqual(validateMessageImport({messages:[]},entries),[]);
});
test('messages start with earliest date, undated last',()=>{
 const base={source_filename:'photo',entry_index:0};
 const items=[{...base,id:'x',message_date:null},{...base,id:'b',message_date:'2026-12-26'},{...base,id:'a',message_date:'2026-01-01'}];
 assert.deepEqual(sortMessages(items).map(m=>m.id),['a','b','x']);
});
test('rejects anonymous and non-owner requests before reading any rows',async()=>{
 const env={SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'fake'};
 let calls=0;const makeClient=()=>({auth:{getUser:async()=>({data:{user:{id:'wrong-owner'}}})},from:()=>{calls++;throw Error('must not read');}});
 const handler=createMessageHandler({env,makeClient});
 for(const authorization of ['', 'Bearer wrong-owner-token']){
  const res={setHeader(){},status(code){this.code=code;return this;},json(data){this.data=data;}};
  await handler({method:'GET',headers:{authorization}},res);assert.equal(res.code,401);
 }
 assert.equal(calls,0);
});

test('primary-theme counts do not double count messages',()=>{assert.deepEqual(themeCounts([{theme:'trust'},{theme:'trust'},{theme:'peace'},{theme:null}]).slice(0,2),[['trust',2],['peace',1]]);});
