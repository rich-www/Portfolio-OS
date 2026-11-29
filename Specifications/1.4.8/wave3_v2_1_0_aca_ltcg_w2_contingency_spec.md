# Wave 3 (`v2.1.0`) Specification Addendum: Pre-65 ACA `400% FPL` Guardrail, Joint `0% LTCG` / Roth Harvester & Consulting ↔ W-2 Switchover Planner

**Governing Policy:** Household Investment Policy Statement (IPS) v1.4.8  
**System Release:** `v2.1.0` (Post-MVP Wave 3 of 3 — Final Active Roadmap Wave)  
**Backlog Items Covered:** `FEAT-11`, `FEAT-02`, `FEAT-14` (+ Decoupling Rules `DEC-01`, `DEC-05`)

---

## 1. `FEAT-11`: Pre-65 ACA `400% FPL` Cliff & Uncapped APTC Repayment Guardrail

* **Statutory Context (2026+ Law / OBBBA § 71305):** Restores the hard `400% FPL` subsidy cliff (`$84,600` for a 2-person CONUS household in 2026) and eliminates all Form 8962 excess APTC repayment caps.
* **ACA MAGI (IRC § 36B(d)(2)):**
  $$\text{MAGI}_{\text{ACA}} = \text{AGI} + \text{TaxExemptInterest} + \text{UntaxedForeignIncome} + \text{NonTaxableSS}$$
* **Guardrail & Deduction Rescue Logic (`evaluateAcaCliffGuardrail`):**
  * Computes `fpl400Ceiling` dynamically by household size $N$ and state (`CONUS`, `AK`, `HI`), applying a configurable `$1,500` safety buffer (`safeCeiling = fpl400Ceiling - 1500`).
  * Blocks any proposed `0% LTCG` harvest or Roth conversion that pushes `MAGI_ACA` above `fpl400Ceiling` (`CRITICAL_ACA_CLIFF_BLOCK`), reporting exact forfeited annual subsidy and effective marginal tax rate.
  * When baseline `MAGI_ACA` sits within `$25,000` above `fpl400Ceiling`, solves for exact pre-tax 401(k)/IRA/HSA deduction needed to pull `MAGI_ACA` back below `safeCeiling`.

---

## 2. `FEAT-02` (+ `DEC-05`): Joint `0% LTCG` Bracket / Basis Step-Up & Roth Conversion Optimizer

* **Ordinary Stacking & `0%` LTCG Room (`evaluateZeroPctLtcgAndRothOptimizer`):**
  $$\text{Taxable\_Ord} = \max(0,\; \text{Projected\_Ord\_AGI} + \text{Proposed\_Roth\_Conv} - \text{Std\_Deduction})$$
  $$\text{Raw\_Room}_{0\%} = \max(0,\; \text{Top\_0Pct\_LTCG\_Bracket} - \text{Taxable\_Ord})$$
* **Dual Cliff Co-Optimization:** Caps `effectiveRoom0Pct` simultaneously against:
  1. `FEAT-11` ACA `safeCeiling` (when enrolled in Marketplace coverage pre-65), AND
  2. `DEC-05` Medicare IRMAA Tier 1 MAGI ceiling (`$218,000` MFJ minus `$1,500` buffer whenever `maxOwnerAge >= 63`).
* **Lowest-Basis Long-Term Lot Optimizer:** Selects `Long-Term` (`daysHeld > 365`) appreciated Taxable lots sorted by `basisPerShare / livePrice ASC` (highest embedded gain ratio first) to maximize tax-free basis step-up per dollar traded (`SELL & IMMEDIATELY REPURCHASE — IRC § 1091 inapplicable to gains`).

---

## 3. `FEAT-14`: Consulting ↔ W-2 Employer Plan Switchover & Shared IRC § 402(g) Aggregator

* **Per-Owner Shared § 402(g) Elective Deferral Cap (`evaluateEmploymentSwitchoverPlan`):**
  * Resolves statutory employee elective limit by owner age (`$24,500` under 50; `$32,500` ages 50–59 or 64+; `$35,750` ages 60–63 SECURE 2.0 super catch-up).
  * Aggregates `ytdSoloEmployeeDeferral + ytdW2EmployeeDeferral` per owner across all 401(k)/403(b) plans (`remaining402gRoom`), while tracking Solo 401(k) employer profit-sharing (`20%` net consulting profit up to separate `$72,000` § 415(c) plan cap) independently of unrelated W-2 employer match!
* **Hybrid Consulting QBI + W-2 Election:** Simultaneously evaluates partial-year consulting QBI + W-2 wages against the `$403,500`–`$553,500` § 199A SSTB phase-out corridor and marginal tax brackets, prescribing `PRE_TAX` vs. `ROTH` W-2 deferrals and shifting existing Solo 401(k)s to `DORMANT_REBALANCE_ONLY` reservoir mode.
