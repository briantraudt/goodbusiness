// Shared by the browser and the authenticated API. Dates are calendar days, not UTC timestamps.
export const exercises = {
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
};
export const week = [
  {focus:'Light recovery',ids:['bird','torso','shoulder','recoveryleg','heel']},
  {focus:'Chest & triceps',ids:['pullapart','chestpress','fly','pushdown','rotation']},
  {focus:'Back & biceps',ids:['dbrow','bandrow','curl','hammer','pullapart']},
  {focus:'Legs & glutes',ids:['squat','bridge','legext','sideleg','hipband']},
  {focus:'Abs & core',ids:['crunch','deadbug','reverse','bird','heel']},
  {focus:'Shoulders & chest',ids:['lateral','chestpress','rotation','front','pullapart']},
  {focus:'Legs & arms',ids:['bridge','squat','sideleg','hammer','pushdown']},
];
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
export function planForDay(day) {
  if(!validDay(day)) throw Error('Choose a valid workout date.');
  const d=new Date(day+'T12:00:00Z').getUTCDay();
  return week[d];
}
export function addDays(day,delta) {
  const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);
}
export const emptyEntry=id=>({id,weight:null,variation:'',reps:[null,null,null]});
const finite=(x,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max;
export function normalizeWorkout(day,entries,notes='',pushupReps=null,pushupVariation='') {
  const ids=planForDay(day).ids;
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
  if(pushupReps!==null&&(!Number.isInteger(pushupReps)||pushupReps<0||pushupReps>999))throw Error('Enter a whole push-up count between 0 and 999.');
  if(!['','Standard','Incline','Knees'].includes(pushupVariation))throw Error('Choose a valid push-up variation.');
  return {entries:result,notes:notes.trim(),pushup_reps:pushupReps,pushup_variation:pushupReps===null?'':pushupVariation||'Standard'};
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
  return {days:sessions.filter(s=>s.entries.some(loggedEntry)||(s.pushup_reps??0)>0).length,
    completed:sessions.filter(s=>s.entries.length===5&&s.entries.every(completeEntry)).length,
    reps:sessions.reduce((sum,s)=>sum+s.entries.reduce((total,e)=>total+repsTotal(e),0)+(s.pushup_reps??0),0)};
}
