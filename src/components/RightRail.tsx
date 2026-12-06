import Link from "next/link";
import { pickFor, shortsPool, THEMES, TYPE_NAME, shortDate } from "@/lib/data";

export default function RightRail({ seed }: { seed: string }) {
  const card = pickFor(seed, shortsPool());
  return (
    <aside className="right">
      <h4>Shorts</h4>
      {card && (
        <div className="short-card">
          <div className="lab">
            {THEMES[card.theme]} · {TYPE_NAME[card.type]}, {shortDate(card.date)}
          </div>
          <p>{card.sharp || card.headline}</p>
          <div className="nav">
            <span className="src">{card.source}</span>
            <Link href="/shorts">more shorts →</Link>
          </div>
        </div>
      )}
      <h4>Ask the archive</h4>
      <form action="/ask" className="ask">
        <textarea name="q" placeholder="Which categories have raised prices since August?" />
        <button type="submit">Ask</button>
        <small>Answers come only from these editions, and cite them.</small>
      </form>
    </aside>
  );
}
