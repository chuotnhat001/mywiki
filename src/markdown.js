// Renders a collected .md article into the same handbook markup the HTML articles use:
// one section.block per h2, tables in div.tbl-wrap, code highlighted at build time.

import MarkdownIt from "markdown-it";
import matter from "gray-matter";
import hljs from "highlight.js";
import * as cheerio from "cheerio";
import { assignHeadingIds } from "./normalize.js";

const ROOT_ID = "mywiki-md-root";
const EXTERNAL_LINK = /^https?:\/\//i;

const md = new MarkdownIt({ html: false, linkify: false, typographer: false });

md.renderer.rules.fence = (tokens, index) => {
  const token = tokens[index];
  const lang = token.info.trim().split(/\s+/)[0];

  if (lang && hljs.getLanguage(lang)) {
    const code = hljs.highlight(token.content, { language: lang, ignoreIllegals: true }).value;
    return (
      `<div class="pre-wrap"><button class="copy" type="button">Sao chép code</button>` +
      `<pre><code class="hljs language-${lang}">${code}</code></pre></div>\n`
    );
  }
  const escaped = md.utils.escapeHtml(token.content);
  return `<div class="pre-wrap"><button class="copy" type="button">Sao chép code</button><pre><code>${escaped}</code></pre></div>\n`;
};

const defaultLinkOpen = md.renderer.rules.link_open ?? ((tokens, i, options, _env, self) => self.renderToken(tokens, i, options));
md.renderer.rules.link_open = (tokens, index, options, env, self) => {
  const token = tokens[index];
  if (EXTERNAL_LINK.test(token.attrGet("href") ?? "")) {
    token.attrSet("target", "_blank");
    token.attrSet("rel", "noopener noreferrer");
  }
  return defaultLinkOpen(tokens, index, options, env, self);
};

/** Group top-level nodes into sections; each h2 starts a new one and any intro gets its own. */
function wrapInBlocks($, root) {
  const groups = [];
  let current = null;

  root.contents().each((_, node) => {
    const startsBlock = node.type === "tag" && node.name === "h2";
    const isBlank = node.type === "text" && !node.data.trim();
    if (startsBlock || !current) {
      if (isBlank) return;
      current = [];
      groups.push(current);
    }
    current.push($.html(node));
  });

  return groups.map((nodes) => `<section class="block">\n${nodes.join("")}</section>`).join("\n");
}

/**
 * @param {string} source Full text of a .md file, frontmatter allowed.
 * @returns {{ html: string, headings: {level: number, id: string, text: string}[] }}
 */
export function renderMarkdown(source) {
  const { content } = matter(source);
  const $ = cheerio.load(`<div id="${ROOT_ID}">${md.render(content)}</div>`);
  const root = $(`#${ROOT_ID}`);

  root.find("table").each((_, table) => {
    $(table).wrap('<div class="tbl-wrap"></div>');
  });
  const headings = assignHeadingIds($, root);

  return { html: wrapInBlocks($, root), headings };
}
