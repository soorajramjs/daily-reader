import Link from "next/link";
import { cardsInTheme, editions, THEMES, THEME_ORDER, monthOf } from "@/lib/data";

export const metadata = { title: "Themes" };

const BLURB: Record<string, string> = {
  "fmcg-consumer": "Results, deals, regulation and shopper shifts in packaged goods and consumer brands.",
  "ecommerce-ai": "Marketplaces, quick commerce, payments and the AI companies reshaping them.",
  "ads-launches": "New campaigns, ambassadors and brand launches.",
  costs: "Monthly wholesale prices read for FMCG: what got costlier, who is squeezed, who has raised prices.",
  funding: "Every round reported: Indian consumer and tech, plus big international ones.",
  research: "Peer-reviewed papers on consumers, marketing and AI, in plain English.",
  "search-spikes": "What people searched for across India and 12 other markets, and why.",
  "new-products": "Featured Product Hunt launches, grouped by kind.",
  "my-notes": "Notes from my own reading library, exactly as I wrote them, with what each means. See More of own readings.",
};

export default function ThemesPage() {
  const first = editions[editions.length - 1]?.date;
  const last = editions[0]?.date;
  return (
    <div className="page narrow">
      <h1>Themes</h1>
      <p className="lede">
        Everything consolidated by topic, across every edition from {first ? monthOf(first) : ""} to{" "}
        {last ? monthOf(last) : ""}. Read a theme start to finish instead of day by day.
      </p>
      {THEME_ORDER.map((t) => {
        const cs = cardsInTheme(t);
        return (
          <div key={t} className="theme-row">
            <h2>
              <Link href={`/themes/${t}`}>{THEMES[t]}</Link> <span>· {cs.length} items</span>
            </h2>
            <div className="note">{BLURB[t]}</div>
            <ul>
              {cs.slice(0, 3).map((c) => (
                <li key={c.id}>{c.headline}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
