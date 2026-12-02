# Portfolio Operating System (Portfolio OS)

**Invest like an automated robo-advisor in your own Google Sheet — with `$0` advisory fees, zero brokerage passwords, step-by-step brokerage order cards, and automatic IRS wash-sale protection.**

**Version:** `v3.20.2` (Schema `v3` | `IPS v1.4.8`) &nbsp;|&nbsp; **Test Suite:** `268` Core Tests + `12` Ingestion Tests (`280` total) + `30` Offline Evals &nbsp;|&nbsp; **AI Copilot:** External Paid Chat (`Claude` / `ChatGPT` / `Gemini`) + `15`-Tool MCP (`4` Resources, `7` Prompts, `mtime` Hot-Reload, 1-Click Undo & Annual Value Report) &nbsp;|&nbsp; **License:** Apache-2.0

---

## Why Switch From Betterment or Wealthfront?

| Feature | Betterment / Wealthfront (`0.25%/yr`) | Raw DIY Spreadsheet | **Portfolio OS (`$0/yr`)** |
| :--- | :--- | :--- | :--- |
| **Ongoing Advisory Fee** | `0.25%/yr` forever (`$1,250/yr` per `$500k`) | `$0/yr` | **`$0/yr`** (100% open-source Apache 2.0) |
| **Account Credentials & Ownership** | Proprietary custodian lock-in | Private spreadsheet | **Lives in your own Google Sheet** — zero brokerage write logins |
| **Setup & Everyday Experience** | Guided questionnaire + simple dashboard | Complex formulas you build yourself | **4-Step Setup Wizard + Simple 3-Tab View + `▶ Do my routine`** |
| **What to Buy & Clicks at Brokerage** | Automatic proprietary trades | Manual math & share guessing | **Step-by-step Fidelity / Schwab / Vanguard Limit order cards** |
| **IRS Wash-Sale & IRA Protection** | Single-broker only (misses spouse/401k) | Manual guesswork | **61-day Household + IRA/401(k)/HSA Firewall (`Rev. Rul. 2008-5`)** |
| **HSA, IRA & Rebalance-Only Guard** | Rigid account rules | Easy to over-contribute | **Automatic `§ 223` HSA / `§ 219(g)` IRA / Rollover eligibility check** |
| **In-Kind ACATS Migration** | N/A | Manual tracking | **Counts existing `VEA`/`VWO`/`SCHX`/`VTV` lots at `$0` tax cost** |

---

## 5-Minute Beginner Quickstart (No Coding or Investing Jargon Needed)

1. **Create your private spreadsheet & paste the engine:**
   - Open a blank Google Sheet ([sheets.new](https://sheets.new)) → **Extensions** → **Apps Script** → replace `Code.gs` with [`01_Operating_Workbook/Portfolio_OS_AppsScript_Bundle.js`](./01_Operating_Workbook/Portfolio_OS_AppsScript_Bundle.js) → **Save (`Ctrl+S`)**.
   - Run **`buildWorkbookStructure`** once, grant permissions for your Google account, and refresh (`F5`).
2. **Pick your mix & accounts in 3 minutes:**
   - Click **`Portfolio OS`** → **`⚙️ Settings & help`** → **`Guided portfolio setup wizard`**.
   - Choose **`Simple 3-Fund Index (VTI / VXUS / BND — Recommended)`** (or 5-ETF / 8-ETF Factor mixes), pick your timeline (`% Stocks`), pick your brokerage (**Fidelity**, **Schwab**, **Vanguard**, **IBKR**, **E\*Trade**), set your **Health Plan (HSA)** and **Trad/Rollover IRA (`Rebalance-Only` if needed)**, and leave **Simple 3-Tab View** checked.
   - Moving from Betterment or Wealthfront? Follow **[05 — Switching from Betterment or Wealthfront (Zero-Tax Guide)](./docs/05_Switching_From_Betterment_or_Wealthfront.md)** so you transfer shares in-kind with **`$0`** capital gains taxes.
3. **Run your calm weekly/monthly check-in — with Zero-Key External Paid Chat + Live Local MCP:**
   - Whenever cash arrives (or after Monday's **`Portfolio OS` 60-second check-in email**), click **`Portfolio OS` → `▶ Do my routine`** (5-stage session rail + 1-click AI session prompt + `↩ Undo Last AI Proposal`) or **`⚡ Today`** (action queue + per-card **`🤖 Ask AI Why`** + 1-click AI Prompt Builder + **`📥 Apply Validated AI Proposal`** drawer).
   - **External Paid Chat & `15`-Tool Local MCP (`v3.20.2` — zero API keys inside Google Sheets):** Click **`📋 Copy Full Prompt + Portfolio Context`** inside **`⚡ Today`** (or open **`🤖 AI Copilot (full view)`**) to paste a complete deterministic `HouseholdSnapshot_v1` pack (including `accountCashReconciliation`, `precomputedDigest` with `annualValueSummary` & `portfolioHygieneAudit`, `drawdownCoach`, and optional `fiAndOutsideContext`) into **Claude Pro/Max**, **ChatGPT Plus/Pro**, or **Gemini Advanced**, **or** connect **Claude Desktop / Gemini CLI / Cursor** to the zero-dependency **`15`-tool Local MCP Server** (`mcp/portfolio_os_mcp_server.js`) featuring **zero-click Drive auto-snapshot export (`latest_household_snapshot.json`) + `mtime` hot-reload**, `EngineResult` `facts[]` + `FactRef` grounding checks, **3-depth *"Why this trade?"*** (`Concept Library v1`, 51 reviewed cards), **`plan_tax_cliff_tradeoff_grid` (`$5k` steps across `ACA 400% FPL`, `IRMAA`, `§ 199A QBI` & `0% LTCG`)**, **`brokerExecutionSpec[]` Dual-MCP staging**, and **`FRACTIONAL_MAX_ORDER_USD` whole-share limit gating**. To bring structured AI work back into your sheet (e.g., Vanguard/IBKR/E\*Trade/Merrill/PDF lot normalization, Guided IPS setup updates, or Governance memos), paste the LLM's `PortfolioOS_AiProposal_v1` JSON into **`📥 Apply Validated AI Proposal`**, review the deterministic Old → New checksum diff, and click **`✓ Confirm & Apply`** (with **`↩ Undo Last Proposal`** ready anytime). Run **`Annual value, fee-savings & tax-alpha report`** under **`⚙️ Settings & help`** anytime to quantify fee savings (`0.25%` robo & 10-year compounded), TLH savings, and asset-location shield.
   - Stuck on any term (`Limit Order`, `Wash Sale`, `SpecID`, `ACATS`)? Open **`Portfolio OS` → `⚙️ Settings & help` → `Plain-English investing glossary`** or copy a 1-click prompt into your paid AI chat.

---

## Documentation Suite

1. **[01 — Getting Started & Setup Guide](./docs/01_Getting_Started_&_Setup_Guide.md):** Complete installation, 3-Tab Simple View vs 10-Tab Expert View, Fidelity/Schwab `SpecID` + `DRIP = OFF` hardening, and optional SimpleFIN + Drive CSV sync.
2. **[02 — Operator Playbook & Standard Operating Procedures (SOPs)](./docs/02_Operator_Playbook_&_SOPs.md):** Day-to-day playbooks using `▶ Do my routine`, `⚡ Today`, `Get today's wave orders`, `📅 Calendar & deadlines`, quarterly tax-loss harvesting, and life events.
3. **[03 — Open-Source Release, Privacy & Contributor Guide](./docs/03_Open_Source_Release_&_Privacy_Guide.md):** Privacy tiers, `BEGINNER_3_FUND` public template export, anonymized bug reports (`Export sanitized debug bundle`), and contributing annual tax packs.
4. **[04 — External Paid Chat & Local MCP Bridge Guide (`Claude`, `ChatGPT`, `Gemini` & `MCP`)](./docs/04_AI_Copilot_&_MCP_Guide.md):** Copy complete `HouseholdSnapshot_v1` prompt packs, use Drive `latest_household_snapshot.json` auto-sync + MCP `mtime` hot-reload, run all **`15` read tools** (including `$5k`-step `plan_tax_cliff_tradeoff_grid` & `portfolioHygieneAudit`), attach **`4` MCP resources** (`snapshot`, `ips-config`, `glossary`, `concepts`), use **`7` prompts** (including `normalize_custodian_statement`, `guided_ips_setup_interview`, `annual_value_and_tax_alpha_report` & `stage_with_broker_mcp`), and round-trip **`📥 Apply Validated AI Proposal`** with 1-click Undo.
5. **[05 — Switching from Betterment or Wealthfront (Zero-Tax ACATS Guide)](./docs/05_Switching_From_Betterment_or_Wealthfront.md):** In-kind transfer checklist, X-Ray of 14 legacy robo ETFs, fractional-ACATS wash-trap / HSA fee / Solo 401(k) `5500-EZ` guardrails, and avoiding surprise tax bills.
6. **[06 — AI Wealth Landscape & Dual-MCP Architecture Brief](./docs/06_AI_Wealth_Landscape_&_Architecture_Brief.md):** Why a deterministic Google Sheets + Dual-MCP (`Brain + Hands`) operating system complements emerging AI wealth startups without custody lock-in or black-box trade math.
7. **[Open-Source Quickstart & Safe Upgrade Guide](./docs/OPEN_SOURCE_QUICKSTART_AND_UPGRADE_GUIDE.md)** & **[Workbook Quick-Reference Card](./01_Operating_Workbook/README_Workbook_Setup.md)**.

---

## Institutional Architecture (Under the Hood)

Whether you stay in **Simple 3-Tab View** for a 3-Fund portfolio or switch to **Expert 10-Tab View** for a multi-account factor portfolio (`VTI`, `ITOT`, `VXUS`, `AVLV`, `AVUV`, `AVDV`, `SCHR`, `SCHP`), the same audited deterministic engine runs underneath:

```mermaid
flowchart TB
  subgraph L1["Layer 1: Dual-Path Read-Only Data Ingestion (Tabs 01–04)"]
    SF["Path A: SimpleFIN Bridge API (Daily 06:00 ET)\nBalances, 61d Transactions, 4-Bucket Cash & Synthetic Lots"]
    CSV["Path B: Google Drive Lot Watchdog (Every 15m) + ⚡ Today Paste CSV\nOfficial Fidelity & Schwab Lot CSVs + FIFO Anomaly Guard"]
    CFG["01_Policy_Config & 02_Accounts_Master\n2026 & 2027 Federal + 50-State+DC Tax Packs, FI Targets & Phase 0 Gates"]
  end

  subgraph L2["Layer 2: Deterministic Pure-Function Rule Engines (Tabs 05–07 & 09)"]
    M["02_MonthlyEngine\n5-Tier Waterfall, Whole-Share Rounding, Limit Collars & Beginner Order Cards"]
    W["03_WashSaleEngine\n61-Day Spousal/IRA Firewall, 3-Tier Partners, IRC § 246(c) & § 1091(d)"]
    R["04_RebalanceEngine\nSec 8 Bidirectional Cascade, 51.1% Capacity & Zero-Tax Qualified Solver"]
    P["05_SpecializedPlanners\nHSA/IRA Eligibility, § 199A QBI, Backdoor Roth, ACA 400% FPL, RMD/QCD, Stress Sim"]
  end

  subgraph L3["Layer 3: Guided Routine, ⚡ Today & Governance (Tabs 00 & 08)"]
    DASH["▶ Do my routine & ⚡ Today + 00_Executive_Dashboard\nStep-by-Step Routine Runner, Plain-English Glossary & 10 Live Charts"]
    GOV["08_Governance_&_Decision_Log\n13 Live IPS Guardrails, TWR vs. Real XIRR Attribution & SHA-256 Snapshots"]
  end

  L1 --> L2 --> L3
```

| Core Capability | What Portfolio OS Automates |
| :--- | :--- |
| **Guided Routine & Order Cards (`UX-01`, `U4`, `U5`, `U8`)** | Dedicated 1-step-at-a-time **`▶ Do my routine`** sidebar with progress tracking, Named-Range `"Take me there"` jumps (auto-unhiding tabs cleanly), plain-English ETF names, fidelity/Schwab/Vanguard click steps, and searchable glossary. |
| **Bidirectional Asset Location (`Sec 8`, `FEAT-06`)** | Places ordinary bonds in Pre-Tax IRA/401(k), growth/factor tilts in Roth/HSA, and low-drag global equity in Taxable — absorbing drift inside retirement accounts before touching taxable shares. |
| **HSA, IRA & 401(k) Eligibility Engine (`FEAT-25`)** | Enforces HDHP vs PPO/Medicare `§ 223` HSA limits (`$0` new deposits if ineligible), `§ 219(g)` workplace-plan deduction phaseouts, `§ 408(d)(2)` Rollover pro-rata traps, and `REBALANCE_ONLY` mode on legacy accounts. |
| **61-Day Household Wash-Sale Firewall (`FEAT-08`, `FEAT-09`)** | Prevents `Rev. Rul. 2008-5` IRA/HSA disallowances across all household accounts, routes buys through harvest partners, and checks `IRC § 246(c)` 61-day qualified dividend holds. |
| **Security & Privacy Controls (`OSS-01`–`OSS-05`, `v3.20.2`)** | Zero brokerage trading passwords and zero LLM API keys stored in Google Sheets; AI prompts & MCP default to `FULL_HOUSEHOLD` (stripping API keys, SimpleFIN URLs, SSNs & raw 8–12d numbers) with a 1-click dynamic dropdown for Zero-PII `CLIFF_PRESERVING` (`ACCT-*`, `1.0x` exact dollars), checksum-gated **`📥 Apply Validated AI Proposal`** + 1-click Undo, and **`Verify public template readiness (dry-run)`**. |

---

## Repository Structure

```text
├── 01_Operating_Workbook/
│   ├── Portfolio_OS_AppsScript_Bundle.js   # Single-file compiled Apps Script bundle (paste into Code.gs)
│   └── README_Workbook_Setup.md            # Condensed quick-reference & SimpleFIN maintenance notes
├── src/                                    # 14 Modular ES6/V8 source files (00 through 13)
│   ├── 00_Config.js                        # Config, 2026+2027 50-State+DC Tax Packs, FI/Outside Resolver & Hard-Secret Scanner
│   ├── 01_SheetBuilder.js                  # 10-Tab Workbook Builder, Dynamic FI Targets & 8-Chart Dashboard
│   ├── 02_MonthlyEngine.js                 # 5-Tier Waterfall, FRACTIONAL_MAX_ORDER_USD Gate, brokerExecutionSpec & 3-Depth Why
│   ├── 03_WashSaleEngine.js                # 61d Household Wash-Sale Firewall, § 246(c), § 1091(d) & Tax-Alpha Ledger
│   ├── 04_RebalanceEngine.js               # Sec 8 Location Cascade, Portfolio Hygiene Audit & Tax-Budgeted Solver
│   ├── 05_SpecializedPlanners.js           # FEAT-25 Eligibility, Tax-Cliff Trade-Off Grid, Backdoor Roth, ACA/IRMAA, DAF & RMD
│   ├── 06_CustomMenu.js                    # Pruned AI-First Menu, Guided Routine, ⚡ Today (Drawdown Coach + Teach-Once), Settings
│   ├── 07_TestHarness_T1_T14.js            # 244-Scenario Core Acceptance Suite (T1–T244)
│   ├── 08_IngestionEngine.js               # SimpleFIN + CSV Lot Engine, IngestionSource Port, Drive Auto-Snapshot & 1099-B Audit
│   ├── 09_TestHarness_Ingestion_I1_I5.js   # 12-Scenario Ingestion, Satellite, Emergency & FIFO Guard Suite (I-1–I-12)
│   ├── 10_StagedDeploymentEngine.js        # Generic DeploymentPlan Engine, Weekly Check-In & BrokerExecutionSpec Waves
│   ├── 11_SchemaMigrationsAndAdapters.js   # Schema v3 Migrations, 13 Domain Contracts (incl. EngineResult + BrokerExecutionSpec)
│   ├── 12_AiCopilotBridge.js               # Start-Here Conductor, FactRef Grounding, Drawdown Coach & HouseholdSnapshot_v1
│   └── 13_AiAgentCopilot.js                # External Paid Chat Settings Adapter & Deterministic 15-Tool EngineResult Dispatcher
├── core/
│   ├── concept_library.js                  # Dual-Host Concept Library v1 (51 Reviewed Cards with <=25/<=120/<=400 Word Caps)
│   ├── engine_registry.js                  # Canonical 15-Tool Read Registry (Gemini-Safe Schemas & Legacy Aliases)
│   └── load_core.js                        # Pure host-agnostic VM loader (OSS-07, zero Apps Script globals)
├── bin/
│   └── portfolio_os_cli.js                 # Headless ticket generation CLI (OSS-07)
├── schemas/
│   └── domain_contracts.schema.json        # JSON Schema Draft 2020-12 domain contracts (13 Contracts incl. EngineResult & BrokerExecutionSpec)
├── types/
│   └── portfolio-os.d.ts                   # TypeScript definitions matching schemas & pure core runtime
├── mcp/
│   └── portfolio_os_mcp_server.js          # Zero-dependency local stdio MCP Server (15 Tools, 4 Resources, 4 Prompts, mtime Hot-Reload)
├── taxpacks/
│   ├── 2026.json                           # Cited 2026 Federal + 50-State + DC Statutory Tax Pack (US-2026.v4)
│   └── 2027.json                           # Cited 2027 Federal + 50-State + DC Statutory Tax Pack (US-2027.v1)
├── viewer/
│   └── Portfolio_OS_Offline_Viewer.html    # Zero-network standalone HTML viewer for weekly backups & stress tests
├── scripts/
│   ├── build_bundle.ps1                    # Deterministic single-file bundle compiler (src/ -> Code.gs bundle)
│   ├── audit_zero_pii_repo.ps1             # Repo-wide Zero-PII & strict synthetic-suffix pre-publish gate
│   ├── release_train.ps1                   # OSS-09 release train, live-money freeze window & status stamper
│   └── export_clean_public_repo.ps1        # Single-commit clean-room GitHub public release exporter
├── tests/
│   ├── evals/                              # 30-Question Offline External-Chat & 14-Tool MCP Eval Suite (`npm run eval`)
│   └── run_headless_ci.js                  # Standalone Node V8 CI Runner (246/246 Tests, 30/30 Evals, MCP & PII Gate)
├── config_templates/                       # Zero-PII household & declarative IPS policy templates
├── fixtures/                               # Deterministic CI Golden Fixtures + 4-Archetype Replay Corpus
├── docs/                                   # Step-by-step Setup, Operator SOPs, Switching & Open-Source Privacy Guides
├── package.json                            # Zero-dependency npm test / eval / cli / build / audit / release scripts
├── NOTICE                                  # Apache-2.0 attribution & statutory tax/financial notice
└── LICENSE                                 # Apache License 2.0 + Financial, Tax & Legal Disclaimer
```

---

## Developer Build, CI & Zero-PII Verification

Whenever you edit any module inside `src/` or `core/`, rebuild `01_Operating_Workbook/Portfolio_OS_AppsScript_Bundle.js` and run the verification gates:

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/build_bundle.ps1
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/audit_zero_pii_repo.ps1
```

In Node.js (`>= 18`), run all `244 / 244` Core + `12 / 12` Ingestion tests (`256 / 256`), `30 / 30` offline External-Chat & MCP evals, `15`-tool / `4`-resource / `4`-prompt MCP server smoke checks, seeded invariant fuzzer, `2026`/`2027` tax-pack JSON parity, and the Zero-PII gate:

```bash
npm test
npm run eval
```

To stage a clean, single-commit open-source GitHub release folder (`Portfolio-OS-Public-Release`):

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/export_clean_public_repo.ps1 -Force
```

---

## License & Financial / Tax Disclaimer

Released under the [Apache License 2.0](./LICENSE) (see also [NOTICE](./NOTICE)). **Portfolio OS is for educational, informational, and personal record-keeping purposes only and does NOT constitute personalized financial, investment, tax, accounting, or legal advice.** Tax rules (`IRC § 1091`, `Rev. Rul. 2008-5`, `§ 246(c)`, `§ 223`, `§ 219(g)`, `§ 199A`, `§ 402(g)`, `§ 415(c)`), statutory brackets, and custodian trade settings depend on your individual facts and should be verified with a qualified CPA, EA, attorney, or fiduciary advisor before executing real-money transactions.
