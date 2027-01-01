import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';

test('Workout has sized Home Screen icons and a scoped standalone app manifest',()=>{
  const html=readFileSync(new URL('../public/workout/index.html',import.meta.url),'utf8');
  const manifest=JSON.parse(readFileSync(new URL('../public/static/workout/manifest.webmanifest',import.meta.url),'utf8'));
  assert.match(html,/rel="apple-touch-icon" sizes="180x180" href="\/workout\/workout-brand-180\.png\?v=mini-dumbbell"/);
  assert.match(html,/rel="manifest" href="\/workout\/manifest\.webmanifest\?v=gb-mini-dumbbell"/);
  assert.match(html,/<h1 class="login-brand"><img src="\/workout\/workout-login-mark\.png\?v=mini-dumbbell" alt="Good Business Workout"[^>]*><\/h1>/);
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
  assert.deepEqual(manifest.icons.map(x=>x.src),['/workout/workout-brand-192.png?v=mini-dumbbell','/workout/workout-brand-512.png?v=mini-dumbbell']);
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


test('Workout header uses its transparent brand mark and clean text navigation',()=>{
  const html=readFileSync(new URL('../public/workout/index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('../public/workout/workout.css',import.meta.url),'utf8');
  assert.match(html,/<nav class="tabs"[^>]*>\s*<div class="nav-brand"><img src="\/workout\/workout-login-mark\.png\?v=mini-dumbbell" alt="Good Business"/);
  assert.match(css,/\.nav-brand img\{[^}]*background:transparent/);
  assert.match(css,/\.tabs \.nav-tabs button\{[^}]*border:0/);
  assert.match(css,/\.tabs \.nav-tabs button\[aria-selected=true\]\{color:var\(--ink\);font-weight:700\}/);
  assert.doesNotMatch(css,/\.tabs button\[aria-selected=true\]\{[^}]*border-color:var\(--accent\)/);
});
