"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadCards, niceDate, Slim, THEME_NAMES, TYPE_NAMES } from "@/lib/slim";

const SHORT_THEMES = Object.keys(THEME_NAMES).filter((t) => t !== "new-products");

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function ShortsClient() {
  const [all, setAll] = useState<Slim[] | null>(null);
  const [theme, setTheme] = useState("");
  const [i, setI] = useState(0);
  const startX = useRef<number | null>(null);

  useEffect(() => {
    loadCards().then(setAll);
  }, []);

  const pool = useMemo(
    () =>
      (all ?? []).filter(
        (c) =>
          c.t !== "new-products" &&
          (theme ? c.t === theme : c.t !== "funding") &&
          (c.x || c.b),
      ),
    [all, theme],
  );

  const deck = useMemo(() => shuffle(pool), [pool]);
  const pick = (t: string) => {
    setTheme(t);
    setI(0);
  };

  const next = useCallback(() => setI((n) => Math.min(n + 1, Math.max(deck.length - 1, 0))), [deck.length]);
  const prev = useCallback(() => setI((n) => Math.max(n - 1, 0)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "j") next();
      if (e.key === "ArrowLeft" || e.key === "k") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const c = deck[i];

  return (
    <div className="shorts">
      <h1>Shorts</h1>
      <div className="filters" style={{ marginBottom: 14 }}>
        <button className={!theme ? "on" : ""} onClick={() => pick("")}>
          All
        </button>
        {SHORT_THEMES.map((t) => (
          <button key={t} className={theme === t ? "on" : ""} onClick={() => pick(t)}>
            {THEME_NAMES[t]}
          </button>
        ))}
      </div>

      {!all && <p className="note">Loading…</p>}
      {c && (
        <div
          className="big-card"
          onTouchStart={(e) => (startX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (startX.current === null) return;
            const dx = e.changedTouches[0].clientX - startX.current;
            if (dx < -40) next();
            if (dx > 40) prev();
            startX.current = null;
          }}
        >
          <div>
            <div className="lab">
              {THEME_NAMES[c.t]}
              {c.c && c.c !== THEME_NAMES[c.t] ? ` · ${c.c}` : ""}
            </div>
            <div className="line">{c.t === "my-notes" ? c.h : c.x || c.h}</div>
            {c.t === "my-notes" ? (
              <>
                <p className="detail">
                  <i>&ldquo;{c.b.length > 260 ? c.b.slice(0, 257).trimEnd() + "…" : c.b}&rdquo;</i>
                </p>
                {c.m && <p className="detail">{c.m}</p>}
              </>
            ) : (
              !c.x && c.b && <p className="detail">{c.b.length > 260 ? c.b.slice(0, 257).trimEnd() + "…" : c.b}</p>
            )}
            {c.k && (
              <p className="detail note">
                <b>Why it matters:</b> {c.k}
              </p>
            )}
          </div>
          <div className="src">
            {c.s ? `${c.t === "my-notes" ? "From " : ""}${c.s} · ` : ""}
            <Link href={`/day/${c.d}`}>
              {TYPE_NAMES[c.y]}, {niceDate(c.d)}
            </Link>
            {c.u && (
              <>
                {" · "}
                <a href={c.u} target="_blank" rel="noreferrer">
                  source
                </a>
              </>
            )}
          </div>
        </div>
      )}
      {deck.length > 0 && (
        <>
          <div className="controls">
            <button className="btn ghost" onClick={prev} disabled={i === 0}>
              ← Prev
            </button>
            <span className="count">
              {i + 1} of {deck.length}
            </span>
            <button className="btn" onClick={next} disabled={i >= deck.length - 1}>
              Next →
            </button>
          </div>
          <p className="hint">Swipe on a phone, or use the ← → keys. The order is shuffled on each visit.</p>
        </>
      )}
    </div>
  );
}
