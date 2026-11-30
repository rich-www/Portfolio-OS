# 04 — External Paid Chat & Local MCP Bridge Guide (`v3.16.0`)

**Purpose:** Connect Portfolio OS directly to your frontier subscription (**Claude Pro/Max**, **ChatGPT Plus/Pro**, **Gemini Advanced**) or local desktop agent (**Claude Desktop**, **Gemini CLI**, **Cursor**) with **zero API keys stored inside Google Sheets**, **zero per-token API billing**, and **100% of portfolio math, cash waterfalls, limit collars, `SpecID` lot picking, HSA/IRA eligibility, and 61-day wash-sale firewalls pre-computed deterministically by Portfolio OS's V8 engine**.

---

## Choose Your Workflow (Zero API Keys Required)

| Dimension | Workflow A — External Paid Web/App Chat (`claude.ai` / `chatgpt.com` / `gemini.google.com`) | Workflow B — Live Local MCP Bridge (`Claude Desktop` / `Gemini CLI` / `Cursor`) |
| :--- | :--- | :--- |
| **How it works** | 1-click **`📋 Copy Full Prompt + Portfolio Context`** inside **`⚡ Today`** or **`🤖 AI Copilot (full view)`** (`920×680`), plus optional 2-file Project/Gem pack | Local zero-dependency `stdio` JSON-RPC server (`mcp/portfolio_os_mcp_server.js`) exposing all **`14` read/simulation engines** from `core/engine_registry.js` |
| **Deterministic Context** | Embeds `PortfolioOS_HouseholdSnapshot_v1` including per-account **`accountCashReconciliation`** (`CASH_SETTLE` + `CASH_CONTRIB` vs `CASH_P4` wave reserves + Tab `04` clock breakdown), `conductor`, `precomputedDigest` buy tickets, `unreconciledSalesPreview`, `200` lots & `60` recent transactions | Agent calls any of the **`14` canonical read tools** (`preview_buy_tickets`, `scan_wash_sales`, `plan_roth_and_aca_cliffs`, etc.) live on demand |
| **Default Privacy & Toggle** | **`FULL_HOUSEHOLD` default** (real account names, `...last4`, owners & lots; API keys, SimpleFIN URLs, SSNs & raw 8–12d numbers stripped). Instant dropdown switches to **`CLIFF_PRESERVING`** (`ACCT-*` Zero-PII, `1.0x` exact dollars) and **dynamically refreshes** all preview windows + translates real account IDs in your typed question | **`FULL_HOUSEHOLD` default** (hard secrets stripped); pass `--privacy cliff-preserving` (or export snapshot in `CLIFF_PRESERVING`) for Zero-PII `ACCT-*` mode |
| **Sheet Mutations** | Strictly read-only: AI explains every number and points to the exact button inside **`⚡ Today`** or Tab `09` | Strictly read-only (`14` `read` tools; zero sheet/property write tools) |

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
- **2. Household Tax & Demographic Profile** (`Filing Status`, `State`, `Employment Regime`, `HSA Plan Status`, `Projected MAGI`, `Earned Income`, `Annual Spending`, `Primary & Spouse/Partner Ages`) saved strictly in private `ScriptProperties` (`LOCAL_HOUSEHOLD_JSON`) without touching `accounts` or `stagedDeploymentWaves`.

---

## Workflow B — Live Local MCP Bridge (`14` Read-Only Tools, Zero npm Dependencies)

Connect **Claude Desktop**, **Gemini CLI**, or **Cursor** directly to Portfolio OS's V8 engine over `stdio` JSON-RPC (`mcp/portfolio_os_mcp_server.js`). Every MCP response stamps `snapshotAsOf`, `snapshotHash`, and a `snapshotStaleWarning` if your exported snapshot is older than `3` days:

- **Mode 1 — Exported Snapshot File (`--snapshot`):**
  Click **`📋 Copy Live MCP Snapshot JSON`** inside **`🤖 AI Copilot (full view)`** (generates `PortfolioOS_HouseholdSnapshot_v1` in your selected privacy mode), save as `portfolio_snapshot.json`, and configure (optional `--privacy cliff-preserving` for Zero-PII):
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

### All `14` Canonical Read-Only MCP Tools (`core/engine_registry.js`)

1. `get_today` — Authoritative `⚡ Today` banner (`conductor`), system health, cash-drag monitor, guided routine & cash/wave deploy queue.
2. `inspect_lots` — Filtered tax lots (by `accountId`, `ticker`, `taxBucket`, `onlyLosses`), 61-day transactions, 35-day dividends & fill attribution.
3. `check_unreconciled_sales` — Pending unreconciled Taxable sales (`SK_*` keys + deterministic closed-lot G/L preview) or CSV dry-run validation.
4. `preview_buy_tickets` — Deterministic ETF ticker, whole-share / basket `%` limits (honoring `BOGLEHEAD_3_FUND` and custom archetypes), new-savings waterfall & lump-sum vs. 4-wave comparator.
5. `scan_wash_sales` — 61-day Household Spousal/IRA/401(k) Wash-Sale Firewall, TLH partner candidates, `§ 246(c)` & 401(k) counter-tilt checks.
6. `check_rebalance` — Portfolio drift, asset-location cascade, qualified zero-tax swaps & tax-budgeted taxable solver.
7. `preview_staged_waves` — Generic `StagedDeploymentEngine` status evaluation & exact wave tickets (`STAGE4_PHASE4_DEFAULT` / custom).
8. `scan_tax_harvest_and_q4` — December checklist, Backdoor Roth pro-rata (`§ 408(d)(2)`) & `§ 6654` Q4 estimated-tax safe harbor (`NEEDS_INPUT` guard).
9. `check_contribution_eligibility` — `§ 223` HSA, `§ 219(g)` / `§ 408A` IRA eligibility, robo-exit consolidation & portfolio archetypes.
10. `plan_roth_and_aca_cliffs` — `0%` LTCG / Roth fill, `400% FPL` ACA cliff & multi-year (`Current -> 85`) Roth/RMD/IRMAA glidepath solver.
11. `plan_retirement_drawdown` — Retirement withdrawal sequence & Tax-Deferred `RMD` / `QCD` (`§ 408(d)(8)`) schedules.
12. `plan_charitable_and_unwind` — Donor-Advised Fund low-basis lot selector, concentrated-stock unwind & tax-budgeted rebalance solver.
13. `plan_social_security` — Social Security timing & `§ 86` provisional-income tax-torpedo optimizer.
14. `run_stress_and_estate_audit` — Crisis stress tests (2000/2008/2022/1973 + Guyton-Klinger guardrails), Estate / `§ 1014` audit, `.ics` feed & plain-English glossary.

---

## Privacy Architecture (`FULL_HOUSEHOLD` Default + Instant `CLIFF_PRESERVING` Dropdown)

| Privacy Mode | Where Used | Accounts, Owner Names & Exact Dollars | Hard Secrets (`SIMPLEFIN_ACCESS_URL`, API keys, SSNs, 8–12d raw acct #s) |
| :--- | :--- | :--- | :--- |
| **`FULL_HOUSEHOLD` *(Default)*** | Default in `⚡ Today`, `🤖 AI Copilot (full view)`, Snapshot Export & Local MCP | **Included unredacted** (real account names, masked `...last4`, owners, lot dates, shares, cost basis, `1.0x` exact dollars) so external chats match your brokerage screen directly | **Always stripped** via `maskUnredactedOperationalText()` + `scanForHardSecrets()` |
| **`CLIFF_PRESERVING` *(1-Click Dropdown / `--privacy cliff-preserving`)*** | Dynamically selectable in `⚡ Today`, Workspace, Settings, or MCP CLI | **Anonymized** (`ACCT-TAX-01`, `OWNER-A`) with **exact `1.0x` dollars & statutory tax cliffs** (`\$84,600`, `\$403,500`); typed real account IDs / `...last4` in questions auto-translate to `ACCT-*` | **Always stripped** via `sanitizePortfolioSnapshot()` + `scanForPiiLeaks()` |

> [!IMPORTANT]
> The open-source GitHub repository itself (`src/`, `core/`, `mcp/`, `fixtures/`, `docs/`, `tests/`) stays **100% Zero-PII** at all times (`audit_zero_pii_repo.ps1` runs on every commit and CI build).
