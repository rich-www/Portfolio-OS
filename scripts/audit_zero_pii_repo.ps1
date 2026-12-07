#!/usr/bin/env pwsh
<#
.SYNOPSIS
  Repo-wide Zero-PII Pre-Publish Audit Scanner (ENH-D8) for Portfolio OS.
  Scans all git-tracked files for accidental SimpleFIN ACT-... UUIDs, credentialed URLs,
  real Google Sheet/Drive 44-char IDs, raw brokerage account numbers, or non-example emails.
#>
param(
  [switch]$StrictPublicRelease,
  [string]$DenylistPath = ''
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not $PSBoundParameters.ContainsKey('StrictPublicRelease') -and -not (Test-Path (Join-Path $root 'PROJECT_STATUS.md'))) {
  $StrictPublicRelease = $true
}

if (-not $DenylistPath -and $env:POS_PII_DENYLIST_PATH) {
  $DenylistPath = $env:POS_PII_DENYLIST_PATH
}
if (-not $DenylistPath) {
  $candidateDeny = Join-Path (Split-Path -Parent $root) '.pii_denylist.local.json'
  if (Test-Path $candidateDeny) {
    $DenylistPath = $candidateDeny
  }
}
$denylistLiterals = @()
$denylistRegexes = @()
if ($DenylistPath -and (Test-Path $DenylistPath)) {
  $denyObj = Get-Content -Raw -Encoding UTF8 -Path $DenylistPath | ConvertFrom-Json
  if ($denyObj.literals) { $denylistLiterals = @($denyObj.literals) }
  if ($denyObj.regexPatterns) { $denylistRegexes = @($denyObj.regexPatterns) }
}

$files = @(git ls-files)
$leaks = New-Object System.Collections.Generic.List[string]

$allowUuid = 'ACT-00000000-1111-2222-3333-444444444444'
# Private-only paths (never exported by export_clean_public_repo.ps1) may hold real household values;
# the out-of-repo denylist applies only to files that can reach the public repo.
$privateOnlyPathRx = '^(private/|01_Operating_Workbook/Portfolio_OS_AppsScript_Bundle.js$|00_Governance_Docs/|Specifications/|Backlog/|PROJECT_STATUS.md$|AGENTS.md$|GEMINI.md$|household.config.json$)'
# Public Google Sheet IDs that are intentionally published (fictional sample sheet).
$publicTemplateSheetIds = @('14J9FnNXbfWe2Cc7OzF-8D8T3Tbc1jBQnJ98NJYJ0Nlo')
$allowRawAccts = @('Z12345678', 'X00000000')

foreach ($rel in $files) {
  if (-not (Test-Path $rel) -or (Get-Item $rel).PSIsContainer) { continue }
  $ext = [System.IO.Path]::GetExtension($rel).ToLowerInvariant()
  if ($ext -in @('.lnk', '.rtf')) {
    $leaks.Add("${rel}:1: [FORBIDDEN_BINARY_OR_LINK] $rel")
    continue
  }
  if ($ext -in @('.png', '.jpg', '.jpeg', '.gif', '.ico', '.pdf', '.zip', '.woff', '.woff2')) { continue }

  $lines = @(Get-Content -Path $rel -Encoding UTF8 -ErrorAction SilentlyContinue)
  if (-not $lines) { continue }

  for ($i = 0; $i -lt $lines.Count; $i++) {
    $line = $lines[$i]
    $ln = $i + 1

    # 1. SimpleFIN Account UUIDs
    foreach ($m in [regex]::Matches($line, 'ACT-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'IgnoreCase')) {
      if ($m.Value.ToUpperInvariant() -ne $allowUuid) {
        $leaks.Add("${rel}:${ln}: [SIMPLEFIN_UUID] $($m.Value)")
      }
    }

    # 2. Raw Fidelity/Brokerage alphanumeric account numbers
    foreach ($m in [regex]::Matches($line, '\b[XYZ]\d{8}\b')) {
      if ($m.Value -notin $allowRawAccts) {
        $leaks.Add("${rel}:${ln}: [RAW_ACCT_NUMBER] $($m.Value)")
      }
    }

    # 3. Credentialed basic-auth URLs outside doc/test placeholders
    foreach ($m in [regex]::Matches($line, 'https?://[^\s''"`<>]+:[^\s''"`<>]+@[^\s''"`<>]+')) {
      if ($m.Value -notmatch 'example\.(com|org|invalid)|beta-bridge\.simplefin\.org|://user:pass@host') {
        $leaks.Add("${rel}:${ln}: [CREDENTIAL_URL] $($m.Value)")
      }
    }

    # 4. Real emails outside synthetic example.* / test domains (and synthetic user/secret/pass@beta-bridge.simplefin.org docs)
    foreach ($m in [regex]::Matches($line, '\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b')) {
      if ($m.Value -notmatch '@example\.(com|org|net|invalid)$|@users\.noreply\.github\.com$|^(secret|pass|user)@beta-bridge\.simplefin\.org$') {
        $leaks.Add("${rel}:${ln}: [NON_EXAMPLE_EMAIL] $($m.Value)")
      }
    }

    # 5. Live 44-character Google Sheet / Drive File IDs (starting with 1[A-Za-z0-9_-]{42,43})
    #    Allowlist: the public fictional sample sheet (re-scanned against the denylist each release).
    foreach ($m in [regex]::Matches($line, '\b1[a-zA-Z0-9_-]{42,43}\b')) {
      if ($publicTemplateSheetIds -contains $m.Value) { continue }
      $leaks.Add("${rel}:${ln}: [GOOGLE_DRIVE_OR_SHEET_ID] $($m.Value)")
    }

    # 6. Non-synthetic masked suffixes (...#### outside 0000..0099 / 1234 / 5678 / 9999) or custodian-coded IDs
    if ($line -notmatch '\(?!00\\d\\d') {
      foreach ($m in [regex]::Matches($line, '\b(?:SCHW|FID|CHS|VANG|IBKR)-[A-Z0-9]+-\d{2,4}\b|\b(?:SCHW|FID|CHS)_[A-Z0-9]+_\d{2,4}\b|(?:\.\.\.|…)(?!00\d\d\b|1234\b|5678\b|9999\b)\d{4}\b')) {
        $leaks.Add("${rel}:${ln}: [NON_SYNTHETIC_SUFFIX] $($m.Value)")
      }
    }

    # 7. R312-07: Optional Out-of-Repo Quasi-Identifier Denylist Audit (public-bound files only)
    if ($rel -match $privateOnlyPathRx) { continue }
    foreach ($lit in $denylistLiterals) {
      if ($lit -and $line.IndexOf([string]$lit, [System.StringComparison]::Ordinal) -ge 0) {
        $leaks.Add("${rel}:${ln}: [DENYLIST_LITERAL] Matched external denylist literal")
      }
    }
    foreach ($rx in $denylistRegexes) {
      if ($rx -and $line -match $rx) {
        $leaks.Add("${rel}:${ln}: [DENYLIST_REGEX] Matched external denylist pattern")
      }
    }
  }
}

if ($leaks.Count -gt 0) {
  Write-Host "[FAIL] Zero-PII Repo Audit found $($leaks.Count) potential leak(s):" -ForegroundColor Red
  $leaks | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
  exit 1
}

Write-Host "[PASS] Zero-PII Repo Audit clean: 0 real PII, secret URL, or Drive/Sheet ID leaks across $($files.Count) tracked files." -ForegroundColor Green
exit 0
