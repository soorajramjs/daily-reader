import raw from "../../content/data.json";
import libraryRaw from "../../content/library.json";

export type EditionType = "dr" | "lp" | "cw";

export type Card = {
  id: string;
  edition: string;
  type: EditionType;
  date: string;
  theme: string;
  section: string;
  headline: string;
  body: string;
  source: string;
  url: string;
  figure?: string;
  take?: string;
  sharp?: string;
  meaning?: string;
  connects?: string;
  tags?: string[];
};

export type Edition = {
  id: string;
  type: EditionType;
  name: string;
  date: string;
  title: string;
  summary: string;
  consolidated: boolean;
  count: number;
  month?: string;
};

type Data = { themes: Record<string, string>; editions: Edition[]; cards: Card[] };
const data = raw as unknown as Data;

export const THEMES = data.themes;
export const THEME_ORDER = Object.keys(THEMES);
export const editions = data.editions;
export const cards = data.cards;

export const TYPE_SHORT: Record<EditionType, string> = { dr: "DR", lp: "LP", cw: "CW" };
export const TYPE_NAME: Record<EditionType, string> = {
  dr: "Daily Reader",
  lp: "Launch Pad",
  cw: "Commodity Watch",
};

export function allDates(): string[] {
  return [...new Set(editions.map((e) => e.date))].sort().reverse();
}

export function latestDate(): string {
  return allDates()[0];
}

export function editionsOn(date: string): Edition[] {
  const order: EditionType[] = ["dr", "cw", "lp"];
  return editions
    .filter((e) => e.date === date)
    .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.id.localeCompare(b.id));
}

export function cardsOf(editionId: string): Card[] {
  return cards.filter((c) => c.edition === editionId);
}

export function cardsInTheme(theme: string): Card[] {
  return cards.filter((c) => c.theme === theme);
}

export function themeCounts(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of THEME_ORDER) out[t] = 0;
  for (const c of cards) out[c.theme] = (out[c.theme] ?? 0) + 1;
  return out;
}

export function groupBy<T>(items: T[], key: (t: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(it);
  }
  return [...m.entries()];
}

const fmtLong = new Intl.DateTimeFormat("en-GB", {
  weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});
const fmtShort = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const fmtMonth = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

const d = (iso: string) => new Date(iso + "T00:00:00Z");
export const longDate = (iso: string) => fmtLong.format(d(iso));
export const shortDate = (iso: string) => fmtShort.format(d(iso));
export const monthOf = (iso: string) => fmtMonth.format(d(iso));

/** A stable "random" pick so static pages don't change between builds. */
export function pickFor(seed: string, pool: Card[]): Card | undefined {
  if (!pool.length) return undefined;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

export type Pointer = { t: string; s: string; g: string[] };
type LibReading = { name: string; kind: string; added: string; tags: string[]; pointers: Pointer[] };
const library = libraryRaw as unknown as LibReading[];

export type Reading = {
  slug: string;
  name: string;
  kind: string;
  tags: string[];
  pointers: Pointer[]; // everything I wrote in this reading
  notes: Card[]; // the ones already sent in the Daily Reader, with what they mean
  last: string; // last time it featured in an email
};

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function matchLibrary(source: string): LibReading | undefined {
  const k = key(source);
  if (!k) return undefined;
  return (
    library.find((r) => key(r.name) === k) ??
    library.find((r) => {
      const rk = key(r.name);
      return rk.startsWith(k.slice(0, 18)) || k.startsWith(rk.slice(0, 18));
    })
  );
}

let cached: Reading[] | null = null;
/** Every reading in my library, plus any reading quoted in an email that isn't in the library. */
export function readings(): Reading[] {
  if (cached) return cached;
  const m = new Map<string, Reading>();
  for (const r of library) {
    const slug = slugify(r.name);
    const prev = m.get(slug);
    if (prev) {
      // same reading saved twice (e.g. "X" and "X (1)"): merge, without repeating identical notes
      const seen = new Set(prev.pointers.map((p) => p.t));
      prev.pointers = [...prev.pointers, ...r.pointers.filter((p) => !seen.has(p.t))];
      continue;
    }
    m.set(slug, { slug, name: r.name, kind: r.kind, tags: r.tags, pointers: r.pointers, notes: [], last: "" });
  }
  for (const c of cards) {
    if (c.theme !== "my-notes") continue;
    const lib = matchLibrary(c.source);
    const slug = lib ? slugify(lib.name) : slugify(c.source || "Other notes");
    if (!m.has(slug))
      m.set(slug, { slug, name: c.source || "Other notes", kind: "Other", tags: [], pointers: [], notes: [], last: "" });
    const r = m.get(slug)!;
    r.notes.push(c);
    for (const t of c.tags ?? []) if (!r.tags.includes(t)) r.tags.push(t);
    if (c.date > r.last) r.last = c.date;
  }
  cached = [...m.values()].sort(
    (a, b) => b.pointers.length + b.notes.length - (a.pointers.length + a.notes.length) || a.name.localeCompare(b.name),
  );
  return cached;
}

/** The reading page a note's source links to. */
export function readingSlugFor(source: string): string {
  const lib = matchLibrary(source);
  return slugify(lib ? lib.name : source);
}

export const READING_KINDS = ["Books", "Reports", "Podcasts & talks", "Research papers", "My general notes", "Company notes", "Other"];

export function shortsPool(): Card[] {
  return cards.filter((c) => c.theme !== "new-products" && (c.sharp || c.figure || c.theme === "costs"));
}
