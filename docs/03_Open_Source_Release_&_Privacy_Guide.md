# 03 — Open-Source Release, Privacy & Contributor Guide (`v3.20.0`)

**Purpose:** Step-by-step instructions for (1) keeping personal household IDs strictly isolated from open-source code, (2) exporting a 100% PII-free public GitHub repository or `"Make a copy"` beginner starter workbook, (3) filing zero-PII bug reports, and (4) contributing annual tax packs and tests.

---

## 1. How Portfolio OS Protects Personal Privacy (`OSS-01` & `OSS-03`)

Portfolio OS separates configuration into two tiers:

1. **Public Statutory & Security Metadata (Safe for Git):**
   * `CONFIG.STATUTORY_TAX_PACKS` (`src/00_Config.js`) & [`taxpacks/2026.json`](../taxpacks/2026.json) (`US-2026.v4`): Single-source Federal ordinary & LTCG brackets (all 4 statuses `mfj`/`single`/`mfs`/`hoh`), standard/senior deductions, NIIT thresholds, `§ 199A` SSTB corridors, `§ 223` HSA / `§ 219(g)` / `§ 408A` IRA phaseouts, ACA `400% FPL` & Medicare `IRMAA` cliffs, `402(g)`/`415(c)` caps, and all 50-State + DC rates — with fail-closed year-rollover protection (`TAX_PACK_MISSING_FOR_YEAR`).
   * `CONFIG.SECURITY_METADATA`, `CONFIG.INDEX_EQUIVALENCE_CLASSES`, `CONFIG.MICROSTRUCTURE_PROFILES`, `CONFIG.ETF_PLAIN_NAMES`, `CONFIG.PLAIN_ENGLISH_GLOSSARY`, and `CONFIG.NAMED_TARGETS`.
   * `fixtures/fixture_01..03.json` & `config_templates/household.config.example.json`: Synthetic household archetypes with redacted account IDs (`ACCT-TAX-01`, `OWNER-A`) and strict synthetic suffixes (`...0001`–`...0099`).
2. **Private Household Overrides (Never Pushed to Public GitHub):**
   * **Runtime Secret Credentials** (`SIMPLEFIN_ACCESS_URL`, `DRIVE_LOT_DROP_FOLDER_ID`, `DRIVE_ARCHIVE_FOLDER_ID`, `DRIVE_BACKUP_FOLDER_ID`): Stored strictly in Google Apps Script `ScriptProperties` — never in source files or sheet cells.
   * **Externalized Account Registry (`LOCAL_HOUSEHOLD_JSON`):** Run **`Portfolio OS` → `All tools (advanced)` → `Developer, Privacy & QA` → `Backup accounts to private ScriptProperties`** to store your private account mappings inside `ScriptProperties` cleanly outside Git source code.

---

## 2. Public Template Exporter (`BEGINNER_3_FUND` vs Reference 11-Account)

When creating a public `"Make a copy"` Google Sheet or resetting a template copy:
* **In Google Sheets (Dry-Run Audit First):** Run **`Portfolio OS` → `All tools (advanced)` → `Developer, templates & QA` → `Verify public template readiness (dry-run)`** (`auditPublicTemplateReadiness`) to verify non-destructively whether private `ScriptProperties` or non-synthetic account suffixes are present before sharing.
* **In Google Sheets (Sanitize a Copy):** Open **`Portfolio OS` → `All tools (advanced)` → `Developer, templates & QA` → `Sanitize copy as public template`** and type `PUBLIC_TEMPLATE` (only run on a *copy*, never your live workbook!). Clear-list includes `LOCAL_HOUSEHOLD_JSON`, SimpleFIN/Drive keys, `AI_PROPOSAL_UNDO_HISTORY_JSON`, and `CONCEPT_VIEW_COUNTS_JSON`.
* **In Apps Script (`starterMode`):**
  * `exportSanitizedPublicTemplateSpec({})` exports the 11-account reference template (100% synthetic `...0001`–`...0011` suffixes).
  * `exportSanitizedPublicTemplateSpec({ starterMode: 'BEGINNER_3_FUND', includeDemoLots: true })` exports a clean **4-account `3-Fund Boglehead` starter workbook** (`Emergency Cash Savings`, `Taxable Brokerage`, `Traditional / Rollover IRA`, `Roth IRA`) defaulted to **`UI_MODE: 'SIMPLE'`** (3 everyday tabs) with `$0` personal PII.

---

## 3. Clean-Room Public GitHub Export & Zero-PII Audit

> [!IMPORTANT]
> If your private repo previously held personal CSVs or IDs in older commits, **never `git push` private history directly to a public remote.** Use the clean-room exporter below to generate a single-commit public repository in `../Portfolio-OS-Public-Release`.

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/export_clean_public_repo.ps1 -Force
```

Run the independent Zero-PII & strict synthetic-suffix regex gate anytime:

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/audit_zero_pii_repo.ps1
```

---

## 4. Sharing Reproducible Zero-PII Bug Reports (`OSS-03`)

To share a portfolio state in a GitHub Issue or AI chat **without revealing real net worth or account numbers**:
1. Click **`Portfolio OS` → `All tools (advanced)` → `Developer, Privacy & QA` → `Export sanitized debug bundle`**.
2. Portfolio OS strips all `Account_Number` and `SimpleFIN_Account_ID` values, pseudonomizes owners (`OWNER-A`, `OWNER-B`, `JOINT`), homomorphically scales dollar amounts (`alpha = 0.418x`) while preserving 100% of portfolio weights and lot `% G/L`, and blocks export if `scanForPiiLeaks()` or `scanForNonSyntheticAccountSuffixes()` finds a single leak.

---

## 5. Contributor Guide: Annual Tax Packs, CLI Validators & `272`-Test Suite

1. **Annual Statutory Tax Packs (`taxpacks/2026.json`, `taxpacks/2027.json`):** Mirror every addition into `CONFIG.STATUTORY_TAX_PACKS['YYYY']` (`src/00_Config.js`) with `>= 4` cited IRS/CMS authorities and all 51 state/DC profiles, then validate via `node bin/portfolio_os_cli.js validate-all` (`npm run validate`).
2. **Run Full Verification Suite (`260` Core + `12` Ingestion = `272 / 272` Tests + `30/30` Offline Evals):**
   * **In Google Sheets:** Run **`All tools (advanced)` → `Developer, templates & QA` → `Run core acceptance suite (T1-T260)`** and **`Run ingestion acceptance tests (I-1 to I-12)`**.
   * **In Node.js (`>= 18`):** Run `npm test` (verifies `272/272` tests, `15`-tool / `4`-resource / `7`-prompt MCP server smoke checks, seeded invariant fuzzer, `2026`+`2027` tax-pack JSON parity, `14` `OSS-07` contract schemas, `30/30` offline evals, CLI `validate-all`, and Zero-PII regex checks).
