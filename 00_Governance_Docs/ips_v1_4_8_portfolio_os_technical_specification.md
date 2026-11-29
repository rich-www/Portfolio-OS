# Portfolio Operating System: Architecture & Technical Specification

**Governing Policy:** Household Investment Policy Statement (IPS) v1.4.8 (Adopted November 13, 2026)

**Target Environment:** Google Sheets + Google Drive (Tool-Agnostic: Native Formulas, Google Apps Script, Python API, or AI Coding Agents)

**Document Version:** 1.3.2 (Synchronized with IPS v1.4.8 + v1.5.3 Ingestion Addendum: Closed-Form `$70,967` Taxable Headroom Equation, Expanded Section 6 Value/LCV Sub-Caps, Slot-Level 5% Minimum Check, Section 14 Allocation Freeze & Two-Step Limit Locks, Dual-Path SimpleFIN/CSV Ingestion, Zero-Maintenance Satellite Isolation, Emergency ETF Sync, and 90-Day Periodic `SpecID` Hard-Block + Forensic FIFO Guard)

---

## 1. System Architecture & Google Drive File Layout

### 1.1 Design Philosophy

The Portfolio Operating System ("Portfolio OS") translates the deterministic rules of IPS v1.4.8 into an automated, low-maintenance surveillance and trade-generation workbook. The architecture strictly separates **Data Ingestion**, **Deterministic Calculation Engines**, and **Visual Surveillance & Prescriptive Output** so that changing how data arrives (manual CSV vs. SimpleFIN API) never requires rewriting a single policy formula.

### 1.2 Summary of Architectural Updates for IPS v1.4.8 (including v1.4.6–v1.4.7)

To honor all rules in **IPS v1.4.8** (the 63% Cap-Weighted Core / 37% Systematic Factor split, the 51.1% taxable capacity ceiling, routine monthly contributions, and the anti-tinkering governance locks), v1.3 of this specification incorporates ten core architectural features:

1. **v1.4.8 Equity Weights & Expanded Factor Sub-Caps (Section 6 & 8):** Sets `EQ_US_CORE` at **38.0% of equity** (`26.60%` of portfolio, `$421,420`: `$386,850` `VTI` in Taxable + `$34,570` `ITOT` declining residual in Qualified) and `EQ_US_LCV` (`AVLV`) at **15.0% of equity** (`10.50%` of portfolio, `$166,350` in Roth/HSA first). Enforces four distinct Section 6 factor limits in `01_Policy_Config`:
   * `MAX_FACTOR_SHARE_OF_EQ = 40.0%` (currently `37.0%`)
   * `MAX_VALUE_SHARE_OF_EQ = 40.0%` (currently `37.0%`, including `DFLV` and `DFSV` when held)
   * `MAX_LCV_SHARE_OF_EQ = 15.0%` (currently `15.0%` across `AVLV` + `DFLV`)
   * `MAX_SCV_SHARE_OF_EQ = 25.0%` (currently `22.0%` across `AVUV` + `DFSV` + `AVDV`)

2. **Closed-Form Taxable Deposit Headroom Equation & Value Twins Engine (Section 8 & 14 — Refined in v1.4.8):** Tracks Taxable Account Share of Investable Assets against the **51.1% threshold** (`VXUS` 17.5% + `AVDV` 7.0% + `US Total Market Core` 26.6%). Because new taxable deposits $D$ increase *both* the taxable numerator and the total portfolio denominator, true net taxable deposit headroom before `ITOT` reaches `$0` is governed by the closed-form equation:
   $$\text{Headroom}_{\text{deposits}} = \max\left(0,\; \frac{0.511 \times P_{\text{total}} - V_{\text{tax}}}{1 - 0.511}\right)$$
   At initial balances (`$775,000` Taxable / `$1,584,000` Total), static `ITOT` is `$34,570`, which equates to **`$70,967` (`~$70,000`)** of net new taxable deposits (down from `~$198,810` at the pre-v1.4.8 `54.6%` limit). Once Taxable Share $\ge 51.1\%$ (`ITOT = $0`), the location cascade automatically unlocks taxable-only value twins with new money: **`DFLV`** (Dimensional US Large Cap Value, twin for the 15% `AVLV` slot) followed by **`DFSV`** (Dimensional US Small Cap Value, twin for the 12% `AVUV` slot, once Phase 1 stand-in use is retired).

3. **Declining Residual `ITOT` & Slot-Level 5% Minimum Check (Section 8 & 13 — Refined in v1.4.8):** Treats `ITOT` explicitly as a declining residual of the US core slot rather than a rebalancing reserve (rebalancing capacity resides in the fixed income sleeve `SCHR`/`SCHP`). Evaluates Section 13's 5% minimum sleeve size strictly by **combined slot** (`VTI + ITOT + SCHB + SPTM`), so `ITOT`'s small and declining balance (`3.12%` of equity today, trending to `0%`) never triggers a false breach alert.

4. **Section 14 Anti-Tinkering Governance Locks (`Allocation_Freeze` & `Two_Step_Limit_Rule` — New in v1.4.8):**
   * **Allocation Freeze Lock:** Enforces `ALLOCATION_FREEZE_ACTIVE = TRUE` from the start of Phase 1 until the first January annual review after Phase 5 verification. Any edit to target equity/fixed income weights or Section 6 limits during this freeze triggers a hard governance violation banner unless flagged as a risk-reduction amendment.
   * **Two-Step Limit Amendment Lock:** Tracks `Last_Limit_Change_Date` for every Section 6 factor limit and blocks any increase to a target slot weight in the same year its constraining Section 6 limit was raised (codifying the v1.4.8 rule that *"Limits and allocations are not changed together"*).

5. **Four-Bucket Cash Classification & 5-Business-Day Clock (Section 4 & 10):** Tracks `CASH_CONTRIB` (`Contribution Cash`) alongside `Emergency Reserve`, `CASH_P4` (`Phase 4 Cash`), and `CASH_SETTLE` (`Distribution Settlement Cash`), enforced against a strict **5-business-day** deployment deadline (`WORKDAY(Settle_Date, 5)`).

6. **Employer Plan Limited-Menu Proxy Mapping & Index-Conflict Gate (Section 8 & 15):** Maps restricted employer plan funds in `01_Policy_Config`, paired with an automated index-family check confirming no employer plan fund tracks an index used by any taxable holding or its harvest partners (blocking any CRSP US Total Market index fund in a 401(k)).

7. **Phase 0 Ban on Automated Taxable ETF Buys & Underwater Contribution Routing (Section 9):** Requires `Auto_ETF_Buys_Disabled = TRUE` on all taxable accounts. When any lot of a taxable holding is $\le -5.0\%$ below cost basis, the Monthly Contribution Order Generator automatically routes that slot's monthly purchase into its **Primary Harvest Partner** (`SCHB`, `IXUS`, or `DISV`) so the underwater lot remains eligible for tax-loss harvesting.

8. **5-Tier Monthly Surplus Funding Cascade & Account-Constrained Gap-Proportional Order List (Section 10):** Implements the monthly cash-flow router (1. Emergency Reserve to floor $\rightarrow$ 2. HSA $\rightarrow$ 3. Solo 401(k)/IRAs/Employer Plans $\rightarrow$ 4. Taxable $\rightarrow$ 5. Hobby Fund cap) and generates a whole-share-rounded **Monthly Order List** per account, carrying fractional-share cash residuals forward to the next month.

9. **Parallel Contribution Deployment During Phase 4 (Section 12):** Segregates fresh monthly deposits (`CASH_CONTRIB`) arriving during Phase 4 from the five fixed `$141,800` tranches (`CASH_P4`) so new savings are invested within 5 business days of arrival without accelerating or altering the Phase 4 tranche calendar.

10. **Dual Real-Return Trajectory Curves & Downsize-Sensitive Capacity Projector (Section 1, 8, & 14):** Models both the conservative $0$-taxable-contribution required real return (`2.71%` Baseline / `3.59%` Benchmark) and the **Contribution-Adjusted Required Real Return** (`0.6%–1.8%` Baseline / `1.6%–2.8%` Benchmark at `$2k–$5k/mo`), plus a live projection of when the **51.1%** taxable capacity limit will bind with and without the `$200,000` primary residence downsize.

### 1.3 Google Drive Folder Hierarchy

```
/Household_Portfolio_OS/
├── 00_Governance_Docs/
│   ├── Investment_Policy_Statement_v1.4.8.md
│   └── Investment_Policy_Statement_v1.4.8.docx
├── 01_Operating_Workbook/
│   └── Household_Portfolio_OS_v1.4.8 (Google Sheet)
├── 02_Custodian_Lot_Drops/
│   ├── Schwab_Taxable_Lots_YYYY_MM_DD.csv
│   ├── Fidelity_Positions_YYYY_MM_DD.csv
│   └── Legacy_Plan_Balances_YYYY_MM_DD.csv
└── 03_Monthly_Snapshots_&_Tax_Logs/
    └── Annual_Review_Archives_YYYY/
```

### 1.4 Workbook Tab Architecture (9 Tabs Across 3 Layers)

1. **Layer 1 — Configuration & Data Ingestion (Green/Blue Tabs):**
   * `01_Policy_Config`: Locked IPS v1.4.8 constants, target weights, bands, the 51.1% taxable capacity ceiling, all four Section 6 factor caps, Section 14 freeze/limit locks, tax brackets, the Section 9 Harvest Partner Matrix, and Employer Plan Proxy mappings.
   * `02_Accounts_Master`: Phase 0 account registry, registration types, automation locks (`SpecID_Active`, `DRIP_Disabled`, `Auto_ETF_Buys_Disabled`), fractional-share support flags, and plan-menu clearance.
   * `03_Holdings_&_Lots`: Live account positions, four-bucket cash balances (`Emergency`, `CASH_P4`, `CASH_CONTRIB`, `CASH_SETTLE`), and lot-level cost basis/acquisition dates for taxable accounts.
   * `04_Transactions_61d`: Trailing 45-day and forward 30-day transaction/order radar across both spouses' accounts, tracking both the 5-business-day contribution clock and 30-calendar-day dividend clock.

2. **Layer 2 — Prescriptive Rule Engines (Grey Tabs):**
   * `05_Rebalance_&_Contribution_Engine`: Computes household drift, combined-slot weights, the **Monthly Contribution Order List** (5-tier funding cascade + account-constrained gap-proportional buys + underwater partner routing), Phase 4 tranche allocations, and the 5-step quarterly rebalancing waterfall.
   * `06_TLH_&_Dividend_Router`: Evaluates the 61-day wash-sale state machine, identifies harvestable lots ($\ge \$3,000$ and $\ge 5\%$), and routes 30-day dividend cash and underwater recurring contribution buys.
   * `07_Liquidity_&_Tax_Planners`: Houses the Section 4 Synthetic Pre-59.5 Fixed Income Withdrawal calculator, the December 31 Section 199A QBI / Roth Conversion planner, and the Section 8/14 Taxable Capacity & Downsize Horizon Projector (to 51.1% / `$70,967` deposit headroom).

3. **Layer 3 — Executive Surveillance & Governance (Navy Tabs):**
   * `00_Executive_Dashboard`: Visual asset allocation, the Account $\times$ Strategy Casting Matrix, the Taxable Capacity & Deposit Headroom Gauge (`Current 48.9% vs. 51.1% Ceiling | $70,967 Deposit Headroom`), customary institutional analytics, and active monthly/quarterly trade tickets.
   * `08_Governance_&_Decision_Log`: Tracks Section 13/14 compliance triggers (including the Slot-Level 5% minimum check, the Phase 1–5 Allocation Freeze, and the Two-Step Limit Amendment Lock), actual YTD taxable/qualified contribution totals, historical monthly net worth snapshots, and the immutable Decision Log.

---

## 2. Canonical Data Dictionary & Tab Schemas

### 2.1 Tab `01_Policy_Config` (System Constants, Partner Matrix & Plan Proxies)

Stores all governing parameters so no magic numbers are hardcoded inside formulas.

**Table 1A: Strategic Parameters (`Named Range: CFG_PARAMS`)**

| Parameter_Key | Value | Unit | IPS Ref | Description |
| :--- | :--- | :--- | :--- | :--- |
| `TARGET_EQUITY_WT` | `0.700` | `%` | Sec 5 | Household global equity target weight |
| `TARGET_FI_WT` | `0.300` | `%` | Sec 5 | Household fixed income target weight |
| `ABS_ASSET_CLASS_BAND` | `0.050` | `%` | Sec 5, 10 | Absolute rebalancing band ($\pm 5\%$ $\rightarrow$ 65%–75% Equity) |
| `REL_HOLDING_BAND` | `0.200` | `%` | Sec 10 | Relative holding band ($\pm 20\%$ of target slot weight, measured on combined slot) |
| `MIN_SLOT_SLEEVE_SHARE` | `0.050` | `%` | Sec 13 | Minimum steady-state position size (`5.0%` of sleeve, measured by combined slot so declining `ITOT` residual is never a breach) |
| `MAX_SINGLE_FUND_SHARE` | `0.350` | `%` | Sec 13 | Maximum single fund share of investable assets (`35.0%`) |
| `MAX_FACTOR_SHARE_OF_EQ` | `0.400` | `%` | Sec 6 | Max non-cap-weighted share of equity (currently `37.0%` across `AVLV` 15% + `AVUV` 12% + `AVDV` 10%) |
| `MAX_VALUE_SHARE_OF_EQ` | `0.400` | `%` | Sec 6 | **New in v1.4.8:** Max value-plus-profitability share of equity, including `DFLV` and `DFSV` when held (currently `37.0%`) |
| `MAX_LCV_SHARE_OF_EQ` | `0.150` | `%` | Sec 6 | **New in v1.4.8:** Max US large-cap value share of equity in the `AVLV` + `DFLV` slot (currently `15.0%`) |
| `MAX_SCV_SHARE_OF_EQ` | `0.250` | `%` | Sec 6 | Max small-cap value share of equity across `AVUV` + `DFSV` + `AVDV` (currently `22.0%`) |
| `MAX_MOMENTUM_SHARE_OF_EQ` | `0.000` | `%` | Sec 6 | Max standalone momentum fund share of equity (`0.0%`; internal Avantis trading screens permitted) |
| `TAXABLE_CAPACITY_LIMIT` | `0.511` | `%` | Sec 8, 14 | Max share of investable assets in `VXUS`+`AVDV`+`VTI` (`17.5%+7.0%+26.6%`) before `ITOT = $0` and `DFLV`/`DFSV` unlock |
| `ROTH_FACTOR_CAPACITY_TARGET` | `299430` | `$` | Sec 8 | Combined initial target of `AVUV` (`$133,080`) + `AVLV` (`$166,350`) before `ITOT` spills into Roth/HSA |
| `ALLOCATION_FREEZE_ACTIVE` | `TRUE` | `Boolean` | Sec 14 | **New in v1.4.8:** Locks equity structure, fixed income structure, and Sec 6 limits from Phase 1 start until first Jan review after Phase 5 |
| `LAST_SEC6_LIMIT_CHANGE_DATE` | `2026-11-13` | `Date` | Sec 14 | **New in v1.4.8:** Enforces Two-Step Limit Rule (blocks raising a slot weight in the same review cycle its Sec 6 limit is raised) |
| `CONTRIB_DEPLOY_BDAYS` | `5` | `B-Days` | Sec 4, 10 | Max business days after settlement to invest contribution cash (`CASH_CONTRIB`) |
| `DIV_DEPLOY_CDAYS` | `30` | `C-Days` | Sec 4, 9 | Max calendar days after payable date to invest distribution cash (`CASH_SETTLE`) |
| `PLANNED_TAX_CONTRIB_MIN` | `2000` | `$/mo` | Sec 1, 10 | Lower bound of modeled monthly taxable contribution (`$24,000/yr`) |
| `PLANNED_TAX_CONTRIB_MAX` | `5000` | `$/mo` | Sec 1, 10 | Upper bound of modeled monthly taxable contribution (`$60,000/yr`) |
| `PLANNED_QUAL_CONTRIB_YR` | `50000` | `$/yr` | Sec 1, 10 | Modeled annual qualified contribution (`~$4,167/mo`) |
| `HOBBY_FUND_CAP` | `0` | `$` | Sec 10, 13 | Fixed dollar cap on excluded Hobby Fund (set by investor; excess transfers to core) |
| `PHASE4_ACTIVE` | `TRUE` | `Boolean` | Sec 12 | Treats undeployed Phase 4 cash (`CASH_P4`) as pro forma equity in transit |
| `PHASE4_QUAL_SUBBAND` | `0.050` | `%` | Sec 12 | Qualified equity sub-band ($\pm 5\%$ around Sec 8 implied share) |
| `EMERGENCY_RESERVE_FLOOR` | `150000` | `$` | Sec 4 | Excluded from investable assets; 12-month essential floor |
| `MAX_DRAWDOWN_TRIGGER` | `-0.350` | `%` | Sec 3 | Portfolio decline from peak triggering written review (`37.6%` / `~$595k` expected in 10-pt factor lag stress) |
| `TLH_MIN_DOLLAR_LOSS` | `-3000` | `$` | Sec 9 | Minimum dollar loss per position to trigger harvest |
| `TLH_MIN_PCT_LOSS` | `-0.050` | `%` | Sec 9 | Minimum percentage loss per position/lot to trigger harvest |
| `UNDERWATER_LOT_ROUTING_PCT` | `-0.050` | `%` | Sec 9 | Routes dividends AND monthly contributions to partner/other slot if any lot is $\le -5\%$ |
| `FED_ORD_TAX_RATE` | `0.240` | `%` | Sec 8, 9 | Marginal federal ordinary income rate (used for after-tax view) |
| `FED_INTEREST_NIIT_RATE` | `0.278` | `%` | Sec 9 | Ordinary rate (`24%`) + NIIT (`3.8%`) |
| `FED_LTCG_NIIT_RATE` | `0.188` | `%` | Sec 9 | LTCG rate (`15%`) + NIIT (`3.8%`) |
| `SEC199A_SSTB_THRESHOLD` | `403500` | `$` | Sec 9 | 2026 MFJ SSTB QBI phase-out start |
| `SEC199A_SSTB_CEILING` | `553500` | `$` | Sec 9 | 2026 MFJ SSTB QBI phase-out end |
| `ACWI_IMI_INTL_WEIGHT` | `0.370` | `%` | Sec 6 | Current MSCI ACWI IMI international weight (updated Jan) |
| `VXUS_DEV_SHARE` | `0.750` | `%` | Sec 9 | Developed market share inside `VXUS` (for `SPDW`/`SPEM` split) |

**Table 1B: Strategy, Location & Harvest Partner Matrix (`Named Range: CFG_STRATEGY_MATRIX`)**

| Slot_ID | Strategy_Name | Asset_Class | Pct_of_Sleeve | Pct_of_Portfolio | Location_Priority | Primary_Ticker | Taxable_Or_Qual_Twin | Primary_Partner | Secondary_Partner | Prohibited_Twins | Stated_Benchmark |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `EQ_US_CORE` | US Total Market Core | Equity | `38.0%` | `26.60%` | 3-Taxable / 3-Trad (Declining Residual) | `VTI` (0.03%, Tax) | `ITOT` (0.03%, Qual Residual) | `SCHB` (0.03%) | `SPTM` (0.03%, *Verify*) | `ITOT` in Taxable; CRSP in 401k | CRSP US Total / S&P TMI |
| `EQ_INTL_CORE` | Intl Total Market Core | Equity | `25.0%` | `17.50%` | 1-Taxable First | `VXUS` (0.05%, Tax) | *Sec 4 Overflow Only* | `IXUS` (0.07%) | `SPDW` (0.03%) + `SPEM` (0.07%) | `VEU`, `SCHF`, `ACWX`, `CWI` | FTSE Global All Cap ex US |
| `EQ_US_LCV` | US Large-Cap Value | Equity | `15.0%` | `10.50%` | 2-Roth/HSA Second (4-Tax >51.1%) | `AVLV` (0.15%, Qual) | `DFLV` (*Tax Twin >51.1%, Verify*) | *TBD Before >51.1%* | *TBD Before >51.1%* | `AVLV` in Tax; `DFLV` in Qual; `JMOM` | Russell 1000 Value |
| `EQ_US_SCV` | US Small-Cap Value | Equity | `12.0%` | `8.40%` | 1-Roth/HSA First (5-Tax >51.1%) | `AVUV` (0.25%, Qual) | `DFSV` (*Tax Twin >51.1%, Verify*) | *TBD Before >51.1%* | *TBD Before >51.1%* | `AVUV` in Tax; `DFSV` in Qual after P1 | Russell 2000 Value |
| `EQ_INTL_SCV` | Intl Small-Cap Value | Equity | `10.0%` | `7.00%` | 2-Taxable Second | `AVDV` (0.36%, Tax) | *Sec 4 Overflow Only* | `DISV` (0.42%, *Verify*) | `FNDC` (0.39%, *Verify, Post-P1*) | `AVDS` | MSCI World ex USA Small Cap |
| `FI_TREAS` | Interm. US Treasury | Fixed Income | `70.0%` | `21.00%` | 1-Trad Pre-Tax First | `SCHR` (0.03%, Qual) | `IEF` / `SGOV` (P1 31d Stand-in) | `N/A` (Qualified) | `N/A` (Qualified) | `VGIT`, `SCHB` | Bloomberg US Treas 3-10 Yr |
| `FI_TIPS` | US TIPS | Fixed Income | `30.0%` | `9.00%` | 2-Trad Pre-Tax Second | `SCHP` (0.03%, Qual) | `N/A` (Qualified) | `N/A` (Qualified) | `N/A` (Qualified) | Corporate Credit (`SCHI`) | Bloomberg US TIPS Index |

**Table 1C: Employer Plan Limited-Menu Proxy Registry (`Named Range: CFG_PLAN_PROXIES`)**

Maps restricted employer plan funds (Section 8) to their canonical `Slot_ID` and enforces the wash-sale index conflict check:

| Account_ID | Plan_Fund_Ticker | Plan_Fund_Name | Assigned_Slot_ID | Underlying_Index_Provider_&_Name | Taxable_Index_Conflict_Check | Proxy_Approval_Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| *e.g., `EMP_401K_B`* | *`FXAIX`* | *Fidelity 500 Index* | `EQ_US_CORE` | *S&P 500 Index (Not CRSP / DJ / S&P 1500)* | `PASS (No Taxable Conflict)` | `APPROVED` |
| *e.g., `EMP_401K_B`* | *`VTSAX`* | *Vanguard Total Stock* | `EQ_US_CORE` | *CRSP US Total Market (Matches VTI!)* | `FAIL — BLOCKED BY SEC 8/9` | `PROHIBITED` |

### 2.2 Tab `02_Accounts_Master` (Phase 0 Gate & Sub-Account Registry)

| Column | Field_Name | Data_Type | Description / Formula Rule |
| :--- | :--- | :--- | :--- |
| `A` | `Account_ID` | `String (PK)` | Unique ID (e.g., `SCHW_TAX_JT`, `FID_SOLO_TRAD_A`, `SCHW_ROTH_B`, `EMP_401K_B`) |
| `B` | `Account_Name` | `String` | Human-readable label |
| `C` | `Custodian` | `Enum` | `Schwab`, `Fidelity`, `TreasuryDirect`, `Other` |
| `D` | `Owner` | `Enum` | `Partner_A (52)`, `Partner_B (49)`, `Joint` |
| `E` | `Owner_Current_Age` | `Decimal` | Calculated from Owner DOB (`DATEDIF(DOB, TODAY(), "Y") + ...`) for the age-59.5 test |
| `G` / `C` (`03`) | `Tax_Bucket` | `Enum` | `Taxable`, `Tax-Deferred` (`Traditional`), `Tax-Free` (`Roth`/`HSA`), `Emergency_Reserve`, `Excluded_Hobby`, `Excluded_Satellite` |
| `G` | `SpecID_Active` | `Boolean` | Must be `TRUE` for all `Taxable` accounts before Phase 1/3 trading; enforced continuously via 90-day `LAST_SPECID_AUDIT_DATE` attestation (hard-blocks TLH if `> 90` days overdue) and post-sale CSV FIFO anomaly checks |
| `H` | `DRIP_Disabled` | `Boolean` | Must be `TRUE` for all `Taxable` accounts and any `Qualified` account holding `ITOT`/`SCHR` |
| `I` | `Auto_ETF_Buys_Disabled` | `Boolean` | Must be `TRUE` for all `Taxable` accounts (recurring cash transfers allowed; recurring ETF auto-buys barred) |
| `J` | `Plan_Menu_Cleared` | `Boolean` | Confirms account permits assigned Section 8 holdings/stand-ins, or has a conflict-free proxy in `Table 1C` |
| `K` | `30d_History_Logged` | `Boolean` | Confirms trailing 30-day transactions are populated in `04_Transactions_61d` |
| `L` | `Fractional_ETF_Supported` | `Boolean` | `TRUE` for Fidelity; `FALSE` for Schwab ETFs (triggers whole-share `FLOOR` rounding and residual carry) |
| `M` | `Phase0_Gate_Status` | `Formula` | `=IF(AND(G2:K2), "CLEARED", "GATE LOCKED")` |

### 2.3 Tab `03_Holdings_&_Lots` (Position, Four-Bucket Cash & Tax-Lot Ledger)

Combines live account holdings with lot-level tax detail. Qualified accounts require only 1 row per ticker per account; Taxable accounts store 1 row per tax lot. Cash is strictly segregated into the four Section 4 categories: `CASH_EMERG` (in Emergency Reserve accounts), `CASH_P4` (Phase 4 undeployed money market balance), `CASH_CONTRIB` (settled monthly contribution cash awaiting the 5-business-day order list), and `CASH_SETTLE` (dividend/distribution cash awaiting the 30-day deployment window).

| Column | Field_Name | Data_Type | Description / Formula Rule |
| :--- | :--- | :--- | :--- |
| `A` | `Lot_ID` | `String (PK)` | Unique key (`Account_ID` + `_` + `Ticker` + `_` + `Acq_Date`) |
| `B` | `Account_ID` | `String (FK)` | Links to `02_Accounts_Master` |
| `C` | `Tax_Bucket` | `Formula` | `=XLOOKUP(B2, Accounts!A:A, Accounts!F:F)` |
| `D` | `Ticker` | `String` | Security symbol (`VTI`, `VXUS`, `DFLV`, `DFSV`, `SCHB`, `CASH_P4`, `CASH_CONTRIB`, `CASH_SETTLE`) |
| `E` | `Assigned_Slot_ID` | `Formula` | Maps `Ticker` (including harvest partners, value twins `DFLV`/`DFSV`, limited-menu proxies, and `CASH_P4`) to its canonical `Slot_ID` |
| `F` | `Shares` | `Decimal` | Quantity held (Input via CSV or SimpleFIN) |
| `G` | `Live_Price` | `Formula` | `=IF(LEFT(D2,4)="CASH", 1, GOOGLEFINANCE(D2, "price"))` |
| `H` | `Market_Value` | `Formula` | `=F2 * G2` |
| `I` | `Cost_Basis_Total` | `Currency` | Total lot cost basis (Input for Taxable lots; `N/A` for Qualified) |
| `J` | `Cost_Basis_Per_Share` | `Formula` | `=IFERROR(I2 / F2, 0)` |
| `K` | `Acquisition_Date` | `Date` | Purchase trade date of lot |
| `L` | `Days_Held` | `Formula` | `=IF(ISBLANK(K2), 999, TODAY() - K2)` |
| `M` | `Holding_Period_Class` | `Formula` | `=IFS(L2>365, "Long-Term", L2>=305, "ST_Within_60d", TRUE, "Short-Term")` |
| `N` | `Unrealized_GL_Dollar` | `Formula` | `=IF(C2="Taxable", H2 - I2, 0)` |
| `O` | `Unrealized_GL_Pct` | `Formula` | `=IF(AND(C2="Taxable", I2>0), (H2 - I2)/I2, 0)` |
| `P` | `Slot_Underwater_5Pct_Flag` | `Formula` | `=IF(AND(C2="Taxable", O2 <= -0.05), TRUE, FALSE)` — if `TRUE` on any lot of a ticker, diverts both dividends AND monthly contributions for that slot |
| `Q` | `Phase3_Lot_Action` | `Formula` | Classifies non-policy taxable lots (`AVUV`, `SCHR`, `VTEB`, `SPMO`, `QUAL`, `SCHD`) into `HARVEST_LOSS`, `HOLD_FOR_LTCG`, `SELL_LTCG_18.8%`, or `SELL_ST_<500` |

### 2.4 Tab `04_Transactions_61d` (Household Wash-Sale & Dual Cash Deployment Radar)

| Column | Field_Name | Data_Type | Description / Formula Rule |
| :--- | :--- | :--- | :--- |
| `A` | `Txn_ID` | `String (PK)` | Unique transaction or pending order ID |
| `B` | `Trade_or_Settle_Date` | `Date` | Execution trade date (for buys/sells), payable date (for dividends/DRIP), or settlement date (for `DEP_CONTRIB`) |
| `C` | `Account_ID` | `String (FK)` | Account where transaction occurred (includes both spouses) |
| `D` | `Tax_Bucket` | `Formula` | Looked up from `02_Accounts_Master` |
| `E` | `Txn_Type` | `Enum` | `BUY`, `SELL_LOSS`, `SELL_GAIN`, `DIV_CASH`, `DEP_CONTRIB`, `DRIP_BUY`, `PENDING_BUY`, `EXCLUDED_SATELLITE` |
| `F` | `Ticker` | `String` | Ticker traded (or `CASH_CONTRIB` / `CASH_SETTLE` for uninvested cash arrivals) |
| `G` | `Identity_Group` | `Formula` | Groups substantially identical tickers (`VTI_ITOT`, `SCHR_VGIT`, `VXUS_VEU_SCHF`, `IXUS_ACWX_CWI`, `AVDV_AVDS`, `AVUV_DFSV`, `AVLV_DFLV`) |
| `H` | `Dollar_Amount` | `Currency` | Net transaction amount |
| `I` | `Days_Since_Trade` | `Formula` | `=TODAY() - B2` |
| `J` | `Active_30d_Window` | `Formula` | `=ABS(TODAY() - B2) <= 30` (Flags any trade inside the 61-day window) |
| `K` | `Cash_Deploy_Deadline` | `Formula` | `=IFS(E2="DEP_CONTRIB", WORKDAY(B2, 5), E2="DIV_CASH", B2 + 30, TRUE, "")` |

---

## 3. Portfolio Visualizations, Account Casting Matrix & Customary Analytics

Tab `00_Executive_Dashboard` serves as the single-screen command center. It is designed to prevent statement-anchoring and provide complete visibility into how the portfolio is cast across accounts, how monthly contributions are routed, and how close the taxable account is to the **51.1%** capacity limit (`~$70,000` deposit headroom).

### 3.1 The "Account $\times$ Strategy Casting Matrix" (Cross-Tabulated Portfolio Map)

This pivot-style matrix is the centerpiece of `00_Executive_Dashboard`. It shows **where every dollar lives across the household** under IPS v1.4.8 (`AVLV` at 15% of equity / `$166,350`, `US Core` at 38% of equity / `$421,420` with `$34,570` `ITOT` declining residual in Qualified), including the taxable-only value twins (`DFLV` and `DFSV`) that activate once Taxable Share $\ge 51.1\%$ (`ITOT = $0`).

**Wireframe & Formula Structure of the Casting Matrix:**

| Strategy / Slot (`Slot_ID`) | Approved Tickers (`Tax` / `Qual` / `Partners`) | **Taxable (\$)** | **Traditional Pre-Tax (\$)** | **Roth IRA + HSA (\$)** | **Total Household (\$)** | **Actual %** | **Target %** | **Relative Drift %** | **Slot Status (Sec 10 & 13)** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **US Total Market Core** | `VTI`, `ITOT` (Declining Residual), `SCHB`, `SPTM` | `$386,850` | `$34,570` | `$0` | **`$421,420`** | `26.6%` | `26.6%` | `0.0%` | `ON TARGET (Slot: 38.0% Eq >= 5% Min)` |
| **Intl Total Market Core** | `VXUS`, `IXUS`, `SPDW`+`SPEM` | `$277,250` | `$0` | `$0` | **`$277,250`** | `17.5%` | `17.5%` | `0.0%` | `ON TARGET (Slot: 25.0% Eq >= 5% Min)` |
| **US Large-Cap Value** | `AVLV` (Qual), `DFLV` (Tax >51.1% Twin) | `$0` *(>51.1%: DFLV)* | *Spillover* | `$166,350` | **`$166,350`** | `10.5%` | `10.5%` | `0.0%` | `ON TARGET (Slot: 15.0% Eq <= 15% Cap)` |
| **US Small-Cap Value** | `AVUV` (Qual), `DFSV` (Tax >51.1% Twin) | `$0` *(>51.1%: DFSV)* | *Spillover* | `$133,080` | **`$133,080`** | `8.4%` | `8.4%` | `0.0%` | `ON TARGET (Slot: 12.0% Eq >= 5% Min)` |
| **Intl Small-Cap Value** | `AVDV`, `DISV`, `FNDC` | `$110,900` | `$0` | `$0` | **`$110,900`** | `7.0%` | `7.0%` | `0.0%` | `ON TARGET (Slot: 10.0% Eq >= 5% Min)` |
| **Undeployed Core Cash** | `CASH_P4, CASH_CONTRIB, CASH_SETTLE` | *(Sum across Taxable/Qual)* | `$0` | `$0` | **`$0`** | `0.0%` | `0.0%` | `0.0%` | `PHASE 4 COMPLETE` |
| **TOTAL GLOBAL EQUITY** | **5 Equity Strategies (63% Core / 37% Factor)** | **`$775,000`** | **`$34,570`** | **`$299,430`** | **`$1,109,000`** | **`70.0%`** | **`70.0%`** | **`0.0%` (Abs)** | **`BAND: 65%–75% | FACTOR: 37% <= 40%`** |
| **Interm. US Treasury** | `SCHR` (`IEF`/`SGOV` P1 Stand-in) | `$0` | `$332,500` | `$0` | **`$332,500`** | `21.0%` | `21.0%` | `0.0%` | `ON TARGET (Slot: 70.0% FI >= 5% Min)` |
| **US TIPS** | `SCHP` | `$0` | `$142,500` | `$0` | **`$142,500`** | `9.0%` | `9.0%` | `0.0%` | `ON TARGET (Slot: 30.0% FI >= 5% Min)` |
| **TOTAL FIXED INCOME** | **2 Bond Strategies (Rebalancing Reserve)** | **`$0`** | **`$475,000`** | **`$0`** | **`$475,000`** | **`30.0%`** | **`30.0%`** | **`0.0%` (Abs)** | **`BAND: 25%–35%`** |
| **INVESTABLE PORTFOLIO** | **8 Core Tickers (+Twins/Partners)** | **`$775,000` (`48.9%`)** | **`$509,570` (`32.2%`)** | **`$299,430` (`18.9%`)** | **`$1,584,000`** | **`100.0%`** | **`100.0%`** | — | **`$70,967` Deposit Headroom to 51.1%** |
| **Bucket Asset Mix (%)** | *Account-Level Split* | *100% Eq / 0% FI* | *6.8% Eq / 93.2% FI* | *100% Eq / 0% FI* | *70.0% Eq / 30.0% FI* | — | — | — | *Combined Qual: 41.3% Eq* |
| *Excluded: Emergency Cash* | `MMF` + `I Bonds ($150k Floor)` | `ACCT-EMERG-01 + ACCT-EMERG-02` | `$0` | `$0` | **`$150,000`** | *Floor: 12m* | — | — | `LIQUIDITY INTACT` |
| *Excluded: Satellite Sleeve* | `Opportunistic / Non-Policy Positions (ACCT-TAX-02)` | `Aggregated Read-Only Rollup` | `$0` | `$0` | **`$0`** | *Outside IPS* | — | — | `EXCLUDED FROM CORE` |

*(Note on Co-Located Taxable Satellite Sleeve Isolation: Any non-policy equity, ETF, or option position inside `ACCT-TAX-02` is automatically filtered by `isCorePolicyTicker()`—requiring zero manual exclude lists—and surfaced only as Row 21 `Excluded: Satellite Sleeve`, completely isolated from `Total Investable Assets`, the 51.1% taxable ceiling, TLH share checks, and rebalance orders. Satellite trading must never touch Core IPS tickers or their harvest partners due to IRS 61-day wash-sale aggregation across the shared account.)*

### 3.2 Six Customary & Institutional Surveillance Visualizations

To provide immediate visual situational awareness on `00_Executive_Dashboard`, the sheet implements six native Google Sheets charts:

1. **Chart 1 — Nominal vs. Tax-Adjusted Asset Allocation Bar (Section 8 Tax Reality Check):**
   * **Chart Type:** Horizontal 100% Stacked Bar Chart (2 bars).
   * **Bar 1 (Nominal Policy View):** Global Equity (`70.0%`) vs. Fixed Income (`30.0%`).
   * **Bar 2 (Tax-Adjusted After-Tax View):** Reduces all `Traditional Pre-Tax` holdings by the 24% deferred ordinary tax liability (`1 - 0.24 = 0.76`) and reduces `Taxable` holdings by `0.188 * Unrealized_Gain_Dollar`, displaying true after-tax purchasing power (~`74.5%` to `75.0%` Equity / `25.0%` to `25.5%` Fixed Income).

2. **Chart 2 — Combined-Slot Relative Drift Bullet Chart (Section 10 $\pm 20\%$ Corridor):**
   * **Chart Type:** Horizontal Bar Chart centered at `0.0%` with vertical reference lines at **`-20.0%`** and **`+20.0%`**.
   * **Formula:** Plots $\frac{\text{Actual Slot Weight} - \text{Target Slot Weight}}{\text{Target Slot Weight}}$ for each of the 7 strategies (aggregating split slots such as `VTI+ITOT+SCHB+SPTM`, `AVLV+DFLV`, and `AVUV+DFSV`). Bars stay **Navy** within $\pm 15\%$, turn **Amber** between $\pm 15\%$ and $\pm 20\%$, and turn **Red** beyond $\pm 20\%$.

3. **Chart 3 — Account Location & Sub-Account Hierarchy Column Chart (Section 8 Fill Order):**
   * **Chart Type:** Stacked Column Chart across 4 columns: `Taxable ($775k)`, `Traditional ($509.6k)`, `Roth + HSA ($299.4k)`, and `Emergency Reserve ($150k)`, color-coded by asset class (US Core, Intl Core, Factor Sleeve, Treasuries, TIPS, Cash).

4. **Chart 4 — Taxable Capacity & Deposit Headroom Gauge (Sections 8 & 14 — Synchronized with v1.4.8):**
   * **Chart Type:** Horizontal Linear Gauge / Bullet Bar tracking **Taxable Account Share of Investable Assets (%)** from `0%` to `70%`:
     * **Current Position:** `48.93%` (`$775,000 / $1,584,000`).
     * **Threshold 1 (`51.10%` Taxable Capacity Limit — `$70,967` Net Deposit Headroom):** The exact point where `ITOT` (`$34,570` declining residual at current balances) reaches `$0` (`VXUS` 17.5% + `AVDV` 7.0% + `VTI` 26.6% = `51.1%`). Crossing `51.1%` turns the indicator **Amber** (`ITOT DEPLETED: UNLOCK DFLV THEN DFSV IN TAXABLE`).
     * **Threshold 2 (`65.00%` Max Taxable Share / `35.00%` Min Qualified Floor):** Section 8 requires revisiting the location rule if Qualified accounts fall below `35.0%` of investable assets (i.e., Taxable exceeds `65.0%`).

5. **Chart 5 — Equity X-Ray: Factor Sub-Caps & US vs. International (Section 6 Guardrails — Updated in v1.4.8):**
   * **Two Donut/Gauge Panels:**
     * *Panel A (Factor Sub-Cap Gauges):* Displays current weights against all four Section 6 factor limits:
       1. Non-Cap-Weighted Equity: `37.0% / 40.0% Cap`
       2. Total Value-Plus-Profitability (`AVLV+DFLV+AVUV+DFSV+AVDV`): `37.0% / 40.0% Cap`
       3. US Large-Cap Value (`AVLV+DFLV`): `15.0% / 15.0% Cap`
       4. Small-Cap Value (`AVUV+DFSV+AVDV`): `22.0% / 25.0% Cap`
     * *Panel B (Geographic Exposure vs. MSCI ACWI IMI):* Compares current International Share of Equity (`35.0%` target) against `ACWI_IMI_INTL_WEIGHT` (`37.0%`). Triggers a review banner if $| \text{Actual Intl \% of Eq} - \text{ACWI\_IMI} | > 5.0\%$.

6. **Chart 6 — Real Capital Target Trajectory & Drawdown Monitor (Sections 1, 3, & 11):**
   * **Chart Type:** Multi-line time-series chart fed by the monthly archive table in `08_Governance_&_Decision_Log`.
   * **Series:** Plots `Actual Investable Assets (in Today's Real Dollars)` against both the **Conservative `$50k/yr` Qualified-Only Trajectory (`2.71%` Baseline to `$4.326M` / `3.59%` Benchmark to `$5.000M`)** and the **Ongoing-Contribution Trajectory (`$50k/yr Qual + Actual Monthly Taxable Contributions`)**, alongside a sub-chart showing **Current Drawdown from High-Water Mark (%)** against the `-35.0%` policy review line.

### 3.3 Customary Institutional KPI Cards (Top Ribbon of `00_Executive_Dashboard`)

A 6-card KPI ribbon sits at the top of the dashboard (`Rows 2–5`):

1. **Total Investable Assets & High-Water Drawdown:** Displays `$1,584,000` | `Drawdown: -0.0% (Review Trigger: -35.0% | 10-pt Factor Stress: -37.6%)`.
2. **Taxable Share & True Deposit Headroom (Synchronized with v1.4.8):** Displays `Taxable Share: 48.9% (Limit: 51.1%)` | `Net Deposit Headroom: $70,967 (ITOT Residual: $34,570)` | `Horizon: ~3 Yrs @$5k/mo | ~7 Yrs @$3.5k/mo | Downsize Year if Proceeds to Taxable`.
3. **Monthly Contribution & Dividend Deployment Clock:** Displays `Pending Contrib Cash: $0 (Due <= 5 B-Days)` | `Pending Div Cash: $0 (Due <= 30 C-Days)`.
4. **Weighted Average Portfolio Expense Ratio & Location Alpha:** Displays `Blended ER: 0.091% ($1,437/yr; +$67/yr from v1.4.8 AVLV shift)` | `Location Alpha: +$1,706/yr (+11 bps)` | `YTD LTCG: $0 / $26,600`.
5. **Pre-59.5 Stress-Test Survival Ratio (Section 4):** Computes $\text{Emergency Reserve} + (0.65 \times \text{Taxable Equity}) = \$653,750$ and divides by `(Annual Essential Spending - Stable Secondary Income)` to show exact years of pre-59.5 crisis runway.
6. **System Action & Governance Status Banner:** Displays `ALL SYSTEMS NOMINAL | ALLOCATION FREEZE ACTIVE (SEC 14)` (Green), `5-DAY CONTRIBUTION / 30-DAY DIVIDEND ORDER DUE` (Amber), or `REBALANCE / WASH-SALE / GOVERNANCE LOCK ALERT` (Red).

---

## 4. Deterministic Business Logic & Formula Specifications

Any developer or AI coding tool implementing this workbook must encode the following eight deterministic algorithms exactly as written.

### 4.1 Dynamic Section 8 Location Cascade, Declining `ITOT` Residual & 51.1% Capacity Ceiling (`05_Rebalance_&_Contribution_Engine`)

Let $P_{\text{total}}$ be current Total Household Investable Assets, decomposed by account bucket into $V_{\text{tax}}$ (Taxable), $V_{\text{trad}}$ (Traditional Pre-Tax), and $V_{\text{roth}}$ (Roth IRA + HSA), where $P_{\text{total}} = V_{\text{tax}} + V_{\text{trad}} + V_{\text{roth}}$.

1. **Household Strategy Target Dollars ($T_s$ under IPS v1.4.8):**
   * $T_{\text{VXUS}} = 0.175 \times P_{\text{total}}$ (`25.0%` of Equity)
   * $T_{\text{AVDV}} = 0.070 \times P_{\text{total}}$ (`10.0%` of Equity)
   * $T_{\text{US\_CORE}} = 0.266 \times P_{\text{total}}$ (`38.0%` of Equity)
   * $T_{\text{AVLV}} = 0.105 \times P_{\text{total}}$ (`15.0%` of Equity)
   * $T_{\text{AVUV}} = 0.084 \times P_{\text{total}}$ (`12.0%` of Equity)
   * $T_{\text{SCHR}} = 0.210 \times P_{\text{total}}$ (`70.0%` of Fixed Income, subject to age-59 glide path)
   * $T_{\text{SCHP}} = 0.090 \times P_{\text{total}}$ (`30.0%` of Fixed Income, subject to age-59 glide path)

2. **Taxable Bucket Target Cascade (Fill Order: `VXUS` $\rightarrow$ `AVDV` $\rightarrow$ `VTI` $\rightarrow$ `DFLV` $\rightarrow$ `DFSV`):**
   * $\text{Target}_{\text{Tax, VXUS}} = \min\big(V_{\text{tax}},\; T_{\text{VXUS}}\big)$
   * $R_1 = \max\big(0,\; V_{\text{tax}} - \text{Target}_{\text{Tax, VXUS}}\big)$
   * $\text{Target}_{\text{Tax, AVDV}} = \min\big(R_1,\; T_{\text{AVDV}}\big)$
   * $R_2 = \max\big(0,\; R_1 - \text{Target}_{\text{Tax, AVDV}}\big)$
   * $\text{Target}_{\text{Tax, VTI}} = \min\big(R_2,\; T_{\text{US\_CORE}}\big)$
   * **The 51.1% Capacity Threshold & Closed-Form Deposit Headroom:** Notice that $T_{\text{VXUS}} + T_{\text{AVDV}} + T_{\text{US\_CORE}} = (0.175 + 0.070 + 0.266) P_{\text{total}} = \mathbf{0.511 \times P_{\text{total}}}$.
     * **Closed-Form Net Taxable Deposit Headroom ($\text{Headroom}_{\text{deposits}}$):** Because adding a net deposit $D$ to Taxable raises both $V_{\text{tax}}$ to $V_{\text{tax}} + D$ and $P_{\text{total}}$ to $P_{\text{total}} + D$, `ITOT` reaches `$0` when $\frac{V_{\text{tax}} + D}{P_{\text{total}} + D} = 0.511$, which solves to:
       $$\text{Headroom}_{\text{deposits}} = \max\left(0,\; \frac{0.511 \times P_{\text{total}} - V_{\text{tax}}}{1 - 0.511}\right) = \max\left(0,\; \frac{\text{Target}_{\text{Qual, ITOT}}}{0.489}\right)$$
       At initial balances ($\text{Target}_{\text{Qual, ITOT}} = \$34,570$), $\text{Headroom}_{\text{deposits}} = \frac{\$34,570}{0.489} = \mathbf{\$70,695 \text{ to } \$70,967}$ (`about $70,000` in Section 8).
     * **Regime 1 ($V_{\text{tax}} \le 0.511 P_{\text{total}}$):** $R_3 = 0$. Therefore, $\text{Target}_{\text{Tax, DFLV}} = 0$, $\text{Target}_{\text{Tax, DFSV}} = 0$, and the remaining US Core target sits in Qualified accounts as the declining residual $\text{Target}_{\text{Qual, ITOT}} = T_{\text{US\_CORE}} - \text{Target}_{\text{Tax, VTI}} \ge 0$.
     * **Regime 2 ($V_{\text{tax}} > 0.511 P_{\text{total}}$ — Capacity Limit Reached):** $\text{Target}_{\text{Qual, ITOT}} = 0$, and excess taxable capacity $R_3 = V_{\text{tax}} - 0.511 P_{\text{total}} > 0$ spills into the taxable-only value twins with **new money only** (never by selling appreciated `VTI`, `VXUS`, or `AVDV`):
       $$\text{Target}_{\text{Tax, DFLV}} = \min\big(R_3,\; T_{\text{AVLV}}\big)$$
       $$\text{Target}_{\text{Tax, DFSV}} = \min\big(\max(0, R_3 - \text{Target}_{\text{Tax, DFLV}}),\; T_{\text{AVUV}}\big)$$
       *(Hard Gate: `DFLV` and `DFSV` targets remain `$0` unless `DFLV_Verified = TRUE`, `DFSV_Verified = TRUE`, and `DFSV_P1_StandIn_Retired = TRUE` in `01_Policy_Config`).*

3. **Qualified Bucket Target Cascade (Roth/HSA vs. Traditional Hierarchy):**
   * Remaining factor targets for Qualified accounts are $T_{\text{Qual, AVUV}} = T_{\text{AVUV}} - \text{Target}_{\text{Tax, DFSV}}$ and $T_{\text{Qual, AVLV}} = T_{\text{AVLV}} - \text{Target}_{\text{Tax, DFLV}}$ (totaling `$299,430` at current balances).
   * **Roth + HSA Fill Order (`AVUV` first $\rightarrow$ `AVLV` second $\rightarrow$ `ITOT` third):**
     * $\text{Target}_{\text{Roth, AVUV}} = \min(V_{\text{roth}}, T_{\text{Qual, AVUV}})$
     * $\text{Target}_{\text{Roth, AVLV}} = \min(\max(0, V_{\text{roth}} - \text{Target}_{\text{Roth, AVUV}}), T_{\text{Qual, AVLV}})$
     * $\text{Target}_{\text{Roth, ITOT}} = \min(\max(0, V_{\text{roth}} - \text{Target}_{\text{Roth, AVUV}} - \text{Target}_{\text{Roth, AVLV}}), \text{Target}_{\text{Qual, ITOT}})$
   * **Traditional Pre-Tax Fill Order (`SCHR` $\rightarrow$ `SCHP` $\rightarrow$ residual `ITOT`, `AVLV`, `AVUV`):** Absorbs $T_{\text{SCHR}}$, $T_{\text{SCHP}}$, and any qualified equity target not held in Roth/HSA.

### 4.2 Monthly Contribution Funding Cascade & Account-Constrained Order Generator (`05_Rebalance_&_Contribution_Engine`)

Executed whenever monthly surplus cash arrives (and within **5 business days** of settlement for any `CASH_CONTRIB` balance):

1. **Step 1 — 5-Tier Monthly Surplus Funding Cascade (Section 10):**
   Given total monthly household savings surplus $M_{\text{surplus}}$:
   * **Tier 1 (Emergency Reserve):** $\text{Fund}_{\text{Emerg}} = \min\big(M_{\text{surplus}},\; \max(0, \text{Emergency\_Floor} - \text{Current\_Emerg\_Balance})\big)$.
   * **Tier 2 (HSA):** Allocate remaining surplus up to the remaining annual statutory HSA limit.
   * **Tier 3 (Solo 401(k), IRAs, & Employer Plans):** Allocate remaining surplus according to scheduled payroll/self-employed contributions (designated as **Roth** if projected MFJ taxable income $< \$403,500$, or **Traditional** if $\ge \$403,500$ per Section 9).
   * **Tier 4 (Taxable Brokerage Accounts):** Allocate remaining core investment surplus (`$2,000–$5,000/month` typical).
   * **Tier 5 (Hobby Fund):** Only if funded from additional earned income and `Current_Hobby_Balance < HOBBY_FUND_CAP`.

2. **Step 2 — Account-Constrained Gap-Proportional Allocation Formula (Section 10):**
   For each account $a$ receiving a settled deposit $C_a$ (plus any carried-forward fractional share residual $r_{a, t-1}$ from prior months, so total deployable cash is $D_a = C_a + r_{a, t-1}$):
   * Identify the set of eligible slots $S_a$ that account $a$'s `Tax_Bucket` is permitted to hold under Section 4.1 above.
   * For each eligible slot $s \in S_a$, compute the **Positive Slot Gap** within that account tier (using live market values before the purchase):
     $$\text{Gap}_{a, s} = \max\Big(0,\; \text{Target}_{a, s} - \text{CurrentMV}_{a, s}\Big)$$
   * Sum the positive gaps across all eligible slots in account $a$: $\text{TotalGap}_a = \sum_{s \in S_a} \text{Gap}_{a, s}$.
   * Compute the unrounded dollar allocation for each underweight slot $s \in S_a$ (holdings at or above target have $\text{Gap}_{a, s} = 0$ and receive `$0`):
     $$\text{Alloc\$}_{a, s} = D_a \times \frac{\text{Gap}_{a, s}}{\text{TotalGap}_a}$$

3. **Step 3 — Section 9 Underwater Lot & Split-Slot Ticker Routing Filter (Taxable Accounts Only):**
   For each taxable slot $s$ with $\text{Alloc\$}_{a, s} > 0$, determine the **Execution Ticker** $T_{\text{exec}}(s)$:
   * **Case A (Active 30-Day Post-Harvest Window):** If slot $s$ was harvested within the preceding 30 calendar days, $T_{\text{exec}}(s) = \text{Active\_Harvest\_Partner}(s)$ (per Section 9 *Purchases while a slot is split*).
   * **Case B (Un-harvested Lot $\le -5.0\%$ Underwater — Sec 9):** If any open tax lot of the primary ticker $T_0(s)$ in `03_Holdings_&_Lots` has `Unrealized_GL_Pct <= -0.050` (`Slot_Underwater_5Pct_Flag = TRUE`), buying $T_0(s)$ today would trigger a 30-day wash-sale lock and prevent harvesting that lot if it drops further. Therefore:
     * If `Primary_Partner` $P_1(s)$ has no loss sale in the trailing 30 days, set $T_{\text{exec}}(s) = P_1(s)$ (`SCHB` for `VTI`, `IXUS` for `VXUS`, `DISV` for `AVDV`) so the underwater $T_0(s)$ lot stays 100% harvestable!
     * If $P_1(s)$ is locked inside a 30-day loss-sale window, redirect $\text{Alloc\$}_{a, s}$ proportionally to the other underweight taxable slots that have no wash-sale conflict.
   * **Case C (Normal — No Lot $\le -5.0\%$ and No 30-Day Lock):** $T_{\text{exec}}(s) = T_0(s)$ (`VTI`, `VXUS`, `AVDV`, or `DFLV`/`DFSV` once >51.1%).

4. **Step 4 — Whole-Share Rounding & Residual Cash Carry-Forward (Section 10):**
   * If `Fractional_ETF_Supported == TRUE` (e.g., Fidelity):
     $$\text{Order\_Dollars}_{a, s} = \text{Alloc\$}_{a, s}, \quad \text{Residual\_Cash}_a = \$0$$
   * If `Fractional_ETF_Supported == FALSE` (e.g., Schwab ETFs):
     $$\text{Whole\_Shares}_{a, s} = \text{FLOOR}\left(\frac{\text{Alloc\$}_{a, s}}{\text{Live\_Price}\big(T_{\text{exec}}(s)\big)},\; 1\right)$$
     $$\text{Order\_Dollars}_{a, s} = \text{Whole\_Shares}_{a, s} \times \text{Live\_Price}\big(T_{\text{exec}}(s)\big)$$
     $$\text{Residual\_Cash}_a = D_a - \sum_{s \in S_a} \text{Order\_Dollars}_{a, s}$$
     The residual $\text{Residual\_Cash}_a$ stays in settlement cash and automatically adds to next month's deployable cash $D_{a, t+1}$.

### 4.3 Phase 4 Tranche Allocation Engine & Parallel Contributions (`05_Rebalance_&_Contribution_Engine`)

During Phase 4 deployment (`PHASE4_ACTIVE = TRUE`):
* **Segregation of Phase 4 Cash vs. Ongoing Monthly Contributions (Section 12):**
  * Scheduled Phase 4 tranches ($D_k \approx \$141,800$ on the 5 pre-set calendar dates) draw **exclusively** from `CASH_P4`.
  * Ongoing monthly deposits arriving during Phase 4 (`CASH_CONTRIB`) are invested within 5 business days of arrival via the Section 4.2 Monthly Order Generator above, completely independent of the 5 tranches.
* **Tranche $k$ Allocation Formula:**
  * Immediately before tranche $k$, recalculate targets from current $P_{\text{total}}$ and $V_{\text{tax}}$:
    $$\text{Target}_{\text{VXUS}} = 0.175 \times P_{\text{total}}, \quad \text{Target}_{\text{AVDV}} = 0.070 \times P_{\text{total}}, \quad \text{Target}_{\text{VTI}} = V_{\text{tax}} - \text{Target}_{\text{VXUS}} - \text{Target}_{\text{AVDV}}$$
  * Compute positive gaps $\text{Gap}_i = \max(0, \text{Target}_i - \text{CurrentMV}_i)$ for $i \in \{\text{VXUS}, \text{AVDV}, \text{VTI}\}$, and allocate $D_k \times \frac{\text{Gap}_i}{\sum \text{Gap}_i}$.
  * *(Note: Because Section 12 imposes a total harvest blackout on `VTI`, `VXUS`, and `AVDV` during Phase 4 through Day 31 after the final tranche, all Phase 4 tranches and Phase 4 monthly contributions buy `VTI`, `VXUS`, and `AVDV` directly).*

### 4.4 Phase 4 Qualified Sub-Band Check

While `PHASE4_ACTIVE = TRUE`, household equity weight is measured pro forma (treating `CASH_P4` and `CASH_CONTRIB` in equity accounts as equity). Simultaneously, compute the **Section 8 Implied Qualified Equity Share**:
$$S_{\text{qual, target}} = \frac{0.70 \times P_{\text{total}} - V_{\text{tax}}}{P_{\text{qual}}}$$
* At initial balances (`$1,109,000` target equity less `$775,000` taxable equity = `$334,000` qualified equity across `$34,570` `ITOT` + `$133,080` `AVUV` + `$166,350` `AVLV`), $S_{\text{qual, target}} = \frac{\$334,000}{\$809,000} = \mathbf{41.29\%}$.
* Let $S_{\text{qual, actual}} = \frac{\text{MV}_{\text{ITOT}} + \text{MV}_{\text{AVUV}} + \text{MV}_{\text{AVLV}} + \text{MV}_{\text{PlanProxies}}}{P_{\text{qual}}}$.
* **Trigger Rule:** If $|S_{\text{qual, actual}} - S_{\text{qual, target}}| > 0.050$, flag `REBALANCE QUALIFIED POOL (SCHR/SCHP vs. ITOT/AVUV/AVLV)`.

### 4.5 The 5-Step Prescriptive Quarterly Rebalancing Waterfall (`05_Rebalance_&_Contribution_Engine`)

When either the **Asset Class Band** ($\pm 5\%$ absolute) or any **Combined-Slot Band** ($\pm 20\%$ relative, summing original tickers, harvest partners, and value twins `DFLV`/`DFSV`) is breached at a quarterly review, the engine generates trades in strict 5-step sequence:
1. **Step 1 (Incoming Monthly Contributions / Downsize Proceeds):** Route via Section 4.2 above.
2. **Step 2 (Accumulated Taxable Distributions — 30-Day Clock):** Route `CASH_SETTLE` to the most underweight taxable slot, applying the same Section 4.2 Step 3 filter (diverting to the partner or another underweight slot if any lot of the ticker is $\le -5.0\%$ underwater).
3. **Step 3 (Tax-Free Qualified Account Trades):** Trade `SCHR`, `SCHP`, `ITOT`, `AVUV`, and `AVLV` inside Traditional and Roth/HSA accounts to absorb household drift (including offsetting persistent taxable drift or employer plan proxy drift; fixed income `SCHR`/`SCHP` serves as the primary rebalancing reserve).
4. **Step 4 (Taxable Loss Harvesting Trades):** If a taxable slot is overweight and holds lots meeting the TLH threshold, execute reduction via loss harvest.
5. **Step 5 (Taxable Long-Term Gain Budget Cap):** Any remaining taxable sale requires `Holding_Period_Class = "Long-Term"` and $\text{Realized\_Gain} \le (\text{Annual\_LTCG\_Budget} - \text{YTD\_Realized\_LTCG})$.

### 4.6 The 61-Day Household Wash-Sale & Daisy-Chain Partner State Machine (`06_TLH_&_Dividend_Router`)

For each taxable slot $s \in \{\text{VTI}, \text{VXUS}, \text{AVDV}\}$ (and `DFLV`, `DFSV` once active):
1. **Blackout Gate:** If `PHASE4_ACTIVE = TRUE` or `TODAY() - Last_Phase4_Tranche_Date < 31`, status = `BLACKOUT: PHASE 4 ACTIVE`.
2. **Threshold Test:** Sum `Unrealized_GL_Dollar` for all lots of ticker $T$ where `Unrealized_GL_Pct <= -0.050`. Harvest is eligible only if $\sum \text{Loss} \le -\$3,000$.
3. **Backward 30-Day Acquisition Scan:** Query `04_Transactions_61d` across *all* household accounts for any `BUY`, `DRIP_BUY`, or `PENDING_BUY` in $T$'s `Identity_Group` where `Days_Since_Trade <= 30`.
   * *Note on Underwater Contribution Routing:* Because Section 4.2 Step 3 automatically switches monthly contribution buys to the **Primary Partner** as soon as any lot of $T$ drops to $-5.0\%$, $T$ itself will remain free of recent 30-day purchases when it deepens to the $-\$3,000$ harvest threshold!
   * If a prior purchase of $T$ *did* occur within 30 days in a `Taxable` account (e.g., a sudden single-month crash): warn `PARTIAL/FULL WASH SALE — SELL ONLY UNMATCHED SHARES OR WAIT UNTIL DAY 31`.
   * If found in `Traditional`, `Roth`, `HSA`, or `Employer Plan`: flag `CRITICAL BLOCK: IRA/HSA/401K WASH SALE (PERMANENT LOSS DISALLOWANCE)`.
4. **Partner Selection (Primary vs. Secondary):**
   * If **Primary Partner** ($P_1$) has no loss sale in the trailing 30 days: output `BUY PRIMARY PARTNER` (`SCHB`, `IXUS`, or `DISV`).
   * If $P_1$ is inside a 61-day loss-sale window (or if $P_1$ itself is the ticker being harvested after a prior underwater contribution routed into $P_1$!) AND **Secondary Partner** ($P_2$) is verified: output `BUY SECONDARY PARTNER` (`SPTM`, `SPDW`+`SPEM` in `VXUS_DEV_SHARE` ratio, or `FNDC` once Phase 1 qualified `FNDC` is sold + 30 days).
5. **Post-Harvest 30-Day Forward Lock:** Upon logging a harvest sale on trade date $t_{\text{sale}}$, set `Lock_Until_Date` = $t_{\text{sale}} + 30$ for the sold ticker across all household accounts, and route all purchases for that slot into the newly purchased partner through $t_{\text{sale}} + 30$.

### 4.7 Section 1, 8, & 14 Calculators (`07_Liquidity_&_Tax_Planners`)

In addition to the **Section 4 Synthetic Pre-59.5 Fixed Income Withdrawal Calculator** ($\text{Swap\$} = \text{clip}(0.70P - E + 0.30W, 0, W)$) and the **December 31 Section 199A QBI Planner** (`<$403,500` Roth; `$403,500–$553,500` Traditional corridor; `>$553,500` Traditional), Tab `07_Liquidity_&_Tax_Planners` implements two projection engines:

1. **Contribution-Adjusted Required Real Return Solver (Section 1):**
   Solves for geometric real return $r$ across all four Social Security tiers under both $C_{\text{tax}} = \$0$ (conservative IPS baseline table) and actual/planned annual taxable contributions $C_{\text{tax}} \in [\$24,000, \$60,000]$:
   $$\text{FV}(r) = \$1,584,000(1+r)^{20} + \$200,000(1+r)^{17} + \big(\$50,000 + C_{\text{tax}}\big)\frac{(1+r)^{20}-1}{r} = \text{Capital\_Target}$$

2. **51.1% Taxable Capacity & Downsize Horizon Projector (Sections 8 & 14 — Synchronized with v1.4.8):**
   Projects the year $t^*$ when the Taxable Account Share reaches **`51.1%`** of Investable Assets (`ITOT = $0`) under two scenarios (**With Downsize to Taxable** vs. **Without Downsize**):
   * Current Taxable Balance $V_{\text{tax}, 0} = \$775,000$, Current Qualified Balance $V_{\text{qual}, 0} = \$809,000$, Net Taxable Deposit Headroom $= \$70,967$.
   * **Scenario A (Downsize Proceeds `~$200,000` Deposited to Taxable in Year 2–4):** Because `$200,000 > $70,967`, `ITOT` reaches `$0` **immediately upon receipt of the downsize proceeds** at any monthly contribution rate.
   * **Scenario B (Without Downsize — Net Contribution Differential):** Models annual Taxable growth + contributions $C_{\text{tax}}$ against Qualified growth + contributions $C_{\text{qual}} = \$50,000$:
     * At `$5,000/month` (`$60,000/yr` to Taxable vs. `$50,000/yr` to Qualified): reaches `51.1%` in **~3 years**.
     * At `$3,500/month` (`$42,000/yr` to Taxable vs. `$50,000/yr` to Qualified, with 100%-equity Taxable compounding faster than 41.3%-equity Qualified): reaches `51.1%` in **~7 years**.
     * At `$2,000/month` (`$24,000/yr` to Taxable vs. `$50,000/yr` to Qualified): `51.1%` limit does not bind from contributions alone.
   * When $t^* \le 1.5$ years away or when a residence sale contract is signed, the system flags `OPEN ITEM ALERT (SEC 15): VERIFY DFLV & DFSV PROSPECTUSES AND DESIGNATE HARVEST PARTNERS`.

### 4.8 Section 13 & 14 Governance Guardrail Equations (`08_Governance_&_Decision_Log`)

1. **Slot-Level 5% Minimum Position Check (Section 13 — v1.4.8 Rule):**
   For every strategy slot $s \in \{\text{EQ\_US\_CORE}, \text{EQ\_INTL\_CORE}, \text{EQ\_US\_LCV}, \text{EQ\_US\_SCV}, \text{EQ\_INTL\_SCV}, \text{FI\_TREAS}, \text{FI\_TIPS}\}$, compute the **Combined Slot Share of Sleeve**:
   $$\text{Slot\_Sleeve\_Share}_s = \frac{\sum_{i \in \text{Tickers}(s)} \text{MV}_i}{\text{Total\_Sleeve\_MV}}$$
   * Because `VTI`, `ITOT`, `SCHB`, and `SPTM` belong to `EQ_US_CORE`, their combined weight (`~38.0%` of equity) is tested against `MIN_SLOT_SLEEVE_SHARE` (`5.0%`), never `ITOT` in isolation.

2. **Section 14 Allocation Freeze & Two-Step Limit Amendment Lock:**
   * **Allocation Freeze Check:**
     ```excel
     =IF(AND(ALLOCATION_FREEZE_ACTIVE=TRUE, Proposed_Weight_Change<>0, Is_Risk_Reduction=FALSE),
         "BLOCKED BY SEC 14 ALLOCATION FREEZE (LOCKED UNTIL FIRST JAN REVIEW AFTER PHASE 5)",
         "ALLOWED")
     ```
   * **Two-Step Limit Amendment Check:**
     ```excel
     =IF(AND(Proposed_Slot_Weight > Prior_Slot_Weight, YEAR(TODAY()) = YEAR(LAST_SEC6_LIMIT_CHANGE_DATE)),
         "BLOCKED BY SEC 14 TWO-STEP RULE: LIMITS AND ALLOCATIONS MAY NOT BE RAISED IN THE SAME REVIEW CYCLE",
         "ALLOWED")
     ```

---

## 5. Automation & Data Integration Contracts

To keep your future implementation flexible, the workbook uses a **"Drop-In Table Contract"**:

1. **Option A — Manual Zero-Code Workflow (10–15 mins/month):**
   * When monthly contributions settle, enter the deposit amount in `05_Rebalance_&_Contribution_Engine` (or paste positions CSV into `03_Holdings_&_Lots`) and read the **Monthly Order List** (whole shares rounded down for Schwab, exact dollars for Fidelity).
   * Quarterly/Annually, paste "Lot Details" and "Last 30 Days Transactions" CSVs from Schwab and Fidelity.
   * Live ETF prices update automatically via native `GOOGLEFINANCE()`.

2. **Option B — Google Apps Script Normalizer (1-Click Button):**
   * An Apps Script bound to the sheet watches `/02_Custodian_Lot_Drops/`, parses Schwab and Fidelity CSV headers into `03_Holdings_&_Lots` and `04_Transactions_61d`, checks for new `DEP_CONTRIB` or `DIV_CASH` arrivals, and appends a monthly snapshot row (including YTD taxable and qualified contributions) to `08_Governance_&_Decision_Log`.

3. **Option C — SimpleFIN Bridge / Python API Integration:**
   * A lightweight Python or Apps Script connector calls the SimpleFIN `/accounts` endpoint daily to detect newly settled `DEP_CONTRIB` deposits (starting the 5-business-day clock) and `DIV_CASH` distributions (starting the 30-calendar-day clock), while preserving the manual/CSV lot-level cost basis table in `03_Holdings_&_Lots`.

---

## 6. Acceptance Test Suite (14 Pre-Launch Verification Scenarios)

Before using the workbook for live Phase 1–4 execution or monthly contribution routing, run these 14 test cases against your formulas to verify 100% compliance with IPS v1.4.8:

| Test ID | Scenario Input | Expected System Output | IPS Ref |
| :--- | :--- | :--- | :--- |
| **T1: Phase 0 Gate Lock (Including Auto-ETF Ban)** | Set `Auto_ETF_Buys_Disabled = FALSE` on `SCHW_TAX_JT` in `02_Accounts_Master`. | Dashboard banner turns **RED** (`PHASE 0 HARD GATE LOCKED: DISABLE RECURRING TAXABLE ETF AUTO-BUYS`); all trade tickets display `BLOCKED`. | Sec 9, 12 |
| **T2: Phase 1 Rebuild (`AVLV` 15% / `ITOT` $34.57k) & Stand-In** | Enter a taxable `SCHR` lot with a `-$3,500` (`-6%`) loss in `03_Holdings_&_Lots`. | Phase 1 ticket targets `SCHR` `$332,500`, `SCHP` `$142,500`, `ITOT` `$34,570`, `AVUV` `$133,080`, `AVLV` `$166,350`; blocks `SCHR`/`VGIT` for 31 days and outputs `SELL TAXABLE SCHR FIRST, BUY IEF (OR SGOV) STAND-IN IN QUALIFIED`. | Sec 6, 8, 12 |
| **T3: Phase 4 Pro Forma Band & Parallel Deposit** | Set `PHASE4_ACTIVE = TRUE` with `$567,200` `CASH_P4`, and log a fresh `$3,500` monthly deposit (`CASH_CONTRIB`) into Taxable. | `CASH_P4` tranches remain fixed at `$141,800`; the `$3,500` `CASH_CONTRIB` generates a separate 5-business-day order list proportional to taxable gaps without altering the Phase 4 schedule. | Sec 10, 12 |
| **T4: Partial-Lot Harvest & Split-Slot Routing** | Harvest 1 losing tranche of `VTI` (`-$4,000` loss) into `SCHB` while retaining 4 winning lots of `VTI`. Log a `$1,200` `VTI` dividend and a `$3,000` monthly contribution 10 days later. | Combined slot `VTI + ITOT + SCHB` counts as 1 strategy (`26.6%` portfolio target); both the `$1,200` dividend and `VTI`'s share of the `$3,000` contribution are routed into **`SCHB`**, blocking `VTI` buys for 30 days. | Sec 9, 10, 13 |
| **T5: Double-Dip Daisy-Chain Harvest** | Log a `VXUS -> IXUS` harvest 14 days ago. Drop `IXUS` price by `7%` (`-$18,000` loss) today. | Engine sees `VXUS` is locked inside the 61-day window; outputs `HARVEST IXUS INTO SECONDARY PARTNER: BUY 75% SPDW + 25% SPEM` (and blocks `VEU`, `SCHF`, `ACWX`, `CWI`). | Sec 9 |
| **T6: Underwater Lot Monthly Contribution Diversion** | Leave `VXUS` unharvested with 1 lot at `-5.4%` (`-$1,800` loss, below the `$3,000` harvest minimum) when a `$4,000` monthly taxable contribution arrives. | Order generator detects `Slot_Underwater_5Pct_Flag = TRUE` on `VXUS`; routes `VXUS`'s gap-proportional dollar share into **`IXUS`** (Primary Partner) so the underwater `VXUS` lot stays free of a 30-day purchase lock. | Sec 9, 10 |
| **T7: Pre-59.5 Synthetic Withdrawal Swap** | Set `Emergency_Reserve = $0`, `Owner_Age = 54`, `Portfolio = $1,200,000`, `Equity = $780,000 (65%)`, and request `$40,000` withdrawal (`VTI` sold at a loss). | Selects highest-basis `VTI` lot; computes $\text{Swap} = \min(40k, 0.70(1160k) - 740k) = \$40,000$; sells `$40,000` `SCHR` and buys `$40,000` **`AVUV` or `AVLV`** (blocks `ITOT` due to `VTI` loss). | Sec 4 |
| **T8: Sec 199A Corridor Switch** | Enter projected 2026 MFJ taxable income of `$460,000` on December 20, 2026. | Flags `SSTB PHASE-OUT CORRIDOR ($403.5k–$553.5k)`: instructs using **Pre-Tax Traditional** Solo 401(k) contributions to claw back phased-out QBI. | Sec 9, 14 |
| **T9: Monthly Contribution Whole-Share Rounding (Schwab)** | Log a `$3,500` settled deposit (`CASH_CONTRIB`) in `SCHW_TAX_JT` (`Fractional_ETF_Supported = FALSE`) plus `$42` carried residual (`$3,542` deployable). | Splits `$3,542` in proportion to positive taxable gaps (`VXUS`, `AVDV`, `VTI`), rounds each order down to whole shares (`FLOOR`), sets a 5-business-day deadline, and records the new residual cash carry-forward. | Sec 4, 10 |
| **T10: Closed-Form `$70,967` Headroom & 51.1% Ceiling** | At initial balances (`$775,000` Taxable / `$809,000` Qualified), deposit `$70,967` of new cash into Taxable (`$845,967` Taxable / `$1,654,967` Total = `51.117%`). | Verifies `ITOT` target hits `$0` right at `$70,967` of net taxable deposits; any subsequent taxable dollar unlocks **`DFLV`** (first, for the 15% `AVLV` slot) and **`DFSV`** (second). | Sec 8, 10, 14 |
| **T11: Employer Plan Index-Conflict Gate** | Add a partner 401(k) fund in `Table 1C` that tracks the `CRSP US Total Market Index` or `FTSE Global All Cap ex US Index`. | `Taxable_Index_Conflict_Check` flags **`FAIL — BLOCKED BY SEC 8/9 (PERMANENT WASH-SALE RISK WITH TAXABLE VTI/VXUS)`** and locks the Phase 0 gate until a non-conflicting index (e.g., S&P 500) is selected. | Sec 8, 9, 15 |
| **T12: Monthly Surplus 5-Tier Funding Waterfall** | Set `Emergency_Reserve = $142,000` (`$8,000` below `$150k` floor) and input `$10,000` monthly household surplus. | Routes the first `$8,000` to `Emergency_Reserve` (replenishing it to `$150,000` per Sec 4/10) and cascades only the remaining `$2,000` to HSA / Qualified / Taxable accounts. | Sec 4, 10 |
| **T13: Declining `ITOT` Residual vs. 5% Slot Minimum (v1.4.8)** | Reduce `ITOT` in Qualified to `$5,000` (`0.45%` of equity) while `VTI` in Taxable is `$416,420` (`37.55%` of equity). | `Slot_Sleeve_Share` evaluates `VTI + ITOT = 38.0% >= 5.0%` and outputs **`PASS (COMBINED SLOT COMPLIANT; ITOT IS DECLINING RESIDUAL)`** with zero false alerts. | Sec 8, 13 |
| **T14: Sec 14 Allocation Freeze & Two-Step Limit Lock (v1.4.8)** | Attempt to raise `EQ_US_LCV` (`AVLV`) from `15%` to `18%` and `MAX_LCV_SHARE_OF_EQ` from `15%` to `20%` while `ALLOCATION_FREEZE_ACTIVE = TRUE` or in the same year. | Governance tab flags **`CRITICAL VIOLATION (SEC 14): BLOCKED BY ALLOCATION FREEZE AND TWO-STEP LIMIT RULE (LIMITS & ALLOCATIONS CANNOT BE RAISED TOGETHER)`**. | Sec 6, 14 |