$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$files = Get-ChildItem -Path (Join-Path $root 'src') -Filter '*.js' | Sort-Object Name
$registryPath = Join-Path $root 'core\engine_registry.js'
$conceptLibPath = Join-Path $root 'core\concept_library.js'
$privateDir = Join-Path $root 'private'
$privateOverlayFiles = @()
if (Test-Path $privateDir) {
  $privateOverlayFiles = @(Get-ChildItem -Path $privateDir -Filter '*.js' | Sort-Object Name)
}
$nl = [Environment]::NewLine
$bundleParts = @()
$sliceSources = @()  # R320-01: (label, path, content) captured at bundle time for post-build parity
foreach ($f in $files) {
  $srcText = Get-Content -Raw -Encoding UTF8 -Path $f.FullName
  $sliceSources += [pscustomobject]@{ Label = "src/$($f.Name)"; Path = $f.FullName; Text = $srcText }
  $bundleParts += "// ==================== $($f.Name) ====================" + $nl + $srcText
  if ($f.Name -eq '00_Config.js') {
    if (Test-Path $registryPath) {
      $regText = Get-Content -Raw -Encoding UTF8 -Path $registryPath
      $sliceSources += [pscustomobject]@{ Label = 'core/engine_registry.js'; Path = $registryPath; Text = $regText }
      $bundleParts += "// ==================== core/engine_registry.js ====================" + $nl + $regText
    }
    if (Test-Path $conceptLibPath) {
      $conText = Get-Content -Raw -Encoding UTF8 -Path $conceptLibPath
      $sliceSources += [pscustomobject]@{ Label = 'core/concept_library.js'; Path = $conceptLibPath; Text = $conText }
      $bundleParts += "// ==================== core/concept_library.js ====================" + $nl + $conText
    }
    # Private household overlay (private repo only; ^private/ is excluded from the public export).
    # Must precede src/10 so PRIVATE_STAGED_WAVES is initialized before DEFAULT_STAGED_WAVES reads it.
    foreach ($pf in $privateOverlayFiles) {
      $pvText = Get-Content -Raw -Encoding UTF8 -Path $pf.FullName
      $sliceSources += [pscustomobject]@{ Label = "private/$($pf.Name)"; Path = $pf.FullName; Text = $pvText }
      $bundleParts += "// ==================== private/$($pf.Name) ====================" + $nl + $pvText
    }
  }
}
$bundleText = $bundleParts -join ($nl + $nl)
$bundlePath = Join-Path $root '01_Operating_Workbook\Portfolio_OS_AppsScript_Bundle.js'
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($bundlePath, $bundleText, $utf8NoBom)

# R320-01 Gate A: Read-back byte parity (detects Drive for Desktop rewriting the bundle immediately after write)
$sha = [System.Security.Cryptography.SHA256]::Create()
$expectedHash = [System.BitConverter]::ToString($sha.ComputeHash($utf8NoBom.GetBytes($bundleText))).Replace('-', '')
$actualHash = [System.BitConverter]::ToString($sha.ComputeHash([System.IO.File]::ReadAllBytes($bundlePath))).Replace('-', '')
if ($expectedHash -ne $actualHash) {
  throw "R320-01 Bundle read-back parity failed: on-disk bundle SHA-256 differs from built text (possible Google Drive sync race). Re-run after Drive settles."
}

# R320-01 Gate B: Per-slice parity — every src/*.js + core/*.js must still byte-match its slice inside the written bundle
$bundleOnDisk = [System.IO.File]::ReadAllText($bundlePath, $utf8NoBom)
foreach ($s in $sliceSources) {
  $nowText = Get-Content -Raw -Encoding UTF8 -Path $s.Path
  if ($nowText -cne $s.Text) {
    throw "R320-01 Source drift: $($s.Label) changed on disk during the build (possible Google Drive sync race / truncation). Check 'git diff' and re-run."
  }
  $marker = "// ==================== $(if ($s.Label -like 'src/*') { $s.Label.Substring(4) } else { $s.Label }) ===================="
  $idx = $bundleOnDisk.IndexOf($marker + $nl, [System.StringComparison]::Ordinal)
  if ($idx -lt 0 -or [string]::CompareOrdinal($bundleOnDisk, $idx + $marker.Length + $nl.Length, $s.Text, 0, $s.Text.Length) -ne 0) {
    throw "R320-01 Bundle slice parity failed for $($s.Label): bundle slice does not byte-match source file."
  }
}

# R320-01 Gate C: Test-harness structural integrity (catches tail truncations like the v3.20.0 _testT238/_testT239 incident)
foreach ($h in @(@{ File = 'src\07_TestHarness_T1_T14.js'; Rx = "_runIsolatedTest\('T(\d+)',\s*'(?:[^'\\]|\\.)*',\s*([A-Za-z0-9_]+)\)"; Prefix = 'T' },
                 @{ File = 'src\09_TestHarness_Ingestion_I1_I5.js'; Rx = "runIso\('I-(\d+)',\s*'(?:[^'\\]|\\.)*',\s*([A-Za-z0-9_]+)\)"; Prefix = 'I-' })) {
  $hRaw = Get-Content -Raw -Encoding UTF8 -Path (Join-Path $root $h.File)
  $regs = [regex]::Matches($hRaw, $h.Rx)
  if ($regs.Count -eq 0) { throw "R320-01 Harness gate: no registered tests found in $($h.File)" }
  $ids = @($regs | ForEach-Object { [int]$_.Groups[1].Value })
  for ($i = 0; $i -lt $ids.Count; $i++) {
    if ($ids[$i] -ne ($i + 1)) { throw "R320-01 Harness gate: $($h.File) test IDs not contiguous at position $($i + 1) (found $($h.Prefix)$($ids[$i]))" }
  }
  foreach ($m in $regs) {
    $fnRef = $m.Groups[2].Value
    if ($hRaw -notmatch "(?m)^function\s+$([regex]::Escape($fnRef))\s*\(") {
      throw "R320-01 Harness gate: $($h.Prefix)$($m.Groups[1].Value) references missing function $fnRef in $($h.File) (truncated working tree?)"
    }
  }
}

$fnMatches = [regex]::Matches($bundleText, '(?m)^function\s+([A-Za-z0-9_]+)\s*\(')
$fnNames = $fnMatches | ForEach-Object { $_.Groups[1].Value }
$dups = $fnNames | Group-Object | Where-Object { $_.Count -gt 1 } | ForEach-Object { "$($_.Name) ($($_.Count))" }
if ($dups.Count -gt 0) {
  throw ("Duplicate top-level functions detected: " + ($dups -join ', '))
}

$braceFiles = @($files) + @(Get-ChildItem -Path (Join-Path $root 'core') -Filter '*.js' -ErrorAction SilentlyContinue)
foreach ($f in $braceFiles) {
  $raw = Get-Content -Raw -Encoding UTF8 -Path $f.FullName
  $o = ([regex]::Matches($raw, '\{')).Count
  $c = ([regex]::Matches($raw, '\}')).Count
  if ($o -ne $c) {
    throw "Brace mismatch in $($f.Name): open=$o close=$c"
  }
}

$bO = ([regex]::Matches($bundleText, '\{')).Count
$bC = ([regex]::Matches($bundleText, '\}')).Count
if ($bO -ne $bC) {
  throw "Brace mismatch in bundle: open=$bO close=$bC"
}

# OSS-05 Parity Gate: Validate taxpacks/2026.json and taxpacks/2027.json against embedded CONFIG.STATUTORY_TAX_PACKS
$cfgRaw = Get-Content -Raw -Encoding UTF8 -Path (Join-Path $root 'src\00_Config.js')
foreach ($yr in @('2026', '2027')) {
  $taxJsonPath = Join-Path $root "taxpacks\$yr.json"
  if (-not (Test-Path $taxJsonPath)) { throw "Missing canonical taxpacks/$yr.json" }
  $taxJson = Get-Content -Raw -Encoding UTF8 -Path $taxJsonPath | ConvertFrom-Json
  if ($cfgRaw -notmatch [regex]::Escape("packId: '$($taxJson.packId)'") -or $cfgRaw -notmatch [regex]::Escape("stateRateModel: '$($taxJson.stateRateModel)'")) {
    throw "OSS-05 Tax pack parity mismatch between taxpacks/$yr.json ($($taxJson.packId)) and src/00_Config.js"
  }
  if ($cfgRaw -notmatch [regex]::Escape("oasdiWageBase: $($taxJson.retirementCaps.oasdiWageBase)") -or $cfgRaw -notmatch [regex]::Escape("rothCatchUpWageThreshold: $($taxJson.retirementCaps.rothCatchUpWageThreshold)") -or $cfgRaw -notmatch [regex]::Escape("hdhpMinDeductible: { self: $($taxJson.retirementCaps.hdhpMinDeductible.self), family: $($taxJson.retirementCaps.hdhpMinDeductible.family) }")) {
    throw "OSS-05 Tax pack parity mismatch on retirementCaps fields between taxpacks/$yr.json and src/00_Config.js"
  }
  foreach ($st in @('mfj', 'single', 'mfs', 'hoh')) {
    if ($null -eq $taxJson.ordinaryBrackets.$st -or $null -eq $taxJson.ltcgBrackets.$st) {
      throw "taxpacks/$yr.json missing filing status '$st'"
    }
  }
  if (($taxJson.states | Get-Member -MemberType NoteProperty).Count -ne 51) {
    throw "taxpacks/$yr.json must contain 51 states (50 US States + DC)"
  }
}

# R39-01 Static Gate: Forbid bare sandbox.CONFIG reads in tests/*.js, mcp/*.js, core/*.js, or bin/*.js
foreach ($dirName in @('tests', 'mcp', 'core', 'bin')) {
  $dirPath = Join-Path $root $dirName
  if (Test-Path $dirPath) {
    foreach ($jf in (Get-ChildItem -Path $dirPath -Filter '*.js')) {
      $rawJs = Get-Content -Raw -Encoding UTF8 -Path $jf.FullName
      if ($rawJs -match 'sandbox\.CONFIG\b') {
        throw "R39-01 Static Gate failed: bare sandbox.CONFIG reference in $dirName/$($jf.Name)"
      }
    }
  }
}

# R39-02 Static Gate: Forbid direct STATUTORY_TAX_PACKS[...] lookups outside src/00_Config.js
# R312-04 Static Gate: Forbid direct (hh|HOUSEHOLD_CONFIG).taxYear || fallbacks outside src/00_Config.js
foreach ($f in $files) {
  if ($f.Name -eq '00_Config.js') { continue }
  $rawSrc = Get-Content -Raw -Encoding UTF8 -Path $f.FullName
  if ($rawSrc -match 'STATUTORY_TAX_PACKS\[') {
    throw "R39-02 Static Gate failed: direct STATUTORY_TAX_PACKS[...] lookup outside src/00_Config.js in $($f.Name)"
  }
  if ($rawSrc -match '(hh|HOUSEHOLD_CONFIG)\.taxYear\s*\|\|') {
    throw "R312-04 Static Gate failed: direct taxYear fallback outside src/00_Config.js in $($f.Name)"
  }
}

# OSS-07 Static Gates: Pure core adapter, JSON Schema Draft 2020-12, TypeScript definitions, and CLI
$schemaPath = Join-Path $root 'schemas\domain_contracts.schema.json'
if (-not (Test-Path $schemaPath)) { throw "OSS-07 Gate failed: missing schemas/domain_contracts.schema.json" }
$schemaObj = Get-Content -Raw -Encoding UTF8 -Path $schemaPath | ConvertFrom-Json
if ($schemaObj.'$schema' -notmatch '2020-12') { throw "OSS-07 Gate failed: domain_contracts.schema.json must use Draft 2020-12" }
$reqDefs = @('Household', 'Account', 'Lot', 'Txn', 'Price', 'PolicyParams', 'TaxPack', 'Ticket', 'TicketBundle', 'PlannerResult', 'HouseholdSnapshot', 'EngineResult', 'BrokerExecutionSpec', 'AiProposalEnvelope')
foreach ($d in $reqDefs) {
  if (-not $schemaObj.'$defs'.$d) { throw "OSS-07 Gate failed: missing `$defs.$d in domain_contracts.schema.json" }
}
$dtsPath = Join-Path $root 'types\portfolio-os.d.ts'
if (-not (Test-Path $dtsPath)) { throw "OSS-07 Gate failed: missing types/portfolio-os.d.ts" }
$dtsRaw = Get-Content -Raw -Encoding UTF8 -Path $dtsPath
foreach ($d in $reqDefs) {
  if ($dtsRaw -notmatch "interface $d\b") { throw "OSS-07 Gate failed: missing interface $d in types/portfolio-os.d.ts" }
}
foreach ($pureRel in @('core\load_core.js', 'bin\portfolio_os_cli.js')) {
  $pureAbs = Join-Path $root $pureRel
  if (-not (Test-Path $pureAbs)) { throw "OSS-07 Gate failed: missing $pureRel" }
  $pureRaw = Get-Content -Raw -Encoding UTF8 -Path $pureAbs
  if ($pureRaw -match '\b(SpreadsheetApp|PropertiesService|UrlFetchApp|GmailApp|DriveApp)\b') {
    throw "OSS-07 Gate failed: forbidden Apps Script global found in $pureRel"
  }
}

# V36-01a Static Guard Gate: Verify getSpecIdAuditStatus guards PropertiesService in headless mode
$ingRaw = Get-Content -Raw -Encoding UTF8 -Path (Join-Path $root 'src\08_IngestionEngine.js')
if ($ingRaw -notmatch 'allowScriptProps\s*=[\s\S]*__POS_UNIT_TEST_ISOLATION__[\s\S]*PropertiesService') {
  throw "V36-01a Global Guard missing in getSpecIdAuditStatus (src/08_IngestionEngine.js)"
}

$coreCount = ([regex]::Matches((Get-Content -Raw -Encoding UTF8 (Join-Path $root 'src\07_TestHarness_T1_T14.js')), "_runIsolatedTest\('T\d+'")).Count
$ingCount = ([regex]::Matches((Get-Content -Raw -Encoding UTF8 (Join-Path $root 'src\09_TestHarness_Ingestion_I1_I5.js')), "runIso\('I-\d+'")).Count

Write-Output ("Bundle built OK: {0} modules | {1} lines | {2} top-level fns | 0 dups | TaxPack {3} (51 states, 4 statuses) | {4} Core + {5} Ingestion tests" -f $files.Count, (($bundleText -split "`n").Count), $fnNames.Count, $taxJson.packId, $coreCount, $ingCount)
