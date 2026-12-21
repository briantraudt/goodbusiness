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
