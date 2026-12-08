// Page shell and left menu. Markup mirrors the approved reference in design/.

import { relativeUrl } from "./links.js";
import { HOME_OUTPUT, articleOutput, lessonOutput, topicOutput } from "./paths.js";

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const url = (from, to) => esc(relativeUrl(from, to));

const currentAttr = (flag) => (flag ? ' aria-current="page"' : "");
const icon = (value, fallback) => `<span class="nav__icon" aria-hidden="true">${esc(value ?? fallback)}</span>`;
const up = (from, to, label) => `<a class="nav__up" href="${url(from, to)}">${label}</a>`;
const heading = (text) => `<p class="nav__heading">${esc(text)}</p>`;
const divider = '<hr class="nav__divider">';

function articleLinks(from, topic, currentArticle) {
  return topic.articles
    .map((article) => {
      const fallback = article.kind === "course" ? "📘" : "📄";
      const href = url(from, articleOutput(topic, article));
      return `<a class="nav__link" href="${href}"${currentAttr(article === currentArticle)}>${icon(article.icon, fallback)}${esc(article.shortTitle)}</a>`;
    })
    .join("\n");
}

function lessonLinks(from, topic, course, currentLesson) {
  const items = course.lessons
    .map((lesson, index) => {
      const number = String(index + 1).padStart(2, "0");
      const href = url(from, lessonOutput(topic, course, lesson));
      return `<a class="nav__link" href="${href}"${currentAttr(lesson === currentLesson)}><span class="nav__num">${number}</span>${esc(lesson.shortTitle)}</a>`;
    })
    .join("\n");
  return `<div class="nav__sub">\n${items}\n</div>`;
}

const topicHeading = (topic) => heading(`${topic.icon ?? ""} ${topic.shortTitle}`.trim());

/** Left menu content for each page type (home, topic, course, single article, lesson). */
function navFor(from, topics, ctx) {
  const { topic, article, lesson } = ctx;
  const home = up(from, HOME_OUTPUT, "⌂ Trang chủ");
  const topicUp = topic && up(from, topicOutput(topic), `← ${esc(topic.shortTitle)}`);

  switch (ctx.page) {
    case "home": {
      const homeLink = `<a class="nav__link" href="${url(from, HOME_OUTPUT)}" aria-current="page">${icon("🏠")}Trang chủ</a>`;
      const items = topics.map(
        (t) => `<a class="nav__link" href="${url(from, topicOutput(t))}">${icon(t.icon, "📁")}${esc(t.shortTitle)}</a>`
      );
      return [heading("Chủ đề"), homeLink, divider, ...items];
    }
    case "topic":
      return [up(from, HOME_OUTPUT, "← Trang chủ"), topicHeading(topic), articleLinks(from, topic, null)];
    case "course":
      return [topicUp, heading(article.shortTitle), lessonLinks(from, topic, article, null), divider, heading("Cùng chủ đề"), articleLinks(from, topic, article)];
    case "lesson":
      return [home, up(from, articleOutput(topic, article), `← ${esc(article.shortTitle)}`), heading(article.shortTitle), lessonLinks(from, topic, article, lesson), divider, heading("Cùng chủ đề"), articleLinks(from, topic, null)];
    default:
      return [home, topicUp, heading("Cùng chủ đề"), articleLinks(from, topic, article)];
  }
}

function renderSidebar(from, topics, ctx) {
  const nav = navFor(from, topics, ctx).filter(Boolean).join("\n");
  return `<aside class="sidebar" aria-label="Điều hướng">
  <a class="brand" href="${url(from, HOME_OUTPUT)}"><span class="brand__mark" aria-hidden="true">W</span>MyWiki</a>
  <button class="sidebar__toggle" type="button" aria-expanded="false">☰ Menu</button>
  <form class="search" role="search" onsubmit="return false">
    <span class="search__icon" aria-hidden="true">⌕</span>
    <input class="search__input" type="search" placeholder="Tìm kiếm trong sổ tay" aria-label="Tìm kiếm">
  </form>
  <div class="search-results" id="search-results" aria-live="polite" hidden></div>
  <nav class="nav" aria-label="Điều hướng nội dung">
${nav}
  </nav>
</aside>`;
}

function renderToc(headings) {
  const items = headings
    .map((h) => `<li><a class="toc__link${h.level === 3 ? " toc__link--sub" : ""}" href="#${esc(h.id)}">${esc(h.text)}</a></li>`)
    .join("\n");
  return `<aside class="toc" aria-label="Mục lục bài viết">
  <p class="toc__title">Trong bài này</p>
  <ul class="toc__list">
${items}
  </ul>
</aside>`;
}

/**
 * @param {object} args
 * @param {string} args.outputPath Output path of this page (posix, relative to dist/).
 * @param {string} args.title Plain-text page title.
 * @param {object} args.ctx Left menu context: { page, topic?, article?, lesson? }.
 * @param {string} args.main Inner HTML of <main>.
 * @param {object[]} [args.headings] h2/h3 list; when present the page gets the floating TOC column.
 */
export function renderPage({ outputPath, title, topics, ctx, main, headings = [] }) {
  const asset = (name) => url(outputPath, `assets/${name}`);
  const toc = headings.length ? renderToc(headings) : "";
  // Path from this page back to dist/, so search results can link to any page ("" at the root).
  const root = esc(relativeUrl(outputPath, HOME_OUTPUT).slice(0, -HOME_OUTPUT.length));
  const scripts = ["minisearch.js", "search-index.js", "search.js", "app.js"]
    .map((name) => `<script src="${asset(name)}"></script>`)
    .join("\n  ");

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <link rel="stylesheet" href="${asset("styles.css")}">
</head>
<body data-root="${root}">
  <a class="skip-link" href="#main">Bỏ qua điều hướng</a>
  <div class="${toc ? "app app--detail" : "app"}">
${renderSidebar(outputPath, topics, ctx)}
    <main class="main" id="main">
${main}
    </main>
${toc}
  </div>
  ${scripts}
</body>
</html>
`;
}
