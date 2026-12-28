. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
Write-Host '$ node tests/mourad/api-smoke.js' -ForegroundColor Cyan
$code = Invoke-Stream 'node tests/mourad/api-smoke.js' 'tests/mourad/results/api-smoke-output.txt'
Write-Host ('EXIT=' + $code)
