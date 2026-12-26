<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
    <img src="docs/assets/banner-light.svg" alt="Daily Reader: sharp insights for FMCG and product people" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://daily-reader-sooraj.vercel.app"><img src="https://img.shields.io/badge/live-read%20it-2f8a3c?style=flat-square" alt="Live site"></a>
  <img src="https://img.shields.io/badge/updates-every%20weekday-1b1a17?style=flat-square" alt="Updates every weekday">
  <img src="https://img.shields.io/badge/non--commercial-hobby-6b6b66?style=flat-square" alt="Non-commercial hobby">
  <img src="https://img.shields.io/badge/code-private-6b6b66?style=flat-square" alt="Code: private">
</p>

<p align="center">
  <b>Three daily emails, turned into one place to read and look things up.</b><br>
  News, funding, research, search spikes, new products and monthly costs, by day and by theme.
</p>

<p align="center">
  <a href="https://daily-reader-sooraj.vercel.app">Read it</a> ·
  <a href="#why">Why</a> ·
  <a href="#what-you-get">What you get</a> ·
  <a href="#how-i-built-it">How I built it</a>
</p>

<br>

> **Want the full code?** [Message me on LinkedIn](https://www.linkedin.com/in/sooraj-ram-4a206a162), more than happy to share it.<br>
> I'd rather teach people than feed bots that copy everything and learn nothing from it.<br>
> So this came through my gateway ([know more about it here](https://github.com/soorajramjs/myopensource)): the idea is open to everyone, the code goes person to person.

## What is this

Every weekday I get emails I built for myself: **The Daily Reader** (news, funding, research), **The Launch Pad** (what the
world searched, what launched on Product Hunt) and, once a month, **Commodity Watch** (Indian wholesale prices read for FMCG).

They were piling up in a folder where nobody, including me, could find anything again. This site splits every edition into
small insight cards, then lets you read them by day, by theme, as one searchable list, or as swipe cards.

## Why

- **Emails are read once.** The useful part of a story on palm oil or quick-commerce margins comes weeks later, when the next one lands. Themes put them side by side.
- **For people in FMCG and product.** Every card is short, carries its number, and links to the original source.
- **No money involved.** It's a personal archive I share. No ads, no sign-up, no tracking.

## What you get

| | |
|---|---|
| **Today** | The latest day's editions, grouped by theme |
| **Days** | Every day, newest first, with a one-line summary of each |
| **Themes** | One page per theme across all editions, by month |
| **All insights** | Every card in one list: search it, or filter it |
| **Shorts** | One insight at a time, swipe or arrow keys |
| **More of own readings** | What I've read: books, reports, talks and papers. My full notes stay behind a password |
| **Ask** | A question box that answers only from the cards, and cites them |

<p align="center">
  <img src="docs/assets/today.png" alt="Today page" width="49%">
  <img src="docs/assets/theme-costs.png" alt="Costs and commodities theme page" width="49%">
</p>
<p align="center">
  <img src="docs/assets/themes.png" alt="Themes page" width="49%">
  <img src="docs/assets/shorts.png" alt="Shorts page" width="49%">
</p>

## How I built it

```mermaid
flowchart LR
  A[Daily emails] --> B[Split into<br>small cards]
  B --> C[Sorted by<br>day and theme]
  C --> D[Site rebuilds<br>by itself]
```

- **The email is the source.** Nothing is written for the site. It's cut from what I already read each day.
- **It runs itself.** After the emails go out, a job on my PC makes the cards and the site updates. I don't touch it.
- **AI is optional.** The site works fully without it. AI only sharpens one-liners and powers the Ask box.
- **Ask can't wander.** It answers from the cards and shows which ones it used.

How I pick stories, tag my readings and connect the two stays private.

**Built with:** Next.js, Python, Vercel, and my [inference switchboard](https://github.com/soorajramjs/inference-api-switchboard).

## Caveats

- Cards keep the wording of my emails. Check the linked article before quoting a number.
- My notes are my own pointers from books, reports and talks, not the works themselves.

## License

All rights reserved. This repo shares the idea, the screens and how it was approached. The code is private.
The card text summarises linked public sources. Please link back rather than copying it wholesale.
