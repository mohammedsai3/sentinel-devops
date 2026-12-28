. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
$env:NODE_OPTIONS = '--max-old-space-size=2048'
Write-Host '=== VALIDATION DU BUILD ET DES COMPOSANTS INFRASTRUCTURE ===' -ForegroundColor Cyan
Write-Host '$ npm run build   # tsc -b && vite build  (NODE_OPTIONS=--max-old-space-size=2048)'
$code = Invoke-Stream 'npm run build' 'tests/mourad/results/build-output.txt'
Write-Host ('EXIT=' + $code)
Write-Host ''
Write-Host '$ Get-ChildItem dist -Recurse -File' -ForegroundColor Cyan
Get-ChildItem 'dist' -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object {
  Write-Host ('  ' + $_.FullName.Replace((Get-Location).Path + '\', ''))
}
