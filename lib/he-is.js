export function studySummary(entries,year=2026){
 const inYear=entries.filter(row=>row.entry_date.startsWith(year+'-'));
 const total=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000;
 return {days:new Set(inYear.map(row=>row.entry_date)).size,total,observations:inYear.reduce((n,row)=>n+row.observations.length,0)};
}
export function filterStudy(entries,{section='all',month='all',query=''}={}){
 const search=query.trim().toLowerCase();
 return entries.filter(row=>(section==='all'||section===row.section)&&(month==='all'||row.entry_date.startsWith(month+'-'))&&(!search||[row.entry_date,row.section,row.scripture,...row.observations].some(value=>value.toLowerCase().includes(search))));
}
