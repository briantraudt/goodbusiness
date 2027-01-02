import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {todayCentral,addDays} from '../public/workout/plan.js';

test('quick weight preserves the workout draft and only the final Save workout submits a completed finisher', async()=>{
  // Minimal DOM and authenticated API doubles exercise the actual page handlers.
  class Element {
    constructor(){this.children=[];this.dataset={};this.style={};this.attrs={};this.events={};this.value='';this.textContent='';this.className='';this.hidden=false;this.open=false;this.disabled=false;this.classList={toggle:()=>{},add:()=>{}};}
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    setAttribute(k,v){this.attrs[k]=v;}
    getAttribute(k){return this.attrs[k];}
    addEventListener(k,fn){this.events[k]=fn;}
    showModal(){this.open=true;}
    close(){this.open=false;this.events.close?.();}
    focus(){}
    contains(node){return this===node||this.descendants().includes(node);}
    select(){}
    reset(){}
    get parentElement(){return this;}
    querySelectorAll(sel){
      const all=this.children.flatMap(c=>[c,...c.descendants()]);
      if(sel==='[data-field=rep]')return all.filter(c=>c.dataset.field==='rep');
      if(sel==='[data-field=weight]')return all.filter(c=>c.dataset.field==='weight');
      return [];
    }
    descendants(){return this.children.flatMap(c=>[c,...c.descendants()]);}
    querySelector(sel){return this.querySelectorAll(sel)[0]??null;}
  }
  const html=readFileSync(new URL('../public/workout/index.html',import.meta.url),'utf8');
  const ids=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  assert.doesNotMatch(html,/id="workoutState"|id="notice"/);
  assert.doesNotMatch(html,/id="tab-weight"|id="view-weight"/);
  assert.match(html,/id="saveWorkout"[^>]*hidden disabled/);
  assert.match(html,/id="plankFinisher"[\s\S]*class="exercise-head"[\s\S]*<h3>Daily plank<\/h3>[\s\S]*id="plankClear"[^>]*hidden[\s\S]*id="plankControls"/);
  const css=readFileSync(new URL('../public/workout/workout.css',import.meta.url),'utf8');
  assert.match(css,/\.save-row\{[^}]*position:static/);
  assert.doesNotMatch(css,/\.save-row\{[^}]*position:sticky/);
  const appHeader=html.match(/<header class="app-header">[\s\S]*?<\/header>/)[0];
  const bottomNav=html.match(/<nav class="app-footer"[^>]*>[\s\S]*?<\/nav>/)[0];
  assert.match(appHeader,/id="accountToggle"[^>]*aria-expanded="false"[^>]*>[\s\S]*id="accountMenu"[^>]*hidden[\s\S]*id="logout"/);
  assert.doesNotMatch(appHeader,/id="tab-workout"|id="tab-progress"|id="quickWeight"/);
  assert.match(bottomNav,/id="tab-workout"[\s\S]*<span>Workout<\/span>[\s\S]*id="tab-progress"[\s\S]*<span>Progress<\/span>[\s\S]*id="quickWeight"[^>]*aria-label="Log today's weight"[^>]*aria-haspopup="dialog"[\s\S]*<span>Weight<\/span>/);
  assert.equal([...bottomNav.matchAll(/<span>Weight<\/span>/g)].length,1);
  assert.match(css,/\.app-header \.nav-icon\{[^}]*width:44px[^}]*height:44px[^}]*border:0/);
  assert.match(html,/<section id="view-progress"[\s\S]*id="weightChart"[\s\S]*id="weightHistory"[\s\S]*id="exerciseProgress"/);
  assert.doesNotMatch(html,/id="progressYear"|class="progress-period"/);
  assert.doesNotMatch(css,/\.progress-period/);
  assert.ok(html.indexOf('id="weightDialog"')>html.indexOf('id="weightHistory"'));
  const weightModal=html.match(/<dialog id="weightDialog"[\s\S]*?<\/dialog>/)[0];
  assert.doesNotMatch(weightModal,/weightDate|deleteWeight|Remove entry|Edit weight|Log weight|Cancel/);
  assert.match(weightModal,/<div class="weight-value"><h2 id="weightTitle">Weight<\/h2><output id="weightInput"/);
  assert.match(css,/\.weight-dialog #weightTitle\{[^}]*font-size:13px/);
  assert.doesNotMatch(weightModal,/id="weightTitle" class="sr-only"/);
  assert.match(weightModal,/id="weightClose"[^>]*aria-label="Close entry"/);
  assert.doesNotMatch(weightModal,/<input\b|<textarea\b|contenteditable/);
  assert.match(weightModal,/<output id="weightInput"/);
  assert.match(html,/<button id="pushupReps"[^>]*value=""[^>]*><\/button>/);
  assert.equal([...weightModal.matchAll(/data-number-key=/g)].length,12);
  assert.match(weightModal,/id="saveWeight"[^>]*>Save<\/button>/);
  const discardModal=html.match(/<dialog id="discardDialog"[\s\S]*?<\/dialog>/)[0];
  assert.match(discardModal,/Discard unsaved changes\?/);
  assert.match(discardModal,/id="discardCancel"[^>]*autofocus>Cancel/);
  assert.match(discardModal,/id="discardConfirm" class="primary"[^>]*>Discard/);
  assert.match(css,/\.discard-dialog\{[^}]*background:var\(--surface\)/);

  const tabs=['workout','progress'].map(t=>Object.assign(ids['tab-'+t],{dataset:{tab:t}}));
  const documentEvents={};
  const numberKeys=[...html.matchAll(/<button[^>]*data-number-key="([^"]+)"[^>]*>/g)].map(m=>{
    const key=m[1],id=m[0].match(/id="([^"]+)"/)?.[1];
    return Object.assign(id?ids[id]:new Element(),{dataset:{numberKey:key}});
  });
  const press=key=>numberKeys.find(el=>el.dataset.numberKey===key).onclick();
  const type=value=>{for(const c of value)press(c);};
  ids.accountControl.append(ids.accountToggle,ids.accountMenu);ids.accountMenu.append(ids.logout);
  globalThis.document={
    getElementById:id=>{assert.ok(ids[id],'Missing DOM id '+id);return ids[id];},
    createElement:()=>new Element(),createElementNS:()=>new Element(),
    querySelectorAll(sel){if(sel==='[data-tab]')return tabs;if(sel==='[data-number-key]')return numberKeys;if(sel==='.exercise')return ids.exerciseList.children;return [];},
    addEventListener(k,fn){documentEvents[k]=fn;},visibilityState:'visible'
  };
  globalThis.window={addEventListener(){},setInterval(){return 1;},clearInterval(){},confirm(){throw Error('Native browser confirmation should not be used');}};
  const day=todayCentral()<'2027-01-01'?'2027-01-01':todayCentral(),other=addDays(day,day.endsWith('-12-31')?-1:1);
  let weights=[],sessions=[],requests=[],requestedYears=[],fail=false,clearFail=false,saveFail=false;
  const nativeFetch=globalThis.fetch;
  globalThis.fetch=async (url,options)=>{
    const body=options.body?JSON.parse(options.body):null;
    if(body)requests.push(body);
    let data={},status=200;
    if(body?.action==='refresh')data={token:'mock'};
    else if(!body){const y=new URL(url,'https://example.invalid').searchParams.get('year');requestedYears.push(y);data={sessions:sessions.filter(s=>s.day.slice(0,4)===y),weights:weights.filter(w=>w.day.slice(0,4)===y)};}
    else if(body.action==='saveWeight'){
      if(fail){status=409;data={error:'This entry changed on another device.'};}
      else {
        const existing=weights.find(w=>w.day===body.day);
        assert.equal(body.revision,existing?.updated_at??null);
        const entry={day:body.day,weight_lb:body.weight_lb,updated_at:'rev-'+requests.length};
        weights=[...weights.filter(w=>w.day!==entry.day),entry];data={entry};
      }
    }else if(body.action==='saveWorkout'){
      if(saveFail)return {ok:false,status:500,json:async()=>({error:'Workout operation failed. Please try again.'})};
      const existing=sessions.find(s=>s.day===body.day);
      assert.equal(body.revision,existing?.updated_at??null);
      const entry={...body,updated_at:'workout-rev-'+requests.length};
      sessions=[...sessions.filter(s=>s.day!==entry.day),entry];data={entry};
    }else if(body.action==='clearPlank'){
      assert.equal(options.keepalive,true);
      assert.deepEqual(Object.keys(body).sort(),['action','day','revision']);
      const existing=sessions.find(s=>s.day===body.day);
      assert.equal(body.revision,existing?.updated_at);
      if(clearFail){status=409;data={error:'Could not clear the saved time. Try again.'};}
      else {const entry={...existing,plank_seconds:null,updated_at:'clear-rev-'+requests.length};sessions=[...sessions.filter(s=>s.day!==entry.day),entry];data={entry};}
    }
    else if(body.action==='deleteWeight'){weights=weights.filter(w=>w.day!==body.day);}
    return {ok:status===200,status,json:async()=>data};
  };
  const nativeInterval=globalThis.setInterval,nativeNow=Date.now;
  let clock=nativeNow();Date.now=()=>clock;
  globalThis.setInterval=(cb,ms,...args)=>nativeInterval(cb,ms,...args).unref();
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  const submit={preventDefault(){}};
  try{
    await import('../public/workout/workout.js');
    await tick();
    assert.equal(ids.workspace.hidden,false);
    const dateParts=new Date(day+'T12:00:00Z');
    assert.equal(ids.dateText.textContent,new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'}).format(dateParts));
    assert.match(ids.date.getAttribute('aria-label'),new RegExp(day.slice(0,4)));
    assert.equal(ids.accountMenu.hidden,true);
    ids.accountToggle.onclick();
    assert.equal(ids.accountMenu.hidden,false);
    assert.equal(ids.accountToggle.getAttribute('aria-expanded'),'true');
    documentEvents.click({target:ids.date});
    assert.equal(ids.accountMenu.hidden,true);
    ids.accountToggle.onclick();
    documentEvents.keydown({key:'Escape',preventDefault(){}});
    assert.equal(ids.accountToggle.getAttribute('aria-expanded'),'false');
    assert.equal(ids.accountMenu.hidden,true);
    ids.accountToggle.onclick();ids.accountToggle.onclick();
    assert.equal(ids.accountMenu.hidden,true);
    assert.equal(ids.saveWorkout.hidden,true);
    assert.equal(ids.saveWorkout.disabled,true);
    ids[other<day?'prev':'next'].onclick();await tick();
    assert.equal(ids.date.value,other);
    const infoButton=ids.exerciseList.children[0].children[0].children[1];
    assert.equal(infoButton.children[0].textContent,'?');
    infoButton.onclick();
    assert.equal(ids.exerciseInfoDialog.open,true);
    assert.ok(ids.exerciseInfoDescription.textContent.length>20);
    assert.ok(ids.exerciseInfoMuscles.textContent.length>5);
    ids.exerciseInfoClose.onclick();
    assert.equal(ids.exerciseInfoDialog.open,false);
    ids.situpHelp.onclick();assert.equal(ids.exerciseInfoTitle.textContent,'Sit-ups');
    ids.exerciseInfoDialog.events.click({target:ids.exerciseInfoDialog});
    assert.equal(ids.exerciseInfoDialog.open,false);
    assert.equal(ids.situpReps.textContent,'');
    assert.equal(ids.pushupReps.textContent,'');
    ids.pushupReps.onclick();
    assert.equal(ids.weightDialog.open,true);
    assert.equal(ids.weightUnit.hidden,true);
    assert.equal(ids.numberDecimal.hidden,true);
    assert.equal(ids.saveWeight.textContent,'Done');
    type('23');press('.');assert.equal(ids.weightInput.value,'23');
    await ids.weightForm.onsubmit(submit);
    assert.equal(ids.pushupReps.value,'23');
    assert.equal(ids.pushupReps.textContent,'23');
    // Every navigation uses the branded modal, and cancel/Escape preserve the draft.
    let discardRequest=ids.date.onchange({target:{value:day}});
    assert.equal(ids.discardDialog.open,true);
    assert.equal(ids.date.value,other);
    ids.discardCancel.onclick();
    assert.equal(await discardRequest,false);
    assert.equal(ids.discardDialog.open,false);
    assert.equal(ids.pushupReps.value,'23');
    discardRequest=ids['tab-progress'].onclick();
    assert.equal(ids.discardDialog.open,true);
    assert.equal(ids['view-workout'].hidden,false);
    ids.discardDialog.events.cancel({preventDefault(){}});
    assert.equal(await discardRequest,false);
    assert.equal(ids['view-workout'].hidden,false);
    assert.equal(ids.pushupReps.value,'23');
    ids.accountToggle.onclick();
    discardRequest=ids.logout.onclick();
    assert.equal(ids.discardDialog.open,true);
    ids.discardDialog.events.click({target:ids.discardDialog});
    assert.equal(await discardRequest,false);
    assert.equal(ids.workspace.hidden,false);
    assert.equal(requests.filter(b=>b.action==='logout').length,0);
    // Confirming actually leaves the workout, and never silently saves the draft.
    discardRequest=ids['tab-progress'].onclick();
    ids.discardConfirm.onclick();await discardRequest;
    assert.equal(ids['view-progress'].hidden,false);
    assert.equal(ids.discardDialog.open,false);
    ids['tab-workout'].onclick();
    assert.equal(ids.pushupReps.value,'');
    assert.equal(requests.filter(b=>b.action==='saveWorkout').length,0);
    ids.pushupReps.onclick();type('23');await ids.weightForm.onsubmit(submit);
    // Confirming a date change navigates only after approval.
    discardRequest=ids.date.onchange({target:{value:day}});
    assert.equal(ids.date.value,other);
    ids.discardConfirm.onclick();assert.equal(await discardRequest,true);
    assert.equal(ids.date.value,day);
    await ids[other<day?'prev':'next'].onclick();
    assert.equal(ids.date.value,other);
    ids.pushupReps.onclick();type('23');await ids.weightForm.onsubmit(submit);
    ids.quickWeight.onclick();await tick();
    assert.equal(ids.weightDialog.open,true);
    assert.equal(ids.weightTitle.textContent,'Weight');
    assert.equal(ids.weightInput.value,'');
    assert.equal(ids.weightUnit.hidden,false);
    assert.equal(ids.numberDecimal.hidden,false);
    assert.equal(ids.saveWeight.textContent,'Save');
    type('213.6');press('Backspace');press('4');
    assert.equal(ids.weightInput.value,'213.4');
    press('9');assert.equal(ids.weightInput.value,'213.4');
    await ids.weightForm.onsubmit(submit);
    assert.equal(ids.weightDialog.open,false);
    assert.equal(ids.date.value,other);
    assert.equal(ids.pushupReps.value,'23');
    assert.equal(requests.find(b=>b.action==='saveWeight').day,day);
    assert.equal(requests.filter(b=>b.action==='saveWorkout').length,0);
    ids.quickWeight.onclick();await tick();
    assert.equal(Number(ids.weightInput.value),213.4);
    assert.equal(ids.weightTitle.textContent,'Weight');
    // An editing session replaces the prefilled number on the first digit.
    type('212.9');assert.equal(ids.weightInput.value,'212.9');fail=true;
    await ids.weightForm.onsubmit(submit);
    assert.equal(ids.weightDialog.open,true);
    assert.match(ids.weightError.textContent,/changed on another device/);
    fail=false;await ids.weightForm.onsubmit(submit);
    assert.equal(weights.length,1);
    assert.equal(weights[0].weight_lb,212.9);
    const saves=()=>requests.filter(b=>b.action==='saveWorkout');
    // Even an implicit form submit cannot save before the final hold.
    ids.workoutForm.onsubmit(submit);await tick();
    assert.equal(saves().length,0);
    assert.equal(ids.plankClear.hidden,true);
    assert.equal(ids.saveWorkout.hidden,true);
    ids.plankToggle.onclick();clock+=8000;
    assert.equal(ids.plankClear.hidden,true);
    assert.equal(ids.saveWorkout.hidden,true);
    ids.plankClear.onclick(); // hidden Clear cannot cancel a running hold
    assert.equal(ids.plankToggle.textContent,'Stop');
    ids.plankToggle.onclick();
    assert.equal(ids.plankTime.textContent,'0:08');
    assert.equal(ids.plankClear.hidden,false);
    ids.plankClear.onclick();
    assert.equal(saves().length,0);assert.equal(ids.plankTime.textContent,'0:00');
    assert.equal(ids.plankClear.hidden,true);
    ids.plankToggle.onclick();ids.plankToggle.onclick();await tick();
    assert.equal(ids.plankClear.hidden,false);
    assert.equal(ids.saveWorkout.hidden,true); // zero seconds is not a hold
    ids.plankClear.onclick();
    ids.plankToggle.onclick();clock+=25000;ids.plankToggle.onclick();await tick();
    assert.equal(saves().length,0);assert.equal(ids.plankTime.textContent,'0:25');
    assert.equal(ids.saveWorkout.hidden,true);
    ids.situpReps.onclick();assert.equal(ids.weightTitle.textContent,'Sit-ups');
    assert.equal(ids.numberDecimal.hidden,true);
    type('18');press('.');assert.equal(ids.weightInput.value,'18');
    await ids.weightForm.onsubmit(submit);assert.equal(ids.situpReps.value,'18');
    assert.equal(ids.saveWorkout.hidden,false);assert.equal(ids.saveWorkout.disabled,false);
    ids.pushupReps.onclick();press('Backspace');assert.equal(ids.weightInput.value,'');
    await ids.weightForm.onsubmit(submit);
    assert.equal(ids.saveWorkout.hidden,true);
    ids.pushupReps.onclick();type('23');await ids.weightForm.onsubmit(submit);
    assert.equal(ids.saveWorkout.hidden,false);
    ids.plankToggle.onclick();clock+=2000;
    assert.equal(ids.plankClear.hidden,true);ids.plankClear.onclick();
    assert.equal(ids.saveWorkout.hidden,true);
    assert.equal(ids.plankToggle.textContent,'Stop');
    ids.plankToggle.onclick();
    assert.equal(ids.plankTime.textContent,'0:02');assert.equal(saves().length,0);
    assert.equal(ids.plankClear.hidden,false);
    assert.equal(ids.saveWorkout.hidden,false);
    ids.plankClear.onclick();
    assert.equal(ids.plankTime.textContent,'0:00');assert.equal(ids.saveWorkout.hidden,true);
    assert.equal(saves().length,0);
    ids.plankToggle.onclick();clock+=30000;ids.plankToggle.onclick();await tick();
    assert.equal(saves().length,0);assert.equal(ids.saveWorkout.hidden,false);
    const firstSets=ids.exerciseList.children[0].querySelectorAll('[data-field=rep]');firstSets[0].onclick();firstSets[1].onclick();
    ids.workoutForm.onsubmit(submit);await tick();
    assert.equal(saves().length,1);
    assert.equal(saves()[0].pushup_reps,23);assert.equal(saves()[0].situp_reps,18);assert.equal(saves()[0].plank_seconds,30);
    assert.equal(ids.plankTime.textContent,'0:30');assert.equal(ids.workoutError.hidden,true);
    assert.equal(ids.workoutSavedDialog.open,true);
    assert.equal(ids.saveWorkout.textContent,'Saved');assert.equal(ids.saveWorkout.disabled,true);
    assert.match(html,/<h2 id="workoutSavedTitle">Great job!<\/h2>/);
    assert.match(html,/<p id="workoutSavedMessage">See you tomorrow\. 😊<\/p>/);
    assert.match(html,/<button id="workoutSavedClose"[^>]*>OK<\/button>/);
    ids.workoutSavedClose.onclick();
    assert.equal(ids.workoutSavedDialog.open,false);
    assert.equal(ids.workoutRecap.hidden,false);assert.equal(ids.workoutForm.hidden,true);
    assert.equal(ids.recapExercises.children.length,5);assert.equal(ids.recapOverview.children.length,4);
    assert.equal(ids.recapOverview.children[0].children[1].children[0].textContent,'2/15');
    assert.deepEqual(ids.recapOverview.children.map(x=>x.children[0].textContent),['Sets','Push-ups','Sit-ups','Plank']);
    assert.equal(ids.recapExercises.children[0].children[2].children[0].textContent,'2/3');
    assert.equal(ids.recapExercises.children[1].children[1].children[0].textContent,'0/3');
    assert.match(ids.recapExercises.children[0].children[1].textContent,/20 reps/);
    assert.equal(ids.recapOverview.children[1].children[1].children[0].textContent,'23');
    assert.equal(ids.recapOverview.children[2].children[1].children[0].textContent,'18');
    assert.equal(ids.recapOverview.children[3].children[1].children[0].textContent,'0:30');
    ids.recapEdit.onclick();
    assert.equal(ids.workoutRecap.hidden,true);assert.equal(ids.workoutForm.hidden,false);
    assert.equal(ids.pushupReps.value,'23');assert.equal(ids.situpReps.value,'18');
    assert.equal(ids.plankTime.textContent,'0:30');
    ids.recapBack.onclick();assert.equal(ids.workoutRecap.hidden,false);
    ids.recapEdit.onclick();
    ids.workoutForm.onsubmit(submit);await tick();assert.equal(saves().length,1);
    assert.equal(ids.workoutSavedDialog.open,false);
    // A failed write cannot falsely display an empty timer.
    clearFail=true;await ids.plankClear.onclick();clearFail=false;
    assert.equal(ids.plankTime.textContent,'0:30');
    assert.equal(ids.plankClear.hidden,false);
    assert.equal(ids.workoutError.hidden,false);
    // Clearing a saved plank is its own write, preserving any other draft fields.
    ids.pushupReps.onclick();type('24');await ids.weightForm.onsubmit(submit);
    const savedEntries=structuredClone(sessions[0].entries);
    await ids.plankClear.onclick();
    assert.equal(ids.plankTime.textContent,'0:00');assert.equal(ids.plankClear.hidden,true);
    assert.equal(saves().length,1);assert.equal(ids.saveWorkout.hidden,true);
    assert.equal(ids.workoutError.hidden,true);
    assert.equal(ids.pushupReps.value,'24');assert.equal(sessions[0].pushup_reps,23);
    assert.equal(sessions[0].plank_seconds,null);assert.equal(sessions[0].situp_reps,18);
    assert.deepEqual(sessions[0].entries,savedEntries);
    ids.workoutForm.onsubmit(submit);await tick();
    assert.equal(saves().length,1); // clearing doesn't save the rest of the draft
    // Fresh app instance reads the persisted clear, not its old local stopwatch.
    await import('../public/workout/workout.js?test-refresh-after-clear');await tick();
    ids[other<day?'prev':'next'].onclick();await tick();
    assert.equal(ids.date.value,other);assert.equal(ids.plankTime.textContent,'0:00');
    assert.equal(ids.plankClear.hidden,true);assert.equal(ids.pushupReps.value,'23');assert.equal(ids.situpReps.value,'18');
    ids.plankToggle.onclick();clock+=11000;ids.plankToggle.onclick();await tick();
    ids.workoutForm.onsubmit(submit);await tick();
    assert.equal(saves().length,2);assert.equal(sessions[0].plank_seconds,11);
    assert.equal(ids.workoutSavedDialog.open,true);ids.workoutSavedClose.onclick();
    assert.equal(ids.saveWorkout.textContent,'Saved');assert.equal(ids.saveWorkout.disabled,true);
    ids['tab-progress'].onclick();
    assert.equal(ids['view-progress'].hidden,false);
    assert.equal(ids['view-workout'].hidden,true);
    assert.equal(ids.progressYear,undefined);
    ids.exerciseSelect.value='situps';ids.exerciseSelect.onchange();
    assert.match(ids.exerciseHistory.children[0].children[1].textContent,/18 reps/);
    assert.equal(ids.datebar.hidden,true);
    assert.equal(ids.latestWeight.textContent,'212.9 lb');
    assert.equal(ids.weightHistory.children.length,1);
    ids.weightHistory.children[0].children[0].onclick();await tick();
    assert.equal(ids.weightDialog.open,true);
    ids.weightClose.onclick();
    assert.equal(ids.weightDialog.open,false);
    assert.equal(weights.length,1);
    ids.weightHistory.children[0].children[0].onclick();await tick();
    assert.equal(Number(ids.weightInput.value),212.9);
    type('212.2');await ids.weightForm.onsubmit(submit);
    assert.equal(weights.length,1);
    assert.equal(ids.latestWeight.textContent,'212.2 lb');
    assert.equal(requests.filter(b=>b.action==='deleteWeight').length,0);
    ids.quickWeight.onclick();await tick();
    assert.equal(ids.weightDialog.open,true);
    for(const key of '211.8')ids.weightDialog.events.keydown({key,preventDefault(){}});
    assert.equal(ids.weightInput.value,'211.8');await ids.weightForm.onsubmit(submit);
    assert.equal(ids.latestWeight.textContent,'211.8 lb');
    assert.equal(ids.weightHistory.children.length,1);
    assert.equal(ids.weightDialog.open,false);
    ids['tab-workout'].onclick();
    assert.equal(ids.datebar.hidden,false);
    assert.equal(ids.date.value,other);
    assert.equal(ids.workoutRecap.hidden,false);assert.equal(ids.workoutForm.hidden,true);
    assert.equal(ids.workoutSavedDialog.open,false);
    ids.recapEdit.onclick();
    assert.equal(ids.saveWorkout.textContent,'Saved');
    ids.pushupReps.onclick();type('24');await ids.weightForm.onsubmit(submit);
    assert.equal(ids.saveWorkout.textContent,'Save workout');assert.equal(ids.saveWorkout.disabled,false);
    // A saved day's edit can be discarded back to the recap or safely canceled.
    const recapRequest=ids.recapBack.onclick();assert.equal(ids.discardDialog.open,true);
    ids.discardCancel.onclick();assert.equal(await recapRequest,false);
    assert.equal(ids.workoutForm.hidden,false);assert.equal(ids.pushupReps.value,'24');
    const recapConfirm=ids.recapBack.onclick();ids.discardConfirm.onclick();await recapConfirm;
    assert.equal(ids.workoutRecap.hidden,false);
    assert.equal(ids.recapOverview.children[1].children[1].children[0].textContent,'23');
    ids.recapEdit.onclick();ids.pushupReps.onclick();type('24');await ids.weightForm.onsubmit(submit);
    saveFail=true;
    ids.workoutForm.onsubmit(submit);await tick();
    assert.equal(ids.workoutSavedDialog.open,false);
    assert.equal(ids.workoutError.hidden,false);
    assert.equal(sessions[0].pushup_reps,23);assert.equal(ids.pushupReps.value,'24');
    assert.equal(ids.saveWorkout.disabled,false);
    saveFail=false;
    ids.workoutForm.onsubmit(submit);await tick();
    assert.equal(ids.workoutSavedDialog.open,true);
    assert.equal(sessions[0].pushup_reps,24);
    ids.workoutSavedClose.onclick();
    assert.equal(ids.workoutRecap.hidden,false);assert.equal(ids.workoutForm.hidden,true);
    assert.equal(ids.recapOverview.children[1].children[1].children[0].textContent,'24');
    // A new app instance reopens a saved day as a recap, without another success dialog.
    await import('../public/workout/workout.js?test-refresh-saved-recap');await tick();
    assert.equal(ids.date.value,day);assert.equal(ids.workoutForm.hidden,false);assert.equal(ids.workoutRecap.hidden,true);
    ids[other<day?'prev':'next'].onclick();await tick();
    assert.equal(ids.date.value,other);assert.equal(ids.workoutRecap.hidden,false);assert.equal(ids.workoutForm.hidden,true);
    assert.equal(ids.recapOverview.children[1].children[1].children[0].textContent,'24');
    assert.equal(ids.workoutSavedDialog.open,false);
    // Another year's workout can still be viewed, but never leaks into current-year Progress.
    const currentYear=day.slice(0,4),differentYear=String(Number(currentYear)<2100?Number(currentYear)+1:Number(currentYear)-1),differentDay=differentYear+'-01-01';
    sessions.push({...structuredClone(sessions[0]),day:differentDay,updated_at:'other-year-workout'});
    weights.push({day:differentDay,weight_lb:299.9,updated_at:'other-year-weight'});
    await ids.date.onchange({target:{value:differentDay}});
    assert.equal(ids.date.value,differentDay);
    assert.equal(requestedYears.at(-1),differentYear);
    assert.equal(ids.workoutRecap.hidden,false);
    await ids['tab-progress'].onclick();
    assert.equal(ids['view-progress'].hidden,false);
    assert.equal(ids.latestWeight.textContent,'211.8 lb');
    assert.equal(ids.weightHistory.children.length,1);
    assert.equal(ids.daysLogged.textContent,'1');
    assert.equal(requestedYears.at(-1),currentYear);
    await ids['tab-workout'].onclick();
    assert.equal(ids.date.value,differentDay);
    assert.equal(ids.workoutRecap.hidden,false);
    assert.equal(requestedYears.at(-1),differentYear);
    assert.equal(weights.length,2);
    assert.equal(sessions.length,2);
    // A suspended Home Screen app waking up in a new empty year starts fresh.
    // Keep records from both earlier years in the backing mock store.
    const NativeDate=globalThis.Date,emptyYear=String(Math.max(Number(currentYear),Number(differentYear))+1),newDay=emptyYear+'-01-01';
    if(Number(emptyYear)<=2100){
      try{
        const timestamp=new NativeDate(newDay+'T18:00:00Z').getTime();
        globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[timestamp]));}};
        documentEvents.visibilitychange();
        await tick();await tick();
        assert.equal(ids.date.value,newDay);
        assert.equal(requestedYears.at(-1),emptyYear);
        await ids['tab-progress'].onclick();
        assert.equal(ids.daysLogged.textContent,'0');
        assert.equal(ids.latestWeight.textContent,'—');
        assert.equal(weights.length,2);
        assert.equal(sessions.length,2);
      }finally{globalThis.Date=NativeDate;}
    }
    ids.accountToggle.onclick();
    assert.equal(ids.accountMenu.hidden,false);
    await ids.logout.onclick();
    assert.equal(ids.workspace.hidden,true);
    assert.equal(ids.accountMenu.hidden,true);
    assert.equal(requests.filter(b=>b.action==='logout').length,1);
  }finally{globalThis.setInterval=nativeInterval;Date.now=nativeNow;globalThis.fetch=nativeFetch;delete globalThis.document;delete globalThis.window;}
});
