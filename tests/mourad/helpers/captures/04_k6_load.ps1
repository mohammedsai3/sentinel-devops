. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
Write-Host '$ k6 run --summary-export tests/mourad/results/k6-summary.json tests/mourad/k6-progressive-load.js' -ForegroundColor Cyan
$code = Invoke-Stream '"C:\Users\DELL\AppData\Local\Temp\opencode\k6\k6-v2.4.0-windows-amd64\k6.exe" run --summary-export tests/mourad/results/k6-summary.json tests/mourad/k6-progressive-load.js' 'tests/mourad/results/k6-output.txt'
Write-Host ''
Write-Host ('=== FIN DU TEST K6 (EXIT=' + $code + ') ===') -ForegroundColor Green
