import { NextResponse } from "next/server";
import { NOTES_COOKIE, NOTES_MAX_AGE, notesToken, passwordOk } from "@/lib/notes-lock";

export const runtime = "nodejs";

// Slow down guessing: 5 tries a minute per visitor (per instance).
const tries = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (tries.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  tries.set(ip, recent);
  return recent.length > 5;
}

/** Unlock: { password } -> sets the notes cookie. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return NextResponse.json({ message: "Too many tries. Wait a minute." }, { status: 429 });
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  const token = notesToken();
  if (!token) return NextResponse.json({ message: "The notes are locked on this site." }, { status: 403 });
  if (!passwordOk(String(password ?? ""))) return NextResponse.json({ message: "Wrong password." }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(NOTES_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: NOTES_MAX_AGE,
  });
  return res;
}

/** Lock again on this browser. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(NOTES_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
