# 04 — External Paid Chat & Local MCP Bridge Guide (`v3.20.1`)

**Purpose:** Connect Portfolio OS directly to your frontier subscription (**Claude Pro/Max**, **ChatGPT Plus/Pro**, **Gemini Advanced**) or local desktop agent (**Claude Desktop**, **Gemini CLI**, **Cursor**) with **zero API keys stored inside Google Sheets**, **zero per-token API billing**, **100% of portfolio math, cash waterfalls, limit collars, `SpecID` lot picking, HSA/IRA eligibility, and 61-day wash-sale firewalls pre-computed deterministically by Portfolio OS's V8 engine**, plus a human-confirmed round-trip **`📥 Apply Validated AI Proposal`** importer (with 1-click Undo) for Vanguard/IBKR/PDF lots, Guided IPS setup updates, and Governance memos.

---

## Choose Your Workflow (Zero API Keys Required)

| Dimension | Workflow A — External Paid Web/App Chat (`claude.ai` / `chatgpt.com` / `gemini.google.com`) | Workflow B — Live Local MCP Bridge (`Claude Desktop` / `Gemini CLI` / `Cursor`) |
| :--- | :--- | :--- |
| **How it works** | 1-click **`📋 Copy Full Prompt + Portfolio Context`** inside **`⚡ Today`** or **`🤖 AI Copilot (full view)`** (`920×680`), plus optional 2-file Project/Gem pack | Local zero-dependency `stdio` JSON-RPC server (`mcp/portfolio_os_mcp_server.js`) exposing all **`15` read/simulation engines**, **`4` MCP `resources/*`**, **`7` MCP `prompts/*`**, and **`mtime` hot-reload** |
| **Deterministic Context** | Embeds `PortfolioOS_HouseholdSnapshot_v1` including per-account **`accountCashReconciliation`** (`CASH_SETTLE` + `CASH_CONTRIB` vs `CASH_P4` wave reserves + Tab `04` clock breakdown), `fiAndOutsideContext` (`tradeEngineExcluded: true`), `conductor`, `precomputedDigest` buy tickets, `unreconciledSalesPreview`, `200` lots & `60` recent transactions | Agent calls any of the **`15` canonical read tools** (`preview_buy_tickets`, `scan_wash_sales`, `plan_roth_and_aca_cliffs`, `plan_tax_cliff_tradeoff_grid`, etc.) or reads attached MCP resources/prompts live on demand using `2026`/`2027` statutory tax packs |
| **Default Privacy & Toggle** | **`FULL_HOUSEHOLD` default** (real account names, `...last4`, owners & lots; API keys, SimpleFIN URLs, SSNs & raw 8–12d numbers stripped). Instant dropdown switches to **`CLIFF_PRESERVING`** (`ACCT-*` Zero-PII, `1.0x` exact dollars) and **dynamically refreshes** all preview windows + translates real account IDs in your typed question | **`FULL_HOUSEHOLD` default** (hard secrets stripped); pass `--privacy cliff-preserving` (or export snapshot in `CLIFF_PRESERVING`) for Zero-PII `ACCT-*` mode |
| **Sheet Round-Trip (`LLM → Sheet`)** | Strictly validated in-sheet drawer (**`📥 Apply Validated AI Proposal`**): AI emits a `PortfolioOS_AiProposal_v1` JSON block (`NORMALIZED_LOTS`, `POLICY_OR_PROFILE_UPDATE`, or `GOVERNANCE_DECISION_MEMO`), Apps Script checks checksums & renders an Old → New diff table, and human clicks **`✓ Confirm & Apply`** | MCP server remains **100% read-only (`15` read tools, zero sheet mutations)**; `normalize_custodian_statement` and `guided_ips_setup_interview` prompts emit `PortfolioOS_AiProposal_v1` JSON for deterministic confirmation in Google Sheets |

---

## Workflow A — External Paid Chat (`Claude Pro/Max`, `ChatGPT Plus/Pro`, `Gemini Advanced`)

### Option A1 — 1-Click Prompt + Snapshot Copy (Inside `⚡ Today`)

1. Open **`Portfolio OS` → `⚡ Today`**.
2. Click **`🤖 Ask AI Why`** on any cash/buy queue card, click a context-aware topic chip, or type any question (for example: *"How was my deployable cash vs `CASH_P4` wave reserve determined?"*) and click **`📋 Copy Full Prompt + Portfolio Context`**.
3. Need anonymized IDs before pasting? Switch the **`Prompt Privacy Mode`** dropdown from **`Full Household Context (Default)`** to **`Cliff-Preserving Anonymized (Zero-PII Exact Dollars — ACCT-*)`** — the preview box dynamically refreshes in place and automatically replaces any real account IDs or `...last4` suffixes in your typed question with `ACCT-*` IDs.
4. Paste (`Ctrl+V`) into **Claude**, **ChatGPT**, or **Gemini**.
   - Every copied prompt embeds `PortfolioOS_HouseholdSnapshot_v1`, including **`accountCashReconciliation`** (exact `CASH_SETTLE` 30-day dividend cash, `CASH_CONTRIB` 5-day deposit cash, `CASH_P4` protected Staged Wave reserve, `CASH_EMERG`, and recent Tab `04` inflows/buys), **`precomputedDigest`** (inline buy tickets, rebalance band status, HSA/IRA eligibility, and `unreconciledSalesPreview`), up to `200` tax lots, and `60` recent transactions.

### Option A2 — Persistent Claude Project / Gemini Gem / Custom GPT Pack

1. Click **`Portfolio OS` → `🤖 AI Copilot (full view)`** (or click **`⤢ MCP & Packs`** inside **`⚡ Today`**).
2. Choose **`Full Household Context (Default)`** or **`Cliff-Preserving Anonymized`** in the top-right dropdown — **all three workspace boxes** (Prompt Builder, Project/Gem Pack, and Live MCP Snapshot JSON) dynamically refresh immediately.
3. Under **2. Project / Gem Pack & Live Local MCP Bridge**, click **`📋 Copy Project / Gem / Custom GPT Pack`** and paste into your **Claude Project**, **Gemini Gem**, or **ChatGPT Project**. Refresh after major deposits, wave executions, or quarterly reviews.

### Household Tax & Demographic Profile (`LOCAL_HOUSEHOLD_JSON`)

Click **`Portfolio OS` → `⚙️ Settings & help` → `Household tax profile & AI privacy`** (or **`⚙️ Profile / Privacy`** in **`⚡ Today`**) to configure:
- **1. Default AI Context Privacy** (`FULL_HOUSEHOLD` default vs. `CLIFF_PRESERVING` Zero-PII, plus 1-click cleanup of any legacy `v3.14–v3.15` API-key properties).
- **2. Household Tax, FI Targets & Outside Net Worth Profile** (`Filing Status`, `State`, `Employment Regime`, `HSA Plan Status`, `Projected MAGI`, `Earned Income`, `Annual Spending`, `FI Target Base USD`, `Outside Net Worth USD` for non-ETF real estate/alternatives, and `Primary & Spouse/Partner Ages`) saved strictly in private `ScriptProperties` (`LOCAL_HOUSEHOLD_JSON`). Dashboard FI cards/charts dynamically use your configured FI targets, while `Outside Net Worth USD` appears in `fiAndOutsideContext` with `tradeEngineExcluded: true` so it never distorts ETF weights or trade tickets.

---

## Workflow B — Live Local MCP Bridge (`15` Read-Only Tools, `4` Resources, `7` Prompts & `mtime` Hot-Reload)

Connect **Claude Desktop**, **Gemini CLI**, or **Cursor** directly to Portfolio OS's V8 engine over `stdio` JSON-RPC (`mcp/portfolio_os_mcp_server.js`). Every MCP response stamps `snapshotAsOf`, `snapshotHash`, and a `snapshotStaleWarning` if your exported snapshot is older than `3` days:

- **Mode 1 — Zero-Click Drive Auto-Snapshot (`latest_household_snapshot.json`) + `mtime` Hot-Reload *(Recommended)*:**
  Whenever SimpleFIN balances finish syncing or a custodian CSV import applies (and `DRIVE_ARCHIVE_FOLDER_ID` or `DRIVE_LOT_DROP_FOLDER_ID` is configured), Portfolio OS automatically updates **`latest_household_snapshot.json`** in your Google Drive folder (`autoExportLatestHouseholdSnapshotToDrive()`, honoring your selected privacy mode). Point `--snapshot` at your synced Google Drive for Desktop file path — the MCP server watches `stat.mtimeMs` and **hot-reloads automatically in place** with zero restarts! (Manual copy-paste export via **`📋 Copy Live MCP Snapshot JSON`** inside **`🤖 AI Copilot (full view)`** also works.)
  ```json
  {
    "mcpServers": {
      "portfolio-os": {
        "command": "node",
        "args": [
          "/path/to/Portfolio-OS-Public-Release/mcp/portfolio_os_mcp_server.js",
          "--snapshot",
          "/path/to/portfolio_snapshot.json"
        ]
      }
    }
  }
  ```
- **Mode 2 — Direct Live Web App Sync (`--live-url`):**
  If you deploy Portfolio OS as an owner-only Google Apps Script Web App (with `MOBILE_CHECKIN_TOKEN` set), pass `--live-url "<WEB_APP_URL>"` and env `POS_MCP_TOKEN` (`doGet` serves `?format=mcp_json` gated by `checkMobileWebAppAccess()`):
  ```json
  {
    "mcpServers": {
      "portfolio-os": {
        "command": "node",
        "args": [
          "/path/to/Portfolio-OS-Public-Release/mcp/portfolio_os_mcp_server.js",
          "--live-url",
          "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
        ],
        "env": {
          "POS_MCP_TOKEN": "YOUR_MOBILE_CHECKIN_TOKEN"
        }
      }
    }
  }
  ```

### All `15` Canonical Read-Only MCP Tools (`core/engine_registry.js` — Returning `EngineResult` `facts[]`)

1. `get_today` — Authoritative `⚡ Today` banner (`conductor`), system health, cash-drag monitor, guided routine & cash/wave deploy queue.
2. `inspect_lots` — Filtered tax lots (by `accountId`, `ticker`, `taxBucket`, `onlyLosses`), 61-day transactions, 35-day dividends & fill attribution.
3. `check_unreconciled_sales` — Pending unreconciled Taxable sales (`SK_*` keys + deterministic closed-lot G/L preview) or CSV dry-run validation.
4. `preview_buy_tickets` — Deterministic ETF ticker, `FRACTIONAL_MAX_ORDER_USD` whole-share vs. fractional sizing, limit collars, `brokerExecutionSpec[]`, 3-depth *"Why this trade?"*, new-savings waterfall & lump-sum comparator.
5. `scan_wash_sales` — 61-day Household Spousal/IRA/401(k) Wash-Sale Firewall, TLH partner candidates, `§ 246(c)` & 401(k) counter-tilt checks.
6. `check_rebalance` — Portfolio drift, asset-location cascade, qualified zero-tax swaps, Truthifi-style `hygieneAudit` (fee drag, index overlap & sweep cash) & tax-budgeted taxable solver.
7. `preview_staged_waves` — Generic `StagedDeploymentEngine` status evaluation, `FRACTIONAL_MAX_ORDER_USD` sizing & Dual-MCP `brokerExecutionSpec[]` wave tickets.
8. `scan_tax_harvest_and_q4` — December checklist, Backdoor Roth pro-rata (`§ 408(d)(2)`) & `§ 6654` Q4 estimated-tax safe harbor (`NEEDS_INPUT` guard).
9. `check_contribution_eligibility` — `§ 223` HSA, `§ 219(g)` / `§ 408A` IRA eligibility, robo-exit consolidation & portfolio archetypes.
10. `plan_roth_and_aca_cliffs` — `0%` LTCG / Roth fill, `400% FPL` ACA cliff & multi-year (`Current -> 85`) Roth/RMD/IRMAA glidepath solver.
11. `plan_retirement_drawdown` — Retirement withdrawal sequence & Tax-Deferred `RMD` / `QCD` (`§ 408(d)(8)`) schedules.
12. `plan_charitable_and_unwind` — Donor-Advised Fund low-basis lot selector, concentrated-stock unwind & tax-budgeted rebalance solver.
13. `plan_social_security` — Social Security timing & `§ 86` provisional-income tax-torpedo optimizer.
14. `plan_tax_cliff_tradeoff_grid` — `$5k`-step frontier sweep (`2026`/`2027` packs) mapping marginal tax rates & exact dollar cliffs (`ACA 400% FPL`, `IRMAA Tier 1`, `§ 199A QBI`, `0% LTCG`, `3.8% NIIT`, `§ 86` torpedo).
15. `run_stress_and_estate_audit` — Crisis stress tests (2000/2008/2022/1973 + Guyton-Klinger guardrails), Estate / `§ 1014` audit, `.ics` feed & plain-English glossary.

### First-Class MCP `resources/*` (`4` Attachable Contexts)

1. `portfolio-os://household/snapshot` — Latest privacy-filtered `PortfolioOS_HouseholdSnapshot_v1` JSON (accounts, reconciliations, `fiAndOutsideContext`, `portfolioHygieneAudit`, `drawdownCoach`, lots, transactions).
2. `portfolio-os://policy/ips-config` — Active IPS `v1.4.8` parameters, target allocation weights, asset-location rules, and `2026`/`2027` statutory tax-pack metadata.
3. `portfolio-os://reference/glossary` — Built-in plain-English investing & tax glossary (Limit Orders, `SpecID`, `§ 1091` Wash Sales, `§ 246(c)` Ex-Div Holds, `ACATS`, Phase 4).
4. `portfolio-os://reference/concepts` — **Concept Library v1** (`51` reviewed cards with `<= 25`/`<= 120`/`<= 300`-word explanations and IRS/IPS citations).

### First-Class MCP `prompts/*` (`7` Slash-Command Workflows & Dual-MCP "Brain + Hands")

1. `monthly_10min_session` — Calm 10-minute monthly/weekly check-in reviewing `conductor`, cash clocks, and whether any trades are actually needed today.
2. `explain_cash_and_trade` — Traces exact per-account `CASH_SETTLE`, `CASH_CONTRIB`, `CASH_P4` wave reserves, and `SpecID` limit-order math (supports optional `accountId` / `question`).
3. `year_end_tax_and_roth_review` — Year-end December audit (`2026`/`2027` tax packs) across Backdoor Roth pro-rata (`§ 408(d)(2)`), `§ 6654` Q4 safe harbor, `0%` LTCG/Roth fill, and ACA/IRMAA cliffs.
4. `stage_with_broker_mcp` — **Dual-MCP "Brain + Hands" Contract:** Pairs Portfolio OS deterministic `preview_buy_tickets` / `scan_wash_sales` outputs with a brokerage-side order-staging MCP (preview/stage **unsubmitted** marketable limit `SpecID` orders only; never submits live trades automatically — see **[06 — AI Wealth Landscape & Dual-MCP Architecture Brief](./06_AI_Wealth_Landscape_&_Architecture_Brief.md)**).
5. `normalize_custodian_statement` — Converts pasted/uploaded Vanguard, IBKR, E\*Trade, Merrill, or PDF tax-lot statements into a checksum-verified `PortfolioOS_AiProposal_v1` (`NORMALIZED_LOTS`) JSON block for deterministic preview & application in `03_Holdings_&_Lots` (with `§ 1091(d)` basis preservation).
6. `guided_ips_setup_interview` — Conducts a plain-English 4-question Household & IPS setup/update interview and emits a `PortfolioOS_AiProposal_v1` (`POLICY_OR_PROFILE_UPDATE`) Old → New diff block.
7. `annual_value_and_tax_alpha_report` — Summarizes quantified annual value delivered (`25 bps` robo avoidance + 10-year compounded savings, harvested TLH tax savings, bidirectional asset-location alpha, and remaining hygiene drag).

---

## Round-Trip **`📥 Apply Validated AI Proposal`** & 1-Click Undo (`LLM → Sheet`, `v3.19.0–v3.20.1`)

Both **`⚡ Today`** and **`🤖 AI Copilot (full view)`** include a collapsible **`📥 Apply Validated AI Proposal`** drawer that closes the loop safely without granting any LLM write permissions:
1. Copy **`📄 Copy Statement Normalizer Prompt`** (`NORMALIZE_STATEMENT`) or **`🧭 Copy Guided IPS Interview Prompt`** (`IPS_INTERVIEW`) — or emit a `GOVERNANCE_DECISION_MEMO` — from Claude / ChatGPT / Gemini.
2. Paste the AI's JSON response (`PortfolioOS_AiProposal_v1`, markdown code fences stripped automatically) and click **`Preview & Validate Diff`**.
3. Apps Script deterministically checks `DomainContract` `#14` (`AiProposalEnvelope`), share/cost-basis checksums (`±0.001` shares / `±$0.10` basis), `<= asOfDate` constraints (always the engine's date — a model-supplied `asOfDate` only triggers a skew warning), allowlisted `Policy_Config` & `LOCAL_HOUSEHOLD_JSON` keys, translates any `ACCT-*` aliases back locally, preserves `§ 1091(d)` Cols `U:W` adjustments, and renders a color-coded Old → New table (**`✓ Confirm & Apply` stays disabled until Preview passes `valid: true`**).
   * **Statement checksums must be independently confirmed (`v3.20.1`):** every `NORMALIZED_LOTS` position must include `statementTotalShares` and `statementTotalCostBasisUsd`, but the AI's own totals are never trusted on their own. Until you type the share and cost-basis totals exactly as printed on your statement into the boxes under **`❌ Missing / Unconfirmed Checksum`** (or a live SimpleFIN aggregate row in Tab `03` already matches), **`✓ Confirm & Apply` stays disabled** and the server refuses the write.
4. Applying writes safely, stamps `08_Governance_&_Decision_Log` (Cols `A:G` only), saves prior values (including Tab `03` lot provenance and `§ 1091(d)` / `§ 1223(3)` Cols `U:W`) to `AI_PROPOSAL_UNDO_HISTORY_JSON` under a `7,500`-byte budget — large lot snapshots move to a hidden `_AI_Undo_Snapshots` sheet, and if neither fits you see a red **"Undo unavailable for this apply"** warning instead of a silent failure — and triggers `autoExportLatestHouseholdSnapshotToDrive()` so your local MCP server hot-reloads the updated workbook state automatically. Need to revert? Click **`↩ Undo Last Proposal`** inside **`⚡ Today`** or **`▶ Do my routine`** (`undoLastAiProposal`) to restore prior lots/settings and log `AI_PROPOSAL_UNDONE` to Tab `08`.

---

## Privacy Architecture (`FULL_HOUSEHOLD` Default + Instant `CLIFF_PRESERVING` Dropdown)

| Privacy Mode | Where Used | Accounts, Owner Names & Exact Dollars | Hard Secrets (`SIMPLEFIN_ACCESS_URL`, API keys, SSNs, 8–12d raw acct #s) |
| :--- | :--- | :--- | :--- |
| **`FULL_HOUSEHOLD` *(Default)*** | Default in `⚡ Today`, `🤖 AI Copilot (full view)`, Snapshot Export & Local MCP | **Included unredacted** (real account names, masked `...last4`, owners, lot dates, shares, cost basis, `1.0x` exact dollars) so external chats match your brokerage screen directly | **Always stripped** via `maskUnredactedOperationalText()` + `scanForHardSecrets()` |
| **`CLIFF_PRESERVING` *(1-Click Dropdown / `--privacy cliff-preserving`)*** | Dynamically selectable in `⚡ Today`, Workspace, Settings, or MCP CLI | **Anonymized** (`ACCT-TAX-01`, `OWNER-A`) with **exact `1.0x` dollars & statutory tax cliffs** (`\$84,600`, `\$403,500`); typed real account IDs / `...last4` in questions auto-translate to `ACCT-*` | **Always stripped** via `sanitizePortfolioSnapshot()` + `scanForPiiLeaks()` |

> [!IMPORTANT]
> The open-source GitHub repository itself (`src/`, `core/`, `mcp/`, `fixtures/`, `docs/`, `tests/`) stays **100% Zero-PII** at all times (`audit_zero_pii_repo.ps1` runs on every commit and CI build).
