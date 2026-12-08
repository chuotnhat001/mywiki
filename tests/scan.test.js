import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scanContent } from "../src/scan.js";

/** Build a throwaway content tree from { "relative/path": "file text" }. */
function makeTree(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mywiki-scan-"));
  for (const [rel, text] of Object.entries(files)) {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text, "utf8");
  }
  return root;
}

const sampleTree = {
  "ai-engineering/_index.yml": "title: AI Engineering\nicon: 🤖\ndescription: Công cụ AI\n",
  "ai-engineering/superpowers.html":
    "<html><head><title>Superpowers</title></head><body><h1>Superpowers</h1><p>Bộ kỹ năng cho agent.</p></body></html>",
  "ai-engineering/superpowers.meta.yml": "icon: ⚡\nadded: 2026-12-01\n",
  "ai-engineering/claude-aio/_index.yml": "title: Claude AIO\nicon: 📘\n",
  "ai-engineering/claude-aio/02-cai-dat.md": "---\ntitle: Cài đặt\nadded: 2026-12-03\n---\nNội dung cài đặt.",
  "ai-engineering/claude-aio/01-gioi-thieu.md": "---\ntitle: Giới thiệu\nadded: 2026-12-05\n---\nNội dung giới thiệu.",
  "database/postgres.md": "# Tối ưu PostgreSQL\n\nĐọc EXPLAIN ANALYZE.",
};

test("builds topics with single articles and courses, ordered by prefix then alphabet", () => {
  const topics = scanContent(makeTree(sampleTree));

  assert.deepEqual(topics.map((t) => t.slug), ["ai-engineering", "database"]);
  const ai = topics[0];
  assert.equal(ai.title, "AI Engineering");
  assert.equal(ai.icon, "🤖");
  assert.deepEqual(ai.articles.map((a) => [a.slug, a.kind]), [
    ["claude-aio", "course"],
    ["superpowers", "single"],
  ]);
});

test("course lessons follow numeric prefix and strip it from the slug", () => {
  const [ai] = scanContent(makeTree(sampleTree));
  const course = ai.articles.find((a) => a.kind === "course");

  assert.equal(course.title, "Claude AIO");
  assert.deepEqual(course.lessons.map((l) => l.slug), ["gioi-thieu", "cai-dat"]);
  assert.deepEqual(course.lessons.map((l) => l.title), ["Giới thiệu", "Cài đặt"]);
});

test("course added date is the newest lesson date", () => {
  const [ai] = scanContent(makeTree(sampleTree));
  const course = ai.articles.find((a) => a.kind === "course");
  assert.equal(course.added, "2026-12-05");
});

test("html article reads title from <title> and extras from .meta.yml companion", () => {
  const [ai] = scanContent(makeTree(sampleTree));
  const article = ai.articles.find((a) => a.slug === "superpowers");

  assert.equal(article.title, "Superpowers");
  assert.equal(article.icon, "⚡");
  assert.equal(article.added, "2026-12-01");
  assert.equal(article.format, "html");
  assert.equal(article.description, "Bộ kỹ năng cho agent.");
});

test("markdown title falls back to first # heading, then to the file name", () => {
  const root = makeTree({
    "t/with-heading.md": "# Có tiêu đề\n\nĐoạn văn.",
    "t/no-heading.md": "Chỉ có đoạn văn.",
  });
  const [topic] = scanContent(root);
  const bySlug = Object.fromEntries(topic.articles.map((a) => [a.slug, a]));

  assert.equal(bySlug["with-heading"].title, "Có tiêu đề");
  assert.equal(bySlug["no-heading"].title, "No heading");
});

test("description falls back to the first paragraph, cut to 160 characters", () => {
  const long = "Từ ".repeat(200).trim();
  const root = makeTree({ "t/long.md": `# Bài dài\n\n${long}\n\nĐoạn hai.` });
  const [topic] = scanContent(root);
  const { description } = topic.articles[0];

  assert.ok(description.length <= 160);
  assert.ok(description.endsWith("…"));
});

test("shortTitle uses short_title metadata and leaves the full title untouched", () => {
  const root = makeTree({
    "t/a.md": "---\ntitle: Một tiêu đề rất dài cho bài viết\nshort_title: Ngắn\n---\nx",
  });
  const [topic] = scanContent(root);
  assert.equal(topic.articles[0].shortTitle, "Ngắn");
  assert.equal(topic.articles[0].title, "Một tiêu đề rất dài cho bài viết");
});

test("shortTitle falls back to the text before a spaced dash, never splits on a colon", () => {
  const root = makeTree({
    "t/a.md": "---\ntitle: 'Harness Engineering — Agent = Model + Harness: Cẩm nang'\n---\nx",
    "t/b.md": "---\ntitle: Claude Code - Hướng dẫn nhanh\n---\nx",
    "t/c.md": "---\ntitle: 'Bài 1: Giới thiệu'\n---\nx",
    "t/d.md": "---\ntitle: Hướng dẫn AI-native\n---\nx",
  });
  const [topic] = scanContent(root);
  const short = Object.fromEntries(topic.articles.map((a) => [a.slug, a.shortTitle]));
  assert.equal(short.a, "Harness Engineering");
  assert.equal(short.b, "Claude Code");
  assert.equal(short.c, "Bài 1: Giới thiệu");
  assert.equal(short.d, "Hướng dẫn AI-native");
});

test("topics and courses read short_title from _index.yml, lessons from frontmatter", () => {
  const root = makeTree({
    "t/_index.yml": "title: Chủ đề có tên rất dài\nshort_title: Chủ đề\n",
    "t/course/_index.yml": "title: Giáo trình đầy đủ về Claude\nshort_title: Claude AIO\n",
    "t/course/01-x.md": "---\ntitle: Bài một — phụ đề\n---\nx",
  });
  const [topic] = scanContent(root);
  const course = topic.articles[0];
  assert.equal(topic.shortTitle, "Chủ đề");
  assert.equal(course.shortTitle, "Claude AIO");
  assert.equal(course.lessons[0].shortTitle, "Bài một");
});

test("ignores files starting with _ or . and non-content files", () => {
  const root = makeTree({
    "t/real.md": "# Real\n\nx",
    "t/_draft.md": "# Draft\n\nx",
    "t/.hidden.md": "# Hidden\n\nx",
    "t/image.png": "binary",
  });
  const [topic] = scanContent(root);
  assert.deepEqual(topic.articles.map((a) => a.slug), ["real"]);
});

test("throws a clear error when two articles in a topic share a slug", () => {
  const root = makeTree({
    "t/01-intro.md": "# A\n\nx",
    "t/02-intro.md": "# B\n\nx",
  });
  assert.throws(() => scanContent(root), /Trùng slug "intro".*t/s);
});
