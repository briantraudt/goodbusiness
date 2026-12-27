// Preserve the existing chronological order within each month; undated entries
// stay together at the end rather than being assigned an invented date.
export function groupByMonth(items,dateOf){
 const groups=new Map();
 for(const item of items){
  const date=dateOf(item);
  const key=typeof date==='string'&&/^\d{4}-(?:0[1-9]|1[0-2])-\d{2}$/.test(date)?date.slice(0,7):'undated';
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(item);
 }
 return [...groups.entries()].sort(([a],[b])=>a==='undated'?1:b==='undated'?-1:a.localeCompare(b)).map(([key,rows])=>({key,label:key==='undated'?'Undated':new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(key+'-01T00:00:00Z')),rows}));
}
export function renderMonthGroups(container,items,dateOf,renderItem){
 const fragment=document.createDocumentFragment();
 for(const {label,rows} of groupByMonth(items,dateOf)){
  const section=document.createElement('section');section.className='month-group';
  const heading=document.createElement('h3');heading.className='month-heading';heading.textContent=label;section.append(heading);
  for(const row of rows)section.append(renderItem(row));
  fragment.append(section);
 }
 container.append(fragment);
}
