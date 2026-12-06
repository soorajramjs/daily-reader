import Link from "next/link";
import { notFound } from "next/navigation";
import CardItem from "@/components/CardItem";
import { cardsOf, editions, groupBy, longDate, THEMES, THEME_ORDER } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return editions.map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ed = editions.find((e) => e.id === id);
  return { title: ed ? `${ed.name}, ${longDate(ed.date)}` : "Edition" };
}

export default async function EditionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ed = editions.find((e) => e.id === id);
  if (!ed) notFound();
  const groups = groupBy(cardsOf(ed.id), (c) => c.theme).sort(
    (a, b) => THEME_ORDER.indexOf(a[0]) - THEME_ORDER.indexOf(b[0]),
  );
  return (
    <div className="page narrow">
      <div className="meta">
        <Link href={`/day/${ed.date}`}>← {longDate(ed.date)}</Link>
      </div>
      <h1>{ed.name}</h1>
      <div className="meta">
        {longDate(ed.date)} · {ed.count} items{ed.consolidated ? " · consolidated edition" : ""}
      </div>
      {ed.summary && <p className="summary">{ed.summary}</p>}
      <div className="filters">
        {groups.map(([t, list]) => (
          <a key={t} href={`#${t}`}>
            {THEMES[t]} <span>{list.length}</span>
          </a>
        ))}
      </div>
      {groups.map(([t, list]) => (
        <section key={t} id={t}>
          <h2 className="group-h">{THEMES[t]}</h2>
          {t === "new-products"
            ? groupBy(list, (c) => c.section).map(([sec, l]) => (
                <div key={sec}>
                  <div className="lab" style={{ marginTop: 14 }}>
                    {sec}
                  </div>
                  {l.map((c) => (
                    <CardItem key={c.id} card={c} showTheme={false} />
                  ))}
                </div>
              ))
            : list.map((c) => <CardItem key={c.id} card={c} showTheme={false} />)}
        </section>
      ))}
    </div>
  );
}
