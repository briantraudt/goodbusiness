import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const home = read("public/index.html");
const sitemap = read("public/static/sitemap.xml");
const config = read("vite.config.js");
const paths = [...home.matchAll(/class="domain" data-index="\d+" href="(\/industries\/[a-z-]+\/)"/g)].map(([, path]) => path);
const catalog = read("public/agent-data/index.html");

test("homepage identifies public data APIs and exposes six crawlable industry links", () => {
  assert.match(home, /id="headline">Public data APIs <span>for AI agents\./);
  assert.match(home, /id="focus-title">Agent Data/);
  assert.equal(paths.length, 6);
  assert.equal(new Set(paths).size, 6);
  assert.doesNotMatch(home, /freight|logistics/i);
  assert.match(home, /href="\/agent-data\/"/);
  assert.match(home, /href="\/contact\/"/);
});

test("industry tiles progressively enhance to inline details with keyboard semantics", () => {
  for (const path of paths) {
    const slug = path.split("/")[2];
    assert.ok(home.includes('id="industry-' + slug + '" class="industry-panel"'));
    assert.ok(home.includes('class="industry-link" href="' + path + '"'));
  }
  assert.match(home, /setAttribute\('aria-expanded','false'\)/);
  assert.match(home, /setAttribute\('aria-controls',industryPanels\[i\]\.id\)/);
  assert.match(home, /industryPanels\[j\]\.hidden=!on/);
  assert.match(home, /addEventListener\('keydown'/);
  assert.match(home, /id="motionToggle"/);
  assert.match(home, /prefers-reduced-motion/);
});

test("every industry has canonical URL, availability, request link, catalog navigation, sitemap and build entry", () => {
  for (const path of paths) {
    const page = read("public" + path + "index.html");
    const slug = path.split("/")[2];
    const url = "https://www.goodbusinesshq.com" + path;
    assert.ok(page.includes('rel="canonical" href="' + url + '"'), path);
    assert.ok(page.includes('href="/contact/?industry=' + slug + '"'), path);
    assert.ok(page.includes('href="/agent-data/"'), path);
    assert.match(page, /Request availability|External research available|Public API preview available/);
    assert.ok(page.includes('data-transform="' + slug + '"'), path);
    assert.match(page, /Source record/);
    assert.match(page, /Structured JSON/);
    assert.match(page, /Illustrative example|Historical public sample/);
    assert.match(page, /data-run/);
    assert.match(page, /data-copy/);
    assert.match(page, /class="transform-data"/);
    assert.equal((page.match(/>Request data access /g) || []).length, 1, path);
    assert.match(page, /rel="stylesheet" href="\/industries\/editorial.css"/);
    assert.match(page, /src="\/industries\/record-transform.js"/);
    assert.ok(page.includes('class="topics"'), path);
    assert.ok(config.includes('"' + path.slice(1) + 'index.html"'), path);
    assert.ok(sitemap.includes("<loc>" + url + "</loc>"), path);
    assert.ok(read("public/app.js").includes("['" + slug + "',"), path);
  }
});

test("machine-readable sample, catalog and retry instructions are real and clearly labeled", () => {
  const sample = '/api/agent-data?dataset=chicago-food-inspections&amp;limit=5&amp;mode=snapshot';
  assert.ok(home.includes('href="' + sample + '"'));
  assert.match(home, /href="\/agent-data\/catalog.json"/);
  assert.match(home, /Public API preview/);
  assert.match(home, /External research/);
  assert.ok(catalog.includes('https://www.goodbusinesshq.com' + sample));
  assert.match(catalog, /id="copy-sample"/);
  assert.match(catalog, /id="copy-status" role="status"/);
  assert.match(catalog, /navigator.clipboard.writeText\(b.dataset.copy\)/);
  assert.match(catalog, /Retry-After/);
  assert.match(catalog, /snapshot_url/);
  assert.match(catalog, /not current or representative/);
  assert.match(read("public/static/llms.txt"), /snapshot_url/);
});

test("production pages are indexable, canonical, and retain analytics and structured metadata", () => {
  for (const path of ["/", "/agent-data/", "/contact/", ...paths]) {
    const page = read("public" + path + "index.html");
    assert.equal((page.match(/<h1\b/g) || []).length, 1, path);
    assert.match(page, /<title>[^<]+<\/title>/);
    assert.match(page, /name="description"/);
    assert.match(page, /rel="canonical"/);
    assert.match(page, /name="robots" content="index,follow"/);
    assert.doesNotMatch(page, /noindex|Private review/);
    assert.match(page, /application\/ld\+json/);
    assert.match(page, /G-JLEKHH2W9H/);
  }
});

test("contact submits to the existing same-origin API and reports success only after acknowledgment", () => {
  const page = read("public/contact/index.html");
  assert.match(page, /action="\/api\/contact"/);
  for (const field of ["name","company","email","message","website"]) assert.ok(page.includes('name="' + field + '"'));
  assert.match(page, /fetch\('\/api\/contact',\{method:'POST'/);
  assert.match(page, /if\(!response.ok\|\|!result.ok\)throw/);
  assert.match(page, /role="status" aria-live="polite"/);
  assert.doesNotMatch(page, /Open email draft|Private review|liveHost/);
});

test("category previews follow their tile in reading order and show honest availability", () => {
  const nav = home.match(/<nav class="domains"[\s\S]*?<\/nav>/)[0];
  const panels = [...nav.matchAll(/<a class="domain" data-index="(\d+)" href="(\/industries\/[a-z-]+\/)"[\s\S]*?<\/a>\s*<section id="industry-([a-z-]+)" class="industry-panel"[^>]* hidden>([\s\S]*?)<\/section>/g)];
  assert.equal(panels.length, 6);
  for (const [, index, path, slug, body] of panels) {
    assert.equal(path, '/industries/' + slug + '/');
    assert.equal((body.match(/<li>/g) || []).length, 3);
    assert.match(body, /Record types to explore/);
    assert.equal((body.match(/class="industry-link"/g) || []).length, 1);
    assert.equal(body.includes('class="industry-sample"'), index === '3');
    assert.match(body, index === '3' ? /Chicago food inspection API preview available/ : index === '0' ? /API not confirmed/ : /Request availability/);
  }
  assert.doesNotMatch(nav, /industry-close|<h3/);
  assert.match(home, /--industry-columns:3/);
  assert.match(home, /--industry-columns:2/);
  assert.match(home, /openRow>=0&&row>openRow/);
  assert.match(home, /e.key==='Escape'/);
});

test("every public marketing page shares the same mobile layout and accessible controls", () => {
  const mobile = read("public/mobile.css");
  for (const path of ["/", "/agent-data/", "/contact/", ...paths]) {
    const page = read("public" + path + "index.html");
    assert.match(page, /<link rel="stylesheet" href="\/mobile\.css">/, path);
    assert.match(page, /content="width=device-width,initial-scale=1,viewport-fit=cover"/, path);
    assert.match(page, /<nav[^>]*aria-label="Main navigation"/, path);
    assert.ok(page.includes("Data catalog"), path);
    assert.ok(page.includes("API docs"), path);
    assert.ok(page.includes("Contact us"), path);
  }
  assert.match(mobile, /@media \(max-width: 760px\)/);
  assert.match(mobile, /@media \(max-width: 550px\)/);
  assert.match(mobile, /\.header nav a:first-child/);
  assert.match(mobile, /min-height: 44px/);
  assert.match(mobile, /\.source-row \{ min-height: 44px; \}/);
  assert.match(mobile, /\.form-grid \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  const contact = read("public/contact/index.html");
  assert.ok(contact.indexOf('class="contact-copy"') < contact.indexOf('class="request-panel"'));
  assert.ok(contact.indexOf('class="request-panel"') < contact.indexOf('class="contact-assistance"'));
});
