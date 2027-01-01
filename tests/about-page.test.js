import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("the homepage keeps the core experience and links to About", () => {
  const html = read("public/index.html");
  assert.match(html, /<h1>We Build Things<b>\.<\/b><\/h1>/);
  assert.match(html, /href="\/about\/">About<\/a>/);
  assert.match(html, /href="mailto:brian@goodbusinesshq\.com">Contact/);
  assert.match(html, /Custom apps from \$100/);
  assert.match(html, /id="build-dialog"/);
  assert.match(html, /<h1>We Build Things<b>\.<\/b><\/h1><a class="build-link"[^>]*>Custom apps from \$100[\s\S]*?<\/a><nav aria-label="Portfolio">/);
  const header = html.match(/<header>[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(header, /href="\/about\/"|mailto:/);
  const footer = html.match(/<footer>[\s\S]*?<\/footer>/)[0];
  assert.match(footer, /href="\/about\/">About<\/a>.*href="mailto:brian@goodbusinesshq\.com">Contact<\/a>/);
  assert.doesNotMatch(footer, /Austin, (?:Texas|TX)/);
  const portfolio = html.match(/<nav aria-label="Portfolio">([\s\S]*?)<\/nav>/)[1];
  assert.equal((portfolio.match(/<a /g) || []).length, 11);
  assert.equal((portfolio.match(/<img /g) || []).length, 11);
  assert.match(portfolio, /href="https:\/\/www\.healthinspectionleads\.com\/" aria-label="Health Inspection Leads"/);
  assert.match(portfolio, /href="https:\/\/www\.nda\.company\/" aria-label="NDA\.company"/);
});

test("About is a dedicated, discoverable page with a way back home", () => {
  const html = read("public/about/index.html");
  assert.match(html, /<h1>I’m Brian Traudt/);
  assert.doesNotMatch(html, /follower of Jesus|See what we build/);
  assert.match(html, /class="contact-link" href="mailto:brian@goodbusinesshq\.com"/);
  assert.equal((html.match(/href="mailto:/g) || []).length, 1);
  assert.doesNotMatch(html.match(/<header>[\s\S]*?<\/header>/)[0], /mailto:/);
  assert.match(html, /\.contact-link\{grid-area:contact;justify-self:end;/);
  assert.match(html, /<template id="portrait-slot">[\s\S]*?<img [^>]*alt="Brian Traudt"[\s\S]*?<\/template>/);
  assert.match(html, /href="\/" aria-label="Good Business home"/);
  assert.doesNotMatch(html.match(/<header>[\s\S]*?<\/header>/)[0], /href="\/about\/"|mailto:/);
  assert.doesNotMatch(html, /<footer>\s*Austin, (?:TX|Texas)/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.goodbusinesshq\.com\/about\/"/);
  assert.match(read("vite.config.js"), /about: resolve\(publicRoot, "about\/index\.html"\)/);
  assert.ok(read("public/static/sitemap.xml").includes("https://www.goodbusinesshq.com/about/"));
});

test("the public brand uses the owner-approved red accent", () => {
  for (const path of ["public/index.html", "public/about/index.html", "public/build/build.css", "public/contact/index.html"]) {
    assert.ok(read(path).includes("#f04f53"), path);
  }
  const home = read("public/index.html");
  assert.match(home, /filter:url\(#portfolio-accent\)/);
  assert.match(home, /id="portfolio-accent"/);
  assert.match(read("public/static/brand/gb-favicon.svg"), /<circle[^>]*fill="#f04f53"/);
});
