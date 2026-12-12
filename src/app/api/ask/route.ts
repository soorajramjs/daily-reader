import { NextResponse } from "next/server";
import { cards, readings, THEMES, TYPE_NAME } from "@/lib/data";
import { unlocked } from "@/lib/notes-lock";

export const runtime = "nodejs";

const STOP = new Set(
  "the a an and or of to in on for is are was were be by with at from as it its this that what which who how why when did do does have has i my me about any all tell something give some more much there their them they into than then also".split(
    " ",
  ),
);

// Very small per-instance rate limit: 8 questions a minute per visitor.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 8;
}

/** One searchable item: an emailed card, or a note from the reading library. */
type Doc = {
  kind: "email" | "library";
  head: string; // headline, or the reading's name for a library note
  hay: string; // everything searchable, lowercased
  context: string; // what the model sees
  cite: { label: string; title: string; href: string; url: string };
};

let docs: Doc[] | null = null;
function index(): Doc[] {
  if (docs) return docs;
  const out: Doc[] = [];
  for (const c of cards) {
    if (c.theme === "new-products") continue;
    out.push({
      kind: "email",
      head: c.headline.toLowerCase(),
      hay: `${c.headline} ${c.body} ${c.take ?? ""} ${c.meaning ?? ""} ${c.section} ${c.source} ${c.connects ?? ""}`.toLowerCase(),
      context:
        `${c.date} · ${TYPE_NAME[c.type]} · ${THEMES[c.theme]}\n${c.headline}\n` +
        `${c.theme === "my-notes" ? `Note from "${c.source}": ` : ""}${c.body}` +
        `${c.meaning ? `\nWhat it means: ${c.meaning}` : ""}${c.take ? `\nWhy it matters: ${c.take}` : ""}`,
      cite: { label: `${TYPE_NAME[c.type]} · ${c.date}`, title: c.headline, href: `/day/${c.date}`, url: c.url },
    });
  }
  for (const r of readings()) {
    for (const p of r.pointers) {
      const text = p.t.length > 700 ? p.t.slice(0, 700) + "…" : p.t;
      out.push({
        kind: "library",
        head: r.name.toLowerCase(),
        hay: `${r.name} ${p.s} ${p.g.join(" ")} ${p.t}`.toLowerCase(),
        context: `My reading notes · "${r.name}"${p.s ? ` · ${p.s}` : ""}\n${text}`,
        cite: {
          label: `My readings · ${r.name}`,
          title: text.split("\n")[0].slice(0, 160),
          href: `/readings/${r.slug}`,
          url: "",
        },
      });
    }
  }
  docs = out;
  return out;
}

function words(question: string): string[] {
  return [
    ...new Set(
      question
        .toLowerCase()
        .split(/[^a-z0-9₹$%.-]+/)
        .filter((w) => w.length > 2 && !STOP.has(w))
        // crude stemming so "squeezed" finds "squeeze" and "categories" finds "category"
        .map((w) => (w.length >= 7 ? w.slice(0, -3) : w.length >= 5 && w.endsWith("s") ? w.slice(0, -1) : w)),
    ),
  ];
}

/** Rare words count more than common ones (e.g. "rural" beats "india"). */
function retrieve(question: string, withLibrary: boolean): Doc[] {
  const ws = words(question);
  if (!ws.length) return [];
  const all = withLibrary ? index() : index().filter((d) => d.kind === "email");
  const idf = new Map(ws.map((w) => [w, Math.log(1 + all.length / (1 + all.filter((d) => d.hay.includes(w)).length))]));
  const scored = all
    .map((d) => {
      let score = 0;
      let matched = 0;
      for (const w of ws) {
        if (!d.hay.includes(w)) continue;
        matched++;
        score += idf.get(w)! * (d.head.includes(w) ? 2 : 1);
      }
      // reward items that match several of the question's words, not just one
      return { d, score: score * (matched / ws.length + 0.5) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const pick = (kind: Doc["kind"], n: number) => scored.filter((x) => x.d.kind === kind).slice(0, n).map((x) => x.d);
  // a balance of emailed items (dated, sourced) and my own reading notes (deeper context, only when unlocked)
  return [...pick("email", 6), ...pick("library", 8)];
}

export async function POST(req: Request) {
  const url = process.env.SWITCHBOARD_URL;
  const key = process.env.SWITCHBOARD_KEY;
  if (!url || !key) {
    return NextResponse.json({ error: "off", message: "Ask isn't switched on for this site yet." }, { status: 503 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) {
    return NextResponse.json({ error: "slow", message: "Too many questions in a minute. Try again shortly." }, { status: 429 });
  }
  const { question } = (await req.json().catch(() => ({}))) as { question?: string };
  const q = (question ?? "").trim().slice(0, 400);
  if (q.length < 4) return NextResponse.json({ error: "empty", message: "Ask a fuller question." }, { status: 400 });

  const found = retrieve(q, unlocked(req));
  if (!found.length) {
    return NextResponse.json({
      answer: "Nothing in the editions or my readings covers this. Try different words, or search All insights.",
      cites: [],
    });
  }

  const context = found.map((d, i) => `[${i + 1}] ${d.context}`).join("\n\n");
  const system =
    "You answer questions using ONLY the numbered items given. Some are news items from the Daily Reader emails; " +
    "others are my own notes from books, reports and talks. Plain English, short bullet points, no hype. " +
    "Group related points, lead with the most useful ones, and cite items like [2] after each point. " +
    "Keep every number exactly as written. If the items don't answer the question, say so plainly instead of guessing. " +
    "Never add outside facts.";

  try {
    const res = await fetch(url.replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "smart",
        messages: [
          { role: "system", content: system },
          { role: "user", content: `Items:\n\n${context}\n\nQuestion: ${q}` },
        ],
      }),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "busy", message: "The AI is busy right now. Try again in a minute." },
        { status: 503 },
      );
    }
    const out = await res.json();
    const answer: string = out?.choices?.[0]?.message?.content ?? "";
    return NextResponse.json({ answer, cites: found.map((d, i) => ({ n: i + 1, ...d.cite })) });
  } catch {
    return NextResponse.json({ error: "busy", message: "Couldn't reach the AI. Try again shortly." }, { status: 503 });
  }
}
