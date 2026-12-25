import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
test("AI Catalog and ARD paths contain identical discoverable artifacts", () => {
  const catalog = JSON.parse(read("public/static/.well-known/ai-catalog.json"));
  assert.deepEqual(catalog, JSON.parse(read("public/static/.well-known/ard.json")));
  assert.equal(catalog.specVersion, "1.0");
  assert.equal(catalog.host.identifier, "https://www.goodbusinesshq.com/");
  assert.equal(catalog.entries.length, 1);
  const [entry] = catalog.entries;
  assert.equal(entry.url, "https://www.goodbusinesshq.com/agent-data/openapi.json");
  assert.match(entry.identifier, /^urn:air:www\.goodbusinesshq\.com:/);
  assert.ok(entry.representativeQueries.length >= 2 && entry.representativeQueries.length <= 5);
  const api = JSON.parse(read("public/static/agent-data/openapi.json"));
  assert.equal(api.info.version, entry.version);
  assert.deepEqual(Object.keys(api.paths).sort(), ["/agent-data/catalog.json", "/api/agent-data"]);
  for (const path of Object.values(api.paths)) assert.deepEqual(Object.keys(path), ["get"]);
  assert.match(entry.description, /historical and not representative/);
});
test("well-known resources are linked and served as catalog JSON", () => {
  for (const page of ["public/index.html","public/agent-data/index.html"]) assert.match(read(page), /rel="ai-catalog"/);
  assert.match(read("public/static/robots.txt"), /Agentmap: https:\/\/www\.goodbusinesshq\.com\/\.well-known\/ai-catalog\.json/);
  const config = JSON.parse(read("vercel.json"));
  for (const filename of ["ai-catalog.json","ard.json"]) {
    const route = config.headers.find(h => h.source === "/.well-known/" + filename);
    assert.ok(route);
    assert.ok(route.headers.some(h => h.key === "Content-Type" && h.value === "application/ai-catalog+json"));
  }
});

test("dataset-specific discovery exposes the exact historical sample and honest API scope", async () => {
  const path = "/agent-data/chicago-food-inspections/";
  const canonical = "https://www.goodbusinesshq.com" + path;
  const sampleUrl = canonical + "sample.json";
  const html = read("public" + path + "index.html");
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'));
  assert.match(html, /name="robots" content="index,follow"/);
  assert.match(html, /rel="stylesheet" href="\/mobile\.css"/);
  assert.match(html, /Historical|historical/);
  const jsonld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  const dataset = jsonld["@graph"].find(e => e["@type"] === "Dataset");
  assert.equal(dataset.url, canonical);
  assert.equal(dataset.identifier, "chicago-food-inspections");
  assert.equal(dataset.distribution[0].contentUrl, sampleUrl);
  assert.match(dataset.description, /not complete, current or representative/);
  const catalog = JSON.parse(read("public/static/agent-data/catalog.json"));
  const entry = catalog.datasets.find(e => e.id === "chicago-food-inspections");
  assert.equal(entry.documentation_url, canonical);
  assert.equal(entry.sample_download_url, sampleUrl);
  const {getInspectionSnapshot} = await import("../lib/agent-data-preview.js");
  const fixture = JSON.parse(read("public/static" + path + "sample.json"));
  assert.deepEqual(fixture, getInspectionSnapshot({limit:5}));
  assert.equal(fixture.data_mode, "snapshot");
  assert.deepEqual(new Set(entry.fields.map(f => f.name)), new Set(Object.keys(fixture.records[0])));
  assert.ok(read("public/static/sitemap.xml").includes(canonical));
  assert.ok(read("public/static/llms.txt").includes(sampleUrl));
  assert.ok(read("vite.config.js").includes(path.slice(1) + "index.html"));
  const catalogHTML = read("public/agent-data/index.html");
  assert.ok(catalogHTML.includes(path));
  const catalogGraph = JSON.parse(catalogHTML.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(catalogGraph["@graph"].find(e => e["@type"] === "DataCatalog").dataset[0]["@id"], dataset["@id"]);
  for (const p of ["public/agent-data/index.html","public/industries/public-health-safety/index.html"]) assert.ok(read(p).includes(path));
  const api = JSON.parse(read("public/static/agent-data/openapi.json"));
  assert.equal(api.externalDocs.url, canonical);
  assert.equal(api.paths["/api/agent-data"].get.responses["200"].content["application/json"].examples.historicalSnapshot.externalValue, sampleUrl);
});

test("AI search crawlers are explicitly eligible without opening private API routes", () => {
  const robots = read("public/static/robots.txt");
  for (const crawler of ["OAI-SearchBot","Claude-SearchBot","PerplexityBot","Bingbot"]) assert.ok(robots.includes("User-agent: " + crawler));
  const groups = robots.split(/\n\n+/).filter(g => g.includes("User-agent:"));
  for (const group of groups) {
    assert.match(group, /Disallow: \/api\//);
    assert.match(group, /Allow: \/api\/agent-data/);
  }
});
