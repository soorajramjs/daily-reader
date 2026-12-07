/** Shape of public/cards.json (written by scripts/sync.py), used by client pages. */
export type Slim = {
  id: string;
  d: string; // date
  t: string; // theme
  e: string; // edition id
  y: "dr" | "lp" | "cw";
  h: string; // headline
  b: string; // body
  s: string; // source
  u: string; // url
  x: string; // sharp line (AI)
  k: string; // why it matters
  f: string; // figure
  c: string; // section (for notes: the reading)
  m: string; // what it means (notes)
  n: string; // connects to my notes (news)
};

let cache: Promise<Slim[]> | null = null;
export function loadCards(): Promise<Slim[]> {
  if (!cache) cache = fetch("/cards.json").then((r) => r.json());
  return cache;
}

export const THEME_NAMES: Record<string, string> = {
  "fmcg-consumer": "FMCG & Consumer",
  "ecommerce-ai": "E-commerce & AI",
  "ads-launches": "Ads & Brand Launches",
  costs: "Costs & Commodities",
  funding: "Funding",
  research: "Research",
  "search-spikes": "What People Search",
  "new-products": "New Products",
  "my-notes": "From My Notes",
};

export const TYPE_NAMES = { dr: "Daily Reader", lp: "Launch Pad", cw: "Commodity Watch" } as const;

const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const niceDate = (iso: string) => fmt.format(new Date(iso + "T00:00:00Z"));
