# Helpers de capture Propres : fusion stdout/stderr au niveau OS (cmd /c) pour éviter
# les blocs « NativeCommandError » parasites de PowerShell, tout en conservant
# intégralement les vraies erreurs des tests (seuils K6, contraintes SQL, warnings Vite).
# Les secrets éventuels sont masqués avant affichage et avant écriture dans les logs.

$ErrorActionPreference = 'Continue'

function Protect-Secrets {
  param([string]$Line)
  $Line = $Line -replace '(?i)(postgres(?:ql)?://[^:/\s]+:)[^@\s]+(@)', '$1****$2'
  $Line = $Line -replace '(?i)(PGPASSWORD\s*=\s*)\S+', '$1****'
  $Line = $Line -replace '(?i)((?:GROQ|OPENAI|ANTHROPIC)_API_KEY\s*=\s*)\S+', '$1****'
  return $Line
}

function Invoke-Stream {
  param(
    [Parameter(Mandatory = $true)][string]$Command,
    [string]$LogFile = $null
  )
  if ($LogFile) { Set-Content -Path $LogFile -Value '' -Encoding UTF8 }
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = 'cmd.exe'
  $psi.Arguments = '/c "chcp 65001 >nul && ' + $Command + ' 2>&1"'
  $psi.UseShellExecute = $false
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.CreateNoWindow = $true
  $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
  $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
  $proc = [System.Diagnostics.Process]::Start($psi)
  while ($null -ne ($line = $proc.StandardOutput.ReadLine())) {
    # Bruit benigne de préchargement dotenv (n'est pas une erreur de test)
    if ($line -match 'injected env \(\d+\) from \.env') { continue }
    $line = Protect-Secrets $line
    Write-Host $line
    if ($LogFile) { Add-Content -Path $LogFile -Value $line -Encoding UTF8 }
  }
  $stderr = $proc.StandardError.ReadToEnd()
  if ($stderr.Trim()) {
    foreach ($l in $stderr.TrimEnd().Split("`n")) {
      $l = Protect-Secrets $l.TrimEnd("`r")
      Write-Host $l
      if ($LogFile) { Add-Content -Path $LogFile -Value $l -Encoding UTF8 }
    }
  }
  $proc.WaitForExit()
  return $proc.ExitCode
}
