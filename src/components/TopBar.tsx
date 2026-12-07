"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Today", match: (p: string) => p === "/" },
  { href: "/days", label: "Days", match: (p: string) => p.startsWith("/day") || p.startsWith("/edition") },
  { href: "/themes", label: "Themes", match: (p: string) => p.startsWith("/themes") },
  { href: "/insights", label: "All insights", match: (p: string) => p.startsWith("/insights") },
  { href: "/readings", label: "More of own readings", match: (p: string) => p.startsWith("/readings") },
  { href: "/shorts", label: "Shorts", match: (p: string) => p.startsWith("/shorts") },
  { href: "/ask", label: "Ask", match: (p: string) => p.startsWith("/ask") },
];

export default function TopBar() {
  const path = usePathname() || "/";
  return (
    <header className="top">
      <div className="in">
        <Link className="brand" href="/">
          Daily Reader
        </Link>
        <nav className="tabs">
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} className={t.match(path) ? "on" : ""}>
              {t.label}
            </Link>
          ))}
        </nav>
        <form className="search" action="/insights">
          <input name="q" placeholder="Search all editions" aria-label="Search all editions" />
        </form>
      </div>
    </header>
  );
}
