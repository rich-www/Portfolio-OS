# Changelog — Portfolio Operating System

All notable changes to the Portfolio Operating System (IPS v1.4.8) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [3.20.8] - 2026-12-06

### One public sample sheet

- **The live demo page has a new "See it in Google Sheets" panel.** **Open the sample sheet** shows the fictional household as a real Portfolio OS workbook (read-only, no sign-in). **Make your own copy** puts it in your Google Drive, ready to run from **Portfolio OS → ⚡ Today**.
- **One sheet instead of two.** The blank "Make a copy" template from 3.20.6 is retired. The copy link now uses the sample sheet, so a copy arrives with the sample household already loaded.
- **For real accounts,** the README's **Use it for real** section and the setup guides start from a new, blank spreadsheet with the engine pasted in, which keeps sample and real data apart.
- **Privacy audit:** the allowlisted Google Sheet ID is now the sample sheet's.

## [3.20.7] - 2026-12-06

### Sample household resized

- **Built-in sample household** (`buildSyntheticDemoHouseholdFixture`, also used by the web demo, the offline viewer and the MCP demo snapshot) now uses smaller share counts at the same prices. The core portfolio is about $1.24M, in line with the other fictional households. Tickers, accounts, dates and the tax-loss-harvest candidate are unchanged.
- **If you loaded sample data before this release,** make a fresh copy and choose **Yes** again to see the new figures. Workbooks with your own data are unaffected.

## [3.20.6] - 2026-12-06

### One-click "Make a copy" setup

- **Template sheet:** a public, empty Google Sheet with the engine already attached. Its copy link put a ready-to-run Portfolio OS in your own Google Drive, so there is no code to paste. Try-it time drops from about 15 minutes to about 5.
- **README, setup guides and the live demo** now lead with **Make a copy**. Pasting the engine by hand remains as the fallback. The AI setup prompt uses the copy link first.
- **Privacy audit:** the Google-file-ID check allowlists the template's ID. Every other Sheet or Drive ID still fails the audit.
- **Release checklist:** the public export now reminds the maintainer to refresh the template's engine whenever the bundle changes.

## [3.20.5] - 2026-12-06

### Easier first run for non-developers
- **First-run setup menu (`06_CustomMenu.js`, `01_SheetBuilder.js`):** When a spreadsheet has no Portfolio OS tabs yet, `onOpen()` shows a single **`▶ Set up Portfolio OS (start here)`** item. It builds the workbook, offers a fictional sample household (opening `⚡ Today`) or the guided setup wizard, and then restores the full menu. Users no longer need to pick `buildWorkbookStructure` from the Apps Script function dropdown. `buildWorkbookStructure({ quiet: true })` suppresses its closing alert for this flow. If reading the sheet fails, the full menu still appears (`T191` now also covers the first-run menu).
- **README:** New *Three ways to start* section (Look / Try / Use), step-by-step *Try it in your own Google Sheet* instructions that explain Google's "unverified app" prompt, and a ready-to-paste *Set this up with your AI assistant* prompt. The beginner section is now *Everyday Use (After Setup)*. Stale test and tool counts are corrected.
- **Guides:** The setup guide, open-source quickstart and workbook quick reference use the new first-run flow and link the engine file as plain text, because it is too large for GitHub's normal file view. They also advise keeping sample data and real data in separate spreadsheets. Stale version headers are updated.
- **Demo:** The footer links to the README's sheet setup steps and the AI setup prompt.

---

## [3.20.4] - 2026-12-06

### AI-native demo messaging & project support
- **`demo/index.html`:** The live demo now explains how Portfolio OS is built around an AI assistant. The Google Sheet holds the household context, the engine computes every number, and Claude, ChatGPT or Gemini explains and checks. "Ask the engine" is renamed "The tools your AI calls" to match the 15 MCP read tools.
- **New "What your AI sees" panel:** Shows the exact AI briefing (`buildAiCopilotPromptPack()`) for the selected household, with a **Copy briefing** button. Visitors choose **Mask personal details** (the default; pseudonymous IDs with exact dollar cliffs) or **Include personal details**. In both modes, passwords, API keys, SSNs and full account numbers are always removed.
- **Sponsorship:** Added `.github/FUNDING.yml` (Ko-fi), which shows GitHub's Sponsor button, plus support links in the README and the demo footer.

---

## [3.20.3] - 2026-12-06

### Live browser demo & public reference data
- **`demo/index.html` + `.github/workflows/pages.yml`:** A GitHub Pages demo runs the Apps Script engine bundle directly in the browser. Pick one of four fictional households (the synthetic 11-account demo and the three `OSS-03` golden archetypes) to see the ⚡ Today sidebar rendered read-only, run any of the 15 read-only engine checks, and browse holdings. Spreadsheet-writing buttons are switched off. The Pages build refuses to publish a bundle that contains a private overlay.
- **Reference staged-deployment schedule (`10_StagedDeploymentEngine.js`):** The built-in 8-wave schedule and the primary-taxable cash completion ladder are now fictional reference data (`REFERENCE_STAGED_WAVES`, `REFERENCE_P4_CASH_DONE_THRESHOLDS`). An operator can supply their own schedule through an optional, never-exported `private/*.js` overlay, which `build_bundle.ps1` and `core/load_core.js` load after the core files. Wave 2/3/8 prep, trade-date and Day-31 text is derived from the active schedule rather than hard-coded.
- **Fictional figures throughout:** Example balances, share counts, targets and the headline household size in code comments, tests, fixtures and docs now use a fictional `$1.25M` household. `fixture_02` lots were rebuilt to total exactly `$1,250,000`.
- **Tests:** Schedule-dependent tests (`T37`, `T38`, `T55`, `T197`, `T268`, `T36`) derive their dates and amounts from the active schedule, so the suite passes with or without a private overlay. `node tests/run_headless_ci.js --with-private-overlay` runs the suite with the overlay loaded.
- **Release safety:** The clean-room export excludes `private/`, `Specifications/` and `00_Governance_Docs/`, and fails if any exported file defines a `PRIVATE_*` constant. The optional out-of-repo denylist now applies only to files that can reach the public repo.

---

## [3.20.2] - 2026-12-02

### `R320-14` Overdue Staged-Wave Guard (pulled forward ahead of Wave 2)
- **`10_StagedDeploymentEngine.js`, `13_AiAgentCopilot.js`:** An incomplete wave whose `tradeDate` has passed is now flagged `OVERDUE_VERIFY_FILLS`. This applies to `evaluateStagedWaveStatuses()` (`overdue` / `executionStatus`), to `computeStagedWaveExecutionPlan()` (red verify-fills banner and mode), and to the MCP `preview_staged_waves` tool. While a wave is overdue, `brokerExecutionSpec[]` is empty, so nothing reaches a broker MCP until fills are reconciled in Tab `03` / Tab `09`.
- The overdue check uses the **later** of the requested `asOfDate` and the engine date, so a back-dated MCP request can't re-open executable specs.
- Tab `09` Col `E` keeps its raw `NEXT DUE` / `SCHEDULED` / `COMPLETED` values, so the sheet's `MATCH("NEXT DUE")` formula and conditional formatting are unchanged.
- Added acceptance test `T268` (`268` Core + `12` Ingestion = `280` tests). `T36` now runs each wave on its own trade date. *(Batch 2 tests are renumbered `T269`–`T273` because test IDs must stay contiguous.)*

---

## [3.20.1] - 2026-12-02

### Batch 1 — CI Parity, AI Proposal Trust Boundary & Execution Safety (`R320-01`–`R320-07`)
- **`R320-01` Build & release drift gates (`scripts/build_bundle.ps1`, `scripts/release_train.ps1`, `scripts/export_clean_public_repo.ps1`):** The bundle is read back after writing and compared by SHA-256. Every `src/*.js` and `core/*.js` file must byte-match its slice of the bundle and stay unchanged during the build. Every registered `T`/`I-` test must have contiguous IDs and a defined function, which catches working-tree truncation. Brace checks now cover `core/*.js`. The release train fails if any product file changes between build start and CI end, and the clean-room exporter refuses to run while tracked files differ from committed `HEAD`.
- **`R320-02` Statement checksum trust boundary (`08_IngestionEngine.js`, `13_AiAgentCopilot.js`, `06_CustomMenu.js`):** Every `NORMALIZED_LOTS` position now requires finite `statementTotalShares` and `statementTotalCostBasisUsd`. Model-supplied totals no longer count as verification. The preview shows a red **`❌ Missing / Unconfirmed Checksum`** with inputs for the statement totals, and **`✓ Confirm & Apply`** stays disabled (and the server refuses to apply) until each position is user-confirmed or matches a live SimpleFIN aggregate row.
- **`R320-03` Lossless undo (`08_IngestionEngine.js`, `13_AiAgentCopilot.js`):** The undo snapshot now records each prior lot's `lotSource` / `reconStatus` (Cols `R:S`) and `§ 1091(d)` / `§ 1223(3)` Cols `U:W`. `undoLastAiProposal()` restores them onto the deterministic `Lot_ID` rows.
- **`R320-04` Undo storage budget (`13_AiAgentCopilot.js`, `08_IngestionEngine.js`, `11_SchemaMigrationsAndAdapters.js`):** Added `_persistAiProposalUndoEntry()`, which keeps `AI_PROPOSAL_UNDO_HISTORY_JSON` under `7,500` UTF-8 bytes. Oversized snapshots move to a hidden `_AI_Undo_Snapshots` sheet keyed by `logId`. If storage overflows or fails, prior undo history is cleared and an explicit **"Undo unavailable for this apply"** warning is returned instead of a silent `ok: true`. The public-template sanitizer deletes the hidden sheet, and the readiness auditor flags it.
- **`R320-05` Engine-date anchoring (`13_AiAgentCopilot.js`):** Lot future-date checks and Tab `08` timestamps use only the engine date. A model-supplied `asOfDate` produces a skew warning.
- **`R320-06` Copy-prompt label (`12_AiCopilotBridge.js`, `06_CustomMenu.js`, `tests/run_headless_ci.js`):** Next-step guidance now quotes the real **`📋 Copy Full Prompt + Portfolio Context`** button (single source: `getAiCopyPromptButtonLabel()`) and names the active privacy mode. A CI lint rejects stale labels.
- **`R320-07` Broker execution specs (`02_MonthlyEngine.js`):** `buildBrokerExecutionSpecs()` emits nothing unless `safetyPassed === true` and `ticketSha256` is a valid 64-hex hash. It also rejects non-positive quantities on buys and sells, marks buys `NOT_APPLICABLE_BUY`, drops sells without `specificLotIds`, and uses the registered custodian or `UNKNOWN_CUSTODIAN` instead of guessing from account IDs.
- Added acceptance tests `T261`–`T267` (`267` Core + `12` Ingestion = `279` tests + `30/30` evals). Updated `T239`, `T246` and `T253` for the new buy lot method and user-confirmed totals.

---

## [3.20.0] - 2026-11-30

### Wave D — `LLM-16` Unified 5-Stage Session Rail & 1-Click Undo + `LLM-20` Annual Value & Tax-Alpha Report + `LLM-17`/`18`/`19` Polish
- **`LLM-16`: 1-Click Undo Last AI Proposal & 5-Stage Session Flow (`13_AiAgentCopilot.js`, `12_AiCopilotBridge.js`, `06_CustomMenu.js`):**
  - Added `previewLastAiProposalUndo()` and `undoLastAiProposal()` for safe LIFO rollback of `NORMALIZED_LOTS` (restoring prior Tab `03` lots via `reconcileCustodianCsvLots`), `POLICY_OR_PROFILE_UPDATE` (reverting `LOCAL_HOUSEHOLD_JSON` & `01_Policy_Config`), and `GOVERNANCE_DECISION_MEMO` (recording an immutable `AI_PROPOSAL_UNDONE` entry in `08_Governance_&_Decision_Log` Cols `A:G` without deleting rows), plus Drive auto-snapshot refresh.
  - Enriched `evaluateGuidedRoutineSteps()` and `buildGuidedRoutineSidebarHtml()` with a live 5-Stage Session Rail (`1.Sync` → `2.Safety` → `3.Orders` → `4.AI Review` → `5.Close`), **`📋 Copy 10-Min AI Session Prompt`**, and **`↩ Undo Last AI Proposal`** controls (mirrored by **`↩ Undo Last Proposal`** in `⚡ Today`).
- **`LLM-20`: Annual Value, Fee-Savings & Tax-Alpha Report (`05_SpecializedPlanners.js`, `12_AiCopilotBridge.js`, `13_AiAgentCopilot.js`, `mcp/portfolio_os_mcp_server.js`, `06_CustomMenu.js`):**
  - Added `evaluateAnnualValueAndTaxAlphaReport()` and `renderAnnualValueAndTaxAlphaHtml()` quantifying annual value delivered (`25 bps` robo & `85 bps` traditional advisor fee avoidance + 10-year `6%` compounded savings, `computeAnnualTlhAndTaxAlphaLedger` tax savings, `Tax-Deferred`/`Tax-Free` ordinary bond shield + Taxable `§ 901` foreign tax credit preservation, and portfolio hygiene / execution discipline) while strictly excluding `Emergency_Reserve` and `outsideNetWorthUsd`.
  - Exposed `annualValueSummary` in `HouseholdSnapshot_v1.precomputedDigest`, `ANNUAL_VALUE_REPORT` prompt mode, 7th MCP prompt (`annual_value_and_tax_alpha_report`), `annualValueReport` inside `run_stress_and_estate_audit`, and menu item **`Annual value, fee-savings & tax-alpha report`**.
- **`LLM-17` & `LLM-18` & `LLM-19`: Public Template Auditor, CLI Validators & Docs (`11_SchemaMigrationsAndAdapters.js`, `bin/portfolio_os_cli.js`, `package.json`, `README.md`, `CONTRIBUTING.md`, `docs/`):**
  - Added `auditPublicTemplateReadiness()` (`Verify public template readiness (dry-run)` menu item) and expanded `clearedSecretProps` with `AI_PROPOSAL_UNDO_HISTORY_JSON` & `CONCEPT_VIEW_COUNTS_JSON`.
  - Added contributor CLI validation subcommands (`validate-taxpack`, `validate-concepts`, `validate-evals`, `validate-all` / `npm run validate`) in `bin/portfolio_os_cli.js`.
  - Added acceptance suite `T253`–`T260` (`260` Core + `12` Ingestion = `272` tests + `30/30` evals + `15`-tool / `4`-resource / `7`-prompt MCP smoke checks + CLI `validate-all`).

---

## [3.19.0] - 2026-11-30

### Wave C — Round-Trip `"Apply Validated AI Proposal"` (`LLM-12` + `LLM-14` + Decision Memo) & Consolidation Guardrails
- **Domain Contract `#14` (`AiProposalEnvelope` / `PortfolioOS_AiProposal_v1` across `schemas/`, `types/`, `11_SchemaMigrationsAndAdapters.js`, `scripts/build_bundle.ps1`):**
  - Added typed envelope contract (`NORMALIZED_LOTS`, `POLICY_OR_PROFILE_UPDATE`, `GOVERNANCE_DECISION_MEMO`) validated identically in Apps Script V8 and headless Node CI (`14` domain contracts total).
- **`LLM-12` Universal Custodian Statement Normalizer (`08_IngestionEngine.js`, `13_AiAgentCopilot.js`):**
  - Added `validateAndApplyNormalizedLotProposal()` supporting Vanguard, IBKR, E\*Trade, Merrill, and pasted PDF tables: enforces registered account lookup, `ACCT-*` -> real `accountId` local translation, `<= asOfDate` dates, exact share (`±0.001`) and cost-basis (`±$0.10`) statement checksums, `detectFifoDisposalAnomaly()`, full `§ 1091(d)` Cols `U:W` preservation via `reconcileCustodianCsvLots()`, Tab `08` Cols `A:G` logging, and `autoExportLatestHouseholdSnapshotToDrive()`.
- **`LLM-14` Guided IPS & Household Setup Interview + Decision Memos (`13_AiAgentCopilot.js`, `12_AiCopilotBridge.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Added `parseAiProposalEnvelope()`, `previewValidatedAiProposal()`, and `applyValidatedAiProposal()` handling markdown code fences, allowlisted `Policy_Config` & `LOCAL_HOUSEHOLD_JSON` keys (including `archetypeId`), Old → New diff tables with separated `"AI's note"`, hard-secret-scrubbed Governance decision memos with `sha256_` snapshot tags, and `AI_PROPOSAL_UNDO_HISTORY_JSON` rollback storage.
  - Added `NORMALIZE_STATEMENT` & `IPS_INTERVIEW` prompt modes plus MCP prompts `#5` & `#6` (`normalize_custodian_statement`, `guided_ips_setup_interview`).
- **In-Sheet UI Proposal Drawers (`06_CustomMenu.js`):**
  - Added collapsible **`📥 Apply Validated AI Proposal`** drawers inside **`⚡ Today`** and **`🤖 AI Copilot (full view)`** with 1-click prompt copy buttons and strict **`Preview & Validate Diff`** gating (`✓ Confirm & Apply` remains disabled until Preview passes `valid: true` on the exact current input).
- **Fractional-ACATS, HSA Wrapper & Solo 401(k) Consolidation Guardrails (`05_SpecializedPlanners.js`):**
  - Added `acatsFractionalAudit` (whole shares in-kind vs fractional sliver cash-in-lieu & `±30`-day underwater wash-sale trap detection), `hsaConsolidationAudit` (`95% Single-Broker Core + Standalone $0-Fee Fidelity HSA`), and `solo401kPlanDocAudit` (Mega-Backdoor Roth + `$250k` IRS Form `5500-EZ` warning) inside `evaluateRoboExitConsolidationPlan()`.
  - Added acceptance suite `T245`–`T252` (`252` Core + `12` Ingestion = `264` tests + `30/30` evals + `15`-tool / `4`-resource / `6`-prompt MCP smoke checks).

---

## [3.18.0] - 2026-11-30

### Wave B — Concept Library v1, `LLM-10`/`11`/`13`/`15`, Size-Gated Fractional Limit Policy, Dual-MCP `brokerExecutionSpec[]` & Portfolio Hygiene Audit
- **Dual-Host Concept Library v1 (`core/concept_library.js`, `scripts/build_bundle.ps1`, `core/load_core.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Added 51 reviewed investing, wash-sale, tax-cliff, microstructure, and Dual-MCP concept cards covering 100% of `core/engine_registry.js` `conceptIds`, enforced hard word caps (`validateConceptLibraryCard`), and exposed `portfolio-os://reference/concepts` as a 4th MCP resource.
- **`LLM-10` & `LLM-11`: `EngineResult` Envelope, `FactRef` Grounding & 3-Depth *"Why This Trade?"* + Teach-Once Fade (`schemas/`, `types/`, `11_*`, `12_*`, `13_*`, `02_*`, `06_*`):**
  - Added typed domain contracts `#12` (`EngineResult`) and `#13` (`BrokerExecutionSpec`), wrapped all `15` canonical read tools in deterministic `facts[]` + `ruleTrail[]` + `conceptIds[]`, added `renderFactRefsInText()` + `verifyAnswerNumericGrounding()` post-checks, and added `buildThreeDepthTradeExplanation()` (`<= 25` / `<= 120` / `<= 400` words with `SpecID` vs `FIFO` worked lot comparisons) plus `CONCEPT_VIEW_COUNTS_JSON` fading after 3 views inside `⚡ Today`.
- **Size-Gated Fractional vs. Whole-Share Limit Policy & Dual-MCP `brokerExecutionSpec[]` (`02_MonthlyEngine.js`, `10_StagedDeploymentEngine.js`, `06_CustomMenu.js`, `13_AiAgentCopilot.js`):**
  - Added configurable `FRACTIONAL_MAX_ORDER_USD` (`0` = uncapped backward-compatible; `> 0` forces whole-share `FLOOR` Limit collars above cap on fractional accounts, editable via `#hhFracMaxUsd` in Settings).
  - Emitted strict `brokerExecutionSpec[]` objects (`LIMIT` vs `DOLLAR_MARKET_SPREAD_GATED`, `maxBidAskSpreadUsd`, `SPECIFIC_LOT`, `ticketSha256`, `humanApprovalRequired: true`) from buy tickets and staged wave generators.
- **Truthifi-Style Portfolio Hygiene Audit (`04_RebalanceEngine.js`, `12_AiCopilotBridge.js`, `13_AiAgentCopilot.js`):**
  - Added `evaluatePortfolioHygieneAudit()` flagging `> 25 bps` non-policy expense drag (exempting IPS-approved tickers such as `AVDV`), duplicate index-equivalence overlap outside 61-day harvest transitions, and idle low-yield sweep cash inside `check_rebalance` and `HouseholdSnapshot_v1`.
- **`LLM-13` Tax-Cliff Trade-Off Grid & `LLM-15` Drawdown Coaching Mode (`05_SpecializedPlanners.js`, `core/engine_registry.js`, `12_AiCopilotBridge.js`, `06_CustomMenu.js`):**
  - Added `evaluateTaxCliffTradeoffGrid()` and canonical MCP tool `#15` (`plan_tax_cliff_tradeoff_grid`) sweeping `$5k` increments across federal/state brackets, `0%` LTCG room, `3.8%` NIIT, `ACA 400% FPL`, `IRMAA Tier 1`, `§ 199A QBI`, and `§ 86` torpedo on `2026` & `2027` packs.
  - Added `evaluateDrawdownCoachingState()` anchored to `MAX_DRAWDOWN_TRIGGER`, rebalance bands, emergency reserve runway, and historical crisis analogs inside `HouseholdSnapshot_v1`, `⚡ Today` banner, and `DRAWDOWN_COACH` prompt mode.
  - Added acceptance suite `T235`–`T244` (`244` Core + `12` Ingestion = `256` tests + `30/30` evals + `15`-tool / `4`-resource MCP smoke checks).

---

## [3.17.0] - 2026-11-30

### Wave A — `2027` Tax Pack, Configurable `OSS-10` FI/Outside Net Worth, Zero-Click Drive Auto-Snapshot & First-Class MCP `Resources` / `Prompts`
- **Official `2027` Statutory Tax Pack (`taxpacks/2027.json`, `00_Config.js`, `scripts/build_bundle.ps1`, `tests/run_headless_ci.js`):**
  - Added complete `US-2027.v1` statutory dataset covering all 4 federal filing statuses (`MFJ`, `Single`, `MFS`, `HOH`), 50 US States + DC, IRS Rev. Proc. 2026-35 inflation brackets & `§ 199A` thresholds, IRS Notice 2026-66 retirement caps (`$25,500` `§ 402(g)`, `$75,000` `§ 415(c)`), IRS Rev. Proc. 2026-24 HSA caps (`$4,500` self / `$9,000` family), SSA 2027 OASDI base (`$192,300`), and 2027 ACA `400%` FPL / CMS IRMAA cliffs (`2028+` gracefully triggers missing-pack / carry-forward handling).
- **`OSS-10`: Configurable FI Targets & Optional `outsideAssetsAndCashflow` (`00_Config.js`, `01_SheetBuilder.js`, `12_AiCopilotBridge.js`, `13_AiAgentCopilot.js`, `06_CustomMenu.js`):**
  - Added `resolveHouseholdFiAndOutsideContext()`, replaced all legacy hardcoded Dashboard (`A25:C26`, `G25:J26`, Chart Table 8) and Tab `07` FI tier formulas with live configurable targets (defaulting to `25 × annualSpendingNeedUsd` or `$2.50M` neutral base), added `#hhFiBase` and `#hhOutsideNw` controls in **`Household tax profile & AI privacy`**, and exposed `fiAndOutsideContext` inside `PortfolioOS_HouseholdSnapshot_v1` while keeping outside net worth strictly excluded (`tradeEngineExcluded: true`) from investable asset totals and ETF trade math.
- **Zero-Click Drive Auto-Snapshot & Local MCP `mtime` Hot-Reload (`08_IngestionEngine.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Wired `autoExportLatestHouseholdSnapshotToDrive()` after `runSimpleFinSync()`, `processCustodianLotDrops()`, and `previewAndApplyPastedCustodianLotCsv()` to automatically create/overwrite `latest_household_snapshot.json` in the configured Drive folder (`DRIVE_ARCHIVE_FOLDER_ID` or `DRIVE_LOT_DROP_FOLDER_ID`) respecting the household's privacy setting.
  - Updated `mcp/portfolio_os_mcp_server.js` (`refreshStateIfNeeded()`) to automatically hot-reload `--snapshot` files on `fs.statSync().mtimeMs` changes so Google Drive for Desktop syncs immediately appear in **Claude Desktop / Gemini CLI / Cursor** without restarting the MCP server.
- **First-Class MCP `resources/*` & `prompts/*` + Dual-MCP Brief (`mcp/portfolio_os_mcp_server.js`, `docs/06_AI_Wealth_Landscape_&_Architecture_Brief.md`, `07_TestHarness_T1_T14.js`, `tests/run_headless_ci.js`):**
  - Added `resources/list` + `resources/read` (`portfolio-os://household/snapshot`, `portfolio-os://policy/ips-config`, `portfolio-os://reference/glossary`) and `prompts/list` + `prompts/get` (`monthly_10min_session`, `explain_cash_and_trade`, `year_end_tax_and_roth_review`, and Dual-MCP `"Brain + Hands"` `stage_with_broker_mcp`), plus `_sanitizeMcpTextPayload()` across tool responses.
  - Added Zero-PII [06 — AI Wealth Landscape & Dual-MCP Architecture Brief](./docs/06_AI_Wealth_Landscape_&_Architecture_Brief.md), added acceptance tests `T227`–`T234` (`234` Core + `12` Ingestion = `246` tests), updated `T131`/`T153`/`T184` for native `2027`, and added MCP resources/prompts/hot-reload smoke tests to `run_headless_ci.js`.

---

## [3.16.0] - 2026-11-30

### Simplified & Hardened (External Paid Chat + `14`-Tool Local MCP Only; `FULL_HOUSEHOLD` Default + Dynamic Privacy Toggle)
- **Clean Removal of In-Sheet BYOK Chat Client & Stage Tools (`00_Config.js`, `core/engine_registry.js`, `13_AiAgentCopilot.js`, `06_CustomMenu.js`, `package.json`):**
  - Removed all in-sheet HTTP LLM client code (`runPortfolioOsAiCopilotTurn`, `buildProviderHttpRequest`, `parseProviderHttpResponse`, `detectAiProviderFromKey`, `AI_PROVIDER_CATALOG`), `CONFIG.AI_MODEL_PACK`, rolling `AI_CHAT_HISTORY_JSON` storage, `stage_*` tools (`core/engine_registry.js` streamlined to the **`14` canonical `read` tools**), and API-key / model-selector fields in Settings (renamed **`Household tax profile & AI privacy`** with 1-click legacy key purge).
  - Eliminated the Google Apps Script `HtmlService` `Date`-serialization silent-`null` failure mode by normalizing `Date` cells to ISO `YYYY-MM-DD` strings in `_transformPayloadStringsDeep()`, `buildHouseholdSnapshotWithLocalMap()`, and `_buildCopilotRuntimeContext()`, returning plain JSON strings from `aiRefreshWorkspacePacks()`, and attaching `.withFailureHandler` to `google.script.run` calls.
- **Richer Pre-Computed `HouseholdSnapshot_v1` for Single-Turn External Chats (`12_AiCopilotBridge.js`, `02_MonthlyEngine.js`, `13_AiAgentCopilot.js`):**
  - Added per-account **`accountCashReconciliation`** (`totalCashUsd`, `deployableTodayUsd`, `cashSettle30dDivUsd`, `cashContrib5dUsd`, `cashP4WaveReserveUsd`, `cashEmergExcludedUsd`, `clock30dBreakdown` with recent Tab `04` dividend/deposit/buy/sweep rows, and plain-English `formulaExplanation`) plus `precomputedDigest.unreconciledSalesPreview` so **Claude Pro/Max**, **ChatGPT Plus/Pro**, and **Gemini Advanced** can explain exact deployable-cash vs. `CASH_P4` splits in one turn without tool round-trips.
  - Added **`🤖 Ask AI Why`** (`askAiAboutCard`) on every executable cash card in `⚡ Today` and wired `archetypeId` propagation through `preview_buy_tickets` → `generateInlineCockpitOrderTicket` so `BOGLEHEAD_3_FUND` and custom archetypes stay strictly inside their policy universe.
- **`FULL_HOUSEHOLD` Default + Instant Dynamic `CLIFF_PRESERVING` Dropdown (`12_AiCopilotBridge.js`, `13_AiAgentCopilot.js`, `06_CustomMenu.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Defaulted `⚡ Today`, `🤖 AI Copilot (full view)`, `buildAiCopilotPromptPack()`, `exportLiveHouseholdMcpSnapshot()`, and `mcp/portfolio_os_mcp_server.js` to **`FULL_HOUSEHOLD`** (real account names, `...last4`, owners & lots; hard secrets, API keys, SimpleFIN URLs, SSNs & raw 8–12d numbers stripped).
  - Added a live **`Prompt Privacy Mode`** dropdown (`FULL_HOUSEHOLD` ↔ `CLIFF_PRESERVING`) in both `⚡ Today` and `🤖 AI Copilot (full view)` that persists the preference, dynamically refreshes the Prompt, Project/Gem Pack, and Live MCP Snapshot textareas in place, and translates any real account IDs or `...last4` suffixes in the user's question to `ACCT-*` under `CLIFF_PRESERVING`.
- **Offline Eval Suite & Tests (`tests/evals/`, `07_TestHarness_T1_T14.js`, `tests/run_headless_ci.js`):** Replaced BYOK recorded-turn fixtures with a zero-cost `30 / 30` offline eval runner exercising real `createPortfolioOsMcpHandler` (`14` tools across all 4 archetypes) + `buildAiCopilotPromptPack` (`FULL_HOUSEHOLD` & `CLIFF_PRESERVING` `ZeroPII=30/30`), and updated `T193`, `T202`, `T205`–`T226` (`226` Core + `12` Ingestion = `238` tests passing).

---

## [3.15.0] - 2026-11-29

### Architecture & Reliability (`LLM-04`..`LLM-09` & `IngestionSource` Port)
- **`LLM-04`: Removed `$0.418x` Dollar Scaling; `CLIFF_PRESERVING` (`1.0x`) Default + Local Name Rehydration (`00_Config.js`, `12_AiCopilotBridge.js`, `13_AiAgentCopilot.js`, `06_CustomMenu.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Removed dollar-multiplier scaling (`RATIO_PRESERVING`, `HOMOMORPHIC_SCALED`, `0.418`, `_scaleDollarAmountsInText`, and `#aiScaleChk`); legacy scaled options normalize cleanly to `CLIFF_PRESERVING` (`1.0x` exact statutory dollars).
  - Defaulted `⚡ Today`, `🤖 AI Copilot (full view)`, `buildAiCopilotPromptPack()`, `exportLiveHouseholdMcpSnapshot()`, and `mcp/portfolio_os_mcp_server.js` to `CLIFF_PRESERVING` (`ACCT-*` / `OWNER-*`), with local UI rehydration via `rehydratePseudonymousTextForLocalDisplay()` and explicit opt-in warnings when selecting `FULL_HOUSEHOLD`.
- **`LLM-05`: Canonical Dual-Host Engine & Tool Registry (`core/engine_registry.js`, `core/load_core.js`, `scripts/build_bundle.ps1`, `13_AiAgentCopilot.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Replaced duplicate tool lists with a single pure ES6 registry (`14` single-purpose `read` tools + `4` human-confirmed `stage_*` tools = `18` canonical tools) included in both the Apps Script bundle and Node headless/MCP runtime.
  - Added `validateGeminiSafeToolSchema()` enforcing the Gemini `functionDeclarations` subset and preserved 1-release alias mapping (`pos_*` and `v3.14.0` compound tool names).
- **`LLM-06`: Prompt Caching & Unified 4-Provider Usage Telemetry (`13_AiAgentCopilot.js`):**
  - Split Copilot prompts into a byte-identical `stableSystemPrefix` + `dynamicSystemSuffix` (`buildCopilotPromptParts()`), added explicit `cache_control: { type: 'ephemeral' }` on Anthropic system prefix & final tool, normalized token usage (`inputTokens`, `cachedInputTokens`, `outputTokens`) across all 4 providers, and logged anonymized `COPILOT_TURN_TELEMETRY` rows to Tab `08`.
- **`LLM-07`: Slim System Prompt & Direct Tool Output Pseudonymization (`13_AiAgentCopilot.js`):**
  - Kept `buildCopilotSystemPrompt()` under `12,000` characters by omitting raw lots and 61-day transactions (`inspect_lots` fetches filtered slices on demand) and scrubbed direct `executePortfolioOsCopilotTool()` read outputs under `CLIFF_PRESERVING`.
- **`LLM-08` (Contracts + Offline Evals): Unified `HouseholdSnapshot` v1 & 30-Question Eval Harness (`schemas/domain_contracts.schema.json`, `types/portfolio-os.d.ts`, `11_SchemaMigrationsAndAdapters.js`, `12_AiCopilotBridge.js`, `mcp/portfolio_os_mcp_server.js`, `tests/evals/`):**
  - Added `'HouseholdSnapshot'` (`PortfolioOS_HouseholdSnapshot_v1` with `asOf` / `snapshotHash`) as contract #11 shared across Copy-Paste, Project Pack, BYOK, and MCP (`snapshotAsOf` + `snapshotStaleWarning` after `> 3` days).
  - Added `tests/evals/` (`golden_questions.json`, `recorded_responses.json`, `run_evals.js`, `run_live_evals.js`) driving `runPortfolioOsAiCopilotTurn()` across all 4 archetypes and 4 providers at `$0` (`30 / 30`, `>= 95%` CI gate).
- **`LLM-09`: Versioned `CONFIG.AI_MODEL_PACK` & Auto-Migration (`00_Config.js`, `13_AiAgentCopilot.js`, `06_CustomMenu.js`, `tests/run_headless_ci.js`):**
  - Replaced raw hardcoded defaults (`gemini-2.5-pro`) with `CONFIG.AI_MODEL_PACK` (`AI-MODELS-2026-11.v1`, reviewed `2026-11-29`, 120-day staleness check `evaluateAiModelPackFreshness()`), preset `<select>` + custom toggle in Settings, and `deprecatedModelMap` auto-migration (`gemini-2.5-pro` → `gemini-2.5-flash`).
- **`IngestionSource` Port (`08_IngestionEngine.js`, `11_SchemaMigrationsAndAdapters.js`):** Added `validateIngestionSourcePort()`, `createSimpleFinIngestionSource()`, `createCustodianCsvIngestionSource()`, and `createIngestionSourceRegistry()`.
- **Tests:** Updated `T31`, `T117`, `T118`, `T178`, `T202`, `T211`, `T212` for `v3.15.0` contracts/defaults and added `T218`–`T226` (`226` Core + `12` Ingestion = `238` tests, plus `30 / 30` evals and `14`-tool MCP smoke verification).

---

## [3.14.1] - 2026-11-29

### Security & Reliability Hotfix (`LLM-01`–`LLM-03`: Pre-Wave-2 Write-Boundary & Persistence Hardening)
- **`LLM-01` (P0): Closed the Taxable GAIN/LOSS Write Boundary (`08_IngestionEngine.js`, `13_AiAgentCopilot.js`, `06_CustomMenu.js`):**
  - Removed `outcome`, `realizedGL`, and `resolveAll` from `stage_resolve_taxable_sales`; the tool now requires explicit `saleKeys[]` (or single `saleKey`) returned by `getUnreconciledSales` in the current turn and fails closed listing valid `saleKey`s when omitted or unknown.
  - Added deterministic `computePendingSalesRealizedGlPreview()` and `executeResolvedTaxableSalesItems()` so realized G/L and `SELL_LOSS` (`KEEP 30d Wash Lock`) vs. `SELL_GAIN` outcomes are computed in code from lots/transactions — never by the LLM. When closed-lot basis is missing or ambiguous across SpecID lots (`MISSING_BASIS`), the code-rendered confirm card prompts the human user to type the custodian Closed-Positions G/L (`$`) before confirming.
  - Replaced the `"Check unreconciled sales"` quick-prompt chip (*"...tell me whether marking Gain or Loss is right"*) with **`"Explain my unreconciled sales"`**.
- **`LLM-02` (P0): `AI_CHAT_HISTORY_JSON` `< 8,000`-Byte Guard & Fault Isolation (`13_AiAgentCopilot.js`):** Added `enforceChatHistoryByteBudget(turns, 8000)` to drop oldest turns first and truncate stored assistant text below Apps Script's ~9 KB `ScriptProperties` limit while returning the full un-truncated `answerText`, and wrapped history persistence in `try/catch` so storage failures never discard a paid response.
- **`LLM-03` (P1): Code-Rendered Confirm Cards & Strict Type/Range Validation (`13_AiAgentCopilot.js`, `06_CustomMenu.js`):** Added `validatePolicyAndHouseholdUpdates()` checking strict types, enums (`filingStatus`, `stateOfResidence`, `HSA_COVERAGE_TYPE`, `UI_MODE`, `INCOME_YEAR_TYPE`, `employmentRegime`), and non-negative numeric bounds before staging or applying updates, and added `renderCopilotConfirmCardHtml()` rendering old → new diff tables in code with any model summary displayed separately below as **`AI's note:`**.
- **Tests:** Added `T214`–`T217` (`217` Core + `12` Ingestion = `229` total tests passing in headless Node V8 CI with `0` PII leaks).

---

## [3.14.0] - 2026-11-29

### Added & Redesigned (`AI-COPILOT-01`..`09`: First-Class Unredacted AI Copilot, 4-Provider Agent, Pruned UI & Live MCP)
- **4-Provider In-Sheet Tool-Calling AI Copilot (`13_AiAgentCopilot.js`, `06_CustomMenu.js`):**
  - Added native multi-turn `UrlFetchApp` adapters for **Anthropic Claude** (`claude-sonnet-4-5` / `opus-4-5`), **Google Gemini** (`gemini-2.5-pro` / `2.5-flash` with `x-goog-api-key` header auth and `thoughtSignature` preservation), **OpenAI ChatGPT API** (`gpt-4.1` / `gpt-4o` / `o4-mini`), and **OpenRouter / xAI Grok / Custom OpenAI-Compatible** endpoints, with API-key prefix auto-detection (`sk-ant-`, `AIza`, `sk-proj-`, `sk-or-`, `xai-`) and live `[🔌 Test Connection]`.
  - Wired **18 deterministic tools** (`13` read/simulation tools covering buy tickets, wave plans, savings router, lump-sum comparator, 61d wash/TLH, rebalance/taxable solver, Dec 31 tax & Backdoor Roth, `0%` LTCG/ACA/DAF/RMD, glidepath/stress/SS/survivor `§ 1014`, HSA/IRA eligibility, lot/txn/dividend/fill inspection, CSV dry-run, policy/glossary + `5` two-phase human-confirmed `stage_*` actions rendering 1-click `[✓ Confirm & Apply]` buttons backed by `COPILOT_CONFIRMED_ACTION` governance logs).
- **Full-Household Context Mode & Hard-Secret Gate (`00_Config.js`, `12_AiCopilotBridge.js`, `11_SchemaMigrationsAndAdapters.js`):**
  - Added `FULL_HOUSEHOLD` context mode (default in `⚡ Today`, `🤖 AI Copilot (full view)`, and local MCP) preserving real account names, last-4 suffixes, owner names, up to `200` tax lots, `60` transactions, and a pre-calculated `precomputedDigest` (inline buy tickets, rebalance summary, eligibility & wave status) for single-turn external paid chats (**Claude Pro/Max**, **ChatGPT Plus/Pro**, **Gemini Advanced**).
  - Added `scanForHardSecrets()` and `maskUnredactedOperationalText()` to strip API keys, SimpleFIN URLs, SSNs, and raw 8–12 digit account numbers while keeping `CLIFF_PRESERVING` and `HOMOMORPHIC_SCALED` available as optional privacy toggles and wiping all `AI_API_KEY_*` & `AI_CHAT_HISTORY_JSON` properties in `clearedSecretProps`.
- **In-Sheet Household Tax & Demographic Profile Modal (`UX-ITER-01` + Settings, `06_CustomMenu.js`, `13_AiAgentCopilot.js`):** Added **`AI Copilot, API keys & household profile`** (`820×620`) allowing users to manage private `ScriptProperties` API keys and `LOCAL_HOUSEHOLD_JSON.householdConfig` (`filingStatus`, `stateOfResidence`, `employmentRegime`, `hsaCoverageType`, MAGI, earned income, spending goal, ages) without touching `Code.gs` or overwriting `accounts`/`stagedDeploymentWaves`.
- **Pruned AI-First Menu & Redesigned `⚡ Today` (`06_CustomMenu.js`):** Pruned the menu bar to a crisp AI-first structure (`▶ Do my routine`, `⚡ Today`, `🤖 AI Copilot (full view)`, `Get today's wave orders`, `🔄 Sync & CSVs`, `⚙️ Settings & help`, `All tools (advanced)`), promoted **🤖 Portfolio OS AI Copilot** (chips, multi-turn chat, `[✓ Confirm & Apply]`, and 1-click Full Context Copy) into the top hub of `⚡ Today`, and replaced cluttered static bottom mini-calculators (`Route ACH`, `Lump-sum`, `35d Dividend Radar`) with Copilot tools.
- **Upgraded Local MCP Server (`16` Tools + Live-URL Sync, `mcp/portfolio_os_mcp_server.js`, `06_CustomMenu.js`):** Fixed real-portfolio false-positive blocks by enforcing `scanForHardSecrets()` in default `FULL_HOUSEHOLD` mode (optional `--privacy zero-pii`), added tool #16 `pos_get_full_household_context_and_lots`, and added `--live-url` / `?format=mcp_json` live Web App snapshot sync alongside `--snapshot`.
- **Tests & Docs:** Updated `T83`, `T127`, `T135`, `T145`, `T191`, `T193`, `T195`, added `T204`–`T213` (`213` Core + `12` Ingestion = `225` tests) plus MCP `FULL_HOUSEHOLD` smoke tests, and rewrote `docs/04_AI_Copilot_&_MCP_Guide.md` for both In-Sheet BYOK and External Paid Chat / Local MCP workflows.

---

## [3.13.5] - 2026-11-29

### Fixed & Improved (`CT-01`..`CT-09` & `AI-01`..`AI-05`: One Place to Act + Public-Release & AI Prompt Fixes)
- **Unified Wave Status Source (`CT-01`, `01_SheetBuilder.js`, `10_StagedDeploymentEngine.js`, `08_IngestionEngine.js`):** Removed duplicate `fW1Done`–`fW8Done` sheet formulas on `09_Staged_Deployment_Plan` and added `refreshStagedWaveStatusColumn(ss)` so Column `E8:E16` is written strictly as plain values from `evaluateStagedWaveStatuses()` during build, ticket render, daily reminder check, and SimpleFIN sync, with a `Live Status (updated by sync)` note on `E7`.
- **Preview-Only Lump-Sum Comparator & Default Plan Fix (`CT-02`, `06_CustomMenu.js`, `10_StagedDeploymentEngine.js`):** Removed the misleading `Save Auto-Staged Plan` button from Section 3 (retitled *"Lump-sum: invest now or spread it out? (preview only, nothing is saved)"*), ended `buildLumpSumStagingComparison()` summaries with Tab 09 / cash-card guidance, and fixed `listSavedDeploymentPlans()` to always include `STAGE4_PHASE4_DEFAULT`.
- **Clear Today vs. Tab 09 Mental Model (`CT-03`–`CT-07`, `06_CustomMenu.js`, `01_SheetBuilder.js`, `10_StagedDeploymentEngine.js`, `12_AiCopilotBridge.js`, `00_Config.js`):**
  - Renamed **`⚡ Cockpit`** to **`⚡ Today`** (`Today: what to do now`, Guided Routine button **`See everything (⚡ Today)`**), and updated Dashboard `A24` to **`WEALTH, INCOME & CASH CLOCKS (status only: act in ⚡ Today)`**.
  - Split `⚡ Today` Section 1 (*Money waiting to be invested*) into **`Wave plan`** (with *"Completes automatically after the next-morning sync. No need to mark it."*) and **`Other cash & dividends`**.
  - Unified the wave-ticket action label on **`Get today's wave orders`** as a top-level menu item, removed all stale `"Generate Staged Wave Order Tickets"` strings, removed standalone to-do instructions/hardcoded `150000` literals from `09_Staged_Deployment_Plan` (`A1`, `E2:F4`, `A19`), and removed duplicate `REFRESH_INFLOW_QUEUE` from the advanced menu.
- **Clean Public-Release Defaults & Dynamic Tab 09 Waves (`CT-08`, `CT-09`, `00_Config.js`, `02_MonthlyEngine.js`, `11_SchemaMigrationsAndAdapters.js`, `01_SheetBuilder.js`):** Defaulted `PHASE4_ACTIVE` to `false` across config and engine fallbacks, persisted the wizard's `PHASE4_ACTIVE` selection in `applyArchetypeSetupToWorkbook()`, preserved existing `PHASE4_ACTIVE = TRUE` settings across `_buildPolicyConfigTab()`, and rendered Tab 09 rows dynamically from `getStagedWaveDefinitions()` (including derived Phase 5 dates).
- **Grounded, Conflict-Free Zero-PII AI Prompt Pack (`AI-01`–`AI-05`, `12_AiCopilotBridge.js`, `06_CustomMenu.js`):** Computed AI prompt `conductor`, queue cards, and diagnostics on real unscaled data matching the `⚡ Today` panel, preserved deterministic `conductorState` identically in `HOMOMORPHIC_SCALED` mode (renamed *"Hide my real dollar amounts (scaled)"*), grounded click-by-click steps on `conductor.steps` and live `menuLabels` + `Beginner Order Guide`, replaced hardcoded policy/household strings (`1.4.8`, `51.1%`, `Solo 401`, spouse, `Phase 4`) with dynamic user policy context in both `buildAiCopilotPromptPack()` and `exportAiProjectKnowledgeBundle()`, and surfaced an explicit trust/authority notice outside `<details>`.
- **Tests:** Added `T194`–`T203` (`203` Core + `12` Ingestion = `215` total tests) and updated `T83`, `T135`, `T191`.

---

## [3.13.4] - 2026-11-29

### Improved (`UX-ITER-05`: 1-Click Top-Card Zero-PII AI Coach, `SWVXX` Sweep Provenance & Wave Cash Parker)
- **Top-Card 1-Click Zero-PII AI Coach (`06_CustomMenu.js`, `12_AiCopilotBridge.js`):** Replaced the buried 2-dropdown AI drawer with a dropdown-free top-card **🤖 Unsure? Ask Claude / Gemini / ChatGPT (Zero-PII)** entry point featuring an optional 1-line question box, 1-click **`Copy Zero-PII AI Prompt`** clipboard copy (`AUTO_COACH` mode + `CLIFF_PRESERVING` default with an optional `Scale dollar amounts (0.418x)` toggle under Advanced), and enriched `cashAndWaveBreakdown` provenance JSON inside `buildAiCopilotPromptPack()`.
- **Money-Market Sweep Classification & Wave Cash Provenance (`00_Config.js`, `08_IngestionEngine.js`, `02_MonthlyEngine.js`, `06_CustomMenu.js`):** Added `SWVXX` / `SNVXX` / `SNOXX` / `SPAXX` / `FDRXX` / `VMFXX` recognition (`extractCanonicalTicker()` / `CUSTODIAN_SECURITY_NAME_ALIASES`) so money-market sweep/redemption activity classifies as `MMF_SWEEP` rather than spurious `DEP_CONTRIB`, added plain-English **`Why showing:`** provenance notes vs. `CASH_P4` Staged Wave reserves on Cockpit queue cards, aligned Conductor instructions with real Cockpit button names, and added **`Park for Next Wave 🗓️`** (`parkAccountCashIntoPhase4Wave()`).
- **Tests:** Added `T193` (`193` Core + `12` Ingestion = `205` total tests).

---

## [3.13.3] - 2026-11-29

### Fixed (`UX-ITER-04`: Tax-Exempt Qualified Sales, Auto-Heal & 1-Click Taxable Sale Confirmation)
- **Qualified Sales Never Trigger `SELL_UNRECONCILED` or Wash-Sale Locks (`00_Config.js`, `02_MonthlyEngine.js`, `03_WashSaleEngine.js`, `04_RebalanceEngine.js`, `05_SpecializedPlanners.js`, `08_IngestionEngine.js`, `10_StagedDeploymentEngine.js`):** Added `isTaxableSaleRow()` and updated `_resolveSaleGainOrLossDetails()` so sales inside Traditional IRA, Roth IRA, 401(k), and HSA accounts classify as `SELL_QUALIFIED` (`realizedGL = 0`) and never trigger IRS § 1091 30-day wash-sale locks or 1099-B/G&L blockers.
- **Automatic Historical Self-Healing (`08_IngestionEngine.js`, `06_CustomMenu.js`):** Added `healNonTaxableUnreconciledSales()` to automatically rewrite any prior Qualified/IRA/HSA `SELL_UNRECONCILED` rows on `04_Transactions_61d` to `SELL_QUALIFIED` during SimpleFIN sync and Cockpit / Guided Routine open.
- **Plain-English Blocker Scoping & 1-Click Cockpit Drawer (`12_AiCopilotBridge.js`, `06_CustomMenu.js`, `08_IngestionEngine.js`):** Scoped Conductor `SELL_UNRECONCILED` blocker alerts to `<= 30d` Taxable sales in active buy/partner equivalence classes (keeping unaffected buy order cards clickable), added `encodeSafeSaleKey()` (digit-free SHA key), and added the auto-open `🧾 Quick Fix: Confirm Recent Taxable Sale(s)` drawer in `⚡ Cockpit` with single-row and bulk 1-click `[Gain / Break-Even]` / `[Loss (30d Shield)]` buttons via `quickResolveUnreconciledSalesBatch()`.
- **Tests:** Added `T192` (`192` Core + `12` Ingestion = `204` total tests).

---

## [3.13.2] - 2026-11-29

### Fixed (`UX-ITER-03`: `onOpen(e)` `AuthMode.NONE` Menu Resilience & Bundle Paste Guard)
- **Resilient `onOpen(e)` & `getPortfolioOsMenuSpec()` (`06_CustomMenu.js`):** Guarded policy-param reads with `try/catch` and `ScriptApp.AuthMode.NONE` awareness so `rootMenu.addToUi()` always attaches the `Portfolio OS` menu even before Apps Script re-authorization completes or if `01_Policy_Config` reads throw on load.
- **Module Bundle Header Guard & Menu Label Sync (`00_Config.js`, `06_CustomMenu.js`):** Added an explicit header note in `src/00_Config.js` reminding operators to paste the full 13-module `01_Operating_Workbook/Portfolio_OS_AppsScript_Bundle.js` into `Code.gs` (never a single `src/*.js` module), and updated `RUN_CORE_TESTS` to `(T1-T191)`.
- **Tests:** Added `T191` (`191` Core + `12` Ingestion = `203` total tests).

---

## [3.13.1] - 2026-11-29

### Improved (`UX-ITER-02`: Native Fidelity / Schwab Lot CSV Ingestion & Blocker Quick-Fix UX)
- **Zero-Friction Native Fidelity & Schwab CSV/TSV Parsing (`08_IngestionEngine.js`):** Added UTF-8 BOM stripping, tab-separated table paste support (`_parseCsvOrTsvLine`), `_extractLotCsvPreambleMeta()` (parsing Fidelity `TICKER (...)` + `ACCT (Label)` 2-line preambles and Schwab `TICKER Lot Details for ...####` headers), and `_resolveLotCsvTargetAccount()` (resolving custom or standard account IDs by last-4/last-2 digits, flagged mismatch holdings, or unique custodian Taxable account), while skipping legal disclaimer and timestamp footer rows cleanly.
- **Auto-Expanding `⚡ Cockpit` Quick-Fix Drawer & Self-Service Blocker Routing (`06_CustomMenu.js`, `12_AiCopilotBridge.js`, `08_IngestionEngine.js`):** Auto-expanded `Quick Fix: Paste Custodian Lot CSV` whenever `SHARE_OR_CASH_MISMATCH` is active, added Fidelity/Schwab download navigation steps and matching Fidelity native placeholder headers, added optional Account/Ticker selectors with automatic Cockpit refresh on `[APPLIED`, wired `actionHandler: 'menuOpenActionCockpit'` in `▶ Do my routine`, and replaced legacy `Menu #` references with verb-first UI paths.
- **Tests:** Added `T190` (`190` Core + `12` Ingestion = `202` total tests).

---

## [3.13.0] - 2026-11-29 *(LIVE-VERIFIED `201 / 201` in Google Sheets V8)*

### Fixed & Hardened (`R312-04` through `R312-09`)
- **`R312-04` Active Tax-Year Routing & Static Gate (`04_RebalanceEngine.js`, `05_SpecializedPlanners.js`, `11_SchemaMigrationsAndAdapters.js`, `scripts/build_bundle.ps1`, `tests/run_headless_ci.js`):** Routed `solveTaxBudgetedTaxableRebalance()`, `evaluateZeroPctLtcgAndRothOptimizer()`, `evaluateRmdQcdAndDecumulationPlan()`, `evaluateHsaReceiptReserveLedger()`, and `evaluateRoboMigrationPortfolio()` through `_resolvePackForPlanner()` / `resolveActiveTaxYear()` instead of direct `hh.taxYear` fallbacks, removed `(hh && hh.taxYear)` fallback inside `_resolvePackForPlanner()`, added `TAX_PACK_MISSING_FOR_YEAR` pause gates when `resolvedTp.paused`, and enforced a build/CI static gate failing on direct `hh.taxYear ||` fallbacks outside `00_Config.js`.
- **`R312-05` DEC-08 IRA Withholding Age 59.5 Eligibility (`05_SpecializedPlanners.js`):** Computed max Traditional/Rollover/SEP IRA owner age at `${taxYear}-12-31`; only suggests penalty-free § 6654(g) Trad IRA withholding catch-up when age >= 59.5, otherwise displays the 60-day gross indirect rollover replacement caveat and IRC § 408(d)(3)(B) 1-per-12-month rollover limit.
- **`R312-06` Archetype Slot Enforcement & Golden CI Baselines (`02_MonthlyEngine.js`, `11_SchemaMigrationsAndAdapters.js`, `fixtures/golden/*/baseline.json`, `tests/run_headless_ci.js`):** Added `resolveStrategyMatrixForArchetype()` and wired archetype slot constraints across `evaluateArchetypeGoldenScenario()`, `createPortfolioOsCoreRuntime().generateTickets()`, and `runSeededPortfolioInvariantFuzzer()` (`BOGLEHEAD_3_FUND` emits only VTI/VXUS/BND and never `AVDV`). Recorded `expectedOrderSummary` and `expectedTicketSha256` in all 4 golden baselines with strict CI verification unless `--update-golden` is passed.
- **`R312-07` Neutral Source Defaults, Local `household.config.json`, & Out-of-Repo Zero-PII Denylist (`00_Config.js`, `01_SheetBuilder.js`, `05_SpecializedPlanners.js`, `10_StagedDeploymentEngine.js`, `core/load_core.js`, `scripts/audit_zero_pii_repo.ps1`, `scripts/export_clean_public_repo.ps1`):** Replaced legacy real-household defaults with neutral synthetic source defaults (`TX`, `$250,000` MAGI / `$210,000` taxable, ages `46`/`44` with `1980-06`/`1982-06` birth years), introduced gitignored local `household.config.json` loading, retired value-by-value public repo scrubbing, and wired `audit_zero_pii_repo.ps1` to verify against an external `.pii_denylist.local.json` file outside the repository.
- **`R312-08` Fail-Closed Mobile Web App Auth (`12_AiCopilotBridge.js`, `06_CustomMenu.js`):** Hardened `checkMobileWebAppAccess()` with `constantTimeTokenEquals()`, returning `403 TOKEN_NOT_CONFIGURED` when `MOBILE_CHECKIN_TOKEN` is unset, `403 INVALID_OR_MISSING_TOKEN` on mismatch, and `403 ACTIVE_EMAIL_MISSING` / `OWNER_ONLY_ACCESS_REQUIRED` unless `activeUserEmail` is non-empty and matches `ownerEmail`.
- **`R312-09` CLI `--cash` Validation, FEAT-22 ST/LT Netting, & 2026 Bronze/Catastrophic HSA Rule (`bin/portfolio_os_cli.js`, `04_RebalanceEngine.js`, `05_SpecializedPlanners.js`):** Added `parseCashFlag()` rejecting non-numeric, boolean, or negative `--cash` values with exit code `1`; updated `solveTaxBudgetedTaxableRebalance()` to apply IRC § 1222 short-term/long-term gain and loss netting before computing `estimatedTaxUsd`; enforced OBBBA IRC § 223(c)(2) / IRS Notice 2026-5 eligibility requiring `taxYear >= 2026` individual-market Bronze/Catastrophic plans available on an ACA Exchange (allowing on-Exchange or same individual plan off-Exchange; excluding group/employer/SHOP and non-Exchange plans).
- **Tests:** Added `T184`–`T189` (`189 / 189` Core + `12 / 12` Ingestion = **`201 / 201` LIVE-VERIFIED** in Google Sheets V8).

---

## [3.12.1] - 2026-11-29 *(LIVE-VERIFIED `195 / 195` in Google Sheets V8)*

### Fixed
- **`R312-01` Deep String Scrubbing (`00_Config.js`, `12_AiCopilotBridge.js`, `mcp/portfolio_os_mcp_server.js`, `tests/run_headless_ci.js`, `scripts/release_train.ps1`):** Added `scrubStringsDeep(value)` to walk objects/arrays and mask only string leaves without touching numbers or regex-scrubbing serialized JSON in `buildAiCopilotPromptPack` or MCP responses; expanded headless CI smoke checks across all 15 MCP tools; required `node` in `release_train.ps1` (throwing instead of skipping).
- **`R312-02` Q4 Estimated-Tax Safe Harbor Fail-Closed Guard (`05_SpecializedPlanners.js`):** In `evaluateQuarterlyEstimatedTaxSafeHarbor()`, when current-year income is not entered (`SE_NET_EARNINGS_YTD`, `W2_WAGES_YTD`/`w2WagesUsd`, `projectedOrdinaryIncomeUsd`, or non-demo projected tax), set `bindingRule = 'PRIOR_YEAR_SAFE_HARBOR_ONLY'`, `requiredAnnualPaymentUsd = priorYearSafeHarborUsd`, disabled `deMinimisExempt`, and noted `"current-year income not entered, using prior-year safe harbor"` so `DEC-08` reports `ACTION_DUE` instead of failing open as `PASS`.
- **`R312-03` FEAT-22 Per-Account Proceeds & Pre-Trade Safety (`04_RebalanceEngine.js`, `06_CustomMenu.js`, `00_Config.js`):** Updated `solveTaxBudgetedTaxableRebalance()` to track proceeds strictly per `accountId`, cap each account's reinvestment buys by its own proceeds, run `ENH-B1` (`validateTradeTicketBundle`) on every SELL and BUY ticket, fail closed without fallback prices when `resolveTickerPriceStrict()` fails, and gate the menu entry behind `FEAT22_TAXABLE_REBAL_PREVIEW` (default `false`).
- **Tests:** Added `T181`–`T183` (`183` Core + `12` Ingestion = `195` tests).

---

## [3.12.0] - 2026-11-29 *(LIVE-VERIFIED `192 / 192` in Google Sheets V8)*

### Added & Upgraded (Package D: Estate Readiness, HSA Receipt Ledger, Tax-Budgeted Taxable Rebalance, Survivor & Social Security Optimizer, Concentrated Unwind & Typed Pure Core)
- **Beneficiary, Titling & Estate Readiness Registry (`FEAT-20` — `00_Config.js`, `05_SpecializedPlanners.js`, `08_IngestionEngine.js`, `06_CustomMenu.js`):**
  - Added `savePrivateBeneficiaryRegistry()`, `loadPrivateBeneficiaryRegistry()`, `evaluateEstateAndBeneficiaryReadiness()`, and `renderEstateReadinessHtml()` auditing missing/Estate IRA beneficiaries, non-spouse HSA heirs (`IRC § 223(f)(8)(B)`), minor-child EDB 10-year rules (`§ 401(a)(9)(E)`), TOD/POD/Revocable Trust probate exposure, and 365-day/life-event staleness while redacting raw names/trusts out of all reports and excluding `BENEFICIARY_REGISTRY_JSON` from workbook backups.
- **HSA Deferred-Reimbursement Receipt Ledger (`FEAT-21` — `00_Config.js`, `05_SpecializedPlanners.js`, `06_CustomMenu.js`):**
  - Added `evaluateHsaReceiptReserveLedger()` and `renderHsaReceiptReserveHtml()` validating qualified receipts incurred on/after `HSA_ESTABLISHED_DATE` (`IRC § 223(d)(2)`), filtering prior reimbursements and Schedule A deductions, and wiring an opt-in `step2bHsaReceiptReserve` into `evaluateRmdQcdAndDecumulationPlan()` ahead of Taxable sales.
- **Tax-Budgeted Taxable Rebalance Solver (`FEAT-22` — `00_Config.js`, `04_RebalanceEngine.js`, `06_CustomMenu.js`):**
  - Added `solveTaxBudgetedTaxableRebalance()` and `renderTaxBudgetedTaxableRebalanceHtml()` running Qualified swaps first, enforcing `SAFE_MODE`, `§ 1014` step-up shield, `FEAT-08` 30-day wash filter, near-LT hold guard (`TAXABLE_REBAL_ST_LT_GAP_DAYS`, default `60d`), greedy loss-first selection with 1-pass `L2` swap search inside `LTCG_ANNUAL_BUDGET`, and wash-safe partner reinvestment buys.
- **Survivor Transition & Social Security Optimizer (`FEAT-19` & `FEAT-24` — `05_SpecializedPlanners.js`, `06_CustomMenu.js`):**
  - Added `evaluateSurvivorTransitionPlan()` comparing Common-Law `50%` vs Community-Property `100%` `§ 1014(b)(6)` step-up, `§ 6013(a)(2)` MFJ -> Single widow(er) federal tax & IRMAA cliffs, and Spousal Rollover vs Inherited IRA elections (`§ 401(a)(9)(B)(iv)`).
  - Added `computeSec86TaxableSocialSecurity()` (`$32k/$44k` MFJ and `$25k/$34k` Single unindexed thresholds), `computeSocialSecurityClaimingFactor()`, `evaluateSocialSecurityAndTorpedoOptimizer()` (`62`–`70` `9x9` coupled claiming grid), optional `useSec86ProvisionalSs` integration in `evaluateMultiYearTaxAndRothGlidepath()`, and `renderSurvivorAndSocialSecurityHtml()`.
- **Concentrated Position Multi-Year Unwind Scheduler (`FEAT-23` — `05_SpecializedPlanners.js`, `06_CustomMenu.js`):**
  - Added `evaluateConcentratedPositionUnwindPlan()` and `renderConcentratedUnwindHtml()` scheduling highest-gain DAF gifting (`FEAT-03`) ahead of high-basis sales across `0%` LTCG room and `IRMAA_{y+2}` headroom while holding qualifying senior low-basis lots for `§ 1014` step-up and emitting `±30d` wash advisories.
- **Typed Domain Contracts & Pure Headless Core Adapter (`OSS-07` — `11_SchemaMigrationsAndAdapters.js`, `schemas/domain_contracts.schema.json`, `types/portfolio-os.d.ts`, `core/load_core.js`, `bin/portfolio_os_cli.js`, `mcp/portfolio_os_mcp_server.js`, `tests/run_headless_ci.js`, `scripts/build_bundle.ps1`):**
  - Added Draft `2020-12` JSON Schema & TypeScript contracts for all 10 domain entities (`Household`, `Account`, `Lot`, `Txn`, `Price`, `PolicyParams`, `TaxPack`, `Ticket`, `TicketBundle`, `PlannerResult`), `validateDomainContract()`, `createPortfolioOsCoreRuntime(ports)` matching Golden `SHA-256` byte-identically, `core/load_core.js`, headless CLI (`npm run cli -- tickets ...`), and MCP tools #14–#15 (`pos_check_estate_hsa_and_survivor`, `pos_optimize_ss_taxable_rebal_and_unwind`).
- **Open-Source Licensing & Repository Publish:** Updated license to Apache License 2.0 ([`LICENSE`](./LICENSE) + [`NOTICE`](./NOTICE)) and set canonical public repository metadata to `https://github.com/rich-www/Portfolio-OS`.
- **Verification:** Added tests `T172`–`T180` (`180 / 180` Core + `12 / 12` Ingestion = **`192 / 192` LIVE-VERIFIED** in Google Sheets V8).

---

## [3.11.0] - 2026-11-28 *(LIVE-VERIFIED `183 / 183` in Google Sheets V8)*

### Added & Upgraded (Package C: Release Train, Quasi-ID Clean-Room Scrub, Two-Spouse Glidepath, Fill Attribution, Fuzzer, Robo-Exit Consolidation, Calendar `.ics` & Read-Only Mobile `doGet`)
- **Release Train & Live-Money Freeze Automation (`OSS-09` — `11_SchemaMigrationsAndAdapters.js`, `scripts/release_train.ps1`, `package.json`):**
  - Added `evaluateReleaseFreezeWindow()` enforcing `[T-7, T+1]` wave windows (plus Dec 24–Jan 2 year-end freeze) against engine diffs while allowing docs/HTML copy updates and `--hotfix "<reason>"` overrides logged to `Tab 08`, plus `verifyPreReleaseShadowDiff()` across benchmark fixtures.
  - Added `scripts/release_train.ps1` and `npm run release` / `npm run fuzz` automating build/Zero-PII/Node CI gates, freeze enforcement, and automated count stamping into `PROJECT_STATUS.md`.
- **Clean-Room Household Quasi-Identifier Scrub & Audit (`R39-08` / `V36-07` — `05_SpecializedPlanners.js`, `07_TestHarness_T1_T14.js`, `scripts/export_clean_public_repo.ps1`, `scripts/audit_zero_pii_repo.ps1`):**
  - Replaced legacy planner defaults and updated `scripts/export_clean_public_repo.ps1` / `scripts/audit_zero_pii_repo.ps1` so household quasi-identifiers stay excluded from public bundles and verified by `audit_zero_pii_repo.ps1 -StrictPublicRelease`.
- **Two-Spouse Multi-Year Glidepath & 4-Status IRMAA/RMD Solver (`V36-06` / `R39-07` — `05_SpecializedPlanners.js`):**
  - Deduplicated shared `getRmdStartAge(birthYear)` helper, added staggered per-investor ages, Pre-Tax balances, RMDs, Social Security, and dynamic Medicare/IRMAA enrollee counts (`0`/`1`/`2`), supported all 4 filing statuses (`mfj`/`single`/`hoh`/`mfs`), added explicit `Assumptions Applied` HTML header badges, and enforced `NEEDS_INPUT` when `requireExplicitBalances: true`.
- **Ticket-to-Fill Attribution, Implementation Shortfall & Off-Plan Trade Detector (`FEAT-18` — `08_IngestionEngine.js`, `06_CustomMenu.js`):**
  - Added `evaluateTicketToFillAttribution()` and `renderTicketToFillAttributionHtml()` (`MATCHED`, `PARTIAL_OPEN`, `WRONG_LOT`, `UNFILLED_OPEN`, `OFF_PLAN`), bps/dollar shortfall calculation, rolling 12-month execution cost vs `0.25%` robo benchmark comparison, and menu item `Check order fills & off-plan trades`.
- **Seeded Deterministic Invariant Fuzzer & Per-Archetype Golden Corpus (`OSS-06` — `11_SchemaMigrationsAndAdapters.js`, `fixtures/golden/`, `tests/run_headless_ci.js`):**
  - Added `mulberry32()`, `generateSeededArchetypeHousehold()`, `runSeededPortfolioInvariantFuzzer()` (`I1`–`I7` across all 4 portfolio archetypes + deterministic replay), `evaluateArchetypeGoldenScenario()`, 4 canonical `fixtures/golden/<archetype>/baseline.json` files, and 500-seed CI / `--fuzz-seed` replay support.
- **Robo-Exit Tax-Cost, Cross-Ticker Wash & Consolidation Planner (`FEAT-26` — `00_Config.js`, `05_SpecializedPlanners.js`, `06_CustomMenu.js`):**
  - Added `parseRoboLotsCsv()`, `evaluateRoboExitConsolidationPlan()`, and `renderRoboExitConsolidationHtml()` with 31-day pre-ACATS TLH/auto-deposit shutoff warnings, cross-ticker `VEA <-> SCHF <-> IEFA` 30d wash-risk detection, `KEEP_IN_KIND` / `SELL_NOW` / `SELL_SCHEDULED` / `GIFT_DAF` classification, `MUB` muni tax-equivalent-yield evaluation, and legacy ER-drag break-even analysis.
- **Deadline `.ics` Calendar Feed (`UX-07`) & Read-Only Owner-Private Mobile Check-In (`UX-06`) (`12_AiCopilotBridge.js`, `06_CustomMenu.js`, `10_StagedDeploymentEngine.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Added RFC 5545 `generatePortfolioDeadlinesIcsFeed()`, opt-in `syncPortfolioDeadlinesToGoogleCalendar()`, owner-private `doGet(e)` + `buildMobileCheckInWebPageHtml()` (with 403 token/owner gate, limit order cards, and Heartbeat), optional `[Open Mobile Check-In]` link in weekly emails, and MCP tools #12–#13 (`pos_check_fill_attribution_and_robo_exit`, `pos_export_deadlines_ics_and_fuzz_check`).
- **Verification:** Added tests `T162`–`T171` (`171` Core + `12` Ingestion = `183` tests; awaiting live Google Sheets V8 verification run).

---

## [3.10.0] - 2026-11-28 *(LIVE-VERIFIED `173 / 173` in Google Sheets V8)*

### Added & Fixed (Package A + Package B: Live Production Correctness, `OSS-08` `NEEDS_INPUT` Contract & Contribution Eligibility Hardening)
- **Headless CI VM Lookup & Static Guards (`R39-01` — `mcp/vm_sandbox_helper.js`, `tests/run_headless_ci.js`, `mcp/portfolio_os_mcp_server.js`, `scripts/build_bundle.ps1`):**
  - Added shared `readSandboxGlobal(sandbox, expression)` helper using `vm.runInContext()`, eliminated all bare `sandbox` dot `CONFIG` lookups in CI and MCP, and added static failure gates in both `tests/run_headless_ci.js` and `scripts/build_bundle.ps1`.
- **Calendar-Anchored `activeTaxYear` & Year-Rollover Guard (`R39-02` — `00_Config.js`, `02_MonthlyEngine.js`, `05_SpecializedPlanners.js`, `07_TestHarness_T1_T14.js`, `11_SchemaMigrationsAndAdapters.js`, `12_AiCopilotBridge.js`):**
  - Added `resolveActiveTaxYear()` anchoring active tax year to ET calendar `asOfDate` (supporting an explicit `planningTaxYear` override) and surfacing `TAX_YEAR_SETTING_STALE` when `HOUSEHOLD_CONFIG.taxYear < calendarYear`.
  - Routed all 17 direct `STATUTORY_TAX_PACKS[...]` lookups outside `00_Config.js` through `resolveStatutoryTaxPack()`, enforced by static build/CI gates.
- **`OSS-08` Required-Inputs Contract, Zero-Dollar `NEEDS_INPUT` Guard & `§ 1401` SE / `§ 199A` QBI Tax (`R39-03` — `00_Config.js`, `05_SpecializedPlanners.js`):**
  - Added `CONFIG.REQUIRED_PLANNER_INPUTS`, `resolvePlannerInputs()`, and `scrubNeedsInputSummaryDollars()` forbidding `\$\d` amounts in any `NEEDS_INPUT` output, plus `"Example numbers"` badge for `demoMode`.
  - Added `PRIOR_YEAR_TOTAL_TAX`, `PRIOR_YEAR_AGI`, `FED_WITHHOLDING_YTD`, `ESTIMATES_PAID_JSON`, and `SE_NET_EARNINGS_YTD` policy params; `evaluateQuarterlyEstimatedTaxSafeHarbor()` and `DEC-08` now fail closed to `NEEDS_INPUT` with zero dollar amounts when blank, and compute `IRC § 1401` SE tax (`$184,500` 2026 OASDI wage base), `0.9%` Additional Medicare tax (`§ 3101(b)(2)`), and `§ 199A` QBI deduction on the `90% current-year` leg.
- **Overdue Wave Fill Isolation & Unified Weekly Action List (`R39-04`, `R39-05` — `02_MonthlyEngine.js`, `10_StagedDeploymentEngine.js`, `12_AiCopilotBridge.js`):**
  - Computed overdue wave remaining strictly from `planned - filled` (`Tab 03` lots / `Tab 04` `BUY` txns dated `>= wave.tradeDate`) without touching cash/sweep balances, routed overdue emails to `[Open Fill Recap]`, and anchored Heartbeat `"Next wave"` strictly to the first future uncompleted wave.
  - Unified `buildWeeklyCheckInEmail()` and `evaluateGuidedRoutineSteps()` behind a single `computeWeeklyActionList()` placing blockers and non-`OK` system health first in identical order.
- **Package B Contribution Eligibility Hardening (`R39-06`, `R39-09`–`R39-19` — `taxpacks/2026.json`, `00_Config.js`, `05_SpecializedPlanners.js`, `06_CustomMenu.js`, `11_SchemaMigrationsAndAdapters.js`):**
  - Upgraded statutory tax pack to `US-2026.v4` adding `oasdiWageBase: 184500`, `rothCatchUpWageThreshold: 150000`, `hdhpMinDeductible: { self: 1700, family: 3400 }`, and `hdhpMaxOop: { self: 8500, family: 17000 }`.
  - Defaulted `HSA_COVERAGE_TYPE` to `'UNKNOWN'` (`NEEDS_INPUT`, `$0` routed until configured); classified HSA qualification by HDHP / 2026 Bronze & Catastrophic status instead of HMO/PPO network letters; added monthly proration, 13-month `§ 223(b)(8)` testing-period warning, shared spousal family cap with per-spouse `55+` catch-up strictly in that spouse's own HSA, and employer/payroll YTD wording.
  - Fixed `/W2|HYBRID|EMPLOYED/` matching `SELF_EMPLOYED`; required explicit/stream `earnedIncomeUsd` with `§ 401(c)(2)` SE compensation (no MAGI fallback); ignored dormant/rollover 401(k)s in `§ 219(g)(5)` checks; failed closed `NEEDS_INPUT` on unknown Traditional/SEP/SIMPLE IRA balances; added `OPEN_ROTH_IRA_AND_CONTRIBUTE`; excluded `INHERITED` IRAs & removed hardcoded `'ACCT-T401K-01'` fallback in Backdoor Roth; and added `§ 414(v)(7)` mandatory Roth catch-up (`> $150k` prior-year FICA) plus `EMPLOYER_PROFIT_SHARING_ONLY` Solo 401(k) mode when `W2_FULL_TIME` + SE income `> 0`.
- **Verification:** Updated existing fixtures (`T66`, `T130`, `T141`, semver helper `isSemverAtLeast`) and added tests `T152`–`T161` (**`161 / 161` Core + `12 / 12` Ingestion = `173 / 173` LIVE-VERIFIED in Google Sheets V8**).

---

## [3.9.0] - 2026-11-27

### Added (Iteration 2: Guided Routine Runner, First-Time Trader Brokerage Order Cards, Plain-English Glossary & Approachable Open-Source Docs)
- **Dedicated Step-by-Step Guided Routine Runner (`U4` / `UX-01` — `00_Config.js`, `06_CustomMenu.js`, `12_AiCopilotBridge.js`):**
  - Differentiated **`▶ Do my routine`** (`menuDoMyRoutine()`) from power-user **`⚡ Cockpit`**: opens a focused 1-step-at-a-time Guided Routine sidebar (`evaluateGuidedRoutineSteps()`, `markGuidedRoutineStepDone()`, `buildGuidedRoutineSidebarHtml()`) with a progress bar, ISO-week step completion memory (`ROUTINE_LOG_JSON` + Tab 08 logging), `?` tooltips, and an `All Caught Up` celebration state.
- **Named-Range `"Take me there"` Jump Navigation (`UX-04` — `00_Config.js`, `11_SchemaMigrationsAndAdapters.js`, `06_CustomMenu.js`):**
  - Added `CONFIG.NAMED_TARGETS` (10 canonical `POS_*` targets), `registerWorkbookNamedTargets()` inside `runIdempotentSchemaMigrations()`, and `navigateToNamedTarget(targetKey, ss)` that automatically unhides target tabs if hidden by Simple 3-Tab Mode so users never hunt raw cell addresses like `B4`.
- **First-Time Trader Brokerage Order Cards (`U5` — `00_Config.js`, `02_MonthlyEngine.js`, `06_CustomMenu.js`):**
  - Added `CONFIG.ETF_PLAIN_NAMES`, `getEtfPlainName()`, `getCustodianStepByStepTradeGuide()` (click-by-click Fidelity, Charles Schwab, Vanguard, and generic order steps + 1-sentence Limit order explainer), and `formatBeginnerBrokerageOrderCard()` (plain-English card + collapsed technical drawer), attached additively as `beginnerCard` on `generateInlineCockpitOrderTicket()` and previewable inside both `▶ Do my routine` and `⚡ Cockpit` with zero changes to share/dollar math or `copyPasteTicketText`.
- **Built-In Plain-English Investing Glossary (`U8` / `UX-08` — `00_Config.js`, `12_AiCopilotBridge.js`, `06_CustomMenu.js`):**
  - Added `CONFIG.PLAIN_ENGLISH_GLOSSARY` (22 beginner-friendly definitions across 4 categories), `getPlainEnglishGlossary()`, `renderPlainEnglishGlossaryHtml()`, and **`Plain-English investing glossary`** under **`⚙️ Settings & help`**.
- **Approachable Open-Source Docs, Neutral Starter Mode & 11th MCP Tool (`U7`, `V36-07` — `README.md`, `docs/01`–`05`, `11_SchemaMigrationsAndAdapters.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Rewrote `README.md` top sections for Betterment/Wealthfront switchers first and synced `docs/01`–`05` + `OPEN_SOURCE_QUICKSTART_AND_UPGRADE_GUIDE.md` + `README_Workbook_Setup.md` to exact `v3.9.0` verb-first menu labels (`0` legacy `Menu #` references).
  - Generalized `HOUSEHOLD_CONFIG.investors[].birthYearMonth` (neutral synthetic defaults; actual birth dates stored privately in `ScriptProperties LOCAL_HOUSEHOLD_JSON`), added `starterMode: 'BEGINNER_3_FUND'` (`4` neutral accounts + `SIMPLE` mode) to `exportSanitizedPublicTemplateSpec()`, and added 11th read-only MCP tool `pos_get_guided_routine_and_glossary`.
- **Verification:** Added tests `T146`–`T151` (**`151 / 151` Core + `12 / 12` Ingestion = `163 / 163`**).

---

## [3.8.0] - 2026-11-27

### Added (Iteration 1: Contribution Eligibility, Simple 3-Tab Mode, Beginner Setup Wizard & Betterment/Wealthfront ACATS)
- **HSA, IRA & 401(k) Contribution Eligibility & `REBALANCE_ONLY` Engine (`FEAT-25` — `00_Config.js`, `taxpacks/2026.json`, `05_SpecializedPlanners.js`, `02_MonthlyEngine.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Added IRS Notice 2025-67 (`2026`) Traditional IRA workplace-plan deductibility phaseouts (`§ 219(g)`) and Roth IRA phaseout brackets (`§ 408A`, Single/HOH `$153k–$168k`, MFJ `$242k–$252k`) to `taxpacks/2026.json` and `CONFIG.STATUTORY_TAX_PACKS['2026']`.
  - Built `evaluateAccountContributionEligibility()` and `renderContributionEligibilityHtml()` enforcing HDHP vs non-HDHP/Medicare/FSA `§ 223` HSA blocks (`§ 4973` excess penalty guard), earned-income caps (`§ 219(b)(1)`), workplace-plan `§ 219(g)` phaseouts + `§ 408(d)(2)` Rollover IRA pro-rata traps, and explicit per-account `acceptsContributions: false` (`REBALANCE_ONLY`) preservation.
  - Wired into `routeNewMonthlySavingsPreTransfer()`, `evaluateAcaCliffGuardrail()`, `generateDecemberTaxChecklist()` (`DEC-02`), and **10th** MCP tool `pos_check_contribution_eligibility`.
- **4-Step Beginner Setup Wizard (`U3` — `11_SchemaMigrationsAndAdapters.js`, `06_CustomMenu.js`):**
  - Defaulted Setup Wizard to `Simple 3-Fund Index (VTI / VXUS / BND — Recommended)` with timeline allocation presets, active vs `REBALANCE_ONLY` account selectors, health-plan HSA selector, inline `parseWizardQuickHoldingsText()` starting-balance entry, and a 2-minute brokerage `DRIP`/`SpecID` confirmation checkbox.
- **`Simple Mode` (`UI_MODE`) & 3-Tab Simple Workspace (`U1`/`U2` — `01_SheetBuilder.js`, `06_CustomMenu.js`, `11_SchemaMigrationsAndAdapters.js`):**
  - Added `setWorkbookViewMode(ss, 'SIMPLE' | 'EXPERT')` (`Switch Simple / Expert view (3 vs 10 tabs)` menu) toggling everyday 3-tab focus (`Dashboard`, `Accounts`, `Investments`) vs full 10-tab engineering view without breaking any formulas.
  - Fixed empty-workbook Cockpit `$1.25M` fallback so brand-new `$0` users see `$0/yr`, displayed friendly account names on Cockpit cards, and removed legacy `Menu #` / `ENH-*` tags from UI modals.
- **Betterment / Wealthfront In-Kind ACATS Migration (`U6` — `00_Config.js`, `11_SchemaMigrationsAndAdapters.js`, `docs/05_Switching_From_Betterment_or_Wealthfront.md`):**
  - Mapped 14 common robo-advisor ETFs (`VEA`, `VWO`, `VTV`, `VOE`, `VBR`, `SCHX`, `SCHA`, `SCHF`, `SCHE`, `SCHZ`, `BNDX`, `VTIP`, `MUB`, `LQD`) in `SECURITY_METADATA`, `INDEX_EQUIVALENCE_CLASSES`, and `MICROSTRUCTURE_PROFILES` without altering `isCorePolicyTicker` allowlists, and built `evaluateRoboMigrationPortfolio()` + `docs/05_Switching_From_Betterment_or_Wealthfront.md`.
- **Verification:** Added tests `T140`–`T145` (**`145 / 145` Core + `12 / 12` Ingestion = `157 / 157`**).

---

## [3.7.0] - 2026-11-27

### Added (Pre-Dec-10 Routine UX & Year-End/Q4 Tax Guards — Zero Ticket-Math Changes)
- **Monday `07:00 ET` 60-Second Check-In Email (`UX-02` — `00_Config.js`, `10_StagedDeploymentEngine.js`):**
  - Added `buildWeeklyCheckInEmail()` and `sendWeeklyCheckInEmail()` (always sends on Mondays via `runDailyStagedDeploymentReminderCheck()` with ISO-week dedupe `LAST_WEEKLY_CHECKIN_ISO_WEEK` and opt-out `WEEKLY_CHECKIN_EMAIL_ENABLED`).
  - Subject clearly distinguishes `"✅ Nothing to do this week"` vs `"N things this week (~M min)"`, citing verb-first `MENU_IDS` labels, statutory deadlines, a 4-signal Heartbeat bar (`Last sync`, `Last backup`, `Next wave`, `Next tax deadline`), and full Zero-PII verification.
- **Simplified 4-Item Verb-First Top Menu & `CONFIG.MENU_IDS` (`UX-03` — `00_Config.js`, `06_CustomMenu.js`, `12_AiCopilotBridge.js`):**
  - Restructured top-level `Portfolio OS` menu to **`▶ Do my routine`**, **`⚡ Cockpit`**, **`📅 Calendar & deadlines`**, **`⚙️ Settings & help`**, plus **`All tools (advanced)`** via declarative `getPortfolioOsMenuSpec()` and central `CONFIG.MENU_IDS` / `getMenuLabel()` registry (removing legacy numbers while keeping 100% of existing handlers).
  - Updated `evaluateOperatorNextSteps()` directives and weekly emails to cite stable `[Menu Label]` strings dynamically.
- **`"Why This Order?"` Plain-English Decision Trace Explainer (`UX-05` — `02_MonthlyEngine.js`, `10_StagedDeploymentEngine.js`):**
  - Added `explainOrderDecisionPlainEnglish()` and attached `whyThisOrder` metadata to Cockpit orders and Tab 09 Staged Wave steps (e.g., underwater partner diversion rationale, `Rev. Rul. 2008-5` wash-sale holds, `T-1` prep settlement, and bucket-level asset-location reasons) with zero effect on share/dollar math.
- **Backdoor Roth Pro-Rata (`§ 408(d)(2)`) & IRA -> Solo 401(k) Roll-In Guard (`FEAT-17` — `05_SpecializedPlanners.js`, `06_CustomMenu.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Added `evaluateBackdoorRothAndProRataGuard()` evaluating Dec 31 Traditional IRA aggregate balances per individual, flagging `PRO_RATA_TRAP`, mapping `ACCT-TRAD-*` -> `ACCT-T401K-*` pre-Dec-31 roll-in clearing paths (noting `§ 408(d)(3)(A)(ii)` after-tax basis carve-out), asset-location impact, and `§ 415(c)` Mega-Backdoor headroom.
- **Quarterly Estimated-Tax & IRA Withholding Safe-Harbor Tracker (`FEAT-16` — `05_SpecializedPlanners.js`, `mcp/portfolio_os_mcp_server.js`):**
  - Added `evaluateQuarterlyEstimatedTaxSafeHarbor()` implementing `IRC § 6654` (`110%` / `100%` prior-year vs `90%` current-year, optional `§ 6654(d)(2)` annualized Q4 Dec Roth conversion timing, and `§ 6654(g)` pre-Dec-31 IRA withholding catch-up), wired into December Checklist (`DEC-07`/`DEC-08`) and **9th** MCP tool `pos_check_backdoor_roth_and_est_tax`.
- **Verification:** Added tests `T134`–`T139` (**`139 / 139` Core + `12 / 12` Ingestion = `151 / 151`**).

---

## [3.6.1] - 2026-11-27

### Fixed & Hardened (Pre-Wave-2 QA, Headless CI/MCP Repair & `OSS-05` Single-Source Tax Pack + Year-Rollover Guard)
- **Headless CI & MCP Server Runtime Repair (`V36-01a/b/c` — `08_IngestionEngine.js`, `mcp/portfolio_os_mcp_server.js`, `tests/run_headless_ci.js`, `scripts/build_bundle.ps1`):**
  - Guarded `PropertiesService.getScriptProperties()` and `SpreadsheetApp.getActiveSpreadsheet()` in `getSpecIdAuditStatus()` with `!__POS_UNIT_TEST_ISOLATION__` + `opts.useScriptProps` so `T66` and pure planners run safely in headless Node V8 and MCP.
  - Exposed `sandbox.CONFIG = vm.runInContext('CONFIG', sandbox)` in `mcp/portfolio_os_mcp_server.js` so MCP `initialize` (`serverInfo.version`), snapshot loading, and deterministic tool calls execute cleanly in Node.
  - Added strict `taxpacks/2026.json` ↔ `CONFIG.STATUTORY_TAX_PACKS['2026']` JSON parity and static global-guard checks in `scripts/build_bundle.ps1` & `tests/run_headless_ci.js`, and allowlisted synthetic `[XYZ]0{8}` placeholders (`X00000000`).
- **Live Conductor `SpecID` & Past-Due Wave Truthfulness (`V36-02`, `V36-03` — `02_MonthlyEngine.js`, `12_AiCopilotBridge.js`, `11_SchemaMigrationsAndAdapters.js`):**
  - Updated `evaluateOperatorNextSteps()` to pass `p.props || null` into `getSpecIdAuditStatus()` so expired 90-day `SpecID` audits actually trigger `RESOLVE_BLOCKER_FIRST` in live Sheets.
  - Added `OVERDUE_VERIFY_FILLS` detection in `buildUnifiedInflowQueue()` and `evaluateOperatorNextSteps()` when `todayIso > T+1` on an uncompleted wave — surfacing `🟠 ... PAST DUE — verify fills on Tab 09 Fill Recap before placing anything` with **remaining unfilled dollars** (`planned - filled`), while setting `PHASE4_ACTIVE: false` on `buildSyntheticDemoHouseholdFixture()` so fresh open-source demo runs start in steady state.
- **Single-Source 2026 Tax Pack & Year-Rollover Fail-Closed Guard (`OSS-05` / `V36-04` / `V36-09` — `taxpacks/2026.json`, `src/00_Config.js`, `05_SpecializedPlanners.js`, `11_SchemaMigrationsAndAdapters.js`):**
  - Unified `taxpacks/2026.json` and `CONFIG.STATUTORY_TAX_PACKS['2026']` (`packId: "US-2026.v3"`, `stateRateModel: "SIMPLIFIED_FLAT_RATE"`) with all 4 filing statuses (`mfj`, `single`, `mfs`, `hoh`) across brackets, deductions, NIIT, `§ 199A`, and `IRMAA`, and expanded `validateTaxPackWithCitations()`.
  - Added `resolveStatutoryTaxPack()` and `TAX_PACK_CARRY_FORWARD` / `TAX_PACK_INFLATION_FACTOR` policy flags: missing statutory years (e.g., `2027`) now **fail closed (`TAX_PACK_MISSING_FOR_YEAR`)** on year-sensitive tax/cliff planners and Conductor unless `TAX_PACK_CARRY_FORWARD = TRUE` (`AMBER_CARRY_FORWARD` indexed at `1.027`).
- **AI Copilot `phase0Cleared` & Formatted Account Scrubber (`V36-05`, `V36-08` — `00_Config.js`, `12_AiCopilotBridge.js`):**
  - Preserved real `phase0Cleared` booleans in `sanitizePortfolioSnapshot()` and `buildAiCopilotPromptPack()`.
  - Extended `scanForPiiLeaks()` and `scrubRawAccountNumbersInText()` to catch and mask hyphenated/spaced brokerage account numbers (`1234-5678`, `8492 3310`, `401-998877`) down to `…XXXX` while exempting calendar year ranges (`2026-2027`, `1951-1959`).
- **Verification:** Expanded acceptance suite to `T129`–`T133` (**`133 / 133` Core + `12 / 12` Ingestion = `145 / 145`**) with zero changes to existing trade-ticket share/dollar math ahead of Wave 2.

---

## [3.6.0] - 2026-11-27

### Added (Horizon 6 Wave 6B — 35d Distribution Radar, Dust Sweeper, Multi-Year Roth Glidepath & Guided Archetype Wizard)
- **Forward 35-Day ETF Distribution & Clock-Safe Batching Radar (`ENH-H6-04` — `00_Config.js`, `02_MonthlyEngine.js`, `06_CustomMenu.js`):**
  - Added `CONFIG.ETF_DISTRIBUTION_CALENDAR`, `getTickerDistributionSchedule()`, and `evaluateForwardDistributionAndBatchingRadar()` forecasting upcoming equity/fixed-income payouts across year boundaries strictly as `ESTIMATED_UPCOMING` (`includedInDeployableCash: false`) so `buildUnifiedInflowQueue()` and `generateInlineCockpitOrderTicket()` never claim unreceived cash early.
  - Emits clock-safe batching advisories (`OPTIONAL_BATCH_SAFE` vs `DEPLOY_NOW_CLOCK_PRIORITY` against 5-BDay contribution / 30-CDay distribution deadlines) and forward `IRC § 246(c)` alerts (`IRC_246C_HOLD_THROUGH_EX_DATE`) for Taxable lots `<= 60` days held approaching ex-dividend dates.
- **Cross-Account Whole-Share Coupon & Residual Dust Sweeper (`ENH-H6-05` — `02_MonthlyEngine.js`):**
  - Added `evaluateHouseholdResidualCashSweep()` sweeping fractional custodian cash (`>= $10`) to `$0.00` dust, substituting lower-priced underweight ETFs on whole-share custodians (`SWEEP_LOWER_PRICED_UNDERWEIGHT_SLOT` when `#1` slot share price exceeds settled cash), and calculating `CARRY_FORWARD_UNTIL_NEXT_INFLOW` + fractional sibling drift-offset hints while respecting unfinished Tab 09 Phase 4 waves.
- **Deterministic Multi-Year Retirement Bridge, Roth Conversion & RMD/IRMAA Glidepath Solver (`ENH-H6-06` — `05_SpecializedPlanners.js`, `06_CustomMenu.js`):**
  - Added `evaluateMultiYearTaxAndRothGlidepath()` and `Menu #27` (`renderMultiYearRothGlidepathHtml()`) simulating ages `Current -> 85` across Pre-65 `ACA 400% FPL` (`$84,600`), Age-63+ 2-year `IRMAA Tier 1` (`$218,000` MFJ) lookback, SECURE 2.0 `RMD` (`72 / 73 / 75`), `QCD` arbitrage, `SAFE_MODE` pause, and lifetime tax + IRMAA reduction vs do-nothing baseline.
- **Cadence-First Menu De-Clutter & Guided Zero-JSON Archetype Setup Wizard (`ENH-H6-07` — `11_SchemaMigrationsAndAdapters.js`, `06_CustomMenu.js`, `00_Config.js`):**
  - Added first-class `BND`/`AGG` metadata + `PORTFOLIO_ARCHETYPE_PRESETS` (`BOGLEHEAD_3_FUND`, `CORE_PLUS_SCV_5_ETF`, `INSTITUTIONAL_FACTOR_8_ETF`, `RETIREMENT_DEFENSIVE_TIPS`), `buildArchetypeConfigurationPlan()`, and live-lot-guarded `applyArchetypeSetupToWorkbook()`.
  - Reorganized top menu `Portfolio OS` into cadence-first submenus (`📅 Routine Monthly`, `📊 Quarterly & Lifecycle`, `🧾 Year-End Tax & Lot Audits`, `⚙️ Setup, Continuity & QA`), added Cockpit `📡 35d Dividend Radar & Residual Dust Sweep` drawer, and expanded `mcp/portfolio_os_mcp_server.js` to **8** read-only tools.
- **Verification:** Added tests `T121`–`T128` (`128 / 128` Core + `12 / 12` Ingestion = **`140 / 140`**).

---

## [3.5.0] - 2026-11-27

### Added (Horizon 6 Wave 6A — Single Start-Here Conductor, Inline Ticket/CSV Drawer & 3-Tier AI Copilot Bridge)
- **Single Start-Here Conductor & `Cockpit` ↔ `Tab 09` De-Confliction (`ENH-H6-01` — `02_MonthlyEngine.js`, `12_AiCopilotBridge.js`, `06_CustomMenu.js`):**
  - Eliminated double-claimed wave cash in `buildUnifiedInflowQueue()` when `PHASE4_ACTIVE = TRUE` (isolating reserve/sweep cash on unfinished Tab 09 wave accounts) and replaced premature daily `[P1]` wave badges with calm `SCHEDULED_UPCOMING` countdowns (`[P3]` until `T-1` Prep Day).
  - Implemented canonical 4-state `evaluateOperatorNextSteps()` (`RESOLVE_BLOCKER_FIRST` -> `ACTION_DUE_TODAY` -> `REVIEW_WINDOW_OPEN` -> `ALL_CLEAR_IDLE`) as the single top-of-Cockpit directive (suppressing execution buttons during blockers), plus opt-in `AUTO_OPEN_COCKPIT_ON_LOAD` parameter.
- **Inline Cockpit Tickets, Fidelity Basket `%` & In-Browser Paste-CSV Reconciler (`ENH-H6-02` — `02_MonthlyEngine.js`, `08_IngestionEngine.js`):**
  - Added `generateInlineCockpitOrderTicket()` computing live whole-share / fractional orders plus dynamic Fidelity Basket `%` allocations (`100.0%` sum) with an explicit `"DO NOT USE SAVED BASKET"` guard whenever underwater-lot partner diversion (`IXUS`, `SCHB`, `DISV`) is active.
  - Added `previewAndApplyPastedCustodianLotCsv()` enabling 20-second in-Cockpit Fidelity/Schwab CSV lot pasting with dry-run share-delta preview, FIFO anomaly checks, and automatic `IRC § 1091(d)` / `§ 1223(3)` (`Cols U:W`) preservation.
- **3-Tier Zero-PII AI Copilot Bridge (`ENH-H6-03` — `src/12_AiCopilotBridge.js`, `mcp/portfolio_os_mcp_server.js`, `docs/04_AI_Copilot_&_MCP_Guide.md`):**
  - **Tier 1:** `buildAiCopilotPromptPack()` in-Cockpit Zero-PII prompt + deterministic JSON context builder supporting both `CLIFF_PRESERVING` (`1.0x`) and `HOMOMORPHIC_SCALED` (`0.418x`) privacy modes across 5 guided tasks.
  - **Tier 2:** `exportAiProjectKnowledgeBundle()` exporting a 2-file Claude Project / Gemini Gem / ChatGPT Project knowledge kit via top-menu `🤖 AI Copilot & Gem/Claude Project Exporter`.
  - **Tier 3:** Zero-dependency local stdio MCP Server (`mcp/portfolio_os_mcp_server.js`) exposing 5 read-only deterministic tools (`pos_get_next_steps`, `pos_simulate_cash_inflow`, `pos_check_wash_firewall`, `pos_simulate_tax_lifecycle`, `pos_run_stress_test`) verified in headless CI.
- **Verification:** Added tests `T113`–`T120` (`120 / 120` Core + `12 / 12` Ingestion = **`132 / 132`**).

---

## [3.4.0] - 2026-11-27

### Added & Hardened (Pre-Publish Privacy Scrub, Docs Polish & Final `v2.8` Sub-Features)
- **Strict Privacy & Hygiene Scrub (`Zero-PII` Track 1 Polish):**
  - Replaced split-string account suffix deny-lists in `src/07_TestHarness_T1_T14.js` (`T53`) and `tests/run_headless_ci.js` with pure allowlist helper `scanForNonSyntheticAccountSuffixes()` (`...0000`–`...0099`, `...1234`, `...5678`, `...9999`), eliminating every real account suffix literal from repository code.
  - Untracked binary Windows shortcut (`Specifications/Master spec repository.lnk`) and embedded-binary `.rtf` draft (`Specifications/1.4.5/IPS v1.4.5 Portfolio OS Technical Specification.md.rtf`), added `*.lnk` / `*.rtf` to `.gitignore`, and blocked binary/link files + non-synthetic suffixes inside [`scripts/audit_zero_pii_repo.ps1`](scripts/audit_zero_pii_repo.ps1).
  - Updated [`scripts/export_clean_public_repo.ps1`](scripts/export_clean_public_repo.ps1) to exclude internal hand-off logs (`PROJECT_STATUS.md`, `Backlog/*`) and superseded `v1.4.5`–`v1.4.6` draft specs from `Portfolio-OS-Public-Release`.
- **Optional `v2.8` Sub-Features Completed (`ENH-D5`, `ENH-B3`, `ENH-A4`):**
  - **All 50 US States + DC Statutory Tax Pack (`ENH-D5`):** Expanded `CONFIG.STATUTORY_TAX_PACKS['2026'].states` (`src/00_Config.js`) and [`taxpacks/2026.json`](taxpacks/2026.json) (`US-2026.v2`) to 51 jurisdictions with `resolveStateTaxProfile()` and schema validation in `validateTaxPackWithCitations()`.
  - **Opt-In N-Day Successor Continuity Check-In (`ENH-B3`):** Added `SUCCESSOR_INACTIVITY_DAYS` (default `0` = off), `SUCCESSOR_CONTACT_EMAIL`, `evaluateSuccessorInactivityCheckIn()`, and 7-day-deduped `dispatchSuccessorInactivityCheckInIfDue()` (`05_SpecializedPlanners.js`) wired into `runDailyStagedDeploymentReminderCheck()`.
  - **Quarterly In-Plan 401(k) Exchange Tickets (`ENH-A4`):** Enhanced `evaluateEmployerPlanCounterTilt()` (`04_RebalanceEngine.js`, `06_CustomMenu.js`) to emit explicit `EXCHANGE_IN_PLAN` tickets for prohibited index-conflict funds (`VTSAX -> FXAIX`) and residual asset-class drift beyond open-account counter-tilt capacity.
- **Developer Ergonomics & Docs Alignment:** Added zero-dependency [`package.json`](package.json) (`npm test`) and [`.github/CODEOWNERS`](.github/CODEOWNERS); aligned [`README.md`](README.md), [`docs/01_Getting_Started_&_Setup_Guide.md`](docs/01_Getting_Started_&_Setup_Guide.md), [`docs/03_Open_Source_Release_&_Privacy_Guide.md`](docs/03_Open_Source_Release_&_Privacy_Guide.md), [`docs/OPEN_SOURCE_QUICKSTART_AND_UPGRADE_GUIDE.md`](docs/OPEN_SOURCE_QUICKSTART_AND_UPGRADE_GUIDE.md), and [`CONTRIBUTING.md`](CONTRIBUTING.md) to `v3.4.0` (`124/124`).
- **Verification:** Added tests `T109`–`T112` (`112 / 112` Core + `12 / 12` Ingestion = **`124 / 124`**).

---

## [3.3.0] - 2026-11-27

### Added & Hardened (Track 1 + Track 3: Adversarial Audit Remediation, Horizon 5 Stress/Statements, Offline Viewer & Clean-Room GitHub Export)
- **Adversarial Audit Remediation (`AUD-01`–`AUD-04`):**
  - Expanded `loadPolicyParams()` row scan cap from `100` to `160` rows (`00_Config.js`) so all Horizon 3–5 parameters override cleanly from `01_Policy_Config`.
  - Guarded `PropertiesService` and `SpreadsheetApp` inside `_getCarriedCashResidual()`, `_saveCarriedCashResidual()`, and `recordRealizedLtcgGain()` with `!__POS_UNIT_TEST_ISOLATION__`.
  - Fixed `computeRemainingLtcgBudget()` signature & return aliases (`annualBudget`, `remainingLtcgBudget`) inside `generateAnnualTaxPackReport()`.
  - Upgraded `computeAnnualTlhAndTaxAlphaLedger()` (`03_WashSaleEngine.js`) to full IRC `§ 1222(5)-(10)` same-bucket then cross-bucket Schedule D netting (`crossStLossOffsetsLtGain` + `crossLtLossOffsetsStGain` + carryforward offsets).
- **Horizon 5 (`ENH-H5-1`, `ENH-H5-2`, `ENH-H5-3`):**
  - **Crisis Stress-Test & Guyton-Klinger Guardrails (`05_SpecializedPlanners.js`, `Menu #25`):** Added `evaluatePortfolioStressAndGuardrails()` across 5 historical/IPS scenarios (`2000-2002 Dot-Com`, `2008 GFC`, `2022 Rate Shock`, `IPS Sec 3 10-Pt Factor Lag`, `1973-1974 Stagflation`) + Capital Preservation (`-10%`) & Prosperity (`+10%`) withdrawal guardrails.
  - **1st-of-Month Family Office Statement (`05_SpecializedPlanners.js`, `10_StagedDeploymentEngine.js`, `Menu #26`):** Added `generateMonthlyExecutiveStatement()` + idempotent `dispatchMonthlyExecutiveStatementIfDue()` wired into daily trigger `runDailyStagedDeploymentReminderCheck()`.
  - **Standalone Offline Zero-Network Backup Viewer:** Added [`viewer/Portfolio_OS_Offline_Viewer.html`](viewer/Portfolio_OS_Offline_Viewer.html) (`CSP: default-src 'none'`) for inspecting weekly Zero-PII backups & running local stress tests.
- **Clean-Room Public GitHub Exporter (Track 1):** Added [`scripts/export_clean_public_repo.ps1`](scripts/export_clean_public_repo.ps1) to build a single-commit, tagged Zero-PII public repository stripped of private `.git` commit history.
- **Verification:** Added tests `T101`–`T108` (`108 / 108` Core + `12 / 12` Ingestion = **`120 / 120`**).

---

## [3.2.0] - 2026-11-26

### Added (Horizon 4 Part A & Part B — 100% Master Backlog Complete: Cash-Drag, Open-Source Launch Pack & Retirement/Estate Suite)
- **Part A (`ENH-A6`, `ENH-D7`, `ENH-D8`):**
  - **Cash-Drag Monitor & Opportunity-Cost Tracker (`02_MonthlyEngine.js`, `06_CustomMenu.js`):** Added `evaluateCashDragAndOpportunityCost()` (tracking `CASH_CONTRIB > 7 C-Days` and `CASH_SETTLE > 30 C-Days` annualized drag at `CASH_DRAG_OPPORTUNITY_BPS = 200` while exempting intentional Phase 4 `CASH_P4` tranches and Emergency Reserves) + Action Cockpit Cash-Drag bar.
  - **Sanitized Public Template Exporter & Safe Reset (`11_SchemaMigrationsAndAdapters.js`, `06_CustomMenu.js`):** Added `exportSanitizedPublicTemplateSpec()` and `resetWorkbookToPublicTemplate()` (`confirmToken: 'PUBLIC_TEMPLATE'`, stripping secret `ScriptProperties`, clearing personal holdings/txns, masking suffixes, and optionally seeding synthetic demo lots).
  - **Open-Source Repo Governance & Pre-Publish Zero-PII Audit (`ENH-D8`/`D7`):** Added [`CONTRIBUTING.md`](CONTRIBUTING.md), [`SECURITY.md`](SECURITY.md), [`.github/ISSUE_TEMPLATE/`](.github/ISSUE_TEMPLATE/bug_report.md), [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md), [`.github/workflows/release.yml`](.github/workflows/release.yml), [`docs/OPEN_SOURCE_QUICKSTART_AND_UPGRADE_GUIDE.md`](docs/OPEN_SOURCE_QUICKSTART_AND_UPGRADE_GUIDE.md), and [`scripts/audit_zero_pii_repo.ps1`](scripts/audit_zero_pii_repo.ps1).
- **Part B (`ENH-C5`/`FEAT-03`, `ENH-A5`/`FEAT-12`, `FEAT-13`):**
  - **Appreciated-Lot Charitable & DAF Optimizer (`05_SpecializedPlanners.js`):** Added `evaluateCharitableDafLotOptimizer()` ranking Long-Term (`> 365d` per IRC `§ 170(e)`) Taxable lots by embedded gain ratio and enforcing the `2026` `0.5%` AGI charitable floor, standard deduction hurdle, and `35%` marginal deduction benefit cap vs. cash gifting.
  - **Owner-Level SECURE 2.0 RMD, `$111k` IRA QCD & Multi-Bucket Decumulation Sequencer (`05_SpecializedPlanners.js`):** Added `evaluateRmdQcdAndDecumulationPlan()` with IRS Uniform Lifetime divisors, Age `73`/`75` RMD triggers, `IRC § 408(d)(8)(B)` `401(k)`-to-IRA rollover warnings, First-Dollar QCD vs. DAF stock arbitrage, and the 5-step Decumulation Spending Waterfall.
  - **IRC `§ 1014` Step-Up-in-Basis Lot Shield (`05_SpecializedPlanners.js`, `03_WashSaleEngine.js`):** Added `evaluateStepUpInBasisShield()` (`COMMON_LAW` 50% JTWROS vs. `COMMUNITY_PROPERTY` 100%, `STEP_UP_SHIELD_START_AGE = 72`, `STEP_UP_TOLL_HURDLE_PCT = 12%`) wired directly into `generateSpecIdSaleTicket()` with `emergencyLiquidityOverride` escape hatch.
  - **Tab 07 Sections 6–7 & Menu `#24` (`01_SheetBuilder.js`, `06_CustomMenu.js`):** Added Charitable DAF and RMD/QCD/§ 1014 live sections to `07_Liquidity_&_Tax_Planners` and `Menu #24` Zero-PII HTML Lifecycle Report (`generateLifecycleAndCharitableReportHtml()`).
- **Verification:** Added tests `T91`–`T100` (`100 / 100` Core + `12 / 12` Ingestion = **`112 / 112`**).

---

## [3.0.0] - 2026-11-26

### Added (Horizon 3 Part A & Part B — Action Cockpit, Mistake-Proof TLH & Non-Disruptive Open-Source Architecture)
- **Part A (`ENH-E2`, `ENH-A4`, `ENH-C1`, `ENH-B8`, `ENH-B9`, `ENH-B4+`, `ENH-C2`, `ENH-B5`):**
  - **Menu Submenus & Docked Action Cockpit Sidebar (`06_CustomMenu.js`):** Reorganized `Portfolio OS` into 4 submenus + `⚡ Open Portfolio OS Action Cockpit` (`buildActionCockpitHtml()`), featuring Detected Cash Queue with 1-click **`Mark Placed (48h)`**, Pre-Transfer Monthly Savings Router (**`Route ACH`**), and 1-Click Lump-Sum Stager.
  - **48h Pending-Order Memory & Pre-Transfer Savings Router (`02_MonthlyEngine.js`):** Added `recordPendingOrderPlacement()`, `getActivePendingOrders()` (suppresses placed cash `<48h` in `buildUnifiedInflowQueue()` and flags expired unfilled limit orders `>48h`), and `routeNewMonthlySavingsPreTransfer()` (Emergency -> HSA -> `§ 199A`/W-2/Solo `401(k)` Election -> Taxable DCA).
  - **1-Click Lump-Sum Decision Wizard (`10_StagedDeploymentEngine.js`):** Added `buildLumpSumStagingComparison()` & `commitAutoStagedLumpSumPlan()` comparing `Deploy Today` vs `3/4/6` monthly mid-week US trading waves avoiding Quad Witching & holidays.
  - **Employer 401(k) "Set-and-Forget Counter-Tilt" (`04_RebalanceEngine.js`):** Added `evaluateEmployerPlanCounterTilt()` modeling biweekly payroll drift automatically in open-account inflows (`0` biweekly manual trades) + annual election `%` recommendation.
  - **3-Mode TLH Dial (`OFF` | `CONSERVATIVE_HIGH_CONVICTION` | `FULL`), Net-EV Hurdle, Outside-Account Attestation & Tax-Alpha Ledger (`03_WashSaleEngine.js`):** Added `computeTlhCandidateNetEv()`, `recordOutsideAccountWashAttestation()`, `getOutsideAccountWashAttestationStatus()`, and `computeAnnualTlhAndTaxAlphaLedger()` (`§ 1211(b)` `$3,000` offset + carryforwards).
  - **`T+1` Pre-Settlement Wrong-Lot Detector & Failure-Only Health Email (`08_IngestionEngine.js`):** Added `recordExpectedSpecIdSaleIntent()`, `detectPreSettlementWrongLotExecution()` (IRS `Treas. Reg. § 1.1012-1(c)(1)` pre-settlement reassignment alert), and `evaluateAndDispatchHealthAlertEmail()` (silent when `OK`, 24h-deduped alert emails on failures/wrong-lot/expired orders).
  - **Robo Fee-Avoided & Verified Tax-Alpha Scoreboard (`05_SpecializedPlanners.js`, `01_SheetBuilder.js`):** Added `computeRoboFeeAndValueScorecard()` and `Tab 08` scorecard (`Rows 34–40`).
- **Part B (`ENH-D3`, `ENH-B6`, `ENH-D4`, `ENH-D6`, `ENH-D2`, `ENH-D5`, `ENH-D1`, `ENH-D9` — [11_SchemaMigrationsAndAdapters.js](src/11_SchemaMigrationsAndAdapters.js)):**
  - **Header-Driven Ledger Resolver & Idempotent `SCHEMA_VERSION` v3 Migrations (`ENH-D3`/`B6`):** Added `buildHeaderColumnMap()`, `readTableByHeaders()`, `computeCanonicalConfigHash()`, and `runIdempotentSchemaMigrations()` (with automatic pre-migration Drive JSON backup + Named Ranges `POS_*`).
  - **Pre-Upgrade Shadow-Mode Diff Preview (`ENH-D4`):** Added `runShadowModeUpgradeDiff()` + menu preview comparing baseline vs. candidate ticket/TLH output side by side.
  - **Pluggable `CustodianAdapter` Registry (`ENH-D6`):** Registered built-in adapters (`Fidelity`, `Schwab`, `Vanguard`, `IBKR`, `E*Trade`, `Chase`) + `registerCustodianAdapter()` / `getCustodianAdapter()` wired into `getCustodianProfile()`.
  - **Policy as Data, Cited 2026 Tax Pack, CI & 5-Min Demo Household (`ENH-D2`/`D5`/`D1`/`D9`):** Added [`config_templates/policy.ips-1.4.8.json`](config_templates/policy.ips-1.4.8.json), [`taxpacks/2026.json`](taxpacks/2026.json) with IRS citations, [`scripts/build_bundle.ps1`](scripts/build_bundle.ps1), [`.github/workflows/ci.yml`](.github/workflows/ci.yml), and `buildSyntheticDemoHouseholdFixture()`.
- **Verification:** Added tests `T76`–`T90` (`90 / 90` Core) and `I-11`–`I-12` (`12 / 12` Ingestion) = **`102 / 102`**.

---

## [2.10.1] - 2026-11-26

### Fixed (Live Workbook Production Patch & Regression Test `T75`)
- **Fixed `Menu #22` (`getDefaultStage4DeploymentPlan` / `evaluateGenericDeploymentPlan`) Crash (`10_StagedDeploymentEngine.js`):** Replaced undefined legacy field references (`w.waveNum`, `w.bucket`, `w.name`, `w.targetDate`) with live `DEFAULT_STAGED_WAVES` properties (`w.wave`, `w.title`, `w.accountsSummary`, `w.tradeDate`) mapped safely via `resolveHouseholdAccountRoles()`, and wired `STAGE4_PHASE4_DEFAULT` evaluation to `evaluateStagedWaveStatuses()` + `computeWaveTickets()`.
- **Fixed False `22`-Share Reconciliation Block on Taxable Satellite Sleeves (`08_IngestionEngine.js`):** Updated `runIndependentReconciliation()` to unwrap `{ accountMeta, sfAccount }` SimpleFIN pairs, include `Excluded_Satellite` MV in account total balance checks, skip share-level comparisons for non-policy tickers on `Taxable` accounts (which intentionally roll up into `SATELLITE_SLEEVE`), and exclude/auto-clear stale `SHARE_MISMATCH_ALERT` flags on `Excluded_Satellite` / non-core rows in `verifyTaxableShareTotals()` and `evaluateSystemHealthStatus()`.
- **Fixed `HLTH-02` `undefined` Status & Tab `02` Indexing (`08_IngestionEngine.js`):** Passed full `Tab 02` range (including headers) into `getSpecIdAuditStatus()`, formatted `VERIFIED` / `DUE_SOON` / `BLOCKED` cleanly, corrected `HLTH-05` target label to `Menu #10`, and standardized Tab `08` references to `CONFIG.TABS.GOVERNANCE_DECISION_LOG`.
- **Fixed Live `Unified Inflow Queue` Reading `Tab 03` (`02_MonthlyEngine.js`):** Switched `_getHoldingsFromSheet` (undefined) to `_getLiveHoldings(hSh)`, separated active inflow cash (`CASH_SETTLE`/`CASH_CONTRIB`) from `CASH_P4` during `PHASE4_ACTIVE`, and automatically surfaced the `NEXT DUE` staged wave alongside liquid inflows.
- **Hardened Live Workbook JSON Backup Redaction (`08_IngestionEngine.js`):** Redacted `NOTIFICATION_EMAIL`, `LOCAL_HOUSEHOLD_JSON`, `Account_Number` (Col D), `Owner` (Col E), and `SimpleFIN_Account_ID` `ACT-...` UUIDs (Col O) inside `buildWorkbookBackupPayload()`.
- **Verification:** Added live-schema regression test **`T75`** (`75/75` Core + `10/10` Ingestion = **`85 / 85`**).

---

## [2.10.0] - 2026-11-25

### Added (Horizon 2 Operational Resilience, Deposit Intelligence & CPA Tax Pack — `ENH-B4`, `B2`, `B7`, `A2`, `A1`, `A3`, `C3`)
- **Part A — Operational Safety, Deposit Bands & Unified Queue:**
  - **System Health & Data-Freshness Monitor (`ENH-B4` — `evaluateSystemHealthStatus()` + `Tab 08` Rows `26–32`):** Monitors SimpleFIN freshness (`<= 36h` green, `> 72h` critical), `LAST_SYNC_ERROR` capture/clear inside `runSimpleFinSync()`, 90d SpecID cadence, Cash/Share reconciliation integrity, weekly backup freshness, and active trigger watchdog coverage; surfaced via `Tab 08` live health card and `Menu #21`.
  - **Independent Monthly Cash & Share Reconciliation (`ENH-B2` — `runIndependentReconciliation()`):** Cross-checks `Tab 02` account balances/cash against `Tab 03` holdings/lots and SimpleFIN account payloads. Any cash drift (`> $5.00`) or share drift raises `RECON_BLOCK_ACTIVE` and causes `validateTradeTicketBundle()` (`00_Config.js`) to emit `RECON_MISMATCH_BLOCK` on Taxable `SELL` orders while allowing cash/inflow `BUY`s and logging `RECONCILIATION_AUDIT` to `Tab 08`.
  - **Automated Weekly Zero-PII JSON Backup & Retention Pruner (`ENH-B7` — `buildWorkbookBackupPayload()`, `selectBackupsToPrune()`, `runWeeklyWorkbookBackup()`):** Exports a SHA-256-hashed, Zero-PII workbook JSON snapshot to `DRIVE_BACKUP_FOLDER_ID` every Sunday `05:00 ET` (installed via `installIngestionTriggers()`), strips secret properties (`SIMPLEFIN_ACCESS_URL`), masks account suffixes, and prunes snapshots beyond `BACKUP_RETENTION_COUNT` (`12`).
  - **Size-Aware Deposit Band Policy (`ENH-A2` — `classifyDepositSizeBand()`):** Classifies inflows into `MICRO` (`< $500` — hold `< $250` or 100% single widest-gap ETF `< $500`), `REGULAR` (`$500–$10k`), and `LUMP_SUM` (`>= $10k` staged review) via `01_Policy_Config` params when `applySizeBand: true`.
  - **Unified Inflow & Distribution Action Queue (`ENH-A1` — `buildUnifiedInflowQueue()`, `writeUnifiedInflowQueueToSheet()`):** Consolidates Taxable cash, settled dividends (`computeNetPendingCashClocks`), Qualified idle cash, and due Staged Waves into `Tab 05` Section 7 (`Rows 68–83`) and `Menu -> Refresh Unified Inflow Queue`, leaving `Rows 1–66` intact.
- **Part B — Declarative Multi-Tranche Deployment & Annual CPA Tax Pack:**
  - **Generic Declarative `DeploymentPlan` Engine (`ENH-A3` — `10_StagedDeploymentEngine.js`):** Added `createDeploymentPlan()`, `getDefaultStage4DeploymentPlan()`, `evaluateGenericDeploymentPlan()`, `listSavedDeploymentPlans()`, and `saveDeploymentPlan()` (backed by `DEPLOYMENT_PLANS_JSON` + `Tab 08` governance logging + `Menu #22`) to model arbitrary bonus, inheritance, and Stage 4 multi-tranche rollouts.
  - **Fidelity/Schwab `1099-B` Reconciliation & Annual CPA Tax Pack (`ENH-C3` — `08_IngestionEngine.js`, `03_WashSaleEngine.js`, `05_SpecializedPlanners.js`):** Added `parseCustodian1099BCsv()`, `reconcile1099BWithOsLedger()`, and `generateAnnualTaxPackReport()` (`Menu #23`) generating Zero-PII Form `8949` Box `A`/`B`/`D`/`E` summaries, cross-account Form `8949` Code `W` / `Rev. Rul. 2008-5` IRA forfeiture alerts, `SELL_UNRECONCILED` blockers, and `§ 1091(d)` tacked-lot counts.
- **Verification:** Added tests `T67`–`T74` (`74/74` Core) and `I-9`–`I-10` (`10/10` Ingestion) = **`84 / 84`**.

---

## [2.9.0] - 2026-11-25

### Added & Hardened (Horizon 1 Pre-Wave-2 Release — `ENH-E1`, `ENH-B1`, `ENH-B3`, `ENH-C6`)
- **`Tab 09` Staged Deployment Command Center Overhaul (`ENH-E1` / `FIX-09-1`–`FIX-09-8`):**
  - **`FIX-09-8` (`P0` Account Masking):** Added `maskAccountSuffix()` and `scrubRawAccountNumbersInText()` (`00_Config.js`) and routed all `Tab 09` ticket instructions and `MailApp` HTML/plain-text briefings through `'…XXXX'` masking so raw brokerage account numbers never appear on sheets or in email.
  - **`FIX-09-1` & `FIX-09-2` (Pure Compute Separation & Section 1↔2 Sync):** Added pure `computeWaveTickets()` and `renderWaveTicketsToSheet()` (`10_StagedDeploymentEngine.js`). Email senders (`sendStagedWaveBriefingEmail`, `runDailyStagedDeploymentReminderCheck`) now compute purely without overwriting `Tab 09`; `runSimpleFinSync()` resets `F17` (`STAGED_SELECTED_WAVE`) to `'Next due (auto)'` and advances Section 2 to the next due wave; active wave rows highlight cleanly in Section 1 (`Rows 8–15`).
  - **`FIX-09-3` (`COMPLETED` Fill Recap vs. `PREVIEW` vs. `NEXT DUE`):** Selecting a completed wave enters read-only `COMPLETED_RECAP` mode (0 executable `BUY` orders) sourcing settled fills from `Tab 04` + live `Tab 03` holdings (`SIMPLEFIN_AGG`-safe). Future waves render `PREVIEW — NOT FOR EXECUTION` (`PRO_FORMA_PREVIEW`).
  - **`FIX-09-4`, `09-5`, `09-6` (Reconciliation Strip, `TODAY()` Staleness & Card Grouping):** Added `Plan ↔ Tickets` variance banner (`Green <= 2%`, `Amber 2–10%`, `Red > 10%` or holds), formula-driven `=IF(TODAY()>DATE(...))` overnight staleness gate in `A19` (`NEXT_DUE_LIVE`), `W#-1..n` / `Prep (T-1)` / `HOLD-n` (with `unblockDateIso`) grouping, and per-account subtotals.
  - **`FIX-09-7` (`SELL_UNRECONCILED` Reconciler & `Menu #18`):** Added `getUnreconciledSales()` & `reconcileTransactionSaleGainLoss()` (`08_IngestionEngine.js`) persisting into `RECONCILED_SALES_BY_TXN_JSON` (surviving SimpleFIN re-syncs), updating `Tab 04` Cols `E,L:N`, invoking `recordRealizedLtcgGain()` (`H6`), and logging `SALE_RECONCILED` to `Tab 08`; fixed `upgradeEngineAndGovernanceTabs()` (`01_SheetBuilder.js`) to repair `SELL_UNRECONCILED` Nov 16 `AVUV` (`+$590.88`).
- **Pre-Trade Safety Check Invariant Gate (`ENH-B1` — `validateTradeTicketBundle()`):**
  - Validates per-account cash sufficiency (`CASH_OVERDRAW`), bucket/partner policy universe, 30-day Qualified wash-sale firewall (`QUALIFIED_30D_WASH_CONFLICT`), steady-state underwater guard, live price sanity, slot gap direction, Phase 0 / 90d SpecID gates, and `SAFE_MODE` invariant across all ticket engines (`02`, `03`, `04`, `10`), stamping a deterministic `64-hex` `ticketHash`.
- **Successor `SAFE_MODE` & 1-Page Continuity Runbook (`ENH-B3` — `Menu #19`):**
  - Added `SAFE_MODE` parameter (`01_Policy_Config`, default `FALSE`, preserved across `Menu #15`). When `TRUE`, hard-disables automated Taxable sales, TLH, partner ETFs (`SCHB`/`IXUS`/`DISV`), and wave staging, routing inflows strictly to primary ETFs (`VTI`/`VXUS`/`AVDV`) with Qualified-only rebalancing. Added `generateContinuityRunbookHtml()` (`05_SpecializedPlanners.js`) via `Menu #19`.
- **December Year-End Tax & Solo 401(k) Checklist (`ENH-C6` — `Menu #20`):**
  - Added `generateDecemberTaxChecklist()` & `renderDecemberTaxChecklistHtml()` (`05_SpecializedPlanners.js`) surfacing live 2026 `§ 199A` SSTB QBI election (`PRE_TAX_TRADITIONAL` vs `ROTH`), remaining `§ 402(g)` / `§ 415(c)` / HSA caps, `0%` LTCG / ACA `400% FPL` / IRMAA checks, YTD LTCG & `SELL_UNRECONCILED` reminders, Wave 2 prep, and 90d SpecID / `$150k` Emergency Floor checks with optional `MailApp` delivery.
- **Verification:** Added tests `T59`–`T66` (`66/66` Core + `8/8` Ingestion = `74/74`).

---

## [2.8.1] - 2026-11-24

### Fixed (`00_Executive_Dashboard` Charts 2 & 8 Rendering)
- **Removed Incompatible `chartArea` Overrides (`01_SheetBuilder.js`, `00_Config.js`):**
  - Removed custom `chartArea` options on **Chart 2** (`2. Morningstar Categories: Actual % vs. Target %`) and **Chart 8** (`8. Financial Independence (FI) Capital Goals — % Funded`), which caused Google Sheets' modern embedded chart renderer to paint a blank white plot area over an empty title frame.
  - Shortened Chart 2's title and trimmed `getMorningstarCategoryMapping()` labels to `<= 27` chars so Google Charts' automatic horizontal bar layout fits labels cleanly without clipping.
  - Stored `matrixRows` Column `H` (`Target %`) as raw numeric decimals (`0.266`..`1.000` with `0.0%` number formatting) instead of `'26.6%'` string literals.

---

## [2.8.0] - 2026-11-24

### Improved & Fixed (`00_Executive_Dashboard` Charts & Side-by-Side Layout)
- **Investor-First Stocks / Bonds / Cash & Morningstar Category Visualizations (`00_Config.js`, `01_SheetBuilder.js`):**
  - Replaced the 10 technical IPS charts with an intuitive **8-chart (2-column × 4-row) investor gallery** led by **1. Broad Asset Allocation: Stocks, Bonds & Cash (All-In)** (`Donut`) and **2. Core Portfolio by Morningstar Category (`Actual % vs. Target %`)** powered by canonical `getMorningstarCategoryMapping()` labels (`US Large Blend`, `Foreign Large Blend`, `US Large Value`, `US Small Value`, `Foreign Small/Mid Value`, `Interm. Gov Bond`, `Inflation-Protected / TIPS`, `Cash / Money Market`).
  - Kept the high-value investor charts (**3. Tax Bucket Stocks/Bonds/Cash**, **4. All-In Net Worth by Purpose**, **5. Custodian & Spousal Ownership** dynamically reading registered custodians, **6. Taxable Cost Basis vs. Gains/Losses**, **7. Portfolio Growth vs. Goal**, **8. FI Capital Goals — % Funded**) while retiring esoteric IPS-mechanics charts whose metrics remain live in the KPI cards and `Tab 08`.
- **Pixel-Locked Side-by-Side Chart Alignment & Zero Horizontal Scroll (`01_SheetBuilder.js`):**
  - Eliminated `autoResizeColumns` expansion and old `L:P` side columns by strictly bounding `00_Executive_Dashboard` to 10 fixed-width columns (`DASHBOARD_COL_WIDTHS` totaling `1,160 px`), placing all helper formula tables visibly below Row `95`, wrapping KPI/table cells cleanly, and positioning Column-2 charts via `resolveChartAnchorFromWidths(DASHBOARD_COL_WIDTHS, 580)` so Column 1 (`4..564 px`) and Column 2 (`580..1,140 px`) always render side-by-side (`16 px` gutter) without manual repositioning after upgrades.
- **Verification:** Added regression test `T58` (`58/58` Core + `8/8` Ingestion = `66/66`).

---

## [2.7.2] - 2026-11-24

### Fixed
- **IRA/HSA Rollover Detection Under Synthetic Account IDs (`T34`, `08_IngestionEngine.js`):**
  - Updated `_classifySimpleFinTransaction()` so deposits `> $10,000` into any IRA, Roth, Traditional, or HSA account (including `ACCT-ROTH-01` / `ACCT-TRAD-01` alongside custodian `TIRA` / `RIRA` IDs, while excluding 401(k)/Solo/SEP accounts without explicit rollover keywords) classify as `ROLLOVER_XFER`.
- **`partnerVerification` & `policyParams` Forwarding (`T35`, `02_MonthlyEngine.js`, `03_WashSaleEngine.js`):**
  - Forwarded `partnerVerification`, `policyParams`, and `ss` from `runMonthlyContributionEngine()` -> `generateAccountConstrainedOrders()` -> `computeSection8Targets()` / `determineTaxableExecutionTicker()`, and from `computeDividendDeploymentPlan()` -> `determineTaxableExecutionTicker()`.
- **Partner Verification Lock & Ring Assertion (`T52`, `07_TestHarness_T1_T14.js`):**
  - Verified both `determineTaxableExecutionTicker()` (`LOCKED`, `redirectToOtherSlots: true`) and `_selectHarvestPartner()` (`WAIT_UNTIL_DAY_31`) when `PARTNER_VERIFIED_SPTM` defaults `false` vs. `SPTM` when opted in.

---

## [2.7.1] - 2026-11-24

### Fixed
- **OSS-03 Sanitizer Self-Collision (`T31`, `00_Config.js`, `07_TestHarness_T1_T14.js`):**
  - Fixed `sanitizePortfolioSnapshot()` + `scanForPiiLeaks()` (`00_Config.js`) so synthetic input IDs matching output pseudonyms (`ACCT-TAX-01`, `ACCT-TAX-02`), generic `Partner A/B` / `OWNER-*` labels, and bare 4-digit masked numbers (`0001` colliding with `TX_ANON_0001`) are not pushed as self-colliding `KNOWN_TOKEN` leaks, while dirty non-`ACCT-*` IDs (`CUST-LIVE-99`, `Z12345678`, first names, `ACT-...` UUIDs) continue to be scrubbed and verified (`T31`).
- **Hermetic Google Apps Script Unit-Test Isolation (`00_Config.js`, `03_WashSaleEngine.js`, `07_TestHarness_T1_T14.js`, `09_TestHarness_Ingestion_I1_I5.js`):**
  - Added `__POS_UNIT_TEST_ISOLATION__` around `runAllAcceptanceTests()` (`T1`–`T57`) and `runIngestionAcceptanceTests()` (`I-1`–`I-8`) with per-test exception wrapping so live `LOCAL_HOUSEHOLD_JSON`, `RECONCILED_SALES_BY_TXN_JSON`, `YTD_LTCG_LEDGER_JSON`, and `SpreadsheetApp` `CFG_LIVE_PRICES`/`01_Policy_Config` state cannot bleed into isolated unit-test fixtures (`T20`, `T34`, `T46`, `T47`, `T50`, `T52`, `T55`).

---

## [2.7.0] - 2026-11-24

### Fixed & Hardened (Second-Pass Cross-Model QA Remediation — `M9`, `N1`, `H6`, `H7`, `M6`, `H5`, `M11`, `M12`, `N2`, `N3`, `N4`, `B1`)
- **Wash-Sale Basis-Only Reconciler & Fail-Closed Pricing (`M9`, `H5`, `N4`):**
  - Updated `reconcileLiveWashSaleColumnsAndForfeitures()` (`03_WashSaleEngine.js`) to require real known `shares`, `loss`, and `acquisitionDate` (from `Tab 04` Cols `L:N`, `ScriptProperties`, or `options`), logging `NEEDS_BASIS` to `Tab 08` with zero estimated figures and skipping `Tab 03` Cols `U:W` when basis or Qualified buy shares are missing.
  - Updated `generateSpecIdSaleTicket()` (`03_WashSaleEngine.js`) to resolve live quotes via `resolveTickerPriceStrict()` and return `PRICE_UNAVAILABLE` instead of `marketValue/shares` or `REFERENCE_PRICES || 100` (`N4`).
  - Removed the `03_Holdings_&_Lots` Col `G` fallback from `resolveTickerPriceStrict()` (`00_Config.js`) so live sheet lookups strictly require `CFG_LIVE_PRICES` Col `C` (`GOOGLEFINANCE`, `H5`).
- **Persistent YTD LTCG Accumulator, Unverified Partner Defaults & Wave 8 Date Lock (`H6`, `M6`, `M11`, `M12`):**
  - Added `YTD_REALIZED_LTCG` & `YTD_TAX_YEAR` (`01_Policy_Config`), `recordRealizedLtcgGain()` (`00_Config.js`, invoked by `_upsertTransactionsFromSimpleFin`), and auto tax-year reset inside `computeRemainingLtcgBudget()` (`H6`).
  - Set `CONFIG.PARTNER_VERIFICATION` for `SPTM`, `SPDW+SPEM`, `SPDW`, `SPEM`, `DISV`, and `FNDC` to `false` by default until opted in via `PARTNER_VERIFIED_<TICKER>` (`M6`).
  - Auto-stamps `LAST_PHASE4_TRANCHE_DATE` on Wave 8 completion / SimpleFIN Taxable BUY sync (`08_IngestionEngine.js`, `10_StagedDeploymentEngine.js`) and updated Wave 8 instructions to lock on the final wave's Trade Date (`M11`); aligned `Specifications/1.4.8/wave1_v1_9_0_spine_execution_shield_spec.md` §3 (`FEAT-10`) & Stage 4 Runbook with `DOLLAR_MARKET_SPREAD_GATED` (`M12`).
- **Mutual Fund & Unknown Ticker Guard (`N2`, `N3`), Chronological Cash-Clock BUY Netting (`B1`) & Full Zero-PII Account Suffix Scrub (`H7`, `N1`):**
  - Mapped mutual-fund share-class names (`VTSAX`, `VTIAX`, `FSKAX`, `FZROX`, `FTIHX`, `SWTSX`, etc.) as `SATELLITE_BUY` before ETF patterns (`N2`) and removed the blind post-verb regex in `_extractTickerFromDescription()` so unknown names resolve to `BUY_NEEDS_REVIEW` (`N3`).
  - Added `computeNetPendingCashClocks()` (`08_IngestionEngine.js`) to net chronological Core ETF `BUY` fills against `CASH_SETTLE` / `CASH_CONTRIB` even while `CASH_P4` rests in the account (`B1`).
  - Replaced all 11 real account suffixes across `src/`, tests, and tracked docs with `ACCT-EMERG-01`..`ACCT-TRAD-02`, added `resolveHouseholdAccountRoles()` (`00_Config.js`), archived the live Runbook to gitignored `local/`, fixed `tests/run_headless_ci.js` (`N1` `vm.runInContext('CONFIG.VERSION', sandbox)` + suffix deny-list gate), and added tests `T50`–`T57` (`57/57` Core + `8/8` Ingestion = `65/65`).

---

## [2.6.0] - 2026-11-24

### Added & Hardened (Tier 3 Open-Source Zero-PII Separation, Headless CI & `T48`/`T49` Completion — `H7`)
- **Zero-PII Source Architecture & Private `ScriptProperties` Backup (`H7`, `00_Config.js`, `06_CustomMenu.js`):**
  - Scrubbed all real SimpleFIN `ACT-...` UUIDs, unmasked brokerage account numbers, personal first names, and birth months from `src/00_Config.js`, `src/07_TestHarness_T1_T14.js`, `PROJECT_STATUS.md`, and `Stage4_Live_Trade_Execution_Runbook_v1.4.8.md`.
  - Added `getEffectiveHouseholdConfig()` and `getEffectiveDefaultAccounts()` (`00_Config.js`) plus **`Menu #17` (`Save Live Accounts to Private ScriptProperties`)** (`06_CustomMenu.js`) to back up live `02_Accounts_Master` mappings into private `ScriptProperties` (`LOCAL_HOUSEHOLD_JSON`) without zeroing or disturbing active Google Sheets.
  - Generalized `_normalizeAccountId()` and `_extractAccountAndTickerFromFilename()` (`08_IngestionEngine.js`) so any `PREFIX_TYPE_SUFFIX` CSV filename (`ACCT_TAX_01_Lots_VTI.csv` $\rightarrow$ `ACCT-TAX-01`) normalizes dynamically without hardcoded account strings.
- **Tax Override Fix (`T48`), Zero-PII Test (`T49`) & Open-Source Packaging:**
  - Fixed `resolveHouseholdTaxRates()` (`00_Config.js`) so overriding `projectedMagi` without `projectedTaxableIncome` recomputes `taxableInc = Math.max(0, magi - stdDed - seniorAdd)` (`T48` Single 65+ `\$31,850`).
  - Added `T49` (`_testT49_QaH7ZeroPiiDefaultConfigAndDynamicCsvAccountId`), `LICENSE` (MIT + Financial/Tax/Legal Disclaimer), `.gitignore` (`02_Custodian_Lot_Drops/*.txt`), and `tests/run_headless_ci.js` standalone Node V8 runner + repo-wide Zero-PII regex gate (`49/49` Core + `8/8` Ingestion = `57/57`).

---

## [2.5.1] - 2026-11-24

### Fixed & Hardened (Tier 2 Cross-Model QA Engine, Tax-Lot & Spec Errata Remediation — `M1`, `M3`, `M6`, `M8`, `M9`, `L1–L3`, `L5–L6`, `L8–L9`, `L11–L12`)
- **Tax-Lot Disposal, Partner Verification & Wash-Sale Basis Persistence (`M3`, `M6`, `M8`, `M9`, `L12`):**
  - `generateSpecIdSaleTicket()` (`REBALANCE_LTCG`, `03_WashSaleEngine.js`, `04_RebalanceEngine.js`) now filters strictly to **overweight Taxable equity slots** first and sorts Long-Term lots by **embedded gain per dollar of proceeds `(price - basisPerShare) / price` ascending** (`M3`, Wave 1 Addendum §5 errata `L12`).
  - Added `CONFIG.PARTNER_VERIFICATION` & `isPartnerVerified()` / `hasVerifiedPartnerForSlot()` (`00_Config.js`, `02`, `03`), blocking routing to unverified harvest partners and keeping `DFLV`/`DFSV` locked above `51.1%` until verified partners exist (`M6`).
  - Fixed `evaluateSection246cGate()` (`03_WashSaleEngine.js`) so Short-Term losses (`<= 365d`) apply `combinedOrdDivRate` and modeled `IRC § 852(b)(4)` as ST $\rightarrow$ LT loss recharacterization up to `LTCG_DIST` rather than a blanket 180-day block (`M8`, Wave 1 Addendum §4 errata `L12`).
  - Wired `reconcileLiveWashSaleColumnsAndForfeitures()` into `runSimpleFinSync()` and `runWashSaleScan()` to write `Tab 03` Columns `U:W` (`§ 1091(d)` basis step-up & `§ 1223(3)` tacked date) and log `Rev. Rul. 2008-5` IRA/HSA permanent forfeitures to `Tab 08` (`M9`).
- **Allocation, Tax-Bucket & Statutory Polish (`M1`, `L1–L3`, `L5–L6`, `L8–L9`, `L11`):**
  - `generateAccountConstrainedOrders()` (`02_MonthlyEngine.js`) holds residual cash (`$0` orders) when all eligible slots are at/above target (`M1`) and sizes whole shares strictly against collared `limitPrice` (`L2`).
  - Implemented Tier 5 Hobby Cap cascade with core overflow (`L1`), hardened `normalizeTaxBucket()` (`"Non-Taxable"` / `"Rollover IRA"` / `"Inherited IRA"` / `"Solo 401k Pre-Tax"` $\rightarrow$ `Tax-Deferred` and throws on unknown strings, `L3`), evaluated `VTI` losses across all withdrawal lots (`L5`), used dynamic `filingStatus` deduction in switchover (`L6`), upgraded `I-1` to test live `_upsertTransactionsFromSimpleFin` (`L8`), synchronized doc versions (`L9`), and updated 2026 Single/HOH age-65+ standard deduction add-on to `$2,050` per IRS Rev. Proc. 2025-32 (`L11`). Added `T45`–`T48` (`48/48` Core + `8/8` Ingestion = `56/56`).

---

## [2.5.0] - 2026-11-24

### Fixed & Hardened (Tier 1 Cross-Model QA Safety, Pricing & Ingestion Remediation — `C1`, `H1–H6`, `M2`, `M4`, `M5`, `M7`, `M10–M12`, `L4`, `L7`, `L10`)
- **Wash-Sale & Qualified Universe Hard Blocks (`C1`, `H1`, `H2`, `M11`):**
  - `10_StagedDeploymentEngine.js` now evaluates 30-day `SELL_LOSS` / `SELL_UNRECONCILED` conflicts across **all waves `1–8`** and emits a hard **`CRITICAL BLOCK`** (`0` shares) on Qualified buys (`Rev. Rul. 2008-5`). Aligned Runbook §3 with verified Fidelity 2026 Closed Positions (`AVUV` closed at `+$590.88` gain; `SCHR` `-$191.78` loss deferred to Wave 2 Day 31).
  - `solveQualifiedRebalanceTrades()` (`04_RebalanceEngine.js`) now accepts 61-day transactions (`H1` wash-block on Qualified buys) and restricts Qualified allocations strictly to the IPS Qualified ticker universe (`SCHR`, `SCHP`, `ITOT`, `AVLV`, `AVUV`, plus distinct-index `IXUS`/`DISV` only on genuine Section 4 capacity overflow — never `VXUS`/`AVDV`, `H2`).
  - `evaluateWashSaleAndTlh()` (`03_WashSaleEngine.js`) enforces `LAST_PHASE4_TRANCHE_DATE` Day-31 post-tranche blackout even if `PHASE4_ACTIVE` is toggled `FALSE` early (`M11`).
- **Fail-Closed Pricing, Spread Guard & Dynamic LTCG Cap (`H5`, `H6`, `M2`, `M5`, `M7`, `M12`):**
  - Added `resolveTickerPriceStrict()` (`00_Config.js`, `01_SheetBuilder.js`, `02`, `03`, `04`, `10`): live order sizing fails closed (`0` shares, `PRICE_UNAVAILABLE`) when live quotes are missing—eliminating silent `$50` / stale `REFERENCE_PRICES` fallbacks (`H5`) and prompting `CHECK_SPREAD_MANUALLY` whenever bid/ask quotes are absent (`M2`).
  - Added centralized `loadPolicyParams()` (`M5` preserving `0` and `false`), dynamic year-type + YTD-subtracted `computeRemainingLtcgBudget()` (`H6`), strict `CASH_P4`-only tranche sizing capped at slot gaps (`M7`), and configurable `FIDELITY_WAVE_ORDER_TYPE` (`M12`).
- **End-to-End Ingestion, Timezone & Synthetic Lot Fixes (`H3`, `H4`, `M4`, `M10`, `L10`):**
  - `_classifySimpleFinTransaction()` (`08_IngestionEngine.js`) resolves `SELL_GAIN` vs. `SELL_LOSS` from lot basis (defaulting unknown basis to `SELL_UNRECONCILED` instead of `SELL_LOSS`, `H3`), extracts tickers across all `INDEX_EQUIVALENCE_CLASSES` + custodian fund-name aliases (`H4` -> `SATELLITE_BUY` / `BUY_NEEDS_REVIEW`), parses CSV dates without UTC-to-ET `-1d` shifts (`M4`), keys synthetic lots on canonical `tx_uid` hash so same-day partial/fractional fills never collide (`M10`), and writes `INDEX_EQUIVALENCE_CLASSES` to `Tab 04` Col `G` (`L10`). Added end-to-end tests `T39`–`T44` (`44/44` Core + `8/8` Ingestion = `52/52`).

---

## [2.4.0] - 2026-11-23

### Added & Redesigned (Compact Zero-Scroll `Tab 09` & Prescriptive Email Briefing Engine)
- **Compact 6-Column `09_Staged_Deployment_Plan` Layout (`01_SheetBuilder.js`, `10_StagedDeploymentEngine.js`):**
  - Replaced the 11-column (`~2,100 px`) layout with a **6-column (`1,160 px`) zero-horizontal-scroll card layout** (`Columns A:F`, deleting excess columns `G+`), with conditional status badges (`COMPLETED`, `NEXT DUE`, `READY`) and stacked prescriptive step-by-step custodian checklists.
- **Open-Source Prescriptive HTML Email Briefing & Lifecycle Reminder Engine (`10_StagedDeploymentEngine.js`, `08_IngestionEngine.js`, `06_CustomMenu.js`, `00_Config.js`, `T38`):**
  - Added top-of-menu action **`📧 Email Staged Wave Briefing & Roadmap Now`** plus an automated daily `07:00 AM ET` milestone check (`runDailyStagedDeploymentReminderCheck`, installed via `Menu #10` or 1-click prompt) that sends deduplicated HTML action cards on **`T-7`** (1-week lookahead), **`T-1`** (`SWVXX` mutual-fund liquidation prep), **`T+0`** (Trade Morning tickets), and **`T+1`** (verify automatic `COMPLETED` status, `DRIP = OFF`, and preview next month's scheduled wave).
  - Configured via `WAVE_EMAIL_REMINDERS` (`TRUE`) and `NOTIFICATION_EMAIL` (`AUTO` -> resolves dynamically to the Google Sheet owner's email with zero hardcoded PII, or accepts comma-separated household emails on `01_Policy_Config`; preserved across `Menu #15` safe upgrades).

---

## [2.3.1] - 2026-11-23

### Improved (Post-Wave-1 Live Execution UX Refinements — `Tab 09`)
- **Frictionless Order Ticket Defaults (`10_StagedDeploymentEngine.js`, `06_CustomMenu.js`):**
  - Fidelity fractional accounts (`FID-*`) now default to spread-gated **`BUY — Dollar Market (Day)`** (`Market $ (Spread <= $0.XX)`) for zero-math `100%` cash deployment, retaining 3-decimal fractional `Limit` orders as an explicit fallback.
  - Schwab whole-share `Limit` orders now use a tiered **`+15 bps` / `+20 bps`** marketable collar (`+15 bps` on core index/Treasury ETFs, `+20 bps` on active factor ETFs `AVLV`/`AVUV`/`AVDV`)—eliminating morning gap-up misses while keeping Wave 8 unspent collar reserves strictly below `$250` (`T36` `37/37 PASS`).
- **Live ET Trading Window Banner & Multi-Line Checklist Cards (`10_StagedDeploymentEngine.js`, `01_SheetBuilder.js`):**
  - Added timezone-aware Eastern Time window classification (`LIVE_WINDOW`, `EARLY_OPEN`, `CLOSE_BLACKOUT`, `OFF_HOURS`) to warn operators when tickets are generated outside `10:00 AM – 3:30 PM ET`.
  - Reformatted `Tab 09` Column `K` into wrapped, numbered 3-step instructions (`1. Open`, `2. Enter`, `3. Verify Spread & DRIP`) and added an explicit **`AFTER TODAY'S TRADES (NO MANUAL CHECKOFF NEEDED)`** banner clarifying automatic `T+1` completion via `Menu #6` (`SimpleFIN Sync`).

---

## [2.3.0] - 2026-11-22

### Added (Interactive Staged Deployment Command Center — `Tab 09` & `FEAT-15`)
- **Dedicated `09_Staged_Deployment_Plan` Tab (`01_SheetBuilder.js`, `00_Config.js`):**
  - Added a 10th workbook tab (created/refreshed non-destructively via `Menu #15`) featuring a live 4-card Deployment Progress KPI Ribbon (`Rows 2–4`), the Master 8-Month Staged Deployment Calendar (`Rows 6–16`) with live `SUMIFS` auto-status tracking (`COMPLETED`, `NEXT DUE`, `SCHEDULED`), and a Step-by-Step Execution Ticket Checklist (`Rows 18–38`).
- **1-Click Staged Wave Ticket Engine (`10_StagedDeploymentEngine.js`, `06_CustomMenu.js`):**
  - Added top-of-menu action **`🚀 Generate Staged Wave Order Tickets (Waves 1-8)`**: auto-detects the next unfinished wave from live `03_Holdings_&_Lots` balances when left blank, or simulates intermediate waves on a cloned ledger (`PRO_FORMA_PREVIEW`) when previewing any future wave `1–8`.
  - Sizes Schwab whole-share `Limit` orders strictly against `Limit_Price` (`FLOOR(Alloc / Limit_Price)` + greedy residual top-up) so limit-collar reserves never exceed account cash, sweeps accrued `SWVXX`/`SPAXX` interest across Waves 3–8, emits `T-1` `SWVXX` mutual-fund sell & `$1,000` Emergency floor transfer prep steps, and writes click-by-click Fidelity.com / Schwab.com screen instructions (`T36` & `T37` -> `37/37` Core + `8/8` Ingestion = `45/45 PASS`).

---

## [2.2.2] - 2026-11-22

### Added & Refined (Stage 4 Live Deployment Alignment)
- **Phase 4 Primary Core Ticker Routing (`02_MonthlyEngine.js`, `03_WashSaleEngine.js`, `T35`):**
  - While `PHASE4_ACTIVE = TRUE` (IPS Sec 12 Harvest Blackout), `determineTaxableExecutionTicker()` and `computeDividendDeploymentPlan()` now route Phase 4 tranches and settled dividends directly into primary Core tickers (`VTI`, `VXUS`, `AVDV`) rather than splitting into harvest partners (`SCHB`, `IXUS`, `DISV`) over tiny unharvestable fractional underwater lots—while still strictly enforcing Case A 30-day actual loss-sale locks and automatically restoring `-5.0%` partner diversion once `PHASE4_ACTIVE = FALSE` (`35/35` Core + `8/8` Ingestion = `43/43 PASS`).

---

## [2.2.1] - 2026-11-22

### Fixed & Hardened (Final Pre-Deployment QA Audit `QA-06` – `QA-11`)
- **`QA-06` Multi-Account Balance-Feasible Qualified Solver (`04_RebalanceEngine.js`, `01_SheetBuilder.js`):**
  - `solveQualifiedRebalanceTrades()` now credits Taxable's undeployed Phase 4 cash-in-transit against Taxable Section 8 gaps (preventing erroneous `VXUS`/`AVDV` purchases inside Roth during Phase 4) and allocates `SELL`/`BUY` orders across **each individual Qualified account within its exact cash/position balance**, honoring whole-share `FLOOR` + greedy residual top-up on Schwab IRAs vs. fractional sizing on Fidelity 401(k)/HSA accounts and live `CFG_LIVE_PRICES`. Expanded Tab `05` Section 6 output grid to `16` rows (`A51:I66`).
- **`QA-07` Live Lot Date & Holding-Period Fidelity (`02_MonthlyEngine.js`):**
  - `_getLiveHoldings()` now extracts `Acquisition_Date` (`Col K`), `Days_Held` (`Col L`), and `Holding_Period_Class` (`Col M`) from `03_Holdings_&_Lots` so live `SpecID` tickets (`FEAT-01`) and `IRC § 246(c)` / `§ 852(b)(4)` gates (`FEAT-09`) evaluate exact lot dates and Short-Term vs. Long-Term status.
- **`QA-08` Taxable Cash-Clock Scoping & `ROLLOVER_XFER` Guard (`01_SheetBuilder.js`, `04_RebalanceEngine.js`, `08_IngestionEngine.js`):**
  - Scoped Dashboard `E2:F4` (`Pending Taxable Cash Clocks`), Row `27` (`P1 QUAL | P4 TAX`, `5D CONTRIB`, `30D DIV`), and `Tab 05` Step 1 strictly to `Taxable` cash queues, and updated `_classifySimpleFinTransaction()` to tag internal IRA rollovers (`> $10k` into `TIRA`/`RIRA` or explicit `ROLLOVER`/`TRUSTEE`/`JOURNAL`/`TOA`) as `ROLLOVER_XFER` (`CASH_P4`) rather than 5-day monthly contributions.
- **`QA-09` – `QA-11` Documentation, FI Target & Repository Hygiene (`docs/02_Operator_Playbook_&_SOPs.md`, `01_SheetBuilder.js`, `05_SpecializedPlanners.js`, `.gitignore`, `CHANGELOG.md`):**
  - Synchronized `Tab 07` cell coordinates in `02_Operator_Playbook_&_SOPs.md`, aligned Dashboard FI `% Funded` (`G25:J26` & Chart 10) to exact IPS Sec 1 targets (`$3.566M` / `$4.326M` / `$4.651M` / `$5.000M` / `$5.736M`), wired live `0%` LTCG lot tickets into `Tab 07` Row `41`, aligned `PERF-04`/`PERF-05` with contribution-adjusted 20-year trajectories, added `.gitignore`, and added regression tests **`T33` & `T34`** (`34/34` Core + `8/8` Ingestion = `42/42 PASS`).

---

## [2.2.0] - 2026-11-22

### Added
- **Retail Wealth Cockpit (`V1`–`V6`) & 10-Chart Dashboard Gallery (`01_SheetBuilder.js`):**
  - Added Rows `24–27` above-the-fold Retail Cockpit (`All-In Liquid Net Worth`, `Forward 12m Passive Income $/yr & $/mo`, `Taxable Basis vs. Net Unrealized G/L & FI % Funded`, and `Action-Clock Readiness Strip`) while keeping Rows `1–23` coordinates 100% invariant, plus Charts `7–10` (All-In Net Worth Donut, Custodian × Spousal Ownership Stacked Bar, Taxable Basis vs. Gain/Loss, and FI `% Funded` Progress Bars).
- **`OSS-03` Zero-Leakage PII Sanitizer & 3 Golden Fixtures (`00_Config.js`, `06_CustomMenu.js`, `fixtures/`):**
  - Added `sanitizePortfolioSnapshot()` (homomorphic `RATIO_PRESERVING` & `CLIFF_PRESERVING` modes), `scanForPiiLeaks()`, `Menu #16` (`Export Sanitized Debug Bundle`), `resolveActiveAccountsConfig()` (`LOCAL_HOUSEHOLD_JSON` hook), `config_templates/household.config.example.json`, and 3 CI golden fixtures (`T31` & `T32`).
- **Pre-Production Hardening (`QA-01` – `QA-04`) & 4-Document Dual-Lens Suite (`README.md`, `docs/01..03`):**
  - Preserved dynamic `I2:J4` status banner formula in `verifyTaxableShareTotals()`, upgraded `GOOGLEFINANCE` price fallbacks to `CFG_LIVE_PRICES` Col 4 (`$0`-flicker prevention), added `LockService` concurrency mutexes to `runSimpleFinSync()` and `processCustodianLotDrops()`, and authored `README.md` + `docs/01`–`03`.

---

## [2.1.0] - 2026-11-22

### Added
- **Wave 3 (Final Active Roadmap Wave): Pre-65 ACA `400% FPL` Cliff Guardrail, Joint `0% LTCG` / Roth Harvester & Consulting ↔ W-2 Switchover Planner:**
  - **`FEAT-11` (`05_SpecializedPlanners.js`, `01_SheetBuilder.js`):** Added `evaluateAcaCliffGuardrail()` modeling the restored 2026+ `400% FPL` hard subsidy cliff (`$84,600` 2-person CONUS) and uncapped Form 8962 APTC repayment liability, plus pre-tax Solo/W-2 401(k) & HSA (Bronze/Catastrophic) deduction rescue calculation.
  - **`FEAT-02` + `DEC-05` (`05_SpecializedPlanners.js`, `01_SheetBuilder.js`):** Added `evaluateZeroPctLtcgAndRothOptimizer()` co-optimizing `0%` federal LTCG harvesting, partial Roth conversions, Pre-65 ACA `400% FPL` cliff, and Age-63+ Medicare IRMAA Tier 1 cliff, ranking Long-Term Taxable lots by highest embedded gain ratio (`SELL & IMMEDIATELY REPURCHASE`).
  - **`FEAT-14` (`05_SpecializedPlanners.js`, `01_SheetBuilder.js`):** Added `evaluateEmploymentSwitchoverPlan()` tracking shared per-owner IRC § 402(g) employee elective deferrals (`$24.5k` / `$32.5k` age 50+ / `$35.75k` ages 60–63 super catch-up) across Solo + W-2 401(k)s, separate IRC § 415(c) Solo profit-sharing (`20%` QBI), hybrid Consulting QBI + W-2 bracket deferral election, and `DORMANT_REBALANCE_ONLY` reservoir mode.
  - **Live Tab `07` Calculators (`01_SheetBuilder.js`):** Added Section 4 (`FEAT-02` & `FEAT-11`) and Section 5 (`FEAT-14`) as live-formula interactive planners on `07_Liquidity_&_Tax_Planners`.
  - **Expanded Acceptance Suite (`07_TestHarness_T1_T14.js`):** Added function-level tests **`T26` through `T30`** (`30/30` total acceptance scenarios).

---

## [2.0.0] - 2026-11-22

### Added
- **Wave 2: Universal Look-Through X-Ray, Tax-Equivalent Cross-Account Solver, `TWR`/`XIRR` Attribution, § 1091(d) Wash-Sale Basis & Split/UID Normalizer:**
  - **`FEAT-07` + `DEC-06` (`00_Config.js`, `04_RebalanceEngine.js`):** Added `SECURITY_METADATA` look-through vector table (asset class, US/Dev/EM geography, Large/Mid/Small cap, Fama-French 5-factor loadings, FI duration & TIPS %, yield/FTC/Treasury-%), `SHADOW_BENCHMARK`, and `computePortfolioLookThroughXRay()` (decomposing multi-asset ETFs like `AOA` and restricted W-2 plan proxies like `FXAIX` seamlessly).
  - **`FEAT-06` (`00_Config.js`, `04_RebalanceEngine.js`, `01_SheetBuilder.js`):** Added `computeTaxEquivalentValuation()` (`NOMINAL | TAX_EQUIVALENT | DUAL_REPORTING`), `scoreAssetLocationTaxDrag()` (net of 31 U.S.C. § 3124 US Treasury state exemption & IRC § 901 FTC), and **`solveQualifiedRebalanceTrades()`** (zero-tax cross-account Qualified trade solver populating Section 6 of Tab `05`, offsetting restricted W-2 401(k) tilts and triggering bounded Taxable LTCG sales only if Qualified bounds are 100% exhausted).
  - **`FEAT-05` (`05_SpecializedPlanners.js`, `01_SheetBuilder.js`):** Added `computeXirr()` and `computePerformanceAttribution()` (chained Modified-Dietz sub-period `TWR` stripping external Phase 4 cash flows vs. `SHADOW_BENCHMARK` + CPI-deflated `XIRR` vs. Sec 1 real return hurdles, surfaced on `08_Governance_&_Decision_Log` `Cols I18:N23`).
  - **`FEAT-04` + `DEC-04` (`03_WashSaleEngine.js`, `01_SheetBuilder.js`, `08_IngestionEngine.js`):** Added `computeWashSaleBasisAdjustment()` implementing Treas. Reg. § 1.1091-1(c)–(d) chronological share-by-share matching across `[Trade_Date - 30c, Trade_Date + 30c]` and non-destructively added Columns `U:W` (`Unadjusted_Cost_Basis`, `Wash_Sale_Basis_Adj_1091d`, `Tacked_Acquisition_Date_1223`) on `03_Holdings_&_Lots`.
  - **`OSS-02a` (`08_IngestionEngine.js`):** Added `computeCanonicalTxUid()` (`SHA-256` with `rowOrdinalWithinDay` for partial fills) and `applyEtfSplitAdjustment()` (invariant-basis ETF split lot adjuster with zero wash-sale `BUY` triggers).
  - **Expanded Acceptance Suite (`07_TestHarness_T1_T14.js`):** Added function-level tests **`T21` through `T25`** (`25/25` total acceptance scenarios).

---

## [1.9.0] - 2026-11-22

### Added
- **Wave 1: Decoupled Spine, Microstructure Router, Equivalence-Class Firewall, IRC § 246(c) Gate & `SpecID` Ticket Generator:**
  - **`OSS-01` + `DEC-01, 03, 05` (`00_Config.js`, `05_SpecializedPlanners.js`):** Added `STATUTORY_TAX_PACKS['2026']`, `HOUSEHOLD_CONFIG`, `CUSTODIAN_PROFILES` (`PRE_TRADE_TICKET` vs. `POST_TRADE_BEFORE_T1_SETTLEMENT`), `resolveHouseholdTaxRates()` (dynamic Federal + conditional `3.8%` NIIT + 50-state tax resolver), and `validateHouseholdAndTaxConfig()`.
  - **`OSS-04` (`00_Config.js`, `08_IngestionEngine.js`):** Added fixed-point `toCents`/`fromCents`/`toMicroShares` helpers, `computeAuditSha256()`, headless zero-I/O `evaluatePortfolioOsPure()` with explicit `asOfDate` clock, and `SHA-256` state digest logging in `08_Governance_&_Decision_Log`.
  - **`FEAT-10` (`00_Config.js`, `02_MonthlyEngine.js`, `01_SheetBuilder.js`):** Added **Greedy Whole-Share Residual Sweep** across underweight tickers for non-fractional accounts, `MICROSTRUCTURE_PROFILES` (`5–10 bps` marketable limit collars + `10:00–11:30 ET` London/EU overlap window), and IPS Sec 14 `>10 bps` `HALT_CHECK_SPREAD` detection.
  - **`FEAT-08` & `FEAT-09` (`00_Config.js`, `03_WashSaleEngine.js`, `01_SheetBuilder.js`):** Added `INDEX_EQUIVALENCE_CLASSES` graph (catching transitive `IXUS <-> ACWX` and `VXUS <-> VEU` overlaps), ordered $N$-tier `partnersRing[]` (`WAIT_UNTIL_DAY_31` when all tiers locked), and **IRC § 246(c) Qualified Dividend (61-of-121-day) & § 852(b)(4) (180-day) Net-Alpha Hold Gate**.
  - **`FEAT-01` (`03_WashSaleEngine.js`, `05_SpecializedPlanners.js`, `01_SheetBuilder.js`):** Added `generateSpecIdSaleTicket()` producing copy-pasteable Custodian `SpecID` trade tickets across `TLH`, `WITHDRAWAL`, and `REBALANCE_LTCG` modes on Tabs `06` and `07`.
  - **Expanded Acceptance Suite (`07_TestHarness_T1_T14.js`):** Added function-level tests **`T15` through `T20`** (`20/20` total acceptance scenarios).

---

## [1.8.0] - 2026-11-22

### Added
- **Function-Level Integration Acceptance Suite (`07_TestHarness_T1_T14.js`, Milestone 3):**
  - Upgraded `T1`–`T14` from inline arithmetic assertions to true function-level integration tests calling `runMonthlyContributionEngine`, `computeFiveTierSurplusCascade`, `computeSection8Targets`, `determineTaxableExecutionTicker`, `evaluateWashSaleAndTlh`, `computeDividendDeploymentPlan`, `evaluateQuarterlyRebalance`, `calculateSyntheticWithdrawal`, `evaluateSec199AQbiStrategy`, and `projectTaxableCapacityHorizon` against isolated mock portfolios (never mutating live sheets).
  - Verified **14/14 PASS** (`T1`–`T14`) + **8/8 PASS** (`I-1`–`I-8` ingestion suite).
  - **Base Build Complete:** All 3 base-build milestones (`v1.6.0` Layer 2 Engines & Live Tabs, `v1.7.0` Dynamic Dashboard KPIs & 6 Charts, `v1.8.0` Function-Level `T1`–`T14` Suite) are complete and verified.

---

## [1.7.0] - 2026-11-22

### Added
- **Executive Dashboard Live KPIs & All 6 Native Charts (Milestone 2, `01_SheetBuilder.js`):**
  - **Dynamic KPI Ribbon (`00_Executive_Dashboard`):** Wired `A2:B4` High-Water Drawdown % against `MAX('08_Governance_&_Decision_Log'!E4:E, F18)`, wired `G2:H4` live Blended Expense Ratio (`$ / yr` + Target `0.088%`) & Location Alpha (`+11 bps`), and wired `I2:J4` live Phase 0 Gate / Emergency Reserve / Allocation Freeze banner.
  - **Pre-59.5 Survival Ratio & Governance Summary Strip (`A23:J23`):** Live Crisis Runway (`$` + `Yrs`), Pre-59.5 Survival Ratio (`%` of Investable), and `COUNTIF` Governance Scorecard (`X/13 PASS`).
  - **All 6 Native Google Sheets Charts (`_buildDashboardCharts`, IPS Spec Sec 3.2):** Added clean Chart Helper Tables (`L1:P42`) and idempotent `EmbeddedChartBuilder` charts: (1) Nominal vs. Tax-Adjusted Asset Allocation, (2) Combined-Slot Relative Drift vs. `±20%` Corridor, (3) Account Location & Sub-Account Hierarchy, (4) Taxable Capacity vs. `51.1%` Limit & `65%` Floor, (5) Equity X-Ray (Factor Sub-Caps & Intl vs. `37%` ACWI IMI), and (6) Portfolio Value vs. `$5.0M` Operational Target Trajectory.
  - Updated `upgradeEngineAndGovernanceTabs()` (`Menu #15`) to rebuild `00_Executive_Dashboard` KPIs & 6 Charts non-destructively alongside Tabs `01`, `05`, `06`, `07`, and `08`.

---

## [1.6.0] - 2026-11-22

### Added
- **Complete Layer 2 Rule Engines & Live Calculators (Milestone 1):**
  - **`01_Policy_Config` (`01_SheetBuilder.js`, `00_Config.js`):** Registered Named Ranges (`CFG_PARAMS`, `CFG_STRATEGY_MATRIX`, `CFG_PLAN_PROXIES`, `CFG_LIVE_PRICES`) and added Table 1D (`GOOGLEFINANCE` live reference price feed across all 21 IPS policy, partner, twin, and stand-in tickers).
  - **`05_Rebalance_&_Contribution_Engine` (`01_SheetBuilder.js`, `02_MonthlyEngine.js`, `04_RebalanceEngine.js`):**
    - Enforced Phase 0 Hard Gate (`T1`) in `runMonthlyContributionEngine()`, added `computeFiveTierSurplusCascade()` (`T12` live Section 1B waterfall), added `computeSection8Targets()` bidirectional Location & Overflow Cascade (`Taxable` 51.1% + `Traditional <-> Roth/HSA` spillover), added 30-day post-harvest split-slot routing (`T4`) & `<= -5%` underwater partner routing (`T6`) with `75% SPDW / 25% SPEM` expansion, live `GOOGLEFINANCE` price lookup, and persistent per-account whole-share cash residual carry-forward (`T9`).
    - Added Section 3 (Live Section 8 Location Cascade table), Section 4 (Phase 4 Tranche & Pro-Forma Qualified `±5%` Sub-Band Calculator, `T3`), and Section 5 (5-Step Prescriptive Quarterly Rebalancing Waterfall).
  - **`06_TLH_&_Dividend_Router` (`03_WashSaleEngine.js`):** Added Phase 4 Harvest Blackout gate (`PHASE4_ACTIVE`), Primary Partner double-dip daisy-chain harvesting (`T5`), Qualified `FNDC` clearance check, and Section 2: **30-Calendar-Day Taxable Distribution (`CASH_SETTLE`) Router**.
  - **`07_Liquidity_&_Tax_Planners` (`01_SheetBuilder.js`, `05_SpecializedPlanners.js`):** Replaced static text with 100% live-formula calculators for (1) Sec 4 Synthetic Pre-59.5 Withdrawal Swap + Tax Gross-Up + Highest-Basis Lot Picker (`T7`), (2) Dec 31 Sec 199A QBI Corridor Optimizer (`T8`), and (3) Sec 1 4-Tier Required Real Return Solver (`solveRequiredRealReturn`) & Sec 8 `51.1%` Capacity / Downsize Horizon Projector (`T10`).
  - **`08_Governance_&_Decision_Log` (`01_SheetBuilder.js`):** Added side-by-side Live Compliance & Anti-Tinkering Scorecard (`GOV-01` through `GOV-13` in Columns `I:N`, preserving append-only Decision Log in Columns `A:G`) with live YTD Taxable Contribution computation in `appendMonthlyGovernanceSnapshot()`.
  - **Safe Non-Destructive Layout Upgrader (`upgradeEngineAndGovernanceTabs`, Menu #15):** Upgrades Tabs `00`, `01`, `05`, `06`, `07`, and `08` Scorecard without clearing `02_Accounts_Master`, `03_Holdings_&_Lots`, `04_Transactions_61d`, or `08` log entries.

### Fixed
- **Overnight `06:00 ET` Time-Trigger Bug (`08_IngestionEngine.js`):** Guarded `runSimpleFinSync(mockPayload)` with `Array.isArray(mockPayload && mockPayload.accounts)` so Google Apps Script's time-driven trigger event object `e` no longer short-circuits automated daily syncs.
- **Dashboard `ITOT` KPI Formula (`01_SheetBuilder.js`, `04_RebalanceEngine.js`):** Updated `C2:D4` to sum `D8+E8` (Combined Qualified `ITOT` across Traditional + Roth/HSA).

---

## [1.5.3] - 2026-11-21

### Added
- **2-Layer Periodic `SpecID` / Cost-Basis Disposal Verification (`00_Config.js`, `03_WashSaleEngine.js`, `04_RebalanceEngine.js`, `06_CustomMenu.js`, `08_IngestionEngine.js`):**
  - **Layer A (90-Day Attestation & TLH Hard-Block):** Added `LAST_SPECID_AUDIT_DATE` (`SPECID_AUDIT_CADENCE_DAYS = 90`), `getSpecIdAuditStatus()`, `confirmSpecIdAudit()`, and menu item **`14. Confirm Custodian SpecID & Phase 0 Settings`**. Surfaces an Amber Dashboard banner and **hard-blocks** automated TLH recommendations in `runWashSaleScan()` whenever `> 90` days elapse without confirmation or any Taxable `SpecID_Active` flag is `FALSE`.
  - **Layer B (Post-Sale CSV FIFO Anomaly Detector):** Added `detectFifoDisposalAnomaly()` inside `reconcileCustodianCsvLots()` to warn immediately and log `FIFO_ANOMALY_WARNING` to `08_Governance_&_Decision_Log` if a dropped CSV shows oldest lower-basis lots consumed ahead of newer higher-basis lots.
  - Set `specIdActive: true` on `ACCT-TAX-01` and `ACCT-TAX-02` following verified custodian switch off `FIFO`.
- **Ingestion Test `I-8` (`09_TestHarness_Ingestion_I1_I5.js`):** Added automated verification for Emergency Reserve ETF sync (`IBDR`/`IBDS`), 90-day `SpecID` hard-block clock, and post-sale FIFO vs. HIFO disposal detection (`I-1` to `I-8`).

### Fixed
- **Emergency Reserve ETF Sync (`08_IngestionEngine.js`):** Extended `_syncQualifiedHoldings()` to `Emergency_Reserve` accounts (`ACCT-EMERG-02`) so non-cash Treasury/iBonds ETFs (`IBDR`, `IBDS`) sync as `SIMPLEFIN_AGG` rows under `Emergency_Reserve` / `EXCLUDED_CASH` (with SimpleFIN implied unit price fallback) alongside `CASH_EMERG` (`SWVXX` + cash), restoring the full `~$150k+` Emergency Reserve total on Dashboard Row 20.

---

## [1.5.2] - 2026-11-21

### Added
- **Zero-Maintenance Satellite Sleeve Isolation (`00_Config.js`, `01_SheetBuilder.js`, `02_MonthlyEngine.js`, `08_IngestionEngine.js`):**
  - Added `isCorePolicyTicker(ticker)` Policy-Universe Allowlist (auto-excludes non-policy/Satellite tickers and options with zero manual exclude list).
  - Added Option 1 **`Excluded_Satellite`** aggregate rollup (`SATELLITE_SLEEVE`, `EXCLUDED_SATELLITE`) in `03_Holdings_&_Lots` and Row 21 (`Excluded: Satellite Sleeve`) on `00_Executive_Dashboard`, excluded from `Total Investable Assets`, 51.1% ceiling, rebalancing, and `SHARE_MISMATCH_ALERT`.
  - Documented Satellite Sleeve rules, allowlist isolation, and wash-sale boundaries across `README_Workbook_Setup.md`, `antigravity_ingestion_lot_engine_spec_addendum.md`, and `ips_v1_4_8_portfolio_os_technical_specification.md`.
- **Live Pending Cash KPI Card (`01_SheetBuilder.js`):** Wired `E2:F4` (`PENDING CASH QUEUES`) on `00_Executive_Dashboard` to live `SUMIFS` formulas across `CASH_CONTRIB` and `CASH_SETTLE`.
- **Chase Savings ID (`00_Config.js`):** Recorded verified SimpleFIN `ACT-<REDACTED>` mapping for `ACCT-EMERG-01`.
- **Ingestion Test `I-7` (`09_TestHarness_Ingestion_I1_I5.js`):** Added automated verification for Satellite allowlist, CSV filter, and sale/dividend classifier disambiguation (`I-1` to `I-7`).

### Fixed
- **Qualified Transition Cash Visibility (`08_IngestionEngine.js`, `01_SheetBuilder.js`):**
  - `_syncFourBucketCash()` now writes `CASH_P4` rows for Qualified accounts whenever `remainingCash > 0` (capturing Stage 2 transition cash across IRAs, Solo 401(k)s, and HSA).
  - Dashboard Row 13 (`Undeployed Core Cash`) sums `CASH_P4 + CASH_CONTRIB + CASH_SETTLE` across Taxable, Traditional, and Roth+HSA.
- **MMF Cleanup (`08_IngestionEngine.js`):** `_syncQualifiedHoldings()` and `_isCashEquivalentTicker()` now remove stale/duplicate `*_AGG` MMF rows (`SWVXX`, `FDRXX`, etc.) since four-bucket cash tracking handles cash balances.
- **ETF Sale vs. Dividend/Deposit Classifier Guard (`08_IngestionEngine.js`):** `_classifySimpleFinTransaction()` now checks explicit trade mechanics (`SOLD`/`SELL`/`SALE`/`SHARES`/`@`) before dividend keywords (preventing ETFs with `DIVIDEND` in their names from hitting `DIV_CASH`), while preserving true ETF dividends (`CASH DIVIDEND ...`) and reclassifying 45-day transactions in place during SimpleFIN sync.
- **Sample Transaction Account ID (`01_SheetBuilder.js`):** Replaced legacy `SCHW_TAX_JT` in sample transactions with `ACCT-TAX-02`.

---

## [1.5.1] - 2026-11-21

### Added
- **SimpleFIN Account Discovery & Chase Auto-Mapping (`08_IngestionEngine.js`, `06_CustomMenu.js`):**
  - Added `listSimpleFinAccounts()` and menu item **`13. Discover / List SimpleFIN Account IDs`** displaying a copy-ready modal table of all SimpleFIN `ACT-...` IDs and `02_Accounts_Master` match status.
  - Added custodian + last-4 / unique-custodian auto-discovery fallback in `_resolveAccountMeta()` (automatically discovers `ACCT-EMERG-01` Chase Savings and backfills `02_Accounts_Master` Column `O`).
  - Added `I-6` regression test in `09_TestHarness_Ingestion_I1_I5.js`.
- **Ongoing Administration & Maintenance Docs (`README_Workbook_Setup.md`):** Documented SimpleFIN Account ID discovery, `Col O` + `00_Config.js` registration, token rotation, and `SHARE_MISMATCH_ALERT` resolution.

### Fixed
- **Qualified Holdings Scoped Replace (`08_IngestionEngine.js`):** Updated `_syncQualifiedHoldings()` to delete stale seeded or liquidated non-cash security rows no longer present in SimpleFIN while preserving `CASH_*` rows.
- **Monthly Order Prompt Default (`06_CustomMenu.js`):** Updated `menuGenerateMonthlyOrders()` default `Account_ID` from legacy `SCHW_TAX_JT` to `ACCT-TAX-02`.
- **Processed CSV Archive Hygiene:** Moved the 3 processed Fidelity lot CSVs from `03_Monthly_Snapshots_&_Tax_Logs/` into `03_Monthly_Snapshots_&_Tax_Logs/Processed_CSVs/`.

---

## [1.5.0] - 2026-11-17

### Added
- **Dual-Path Data Ingestion & Tax-Lot Engine (`08_IngestionEngine.js`):**
  - **Path A (SimpleFIN Bridge Sync):** Daily `06:00 ET` + manual sync polling `/accounts` (45-day lookback), idempotent transaction upsert into `04_Transactions_61d`, automatic `SYNTHETIC_TX` lot creation on taxable `BUY`s (with description + `holdings[]` delta fallback), qualified aggregate sync (`SIMPLEFIN_AGG`), and four-bucket cash segregation (`CASH_EMERG`, `CASH_SETTLE`, `CASH_CONTRIB`, `CASH_P4`).
  - **Path B (Google Drive CSV Watchdog):** 15-minute + manual processor (`processCustodianLotDrops()`) for Schwab and Fidelity Lot Details CSVs (supporting real Fidelity Basket Lot CSVs with filename-based `Account_ID`/`Ticker` extraction), scoped `(Account_ID, Ticker)` lot replacement, and automatic archiving (`_IMPORTED_YYYYMMDD_HHMM.csv`).
  - **Share-Count Integrity & TLH Guard:** `verifyTaxableShareTotals()` flags `SHARE_MISMATCH_ALERT`, surfaces an Amber alert banner on `00_Executive_Dashboard`, and blocks automated TLH execution on mismatched tickers in `03_WashSaleEngine.js`.
  - **Governance Snapshot & Triggers:** Added `appendMonthlyGovernanceSnapshot()` and `installIngestionTriggers()`.
- **Schema Extensions (`01_SheetBuilder.js`):**
  - Added `SimpleFIN_Account_ID` at Column `O` of `02_Accounts_Master`.
  - Added provenance columns `Lot_Source` (`R`), `Reconciliation_Status` (`S`), and `Last_Updated_UTC` (`T`) to `03_Holdings_&_Lots`.
- **Ingestion Acceptance Tests (`09_TestHarness_Ingestion_I1_I5.js`):** Added automated verification suite `I-1` through `I-5`.
- **Custom Menu (`06_CustomMenu.js`):** Merged 6 new menu actions (items 6–12) into `Portfolio OS`.

### Changed
- **Bundle Rebuild:** Regenerated `Portfolio_OS_AppsScript_Bundle.js` (122,273 bytes).

---

## [1.4.0] - 2026-11-16

### Added
- **Dynamic SUMIFS Casting Matrix:** All 7 strategy slots (EQ_US_CORE through FI_TIPS) in the Tab 00 Casting Matrix now pull live values from Tab 03_Holdings_&_Lots via `SUMIFS` by `Assigned_Slot_ID` × `Tax_Bucket`.
- **Live KPI Ribbon Formulas:** Total Investable Assets (A2:B4) and Taxable Capacity & Deposit Headroom (C2:D4) cards now use dynamic `setFormula()` referencing row 18 portfolio totals and the closed-form headroom equation.
- **Emergency Cash Dynamic Row:** Row 20 now uses `SUMIFS` for `Emergency_Reserve` bucket with deficit alert logic.
- **Schwab Positions Raw Export:** Staged `Schwab_Positions_Raw_20261116.txt` for audit trail (6 accounts, $745,448.26 total).

### Changed
- **Actual % Denominator Fix:** Changed from `$F$17` (Total Fixed Income) to `$F$18` (Investable Portfolio) across all Casting Matrix percentage formulas.
- **Div-by-Zero Guards:** Added `IF($F$18>0, ...)` guards on all percentage calculations to prevent `#DIV/0!` on empty workbooks.
- **Rebalance Engine Preserves Formulas:** `_updateDashboardCastingMatrix` in `04_RebalanceEngine.js` now checks for existing formula before re-setting, preventing formula overwrites.
- **Bucket Asset Mix Row:** Dynamic combined qualified equity percentage formula.
- **Bundle Rebuild:** Regenerated `Portfolio_OS_AppsScript_Bundle.js` (79,502 bytes).

---

## [1.3.1] - 2026-11-15

### Added
- **Household Prevailing Accounts Registry:** Populated all 11 real household accounts across Schwab, Fidelity, and Chase with exact account numbers, owners, ages, and fractional capabilities.
- **Tax Bucket Normalizer (`normalizeTaxBucket`):** Standardized tax bucket taxonomy to `Taxable`, `Tax-Deferred`, `Tax-Free`, and `Emergency_Reserve`. Implemented resilient normalization in `00_Config.js` supporting backward compatibility with `Traditional`, `Roth`, and `HSA`.
- **Fidelity Continuous DCA Routing:** Configured `ACCT-TAX-02` as default monthly contribution target with fractional ETF execution enabled for Fidelity Basket Portfolios.

### Changed
- **Disposal Method Guidance:** Identified FIFO default on `ACCT-TAX-02` and `ACCT-TAX-01`; documented required shift to `Tax sensitive` / `High-cost` for Specific Identification compliance.
- **Bundle Rebuild:** Generated updated `Portfolio_OS_AppsScript_Bundle.js`.

---

## [1.3.0] - 2026-11-13

### Added
- **IPS v1.4.8 Policy Synchronization:** Fully synchronized targets to 63% Core / 37% Factor equity allocation ($421.4k VTI+ITOT, $166.4k AVLV, $133.1k AVUV, $277.3k VXUS, $110.9k AVDV, $332.5k SCHR, $142.5k SCHP).
- **Taxable Capacity & Headroom:** Updated capacity limit to 51.1% ($56,003 closed-form headroom before $27,280 ITOT residual in pre-tax is eliminated).
- **Acceptance Tests T13 & T14:** Added tests for declining ITOT residual against 5% sleeve minimum and Section 14 Allocation Freeze & Two-Step limit lock.

---

## [1.1.1] - 2026-11-08

### Added
- **Account Number Column (`Account_Number`):** Added to Tab `02_Accounts_Master` at Column D (immediately right of `Custodian`). Shifted subsequent columns (`Owner` -> Col E, `Owner_Current_Age` -> Col F, `Tax_Bucket` -> Col G, etc.).
- **Order Reset Function (`clearMonthlyOrders`):** Added a dedicated function and menu button (`Portfolio OS -> 3. Clear Monthly Order Ticket List`) to clear test/sample orders on Tab `05_Rebalance_&_Contribution_Engine` and reset input surplus to `$0.00`.
- **Project Tracking Infrastructure:** Created `PROJECT_STATUS.md` and `CHANGELOG.md` in the repository root for persistent session hand-offs and change history.

### Changed
- **Phase 0 Gate Formula:** Updated in `01_SheetBuilder.js` to `=IF(AND(H{row}:L{row}), "CLEARED", "GATE LOCKED")` to align with the new column layout.
- **Account Parsing Index:** Updated `_getRegisteredAccounts()` in `02_MonthlyEngine.js` to read `Tax_Bucket` from Column G (index 6) and `Fractional_ETF_Supported` from Column M (index 12).
- **Bundle Regeneration:** Rebuilt `Portfolio_OS_AppsScript_Bundle.js` incorporating all v1.1.1 updates.

---

## [1.1.0] - 2026-11-08

### Added
- **Initial Release:** Complete implementation of Portfolio Operating System conforming to IPS v1.4.6 (Doc Version 1.1).
- **Automated Sheet Builder (`01_SheetBuilder.js`):** 1-Click setup of all 9 workbook tabs with institutional color themes, header formatting, and baseline initial allocations ($1,250,000 portfolio).
- **Monthly Contribution Engine (`02_MonthlyEngine.js`):** 5-tier surplus funding cascade, gap-proportional allocation, underwater lot routing ($\le -5\%$), Schwab whole-share `FLOOR` rounding with residual cash carry-forward, and 5-business-day deployment deadline tracker.
- **61-Day Wash-Sale State Machine (`03_WashSaleEngine.js`):** Cross-account spousal transaction radar, daisy-chain partner routing, and Rev. Rul. 2008-5 permanent loss disallowance block.
- **Rebalancing Engine (`04_RebalanceEngine.js`):** 70/30 asset class and $\pm 20\%$ slot drift checks, and 54.6% taxable capacity ceiling regime switch unlocking `DFLV` and `DFSV`.
- **Specialized Planners (`05_SpecializedPlanners.js`):** Section 4 synthetic pre-59.5 withdrawal swap calculator, Section 199A QBI/Roth conversion optimizer, and taxable capacity horizon projector.
- **Custom UI Menu (`06_CustomMenu.js`):** Integrated "Portfolio OS" menu in Google Sheets.
- **Acceptance Test Suite (`07_TestHarness_T1_T12.js`):** Automated verification harness for scenarios T1 through T12. Verified 12/12 PASS in live Google Sheets.

