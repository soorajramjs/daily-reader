# Setup

## 1. First time

```powershell
cd D:\Musings\daily-reader
npm install
python scripts\sync.py
npm run dev
```

Open http://localhost:3000.

`sync.py` reads the email archive from `DR_SOURCE`. Set it in `.env.local` (see `.env.example`), which is never committed. It only **reads** that folder and never writes there.

It writes the reading library to the private folder (`PRIVATE_DIR`, default `D:\daily-reader-private`), and `npm run dev` / `npm run build` copy it into `content/library.json`, which git ignores. Add `NOTES_PASSWORD` to `.env.local` to unlock "All my notes" locally.

## 2. GitHub and Vercel (once)

1. In GitHub Desktop: **File → Add local repository** → `D:\Musings\daily-reader` → **Publish repository**. Keep it public or private, either works.
2. The private library: **File → Add local repository** → `D:\daily-reader-private` → **Publish repository**, with **Keep this code private** ticked.
3. A read-only token for it: github.com → Settings → Developer settings → **Fine-grained tokens** → Generate.
   Repository access: **Only select repositories** → `daily-reader-private`. Permissions: **Contents: Read-only**. Nothing else.
4. On vercel.com: **Add New → Project** → import the public repo. In Settings → Environment Variables add:
   - `PRIVATE_REPO` = `<your-github-name>/daily-reader-private`
   - `PRIVATE_TOKEN` = the token (mark it Sensitive)
   - `NOTES_PASSWORD` = the password for "All my notes"
5. For the Ask box (optional): also add `SWITCHBOARD_URL` (your switchboard's `/v1` address) and `SWITCHBOARD_KEY`. Then redeploy.

If the token is wrong or expired, the Vercel build stops with "GitHub said 401/404" rather than going live without the library.

## 3. Every day

The only manual step is the push.

| When | What happens | Who |
|---|---|---|
| 12:50 PM weekdays | The emails go out and their `.md` files are saved (already happens) | existing email tasks |
| 1:45 PM and 6:30 PM weekdays | `sync.py --ai` updates `content/` and `public/cards.json` | Windows task (below) |
| Any time after | **GitHub Desktop → Commit → Push** (this repo, and `daily-reader-private` if the library changed) | me |
| About a minute later | Vercel rebuilds; the new edition is live | Vercel |

- If the PC was off, the next run catches up, because sync rebuilds from every file in the archive.
- If there's nothing new, GitHub Desktop shows no changes, so there's nothing to push.
- To run it by hand: `python scripts\sync.py` (add `--ai` for the sharp lines).

### Set up the Windows task (once)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\register-task.ps1
```

It writes a log to `scripts\sync.log`. To remove the task:

```powershell
Unregister-ScheduledTask -TaskName "Daily Reader site sync" -Confirm:$false
```

## 4. The AI layer (optional)

Both parts go through my [inference-switchboard](../../inference-switchboard), using free model lanes.

| Where | What | Lane | If the switchboard is down |
|---|---|---|---|
| `sync.py --ai` on my PC (own key, `SYNC_SWITCHBOARD_KEY`, 150 a day) | One sharp line (max 24 words) per new card, for Shorts | `fast` | Cards show their headline; the gap is filled next run |
| `/api/ask` on Vercel (key `SWITCHBOARD_KEY`, 1,000 a day) | Answers a question from the 10 best-matching cards, citing them | `smart` | The Ask page says it's busy and links to search |

- Sharp lines are cached in `content/ai-sharp.json`, so each card is written once and never re-billed.
- Put `SWITCHBOARD_URL` and `SWITCHBOARD_KEY` in `.env.local` for the sync, and in Vercel's settings for the Ask box.

## 5. Private notes

- The emails quote my reading library ("From your notes", "Connects to your notes"). Those cards are published (`INCLUDE_NOTES = True` at the top of `sync.py`). Set it to `False` to drop them again.
- The full library (every note from every reading) lives only in the private repo. On the site it opens with `NOTES_PASSWORD`; the browser then stays unlocked for 30 days. Change the password in Vercel and redeploy to log every browser out.

## 6. Checks

```powershell
python scripts\sync.py --check   # card count per edition, writes nothing
npm run build                    # must pass before pushing
```
