# Wave 1 (`v1.9.0`) Specification Addendum: Decoupled Spine, Microstructure Router, Wash-Sale Graph, IRC § 246(c) Gate & `SpecID` Ticket Generator

**Governing Policy:** Household Investment Policy Statement (IPS) v1.4.8  
**System Release:** `v1.9.0` (Post-MVP Wave 1 of 3)  
**Backlog Items Covered:** `OSS-01`, `OSS-04`, `FEAT-10`, `FEAT-08`, `FEAT-09`, `FEAT-01` (+ Decoupling Rules `DEC-01`, `DEC-03`, `DEC-04`, `DEC-05`)

---

## 1. `OSS-01` (+ `DEC-01, 03, 05`): Statutory Tax Pack & Declarative Household/Custodian Config

### 1.1 Public Statutory Tax Pack (`CONFIG.STATUTORY_TAX_PACKS['2026']`)
Separates annual federal/state statutory thresholds from household parameters:
* **Filing Brackets & Deductions (`mfj`, `single`):** Standard deduction (`$32,200` MFJ / `$16,100` Single; `+$3,300` age 65+), 0% LTCG ceiling (`$98,900` MFJ), 15% LTCG ceiling (`$613,700` MFJ), NIIT threshold (`$250,000` MFJ / `$200,000` Single, `3.8%` surtax).
* **2026 Retirement & Cliff Thresholds:** IRC § 402(g) employee elective deferral (`$24,500`; `+$8,000` age 50+; `+$11,250` ages 60–63), § 415(c) defined-contribution limit (`$72,000`), Family HSA (`$8,750`), § 199A SSTB corridor (`$403,500`–`$553,500` MFJ), Medicare IRMAA Tier 1 (`$218,000` MFJ), 2-person `400% FPL` (`$84,600` CONUS), QCD cap (`$111,000`/owner).
* **State Profiles (`STATE_TAX_PROFILES`):** Marginal ordinary/LTCG rates and US Treasury exemption flags (`FL`, `TX`, `CA`, `NY`, `WA`, `DEFAULT`).
* **Dynamic Rate Resolver (`resolveHouseholdTaxRates`):** Computes `marginalOrdinaryRate`, `niitRate` (applied only when `projectedMagi > niitThreshold`), `stateRate`, `combinedOrdDivRate`, and `combinedQualDivRate` dynamically without hardcoding `18.8%` / `27.8%`.

### 1.2 Custodian Execution & `SpecID` Profiles (`CONFIG.CUSTODIAN_PROFILES`)
Replaces custodian name string-checks with declarative capabilities (`DEC-03`):
* `Schwab`: `supportsFractionalEtf: false`, `specIdTiming: 'PRE_TRADE_TICKET'`
* `Fidelity`: `supportsFractionalEtf: true`, `specIdTiming: 'POST_TRADE_BEFORE_T1_SETTLEMENT'`
* `Vanguard` / `IBKR` / `Chase`: Pre-populated for multi-custodian extensibility.

---

## 2. `OSS-04`: Pure-Function Engine Contract, Fixed-Point Rounding & `SHA-256` Audit Hash

* **Fixed-Point Helpers:** `toCents(x)`, `fromCents(c)`, `toMicroShares(q)`, `fromMicroShares(m)` eliminate IEEE-754 floating-point drift in cash residual and lot share matching.
* **Explicit Evaluation Clock (`asOfDate`):** Pure Layer 2 evaluators accept `options.asOfDate` (`YYYY-MM-DD`) rather than relying on wall-clock `new Date()`.
* **Pure Entry Point:** `evaluatePortfolioOsPure(householdCfg, taxPack, accounts, lots, tx61d, quotes, asOfDate)` executes zero Sheet/UI I/O and returns `{ asOfDate, metrics, inflowPlan, tlhRows, dividendPlan, rebalanceEval, auditSha256 }`.
* **Immutable Snapshot Hash:** `appendMonthlyGovernanceSnapshot()` embeds `SHA-256` state digest prefix + engine semver (`v1.9.0`) into `08_Governance_&_Decision_Log`.

---

## 3. `FEAT-10`: Greedy Whole-Share Water-Filling & Microstructure Order Guardrails

* **Greedy Whole-Share Residual Top-Up:** For whole-share accounts (`fractionalSupported === false`), after initial proportional `FLOOR(alloc / price)` allocation, remaining cash $R_a$ iteratively purchases `+1` share of the most underweight eligible ticker whose collared price $\le R_a$, repeating until $R_a < \min(\text{eligible prices})$ before carrying residual forward.
* **Marketable Limit Collars & Execution Windows (`CONFIG.MICROSTRUCTURE_PROFILES` — Amended `v2.5.0`/`v2.7.0` `M12`):**
  * Whole-share accounts (`supportsFractionalEtf: false`) always use collared **Marketable Limit Orders (`Day`)** sized strictly against `Limit_Price = FLOOR(Alloc / Limit_Price)`:
    * Core US / Treasury ETFs (`VTI`, `ITOT`, `SCHB`, `SPTM`, `SCHR`, `SCHP`, `IEF`, `SGOV`): `5 bps` collar (`+15 bps` on staged bulk waves); window `10:00–15:30 ET` (avoid `09:30–09:45` & `15:45–16:00 ET`).
    * Core International ETFs (`VXUS`, `IXUS`, `SPDW`, `SPEM`): `8 bps` collar (`+15 bps` on staged bulk waves); window `10:00–11:30 ET` (London/EU underlying market overlap).
    * Active Factor ETFs (`AVLV`, `DFLV`, `AVUV`, `DFSV`, `AVDV`, `DISV`, `FNDC`): `10 bps` collar (`+20 bps` on staged bulk waves); US `10:00–15:30 ET` / Intl `10:00–11:30 ET`.
  * Fractional-share staged waves (`supportsFractionalEtf: true`) default to `FIDELITY_WAVE_ORDER_TYPE = 'DOLLAR_MARKET_SPREAD_GATED'` (100% cash sweep with `0` collar cash dust after verifying live `Ask - Bid <= maxSpreadDollars` inside the `10:00–11:30 ET` window), with `'FRACTIONAL_LIMIT'` selectable on `01_Policy_Config`.
  * **Spread Gate (IPS Sec 14):** If live quote `bid` and `ask` are supplied and `(ask - bid) / mid > 10 bps`, order status flags `HALT_CHECK_SPREAD (>10 bps)`; when bid/ask quotes are unavailable, order tickets prompt `CHECK_SPREAD_MANUALLY (<= $X.XX)`.

---

## 4. `FEAT-08` & `FEAT-09`: Equivalence-Class Wash-Sale Graph & IRC § 246(c) Ex-Date Gate

* **`INDEX_EQUIVALENCE_CLASSES` (`FEAT-08`):** Maps every policy, partner, twin, and common benchmark ticker (`VTI`/`ITOT`/`VTSAX` $\rightarrow$ `CRSP_OR_SP_TMI_TAX_TWIN`; `IXUS`/`ACWX` $\rightarrow$ `MSCI_ACWI_EX_US_FAMILY`; `VXUS`/`VEU` $\rightarrow$ `FTSE_GLOBAL_EX_US`, etc.) and defines ordered $N$-tier `partnersRing[]` per slot. If all ring tiers have a loss sale within trailing 30 calendar days, outputs `WAIT_UNTIL_DAY_31`.
* **IRC § 246(c) & § 852(b)(4) Net-Alpha Gate (`FEAT-09` — Amended `v2.5.1` Errata `M8`/`L12`):**
  * For any losing lot with `daysHeld <= 60` that captured (or sits within $\pm 60$ calendar days of) an ex-dividend date where accrued holding days at sale $\le 60$:
    $$\text{Penalty}_{\text{246c}} = \text{Div}_{\text{qual}}(L) \cdot (\tau_{\text{ord}} - \tau_{\text{qdiv}}), \quad \text{Benefit}_{\text{TLH}} = |\text{Loss}_{\text{unrechar}}(L)| \cdot \tau_{\text{base}}(1 - \gamma_{\text{deferral}}) + |\text{Loss}_{\text{rechar852}}(L)| \cdot \tau_{\text{ltcg}}(1 - \gamma_{\text{deferral}})$$
    where $\tau_{\text{base}} = \tau_{\text{ord}}$ for Short-Term lots (`daysHeld <= 365`) and $\tau_{\text{ltcg}}$ for Long-Term lots (`daysHeld > 365`).
  * Under **IRC § 852(b)(4)**, if a lot held $\le 180$ days received an ETF `LTCG_DIST` capital-gain distribution, loss up to `LTCG_DIST` is recharacterized from Short-Term ($\tau_{\text{ord}}$) to Long-Term ($\tau_{\text{ltcg}}$) rather than automatically blocked; `DEFER_246C` / `DEFER_852B4` triggers only when net benefit falls below `minNetTaxBenefit` (`$250`).

---

## 5. `FEAT-01`: Custodian `SpecID` Trade Ticket Generator

`generateSpecIdSaleTicket(params)` produces deterministic, copy-pasteable lot disposal instructions:
* **TLH Mode:** Eligible § 246(c)-cleared losing lots (`unrealizedPct <= -5%`, `daysHeld > 30`), sorted `unrealizedDollar ASC` (largest dollar losses first).
* **Pre-59.5 Withdrawal Mode (IPS Sec 4):** `VTI -> AVDV -> VXUS` priority, sorted `basisPerShare DESC` (highest basis per share first).
* **Rebalance LTCG Mode (IPS Sec 9 — Amended `v2.5.1` Errata `M3`/`L12`):** Filters strictly to **overweight Taxable equity slots** first (`overweightSlotIds`), then sorts Long-Term lots (`daysHeld > 365`) by **embedded gain per dollar of proceeds `(price - basisPerShare) / price` ASCENDING** (lowest taxable gain per dollar raised across heterogeneous share prices), capped by dynamic remaining `LTCG_ANNUAL_BUDGET` (`$0` in `HIGH_INCOME` years, minus YTD realized gains).
* Embeds custodian timing (`PRE_TRADE_TICKET` vs. `POST_TRADE_BEFORE_T1_SETTLEMENT`) and marketable limit sell collar.

---

## 6. Wave 1 Acceptance Tests (`T15`–`T20`)

* **`T15`:** `OSS-01` Statutory Tax Pack rate resolution (FL vs. CA, NIIT threshold check) & weight-sum validator.
* **`T16`:** `OSS-04` Headless `evaluatePortfolioOsPure()` determinism & `SHA-256` audit hash reproducibility.
* **`T17`:** `FEAT-10` Greedy whole-share residual top-up, limit collars, and `>10 bps` spread halt.
* **`T18`:** `FEAT-08` Transitive `IXUS <-> ACWX` equivalence collision & 3-tier `WAIT_UNTIL_DAY_31` exhaustion.
* **`T19`:** `FEAT-09` IRC § 246(c) 28-day lot deferral (`DEFER_246C` + `t_buy + 61d`) vs. 75-day lot clearance.
* **`T20`:** `FEAT-01` Multi-lot `SpecID` ticket formatting across Schwab (`PRE_TRADE_TICKET`) and Fidelity (`POST_TRADE_BEFORE_T1_SETTLEMENT`).
