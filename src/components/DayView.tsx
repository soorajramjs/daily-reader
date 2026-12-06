import Link from "next/link";
import { cardsOf, editionsOn, groupBy, longDate, THEMES, THEME_ORDER } from "@/lib/data";
import CardItem from "./CardItem";
import DaySidebar from "./DaySidebar";
import RightRail from "./RightRail";

const LAUNCH_PREVIEW = 8;

export default function DayView({ date }: { date: string }) {
  const eds = editionsOn(date);
  return (
    <div className="page three">
      <DaySidebar current={date} />
      <main>
        <h1>{longDate(date)}</h1>
        {eds.map((ed) => {
          const cs = cardsOf(ed.id);
          const groups = groupBy(cs, (c) => c.theme).sort(
            (a, b) => THEME_ORDER.indexOf(a[0]) - THEME_ORDER.indexOf(b[0]),
          );
          return (
            <section key={ed.id} className="edition" id={ed.id}>
              <div className="meta">
                <b>{ed.name}</b>
                {ed.consolidated ? " · consolidated edition" : ""} · {ed.count} items ·{" "}
                <Link href={`/edition/${ed.id}`}>open full edition</Link>
              </div>
              {ed.summary && <p className="summary">{ed.summary}</p>}
              {groups.length > 1 && (
                <div className="filters">
                  {groups.map(([t, list]) => (
                    <a key={t} href={`#${ed.id}-${t}`}>
                      {THEMES[t]} <span>{list.length}</span>
                    </a>
                  ))}
                </div>
              )}
              {groups.map(([t, list]) => {
                const shown = t === "new-products" ? list.slice(0, LAUNCH_PREVIEW) : list;
                return (
                  <div key={t} id={`${ed.id}-${t}`} className="group">
                    <h2 className="group-h">{THEMES[t]}</h2>
                    {shown.map((c) => (
                      <CardItem key={c.id} card={c} showTheme={false} />
                    ))}
                    {shown.length < list.length && (
                      <Link className="more" href={`/edition/${ed.id}#${t}`}>
                        All {list.length} launches in this edition →
                      </Link>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
      </main>
      <RightRail seed={date} />
    </div>
  );
}
