import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// The browser script is a plain <script> (no modules, file:// friendly), so it is loaded here
// into a bare VM context exactly like a page would load it, after the MiniSearch UMD build.
function loadSearch() {
  const context = vm.createContext({});
  context.window = context;
  vm.runInContext(fs.readFileSync("node_modules/minisearch/dist/umd/index.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("src/assets/search.js", "utf8"), context);
  return context.MyWikiSearch;
}

const docs = [
  { id: 0, title: "Quản lý ngữ cảnh", description: "Giữ cửa sổ ngữ cảnh gọn", text: "CLAUDE.md và lệnh compact", section: "AI Engineering", url: "a/ngu-canh.html" },
  { id: 1, title: "Harness Engineering", description: "Khung vận hành cho agent", text: "Bài này nói về quản lý rủi ro và ngữ cảnh", section: "AI Engineering", url: "a/harness.html" },
  { id: 2, title: "PostgreSQL", description: "Tối ưu truy vấn", text: "Đọc EXPLAIN ANALYZE để tìm chỗ chậm", section: "Database", url: "d/pg.html" },
];

// Results are built inside the VM realm; copy ids into this realm before deep comparisons.
const ids = (hits) => [...hits.map((hit) => hit.id)];

test("normalize lowercases, strips Vietnamese diacritics and keeps the string length", () => {
  const { normalize } = loadSearch();
  assert.equal(normalize("Quản lý ngữ cảnh"), "quan ly ngu canh");
  assert.equal(normalize("ĐƯỜNG dẫn"), "duong dan");
  assert.equal(normalize("Tiếng Việt").length, "Tiếng Việt".length);
});

test("search finds documents when the query has no diacritics", () => {
  const index = loadSearch().createIndex(docs);
  assert.deepEqual(ids(index.search("ngu canh")).sort(), [0, 1]);
});

test("search ranks a title match above a text-only match", () => {
  const index = loadSearch().createIndex(docs);
  const hits = ids(index.search("quan ly"));
  assert.equal(hits[0], 0);
  assert.ok(hits.includes(1));
});

test("search matches word prefixes while typing", () => {
  const index = loadSearch().createIndex(docs);
  assert.equal(index.search("harn")[0].id, 1);
});

test("search tolerates a small typo", () => {
  const index = loadSearch().createIndex(docs);
  assert.equal(index.search("engeneering")[0].id, 1);
});

test("search requires every term to match", () => {
  const index = loadSearch().createIndex(docs);
  assert.equal(index.search("harness postgresql").length, 0);
});

test("empty, blank or unknown queries return nothing", () => {
  const index = loadSearch().createIndex(docs);
  assert.equal(index.search("").length, 0);
  assert.equal(index.search("   ").length, 0);
  assert.equal(index.search("zzzzqq").length, 0);
});

test("search honours the result limit", () => {
  const index = loadSearch().createIndex(docs);
  assert.equal(index.search("ngu canh", 1).length, 1);
});

test("highlight marks accent-insensitive matches at word starts only", () => {
  const { highlight } = loadSearch();
  assert.equal(highlight("Quản lý", "ly"), "Quản <mark>lý</mark>");
  assert.equal(highlight("quan", "an"), "quan");
  assert.equal(highlight("Harness Engineering", "harn"), "<mark>Harn</mark>ess Engineering");
});

test("excerpt highlights the match using the original accented text", () => {
  const { excerpt } = loadSearch();
  const html = excerpt("Bài này nói về quản lý rủi ro và ngữ cảnh", "quan ly");
  assert.ok(html.includes("<mark>quản lý</mark>"));
});

test("excerpt escapes HTML from the source text", () => {
  const { excerpt } = loadSearch();
  const html = excerpt("a <b>x</b> & quản lý", "quan ly");
  assert.ok(html.includes("&lt;b&gt;"));
  assert.ok(html.includes("&amp;"));
  assert.ok(!html.includes("<b>"));
});

test("excerpt cuts a window around the match and marks both cut ends", () => {
  const { excerpt } = loadSearch();
  const text = "x ".repeat(300) + "quản lý" + " y".repeat(300);
  const html = excerpt(text, "quan ly");
  assert.ok(html.startsWith("…"));
  assert.ok(html.endsWith("…"));
  assert.ok(html.includes("<mark>quản lý</mark>"));
  assert.ok(html.replace(/<[^>]+>/g, "").length < 300);
});

test("excerpt falls back to the start of the text when nothing matches", () => {
  const { excerpt } = loadSearch();
  assert.equal(excerpt("Đoạn văn ngắn", "zzz"), "Đoạn văn ngắn");
});
