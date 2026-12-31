import {renderMonthGroups} from '../../lib/journal-groups.js';
import {JOURNAL_THEMES,THANKFUL_THEMES,classifyJournalTheme,renderThemeFilters} from '../../lib/journal-themes.js';
import {createPrayerTracker} from './prayers/prayers.js';
import {createMessageTracker} from './messages.js';
import {createHeIsTracker} from './he-is.js';
import {MAX_IMAGE_BYTES, chronological, markdown} from '../../lib/journal.js';
import {hasIllegible,appendJournalText} from '../../lib/journal-text.js';
import {extractThanks} from '../../lib/journal-thanks.js';
const $=id=>document.getElementById(id);
// Keep the normal journal archive free of upload controls. The dedicated upload URL preserves future imports.
$('uploadPanel').hidden=new URLSearchParams(location.search).get('upload')!=='1';
const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
let token='',refreshToken='',refreshing=null,queue=[],pages=[],running=false,paused=false,editing=null,sourceURL='',reauth=false,wakeLock=null;
const sourceFiles=new Map();
let archiveTheme=null,thanksTheme=null;
const notice=(message='',error=false)=>{$('notice').textContent=message;$('notice').classList.toggle('error',error);$('notice').hidden=!message;};
function putPage(page){const i=pages.findIndex(p=>p.id===page.id);if(i<0)pages.push(page);else pages[i]=page;}
async function rawRequest(body,offset=0,retry=true,endpoint='/api/journal'){
 const res=await fetch(endpoint+(!body?(endpoint.includes('?')?'&':'?')+'offset='+offset:''),{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await res.json().catch(()=>null);
 if(res.status===401 && retry && refreshToken && !['login','refresh'].includes(body?.action)){
   if(!refreshing)refreshing=rawRequest({action:'refresh',refresh_token:refreshToken},0,false).then(r=>{token=r.token;refreshToken=r.refresh_token;}).finally(()=>refreshing=null);
   try{await refreshing;}catch{paused=true;reauth=true;throw Error('Session expired. Sign in again to continue.');}
   return rawRequest(body,offset,false,endpoint);
 }
 if(!res.ok||!data)throw Error(data?.error||'Journal service is unavailable. Please retry.');
 return data;
}
let activeRequests=0,loadingTab=false,currentTab='journal';
const tabs=[...document.querySelectorAll('[data-tab]')];
function busy(){return running||loadingTab||activeRequests>0||prayers.busy()||messages.busy();}
function syncControls(){const disabled=busy();$('logout').disabled=disabled;tabs.forEach(b=>b.disabled=disabled);}
async function request(body,offset=0,retry=true,endpoint='/api/journal'){
 activeRequests++;syncControls();
 try{return await rawRequest(body,offset,retry,endpoint);}
 finally{activeRequests--;syncControls();}
}
const prayers=createPrayerTracker({request:(b,o)=>request(b,o,true,'/api/journal-prayers'),notify:notice,syncControls});
const messages=createMessageTracker({request:(b,o)=>request(b,o,true,'/api/journal-messages'),notify:notice,syncControls});
const heIs=createHeIsTracker({request:(b,o)=>request(b,o,true,'/api/journal?view=he-is')});
function resetTrackers(){prayers.reset();messages.reset();heIs.reset();}
function desiredTab(){const selected=new URL(location.href).searchParams.get('tab');return ['words','prayers','thanks','he-is'].includes(selected)?selected:'journal';}
async function selectTab(name,{updateURL=true}={}){
 if(busy())return;
 currentTab=name;notice();
 for(const b of tabs){const selected=b.dataset.tab===name;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;$('view-'+b.dataset.tab).hidden=!selected;}
 if(updateURL){const url=new URL(location.href);if(name==='journal')url.searchParams.delete('tab');else url.searchParams.set('tab',name);history.replaceState(null,'',url);}
 if(name==='journal')return;
 if(name==='thanks'){renderThankful();return;}
 loadingTab=true;syncControls();
 try{await (name==='he-is'?heIs:name==='prayers'?prayers:messages).load();}
 catch(err){notice(err.message,true);}
 finally{loadingTab=false;syncControls();}
}
tabs.forEach(b=>{b.onclick=()=>selectTab(b.dataset.tab);b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const i=tabs.indexOf(b),next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[next].focus();selectTab(tabs[next].dataset.tab);};});
async function refreshArchive(){
 const rows=[];let offset=0;
 do{const data=await request(null,offset);rows.push(...data.pages);offset=data.next;}while(offset!==null);
 pages=rows;renderArchive();
}
$('loginForm').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;notice();
 try{const data=await request({action:'login',...Object.fromEntries(new FormData(e.target))});token=data.token;refreshToken=data.refresh_token;await refreshArchive();e.target.reset();reauth=false;$('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;await selectTab(desiredTab(),{updateURL:false});}
 catch(err){token='';refreshToken='';notice(err.message,true);}finally{button.disabled=false;}
};
function closeEditor(){if(sourceURL){URL.revokeObjectURL(sourceURL);sourceURL='';}editing=null;$('editor').hidden=true;$('sourceImage').removeAttribute('src');$('sourceImage').hidden=true;$('entryText').value='';}
function clearQueue(){queue=[];$('photos').value='';renderQueue();}
$('logout').onclick=()=>{if(busy())return;resetTrackers();token='';refreshToken='';pages=[];clearQueue();sourceFiles.clear();closeEditor();$('entries').replaceChildren();$('search').value='';$('archiveYear').value='all';$('illegibleOnly').checked=false;archiveTheme=null;thanksTheme=null;$('thanks-list').replaceChildren();$('thanks-search').value='';$('thanks-illegibleOnly').checked=false;$('thanks-year').value='all';$('login').hidden=false;$('logout').hidden=true;$('workspace').hidden=true;notice();};
$('year').value=String(new Date().getFullYear());
function selectFiles(files){
 if(running)return;
 notice();let bad=0;
 for(const file of files){if(!file.size||(!file.type.startsWith('image/')&&!/\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?)$/i.test(file.name))){bad++;continue;}
 const key=[file.name,file.size,file.lastModified].join('|');if(!queue.some(item=>item.key===key))queue.push({file,key,status:'queued',message:''});
 }
 if(bad)notice(bad+' unsupported file(s) skipped.',true);
 renderQueue();
}
$('photos').onchange=e=>{selectFiles([...e.target.files]);e.target.value='';};
$('dropzone').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('photos').click();}};
for(const evt of ['dragenter','dragover'])$('dropzone').addEventListener(evt,e=>{e.preventDefault();$('dropzone').classList.add('over');});
for(const evt of ['dragleave','drop'])$('dropzone').addEventListener(evt,e=>{e.preventDefault();$('dropzone').classList.remove('over');if(evt==='drop')selectFiles([...e.dataTransfer.files]);});
$('clearQueue').onclick=()=>{if(!running)clearQueue();};
function renderQueue(){
 const done=queue.filter(i=>['done','duplicate'].includes(i.status)).length,failed=queue.filter(i=>i.status==='failed').length;
 $('queuePanel').hidden=!queue.length;$('queueCount').textContent=queue.length+' photo'+(queue.length===1?'':'s')+' selected';
 $('progress').max=Math.max(queue.length,1);$('progress').value=done+failed;
 $('progressText').textContent=done+' saved / already saved · '+failed+' need retry · '+(queue.length-done-failed)+' remaining';
 $('queue').replaceChildren();
 for(const item of queue){const row=el('div',undefined,'queue-item'),name=el('div'),status=el('span',({queued:'Waiting',processing:'Reading…',done:'Saved',duplicate:'Already saved',failed:'Retry needed'})[item.status],'state '+item.status);name.append(el('strong',item.file.name));if(item.message)name.append(el('small',item.message,item.status==='failed'?'failed':''));row.append(name,status);if(!running&&['queued','failed'].includes(item.status)){const remove=el('button','×','quiet');remove.setAttribute('aria-label','Remove '+item.file.name);remove.onclick=()=>{queue=queue.filter(x=>x!==item);renderQueue();};row.append(remove);} $('queue').append(row);}
 $('start').disabled=running||!queue.some(i=>['queued','failed'].includes(i.status));$('start').textContent=running?'Transcribing…':failed?'Transcribe remaining / retry':'Transcribe photos';
 $('pause').hidden=!running;$('pause').disabled=paused;$('keepOpen').hidden=!running;
 $('photos').disabled=running;$('year').disabled=running;$('clearQueue').disabled=running;syncControls();
}
function decode(file){return new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{URL.revokeObjectURL(url);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Could not open this image. Try exporting it as JPEG from Photos.'));};img.src=url;});}
function blob(canvas,q){return new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('Could not prepare photo.')),'image/jpeg',q));}
async function jpeg(file){
 const img=await decode(file),canvas=document.createElement('canvas');
 let scale=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
 try{for(let n=0;n<4;n++){canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(img,0,0,canvas.width,canvas.height);
 const b=await blob(canvas,.90-n*.07);if(b.size<=MAX_IMAGE_BYTES)return b;scale*=.85;}
 throw Error('Photo is too large. Try cropping it to the journal page.');
 }finally{canvas.width=1;canvas.height=1;img.src='';}
}
function base64(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=()=>rej(Error('Photo could not be read.'));r.readAsDataURL(file);});}
$('pause').onclick=()=>{paused=true;renderQueue();};
$('start').onclick=async()=>{
 if(running||!$('year').reportValidity())return;
 const pending=queue.filter(i=>['queued','failed'].includes(i.status));if(!pending.length)return;
 running=true;paused=false;reauth=false;notice();acquireWake();for(const i of pending){i.status='queued';i.message='';}renderQueue();
 const year=$('year').value?Number($('year').value):null;let index=0;
 async function worker(){
   while(!paused&&index<pending.length){
     const item=pending[index++];item.status='processing';renderQueue();
     try{
       const image=await jpeg(item.file);
       const result=await request({action:'upload',file_name:item.file.name,year,image_base64:await base64(image)});
       putPage(result.page);
       if(!sourceFiles.has(result.page.id))sourceFiles.set(result.page.id,item.file);
       item.status=result.duplicate?'duplicate':'done';item.message=result.page.entries.length+' entr'+(result.page.entries.length===1?'y':'ies');
     }catch(err){item.status='failed';item.message=err.message;}
     renderQueue();
   }
 }
 try{await Promise.all([worker(),worker()]);renderArchive();const failed=queue.filter(i=>i.status==='failed').length;notice(paused?'Batch paused. Saved entries are in the archive.':failed?'Batch finished. Retry any failed photos below.':'All selected photos are saved in your journal.',failed>0);}
 finally{running=false;if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null;}renderQueue();if(reauth){token='';refreshToken='';resetTrackers();closeEditor();$('workspace').hidden=true;$('login').hidden=false;$('logout').hidden=true;notice('Sign in again to resume your remaining photos. Completed entries are saved.',true);}}
};
function renderArchive(){
 const all=chronological(pages).map(x=>({...x,theme:classifyJournalTheme(x.entry.text)}));syncJournalYears($('archiveYear'),all);
 $('archiveSubtitle').textContent=all.length?all.length+' entries':'Your saved entries, ordered by date.';
 $('export').disabled=!all.length;
 const selected=all.filter(x=>matchesYear(x.entry.date,$('archiveYear').value));
 renderThemeFilters({container:$('archive-themes'),clear:$('archive-allThemes'),items:selected,labels:JOURNAL_THEMES,themeOf:x=>x.theme,active:archiveTheme,onChange:theme=>{archiveTheme=theme;renderArchive();}});
 const q=$('search').value.toLowerCase().trim(),filtered=selected.filter(({entry,page,theme})=>(!archiveTheme||theme===archiveTheme)&&(!$('illegibleOnly').checked||hasIllegible(entry.text))&&(!q||[entry.date,entry.text,entry.date_note,page.file_name].some(x=>String(x||'').toLowerCase().includes(q))));
 $('entries').replaceChildren();
 if(!filtered.length)$('entries').append(el('p',all.length?'No matching entries.':'Your first transcribed entries will appear here.','empty'));
 renderMonthGroups($('entries'),filtered,x=>x.entry.date,({entry,index,page})=>{
   const row=el('article',undefined,'entry'),head=el('div',undefined,'entry-heading'),body=el('div',undefined,'entry-body');
   const date=entry.date?new Date(entry.date+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}):'Undated';
   head.append(el('h4',date));body.append(appendJournalText(el('p',undefined,'excerpt'),entry.text));
   const edit=el('button','Edit','quiet');edit.onclick=()=>openEditor(page,index);edit.setAttribute('aria-label','Edit '+date);head.append(edit);row.append(head,body);return row;
 });
}
$('search').oninput=$('illegibleOnly').onchange=$('archiveYear').onchange=renderArchive;
function matchesYear(date,year){return year==='all'||(year==='undated'?!date:date?.startsWith(year+'-'));}
function syncJournalYears(select,rows){
 const previous=select.value||'all';const years=[...new Set(rows.map(x=>x.entry.date?.slice(0,4)).filter(Boolean))].sort().reverse();
 select.replaceChildren(new Option('All years','all'),...years.map(y=>new Option(y,y)));
 if(rows.some(x=>!x.entry.date))select.append(new Option('Undated','undated'));
 select.value=[...select.options].some(o=>o.value===previous)?previous:'all';
}
function renderThankful(){
 const all=chronological(pages).map(x=>({...x,thanks:extractThanks(x.entry.text)})).filter(x=>x.thanks.length).map(x=>({...x,theme:classifyJournalTheme(x.thanks.join('\n'),{gratitude:true})}));
 syncJournalYears($('thanks-year'),all);
 const q=$('thanks-search').value.trim().toLowerCase(),year=$('thanks-year').value;
 const selected=all.filter(x=>matchesYear(x.entry.date,year));
 renderThemeFilters({container:$('thanks-themes'),clear:$('thanks-allThemes'),items:selected,labels:THANKFUL_THEMES,themeOf:x=>x.theme,active:thanksTheme,onChange:theme=>{thanksTheme=theme;renderThankful();}});
 const filtered=selected.filter(x=>(!thanksTheme||x.theme===thanksTheme)&&(!$('thanks-illegibleOnly').checked||x.thanks.some(hasIllegible))&&(!q||[x.entry.date,...x.thanks].some(v=>String(v||'').toLowerCase().includes(q))));
 $('thanks-list').replaceChildren();
 renderMonthGroups($('thanks-list'),filtered,x=>x.entry.date,({entry,page,index,thanks})=>{
  const row=el('article',undefined,'entry'),head=el('div',undefined,'entry-heading');
  const date=entry.date?new Date(entry.date+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}):'Undated';
  const edit=el('button','Edit','quiet');edit.setAttribute('aria-label','Edit gratitude entry '+date);edit.onclick=async()=>{if(busy())return;await selectTab('journal');openEditor(page,index);};
  head.append(el('h4',date),edit);row.append(head,appendJournalText(el('p',undefined,'excerpt'),thanks.join('\n')));return row;
 });
 if(!filtered.length)$('thanks-list').append(el('p','No matching gratitude entries.','empty'));
}
$('thanks-search').oninput=$('thanks-year').onchange=$('thanks-illegibleOnly').onchange=renderThankful;
function openEditor(page,index){
 editing={id:page.id,index};const entry=page.entries[index];$('sourceName').textContent=page.file_name;
 $('entryDate').value=entry.date||'';$('entryText').value=entry.text;
 if(sourceURL)URL.revokeObjectURL(sourceURL);sourceURL='';const source=sourceFiles.get(page.id);$('sourceImage').hidden=!source;if(source){sourceURL=URL.createObjectURL(source);$('sourceImage').src=sourceURL;}else $('sourceImage').removeAttribute('src');
 $('editor').hidden=false;$('editor').scrollIntoView({behavior:'smooth',block:'start'});
}
$('closeEditor').onclick=closeEditor;
$('editForm').onsubmit=async e=>{
 e.preventDefault();if(!editing)return;
 const page=pages.find(p=>p.id===editing.id),index=editing.index;if(!page)return;
 const entries=page.entries.map(x=>({...x})),old=entries[index];
 const date=$('entryDate').value||null;entries[index]={...old,date,text:$('entryText').value,date_note:date!==old.date?'':old.date_note};
 $('saveEntry').disabled=true;
 try{const result=await request({action:'save',id:page.id,entries,updated_at:page.updated_at});putPage(result.page);closeEditor();renderArchive();notice('Entry saved.');}
 catch(err){notice(err.message,true);}finally{$('saveEntry').disabled=false;}
};
$('removeEntry').onclick=async()=>{
 if(!editing||!confirm('Permanently delete this journal entry?'))return;
 const page=pages.find(p=>p.id===editing.id),entries=page.entries.filter((_,i)=>i!==editing.index);
 $('removeEntry').disabled=true;
 try{if(entries.length){const r=await request({action:'save',id:page.id,entries,updated_at:page.updated_at});putPage(r.page);}else{await request({action:'delete',id:page.id});pages=pages.filter(p=>p.id!==page.id);sourceFiles.delete(page.id);}
 closeEditor();renderArchive();notice('Entry deleted.');}catch(err){notice(err.message,true);}finally{$('removeEntry').disabled=false;}
};
$('export').onclick=()=>{
 const url=URL.createObjectURL(new Blob([markdown(pages)],{type:'text/markdown;charset=utf-8'})),a=el('a');a.href=url;a.download='journal.md';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
};
window.addEventListener('beforeunload',e=>{if(busy()){e.preventDefault();e.returnValue='';}});

async function acquireWake(){if(running&&document.visibilityState==='visible'&&navigator.wakeLock){try{const lock=await navigator.wakeLock.request('screen');if(!running){await lock.release();return;}wakeLock=lock;lock.addEventListener('release',()=>{if(wakeLock===lock)wakeLock=null;});}catch{}}}
document.addEventListener('visibilitychange',()=>{if(!wakeLock)acquireWake();});


