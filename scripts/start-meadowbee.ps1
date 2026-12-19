<#
.SYNOPSIS
  Clean single-instance launcher for MeadowBee (Vite dev server on a fixed port).

.DESCRIPTION
  1. Finds every node.exe whose command line points into THIS repo (orphaned Vite
     servers from earlier runs, on any port) and kills its process tree.
  2. Verifies the target port is free. If something that is NOT MeadowBee owns it,
     the script refuses to touch it and exits with a clear message.
  3. Starts exactly one Vite process in the foreground (Ctrl+C stops it cleanly).

.EXAMPLE
  .\scripts\start-meadowbee.ps1            # start on 3001 and open the browser
  .\scripts\start-meadowbee.ps1 -NoOpen    # start without opening a browser tab
  .\scripts\start-meadowbee.ps1 -Stop      # just kill any running MeadowBee servers
#>
[CmdletBinding()]
param(
  [int]$Port = 3001,
  [switch]$NoOpen,
  [switch]$Stop
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$viteJs = Join-Path $root 'node_modules\vite\bin\vite.js'

function Write-Step([string]$msg) { Write-Host "[meadowbee] $msg" -ForegroundColor Cyan }

# Normalize slashes + case so "C:/Users/.../meadowbee" and "C:\Users\...\meadowbee" both match.
$rootKey = $root.Replace('/', '\').ToLowerInvariant()

function Get-MeadowBeeProcesses {
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
    Where-Object {
      $_.CommandLine -and
      $_.CommandLine.Replace('/', '\').ToLowerInvariant().Contains($rootKey) -and
      $_.CommandLine -match 'vite'
    }
}

function Stop-MeadowBee {
  $procs = @(Get-MeadowBeeProcesses)
  if ($procs.Count -eq 0) {
    Write-Step 'No running MeadowBee servers found.'
    return
  }
  foreach ($p in $procs) {
    Write-Step "Killing orphan MeadowBee process PID $($p.ProcessId)"
    # /T kills the whole tree (any helper children), /F forces it.
    & taskkill.exe /PID $p.ProcessId /T /F 2>$null | Out-Null
  }
  Start-Sleep -Milliseconds 500
}

Stop-MeadowBee
if ($Stop) { exit 0 }

# --- Port guard: never kill a process we don't own -----------------------------
$listener = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) {
  $owner = Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
  Write-Host "[meadowbee] Port $Port is held by '$($owner.Name)' (PID $($owner.ProcessId)), which is not MeadowBee." -ForegroundColor Red
  Write-Host "[meadowbee] Free that port or run with -Port <other>. Refusing to kill a foreign process." -ForegroundColor Red
  exit 1
}

# --- Dependencies --------------------------------------------------------------
if (-not (Test-Path $viteJs)) {
  Write-Step 'node_modules missing - running npm install (one time)...'
  Push-Location $root
  try { & npm.cmd install } finally { Pop-Location }
  if (-not (Test-Path $viteJs)) { throw 'npm install did not produce node_modules\vite. Check the output above.' }
}

# --- Launch --------------------------------------------------------------------
Write-Step "Starting MeadowBee on http://localhost:$Port"
Write-Step 'Tablets/phones on the same Wi-Fi: use the "Network" URL Vite prints below.'
Write-Step '  (Browsers only allow the microphone on localhost/HTTPS, so Voice Bee over'
Write-Step '   plain LAN http falls back to the on-screen letter pad.)'
Write-Step 'Press Ctrl+C to stop.'
$env:VITE_CONFIG_NATIVE_IGNORE_WARNING = 'true'

$viteArgs = @($viteJs, '--port', "$Port", '--strictPort', '--host', '0.0.0.0')
if (-not $NoOpen) { $viteArgs += '--open' }

Push-Location $root
try {
  # Run node directly (no npm/cmd wrapper) so there is exactly ONE process and
  # Ctrl+C / closing the window kills it - no orphan left holding the port.
  & node.exe @viteArgs
} finally {
  Pop-Location
}
