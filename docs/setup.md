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

## 2. GitHub and Vercel (once)

1. In GitHub Desktop: **File → Add local repository** → `D:\Musings\daily-reader` → **Publish repository**. Keep it public or private, either works.
2. On vercel.com: **Add New → Project** → import the repo → Deploy. No settings are needed.
3. For the Ask box (optional): in Vercel → Project → Settings → Environment Variables, add `SWITCHBOARD_URL` (your switchboard's `/v1` address) and `SWITCHBOARD_KEY`. Then redeploy.

## 3. Every day

The only manual step is the push.

| When | What happens | Who |
|---|---|---|
| 12:50 PM weekdays | The emails go out and their `.md` files are saved (already happens) | existing email tasks |
| 1:45 PM and 6:30 PM weekdays | `sync.py --ai` updates `content/` and `public/cards.json` | Windows task (below) |
| Any time after | **GitHub Desktop → Commit → Push** | me |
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

The emails quote my reading library ("From your notes", "Connects to your notes"). They are published (`INCLUDE_NOTES = True` at the top of `sync.py`). Set it to `False` to drop them again.

## 6. Checks

```powershell
python scripts\sync.py --check   # card count per edition, writes nothing
npm run build                    # must pass before pushing
```
