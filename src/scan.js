// Scans the content/ tree into Topic -> Article (single | course) -> Lesson data.
// Source files are only read, never modified.

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import * as cheerio from "cheerio";
import { compareNames, deriveShortTitle, parseOrderedName, slugify } from "./text.js";

const CONTENT_EXTENSIONS = new Set([".md", ".html"]);
const DESCRIPTION_MAX = 160;

const isHidden = (name) => name.startsWith("_") || name.startsWith(".");

function listEntries(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => !isHidden(entry.name));
}

function sortedByName(entries) {
  return [...entries].sort((a, b) => compareNames(stemOf(a.name), stemOf(b.name)));
}

function stemOf(fileName) {
  return CONTENT_EXTENSIONS.has(path.extname(fileName)) ? path.basename(fileName, path.extname(fileName)) : fileName;
}

// ---------- Small value helpers ----------

function humanize(name) {
  const text = name.replace(/[-_]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function truncate(text) {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= DESCRIPTION_MAX ? flat : `${flat.slice(0, DESCRIPTION_MAX - 1).trimEnd()}…`;
}

function normalizeDate(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string" && value.trim()) return value.trim();
  return null;
}

function modifiedDate(target) {
  return fs.statSync(target).mtime.toISOString().slice(0, 10);
}

// ---------- Metadata readers ----------

function readYamlFile(file) {
  if (!fs.existsSync(file)) return {};
  return matter(`---\n${fs.readFileSync(file, "utf8")}\n---\n`).data;
}

function firstParagraph(markdown) {
  const blocks = markdown.split(/\r?\n\s*\r?\n/).map((block) => block.trim());
  const text = blocks.find((block) => block && !/^(#|```|\||>|[-*]\s|\d+\.\s)/.test(block));
  if (!text) return "";
  return text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "");
}

function readMarkdown(file) {
  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  const heading = /^#\s+(.+)$/m.exec(content);
  return { meta: data, title: heading?.[1]?.trim(), description: firstParagraph(content) };
}

function readHtml(file) {
  const $ = cheerio.load(fs.readFileSync(file, "utf8"));
  return {
    meta: {},
    title: $("title").first().text().trim() || $("h1").first().text().trim(),
    description: $('meta[name="description"]').attr("content") || $("p").first().text(),
  };
}

// ---------- Builders ----------

function buildArticle(file, kind) {
  const ext = path.extname(file);
  const parsed = ext === ".md" ? readMarkdown(file) : readHtml(file);
  const stem = path.basename(file, ext);
  const companion = readYamlFile(path.join(path.dirname(file), `${stem}.meta.yml`));
  const meta = { ...parsed.meta, ...companion };
  const name = parseOrderedName(stem).name;
  const title = meta.title || parsed.title || humanize(name);

  return {
    kind,
    slug: slugify(name),
    format: ext === ".md" ? "md" : "html",
    source: file,
    title,
    shortTitle: meta.short_title || deriveShortTitle(title),
    icon: meta.icon ?? null,
    description: truncate(String(meta.description ?? parsed.description ?? "")),
    added: normalizeDate(meta.added) ?? modifiedDate(file),
  };
}

function buildCourse(dir, dirName) {
  const index = readYamlFile(path.join(dir, "_index.yml"));
  const files = sortedByName(listEntries(dir).filter((e) => e.isFile() && CONTENT_EXTENSIONS.has(path.extname(e.name))));
  const lessons = files.map((entry) => buildArticle(path.join(dir, entry.name), "lesson"));
  assertUniqueSlugs(lessons, dir);

  const name = parseOrderedName(dirName).name;
  const newest = lessons.map((lesson) => lesson.added).sort().at(-1);
  const title = index.title || humanize(name);

  return {
    kind: "course",
    slug: slugify(name),
    source: dir,
    title,
    shortTitle: index.short_title || deriveShortTitle(title),
    icon: index.icon ?? null,
    description: truncate(String(index.description ?? "")),
    added: normalizeDate(index.added) ?? newest ?? modifiedDate(dir),
    lessons,
  };
}

function buildTopic(root, dirName) {
  const dir = path.join(root, dirName);
  const index = readYamlFile(path.join(dir, "_index.yml"));
  const articles = sortedByName(listEntries(dir))
    .map((entry) => {
      if (entry.isDirectory()) return buildCourse(path.join(dir, entry.name), entry.name);
      if (CONTENT_EXTENSIONS.has(path.extname(entry.name))) return buildArticle(path.join(dir, entry.name), "single");
      return null;
    })
    .filter(Boolean);
  assertUniqueSlugs(articles, dir);

  const name = parseOrderedName(dirName).name;
  const title = index.title || humanize(name);
  return {
    slug: slugify(name),
    source: dir,
    title,
    shortTitle: index.short_title || deriveShortTitle(title),
    icon: index.icon ?? null,
    description: truncate(String(index.description ?? "")),
    articles,
  };
}

function assertUniqueSlugs(items, where) {
  const seen = new Map();
  for (const item of items) {
    if (!item.slug) throw new Error(`Không tạo được slug cho "${item.source}"`);
    const previous = seen.get(item.slug);
    if (previous) {
      throw new Error(`Trùng slug "${item.slug}" trong "${where}": ${previous.source} và ${item.source}`);
    }
    seen.set(item.slug, item);
  }
}

/** Scan the content root into an ordered list of topics. */
export function scanContent(root) {
  const topicDirs = sortedByName(listEntries(root).filter((entry) => entry.isDirectory()));
  const topics = topicDirs.map((entry) => buildTopic(root, entry.name));
  assertUniqueSlugs(topics, root);
  return topics;
}
