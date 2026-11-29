# Wave 2 (`v2.0.0`) Specification Addendum: Universal Look-Through X-Ray, Tax-Equivalent Cross-Account Solver, `TWR`/`XIRR` Attribution, § 1091(d) Wash-Sale Basis & Split/UID Normalizer

**Governing Policy:** Household Investment Policy Statement (IPS) v1.4.8  
**System Release:** `v2.0.0` (Post-MVP Wave 2 of 3)  
**Backlog Items Covered:** `FEAT-07`, `FEAT-06`, `FEAT-05`, `FEAT-04`, `OSS-02a` (+ Decoupling Rules `DEC-04`, `DEC-06`)

---

## 1. `FEAT-07` (+ `DEC-06`): Universal Look-Through `Security_Metadata` X-Ray & All-In Drag Analyzer

### 1.1 `CONFIG.SECURITY_METADATA` & `SHADOW_BENCHMARK`
* Maps each policy, partner, twin, employer-plan proxy (`FXAIX`), and multi-asset ETF (`AOA`) to normalized look-through vectors:
  * `assetClassWeights`: `{ equity, fixedIncome, cash }`
  * `geographyWeights`: `{ us, devExUs, em }` (within equity slice)
  * `capWeights`: `{ large, mid, small }`
  * `factorLoadings`: `{ mkt, smb, hml, rmw, cma }`
  * `fiProfile`: `{ durationYrs, inflationLinkedPct }`
  * `expenseRatioBps`, `secYield`, `qualDivPct`, `usTreasuryPct`, `ftcYieldBps`, `foreignHoldingsGt50Pct`.
* **All-In Friction Formula:**
  $$\text{Total\_Drag\_bps} = \sum_k w_k \cdot \text{ER}_{\text{bps}}(k) + \frac{\sum_{k \in \text{Taxable}} V_k \cdot \text{Drag}_{\text{taxable}}(k)}{P_{\text{total}}} \times 10^4$$

---

## 2. `FEAT-06`: Tax-Equivalent Valuation, Dynamic Tax-Drag Scorer & Zero-Tax Cross-Account Solver

### 2.1 Tax-Equivalent Valuation (`NOMINAL | TAX_EQUIVALENT | DUAL_REPORTING`)
$$V_i^{\text{after-tax}} = \begin{cases} V_i & b \in \{\text{Tax-Free}\} \\ V_i (1 - \tau_{\text{ret}}) & b = \text{Tax-Deferred} \\ V_i - \max(0, V_i - \text{Basis}_i)\tau_{\text{ltcg}} d_{\text{liq}} & b = \text{Taxable} \end{cases}$$

### 2.2 Dynamic Taxable Drag Scorer
$$\text{Drag}_{\text{taxable}}(s) = y_{\text{qual}}\tau_{\text{qdiv}} + y_{\text{nonqual}}\big(\tau_{\text{fed}} + \tau_{\text{niit}} + (1 - p_{\text{govt\_exempt}})\tau_{\text{state}}\big) - y_{\text{ftc}}$$

### 2.3 Zero-Tax Qualified Cross-Account Rebalance Solver (`solveQualifiedRebalanceTrades`)
1. Computes look-through exogenous exposures from restricted employer-plan accounts (`FXAIX` / `AOA`).
2. Allocates compensating slot targets across unrestricted `Tax-Deferred` and `Tax-Free` accounts (`Solo 401(k)s`, `Traditional/Roth IRAs`, `HSA`).
3. Emits exact account-level, whole/fractional share `SELL` and `BUY` trade tickets (`Taxable Sales Triggered = $0.00`) whenever Qualified pool capacity restores household bands; invokes bounded Long-Term Taxable `SpecID` sales (`<= $26,600` LTCG cap) only if Qualified bounds are 100% exhausted.

---

## 3. `FEAT-05`: Dual Performance Attribution (`TWR` vs. `XIRR`)

* **Chained Sub-Period `TWR`:** Strips external cash flows $CF_t$ via Modified Dietz sub-periods $R_{\text{sub},t} = \frac{\text{MV}_t - (\text{MV}_{t-1} + CF_t)}{\text{MV}_{t-1} + 0.5 CF_t}$ and computes **Tracking Difference (bps)** against `CONFIG.SHADOW_BENCHMARK` (`DEC-06`).
* **Money-Weighted `XIRR` (Nominal & Real):** Solves $\sum_j \frac{CF_j}{(1 + r)^{(t_j - t_0)/365}} = 0$ via Newton-Raphson/Bisection, deflates by CPI-U $\frac{1 + r_{\text{nom}}}{1 + \pi} - 1$, and compares against IPS Sec 1 real return hurdles (`2.71%` Baseline / `3.59%` Operational).

---

## 4. `FEAT-04` & `OSS-02a`: IRC § 1091(d) Wash-Sale Basis, `SHA-256` `tx_uid` & Split Adjuster

* **Treas. Reg. § 1.1091-1(c)–(d) Chronological Share Matching (`computeWashSaleBasisAdjustment`):** Matches losing sale shares chronologically against replacement shares acquired within `[Trade_Date - 30c, Trade_Date + 30c]`, adding disallowed loss to replacement cost basis (§ 1091(d)) and tacking the original holding period (§ 1223(3)) into Columns `U:W` of `03_Holdings_&_Lots`.
* **Deterministic `tx_uid` (`computeCanonicalTxUid`):** `SHA256(account_id | trade_date | settle_date | canonical_action | ticker | round(qty,6) | round(net_amount,2) | ordinal_within_day)` preserves same-day partial limit fills while rejecting duplicate imports.
* **ETF Forward/Reverse Split Adjuster (`applyEtfSplitAdjustment`):** Multiplies lot `shares * splitRatio` and divides `costBasisPerShare / splitRatio` with invariant `costBasisTotal` and zero synthetic `BUY` wash-sale triggers.
