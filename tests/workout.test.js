import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {scryptSync} from 'node:crypto';
import {exercises,usesSeconds,week,planForDay,validDay,todayCentral,normalizeWorkout,normalizeBodyWeight,emptyEntry,summarizeExercise,summarizeYear,addDays} from '../public/workout/plan.js';
import {createWorkoutHandler} from '../api/workout.js';
test('calendar and five exercise rotation',()=>{
  assert.equal(planForDay('2027-01-01').focus,'Pull');
  assert.equal(planForDay('2027-01-03').focus,'Abs & core');
  assert.deepEqual(week.map(x=>x.focus),['Abs & core','Push','Pull','Legs & glutes','Push','Pull','Legs & glutes']);
  // All three primary strength splits have a three-day/four-day rest cycle.
  for(const focus of ['Push','Pull','Legs & glutes']){
    const days=week.flatMap((p,i)=>p.focus===focus?[i]:[]);
    assert.equal(days.length,2);
    assert.ok(days[1]-days[0]>=3&&7-days[1]+days[0]>=3);
  }
  assert.equal(week.flatMap(d=>d.ids).filter(id=>exercises[id].type==='weight').length,27);
  assert.ok(week.filter(d=>d.focus!=='Abs & core').every(d=>d.ids.filter(id=>exercises[id].type==='weight').length>=3));
  assert.ok(week.flatMap(d=>d.ids).every(id=>!['catcow','shoulder','crunch','situps','openbook','kneechest','trunkroll'].includes(id)));
  assert.ok(week.filter(d=>d.focus==='Push').every(d=>d.ids.includes('shoulderpress')&&d.ids.includes('chestpress')));
  assert.ok(week.filter(d=>d.focus==='Pull').every(d=>d.ids.includes('thighrow')&&d.ids.includes('shrug')));
  assert.ok(week.filter(d=>d.focus==='Legs & glutes').every(d=>d.ids.includes('dbrdl')&&d.ids.includes('weightedbridge')));


  assert.equal(week.every(x=>x.ids.length===5&&new Set(x.ids).size===5&&!x.ids.includes('pushups')),true);
  assert.ok(week.flatMap(x=>x.ids).every(id=>exercises[id].type!=='band'&&!['dbrow','squat','legext','recoveryleg'].includes(id)));
  assert.equal(validDay('2027-02-29'),false);
  assert.equal(addDays('2027-12-31',1),'2028-01-01');
  assert.equal(todayCentral(new Date('2027-01-02T02:00:00Z')),'2027-01-01');
});
test('workout validation preserves blanks and zeros, rejects malformed entries',()=>{
  const day='2027-01-04',entries=planForDay(day).ids.map(emptyEntry);
  entries[0].weight=0;entries[0].reps=[10,0,null];entries[4].variation='Medium';
  const result=normalizeWorkout(day,entries,' test ');
  assert.deepEqual(result.entries[0].reps,[10,0,null]);assert.equal(result.entries[0].weight,0);
  assert.equal(result.notes,'test');
  entries[4].weight=-10;assert.throws(()=>normalizeWorkout(day,entries,''));
  assert.equal(normalizeBodyWeight(210.16),210.2);assert.throws(()=>normalizeBodyWeight(0));
  assert.throws(()=>normalizeBodyWeight(NaN));
});
test('progress compares real recorded weights, not blanks',()=>{
  const a=planForDay('2027-01-04').ids.map(emptyEntry),b=planForDay('2027-01-11').ids.map(emptyEntry);
  a[0]={...a[0],weight:10,reps:[10,10,9]};b[0]={...b[0],weight:15,reps:[10,10,10]};
  const sessions=[{day:'2027-01-04',entries:a},{day:'2027-01-11',entries:b}];
  const s=summarizeExercise(sessions,'chestpress');assert.deepEqual([s.count,s.first,s.latest,s.change,s.peak,s.firstReps,s.latestReps],[2,10,15,5,15,29,30]);
  assert.deepEqual(summarizeYear(sessions),{days:2,completed:0,reps:59});
  assert.equal(summarizeExercise(sessions,'pushups').first,null);
});
const owner='b8edeee8-06f8-4a93-be63-03f4fb5a7f56';
const response=()=>({code:0,body:null,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(b){this.body=b;return this;}});
const env={SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'mock'};
function membershipQuery(members){
  let id;
  const q={select(){return q;},eq(key,value){assert.equal(key,'user_id');id=value;return q;},maybeSingle:async()=>({data:members.has(id)?{user_id:id}:null}),upsert:async({user_id})=>{members.add(user_id);return {error:null};}};
  return q;
}

test('API blocks unauthenticated and other users before touching workout tables',async()=>{
  const db={auth:{getUser:async()=>({data:{user:{id:'other'}}})},from(t){if(t==='gb_workout_members')return membershipQuery(new Set([owner]));throw Error('must not touch workout data');}};
  const handler=createWorkoutHandler({env,makeClient:()=>db});
  for(const headers of [{},{authorization:'Bearer not-owner'}]){
    const res=response();await handler({method:'GET',headers,query:{year:'2027'}},res);assert.equal(res.code,401);assert.equal(res.headers['Cache-Control'],'private, no-store');
  }
});
test('API signs in only the existing owner, validates saves and scopes writes',async()=>{
  let inserted,table;
  const q={insert(row){inserted=row;return q;},select(){return q;},single:async()=>({data:{day:inserted.day,entries:inserted.entries,updated_at:inserted.updated_at}})};
  const db={auth:{signInWithPassword:async()=>({data:{user:{id:owner},session:{access_token:'mock-a',refresh_token:'mock-r'}}}),getUser:async()=>({data:{user:{id:owner}}})},
    from(t){if(t==='gb_workout_members')return membershipQuery(new Set([owner]));table=t;return q;}};
  const handler=createWorkoutHandler({env,makeClient:()=>db});
  let res=response();await handler({method:'POST',headers:{},body:{action:'login',email:'owner@example.invalid',password:'mock'}},res);assert.equal(res.code,200);assert.equal(res.body.token,'mock-a');
  assert.equal(res.body.refresh_token,undefined);assert.match(res.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Strict; Max-Age=2592000/);
  const headers={authorization:'Bearer mock-a'};
  res=response();await handler({method:'POST',headers,body:{action:'saveWeight',day:'2027-01-01',revision:null,weight_lb:0}},res);assert.equal(res.code,400);
  const entries=planForDay('2027-01-04').ids.map(emptyEntry);entries[0].weight=10;entries[0].reps=[10,10,10];
  res=response();await handler({method:'POST',headers,body:{action:'saveWorkout',day:'2027-01-04',revision:null,entries,notes:'Test',pushup_reps:12,pushup_variation:'Incline',plank_seconds:47,situp_reps:22}},res);
  assert.equal(res.code,200);assert.equal(table,'gb_workout_sessions');assert.equal(inserted.owner_id,owner);assert.equal(inserted.entries[0].weight,10);assert.equal(inserted.pushup_reps,12);assert.equal(inserted.pushup_variation,'Incline');assert.equal(inserted.plank_seconds,47);assert.equal(inserted.situp_reps,22);
  res=response();await handler({method:'POST',headers,body:{action:'saveWeight',day:'2027-01-01',revision:null,weight_lb:210.1,owner_id:'other'}},res);
  assert.equal(res.code,200);assert.equal(table,'gb_weight_checkins');assert.equal(inserted.owner_id,owner);assert.equal(inserted.weight_lb,210.1);
});

test('the first seven calendar days have a matching illustration for every exercise and no later days do', async () => {
  const {showIllustrations,illustrationIds,demonstration}=await import('../public/workout/week-one.js');
  const {planForDay}=await import('../public/workout/plan.js');
  const covered=new Set();
  for(let i=1;i<=7;i++){
    const d='2027-01-0'+i;
    assert.equal(showIllustrations(d),true);
    for(const id of planForDay(d).ids){
      covered.add(id);
      const photo=demonstration(id);
      assert.ok(photo.asset.endsWith('.webp')&&photo.height>180&&photo.height<500&&photo.y>=0&&photo.y<=100);
    }
  }
  covered.add('situps');assert.equal(demonstration('situps').width,1536);
  covered.add('pushups'); // Daily finisher has its own image.
  assert.ok(demonstration('pushups').asset.endsWith('.webp'));
  assert.ok([...covered].every(id=>illustrationIds.includes(id)));
  for(const id of illustrationIds)assert.ok(existsSync(fileURLToPath(demonstration(id).asset)));
  assert.equal(new Set(illustrationIds.map(id=>{const p=demonstration(id);return p.asset+':'+p.y;})).size,illustrationIds.length);
  for(const d of ['2026-12-31','2027-01-08','2027-12-31','2028-01-01'])assert.equal(showIllustrations(d),false);
});

test('remembered session restores using a private rotating cookie and logout clears it',async()=>{
  let refreshed,revoked;
  const db={auth:{
    refreshSession:async({refresh_token})=>{refreshed=refresh_token;return {data:{user:{id:owner},session:{access_token:'new-a',refresh_token:'new-r'}}};},
    admin:{signOut:async(jwt,scope)=>{revoked=[jwt,scope];return {error:null};}}
  },from(t){assert.equal(t,'gb_workout_members');return membershipQuery(new Set([owner]));}};
  const handler=createWorkoutHandler({env,makeClient:()=>db});
  let res=response();
  await handler({method:'POST',headers:{},body:{action:'refresh'}},res);
  assert.equal(res.code,401);assert.equal(refreshed,undefined);
  const headers={cookie:'__Secure-gb_workout_refresh=previous-r',origin:'https://www.goodbusinesshq.com',host:'www.goodbusinesshq.com','sec-fetch-site':'same-origin'};
  res=response();await handler({method:'POST',headers,body:{action:'refresh'}},res);
  assert.equal(res.code,200);assert.equal(refreshed,'previous-r');assert.equal(res.body.token,'new-a');assert.equal(res.body.refresh_token,undefined);
  assert.match(res.headers['Set-Cookie'],/__Secure-gb_workout_refresh=new-r; Path=\/api\/workout; HttpOnly; Secure; SameSite=Strict/);
  res=response();await handler({method:'POST',headers:{...headers,origin:'https://example.invalid','sec-fetch-site':'cross-site'},body:{action:'refresh'}},res);
  assert.equal(res.code,403);
  res=response();await handler({method:'POST',headers,body:{action:'logout'}},res);
  assert.equal(res.code,200);assert.deepEqual(revoked,['new-a','local']);assert.match(res.headers['Set-Cookie'],/Max-Age=0/);
});
test('finisher is independent, validates count and reports push-up progress',()=>{
  const day='2027-01-01',entries=planForDay(day).ids.map(emptyEntry);
  assert.throws(()=>normalizeWorkout(day,entries,'',-1,'Standard'));
  assert.throws(()=>normalizeWorkout(day,entries,'',2.5,'Standard'));
  assert.throws(()=>normalizeWorkout(day,entries,'',12,'Other'));
  const a={day,...normalizeWorkout(day,entries,'',9,'Incline')};
  const b={day:'2027-01-08',...normalizeWorkout('2027-01-08',entries,'',12,'Standard')};
  const s=summarizeExercise([a,b],'pushups');assert.equal(s.bestReps,12);assert.equal(s.latestReps,12);assert.equal(s.count,2);
  assert.deepEqual(summarizeYear([a,b]),{days:2,completed:0,reps:21});
  assert.equal(normalizeWorkout(day,entries,'',0,'Incline').pushup_reps,0);
  assert.equal(normalizeWorkout(day,entries,'',null,'Incline').pushup_variation,'');
});

test('invitation creates only its approved user and scopes two members to their own rows',async()=>{
  const invited='new-user@example.invalid',pwd='test-passphrase',second='00000000-0000-4000-8000-000000000001';
  const members=new Set([owner]);
  let invitation={salt:'00000000000000000000000000000000',expires_at:new Date(Date.now()+60000).toISOString()};
  invitation.password_hash=scryptSync(pwd,invitation.salt,32).toString('hex');
  let created=0,consumed=false,activeAccount=false,readScopes=[],saved;
  const db={auth:{
    signInWithPassword:async({email,password})=>activeAccount&&email===invited&&password===pwd?{data:{user:{id:second,email:invited},session:{access_token:'second-token',refresh_token:'second-refresh'}}}:{error:{status:400}},
    admin:{createUser:async({email,password,email_confirm})=>{assert.equal(email,invited);assert.equal(password,pwd);assert.equal(email_confirm,true);created++;activeAccount=true;return {data:{user:{id:second,email}}};}},
    getUser:async token=>({data:{user:{id:token==='second-token'?second:owner}}})
  },from(t){
    if(t==='gb_workout_members')return membershipQuery(members);
    if(t==='gb_workout_invites'){
      let email,del=false;
      const q={select(){return q;},delete(){del=true;return q;},eq(key,value){assert.equal(key,'email');email=value;if(del){consumed=true;invitation=null;return Promise.resolve({error:null});}return q;},maybeSingle:async()=>({data:email===invited?invitation:null})};
      return q;
    }
    const q={select(){return q;},eq(key,value){if(key==='owner_id')readScopes.push(value);return q;},gte(){return q;},lt(){return q;},order(){return q;},limit:async()=>({data:[]}),insert(row){saved=row;return q;},single:async()=>({data:saved})};return q;
  }};
  const handler=createWorkoutHandler({env,makeClient:()=>db});
  for(const request of [{email:invited,password:'wrong'},{email:'intruder@example.invalid',password:pwd}]){
    const res=response();await handler({method:'POST',headers:{},body:{action:'login',...request}},res);assert.equal(res.code,401);
  }
  assert.equal(created,0);
  let res=response();await handler({method:'POST',headers:{},body:{action:'login',email:invited,password:pwd}},res);
  assert.equal(res.code,200);assert.equal(created,1);assert.equal(consumed,true);assert.ok(members.has(second));
  for(const [token,id] of [['second-token',second],['owner-token',owner]]){
    res=response();await handler({method:'GET',headers:{authorization:'Bearer '+token},query:{year:'2027'}},res);
    assert.equal(res.code,200);assert.deepEqual(readScopes.splice(0),[id,id]);
    res=response();await handler({method:'POST',headers:{authorization:'Bearer '+token},body:{action:'saveWeight',day:'2027-01-01',revision:null,weight_lb:123,owner_id:id===owner?second:owner}},res);
    assert.equal(res.code,200);assert.equal(saved.owner_id,id);
  }
});

test('plank holds use seconds; legacy saved workouts are preserved',()=>{
  const day='2027-01-03',entries=['crunch','deadbug','reverse','plank','suitcasemarch'].map(emptyEntry);
  assert.ok(usesSeconds('plank'));
  assert.ok(!week.flatMap(d=>d.ids).includes('plank'));
  for(const entry of entries)entry.reps=[10,10,10];
  const result=normalizeWorkout(day,entries,'',5,'Knees',entries,45);
  assert.deepEqual(summarizeYear([{day,...result}]),{days:1,completed:1,reps:125});
  assert.equal(result.plank_seconds,45);
  const legacy=['lateral','chestpress','rotation','front','pullapart'].map(emptyEntry);
  assert.deepEqual(planForDay('2027-01-01',legacy).ids,legacy.map(e=>e.id));
  assert.throws(()=>normalizeWorkout('2027-01-01',legacy));
  assert.deepEqual(normalizeWorkout('2027-01-01',legacy,'',null,'',legacy).entries,legacy);
});

test('set buttons toggle individually and preserve original saved counts',async()=>{
  const {createSetControl,readSetControl}=await import('../public/workout/set-controls.js');
  const doc={createElement(tag){assert.equal(tag,'button');const attrs={};return {dataset:{},setAttribute(k,v){attrs[k]=v;},getAttribute(k){return attrs[k];}};}};
  let changes=0,busy=false;
  const controls=[null,7,13].map((value,i)=>createSetControl(doc,i,value,false,()=>changes++,()=>!busy));
  assert.deepEqual(controls.map(b=>b.textContent),['Set 1','Set 2','Set 3']);
  assert.deepEqual(controls.map(readSetControl),[null,7,13]);
  assert.deepEqual(controls.map(b=>b.getAttribute('aria-pressed')),['false','false','true']);
  controls[0].onclick();
  assert.deepEqual(controls.map(readSetControl),[10,7,13]);
  assert.equal(controls[0].getAttribute('aria-pressed'),'true');
  controls[0].onclick();
  assert.deepEqual(controls.map(readSetControl),[null,7,13]);
  controls[1].onclick();
  assert.deepEqual(controls.map(readSetControl),[null,10,13]);
  busy=true;controls[2].onclick();
  assert.equal(readSetControl(controls[2]),13);
  busy=false;controls[2].onclick();assert.equal(readSetControl(controls[2]),null);
  assert.equal(changes,4);
  const plank=createSetControl(doc,0,null,true,()=>{});
  assert.match(plank.getAttribute('aria-label'),/10 seconds/);
  plank.onclick();assert.equal(readSetControl(plank),10);
});

test('weight selector starts at 15 lb, uses 5 lb increments, and preserves a saved nonstandard value',async()=>{
  const {defaultWeight,weightChoices}=await import('../public/workout/set-controls.js');
  assert.equal(defaultWeight,15);
  assert.deepEqual(weightChoices(null).slice(0,5),[5,10,15,20,25]);
  assert.ok(weightChoices(null).every(w=>w%5===0));
  assert.ok(weightChoices(12.5).includes(12.5));
});

test('daily push-ups are required for a full workout, but partial logs remain valid',()=>{
  const day='2027-01-04',entries=planForDay(day).ids.map(emptyEntry);
  for(const e of entries)e.reps=[10,10,10];
  for(const reps of [null,0,1,10]){
    const result=normalizeWorkout(day,entries,'',reps,'Standard');
    assert.equal(summarizeYear([{day,...result}]).completed,reps>0?1:0);
  }
});

test('daily plank timer tracks elapsed time across background pauses and resets per saved day',async()=>{
  const {createPlankTimer,formatPlankTime,MAX_PLANK_SECONDS}=await import('../public/workout/plank-timer.js');
  let clock=1000;
  const timer=createPlankTimer(()=>clock);
  assert.equal(timer.recorded,null);assert.equal(timer.elapsed(),0);assert.equal(timer.running,false);
  timer.start();clock+=67550;assert.equal(timer.elapsed(),67);assert.equal(timer.stop(),67);assert.equal(formatPlankTime(timer.recorded),'1:07');
  clock+=43000;assert.equal(timer.elapsed(),67);
  timer.reset(31);assert.equal(timer.elapsed(),31);assert.equal(timer.running,false);
  timer.start();clock+=12000;assert.equal(timer.stop(),12);assert.equal(timer.recorded,12);
  timer.reset(null);timer.start();clock+=MAX_PLANK_SECONDS*1000+10000;assert.equal(timer.stop(),MAX_PLANK_SECONDS);
  assert.equal(formatPlankTime(0),'0:00');
});
test('plank duration validates, records independently and charts in seconds rather than reps',async()=>{
  const {demonstration}=await import('../public/workout/week-one.js');
  assert.deepEqual(demonstration('dailyplank'),demonstration('plank'));
  assert.equal(usesSeconds('dailyplank'),true);
  const day='2027-01-01',entries=planForDay(day).ids.map(emptyEntry);
  for(const seconds of [-1,1.5,'20',3601])assert.throws(()=>normalizeWorkout(day,entries,'',null,'',null,seconds));
  const a={day,...normalizeWorkout(day,entries,'',null,'',null,30)};
  const b={day:'2027-01-08',...normalizeWorkout('2027-01-08',entries,'',5,'Standard',null,57)};
  assert.deepEqual(summarizeYear([a,b]),{days:2,completed:0,reps:5});
  const summary=summarizeExercise([a,b],'dailyplank');assert.deepEqual([summary.count,summary.firstReps,summary.latestReps,summary.bestReps],[2,30,57,57]);
});
test('workout update scopes the logged plank to the owner and keeps it for an older client',async()=>{
  const day='2027-01-01',revision='2027-01-01T12:00:00Z',entries=planForDay(day).ids.map(emptyEntry);
  let patch,operation='read';const scopes=[];
  const q={select(){return q;},eq(k,v){scopes.push([k,v]);return q;},update(p){patch=p;operation='update';return q;},maybeSingle:async()=>({data:operation==='read'?{entries,updated_at:revision,plank_seconds:38,situp_reps:19}:{day,entries,updated_at:revision,...patch}})};
  const db={auth:{getUser:async()=>({data:{user:{id:owner}}})},from(t){return t==='gb_workout_members'?membershipQuery(new Set([owner])):q;}};
  const handler=createWorkoutHandler({env,makeClient:()=>db});
  for(const elapsed of [undefined,55]){
    operation='read';scopes.length=0;
    const res=response(),body={action:'saveWorkout',day,revision,entries,notes:'',pushup_reps:5};
    if(elapsed!==undefined)body.plank_seconds=elapsed;
    await handler({method:'POST',headers:{authorization:'Bearer mock'},body},res);
    assert.equal(res.code,200);assert.equal(patch.plank_seconds,elapsed??38);assert.equal(patch.situp_reps,19);
    assert.deepEqual(scopes.filter(([k])=>k==='owner_id'),[['owner_id',owner],['owner_id',owner]]);
  }
});

test('clearing a running plank cancels only the attempt; clearing a stopped plank removes the duration',async()=>{
  const {createPlankTimer}=await import('../public/workout/plank-timer.js');
  let clock=0;const timer=createPlankTimer(()=>clock);
  timer.start();clock=5000;timer.clear();
  assert.equal(timer.running,false);assert.equal(timer.recorded,null);assert.equal(timer.elapsed(),0);
  timer.reset(42);timer.start();clock+=2000;timer.clear();
  assert.equal(timer.running,false);assert.equal(timer.recorded,42);assert.equal(timer.elapsed(),42);
  timer.clear();assert.equal(timer.recorded,null);assert.equal(timer.elapsed(),0);
  timer.start();clock+=2000;assert.equal(timer.stop(),2);timer.clear();assert.equal(timer.elapsed(),0);
});
test('plank duration can be cleared on an existing saved workout without losing the exercise records',async()=>{
  const day='2027-01-01',entries=planForDay(day).ids.map(emptyEntry);
  entries[0].reps=[10,10,10];
  const saved=normalizeWorkout(day,entries,'',10,'Standard',null,15);
  const cleared=normalizeWorkout(day,saved.entries,saved.notes,saved.pushup_reps,saved.pushup_variation,saved.entries,null);
  assert.equal(cleared.plank_seconds,null);
  assert.deepEqual(cleared.entries,saved.entries);assert.equal(cleared.pushup_reps,10);
  assert.equal(summarizeExercise([{day,...cleared}],'dailyplank').count,0);
});


test('clearPlank persists only the null plank, scoped by member, date and revision',async()=>{
  const day='2027-01-01',revision='2027-01-01T12:00:00Z',entries=planForDay(day).ids.map(emptyEntry);
  entries[0].reps=[10,10,10];entries[0].weight=15;
  const saved={day,entries,notes:'keep',pushup_reps:12,pushup_variation:'Standard',plank_seconds:38,situp_reps:25,updated_at:revision};
  let row=structuredClone(saved),patch,scopes=[];
  const q={select(){return q;},eq(k,v){scopes.push([k,v]);return q;},update(p){patch=p;scopes=[];return q;},
    maybeSingle:async()=>{if(scopes.find(([k])=>k==='updated_at')?.[1]!==row.updated_at)return {data:null};row={...row,...patch};return {data:row};}};
  const db={auth:{getUser:async()=>({data:{user:{id:owner}}})},from(t){if(t==='gb_workout_members')return membershipQuery(new Set([owner]));assert.equal(t,'gb_workout_sessions');return q;}};
  const handler=createWorkoutHandler({env,makeClient:()=>db});
  const headers={authorization:'Bearer mock'};
  let res=response();await handler({method:'POST',headers,body:{action:'clearPlank',day,revision:null}},res);assert.equal(res.code,400);
  res=response();await handler({method:'POST',headers,body:{action:'clearPlank',day,revision,entries:[],pushup_reps:999,owner_id:'other'}},res);
  assert.equal(res.code,200);assert.deepEqual(Object.keys(patch).sort(),['plank_seconds','updated_at']);
  assert.deepEqual(scopes,[['owner_id',owner],['day',day],['updated_at',revision]]);
  assert.equal(row.plank_seconds,null);assert.equal(row.pushup_reps,12);assert.equal(row.situp_reps,25);assert.deepEqual(row.entries,entries);assert.equal(row.notes,'keep');assert.equal(res.body.entry.plank_seconds,null);
  assert.notEqual(row.updated_at,revision);
  res=response();await handler({method:'POST',headers,body:{action:'clearPlank',day,revision}},res);assert.equal(res.code,409);
});

test('sit-up counts are independent, included in progress, and validated',()=>{
  const day='2027-01-03',entries=planForDay(day).ids.map(id=>({...emptyEntry(id),reps:[10,10,10]}));
  assert.ok(week[0].ids.includes('heel'));
  for(const count of [-1,1.5,'20',1000])assert.throws(()=>normalizeWorkout(day,entries,'',15,'Standard',null,45,count));
  const a={day,...normalizeWorkout(day,entries,'',15,'Standard',null,45,19)};
  const b={day:'2027-01-10',...normalizeWorkout('2027-01-10',entries,'',20,'Standard',null,50,25)};
  assert.deepEqual(summarizeYear([a,b]),{days:2,completed:2,reps:379});
  assert.equal(summarizeYear([{...a,plank_seconds:null}]).completed,0);
  const summary=summarizeExercise([a,b],'situps');
  assert.deepEqual([summary.count,summary.firstReps,summary.latestReps,summary.bestReps],[2,19,25,25]);
  assert.equal(normalizeWorkout(day,entries,'',15,'Standard',null,45,0).situp_reps,0);
});

test('every current and historical exercise has optional movement and muscle information',async()=>{
  const {exerciseInfo}=await import('../public/workout/exercise-info.js');
  assert.deepEqual(Object.keys(exerciseInfo).sort(),Object.keys(exercises).sort());
  for(const info of Object.values(exerciseInfo)){assert.ok(info.description.length>25);assert.ok(info.muscles.length>5);}
});
