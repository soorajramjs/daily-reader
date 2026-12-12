# Registers a Windows scheduled task that runs the Daily Reader sync after the emails go out, then auto-pushes.
# Weekdays at 1:45 PM (Daily Reader + Launch Pad) and on the 17th at 11:00 AM (Commodity Watch).
# Run once:   powershell -ExecutionPolicy Bypass -File scripts\register-task.ps1
# Remove:     Unregister-ScheduledTask -TaskName "Daily Reader site sync" -Confirm:$false

$project = Split-Path -Parent $PSScriptRoot
$python  = (Get-Command python).Source
$log     = Join-Path $project "scripts\sync.log"

$push    = Join-Path $project "scripts\autopush.ps1"

# Sync, then (only if the sync worked) push its output so Vercel rebuilds the site.
$action = New-ScheduledTaskAction -Execute "cmd.exe" `
  -Argument "/c `"`"$python`" `"$project\scripts\sync.py`" --ai >> `"$log`" 2>&1 && powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$push`"`"" `
  -WorkingDirectory $project

$weekdays = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday,Tuesday,Wednesday,Thursday,Friday -At 1:45PM
$evening  = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday,Tuesday,Wednesday,Thursday,Friday -At 6:30PM
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries

Register-ScheduledTask -TaskName "Daily Reader site sync" -Action $action `
  -Trigger @($weekdays, $evening) -Settings $settings `
  -Description "Turns new Daily Reader, Launch Pad and Commodity Watch editions into site cards, then pushes them so the site updates." `
  -Force | Out-Null

Write-Host "Registered 'Daily Reader site sync' (weekdays 1:45 PM and 6:30 PM; catches up if the PC was off)."
