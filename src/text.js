// Pure text helpers shared by the content scanner, slug generator and search index.

const ORDERED_NAME = /^(\d+)[-_](.+)$/;
const viCollator = new Intl.Collator("vi", { sensitivity: "variant", numeric: true });

/** Strip Vietnamese tone marks and map đ/Đ to d/D. */
export function removeDiacritics(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

/** Lowercase, diacritic-free, hyphen-separated slug. Returns "" if nothing usable remains. */
export function slugify(text) {
  return removeDiacritics(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Short form of a title for the left menu: the text before the first spaced dash
 * ("A — B" or "A - B"). Colons and unspaced hyphens ("AI-native") are never split points.
 */
export function deriveShortTitle(title) {
  const head = title.split(/\s[—–-]\s/)[0].trim();
  return head || title;
}

/** Split an optional numeric prefix ("01-", "12_") from a file or folder name. */
export function parseOrderedName(name) {
  const match = ORDERED_NAME.exec(name);
  if (!match) return { order: null, name };
  return { order: Number.parseInt(match[1], 10), name: match[2] };
}

/** Numbered names first (by number), then the rest in Vietnamese alphabetical order. */
export function compareNames(a, b) {
  const left = parseOrderedName(a);
  const right = parseOrderedName(b);

  if (left.order !== null && right.order !== null && left.order !== right.order) {
    return left.order - right.order;
  }
  if (left.order !== null && right.order === null) return -1;
  if (left.order === null && right.order !== null) return 1;

  return viCollator.compare(left.name, right.name);
}
