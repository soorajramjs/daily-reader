import { NextResponse } from "next/server";
import { readings } from "@/lib/data";
import { unlocked } from "@/lib/notes-lock";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** All my notes from one reading, only for an unlocked browser. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!unlocked(req)) return NextResponse.json({ locked: true }, { status: 401 });
  const { slug } = await params;
  const r = readings().find((x) => x.slug === slug);
  if (!r) return NextResponse.json({ pointers: [] }, { status: 404 });
  return NextResponse.json({ pointers: r.pointers }, { headers: { "Cache-Control": "private, no-store" } });
}
