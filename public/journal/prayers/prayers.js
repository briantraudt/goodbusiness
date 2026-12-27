import {hasIllegible,appendJournalText} from '../../../lib/journal-text.js';
import {PRAYER_THEMES,prayerThemeCounts,counts,filterPrayers,csvPrayers} from '../../../lib/journal-prayers.js';
export function createPrayerTracker({request,notify,syncControls}){
const root=document.getElementById('view-prayers');
const $=id=>document.getElementById('pr-'+id);
const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
let items=[],status='all',activeTheme=null,importing=false,saving=false,sessionID=0,selectedYear=null,editing=null,draft='',draftTheme=null;
const locked=new Set(),markErrors=new Map();
const sort=()=>items.sort((a,b)=>(a.prayed_on||'9999-99-99').localeCompare(b.prayed_on||'9999-99-99')||a.source_filename.localeCompare(b.source_filename)||a.entry_index-b.entry_index||a.request_index-b.request_index||a.id.localeCompare(b.id));
function replace(item){const i=items.findIndex(p=>p.id===item.id);if(i>=0)items[i]=item;else items.push(item);sort();}
async function loadArchive(){
 const loaded=[];let offset=0,pending=0;
 do{const r=await request(null,offset);if(offset===0)pending=r.pending||0;loaded.push(...r.prayers);offset=r.next;}while(offset!==null);
 items=loaded;sort();$('importPanel').hidden=!pending;$('importText').textContent=pending+' uploaded photo'+(pending===1?' has':'s have')+' not yet been scanned for prayers.';render();
}
function reset(){sessionID++;items=[];$('prayers').replaceChildren();$('search').value='';status='all';selectedYear=null;activeTheme=null;editing=null;draft='';draftTheme=null;$('illegibleOnly').checked=false;markErrors.clear();$('year').replaceChildren(new Option('All years','all'));render();}
function updateSummary(){const n=counts(filterPrayers(items,{year:selectedYear||'all'}).filter(p=>!activeTheme||p.theme===activeTheme));$('total').textContent=n.total;$('yesCount').textContent=n.yes;$('noCount').textContent=n.no;$('unmarkedCount').textContent=n.unmarked;$('export').disabled=!n.total;}
function syncYears(){const years=[...new Set(items.filter(p=>p.prayed_on).map(p=>p.prayed_on.slice(0,4)))].sort().reverse();$('year').replaceChildren(new Option('All years','all'),...years.map(y=>new Option(y+' ('+items.filter(p=>p.prayed_on?.startsWith(y+'-')).length+')',y)));if(items.some(p=>!p.prayed_on))$('year').append(new Option('Undated','undated'));if(selectedYear===null)selectedYear=years[0]||'all';if(![...$('year').options].some(o=>o.value===selectedYear))selectedYear='all';$('year').value=selectedYear;}
async function mark(item,value,row){
 if(locked.has(item.id)||importing||saving)return;
 const currentSession=sessionID;
 locked.add(item.id);markErrors.delete(item.id);row.querySelectorAll('button[data-verdict]').forEach(b=>b.disabled=true);syncControls();
 const error=row.querySelector('.row-error');error.hidden=true;error.textContent='';
 try{const r=await request({action:'mark',id:item.id,verdict:item.verdict===value?null:value});if(currentSession!==sessionID)return;replace(r.prayer);}
 catch(err){markErrors.set(item.id,err.message);}
 finally{locked.delete(item.id);syncControls();if(currentSession===sessionID)render();}
}
function dateLabel(value){return value?new Date(value+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Undated';}
function render(){
 syncYears();updateSummary();
 const selected=filterPrayers(items,{year:$('year').value});
 $('themes').replaceChildren();
 for(const [key,total] of prayerThemeCounts(selected)){
  const btn=element('button',undefined,'theme-choice');btn.type='button';btn.setAttribute('aria-pressed',String(activeTheme===key));btn.setAttribute('aria-label',PRAYER_THEMES[key]+': '+total+' prayers');btn.onclick=()=>{activeTheme=activeTheme===key?null:key;render();};
  const bar=element('span',undefined,'theme-bar'),fill=element('span');bar.setAttribute('aria-hidden','true');fill.style.width=(selected.length?100*total/selected.length:0)+'%';bar.append(fill);btn.append(element('span',PRAYER_THEMES[key],'theme-label'),bar,element('span',String(total),'theme-count'));$('themes').append(btn);
 }
 $('allThemes').hidden=!activeTheme;
 const filtered=filterPrayers(items,{query:$('search').value,status,year:$('year').value}).filter(p=>(!activeTheme||p.theme===activeTheme)&&(!$('illegibleOnly').checked||hasIllegible(p.prayer_text)));
 $('prayers').replaceChildren();
 for(const item of filtered){
  const row=element('article',undefined,'prayer-row');row.dataset.id=item.id;const body=element('div'),date=element('p',dateLabel(item.prayed_on),'prayer-date'),prayer=appendJournalText(element('p',undefined,'prayer-text'),item.prayer_text);
  body.append(date,prayer);if(item.context)body.append(appendJournalText(element('p',undefined,'prayer-context'),item.context));
  if(hasIllegible(item.prayer_text)&&editing!==item.id){
   const edit=element('button','Edit','quiet detail-link');edit.setAttribute('aria-label','Edit prayer '+dateLabel(item.prayed_on));edit.onclick=()=>{editing=item.id;draft=item.prayer_text;draftTheme=item.theme||null;render();root.querySelector('textarea[data-prayer-edit]')?.focus();};body.append(edit);
  }
  if(editing===item.id){
   const form=element('form',undefined,'prayer-edit'),label=element('label','Prayer'),input=element('textarea');input.dataset.prayerEdit='true';input.required=true;input.maxLength=5000;input.rows=3;input.value=draft;input.oninput=()=>{draft=input.value;};label.append(input);form.append(label);
   const themeLabel=element('label','Theme'),themeSelect=element('select');themeSelect.append(new Option('Not categorized',''),...Object.entries(PRAYER_THEMES).map(([key,name])=>new Option(name,key)));themeSelect.value=draftTheme||'';themeSelect.onchange=()=>{draftTheme=themeSelect.value||null;};themeLabel.append(themeSelect);form.append(themeLabel);
   const actions=element('div',undefined,'actions'),save=element('button','Save','primary'),cancel=element('button','Cancel','secondary');save.type='submit';cancel.type='button';save.disabled=saving;cancel.disabled=saving;cancel.onclick=()=>{editing=null;draft='';draftTheme=null;render();};actions.append(save,cancel);form.append(actions);
   form.onsubmit=async e=>{e.preventDefault();if(saving||locked.size||importing)return;saving=true;syncControls();save.disabled=true;cancel.disabled=true;notify();try{const r=await request({action:'edit',id:item.id,prayed_on:item.prayed_on,prayer_text:draft,answer_note:item.answer_note||'',theme:draftTheme});replace(r.prayer);editing=null;draft='';draftTheme=null;notify('Prayer saved.');}catch(err){notify(err.message,true);}finally{saving=false;syncControls();render();}};body.append(form);
  }
  const error=element('p',markErrors.get(item.id)||'','row-error');error.hidden=!markErrors.has(item.id);body.append(error);
  const decision=element('div',undefined,'decision');decision.setAttribute('role','group');decision.setAttribute('aria-label','Did this prayer happen? '+item.prayer_text);
  for(const value of ['yes','no']){const b=element('button',value==='yes'?'Yes':'No',value);b.dataset.verdict=value;b.setAttribute('aria-pressed',String(item.verdict===value));b.disabled=locked.has(item.id)||importing||saving;b.onclick=()=>mark(items.find(x=>x.id===item.id)||item,value,row);decision.append(b);}
  row.append(body,decision);$('prayers').append(row);
 }
 if(!filtered.length)$('prayers').append(element('p',items.length?'No prayers match this filter.':'No prayer requests yet.','empty'));
 root.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===status)));
}
root.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{status=b.dataset.filter;render();});
$('search').oninput=$('illegibleOnly').onchange=render;$('year').onchange=()=>{selectedYear=$('year').value;render();};$('allThemes').onclick=()=>{activeTheme=null;render();};
$('importBtn').onclick=async()=>{
 if(importing||locked.size||saving)return;importing=true;$('importBtn').disabled=true;syncControls();render();notify();let total=0,n=0;
 try{while(true){const r=await request({action:'import'});if(r.done)break;total+=r.imported;n++;$('importText').textContent=n+' photos scanned · '+total+' new prayers found.';}await loadArchive();notify(total+' new prayer requests added.');}
 catch(err){notify(err.message,true);try{await loadArchive();}catch{}}
 finally{importing=false;$('importBtn').disabled=false;syncControls();render();}
};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob(['\ufeff',csvPrayers(filterPrayers(items,{year:selectedYear||'all'}).filter(p=>!activeTheme||p.theme===activeTheme))],{type:'text/csv;charset=utf-8'})),a=element('a');a.href=url;a.download='prayer-tracker.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);};


return {load:loadArchive,reset,busy:()=>importing||saving||locked.size>0};
}
