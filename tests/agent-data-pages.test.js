import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const home = read("public/index.html");
const sitemap = read("public/static/sitemap.xml");
const config = read("vite.config.js");
const paths = [...home.matchAll(/href="(\/industries\/[a-z-]+\/)"/g)].map(([, path]) => path);

test("Agent Data homepage lists six distinct industry links, without freight", () => {
  assert.match(home, /id="focus-title">Agent Data/);
  assert.equal(paths.length, 6);
  assert.equal(new Set(paths).size, 6);
  assert.doesNotMatch(home, /freight|logistics/i);
});

test("every industry page has its own canonical, request link, and build and sitemap entry", () => {
  for (const path of paths) {
    const page = read("public" + path + "index.html");
    const slug = path.split("/")[2];
    const url = "https://www.goodbusinesshq.com" + path;
    assert.ok(page.includes('rel="canonical" href="' + url + '"'), path);
    assert.ok(page.includes('href="/contact/?industry=' + slug + '"'), path);
    assert.ok(page.includes('href="/#focus-title"'), path);
    assert.ok(page.includes('class="dataset"'), path);
    assert.ok(config.includes('"' + path.slice(1) + 'index.html"'), path);
    assert.ok(sitemap.includes("<loc>" + url + "</loc>"), path);
    assert.ok(read("public/app.js").includes("['" + slug + "',"), path);
    assert.doesNotMatch(page, /<img\b/i, path);
  }
});

test("the desktop API console loads the real catalog and queries a labeled snapshot on demand", () => {
  const css = read("public/home/agent-data.css");
  const js = read("public/home/agent-console.js");
  assert.match(home, /class="agent-console" aria-labelledby="agent-console-title" hidden/);
  assert.match(home, /href="\/agent-data\/catalog.json"/);
  assert.match(home, /<button class="console-run" type="button" disabled>/);
  assert.match(css, /@media \(min-width: 1280px\) and \(min-height: 700px\)/);
  assert.ok(css.includes(".agent-console, .agent-console[hidden] { display: none; }"));
  assert.match(css, /prefers-reduced-motion: reduce.*animation: none/);
  assert.ok(js.includes("const catalogURL = '/agent-data/catalog.json'"));
  assert.ok(js.includes("const dataURL = '/api/agent-data?dataset=chicago-food-inspections&limit=1&mode=snapshot'"));
  assert.ok(js.includes("' · Snapshot'"));
  assert.ok(js.includes("inspection_id: record.inspection_id"));
  assert.ok(js.includes("retrieved_at: payload.retrieved_at"));
  assert.ok(js.includes("query('catalog');"));
  assert.ok(js.includes("run.addEventListener('click', () => query(mode === 'catalog' ? 'data' : 'catalog'))"));
  assert.doesNotMatch(home, /class="data-motion"/);
});

test("developer quickstart exposes a copyable real snapshot request and explicit retry instructions", () => {
  const doc = read("public/agent-data/index.html");
  const tools = read("public/agent-data/developer-tools.js");
  const llms = read("public/static/llms.txt");
  assert.ok(doc.includes("curl 'https://www.goodbusinesshq.com/api/agent-data?dataset=chicago-food-inspections&amp;limit=5&amp;mode=snapshot'"));
  assert.ok(doc.includes('id="copy-request"'));
  assert.ok(doc.includes('id="copy-status" role="status"'));
  assert.ok(tools.includes('navigator.clipboard.writeText(request.textContent.trim())'));
  assert.match(doc, /Retry-After/);
  assert.match(llms, /snapshot_url/);
});
