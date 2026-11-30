# Portfolio Operating System (Portfolio OS)

**Invest like an automated robo-advisor in your own Google Sheet — with `$0` advisory fees, zero brokerage passwords, step-by-step brokerage order cards, and automatic IRS wash-sale protection.**

**Version:** `v3.15.0` (Schema `v3` | `IPS v1.4.8`) &nbsp;|&nbsp; **Test Suite:** `226` Core Tests + `12` Ingestion Tests (`238` total) + `30` Offline Evals &nbsp;|&nbsp; **AI Copilot:** Claude, Gemini, OpenAI &amp; Grok &nbsp;|&nbsp; **License:** Apache-2.0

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
3. **Run your calm weekly/monthly check-in — with a Built-In 4-Provider AI Copilot:**
   - Whenever cash arrives (or after Monday's **`Portfolio OS` 60-second check-in email**), click **`Portfolio OS` → `▶ Do my routine`** (step-by-step) or **`⚡ Today`** (live AI Copilot + cash/wave queue).
   - **Use Either AI Mode (`v3.15.0`):** Connect an optional API key for **Anthropic Claude**, **Google Gemini**, **OpenAI ChatGPT API**, or **OpenRouter / xAI Grok** inside **`⚙️ Settings & help` → `AI Copilot, API keys & household profile`** (with versioned `AI_MODEL_PACK` presets and automatic deprecated-model migration) to chat live with all **18 deterministic tools** (`core/engine_registry.js`, `14` read/simulation + `4` 1-click **`[✓ Confirm & Apply]`** cards) — **or** click **`📋 Copy Full Prompt`** / open **`🤖 AI Copilot (full view)`** to paste a `HouseholdSnapshot_v1` context pack into **Claude Pro/Max**, **ChatGPT Plus/Pro**, **Gemini Advanced**, or the **`14`-tool Local MCP Server** at `$0` API cost. Prompts default to **Zero-PII `CLIFF_PRESERVING` (`1.0x` exact statutory dollars)** with automatic local name rehydration in your sheet UI (`FULL_HOUSEHOLD` opt-in available).
   - Stuck on any term (`Limit Order`, `Wash Sale`, `SpecID`, `ACATS`)? Open **`Portfolio OS` → `⚙️ Settings & help` → `Plain-English investing glossary`** or simply ask the Copilot.

---

## Documentation Suite

1. **[01 — Getting Started & Setup Guide](./docs/01_Getting_Started_&_Setup_Guide.md):** Complete installation, 3-Tab Simple View vs 10-Tab Expert View, Fidelity/Schwab `SpecID` + `DRIP = OFF` hardening, and optional SimpleFIN + Drive CSV sync.
2. **[02 — Operator Playbook & Standard Operating Procedures (SOPs)](./docs/02_Operator_Playbook_&_SOPs.md):** Day-to-day playbooks using `▶ Do my routine`, `⚡ Today`, `Get today's wave orders`, `📅 Calendar & deadlines`, quarterly tax-loss harvesting, and life events.
3. **[03 — Open-Source Release, Privacy & Contributor Guide](./docs/03_Open_Source_Release_&_Privacy_Guide.md):** Privacy tiers, `BEGINNER_3_FUND` public template export, anonymized bug reports (`Export sanitized debug bundle`), and contributing annual tax packs.
4. **[04 — AI Copilot & Local MCP Bridge Guide (Claude, Gemini, OpenAI & Grok)](./docs/04_AI_Copilot_&_MCP_Guide.md):** Set up the in-sheet 4-provider tool-calling AI Copilot (`18` tools from `core/engine_registry.js` + `[✓ Confirm & Apply]` cards, prompt caching & `AI_MODEL_PACK` presets) OR use 1-click `CLIFF_PRESERVING` (`1.0x` exact-dollar Zero-PII) copy for **Claude Pro / ChatGPT Plus / Gemini Advanced** and the **`14`-tool Local MCP Server** (`--snapshot` or `--live-url`).
5. **[05 — Switching from Betterment or Wealthfront (Zero-Tax ACATS Guide)](./docs/05_Switching_From_Betterment_or_Wealthfront.md):** In-kind transfer checklist, X-Ray of 14 legacy robo ETFs, and avoiding surprise tax bills.
6. **[Open-Source Quickstart & Safe Upgrade Guide](./docs/OPEN_SOURCE_QUICKSTART_AND_UPGRADE_GUIDE.md)** & **[Workbook Quick-Reference Card](./01_Operating_Workbook/README_Workbook_Setup.md)**.

---

## Institutional Architecture (Under the Hood)

Whether you stay in **Simple 3-Tab View** for a 3-Fund portfolio or switch to **Expert 10-Tab View** for a multi-account factor portfolio (`VTI`, `ITOT`, `VXUS`, `AVLV`, `AVUV`, `AVDV`, `SCHR`, `SCHP`), the same audited deterministic engine runs underneath:

```mermaid
flowchart TB
  subgraph L1["Layer 1: Dual-Path Read-Only Data Ingestion (Tabs 01–04)"]
    SF["Path A: SimpleFIN Bridge API (Daily 06:00 ET)\nBalances, 61d Transactions, 4-Bucket Cash & Synthetic Lots"]
    CSV["Path B: Google Drive Lot Watchdog (Every 15m) + ⚡ Today Paste CSV\nOfficial Fidelity & Schwab Lot CSVs + FIFO Anomaly Guard"]
    CFG["01_Policy_Config & 02_Accounts_Master\n2026 Federal + 50-State+DC Tax Pack, Security Metadata & Phase 0 Gates"]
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
| **Security & Zero-PII Guarantee (`OSS-01`–`OSS-05`, `LLM-04`)** | Zero brokerage trading passwords; all PII stays in your private Google Sheet & Apps Script `ScriptProperties` (`LOCAL_HOUSEHOLD_JSON`); AI prompts & MCP default to pseudonymous `CLIFF_PRESERVING` (`1.0x` exact dollars + local sheet rehydration) with hard-secret & PII leak-blocking. |

---

## Repository Structure

```text
├── 01_Operating_Workbook/
│   ├── Portfolio_OS_AppsScript_Bundle.js   # Single-file compiled Apps Script bundle (paste into Code.gs)
│   └── README_Workbook_Setup.md            # Condensed quick-reference & SimpleFIN maintenance notes
├── src/                                    # 14 Modular ES6/V8 source files (00 through 13)
│   ├── 00_Config.js                        # Config, 50-State+DC 2026 Tax Pack, Hard-Secret Scanner & Glossary
│   ├── 01_SheetBuilder.js                  # 10-Tab Workbook Builder, Non-Destructive Upgrader & 8-Chart Dashboard
│   ├── 02_MonthlyEngine.js                 # 5-Tier Waterfall, Limit Collars, Cash-Drag & Beginner Brokerage Order Cards
│   ├── 03_WashSaleEngine.js                # 61d Household Wash-Sale Firewall, § 246(c), § 1091(d) & Tax-Alpha Ledger
│   ├── 04_RebalanceEngine.js               # Sec 8 Location Cascade, Zero-Tax Qualified Solver & 401(k) Counter-Tilt
│   ├── 05_SpecializedPlanners.js           # FEAT-25 Eligibility, § 199A, Backdoor Roth, ACA/IRMAA, DAF, RMD & Stress Sim
│   ├── 06_CustomMenu.js                    # Pruned AI-First Menu, Guided Routine, ⚡ Today, AI Workspace & Settings Modal
│   ├── 07_TestHarness_T1_T14.js            # 226-Scenario Core Acceptance Suite (T1–T226)
│   ├── 08_IngestionEngine.js               # SimpleFIN + CSV Lot Engine, IngestionSource Port, Paste-CSV & 1099-B Audit
│   ├── 09_TestHarness_Ingestion_I1_I5.js   # 12-Scenario Ingestion, Satellite, Emergency & FIFO Guard Suite (I-1–I-12)
│   ├── 10_StagedDeploymentEngine.js        # Generic DeploymentPlan Engine, Weekly Check-In & Milestone Email Engine
│   ├── 11_SchemaMigrationsAndAdapters.js   # Schema v3 Migrations, OSS-07 Core Runtime Adapter, Fuzzer & ACATS
│   ├── 12_AiCopilotBridge.js               # Start-Here Conductor, HouseholdSnapshot_v1 Pack & Digest, .ics & Mobile Check-In
│   └── 13_AiAgentCopilot.js                # 4-Provider AI Copilot Agent (Anthropic/Gemini/OpenAI/Grok), Telemetry & Rehydration
├── core/
│   ├── engine_registry.js                  # Canonical 18-Tool Registry (14 Read MCP + 4 Stage, Gemini-Safe Schemas)
│   └── load_core.js                        # Pure host-agnostic VM loader (OSS-07, zero Apps Script globals)
├── bin/
│   └── portfolio_os_cli.js                 # Headless ticket generation CLI (OSS-07)
├── schemas/
│   └── domain_contracts.schema.json        # JSON Schema Draft 2020-12 domain contracts (11 Contracts incl. HouseholdSnapshot)
├── types/
│   └── portfolio-os.d.ts                   # TypeScript definitions matching schemas & pure core runtime
├── mcp/
│   └── portfolio_os_mcp_server.js          # Zero-dependency local stdio MCP Server (14 Read Tools, CLIFF_PRESERVING Default & Live-URL)
├── taxpacks/
│   └── 2026.json                           # Cited 2026 Federal + 50-State + DC Statutory Tax Pack (US-2026.v4)
├── viewer/
│   └── Portfolio_OS_Offline_Viewer.html    # Zero-network standalone HTML viewer for weekly backups & stress tests
├── scripts/
│   ├── build_bundle.ps1                    # Deterministic single-file bundle compiler (src/ -> Code.gs bundle)
│   ├── audit_zero_pii_repo.ps1             # Repo-wide Zero-PII & strict synthetic-suffix pre-publish gate
│   ├── release_train.ps1                   # OSS-09 release train, live-money freeze window & status stamper
│   └── export_clean_public_repo.ps1        # Single-commit clean-room GitHub public release exporter
├── tests/
│   ├── evals/                              # 30-Question Offline Eval Harness (`npm run eval`) + Manual Live Runner (`eval:live`)
│   └── run_headless_ci.js                  # Standalone Node V8 CI Runner (238/238 Tests, 30/30 Evals, 14-Tool MCP Smoke & PII Gate)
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

In Node.js (`>= 18`), run all `226 / 226` Core + `12 / 12` Ingestion tests (`238 / 238`), `30 / 30` recorded offline Copilot evals, `14`-tool MCP server smoke checks, seeded invariant fuzzer, tax-pack JSON parity, and the Zero-PII gate:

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
