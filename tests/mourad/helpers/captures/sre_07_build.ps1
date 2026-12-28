. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
$env:NODE_OPTIONS = '--max-old-space-size=2048'
Write-Host '=== VALIDATION COMPILATION TYPESCRIPT / VITE ===' -ForegroundColor Cyan
Write-Host '$ npm run build   # tsc -b && vite build  (NODE_OPTIONS=--max-old-space-size=2048)'
$code = Invoke-Stream 'npm run build' 'tests/mourad/results/build-output.txt'
Write-Host ('EXIT=' + $code)
