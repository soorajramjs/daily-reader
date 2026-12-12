"use client";

import { useCallback, useEffect, useState } from "react";
import type { Pointer } from "@/lib/data";

/** "All my notes from this reading": fetched only after the password is given, never baked into the page. */
export default function LockedNotes({ slug, count }: { slug: string; count: number }) {
  const [pointers, setPointers] = useState<Pointer[] | null>(null);
  const [state, setState] = useState<"loading" | "locked" | "open">("loading");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/notes/${slug}`, { cache: "no-store" }).catch(() => null);
    if (res?.ok) {
      setPointers(((await res.json()) as { pointers: Pointer[] }).pointers);
      setState("open");
    } else setState("locked");
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw }),
    }).catch(() => null);
    if (res?.ok) {
      setPw("");
      load();
    } else setMsg(((await res?.json().catch(() => null)) as { message?: string } | null)?.message ?? "Couldn't unlock.");
  }

  async function lock() {
    await fetch("/api/notes", { method: "DELETE" }).catch(() => null);
    setPointers(null);
    setState("locked");
  }

  if (state === "loading") return <p className="src">Checking…</p>;

  if (state === "locked")
    return (
      <form className="ask" onSubmit={unlock}>
        <p className="lede">
          {count} notes in my own words. They&rsquo;re private: enter the password to read them.
        </p>
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="Password"
          autoComplete="current-password"
          className="lock-input"
        />
        <button type="submit" disabled={!pw}>
          Unlock
        </button>
        {msg && <small>{msg}</small>}
      </form>
    );

  const list = pointers ?? [];
  const groups = new Map<string, Pointer[]>();
  for (const p of list) groups.set(p.s, [...(groups.get(p.s) ?? []), p]);
  const sections = [...groups.entries()];
  const hasSections = sections.length > 1;

  return (
    <div>
      {sections.map(([sec, ps], i) => (
        <div key={`${sec}-${i}`}>
          {hasSections && sec && <h3 className="sub-h">{sec}</h3>}
          <ol className="pointers">
            {ps.map((p, j) => (
              <li key={j}>
                <div className="ptext">{p.t}</div>
                {p.g.length > 0 && <div className="src">{p.g.slice(0, 4).join(" · ")}</div>}
              </li>
            ))}
          </ol>
        </div>
      ))}
      <button className="btn ghost" onClick={lock}>
        Lock notes on this browser
      </button>
    </div>
  );
}
