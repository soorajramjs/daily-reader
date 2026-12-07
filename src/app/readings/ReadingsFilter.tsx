"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Row = { slug: string; name: string; kind: string; count: number; emailed: number; tags: string[] };

export default function ReadingsFilter({ rows, kinds }: { rows: Row[]; kinds: string[] }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const shown = useMemo(() => {
    const w = q.toLowerCase().trim();
    return rows.filter(
      (r) =>
        (!kind || r.kind === kind) &&
        (!w || r.name.toLowerCase().includes(w) || r.tags.some((t) => t.toLowerCase().includes(w))),
    );
  }, [rows, q, kind]);
  const present = kinds.filter((k) => rows.some((r) => r.kind === k));

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find a reading or a topic: e.g. pricing, quick commerce, Kahneman"
          aria-label="Find a reading"
        />
        <div className="filters">
          <button className={!kind ? "on" : ""} onClick={() => setKind("")}>
            All <span>{rows.length}</span>
          </button>
          {present.map((k) => (
            <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>
              {k} <span>{rows.filter((r) => r.kind === k).length}</span>
            </button>
          ))}
        </div>
      </div>
      {shown.map((r) => (
        <div key={r.slug} className="reading-row">
          <Link href={`/readings/${r.slug}`} className="name">
            {r.name}
          </Link>
          <span className="meta-inline">
            {r.kind} · {r.count} {r.count === 1 ? "note" : "notes"}
            {r.emailed > 0 && <b> · {r.emailed} in the Daily Reader</b>}
          </span>
          {r.tags.length > 0 && <div className="note">{r.tags.join(" · ")}</div>}
        </div>
      ))}
      {shown.length === 0 && <p className="note">No reading matches. Try another word.</p>}
    </>
  );
}
