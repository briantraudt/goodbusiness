import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('Workout uses the accessible black and red palette for screens, controls, charts and standalone chrome',()=>{
  const html=readFileSync(new URL('../public/workout/index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('../public/workout/workout.css',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/workout/workout.js',import.meta.url),'utf8');
  const manifest=JSON.parse(readFileSync(new URL('../public/static/workout/manifest.webmanifest',import.meta.url),'utf8'));
  const colors=Object.fromEntries([...css.matchAll(/--([\w-]+):(#[0-9a-f]{6})\b/gi)].map(x=>[x[1],x[2]]));
  assert.equal(colors.paper,'#101010');
  const brand=readFileSync(new URL('../public/brand-accent.css',import.meta.url),'utf8');
  const brandAccent=brand.match(/--gb-accent:\s*(#[0-9a-f]{6})/i)?.[1];
  assert.equal(brandAccent,'#e50026');
  for(const key of ['accent','accent-hover','focus','complete-border','stop','stop-hover']){
    assert.ok(css.includes('--'+key+':var(--gb-accent)'),key);
    colors[key]=brandAccent;
  }
  colors['on-accent']=brand.match(/--gb-on-accent:\s*(#[0-9a-f]{6})/i)?.[1];
  assert.doesNotMatch(css,/#(?:be2034|d12431|ef4650|f34141)\b/i);
  assert.doesNotMatch(html,/workout-brand-crimson/);
  assert.doesNotMatch(css,/filter:url\(#workout-brand-crimson\)/);
  assert.equal(manifest.theme_color,colors.paper);
  assert.equal(manifest.background_color,colors.paper);
  assert.match(html,/name="theme-color" content="#101010"/);
  assert.match(html,/name="color-scheme" content="dark"/);
  assert.match(css,/color-scheme:dark/);
  assert.doesNotMatch(css,/--green|--white|#286247|#7ca78c|background:\s*(?:white|#fff\b)/i);
  assert.match(css,/\.primary\{[^}]*background:var\(--accent\);color:var\(--on-accent\)/);
  assert.match(css,/\.set-toggle\[aria-pressed=true\]\{background:var\(--accent\);color:var\(--on-accent\)/);
  assert.match(js,/stroke:'var\(--accent\)'/);
  assert.match(js,/fill:'var\(--muted\)'/);
  function luminance(hex){
    const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
    return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  }
  for(const [a,b] of [['ink','surface'],['muted','field'],['accent','on-accent'],['accent-hover','on-accent'],['accent-text','soft'],['accent-text','surface'],['accent-text','paper'],['error','surface'],['on-accent','stop']]){
    const [lo,hi]=[luminance(colors[a]),luminance(colors[b])].sort((a,b)=>a-b);
    assert.ok((hi+.05)/(lo+.05)>=4.5,a+' / '+b+' text contrast');
  }
});
