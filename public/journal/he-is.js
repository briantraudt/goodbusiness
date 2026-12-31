import {renderMonthGroups} from '../../lib/journal-groups.js';
import {filterStudy,studySummary} from '../../lib/he-is.js';
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const dateFormat=new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
const monthFormat=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
export function createHeIsTracker({request}){
 let entries=[],section='all';
 const controls=[...document.querySelectorAll('[data-he-is-section]')];
 function render(){
  const stats=studySummary(entries);
  $('he-is-summary').textContent=stats.days+' / '+stats.total+' days · '+stats.observations.toLocaleString('en-US')+' observations'+(stats.days===stats.total?' · Complete':'');
  $('he-is-progress').hidden=false;$('he-is-progress').max=stats.total;$('he-is-progress').value=stats.days;
  const rows=filterStudy(entries,{section,month:$('he-is-month').value,query:$('he-is-search').value});
  $('he-is-result').textContent=rows.length===entries.length?'':rows.length+' matching '+(rows.length===1?'day':'days');
  $('he-is-list').replaceChildren();
  renderMonthGroups($('he-is-list'),rows,row=>row.entry_date,row=>{
   const article=node('article',undefined,'entry he-is-entry'),head=node('div',undefined,'he-is-entry-header');
   head.append(node('h4',dateFormat.format(new Date(row.entry_date+'T00:00:00Z'))),node('span','Who '+(row.section==='The Holy Spirit'?'the Holy Spirit':row.section)+' Is','study-section'));
   const list=node('ul');
   for(const observation of row.observations)list.append(node('li',observation));
   article.append(head,node('p',row.scripture,'he-is-scripture'),list);
   return article;
  });
  if(!rows.length)$('he-is-list').append(node('p',entries.length?'No matching Bible-study entries.':'No Bible-study entries are saved.','empty'));
 }
 function reset(){
  entries=[];section='all';$('he-is-search').value='';$('he-is-month').replaceChildren(new Option('All months','all'));
  controls.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.heIsSection==='all')));
  $('he-is-summary').textContent='2026 Bible study';$('he-is-progress').hidden=true;$('he-is-result').textContent='';
  $('he-is-list').replaceChildren(node('p','Open He Is to load your Bible study.','empty'));
 }
 controls.forEach(b=>b.onclick=()=>{section=b.dataset.heIsSection;controls.forEach(c=>c.setAttribute('aria-pressed',String(c===b)));render();});
 $('he-is-search').oninput=$('he-is-month').onchange=render;
 async function load(){
  const previousMonth=$('he-is-month').value;
  $('he-is-list').replaceChildren(node('p','Loading your Bible study…','empty'));
  try{
   const rows=[];let offset=0;
   do{const response=await request(null,offset);rows.push(...response.entries);offset=response.next;}while(offset!==null);
   entries=rows;
   const months=[...new Set(rows.map(r=>r.entry_date.slice(0,7)))];
   $('he-is-month').replaceChildren(new Option('All months','all'),...months.map(m=>new Option(monthFormat.format(new Date(m+'-01T00:00:00Z')),m)));
   $('he-is-month').value=months.includes(previousMonth)?previousMonth:'all';
   render();
  }catch(error){reset();$('he-is-list').replaceChildren(node('p','Unable to load your Bible study. Select another tab and return to try again.','empty'));throw error;}
 }
 return {load,reset};
}
