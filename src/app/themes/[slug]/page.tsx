import Link from "next/link";
import { notFound } from "next/navigation";
import CardItem from "@/components/CardItem";
import { cardsInTheme, groupBy, monthOf, THEMES, THEME_ORDER } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return THEME_ORDER.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: THEMES[slug] ?? "Theme" };
}

export default async function ThemePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ section?: string }>;
}) {
  const { slug } = await params;
  if (!THEMES[slug]) notFound();
  const all = cardsInTheme(slug);
  const sections = groupBy(all, (c) => c.section || THEMES[slug])
    .map(([s, l]) => [s, l.length] as const)
    .sort((a, b) => b[1] - a[1]);
  const { section } = await searchParams;
  const list = section ? all.filter((c) => (c.section || THEMES[slug]) === section) : all;
  const byMonth = groupBy(list, (c) => monthOf(c.date));
  const showSections = sections.length > 1 && sections.length <= 40;

  return (
    <div className="page narrow">
      <div className="meta">
        <Link href="/themes">← All themes</Link>
      </div>
      <h1>{THEMES[slug]}</h1>
      <p className="lede">
        {all.length} items from every edition, newest first, in one place.{" "}
        <Link href={`/insights?theme=${slug}`}>Search within this theme →</Link>
      </p>
      {showSections && (
        <div className="filters">
          <Link href={`/themes/${slug}`} className={!section ? "on" : ""}>
            All <span>{all.length}</span>
          </Link>
          {sections.slice(0, 16).map(([s, n]) => (
            <Link
              key={s}
              href={`/themes/${slug}?section=${encodeURIComponent(s)}`}
              className={section === s ? "on" : ""}
            >
              {s} <span>{n}</span>
            </Link>
          ))}
        </div>
      )}
      {byMonth.map(([month, cs]) => (
        <section key={month}>
          <h2 className="month-h">
            {month} <span>· {cs.length}</span>
          </h2>
          {cs.map((c) => (
            <CardItem key={c.id} card={c} showDate showTheme={false} />
          ))}
        </section>
      ))}
    </div>
  );
}
