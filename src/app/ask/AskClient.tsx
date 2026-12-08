"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Cite = { n: number; label: string; title: string; href: string; url: string };

const EXAMPLES = [
  "Which FMCG categories are most squeezed by input costs?",
  "What is happening with quick commerce margins?",
  "Which beauty and personal care brands raised money?",
  "What did research say about how people choose products?",
];

export default function AskClient() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState("");
  const [cites, setCites] = useState<Cite[]>([]);
  const [err, setErr] = useState("");
  const asked = useRef(false);

  async function ask(question: string) {
    if (!question.trim()) return;
    setBusy(true);
    setErr("");
    setAnswer("");
    setCites([]);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.message || "Something went wrong.");
      else {
        setAnswer(data.answer);
        setCites(data.cites || []);
      }
    } catch {
      setErr("Couldn't reach the site. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const initial = params.get("q");
    if (initial && !asked.current) {
      asked.current = true;
      ask(initial);
    }
  }, [params]);

  return (
    <>
      <form
        className="ask-big"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
      >
        <textarea value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a question" />
        <button type="submit" disabled={busy}>
          {busy ? "Thinking…" : "Ask"}
        </button>
      </form>
      {!answer && !err && !busy && (
        <div className="filters">
          {EXAMPLES.map((x) => (
            <button
              key={x}
              onClick={() => {
                setQ(x);
                ask(x);
              }}
            >
              {x}
            </button>
          ))}
        </div>
      )}
      {err && (
        <p className="note">
          {err} Meanwhile, <Link href={`/insights?q=${encodeURIComponent(q)}`}>search All insights</Link>.
        </p>
      )}
      {answer && <div className="answer">{answer}</div>}
      {cites.length > 0 && (
        <>
          <h2 className="group-h">Items used</h2>
          {cites.map((c) => (
            <div key={c.n} className="item">
              <div className="lab">
                [{c.n}] <Link href={c.href}>{c.label}</Link>
              </div>
              <h3>
                {c.url ? (
                  <a className="plain" href={c.url} target="_blank" rel="noreferrer">
                    {c.title}
                  </a>
                ) : (
                  <Link className="plain" href={c.href}>
                    {c.title}
                  </Link>
                )}
              </h3>
            </div>
          ))}
        </>
      )}
    </>
  );
}
