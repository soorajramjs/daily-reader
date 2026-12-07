import { readings, READING_KINDS } from "@/lib/data";
import ReadingsFilter from "./ReadingsFilter";

export const metadata = { title: "More of own readings" };

export default function ReadingsPage() {
  const all = readings();
  const total = all.reduce((n, r) => n + r.pointers.length, 0);
  const rows = all.map((r) => ({
    slug: r.slug,
    name: r.name,
    kind: r.kind,
    count: r.pointers.length || r.notes.length,
    emailed: r.notes.length,
    tags: r.tags.slice(0, 5),
  }));
  return (
    <div className="page narrow">
      <h1>More of own readings</h1>
      <p className="lede">
        My whole reading library: {all.length} books, reports, talks and papers, with {total.toLocaleString("en-IN")}{" "}
        notes in my own words. The ones marked &ldquo;in the Daily Reader&rdquo; have also appeared in an email, with
        what they mean.
      </p>
      <ReadingsFilter rows={rows} kinds={READING_KINDS} />
    </div>
  );
}
