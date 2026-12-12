"""Daily Reader sync.

Reads the three email archives (Daily Reader, Launch Pad, Commodity Watch) from the
archive folder (DR_SOURCE), splits every edition into insight cards and writes JSON into
content/. It only READS the source folder; it never writes there.

    python scripts/sync.py            # parse everything, write content/
    python scripts/sync.py --ai       # also write sharp one-liners via the switchboard
    python scripts/sync.py --check    # print card counts per edition, write nothing

Private library notes ("From your notes", "Connects to your notes") are left out
unless INCLUDE_NOTES is set to True below.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sys
from pathlib import Path

INCLUDE_NOTES = True  # "From your notes" + "Connects to your notes" are published
MAX_AI_PER_RUN = 75  # sync key (SYNC_SWITCHBOARD_KEY) allows 150 a day = two runs; Ask has its own key

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"

# Read keys from .env.local (same file Next.js uses) without needing extra packages.
for _env in (ROOT / ".env.local", ROOT / ".env"):
    if _env.exists():
        for _ln in _env.read_text(encoding="utf-8").splitlines():
            if "=" in _ln and not _ln.lstrip().startswith("#"):
                _k, _v = _ln.split("=", 1)
                os.environ.setdefault(_k.strip(), _v.strip().strip('"'))

# Where the email archive lives. Set DR_SOURCE in .env.local (not committed).
if not os.environ.get("DR_SOURCE"):
    sys.exit("Set DR_SOURCE in .env.local to the folder holding Archive, Launch Pad and Commodity Watch.")
SOURCE = Path(os.environ["DR_SOURCE"])
# The private companion folder (see scripts/pull-private.mjs). Default: daily-reader-private, two levels up.
PRIVATE = Path(os.environ.get("PRIVATE_DIR") or ROOT.parent.parent / "daily-reader-private")

FOLDERS = {"dr": "Archive", "lp": "Launch Pad", "cw": "Commodity Watch"}
EDITION_NAMES = {"dr": "Daily Reader", "lp": "Launch Pad", "cw": "Commodity Watch"}

THEMES = {
    "fmcg-consumer": "FMCG & Consumer",
    "ecommerce-ai": "E-commerce & AI",
    "ads-launches": "Ads & Brand Launches",
    "costs": "Costs & Commodities",
    "funding": "Funding",
    "my-notes": "From My Notes",
    "research": "Research",
    "search-spikes": "What People Search",
    "new-products": "New Products",
}

NEWS_HEADS = {
    "E-COMMERCE & AI": "ecommerce-ai",
    "FMCG & CONSUMER": "fmcg-consumer",
    "ADS & NEW LAUNCHES": "ads-launches",
}

MONTHS = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec"
# "7 Dec 2026", "7 December 2026" or "2026-12-07" (the emails have used both)
DATE_RE = re.compile(rf"\b\d{{1,2}} (?:{MONTHS})[a-z]* 20\d\d\b|\b20\d\d-[01]\d-[0-3]\d\b")
SHORT_DATE_RE = re.compile(rf"\b\d{{1,2}} (?:{MONTHS})\b")
URL_RE = re.compile(r"\((https?://[^)\s]+)\)|(https?://\S+)")
ROMAN_RE = re.compile(r"^(?:#+\s*)?(I|II|III|IV|V|VI)\.\s+(.+)$")


# ---------------------------------------------------------------- helpers
LINK_WORDS = r"(?:link|Read|DOI|See it|Read the story ?→?|Read the paper ?→?|source)"


def clean(text: str) -> str:
    text = re.sub(r"<br\s*/?>", " · ", text)
    text = re.sub(rf"\s*·?\s*\[{LINK_WORDS}\]\((https?://[^)]+)\)\.?", "", text, flags=re.I)
    text = re.sub(r"^#+\s*", "", text.strip())
    text = text.replace("==", "")
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"\1", text)
    text = re.sub(r"(?<!\w)_(?!\s)(.+?)(?<!\s)_(?!\w)", r"\1", text)
    text = re.sub(r"\[([^\]]+)\]\((https?://[^)]+)\)", r"\1", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip(" |-–—").strip()


def first_url(text: str) -> str:
    m = URL_RE.search(text)
    if not m:
        return ""
    return (m.group(1) or m.group(2)).rstrip(").,")


def mentions_notes(text: str) -> bool:
    t = text.lower()
    return any(k in t for k in ("your notes", "your note", "connects:", "connects to your", "of your own notes"))


def card_id(*parts: str) -> str:
    return hashlib.sha1("|".join(parts).encode("utf-8")).hexdigest()[:10]


def lines_of(path: Path) -> list[str]:
    return [ln.rstrip() for ln in path.read_text(encoding="utf-8", errors="replace").splitlines()]


def norm(line: str) -> str:
    return line.strip()


def edition_date(path: Path) -> str:
    return path.name[:10]


def lead_paragraph(lines: list[str]) -> str:
    for raw in lines[:40]:
        s = clean(norm(raw).lstrip("#").strip())
        if len(s) < 120:
            continue
        if s.startswith(("Subject", "Sent", "A daily", "An evening", "India FMCG", "The Launch Pad", "The Daily Reader")):
            continue
        if re.match(r"^\d+ of [\d,]+ notes", s):
            continue
        sentences = re.split(r"(?<=[.!?])\s+", s)
        sentences = [x for x in sentences if "never went out" not in x.lower() and "edition" not in x.lower()]
        if not INCLUDE_NOTES:
            sentences = [x for x in sentences if "note" not in x.lower()]
        return " ".join(sentences).strip()
    return ""


def subject_line(lines: list[str]) -> str:
    for raw in lines[:12]:
        s = norm(raw)
        m = re.search(r"Subject:\s*\"?(.+?)\"?$", s)
        if m:
            parts = [p.strip() for p in clean(m.group(1)).split(" · ")]
            return parts[-1] if parts else ""
    return ""


# ---------------------------------------------------------------- Daily Reader
def split_sections(lines: list[str]) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    current = "_head"
    for raw in lines:
        m = ROMAN_RE.match(norm(raw))
        if m:
            title = m.group(2).lower()
            if "news" in title:
                current = "news"
            elif "raised" in title or "money" in title:
                current = "funding"
            elif "notes" in title:
                current = "notes"
            elif "research" in title:
                current = "research"
            else:
                current = "other"
            out.setdefault(current, [])
            continue
        out.setdefault(current, []).append(raw)
    return out


LIST_ITEM_RE = re.compile(r"^(?:-\s*)?\*\*(?!Connects)(.+?)\*\*\s*(?::|·|—|–|-|\.)\s*(.+)$")


def is_anchor(s: str) -> bool:
    if LIST_ITEM_RE.match(s) and (DATE_RE.search(s) or SHORT_DATE_RE.search(s)):
        return True
    return " · " in s and bool(DATE_RE.search(s)) and ("http" in s)


def parse_news(lines: list[str], date: str, ed_id: str) -> list[dict]:
    cards: list[dict] = []
    theme = "fmcg-consumer"
    items: list[dict] = []
    stripped = [norm(l) for l in lines]
    for i, s in enumerate(stripped):
        head = s.lstrip("#").strip().upper()
        if head in NEWS_HEADS:
            theme = NEWS_HEADS[head]
            if items:
                items[-1]["end"] = i
            continue
        if not is_anchor(s):
            continue
        inline = LIST_ITEM_RE.match(s)
        lead = ""
        if inline:
            headline = inline.group(1)
            rest = inline.group(2)
            source = re.split(r" · |,\s*(?=\d)", rest)[0]
            head_idx = i
            bm = re.match(r"^\[([^\]]+)\]\((https?://[^)]+)\)\.?\s*(.*)$", rest)
            if bm:
                source = re.split(r",| · ", bm.group(1))[0]
                lead = bm.group(3)
            else:
                dm = DATE_RE.search(rest)
                if dm and " · " not in rest[: dm.start()]:
                    lead = rest[dm.end():].lstrip(". ")
        else:
            j = i - 1
            while j >= 0 and not stripped[j]:
                j -= 1
            headline = stripped[j] if j >= 0 else ""
            source = s.split(" · ")[0]
            head_idx = j
        if items and "end" not in items[-1]:
            items[-1]["end"] = head_idx
        items.append({"theme": theme, "headline": headline, "source": source, "url": first_url(s), "start": i + 1, "lead": lead})
    if items and "end" not in items[-1]:
        items[-1]["end"] = len(stripped)

    for it in items:
        body: list[str] = [clean(it["lead"])] if it.get("lead") else []
        connects: list[str] = []
        block = stripped[it["start"]:it["end"]]
        for n, s in enumerate(block):
            if not s or s in ("~", "---"):
                continue
            if mentions_notes(s):
                if INCLUDE_NOTES:
                    connects = [clean(x) for x in block[n:] if x and x not in ("~", "---")]
                break
            if s.startswith(("Five stories", "Three stories", "Consolidated edition", "Up to five")):
                continue
            body.append(clean(s))
        headline = clean(it["headline"])
        if not headline:
            continue
        cards.append({
            "id": card_id(ed_id, headline),
            "theme": it["theme"],
            "section": THEMES[it["theme"]],
            "headline": headline,
            "body": " ".join(b for b in body if b),
            "source": clean(it["source"]),
            "url": it["url"],
            "connects": tidy_connects(" ".join(connects)),
        })
    return cards


def tidy_connects(text: str) -> str:
    text = re.sub(r"^(?:-\s*)?Connects(?: to your notes)?\s*:\s*", "", text, flags=re.I).strip()
    text = re.sub(r"\s+\.\s", ". ", text)
    return text


NOTE_HEAD_RE = re.compile(r"^(?:#+\s*)?(?:\*\*)?(\d{1,2})\.\s+(.+)$")
READING_RE = re.compile(r"^\*?\(?\s*(Full Summary|Summary|Paper|Report|Book)\s*[-:~_]?\s*(.+?)\)?\*?$", re.I)


def reading_and_tags(text: str) -> tuple[str, list[str]]:
    m = READING_RE.match(text.strip().strip("*").strip())
    body = (m.group(2) if m else text).strip().rstrip(")*").strip()
    parts = [clean(p) for p in body.split(" · ") if clean(p)]
    if not parts:
        return "", []
    reading = re.sub(r"^(?:Full Summary|Summary)\s*[-:~_]?\s*", "", parts[0]).strip()
    return reading, parts[1:]


def parse_notes(lines: list[str], date: str, ed_id: str) -> list[dict]:
    """'From your notes': the quote exactly as written, its reading, what it means, why it matters."""
    stripped = [norm(l) for l in lines]
    cand = [i for i, s in enumerate(stripped) if NOTE_HEAD_RE.match(s)]
    # Keep only headings in the edition's own style, numbered 1, 2, 3... (skips lists inside a note).
    style = lambda s: "#" if s.startswith("#") else ("*" if s.startswith("**") else "")
    heads, want = [], 1
    first_style = style(stripped[cand[0]]) if cand else ""
    for i in cand:
        if style(stripped[i]) == first_style and int(NOTE_HEAD_RE.match(stripped[i]).group(1)) == want:
            heads.append(i)
            want += 1
    cards = []
    for n, i in enumerate(heads):
        end = heads[n + 1] if n + 1 < len(heads) else len(stripped)
        head = NOTE_HEAD_RE.match(stripped[i]).group(2)
        block = [s for s in stripped[i + 1:end] if s and s not in ("~", "---")]
        reading, tags, quote_lines = "", [], []
        take = ""
        title = head
        # one-line forms: **Title** — ==quote== *(Summary: X · tags)*   or   **Title**: *"quote"* (Source)
        one = re.match(r"^\*\*(.+?)\*\*\s*(?:—|:|–)\s*(.+)$", head)
        if one:
            title, rest = one.group(1), one.group(2)
            groups = list(re.finditer(r"\*?\(([^()]+)\)\*?", rest))
            pm = groups[-1] if groups else None
            if pm:
                reading, tags = reading_and_tags(pm.group(1))
                after = clean(rest[pm.end():]).lstrip(". ").strip()
                rest = rest[: pm.start()]
                if after and not take:
                    take = after
            quote_lines.append(rest)
        meaning = ""
        text_after: list[str] = []
        for s in block:
            c = s.lstrip("-").strip()
            plain = clean(c)
            if not reading and READING_RE.match(c.strip("*").strip()):
                reading, tags = reading_and_tags(c)
                continue
            if (not reading and quote_lines and not one and not s.startswith(">")
                    and plain.count(" · ") >= 1 and not text_after and len(plain) < 160):
                reading, tags = reading_and_tags(plain)
                continue
            if re.match(r"^\*{0,2}what it means", plain, re.I) or text_after:
                text_after.append(plain)
                continue
            if re.match(r"^\*{0,2}(why it matters|my take)", plain, re.I):
                text_after.append(plain)
                continue
            if not one:
                quote_lines.append(c)
        joined = " ".join(text_after)
        joined = re.sub(r"\s*\(my take\)\s*", " ", joined)
        mm = re.search(r"What it means\s*:?\s*(.+?)(?=\s*(?:Why it matters|My take)\b|$)", joined, re.I)
        tm = re.search(r"(?:Why it matters|My take)\s*:?\s*(.+)$", joined, re.I)
        meaning = mm.group(1).strip(" :") if mm else ""
        take = tm.group(1).strip(" :") if tm else take
        quote = clean(" ".join(q.lstrip(">").strip() for q in quote_lines))
        quote = quote.strip(' *"“”')
        title = clean(title).strip("*").strip()
        if not title or not quote:
            continue
        cards.append({
            "id": card_id(ed_id, "note", title),
            "theme": "my-notes",
            "section": reading or "My notes",
            "headline": title,
            "body": quote,
            "meaning": meaning,
            "take": take,
            "tags": tags,
            "source": reading,
            "url": "",
            "raw_line": " ".join([stripped[i], *block])[:800],  # used only to find the reading; removed before saving
        })
    return cards


def parse_funding(lines: list[str], date: str, ed_id: str) -> list[dict]:
    text = "\n".join(lines)
    # A row starts with a linked company name, after a "|" or at the start of a line (both styles occur).
    starts = list(re.finditer(r"(?m)(?:^|\|)[ \t]*\[([^\]]+)\]\((https?://[^)]+)\)", text))
    cards = []
    if not starts:
        # Plain table rows with no link: | Company | Indian | **$12.5 Mn** · Series A · ... | Industry | About |
        for raw in lines:
            cells = [clean(c) for c in raw.strip().strip("|").split("|")]
            if len(cells) < 5 or cells[0].lower() in ("company", "") or set(cells[0]) <= set("-: "):
                continue
            company, origin, amount, industry, about = cells[:5]
            amt_parts = [p.strip() for p in amount.split(" · ")]
            money, stage = amt_parts[0], (amt_parts[1] if len(amt_parts) > 1 else "")
            investors = " · ".join(amt_parts[2:])
            body = about + (f" Investors: {investors}." if investors else "")
            cards.append({"id": card_id(ed_id, "fund", company), "theme": "funding", "section": industry or "Funding",
                          "headline": f"{company} raised {money}" + (f" ({stage})" if stage else ""),
                          "body": body.strip(), "source": f"{origin.split(' (')[0]} round" if origin else "",
                          "url": "", "figure": money})
    for raw in lines:
        m = re.match(r"^-\s*\*\*(.+?)\*\*\s*\(([^)]+)\)\s*—\s*(.+)$", raw.strip())
        if not m:
            continue
        company, origin, rest = clean(m.group(1)), clean(m.group(2)), clean(m.group(3))
        parts = [p.strip() for p in rest.split(";")]
        money = parts[0]
        stage = parts[1].split(" · ")[0] if len(parts) > 1 else ""
        tail = "; ".join(parts[2:]) if len(parts) > 2 else ""
        industry, _, about = tail.partition(". ")
        cards.append({"id": card_id(ed_id, "fund", company), "theme": "funding", "section": industry or "Funding",
                      "headline": f"{company} raised {money}" + (f" ({stage})" if stage else ""),
                      "body": about.strip(), "source": f"{origin} round" if origin else "", "url": "", "figure": money})
    for k, m in enumerate(starts):
        end = starts[k + 1].start() if k + 1 < len(starts) else len(text)
        chunk = text[m.end():end]
        cells = [clean(c) for c in chunk.split("|")]
        cells = [c for c in cells if c]
        origin = cells[0] if len(cells) > 0 else ""
        amount = cells[1] if len(cells) > 1 else ""
        industry = cells[2] if len(cells) > 2 else ""
        about = cells[3] if len(cells) > 3 else ""
        if origin.lower() not in ("indian", "intl.", "international", "intl", "global") and len(cells) >= 4:
            pass
        company = clean(m.group(1))
        amt_parts = [p.strip() for p in amount.split(" · ")]
        money = amt_parts[0] if amt_parts else amount
        stage = amt_parts[1] if len(amt_parts) > 1 else ""
        investors = " · ".join(amt_parts[2:]) if len(amt_parts) > 2 else ""
        headline = f"{company} raised {money}" + (f" ({stage})" if stage else "")
        body = about
        if investors:
            body = f"{about} Investors: {investors}." if about else f"Investors: {investors}."
        cards.append({
            "id": card_id(ed_id, "fund", company),
            "theme": "funding",
            "section": industry or "Funding",
            "headline": headline,
            "body": body.strip(),
            "source": f"{origin} round" if origin else "",
            "url": m.group(2),
            "figure": money,
        })
    return cards


def parse_research(lines: list[str], date: str, ed_id: str) -> list[dict]:
    stripped = [norm(l) for l in lines]
    cards = []
    cat = "Research"
    anchors = [i for i, s in enumerate(stripped) if ("Read the paper" in s or "doi.org" in s) and "http" in s]
    for n, i in enumerate(anchors):
        one = re.match(r"^\*\*(.+?)\*\*\s*(.+)$", stripped[i])
        if one:
            lab = clean(one.group(1)).rstrip(".")
            m2 = re.match(r"^(.{3,40}?)\s*(?:—|:)\s*(.+)$", lab)
            sec, title = (m2.group(1).strip().capitalize(), m2.group(2)) if m2 else ("Research", lab)
            rest = one.group(2)
            parts = [p.strip() for p in rest.split(" · ")]
            journal = clean(parts[1]) if len(parts) > 1 else ""
            tail = re.split(r"\)\.?\s+", rest, maxsplit=1)
            body = clean(tail[1]) if len(tail) > 1 else ""
            cards.append({"id": card_id(ed_id, "paper", title), "theme": "research", "section": sec,
                          "headline": title.rstrip(".") + ".", "body": body, "source": journal, "url": first_url(rest)})
            continue
        j = i - 1
        while j >= 0 and not stripped[j]:
            j -= 1
        headline = clean(stripped[j]) if j >= 0 else ""
        pm = re.match(r"^(Consumer insight|AI solving problems)\s*[:—-]\s*(.+)$", headline, re.I)
        if pm:
            cat, headline = pm.group(1).capitalize(), pm.group(2)
        for k in range(j - 1, -1, -1):
            s = stripped[k].lstrip("#").strip()
            if s and s.upper() == s and re.search(r"[A-Z]{3}", s) and len(s) < 40:
                cat = s.capitalize()
                break
        end = anchors[n + 1] - 2 if n + 1 < len(anchors) else len(stripped)
        block = stripped[i + 1:end]
        conclusion: list[str] = []
        in_conc = False
        for s in block:
            if s.lower().startswith("conclusion"):
                in_conc = True
                continue
            if s.lower().startswith(("why it matters", "**why it matters")):
                break
            if in_conc and s.startswith("- "):
                conclusion.append(clean(s))
        if not conclusion:
            conclusion = [clean(s) for s in block if s.startswith("- ")][:2]
        journal = ""
        parts = [p.strip() for p in stripped[i].split(" · ")]
        if len(parts) >= 2:
            journal = clean(parts[1])
        cards.append({
            "id": card_id(ed_id, "paper", headline),
            "theme": "research",
            "section": cat,
            "headline": headline,
            "body": " ".join(conclusion[:3]),
            "source": journal,
            "url": first_url(stripped[i]),
        })
    return cards


def parse_daily_reader(path: Path) -> tuple[dict, list[dict]]:
    lines = lines_of(path)
    date = edition_date(path)
    ed_id = f"{date}-dr"
    sec = split_sections(lines)
    cards = []
    cards += parse_news(sec.get("news", []), date, ed_id)
    cards += parse_funding(sec.get("funding", []), date, ed_id)
    cards += parse_research(sec.get("research", []), date, ed_id)
    if INCLUDE_NOTES:
        cards += parse_notes(sec.get("notes", []), date, ed_id)
    edition = {
        "id": ed_id, "type": "dr", "name": EDITION_NAMES["dr"], "date": date,
        "title": subject_line(lines) or "The Daily Reader",
        "summary": lead_paragraph(lines),
        "consolidated": "consolidated" in "\n".join(lines[:12]).lower(),
    }
    return edition, cards


# ---------------------------------------------------------------- Launch Pad
def parse_launch_pad(path: Path) -> tuple[dict, list[dict]]:
    lines = lines_of(path)
    stripped = [norm(l) for l in lines]
    date = edition_date(path)
    evening = "evening" in path.name.lower()
    ed_id = f"{date}-lp" + ("-evening" if evening else "")
    cards: list[dict] = []
    part = ""
    category = ""
    for i, s in enumerate(stripped):
        if s.startswith("## I.") or s.startswith("I. What"):
            part = "spikes"
            continue
        if s.startswith("## II.") or s.startswith("II. New"):
            part = "launches"
            continue
        if part == "spikes":
            # "**1. Term**", "**1. Term** (Market · 2K+ searches)" or "**1. Term** — Market · 2K+ searches"
            m = re.match(r"^\*\*\d+\.\s*(.+?)\*\*\s*(?:\((.+)\)|(?:—|–|-)\s*(.+))?\s*$", s)
            if not m:
                continue
            term = clean(m.group(1))
            meta, why, take = clean(m.group(2) or m.group(3) or ""), "", ""
            for s2 in [clean(x).lstrip("- ").strip() if not x.startswith(("_", "*")) or x.startswith("**") else x for x in stripped[i + 1:i + 12]]:
                if re.match(r"^(\*\*)?\d+\.", s2) or s2.startswith(("**Everything else", "Everything else", "##")):
                    break
                if s2.startswith(("_", "*")) and not meta and "·" in s2:
                    meta = clean(s2)
                elif s2.lower().startswith("why it's spiking"):
                    why = clean(s2.split(":", 1)[1])
                elif s2.lower().startswith("why it matters"):
                    take = clean(s2.split(":", 1)[1])
                elif not meta and "·" in s2 and "searches" in s2:
                    meta = clean(s2)
            cards.append({
                "id": card_id(ed_id, "spike", term),
                "theme": "search-spikes",
                "section": meta.split(" · ")[0] if meta else "Search spike",
                "headline": term,
                "body": why,
                "take": take,
                "source": meta,
                "url": "",
            })
        elif part == "launches":
            if s.startswith("### ") or (re.match(r"^[A-Z][A-Z &]{5,}$", s) and "|" not in s):
                category = clean(s.lstrip("# ")).title().replace("Ai ", "AI ").replace("Ai&", "AI &")
                continue
            # Test-edition layout: **Name** / tagline · [See it](url) / What it does: ... / Idea angle: ...
            bm = re.match(r"^\*\*([^*]{2,60})\*\*$", s)
            if bm and i + 1 < len(stripped) and "producthunt.com" in stripped[i + 1]:
                nxt = stripped[i + 1]
                tagline = clean(nxt.split(" · [")[0])
                what, angle = "", ""
                for s2 in stripped[i + 2:i + 8]:
                    if s2.startswith("**") and s2.endswith("**"):
                        break
                    if s2.lower().startswith("what it does:"):
                        what = clean(s2.split(":", 1)[1])
                    elif s2.lower().startswith("idea angle:"):
                        angle = clean(s2.split(":", 1)[1])
                name = clean(bm.group(1))
                cards.append({"id": card_id(ed_id, "ph", name), "theme": "new-products",
                              "section": category or "Product Hunt", "headline": f"{name}: {tagline}" if tagline else name,
                              "body": what, "take": angle, "source": "Product Hunt", "url": first_url(nxt), "figure": ""})
                continue
            m = re.match(r"^\|\s*\[([^\]]+)\]\((https?://[^)]+)\)\s*(?:(?:—|<br>|:)\s*(.+?))?\s*\|(.+)$", s)
            if m:
                cells = [clean(c) for c in m.group(4).split("|")]
                cells = [c for c in cells if c]
                name = clean(m.group(1))
                tagline = clean(m.group(3) or "")
                cards.append({
                    "id": card_id(ed_id, "ph", name),
                    "theme": "new-products",
                    "section": category or "Product Hunt",
                    "headline": f"{name}: {tagline}" if tagline else name,
                    "body": cells[0] if cells else "",
                    "source": "Product Hunt",
                    "url": m.group(2),
                    "figure": cells[1] if len(cells) > 1 and cells[1] != "—" else "",
                })
                continue
            m = re.match(r"^_?Idea angle\s*·\s*([^:]+):\s*(.+?)_?$", s)
            if m:
                target = clean(m.group(1)).lower()
                for c in reversed(cards):
                    if c["theme"] == "new-products" and c["headline"].lower().startswith(target):
                        c["take"] = clean(m.group(2))
                        break
    edition = {
        "id": ed_id, "type": "lp", "name": EDITION_NAMES["lp"] + (" (evening)" if evening else ""),
        "date": date, "title": "The Launch Pad", "summary": lead_paragraph(lines), "consolidated": False,
    }
    return edition, cards


# ---------------------------------------------------------------- Commodity Watch
def parse_commodity(path: Path) -> tuple[dict, list[dict]]:
    lines = lines_of(path)
    stripped = [norm(l) for l in lines]
    date = edition_date(path)
    mm = re.search(r"\(([A-Za-z]+ \d{4}) data\)", path.name)
    month = mm.group(1) if mm else ""
    ed_id = f"{date}-cw"
    cards: list[dict] = []
    part = ""
    header_seen = False
    for i, s in enumerate(stripped):
        up = s.upper()
        if up == "THE 30-SECOND READ":
            part = "read"; continue
        if s.lower().startswith("last month's watch list"):
            part = "watch"; continue
        if re.match(r"^I\.\s+The FMCG cost map", s):
            part = "map"; header_seen = False; continue
        if re.match(r"^II\.\s", s):
            part = "stories"; continue
        if re.match(r"^III\.\s", s):
            part = "todo"; continue
        if re.match(r"^IV\.\s", s):
            part = ""; continue

        if part == "read":
            m = re.match(r"^\d\.\s+(.+)$", s)
            if m:
                text = clean(m.group(1))
                first, _, rest = text.partition(". ")
                cards.append({"id": card_id(ed_id, "read", first), "theme": "costs", "section": "30-second read",
                              "headline": first.rstrip(".") + ".", "body": rest, "source": f"India WPI, {month}", "url": ""})
        elif part == "watch" and "|" in s:
            cells = [clean(c) for c in s.split("|")]
            cells = [c for c in cells if c]
            if len(cells) >= 2:
                cards.append({"id": card_id(ed_id, "watch", cells[0]), "theme": "costs", "section": "Last month's watch list",
                              "headline": f"Watch list: {cells[0]}", "body": cells[1], "source": f"India WPI, {month}", "url": ""})
        elif part == "map" and "|" in s:
            cells = [clean(c) for c in s.split("|")]
            cells = [c for c in cells if c != ""]
            if cells and cells[0].lower() == "category":
                header_seen = True
                continue
            if not header_seen or len(cells) < 5:
                continue
            cat, pushing, inputs, price, squeeze = cells[:5]
            move = cells[-1] if len(cells) >= 6 else ""
            cards.append({"id": card_id(ed_id, "map", cat), "theme": "costs", "section": "FMCG cost map",
                          "headline": f"{cat}: squeeze of {squeeze} points",
                          "body": f"Input costs {inputs}% vs selling price {price}% over 12 months. Pushing costs: {pushing}." + (f" Likely move: {move}." if move else ""),
                          "source": f"India WPI, {month}", "url": "", "figure": squeeze})
        elif part == "stories":
            m = re.match(r"^\d\.\s+(.+?)\s*([▲▼].*)?$", s)
            if m and not s.startswith("- "):
                title = clean(m.group(1))
                fig = clean(m.group(2) or "").lstrip("▲▼ ")
                why, sowhat = "", ""
                for s2 in stripped[i + 1:i + 30]:
                    if re.match(r"^\d\.\s", s2) or re.match(r"^III\.\s", s2):
                        break
                    if not INCLUDE_NOTES and mentions_notes(s2):
                        continue
                    if s2.startswith("- ") and not why and not s2.startswith("- Why:") and not s2.lower().startswith("- so what"):
                        why = clean(s2[2:])
                    if s2.startswith("- Why:"):
                        why = clean(s2[6:])
                    elif s2.lower().startswith("- so what"):
                        sowhat = clean(s2.split(":", 1)[1])
                cards.append({"id": card_id(ed_id, "story", title), "theme": "costs", "section": "Stories behind the numbers",
                              "headline": title, "body": why, "take": sowhat, "source": f"India WPI, {month}", "url": "", "figure": fig})
        elif part == "todo":
            m = re.match(r"^\d\.\s+(.+)$", s)
            if m and not mentions_notes(s):
                text = clean(m.group(1))
                first, _, rest = text.partition(". ")
                cards.append({"id": card_id(ed_id, "todo", first), "theme": "costs", "section": "What to do this month",
                              "headline": first.rstrip(".") + ".", "body": rest, "source": f"India WPI, {month}", "url": ""})

    subj = ""
    for s in stripped[:6]:
        m = re.search(r"Subject:\s*(.+)$", s)
        if m:
            subj = clean(m.group(1))
    edition = {"id": ed_id, "type": "cw", "name": EDITION_NAMES["cw"], "date": date,
               "title": subj or f"Commodity Watch · {month} data", "month": month,
               "summary": lead_paragraph(lines), "consolidated": False}
    return edition, cards


PARSERS = {"dr": parse_daily_reader, "lp": parse_launch_pad, "cw": parse_commodity}


# ---------------------------------------------------------------- AI one-liners
def ai_sharp_lines(cards: list[dict]) -> None:
    url = os.environ.get("SWITCHBOARD_URL")
    # Its own key, so the sync can never use up the Ask box's daily allowance.
    key = os.environ.get("SYNC_SWITCHBOARD_KEY") or os.environ.get("SWITCHBOARD_KEY")
    cache_path = CONTENT / "ai-sharp.json"
    cache = json.loads(cache_path.read_text(encoding="utf-8")) if cache_path.exists() else {}
    if not url or not key:
        print("AI skipped: set SWITCHBOARD_URL and SWITCHBOARD_KEY (see .env.example).")
    else:
        import urllib.request
        todo = [c for c in cards if c["id"] not in cache and c["theme"] not in ("new-products", "my-notes")]
        print(f"AI: {len(todo)} cards without a sharp line; doing up to {MAX_AI_PER_RUN} now (newest first).")
        todo = todo[:MAX_AI_PER_RUN]
        for n, c in enumerate(todo, 1):
            prompt = (
                "Rewrite this as ONE sharp sentence for a busy FMCG or product person, max 24 words. "
                "It must name who or what it is about (company, brand, category or market) and include "
                "the most telling number, if any. Use only facts given here; add nothing. "
                "Plain English, no hype, no emoji, no quotes. Reply with the sentence only.\n\n"
                f"Headline: {c['headline']}\nDetail: {c.get('body','')}\nTake: {c.get('take','')}"
            )
            body = json.dumps({"model": "fast", "messages": [{"role": "user", "content": prompt}]}).encode()
            req = urllib.request.Request(url.rstrip("/") + "/chat/completions", data=body,
                                         headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    out = json.loads(r.read())
                line = out["choices"][0]["message"]["content"].strip().strip('"')
                cache[c["id"]] = line
            except Exception as e:  # busy or down: try again next sync
                print(f"  stopped at {n}: {e}")
                break
        cache_path.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
    for c in cards:
        if c["id"] in cache:
            c["sharp"] = cache[c["id"]]


# ---------------------------------------------------------------- main
# ---------------------------------------------------------------- full reading library
TYPE_LABELS = {
    "Book summary": "Books",
    "Industry report": "Reports",
    "Podcast or talk": "Podcasts & talks",
    "General notes": "My general notes",
    "Company notes": "Company notes",
    "Research paper": "Research papers",
}
NAME_PREFIX = re.compile(r"^(?:Book Summary|Full Summary|Summary|Paper)\s*[-~_:]\s*", re.I)


def reading_name(file_key: str) -> str:
    name = Path(file_key).stem
    name = NAME_PREFIX.sub("", name)
    name = re.sub(r"\s*\(1\)$", "", name)
    return name.replace("_", " ").strip()


def export_library() -> None:
    """Every reading in my library (LIBRARY_STORE = the tagged store), in my exact words."""
    store_path = os.environ.get("LIBRARY_STORE")
    if not store_path or not Path(store_path).exists():
        print("Library skipped: set LIBRARY_STORE in .env.local to the library's store.json.")
        return
    files = json.loads(Path(store_path).read_text(encoding="utf-8"))["files"]
    out = []
    for key, f in files.items():
        name = reading_name(key)
        kind = "Research paper" if key.startswith("Research Papers/") else f.get("type", "")
        pointers = []
        for p in f.get("pointers", []):
            text = (p.get("text") or "").strip()
            if len(text) < 4:
                continue
            if re.match(r"^(?:Book\s+)?(?:Full\s+)?Summary\s*[:~-]", text, re.I) and len(text) < 90:
                continue  # the file's own title line
            pointers.append({"t": text, "s": (p.get("section") or "").strip(), "g": p.get("tags", [])[:6]})
        if not pointers:
            continue
        tags: dict[str, int] = {}
        for p in pointers:
            for t in p["g"]:
                tags[t] = tags.get(t, 0) + 1
        top = [t for t, _ in sorted(tags.items(), key=lambda x: -x[1])[:8]]
        out.append({"name": name, "kind": TYPE_LABELS.get(kind, kind or "Other"), "added": f.get("modified", ""),
                    "tags": top, "pointers": pointers})
    out.sort(key=lambda r: (-len(r["pointers"]), r["name"].lower()))
    # The library is private: it goes to the private folder (its own private repo), never into this repo.
    # scripts/pull-private.mjs copies it into content/ (git-ignored) before every dev run and build.
    PRIVATE.mkdir(parents=True, exist_ok=True)
    (PRIVATE / "library.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote library.json to the private folder: {len(out)} readings, {sum(len(r['pointers']) for r in out)} notes.")


def link_notes_to_library(cards: list[dict]) -> None:
    """Point each emailed note at the library reading it came from, by name."""
    import difflib

    store_path = os.environ.get("LIBRARY_STORE")
    if not store_path or not Path(store_path).exists():
        return
    names = [reading_name(k) for k in json.loads(Path(store_path).read_text(encoding="utf-8"))["files"]]
    key = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    keyed = {key(n): n for n in names if key(n)}

    def best(text: str) -> str | None:
        k = key(text)
        if not k:
            return None
        if k in keyed:
            return keyed[k]
        close = difflib.get_close_matches(k, keyed.keys(), n=1, cutoff=0.82)
        if close:
            return keyed[close[0]]
        # the reading's name written somewhere in the text (e.g. a paper title with its own brackets)
        found = [n for kk, n in keyed.items() if len(kk) >= 8 and kk in k]
        return max(found, key=len) if found else None

    for c in cards:
        if c["theme"] != "my-notes":
            continue
        name = best(c["source"]) or best(" ".join([c["source"], *c.get("tags", []), c.get("raw_line", "")]))
        if name:
            c["source"] = c["section"] = name


def drop_private_fields(cards: list[dict]) -> None:
    for c in cards:
        c.pop("raw_line", None)


def collect() -> tuple[list[dict], list[dict]]:
    editions, cards = [], []
    for kind, folder in FOLDERS.items():
        d = SOURCE / folder
        if not d.exists():
            print(f"Missing source folder: {d}")
            continue
        for path in sorted(d.glob("*.md")):
            if "preview" in path.name.lower() or not re.match(r"^\d{4}-\d{2}-\d{2}", path.name):
                continue
            ed, cs = PARSERS[kind](path)
            seen = set()
            for c in cs:
                h = c["headline"].strip()
                if not h or h.lower().startswith(("connects", "fmcg & consumer", "ads & new launches", "e-commerce & ai")):
                    continue
                if c["id"] in seen:
                    continue
                seen.add(c["id"])
                c["edition"] = ed["id"]
                c["type"] = kind
                c["date"] = ed["date"]
                cards.append(c)
            ed["count"] = len(seen)
            ed["file"] = path.name
            editions.append(ed)
    editions.sort(key=lambda e: (e["date"], e["id"]), reverse=True)
    cards.sort(key=lambda c: c["date"], reverse=True)
    return editions, cards


def main() -> None:
    # The scheduled task writes to a log file; keep ₹ and other symbols from crashing it.
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    args = set(sys.argv[1:])
    editions, cards = collect()
    link_notes_to_library(cards)
    drop_private_fields(cards)
    if "--check" in args:
        for e in sorted(editions, key=lambda e: e["id"]):
            print(f"{e['id']:<24} {e['count']:>4} cards   {e['file']}")
        print(f"\n{len(editions)} editions, {len(cards)} cards")
        return
    CONTENT.mkdir(exist_ok=True)
    if "--ai" in args:
        ai_sharp_lines(cards)
    else:
        cache_path = CONTENT / "ai-sharp.json"
        if cache_path.exists():
            cache = json.loads(cache_path.read_text(encoding="utf-8"))
            for c in cards:
                if c["id"] in cache:
                    c["sharp"] = cache[c["id"]]
    for e in editions:
        e.pop("file", None)
    data = {"themes": THEMES, "editions": editions, "cards": cards}
    # The emails sometimes name my own tracker file; the site says it generically.
    text = re.sub(r"your [A-Z]\w+ Tracker", "the funding tracker", json.dumps(data, ensure_ascii=False, indent=1))
    (CONTENT / "data.json").write_text(text, encoding="utf-8")
    slim = [{"id": c["id"], "d": c["date"], "t": c["theme"], "e": c["edition"], "y": c["type"],
             "h": c["headline"], "b": c.get("body", "")[:400], "s": c.get("source", ""), "u": c.get("url", ""),
             "x": c.get("sharp", ""), "k": c.get("take", "")[:300], "f": c.get("figure", ""), "c": c.get("section", ""),
             "m": c.get("meaning", "")[:300], "n": c.get("connects", "")[:300]}
            for c in cards]
    pub = ROOT / "public"
    pub.mkdir(exist_ok=True)
    (pub / "cards.json").write_text(json.dumps(slim, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote content/data.json: {len(editions)} editions, {len(cards)} cards. Newest: {editions[0]['date'] if editions else '-'}")
    export_library()
    # Check every card against its source file; problems go to the log (see scripts/verify.py).
    try:
        import verify
        verify.main()
    except Exception as e:  # never block the sync on the checker
        print(f"Verify skipped: {e}")


if __name__ == "__main__":
    main()
