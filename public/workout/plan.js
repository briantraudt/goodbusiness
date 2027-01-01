import {MAX_PLANK_SECONDS} from './plank-timer.js';
// Shared by the browser and the authenticated API. Dates are calendar days, not UTC timestamps.
export const exercises = {
  situps:{name:'Sit-ups',type:'body',cue:'Bend knees, keep feet flat, rise and lower with control.'},
  pushups:{name:'Push-ups',type:'body',cue:'Use a comfortable incline or standard form.'},
  chestpress:{name:'Dumbbell chest press',type:'weight',cue:'Weight per dumbbell.'},
  fly:{name:'Floor chest fly',type:'weight',cue:'Light dumbbells; keep elbows soft.'},
  pushdown:{name:'Band triceps pushdowns',type:'band',cue:'Use a secure band anchor.'},
  rotation:{name:'Band rotation',type:'band',cue:'Light resistance; elbows tucked.'},
  dbrow:{name:'Dumbbell rows',type:'weight',cue:'Supported; 5 repetitions per side.',alternating:true},
  bandrow:{name:'Band rows',type:'band',cue:'Seated, with a secure anchor.'},
  curl:{name:'Bicep curls',type:'weight',cue:'Weight per dumbbell.'},
  hammer:{name:'Hammer curls',type:'weight',cue:'Palms face inward.'},
  pullapart:{name:'Band pull-aparts',type:'band',cue:'Arms at chest height.'},
  squat:{name:'Chair squats',type:'body',cue:'Sit back gently; use a stable chair.'},
  bridge:{name:'Glute bridges',type:'body',cue:'Raise hips with controlled movement.'},
  legext:{name:'Seated leg extensions',type:'body',cue:'5 repetitions per leg.',alternating:true},
  sideleg:{name:'Side leg raises',type:'body',cue:'5 repetitions per side.',alternating:true},
  hipband:{name:'Band hip abduction',type:'band',cue:'Seated; knees gently outward.'},
  crunch:{name:'Crunches',type:'body',cue:'Lift shoulders with control.'},
  deadbug:{name:'Dead bugs',type:'body',cue:'Alternate sides; 5 per side.',alternating:true},
  reverse:{name:'Reverse crunches',type:'body',cue:'Curl hips gently.'},
  bird:{name:'Bird dogs',type:'body',cue:'Alternate sides; 5 per side.',alternating:true},
  heel:{name:'Heel slides',type:'body',cue:'Alternate sides; 5 per side.',alternating:true},
  lateral:{name:'Lateral raises',type:'weight',cue:'Light dumbbells.'},
  front:{name:'Front raises',type:'weight',cue:'Light; raise to shoulder height.'},
  torso:{name:'Seated torso rotations',type:'mobility',cue:'Gentle; 5 per side.',alternating:true},
  shoulder:{name:'Shoulder mobility',type:'mobility',cue:'Slow shoulder rolls.'},
  recoveryleg:{name:'Leg extensions (recovery)',type:'mobility',cue:'Unweighted; 5 per side.',alternating:true},
  floortriceps:{name:'Dumbbell floor triceps extensions',type:'weight',cue:'Light weights; keep upper arms still.'},
  hingerow:{name:'Bent-over dumbbell rows',type:'weight',cue:'Soft knees, neutral back; pull elbows toward ribs.'},
  reversefly:{name:'Dumbbell reverse flies',type:'weight',cue:'Light weights; hinge gently and keep elbows soft.'},
  squatfree:{name:'Bodyweight squats',type:'body',cue:'Comfortable shallow range, feet flat.'},
  dbrdl:{name:'Dumbbell Romanian deadlifts',type:'weight',cue:'Light weights, soft knees; hinge at the hips.'},
  clamshell:{name:'Side-lying clamshells',type:'body',cue:'Keep feet together; 5 per side.',alternating:true},
  catcow:{name:'Cat-cow',type:'mobility',cue:'Slow, gentle movement; breathe continuously.'},
  plank:{name:'Knee forearm plank',type:'mobility',unit:'seconds',cue:'Three comfortable 10-second holds. Breathe steadily; skip if uncomfortable.'},
  dailyplank:{name:'Daily plank',type:'mobility',unit:'seconds',cue:'Forearm plank with knees down if needed. Breathe continuously and stop when form or breathing becomes strained.'},
  hamcurl:{name:'Prone hamstring curls',type:'body',cue:'Lie face down; bend one knee gently. Alternate sides; 5 per side.',alternating:true},
  openbook:{name:'Open book rotations',type:'mobility',cue:'Lie on your side; rotate your upper body gently, knees together. 5 per side.',alternating:true},
  kneechest:{name:'Knee-to-chest',type:'mobility',cue:'Bring one knee gently toward your torso, then lower it. Alternate; 5 per side.',alternating:true},
  trunkroll:{name:'Lower trunk rotations',type:'mobility',cue:'Lie on your back; gently rock bent knees side to side. 5 per side.',alternating:true},
  shoulderpress:{name:'Dumbbell shoulder press',type:'weight',cue:'Stand tall, press comfortably overhead, breathe continuously.'},
  overheadtriceps:{name:'Overhead triceps extensions',type:'weight',cue:'Hold one light dumbbell securely; keep upper arms steady and avoid arching.'},
  thighrow:{name:'Single-arm dumbbell rows',type:'weight',cue:'Support your free hand on your own thigh; keep your back neutral. 5 per side.',alternating:true},
  shrug:{name:'Dumbbell shrugs',type:'weight',cue:'Lift shoulders gently, then lower slowly; do not roll shoulders.'},
  gobletsquat:{name:'Goblet squats',type:'weight',cue:'Hold one dumbbell at chest height. Feet flat, comfortable squat depth.'},
  suitcasesquat:{name:'Dumbbell squats',type:'weight',cue:'Hold a dumbbell at each side; squat comfortably with feet flat.'},
  weightedbridge:{name:'Dumbbell glute bridges',type:'weight',cue:'Hold one dumbbell securely across hips while lifting and lowering hips.'},
  suitcasemarch:{name:'Dumbbell suitcase march',type:'weight',cue:'Hold one dumbbell at your side, march slowly with a level torso, switch hands after five steps.',alternating:true},
};
// All scheduled exercises require only body weight, a mat, or dumbbells.
// Old exercise definitions remain available exclusively for historical records.
// Six dumbbell-led strength days (push, pull, legs) plus a lighter core day.
// Primary muscle groups get two intervening days before the next direct session.
export const week = [
  {focus:'Abs & core',ids:['heel','deadbug','reverse','bird','suitcasemarch']},
  {focus:'Push',ids:['chestpress','shoulderpress','lateral','floortriceps','fly']},
  {focus:'Pull',ids:['thighrow','reversefly','curl','hammer','shrug']},
  {focus:'Legs & glutes',ids:['gobletsquat','dbrdl','weightedbridge','hamcurl','sideleg']},
  {focus:'Push',ids:['chestpress','shoulderpress','lateral','overheadtriceps','fly']},
  {focus:'Pull',ids:['thighrow','reversefly','curl','hammer','shrug']},
  {focus:'Legs & glutes',ids:['suitcasesquat','dbrdl','weightedbridge','hamcurl','clamshell']},
];
export const usesSeconds=id=>exercises[id]?.unit==='seconds';
export function validDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day<'2027-01-01' || day>'2100-12-31') return false;
  const d=new Date(day+'T12:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===day;
}
export function todayCentral(now = new Date()) {
  const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const value=key=>p.find(x=>x.type===key).value;
  return value('year')+'-'+value('month')+'-'+value('day');
}
export function planForDay(day,savedEntries=null) {
  if(!validDay(day)) throw Error('Choose a valid workout date.');
  const d=new Date(day+'T12:00:00Z').getUTCDay();
  // A recorded session retains its original exercises, even after a program change.
  if(Array.isArray(savedEntries)&&savedEntries.length===5){
    const ids=savedEntries.map(x=>x?.id);
    if(new Set(ids).size===5&&ids.every(id=>typeof id==='string'&&Object.hasOwn(exercises,id)))return {...week[d],ids};
  }
  return week[d];
}
export function addDays(day,delta) {
  const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);
}
export const emptyEntry=id=>({id,weight:null,variation:'',reps:[null,null,null]});
const finite=(x,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max;
export function normalizeWorkout(day,entries,notes='',pushupReps=null,pushupVariation='',savedEntries=null,plankSeconds=null,situpReps=null) {
  const ids=planForDay(day,savedEntries).ids;
  if(!Array.isArray(entries)||entries.length!==5||typeof notes!=='string'||notes.length>1000)throw Error('Check the five exercises and notes.');
  const result=ids.map((id,index)=>{
    const e=entries[index];
    if(!e||e.id!==id||!Array.isArray(e.reps)||e.reps.length!==3||
       !e.reps.every(r=>r===null||Number.isInteger(r)&&r>=0&&r<=999)||
       typeof e.variation!=='string'||e.variation.length>100||
       !(e.weight===null||finite(e.weight,1000)))throw Error('Check weight, resistance and repetitions for each exercise.');
    if(['band','mobility'].includes(exercises[id].type)&&e.weight!==null)throw Error('Record band or unweighted resistance as a variation, not pounds.');
    return {id,weight:e.weight===null?null:Math.round(e.weight*10)/10,variation:e.variation.trim(),reps:e.reps};
  });
  if(situpReps!==null&&(!Number.isInteger(situpReps)||situpReps<0||situpReps>999))throw Error('Enter a whole sit-up count between 0 and 999.');
  if(pushupReps!==null&&(!Number.isInteger(pushupReps)||pushupReps<0||pushupReps>999))throw Error('Enter a whole push-up count between 0 and 999.');
  if(!['','Standard','Incline','Knees'].includes(pushupVariation))throw Error('Choose a valid push-up variation.');
  if(plankSeconds!==null&&(!Number.isInteger(plankSeconds)||plankSeconds<0||plankSeconds>MAX_PLANK_SECONDS))throw Error('Enter a valid plank duration.');
  return {entries:result,notes:notes.trim(),pushup_reps:pushupReps,pushup_variation:pushupReps===null?'':pushupVariation||'Standard',plank_seconds:plankSeconds,situp_reps:situpReps};
}
export function normalizeBodyWeight(value) {
  if(!finite(value,1000)||value<=0)throw Error('Enter a valid body weight in pounds.');
  const rounded=Math.round(value*10)/10;
  if(rounded<=0)throw Error('Enter a valid body weight in pounds.');
  return rounded;
}
export const repsTotal=e=>e.reps.reduce((a,b)=>a+(b??0),0);
export const loggedEntry=e=>e.reps.some(r=>typeof r==='number'&&r>0);
export const completeEntry=e=>e.reps.every(r=>typeof r==='number'&&r>=10);
export function exerciseHistory(sessions,id) {
  if(id==='dailyplank')return sessions.filter(s=>Number.isInteger(s.plank_seconds)&&s.plank_seconds>=0)
    .map(s=>({id,day:s.day,total:s.plank_seconds,reps:[s.plank_seconds],weight:null,variation:''}))
    .sort((a,b)=>a.day.localeCompare(b.day));
  if(id==='situps')return sessions.filter(s=>Number.isInteger(s.situp_reps)&&s.situp_reps>=0)
    .map(s=>({id,day:s.day,total:s.situp_reps,reps:[s.situp_reps],weight:null,variation:''}))
    .sort((a,b)=>a.day.localeCompare(b.day));
  if(id==='pushups')return sessions.filter(s=>Number.isInteger(s.pushup_reps)&&s.pushup_reps>=0)
    .map(s=>({id,day:s.day,total:s.pushup_reps,reps:[s.pushup_reps],weight:null,variation:s.pushup_variation||'Standard'}))
    .sort((a,b)=>a.day.localeCompare(b.day));
  return sessions.flatMap(s=>s.entries.filter(e=>e.id===id&&loggedEntry(e)).map(e=>({...e,day:s.day,total:repsTotal(e)}))).sort((a,b)=>a.day.localeCompare(b.day));
}
export function summarizeExercise(sessions,id) {
  const history=exerciseHistory(sessions,id);
  const weighed=history.filter(e=>typeof e.weight==='number');
  const variants=history.filter(e=>e.variation);
  return {count:history.length,first:weighed[0]?.weight??null,latest:weighed.at(-1)?.weight??null,
    peak:weighed.length?Math.max(...weighed.map(e=>e.weight)):null,
    change:weighed.length?Math.round((weighed.at(-1).weight-weighed[0].weight)*10)/10:null,
    firstVariation:variants[0]?.variation??'',latestVariation:variants.at(-1)?.variation??'',
    firstReps:history[0]?.total??null,latestReps:history.at(-1)?.total??null,
    bestReps:history.length?Math.max(...history.map(e=>e.total)):null};
}
export function summarizeYear(sessions) {
  return {days:sessions.filter(s=>s.entries.some(loggedEntry)||(s.pushup_reps??0)>0||(s.situp_reps??0)>0||(s.plank_seconds??0)>0).length,
    completed:sessions.filter(s=>s.entries.length===5&&s.entries.every(completeEntry)&&Number.isInteger(s.pushup_reps)&&s.pushup_reps>0&&(s.situp_reps==null||(Number.isInteger(s.situp_reps)&&s.situp_reps>=0&&s.plank_seconds>0))).length,
    reps:sessions.reduce((sum,s)=>sum+s.entries.reduce((total,e)=>total+(usesSeconds(e.id)?0:repsTotal(e)),0)+(s.pushup_reps??0)+(s.situp_reps??0),0)};
}
