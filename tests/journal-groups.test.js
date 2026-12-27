import test from 'node:test';
import assert from 'node:assert/strict';
import {groupByMonth} from '../lib/journal-groups.js';
import {JOURNAL_THEMES,THANKFUL_THEMES,classifyJournalTheme,countThemes} from '../lib/journal-themes.js';
test('month grouping preserves every item, chronological months and undated entries',()=>{
 const rows=[{id:1,date:'2026-01-01'},{id:2,date:'2026-01-28'},{id:3,date:'2026-02-01'},{id:4,date:'2026-12-31'},{id:5,date:'2027-01-01'},{id:6,date:null}];
 const groups=groupByMonth(rows,x=>x.date);
 assert.deepEqual(groups.map(g=>g.label),['January 2026','February 2026','December 2026','January 2027','Undated']);
 assert.deepEqual(groups.flatMap(g=>g.rows).map(x=>x.id),rows.map(x=>x.id));
});
test('every item has a primary theme, including incomplete text',()=>{
 const cases=[['Thankful for my paycheck.','provision'],['Thankful for peaceful mornings.','peace'],['Thankful God is in control.','faith'],['Thankful for time with a friend.','relationships'],['Thankful for my job.','work'],['Thankful for health and sobriety.','wellness'],['Thankful for mentoring others.','service'],['Thankful for the rain.','everyday'],['Thankful for life changing experiences.','growth'],['Thankful for blessings.','blessings'],['[illegible]','unclear']];
 const rows=cases.map(([text,expected])=>({theme:classifyJournalTheme(text,{gratitude:true}),expected}));
 assert.deepEqual(rows.map(x=>x.theme),rows.map(x=>x.expected));
 assert.equal(countThemes(rows,THANKFUL_THEMES,x=>x.theme).reduce((n,entry)=>n+entry[1],0),rows.length);
 assert.equal(countThemes([{theme:classifyJournalTheme('1/1\n[illegible]')}],JOURNAL_THEMES,x=>x.theme)[0][0],'unclear');
});
test('theme totals cover uncategorized items without inventing missing meaning',()=>{
 const labels={faith:'Faith',work:'Work',unclear:'Unclear'};
 const rows=[{theme:'faith'},{theme:'work'},{theme:null},{theme:'faith'}];
 const counts=countThemes(rows,labels,x=>x.theme||'unclear');
 assert.deepEqual(counts,[['faith',2],['work',1],['unclear',1]]);
 assert.equal(counts.reduce((n,p)=>n+p[1],0),4);
});
