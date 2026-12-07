import Link from "next/link";
import { readings, shortDate } from "@/lib/data";

export const metadata = { title: "More of own readings" };

export default function ReadingsPage() {
  const all = readings();
  const total = all.reduce((n, r) => n + r.notes.length, 0);
  return (
    <div className="page narrow">
      <h1>More of own readings</h1>
      <p className="lede">
        The books, reports, talks and papers behind the &ldquo;From my notes&rdquo; section: {total} notes from{" "}
        {all.length} readings, each in my own words. Pick a reading to see every note from it.
      </p>
      {all.map((r) => (
        <div key={r.slug} className="theme-row">
          <h2>
            <Link href={`/readings/${r.slug}`}>{r.name}</Link>{" "}
            <span>
              · {r.notes.length} {r.notes.length === 1 ? "note" : "notes"}
            </span>
          </h2>
          {r.tags.length > 0 && <div className="note">{r.tags.slice(0, 5).join(" · ")}</div>}
          <ul>
            {r.notes.slice(0, 3).map((c) => (
              <li key={c.id}>{c.headline}</li>
            ))}
          </ul>
          <div className="src">Last shared {shortDate(r.last)}</div>
        </div>
      ))}
    </div>
  );
}
