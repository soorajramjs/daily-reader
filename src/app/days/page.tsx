import Link from "next/link";
import { allDates, editionsOn, groupBy, monthOf, shortDate } from "@/lib/data";

export const metadata = { title: "All days" };

export default function DaysPage() {
  const byMonth = groupBy(allDates(), monthOf);
  return (
    <div className="page narrow">
      <h1>All days</h1>
      <p className="lede">Every edition, newest first. Click a day to read it.</p>
      {byMonth.map(([month, dates]) => (
        <section key={month}>
          <h2 className="month-h">{month}</h2>
          {dates.map((d) => {
            const eds = editionsOn(d);
            const lead = eds.find((e) => e.summary)?.summary ?? "";
            return (
              <div key={d} className="day-row">
                <div className="d">
                  <Link href={`/day/${d}`}>{shortDate(d)}</Link>
                </div>
                <div>
                  <div className="meta">{eds.map((e) => `${e.name} (${e.count})`).join(" · ")}</div>
                  {lead && <p>{lead.length > 220 ? lead.slice(0, 217).trimEnd() + "…" : lead}</p>}
                </div>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
