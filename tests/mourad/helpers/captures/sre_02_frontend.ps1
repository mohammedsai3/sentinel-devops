. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
Write-Host '=== LANCEMENT DU FRONTEND VITE (proxy /api -> 127.0.0.1:5000) ===' -ForegroundColor Cyan
Write-Host '$ npm run dev -- --config tests/mourad/helpers/vite.capture.config.ts' -ForegroundColor Cyan
Invoke-Stream '".\node_modules\.bin\vite.cmd" --config tests/mourad/helpers/vite.capture.config.ts' | Out-Null
