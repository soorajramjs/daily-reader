import Link from "next/link";
import { notFound } from "next/navigation";
import CardItem from "@/components/CardItem";
import { readings } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return readings().map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: readings().find((r) => r.slug === slug)?.name ?? "Reading" };
}

export default async function ReadingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = readings().find((x) => x.slug === slug);
  if (!r) notFound();
  return (
    <div className="page narrow">
      <div className="meta">
        <Link href="/readings">← More of own readings</Link>
      </div>
      <h1>{r.name}</h1>
      <p className="lede">
        {r.notes.length} {r.notes.length === 1 ? "note" : "notes"} shared so far
        {r.tags.length ? ` · ${r.tags.slice(0, 6).join(" · ")}` : ""}
      </p>
      {r.notes.map((c) => (
        <CardItem key={c.id} card={c} showDate showReading={false} />
      ))}
    </div>
  );
}
