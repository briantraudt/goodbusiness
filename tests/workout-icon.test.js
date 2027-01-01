import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('Workout has sized Home Screen icons and a scoped standalone app manifest',()=>{
  const html=readFileSync(new URL('../public/workout/index.html',import.meta.url),'utf8');
  const manifest=JSON.parse(readFileSync(new URL('../public/static/workout/manifest.webmanifest',import.meta.url),'utf8'));
  assert.match(html,/rel="apple-touch-icon" sizes="180x180" href="\/workout\/workout-brand-180\.png\?v=d12431"/);
  assert.match(html,/rel="manifest" href="\/workout\/manifest\.webmanifest\?v=gb-d12431"/);
  assert.match(html,/<h1 class="login-brand"><img src="\/workout\/workout-brand-512\.png\?v=d12431" alt="Good Business Workout"[^>]*><\/h1>/);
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
});


test('On the dark sign-in page the logo backing blends into the page, without modifying app icons',()=>{
  const css=readFileSync(new URL('../public/workout/workout.css',import.meta.url),'utf8');
  assert.match(css,/#login \.login-brand img\{[^}]*background:transparent;mix-blend-mode:lighten/);
});
