import {counts,filterPrayers,csvPrayers} from '../../../lib/journal-prayers.js';
const $=id=>document.getElementById(id);
const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
let token='',refreshToken='',refreshing=null,items=[],status='all',limit=40,editing=null,importing=false,sessionID=0,selectedYear=null;
const locked=new Set(),markErrors=new Map();
const notify=(message='',error=false)=>{$('notice').textContent=message;$('notice').hidden=!message;$('notice').classList.toggle('error',error);};
async function request(body,offset=0,retry=true,authRoute=false){
 const path=authRoute?'/api/journal':'/api/journal-prayers';
 const res=await fetch(path+(!body?'?offset='+offset:''),{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await res.json().catch(()=>null);
 if(res.status===401&&retry&&refreshToken&&!authRoute){
   if(!refreshing)refreshing=request({action:'refresh',refresh_token:refreshToken},0,false,true).then(r=>{token=r.token;refreshToken=r.refresh_token;}).finally(()=>refreshing=null);
   try{await refreshing;}catch{throw Error('Session expired. Sign in again to continue.');}
   return request(body,offset,false,authRoute);
 }
 if(!res.ok||!data)throw Error(data?.error||'The tracker is temporarily unavailable. Please retry.');
 return data;
}
const sort=()=>items.sort((a,b)=>(a.prayed_on||'9999-99-99').localeCompare(b.prayed_on||'9999-99-99')||a.source_filename.localeCompare(b.source_filename)||a.entry_index-b.entry_index||a.request_index-b.request_index||a.id.localeCompare(b.id));
function replace(item){const i=items.findIndex(p=>p.id===item.id);if(i>=0)items[i]=item;else items.push(item);sort();}
async function loadArchive(){
 const loaded=[];let offset=0,pending=0;
 do{const r=await request(null,offset);if(offset===0)pending=r.pending||0;loaded.push(...r.prayers);offset=r.next;}while(offset!==null);
 items=loaded;sort();$('importPanel').hidden=!pending;$('importText').textContent=pending+' uploaded photo'+(pending===1?' has':'s have')+' not yet been scanned for prayers.';render();
}
$('loginForm').onsubmit=async e=>{
 e.preventDefault();notify();const button=e.target.querySelector('button');button.disabled=true;
 try{const r=await request({action:'login',...Object.fromEntries(new FormData(e.target))},0,false,true);token=r.token;refreshToken=r.refresh_token;await loadArchive();sessionID++;e.target.reset();$('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;}
 catch(err){token='';refreshToken='';items=[];$('prayers').replaceChildren();notify(err.message,true);}finally{button.disabled=false;}
};
function closeEditor(){const prior=editing;editing=null;$('editor').hidden=true;$('editPrayer').value='';$('editNote').value='';$('sourceExcerpt').textContent='';if(prior)document.querySelector('[data-id="'+prior+'"]')?.scrollIntoView({block:'nearest'});}
$('logout').onclick=()=>{if(importing||locked.size)return;sessionID++;token='';refreshToken='';items=[];closeEditor();$('prayers').replaceChildren();$('search').value='';status='all';selectedYear=null;$('year').replaceChildren(new Option('All years','all'));$('workspace').hidden=true;$('login').hidden=false;$('logout').hidden=true;notify();};
function updateSummary(){const n=counts(filterPrayers(items,{year:selectedYear||'all'}));$('total').textContent=n.total;$('yesCount').textContent=n.yes;$('noCount').textContent=n.no;$('unmarkedCount').textContent=n.unmarked;$('export').disabled=!n.total;}
function syncYears(){const years=[...new Set(items.filter(p=>p.prayed_on).map(p=>p.prayed_on.slice(0,4)))].sort().reverse();$('year').replaceChildren(new Option('All years','all'),...years.map(y=>new Option(y+' ('+items.filter(p=>p.prayed_on?.startsWith(y+'-')).length+')',y)));if(items.some(p=>!p.prayed_on))$('year').append(new Option('Undated','undated'));if(selectedYear===null)selectedYear=years[0]||'all';if(![...$('year').options].some(o=>o.value===selectedYear))selectedYear='all';$('year').value=selectedYear;}
async function mark(item,value,row){
 if(locked.has(item.id)||importing)return;
 const currentSession=sessionID;
 locked.add(item.id);markErrors.delete(item.id);row.querySelectorAll('button[data-verdict]').forEach(b=>b.disabled=true);$('logout').disabled=true;
 const error=row.querySelector('.row-error');error.hidden=true;error.textContent='';
 try{const r=await request({action:'mark',id:item.id,verdict:item.verdict===value?null:value});if(currentSession!==sessionID)return;replace(r.prayer);}
 catch(err){markErrors.set(item.id,err.message);}
 finally{locked.delete(item.id);$('logout').disabled=locked.size>0||importing;if(currentSession===sessionID)render();}
}
function dateLabel(value){return value?new Date(value+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Undated';}
function render(){
 syncYears();updateSummary();
 const filtered=filterPrayers(items,{query:$('search').value,status,year:$('year').value});
 $('resultCount').textContent='Showing '+Math.min(limit,filtered.length)+' of '+filtered.length+' prayer'+(filtered.length===1?'':'s');
 $('prayers').replaceChildren();
 for(const item of filtered.slice(0,limit)){
  const row=element('article',undefined,'prayer-row');row.dataset.id=item.id;const body=element('div'),date=element('p',dateLabel(item.prayed_on),'prayer-date'),prayer=element('p',item.prayer_text,'prayer-text');
  body.append(date,prayer);if(item.context)body.append(element('p',item.context,'prayer-context'));if(item.answer_note)body.append(element('p',item.answer_note,'prayer-note'));
  const detail=element('button','Details & notes','quiet detail-link');detail.onclick=()=>openEditor(item);body.append(detail);
  const error=element('p',markErrors.get(item.id)||'','row-error');error.hidden=!markErrors.has(item.id);body.append(error);
  const decision=element('div',undefined,'decision');decision.setAttribute('role','group');decision.setAttribute('aria-label','Did this prayer happen? '+item.prayer_text);
  for(const value of ['yes','no']){const b=element('button',value==='yes'?'Yes':'No',value);b.dataset.verdict=value;b.setAttribute('aria-pressed',String(item.verdict===value));b.disabled=locked.has(item.id)||importing;b.onclick=()=>mark(items.find(x=>x.id===item.id)||item,value,row);decision.append(b);}
  row.append(body,decision);$('prayers').append(row);
 }
 if(!filtered.length)$('prayers').append(element('p',items.length?'No prayers match this filter.':'No prayer requests yet.','empty'));
 $('more').hidden=filtered.length<=limit;
 document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===status)));
}
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{status=b.dataset.filter;limit=40;render();});
$('search').oninput=()=>{limit=40;render();};$('year').onchange=()=>{selectedYear=$('year').value;limit=40;render();};$('more').onclick=()=>{limit+=40;render();};
function openEditor(item){
 const current=items.find(x=>x.id===item.id)||item;editing=current.id;
 $('sourceName').textContent=current.source_filename;$('editDate').value=current.prayed_on||'';$('editPrayer').value=current.prayer_text;$('editNote').value=current.answer_note||'';$('editContext').textContent=current.context||'';$('sourceExcerpt').textContent=current.source_excerpt;
 $('editor').hidden=false;$('editor').scrollIntoView({behavior:'smooth',block:'start'});
}
$('closeEditor').onclick=closeEditor;
$('editForm').onsubmit=async e=>{
 e.preventDefault();if(!editing||importing)return;$('saveDetail').disabled=true;notify();
 try{const r=await request({action:'edit',id:editing,prayed_on:$('editDate').value||null,prayer_text:$('editPrayer').value,answer_note:$('editNote').value});replace(r.prayer);closeEditor();render();notify('Prayer details saved.');}
 catch(err){notify(err.message,true);}finally{$('saveDetail').disabled=false;}
};
$('importBtn').onclick=async()=>{
 if(importing||locked.size)return;importing=true;$('importBtn').disabled=true;$('logout').disabled=true;render();notify();let total=0,n=0;
 try{while(true){const r=await request({action:'import'});if(r.done)break;total+=r.imported;n++;$('importText').textContent=n+' photos scanned · '+total+' new prayers found.';}await loadArchive();notify(total+' new prayer requests added.');}
 catch(err){notify(err.message,true);try{await loadArchive();}catch{}}
 finally{importing=false;$('importBtn').disabled=false;$('logout').disabled=false;render();}
};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob(['\ufeff',csvPrayers(filterPrayers(items,{year:selectedYear||'all'}))],{type:'text/csv;charset=utf-8'})),a=element('a');a.href=url;a.download='prayer-tracker.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);};
