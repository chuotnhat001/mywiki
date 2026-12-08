# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

MyWiki is a personal knowledge base presented as a digital handbook. A Node build script turns collected `.md` / `.html` articles into a static site that must work offline by double-clicking `dist/index.html` (`file://`). Single reader, Vietnamese content, no server, no database.

Status: the build and search work end to end. `npm run build` reads `content/` and writes `dist/` (home, topic, course overview, article/lesson pages, shared assets, search index). `content/ai-engineering/` holds two real sample articles. Still missing: `build.bat`, a README, and hands-on checks of checklist, copy button, mobile menu and search keyboard handling (only verified through screenshots and unit tests). The site is meant to be served from GitHub Pages at `https://chuotnhat001.github.io/mywiki/`, but it was not live at the last check (see Deployment).

## Commands

```
npm test                                   # node:test, all tests/**/*.test.js
node --test tests/normalize.test.js        # one test file
node --test --test-name-pattern="slug" "tests/**/*.test.js"   # tests matching a name
                                           # (a bare `tests/` directory fails on Node 24; use the glob)
npm run build                              # content/ -> dist/ (open dist/index.html)
```

ESM only (`"type": "module"`), Node >= 20. Dependencies are pinned to exact versions (`--save-exact`). There is no linter or formatter configured.

## Architecture

Pipeline: `content/` -> `scan` -> `normalize` / markdown render -> templates -> `dist/`.

- `src/scan.js` (`scanContent(root)`) reads `content/` into `Topic -> Article -> Lesson`. A file directly inside a topic folder is a `single` article; a subfolder is a `course` whose files are lessons. A folder with one file is still a course. It only reads source files.
- `src/normalize.js` (`normalizeHtml(source)`) cleans a collected HTML article: keeps `<main>` (else `<body>`), drops `script/style/link/iframe/canvas/embed/object`, inline event handlers and `javascript:` URLs, keeps only allow-listed classes, filters `style=` to `width|background|border-color|color` with plain values, and assigns ids to `h2/h3` for the TOC. It returns `{ title, html, headings, warnings }`.
- `src/allowed-classes.js` is the class allow-list. It was derived from two real sample ebooks and deliberately excludes shell classes (`toc`, `nav`, `layout`, `sidebar`, `card`). `section.card` is renamed to `section.block` because `.card` is the thumbnail component in the site CSS.
- `src/text.js` holds the shared pure helpers: `removeDiacritics`, `slugify`, `parseOrderedName`, `compareNames`.
- `src/markdown.js` renders `.md` into the same markup as HTML articles (one `section.block` per `h2`, tables in `.tbl-wrap`, fenced code highlighted at build time with highlight.js inside `.pre-wrap`). Raw HTML in markdown is escaped, not passed through.
- `src/links.js` rewrites relative links between sources (`./02-cai-dat.md`) to generated page URLs; unknown targets are returned as `broken` and become build warnings, not errors.
- `src/build.js` (`buildSite({ contentDir, outDir })`) wires everything together. `src/layout.js` (page shell and left menu), `src/views.js` (main content per page type) and `src/paths.js` (output paths) produce the pages. `buildSite` only wipes an `outDir` that contains the `.mywiki-build` marker file, so keep that file in `dist/`.
- Search: `src/search-docs.js` (`htmlToText`) turns each rendered article into plain text for the index. `src/assets/search.js` is the browser script (`window.MyWikiSearch`: `normalize`, `createIndex`, `highlight`, `excerpt`); it has no copy in `design/`. `normalize` keeps string length so match offsets map back onto the accented original text.
- `design/` is the **approved UI reference**, static HTML plus CSS (`styles.css`, `components.css`, `article.css`, `content.css`) and `app.js`. The build templates are meant to be derived from it. Do not redesign it; the user signed off on it.

### Content model rules (decided with the user)

- Folder structure is the only classification axis. There are no tags.
- Numeric prefixes (`01-`, `02_`) set order and are stripped from titles and slugs. Unnumbered items sort alphabetically with a Vietnamese collator, after numbered ones.
- Slug is diacritic-free and lowercase. Two articles with the same slug in one folder must fail the build.
- Metadata: `.md` uses frontmatter; `.html` uses a companion `name.meta.yml`; topics and courses use `_index.yml`. Only `title` is required and it is inferred (frontmatter, `<title>`/`<h1>`, first `# `, then file name). `description` falls back to the first paragraph cut to 160 chars; `added` falls back to file mtime. Files starting with `_` or `.` are ignored.
- A course's `added` date is its newest lesson date, so adding a lesson floats the course to "latest" on the home page.
- Files under `content/` are never modified. Only `dist/` is generated, and `dist/` is committed (it is not in `.gitignore`) so the site can be read without Node.

### Page model

Four page types: home, topic list, course overview, article detail. The left menu depends on context: home lists topics; topic page lists that topic's articles; detail page lists the course lessons (if any) then the topic's other articles. Every page links home or to its parent. Detail pages have a floating right-hand TOC from `h2/h3`. Lesson pages get prev/next. Search is global.

## Constraints that shape the code

- **`file://` compatibility**: no `fetch`, no ES modules in the browser, relative links only. The search index is loaded with `<script>` tags: `assets/minisearch.js` (the MiniSearch UMD build, copied from `node_modules` at build time), `search-index.js` (defines `window.MYWIKI_SEARCH_DOCS`), `search.js`, then `app.js`. The order is set in `src/layout.js` and checked by a test. Each page's `<body data-root>` holds the relative path back to `dist/` so result links work at any depth. The index holds full article text, so it grows with the content (about 110 KB for two articles).
- **No iframes, no dark mode.** Every article is rendered in the one shared style.
- **Fidelity means structure, not source CSS.** Source CSS/JS is dropped; allow-listed classes keep the handbook look. `.doc` scopes the article body styles in `design/content.css`.
- **Two copies of the site CSS/JS**: `design/` is the approved reference, and `src/assets/` is what the build reads (`styles.css`, `components.css`, `article.css`, `content.css` are concatenated into `dist/assets/styles.css`). After editing `design/content.css` or `design/app.js`, copy them to `src/assets/` or the build will not pick up the change.
- **Class names are reused with different meanings** across the two sample ebooks (`.lbl`, `.flow`, `.stat`, `.checklist`), so `content.css` scopes by element or parent (`td.lbl` vs `p.lbl`, `ul.checklist` vs `div.checklist`). Keep that scoping when adding rules. `app.js` supports both checklist markups (`div.checklist` with per-list counters, and `ul.checklist` with the page-level `#ckCount` / `#ckBar` / `#ckReset`).
- **Titles**: every topic, article and lesson has a `shortTitle` for the left menu (from `short_title` metadata, else the text before the first spaced dash). Cards, breadcrumbs, page `<h1>` and `<title>` use the full title. A source title with no spaced dash that is still too long needs an explicit `short_title`.
- Sample inputs live outside the repo: `C:\Users\Admin\Desktop\ebooks\harness_engineering_vi.html` and `...\Huong-dan-Claude-Code-cho-Startup.html`. Run `normalizeHtml` on them when touching the normalizer.

## Deployment

- Remote `origin` is `https://github.com/chuotnhat001/mywiki.git` (public), branch `main`. `.github/workflows/pages.yml` uploads the committed `dist/` folder as-is; it does not build. To publish a change: `npm run build`, commit (including `dist/`), `git push`.
- The first workflow run failed at the `configure-pages` step. The likely cause is that Pages Source was not set to "GitHub Actions" in the repo settings, but this was not confirmed because the run log needs authentication. Check this before debugging anything else.
- All links are relative, so the site works under the `/mywiki/` sub-path. The repo is public, so `content/` (including the two collected ebooks) and the search index are public too.
- A GitHub MCP server named `github` is configured at user scope (`~/.claude.json`) and reads its token from the `GITHUB_PERSONAL_ACCESS_TOKEN` environment variable. Never write the token, or any GitHub password, into a file in this repo.

## Conventions specific to this repo

- Tests are written first (RED, then GREEN) with `node:test` and `node:assert/strict`; scan tests build throwaway trees in `os.tmpdir()`.
- Code, comments and docs in English; user-facing UI text and error messages shown to the author are Vietnamese, with full diacritics.
- Brand: primary purple `#7131AC`, dark `#5C278B`, accent orange `#FF9800`, font Arial. Orange is for backgrounds, borders and icons only; for orange text use `#BF360C`. (`~/.claude/brand.md` lists `#5C278B` as primary; the UI uses `#7131AC`, set in the first lines of `design/styles.css`.)
- Editing existing articles is out of scope for this project; adding one means dropping a file into `content/` and rebuilding.
- Do not commit or push unless asked. No `user.name` / `user.email` is configured in git, so commits so far used a one-off `git -c user.name=... -c user.email=...` identity supplied by the user; do not write it into git config.
