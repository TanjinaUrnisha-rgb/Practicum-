param([switch]$Demo)
$ErrorActionPreference = 'Stop'
$inventoryRuntime = Join-Path $env:LOCALAPPDATA 'InventoryTools/node-v22.16.0'
if (Test-Path -LiteralPath (Join-Path $inventoryRuntime 'node.exe')) { $env:Path = "$(Join-Path $inventoryRuntime 'node_modules/.bin');$inventoryRuntime;C:\Program Files\nodejs;$env:Path" }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node 22 LTS and reopen PowerShell.' }
$inventoryNodeMajor = [int]((& node --version).TrimStart('v').Split('.')[0])
if ($inventoryNodeMajor -lt 22 -or $inventoryNodeMajor -ge 25) { throw 'Use Node 22 LTS (tested) or a version supported by package.json.' }
Push-Location -LiteralPath $PSScriptRoot
try { if ($Demo) { node scripts/dev.mjs --demo } else { node scripts/dev.mjs } } finally { Pop-Location }
