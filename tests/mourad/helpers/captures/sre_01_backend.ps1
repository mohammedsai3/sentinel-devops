. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
Write-Host '=== LANCEMENT DU BACKEND EXPRESS (Mourad / SRE - local isole) ===' -ForegroundColor Cyan
Write-Host 'PGHOST=127.0.0.1 PGPORT=5432 PGDATABASE=sentinel_db (secret masque)' -ForegroundColor DarkGray
Write-Host '$ node server/index.js' -ForegroundColor Cyan
Invoke-Stream 'node server/index.js' | Out-Null
