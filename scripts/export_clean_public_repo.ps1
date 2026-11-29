#!/usr/bin/env pwsh
<#
.SYNOPSIS
  Clean-Room Public GitHub Repository Exporter (Track 1 / Zero-PII Release).
  Creates a single-commit public repository containing only HEAD tracked files,
  excluding private Git history (legacy UUIDs / Sheet IDs) and untracked local/ files.
#>
param(
  [string]$DestinationPath = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'Portfolio-OS-Public-Release'),
  [switch]$Force,
  [switch]$PushPublicRemote,
  [switch]$UpdateTag,
  [string]$PublicRemoteUrl = 'https://github.com/rich-www/Portfolio-OS.git'
)

$ErrorActionPreference = 'Stop'
$srcRoot = Split-Path -Parent $PSScriptRoot
Set-Location $srcRoot

$resolvedSrc = (Resolve-Path $srcRoot).Path
$resolvedDestParent = Split-Path -Parent $DestinationPath
if ($resolvedDestParent -and -not (Test-Path $resolvedDestParent)) {
  New-Item -ItemType Directory -Path $resolvedDestParent -Force | Out-Null
}
if ($DestinationPath -eq $resolvedSrc) {
  throw 'DestinationPath cannot be the same directory as the source repository.'
}

Write-Host '1/5 Rebuilding single-file Apps Script bundle...' -ForegroundColor Cyan
pwsh -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'build_bundle.ps1')
if ($LASTEXITCODE -ne 0) { throw 'Bundle build failed.' }

Write-Host '2/5 Running Zero-PII Repo Audit on source HEAD...' -ForegroundColor Cyan
pwsh -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'audit_zero_pii_repo.ps1')
if ($LASTEXITCODE -ne 0) { throw 'Source Zero-PII Repo Audit failed.' }

if (Test-Path $DestinationPath) {
  if (-not $Force) {
    throw "Destination already exists: $DestinationPath. Re-run with -Force to replace it cleanly."
  }
  Remove-Item -Path $DestinationPath -Recurse -Force
}
New-Item -ItemType Directory -Path $DestinationPath -Force | Out-Null

Write-Host "3/5 Copying public git-tracked files into clean-room directory: $DestinationPath" -ForegroundColor Cyan
$excludedPublicPatterns = @(
  '^PROJECT_STATUS\.md$',
  '^GEMINI\.md$',
  '^AGENTS\.md$',
  '^Backlog/',
  '^Specifications/1\.4\.5/',
  '^Specifications/1\.4\.6/',
  '^00_Governance_Docs/ips_v1_4_6_portfolio_os_technical_specification\.md$',
  '\.lnk$',
  '\.rtf$'
)
$tracked = @(git ls-files | Where-Object {
    $p = $_
    $keep = $true
    foreach ($rx in $excludedPublicPatterns) {
      if ($p -match $rx) { $keep = $false; break }
    }
    $keep
  })
foreach ($rel in $tracked) {
  if (-not (Test-Path $rel) -or (Get-Item $rel).PSIsContainer) { continue }
  $target = Join-Path $DestinationPath $rel
  $targetDir = Split-Path -Parent $target
  if (-not (Test-Path $targetDir)) {
    New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
  }
  Copy-Item -Path $rel -Destination $target -Force
}

Write-Host '3b/5 Neutralizing household quasi-identifiers (R39-08 / V36-07) in public clean-room copy & rebuilding bundle...' -ForegroundColor Cyan
$pubCfgPath = Join-Path $DestinationPath 'src/00_Config.js'
if (Test-Path $pubCfgPath) {
  $pubCfg = Get-Content -Raw -Encoding UTF8 $pubCfgPath
  $pubCfg = $pubCfg -replace "birthYearMonth:\s*'1974-06'", "birthYearMonth: '1980-06'"
  $pubCfg = $pubCfg -replace "birthYearMonth:\s*'1977-06'", "birthYearMonth: '1982-06'"
  $pubCfg = $pubCfg -replace "birthYearMonth:\s*'1977-08'", "birthYearMonth: '1982-08'"
  $pubCfg = [regex]::Replace($pubCfg, "(HOUSEHOLD_CONFIG:\s*\{[^}]*?)stateOfResidence:\s*'FL'", '${1}stateOfResidence: ''TX''')
  $pubCfg = $pubCfg -replace 'projectedMagi:\s*460000', 'projectedMagi: 250000'
  $pubCfg = $pubCfg -replace 'projectedTaxableIncome:\s*400000', 'projectedTaxableIncome: 210000'
  $pubCfg = $pubCfg -replace '\|\|\s*460000\b', '|| 250000'
  [System.IO.File]::WriteAllText($pubCfgPath, $pubCfg, (New-Object System.Text.UTF8Encoding $false))
}
$pubSheetPath = Join-Path $DestinationPath 'src/01_SheetBuilder.js'
if (Test-Path $pubSheetPath) {
  $pubSheet = Get-Content -Raw -Encoding UTF8 $pubSheetPath
  $pubSheet = $pubSheet -replace '460000\.00', '250000.00'
  $pubSheet = $pubSheet -replace '\b460000\b', '250000'
  $pubSheet = $pubSheet -replace ",\s*1974\]", ', 1980]'
  $pubSheet = $pubSheet -replace 'pCap\(1,\s*325000,\s*100000\)', 'pCap(1, 150000, 100000)'
  $pubSheet = $pubSheet -replace 'pCap\(([3-7]),\s*0,\s*138000\)', 'pCap($1, 0, 100000)'
  [System.IO.File]::WriteAllText($pubSheetPath, $pubSheet, (New-Object System.Text.UTF8Encoding $false))
}
$pubPlanPath = Join-Path $DestinationPath 'src/05_SpecializedPlanners.js'
if (Test-Path $pubPlanPath) {
  $pubPlan = Get-Content -Raw -Encoding UTF8 $pubPlanPath
  $pubPlan = $pubPlan -replace '\|\|\s*460000\b', '|| 250000'
  $pubPlan = $pubPlan -replace 'priorYearAgiUsd:\s*460000', 'priorYearAgiUsd: 250000'
  [System.IO.File]::WriteAllText($pubPlanPath, $pubPlan, (New-Object System.Text.UTF8Encoding $false))
}
$pubStagedPath = Join-Path $DestinationPath 'src/10_StagedDeploymentEngine.js'
if (Test-Path $pubStagedPath) {
  $pubStaged = Get-Content -Raw -Encoding UTF8 $pubStagedPath
  $pubStaged = $pubStaged -replace 'plannedBonds:\s*325000', 'plannedBonds: 150000'
  $pubStaged = $pubStaged -replace 'plannedBonds:\s*140000', 'plannedBonds: 100000'
  $pubStaged = $pubStaged -replace 'plannedEquities:\s*125000', 'plannedEquities: 100000'
  $pubStaged = $pubStaged -replace 'plannedEquities:\s*138000', 'plannedEquities: 100000'
  [System.IO.File]::WriteAllText($pubStagedPath, $pubStaged, (New-Object System.Text.UTF8Encoding $false))
}
pwsh -NoProfile -ExecutionPolicy Bypass -File (Join-Path $DestinationPath 'scripts/build_bundle.ps1') | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Clean-room bundle rebuild failed!' }

Write-Host '4/5 Initializing single-commit Git repository & release tag...' -ForegroundColor Cyan
$versionLine = Select-String -Path (Join-Path $DestinationPath 'src/00_Config.js') -Pattern "VERSION:\s*'([^']+)'" | Select-Object -First 1
$ver = if ($versionLine -and $versionLine.Matches.Count -gt 0) { $versionLine.Matches[0].Groups[1].Value } else { '3.4.0' }
$tagName = "v$ver"

Set-Location $DestinationPath
git init -b main | Out-Null
git config user.name 'rich-www'
git config user.email 'rich-www@users.noreply.github.com'
git add -A
git commit -m "release: Portfolio Operating System $tagName (Zero-PII Open-Source Release)" | Out-Null
git tag -a $tagName -m "Portfolio OS $tagName"

Write-Host '5/5 Auditing clean-room repository files & Git commit history...' -ForegroundColor Cyan
pwsh -NoProfile -ExecutionPolicy Bypass -File (Join-Path $DestinationPath 'scripts/audit_zero_pii_repo.ps1') -StrictPublicRelease
if ($LASTEXITCODE -ne 0) { throw 'Clean-room Zero-PII audit failed!' }

$commitCount = [int](git rev-list --count HEAD)
if ($commitCount -ne 1) { throw "Expected 1 clean-room commit, found $commitCount." }

$histCheck = git --no-pager show --no-textconv HEAD | Select-String -Pattern 'ACT-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|1[a-zA-Z0-9_-]{42,43}' | Where-Object {
  $_.Line -notmatch '00000000-1111-2222-3333-444444444444|1440px|1160px|100000'
}
$realHistHits = @($histCheck | Where-Object { $_.Line -match 'ACT-[0-9a-f]{8}-' }).Count
if ($realHistHits -gt 0) { throw "Historical diff scan detected $realHistHits unredacted UUID hit(s)!" }

Write-Host "[PASS] Clean-Room Public GitHub Repository ready at $DestinationPath ($($tracked.Count) files, $commitCount commit, tag $tagName, 0 historical or working-tree PII leaks)." -ForegroundColor Green

if ($PushPublicRemote) {
  Write-Host "6/6 Syncing clean-room release to $PublicRemoteUrl (no --force)..." -ForegroundColor Cyan
  $existingOrigin = git remote get-url origin 2>$null
  if ($existingOrigin) {
    git remote set-url origin $PublicRemoteUrl | Out-Null
  }
  else {
    git remote add origin $PublicRemoteUrl | Out-Null
  }

  $prevPrompt = $env:GIT_TERMINAL_PROMPT
  $prevGcm = $env:GCM_INTERACTIVE
  $env:GIT_TERMINAL_PROMPT = '0'
  $env:GCM_INTERACTIVE = 'never'
  try {
    git -c credential.interactive=never fetch origin main 2>$null | Out-Null
    $hasOriginMain = $false
    try {
      git rev-parse --verify origin/main 2>$null | Out-Null
      if ($LASTEXITCODE -eq 0) { $hasOriginMain = $true }
    }
    catch { $hasOriginMain = $false }

    if ($hasOriginMain) {
      git reset --soft origin/main | Out-Null
      git add -A | Out-Null
      git commit -m "release: Portfolio Operating System $tagName (Zero-PII Open-Source Release)" | Out-Null
      git tag -f -a $tagName -m "Portfolio OS $tagName" | Out-Null
      pwsh -NoProfile -ExecutionPolicy Bypass -File (Join-Path $DestinationPath 'scripts/audit_zero_pii_repo.ps1') -StrictPublicRelease
      if ($LASTEXITCODE -ne 0) { throw 'Clean-room Zero-PII audit failed after parenting onto origin/main!' }
    }

    git -c credential.interactive=never push -u origin main
    if ($LASTEXITCODE -ne 0) { throw "Failed to push main to $PublicRemoteUrl (authenticate GitHub credentials once interactively and re-run)." }

    $remoteTag = git -c credential.interactive=never ls-remote --tags origin "refs/tags/$tagName" 2>$null
    if ($remoteTag -and $UpdateTag) {
      git -c credential.interactive=never push origin ":refs/tags/$tagName"
      if ($LASTEXITCODE -ne 0) { throw "Failed to delete existing tag $tagName on $PublicRemoteUrl before updating." }
      git -c credential.interactive=never push origin $tagName
      if ($LASTEXITCODE -ne 0) { throw "Failed to push updated tag $tagName to $PublicRemoteUrl." }
    }
    elseif (-not $remoteTag) {
      git -c credential.interactive=never push origin $tagName
      if ($LASTEXITCODE -ne 0) { throw "Failed to push tag $tagName to $PublicRemoteUrl." }
    }
    else {
      Write-Host "  (Tag $tagName already exists on origin; pass -UpdateTag to move it to the new commit.)" -ForegroundColor Yellow
    }
    Write-Host "[PASS] Uploaded $tagName (main + tag) to $PublicRemoteUrl cleanly." -ForegroundColor Green
  }
  finally {
    $env:GIT_TERMINAL_PROMPT = $prevPrompt
    $env:GCM_INTERACTIVE = $prevGcm
  }
}

Set-Location $srcRoot
