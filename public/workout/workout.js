import {exercises,week,todayCentral,validDay,planForDay,addDays,emptyEntry,normalizeWorkout,normalizeBodyWeight,repsTotal,loggedEntry,completeEntry,exerciseHistory,summarizeExercise,summarizeYear,usesSeconds} from './plan.js';
import {showIllustrations,applyPhoto} from './week-one.js';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric',year:'numeric'});
const shortDate=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
const headerDate=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:'numeric'});
const dateLabel=(day,short=false)=>(short?shortDate:dateFormat).format(new Date(day+'T12:00:00Z'));
const numeric=(v,empty='—')=>typeof v==='number'?v.toLocaleString('en-US',{maximumFractionDigits:1}):empty;
const delta=v=>typeof v==='number'?(v>0?'+':'')+numeric(v):'—';
const today=()=>{const d=todayCentral();return d<'2027-01-01'?'2027-01-01':d;};
let token='',refreshing=null;
let selected=today(),year=selected.slice(0,4),sessions=[],weights=[],tab='workout',dirty=false,busy=false,noticeTimer,lastToday=selected;
const exercisesOrder=[...new Set([1,2,3,4,5,6,0].flatMap(d=>week[d].ids)),'pushups'];
const currentSession=()=>sessions.find(s=>s.day===selected);
const currentWeight=()=>weights.find(w=>w.day===selected);
const byDay=(a,b)=>a.day.localeCompare(b.day);
function notice(message='',error=false){
  clearTimeout(noticeTimer);$('notice').textContent=message;$('notice').hidden=!message;$('notice').classList.toggle('error',error);
  if(message)noticeTimer=setTimeout(()=>$('notice').hidden=true,error?8000:3200);
}
function syncDateControls(){
  $('date').value=selected;
  $('dateText').textContent=headerDate.format(new Date(selected+'T12:00:00Z'));
  $('prev').disabled=busy||selected==='2027-01-01';
  $('next').disabled=busy||selected==='2100-12-31';
  $('today').disabled=busy;
  $('date').disabled=busy;
}
function setBusy(value){busy=value;for(const id of ['saveWorkout','saveWeight','deleteWeight','logout'])$(id).disabled=value;document.querySelectorAll('.tabs button').forEach(x=>x.disabled=value);syncDateControls();}
async function raw(body,requestedYear=year){
  const res=await fetch('/api/workout'+(body?'':'?year='+encodeURIComponent(requestedYear)),{
    method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})
  });
  let data;try{data=await res.json();}catch{data={error:'The workout service did not respond. Please retry.'};}
  if(!res.ok)throw Object.assign(Error(data.error||'Request failed.'),{status:res.status});return data;
}
async function api(body,requestedYear=year){
  try{return await raw(body,requestedYear);}catch(e){
    if(e.status!==401||!token||['login','refresh','logout'].includes(body?.action))throw e;
    if(!refreshing)refreshing=raw({action:'refresh'}).then(x=>{token=x.token;}).finally(()=>refreshing=null);
    try{await refreshing;return await raw(body,requestedYear);}catch(err){if(err.status===401){signOut();notice('Session expired. Sign in again.',true);}throw err;}
  }
}
async function loadYear(y){
  const data=await api(null,y);
  sessions=(data.sessions||[]).sort(byDay);
  weights=(data.weights||[]).map(w=>({...w,weight_lb:Number(w.weight_lb)})).sort(byDay);
  year=y;
  syncExerciseOptions();
}
function signOut(){
  token='';sessions=[];weights=[];dirty=false;
  $('exerciseList').replaceChildren();$('exerciseHistory').replaceChildren();$('exerciseSummary').replaceChildren();$('weightHistory').replaceChildren();
  $('exerciseChart').replaceChildren();$('weightChart').replaceChildren();$('notes').value='';$('weightInput').value='';$('pushupReps').value='';$('pushupLast').hidden=true;
  $('workspace').hidden=true;$('logout').hidden=true;$('authLoading').hidden=true;$('login').hidden=false;$('loginForm').reset();notice();
}
async function showWorkspace(data){
  token=data.token;selected=today();lastToday=selected;await loadYear(selected.slice(0,4));
  $('loginForm').reset();$('authLoading').hidden=true;$('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;
  tab='workout';render();
}
async function restoreSession(){
  try{await showWorkspace(await raw({action:'refresh'}));}
  catch(err){signOut();if(err.status!==401)notice('Could not restore sign-in. Please try signing in.',true);}
}
$('loginForm').onsubmit=async e=>{
  e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;notice();
  try{await showWorkspace(await raw({action:'login',...Object.fromEntries(new FormData(e.target))}));}
  catch(err){signOut();notice(err.message,true);}finally{button.disabled=false;}
};
function discardOK(){return !dirty||window.confirm('Discard unsaved changes?');}
$('logout').onclick=async()=>{
  if(busy||!discardOK())return;
  setBusy(true);
  try{await raw({action:'logout'});signOut();}
  catch(err){notice('Sign out could not be completed. Try again.',true);}
  finally{setBusy(false);}
};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible')return;
  const now=today();
  if(token&&!busy&&!dirty&&selected===lastToday&&now!==lastToday)changeDate(now);
  lastToday=now;
});
function selectTab(t){if(busy||t===tab||!discardOK())return;tab=t;dirty=false;render();}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));
async function changeDate(day){
  if(!validDay(day)||busy||day===selected){syncDateControls();return;}
  if(!discardOK()){syncDateControls();return;}
  setBusy(true);
  try{if(day.slice(0,4)!==year)await loadYear(day.slice(0,4));selected=day;dirty=false;render();}
  catch(err){syncDateControls();notice(err.message,true);}finally{setBusy(false);}
}
$('date').onchange=e=>changeDate(e.target.value);
$('prev').onclick=()=>changeDate(addDays(selected,-1));
$('next').onclick=()=>changeDate(addDays(selected,1));
$('today').onclick=()=>changeDate(today());
function render(){
  syncDateControls();
  for(const t of ['workout','progress','weight']){
    $('view-'+t).hidden=t!==tab;
    $('tab-'+t).setAttribute('aria-selected',String(t===tab));
  }
  if(tab==='workout')renderWorkout();
  else if(tab==='progress')renderProgress();
  else renderWeight();
}
function inputField(label,cls,type,value,extra={}){
  const field=el('label',undefined,'field '+cls);
  field.append(el('span',label));
  const input=el('input');input.type=type;input.value=value??'';
  Object.assign(input,extra);field.append(input);return {field,input};
}
function renderWorkout(){
  const saved=currentSession(),plan=planForDay(selected,saved?.entries),records=plan.ids.map(id=>saved?.entries.find(e=>e.id===id)??emptyEntry(id));
  $('notes').value=saved?.notes??'';
  $('workoutState').textContent=saved?'Saved workout':'';
  $('exerciseList').replaceChildren();
  for(const entry of records){
    const ex=exercises[entry.id],card=el('article',undefined,'exercise');card.dataset.exercise=entry.id;
    const illustrated=showIllustrations(selected);
    const head=el('div',undefined,'exercise-head'),name=el('div');name.append(el('h3',ex.name));
    const quick=el('button',usesSeconds(entry.id)?'All 10s':'All 10','quick');quick.type='button';head.append(name,quick);card.append(head);
    if(illustrated){
      card.classList.add('illustrated');
      const picture=el('button',undefined,'exercise-picture');
      picture.type='button';
      picture.setAttribute('aria-label','Enlarge start and finish photos for '+ex.name+'. '+ex.cue);
      applyPhoto(picture,entry.id);
      picture.onclick=()=>openDemonstration(entry.id);
      card.append(picture);
    }
    const fields=el('div',undefined,'exercise-fields'+(['band','mobility'].includes(ex.type)?' no-weight':''));
    if(!['band','mobility'].includes(ex.type)){
      const f=inputField(ex.type==='weight'?'Weight (lb each)':'Added weight (lb)','weight','number',entry.weight,{min:'0',max:'1000',step:'0.1',inputMode:'decimal',placeholder:'—'});
      f.input.dataset.field='weight';fields.append(f.field);
    }
    const v=inputField(ex.type==='band'?'Band / level':'Variation (optional)','variation','text',entry.variation,{maxLength:100,placeholder:ex.type==='band'?'e.g. medium':'Optional'});
    v.input.dataset.field='variation';fields.append(v.field);
    const repInputs=[];
    entry.reps.forEach((r,i)=>{
      const f=inputField('Set '+(i+1)+(usesSeconds(entry.id)?' (sec)':''),'reps','number',r,{min:'0',max:'999',step:'1',inputMode:'numeric',placeholder:'—'});
      f.input.dataset.field='rep';fields.append(f.field);repInputs.push(f.input);
    });
    quick.onclick=()=>{if(busy)return;repInputs.forEach(x=>x.value='10');markDirty();};
    fields.oninput=markDirty;card.append(fields);
    const prev=exerciseHistory(sessions,entry.id).filter(x=>x.day<selected).at(-1);
    if(prev){
      const bits=[prev.weight!==null?numeric(prev.weight)+' lb':null,prev.variation||null,prev.reps.map(x=>x??'—').join(' / ')+(usesSeconds(entry.id)?' sec':' reps')].filter(Boolean);
      card.append(el('p','Last: '+dateLabel(prev.day,true)+' · '+bits.join(' · '),'last'));
    }
    $('exerciseList').append(card);
  }
  $('pushupReps').value=saved?.pushup_reps??'';
  $('pushupVariation').value=saved?.pushup_variation||'Standard';
  const photo=$('pushupPhoto');photo.hidden=!showIllustrations(selected);
  if(!photo.hidden)applyPhoto(photo,'pushups');
  const last=exerciseHistory(sessions,'pushups').filter(x=>x.day<selected).at(-1);
  $('pushupLast').hidden=!last;
  $('pushupLast').textContent=last?'Last: '+dateLabel(last.day,true)+' · '+last.total+' reps · '+last.variation:'';
  updateCompletion();
}
$('pushupPhoto').onclick=()=>openDemonstration('pushups');
function openDemonstration(id){
  const name=exercises[id].name;
  $('photoTitle').textContent=name;
  for(const [node,half,pose] of [[$('photoStart'),0,'Starting position'],[$('photoFinish'),1,'Finishing position']]){
    applyPhoto(node,id,half);node.setAttribute('aria-label',name+': '+pose);
  }
  $('photoDialog').showModal();
}
$('photoClose').onclick=()=>$('photoDialog').close();
$('photoDialog').addEventListener('click',e=>{if(e.target===$('photoDialog'))$('photoDialog').close();});
function currentFields(){
  return [...document.querySelectorAll('.exercise')].map(card=>{
    const wt=card.querySelector('[data-field=weight]');
    return {id:card.dataset.exercise,weight:wt&&wt.value!==''?Number(wt.value):null,variation:card.querySelector('[data-field=variation]').value,
      reps:[...card.querySelectorAll('[data-field=rep]')].map(x=>x.value===''?null:Number(x.value))};
  });
}
function updateCompletion(){
  const records=currentFields();
  [...document.querySelectorAll('.exercise')].forEach((c,i)=>c.classList.toggle('complete',completeEntry(records[i])));
}
function markDirty(){dirty=true;if(tab==='workout'){$('workoutState').textContent='Unsaved changes';updateCompletion();}}
$('notes').oninput=markDirty;
$('pushupReps').oninput=markDirty;
$('pushupVariation').onchange=markDirty;
function replaceEntry(list,entry){const i=list.findIndex(s=>s.day===entry.day);if(i<0)list.push(entry);else list[i]=entry;list.sort(byDay);}
$('workoutForm').onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  let normalized;try{normalized=normalizeWorkout(selected,currentFields(),$('notes').value,$('pushupReps').value===''?null:Number($('pushupReps').value),$('pushupVariation').value,currentSession()?.entries);}catch(err){notice(err.message,true);return;}
  if(!normalized.entries.some(x=>x.reps.some(r=>r!==null)||x.weight!==null||x.variation)&&!normalized.notes&&normalized.pushup_reps===null&&!currentSession()){notice('Enter your workout before saving.',true);return;}
  setBusy(true);
  try{
    const data=await api({action:'saveWorkout',day:selected,revision:currentSession()?.updated_at??null,...normalized});
    replaceEntry(sessions,data.entry);dirty=false;renderWorkout();notice('Workout saved.');
  }catch(err){notice(err.message,true);}finally{setBusy(false);}
};
function historyExerciseIds(){
  return [...new Set([...exercisesOrder,...sessions.flatMap(s=>s.entries.map(e=>e.id))])].filter(id=>Object.hasOwn(exercises,id));
}
function syncExerciseOptions(){
  const selector=$('exerciseSelect'),previous=selector.value;
  selector.replaceChildren();
  for(const id of historyExerciseIds()){const option=el('option',exercises[id].name);option.value=id;selector.append(option);}
  if(historyExerciseIds().includes(previous))selector.value=previous;
}
syncExerciseOptions();
$('exerciseSelect').onchange=renderExercise;
function stat(label,value){const n=el('div');n.append(el('span',label),el('strong',value));return n;}
function renderProgress(){
  const totals=summarizeYear(sessions);
  $('daysLogged').textContent=numeric(totals.days);$('daysComplete').textContent=numeric(totals.completed);$('totalReps').textContent=numeric(totals.reps);
  renderExercise();$('exerciseSummary').replaceChildren();
  for(const id of historyExerciseIds()){
    const s=summarizeExercise(sessions,id),tr=el('tr'),label=el('td'),btn=el('button',exercises[id].name,'plain');btn.type='button';btn.onclick=()=>{$('exerciseSelect').value=id;renderExercise();$('view-progress').scrollIntoView({behavior:'smooth'});};label.append(btn);tr.append(label);
    for(const [label,value] of [['Sessions',numeric(s.count)],['First lb',numeric(s.first)],['Latest lb',numeric(s.latest)],['Change lb',delta(s.change)],['Resistance / variation',s.latestVariation||'—']]){const td=el('td',value);td.dataset.label=label;tr.append(td);}
    $('exerciseSummary').append(tr);
  }
}
function renderExercise(){
  const id=$('exerciseSelect').value||exercisesOrder[0],h=exerciseHistory(sessions,id),s=summarizeExercise(sessions,id);
  const unit=usesSeconds(id)?'seconds':'reps';
  const values=s.first!==null?
    [['First (lb)',numeric(s.first)],['Latest (lb)',numeric(s.latest)],['Peak (lb)',numeric(s.peak)],['Change (lb)',delta(s.change)]]:
    [['Sessions',numeric(s.count)],['First '+unit,numeric(s.firstReps)],['Latest '+unit,numeric(s.latestReps)],['Best '+unit,numeric(s.bestReps)]];
  $('exerciseStats').replaceChildren(...values.map(([l,v])=>stat(l,v)));
  const weighed=h.filter(x=>x.weight!==null);
  chart($('exerciseChart'),weighed.length?weighed.map(x=>({day:x.day,value:x.weight})):h.map(x=>({day:x.day,value:x.total})),weighed.length?'Working weight (lb)':id==='pushups'?'Push-ups per finisher':usesSeconds(id)?'Total hold time (seconds)':'Total reps per exercise');
  const body=$('exerciseHistory');body.replaceChildren();
  if(!h.length)body.append(el('p','Log your first workout to see your history.','muted'));
  for(const r of [...h].reverse()){
    const rec=el('div',undefined,'record');
    const b=el('button',dateLabel(r.day,true),'plain');b.type='button';b.onclick=async()=>{await changeDate(r.day);if(!dirty){tab='workout';render();}};
    rec.append(b,el('span',[r.weight!==null?numeric(r.weight)+' lb':null,r.variation||null,(id==='pushups'?r.total:r.reps.map(x=>x??'—').join(' / '))+(usesSeconds(id)?' sec':' reps')].filter(Boolean).join(' · ')));body.append(rec);
  }
}
function renderWeight(){
  const check=currentWeight();$('weightInput').value=check?.weight_lb??'';$('deleteWeight').hidden=!check;
  const first=weights[0]?.weight_lb??null,last=weights.at(-1)?.weight_lb??null;
  $('firstWeight').textContent=first===null?'—':numeric(first)+' lb';$('latestWeight').textContent=last===null?'—':numeric(last)+' lb';
  $('weightChange').textContent=first===null?'—':delta(Math.round((last-first)*10)/10);
  chart($('weightChart'),weights.map(w=>({day:w.day,value:w.weight_lb})),'Body weight (lb)');
  const list=$('weightHistory');list.replaceChildren();
  if(!weights.length)list.append(el('p','No check-ins yet. Your first saved weight will appear here.','muted'));
  for(const w of [...weights].reverse()){
    const item=el('div',undefined,'record'),b=el('button',dateLabel(w.day,true),'plain');b.type='button';b.onclick=()=>changeDate(w.day);item.append(b,el('span',numeric(w.weight_lb)+' lb'));list.append(item);
  }
}
$('weightInput').oninput=markDirty;
$('weightForm').onsubmit=async e=>{
  e.preventDefault();if(busy)return;let wt;
  try{wt=normalizeBodyWeight(Number($('weightInput').value));}catch(err){notice(err.message,true);return;}
  setBusy(true);
  try{const data=await api({action:'saveWeight',day:selected,weight_lb:wt,revision:currentWeight()?.updated_at??null});replaceEntry(weights,{...data.entry,weight_lb:Number(data.entry.weight_lb)});dirty=false;renderWeight();notice('Weight check-in saved.');}
  catch(err){notice(err.message,true);}finally{setBusy(false);}
};
$('deleteWeight').onclick=async()=>{
  const w=currentWeight();if(busy||!w||!window.confirm('Remove this saved check-in?'))return;setBusy(true);
  try{await api({action:'deleteWeight',day:selected,revision:w.updated_at});weights=weights.filter(x=>x.day!==selected);dirty=false;renderWeight();notice('Check-in removed.');}
  catch(err){notice(err.message,true);}finally{setBusy(false);}
};
function svgNode(tag,attrs={},text){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;}
function chart(container,points,label){
  container.replaceChildren();
  if(!points.length){container.append(el('p','Your progress chart will appear after your first entry.','empty'));return;}
  const w=600,h=210,left=52,right=24,top=25,bottom=35,min=Math.min(...points.map(p=>p.value)),max=Math.max(...points.map(p=>p.value)),pad=Math.max(1,(max-min)*.12);
  const low=Math.max(0,min-pad),high=max+pad,first=Date.parse(points[0].day),last=Date.parse(points.at(-1).day),span=Math.max(1,last-first);
  const x=p=>points.length===1?(w+left-right)/2:left+(Date.parse(p.day)-first)/span*(w-left-right);
  const y=v=>top+(high-v)/(high-low)*(h-top-bottom);
  const svg=svgNode('svg',{viewBox:`0 0 ${w} ${h}`,role:'img','aria-label':label+' over time'});
  svg.append(svgNode('text',{x:left,y:13,fill:'#68746f','font-size':11},label));
  for(let i=0;i<4;i++){
    const v=low+(high-low)*i/3,yy=y(v);
    svg.append(svgNode('line',{x1:left,x2:w-right,y1:yy,y2:yy,stroke:'#dce3dd','stroke-width':1}));
    svg.append(svgNode('text',{x:left-8,y:yy+4,fill:'#68746f','font-size':10,'text-anchor':'end'},numeric(v)));
  }
  if(points.length>1)svg.append(svgNode('polyline',{points:points.map(p=>x(p)+','+y(p.value)).join(' '),fill:'none',stroke:'#3d7758','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round'}));
  for(const p of points){const node=svgNode('circle',{cx:x(p),cy:y(p.value),r:points.length>40?2:3.5,fill:'#3d7758'});node.append(svgNode('title',{},dateLabel(p.day,true)+': '+numeric(p.value)));svg.append(node);}
  svg.append(svgNode('text',{x:left,y:h-9,fill:'#68746f','font-size':11},dateLabel(points[0].day,true)));
  if(points.length>1)svg.append(svgNode('text',{x:w-right,y:h-9,fill:'#68746f','font-size':11,'text-anchor':'end'},dateLabel(points.at(-1).day,true)));
  container.append(svg);
}

restoreSession();
