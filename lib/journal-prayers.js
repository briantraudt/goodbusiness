// Shared prayer tracker helpers. Never infer a verdict from a transcript.
export function counts(items){
 return items.reduce((s,p)=>{s.total++;if(p.verdict==='yes')s.yes++;else if(p.verdict==='no')s.no++;else s.unmarked++;return s;},{total:0,yes:0,no:0,unmarked:0});
}
export function filterPrayers(items,{query='',status='all',year='all'}={}){
 const needle=query.trim().toLowerCase();
 return items.filter(p=>(status==='all'||(status==='unmarked'?!p.verdict:p.verdict===status))&&(year==='all'||(year==='undated'?!p.prayed_on:p.prayed_on?.startsWith(year+'-')))&&(!needle||[p.prayer_text,p.context,p.answer_note,p.prayed_on].some(v=>String(v||'').toLowerCase().includes(needle))));
}
export function csvPrayers(items){
 const quote=v=>{let s=String(v??'');if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return ['Date,Prayer,Happened,Notes',...items.map(p=>[p.prayed_on,p.prayer_text,p.verdict==='yes'?'Yes':p.verdict==='no'?'No':'Not marked',p.answer_note].map(quote).join(','))].join('\r\n')+'\r\n';
}
export function validateImport(result,entries){
 if(!result||!Array.isArray(result.requests)||result.requests.length>100)throw Error('Invalid prayer scan. Please retry.');
 const seen=new Map();
 return result.requests.map(p=>{
  if(!Number.isInteger(p?.entry_index)||p.entry_index<0||p.entry_index>=entries.length||typeof p.prayer_text!=='string'||!p.prayer_text.trim()||p.prayer_text.length>5000)throw Error('Invalid prayer scan. Please retry.');
  const idx=p.entry_index,request_index=seen.get(idx)||0;seen.set(idx,request_index+1);
  return {entry_index:idx,request_index,prayer_text:p.prayer_text.trim(),context:typeof p.context==='string'?p.context.slice(0,1500):''};
 });
}
