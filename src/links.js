// Rewrites relative links between source articles (e.g. "./02-cai-dat.md") to the generated page URLs.
// Only links that point at a known .md / .html source are touched; everything else is left as authored.

import path from "node:path";

const SCHEME = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const CONTENT_LINK = /\.(?:md|html)$/i;
const ANCHOR_HREF = /(<a\b[^>]*?\shref=")([^"]*)(")/gi;

/** Relative URL from one output file to another; both are posix paths relative to dist/. */
export function relativeUrl(fromOutput, toOutput) {
  return path.posix.relative(path.posix.dirname(fromOutput), toOutput);
}

/**
 * @param {object} args
 * @param {string} args.html Rendered article body.
 * @param {string} args.sourceFile Absolute path of the article the html came from.
 * @param {string} args.outputPath Output path of this article (posix, relative to dist/).
 * @param {Map<string, string>} args.outputBySource Absolute source path -> output path.
 * @returns {{ html: string, broken: string[] }} `broken` lists hrefs that matched no article.
 */
export function rewriteInternalLinks({ html, sourceFile, outputPath, outputBySource }) {
  const broken = [];
  const sourceDir = path.dirname(sourceFile);

  const rewritten = html.replace(ANCHOR_HREF, (match, open, href, close) => {
    if (!href || href.startsWith("#") || SCHEME.test(href)) return match;

    const hashAt = href.indexOf("#");
    const target = hashAt < 0 ? href : href.slice(0, hashAt);
    const fragment = hashAt < 0 ? "" : href.slice(hashAt);
    if (!CONTENT_LINK.test(target)) return match;

    const destination = outputBySource.get(path.resolve(sourceDir, decodeURI(target)));
    if (!destination) {
      broken.push(href);
      return match;
    }
    return `${open}${relativeUrl(outputPath, destination)}${fragment}${close}`;
  });

  return { html: rewritten, broken };
}
