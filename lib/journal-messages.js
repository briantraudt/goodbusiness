export const MESSAGE_THEMES=Object.freeze({
 trust:'Trust, surrender & guidance',
 mission:'Calling, leadership & witnessing',
 peace:'Peace, rest & reassurance',
 growth:'Personal growth & perseverance',
 relationships:'Love & relationships'
});
export const validTheme=theme=>typeof theme==='string'&&Object.hasOwn(MESSAGE_THEMES,theme);
export function themeCounts(items){
 const totals=Object.fromEntries(Object.keys(MESSAGE_THEMES).map(k=>[k,0]));
 for(const m of items)if(validTheme(m.theme))totals[m.theme]++;
 return Object.entries(totals).sort((a,b)=>b[1]-a[1]);
}
// Extract exact contiguous excerpts, never model-written spiritual messages.
export function validateMessageImport(result,entries){
 if(!Array.isArray(result?.messages)||result.messages.length>30)throw Error('Invalid message scan.');
 const seen=new Set();
 return result.messages.map(m=>{
  const idx=m?.entry_index,raw=entries[idx]?.text;
  if(!Number.isInteger(idx)||idx<0||idx>=entries.length||seen.has(idx)||typeof raw!=='string'||typeof m.message_text!=='string'||!m.message_text.trim()||!raw.includes(m.message_text))throw Error('Message must match the original transcription.');
  if(!validTheme(m.theme))throw Error('Invalid message theme.');
  seen.add(idx);
  const message_text=m.message_text.trim();
  return {entry_index:idx,message_text,theme:m.theme,review_note:typeof m.review_note==='string'?m.review_note.slice(0,1500):''};
 });
}
export const sortMessages=items=>[...items].sort((a,b)=>(a.message_date||'9999-99-99').localeCompare(b.message_date||'9999-99-99')||a.source_filename.localeCompare(b.source_filename)||a.entry_index-b.entry_index||a.id.localeCompare(b.id));
