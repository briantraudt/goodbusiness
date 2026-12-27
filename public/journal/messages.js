import {MESSAGE_THEMES,validTheme,themeCounts,sortMessages} from '../../lib/journal-messages.js';
export function createMessageTracker({request,notify,syncControls}){
 const $=name=>document.getElementById('words-'+name);
 const el=(tag,t,c)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(c)e.className=c;return e;};
 let items=[],activeTheme=null,year=null,editing=null,importing=false,saving=false;
 const dateLabel=d=>d?new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}):'Undated';
 function render(){
  const years=[...new Set(items.filter(m=>m.message_date).map(m=>m.message_date.slice(0,4)))].sort().reverse();
  $('year').replaceChildren(new Option('All years','all'),...years.map(y=>new Option(y,y)));
  if(items.some(m=>!m.message_date))$('year').append(new Option('Undated','undated'));
  if(year===null)year='all';
  if(![...$('year').options].some(o=>o.value===year))year='all';
  $('year').value=year;
  const q=$('search').value.trim().toLowerCase();
  const selected=items.filter(m=>year==='all'||(year==='undated'?!m.message_date:m.message_date?.startsWith(year+'-')));
  const themeRows=themeCounts(selected);$('themes').replaceChildren();
  for(const [key,total] of themeRows){
   const btn=el('button',undefined,'theme-choice');btn.type='button';btn.setAttribute('aria-pressed',String(activeTheme===key));btn.setAttribute('aria-label',MESSAGE_THEMES[key]+': '+total+' messages');btn.onclick=()=>{activeTheme=activeTheme===key?null:key;render();};
   const bar=el('span',undefined,'theme-bar'),fill=el('span');bar.setAttribute('aria-hidden','true');fill.style.width=(selected.length?100*total/selected.length:0)+'%';bar.append(fill);
   btn.append(el('span',MESSAGE_THEMES[key],'theme-label'),bar,el('span',String(total),'theme-count'));$('themes').append(btn);
  }
  $('allThemes').hidden=!activeTheme;
  const filtered=selected.filter(m=>(!activeTheme||m.theme===activeTheme)&&(!q||[m.message_text,m.message_date,m.review_note,MESSAGE_THEMES[m.theme]].some(v=>String(v||'').toLowerCase().includes(q))));
  $('count').textContent=selected.length+' message'+(selected.length===1?'':'s');
  $('resultCount').textContent=filtered.length+' message'+(filtered.length===1?'':'s')+(activeTheme?' · '+MESSAGE_THEMES[activeTheme]:'');
  $('list').replaceChildren();
  for(const m of filtered){
   const row=el('article',undefined,'message-row');
   row.append(el('h3',dateLabel(m.message_date)),el('p',m.message_text,'recorded-words'));
   if(validTheme(m.theme))row.append(el('p',MESSAGE_THEMES[m.theme],'theme-tag'));
   if(m.review_note)row.append(el('p',m.review_note,'flag'));
   const open=el('button','Review & source','quiet detail-link');open.onclick=()=>openEditor(m);row.append(open);$('list').append(row);
  }
  if(!filtered.length)$('list').append(el('p',items.length?'No messages match this filter.':'No recorded messages yet.','empty'));
 }
 async function load(){
  const fetched=[];let offset=0,pending=0;
  do{const r=await request(null,offset);if(offset===0)pending=r.pending||0;fetched.push(...r.messages);offset=r.next;}while(offset!==null);
  items=sortMessages(fetched);$('importPanel').hidden=!pending;
  $('importText').textContent=pending+' uploaded photo'+(pending===1?' has':'s have')+' not yet been scanned for recorded messages.';render();
 }
 function closeEditor(){editing=null;$('editor').hidden=true;$('editText').value='';$('editNote').value='';$('sourceExcerpt').textContent='';$('sourceName').textContent='';}
 function openEditor(m){editing=m.id;$('sourceName').textContent=m.source_filename;$('editDate').value=m.message_date||'';$('editText').value=m.message_text;$('editTheme').value=m.theme||'';$('editNote').value=m.review_note||'';$('sourceExcerpt').textContent=m.source_excerpt;$('editor').hidden=false;$('editor').scrollIntoView({behavior:'smooth',block:'start'});}
 function reset(){items=[];year=null;activeTheme=null;closeEditor();$('search').value='';$('importPanel').hidden=true;render();}
 $('closeEditor').onclick=closeEditor;
 $('search').oninput=render;$('year').onchange=()=>{year=$('year').value;render();};$('allThemes').onclick=()=>{activeTheme=null;render();};
 $('editTheme').replaceChildren(new Option('Not categorized',''),...Object.entries(MESSAGE_THEMES).map(([key,label])=>new Option(label,key)));
 $('editForm').onsubmit=async e=>{
  e.preventDefault();if(!editing||saving||importing)return;saving=true;$('save').disabled=true;syncControls();notify();
  try{const r=await request({action:'edit',id:editing,message_date:$('editDate').value||null,message_text:$('editText').value,review_note:$('editNote').value,theme:$('editTheme').value||null});items=sortMessages(items.map(m=>m.id===r.message.id?r.message:m));closeEditor();render();notify('Recorded message saved.');}
  catch(err){notify(err.message,true);}finally{saving=false;$('save').disabled=false;syncControls();}
 };
 $('importBtn').onclick=async()=>{
  if(importing||saving)return;importing=true;$('importBtn').disabled=true;syncControls();notify();let n=0,total=0;
  try{while(true){const r=await request({action:'import'});if(r.done)break;n++;total+=r.imported;$('importText').textContent=n+' photos scanned · '+total+' new messages found.';}await load();notify(total+' new recorded messages added.');}
  catch(err){notify(err.message,true);try{await load();}catch{}}
  finally{importing=false;$('importBtn').disabled=false;syncControls();}
 };
 return {load,reset,busy:()=>importing||saving};
}
