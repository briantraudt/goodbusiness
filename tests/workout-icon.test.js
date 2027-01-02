import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';

test('Workout has sized Home Screen icons and a scoped standalone app manifest',()=>{
  const html=readFileSync(new URL('../public/workout/index.html',import.meta.url),'utf8');
  const manifest=JSON.parse(readFileSync(new URL('../public/static/workout/manifest.webmanifest',import.meta.url),'utf8'));
  assert.match(html,/rel="apple-touch-icon" sizes="180x180" href="\/workout\/workout-brand-180\.png\?v=mini-dumbbell-v2"/);
  assert.match(html,/rel="manifest" href="\/workout\/manifest\.webmanifest\?v=gb-mini-dumbbell-v2"/);
  assert.match(html,/<h1 class="login-brand"><img src="\/workout\/workout-login-mark\.png\?v=mini-dumbbell-v2" alt="Good Business Workout"[^>]*><\/h1>/);
  assert.doesNotMatch(html,/<h1>Workout<span>/);
  assert.equal(manifest.name,'Workout');
  assert.equal(manifest.short_name,'Workout');
  assert.equal(manifest.start_url,'/workout');
  assert.equal(manifest.scope,'/workout');
  assert.equal(manifest.display,'standalone');
  for(const n of [48,180,192,512]){
    const icon=readFileSync(new URL(`../public/static/workout/workout-brand-${n}.png`,import.meta.url));
    assert.equal(icon.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(icon.readUInt32BE(16),n);
    assert.equal(icon.readUInt32BE(20),n);
  }
  assert.deepEqual(manifest.icons.map(x=>x.sizes),['192x192','512x512']);
  assert.deepEqual(manifest.icons.map(x=>x.src),['/workout/workout-brand-192.png?v=mini-dumbbell-v2','/workout/workout-brand-512.png?v=mini-dumbbell-v2']);
});


test('The sign-in mark has genuine alpha transparency and retains the separate Home Screen icons',()=>{
  const css=readFileSync(new URL('../public/workout/workout.css',import.meta.url),'utf8');
  const logo=readFileSync(new URL('../public/static/workout/workout-login-mark.png',import.meta.url));
  assert.match(css,/#login \.login-brand img\{[^}]*background:transparent/);
  assert.doesNotMatch(css,/#login \.login-brand img\{[^}]*mix-blend-mode/);
  assert.equal(logo.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(logo.readUInt32BE(16),512);
  assert.equal(logo.readUInt32BE(20),512);
  assert.equal(logo[24],8); // 8-bit channels
  assert.equal(logo[25],6); // PNG RGBA
  const chunks=[];
  for(let offset=8;offset<logo.length;){
    const length=logo.readUInt32BE(offset);
    if(logo.toString('ascii',offset+4,offset+8)==='IDAT')chunks.push(logo.subarray(offset+8,offset+8+length));
    offset+=length+12;
  }
  const pixels=inflateSync(Buffer.concat(chunks));
  assert.equal(pixels[4],0); // First scanline's first pixel has zero alpha; no black box.
});


test('Workout separates its transparent header brand and fixed native-style bottom navigation',()=>{
  const html=readFileSync(new URL('../public/workout/index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('../public/workout/workout.css',import.meta.url),'utf8');
  const header=html.match(/<header class="app-header">[\s\S]*?<\/header>/)[0];
  const footer=html.match(/<nav class="app-footer"[^>]*>[\s\S]*?<\/nav>/)[0];
  assert.match(header,/<div class="nav-brand"><img src="\/workout\/workout-login-mark\.png\?v=mini-dumbbell-v2" alt="Good Business"/);
  assert.match(css,/\.nav-brand img\{[^}]*background:transparent/);
  assert.match(css,/\.app-header\{display:grid;grid-template-columns:44px minmax\(0,1fr\) 44px/);
  assert.match(css,/\.nav-brand\{grid-column:2;justify-self:center/);
  assert.match(header,/<div class="nav-brand">[\s\S]*id="accountToggle"/);
  assert.doesNotMatch(header,/id="datebar"/);
  assert.match(html,/<\/header>\s*<div id="datebar" class="datebar">[\s\S]*id="prev"[\s\S]*id="date" type="date"[\s\S]*id="next"/);
  assert.equal([...html.matchAll(/id="datebar"/g)].length,1);
  assert.match(css,/#workspace > \.datebar\{[^}]*max-width:280px[^}]*margin:0 auto 16px/);
  assert.match(css,/#workspace > \.datebar \.date-stepper \.date-text\{font-size:20px;font-weight:750/);
  assert.match(css,/#workoutForm #exerciseList\{gap:0\}/);
  assert.match(css,/#workoutForm \.exercise\.illustrated\{gap:12px\}/);
  assert.match(html,/id="prev"[^>]*>\s*<svg[\s\S]*id="next"[^>]*>\s*<svg/);
  assert.match(css,/#workspace > \.datebar \.date-stepper\{grid-template-columns:36px minmax\(0,max-content\) 36px;width:max-content;[^}]*border:0;background:transparent/);
  assert.match(css,/\.date-stepper #prev,[^{}]*\.date-stepper #next\{[^}]*color:var\(--accent\)/);
  assert.match(css,/\.account-control\{grid-column:3;justify-self:end/);
  assert.doesNotMatch(header,/data-tab=|id="quickWeight"/);
  assert.equal([...footer.matchAll(/class="footer-button"/g)].length,3);
  assert.ok(html.indexOf('<nav class="app-footer"')>html.indexOf('id="view-progress"'));
  assert.match(css,/\.app-footer\{position:fixed;left:0;right:0;bottom:0;[^}]*safe-area-inset-bottom/);
  assert.match(css,/#workspace\{padding-bottom:calc\(84px \+ env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(css,/\.app-footer\{[^}]*backdrop-filter:blur\(16px\)/);
  assert.match(css,/\.app-footer \.footer-button\{[^}]*min-height:64px[^}]*border:0/);
  assert.match(css,/\.app-footer \.footer-button\[aria-selected=true\]\{color:var\(--ink\);font-weight:700\}/);
});

test('Workout presents flat recaps and progress groups with separated, full-width exercise controls',()=>{
  const css=readFileSync(new URL('../public/workout/workout.css',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/workout/workout.js',import.meta.url),'utf8');
  assert.match(css,/\.recap-overview\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(css,/grid-template-areas:"name sets" "detail sets"/);
  assert.match(css,/\.recap-list\{[^}]*border:0;background:transparent/);
  assert.match(css,/\.recap-row\+\.recap-row\{border-top:1px solid var\(--line\)/);
  assert.match(css,/\.exercise,\.finisher\{[^}]*border:0;border-bottom:1px solid var\(--line\)/);
  assert.match(css,/\.stats>div\+div\{border-left:1px solid var\(--line\)/);
  assert.match(css,/\.chart:empty\{display:none\}/);
  assert.match(css,/\.weight-dialog \.number-key\{[^}]*min-height:48px/);
  assert.match(js,/const w=360,h=190/);
});
