# 04 — AI Copilot & Local MCP Bridge Guide (`v3.14.0` — Claude, Gemini, OpenAI & Grok)

**Purpose:** Run Portfolio OS with a **first-class, domain-smart AI Copilot** using **either** your own BYOK API key inside Google Sheets (**Workflow A**) **or** your existing paid web/desktop subscription (`Claude Pro/Max`, `ChatGPT Plus/Pro`, `Gemini Advanced`, `Claude Desktop`, `Gemini CLI`, `Cursor`) (**Workflow B**) — while keeping **100%** of order share math, limit collars, `SpecID` lot picking, HSA/IRA eligibility, and 61-day wash-sale firewalls deterministic inside Portfolio OS's V8 engine.

---

## Choose Your Workflow (Both Are First-Class Out of the Box)

| Dimension | Workflow A — In-Sheet BYOK AI Copilot | Workflow B — External Paid Chat (`claude.ai` / `chatgpt.com` / `gemini.google.com`) + Live Local MCP |
| :--- | :--- | :--- |
| **Where you chat** | Inside Google Sheets **`⚡ Today`** sidebar or **`🤖 AI Copilot (full view)`** (`920×680`) | Your existing **Claude Pro/Max**, **ChatGPT Plus/Pro**, **Gemini Advanced**, or **Claude Desktop / Gemini CLI / Cursor** |
| **Live Tool Calling** | **Yes — 18 deterministic tools** invoked automatically via `UrlFetchApp` (`13` read/simulation + `5` staged confirmation buttons) | **1-Click Full Household Prompt** (`precomputedDigest` already pre-calculates today's buy tickets, rebalance bands & eligibility) **or** **`16`-tool Local MCP Server** |
| **Sheet Actions** | **1-Click `[✓ Confirm & Apply]` buttons** right below the AI reply (park cash for wave, mark placed 48h, resolve taxable sales, apply pasted CSV, update tax profile) | AI tells you the exact button to click inside **`⚡ Today`** or Tab `09` |
| **Setup & Billing** | Paste an API key once (`⚙️ Settings & help` → `AI Copilot, API keys & household profile`); pay only pennies per question via API | **`$0` extra API cost** if you already pay for Claude / ChatGPT / Gemini |

---

## Workflow A — In-Sheet BYOK AI Copilot (All 4 Providers Out of the Box)

### Supported Providers & Auto-Detection

Portfolio OS natively speaks the official tool-calling APIs of all 4 major ecosystems:

| Provider | Default Model | Other Presets / Notes | Where to Create a Key |
| :--- | :--- | :--- | :--- |
| **Anthropic Claude** | `claude-sonnet-4-5` | `claude-opus-4-5`, `claude-3-7-sonnet-latest` (`sk-ant-...`) | [console.anthropic.com](https://console.anthropic.com/) |
| **Google Gemini** | `gemini-2.5-pro` | `gemini-2.5-flash` (`AIza...`, sent strictly via `x-goog-api-key` header) | [aistudio.google.com](https://aistudio.google.com/) |
| **OpenAI (ChatGPT API)** | `gpt-4.1` | `gpt-4o`, `o4-mini` (`sk-proj-...` / `sk-...`) | [platform.openai.com](https://platform.openai.com/) |
| **OpenRouter / xAI Grok / Custom** | `x-ai/grok-3` | `grok-3` (`xai-...` → `api.x.ai`), `anthropic/claude-sonnet-4.5` (`sk-or-v1-...`), or any OpenAI-compatible URL | [console.x.ai](https://console.x.ai/) / [openrouter.ai](https://openrouter.ai/) |

### 60-Second Setup

1. Click **`Portfolio OS` → `⚙️ Settings & help` → `AI Copilot, API keys & household profile`** (or click **`⚙️ AI / Profile`** inside **`⚡ Today`**).
2. Paste your API key into **1. AI Provider & API Key** — Portfolio OS automatically detects `sk-ant-`, `AIza`, `sk-proj-`, `sk-or-v1-`, or `xai-` and selects the right provider, default model, and endpoint.
3. Click **`🔌 Test Connection`** to verify live connectivity in `< 2s`.
4. While in that modal, complete **2. Household Tax & Demographic Profile** (`Filing Status`, `State`, `Employment Regime`, `HSA Plan Status`, `Projected MAGI`, `Earned Income`, `Annual Spending`, `Primary & Spouse/Partner Ages`) so every tax planner and AI answer reflects your actual household.
5. Click **`Save Settings & Profile`**. Keys are written **only** to private Google Apps Script `ScriptProperties` (`AI_API_KEY_*`) — never into spreadsheet cells, backups, or exported templates.

### What the 18 Deterministic Copilot Tools Can Do

Every time you ask a question (or click one of the context-aware prompt chips in `⚡ Today` or **`🤖 AI Copilot (full view)`**), the agent calls Portfolio OS's own V8 functions:

- **Daily & Cash Decisions:** `get_today_status_and_queue`, `preview_buy_order_ticket`, `preview_staged_wave_tickets`, `route_new_savings_or_lump_sum`
- **Tax-Loss Harvesting, Wash Sales & Rebalancing:** `scan_wash_sales_tlh_and_401k`, `check_rebalance_and_taxable_solver`
- **Tax, Eligibility, Retirement & Estate Planning:** `run_year_end_backdoor_and_est_tax`, `simulate_roth_aca_daf_and_withdrawal`, `simulate_glidepath_stress_ss_and_survivor`, `check_contribution_eligibility_and_robo_exit`
- **Lot / Transaction / CSV Inspection:** `inspect_lots_transactions_dividends_and_fills`, `preview_custodian_lot_csv_or_1099b`, `lookup_policy_and_glossary`
- **Two-Phase Human-Confirmed Sheet Actions (`stage_*` → `[✓ Confirm & Apply]` button):** `stage_park_cash_for_wave`, `stage_mark_order_placed_48h`, `stage_resolve_taxable_sales`, `stage_apply_custodian_lot_csv`, `stage_update_household_or_policy`. **No `stage_*` call ever edits your sheet until you explicitly review the summary card and click `[✓ Confirm & Apply]`.**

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

### Option B3 — Live Local MCP Server (`16` Tools, Zero npm Dependencies)

Connect **Claude Desktop**, **Gemini CLI**, or **Cursor** directly to Portfolio OS's V8 engine over `stdio` JSON-RPC (`mcp/portfolio_os_mcp_server.js`):

- **Mode 1 — Exported Snapshot File (`--snapshot`):**
  Click **`Export Live MCP Snapshot JSON`** inside **`🤖 AI Copilot (full view)`**, save as `portfolio_snapshot.json`, and configure:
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
- **All `16` Read-Only MCP Tools:**
  1. `pos_get_next_steps` — Live `evaluateOperatorNextSteps()` 4-state Start-Here Conductor.
  2. `pos_simulate_cash_inflow` — Pre-transfer savings router + whole-share / Fidelity Basket `%` ticket simulation.
  3. `pos_check_wash_firewall` — 61-day Household Wash-Sale scanner, `§ 246(c)` ex-div check & employer 401(k) index conflicts.
  4. `pos_simulate_tax_lifecycle` — `0%` LTCG/Roth optimizer + ACA `400% FPL` cliff + Charitable DAF stock lot arbitrage.
  5. `pos_run_stress_test` — Historical 2000/2008/2022/Factor-Lag/1973 crisis stress tests + Guyton-Klinger guardrails.
  6. `pos_get_distribution_and_dust_radar` — Forward 35-day `ESTIMATED_UPCOMING` dividends, clock-safe batching & residual dust sweep.
  7. `pos_simulate_multi_year_roth_glidepath` — Multi-year (`Current -> 85`) ACA `400% FPL` bridge, Roth conversion & RMD/IRMAA glidepath solver.
  8. `pos_list_portfolio_archetypes` — Guided Zero-JSON presets (`3-Fund Boglehead`, `5-ETF Core+SCV`, `8-ETF IPS v1.4.8`, `55/45 Defensive`).
  9. `pos_check_backdoor_roth_and_est_tax` — Per-spouse Backdoor Roth pro-rata (`§ 408(d)(2)`) / Solo 401(k) roll-in check + `§ 6654` quarterly estimated-tax safe-harbor planner.
  10. `pos_check_contribution_eligibility` — HSA (`§ 223`), Traditional/Roth IRA (`§ 219(g)` / `§ 408A`) & `REBALANCE_ONLY` check, plus ACATS robo-exit migration plan.
  11. `pos_get_guided_routine_and_glossary` — Step-by-step **`▶ Do my routine`** checklist, glossary lookup & beginner brokerage click cards.
  12. `pos_check_fill_attribution_and_robo_exit` — Ticket-to-Fill Attribution & Off-Plan Trade Detector + Robo-Exit Consolidation Planner.
  13. `pos_export_deadlines_ics_and_fuzz_check` — RFC 5545 `.ics` Deadlines Calendar feed + seeded invariant fuzzer.
  14. `pos_check_estate_hsa_and_survivor` — Estate & Beneficiary audit, HSA receipt reserve ledger & Survivor Transition (`§ 1014`).
  15. `pos_optimize_ss_taxable_rebal_and_unwind` — Tax-Budgeted Taxable Rebalance solver, Social Security + `§ 86` torpedo optimizer & Concentrated Unwind scheduler.
  16. `pos_get_full_household_context_and_lots` — Complete unredacted household profile, accounts, `precomputedDigest`, and filterable tax lots / transactions.

---

## Privacy Architecture (`FULL_HOUSEHOLD` Default vs. Optional `Zero-PII`)

| Privacy Mode | Where Used by Default | Accounts, Owner Names & Exact Tax Lots | Hard Secrets (`AI_API_KEY_*`, `SIMPLEFIN_ACCESS_URL`, SSNs, 8–12d raw acct #s) |
| :--- | :--- | :--- | :--- |
| **`FULL_HOUSEHOLD` *(Default in UI, Copilot & MCP)*** | `⚡ Today`, `🤖 AI Copilot`, Live MCP | **Included in full** (real account names, masked `...last4`, lot dates, shares, basis) so the AI gives crystal-clear, actionable guidance | **Always stripped** via `maskUnredactedOperationalText()` + `scanForHardSecrets()` |
| **`CLIFF_PRESERVING`** *(Optional dropdown)* | Strict external sharing (`audit_zero_pii_repo`, sanitized exports) | **Anonymized** (`ACCT-TAX-01`, `OWNER-A`) with exact tax cliffs (`\$84,600`, `\$403,500`) | **Always stripped** + `scanForPiiLeaks()` + `scanForNonSyntheticAccountSuffixes()` |
| **`HOMOMORPHIC_SCALED`** *(Optional checkbox)* | Ultra-private external chats | **Anonymized + Scaled** by undisclosed factor | **Always stripped** + strict Zero-PII gates |

> [!IMPORTANT]
> The open-source GitHub repository itself (`src/`, `fixtures/`, `docs/`, `tests/`) stays **100% Zero-PII** at all times (`audit_zero_pii_repo.ps1` runs on every commit and CI build).
