# 02 — Operator Playbook & Standard Operating Procedures (SOPs) (`v3.13.5`)

**Purpose:** Plain-English, step-by-step checklists for running Portfolio OS day-to-day. Most weeks require **0–5 minutes** total.

---

## Everyday Workflow (Recommended for Most Users)

| When | Time | What to Click | What Happens |
| :--- | :---: | :--- | :--- |
| **Monday Morning (`07:00 ET`)** | **30 sec** | Read your **Weekly Check-In Email** | Subject tells you immediately: `"✅ Nothing to do this week"` (close email!) or `"N things (~M min)"`. |
| **Whenever Action Is Needed** | **3–5 min** | **`Portfolio OS` → `▶ Do my routine`** | Opens the **Guided Routine Sidebar**: 1 step at a time, progress bar, plain-English order cards with exact **Fidelity / Schwab / Vanguard** click steps, `"Take me there"` jump button (auto-unhides sheets even in Simple 3-Tab View), and `?` glossary tooltips. |
| **Power-User Workspace** | **3–5 min** | **`Portfolio OS` → `⚡ Today`** | Single surface for today's to-dos: `Wave plan` vs `Other cash & dividends`, Cash-Drag monitor, Paste-CSV drawer, 35-day Dividend & Dust radar, Pre-Transfer savings router, preview-only Lump-Sum comparator, and Zero-PII AI Copilot prompt builder. |
| **Stuck on a Term?** | **30 sec** | **`⚙️ Settings & help` → `Plain-English investing glossary`** | Search 22 plain-English investing definitions (`Limit order`, `Wash sale`, `SpecID`, `ACATS`, `Rebalance-Only`). |

---

## Master Menu Directory (`v3.9.0` Verb-First Paths)

| Routine / Event | Recommended Action Path | Where to Check in Sheet |
| :--- | :--- | :--- |
| **Daily / Weekly Check-In** | **`▶ Do my routine`** *(or Monday `07:00 ET` email)* | Guided Routine Sidebar (`🎉 You're all caught up!`) |
| **Deploy Cash or Monthly Deposit** | **`▶ Do my routine`** or **`All tools (advanced)` → `Money In & Rebalancing` → `Record a deposit` / `Get my buy orders`** | `05_Rebalance_&_Contribution_Engine` (Queue + Buy Tickets) |
| **Staged Lump-Sum Wave (T-1 / Trade Day)** | **`Portfolio OS` → `Get today's wave orders`** *(top-level action, or via button in `⚡ Today`)* | `09_Staged_Deployment_Plan` (`Sec 1` Plan & `Sec 2` Order Tickets / Fill Recap) |
| **Check HSA / IRA / 401(k) Eligibility** | **`⚙️ Settings & help` → `Check HSA, IRA & 401(k) contribution eligibility`** | Eligibility & `REBALANCE_ONLY` Modal |
| **Tax-Loss Harvesting & 30d Dividends** | **`All tools (advanced)` → `Tax-Loss Harvesting, Tax & Lifecycle` → `Check tax-loss harvesting`** | `06_TLH_&_Dividend_Router` (`Sec 1` & `Sec 2`) |
| **Quarterly Rebalance & Tax-Budgeted Taxable Swaps** | **`All tools (advanced)` → `Money In & Rebalancing` → `Check portfolio balance & tax-free swaps`** / **`Tax-budgeted Taxable rebalance solver`** + **`⚙️ Settings & help` → `Confirm brokerage SpecID settings`** | `05_Rebalance_&_Contribution_Engine` (`Sec 5 & 6`) |
| **Estate, HSA Receipts, Survivor & Unwind Planners** | **`All tools (advanced)` → `Tax-Loss Harvesting, Tax & Lifecycle` → `Estate & beneficiary readiness audit` / `HSA receipt reserve ledger` / `Survivor stress & Social Security optimizer` / `Concentrated position unwind planner`** | Modal & Private `ScriptProperties` |
| **Dec Tax / Backdoor Roth / Est Tax** | **`📅 Calendar & deadlines` → `Year-end tax & Solo 401(k) checklist`** & **`Backdoor Roth & Q4 estimated-tax guard`** | `07_Liquidity_&_Tax_Planners` + Checklist Modal |
| **Annual 1099-B & CPA Pack** | **`All tools (advanced)` → `Tax-Loss Harvesting, Tax & Lifecycle` → `Annual 1099-B & CPA tax pack`** | `04_Transactions_61d` + CPA Pack Dialog |

---

## SOP-01: Deploying Staged Lump-Sum Waves (`⚡ Today` + Tab 09 Workbench)

If you have `PHASE4_ACTIVE = TRUE` and a multi-wave deployment plan on `09_Staged_Deployment_Plan` (`⚡ Today` tells you whenever a wave action is due; Tab 09 holds the plan, tickets, and fill recap):

1. **One Business Day Before (`T-1` Check — 2 Minutes):**
   * Click **`Portfolio OS` → `Get today's wave orders`** (or click **`Get today's wave orders →`** inside `⚡ Today`; leave the prompt **blank** → **OK**).
   * Execute any yellow **`Prep-1` row** (e.g., selling money-market `SWVXX` or moving cash before `4:00 PM ET` on `T-1`).
2. **On Wave Morning (`10:00–11:30 AM ET` — 5 Minutes):**
   * Run **`Portfolio OS` → `Get today's wave orders`** once more at `10:00 AM ET` for fresh live limit collars.
   * Follow **`Order-1`, `Order-2`, ...** using the click-by-click custodian steps between **`10:00–11:30 AM ET`** (avoiding the volatile `09:30–09:45 ET` open and `15:45–16:00 ET` close).
3. **Next Morning (`T+1`):**
   * Daily `06:00 ET` SimpleFIN sync (or **`All tools (advanced)` → `Sync, CSVs & Backups` → `Sync brokerage balances now`**) automatically updates Tab 09 Column E and marks completed waves `COMPLETED`.
   * After your final wave (`Day 31`), switch `PHASE4_ACTIVE = FALSE` on `01_Policy_Config`, drop fresh Fidelity/Schwab Lot CSVs into `02_Custodian_Lot_Drops/`, and run **`Import dropped brokerage lot CSVs`** → **`Verify taxable share totals`** → **`Save governance snapshot`**.

---

## SOP-02: Monthly Cash Deposit Routine (`<= 5 Business Days`, ~4 Minutes)

1. **Click `Portfolio OS` → `▶ Do my routine`** *(or `⚡ Today`)*:
   * First check **`Where Should New Savings Go First?`**: Portfolio OS automatically checks your Emergency Reserve target, current health plan's **HSA eligibility (`§ 223`)**, **IRA eligibility (`§ 219(g)` / `§ 408A` / `REBALANCE_ONLY`)**, and **Solo 401(k) `§ 199A` tax bracket** before sending extra cash to Taxable Brokerage.
2. **When Settled Cash Appears:**
   * Inside **`▶ Do my routine`**, review your **Beginner Order Card** — it shows the plain-English ETF name, why Portfolio OS picked it (or why it diverted to a harvest partner like `IXUS` / `SCHB` to protect a tax-loss window), the Limit price, and collapsible **exact clicks at Fidelity, Schwab, or Vanguard**.
   * Place the order between **`10:00–11:30 AM ET`** and click **`✓ I did this — Next step`**.

---

## SOP-03: Settled Dividends (`<= 30 Calendar Days`)

Because **`DRIP = OFF`** on Taxable accounts, ETF dividends settle safely in cash instead of causing accidental 30-day wash sales:
1. Settled dividends appear automatically in **`▶ Do my routine`** and **`⚡ Today`** (*Other cash & dividends*).
2. Place the single Limit buy order shown within 30 calendar days (`10:00–11:30 AM ET`), then click **`✓ I did this — Next step`**.

---

## SOP-04: Quarterly Checkup, TLH & 90-Day `SpecID` Audit (~15 Minutes)

1. **Sync & Verify Share Totals:** Drop any newly traded Taxable Lot Details CSVs into `02_Custodian_Lot_Drops/` (or paste directly into **`⚡ Today` → `Quick Fix: Paste Custodian Lot CSV`**) and run **`All tools (advanced)` → `Sync, CSVs & Backups` → `Verify taxable share totals`** (`0` mismatches).
2. **Confirm `SpecID` (`90-day` governance lock):** Log into your brokerage for 60 seconds to verify `Tax-Sensitive` (Fidelity) or `Tax Lot Optimizer` (Schwab) is still set, then click **`⚙️ Settings & help` → `Confirm brokerage SpecID settings`** → **Yes**.
3. **Check Tax-Loss Harvesting (`All tools (advanced)` → `Check tax-loss harvesting`):**
   * Only harvest lots marked **`ELIGIBLE`** (checked across 61-day household accounts, `§ 246(c)` qualified dividend rule, and `TLH_MIN_NET_EV_USD`).
   * **Follow the exact `SpecID` instruction:** Choose **Specified Lots** *on the trade ticket before submitting* at Schwab, or **Specify Shares** *before T+1 settlement* at Fidelity, then buy the recommended harvest partner (`SCHB`, `IXUS`, `DISV`, or `75% SPDW + 25% SPEM`).
4. **Check Balance & Save Snapshot:** Run **`Check portfolio balance & tax-free swaps`** (`Tab 05 Sec 6` swaps bonds/equities inside IRAs/401k/HSA at `$0` tax if needed), then run **`All tools (advanced)` → `Sync, CSVs & Backups` → `Save governance snapshot`**.

---

## SOP-05: Year-End Tax Window (Dec 1–31) & Annual Review (Jan)

* **December (`📅 Calendar & deadlines`):**
  * Click **`Year-end tax & Solo 401(k) checklist`** to verify `§ 199A` QBI Pre-Tax vs Roth elections (`$403,500–$553,500` MFJ), HSA eligibility (`§ 223` / `§ 4973`), Solo/employer `§ 402(g)` limits (`$24,500` / `$32,500` / `$35,750`), and `0%` LTCG / ACA `400% FPL` (`$84,600`) headroom.
  * Click **`Backdoor Roth & Q4 estimated-tax guard`** to check Dec 31 Traditional IRA `§ 408(d)(2)` pro-rata exposure (and pre-Dec-31 Solo 401(k) roll-in path) plus `IRC § 6654` Q4 safe-harbor withholding.
* **February / Tax Season:** Click **`All tools (advanced)` → `Annual 1099-B & CPA tax pack`** to reconcile broker `1099-B` CSVs against Form `8949` and `§ 1091(d)` basis adjustments.
* **January Annual Update:** Update `ACWI_IMI_INTL_WEIGHT` if global weights shifted `> ±5%`, load any updated annual statutory tax pack via **`⚙️ Settings & help` → `Upgrade layouts safely (keeps lots)`**, and preview retirement glidepaths via **`Multi-year Roth & RMD glidepath`** or **`Crisis stress test & spending guardrails`**.

---

## SOP-06: Special Events & Continuity (`SAFE_MODE`)

* **Pre-59½ Cash Withdrawal (`Tab 07 Sec 1`):** Combines a highest-cost-basis Taxable sale (low/zero gain via `SpecID`) with an offsetting tax-free bond-to-stock swap inside Qualified accounts to raise spendable cash with zero `10%` early-withdrawal penalty.
* **Crisis Drawdown (`-35%` Trigger):** Keeps your asset-allocation targets locked (`ALLOCATION_FREEZE_ACTIVE = TRUE`), harvests tax losses cleanly across partner tiers, and buys depressed equities inside Qualified accounts tax-free.
* **Spouse / Successor Autopilot (`SAFE_MODE`):** Open **`⚙️ Settings & help` → `Successor runbook & SAFE_MODE`** for a plain-English 1-page household continuity checklist and simplified autopilot rules (`SAFE_MODE = TRUE` disables automated Taxable sells, TLH, and partner tickers).
