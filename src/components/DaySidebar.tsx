import Link from "next/link";
import { allDates, editionsOn, groupBy, monthOf, shortDate, TYPE_SHORT } from "@/lib/data";

export default function DaySidebar({ current, limit = 40 }: { current?: string; limit?: number }) {
  const dates = allDates().slice(0, limit);
  const byMonth = groupBy(dates, monthOf);
  return (
    <aside className="side">
      {byMonth.map(([month, ds]) => (
        <div key={month}>
          <h4>{month}</h4>
          <ul>
            {ds.map((d) => (
              <li key={d} className={d === current ? "on" : ""}>
                <Link href={`/day/${d}`}>{shortDate(d)}</Link>
                <span>{[...new Set(editionsOn(d).map((e) => TYPE_SHORT[e.type]))].join(" · ")}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <Link href="/days" className="more">
        All days →
      </Link>
      <h4 style={{ marginTop: 20 }}>Key</h4>
      <ul className="key">
        <li>DR · Daily Reader</li>
        <li>LP · Launch Pad</li>
        <li>CW · Commodity Watch</li>
      </ul>
    </aside>
  );
}
