// The lock on "All my notes". Everything else on the site is open; my full reading notes need a password.
// NOTES_PASSWORD is set in .env.local and in Vercel. Without it, the notes stay locked for everyone.
import { createHmac, timingSafeEqual } from "node:crypto";

export const NOTES_COOKIE = "dr_notes";
export const NOTES_MAX_AGE = 60 * 60 * 24 * 30; // stay unlocked for 30 days on that browser

/** The cookie value for the current password. Changing the password logs every browser out. */
export function notesToken(): string | null {
  const pw = process.env.NOTES_PASSWORD;
  if (!pw) return null;
  return createHmac("sha256", pw).update("daily-reader-notes").digest("hex");
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordOk(given: string): boolean {
  const pw = process.env.NOTES_PASSWORD;
  return !!pw && same(given, pw);
}

/** True when the request carries a valid unlock cookie. */
export function unlocked(req: Request): boolean {
  const token = notesToken();
  if (!token) return false;
  const raw = req.headers.get("cookie") ?? "";
  const value = raw
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${NOTES_COOKIE}=`))
    ?.slice(NOTES_COOKIE.length + 1);
  return !!value && same(value, token);
}
