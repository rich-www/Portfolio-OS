/**
 * Portfolio Operating System (v3.18.0 | IPS v1.4.8) — Concept Library v1 (LLM-11)
 *
 * Dual-host pure ES6 module included in BOTH:
 *   1) Google Apps Script single-file bundle (`Portfolio_OS_AppsScript_Bundle.js` via `build_bundle.ps1`)
 *   2) Node headless core & stdio MCP server (`core/load_core.js`, `mcp/portfolio_os_mcp_server.js`)
 *
 * Zero Google host globals and zero `require()` calls.
 * Every card enforces hard word caps: oneLiner <= 25 words, teachMe <= 120 words, deepDive <= 300 words.
 */

const CONCEPT_LIBRARY_VERSION = 'CONCEPT-LIB-2026-11.v1';

const _CONCEPT_LIBRARY_CARDS = Object.freeze([
  {
    id: 'conductor_gates',
    title: 'Start-Here Conductor & Blocker Gates',
    category: 'Operations',
    oneLiner: 'Checks share reconciliation, SpecID locks, and waves first so you never trade on stale or blocked numbers.',
    teachMe: 'The Conductor runs a strict four-state priority check before showing buy tickets: blockers first, then scheduled waves due today, then monthly cash deposits or dividends, then calm all-clear confirmation.',
    ipsAndStatutoryRef: 'IPS Sec 12 & 14; Treas. Reg. 1.1012-1(c)',
    deepDive: 'When RESOLVE_BLOCKER_FIRST appears, share counts, T+1 Specific-ID disposal, or unreconciled taxable sales could invalidate wash-sale tracking or limit sizing. Resolving the red card restores deterministic green-light execution without guesswork.'
  },
  {
    id: 'cash_drag',
    title: 'Cash-Drag & Inflow Clocks',
    category: 'Cash Flow',
    oneLiner: 'Tracks idle deposit and dividend cash against 5-day and 30-day policy clocks to prevent market lag.',
    teachMe: 'Uninvested settlement cash earns money-market yield instead of target equity or bond growth. Portfolio OS monitors contribution cash under a 5-business-day clock and dividends under a 30-calendar-day clock.',
    ipsAndStatutoryRef: 'IPS Sec 4, 9 & 10',
    deepDive: 'Cash is segmented into CASH_CONTRIB (fresh deposits), CASH_SETTLE (dividends), CASH_P4 (protected staged reserves), and CASH_EMERG (excluded safety reserve). Keeping buy queues aligned to those clocks prevents accidental overspending or stale cash drag.'
  },
  {
    id: 'phase0_specid',
    title: 'Phase 0 Cost-Basis & DRIP Locks',
    category: 'Compliance',
    oneLiner: 'Confirms SpecID lot selection is active and DRIP is off before placing taxable orders.',
    teachMe: 'Turning automatic dividend reinvestment (DRIP) off and enabling Specific Identification at your brokerage keeps every tax lot clean, blocks unintended wash sales across accounts, and preserves manual limit-order discipline.',
    ipsAndStatutoryRef: 'IPS Phase 0 Gates; Treas. Reg. 1.1012-1(c)(1)',
    deepDive: 'Before trading in any account, Portfolio OS verifies five checkboxes on tab 02: SpecID active, DRIP disabled, Auto-ETF buys off, plan menu cleared, and 30-day history logged. Failing any check halts discretionary taxable execution safely.'
  },
  {
    id: 'tax_lots',
    title: 'Tax Lots & Cost-Basis Accounting',
    category: 'Cost Basis',
    oneLiner: 'Tracks each purchase date, share quantity, and purchase cost separately for tax-smart sales.',
    teachMe: 'A brokerage position combines multiple tax lots bought on different dates at different prices. Tracking individual lots lets you harvest losses, avoid short-term ordinary tax rates, and maximize charitable deductions.',
    ipsAndStatutoryRef: 'IRC Sec 1012; Form 8949 Lot Reporting',
    deepDive: 'While qualified accounts do not trigger capital gains on internal trades, taxable accounts require exact acquisition dates and cost basis per lot to evaluate 365-day long-term status, 61-day qualified dividend holding periods, and optimal SpecID relief.'
  },
  {
    id: 'specid_before_t1',
    title: 'Specific ID Selection Before T+1 Settlement',
    category: 'Cost Basis',
    oneLiner: 'Select exact tax lots before T+1 settlement locks your sale irreversibly into default FIFO.',
    teachMe: 'Under US T+1 settlement, brokerage lot assignments become irrevocable after settlement day. Always choose Specific Shares before placing a sell order, or call your broker immediately before T+1 close if FIFO was triggered.',
    ipsAndStatutoryRef: 'Treas. Reg. 1.1012-1(c)(1); T+1 SEC Settlement Rule',
    deepDive: 'Default FIFO relief often sells your oldest, lowest-basis shares first, realizing steep capital gains instead of your highest-basis or underwater loss lot. Portfolio OS compares oldest FIFO vs optimal SpecID on your actual taxable lots.'
  },
  {
    id: 'forward_dividends',
    title: 'Forward Dividend Radar & Cash-Clock Batching',
    category: 'Cash Flow',
    oneLiner: 'Forecasts upcoming ETF payouts for awareness while never trading cash before payable date.',
    teachMe: 'Quarterly equity and monthly Treasury ETF dividends arrive on predictable ex-dividend and payable schedules. Batching small payouts with arriving deposits avoids unnecessary micro-trades without spending cash before it settles.',
    ipsAndStatutoryRef: 'IPS Sec 4 & 9',
    deepDive: 'The 35-day radar marks projected distributions strictly as ESTIMATED_UPCOMING so you never count unsettled payouts in buying power, while warning when young taxable lots near an ex-dividend date risk IRC Sec 246(c) disqualification.'
  },
  {
    id: 'fill_attribution',
    title: 'Ticket-to-Fill Slippage Attribution',
    category: 'Execution',
    oneLiner: 'Compares settled brokerage execution prices against generated limit collars to verify best execution.',
    teachMe: 'Recording actual filled prices against limit collars measures market microstructure discipline over time. Tight limit collars during the 10:00-11:30 AM ET window eliminate opening auction wideness and closing volatility.',
    ipsAndStatutoryRef: 'IPS Sec 14 Market Microstructure Standards',
    deepDive: 'By auditing fill price vs collar limit price across CSV and SimpleFIN imports, Portfolio OS flags outsized negative slippage, detects accidental market orders on thin spreads, and verifies T+1 whole-share compliance.'
  },
  {
    id: 'wash_sale',
    title: '61-Day Household Wash-Sale Firewall',
    category: 'Tax Firewall',
    oneLiner: 'Blocks buying the same or substantially identical ETF within 30 days before or after a loss.',
    teachMe: 'Selling a taxable ETF at a loss and buying a substantially identical ETF within 30 calendar days before or after—in your account, spouse account, or IRA—triggers an IRS wash sale.',
    ipsAndStatutoryRef: 'IRC Sec 1091; Rev. Rul. 2008-5',
    deepDive: 'The wash-sale window spans 61 total calendar days: 30 days prior, settlement/trade day, and 30 days after. Portfolio OS monitors buys across all household accounts, including automatic 401(k) payroll contributions and spousal IRAs, stopping conflicts before execution.'
  },
  {
    id: 'substantially_identical',
    title: 'Substantially Identical Securities & Harvest Partners',
    category: 'Tax Firewall',
    oneLiner: 'Routes taxable buys into non-identical index partners to keep invested during 30-day wash windows.',
    teachMe: 'To stay invested after harvesting a loss without violating Sec 1091, substitute a fund tracking a genuinely different index—such as MSCI International for FTSE International, or Russell 2000 Value for CRSP.',
    ipsAndStatutoryRef: 'IRC Sec 1091; IPS Index Equivalence Matrix',
    deepDive: 'Switching share classes or identical S&P 500 trackers typically remains substantially identical under IRS standards. Portfolio OS maintains explicit Primary and Secondary partner pairs across global equity sleeves with distinct index providers.'
  },
  {
    id: 'irc_246c',
    title: 'IRC Sec 246(c) Qualified Dividend Holding Period',
    category: 'Tax Rules',
    oneLiner: 'Holds taxable shares more than 60 days around ex-dividend dates to keep lower LTCG tax rates.',
    teachMe: 'If you sell or harvest a newly purchased ETF lot before holding it more than 60 days in the 121-day window around its ex-dividend date, qualified dividends convert into higher-taxed ordinary income.',
    ipsAndStatutoryRef: 'IRC Sec 246(c)(1); IRS Pub. 550',
    deepDive: 'The Section 246(c) gate weighs the expected tax-loss harvesting benefit against the lost qualified-to-ordinary rate spread plus bid-ask costs, automatically deferring marginal harvests until day 61 passes.'
  },
  {
    id: 'irc_1091d_basis',
    title: 'IRC Sec 1091(d) Disallowed Loss Basis Adjustment',
    category: 'Cost Basis',
    oneLiner: 'Transfers disallowed taxable wash losses onto replacement lot basis and carries over holding period.',
    teachMe: 'When a taxable wash sale happens with another taxable purchase, the disallowed loss is usually deferred rather than lost forever—added to the replacement lot basis—except when triggered inside an IRA.',
    ipsAndStatutoryRef: 'IRC Sec 1091(d); Form 8949 Code W',
    deepDive: 'Code W adjustments reconcile brokerage 1099-B totals across brokers that cannot see each other. Portfolio OS tracks cross-custodian replacements separately so Schedule D cost basis stays exact at tax filing time.'
  },
  {
    id: 'spousal_ira_wash_2008_5',
    title: 'Rev. Rul. 2008-5 Permanent IRA Wash Disallowance',
    category: 'Tax Firewall',
    oneLiner: 'Prevents buying an ETF in any IRA, Roth, 401(k), or HSA within 30 days of a taxable loss.',
    teachMe: 'Under IRS Revenue Ruling 2008-5, buying a substantially identical fund inside an IRA or HSA within 30 days of selling that ETF at a taxable loss destroys the deduction permanently.',
    ipsAndStatutoryRef: 'Rev. Rul. 2008-5; IRC Sec 1091',
    deepDive: 'Unlike taxable-to-taxable wash sales that adjust basis for later realization, retirement-account replacements receive zero basis step-up. Portfolio OS hard-blocks qualified purchases whenever a taxable loss lot lies inside the 61-day window.'
  },
  {
    id: 'cost_basis_reconciliation',
    title: 'Custodian Share & 1099-B Reconciliation',
    category: 'Cost Basis',
    oneLiner: 'Matches brokerage lot CSVs and pending sales against sheet ledgers before allowing new trades.',
    teachMe: 'Bank aggregators like SimpleFIN report cash and share totals but omit tax-lot dates and basis. Importing official lot CSVs and confirming pending taxable sales keeps cost basis and wash locks 100% accurate.',
    ipsAndStatutoryRef: 'IPS Phase 0 Integrity; Form 8949 / Schedule D',
    deepDive: 'Any unexplained share count mismatch sets RECON_MISMATCH_BLOCK so you paste or drop a fresh CSV before executing. Unreconciled taxable sales compute deterministic G/L from Tab 03 lots before writing Cols L:N.'
  },
  {
    id: 'limit_collar',
    title: 'Marketable Limit Order Collars (+15 / +20 bps)',
    category: 'Execution',
    oneLiner: 'Caps execution price slightly above Ask so volatile ETF quotes never fill away from fair value.',
    teachMe: 'Never place naked market orders on ETFs. Setting a DAY limit price 15 bps (+5 to +20 bps by liquidity tier) above the Ask captures immediate fills while protecting against flash spreads.',
    ipsAndStatutoryRef: 'IPS Sec 14 Microstructure Execution Rules',
    deepDive: 'Broad US cores use tighter collars while small-cap international factor funds allow modestly wider limits alongside strict maximum Bid-Ask spread halts. Orders outside 10:00-11:30 AM ET avoid wide opening/closing prints.'
  },
  {
    id: 'whole_share_floor',
    title: 'Whole-Share FLOOR Sizing & Limit Reserve',
    category: 'Execution',
    oneLiner: 'Rounds whole shares down against limit price so collared fills can never trigger a cash deficit.',
    teachMe: 'On accounts requiring whole shares, dividing available cash by the collared Limit price and rounding down (FLOOR) prevents an executed order from exceeding settled cash—with greedy top-ups absorbing any whole-share remainder.',
    ipsAndStatutoryRef: 'IPS L2 Settled-Cash Safety Guarantee',
    deepDive: 'Sizing against mid-market price risks margin interest or settlement violation if price ticks up 10 bps before fill. Multi-pass greedy allocation adds extra affordable shares to the most underweight sleeve.'
  },
  {
    id: 'five_tier_waterfall',
    title: '5-Tier Cash & Drift Waterfall',
    category: 'Allocation',
    oneLiner: 'Directs new deposits first into the most underweight policy sleeve to rebalance without selling.',
    teachMe: 'Instead of selling winners and triggering capital gains taxes, Portfolio OS calculates each sleeve target gap and sends every new dollar toward your furthest-behind holdings first.',
    ipsAndStatutoryRef: 'IPS Sec 8 & Sec 10 Cash Deployment Waterfall',
    deepDive: 'By channeling monthly savings and dividends exclusively into underweight slots (capped at slot deficits), drift stays tight inside target bands for years with zero realized taxable gains.'
  },
  {
    id: 'fractional_size_gate',
    title: 'Size-Gated Fractional vs Whole-Share Policy',
    category: 'Execution',
    oneLiner: 'Allows fractional sweeps on small orders while enforcing whole-share Limit collars above your dollar cap.',
    teachMe: 'Many custodians execute fractional ETF trades as Market orders rather than Limit orders. Setting FRACTIONAL_MAX_ORDER_USD (for example $5,000) lets small dividends invest fully while locking large orders to whole-share Limit protection.',
    ipsAndStatutoryRef: 'IPS Sec 14; Hybrid Execution Gate',
    deepDive: 'When an order equals or falls below FRACTIONAL_MAX_ORDER_USD on a fractional-enabled account, fractional shares minimize idle cash dust. Above that cap, the engine flips automatically to FLOOR whole-share Limit sizing.'
  },
  {
    id: 'fidelity_basket_diversion',
    title: 'Saved Basket Override During Wash Diversion',
    category: 'Execution',
    oneLiner: 'Disables fixed recurring ETF baskets when an active wash lock requires buying a partner fund.',
    teachMe: 'Saved brokerage baskets buy fixed primary tickers regardless of recent taxable sales. Whenever Portfolio OS diverts a purchase to a harvest partner (like IXUS or SCHB), place individual tickets instead.',
    ipsAndStatutoryRef: 'IPS Sec 9; Custodian Basket Protection',
    deepDive: 'When no partner diversion applies on a fractional basket-compatible account, Portfolio OS computes rounded 100.0% one-time basket percentages automatically so you can execute cleanly.'
  },
  {
    id: 'asset_location',
    title: 'Bidirectional Taxable & Qualified Asset Location',
    category: 'Tax Efficiency',
    oneLiner: 'Holds ordinary bonds in Pre-Tax, high-growth factor tilts in Roth, and tax-efficient equity in Taxable.',
    teachMe: 'Placing bonds inside Pre-Tax IRA/401(k) shelters ordinary interest income, Roth/HSA shelters high-return factor tilts forever, and Taxable keeps low-turnover index equity eligible for 0%/15%/20% LTCG and Foreign Tax Credits.',
    ipsAndStatutoryRef: 'IPS Sec 8 Asset Location Cascade',
    deepDive: 'Bidirectional rebalancing means both equity and fixed-income drift are absorbed inside tax-sheltered Traditional/Roth/401(k) accounts first—crossing taxable capacity limits only when total household weights demand it.'
  },
  {
    id: 'rebalance_bands',
    title: '5% / 20% Asymmetric Rebalance Bands',
    category: 'Allocation',
    oneLiner: 'Triggers trades only when asset classes breach +-5% absolute or +-20% relative tolerance bands.',
    teachMe: 'Rebalancing on fixed calendar dates creates excess turnover. Portfolio OS monitors +-5% portfolio equity/bond bands and +-20% relative sleeve bands so drift triggers action only when meaningful.',
    ipsAndStatutoryRef: 'IPS Sec 5 & Sec 10 Rebalance Tolerance Bands',
    deepDive: 'Combined with cash-flow waterfall routing, qualified swaps absorb nearly all band breaches tax-free. Taxable sales remain suppressed unless an explicit annual capital-gains tax budget is approved.'
  },
  {
    id: 'taxable_capacity',
    title: 'Taxable Capacity Ceiling & Secondary Tickers',
    category: 'Tax Efficiency',
    oneLiner: 'Tracks taxable equity capacity before shifting overflow US and value ETFs into qualified accounts.',
    teachMe: 'Because Taxable accounts prefer low-dividend global equity first (VXUS, AVDV, VTI), exceeding your taxable capacity ceiling unlocks overflow placements (such as DFLV/DFSV or qualified value splits) per Section 8.',
    ipsAndStatutoryRef: 'IPS Sec 8 & 14 Taxable Capacity Rules',
    deepDive: 'Keeping taxable holdings concentrated in Foreign Tax Credit eligible ETFs and broad tax-efficient US Core maximizes after-tax compound returns while keeping tax drag minimal.'
  },
  {
    id: 'qualified_zero_tax_swap',
    title: 'Zero-Tax Qualified Account Swaps',
    category: 'Rebalancing',
    oneLiner: 'Executes internal buys and sells inside IRAs and 401(k)s with zero capital gains tax.',
    teachMe: 'Rebalancing inside Roth IRAs, Traditional IRAs, HSAs, and Solo 401(k)s incurs zero current capital gains. Always satisfy drift inside these sheltered accounts before realizing taxable gains.',
    ipsAndStatutoryRef: 'IPS Sec 8 Qualified Rebalance Solver',
    deepDive: 'The qualified solver pairs overweight asset sells with underweight asset purchases per individual account balance feasibility while obeying all 61-day household wash-sale firewalls.'
  },
  {
    id: 'portfolio_hygiene_audit',
    title: 'Fee-Drag, Index-Overlap & Sweep Hygiene Audit',
    category: 'Diagnostics',
    oneLiner: 'Flags high-fee legacy funds, redundant index tickers, and low-yield sweep cash automatically.',
    teachMe: 'Legacy advisor transfers often leave behind expensive mutual funds, overlapping index ETFs, or uninvested 0.01% bank sweeps. Running a deterministic hygiene scan surfaces annual drag you can eliminate.',
    ipsAndStatutoryRef: 'Truthifi-Pattern Deterministic Fee & Overlap Audit',
    deepDive: 'Portfolio OS exempts approved low-cost factor sleeves (such as policy AVDV/AVUV) and active 61-day harvest partners, flagging only unnecessary >25 bps expense drag, unlinked duplicate trackers, and stale cash.'
  },
  {
    id: 'staged_deployment',
    title: 'Staged Lump-Sum Deployment Waves',
    category: 'Cash Flow',
    oneLiner: 'Deploys large cash windfalls across scheduled wave dates with clear T-1 prep and trade tickets.',
    teachMe: 'Dividing major capital transitions into scheduled multi-month waves balances time-in-market discipline with behavioral peace of mind. T-1 prep transfers cash so wave mornings execute cleanly.',
    ipsAndStatutoryRef: 'IPS Sec 12 Staged Deployment Plan Engine',
    deepDive: 'The generic DeploymentPlan engine isolates CASH_P4 wave reserves from regular monthly dividends/contributions so neither queue double-spends cash, and marks completed waves from live Tab 04 + Tab 03 fills.'
  },
  {
    id: 'wave_blackout',
    title: 'Wave-Window Freeze & Blackout Rules',
    category: 'Operations',
    oneLiner: 'Pauses discretionary tax swaps and schema upgrades immediately around scheduled live wave trades.',
    teachMe: 'During [T-7, T+1] around a scheduled deployment wave—or the Dec 24-Jan 2 year-end window—code changes and disruptive overrides freeze automatically so live trade tickets remain stable and predictable.',
    ipsAndStatutoryRef: 'IPS Sec 12 & OSS-09 Release Freeze Governance',
    deepDive: 'Documentation and emergency hotfixes retain logged override paths, while standard wave execution reads strictly pre-computed Tab 09 / cockpit state without surprise policy shifts.'
  },
  {
    id: 'backdoor_roth_prorata',
    title: 'Backdoor Roth & Pro-Rata Rule (Sec 408(d)(2))',
    category: 'Tax Planning',
    oneLiner: 'Checks all Traditional, SEP, and SIMPLE IRA balances on Dec 31 before non-deductible Roth conversions.',
    teachMe: 'Under the IRS pro-rata rule, converting a non-deductible Traditional IRA contribution while holding any other pre-tax IRA dollars on December 31 creates unexpected taxable ordinary income.',
    ipsAndStatutoryRef: 'IRC Sec 408(d)(2); Form 8606 Pro-Rata Formula',
    deepDive: 'Rolling existing pre-tax Traditional IRA balances into an employer Solo 401(k) or 401(k) before December 31 clears the pro-rata denominator, enabling clean tax-free Backdoor Roth conversions.'
  },
  {
    id: 'q4_safe_harbor',
    title: 'IRC Sec 6654 Q4 Estimated-Tax Safe Harbor',
    category: 'Tax Planning',
    oneLiner: 'Checks whether federal withholding meets 100%/110% of prior-year tax before December 31.',
    teachMe: 'To avoid IRS underpayment penalties without writing Q4 checks, withholding must reach 90% of current tax or 100% (110% above $150k AGI) of prior-year total tax—with IRA withholding treated as paid evenly all year.',
    ipsAndStatutoryRef: 'IRC Sec 6654(d)(1)(B) & Sec 6654(g)(1)',
    deepDive: 'Quarterly estimated vouchers count only from payment date, whereas December tax withholding from W-2 payroll or qualified IRA distributions counts retroactively across all four quarters under Sec 6654(g).'
  },
  {
    id: 'solo_401k',
    title: 'Solo 401(k) Employee + Employer Profit-Sharing Caps',
    category: 'Retirement',
    oneLiner: 'Combines W-2 elective deferrals with 20% SE net-earnings employer space up to annual Sec 415(c) limits.',
    teachMe: 'Self-employed investors share one annual Sec 402(g) employee elective cap across all W-2 and Solo 401(k) plans, while employer profit-sharing contributions have separate plan-by-plan Sec 415(c) headroom.',
    ipsAndStatutoryRef: 'IRC Sec 402(g), Sec 415(c), Sec 401(a)(17)',
    deepDive: 'Switching from self-employment to W-2 employment mid-year requires careful coordination of YTD 402(g) deferrals, employer match space, and Sec 414(v)(7) high-wage Roth catch-up rules.'
  },
  {
    id: 'sec_199a_qbi',
    title: 'IRC Sec 199A 20% QBI Deduction & SSTB Phaseout',
    category: 'Tax Planning',
    oneLiner: 'Tests whether pre-tax retirement deferrals restore the 20% Qualified Business Income tax deduction.',
    teachMe: 'Specified Service Trades or Businesses lose the 20% QBI deduction across a narrow taxable-income phaseout band. Pre-tax Solo 401(k) contributions can drop income below the cliff—making Pre-Tax beat Roth decisively.',
    ipsAndStatutoryRef: 'IRC Sec 199A(d)(3); 2026/2027 Rev. Proc. Thresholds',
    deepDive: 'Inside the QBI phaseout zone, an extra pre-tax dollar saves both marginal ordinary income tax plus 20% restored QBI deduction—creating an effective marginal hurdle well above nominal brackets.'
  },
  {
    id: 'hsa_eligibility',
    title: 'IRC Sec 223 HSA Eligibility Guard',
    category: 'Health & Tax',
    oneLiner: 'Blocks new HSA contributions immediately when not enrolled exclusively in an HDHP.',
    teachMe: 'Health Savings Account contributions are permitted only while covered by a qualifying High-Deductible Health Plan with no disqualifying PPO coverage or Medicare Part A enrollment—otherwise excess contributions trigger a 6% annual penalty.',
    ipsAndStatutoryRef: 'IRC Sec 223; IRS Pub. 969',
    deepDive: 'Existing HSA investments continue compounding tax-free forever and stay eligible for tax-free qualified medical reimbursement (including archived receipts) even after switching to an ineligible health plan.'
  },
  {
    id: 'ira_phaseout',
    title: 'Traditional Deductible & Roth IRA MAGI Limits',
    category: 'Retirement',
    oneLiner: 'Routes annual IRA savings between Direct Roth, Deductible Traditional, or Backdoor based on income.',
    teachMe: 'Workplace retirement plan coverage lowers the income threshold for deducting Traditional IRA contributions, while higher MAGI triggers Direct Roth phaseouts—requiring Backdoor Roth execution where pro-rata rules permit.',
    ipsAndStatutoryRef: 'IRC Sec 219(g) & Sec 408A',
    deepDive: 'Portfolio OS evaluates filing status, earned income, spouse workplace plan participation, and exact 2026/2027 IRS MAGI cliffs before outputting exact allowable contribution dollars.'
  },
  {
    id: 'rebalance_only',
    title: 'Legacy Rollover & Rebalance-Only Account Mode',
    category: 'Compliance',
    oneLiner: 'Manages existing legacy IRA balances cleanly without adding commingled or disallowed contributions.',
    teachMe: 'Marking an older Traditional or Rollover IRA as REBALANCE_ONLY prevents adding non-deductible dollars that muddy pro-rata Backdoor Roth math, while keeping internal zero-tax asset location and rebalancing active.',
    ipsAndStatutoryRef: 'IPS Sec 8; IRC Sec 408(d)(2) Isolation',
    deepDive: 'Combined with the Rollover-In guard, large incoming custodian rollovers never look like new annual IRA contributions, keeping annual IRS limits and pro-rata warnings accurate.'
  },
  {
    id: 'acats_migration',
    title: 'Zero-Tax In-Kind ACATS Transfer & X-Ray',
    category: 'Migration',
    oneLiner: 'Moves existing robo-advisor ETFs in-kind with zero taxes and counts legacy lots inside target sleeves.',
    teachMe: 'When leaving Betterment or Wealthfront, use an in-kind ACATS transfer rather than liquidating to cash. Portfolio OS X-Rays common legacy ETFs (like VEA, VWO, SCHX, VTV) into your global asset mix at $0 tax cost.',
    ipsAndStatutoryRef: 'FINRA Rule 11870 ACATS; IPS Legacy Lot Map',
    deepDive: 'Note that fractional share slivers do not transfer via ACATS and liquidate as cash-in-lieu—so inspect underwater fractional remainders ahead of transfer to avoid micro wash-sale locks.'
  },
  {
    id: 'zero_ltcg_room',
    title: '0% Federal Long-Term Capital Gains Headroom',
    category: 'Tax Planning',
    oneLiner: 'Shows how much gain realization or Roth conversion fits inside the 0% LTCG tax ceiling.',
    teachMe: 'Ordinary income fills the bottom of your federal brackets before long-term capital gains stack on top. In lower-income years, remaining space below the 0% LTCG ceiling lets you step up basis tax-free.',
    ipsAndStatutoryRef: 'IRC Sec 1(h); 2026/2027 Statutory Tax Pack',
    deepDive: 'Notice that realizing 0% federal capital gains still raises AGI—potentially impacting state income tax, Pre-65 ACA healthcare subsidies, or taxable Social Security percentages.'
  },
  {
    id: 'aca_cliff',
    title: 'Pre-65 ACA 400% FPL Subsidy Cliff',
    category: 'Tax Cliff',
    oneLiner: 'Monitors household MAGI against the exact 400% Federal Poverty Level dollar cliff.',
    teachMe: 'One dollar over 400% FPL when purchasing Pre-65 ACA Marketplace health insurance can abruptly forfeit thousands of dollars in annual Premium Tax Credits under statutory rules.',
    ipsAndStatutoryRef: 'IRC Sec 36B; HHS 2026/2027 Poverty Guidelines',
    deepDive: 'In early retirement years, coordinating Roth conversions, taxable interest, and LTCG realization strictly below the household 400% FPL ceiling preserves full marketplace affordability.'
  },
  {
    id: 'irmaa_lookback',
    title: 'Medicare IRMAA 2-Year MAGI Lookback Tiers',
    category: 'Tax Cliff',
    oneLiner: 'Flags Roth conversions at age 63+ that increase Medicare Part B/D premiums two years later.',
    teachMe: 'Medicare Income-Related Monthly Adjustment Amount (IRMAA) surcharges use your tax return from two years prior—meaning high income at age 63 sets surcharges starting at age 65, with hard $1 cliff jumps.',
    ipsAndStatutoryRef: '42 U.S.C. Sec 1395r; CMS 2026/2027 IRMAA Tables',
    deepDive: 'Modeling multi-year Roth conversions across ages 52 to 85 prevents accidental IRMAA tier spikes right before RMD age by spreading conversions evenly into low-bracket years.'
  },
  {
    id: 'roth_glidepath',
    title: 'Multi-Year Roth Conversion & RMD Glidepath',
    category: 'Tax Planning',
    oneLiner: 'Projects Pre-Tax RMD growth vs Roth conversions through age 85 to smooth lifetime tax brackets.',
    teachMe: 'Deferring all taxes until Required Minimum Distributions begin at age 73 or 75 can push future income into high brackets and widow/survivor single-filer spikes. Moderate early Roth conversions reduce lifetime tax.',
    ipsAndStatutoryRef: 'SECURE 2.0 Act; IRC Sec 401(a)(9)',
    deepDive: 'The deterministic glidepath pairs ordinary living draws, Pre-65 ACA limits, age-63+ IRMAA tiers, and statutory IRS Uniform Lifetime divisors year-by-year from today through age 85.'
  },
  {
    id: 'tax_cliff_tradeoff_grid',
    title: 'Multi-Variable Tax-Cliff Trade-Off Grid',
    category: 'Tax Planning',
    oneLiner: 'Evaluates Roth conversion or LTCG increments in $5k steps across all tax and cliff thresholds.',
    teachMe: 'Choosing the right Roth conversion or gain-harvest amount requires seeing every threshold side by side: ordinary brackets, 0% LTCG space, QBI phaseout, 3.8% NIIT, ACA 400% FPL, and Medicare IRMAA.',
    ipsAndStatutoryRef: 'IPS Tax Solver; Official 2026/2027 Tax Packs',
    deepDive: 'The grid computes exact marginal rates, incremental tax dollars, and named cliffs crossed at every step so an AI copilot can walk you through clean on-grid sweet spots without inventing numbers.'
  },
  {
    id: 'withdrawal_order',
    title: 'Tax-Aware Retirement Withdrawal Ordering',
    category: 'Decumulation',
    oneLiner: 'Sequences retirement spending across Taxable cash, LTCG, Pre-Tax bracket fills, and Roth last.',
    teachMe: 'Effective decumulation preserves Pre-59.5 bridge liquidity while avoiding early-withdrawal penalties: spend taxable interest and low-tax lots first, fill low ordinary brackets from Pre-Tax if appropriate, and leave tax-free Roth compounding last.',
    ipsAndStatutoryRef: 'IPS Decumulation Sequencer; IRC Sec 72(t)',
    deepDive: 'Pre-59.5 retirees need explicit taxable bridge buffers covering living expenses until penalty-free retirement access or Rule of 55/72(t) options apply.'
  },
  {
    id: 'rmd_qcd',
    title: 'Required Minimum Distributions & QCDs (Age 70.5+ / 73)',
    category: 'Retirement',
    oneLiner: 'Satisfies IRS mandatory Pre-Tax withdrawals and uses Qualified Charitable Distributions to reduce AGI.',
    teachMe: 'Starting at age 73 (75 for 1960+ births), Traditional IRAs require annual taxable withdrawals. At age 70.5+, directing Qualified Charitable Distributions straight from an IRA satisfies RMDs without raising AGI.',
    ipsAndStatutoryRef: 'IRC Sec 401(a)(9) & Sec 408(d)(8); SECURE 2.0',
    deepDive: 'Keeping AGI lower via QCDs reduces taxable Social Security under Sec 86 and protects against Medicare IRMAA cliff jumps even when you take the standard deduction.'
  },
  {
    id: 'pre_595_liquidity',
    title: 'Pre-59.5 Retirement Bridge Liquidity',
    category: 'Decumulation',
    oneLiner: 'Verifies taxable and Roth-basis funds cover early-retirement spending before penalty-free age 59.5.',
    teachMe: 'Retiring before age 59.5 requires enough accessible taxable investments, settled cash, and original Roth contribution basis to cover living expenses without incurring 10% early-distribution penalties.',
    ipsAndStatutoryRef: 'IRC Sec 72(t); IRS Early Distribution Rules',
    deepDive: 'Checking bridge years against conservative drawdown buffers ensures you never face forced retirement-account liquidation during early bear markets.'
  },
  {
    id: 'daf_bunching',
    title: 'Donor-Advised Fund (DAF) Appreciated-Lot Bunching',
    category: 'Charitable',
    oneLiner: 'Donates lowest-basis long-term taxable shares in high-income years to bypass capital gains.',
    teachMe: 'Gifting your lowest-basis long-term profitable shares directly into a Donor-Advised Fund permanently avoids capital gains tax on the appreciation while bundling multi-year giving to exceed the standard deduction.',
    ipsAndStatutoryRef: 'IRC Sec 170(e); 2026+ 0.5% AGI Floor Rules',
    deepDive: 'Always verify long-term holding (>365 days) before gifting stock, and model against the statutory 0.5% AGI charitable floor and itemization hurdle so net tax savings are positive.'
  },
  {
    id: 'concentrated_unwind',
    title: 'Tax-Budgeted Concentrated Position Unwind',
    category: 'Tax Planning',
    oneLiner: 'Schedules multi-year sales of concentrated stock within an annual capital-gains tax budget.',
    teachMe: 'Selling a large concentrated holding all at once can spike federal 20% + 3.8% NIIT + state taxes. Spreading sales across tax years using highest-basis SpecID lots fills lower LTCG brackets efficiently.',
    ipsAndStatutoryRef: 'IRC Sec 1(h) & Sec 1411 NIIT; Tax-Budgeted Solver',
    deepDive: 'Pair each annual divestment tranche with DAF appreciated-share gifting on lowest-basis lots and tax-loss harvesting offsets in broad equity sleeves.'
  },
  {
    id: 'social_security_bridge',
    title: 'Social Security Claiming & Spousal Survivor Bridge',
    category: 'Retirement',
    oneLiner: 'Compares age 62 vs 67 vs 70 claiming and models higher-earner deferral for survivor protection.',
    teachMe: 'Delaying the higher earner Social Security benefit to age 70 boosts real inflation-adjusted income by ~8% per year after Full Retirement Age and locks in a higher permanent survivor benefit for a spouse.',
    ipsAndStatutoryRef: 'SSA Delayed Retirement Credits; Survivor Benefit Rules',
    deepDive: 'Funding ages 62-70 from portfolio bridge withdrawals simultaneously improves longevity insurance and expands low-tax Roth conversion headroom before Social Security starts.'
  },
  {
    id: 'irc_86_torpedo',
    title: 'IRC Sec 86 Social Security Tax Torpedo',
    category: 'Tax Cliff',
    oneLiner: 'Flags provisional-income zones where each extra withdrawal taxes up to 85% of Social Security.',
    teachMe: 'Once half of Social Security plus other income crosses fixed $32k/$44k MFJ ($25k/$34k Single) statutory thresholds—unindexed for inflation—each extra $1 of IRA withdrawal drags $0.50 or $0.85 of Social Security into taxable income.',
    ipsAndStatutoryRef: 'IRC Sec 86 Provisional Income Formula',
    deepDive: 'Drawing from Roth or 0% tax-free sources inside the torpedo zone cuts effective marginal tax rates dramatically compared with uncoordinated Pre-Tax IRA withdrawals.'
  },
  {
    id: 'crisis_stress_test',
    title: 'Historical Crisis Drawdown Stress Simulation',
    category: 'Risk',
    oneLiner: 'Tests your exact asset mix against 2000, 2008, 2022, and 1973 crashes before markets fall.',
    teachMe: 'Portfolio OS simulates historical equity, bond, and factor shocks against your live portfolio and emergency runway so you can verify emotional and cash-flow survivability while markets are calm.',
    ipsAndStatutoryRef: 'IPS Sec 3 Max Drawdown & Crisis Rehearsal',
    deepDive: 'Rehearsing peak-to-trough dollar drops alongside your written IPS maximum drawdown trigger (-35%) turns surprise panic into pre-committed rebalancing discipline.'
  },
  {
    id: 'guyton_klinger',
    title: 'Guyton-Klinger Dynamic Withdrawal Guardrails',
    category: 'Decumulation',
    oneLiner: 'Adjusts annual retirement spending modestly upward or downward only when withdrawal rates breach guardrails.',
    teachMe: 'Static inflation-adjusted spending can fail in severe early bear markets. Capital-preservation and prosperity guardrails trim spending 10% during severe drawdowns and allow raises after strong multi-year rallies.',
    ipsAndStatutoryRef: 'Guyton-Klinger (2006) Guardrail Framework',
    deepDive: 'Combining flexible 10% spending guardrails with a 12-to-24-month emergency cash reserve sharply raises safe withdrawal resilience without holding excessive lifetime cash.'
  },
  {
    id: 'estate_stepup_1014',
    title: 'IRC Sec 1014 Step-Up-in-Basis & Survivor Shield',
    category: 'Estate',
    oneLiner: 'Protects deeply appreciated low-basis lots for heirs and audits beneficiary & single-filer shifts.',
    teachMe: 'Selling ultra-low-basis taxable shares late in life forfeits the IRC Sec 1014 step-up in cost basis that wipes out embedded capital gains at death—plus survivor planning anticipates MFJ-to-Single bracket compression.',
    ipsAndStatutoryRef: 'IRC Sec 1014(a); Estate & Beneficiary Registry Audit',
    deepDive: 'Portfolio OS flags low-basis senior lots with high step-up value, verifies primary/contingent beneficiaries across every Tab 02 account, and keeps SAFE_MODE ready for successor stewardship.'
  },
  {
    id: 'drawdown_coaching',
    title: 'IPS Drawdown Coaching Mode',
    category: 'Behavioral',
    oneLiner: 'Anchors turbulent markets to your written IPS trigger, emergency cash runway, and rebalance bands.',
    teachMe: 'When markets drop >= 10% or cross your lower equity band, fear tempts off-plan selling. Drawdown Mode checks your IPS threshold, emergency reserve months, and closest historical analog—never allowing panic market liquidation.',
    ipsAndStatutoryRef: 'IPS Sec 3, 5 & 14 Behavioral Pre-Commitment',
    deepDive: 'Deterministic checks separate routine buying-opportunity band breaches from an actual -35% written-review threshold, guiding cash deployment or zero-tax qualified bond-to-equity rebalancing calmly.'
  },
  {
    id: 'dual_mcp_brain_hands',
    title: 'Dual-MCP Brain + Hands Architecture',
    category: 'Architecture',
    oneLiner: 'Portfolio OS computes deterministic tickets; a connected broker MCP stages human-approved Limit orders only.',
    teachMe: 'In a Dual-MCP setup, Portfolio OS stays the read-only household Brain producing validated brokerExecutionSpec objects and ticketSha256 hashes, while any broker MCP only verifies live Bid-Ask spreads and stages unsubmitted Limit orders.',
    ipsAndStatutoryRef: 'Portfolio OS Dual-MCP Contract v1 (docs/06)',
    deepDive: 'Brokerage MCPs cannot see cross-custodian IRAs or spousal 401(k)s and must never recalculate weights, ignore RESOLVE_BLOCKER_FIRST locks, initiate cash sweeps, or auto-submit orders without a human click.'
  },
  {
    id: 'glossary',
    title: 'Plain-English Investing Glossary',
    category: 'Reference',
    oneLiner: 'Translates IPS, brokerage, and IRS jargon into plain everyday terms on demand.',
    teachMe: 'Whenever a card or external chat uses terms like SpecID, Limit Collar, ACATS, Pro-Rata, or Sec 1091, open Settings -> Plain-English investing glossary or query the MCP glossary resource.',
    ipsAndStatutoryRef: 'Portfolio OS UX Plain-English Accessibility Standard',
    deepDive: 'Pairing reviewed concept cards with your own live lot numbers eliminates intimidation for non-quant household members and simplifies successor continuity.'
  }
]);

function _countWordsConceptLib(text) {
  const s = String(text || '').trim();
  if (!s) return 0;
  return s.split(/\s+/).filter(Boolean).length;
}

function validateConceptLibraryCard(card) {
  const errors = [];
  if (!card || typeof card !== 'object') {
    return { valid: false, errors: ['Card must be a plain object'] };
  }
  const req = ['id', 'title', 'category', 'oneLiner', 'teachMe', 'ipsAndStatutoryRef', 'deepDive'];
  for (const k of req) {
    if (!card[k] || typeof card[k] !== 'string' || !String(card[k]).trim()) {
      errors.push(`Missing or empty string field "${k}"`);
    }
  }
  if (!/^[a-z0-9_]+$/.test(String(card.id || ''))) {
    errors.push(`Card id "${card.id}" must be lowercase snake_case`);
  }
  const wOne = _countWordsConceptLib(card.oneLiner);
  const wTeach = _countWordsConceptLib(card.teachMe);
  const wDeep = _countWordsConceptLib(card.deepDive);
  if (wOne > 25) errors.push(`oneLiner exceeds 25-word cap (${wOne} words)`);
  if (wTeach > 120) errors.push(`teachMe exceeds 120-word cap (${wTeach} words)`);
  if (wDeep > 300) errors.push(`deepDive exceeds 300-word cap (${wDeep} words)`);
  return {
    valid: errors.length === 0,
    id: String(card.id || ''),
    wordCounts: { oneLiner: wOne, teachMe: wTeach, deepDive: wDeep },
    errors
  };
}

function getConceptLibrary() {
  return {
    version: CONCEPT_LIBRARY_VERSION,
    count: _CONCEPT_LIBRARY_CARDS.length,
    cards: _CONCEPT_LIBRARY_CARDS
  };
}

function getConceptCardById(conceptId) {
  const target = String(conceptId || '').trim().toLowerCase();
  if (!target) return null;
  return _CONCEPT_LIBRARY_CARDS.find(c => c.id === target) || null;
}

function searchConceptLibrary(query, limit) {
  const q = String(query || '').trim().toLowerCase();
  const maxN = Math.max(1, parseInt(limit, 10) || 10);
  if (!q) return _CONCEPT_LIBRARY_CARDS.slice(0, maxN);
  return _CONCEPT_LIBRARY_CARDS.filter(c =>
    c.id.includes(q) ||
    c.title.toLowerCase().includes(q) ||
    c.category.toLowerCase().includes(q) ||
    c.oneLiner.toLowerCase().includes(q) ||
    c.teachMe.toLowerCase().includes(q) ||
    c.ipsAndStatutoryRef.toLowerCase().includes(q)
  ).slice(0, maxN);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CONCEPT_LIBRARY_VERSION,
    getConceptLibrary,
    getConceptCardById,
    searchConceptLibrary,
    validateConceptLibraryCard
  };
}
