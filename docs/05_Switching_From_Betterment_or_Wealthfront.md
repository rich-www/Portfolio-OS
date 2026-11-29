# 05 — Switching from Betterment, Wealthfront, or M1 Finance (Zero-Tax Guide)

If you are leaving a `0.25%/yr` robo-advisor for Portfolio OS, **do not click "Withdraw to Bank" or sell your investments inside the robo-advisor.** Selling triggers unnecessary capital gains taxes on appreciated ETFs in a taxable brokerage account.

Instead, use a standard **in-kind ACATS brokerage transfer**, which moves your exact ETF shares and cost-basis history intact with **`$0` tax impact**.

---

## Step 1: Prepare Before Starting the Transfer (~2 Minutes)

1. **Download your cost-basis & closed-positions CSVs** from Betterment or Wealthfront (`Activity` / `Tax Documents` / `Positions`) and save a copy in your Google Drive folder.
2. **Turn off auto-rebalancing, tax-loss harvesting, and dividend reinvestment (DRIP)** inside your robo-advisor so no stray trades happen mid-transfer.
3. Open your new receiving brokerage (**Fidelity**, **Charles Schwab**, or **Vanguard**) and open matching account types:
   - Betterment Individual / Joint Taxable → Fidelity or Schwab Individual / Joint Brokerage
   - Betterment Roth IRA → Roth IRA
   - Betterment Traditional / Rollover IRA → Traditional / Rollover IRA

---

## Step 2: Initiate an In-Kind ACATS Transfer (~5 Minutes)

1. Always **start the transfer from the receiving brokerage** (Fidelity / Schwab / Vanguard), **not** the robo-advisor:
   - **Fidelity:** *Accounts & Trade* → *Transfers* → *Transfer an account to Fidelity*
   - **Schwab:** *Move Money* → *Transfer Account*
   - **Vanguard:** *My Accounts* → *Transfer investments*
2. Choose **Transfer in kind (shares as-is)**.
   - Whole ETF shares transfer directly in ~5–7 business days.
   - Any fractional leftovers (`< 1` share) automatically liquidate to cash and sweep over cleanly.
3. Most receiving brokerages reimburse the `$75` outgoing ACATS fee if your transferred balance is `$25,000+` — ask live chat once settled.

---

## Step 3: Turn Off Auto-Reinvest (`DRIP`) & Set `SpecID` at Your New Brokerage

1. Once shares arrive, switch **Dividend Reinvestment (`DRIP`) = OFF** (*Deposit to Core Account* / *No*).
2. On Taxable brokerage accounts, set Cost Basis Disposal = **Tax-Sensitive / Tax Lot Optimizer** (*Specific Identification / SpecID*).
   - Why? This prevents accidental tax bills and lets Portfolio OS steer around 30-day IRS wash-sale windows.

---

## Step 4: Load Into Portfolio OS & Run the Migration Helper

1. Click **`Portfolio OS` → `⚙️ Settings & help` → `Guided portfolio setup wizard`**.
   - Select **`Simple 3-Fund Index (VTI / VXUS / BND — Recommended)`**, pick your stock/bond split, choose **`Existing Balance Only (Rebalance Only)`** if a Rollover IRA / non-HDHP HSA shouldn't receive new deposits, and enter your balances (or paste your CSV inside **`⚡ Cockpit`**).
2. Click **`Portfolio OS` → `⚙️ Settings & help` → `Switching from Betterment / Wealthfront helper`** (`FEAT-26` Robo-Exit Consolidation Plan):
   - Portfolio OS warns you **31 days before ACATS** to turn off robo TLH/auto-deposits, scans recent robo buys (like `VEA`) against planned loss sales (like `SCHF`) for 30-day wash-sale conflicts (`WASH_RISK`), checks `MUB` muni tax-equivalent yield in your bracket, and classifies every lot (`KEEP_IN_KIND`, `SELL_NOW`, multi-year `SELL_SCHEDULED`, `GIFT_DAF`, or `$0`-tax `SWAP_TAX_FREE_IN_IRA`).
   - Supports 14+ legacy robo ETFs (`VEA`, `VWO`, `VTV`, `VOE`, `VBR`, `SCHX`, `SCHA`, `SCHF`, `SCHE`, `SCHZ`, `BNDX`, `VTIP`, `MUB`, `LQD`):
     - **Inside IRAs / 401(k)s / HSAs (`$0` tax):** Swap legacy robo ETFs directly into your clean targets (`VTI`, `VXUS`, `BND`).
     - **Taxable lots with losses:** Harvest losses safely (once 31d clear of robo buys) into a different index family (`VTI`/`VXUS`/`BND`).
     - **Taxable lots with gains:** **Keep them!** Spread optional exits inside your annual `0%`/LTCG budget across `consolidationHorizonYears` or hold with `$0` capital gains tax while Portfolio OS tracks them via X-Ray.

---

## Step 5: Your New Steady-State Routine (~5 Minutes/Month)

- Wait for Monday's **`Portfolio OS` check-in email**.
- When new savings or dividends settle in cash, click **`Portfolio OS` → `▶ Do my routine`** (for calm 1-step-at-a-time order cards with exact **Fidelity / Schwab / Vanguard** click steps) or **`⚡ Cockpit`**, and place the Limit order shown between **`10:00–11:30 AM ET`**.
- Stuck on any term like `Limit order`, `Wash sale`, or `SpecID`? Open **`Portfolio OS` → `⚙️ Settings & help` → `Plain-English investing glossary`**.
- Keep **100% of the `0.25%/yr` robo fee** compounding in your own accounts.
