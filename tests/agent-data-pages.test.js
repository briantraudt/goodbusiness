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

test("the decorative desktop data motion is noninteractive, finite, and respects reduced motion", () => {
  const css = read("public/home/agent-data.css");
  assert.match(home, /class="data-motion" aria-hidden="true"/);
  assert.equal((home.match(/class="data-point(?: data-point--accent)?"/g) || []).length, 36);
  assert.match(css, /\.data-motion \{ display: none; \}/);
  assert.match(css, /@media \(min-width: 1200px\) and \(min-height: 640px\)/);
  assert.match(css, /pointer-events: none/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.data-point \{ animation: none; \}/);
});
