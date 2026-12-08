// Class names a collected HTML article may keep. Everything else is dropped during normalization.
// Site-structural classes (toc, nav, layout, sidebar, card, ...) are deliberately absent so a source
// page can never restyle or collide with the MyWiki shell. `section.card` is renamed to `block` first.

const FROM_HANDBOOK_STYLE = [
  "part", "block", "no", "kicker", "note", "critical", "ed", "quote", "cite", "lead", "abstract",
  "tbl-cap", "tbl-wrap", "lbl", "num", "c",
  "badge", "hl", "crit", "ok", "neu", "tags",
  "pre-wrap", "pre-lbl", "copy", "k",
  "flow", "n",
  "stats", "stat", "bar",
  "checklist", "ck-head", "ck-title", "ck-meta", "ck-count", "ck-bar", "ck-reset",
  "refs",
  "fig", "fig-legend", "fbox", "farr", "fdown", "steer", "core", "base", "grid4", "gl",
];

const FROM_GUIDE_STYLE = [
  "say", "who", "en", "tag", "txt", "t", "cap", "chip", "path", "mini", "d", "g", "box", "b", "p",
  "dot", "msg", "mock", "mhead", "av", "cl", "plain", "tree", "task", "progress", "grid2", "grid3",
  "check-head", "btn", "logos", "run", "harness", "loopback", "mention",
];

export const ALLOWED_CLASSES = new Set([...FROM_HANDBOOK_STYLE, ...FROM_GUIDE_STYLE]);
