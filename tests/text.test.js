import { test } from "node:test";
import assert from "node:assert/strict";
import {
  removeDiacritics,
  slugify,
  parseOrderedName,
  compareNames,
} from "../src/text.js";

test("removeDiacritics strips Vietnamese tone marks and handles đ/Đ", () => {
  assert.equal(removeDiacritics("Quy trình"), "Quy trinh");
  assert.equal(removeDiacritics("Đường dẫn"), "Duong dan");
  assert.equal(removeDiacritics("đ"), "d");
});

test("slugify lowercases, strips diacritics and joins words with hyphens", () => {
  assert.equal(slugify("Quản lý ngữ cảnh"), "quan-ly-ngu-canh");
  assert.equal(slugify("  Claude   AIO  "), "claude-aio");
  assert.equal(slugify("GSD Framework!"), "gsd-framework");
});

test("slugify returns empty string when nothing usable remains", () => {
  assert.equal(slugify("!!!"), "");
});

test("parseOrderedName splits numeric prefix from the display name", () => {
  assert.deepEqual(parseOrderedName("01-gioi-thieu"), { order: 1, name: "gioi-thieu" });
  assert.deepEqual(parseOrderedName("12_cai-dat"), { order: 12, name: "cai-dat" });
  assert.deepEqual(parseOrderedName("superpowers"), { order: null, name: "superpowers" });
});

test("compareNames orders by numeric prefix first, then Vietnamese alphabet", () => {
  const sorted = ["Zebra", "Ăn", "An", "02-b", "01-a"].sort(compareNames);
  assert.deepEqual(sorted, ["01-a", "02-b", "An", "Ăn", "Zebra"]);
});

test("compareNames puts numbered items before unnumbered ones", () => {
  assert.ok(compareNames("01-x", "alpha") < 0);
  assert.ok(compareNames("alpha", "01-x") > 0);
});
