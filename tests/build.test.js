import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { buildSite } from "../src/build.js";

function makeTree(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mywiki-build-"));
  for (const [rel, text] of Object.entries(files)) {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text, "utf8");
  }
  return root;
}

const files = {
  "ai/_index.yml": "title: AI Engineering\nicon: 🤖\n",
  "ai/single.html":
    "<html><head><title>Bài lẻ</title><style>p{color:red}</style></head><body><main><h2>Mục một</h2><p>Nội dung</p></main></body></html>",
  "ai/course/_index.yml": "title: Giáo trình\n",
  "ai/course/01-mot.md": "---\ntitle: Bài một\nadded: 2026-12-01\n---\n## Phần A\n\nXem [bài hai](./02-hai.md) và [hỏng](./nope.md).",
  "ai/course/02-hai.md": "---\ntitle: Bài hai\nadded: 2026-12-02\n---\n## Phần B\n\n```js\nconst a = 1;\n```",
  "db/note.md": "# Ghi chú DB\n\nĐoạn mở đầu.",
};

function build() {
  const content = makeTree(files);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "mywiki-dist-"));
  const result = buildSite({ contentDir: content, outDir: out });
  const read = (rel) => fs.readFileSync(path.join(out, rel), "utf8");
  return { out, read, result, exists: (rel) => fs.existsSync(path.join(out, rel)) };
}

test("writes the four page types at the expected paths", () => {
  const { exists } = build();
  for (const rel of [
    "index.html",
    "ai/index.html",
    "ai/single.html",
    "ai/course/index.html",
    "ai/course/mot.html",
    "ai/course/hai.html",
    "db/note.html",
  ]) {
    assert.ok(exists(rel), `${rel} should exist`);
  }
});

test("copies shared assets and pages reference them with relative paths", () => {
  const { exists, read } = build();
  assert.ok(exists("assets/styles.css"));
  assert.ok(exists("assets/app.js"));
  assert.match(read("index.html"), /href="assets\/styles\.css"/);
  assert.match(read("ai/course/mot.html"), /href="\.\.\/\.\.\/assets\/styles\.css"/);
});

test("home page lists topics and the latest articles as cards", () => {
  const { read } = build();
  const home = read("index.html");
  assert.match(home, /AI Engineering/);
  assert.match(home, /href="ai\/course\/index\.html"/);
  assert.match(home, /Giáo trình/);
});

test("topic page shows article cards and a course badge", () => {
  const { read } = build();
  const page = read("ai/index.html");
  assert.match(page, /Bài lẻ/);
  assert.match(page, /badge--course/);
});

test("course overview lists lessons in order", () => {
  const { read } = build();
  const page = read("ai/course/index.html");
  assert.ok(page.indexOf("Bài một") < page.indexOf("Bài hai"));
});

test("lesson page has prev/next, a TOC, rewritten internal links and highlighted code", () => {
  const { read } = build();
  const first = read("ai/course/mot.html");
  assert.match(first, /href="hai\.html"/);
  assert.match(first, /class="toc"/);
  assert.match(first, /href="#phan-a"/);
  assert.doesNotMatch(first, /pager__link--prev/);

  const second = read("ai/course/hai.html");
  assert.match(second, /pager__link"[^>]*href="mot\.html"|href="mot\.html"[^>]*pager__link/);
  assert.match(second, /hljs-keyword/);
});

test("html articles are normalized: source <style> is gone, content is kept", () => {
  const { read } = build();
  const page = read("ai/single.html");
  assert.match(page, /Nội dung/);
  assert.doesNotMatch(page, /color:red/);
});

test("reports broken internal links as warnings with the source file", () => {
  const { result } = build();
  assert.ok(result.warnings.some((w) => /nope\.md/.test(w) && /01-mot\.md/.test(w)));
});

test("sidebar marks the current page and links back to the parent", () => {
  const { read } = build();
  const lesson = read("ai/course/hai.html");
  assert.match(lesson, /aria-current="page"[^>]*>(?:<[^>]+>)*[^<]*Bài hai|Bài hai[^]*aria-current="page"|aria-current="page"/);
  assert.match(lesson, /href="index\.html"/);
  assert.match(lesson, /href="\.\.\/\.\.\/index\.html"/);
});

test("left menu uses the short title while cards keep the full title", () => {
  const content = makeTree({
    "t/long.md": "---\ntitle: Tên rất dài — phụ đề dài dòng\n---\ntext",
    "t/other.md": "---\ntitle: Bài khác\n---\ntext",
  });
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "mywiki-dist-"));
  buildSite({ contentDir: content, outDir: out });

  const detail = fs.readFileSync(path.join(out, "t/other.html"), "utf8");
  assert.match(detail, /<\/span>Tên rất dài<\/a>/);
  assert.doesNotMatch(detail, /phụ đề dài dòng/);

  const topicPage = fs.readFileSync(path.join(out, "t/index.html"), "utf8");
  assert.match(topicPage, /Tên rất dài — phụ đề dài dòng/);
});

test("writes the search index with one document per article and lesson", () => {
  const { exists, read } = build();
  assert.ok(exists("assets/minisearch.js"));
  assert.ok(exists("assets/search.js"));
  assert.ok(exists("assets/search-index.js"));

  const sandbox = { window: {} };
  vm.runInNewContext(read("assets/search-index.js"), sandbox);
  const docs = JSON.parse(JSON.stringify(sandbox.window.MYWIKI_SEARCH_DOCS));

  assert.equal(docs.length, 4);
  const lesson = docs.find((d) => d.title === "Bài một");
  assert.equal(lesson.url, "ai/course/mot.html");
  assert.equal(lesson.section, "AI Engineering › Giáo trình");
  assert.match(lesson.text, /Phần A/);

  const single = docs.find((d) => d.title === "Bài lẻ");
  assert.match(single.text, /Nội dung/);
  assert.doesNotMatch(single.text, /color:red/);
});

test("every page loads the search scripts in order and knows its path back to the root", () => {
  const { read } = build();
  const home = read("index.html");
  assert.match(home, /data-root=""/);
  assert.match(home, /src="assets\/search\.js"/);

  const lesson = read("ai/course/mot.html");
  assert.match(lesson, /data-root="\.\.\/\.\.\/"/);
  const order = ["minisearch.js", "search-index.js", "search.js", "app.js"].map((name) => lesson.indexOf(`assets/${name}`));
  assert.ok(order.every((at) => at > 0));
  assert.deepEqual([...order], [...order].sort((a, b) => a - b));
  assert.match(lesson, /class="search-results"/);
});

test("escapes titles so markup in metadata cannot break the page", () => {
  const content = makeTree({ "t/x.md": "---\ntitle: A <b>&</b> B\n---\ntext" });
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "mywiki-dist-"));
  buildSite({ contentDir: content, outDir: out });
  const page = fs.readFileSync(path.join(out, "t/x.html"), "utf8");
  assert.match(page, /A &lt;b&gt;&amp;&lt;\/b&gt; B/);
});
