# Stage 4: 8-Month Staged Live Trade Execution Reference Runbook (`2026–2027` Anonymized Template)

**Baseline:** `IPS v1.4.8` &nbsp;|&nbsp; **Engine:** `OS v3.5.0` (`120/120` Core + `12/12` Ingestion = `132/132 PASS`)  
**Illustrative Reference Capital (`\$1,000,000` Core):** `\$300,000` Fixed Income Crash Ballast + `\$700,000` Global Equity *(live sheet pulls real balances dynamically from `02_Accounts_Master` + `03_Holdings_&_Lots`; keep household-specific figures in gitignored `local/`)*  
**Volatility Guardrail:** Caps monthly equity entry at **`~6%–10%` of portfolio/mo** while prioritizing **HSA → Solo 401(k)s → Bond Ballast → IRAs → Taxable**.

> [!NOTE]
> **Fidelity Wave Execution Mode (`M12` Alignment):** Fractional-capable waves (`ACCT-HSA-01`, `ACCT-R401K-01`, `ACCT-T401K-01`, `ACCT-TAX-02`) default to `FIDELITY_WAVE_ORDER_TYPE = DOLLAR_MARKET_SPREAD_GATED` (confirm live `Ask - Bid <= maxSpreadDollars` inside `10:00–11:30 AM ET`, then execute Dollar Market `(Day)` for `100%` cash sweeps with `$0` collar dust). Whole-share accounts (`ACCT-TAX-01`, `ACCT-ROTH-01`, `ACCT-ROTH-02`, `ACCT-TRAD-01`, `ACCT-TRAD-02`) always use collared **Marketable Limit Orders (`+15/+20 bps`, `Day`)** sized strictly against `Limit_Price`. You may switch `FIDELITY_WAVE_ORDER_TYPE` to `FRACTIONAL_LIMIT` anytime on `01_Policy_Config`.

---

## 1. Visual 8-Month Staged Rollout Architecture

```mermaid
flowchart LR
  P0["Prep (Wave 1 Pre-Market)\nCure Emerg Floor if < $150k\nBanner -> GREEN"] --> W1["Wave 1 (Mon Nov 23)\nACCT-HSA-01 + ACCT-R401K-01\n+ SCHP TIPS + 1/3 Roth Eq + Div\n(~8% Eq | ~9% Bonds)"]
  W1 --> W2["Wave 2 (Thu Dec 17 - Day 31)\n100% SCHR Treasuries (0 WS!)\n+ 2/3 Roth Eq (AVUV)\n(~7% Eq | ~21% Bonds)"]
  W2 --> W3["Wave 3 (Wed Jan 20)\nFinal 3/3 Roth Eq (Qual 100%!)\n+ ACCT-TAX-02 Taxable"]
  W3 --> W48["Waves 4-8 (Feb - Jun 2027)\nACCT-TAX-01 5 Mid-Week Tranches\n(1/5..1/1 into VXUS/AVDV/VTI)\n(Tue/Wed After Mon MMF Sell)"]
  W48 --> P5["Phase 5 (Jul 23, 2027)\nDay 31 Post-Wave 8 (2027-06-22)\nPHASE4_ACTIVE = FALSE\nSteady-State TLH Live"]
```

> [!IMPORTANT]
> **Anti-Market-Timing Commitment (IPS Section 12 & 14):** Extending deployment across 8 pre-committed monthly waves is an explicit, logged **behavioral volatility-smoothing schedule**—not a market forecast. Once logged in `LOG_003` (`Tab 08`), execute each wave on its scheduled date (`10:00–11:30 AM ET`) regardless of headlines: **never pause if markets fall and never accelerate if markets rise.**

---

## 2. Master 8-Wave Deployment Calendar (`Nov 2026 – Jun 2027` — Holiday & MMF `T-1` Hardened)

| Wave | Fixed Date (`10:00–11:30 ET`) | Calendar / Holiday Note | Accounts Deployed (`resolveHouseholdAccountRoles`) | Order Mode |
| :-: | :--- | :--- | :--- | :--- |
| **Prep** | **Wave 1 Pre-Market** | Pre-Thanksgiving Monday | `ACCT-TAX-01` → `ACCT-EMERG-02` *(only if Emergency Reserve `< $150k`)* | Internal Cash Transfer |
| **Wave 1** | **Mon, Nov 23, 2026** | Full liquidity ahead of Nov 26–27 holiday | `ACCT-HSA-01` (`100%`), `ACCT-R401K-01` (`100%`), `ACCT-ROTH-01` (`SCHP` + `AVLV`), `ACCT-ROTH-02` (`AVLV`), `ACCT-TAX-02` (`CASH_SETTLE`) | Spread-Gated `$ Mkt` (`Fid`) + Whole `Limit` (`Schwab`) |
| **Wave 2** | **Thu, Dec 17, 2026** | `Day 31` (0 WS!); dodges Dec 18 Quad Witch & Xmas wk | `ACCT-T401K-01` (`100%`), `ACCT-TRAD-02` (`100%`), `ACCT-TRAD-01` (`100%`), `ACCT-ROTH-01` (`SCHR`), `ACCT-ROTH-02` (`AVUV`) | Spread-Gated `$ Mkt` + Whole `Limit` |
| **Wave 3** | **Wed, Jan 20, 2027** | Post-MLK Holiday (`Jan 18`); full US/EU liquidity | `ACCT-ROTH-02`, `ACCT-ROTH-01` (`AVLV` + `ITOT`) **[All 7 Qual Done!]** + `ACCT-TAX-02` (`100%` `CASH_P4`) | Whole `Limit` + Gap-Proportional |
| **Wave 4** | **Tue, Feb 23, 2027** | Clear of Feb 15 Pres Day; sell MMF Mon Feb 22 | `ACCT-TAX-01` — Taxable Tranche **1 of 5** (`Tab 05 B34 = 5`) | Whole `Limit` (`+15/+20 bps`) |
| **Wave 5** | **Tue, Mar 23, 2027** | Dodges Mar 19 Quad Witch & Mar 26 Good Friday | `ACCT-TAX-01` — Taxable Tranche **2 of 5** (`Tab 05 B34 = 4`) + Q1 `Menu #5` Check | Whole `Limit` (`+15/+20 bps`) |
| **Wave 6** | **Tue, Apr 20, 2027** | Sell MMF Mon Apr 19; full US/EU open | `ACCT-TAX-01` — Taxable Tranche **3 of 5** (`Tab 05 B34 = 3`) | Whole `Limit` (`+15/+20 bps`) |
| **Wave 7** | **Wed, May 19, 2027** | Clear of May 17 Whit Mon & May 31 Memorial Day | `ACCT-TAX-01` — Taxable Tranche **4 of 5** (`Tab 05 B34 = 2`) | Whole `Limit` (`+15/+20 bps`) |
| **Wave 8** | **Tue, Jun 22, 2027** | Fri Jun 18 is Juneteenth -> sell MMF Mon Jun 21! | `ACCT-TAX-01` — Taxable Tranche **5 of 5** (`Tab 05 B34 = 1`) + auto-stamp `LAST_PHASE4_TRANCHE_DATE = 2027-06-22` (`M11`) | Whole `Limit` (`+15/+20 bps`) |
| **Phase 5** | **Fri, Jul 23, 2027** | `Day 31` Post-Wave 8 (`2027-06-22`) | Set `PHASE4_ACTIVE = FALSE` on `01_Policy_Config`; drop CSVs (`Menu #7`, `#8`, `#9`) | **Steady-State Operations & TLH Active** |

---

## 3. Automated Execution & Email Workflow (`Waves 1–8`)

1. **Automated Pre-Flight Reminders (`T-7`, `T-1`, `T+0`, `T+1`):** When `WAVE_EMAIL_REMINDERS = TRUE` (`Menu #10`), Portfolio OS sends HTML briefings with exact step-by-step tickets derived directly from your live `Tab 03` holdings and `CFG_LIVE_PRICES` `GOOGLEFINANCE` feeds (failing closed with `PRICE_UNAVAILABLE` if any live quote is missing).
2. **Generate Live Wave Tickets (`10:00–11:30 AM ET`):** Click **`Portfolio OS → 🚀 Generate Staged Wave Order Tickets (Waves 1-8)`** and leave the prompt blank to compute live dollar/share orders for your `NEXT DUE` wave.
3. **Zero Manual Checkoff:** Confirm `DRIP = No` on newly purchased ETFs; next business day (`T+1`), **`Menu #6` (`SimpleFIN Sync`)** ingests settled fills, nets completed dividend/contribution cash clocks (`B1`), auto-stamps `LAST_PHASE4_TRANCHE_DATE` (`M11`), and flips completed waves to `COMPLETED` automatically.
