import test from 'node:test';
import assert from 'node:assert/strict';
import {extractThanks} from '../lib/journal-thanks.js';
import {hasIllegible,splitIllegible} from '../lib/journal-text.js';
import {prayerThemeCounts,validateImport} from '../lib/journal-prayers.js';
test('gratitude clauses preserve exact words, exclude separate prayers, and support wrapped lines',()=>{
 assert.deepEqual(extractThanks('1/1 Rested.\nI am with you.\nThankful for the rain. Pray for peace.'),['Thankful for the rain.']);
 assert.deepEqual(extractThanks('Thankful for a great day at\nwork and [illegible] friends.\nPray for others.'),['Thankful for a great day at\nwork and [illegible] friends.']);
 assert.deepEqual(extractThanks('Thankful for family.\nThankful for friends.\nPray for health.'),['Thankful for family.','Thankful for friends.']);
 assert.deepEqual(extractThanks('Pray that I am thankful.\nYou are blessed.'),[]);
 assert.deepEqual(extractThanks('Thankfully we have help.'),['Thankfully we have help.']);
 assert.deepEqual(extractThanks('Things I have today:\n\nFamily\nHealth\nthankful for all of these things. - Pray for more.'),['Things I have today:\n\nFamily\nHealth\nthankful for all of these things.']);
});
test('uncertain text remains intact and detectable after edits',()=>{
 const s='Grateful for [illegible] and [UNCLEAR].';
 assert.equal(hasIllegible(s),true);
 assert.equal(splitIllegible(s).map(p=>p.text).join(''),s);
 assert.equal(splitIllegible(s).filter(p=>p.illegible).length,2);
 assert.equal(hasIllegible('Grateful for family and friends.'),false);
});
test('prayer theme counts exclude unclassifiable requests and preserve verdicts',()=>{
 const items=[{theme:'work',verdict:'yes'},{theme:'work',verdict:null},{theme:'faith',verdict:'no'},{theme:null,verdict:null}];
 assert.deepEqual(prayerThemeCounts(items).slice(0,2),[['work',2],['faith',1]]);
 assert.equal(items[0].verdict,'yes');
 assert.equal(validateImport({requests:[{entry_index:0,prayer_text:'Pray for peace',context:'',theme:'faith'}]},[{text:'Journal'}])[0].theme,'faith');
 assert.throws(()=>validateImport({requests:[{entry_index:0,prayer_text:'Pray for peace',theme:'wrong'}]},[{text:'Journal'}]));
});
