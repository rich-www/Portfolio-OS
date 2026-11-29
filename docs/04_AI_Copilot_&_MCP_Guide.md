# 04 — AI Copilot & Local MCP Bridge Guide (`v3.13.2` — Claude, Gemini & ChatGPT)

**Purpose:** Connect Portfolio OS cleanly to **Claude**, **Gemini**, or **ChatGPT** without exposing brokerage credentials, real account numbers, emails, or SSNs — while keeping 100% of math, tax brackets, `SpecID` lot picking, HSA/IRA eligibility, and 61-day wash-sale firewalls deterministic inside Portfolio OS.

---

## Core Design Principle: Deterministic Math First, AI Explanation Second

Never ask an AI chat window to invent capital-gains tax math, check 61-day cross-account wash-sale overlaps by hand, or guess which tax lot to sell. Instead:
1. **Portfolio OS computes the exact numbers & constraints** (`evaluateGuidedRoutineSteps`, `evaluateOperatorNextSteps`, `generateInlineCockpitOrderTicket`, `evaluateAccountContributionEligibility`, `evaluateWashSaleAndTlh`).
2. **Every outbound payload runs through `scanForPiiLeaks()` + `scanForNonSyntheticAccountSuffixes()`** before leaving your browser.
3. **Claude / Gemini / ChatGPT acts as your interactive advisor & workflow coach** grounded in that verified JSON snapshot.

---

## Tier 1 — 1-Click Zero-PII Prompt Builder (Inside `⚡ Cockpit`)

Works with **zero CLI setup** on **claude.ai**, **gemini.google.com**, or **chatgpt.com**:
1. Open **`Portfolio OS` → `⚡ Cockpit`**.
2. Expand **`🤖 Ask Claude / Gemini / ChatGPT (Zero-PII)`**.
3. Pick a privacy level:
   - **`Exact Tax Cliffs (Zero-ID)` (`CLIFF_PRESERVING`):** Strips account numbers, SimpleFIN UUIDs, names, and emails, while keeping exact dollars so fixed statutory cliffs (`$84,600` ACA `400% FPL`, `$403,500` `§ 199A`, `$24,500` `§ 402(g)`) stay exact.
   - **`Scaled 0.418x` (`HOMOMORPHIC_SCALED`):** Hides your real net worth by scaling all shares, cash, and dollars by `0.418x` while keeping `100%` of portfolio weights, drift `%`, and unrealized `% G/L` mathematically invariant.
4. Pick a prompt template (*Guide Today's Steps*, *Explain Guardrails*, *What-If Scenario Coach*, *CSV / 1099-B Reconcile Help*, or *Plain-English Spouse Brief*), click **`Generate Safe AI Prompt + Context`**, and paste into your AI chat.

---

## Tier 2 — Persistent Claude Project / Gemini Gem / ChatGPT Project

1. Click **`Portfolio OS` → `⚙️ Settings & help` → `AI Copilot & Claude/Gemini project pack`**.
2. Copy **`01_Portfolio_OS_AI_System_Instructions.md`** into your **Claude Project**, **Gemini Gem**, or **ChatGPT Project** instructions.
3. Attach/refresh **`02_Sanitized_Portfolio_State.json`** monthly or quarterly.

---

## Tier 3 — Live Tool Calling via Local Read-Only MCP Server (`15` Tools, Zero npm Packages)

Claude Desktop, Gemini CLI, and Cursor can invoke Portfolio OS's deterministic V8 engines directly over `stdio` JSON-RPC using your Weekly Zero-PII JSON Backup (`Portfolio_OS_Backup_*.json`) — or the built-in Synthetic Demo Household if no `--snapshot` flag is passed:

1. `pos_get_next_steps` — Live `evaluateOperatorNextSteps()` 4-state Start-Here Conductor.
2. `pos_simulate_cash_inflow` — Pre-transfer savings router + whole-share / Fidelity Basket `%` ticket simulation.
3. `pos_check_wash_firewall` — 61-day Household Wash-Sale scanner, `§ 246(c)` ex-div check & employer 401(k) index conflicts.
4. `pos_simulate_tax_lifecycle` — `0%` LTCG/Roth optimizer + ACA `400% FPL` cliff + Charitable DAF stock lot arbitrage.
5. `pos_run_stress_test` — Historical 2000/2008/2022/Factor-Lag/1973 crisis stress tests + Guyton-Klinger guardrails.
6. `pos_get_distribution_and_dust_radar` — Forward 35-day `ESTIMATED_UPCOMING` dividends, clock-safe batching & residual dust sweep.
7. `pos_simulate_multi_year_roth_glidepath` — Multi-year (`Current -> 85`) ACA `400% FPL` bridge, Roth conversion & RMD/IRMAA glidepath solver.
8. `pos_list_portfolio_archetypes` — Guided Zero-JSON presets (`3-Fund Boglehead`, `5-ETF Core+SCV`, `8-ETF IPS v1.4.8`, `55/45 Defensive`).
9. `pos_check_backdoor_roth_and_est_tax` — Per-spouse Backdoor Roth pro-rata (`§ 408(d)(2)`) / Solo 401(k) roll-in check + `§ 6654` quarterly estimated-tax safe-harbor planner.
10. `pos_check_contribution_eligibility` — HSA (`§ 223` HDHP/Medicare/FSA), Traditional/Roth IRA (`§ 219(g)` / `§ 408A`) & `REBALANCE_ONLY` check, plus Betterment/Wealthfront ACATS migration plan.
11. `pos_get_guided_routine_and_glossary` — Step-by-step beginner **`▶ Do my routine`** checklist, searchable plain-English glossary lookup, and beginner brokerage click-by-click order cards.
12. `pos_check_fill_attribution_and_robo_exit` — Ticket-to-Fill Attribution & Off-Plan Trade Detector (`FEAT-18`) plus multi-year Robo-Exit Tax-Cost & Consolidation Planner (`FEAT-26`).
13. `pos_export_deadlines_ics_and_fuzz_check` — RFC 5545 `.ics` Deadlines Calendar feed (`UX-07`) plus multi-archetype seeded invariant fuzzer (`OSS-06` `I1`–`I7`).
14. `pos_check_estate_hsa_and_survivor` — Redacted Estate & Beneficiary readiness audit (`FEAT-20`), HSA deferred-reimbursement receipt ledger (`FEAT-21`), and Survivor Transition (`§ 1014` step-up & widow penalty, `FEAT-19`).
15. `pos_optimize_ss_taxable_rebal_and_unwind` — Tax-Budgeted Taxable Rebalance solver (`FEAT-22`), Social Security `9x9` claiming + `§ 86` tax-torpedo optimizer (`FEAT-24`), and Concentrated Position Multi-Year Unwind scheduler (`FEAT-23`).

### Tier 4 — Pure Headless Core & CLI (`OSS-07`)

Use `core/load_core.js` (zero Apps Script globals), `schemas/domain_contracts.schema.json` (JSON Schema Draft `2020-12`), `types/portfolio-os.d.ts`, and the headless ticket CLI:

```bash
node bin/portfolio_os_cli.js tickets --household fixtures/golden/BOGLEHEAD_3_FUND/baseline.json --asof 2026-12-17
```

### Example `claude_desktop_config.json` / Gemini CLI / Cursor MCP Entry

```json
{
  "mcpServers": {
    "portfolio-os": {
      "command": "node",
      "args": [
        "/path/to/Portfolio-OS-Public-Release/mcp/portfolio_os_mcp_server.js",
        "--snapshot",
        "/path/to/Portfolio_OS_Backup_Latest.json"
      ]
    }
  }
}
```
