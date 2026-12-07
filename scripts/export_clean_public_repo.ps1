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

# R320-01: The clean-room copy is taken from the working tree, so it must be content-identical to committed HEAD.
# Fails if any tracked file has uncommitted edits or was rewritten/truncated by Google Drive sync after commit.
Write-Host '2b/5 Verifying tracked working tree is content-identical to committed HEAD (R320-01)...' -ForegroundColor Cyan
$headDrift = @(git diff --name-only HEAD 2>$null | Where-Object { $_ })
if ($LASTEXITCODE -ne 0) { throw 'R320-01: git diff against HEAD failed.' }
if ($headDrift.Count -gt 0) {
  throw "R320-01 Export blocked: tracked working tree differs from HEAD ($($headDrift -join ', ')). Commit on RichFinSME main first, or restore Drive-sync drift with 'git checkout -- <file>'."
}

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
  '^household\.config\.json$',
  '^\.pii_denylist\.local\.json$',
  '^private/',
  '^Specifications/',
  '^00_Governance_Docs/',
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

Write-Host '3b/5 Verifying clean-room Apps Script bundle without source rewriting (R312-07)...' -ForegroundColor Cyan
pwsh -NoProfile -ExecutionPolicy Bypass -File (Join-Path $DestinationPath 'scripts/build_bundle.ps1') | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Clean-room bundle verification failed!' }

Write-Host '3c/5 Private-overlay leak gate...' -ForegroundColor Cyan
if (Test-Path (Join-Path $DestinationPath 'private')) { throw 'Private overlay directory leaked into clean-room export!' }
$overlayLeaks = @(Get-ChildItem -Path $DestinationPath -Recurse -File |
    Where-Object { $_.Extension -in @('.js', '.json', '.md', '.html', '.ps1', '.yml', '.ts') } |
    Select-String -Pattern 'const\s+PRIVATE_[A-Z0-9_]+\s*=' -List)
if ($overlayLeaks.Count -gt 0) { throw "Private overlay definition leaked into clean-room export: $($overlayLeaks[0].Path)" }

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
    Write-Host "  REMINDER: if the Apps Script bundle changed, refresh the public sample sheet (Extensions > Apps Script > replace Code.gs with the new bundle > Save; then Portfolio OS > All tools (advanced) > Developer, templates & QA > Load 5-min synthetic demo household) and re-scan it against the denylist." -ForegroundColor Yellow
  }
  finally {
    $env:GIT_TERMINAL_PROMPT = $prevPrompt
    $env:GCM_INTERACTIVE = $prevGcm
  }
}

Set-Location $srcRoot
