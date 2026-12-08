import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeHtml } from "../src/normalize.js";

const page = (body, head = "") =>
  `<!DOCTYPE html><html><head><title>Bài mẫu</title>${head}</head><body>${body}</body></html>`;

test("keeps only <main> content and drops header, nav and footer of the source page", () => {
  const html = page(`
    <header class="doc-head"><h1>Banner</h1></header>
    <div class="layout"><nav class="toc"><a href="#a">A</a></nav>
    <main><section class="card" id="a"><h2>Mục A</h2><p>Nội dung</p></section></main></div>
    <footer>Chân trang</footer>`);
  const { html: out, title } = normalizeHtml(html);

  assert.equal(title, "Bài mẫu");
  assert.match(out, /Mục A/);
  assert.doesNotMatch(out, /Banner|Chân trang|class="toc"/);
});

test("falls back to <body> when the page has no <main>", () => {
  const { html } = normalizeHtml(page("<h2>Chỉ có body</h2><p>x</p>"));
  assert.match(html, /Chỉ có body/);
});

test("title falls back to the first <h1> when <title> is missing", () => {
  const { title } = normalizeHtml("<html><body><main><h1>Từ h1</h1></main></body></html>");
  assert.equal(title, "Từ h1");
});

test("removes style, script, stylesheet links and inline event handlers", () => {
  const html = page(
    `<main><p onclick="evil()">x</p><script>alert(1)</script><style>p{}</style><a href="javascript:evil()">bad</a></main>`,
    `<link rel="stylesheet" href="x.css"><style>body{}</style>`
  );
  const { html: out } = normalizeHtml(html);

  assert.doesNotMatch(out, /<script|<style|onclick|javascript:|stylesheet/);
  assert.match(out, /bad/);
});

test("renames section.card to section.block (card is a thumbnail in the site CSS)", () => {
  const { html } = normalizeHtml(page(`<main><section class="card" id="s1"><h2>A</h2></section></main>`));
  assert.match(html, /<section class="block" id="s1">/);
});

test("keeps allow-listed classes and drops unknown ones", () => {
  const { html } = normalizeHtml(
    page(`<main><div class="note critical weird-class">N</div><span class="badge ok">B</span></main>`)
  );
  assert.match(html, /class="note critical"/);
  assert.match(html, /class="badge ok"/);
  assert.doesNotMatch(html, /weird-class/);
});

test("drops class attribute entirely when no class survives", () => {
  const { html } = normalizeHtml(page(`<main><p class="unknown-only">x</p></main>`));
  assert.match(html, /<p>x<\/p>/);
});

test("keeps only safe presentation values in style attributes", () => {
  const { html } = normalizeHtml(
    page(
      `<main><i style="width:95%"></i><i style="background:var(--primary-light)"></i>` +
        `<i style="background:url(http://x/y.png)"></i><i style="position:fixed;width:40%"></i></main>`
    )
  );
  assert.match(html, /<i style="width:95%"><\/i>/);
  assert.match(html, /style="background:var\(--primary-light\)"/);
  assert.doesNotMatch(html, /url\(|position/);
  assert.match(html, /<i style="width:40%"><\/i>/);
});

test("assigns ids to h2/h3 headings that lack one, keeps existing ids, avoids duplicates", () => {
  const { html, headings } = normalizeHtml(
    page(`<main><h2 id="keep">Giữ nguyên</h2><h3>Quản lý ngữ cảnh</h3><h3>Quản lý ngữ cảnh</h3></main>`)
  );

  assert.deepEqual(
    headings.map((h) => [h.level, h.id, h.text]),
    [
      [2, "keep", "Giữ nguyên"],
      [3, "quan-ly-ngu-canh", "Quản lý ngữ cảnh"],
      [3, "quan-ly-ngu-canh-2", "Quản lý ngữ cảnh"],
    ]
  );
  assert.match(html, /<h3 id="quan-ly-ngu-canh-2">/);
});

test("heading text keeps the numbering span so the TOC reads like the source", () => {
  const { headings } = normalizeHtml(
    page(`<main><section class="card"><h2><span class="no">III.</span>Lớp 1: Hướng dẫn</h2></section></main>`)
  );
  assert.equal(headings[0].text, "III. Lớp 1: Hướng dẫn");
});

test("heading text separates an inline span (e.g. English subtitle) from the preceding text", () => {
  const { headings } = normalizeHtml(
    page(`<main><h3>1.1 Ai cũng có thể ship<span class="en">Everyone ships</span></h3></main>`)
  );
  assert.equal(headings[0].text, "1.1 Ai cũng có thể ship Everyone ships");
  assert.equal(headings[0].id, "1-1-ai-cung-co-the-ship-everyone-ships");
});

test("warns about elements that depend on scripts or external content", () => {
  const { warnings } = normalizeHtml(page(`<main><canvas></canvas><iframe src="x"></iframe></main>`));
  assert.ok(warnings.some((w) => /canvas/.test(w)));
  assert.ok(warnings.some((w) => /iframe/.test(w)));
});

test("does not warn for a plain page", () => {
  const { warnings } = normalizeHtml(page(`<main><p>Ổn</p></main>`));
  assert.deepEqual(warnings, []);
});
