# Antigravity Build Addendum: Dual-Path Data Ingestion & Tax-Lot Engine (Aligned)
**Target System:** Household Portfolio Operating System (IPS v1.4.8)  
**Target Environment:** Google Sheets + Google Apps Script + Google Drive (`/02_Custodian_Lot_Drops/`)  
**Scope:** Data Ingestion Layer (`02_Accounts_Master`, `03_Holdings_&_Lots`, `04_Transactions_61d`, `00_Executive_Dashboard`, `08_Governance_&_Decision_Log`)  
**Status:** Incorporated into `RichFinSME` v1.5.3 (`00_Config.js`, `01_SheetBuilder.js`, `02_MonthlyEngine.js`, `03_WashSaleEngine.js`, `04_RebalanceEngine.js`, `06_CustomMenu.js`, `08_IngestionEngine.js`, `09_TestHarness_Ingestion_I1_I5.js`)

---

## 1. Architecture Overview

Because consumer banking APIs (SimpleFIN Bridge) stream account balances, aggregate positions, and recent transactions—but do not expose individual open custodial tax lots—the **Dual-Path Lot & Transaction Engine** in Google Apps Script (`08_IngestionEngine.js`) implements:
1. **Path A (Daily Automated SimpleFIN Sync + Synthetic Lot Appender):** Polls SimpleFIN Bridge `/accounts` daily at `06:00 ET`, updates four-bucket cash balances and qualified account holdings in `03_Holdings_&_Lots`, upserts new transactions to `04_Transactions_61d`, and creates a **Synthetic Tax Lot** row in `03_Holdings_&_Lots` whenever a new taxable `BUY` transaction settles.
2. **Path B (Google Drive `/02_Custodian_Lot_Drops/` CSV Watchdog):** Watches the designated Google Drive folder every 15 minutes for Schwab and Fidelity "Lot Details" CSV exports, parses and normalizes the lot rows into `03_Holdings_&_Lots` (including Fidelity Basket Lot CSVs without an embedded `Symbol` column via filename extraction), reconciles them against any `SYNTHETIC_TX` lots (upgrading status to `CUSTODIAN_CSV` / `VERIFIED`), and archives the processed CSV to `/03_Monthly_Snapshots_&_Tax_Logs/Processed_CSVs/`.

---

## 2. Schema Extensions (`02_Accounts_Master`, `03_Holdings_&_Lots`, `ScriptProperties`)

### 2.1 ScriptProperties Configuration Keys
Stored in `PropertiesService.getScriptProperties()`:
* `SIMPLEFIN_ACCESS_URL`: Full SimpleFIN Bridge Basic-Auth access URL (`https://<username>:<password>@beta-bridge.simplefin.org/simplefin`).
* `DRIVE_LOT_DROP_FOLDER_ID`: Google Drive Folder ID for `/02_Custodian_Lot_Drops/`.
* `DRIVE_ARCHIVE_FOLDER_ID`: Google Drive Folder ID for `/03_Monthly_Snapshots_&_Tax_Logs/Processed_CSVs/`.
* `LAST_SYNC_TIMESTAMP`: ISO-8601 timestamp of the last successful SimpleFIN poll.
* `LAST_SPECID_AUDIT_DATE`: ISO `yyyy-MM-dd` date of the last verified custodian Specific ID / Tax-Sensitive disposal setting audit (`SPECID_AUDIT_CADENCE_DAYS = 90`, seeded to `2026-11-21`).

### 2.2 `02_Accounts_Master` Extension (Column `O`)
* `O`: `SimpleFIN_Account_ID` — Maps SimpleFIN `account.id` to canonical `Account_ID` (`ACCT-TAX-02`, `ACCT-TAX-01`, etc.) while keeping `A:N` and `Phase0_Gate_Status` (`N`) unchanged.

### 2.3 Three Provenance Columns Appended to `03_Holdings_&_Lots` (Columns `R`, `S`, `T`)
To keep `A:Q` unchanged:
* `R`: `Lot_Source` (`CUSTODIAN_CSV` | `SYNTHETIC_TX` | `SIMPLEFIN_AGG`)
* `S`: `Reconciliation_Status` (`VERIFIED` | `UNVERIFIED_SYNTHETIC` | `SHARE_MISMATCH_ALERT`)
* `T`: `Last_Updated_UTC` (ISO-8601 timestamp)

---

## 3. Path A Specification: SimpleFIN Daily Sync & Synthetic Lot Engine

* **Endpoint:** `GET {SIMPLEFIN_ACCESS_URL}/accounts?start-date={UNIX_EPOCH_MINUS_45_DAYS}` with `Authorization: Basic ...`.
* **Account Discovery & Auto-Mapping (`listSimpleFinAccounts`, `_resolveAccountMeta`):** Matches by `02_Accounts_Master` Col `O` (`SimpleFIN_Account_ID`), `Account_ID`, or unique Custodian / Custodian + last-4 fallback (e.g., auto-discovering `ACCT-EMERG-01` and writing Col `O`). Surfaced via `Portfolio OS -> 13. Discover / List SimpleFIN Account IDs`.
* **Transaction Upsert & Reclassification (`04_Transactions_61d`):** Idempotent upsert keyed on `Txn_ID = Account_ID + "_" + tx.id`, re-evaluating existing 45-day rows in place if classifier rules update. Classifies `DEP_CONTRIB`, `DIV_CASH`, `DRIP_BUY`, `BUY`, `SELL_LOSS` / `SELL_GAIN`, and `EXCLUDED_SATELLITE`.
  * **Trade vs. Dividend/Deposit Guard:** Evaluates explicit trade mechanics (`SOLD`, `SELL`, `SALE`, `REDEMPTION`, `BOUGHT`, `BUY`, `SHARES`, `@ $...`) *before* `DIV_CASH` so ETF sales with `DIVIDEND` in the fund name (e.g., `FDVV`, `VYM`, `SCHD`) classify as `EXCLUDED_SATELLITE` instead of triggering false 30-day `DIV_CASH` or 5-day `DEP_CONTRIB` cash clocks.
* **Synthetic Lot Creation (`appendSyntheticLotFromTx`):** For `Taxable` Core Policy `BUY` transactions (`isCorePolicyTicker(ticker)` in `ACCT-TAX-02`, `ACCT-TAX-01`), checks duplicate `(Account_ID, Ticker, Trade_Date)`, extracts shares from `tx.shares` / `tx.description` / `holdings[]` delta fallback, sets static values in `C` (`Tax_Bucket`), `E` (`Assigned_Slot_ID`), `Q` (`HOLD_POLICY`), and live formulas in `G, H, J, L, M, N, O, P`. Non-policy / Satellite buys never create synthetic tax lots.
* **Zero-Maintenance Satellite Sleeve Isolation (`isCorePolicyTicker`, `_syncTaxableSatelliteRollup`):** Uses a **Policy-Universe Allowlist** (`CONFIG.IDENTITY_GROUPS` + `SGOV` $\approx$ 18 Core/Partner/Twin/Stand-in tickers) instead of a manual exclusion list. Any non-cash, non-policy Taxable position or option is excluded from lot tracking, rebalancing, and `SHARE_MISMATCH_ALERT`, and aggregated into one read-only rollup row per Taxable account (`Lot_ID = {Account_ID}_SATELLITE_AGG`, `Tax_Bucket = Excluded_Satellite`, `Ticker = SATELLITE_SLEEVE`, `Assigned_Slot_ID = EXCLUDED_SATELLITE`) surfaced on `00_Executive_Dashboard` Row 21 (`Excluded: Satellite Sleeve`). Uninvested cash (`SPAXX`/core) in `ACCT-TAX-02` remains 100% Core Investable Cash.
* **Qualified, Emergency Reserve & Four-Bucket Cash Sync:** Uses `normalizeTaxBucket()` (`Tax-Deferred`, `Tax-Free`, `Emergency_Reserve`, `Taxable`). `_syncQualifiedHoldings()` performs a scoped replace of non-cash security rows across both Qualified (`Tax-Deferred`, `Tax-Free`) and `Emergency_Reserve` accounts—syncing Treasury/iBonds ETFs such as `IBDR` and `IBDS` in `ACCT-EMERG-02` as `SIMPLEFIN_AGG` rows (`Assigned_Slot_ID = EXCLUDED_CASH`, `Phase3_Lot_Action = EXCLUDED`, with SimpleFIN fallback unit price) while removing stale/liquidated tickers and redundant `*_AGG` money market rows (`SWVXX`, `FDRXX`, etc.). `_syncFourBucketCash()` segregates cash into `CASH_EMERG`, `CASH_SETTLE`, `CASH_CONTRIB`, and `CASH_P4`; `00_Executive_Dashboard` Row 13 (`Undeployed Core Cash`) sums `CASH_P4 + CASH_CONTRIB + CASH_SETTLE` across all Core buckets, and Row 20 sums all `Emergency_Reserve` cash + ETF rows.
* **Share-Count Integrity & 90-Day `SpecID` Hard-Block (`verifyTaxableShareTotals`, `getSpecIdAuditStatus`):** Compares SimpleFIN `holding.shares` vs `03_Holdings_&_Lots` sum exclusively for Core Policy tickers (`isCorePolicyTicker`) in `Taxable`. Flags `SHARE_MISMATCH_ALERT` if delta `> 0.001`. Separately evaluates `getSpecIdAuditStatus()`: if `TODAY() - LAST_SPECID_AUDIT_DATE > 90` days or any Taxable `SpecID_Active` flag in `02_Accounts_Master` is `FALSE`, surfaces an Amber warning banner on `00_Executive_Dashboard` and **hard-blocks** automated TLH execution in `03_WashSaleEngine.js` until confirmed via `Portfolio OS -> 14. Confirm Custodian SpecID & Phase 0 Settings` (`confirmSpecIdAudit()`).

---

## 4. Path B Specification: `/02_Custodian_Lot_Drops/` CSV Watchdog & Normalizer

* **Cadence:** Every 15 minutes (`processCustodianLotDrops()`) + manual menu (`Portfolio OS -> 7. Process Dropped Custodian Lot CSVs`).
* **Supported CSV Fingerprints:**
  * **Fidelity Basket / Lot Details CSV:** `"Acquired"`, `"Quantity"`, `"Cost basis total"` (e.g., `ACCT_TAX_02_Lots_VTI.csv`), with filename fallback for `Account_ID` (`ACCT_TAX_02` $\rightarrow$ `ACCT-TAX-02`) and `Ticker` (`VTI`).
  * **Schwab Lot Details CSV & Template:** `"Open Date"` / `"Acquisition Date"`, `"Quantity"`, `"Cost Basis"` / `"Total Cost Basis"`.
* **Allowlist Filter, Forensic FIFO Anomaly Detector, Scoped Replace & Archive:** Filters out any non-policy CSV rows via `isCorePolicyTicker(ticker)`. Before replacing prior `CUSTODIAN_CSV` lots, `detectFifoDisposalAnomaly()` checks whether total shares decreased and the oldest lower-basis lot shrank while a newer higher-basis lot stayed untouched—surfacing an immediate `FIFO_ANOMALY_WARNING` modal + Tab `08` log entry if a custodian ever silently resets to `FIFO`. Replaces existing `(Account_ID, Ticker)` rows with `CUSTODIAN_CSV` / `VERIFIED` rows and moves the processed CSV to `DRIVE_ARCHIVE_FOLDER_ID` with suffix `_IMPORTED_YYYYMMDD_HHMM.csv`.

---

## 5. Ingestion Layer Acceptance Tests (`I-1` to `I-8`)

Implemented in `09_TestHarness_Ingestion_I1_I5.js` (runnable via `Portfolio OS -> 12. Run Ingestion Acceptance Tests (I-1 to I-8)`), aligned to `ACCT-TAX-02` / `ACCT-TAX-01`, standardized `Tax_Bucket`s, Chase auto-discovery + Qualified scoped replace (`I-6`), Satellite Policy-Allowlist + Sale/Dividend classifier guard (`I-7`), and Emergency ETF (`IBDR`/`IBDS`) sync + 90-day `SpecID` hard-block + post-sale FIFO anomaly detection (`I-8`).
