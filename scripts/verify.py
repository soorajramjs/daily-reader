"""Check every card against the .md file it came from.

    python scripts/verify.py          # report problems per edition
    python scripts/verify.py --quiet  # one summary line (used at the end of sync)

Checks:
  1. text     every headline and body sentence appears word for word in the source file
  2. heading  a card's headline is written as a headline in the source (bold, heading, numbered or table row),
              not lifted from the middle of another item's text
  3. source   the "source" field looks like a publication or reading, not a sentence
  4. count    news items in the file == news cards made from it
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sync  # noqa: E402

NEWS = {"fmcg-consumer", "ecommerce-ai", "ads-launches"}


def squash(text: str) -> str:
    t = sync.clean(text)
    t = re.sub(r"[*_>`\"“”'‘’]", "", t)
    return re.sub(r"\s+", " ", t).lower().strip()


def heading_lines(raw: list[str]) -> list[str]:
    out = []
    for ln in raw:
        s = ln.strip()
        if re.match(r"^(#+\s|\*\*|- \*\*|\d{1,2}\.\s|\|\s*\[|\*\*\d)", s):
            out.append(squash(s))
    return out


def check_edition(path: Path, kind: str) -> tuple[dict, list[str]]:
    ed, cards = sync.PARSERS[kind](path)
    raw = sync.lines_of(path)
    full = squash(" ".join(raw))
    sq_lines = [squash(x) for x in raw]
    probs: list[str] = []
    for c in cards:
        h = squash(c["headline"])
        if c["theme"] == "funding":
            continue  # headline is assembled from table cells
        if c["theme"] == "costs" and c["section"] in ("FMCG cost map", "Last month's watch list"):
            continue  # assembled from table cells
        core = h.split(": ")[-1] if c["theme"] == "new-products" else h
        if core and core[:60] not in full:
            probs.append(f"text     headline not in file: {c['headline'][:80]}")
        for sent in re.split(r"(?<=[.!?])\s+", c.get("body", "")):
            s = squash(sent)
            if len(s) > 30 and s[:50] not in full:
                probs.append(f"text     body not in file: {sent[:80]}")
                break
        if c["theme"] in NEWS:
            # Where does this headline sit in the file?
            idx = next((i for i, ln in enumerate(sq_lines) if h[:50] and h[:50] in ln), None)
            if idx is None:
                pass  # already reported by the text check
            else:
                prev = next((j for j in range(idx - 1, -1, -1) if sq_lines[j]), None)
                if prev is not None and sync.is_anchor(raw[prev].strip()) and not sync.is_anchor(raw[idx].strip()):
                    probs.append(f"heading  headline is the text under the story above: {c['headline'][:80]}")
                bold = re.match(r"^(?:-\s*)?\*\*(.+?)\*\*", raw[idx].strip())
                if bold and squash(bold.group(1))[:40] != h[:40] and sync.is_anchor(raw[idx].strip()):
                    probs.append(f"heading  bold headline on this line was skipped: {c['headline'][:80]}")
        if c["theme"] in NEWS and (len(c["source"]) > 45 or len(c["source"].split()) > 6):
            probs.append(f"source   looks like a sentence: {c['source'][:80]}")
    if kind == "dr":
        sec = sync.split_sections(raw)
        anchors = sum(1 for s in (x.strip() for x in sec.get("news", [])) if sync.is_anchor(s))
        made = sum(1 for c in cards if c["theme"] in NEWS)
        if anchors != made:
            probs.append(f"count    {anchors} news items in file, {made} cards made")
        # Every section the email has must give at least one card. This does not depend on how the
        # parser spots items, so a new date or headline style can't hide a whole section.
        themes = {c["theme"] for c in cards}
        current = None
        filled: dict[str, int] = {}
        for ln in sec.get("news", []):
            head = ln.strip().lstrip("#").strip().upper()
            if head in sync.NEWS_HEADS:
                current = sync.NEWS_HEADS[head]
                filled.setdefault(current, 0)
            elif current and len(ln.strip()) > 40:
                filled[current] += 1
        for theme, lines in filled.items():
            if lines and theme not in themes:
                probs.append(f"missing  the email has a {sync.THEMES[theme]} section, but no cards came from it")
        checks = {"funding": "funding", "research": "research"}
        if sync.INCLUDE_NOTES:
            checks["notes"] = "my-notes"
        for part, theme in checks.items():
            body = [x for x in sec.get(part, []) if len(x.strip()) > 40]
            if len(body) >= 2 and theme not in themes:
                probs.append(f"missing  the email has a {part} section, but no cards came from it")
    elif kind == "lp":
        text = "\n".join(raw)
        if re.search(r"What the world is searching", text) and not any(c["theme"] == "search-spikes" for c in cards):
            probs.append("missing  the email has search spikes, but no cards came from them")
        if "producthunt.com" in text and not any(c["theme"] == "new-products" for c in cards):
            probs.append("missing  the email has Product Hunt launches, but no cards came from them")
    elif kind == "cw":
        if not any(c["section"] == "FMCG cost map" for c in cards):
            probs.append("missing  no cost-map rows came from this Commodity Watch")
    return ed, probs


def main() -> int:
    quiet = "--quiet" in sys.argv
    total, bad = 0, 0
    for kind, folder in sync.FOLDERS.items():
        for path in sorted((sync.SOURCE / folder).glob("*.md")):
            if "preview" in path.name.lower() or not re.match(r"^\d{4}-\d{2}-\d{2}", path.name):
                continue
            ed, probs = check_edition(path, kind)
            total += 1
            if probs:
                bad += 1
                if not quiet:
                    print(f"\n{path.name}  ({len(probs)} issues)")
                    for p in probs[:12]:
                        print("   ", p)
                    if len(probs) > 12:
                        print(f"    ... {len(probs) - 12} more")
    print(f"\nVerify: {total - bad} of {total} editions clean" + (f", {bad} with issues" if bad else ""))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
