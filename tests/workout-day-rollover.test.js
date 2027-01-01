import test from 'node:test';
import assert from 'node:assert/strict';
import {todayCentral} from '../public/workout/plan.js';
import {watchWorkoutDay} from '../public/workout/day-rollover.js';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
  let now=new Date('2027-01-02T05:59:59Z'),blocked=false,success=true,tick;
  const document=new EventTarget();document.visibilityState='visible';
  const window=new EventTarget();
  window.setInterval=fn=>{tick=fn;return 1;};
  window.clearInterval=()=>{};
  const calls=[];
  const tracker=watchWorkoutDay({initialDay:todayCentral(now),getDay:()=>todayCentral(now),isBlocked:()=>blocked,goToDay:async day=>{calls.push(day);return success;},document,window});
  return {document,window,calls,tracker,tick:()=>tick(),time:value=>{now=new Date(value);},block:value=>{blocked=value;},succeed:value=>{success=value;}};
}

test('fresh launches use the Central calendar date at midnight, including Jan 2 and DST',()=>{
  assert.equal(todayCentral(new Date('2027-01-02T05:59:59Z')),'2027-01-01');
  assert.equal(todayCentral(new Date('2027-01-02T06:00:00Z')),'2027-01-02');
  assert.equal(todayCentral(new Date('2027-07-02T04:59:59Z')),'2027-07-01');
  assert.equal(todayCentral(new Date('2027-07-02T05:00:00Z')),'2027-07-02');
});
test('iPhone-style Home Screen resume selects the new day exactly once',async()=>{
  const f=fixture();
  f.document.visibilityState='hidden';
  f.time('2027-01-02T14:00:00Z');
  f.tick();await flush();assert.deepEqual(f.calls,[]);
  f.document.visibilityState='visible';
  f.document.dispatchEvent(new Event('visibilitychange'));
  f.window.dispatchEvent(new Event('pageshow'));
  f.window.dispatchEvent(new Event('focus'));
  await flush();assert.deepEqual(f.calls,['2027-01-02']);
  f.tick();await flush();assert.deepEqual(f.calls,['2027-01-02']);
  f.tracker.dispose();
});
test('midnight rolls forward while open, and same-day history browsing is not reset',async()=>{
  const f=fixture();f.tick();await flush();assert.deepEqual(f.calls,[]);
  f.time('2027-01-02T06:00:00Z');f.tick();await flush();
  assert.deepEqual(f.calls,['2027-01-02']);f.tracker.dispose();
});
test('a blocked or failed rollover stays pending until the workout can be switched safely',async()=>{
  const f=fixture();f.block(true);f.time('2027-01-02T14:00:00Z');
  f.window.dispatchEvent(new Event('focus'));await flush();assert.deepEqual(f.calls,[]);
  f.block(false);f.succeed(false);f.tick();await flush();
  assert.deepEqual(f.calls,['2027-01-02']);
  f.succeed(true);f.tick();await flush();f.tick();await flush();
  assert.deepEqual(f.calls,['2027-01-02','2027-01-02']);f.tracker.dispose();
});
test('reopening after several days moves directly to today',async()=>{
  const f=fixture();f.time('2027-01-05T14:00:00Z');f.window.dispatchEvent(new Event('pageshow'));await flush();
  assert.deepEqual(f.calls,['2027-01-05']);f.tracker.dispose();
});
