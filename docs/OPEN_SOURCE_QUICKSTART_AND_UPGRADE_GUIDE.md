# Open-Source Quickstart & Non-Disruptive Upgrade Guide (`v3.20.8`)

Welcome to **Portfolio OS** (`IPS v1.4.8` | Schema `v3`). You can start in **Simple 3-Tab View** with the **3-Fund Boglehead** starter in ~5 minutes, test everything safely with a **5-Minute Synthetic Demo Household**, or upgrade an existing live workbook without losing a single tax lot.

---

## Option A: 5-Minute Setup (Zero CLI Required)

1. **To explore first:** [make a copy of the sample sheet](https://docs.google.com/spreadsheets/d/14J9FnNXbfWe2Cc7OzF-8D8T3Tbc1jBQnJ98NJYJ0Nlo/copy) and click **`Portfolio OS -> ⚡ Today`**. It comes with a fictional household. For your own accounts, continue below in a new, blank spreadsheet.
2. Create a blank **Google Sheet** ([sheets.new](https://sheets.new)), open **Extensions -> Apps Script**, delete `myFunction() {}` inside `Code.gs`, paste the [engine file (plain text)](https://raw.githubusercontent.com/rich-www/Portfolio-OS/main/01_Operating_Workbook/Portfolio_OS_AppsScript_Bundle.js), press **Ctrl+S**, and reload the sheet (**F5**).
3. In your sheet, click **`Portfolio OS -> ▶ Set up Portfolio OS (start here)`** and grant permissions for your Google account (if nothing happens after you allow access, click it again).
4. Choose **Yes** to explore a fictional sample household right away, or **No** to open the **Guided portfolio setup wizard** and configure your ETF mix, health-plan HSA eligibility, `Rebalance-Only` IRAs, and **Simple 3-Tab View**. Keep sample data and real data in separate spreadsheets.
5. Click **`Portfolio OS -> ▶ Do my routine`** anytime you want step-by-step guidance!

---

## Option B: `clasp` CLI Workflow (For Developers & Forks)

```bash
npm install -g @google/clasp
clasp login
clasp create --type sheets --title "My Household Portfolio OS" --rootDir 01_Operating_Workbook
clasp push
```

Whenever you edit modular files in `src/`, rebuild the single-file bundle before `clasp push`:

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/build_bundle.ps1
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/audit_zero_pii_repo.ps1
```

---

## Non-Disruptive Version Upgrade Workflow (`v2.x` / `v3.x`)

Portfolio OS separates **mutable user data tabs** (`02_Accounts_Master`, `03_Holdings_&_Lots`, `04_Transactions_61d`, `08_Governance_&_Decision_Log` Logs `A:G`) from **upgradable engine & UI tabs**:

1. **Pre-Flight Preview:** Run **`All tools (advanced) -> Developer, Privacy & QA -> Preview upgrade impact (shadow diff)`** to inspect any order or TLH differences before promoting a new release.
2. **Paste & Save:** Replace `Code.gs` with the new `Portfolio_OS_AppsScript_Bundle.js` and press **Ctrl+S**.
3. **Safe Upgrade:** Run **`Portfolio OS -> ⚙️ Settings & help -> Upgrade layouts safely (keeps lots)`**.
   - Automatically triggers a **pre-upgrade Zero-PII JSON backup**, runs **idempotent `SCHEMA_VERSION` migrations**, binds all 10 `POS_*` Named Ranges, and refreshes Dashboards/Scoreboards without touching your lot basis or history.
4. **Verify (`202 / 202`):** Run **`Run core acceptance suite (T1-T190)`** (`190/190`) and **`Run ingestion acceptance tests (I-1 to I-12)`** (`12/12`) under **`All tools (advanced) -> Developer, Privacy & QA`**.
