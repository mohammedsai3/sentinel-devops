. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
Write-Host '$ node tests/mourad/resilience-test.js' -ForegroundColor Cyan
$code = Invoke-Stream 'node tests/mourad/resilience-test.js' 'tests/mourad/results/resilience-output.txt'
Write-Host ''
Write-Host ('=== FIN DES TESTS DE RESILIENCE (EXIT=' + $code + ') ===') -ForegroundColor Green
