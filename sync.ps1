<#
.SYNOPSIS
  Sincroniza Video Motion Director desde este repositorio hacia Antigravity y Claude Code.
#>
[CmdletBinding()]
param(
  [switch]$ReinstallDeps
)

$ErrorActionPreference = 'Stop'
$RepoRoot = $PSScriptRoot

$AgPlugin = Join-Path $HOME '.gemini\config\plugins\video-motion-director'
$AgSkill  = Join-Path $AgPlugin 'skills\video-motion-director'
$ClaudeAgent = Join-Path $HOME '.claude\agents\video-motion-director.md'
$ClaudeSkill = Join-Path $HOME '.claude\skills\video-motion-director'

function Copy-SkillContent {
  param([string]$DestSkill)
  New-Item -ItemType Directory -Force (Join-Path $DestSkill 'references') | Out-Null
  New-Item -ItemType Directory -Force (Join-Path $DestSkill 'scripts') | Out-Null

  Copy-Item -Force (Join-Path $RepoRoot 'skill\SKILL.md') (Join-Path $DestSkill 'SKILL.md')
  Copy-Item -Recurse -Force (Join-Path $RepoRoot 'skill\references\*') (Join-Path $DestSkill 'references')

  $srcScripts = Join-Path $RepoRoot 'skill\scripts'
  $dstScripts = Join-Path $DestSkill 'scripts'
  Get-ChildItem -File $srcScripts | ForEach-Object {
    Copy-Item -Force $_.FullName (Join-Path $dstScripts $_.Name)
  }
  # Asset subfolders (e.g. fonts/) — everything except node_modules
  Get-ChildItem -Directory $srcScripts | Where-Object { $_.Name -ne 'node_modules' } | ForEach-Object {
    Copy-Item -Recurse -Force $_.FullName $dstScripts
  }

  $pwPkg = Join-Path $dstScripts 'node_modules\playwright-core\package.json'
  if ($ReinstallDeps -or -not (Test-Path $pwPkg)) {
    Write-Host "Instalando playwright-core en $dstScripts ..." -ForegroundColor Cyan
    Push-Location $dstScripts
    try {
      npm install --no-audit --no-fund | Out-Host
      if ($LASTEXITCODE -ne 0) {
        throw "npm install fallo en $dstScripts (codigo $LASTEXITCODE)"
      }
    } finally {
      Pop-Location
    }
  }
}

Write-Host '1. Desplegando plugin de Antigravity (Gemini + Claude)...' -ForegroundColor Green
New-Item -ItemType Directory -Force (Join-Path $AgPlugin 'assets'), (Join-Path $AgPlugin 'rules'), (Join-Path $AgPlugin 'agents') | Out-Null
Copy-Item -Force (Join-Path $RepoRoot 'plugin\plugin.json') (Join-Path $AgPlugin 'plugin.json')
Copy-Item -Force (Join-Path $RepoRoot 'plugin\assets\*') (Join-Path $AgPlugin 'assets')
Copy-Item -Force (Join-Path $RepoRoot 'plugin\rules\*') (Join-Path $AgPlugin 'rules')
Copy-Item -Force (Join-Path $RepoRoot 'plugin\agents\*') (Join-Path $AgPlugin 'agents')
Copy-SkillContent -DestSkill $AgSkill

Write-Host '2. Desplegando agente y skill de Claude Code...' -ForegroundColor Green
New-Item -ItemType Directory -Force (Split-Path $ClaudeAgent -Parent) | Out-Null
Copy-Item -Force (Join-Path $RepoRoot 'claude\agents\video-motion-director.md') $ClaudeAgent
Copy-SkillContent -DestSkill $ClaudeSkill

Write-Host "OK: Sincronizacion completa ->`n  - $AgPlugin`n  - $ClaudeSkill`n  - $ClaudeAgent" -ForegroundColor Green
