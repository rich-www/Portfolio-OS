# Portfolio Operating System (`v3.20.8` | Schema `v3` | `IPS v1.4.8`)
## Quick Start & Setup Reference for Google Sheets

> **Full Step-by-Step Documentation Suite:**
> * **[Repository Overview (`README.md`)](../README.md)**
> * **[01 — Getting Started & Setup Guide](../docs/01_Getting_Started_&_Setup_Guide.md)**
> * **[02 — Operator Playbook & Cadence SOPs](../docs/02_Operator_Playbook_&_SOPs.md)**
> * **[03 — Open-Source Release & Privacy Guide](../docs/03_Open_Source_Release_&_Privacy_Guide.md)**
> * **[04 — AI Copilot & Local MCP Bridge Guide](../docs/04_AI_Copilot_&_MCP_Guide.md)**
> * **[05 — Switching from Betterment or Wealthfront](../docs/05_Switching_From_Betterment_or_Wealthfront.md)**

Follow these steps to bootstrap a new Portfolio Operating System workbook (10 structured tabs, with optional Simple 3-Tab View) or safely upgrade an existing live workbook.

---

> **Just want to look around first?** [Make a copy of the sample sheet](https://docs.google.com/spreadsheets/d/14J9FnNXbfWe2Cc7OzF-8D8T3Tbc1jBQnJ98NJYJ0Nlo/copy): it includes the engine and a fictional household. For your real accounts, follow the steps below in a new, blank spreadsheet.

### Step 1: Create a New Google Sheet
1. Open Google Chrome and go to [sheets.new](https://sheets.new) (or create a new Google Sheet inside your Google Drive folder: `/Household_Portfolio_OS/01_Operating_Workbook/`).
2. Name the spreadsheet: **`Household_Portfolio_OS_v1.4.8`**.

---

### Step 2: Open the Apps Script Editor
1. In the top menu bar of your Google Sheet, click **Extensions** $\rightarrow$ **Apps Script**.
2. A new tab will open with a code editor showing a default `function myFunction() {}`.
3. Select and delete all existing code inside `Code.gs`.

---

### Step 3: Paste the Portfolio OS Code
1. Open the [engine file as plain text](https://raw.githubusercontent.com/rich-www/Portfolio-OS/main/01_Operating_Workbook/Portfolio_OS_AppsScript_Bundle.js) (it is too large for GitHub's normal file view).
2. Select all (`Ctrl + A`) and Copy (`Ctrl + C`).
3. Paste (`Ctrl + V`) into the Apps Script editor.
4. Click the **Save** icon (floppy disk or `Ctrl + S`). Saving can take a few seconds.

---

### Step 4: Click "Set up Portfolio OS"
1. Switch back to your Google Sheet tab and reload the page (`F5`). A **`Portfolio OS`** menu appears with one item.
2. Click **`Portfolio OS`** $\rightarrow$ **`▶ Set up Portfolio OS (start here)`**.
3. *Google Permission Notice:* 
   * When prompted: select your Google account $\rightarrow$ click **Advanced** $\rightarrow$ click **Go to … (unsafe)** (your script project's name) $\rightarrow$ click **Allow**.
   *(Note: Google shows this for any script you add to your own sheet. The code runs only inside your own Google account. If nothing happens after you allow access, click **Set up Portfolio OS** again.)*
4. Choose **Yes** to load a fictional sample household and explore, or **No** to start empty with the setup wizard. Keep sample data and real data in separate spreadsheets.

---

### Step 5: Return to Your Sheet & Use the Verb-First `Portfolio OS` Menu
1. Switch back to your Google Sheet tab and refresh (`F5`).
2. In the top menu bar, you will see **`Portfolio OS`**:
   * **`▶ Do my routine`** — Calm 5-Stage Session Flow sidebar (`Sync -> Safety -> Orders -> AI Review -> Close`) with beginner brokerage click-by-click order cards, `"Take me there"` jumps, 1-click AI session prompt copy, and **`↩ Undo Last AI Proposal`**.
   * **`⚡ Today`** — Single surface for today's to-dos: External Paid Chat Prompt Builder (quick chips + per-card **`🤖 Ask AI Why`** + 1-click **`📋 Copy Full Prompt + Portfolio Context`** + dynamic `FULL_HOUSEHOLD` ↔ `CLIFF_PRESERVING` dropdown), **`📥 Apply Validated AI Proposal`** (checksum-verified Vanguard/IBKR/PDF lots, Guided IPS setup diffs, Governance memos & **`↩ Undo Last Proposal`**), `Wave plan` vs `Other cash & dividends`, & Paste-CSV drawer.
   * **`🤖 AI Copilot (full view)`** — Spacious modal workspace for External Paid Chat prompt building, persistent Claude Project / Gemini Gem / Custom GPT bundle copy, Live MCP Snapshot JSON export (`15` read tools, `4` resources, `7` prompts), and the **`3. Apply Validated AI Proposal`** round-trip drawer.
   * **`Get today's wave orders`** — Generates/refreshes Tab 09 wave order tickets and settled fill recap.
   * **`🔄 Sync & CSVs`** — **`Sync brokerage balances now`**, **`Import dropped brokerage lot CSVs`**, **`Verify taxable share totals`**, and **`Discover SimpleFIN account IDs`**.
   * **`⚙️ Settings & help`** — **`Household tax profile & AI privacy`**, **`Guided portfolio setup wizard`**, **`Switch Simple / Expert view (3 vs 10 tabs)`**, **`Confirm brokerage SpecID settings`**, **`System health, reconciliation & backup`**, **`Annual value, fee-savings & tax-alpha report`**, **`Install scheduled sync & email triggers`**, **`Upgrade layouts safely (keeps lots)`**, and **`Plain-English investing glossary`**.
   * **`All tools (advanced)`** — **`Manual fallback & tax tools`** (`Get my buy orders`, `Record a sale's gain/loss`, `Annual 1099-B & CPA tax pack`, `Send weekly check-in email now`, `.ics`, `SAFE_MODE`) plus **`Developer, templates & QA`** (`Backup accounts to private ScriptProperties`, `Load 5-min synthetic demo household`, `Verify public template readiness (dry-run)`, `Sanitize copy as public template`, **`Run core acceptance suite (T1-T260)`**, **`Run ingestion acceptance tests (I-1 to I-12)`**; never run `Build / reset workbook structure` after live lots are loaded).

---

### Step 6: Configure Script Properties (For Path A & Path B Ingestion)
In Apps Script (**Project Settings** -> **Script Properties**), add:
* `SIMPLEFIN_ACCESS_URL`: Your SimpleFIN Bridge Basic-Auth URL (`https://user:pass@beta-bridge.simplefin.org/simplefin`).
* `DRIVE_LOT_DROP_FOLDER_ID`: Google Drive Folder ID for `/02_Custodian_Lot_Drops/`.
* `DRIVE_ARCHIVE_FOLDER_ID`: Google Drive Folder ID for `/03_Monthly_Snapshots_&_Tax_Logs/Processed_CSVs/`.

---

### Step 7: Ongoing Administration & Maintenance (SimpleFIN & Custodian Sync)

Use this checklist whenever you add a new bank/brokerage account to SimpleFIN Bridge, re-link an institution, or rotate credentials:

#### A. Retrieving SimpleFIN Account IDs (`ACT-...`)
SimpleFIN's web portal only shows institution connections—it does **not** display `ACT-...` UUIDs in the UI. Retrieve them directly from your workbook:
1. In Google Sheets, click **`Portfolio OS` -> `🔄 Sync & CSVs` -> `Discover SimpleFIN account IDs`**.
2. A modal dialog displays every institution, account name, current balance, `ACT-...` ID, and its `02_Accounts_Master` match status (auto-backfilling blank matches by Custodian + last-4 digits).
3. **Optional PowerShell Check (Outside Google Sheets):**
   ```powershell
   $url = "PASTE_YOUR_SIMPLEFIN_ACCESS_URL_HERE"
   $u, $rest = ($url -replace '^https://','') -split '@', 2
   $pair = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($u))
   (Invoke-RestMethod -Uri "https://$rest/accounts?balances-only=1" -Headers @{Authorization="Basic $pair"}).accounts |
     Select-Object @{N='Org';E={$_.org.name}}, name, balance, id | Format-Table -AutoSize
   ```
   *(Never commit or paste `SIMPLEFIN_ACCESS_URL` into source files or chat logs).*

#### B. Registering a New or Re-Linked Account Permanently (Zero-PII Architecture)
1. Copy the `ACT-...` ID from **`Discover SimpleFIN account IDs`**.
2. Paste it into Column `O` (`SimpleFIN_Account_ID`) of **`02_Accounts_Master`** for the corresponding `Account_ID`.
3. Click **`Portfolio OS` -> `All tools (advanced)` -> `Developer, Privacy & QA` -> `Backup accounts to private ScriptProperties`** so your live `02_Accounts_Master` mappings are backed up privately in `LOCAL_HOUSEHOLD_JSON`.

#### C. Rotating a SimpleFIN Setup Token / Access URL
1. Claim the new Base64 Setup Token to obtain a fresh `https://user:pass@beta-bridge.simplefin.org/simplefin` Access URL.
2. In **Extensions -> Apps Script -> Project Settings -> Script Properties**, update `SIMPLEFIN_ACCESS_URL`.
3. Run **`Discover SimpleFIN account IDs`** followed by **`Sync brokerage balances now`** to confirm connectivity.

#### D. Resolving `SHARE_MISMATCH_ALERT` Banners
1. Export the official **Lot Details CSV** from Fidelity or Schwab and drop it into `/02_Custodian_Lot_Drops/` (or paste directly into **`⚡ Today` -> `Quick Fix: Paste Custodian Lot CSV`**).
2. Wait up to 15 minutes for the Drive Watchdog trigger, or click **`All tools (advanced)` -> `Sync, CSVs & Backups` -> `Import dropped brokerage lot CSVs`**.
3. Click **`Verify taxable share totals`** to confirm the status banner returns to green.

#### E. Satellite / Opportunistic Sleeve Management (`ACCT-TAX-02`)
Any non-policy stocks, ETFs, or options held in the Satellite / Opportunistic Sleeve inside `ACCT-TAX-02` require **zero manual exclude-list maintenance**:
1. **Automatic Policy-Universe Allowlist (`isCorePolicyTicker`):** Only IPS Core tickers (`VTI`, `VXUS`, `AVDV`, `ITOT`, `AVLV`, `AVUV`, `SCHR`, `SCHP`, `SGOV`), harvest partners (`SCHB`, `SPTM`, `IXUS`, `SPDW`, `SPEM`, `DISV`, `FNDC`), and Phase >51.1% value twins (`DFLV`, `DFSV`, `IEF`) participate in synthetic lots, custodian CSV lot imports, `SHARE_MISMATCH_ALERT` audits, and Core rebalancing.
2. **Executive Visibility Outside Investable Assets (`Option 1`):** Non-policy positions in `ACCT-TAX-02` automatically roll up into one aggregate row (`SATELLITE_SLEEVE`, `Tax_Bucket = Excluded_Satellite`) on `03_Holdings_&_Lots` and appear on `00_Executive_Dashboard` Row 21 (**`Excluded: Satellite Sleeve`**). They are excluded from `Total Investable Assets`, the `51.1%` taxable capacity calculation, and rebalance trades.
3. **Core vs. Satellite Cash Rule:** Because Fidelity sweeps uninvested cash into a single `SPAXX` core position, all uninvested cash in `ACCT-TAX-02` defaults to **Core Investable Cash** (`CASH_P4` / `CASH_CONTRIB` / `CASH_SETTLE`).
4. **Fiduciary Wash-Sale & Ticker Rule:** **Never** trade or hold IPS Core tickers or their Harvest Partners inside the Satellite Sleeve—IRS 61-day wash-sale and combined-slot rules apply at the taxable account level (`ACCT-TAX-02`), and overlapping tickers cannot be split cleanly between Core and Satellite.

#### F. Periodic `SpecID` / Cost-Basis Disposal Audit (90-Day Hard-Block & Post-Sale FIFO Detector)
Because SimpleFIN's API does not transmit custodian disposal settings (`FIFO` vs. `Specific ID`), Portfolio OS protects tax-lot selection with two automated layers:
1. **90-Day Attestation Hard-Block:** Every 90 days (at each quarterly review), eyeball your two Taxable brokerage settings—**Fidelity (`ACCT-TAX-02`) = `Tax-Sensitive` / `Specific ID`** and **Schwab (`ACCT-TAX-01`) = `Tax Lot Optimizer` / `High Cost`**—then click **`Portfolio OS` -> `⚙️ Settings & help` -> `Confirm brokerage SpecID settings`**. If `> 90` days pass without confirmation (or if `SpecID_Active` in `02_Accounts_Master` is `FALSE`), the Dashboard banner turns **Amber** and `03_WashSaleEngine.js` **hard-blocks** automated TLH recommendations until re-verified.
2. **Post-Sale CSV FIFO Anomaly Detector:** Whenever a new Custodian Lot CSV is dropped after a partial taxable sale, `detectFifoDisposalAnomaly()` checks whether the oldest lower-basis lot shrank while a newer higher-basis lot stayed untouched—alerting you immediately and logging `FIFO_ANOMALY_WARNING` to `08_Governance_&_Decision_Log` if a custodian ever silently reverted to `FIFO`.

---

### Verifying Compliance with All `215` Tests (`T1–T203` & `I-1–I-12`)
To verify your workbook setup is 100% compliant:
1. Click **`Portfolio OS` -> `All tools (advanced)` -> `Developer, Privacy & QA` -> `Run core acceptance suite (T1-T203)`** and confirm **203 / 203 PASS**.
2. Click **`Portfolio OS` -> `All tools (advanced)` -> `Developer, Privacy & QA` -> `Run ingestion acceptance tests (I-1 to I-12)`** and confirm **12 / 12 PASS**.

