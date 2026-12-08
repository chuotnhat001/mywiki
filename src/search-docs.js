// Plain-text extraction for the search index.

import * as cheerio from "cheerio";

const ROOT_ID = "mywiki-text-root";
// Never searchable: code of the page chrome and the "copy" / "reset" buttons.
const DROPPED = "script, style, button";
// Block-level elements get a space on both sides so neighbouring blocks never glue words together.
const BLOCKS =
  "p, h1, h2, h3, h4, h5, h6, li, ul, ol, div, section, article, table, thead, tbody, tr, th, td, " +
  "blockquote, pre, figure, figcaption, br, label, dt, dd, hr";

/** Visible text of an HTML fragment as one whitespace-collapsed NFC string. */
export function htmlToText(html) {
  if (!html) return "";
  const $ = cheerio.load(`<div id="${ROOT_ID}">${html}</div>`);
  const root = $(`#${ROOT_ID}`);

  root.find(DROPPED).remove();
  root.find(BLOCKS).each((_, el) => {
    $(el).before(" ").after(" ");
  });

  return root.text().normalize("NFC").replace(/\s+/g, " ").trim();
}
