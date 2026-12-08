import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { rewriteInternalLinks, relativeUrl } from "../src/links.js";

const root = path.resolve("content");
const src = (...parts) => path.join(root, ...parts);

// source file -> output path (relative to dist, posix separators)
const outputBySource = new Map([
  [src("t", "course", "01-a.md"), "t/course/a.html"],
  [src("t", "course", "02-b.md"), "t/course/b.html"],
  [src("t", "single.html"), "t/single.html"],
]);

const rewrite = (html, from, to) =>
  rewriteInternalLinks({ html, sourceFile: from, outputPath: to, outputBySource });

test("relativeUrl builds a relative path between two output files", () => {
  assert.equal(relativeUrl("t/course/a.html", "t/course/b.html"), "b.html");
  assert.equal(relativeUrl("t/course/a.html", "t/single.html"), "../single.html");
  assert.equal(relativeUrl("index.html", "t/single.html"), "t/single.html");
});

test("rewrites a relative .md link to the lesson output URL", () => {
  const { html, broken } = rewrite(
    '<a href="./02-b.md">next</a>',
    src("t", "course", "01-a.md"),
    "t/course/a.html"
  );
  assert.equal(html, '<a href="b.html">next</a>');
  assert.deepEqual(broken, []);
});

test("keeps the #fragment when rewriting", () => {
  const { html } = rewrite('<a href="02-b.md#cai-dat">x</a>', src("t", "course", "01-a.md"), "t/course/a.html");
  assert.equal(html, '<a href="b.html#cai-dat">x</a>');
});

test("reports broken internal links and leaves them untouched", () => {
  const { html, broken } = rewrite('<a href="./missing.md">x</a>', src("t", "course", "01-a.md"), "t/course/a.html");
  assert.equal(html, '<a href="./missing.md">x</a>');
  assert.deepEqual(broken, ["./missing.md"]);
});

test("leaves external, mailto, in-page and non-content links alone", () => {
  const input =
    '<a href="https://x.com">1</a><a href="mailto:a@b.c">2</a><a href="#top">3</a><a href="file.pdf">4</a>';
  const { html, broken } = rewrite(input, src("t", "course", "01-a.md"), "t/course/a.html");
  assert.equal(html, input);
  assert.deepEqual(broken, []);
});
