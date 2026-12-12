import Link from "next/link";
import { notFound } from "next/navigation";
import CardItem from "@/components/CardItem";
import LockedNotes from "@/components/LockedNotes";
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
        {r.kind} · {r.pointers.length} notes
        {r.notes.length > 0 ? ` · ${r.notes.length} in the Daily Reader` : ""}
        {r.tags.length ? ` · ${r.tags.slice(0, 6).join(", ")}` : ""}
      </p>

      {/* First on the page, so the password box is never buried under the emailed cards. */}
      {r.pointers.length > 0 && (
        <section>
          <h2 className="group-h">All my notes from this reading</h2>
          <LockedNotes slug={r.slug} count={r.pointers.length} />
        </section>
      )}

      {r.notes.length > 0 && (
        <section>
          <h2 className="group-h">In the Daily Reader</h2>
          {r.notes.map((c) => (
            <CardItem key={c.id} card={c} showDate showReading={false} />
          ))}
        </section>
      )}
    </div>
  );
}
