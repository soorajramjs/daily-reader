"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { loadCards, niceDate, Slim, THEME_NAMES, TYPE_NAMES } from "@/lib/slim";

const PAGE = 50;

function words(q: string) {
  return q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
}

export default function InsightsClient() {
  const params = useSearchParams();
  const router = useRouter();
  const [all, setAll] = useState<Slim[] | null>(null);
  const [q, setQ] = useState(params.get("q") ?? "");
  const theme = params.get("theme") ?? "";
  const type = params.get("type") ?? "";
  const month = params.get("month") ?? "";
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    loadCards().then(setAll);
  }, []);

  function setParam(key: string, value: string) {
    const p = new URLSearchParams(params.toString());
    if (value) p.set(key, value);
    else p.delete(key);
    router.replace(`/insights?${p.toString()}`, { scroll: false });
    setShown(PAGE);
  }

  const months = useMemo(() => [...new Set((all ?? []).map((c) => c.d.slice(0, 7)))], [all]);

  const results = useMemo(() => {
    if (!all) return [];
    const ws = words(q);
    let list = all.filter(
      (c) => (!theme || c.t === theme) && (!type || c.y === type) && (!month || c.d.startsWith(month)),
    );
    if (ws.length) {
      list = list
        .map((c) => {
          const hay = `${c.h} ${c.b} ${c.s} ${c.c} ${c.k} ${c.m} ${c.n}`.toLowerCase();
          const head = c.h.toLowerCase();
          let score = 0;
          for (const w of ws) {
            if (!hay.includes(w)) return null;
            score += head.includes(w) ? 3 : 1;
          }
          return { c, score };
        })
        .filter((x): x is { c: Slim; score: number } => x !== null)
        .sort((a, b) => b.score - a.score || b.c.d.localeCompare(a.c.d))
        .map((x) => x.c);
    }
    return list;
  }, [all, q, theme, type, month]);

  const monthName = (ym: string) =>
    new Date(ym + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setParam("q", q.trim());
        }}
      >
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setShown(PAGE);
          }}
          placeholder="Search: e.g. quick commerce margins, palm oil, Series A beauty"
          aria-label="Search"
        />
        <div className="row">
          <select value={theme} onChange={(e) => setParam("theme", e.target.value)} aria-label="Theme">
            <option value="">All themes</option>
            {Object.entries(THEME_NAMES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select value={type} onChange={(e) => setParam("type", e.target.value)} aria-label="Email">
            <option value="">All emails</option>
            {Object.entries(TYPE_NAMES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select value={month} onChange={(e) => setParam("month", e.target.value)} aria-label="Month">
            <option value="">All months</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthName(m)}
              </option>
            ))}
          </select>
          <span className="count">{all ? `${results.length} items` : "Loading…"}</span>
        </div>
      </form>

      {results.slice(0, shown).map((c) => (
        <article key={c.id} className="item">
          <div className="lab">
            {THEME_NAMES[c.t]}
            {c.c && c.c !== THEME_NAMES[c.t] ? ` · ${c.c}` : ""}
          </div>
          <h3>
            {c.u ? (
              <a className="plain" href={c.u} target="_blank" rel="noreferrer">
                {c.h}
              </a>
            ) : (
              c.h
            )}
          </h3>
          {c.b && (c.t === "my-notes" ? <blockquote>{c.b}</blockquote> : <p>{c.b}</p>)}
          {c.m && (
            <p>
              <b>What it means:</b> {c.m}
            </p>
          )}
          {c.k && (
            <p className="take">
              <span>Why it matters:</span> {c.k}
            </p>
          )}
          {c.n && (
            <p className="connects">
              <span>Connects to my notes:</span> {c.n}
            </p>
          )}
          <div className="src">
            {c.s ? `${c.t === "my-notes" ? "From " : ""}${c.s} · ` : ""}
            <Link href={`/day/${c.d}`}>
              {niceDate(c.d)}, {TYPE_NAMES[c.y]}
            </Link>
          </div>
        </article>
      ))}
      {results.length > shown && (
        <button className="btn ghost" style={{ marginTop: 16 }} onClick={() => setShown(shown + PAGE)}>
          Show {Math.min(PAGE, results.length - shown)} more
        </button>
      )}
      {all && results.length === 0 && <p className="note">Nothing matches. Try fewer words or clear a filter.</p>}
    </>
  );
}
