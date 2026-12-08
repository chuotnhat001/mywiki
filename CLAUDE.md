# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

MyWiki is a personal knowledge base presented as a digital handbook. A Node build script turns collected `.md` / `.html` articles into a static site that must work offline by double-clicking `dist/index.html` (`file://`). Single reader, Vietnamese content, no server, no database.

Status: the build works end to end. `npm run build` reads `content/` and writes `dist/` (home, topic, course overview, article/lesson pages, `assets/styles.css`, `assets/app.js`). `content/ai-engineering/` holds two real sample articles. Still missing: the search index and UI, `build.bat`, and a README.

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

- **`file://` compatibility**: no `fetch`, no ES modules in the browser, relative links only. The search index must be loaded with a `<script>` tag (plan: MiniSearch, accent-insensitive Vietnamese matching).
- **No iframes, no dark mode.** Every article is rendered in the one shared style.
- **Fidelity means structure, not source CSS.** Source CSS/JS is dropped; allow-listed classes keep the handbook look. `.doc` scopes the article body styles in `design/content.css`.
- **Two copies of the site CSS/JS**: `design/` is the approved reference, and `src/assets/` is what the build reads (`styles.css`, `components.css`, `article.css`, `content.css` are concatenated into `dist/assets/styles.css`). After editing `design/content.css` or `design/app.js`, copy them to `src/assets/` or the build will not pick up the change.
- **Class names are reused with different meanings** across the two sample ebooks (`.lbl`, `.flow`, `.stat`, `.checklist`), so `content.css` scopes by element or parent (`td.lbl` vs `p.lbl`, `ul.checklist` vs `div.checklist`). Keep that scoping when adding rules. `app.js` supports both checklist markups (`div.checklist` with per-list counters, and `ul.checklist` with the page-level `#ckCount` / `#ckBar` / `#ckReset`).
- **Titles**: every topic, article and lesson has a `shortTitle` for the left menu (from `short_title` metadata, else the text before the first spaced dash). Cards, breadcrumbs, page `<h1>` and `<title>` use the full title. A source title with no spaced dash that is still too long needs an explicit `short_title`.
- Sample inputs live outside the repo: `C:\Users\Admin\Desktop\ebooks\harness_engineering_vi.html` and `...\Huong-dan-Claude-Code-cho-Startup.html`. Run `normalizeHtml` on them when touching the normalizer.

## Conventions specific to this repo

- Tests are written first (RED, then GREEN) with `node:test` and `node:assert/strict`; scan tests build throwaway trees in `os.tmpdir()`.
- Code, comments and docs in English; user-facing UI text and error messages shown to the author are Vietnamese, with full diacritics.
- Brand: primary purple `#7131AC`, dark `#5C278B`, accent orange `#FF9800`, font Arial. Orange is for backgrounds, borders and icons only; for orange text use `#BF360C`. (`~/.claude/brand.md` lists `#5C278B` as primary; the UI uses `#7131AC`, set in the first lines of `design/styles.css`.)
- Editing existing articles is out of scope for this project; adding one means dropping a file into `content/` and rebuilding.
- The repo has `git init` but no commits yet. Do not commit unless asked.
