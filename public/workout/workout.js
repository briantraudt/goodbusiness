import {exercises,week,todayCentral,validDay,planForDay,addDays,emptyEntry,normalizeWorkout,normalizeBodyWeight,repsTotal,loggedEntry,completeEntry,exerciseHistory,summarizeExercise,summarizeYear,usesSeconds} from './plan.js';
import {exerciseInfo} from './exercise-info.js';
import {showIllustrations,applyPhoto} from './week-one.js';
import {createSetControl,readSetControl,defaultWeight,weightChoices} from './set-controls.js';
import {createPlankTimer,formatPlankTime,MAX_PLANK_SECONDS} from './plank-timer.js';
import {watchWorkoutDay} from './day-rollover.js';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric',year:'numeric'});
const shortDate=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
const headerDate=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'});
const headerDateOtherYear=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
const dateLabel=(day,short=false)=>(short?shortDate:dateFormat).format(new Date(day+'T12:00:00Z'));
const numeric=(v,empty='—')=>typeof v==='number'?v.toLocaleString('en-US',{maximumFractionDigits:1}):empty;
const delta=v=>typeof v==='number'?(v>0?'+':'')+numeric(v):'—';
const today=()=>{const d=todayCentral();return d<'2027-01-01'?'2027-01-01':d;};
let token='',refreshing=null;
let selected=today(),year=selected.slice(0,4),sessions=[],weights=[],tab='workout',dirty=false,plankDirty=false,busy=false,editingWorkout=false;
const plankTimer=createPlankTimer();let plankTicker=null;
const exercisesOrder=[...new Set([1,2,3,4,5,6,0].flatMap(d=>week[d].ids)),'pushups','situps','dailyplank'];
const currentSession=()=>sessions.find(s=>s.day===selected);
let entryDraft=null,pendingDiscard=null;
const weightForDay=day=>weights.find(w=>w.day===day);
const byDay=(a,b)=>a.day.localeCompare(b.day);
const errorIds=['loginError','workoutError','progressError','weightError','recapError'];
function clearError(){
  for(const id of errorIds){const node=$(id);node.hidden=true;node.textContent='';}
}
function showError(message){
  clearError();
  const id=$('workspace').hidden?'loginError':$('weightDialog').open?'weightError':tab==='workout'&&!$('workoutRecap').hidden?'recapError':tab+'Error';
  const node=$(id);node.textContent=message;node.hidden=false;
}
function syncDateControls(){
  $('date').value=selected;
  const dateValue=new Date(selected+'T12:00:00Z');
  $('dateText').textContent=(selected.slice(0,4)===today().slice(0,4)?headerDate:headerDateOtherYear).format(dateValue);
  $('date').setAttribute('aria-label','Choose workout date, '+dateFormat.format(dateValue));
  $('prev').disabled=busy||plankTimer.running||selected==='2027-01-01';
  $('next').disabled=busy||plankTimer.running||selected==='2100-12-31';
  $('dateText').parentElement.classList.toggle('is-current',selected===today());
  $('date').disabled=busy||plankTimer.running;
}
function setBusy(value){busy=value;for(const id of ['saveWorkout','saveWeight','logout','quickWeight','weightClose','recapEdit','recapBack'])$(id).disabled=value;document.querySelectorAll('.app-header button,.app-footer button,.exercise select,.set-toggle,#pushupReps,#situpReps,.exercise-help').forEach(x=>x.disabled=value);syncNumberKeys();syncDateControls();syncPlankControls();}
async function raw(body,requestedYear=year){
  const res=await fetch('/api/workout'+(body?'':'?year='+encodeURIComponent(requestedYear)),{
    method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{}),...(body?.action==='clearPlank'?{keepalive:true}:{})
  });
  let data;try{data=await res.json();}catch{data={error:'The workout service did not respond. Please retry.'};}
  if(!res.ok)throw Object.assign(Error(data.error||'Request failed.'),{status:res.status});return data;
}
async function api(body,requestedYear=year){
  try{return await raw(body,requestedYear);}catch(e){
    if(e.status!==401||!token||['login','refresh','logout'].includes(body?.action))throw e;
    if(!refreshing)refreshing=raw({action:'refresh'}).then(x=>{token=x.token;}).finally(()=>refreshing=null);
    try{await refreshing;return await raw(body,requestedYear);}catch(err){if(err.status===401){signOut();showError('Session expired. Sign in again.');}throw err;}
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
  finishDiscard(false);
  token='';sessions=[];weights=[];dirty=false;editingWorkout=false;entryDraft=null;setAccountMenu(false);if($('weightDialog').open)$('weightDialog').close();if($('exerciseInfoDialog').open)$('exerciseInfoDialog').close();if($('workoutSavedDialog').open)$('workoutSavedDialog').close();
  $('recapExercises').replaceChildren();$('recapOverview').replaceChildren();$('workoutRecap').hidden=true;$('exerciseList').replaceChildren();$('exerciseHistory').replaceChildren();$('exerciseSummary').replaceChildren();$('weightHistory').replaceChildren();
  $('exerciseChart').replaceChildren();$('weightChart').replaceChildren();$('weightInput').value='';setPushupCount('');setSitupCount('');$('pushupLast').hidden=true;$('situpLast').hidden=true;resetPlank(null);$('plankLast').hidden=true;
  $('workspace').hidden=true;$('logout').hidden=true;$('authLoading').hidden=true;$('login').hidden=false;$('loginForm').reset();clearError();
}
async function showWorkspace(data){
  token=data.token;selected=today();await loadYear(selected.slice(0,4));dayRollover.reset(selected);
  $('loginForm').reset();$('authLoading').hidden=true;$('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;
  setAccountMenu(false);tab='workout';editingWorkout=false;render();
}
async function restoreSession(){
  try{await showWorkspace(await raw({action:'refresh'}));}
  catch(err){signOut();if(err.status!==401)showError('Could not restore sign-in. Please try signing in.');}
}
$('loginForm').onsubmit=async e=>{
  e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;clearError();
  try{await showWorkspace(await raw({action:'login',...Object.fromEntries(new FormData(e.target))}));}
  catch(err){signOut();showError(err.message);}finally{button.disabled=false;}
};
function setAccountMenu(open,restoreFocus=false){
  const visible=Boolean(open&&!busy&&token&&!plankTimer.running);
  $('accountMenu').hidden=!visible;
  $('accountToggle').setAttribute('aria-expanded',String(visible));
  if(visible)$('logout').focus();
  else if(restoreFocus)$('accountToggle').focus();
}
$('accountToggle').onclick=()=>setAccountMenu($('accountMenu').hidden);
document.addEventListener('click',e=>{if(!$('accountMenu').hidden&&!$('accountControl').contains(e.target))setAccountMenu(false);});
document.addEventListener('focusin',e=>{if(!$('accountMenu').hidden&&!$('accountControl').contains(e.target))setAccountMenu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('accountMenu').hidden){e.preventDefault();setAccountMenu(false,true);}});
function hasUnsavedChanges(){return dirty||plankDirty;}
// Preserve the current draft until the user explicitly chooses Discard.
function confirmDiscard(continueAction){
  if(pendingDiscard||busy)return false;
  if(plankTimer.running){showError('Stop or clear your plank timer first.');return false;}
  if(!hasUnsavedChanges())return continueAction();
  const dialog=$('discardDialog');
  return new Promise((resolve,reject)=>{
    pendingDiscard={continueAction,resolve,reject};
    try{dialog.showModal();$('discardCancel').focus();}
    catch(err){pendingDiscard=null;reject(err);}
  });
}
function finishDiscard(confirmed){
  const pending=pendingDiscard;
  pendingDiscard=null;
  if($('discardDialog').open)$('discardDialog').close();
  if(!pending)return;
  if(!confirmed){pending.resolve(false);return;}
  try{pending.resolve(pending.continueAction());}catch(err){pending.reject(err);}
}
$('discardCancel').onclick=()=>finishDiscard(false);
$('discardConfirm').onclick=()=>finishDiscard(true);
$('discardDialog').addEventListener('cancel',e=>{e.preventDefault();finishDiscard(false);});
$('discardDialog').addEventListener('click',e=>{if(e.target===$('discardDialog'))finishDiscard(false);});
$('discardDialog').addEventListener('close',()=>{if(!$('discardDialog').open)finishDiscard(false);});
$('logout').onclick=()=>{
  if(busy||pendingDiscard)return;
  setAccountMenu(false,true);
  return confirmDiscard(async()=>{
    setBusy(true);
    try{await raw({action:'logout'});signOut();}
    catch(err){showError('Sign out could not be completed. Try again.');}
    finally{setBusy(false);}
  });
};
window.addEventListener('beforeunload',e=>{if(hasUnsavedChanges()||plankTimer.running){e.preventDefault();e.returnValue='';}});
const dayRollover=watchWorkoutDay({
  initialDay:selected,getDay:today,document,window,
  isBlocked:()=>!token||$('workspace').hidden||busy||hasUnsavedChanges()||plankTimer.running||$('weightDialog').open||$('photoDialog').open||$('exerciseInfoDialog').open||$('workoutSavedDialog').open||$('discardDialog').open,
  goToDay:async day=>{
    if(!await changeDate(day))return false;
    if(tab!=='workout'){tab='workout';render();}
    return true;
  }
});
function selectTab(t){
  setAccountMenu(false);
  if(busy||t===tab)return;
  return confirmDiscard(()=>{
    // Progress is always the current Central-calendar year. Returning to Workout
    // reloads the year of the previously selected date without changing that date.
    const requestedYear=(t==='progress'?today():selected).slice(0,4);
    const showTab=()=>{tab=t;dirty=false;plankDirty=false;editingWorkout=false;clearError();render();window.scrollTo?.(0,0);return true;};
    if(requestedYear===year)return showTab();
    return (async()=>{
      setBusy(true);
      try{await loadYear(requestedYear);return showTab();}
      catch(err){showError(err.message);return false;}
      finally{setBusy(false);}
    })();
  });
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));
async function changeDate(day){
  if(!validDay(day)||busy||pendingDiscard){syncDateControls();return false;}
  if(day===selected&&day.slice(0,4)===year){syncDateControls();return true;}
  // The date picker may already show the requested date; keep showing the
  // actual selected day until the user confirms leaving the current draft.
  syncDateControls();
  return confirmDiscard(async()=>{
    setBusy(true);
    try{if(day.slice(0,4)!==year)await loadYear(day.slice(0,4));selected=day;dirty=false;plankDirty=false;editingWorkout=false;clearError();render();return true;}
    catch(err){syncDateControls();showError(err.message);return false;}finally{setBusy(false);}
  });
}
$('date').onchange=e=>changeDate(e.target.value);
$('prev').onclick=()=>changeDate(addDays(selected,-1));
$('next').onclick=()=>changeDate(addDays(selected,1));
function render(){
  syncDateControls();
  for(const t of ['workout','progress']){
    $('view-'+t).hidden=t!==tab;
    $('tab-'+t).setAttribute('aria-selected',String(t===tab));
  }
  $('datebar').hidden=tab==='progress';
  if(tab==='workout')renderWorkoutView();
  else renderProgress();
}
// Only a saved session with all three finishers recorded is shown as a recap.
function hasSavedFinishers(session){
  const count=n=>Number.isInteger(n)&&n>=0&&n<=999;
  return Boolean(session&&count(session.pushup_reps)&&count(session.situp_reps)&&Number.isInteger(session.plank_seconds)&&session.plank_seconds>0);
}
function recapMetric(name,value,unit=''){
  const metric=el('div',undefined,'recap-metric'),number=el('dd');
  number.append(el('span',value,'recap-metric-value'));
  if(unit)number.append(el('span',' '+unit,'sr-only'));
  metric.append(el('dt',name),number);return metric;
}
function recapExerciseRow(entry,sets){
  const row=el('div',undefined,'recap-row');
  const unit=usesSeconds(entry.id)?'sec':'reps';
  const detail=sets?[numeric(repsTotal(entry))+' '+unit,entry.weight!==null?numeric(entry.weight)+' lb':null].filter(Boolean).join(' · '):'';
  row.append(el('dt',exercises[entry.id].name));
  if(detail)row.append(el('dd',detail,'recap-detail'));
  const count=el('dd',undefined,'recap-set-count');
  count.append(el('span',sets+'/3','recap-set-value'),el('span',' sets','recap-set-unit'));
  row.append(count);return row;
}
function renderRecap(saved){
  const entries=saved.entries.map(entry=>({entry,sets:entry.reps.filter(r=>typeof r==='number'&&r>0).length}));
  const completed=entries.reduce((sum,item)=>sum+item.sets,0);
  $('recapOverview').replaceChildren(
    recapMetric('Sets',completed+'/'+(entries.length*3),'sets completed'),
    recapMetric('Push-ups',numeric(saved.pushup_reps),'reps'),
    recapMetric('Sit-ups',numeric(saved.situp_reps),'reps'),
    recapMetric('Plank',formatPlankTime(saved.plank_seconds))
  );
  $('recapExercises').replaceChildren(...entries.map(({entry,sets})=>recapExerciseRow(entry,sets)));
}
function renderWorkoutView(){
  const saved=currentSession(),recap=hasSavedFinishers(saved)&&!editingWorkout;
  $('workoutRecap').hidden=!recap;
  $('workoutForm').hidden=recap;
  $('recapBack').hidden=recap||!hasSavedFinishers(saved);
  if(recap){renderRecap(saved);resetPlank(saved.plank_seconds);}
  else renderWorkout();
}
function returnToRecap(){
  if(!token||tab!=='workout'||!hasSavedFinishers(currentSession()))return;
  editingWorkout=false;dirty=false;plankDirty=false;clearError();renderWorkoutView();
  $('recapTitle').focus({preventScroll:true});window.scrollTo?.({top:0,left:0,behavior:'auto'});
}
$('recapEdit').onclick=()=>{
  if(busy||!hasSavedFinishers(currentSession()))return;
  editingWorkout=true;clearError();renderWorkoutView();
};
$('recapBack').onclick=()=>{
  if(busy||!hasSavedFinishers(currentSession()))return;
  return confirmDiscard(returnToRecap);
};
function weightField(value){
  const field=el('label',undefined,'field weight');
  const select=el('select');select.dataset.field='weight';select.setAttribute('aria-label','Weight per dumbbell in pounds');
  if(value===null){const option=el('option','—');option.value='';select.append(option);}
  for(const weight of weightChoices(value)){const option=el('option',weight+' lb');option.value=String(weight);select.append(option);}
  select.value=value===null?'':String(value);field.append(select);
  select.onchange=markDirty;
  return field;
}
function renderWorkout(){
  const saved=currentSession(),plan=planForDay(selected,saved?.entries),records=plan.ids.map(id=>saved?.entries.find(e=>e.id===id)??emptyEntry(id));
  $('exerciseList').replaceChildren();
  for(const entry of records){
    const ex=exercises[entry.id],card=el('article',undefined,'exercise');card.dataset.exercise=entry.id;card.dataset.originalWeight=entry.weight===null?'':String(entry.weight);card.dataset.originalVariation=entry.variation;
    const illustrated=showIllustrations(selected);
    const head=el('div',undefined,'exercise-head'),name=el('div');name.append(el('h3',ex.name+(usesSeconds(entry.id)?' (10 sec)':ex.alternating?' (5/side)':'')));
    const help=el('button',undefined,'exercise-help');help.type='button';help.setAttribute('aria-label','About '+ex.name);help.setAttribute('aria-haspopup','dialog');help.setAttribute('aria-controls','exerciseInfoDialog');help.append(el('span','?'));help.onclick=()=>openExerciseInfo(entry.id);
    head.append(name,help);card.append(head);
    if(illustrated){
      card.classList.add('illustrated');
      const picture=el('button',undefined,'exercise-picture');
      picture.type='button';
      picture.setAttribute('aria-label','Enlarge start and finish photos for '+ex.name+'. '+ex.cue);
      applyPhoto(picture,entry.id);
      picture.onclick=()=>openDemonstration(entry.id);
      card.append(picture);
    }
    const prev=exerciseHistory(sessions,entry.id).filter(x=>x.day<selected).at(-1);
    const fields=el('div',undefined,'exercise-fields'+(ex.type==='weight'?' with-weight':''));
    if(ex.type==='weight')fields.append(weightField(saved?entry.weight:prev?.weight??defaultWeight));
    const sets=el('div',undefined,'set-controls');
    sets.setAttribute('role','group');
    sets.setAttribute('aria-label',ex.name+' set completion');
    entry.reps.forEach((r,i)=>sets.append(createSetControl(document,i,r,usesSeconds(entry.id),markDirty,()=>!busy)));
    fields.append(sets);
    card.append(fields);
    if(prev){
      const bits=[prev.weight!==null?numeric(prev.weight)+' lb':null,prev.reps.map(x=>x??'—').join(' / ')+(usesSeconds(entry.id)?' sec':' reps')].filter(Boolean);
      card.append(el('p','Last: '+dateLabel(prev.day,true)+' · '+bits.join(' · '),'last'));
    }
    $('exerciseList').append(card);
  }
  setPushupCount(saved?.pushup_reps??'');
  const photo=$('pushupPhoto');photo.hidden=!showIllustrations(selected);
  if(!photo.hidden)applyPhoto(photo,'pushups');
  const last=exerciseHistory(sessions,'pushups').filter(x=>x.day<selected).at(-1);
  $('pushupLast').hidden=!last;
  $('pushupLast').textContent=last?'Last: '+dateLabel(last.day,true)+' · '+last.total+' reps':'';
  setSitupCount(saved?.situp_reps??'');
  const situpPhoto=$('situpPhoto');situpPhoto.hidden=!showIllustrations(selected);
  if(!situpPhoto.hidden)applyPhoto(situpPhoto,'situps');
  const lastSitup=exerciseHistory(sessions,'situps').filter(x=>x.day<selected).at(-1);
  $('situpLast').hidden=!lastSitup;
  $('situpLast').textContent=lastSitup?'Last: '+dateLabel(lastSitup.day,true)+' · '+lastSitup.total+' reps':'';
  resetPlank(saved?.plank_seconds??null);
  const plankPhoto=$('plankPhoto');plankPhoto.hidden=!showIllustrations(selected);
  if(!plankPhoto.hidden)applyPhoto(plankPhoto,'dailyplank');
  const lastPlank=exerciseHistory(sessions,'dailyplank').filter(x=>x.day<selected).at(-1);
  $('plankLast').hidden=!lastPlank;
  $('plankLast').textContent=lastPlank?'Last: '+dateLabel(lastPlank.day,true)+' · '+formatPlankTime(lastPlank.total):'';
  updateCompletion();
}
$('pushupPhoto').onclick=()=>openDemonstration('pushups');
$('situpPhoto').onclick=()=>openDemonstration('situps');
for(const [id,exercise] of [['pushupHelp','pushups'],['situpHelp','situps'],['plankHelp','dailyplank']])$(id).onclick=()=>openExerciseInfo(exercise);
function openExerciseInfo(id){
  const info=exerciseInfo[id];
  if(!info||busy||plankTimer.running||$('exerciseInfoDialog').open)return;
  $('exerciseInfoTitle').textContent=exercises[id].name;
  $('exerciseInfoDescription').textContent=info.description;
  $('exerciseInfoMuscles').textContent=info.muscles;
  $('exerciseInfoDialog').showModal();
}
$('exerciseInfoClose').onclick=()=>$('exerciseInfoDialog').close();
$('exerciseInfoDialog').addEventListener('click',e=>{if(e.target===$('exerciseInfoDialog'))$('exerciseInfoDialog').close();});
$('plankPhoto').onclick=()=>openDemonstration('dailyplank');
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
    return {id:card.dataset.exercise,weight:wt?(wt.value===''?null:Number(wt.value)):(card.dataset.originalWeight===''?null:Number(card.dataset.originalWeight)),variation:card.dataset.originalVariation,
      reps:[...card.querySelectorAll('[data-field=rep]')].map(readSetControl)};
  });
}
function updateCompletion(){
  const records=currentFields();
  [...document.querySelectorAll('.exercise')].forEach((c,i)=>c.classList.toggle('complete',completeEntry(records[i])));
  syncSaveWorkout();
}
function markDirty(){dirty=true;clearError();if(tab==='workout')updateCompletion();}
function setFinisherCount(id,label,value){
  const button=$(id);
  button.value=String(value??'');
  button.textContent=button.value;
  button.setAttribute('aria-label',button.value===''?'Enter '+label.toLowerCase()+' completed':label+' completed: '+button.value+'. Edit');
}
const setPushupCount=value=>setFinisherCount('pushupReps','Push-ups',value);
const setSitupCount=value=>setFinisherCount('situpReps','Sit-ups',value);
$('situpReps').onclick=()=>{
  if(busy||plankTimer.running||!token||$('weightDialog').open)return;
  openNumberEntry({kind:'situps'},$('situpReps').value);
};
$('pushupReps').onclick=()=>{
  if(busy||plankTimer.running||!token||$('weightDialog').open)return;
  openNumberEntry({kind:'pushups'},$('pushupReps').value);
};
function replaceEntry(list,entry){const i=list.findIndex(s=>s.day===entry.day);if(i<0)list.push(entry);else list[i]=entry;list.sort(byDay);}
// A stopped, positive hold is the final step. Both numeric rep counts are
// required, but unchecked sets remain a truthful record of a partial session.
function workoutReady(){
  const validCount=id=>{const raw=$(id).value,n=Number(raw);return String(raw).trim()!==''&&Number.isInteger(n)&&n>=0&&n<=999;};
  return !plankTimer.running&&Number.isInteger(plankTimer.recorded)&&plankTimer.recorded>0&&validCount('pushupReps')&&validCount('situpReps');
}
function syncSaveWorkout(){
  const ready=workoutReady(),button=$('saveWorkout');
  const saved=ready&&Boolean(currentSession())&&!hasUnsavedChanges();
  button.textContent=saved?'Saved':busy&&ready?'Saving…':'Save workout';
  button.classList.toggle('is-saved',saved);
  button.hidden=!ready;
  button.disabled=busy||!ready||saved;
  $('recapBack').hidden=!editingWorkout||!hasSavedFinishers(currentSession());
  $('recapBack').disabled=busy||plankTimer.running;
}
function syncPlankControls(){
  $('plankTime').textContent=formatPlankTime(plankTimer.elapsed());
  $('plankToggle').textContent=plankTimer.running?'Stop':'Start';
  $('plankToggle').classList.toggle('running',plankTimer.running);
  $('plankToggle').disabled=busy;
  const showClear=!plankTimer.running&&plankTimer.recorded!==null;
  $('plankClear').hidden=!showClear;$('plankClear').disabled=busy;
  $('quickWeight').disabled=busy||plankTimer.running;
  $('pushupReps').disabled=busy||plankTimer.running;
  $('situpReps').disabled=busy||plankTimer.running;
  $('accountToggle').disabled=busy||plankTimer.running;
  if(plankTimer.running||busy)setAccountMenu(false);
  syncSaveWorkout();
}
function clearPlankTick(){if(plankTicker!==null){clearInterval(plankTicker);plankTicker=null;}}
function resetPlank(value){
  clearPlankTick();plankTimer.reset(value);plankDirty=false;syncPlankControls();syncDateControls();
}
function finishPlank(){
  if(!plankTimer.running)return;
  plankTimer.stop();plankDirty=plankTimer.recorded!==(currentSession()?.plank_seconds??null);
  clearPlankTick();syncPlankControls();syncDateControls();clearError();updateCompletion();
}
$('plankToggle').onclick=()=>{
  if(busy)return;
  if(plankTimer.running){void finishPlank();return;}
  plankTimer.start();clearError();syncPlankControls();syncDateControls();
  clearPlankTick();
  plankTicker=setInterval(()=>{
    $('plankTime').textContent=formatPlankTime(plankTimer.elapsed());
    if(plankTimer.elapsed()>=MAX_PLANK_SECONDS)void finishPlank();
  },200);
};
$('plankClear').onclick=async()=>{
  if(busy||plankTimer.running||plankTimer.recorded===null)return;
  clearError();
  const saved=currentSession();
  // A not-yet-saved attempt can be cleared locally. For a saved duration,
  // persist the clear immediately, even though Save workout is now hidden.
  if(saved?.plank_seconds==null){resetPlank(null);return;}
  setBusy(true);
  try{
    const data=await api({action:'clearPlank',day:saved.day,revision:saved.updated_at});
    replaceEntry(sessions,data.entry);
    resetPlank(null);
  }catch(err){showError(err.message);}finally{setBusy(false);}
};
$('workoutSavedClose').onclick=()=>$('workoutSavedDialog').close();
$('workoutSavedDialog').addEventListener('close',returnToRecap);
$('workoutSavedDialog').addEventListener('click',e=>{if(e.target===$('workoutSavedDialog'))$('workoutSavedDialog').close();});
$('workoutForm').onsubmit=e=>{e.preventDefault();void saveWorkout();};
async function saveWorkout(){
  if(busy||$('workoutForm').hidden||!workoutReady()||(currentSession()&&!hasUnsavedChanges()))return;
  clearError();
  let normalized;try{normalized=normalizeWorkout(selected,currentFields(),currentSession()?.notes??'', $('pushupReps').value===''?null:Number($('pushupReps').value),currentSession()?.pushup_variation||'Standard',currentSession()?.entries,plankTimer.recorded,Number($('situpReps').value));}catch(err){showError(err.message);return;}
  if(!normalized.entries.some(x=>x.reps.some(r=>r!==null))&&!normalized.notes&&normalized.pushup_reps===null&&normalized.plank_seconds===null&&!currentSession()){showError('Enter your workout before saving.');return;}
  setBusy(true);
  let saved=false;
  try{
    const data=await api({action:'saveWorkout',day:selected,revision:currentSession()?.updated_at??null,...normalized});
    replaceEntry(sessions,data.entry);dirty=false;renderWorkout();saved=true;
  }catch(err){showError(err.message);}finally{setBusy(false);}
  if(saved&&!$('workoutSavedDialog').open)$('workoutSavedDialog').showModal();
}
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
  renderWeight();renderExercise();$('exerciseSummary').replaceChildren();
  for(const id of historyExerciseIds()){
    const s=summarizeExercise(sessions,id),tr=el('tr'),label=el('td'),btn=el('button',exercises[id].name,'plain');btn.type='button';btn.onclick=()=>{$('exerciseSelect').value=id;renderExercise();$('exerciseProgress').scrollIntoView({behavior:'smooth'});};label.append(btn);tr.append(label);
    for(const [label,value] of [['Sessions',numeric(s.count)],['First lb',numeric(s.first)],['Latest lb',numeric(s.latest)],['Change lb',delta(s.change)],['Resistance / variation',s.latestVariation||'—']]){const td=el('td',value);td.dataset.label=label;tr.append(td);}
    $('exerciseSummary').append(tr);
  }
}
function renderExercise(){
  const id=$('exerciseSelect').value||exercisesOrder[0],h=exerciseHistory(sessions,id),s=summarizeExercise(sessions,id);
  const unit=usesSeconds(id)?'seconds':'reps';
  const duration=value=>value===null?'—':formatPlankTime(value);
  const values=id==='dailyplank'?
    [['Sessions',numeric(s.count)],['First hold',duration(s.firstReps)],['Latest hold',duration(s.latestReps)],['Best hold',duration(s.bestReps)]]:s.first!==null?
    [['First (lb)',numeric(s.first)],['Latest (lb)',numeric(s.latest)],['Peak (lb)',numeric(s.peak)],['Change (lb)',delta(s.change)]]:
    [['Sessions',numeric(s.count)],['First '+unit,numeric(s.firstReps)],['Latest '+unit,numeric(s.latestReps)],['Best '+unit,numeric(s.bestReps)]];
  $('exerciseStats').replaceChildren(...values.map(([l,v])=>stat(l,v)));
  const weighed=h.filter(x=>x.weight!==null);
  chart($('exerciseChart'),weighed.length?weighed.map(x=>({day:x.day,value:x.weight})):h.map(x=>({day:x.day,value:x.total})),weighed.length?'Working weight (lb)':id==='pushups'?'Push-ups per finisher':id==='situps'?'Sit-ups per finisher':id==='dailyplank'?'Plank duration (seconds)':usesSeconds(id)?'Total hold time (seconds)':'Total reps per exercise');
  const body=$('exerciseHistory');body.replaceChildren();
  if(!h.length)body.append(el('p','No entries yet.','muted'));
  for(const r of [...h].reverse()){
    const rec=el('div',undefined,'record');
    const b=el('button',dateLabel(r.day,true),'plain');b.type='button';b.onclick=async()=>{if(await changeDate(r.day)){tab='workout';render();window.scrollTo?.(0,0);}};
    rec.append(b,el('span',[r.weight!==null?numeric(r.weight)+' lb':null,r.variation||null,id==='dailyplank'?formatPlankTime(r.total):(['pushups','situps'].includes(id)?r.total:r.reps.map(x=>x??'—').join(' / '))+(usesSeconds(id)?' sec':' reps')].filter(Boolean).join(' · ')));body.append(rec);
  }
}
function renderWeight(){
  const first=weights[0]?.weight_lb??null,last=weights.at(-1)?.weight_lb??null;
  $('firstWeight').textContent=first===null?'—':numeric(first)+' lb';$('latestWeight').textContent=last===null?'—':numeric(last)+' lb';
  $('weightChange').textContent=first===null?'—':delta(Math.round((last-first)*10)/10);
  chart($('weightChart'),weights.map(w=>({day:w.day,value:w.weight_lb})),'Body weight (lb)');
  const list=$('weightHistory');list.replaceChildren();
  if(!weights.length)list.append(el('p','No check-ins yet.','muted'));
  for(const w of [...weights].reverse()){
    const item=el('div',undefined,'record'),b=el('button',dateLabel(w.day,true),'plain');b.type='button';b.setAttribute('aria-label','Edit weight for '+dateLabel(w.day));b.onclick=()=>openWeight(w.day);item.append(b,el('span',numeric(w.weight_lb)+' lb'));list.append(item);
  }
}
function weightError(message=''){
  $('weightError').textContent=message;
  $('weightError').hidden=!message;
}
const numberKeys=[...document.querySelectorAll('[data-number-key]')];
function syncNumberKeys(){
  for(const key of numberKeys)key.disabled=busy||(entryDraft&&entryDraft.kind!=='weight'&&key.dataset.numberKey==='.');
}
function setNumberValue(value){
  $('weightInput').value=String(value??'');
}
function openNumberEntry(draft,value){
  entryDraft={...draft,replaceOnType:String(value??'')!==''};
  const isWeight=draft.kind==='weight';
  const label=draft.kind==='situps'?'Sit-ups':'Push-ups';
  $('weightTitle').textContent=isWeight?'Weight':label;
  $('weightInput').setAttribute('aria-label',isWeight?'Body weight in pounds':label+' completed');
  $('weightInput').dataset.placeholder=isWeight?'Weight':'';
  $('weightUnit').hidden=!isWeight;
  $('numberDecimal').hidden=!isWeight;
  $('saveWeight').textContent=isWeight?'Save':'Done';
  setNumberValue(value);syncNumberKeys();weightError();
  $('weightDialog').showModal();
  $('weightInput').focus({preventScroll:true});
}
function pressNumberKey(key){
  if(busy||!entryDraft||!$('weightDialog').open)return;
  const isWeight=entryDraft.kind==='weight';
  let current=String($('weightInput').value??'');
  if(key==='Backspace'||key==='Delete'){
    setNumberValue(entryDraft.replaceOnType||key==='Delete'?'':current.slice(0,-1));
  }else{
    if(!/^[0-9.]$/.test(key)||(!isWeight&&key==='.'))return;
    if(entryDraft.replaceOnType)current='';
    if(key==='.'){
      if(current.includes('.'))return;
      current=(current||'0')+'.';
    }else{
      if(current.includes('.')&&current.split('.')[1].length>=1)return;
      current=(current==='0'?'':current)+key;
    }
    if(Number(current)>(isWeight?1000:999)||current.length>6)return;
    setNumberValue(current);
  }
  entryDraft.replaceOnType=false;
  weightError();
}
for(const key of numberKeys)key.onclick=()=>pressNumberKey(key.dataset.numberKey);
$('weightDialog').addEventListener('keydown',e=>{
  const key=e.key===','?'.':e.key;
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&(/^[0-9.]$/.test(key)||key==='Backspace'||key==='Delete')){
    e.preventDefault();pressNumberKey(key);
  }
});
async function openWeight(day){
  if(busy||plankTimer.running||!token||!validDay(day)||$('weightDialog').open)return;
  let check=weightForDay(day);
  // Today's entry must not change the workout date or replace its unsaved fields.
  if(day.slice(0,4)!==year){
    setBusy(true);
    try{
      const data=await api(null,day.slice(0,4));
      check=(data.weights||[]).find(w=>w.day===day);
    }catch(err){showError(err.message);return;}finally{setBusy(false);}
  }
  if(!token)return;
  openNumberEntry({kind:'weight',day,revision:check?.updated_at??null},check?.weight_lb??'');
}
$('quickWeight').onclick=()=>{setAccountMenu(false);void openWeight(today());};
$('weightClose').onclick=()=>{if(!busy)$('weightDialog').close();};
$('weightDialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('weightDialog').addEventListener('close',()=>{if($('weightDialog').open)return;entryDraft=null;setNumberValue('');weightError();});
$('weightForm').onsubmit=async e=>{
  e.preventDefault();if(busy||!entryDraft)return;
  const raw=String($('weightInput').value??'');
  if(entryDraft.kind!=='weight'){
    if(raw!==''&&(!/^[0-9]+$/.test(raw)||Number(raw)>999)){weightError('Enter a count from 0 to 999.');return;}
    (entryDraft.kind==='situps'?setSitupCount:setPushupCount)(raw);$('weightDialog').close();markDirty();return;
  }
  let wt;try{wt=normalizeBodyWeight(Number(raw));}catch(err){weightError(err.message);return;}
  const {day,revision}=entryDraft;
  setBusy(true);weightError();
  try{
    const data=await api({action:'saveWeight',day,weight_lb:wt,revision});
    if(day.slice(0,4)===year)replaceEntry(weights,{...data.entry,weight_lb:Number(data.entry.weight_lb)});
    if(tab==='progress')renderWeight();
    $('weightDialog').close();
  }catch(err){if($('weightDialog').open)weightError(err.message);else showError(err.message);}
  finally{setBusy(false);}
};
function svgNode(tag,attrs={},text){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;}
function chart(container,points,label){
  container.replaceChildren();
  if(!points.length)return;
  const w=360,h=190,left=42,right=20,top=26,bottom=31,min=Math.min(...points.map(p=>p.value)),max=Math.max(...points.map(p=>p.value)),pad=Math.max(1,(max-min)*.12);
  const low=Math.max(0,min-pad),high=max+pad,first=Date.parse(points[0].day),last=Date.parse(points.at(-1).day),span=Math.max(1,last-first);
  const x=p=>points.length===1?(w+left-right)/2:left+(Date.parse(p.day)-first)/span*(w-left-right);
  const y=v=>top+(high-v)/(high-low)*(h-top-bottom);
  const svg=svgNode('svg',{viewBox:`0 0 ${w} ${h}`,role:'img','aria-label':label+' over time'});
  svg.append(svgNode('text',{x:left,y:13,fill:'var(--muted)','font-size':11},label));
  for(let i=0;i<4;i++){
    const v=low+(high-low)*i/3,yy=y(v);
    svg.append(svgNode('line',{x1:left,x2:w-right,y1:yy,y2:yy,stroke:'var(--line)','stroke-width':1}));
    svg.append(svgNode('text',{x:left-8,y:yy+4,fill:'var(--muted)','font-size':11,'text-anchor':'end'},numeric(v)));
  }
  if(points.length>1)svg.append(svgNode('polyline',{points:points.map(p=>x(p)+','+y(p.value)).join(' '),fill:'none',stroke:'var(--accent)','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round'}));
  for(const p of points){const node=svgNode('circle',{cx:x(p),cy:y(p.value),r:points.length>40?2:3.5,fill:'var(--accent)'});node.append(svgNode('title',{},dateLabel(p.day,true)+': '+numeric(p.value)));svg.append(node);}
  svg.append(svgNode('text',{x:left,y:h-9,fill:'var(--muted)','font-size':11},dateLabel(points[0].day,true)));
  if(points.length>1)svg.append(svgNode('text',{x:w-right,y:h-9,fill:'var(--muted)','font-size':11,'text-anchor':'end'},dateLabel(points.at(-1).day,true)));
  container.append(svg);
}

restoreSession();
