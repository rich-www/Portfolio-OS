# Contributing to Portfolio Operating System

Thank you for contributing to **Portfolio OS** (`IPS v1.4.8` | Schema `v3`). Because this project powers real household tax and capital-allocation decisions, every contribution must preserve **determinism**, **modular separation**, and **strict Zero-PII privacy**.

---

## 1. Architecture Rules

1. **Pure Core vs. Platform Adapters (`ENH-D1`):**
   - Domain engines in `src/00_Config.js`, `02_MonthlyEngine.js`, `03_WashSaleEngine.js`, `04_RebalanceEngine.js`, `05_SpecializedPlanners.js`, `10_StagedDeploymentEngine.js`, `11_SchemaMigrationsAndAdapters.js`, and `12_AiCopilotBridge.js` must remain pure functions when optional `ss` / `propsStore` inputs are omitted.
   - Always guard Google Apps Script globals (`SpreadsheetApp`, `PropertiesService`, `ScriptApp`, `DriveApp`, `MailApp`) with `!__POS_UNIT_TEST_ISOLATION__` so headless Node CI and sandboxed unit tests never read live workbook state.
2. **Exact Arithmetic:** Use integer cents (`toCents` / `fromCents`) and micro-shares (`toMicroShares` / `fromMicroShares`) for cash allocations, share counts, and basis calculations.
3. **Header-Driven Reads (`ENH-D3`):** Prefer `readTableByHeaders()` / `buildHeaderColumnMap()` for new sheet readers so user-reordered columns do not break execution.
4. **Zero Telemetry / Zero Write Broker APIs:** Never add external analytics, hosted callbacks, or write-capable brokerage order-execution APIs.

---

## 2. Adding a Custodian Adapter (`ENH-D6`)

Custodian adapters live in [`src/11_SchemaMigrationsAndAdapters.js`](src/11_SchemaMigrationsAndAdapters.js) inside `CUSTODIAN_ADAPTER_REGISTRY` (or dynamically via `registerCustodianAdapter()`). Include:
- `custodianId`, `aliases`
- `supportsFractionalEtf` (`true` / `false`)
- `specIdTiming` (`'PRE_TRADE_TICKET'` vs `'POST_TRADE_BEFORE_T1_SETTLEMENT'`)
- `sweepMmfs`, `lotCsvAliases`, `form1099BAliases`
- Add a regression assertion in `src/07_TestHarness_T1_T14.js` (`T87`).

---

## 3. Updating Annual Statutory Tax Packs (`ENH-D5`)

Statutory tax packs live in [`taxpacks/2026.json`](taxpacks/2026.json) (and mirrored in `CONFIG.STATUTORY_TAX_PACKS` in `src/00_Config.js`).
Every annual tax-pack PR **must**:
1. Cite official IRS Revenue Procedures / IRC sections in the `"citations"` block (`>= 4` cited authorities).
2. Pass `validateTaxPackWithCitations()`.
3. Preserve all state tax and retirement cap fields (`retirementCaps`, `cliffs`, `sec199A`, `states`).

---

## 4. Required Verification Before Opening a PR

1. **Rebuild single-file Apps Script bundle:**
   ```powershell
   pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/build_bundle.ps1
   ```
2. **Run Headless V8 Suite, MCP Smoke & Zero-PII CI (`268` Core + `12` Ingestion = `280` tests + `30/30` offline evals):**
   ```bash
   npm test
   ```
3. **Validate Tax Packs (`51` jurisdictions), Concept Library v1, Offline Evals & `14` Domain Contracts (`LLM-18`):**
   ```bash
   npm run validate
   # Or individually:
   # node bin/portfolio_os_cli.js validate-taxpack --file taxpacks/2027.json
   # node bin/portfolio_os_cli.js validate-concepts
   # node bin/portfolio_os_cli.js validate-evals
   ```
4. **Run Repo-Wide Zero-PII Pre-Publish Audit:**
   ```powershell
   pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/audit_zero_pii_repo.ps1
   ```
4. **Zero Personal Identifiers:** Never commit real SimpleFIN `ACT-...` UUIDs, credentialed bridge URLs, unmasked brokerage account numbers, personal names, emails, or private Google Sheet/Drive URLs/IDs. Use the allowlisted synthetic fixtures (`ACT-00000000-1111-2222-3333-444444444444`, `Z12345678`, `...@example.com`) for tests.
5. **Licensing (Apache-2.0):** Contributions intentionally submitted to `https://github.com/rich-www/Portfolio-OS` are governed by the Apache License, Version 2.0 (Section 5).
