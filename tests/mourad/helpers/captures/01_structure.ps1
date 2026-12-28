. "$PSScriptRoot\_common.ps1"
Set-Location 'C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops'
Write-Host '=== SENTINEL DEVOPS - STRUCTURE DU PROJET (Mourad / QA) ===' -ForegroundColor Cyan
Write-Host 'Racine : server/  src/  tests/  package.json  vite.config.ts  index.html  .env.example'
Write-Host 'server/ : index.js, database.js, pgDatabase.js, init-db.js, groq.js, test-all.js, data/db.json'
Write-Host 'src/    : App.tsx, components/pages/*, services/api.ts, db/database.ts, context/RoleContext.tsx'
Write-Host 'tests/  : mourad/ (scripts K6, resilience, PostgreSQL, captures)'
Write-Host ''
Write-Host '=== package.json (reel) ===' -ForegroundColor Cyan
$pkg = Get-Content 'package.json' -Raw | ConvertFrom-Json
Write-Host ("name=" + $pkg.name + "  version=" + $pkg.version + "  type=" + $pkg.type)
Write-Host 'scripts:'
$pkg.scripts.PSObject.Properties | ForEach-Object { Write-Host ("  npm run " + $_.Name + "  ->  " + $_.Value) }
Write-Host ''
Write-Host 'dependencies clefs : express, cors, dotenv, pg, react, react-dom, jspdf, vite, typescript'
$v = Invoke-Stream 'node --version'
$n = Invoke-Stream 'npm --version'
Write-Host ('Node ' + $v + ' | npm ' + $n)
