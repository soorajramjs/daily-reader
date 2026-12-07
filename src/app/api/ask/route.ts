import { NextResponse } from "next/server";
import { cards, THEMES, TYPE_NAME, type Card } from "@/lib/data";

export const runtime = "nodejs";

const STOP = new Set(
  "the a an and or of to in on for is are was were be by with at from as it its this that what which who how why when did do does have has i my me about any all".split(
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

function retrieve(question: string, k = 10): Card[] {
  const ws = question
    .toLowerCase()
    .split(/[^a-z0-9₹$%.-]+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    // crude stemming so "squeezed" finds "squeeze" and "categories" finds "category"
    .map((w) => (w.length >= 7 ? w.slice(0, -3) : w.length >= 5 && w.endsWith("s") ? w.slice(0, -1) : w));
  if (!ws.length) return [];
  return cards
    .filter((c) => c.theme !== "new-products" || /product|launch|app|tool/i.test(question))
    .map((c) => {
      const head = c.headline.toLowerCase();
      const hay = `${c.headline} ${c.body} ${c.take ?? ""} ${c.meaning ?? ""} ${c.section} ${c.source}`.toLowerCase();
      let score = 0;
      for (const w of ws) {
        if (head.includes(w)) score += 3;
        else if (hay.includes(w)) score += 1;
      }
      return { c, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.c.date.localeCompare(a.c.date))
    .slice(0, k)
    .map((x) => x.c);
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

  const found = retrieve(q);
  if (!found.length) {
    return NextResponse.json({
      answer: "None of the editions so far cover this. Try different words, or search All insights.",
      cites: [],
    });
  }

  const context = found
    .map(
      (c, i) =>
        `[${i + 1}] ${c.date} · ${TYPE_NAME[c.type]} · ${THEMES[c.theme]}\n${c.headline}\n${c.theme === "my-notes" ? `Note from "${c.source}": ` : ""}${c.body}${c.meaning ? `\nWhat it means: ${c.meaning}` : ""}${c.take ? `\nWhy it matters: ${c.take}` : ""}`,
    )
    .join("\n\n");

  const system =
    "You answer questions using ONLY the numbered items given. Plain English, short bullet points, no hype. " +
    "Cite items like [2] after each point. Keep every number exactly as written. " +
    "If the items don't answer the question, say so plainly instead of guessing. Never add outside facts.";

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
    return NextResponse.json({
      answer,
      cites: found.map((c, i) => ({ n: i + 1, date: c.date, type: TYPE_NAME[c.type], headline: c.headline, url: c.url })),
    });
  } catch {
    return NextResponse.json({ error: "busy", message: "Couldn't reach the AI. Try again shortly." }, { status: 503 });
  }
}
