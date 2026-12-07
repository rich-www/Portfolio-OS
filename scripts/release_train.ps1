#!/usr/bin/env pwsh
<#
.SYNOPSIS
  OSS-09 Release Train & Live-Money Freeze Automation for Portfolio OS.
  - Builds bundle & runs static tax-pack/brace/function gates.
  - Runs Zero-PII Repo Audit (and headless Node CI when node is available).
  - Enforces [T-7, T+1] staged-wave freeze windows + Dec 24-Jan 2 annual holiday freeze
    unless diff is docs/HTML-only or -HotfixReason "<reason>" is provided.
  - Optionally stamps verified build/test counts into PROJECT_STATUS.md (without hand-typing).
#>
param(
  [string]$AsOfDate = (Get-Date -Format 'yyyy-MM-dd'),
  [string[]]$ChangedFiles = @(),
  [string]$HotfixReason = '',
  [switch]$TicketDeltaApproved,
  [switch]$StampDocs,
  [switch]$MarkLiveVerified,
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# R320-01: Snapshot SHA-256 of all product source files before the build so mid-run Drive sync rewrites/truncations fail the train.
function Get-ProductSourceHashes {
  $map = @{}
  foreach ($d in @('src', 'core', 'tests', 'mcp', 'bin', 'schemas', 'types', 'taxpacks', 'scripts')) {
    $dp = Join-Path $root $d
    if (-not (Test-Path $dp)) { continue }
    foreach ($fi in (Get-ChildItem -Path $dp -Recurse -File)) {
      $map[$fi.FullName.Substring($root.Length + 1)] = (Get-FileHash -Algorithm SHA256 -Path $fi.FullName).Hash
    }
  }
  return $map
}
$preRunHashes = Get-ProductSourceHashes

Write-Host '1/4 Running deterministic Apps Script bundle build & static gates...' -ForegroundColor Cyan
$buildOut = pwsh -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'build_bundle.ps1')
if ($LASTEXITCODE -ne 0) { throw 'build_bundle.ps1 failed.' }
Write-Host $buildOut

Write-Host '2/4 Running Zero-PII Repo Audit and required Node headless CI...' -ForegroundColor Cyan
pwsh -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'audit_zero_pii_repo.ps1')
if ($LASTEXITCODE -ne 0) { throw 'audit_zero_pii_repo.ps1 failed.' }

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  throw 'node.exe not found on PATH; Node headless CI is required and cannot be skipped.'
}
node (Join-Path $root 'tests/run_headless_ci.js')
if ($LASTEXITCODE -ne 0) { throw 'Node headless CI failed; release aborted.' }

$postRunHashes = Get-ProductSourceHashes
$driftFiles = @(@($preRunHashes.Keys) + @($postRunHashes.Keys) | Sort-Object -Unique | Where-Object { $preRunHashes[$_] -ne $postRunHashes[$_] })
if ($driftFiles.Count -gt 0) {
  throw "R320-01 Source drift during release train: $($driftFiles -join ', ') changed between build start and CI end (possible Google Drive sync race). Inspect 'git diff' and re-run."
}
Write-Host "  [PASS] R320-01 source stability: $($postRunHashes.Count) product files unchanged across build + CI." -ForegroundColor Green

Write-Host "3/4 Checking OSS-09 Live-Money Freeze Window as of $AsOfDate..." -ForegroundColor Cyan
$dt = [DateTime]::ParseExact($AsOfDate.Substring(0, 10), 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture)
$mmdd = $dt.ToString('MM-dd')
$activeFreeze = $null

if ($mmdd -ge '12-24' -or $mmdd -le '01-02') {
  $holStart = if ($mmdd -le '01-02') { "$($dt.Year - 1)-12-24" } else { "$($dt.Year)-12-24" }
  $holEnd = if ($mmdd -le '01-02') { "$($dt.Year)-01-02" } else { "$($dt.Year + 1)-01-02" }
  $activeFreeze = @{ Label = 'Year-End Holiday Freeze (Dec 24-Jan 2)'; Start = $holStart; End = $holEnd }
}
else {
  # Live-money freeze windows come from the private household schedule when present (private repo),
  # otherwise from the public REFERENCE schedule in src/10 (public repo / generic installs).
  $privateWavePath = Join-Path $root 'private/household_private_overlay.js'
  $waveSourcePath = if (Test-Path $privateWavePath) { $privateWavePath } else { Join-Path $root 'src/10_StagedDeploymentEngine.js' }
  $stagedRaw = Get-Content -Raw -Encoding UTF8 $waveSourcePath
  $waveMatches = [regex]::Matches($stagedRaw, "waveId:\s*'(WAVE_\d+)'[\s\S]*?tradeDate:\s*'(\d{4}-\d{2}-\d{2})'")
  foreach ($wm in $waveMatches) {
    $wId = $wm.Groups[1].Value
    $tDt = [DateTime]::ParseExact($wm.Groups[2].Value, 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture)
    $startDt = $tDt.AddDays(-7)
    $endDt = $tDt.AddDays(1)
    while ($endDt.DayOfWeek -in @([System.DayOfWeek]::Saturday, [System.DayOfWeek]::Sunday)) {
      $endDt = $endDt.AddDays(1)
    }
    if ($dt -ge $startDt -and $dt -le $endDt) {
      $activeFreeze = @{ Label = "$wId freeze"; Start = $startDt.ToString('yyyy-MM-dd'); End = $endDt.ToString('yyyy-MM-dd') }
      break
    }
  }
}

$filesToCheck = @($ChangedFiles)
if ($filesToCheck.Count -eq 0) {
  $gitDirty = @(git status --porcelain | ForEach-Object { if ($_.Length -gt 3) { $_.Substring(3).Trim() } } | Where-Object { $_ })
  if ($gitDirty.Count -gt 0) { $filesToCheck = $gitDirty }
}

if ($null -ne $activeFreeze) {
  $engineTouches = @($filesToCheck | Where-Object {
      $_ -notmatch '^(docs/|README\.md$|CHANGELOG\.md$|PROJECT_STATUS\.md$|.*\.md$|.*\.html$)'
    })
  if ($engineTouches.Count -gt 0 -and [string]::IsNullOrWhiteSpace($HotfixReason)) {
    throw "RELEASE BLOCKED: inside $($activeFreeze.Label) ($($activeFreeze.Start)..$($activeFreeze.End)). Diff touches $($engineTouches[0]). Pass -HotfixReason '<reason>' (logged) or wait until after $($activeFreeze.End)."
  }
  if ($engineTouches.Count -gt 0 -and -not [string]::IsNullOrWhiteSpace($HotfixReason)) {
    Write-Host "  [HOTFIX OVERRIDE LOGGED] Freeze=$($activeFreeze.Label) | Reason=$HotfixReason" -ForegroundColor Yellow
  }
  else {
    Write-Host "  [DOCS/HTML EXEMPT] Inside $($activeFreeze.Label), no engine diff touched." -ForegroundColor Green
  }
}
else {
  Write-Host "  [PASS] Open release window on $AsOfDate (outside [T-7, T+1] wave windows and Dec 24-Jan 2 freeze)." -ForegroundColor Green
}

Write-Host '4/4 Parsing build metrics & optional PROJECT_STATUS count stamping...' -ForegroundColor Cyan
$verMatch = [regex]::Match((Get-Content -Raw -Encoding UTF8 (Join-Path $root 'src/00_Config.js')), "VERSION:\s*'([^']+)'")
$ver = if ($verMatch.Success) { $verMatch.Groups[1].Value } else { '0.0.0' }
$countMatch = [regex]::Match($buildOut, '(\d+) modules .*?(\d+) Core \+ (\d+) Ingestion tests')
$mods = if ($countMatch.Success) { [int]$countMatch.Groups[1].Value } else { 13 }
$core = if ($countMatch.Success) { [int]$countMatch.Groups[2].Value } else { 0 }
$ing = if ($countMatch.Success) { [int]$countMatch.Groups[3].Value } else { 0 }
$total = $core + $ing

if ($StampDocs -and -not $DryRun) {
  $statusPath = Join-Path $root 'PROJECT_STATUS.md'
  if (Test-Path $statusPath) {
    $statusText = Get-Content -Raw -Encoding UTF8 $statusPath
    $stateLabel = if ($MarkLiveVerified) { "LIVE-VERIFIED IN GOOGLE SHEETS V8 ($core Core T1-T$core + $ing Ingestion I-1-I-$ing = $total Tests)" } else { "READY FOR GOOGLE SHEETS V8 LIVE TEST ($core Core T1-T$core + $ing Ingestion I-1-I-$ing = $total Tests across $mods modules)" }
    $statusText = $statusText -replace "(?m)^\*\*Status:\*\*.*$", "**Status:** ``v$ver`` $stateLabel"
    $statusText = $statusText -replace "(?m)^\*\*Last Updated:\*\*.*$", "**Last Updated:** $AsOfDate"
    [System.IO.File]::WriteAllText($statusPath, $statusText, (New-Object System.Text.UTF8Encoding $false))
    Write-Host "  Stamped PROJECT_STATUS.md -> v$ver ($total tests, $mods modules)." -ForegroundColor Green
  }
}

Write-Host "[PASS] OSS-09 Release Train checks complete for v$ver ($core Core + $ing Ingestion = $total Tests)." -ForegroundColor Green
exit 0
