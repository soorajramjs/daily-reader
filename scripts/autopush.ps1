# Pushes what the daily sync made, so the site updates without a manual push.
# Run by the Windows task "Daily Reader site sync", right after sync.py (see docs/setup.md). Safe by design:
#   1. the private library first (if it changed), so Vercel's build can pull the new copy
#   2. then this repo, committing ONLY the sync's output: content/data.json, content/ai-sharp.json, public/cards.json
#   - never touches other files (code you are still editing stays out, even if staged), never force-pushes
#   - won't push if you have your own unpushed commits or GitHub has newer ones; it leaves those to you
#   - never asks for a login (fails quietly instead) and logs every run to scripts/autopush.log
$public = Split-Path -Parent $PSScriptRoot
$private = if ($env:PRIVATE_DIR) { $env:PRIVATE_DIR } else { Join-Path (Split-Path -Parent (Split-Path -Parent $public)) "daily-reader-private" }
$log = Join-Path $public "scripts\autopush.log"
$env:GIT_TERMINAL_PROMPT = "0"
$env:GCM_INTERACTIVE = "never"

function Write-Log($msg) {
    Add-Content -Path $log -Value ("{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm"), $msg) -Encoding utf8
}

# Commit the given paths in one repo and push them. Returns "pushed", "nothing", or a reason it stopped.
function Push-Paths($repo, $paths, $message) {
    Set-Location $repo
    if ((Test-Path ".git\MERGE_HEAD") -or (Test-Path ".git\rebase-merge") -or (Test-Path ".git\rebase-apply")) { return "a merge or rebase is in progress" }
    $branch = (git branch --show-current).Trim()
    if (-not (git remote)) { return "not published to GitHub" }
    $changes = git status --porcelain -- $paths
    if (-not $changes) { return "nothing" }

    git fetch --quiet origin $branch 2>$null
    if ($LASTEXITCODE -ne 0) { return "couldn't reach GitHub (no login for git, or offline)" }
    $unpushed = [int](git rev-list --count "origin/$branch..HEAD")
    $behind = [int](git rev-list --count "HEAD..origin/$branch")

    git add -- $paths
    git commit --quiet -m $message -- $paths
    if ($LASTEXITCODE -ne 0) { return "commit failed (exit $LASTEXITCODE)" }
    if ($behind -gt 0) { return "committed, not pushed: GitHub has $behind newer commit(s). Pull in GitHub Desktop, then push" }
    if ($unpushed -gt 0) { return "committed, not pushed: $unpushed commit(s) of your own were waiting. Push from GitHub Desktop" }

    git push --quiet origin $branch
    if ($LASTEXITCODE -ne 0) { return "push failed (exit $LASTEXITCODE). Push from GitHub Desktop" }
    return "pushed"
}

$day = Get-Date -Format "yyyy-MM-dd"

$lib = "nothing"
if (Test-Path (Join-Path $private ".git")) {
    $lib = Push-Paths $private @("library.json") "Library update $day"
}
# If the library changed but couldn't be pushed, stop: a site build now would pull the old library.
if ($lib -ne "nothing" -and $lib -ne "pushed") { Write-Log "library: $lib. Site not pushed."; exit 1 }

$site = Push-Paths $public @("content/data.json", "content/ai-sharp.json", "public/cards.json") "Daily sync $day"
if ($site -eq "nothing" -and $lib -eq "pushed") {
    # Only the library changed: an empty commit tells Vercel to rebuild and pull it.
    Set-Location $public
    git commit --quiet --allow-empty -m "Rebuild for library update $day"
    git push --quiet origin (git branch --show-current).Trim()
    $site = if ($LASTEXITCODE -eq 0) { "rebuild started" } else { "rebuild push failed" }
}
Write-Log "library: $lib; site: $site"
if ($site -ne "pushed" -and $site -ne "nothing" -and $site -ne "rebuild started") { exit 1 }
