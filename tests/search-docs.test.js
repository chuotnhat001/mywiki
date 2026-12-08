import { test } from "node:test";
import assert from "node:assert/strict";
import { htmlToText } from "../src/search-docs.js";

test("htmlToText keeps visible text, decodes entities and collapses whitespace", () => {
  assert.equal(htmlToText("<h2>Mục   một</h2>\n<p>Nội&nbsp;dung &amp; thêm</p>"), "Mục một Nội dung & thêm");
});

test("htmlToText separates block elements but not inline ones", () => {
  assert.equal(htmlToText("<h2>A</h2><p>B</p>"), "A B");
  assert.equal(htmlToText("<p>Ghép <b>chữ</b>cái</p>"), "Ghép chữcái");
  assert.equal(htmlToText("<ul><li>Một</li><li>Hai</li></ul>"), "Một Hai");
});

test("htmlToText drops script, style and button text", () => {
  assert.equal(
    htmlToText("<script>x()</script><style>p{}</style><button>Sao chép code</button><p>ok</p>"),
    "ok"
  );
});

test("htmlToText returns an empty string for empty input", () => {
  assert.equal(htmlToText(""), "");
});
