import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Good Business utility pages share the same brand accent and grayscale foundations',()=>{
  const brand=read('public/brand-accent.css');
  assert.match(brand,/--gb-black:#101010\b/);
  assert.match(brand,/--gb-white:#fafafa\b/);
  const red=brand.match(/--gb-accent:(#[0-9a-f]{6})/)[1];
  for(const path of ['public/index.html','public/portfolio/index.html','public/about/index.html','public/contact/index.html','public/build/build.css','public/marketing.css','public/workout/workout.css','public/invoice/index.html','public/expensereports/expenses.css','public/journal/journal.css','public/gridbook/index.html','public/humanmark/style.css']){
    const source=read(path);
    assert.match(source,/var\(--gb-accent\)/,path);
    assert.doesNotMatch(source,/#(?:be2034|d12431|ef4650|f34141)\b/i,path);
  }
  const invoice=read('public/invoice/invoice-template.js');
  assert.ok(invoice.includes(red),'invoice output uses the same accent');
  assert.ok(read('lib/invoice-email.js').includes(red),'invoice email uses the same accent');
  const rgb=red.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>String(Number(x.toFixed(3)))).join(' ');
  assert.ok(read('lib/invoice-pdf.js').includes("accent='"+rgb+"'"),'PDF uses the same accent in RGB');
  assert.ok(!invoice.includes('#234735'),'legacy green removed from invoice documents');
  assert.match(read('public/expensereports/expenses.css'),/--action:var\(--gb-accent\)/);
  assert.match(read('public/journal/journal.css'),/--action:var\(--gb-accent\)/);
  assert.match(read('public/gridbook/index.html'),/--fill-yellow:.*--fill-green:.*--fill-blue:.*--fill-red:/);
});
