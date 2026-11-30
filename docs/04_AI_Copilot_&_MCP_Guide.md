# 04 — AI Copilot & Local MCP Bridge Guide (`v3.15.0` — Claude, Gemini, OpenAI & Grok)

**Purpose:** Run Portfolio OS with a **first-class, domain-smart AI Copilot** using **either** your own BYOK API key inside Google Sheets (**Workflow A**) **or** your existing paid web/desktop subscription (`Claude Pro/Max`, `ChatGPT Plus/Pro`, `Gemini Advanced`, `Claude Desktop`, `Gemini CLI`, `Cursor`) (**Workflow B**) — while keeping **100%** of order share math, limit collars, `SpecID` lot picking, HSA/IRA eligibility, and 61-day wash-sale firewalls deterministic inside Portfolio OS's V8 engine.

---

## Choose Your Workflow (Both Are First-Class Out of the Box)

| Dimension | Workflow A — In-Sheet BYOK AI Copilot | Workflow B — External Paid Chat (`claude.ai` / `chatgpt.com` / `gemini.google.com`) + Live Local MCP |
| :--- | :--- | :--- |
| **Where you chat** | Inside Google Sheets **`⚡ Today`** sidebar or **`🤖 AI Copilot (full view)`** (`920×680`) | Your existing **Claude Pro/Max**, **ChatGPT Plus/Pro**, **Gemini Advanced**, or **Claude Desktop / Gemini CLI / Cursor** |
| **Live Tool Calling** | **Yes — 18 deterministic tools** generated from `core/engine_registry.js` (`14` read/simulation + `4` staged confirmation buttons) | **1-Click `HouseholdSnapshot_v1` Prompt** (`precomputedDigest` pre-calculates today's buy tickets, rebalance bands & eligibility) **or** **`14`-tool Read-Only Local MCP Server** |
| **Privacy & Rehydration** | **Zero-PII `CLIFF_PRESERVING` (`1.0x` exact dollars) default** (`ACCT-*`, `OWNER-*`); your sheet UI automatically rehydrates real account names locally for display | Defaults to `CLIFF_PRESERVING` (`1.0x` exact dollars); `FULL_HOUSEHOLD` opt-in available in Settings or `--privacy full-household` |
| **Sheet Actions** | **1-Click `[✓ Confirm & Apply]` buttons** with code-rendered old → new diffs (park cash for wave, mark placed 48h, resolve taxable sales, apply pasted CSV, update tax profile) | AI tells you the exact button to click inside **`⚡ Today`** or Tab `09` |
| **Setup & Billing** | Pick a curated preset from **`CONFIG.AI_MODEL_PACK`** & paste an API key once (`⚙️ Settings & help` → `AI Copilot, API keys & household profile`) | **`$0` extra API cost** if you already pay for Claude / ChatGPT / Gemini |

---

## Workflow A — In-Sheet BYOK AI Copilot (All 4 Providers Out of the Box)

### Supported Providers & `CONFIG.AI_MODEL_PACK` Defaults (`AI-MODELS-2026-11.v1`)

Portfolio OS natively speaks the official tool-calling APIs of all 4 major ecosystems, with curated model-preset dropdowns, 120-day pack freshness checks, prompt caching, and automatic migration of retired IDs (e.g. `gemini-2.5-pro` → `gemini-2.5-flash`):

| Provider | Default Fast Model | Planning / Other Presets | Where to Create a Key |
| :--- | :--- | :--- | :--- |
| **Anthropic Claude** | `claude-haiku-4-5` | `claude-sonnet-4-5`, `claude-opus-4-5` (`sk-ant-...`) | [console.anthropic.com](https://console.anthropic.com/) |
| **Google Gemini** | `gemini-2.5-flash` | `gemini-pro-latest` (`AIza...`, sent strictly via `x-goog-api-key` header) | [aistudio.google.com](https://aistudio.google.com/) |
| **OpenAI (ChatGPT API)** | `gpt-4.1-mini` | `gpt-4.1`, `o4-mini` (`sk-proj-...` / `sk-...`) | [platform.openai.com](https://platform.openai.com/) |
| **OpenRouter / xAI Grok / Custom** | `x-ai/grok-3-mini` | `x-ai/grok-3`, `grok-3` (`xai-...` → `api.x.ai`), or Custom model ID | [console.x.ai](https://console.x.ai/) / [openrouter.ai](https://openrouter.ai/) |

### 60-Second Setup

1. Click **`Portfolio OS` → `⚙️ Settings & help` → `AI Copilot, API keys & household profile`** (or click **`⚙️ AI / Profile`** inside **`⚡ Today`**).
2. Paste your API key into **1. AI Provider & API Key** — Portfolio OS automatically detects `sk-ant-`, `AIza`, `sk-proj-`, `sk-or-v1-`, or `xai-` and selects the right provider, preset fast model, and endpoint.
3. Click **`🔌 Test Connection`** to verify live connectivity in `< 2s`.
4. While in that modal, complete **2. Household Tax & Demographic Profile** (`Filing Status`, `State`, `Employment Regime`, `HSA Plan Status`, `Projected MAGI`, `Earned Income`, `Annual Spending`, `Primary & Spouse/Partner Ages`) so every tax planner and AI answer reflects your actual household.
5. Click **`Save Settings & Profile`**. Keys are written **only** to private Google Apps Script `ScriptProperties` (`AI_API_KEY_*`) — never into spreadsheet cells, backups, or exported templates.

### What the 18 Canonical Tools (`core/engine_registry.js`) Do

Every time you ask a question, the agent runs a slim (`< 12,000`-character) cache-friendly system prefix and invokes canonical Portfolio OS tools (with 1-release alias compatibility for `v3.14.0` names):

- **`14` Read / Simulation Engines (In-Sheet Copilot + Read-Only MCP):**
  `get_today`, `inspect_lots` (filtered lots, 61d transactions, 35d dividend radar & fill attribution), `check_unreconciled_sales` (and CSV dry-run), `preview_buy_tickets`, `scan_wash_sales`, `check_rebalance`, `preview_staged_waves`, `scan_tax_harvest_and_q4`, `check_contribution_eligibility`, `plan_roth_and_aca_cliffs`, `plan_retirement_drawdown`, `plan_charitable_and_unwind`, `plan_social_security`, and `run_stress_and_estate_audit`.
- **`4` Two-Phase Human-Confirmed Sheet Actions (`stage_*` → `[✓ Confirm & Apply]` button):**
  `stage_park_cash_for_wave`, `stage_mark_order_placed`, `stage_resolve_taxable_sales` (requires valid `saleKeys[]`; never accepts model-supplied GAIN/LOSS or `resolveAll`), and `stage_update_household_or_policy` (CSV or validated policy/household diff cards). **No `stage_*` call ever edits your sheet until you explicitly inspect the code-rendered diff/confirmation card and click `[✓ Confirm & Apply]`.**

### High-Value Example Prompts

- *"Is this settled cash separate from Wave 2, and exact shares/limit price should I place?"*
- *"I dropped $5,000 into checking — route it cleanly across Emergency, HSA, Retirement, and Taxable."*
- *"Check my tax-loss harvesting candidates, 61-day wash locks, and upcoming 35-day dividends."*
- *"What happens if I convert $40,000 to Roth this year — check 0% LTCG, ACA 400% FPL, and IRMAA cliffs."*
- *"Mark my recent unreconciled Taxable sales as Gain after verifying the basis below."*

---

## Workflow B — External Paid Chat (`Claude Pro/Max`, `ChatGPT Plus/Pro`, `Gemini Advanced`) & Live Local MCP

### Option B1 — 1-Click Full Context Copy (Inside `⚡ Today`)

1. Open **`Portfolio OS` → `⚡ Today`**.
2. Type any question (or leave blank) and click **`📋 Copy Full Prompt (Claude / ChatGPT / Gemini)`** (or click any quick chip when no API key is saved).
3. Paste (`Ctrl+V`) into **Claude**, **ChatGPT**, or **Gemini**.
   - Every copied prompt already embeds your live `conductor`, itemized `cashAndWaveBreakdown`, up to `200` tax lots with cost basis & gain/loss, `60` recent transactions, AND **`precomputedDigest`** (exact pre-calculated buy tickets, rebalance band status, and HSA/IRA eligibility) so single-turn web chats give exact answers immediately.

### Option B2 — Persistent Claude Project / Gemini Gem / ChatGPT Project

1. Click **`Portfolio OS` → `🤖 AI Copilot (full view)`**.
2. On the right pane (**External Paid Chat & Live Local MCP Bridge**), click **`📋 Copy Project / Gem / Custom GPT Pack`**.
3. Paste into a persistent **Claude Project**, **Gemini Gem**, or **ChatGPT Project** and refresh the snapshot monthly or before big tax/rebalance reviews.

### Option B3 — Live Local MCP Server (`14` Read-Only Tools, Zero npm Dependencies)

Connect **Claude Desktop**, **Gemini CLI**, or **Cursor** directly to Portfolio OS's V8 engine over `stdio` JSON-RPC (`mcp/portfolio_os_mcp_server.js`). Every MCP response stamps `snapshotAsOf`, `snapshotHash`, and a `snapshotStaleWarning` if your exported snapshot is older than `3` days:

- **Mode 1 — Exported Snapshot File (`--snapshot`):**
  Click **`Export Live MCP Snapshot JSON`** inside **`🤖 AI Copilot (full view)`** (generates `PortfolioOS_HouseholdSnapshot_v1`), save as `portfolio_snapshot.json`, and configure (`--privacy full-household` optional):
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
- **All `14` Canonical Read-Only MCP Tools (`core/engine_registry.js` — 1-release `pos_*` aliases supported):**
  1. `get_today` — Authoritative `⚡ Today` banner (conductor), system health, cash-drag monitor, guided routine & cash/wave deploy queue.
  2. `inspect_lots` — Filtered tax lots (by `accountId`, `ticker`, `taxBucket`, `onlyLosses`), 61-day transactions, 35-day dividends & fill attribution.
  3. `check_unreconciled_sales` — Pending unreconciled Taxable sales (`SK_*` keys + engine G/L preview) or CSV dry-run validation.
  4. `preview_buy_tickets` — Deterministic ETF ticker, whole-share / basket `%` limits, new-savings waterfall & lump-sum vs. 4-wave comparator.
  5. `scan_wash_sales` — 61-day Household Spousal/IRA/401(k) Wash-Sale Firewall, TLH partner candidates, `§ 246(c)` & 401(k) conflicts.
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

## Privacy Architecture (`CLIFF_PRESERVING` Default vs. Optional `FULL_HOUSEHOLD`)

| Privacy Mode | Where Used by Default | Accounts, Owner Names & Exact Dollars | Hard Secrets (`AI_API_KEY_*`, `SIMPLEFIN_ACCESS_URL`, SSNs, 8–12d raw acct #s) |
| :--- | :--- | :--- | :--- |
| **`CLIFF_PRESERVING` *(Default Everywhere — `1.0x`)*** | `⚡ Today`, `🤖 AI Copilot`, Copy-Paste & MCP | **Anonymized** (`ACCT-TAX-01`, `OWNER-A`) with **exact `1.0x` dollars & statutory tax cliffs** (`\$84,600`, `\$403,500`); sheet UI rehydrates local display names automatically | **Always stripped** via `sanitizePortfolioSnapshot()` + `scanForPiiLeaks()` |
| **`FULL_HOUSEHOLD`** *(Explicit Opt-In via dropdown or `--privacy full-household`)* | Only when explicitly toggled by the user | **Included unredacted** (real account names, masked `...last4`, lot dates, shares, basis) | **Always stripped** via `maskUnredactedOperationalText()` + `scanForHardSecrets()` |

> [!IMPORTANT]
> The open-source GitHub repository itself (`src/`, `fixtures/`, `docs/`, `tests/`) stays **100% Zero-PII** at all times (`audit_zero_pii_repo.ps1` runs on every commit and CI build).
