import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const home = read("public/index.html");
const sitemap = read("public/static/sitemap.xml");
const config = read("vite.config.js");
const catalog = read("public/agent-data/index.html");
const paths = ["/industries/energy/", "/industries/construction/", "/industries/government-public-records/", "/industries/commercial-real-estate/", "/industries/public-health-safety/", "/industries/environment/"];

test("corporate homepage links to the portfolio containing the dedicated Agent Data product", () => {
  assert.match(home, /<h1>We Build Things/);
  assert.match(home, /href="\/portfolio\/">Portfolio<\/a>/);
  const portfolio = read("public/portfolio/index.html");
  assert.match(portfolio, /<nav aria-label="Portfolio">/);
  assert.match(portfolio, /href="https:\/\/agentdatahq\.com\/" aria-label="Agent Data"/);
  assert.match(home, /class="contact-icon" href="mailto:brian@goodbusinesshq\.com"/);
  assert.match(home, /content="width=device-width,initial-scale=1,viewport-fit=cover"/);
});

test("developer catalog exposes exactly the six approved crawlable industry links", () => {
  const actual = [...catalog.matchAll(/href="(\/industries\/[a-z-]+\/)"/g)].map(([, path]) => path);
  assert.equal(actual.length, paths.length);
  assert.deepEqual([...actual].sort(), [...paths].sort());
  assert.doesNotMatch(catalog, /freight|logistics/i);
  assert.doesNotMatch(catalog, /industry-panel|industry-toggle|aria-expanded|toggleIndustry|placeIndustryPanels/);
  assert.match(catalog, /href="\/contact\/"/);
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
  assert.ok(catalog.includes('href="' + sample + '"'));
  assert.match(catalog, /href="\/agent-data\/catalog.json"/);
  assert.match(catalog, /Public API preview/);
  assert.match(catalog, /External research/);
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

test("legacy pipeline assets preserve the historical inspection request and motion controls", () => {
  const script = read("public/hero-pipeline.js");
  const style = read("public/hero-pipeline.css");
  // Agent Data HQ owns the interactive homepage markup after the domain split.
  // That markup is tested in its own repository; these retained assets are
  // still checked for the snapshot-only call and motion/accessibility contract.
  assert.match(script, /prefers-reduced-motion/);
  assert.match(script, /IntersectionObserver/);
  assert.match(script, /fetch\('\/api\/agent-data\?dataset=chicago-food-inspections&limit=1&mode=snapshot'\)/);
  assert.match(script, /if \(!response.ok\) throw/);
  assert.match(script, /data.data_mode !== 'snapshot'/);
  assert.match(style, /\.data-packet/);
  assert.match(script, /chip.animate/);
  assert.match(script, /carry\(/);
  assert.match(script, /clearFlow/);
});
 
test("legacy developer, contact and industry pages retain shared mobile layout and accessible controls", () => {
  const mobile = read("public/mobile.css");
  for (const path of ["/agent-data/", "/contact/", ...paths]) {
    const page = read("public" + path + "index.html");
    assert.match(page, /<link rel="stylesheet" href="\/mobile\.css">/, path);
    assert.match(page, /content="width=device-width,initial-scale=1,viewport-fit=cover"/, path);
    assert.match(page, /<nav[^>]*aria-label="Main navigation"/, path);
    assert.ok(page.includes("Data catalog"), path);
    assert.ok(page.includes("API docs"), path);
    assert.match(page.match(/<header[^>]*>[\s\S]*?<\/header>/)[0], /class="contact-icon" href="\/contact\/"[^>]*><svg/, path);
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
