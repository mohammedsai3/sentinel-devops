. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
Write-Host '=== WORKFLOW GIT - BRANCHE DEDIEE (aucun push direct sur main) ===' -ForegroundColor Cyan
Write-Host ''
Write-Host '$ git branch --show-current'
Invoke-Stream 'git branch --show-current' | Out-Null
Write-Host ''
Write-Host '$ git status --short --branch'
Invoke-Stream 'git status --short --branch' | Out-Null
Write-Host ''
Write-Host '$ git branch -a'
Invoke-Stream 'git branch -a' | Out-Null
Write-Host ''
Write-Host '$ git log --oneline -4'
Invoke-Stream 'git log --oneline -4' | Out-Null
Write-Host ''
Write-Host '$ git remote -v'
Invoke-Stream 'git remote -v' | Out-Null
