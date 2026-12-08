// Output locations (posix, relative to dist/) for every generated page.

export const HOME_OUTPUT = "index.html";

export const topicOutput = (topic) => `${topic.slug}/index.html`;

/** A course overview is its folder index; a single article is one html file in the topic folder. */
export function articleOutput(topic, article) {
  return article.kind === "course"
    ? `${topic.slug}/${article.slug}/index.html`
    : `${topic.slug}/${article.slug}.html`;
}

export const lessonOutput = (topic, course, lesson) => `${topic.slug}/${course.slug}/${lesson.slug}.html`;
