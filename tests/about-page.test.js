import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("the homepage contains only its hero, custom-app offer and footer navigation", () => {
  const html = read("public/index.html");
  assert.match(html, /<h1>We Build Things<b>\.<\/b><\/h1>/);
  assert.match(html, /href="\/about\/">About<\/a>/);
  assert.match(html, /href="mailto:brian@goodbusinesshq\.com" aria-label="Contact Good Business"/);
  assert.match(html, /Custom apps from \$100/);
  assert.match(html, /id="build-dialog"/);
  assert.match(html, /<h1>We Build Things<b>\.<\/b><\/h1><a class="build-link"[^>]*>Custom apps from \$100[\s\S]*?<\/a><\/main>/);
  const header = html.match(/<header>[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(header, /href="\/(?:portfolio|about)\/"/);
  assert.match(header, /class="contact-icon" href="mailto:brian@goodbusinesshq\.com" aria-label="Contact Good Business"[^>]*><svg/);
  const footer = html.match(/<footer>[\s\S]*?<\/footer>/)[0];
  assert.match(footer, /href="\/about\/">About<\/a>.*href="\/portfolio\/">Portfolio<\/a>/);
  assert.equal((footer.match(/<a /g) || []).length, 2);
  assert.doesNotMatch(footer, /mailto:/);
  assert.doesNotMatch(footer, /Austin, (?:Texas|TX)/);
  const main = html.match(/<main>[\s\S]*?<\/main>/)[0];
  assert.doesNotMatch(main, /<img|<nav|aria-label="Portfolio"/);
});

test("Portfolio is a dedicated minimal page with all eleven existing linked logos", () => {
  const html = read("public/portfolio/index.html");
  assert.match(html, /<h1>Things we've built<b>\.<\/b><\/h1>/);
  assert.match(html, /href="\/" aria-label="Good Business home"/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.goodbusinesshq\.com\/portfolio\/"/);
  assert.match(read("vite.config.js"), /portfolio: resolve\(publicRoot, "portfolio\/index\.html"\)/);
  assert.ok(read("public/static/sitemap.xml").includes("https://www.goodbusinesshq.com/portfolio/"));
  assert.match(html.match(/<header>[\s\S]*?<\/header>/)[0], /class="contact-icon" href="mailto:brian@goodbusinesshq\.com"[^>]*><svg/);
  assert.doesNotMatch(html.match(/<footer>[\s\S]*?<\/footer>/)[0], /mailto:|>Contact</);
  const portfolio = html.match(/<nav aria-label="Portfolio">([\s\S]*?)<\/nav>/)[1];
  assert.equal((portfolio.match(/<a /g) || []).length, 11);
  assert.equal((portfolio.match(/<img /g) || []).length, 11);
  assert.match(portfolio, /href="https:\/\/www\.healthinspectionleads\.com\/" aria-label="Health Inspection Leads"/);
  assert.match(portfolio, /href="https:\/\/www\.nda\.company\/" aria-label="NDA\.company"/);
});

test("About is a dedicated, discoverable page with a way back home", () => {
  const html = read("public/about/index.html");
  assert.match(html, /<h1>I’m <a href="https:\/\/www\.linkedin\.com\/in\/briantraudt\/"[^>]*>Brian<\/a><b>\.<\/b><\/h1>/);
  assert.match(html, /iPhone apps/);
  assert.doesNotMatch(html, /actually what I do for fun|Apple’s App Store/);
  assert.doesNotMatch(html, /follower of Jesus|See what we build/);
  assert.match(html.match(/<header>[\s\S]*?<\/header>/)[0], /class="contact-icon" href="mailto:brian@goodbusinesshq\.com"[^>]*><svg/);
  assert.equal((html.match(/href="mailto:/g) || []).length, 1);
  assert.doesNotMatch(html, /class="contact-link"/);
  assert.match(html, /<template id="portrait-slot">[\s\S]*?<img [^>]*alt="Brian Traudt"[\s\S]*?<\/template>/);
  assert.match(html, /href="\/" aria-label="Good Business home"/);
  assert.doesNotMatch(html.match(/<header>[\s\S]*?<\/header>/)[0], /href="\/about\/"/);
  assert.doesNotMatch(html, /<footer>\s*Austin, (?:TX|Texas)/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.goodbusinesshq\.com\/about\/"/);
  assert.match(read("vite.config.js"), /about: resolve\(publicRoot, "about\/index\.html"\)/);
  assert.ok(read("public/static/sitemap.xml").includes("https://www.goodbusinesshq.com/about/"));
});

test("the public site and intake share the approved Handstacks red", () => {
  assert.match(read("public/brand-accent.css"), /--gb-accent:#e50026\b/);
  for (const path of ["public/index.html", "public/portfolio/index.html", "public/about/index.html", "public/contact/index.html", "public/build/build.css", "public/marketing.css"]) {
    assert.match(read(path), /var\(--gb-accent\)/, path);
    assert.doesNotMatch(read(path), /#(?:be2034|d12431|ef4650|f34141)\b/i, path);
  }
  const portfolio = read("public/portfolio/index.html");
  assert.match(portfolio, /filter:url\(#portfolio-accent\)/);
  assert.match(portfolio, /flood-color:var\(--gb-accent\)/);
  assert.match(read("public/static/brand/gb-favicon.svg"), /<circle[^>]*fill="#e50026"/);
});

test("the first custom-app question uses a responsive single-line heading", () => {
  const html = read("public/index.html");
  const css = read("public/build/build.css");
  assert.match(html, /<div class="step" data-step="0">\s*<h2 tabindex="-1">What do you want to build\?<\/h2>/);
  assert.match(css, /\.step\[data-step="0"\]\{container-type:inline-size\}/);
  assert.match(css, /\.step\[data-step="0"\] h2\{[^}]*font-size:clamp\(18px,8\.1cqi,34px\)[^}]*white-space:nowrap/);
});

test("public links use color-only hover and press; portfolio names sit below icons", () => {
  for (const path of ["public/index.html", "public/about/index.html", "public/portfolio/index.html"]) {
    const html=read(path);
    assert.doesNotMatch(html, /text-decoration:underline/);
    assert.match(html, /:is\(:hover,:active\)\{color:var\(--gb-accent\);text-decoration:none\}/);
  }
  const portfolio=read("public/portfolio/index.html");
  assert.match(portfolio, /nav\[aria-label="Portfolio"\] span\{position:absolute;top:calc/);
  assert.match(portfolio, /@media\(hover:none\),\(pointer:coarse\)/);
  assert.match(portfolio, /position:static;transform:none;opacity:1;white-space:normal/);
});

test("two-tone public links swap the label and accent colors on hover, press and keyboard focus", () => {
  const css=read("public/brand-accent.css");
  assert.ok(css.includes('a[aria-label="Good Business home"]:is(:hover,:active,:focus-visible)'));
  assert.ok(css.includes('a[aria-label="Good Business home"]:is(:hover,:active,:focus-visible)>:is(b,span)'));
  assert.ok(css.includes('a.build-link:is(:hover,:active,:focus-visible)>span'));
  assert.ok(css.includes('.profile-copy h1 a:is(:hover,:active,:focus-visible)+b{color:var(--gb-white)}'));
  for (const page of ["public/index.html","public/about/index.html","public/portfolio/index.html"]) {
    assert.match(read(page), /<header>[\s\S]*?<a[^>]*aria-label="Good Business home">Good Business<b>\.<\/b><\/a>/);
  }
});

test("custom-app intake has three questions and no visible step counter", () => {
  const html=read("public/index.html");
  const js=read("public/build/build.js");
  const css=read("public/build/build.css");
  assert.equal((html.match(/class="step" data-step="/g)||[]).length,3);
  assert.doesNotMatch(html,/step-count|Step [1-3] of 3/);
  assert.doesNotMatch(js,/stepCount|step-count/);
  assert.doesNotMatch(css,/\.step-count/);
  assert.match(js,/steps\[index\]\.querySelector\("h2"\)\.focus/);
});
