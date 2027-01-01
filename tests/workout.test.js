import test from 'node:test';
import assert from 'node:assert/strict';
import {week,planForDay,validDay,todayCentral,normalizeWorkout,normalizeBodyWeight,emptyEntry,summarizeExercise,summarizeYear,addDays} from '../public/workout/plan.js';
import {createWorkoutHandler} from '../api/workout.js';
test('calendar and five exercise rotation',()=>{
  assert.equal(planForDay('2027-01-01').focus,'Shoulders & chest');
  assert.equal(planForDay('2027-01-03').focus,'Light recovery');
  assert.equal(week.every(x=>x.ids.length===5&&new Set(x.ids).size===5&&!x.ids.includes('pushups')),true);
  assert.equal(validDay('2027-02-29'),false);
  assert.equal(addDays('2027-12-31',1),'2028-01-01');
  assert.equal(todayCentral(new Date('2027-01-02T02:00:00Z')),'2027-01-01');
});
test('workout validation preserves blanks and zeros, rejects malformed entries',()=>{
  const day='2027-01-01',entries=planForDay(day).ids.map(emptyEntry);
  entries[0].weight=0;entries[0].reps=[10,0,null];entries[4].variation='Medium';
  const result=normalizeWorkout(day,entries,' test ');
  assert.deepEqual(result.entries[0].reps,[10,0,null]);assert.equal(result.entries[0].weight,0);
  assert.equal(result.notes,'test');
  entries[4].weight=10;assert.throws(()=>normalizeWorkout(day,entries,''));
  assert.equal(normalizeBodyWeight(210.16),210.2);assert.throws(()=>normalizeBodyWeight(0));
  assert.throws(()=>normalizeBodyWeight(NaN));
});
test('progress compares real recorded weights, not blanks',()=>{
  const a=planForDay('2027-01-01').ids.map(emptyEntry),b=planForDay('2027-01-08').ids.map(emptyEntry);
  a[0]={...a[0],weight:10,reps:[10,10,9]};b[0]={...b[0],weight:15,reps:[10,10,10]};
  const sessions=[{day:'2027-01-01',entries:a},{day:'2027-01-08',entries:b}];
  const s=summarizeExercise(sessions,'lateral');assert.deepEqual([s.count,s.first,s.latest,s.change,s.peak,s.firstReps,s.latestReps],[2,10,15,5,15,29,30]);
  assert.deepEqual(summarizeYear(sessions),{days:2,completed:0,reps:59});
  assert.equal(summarizeExercise(sessions,'pushups').first,null);
});
const owner='b8edeee8-06f8-4a93-be63-03f4fb5a7f56';
const response=()=>({code:0,body:null,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(b){this.body=b;return this;}});
const env={SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'mock'};
test('API blocks unauthenticated and other users before touching workout tables',async()=>{
  const db={auth:{getUser:async()=>({data:{user:{id:'other'}}})},from(){throw Error('must not touch database');}};
  const handler=createWorkoutHandler({env,makeClient:()=>db});
  for(const headers of [{},{authorization:'Bearer not-owner'}]){
    const res=response();await handler({method:'GET',headers,query:{year:'2027'}},res);assert.equal(res.code,401);assert.equal(res.headers['Cache-Control'],'private, no-store');
  }
});
test('API signs in only the existing owner, validates saves and scopes writes',async()=>{
  let inserted,table;
  const q={insert(row){inserted=row;return q;},select(){return q;},single:async()=>({data:{day:inserted.day,entries:inserted.entries,updated_at:inserted.updated_at}})};
  const db={auth:{signInWithPassword:async()=>({data:{user:{id:owner},session:{access_token:'mock-a',refresh_token:'mock-r'}}}),getUser:async()=>({data:{user:{id:owner}}})},
    from(t){table=t;return q;}};
  const handler=createWorkoutHandler({env,makeClient:()=>db});
  let res=response();await handler({method:'POST',headers:{},body:{action:'login',email:'owner@example.invalid',password:'mock'}},res);assert.equal(res.code,200);assert.equal(res.body.token,'mock-a');
  assert.equal(res.body.refresh_token,undefined);assert.match(res.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Strict; Max-Age=2592000/);
  const headers={authorization:'Bearer mock-a'};
  res=response();await handler({method:'POST',headers,body:{action:'saveWeight',day:'2027-01-01',revision:null,weight_lb:0}},res);assert.equal(res.code,400);
  const entries=planForDay('2027-01-01').ids.map(emptyEntry);entries[0].weight=10;entries[0].reps=[10,10,10];
  res=response();await handler({method:'POST',headers,body:{action:'saveWorkout',day:'2027-01-01',revision:null,entries,notes:'Test',pushup_reps:12,pushup_variation:'Incline'}},res);
  assert.equal(res.code,200);assert.equal(table,'gb_workout_sessions');assert.equal(inserted.owner_id,owner);assert.equal(inserted.entries[0].weight,10);assert.equal(inserted.pushup_reps,12);assert.equal(inserted.pushup_variation,'Incline');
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
      assert.ok(photo.asset.endsWith('.webp')&&photo.height>200&&photo.height<400&&photo.y>=0&&photo.y<=100);
    }
  }
  covered.add('pushups'); // Daily finisher has its own image.
  assert.ok(demonstration('pushups').asset.endsWith('.webp'));
  assert.deepEqual([...covered].sort(),[...illustrationIds].sort());
  assert.equal(new Set(illustrationIds.map(id=>{const p=demonstration(id);return p.asset+':'+p.y;})).size,25);
  for(const d of ['2026-12-31','2027-01-08','2027-12-31','2028-01-01'])assert.equal(showIllustrations(d),false);
});

test('remembered session restores using a private rotating cookie and logout clears it',async()=>{
  let refreshed,revoked;
  const db={auth:{
    refreshSession:async({refresh_token})=>{refreshed=refresh_token;return {data:{user:{id:owner},session:{access_token:'new-a',refresh_token:'new-r'}}};},
    admin:{signOut:async(jwt,scope)=>{revoked=[jwt,scope];return {error:null};}}
  }};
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
