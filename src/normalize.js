// Turns a collected .html article into clean body content for the shared MyWiki style.
// The source file is only read. Output keeps structure and allow-listed classes, drops everything
// that could restyle the shell or run code, and gives h2/h3 headings stable ids for the TOC.

import * as cheerio from "cheerio";
import { ALLOWED_CLASSES } from "./allowed-classes.js";
import { slugify } from "./text.js";

const ROOT_ID = "mywiki-root";
const UNSUPPORTED_TAGS = ["canvas", "iframe", "object", "embed"];
const SAFE_STYLE_PROPS = new Set(["width", "background", "border-color", "color"]);
const SAFE_STYLE_VALUE = /^(?:-?\d+(?:\.\d+)?(?:%|px|em|rem)?|#[0-9a-f]{3,8}|var\(--[a-z0-9-]+\)|[a-z]+)$/i;

/** Keep only presentation declarations with plain values (numbers, colors, CSS variables). */
function cleanStyle(style) {
  return style
    .split(";")
    .map((declaration) => {
      const at = declaration.indexOf(":");
      if (at < 0) return null;
      const prop = declaration.slice(0, at).trim().toLowerCase();
      const value = declaration.slice(at + 1).trim();
      return SAFE_STYLE_PROPS.has(prop) && SAFE_STYLE_VALUE.test(value) ? `${prop}:${value}` : null;
    })
    .filter(Boolean)
    .join(";");
}

function cleanClasses(el, dropped) {
  return el.attribs.class
    .split(/\s+/)
    .filter(Boolean)
    .map((name) => (el.name === "section" && name === "card" ? "block" : name))
    .filter((name) => {
      if (ALLOWED_CLASSES.has(name)) return true;
      dropped.add(name);
      return false;
    })
    .join(" ");
}

function sanitizeAttributes($, root, dropped) {
  root.find("*").each((_, el) => {
    const $el = $(el);
    for (const name of Object.keys(el.attribs)) {
      const isHandler = name.startsWith("on");
      const isScriptUrl = (name === "href" || name === "src") && /^\s*javascript:/i.test(el.attribs[name]);
      if (isHandler || isScriptUrl) $el.removeAttr(name);
    }
    if (el.attribs.class !== undefined) {
      const classes = cleanClasses(el, dropped);
      if (classes) $el.attr("class", classes);
      else $el.removeAttr("class");
    }
    if (el.attribs.style !== undefined) {
      const style = cleanStyle(el.attribs.style);
      if (style) $el.attr("style", style);
      else $el.removeAttr("style");
    }
  });
}

function headingText($, heading) {
  // Pad inline spans so "<span>III.</span>Title" reads "III. Title" and "Title<span>EN</span>" reads "Title EN".
  const spaced = ($(heading).html() ?? "").replace(/<span\b/g, " <span").replace(/<\/span>/g, "</span> ");
  return cheerio.load(`<x>${spaced}</x>`)("x").text().replace(/\s+/g, " ").trim();
}

/** Give every h2/h3 under `root` a unique id and return them in document order (shared with markdown.js). */
export function assignHeadingIds($, root) {
  const used = new Set();
  root.find("[id]").each((_, el) => used.add(el.attribs.id));

  const headings = [];
  root.find("h2, h3").each((_, el) => {
    const text = headingText($, el);
    let id = el.attribs.id;
    if (!id) {
      const base = slugify(text) || "muc";
      id = base;
      for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
      used.add(id);
      $(el).attr("id", id);
    }
    headings.push({ level: el.name === "h2" ? 2 : 3, id, text });
  });
  return headings;
}

function removeUnsupported(root, warnings) {
  for (const tag of UNSUPPORTED_TAGS) {
    if (root.find(tag).length) warnings.push(`<${tag}> cần JS hoặc nội dung ngoài, đã bị bỏ`);
  }
  if (root.find("script").length) warnings.push("<script> trong nội dung đã bị bỏ");
  root.find([...UNSUPPORTED_TAGS, "script", "style", "link", "noscript", "meta"].join(", ")).remove();
}

/**
 * @param {string} source Full HTML of a collected article.
 * @returns {{ title: string, html: string, headings: {level: number, id: string, text: string}[], warnings: string[] }}
 */
export function normalizeHtml(source) {
  const $source = cheerio.load(source);
  const title = $source("title").first().text().trim() || $source("h1").first().text().trim();
  const main = $source("main").first();
  const inner = main.length ? main.html() : $source("body").html();

  const $ = cheerio.load(`<div id="${ROOT_ID}">${inner ?? ""}</div>`);
  const root = $(`#${ROOT_ID}`);
  const warnings = [];
  const dropped = new Set();

  if (!main.length) root.find("header, nav, footer").remove();
  removeUnsupported(root, warnings);
  sanitizeAttributes($, root, dropped);
  const headings = assignHeadingIds($, root);
  if (dropped.size) warnings.push(`Class chưa hỗ trợ đã bị bỏ: ${[...dropped].sort().join(", ")}`);

  return { title, html: root.html().trim(), headings, warnings };
}
