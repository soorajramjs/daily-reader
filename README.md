<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
    <img src="docs/assets/banner-light.svg" alt="Daily Reader: sharp insights for FMCG and product people" width="100%">
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-1b1a17?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/runs%20on-Vercel%20Hobby-1b1a17?style=flat-square&logo=vercel&logoColor=white" alt="Runs on Vercel Hobby">
  <img src="https://img.shields.io/badge/AI-optional-2f8a3c?style=flat-square" alt="AI optional">
  <img src="https://img.shields.io/badge/non--commercial-hobby-6b6b66?style=flat-square" alt="Non-commercial hobby">
</p>

<p align="center">
  <b>Three daily emails, turned into one place to read and look things up.</b><br>
  News, funding, research, search spikes, new products and monthly costs, by day and by theme.
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#what-you-get">What you get</a> ·
  <a href="#daily-update">Daily update</a> ·
  <a href="docs/setup.md">Setup guide</a>
</p>

<br>

## What is this

Every weekday I get three emails: **The Daily Reader** (news, funding, research), **The Launch Pad** (what the world searched, what launched on Product Hunt) and, once a month, **Commodity Watch** (Indian wholesale prices read for FMCG).

Each one is saved as a Markdown file. They were piling up in a folder where nobody, including me, could find anything again.

This site splits every edition into small insight cards, then lets you read them by day, by theme, as one searchable list, or as swipe cards.

## Why

- **Emails are read once.** The useful part of a story on palm oil or quick-commerce margins comes weeks later, when the next one lands. Themes put them side by side.
- **For people in FMCG and product.** Every card is short, carries its number, and links to the original source.
- **No money involved.** It's a personal archive I share. No ads, no sign-up, no tracking.

## Caveats

- **The emails are the source.** Cards are cut from my emails and keep their wording. Check the linked article before quoting a number.
- **My reading notes are behind a password.** "From my notes" cards (the ones already emailed) are open to everyone. The full library, every note from every reading, is mine: it is not in this repo, and on the site it opens only with a password. They are my pointers from books, reports and talks, not the works themselves.
- **Formats changed over time.** The early editions used five different layouts. The parser handles all of them, but a few cards from October read rougher.
- **AI is optional.** Without a switchboard key, the site still works fully. Only the Ask box and the one-line Shorts rewrites stay off.

## How it works

<p align="center"><img src="docs/assets/how-it-works.svg" alt="Emails, then sync.py on my PC, then a GitHub push, then the Vercel site" width="100%"></p>

1. The emails are written and archived as `.md` files (outside this repo).
2. `scripts/sync.py` reads that folder, splits each edition into cards and writes `content/data.json` and `public/cards.json`.
   It also exports my tagged reading library as `library.json` into a **private companion repo**, never into this one.
3. Before every build, `scripts/pull-private.mjs` brings `library.json` in: from the private folder on my PC, or on Vercel
   from the private GitHub repo with a read-only token. The copy is git-ignored, so the public repo only ever holds the script.
4. The site is static, except "All my notes", which is fetched from `/api/notes` only after the password sets a cookie.
   The notes are never baked into a page. Ask uses them too, but only for an unlocked browser.
5. I push from GitHub Desktop. Vercel rebuilds the site in about a minute.

## What you get

| | |
|---|---|
| **Today** | The latest day's editions, grouped by theme, with a date list on the left |
| **Days** | Every day, newest first, with a one-line summary of each |
| **Themes** | One consolidated page per theme across all editions, by month, with sub-filters |
| **All insights** | Every card in one list: search it, or filter by theme, email and month |
| **Shorts** | One insight at a time, swipe or arrow keys, shuffled each visit |
| **More of own readings** | My whole reading library: 121 books, reports, talks and papers. Names, tags, counts and emailed notes are open; every note in my own words opens with a password |
| **Ask** | A question box that answers only from the cards, plus my notes once unlocked, and cites them (needs a switchboard key) |
| **Full edition** | Every card from a single email, grouped by section |
| **Dark mode** | Follows your system setting |

<p align="center">
  <img src="docs/assets/shots/today.png" alt="Today page" width="49%">
  <img src="docs/assets/shots/theme-costs.png" alt="Costs and commodities theme page" width="49%">
</p>

## Daily update

```powershell
python scripts\sync.py
```

A Windows scheduled task does this every weekday after the emails go out, then runs `scripts/autopush.ps1`. That pushes the
private library first (if it changed), then only the sync's output in this repo, and Vercel rebuilds the site. Nothing to
do by hand. Setup and the log are in [docs/setup.md](docs/setup.md).

## Files that matter

| File | What it does |
|---|---|
| `scripts/sync.py` | Reads the email archive, makes cards, optional AI one-liners |
| `scripts/pull-private.mjs` | Brings the private library in before dev and build (private folder, or private repo + token) |
| `scripts/register-task.ps1` | Sets up the daily Windows task that runs the sync, then the auto-push |
| `scripts/autopush.ps1` | Pushes the sync's output (and the private library, if changed) so the site updates on its own |
| `content/data.json` | All editions and cards (made by the sync, committed) |
| `public/cards.json` | Slim copy used by search, Shorts and All insights |
| `src/app/api/ask/route.ts` | The Ask box: finds matching cards, asks the switchboard |
| `src/lib/notes-lock.ts`, `src/app/api/notes/` | The password lock on "All my notes" (`NOTES_PASSWORD`) |
| `src/lib/data.ts` | Helpers the pages use to read the data |

## License

Code: MIT. The card text comes from my own emails and summarises linked public sources. Please link back rather than copying it wholesale.
