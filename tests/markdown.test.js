import { test } from "node:test";
import assert from "node:assert/strict";
import { renderMarkdown } from "../src/markdown.js";

test("strips frontmatter and renders paragraphs", () => {
  const { html } = renderMarkdown("---\ntitle: X\n---\n\nXin chào **thế giới**.");
  assert.doesNotMatch(html, /title: X/);
  assert.match(html, /<strong>thế giới<\/strong>/);
});

test("wraps each h2 section (and any intro) in section.block", () => {
  const { html } = renderMarkdown("Mở đầu.\n\n## Một\n\nA\n\n## Hai\n\nB");
  const blocks = html.match(/<section class="block"/g) ?? [];
  assert.equal(blocks.length, 3);
  assert.match(html, /<section class="block"[^>]*>\s*<h2 id="mot">Một<\/h2>/);
});

test("collects h2/h3 headings with ids for the TOC", () => {
  const { headings } = renderMarkdown("## Quản lý ngữ cảnh\n\n### Mục con\n\n## Quản lý ngữ cảnh");
  assert.deepEqual(
    headings.map((h) => [h.level, h.id]),
    [
      [2, "quan-ly-ngu-canh"],
      [3, "muc-con"],
      [2, "quan-ly-ngu-canh-2"],
    ]
  );
});

test("wraps tables in div.tbl-wrap", () => {
  const { html } = renderMarkdown("| A | B |\n|---|---|\n| 1 | 2 |");
  assert.match(html, /<div class="tbl-wrap"><table>/);
});

test("highlights fenced code at build time inside div.pre-wrap with a copy button", () => {
  const { html } = renderMarkdown("```js\nconst a = 1;\n```");
  assert.match(html, /<div class="pre-wrap"><button class="copy" type="button">/);
  assert.match(html, /<pre><code class="hljs language-js">/);
  assert.match(html, /hljs-keyword/);
});

test("unknown or missing code language is escaped, not highlighted", () => {
  const { html } = renderMarkdown("```\n<b>raw</b>\n```");
  assert.match(html, /&lt;b&gt;raw&lt;\/b&gt;/);
});

test("external links open in a new tab, internal links do not", () => {
  const { html } = renderMarkdown("[ngoài](https://example.com) và [trong](./02-cai-dat.md)");
  assert.match(html, /<a href="https:\/\/example.com" target="_blank" rel="noopener noreferrer">ngoài<\/a>/);
  assert.match(html, /<a href="\.\/02-cai-dat\.md">trong<\/a>/);
});

test("raw HTML in markdown is escaped, not passed through", () => {
  const { html } = renderMarkdown("<script>alert(1)</script>");
  assert.doesNotMatch(html, /<script/);
});
