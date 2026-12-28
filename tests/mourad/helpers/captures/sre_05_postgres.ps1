. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
$raw = 'tests/mourad/results/db-init-raw.txt'
Write-Host '$ npm run db:init' -ForegroundColor Cyan
$p = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c "chcp 65001 >nul && npm run db:init > tests/mourad/results/db-init-raw.txt 2>&1"' -NoNewWindow -PassThru
if (-not $p.WaitForExit(12000)) {
  Start-Process 'taskkill.exe' -ArgumentList ('/PID ' + $p.Id + ' /T /F') -NoNewWindow -WindowStyle Hidden -Wait | Out-Null
  Write-Host '(processus arrete apres 12s : le pool pg de init-db.js reste ouvert)' -ForegroundColor Yellow
}
if (Test-Path $raw) {
  $lines = Get-Content $raw -Encoding UTF8
  foreach ($line in $lines) {
    if ($line -match 'injected env \(\d+\) from \.env') { continue }
    Write-Host (Protect-Secrets $line)
  }
  $lines | ForEach-Object { Protect-Secrets $_ } | Where-Object { $_ -notmatch 'injected env \(\d+\) from \.env' } | Set-Content 'tests/mourad/results/db-init-output.txt' -Encoding UTF8
  Remove-Item $raw -Force
}
Write-Host ''
Write-Host '$ node tests/mourad/postgres-check.js' -ForegroundColor Cyan
$code = Invoke-Stream 'node tests/mourad/postgres-check.js' 'tests/mourad/results/postgres-check-output.txt'
Write-Host ('EXIT=' + $code)
