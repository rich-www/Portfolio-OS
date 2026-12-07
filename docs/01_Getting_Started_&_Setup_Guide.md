# 01 — Getting Started & Setup Guide (`v3.20.8`)

**Audience:** Both **brand-new DIY investors** switching from Betterment/Wealthfront (start in Simple 3-Tab View in ~10 minutes) and **advanced household operators** running multi-account tax-aware workflows.

---

## Quick Choice: Simple 3-Tab View vs. Expert 10-Tab View

When Portfolio OS sets up your Google Sheet, it creates all **10 tabs**, while **`UI_MODE = SIMPLE`** hides the 7 deep calculation sheets so you only see the 3 everyday tabs:

| Mode | Visible Tabs | Who Should Use It | How to Switch Anytime |
| :--- | :--- | :--- | :--- |
| **Simple View (Recommended Starter)** | `00_Executive_Dashboard`, `02_Accounts_Master`, `03_Holdings_&_Lots` *(plus `09_Staged_Deployment_Plan` only when phasing in a lump sum)* | **New adopters & 3-Fund investors** who just want to click **`▶ Do my routine`** | **`Portfolio OS` → `⚙️ Settings & help` → `Switch Simple / Expert view (3 vs 10 tabs)`** |
| **Expert View (All 10 Tabs)** | Adds `01_Policy_Config`, `04_Transactions_61d`, `05_Rebalance_&_Contribution_Engine`, `06_TLH_&_Dividend_Router`, `07_Liquidity_&_Tax_Planners`, `08_Governance_&_Decision_Log`, `09_Staged_Deployment_Plan` | **Advanced operators & tax-planning power users** | Same menu toggle anytime — all background formulas stay 100% live in both modes! |

<details>
<summary>Inspect all 10 Workbook Tabs in Expert View</summary>

| Tab Name | Layer | Purpose & Who Edits It |
| :--- | :--- | :--- |
| **`00_Executive_Dashboard`** | Layer 3 (Navy) | **Portfolio Overview:** Strategy Casting Matrix, Total Portfolio Value, Passive Income Strip, Action-Clock Strip, and 10 live charts. |
| **`01_Policy_Config`** | Layer 1 (Light Blue) | **Policy & Prices:** Strategic parameters (`CFG_PARAMS`), Slot/Partner Matrix (`CFG_STRATEGY_MATRIX`), Employer Plan Proxies (`Table 1C`), and Live/Fallback Prices (`Table 1D`). |
| **`02_Accounts_Master`** | Layer 1 (Light Blue) | **Accounts List:** Household accounts, tax buckets (`Taxable`, `Tax-Deferred`, `Tax-Free`, `Emergency_Reserve`), Phase 0 gate checkboxes, and SimpleFIN `ACT-...` IDs. |
| **`03_Holdings_&_Lots`** | Layer 1 (Light Blue) | **Investments & Tax Lots:** Tax-lot cost basis for Taxable ETFs, aggregate positions for Qualified/Emergency accounts, cash rows, and `§ 1091(d)` wash-sale basis columns (`U:W`). |
| **`04_Transactions_61d`** | Layer 1 (Light Blue) | **61-Day Transaction Radar:** Rolling `BUY` / `SELL` / `DRIP` / `DEP_CONTRIB` / `DIV_CASH` ledger with `5-BDay` and `30-CDay` deployment clocks. |
| **`05_Rebalance_&_Contribution_Engine`** | Layer 2 (Grey) | **Contribution & Rebalance Engine:** 5-Tier Surplus Waterfall, Order Tickets, Bidirectional Location Cascade, and Zero-Tax Qualified Rebalance Trades. |
| **`06_TLH_&_Dividend_Router`** | Layer 2 (Grey) | **Tax-Loss Harvesting & Dividend Router:** 61-day Wash-Sale / `§ 246(c)` TLH scanner with `SpecID` sell tickets and `30-CDay` settled dividend tickets. |
| **`07_Liquidity_&_Tax_Planners`** | Layer 2 (Grey) | **Tax & Retirement Planners:** Pre-59.5 Synthetic Withdrawal, `§ 199A` QBI SSTB corridor, `0% LTCG` / Roth / ACA `400% FPL`, `§ 402(g)` switchover, DAF, RMD/QCD, and Stress Sim. |
| **`08_Governance_&_Decision_Log`** | Layer 3 (Navy) | **Audit Log & Scoreboard:** Immutable Decision Log & `SHA-256` Snapshots (`Cols A:G`), `13/13` Live IPS Guardrails, `TWR` vs `XIRR`, and `0.25%` Robo Fee Avoided scoreboard. |
| **`09_Staged_Deployment_Plan`** | Layer 2 (Forest Green) | **Wave Plan & Order Tickets Workbench:** Holds your multi-wave deployment plan, generated order tickets, and settled fill recap (`⚡ Today` tells you when a wave action is due). |

</details>

---

## Part 1: 10-Minute Core Installation

> **Just want to look around first?** [Make a copy of the sample sheet](https://docs.google.com/spreadsheets/d/14J9FnNXbfWe2Cc7OzF-8D8T3Tbc1jBQnJ98NJYJ0Nlo/copy): it includes the engine and a fictional household, so you can open **Portfolio OS → ⚡ Today** right away. For your real accounts, follow the steps below in a new, blank spreadsheet.

### Step 1.1 — Create Your Google Sheet & Folder Hierarchy
1. In Google Drive, create a dedicated private folder (e.g., `/Household_Portfolio_OS/`) with three subfolders:
   * `01_Operating_Workbook/`
   * `02_Custodian_Lot_Drops/`
   * `03_Monthly_Snapshots_&_Tax_Logs/Processed_CSVs/`
2. Inside `01_Operating_Workbook/`, create a new blank Google Sheet ([sheets.new](https://sheets.new)) and name it **`Household_Portfolio_OS`**.

### Step 1.2 — Load the Apps Script Engine
1. In your Google Sheet, click **Extensions** → **Apps Script**.
2. Delete the placeholder `function myFunction() {}` inside `Code.gs`.
3. Open the [engine file as plain text](https://raw.githubusercontent.com/rich-www/Portfolio-OS/main/01_Operating_Workbook/Portfolio_OS_AppsScript_Bundle.js), copy the entire file (`Ctrl+A`, `Ctrl+C`), paste it into `Code.gs` (`Ctrl+V`), and click **Save** (`Ctrl+S`). The file is large, so saving can take a few seconds.
   * *Optional developer CLI workflow:* Manage `src/*.js` directly via `@google/clasp` (`clasp push`).
4. Under **Project Settings (⚙️)**, set the Apps Script project timezone to **`America/New_York`** (`Eastern Time`) so trading windows and `06:00 ET` syncs align with US market hours.

### Step 1.3 — Initialize Your Workbook (First-Time Setup Only)
1. Switch back to your Google Sheet and reload the page (**`F5`**). A **`Portfolio OS`** menu appears with one item: **`▶ Set up Portfolio OS (start here)`**. Click it.
2. Grant permissions for your Google account (choose account → **Advanced** → **Go to … (unsafe)**, which shows your script project's name → **Allow**). The "Google hasn't verified this app" warning appears for any script you add to your own sheet; the code runs only inside your account. If nothing happens after you allow access, click **Set up Portfolio OS** again.
3. Choose **Yes** to explore with a fictional sample household, or **No** to start empty and open the setup wizard (Step 1.4). Use a separate spreadsheet for your real accounts rather than converting the sample one. You will then see the full, AI-first **`Portfolio OS`** menu at the top:
   * **`▶ Do my routine`** — Step-by-step guided routine sidebar
   * **`⚡ Today`** — What to do now: live cash/wave queue, Paste-CSV drawer, & embedded multi-turn AI Copilot (`Ask AI` + `1-click Copy Full Prompt`)
   * **`🤖 AI Copilot (full view)`** — Spacious full-screen AI workspace + Claude Project / Gemini Gem bundle + Live MCP snapshot exporter
   * **`Get today's wave orders`** — Generates/refreshes Tab 09 wave order tickets and fill recap
   * **`🔄 Sync & CSVs`** — SimpleFIN sync, Drive Lot CSV drop import, taxable share verification & SimpleFIN account discovery
   * **`⚙️ Settings & help`** — AI Copilot API keys & Household Profile, Setup Wizard, Simple/Expert view toggle, `SpecID` check, Health/Backup, Triggers, Safe Layout Upgrade & Plain-English Glossary
   * **`All tools (advanced)`** — Manual fallback triggers & QA test runners (`268` Core + `12` Ingestion)

> [!CAUTION]
> **Never run `All tools (advanced) → Developer, Privacy & QA → Build / reset workbook structure` once live lots are loaded!** That action factory-resets all tabs behind a `"type RESET"` confirmation prompt. Whenever you update `Code.gs` in the future, always click **`Portfolio OS` → `⚙️ Settings & help` → `Upgrade layouts safely (keeps lots)`** — it upgrades formulas, Named Ranges, and charts while preserving 100% of your Accounts (`Tab 02`), Tax Lots (`Tab 03`), Transactions (`Tab 04`), and Decision Logs (`Tab 08 Cols A:G`).

### Step 1.4 — Configure Your Mix & Accounts (4-Step Guided Wizard)
1. Click **`Portfolio OS` → `⚙️ Settings & help` → `Guided portfolio setup wizard`**.
2. **Step 1 — Pick Style & Brokerage:** Choose `Simple 3-Fund Index (VTI / VXUS / BND — Recommended)` (or 5-ETF / 8-ETF Institutional IPS v1.4.8 / 55-45 Defensive), pick your stock/bond risk level, primary brokerage (`Fidelity`, `Schwab`, `Vanguard`, `IBKR`, `E*Trade`), and state + filing status.
3. **Step 2 — Check Health Plan & IRA Eligibility:** Choose your health plan (`PPO / HMO / Medicare` sets new HSA room to `$0` automatically; `HDHP` unlocks `§ 223` limits) and mark any Traditional / Rollover IRA as **`Existing Balance Only (Rebalance Only)`** if workplace 401(k)/income rules block new IRA deposits.
   * Verify anytime via **`Portfolio OS` → `⚙️ Settings & help` → `Check HSA, IRA & 401(k) contribution eligibility`**.
4. **Step 3 — Enter Starting Balances:** Type quick lines (`Roth, VTI, 18000`) or paste your brokerage CSV later inside **`⚡ Today`**.
   * Want to explore with fake numbers first? Use **`Portfolio OS` → `All tools (advanced)` → `Developer, Privacy & QA` → `Load 5-min synthetic demo household`**.
5. **Step 4 — Safety Check & Simple Mode:** Check `DRIP = OFF` + `SpecID` confirmation and leave **`Start in Simple 3-Tab View`** checked → click **`1. Preview Plan`** → **`2. Apply Setup`**.

---

## Part 2: Mandatory Brokerage Safety Settings (`DRIP = OFF` & `SpecID`)

Before Portfolio OS recommends Taxable sells or automated monthly deposits, confirm **2 quick settings** at your brokerage (and check Columns `H:L` = `TRUE` on `02_Accounts_Master` so `Col N` reads **`CLEARED`**):

### A. Fidelity Brokerage (`Taxable` & `IRAs/HSA`)
1. **Cost Basis Disposal (`Col H: SpecID_Active`):**
   * Fidelity.com → **Accounts & Trade** → **Account Features** → **Brokerage & Trading** → **Cost Basis Information Tracking**.
   * Set ETFs/Stocks disposal method to **`Tax-Sensitive`** (or choose **Specify Shares** on individual sell tickets before `T+1` settlement).
2. **Turn Off Dividend Reinvestment (`Col I: DRIP_Disabled`):**
   * **Accounts & Trade** → **Account Features** → **Dividends and Capital Gains** → set ETFs to **`Deposit to Core Account`** (cash).
3. **Turn Off Auto ETF Buys (`Col J: Auto_ETF_Buys_Disabled`):**
   * Keep recurring *cash* bank transfers if you like, but disable automatic *ETF/Basket purchases* so Portfolio OS can steer around wash sales.

### B. Charles Schwab (`Taxable` & `IRAs`)
1. **Cost Basis Disposal:** Profile → **Account Settings** → **Cost Basis Method** → **`Tax Lot Optimizer`** (or `High Cost`), and select **`Specified Lots`** ON the order ticket before submitting sales.
2. **Turn Off `DRIP`:** Trade → **DRIP (Dividend Reinvestment)** → set all ETFs to **`No`**.

### C. Employer 401(k) Check (`Col K`) & 90-Day Attestation
1. If you have an employer 401(k), verify via **`All tools (advanced)` → `Money In & Rebalancing` → `Employer 401(k) counter-tilt advisor`** so your 401(k) fund does not duplicate a Taxable ETF index (e.g., S&P 500 `FXAIX` is `APPROVED`, while CRSP Total Stock `VTSAX` is blocked alongside Taxable `VTI`).
2. Click **`Portfolio OS` → `⚙️ Settings & help` → `Confirm brokerage SpecID settings`** → **Yes** to start the 90-day timer.

---

## Part 3: Optional Automated SimpleFIN Sync & Verification

You can always update balances manually or paste CSVs inside **`⚡ Today`**. To enable hands-free daily syncing:

1. Get a read-only [SimpleFIN Bridge](https://beta-bridge.simplefin.org/) Access URL and copy Drive Folder IDs for `02_Custodian_Lot_Drops/` and `Processed_CSVs/`.
2. Add three **Script Properties** in **Extensions → Apps Script → Project Settings (⚙️)**:
   * `SIMPLEFIN_ACCESS_URL` = `https://...`
   * `DRIVE_LOT_DROP_FOLDER_ID` = `<your-drop-folder-id>`
   * `DRIVE_ARCHIVE_FOLDER_ID` = `<your-archive-folder-id>`
3. In Google Sheets, run **`Portfolio OS` → `All tools (advanced)` → `Sync, CSVs & Backups`**:
   * **`Discover SimpleFIN account IDs`** (auto-maps by custodian + last-4 digits)
   * **`Sync brokerage balances now`**
   * Drop Fidelity/Schwab Lot Details CSVs into `02_Custodian_Lot_Drops/` and run **`Import dropped brokerage lot CSVs`** → **`Verify taxable share totals`**.
4. Install automation: **`Portfolio OS` → `⚙️ Settings & help` → `Install scheduled sync & email triggers`** (`06:00 ET` daily sync, `07:00 ET` check-ins & wave briefings, `15-min` CSV Watchdog, and Sunday `05:00 ET` Zero-PII JSON backup).
5. Run the full verification suites under **`Portfolio OS` → `All tools (advanced)` → `Developer, Privacy & QA`**:
   * **`Run core acceptance suite (T1-T203)`** → **`203 / 203 PASS`**
   * **`Run ingestion acceptance tests (I-1 to I-12)`** → **`12 / 12 PASS`**

5. **Optional AI Copilot Setup (2 Minutes — Workflow A or B):**
   * **In-Sheet AI Copilot (Anthropic Claude, Google Gemini, OpenAI, OpenRouter/xAI Grok):** Click **`Portfolio OS` → `⚙️ Settings & help` → `AI Copilot, API keys & household profile`**, paste your API key (stored privately in `ScriptProperties`), verify your **Household Tax & Demographic Profile**, and click **`🔌 Test Connection`**.
   * **Paid Web Chat (`Claude Pro / ChatGPT Plus / Gemini Advanced`) or Local MCP:** Skip API keys completely — use **`📋 Copy Full Prompt`** inside **`⚡ Today`** or export your Project Pack / MCP Snapshot inside **`🤖 AI Copilot (full view)`**. See **[04 — AI Copilot & Local MCP Bridge Guide](./04_AI_Copilot_&_MCP_Guide.md)**.

Done! Proceed to **[02 — Operator Playbook & SOPs](./02_Operator_Playbook_&_SOPs.md)** or simply click **`Portfolio OS` → `▶ Do my routine`**.
