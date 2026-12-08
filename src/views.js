// Inner <main> markup for each page type. Class names follow the approved reference in design/.

import { esc, url } from "./layout.js";
import { HOME_OUTPUT, articleOutput, lessonOutput, topicOutput } from "./paths.js";

const lessonCount = (course) => `${course.lessons.length} bài`;

function breadcrumb(from, trail) {
  const items = trail
    .map(({ label, to }, index) => {
      const last = index === trail.length - 1;
      return last
        ? `<li aria-current="page">${esc(label)}</li>`
        : `<li><a href="${url(from, to)}">${esc(label)}</a></li>`;
    })
    .join("");
  return `<nav aria-label="Vị trí hiện tại"><ol class="breadcrumb">${items}</ol></nav>`;
}

function pageHead({ eyebrow, title, icon, lead }) {
  const heading = `${icon ? `${esc(icon)} ` : ""}${esc(title)}`;
  return `<header class="page-head">
  <p class="page-head__eyebrow">${esc(eyebrow)}</p>
  <h1>${heading}</h1>
  ${lead ? `<p class="page-head__lead">${esc(lead)}</p>` : ""}
</header>`;
}

function articleCard(from, topic, article, { showTopic = false } = {}) {
  const isCourse = article.kind === "course";
  const meta = [
    isCourse ? `<span class="badge badge--course">Giáo trình · ${lessonCount(article)}</span>` : "",
    showTopic ? `<span>${esc(topic.title)}</span>` : "",
  ].join("");
  return `<a class="card${isCourse ? " card--course" : ""}" href="${url(from, articleOutput(topic, article))}">
  <span class="card__icon" aria-hidden="true">${esc(article.icon ?? (isCourse ? "📘" : "📄"))}</span>
  <h3 class="card__title">${esc(article.title)}</h3>
  ${article.description ? `<p class="card__desc">${esc(article.description)}</p>` : ""}
  ${meta ? `<div class="card__meta">${meta}</div>` : ""}
</a>`;
}

function topicCard(from, topic) {
  return `<a class="card card--topic" href="${url(from, topicOutput(topic))}">
  <span class="card__icon" aria-hidden="true">${esc(topic.icon ?? "📁")}</span>
  <h3 class="card__title">${esc(topic.title)}</h3>
  ${topic.description ? `<p class="card__desc">${esc(topic.description)}</p>` : ""}
  <div class="card__meta"><span class="badge">${topic.articles.length} bài viết</span></div>
</a>`;
}

export function homeMain(topics, latestLimit = 6) {
  const from = HOME_OUTPUT;
  const latest = topics
    .flatMap((topic) => topic.articles.map((article) => ({ topic, article })))
    .sort((a, b) => b.article.added.localeCompare(a.article.added))
    .slice(0, latestLimit);

  const topicGrid = topics.length
    ? `<div class="grid grid--topics">${topics.map((t) => topicCard(from, t)).join("\n")}</div>`
    : `<p class="empty">Chưa có chủ đề nào. Thêm thư mục vào content/ rồi build lại.</p>`;
  const latestGrid = latest.map(({ topic, article }) => articleCard(from, topic, article, { showTopic: true })).join("\n");

  return `<div class="main__inner">
${pageHead({ eyebrow: "Sổ tay cá nhân", title: "MyWiki", lead: "Kho tri thức do tôi sưu tầm, chọn lọc và tổng hợp." })}
<section aria-labelledby="h-topics"><h2 class="section__title" id="h-topics">Chủ đề</h2>${topicGrid}</section>
${latest.length ? `<section class="section" aria-labelledby="h-latest"><h2 class="section__title" id="h-latest">Bài viết mới nhất</h2><div class="grid grid--articles">${latestGrid}</div></section>` : ""}
</div>`;
}

export function topicMain(topic) {
  const from = topicOutput(topic);
  const cards = topic.articles.map((a) => articleCard(from, topic, a)).join("\n");
  return `<div class="main__inner">
${breadcrumb(from, [{ label: "Trang chủ", to: HOME_OUTPUT }, { label: topic.title }])}
${pageHead({ eyebrow: `Chủ đề · ${topic.articles.length} bài viết`, title: topic.title, icon: topic.icon, lead: topic.description })}
<div class="grid grid--articles">${cards}</div>
</div>`;
}

export function courseMain(topic, course) {
  const from = articleOutput(topic, course);
  const rows = course.lessons
    .map((lesson, index) => {
      const number = String(index + 1).padStart(2, "0");
      return `<li><a class="lesson" href="${url(from, lessonOutput(topic, course, lesson))}"><span class="lesson__no" aria-hidden="true">${number}</span><span><h2 class="lesson__title">${esc(lesson.title)}</h2>${lesson.description ? `<p class="lesson__desc">${esc(lesson.description)}</p>` : ""}</span></a></li>`;
    })
    .join("\n");
  return `<div class="main__inner">
${breadcrumb(from, [{ label: "Trang chủ", to: HOME_OUTPUT }, { label: topic.title, to: topicOutput(topic) }, { label: course.title }])}
${pageHead({ eyebrow: `Giáo trình · ${lessonCount(course)}`, title: course.title, icon: course.icon, lead: course.description })}
<ol class="lessons">${rows}</ol>
</div>`;
}

function pager(from, topic, course, index) {
  const link = (lesson, modifier, label) =>
    `<a class="pager__link${modifier}" href="${url(from, lessonOutput(topic, course, lesson))}"><span class="pager__label">${label}</span><span class="pager__title">${esc(lesson.title)}</span></a>`;
  const prev = course.lessons[index - 1];
  const next = course.lessons[index + 1];
  if (!prev && !next) return "";
  return `<nav class="pager" aria-label="Bài trước và bài sau">${prev ? link(prev, "", "← Bài trước") : ""}${next ? link(next, " pager__link--next", "Bài sau →") : ""}</nav>`;
}

/** Article body page; `course` and `lessonIndex` are set only for lessons (adds trail and prev/next). */
export function articleMain({ from, topic, course = null, lessonIndex = -1, title, bodyHtml }) {
  const trail = [{ label: "Trang chủ", to: HOME_OUTPUT }, { label: topic.title, to: topicOutput(topic) }];
  if (course) trail.push({ label: course.title, to: articleOutput(topic, course) });
  trail.push({ label: title });

  const heading = /<h1[\s>]/i.test(bodyHtml) ? "" : `<h1 class="doc-title">${esc(title)}</h1>\n`;
  return `<article class="doc">
${breadcrumb(from, trail)}
${heading}${bodyHtml}
${course ? pager(from, topic, course, lessonIndex) : ""}
</article>`;
}
