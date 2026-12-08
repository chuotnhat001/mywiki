// MyWiki search: accent-insensitive Vietnamese full-text search that works from file://.
// Plain script (no modules, no fetch). Load order: minisearch.js, search-index.js, search.js.
// search-index.js defines window.MYWIKI_SEARCH_DOCS = [{ id, title, description, text, section, url }].
(function () {
  "use strict";

  var DEFAULT_LIMIT = 20;
  var WINDOW_BEFORE = 60;
  var WINDOW_LENGTH = 160;

  /** Lowercase and strip Vietnamese diacritics while keeping the string length, so offsets still map to the original. */
  function normalize(text) {
    return String(text).replace(/[\s\S]/g, function (ch) {
      var lower = ch.toLowerCase();
      if (lower === "đ") return "d";
      var plain = lower.normalize("NFD").replace(/[̀-ͯ]/g, "");
      if (plain.length === 1) return plain;
      return lower.length === 1 ? lower : ch;
    });
  }

  function esc(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function queryTerms(query) {
    var seen = {};
    return normalize(query)
      .split(/[^\p{L}\p{N}]+/u)
      .filter(function (term) {
        if (!term || seen[term]) return false;
        seen[term] = true;
        return true;
      });
  }

  function isWordStart(norm, index) {
    return index === 0 || !/[\p{L}\p{N}]/u.test(norm.charAt(index - 1));
  }

  /** [start, end) ranges where a query term begins a word in the normalized text. */
  function findRanges(norm, terms) {
    var ranges = [];
    terms.forEach(function (term) {
      var from = 0;
      for (;;) {
        var at = norm.indexOf(term, from);
        if (at < 0) break;
        if (isWordStart(norm, at)) ranges.push([at, at + term.length]);
        from = at + 1;
      }
    });
    return ranges;
  }

  /** Merge overlapping ranges, and ranges separated only by whitespace so "quản lý" is one highlight. */
  function mergeRanges(ranges, norm) {
    var sorted = ranges.slice().sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    sorted.forEach(function (range) {
      var last = merged[merged.length - 1];
      if (last && (range[0] <= last[1] || /^\s*$/.test(norm.slice(last[1], range[0])))) {
        last[1] = Math.max(last[1], range[1]);
      } else {
        merged.push([range[0], range[1]]);
      }
    });
    return merged;
  }

  function matchRanges(text, query) {
    var norm = normalize(text);
    return mergeRanges(findRanges(norm, queryTerms(query)), norm);
  }

  function matches(text, query) {
    return matchRanges(text, query).length > 0;
  }

  /** HTML-escaped text with <mark> around query terms that start a word (accent-insensitive). */
  function highlight(text, query) {
    var ranges = matchRanges(text, query);
    var out = "";
    var cursor = 0;
    ranges.forEach(function (range) {
      out += esc(text.slice(cursor, range[0])) + "<mark>" + esc(text.slice(range[0], range[1])) + "</mark>";
      cursor = range[1];
    });
    return out + esc(text.slice(cursor));
  }

  /** A short highlighted window around the first match, or the start of the text when nothing matches. */
  function excerpt(text, query) {
    var ranges = matchRanges(text, query);
    if (!ranges.length) {
      return esc(text.slice(0, WINDOW_LENGTH)) + (text.length > WINDOW_LENGTH ? "…" : "");
    }

    var first = ranges[0][0];
    var start = Math.max(0, first - WINDOW_BEFORE);
    if (start > 0) {
      var space = text.indexOf(" ", start);
      if (space !== -1 && space < first) start = space + 1;
    }
    var end = Math.min(text.length, start + WINDOW_LENGTH);

    return (start > 0 ? "…" : "") + highlight(text.slice(start, end), query) + (end < text.length ? "…" : "");
  }

  function createIndex(docs) {
    var Engine = typeof MiniSearch === "function" ? MiniSearch : MiniSearch.default;
    var mini = new Engine({
      fields: ["title", "description", "text"],
      storeFields: ["title", "description", "text", "section", "url"],
      processTerm: function (term) { return normalize(term) || null; },
      searchOptions: {
        prefix: true,
        fuzzy: 0.2,
        combineWith: "AND",
        boost: { title: 4, description: 2 },
      },
    });
    mini.addAll(docs);

    return {
      search: function (query, limit) {
        if (!query || !query.trim()) return [];
        return mini.search(query).slice(0, limit || DEFAULT_LIMIT);
      },
    };
  }

  window.MyWikiSearch = {
    normalize: normalize,
    createIndex: createIndex,
    highlight: highlight,
    excerpt: excerpt,
    matches: matches,
  };

  // ---------- Page wiring (skipped when loaded without a DOM, e.g. in tests) ----------
  if (typeof document === "undefined") return;

  var input = document.querySelector(".search__input");
  var box = document.getElementById("search-results");
  var sidebar = document.querySelector(".sidebar");
  if (!input || !box || !sidebar) return;

  var root = document.body.getAttribute("data-root") || "";
  var index = null;

  function getIndex() {
    if (!index) index = createIndex(window.MYWIKI_SEARCH_DOCS || []);
    return index;
  }

  function resultHtml(hit, query) {
    var source = matches(hit.text, query) ? hit.text : hit.description || hit.text;
    return (
      '<a class="search-result" href="' + esc(root + hit.url) + '">' +
      '<span class="search-result__title">' + highlight(hit.title, query) + "</span>" +
      '<span class="search-result__section">' + esc(hit.section) + "</span>" +
      '<span class="search-result__excerpt">' + excerpt(source, query) + "</span></a>"
    );
  }

  function render() {
    var query = input.value.trim();
    if (!query) {
      box.hidden = true;
      box.innerHTML = "";
      sidebar.classList.remove("is-searching");
      return;
    }

    var hits = getIndex().search(query);
    sidebar.classList.add("is-searching");
    box.hidden = false;
    if (!hits.length) {
      box.innerHTML = '<p class="search-empty">Không tìm thấy kết quả cho “' + esc(query) + "”.</p>";
      return;
    }
    box.innerHTML =
      '<p class="search-count">' + hits.length + " kết quả</p>" +
      hits.map(function (hit) { return resultHtml(hit, query); }).join("");
  }

  input.addEventListener("input", render);
  input.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      input.value = "";
      render();
    } else if (event.key === "Enter") {
      var firstResult = box.querySelector(".search-result");
      if (firstResult) window.location.href = firstResult.href;
    }
  });
})();
