import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { normalizeValue, transformFields } from '../public/industries/record-transform.js';
import { getInspectionSnapshot } from '../lib/agent-data-preview.js';

const slugs = ['government-public-records','energy','construction','commercial-real-estate','public-health-safety','environment'];
const read = slug => readFileSync(new URL('../public/industries/'+slug+'/index.html', import.meta.url),'utf8');
const config = slug => JSON.parse(read(slug).match(/<script type="application\/json" class="transform-data">(.*?)<\/script>/s)[1]);

test('record transforms produce structured types without calling a remote API', () => {
 assert.equal(normalizeValue('11/07/2026','date'),'2026-11-07');
 assert.equal(normalizeValue('Nov 2026','month'),'2026-11');
 assert.equal(normalizeValue('$2,450,000','number'),2450000);
 assert.equal(normalizeValue('8.2 mg/L','number'),8.2);
 assert.equal(normalizeValue('Annual filing','slug'),'annual_filing');
 assert.equal(normalizeValue('00623','string'),'00623');
 assert.equal(normalizeValue('none','number'),null);
});
test('all six pages contain five source fields and a consistent, valid static JSON output', () => {
 for (const slug of slugs) {
   const page=read(slug),{fields,selected}=config(slug);
   assert.equal(fields.length,5,slug);
   assert.ok(selected>=0&&selected<fields.length,slug);
   assert.equal(new Set(fields.map(f=>f[2])).size,5,slug);
   assert.equal((page.match(/data-field="\d+"/g)||[]).length,5,slug);
   assert.equal((page.match(/data-output="\d+"/g)||[]).length,5,slug);
   const decode = s => s.replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
   const staticOutput=Object.fromEntries([...page.matchAll(/<span class="json-key">"([^"]+)"<\/span><span class="json-punct">: <\/span><span class="json-value[^"]*">([^<]*)<\/span>/g)].map(([,k,v])=>[decode(k),JSON.parse(decode(v))]));
   assert.deepEqual(staticOutput,transformFields(fields),slug);
   if(slug!=='public-health-safety'){
    assert.match(page,/Illustrative example/);
    assert.match(page,/Fictional source values/);
    assert.match(page,/not a live dataset or a confirmed API schema/);
   } else assert.match(page,/Historical public sample/);
 }
});
test('historical public-health demo matches the actual documented snapshot fields', () => {
 const {fields}=config('public-health-safety');
 const result=transformFields(fields);
 const actual=getInspectionSnapshot({limit:1}).records[0];
 for(const [key,value] of Object.entries(result)) assert.equal(value,actual[key],key);
 assert.match(read('public-health-safety'),/Not a current or representative record set/);
});
