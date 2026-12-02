/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 0: System Constants, Strategy Matrix, and Data Schemas
 *
 * Governing Policy: Household IPS v1.4.8 (Adopted November 13, 2026)
 * Architecture: Google Sheets Front-End + Script Automation Engine
 *
 * IMPORTANT (Google Apps Script Code.gs): Always paste 01_Operating_Workbook/Portfolio_OS_AppsScript_Bundle.js
 * (all 14 modules combined, including onOpen) — never paste a single src/*.js module by itself.
 */

var __POS_UNIT_TEST_ISOLATION__ = false;

const CONFIG = {
  VERSION: '3.20.2',
  SCHEMA_VERSION: 3,
  POLICY_VERSION: '1.4.8',
  LAST_UPDATED: '2026-11-30',

  // UX-03: Stable Verb-First Menu Label Registry (single source cited by onOpen, Conductor & weekly check-in email)
  MENU_IDS: {
    DO_MY_ROUTINE: '▶ Do my routine',
    COCKPIT: '⚡ Today',
    AI_COPILOT_WORKSPACE: '🤖 AI Copilot (full view)',
    CALENDAR_DEADLINES: '📅 Calendar & deadlines',
    SYNC_AND_CSVS_MENU: '🔄 Sync & CSVs',
    SETTINGS_HELP: '⚙️ Settings & help',
    ALL_TOOLS_ADVANCED: 'All tools (advanced)',
    MANUAL_QA_TOOLS: 'Manual & QA tools',
    AI_SETTINGS_PROFILE: 'Household tax profile & AI privacy',
    RECORD_DEPOSIT: 'Record a deposit',
    GET_BUY_ORDERS: 'Get my buy orders',
    CLEAR_BUY_ORDERS: 'Clear buy order list',
    REFRESH_INFLOW_QUEUE: 'Refresh cash & dividend queue',
    GET_WAVE_ORDERS: "Get today's wave orders",
    EMAIL_WAVE_BRIEFING: 'Email wave briefing now',
    SEND_WEEKLY_CHECKIN: 'Send weekly check-in email now',
    SYNC_SIMPLEFIN: 'Sync brokerage balances now',
    PROCESS_LOT_CSVS: 'Import dropped brokerage lot CSVs',
    VERIFY_SHARE_INTEGRITY: 'Verify taxable share totals',
    CONFIRM_SPECID: 'Confirm brokerage SpecID settings',
    RECONCILE_SALE: "Record a sale's gain/loss",
    CHECK_TLH: 'Check tax-loss harvesting',
    ATTEST_OUTSIDE_WASH: 'Confirm outside-account 30d wash check',
    CHECK_REBALANCE: 'Check portfolio balance & tax-free swaps',
    MANAGE_DEPLOYMENT_PLANS: 'Manage multi-tranche deployment plans',
    EMPLOYER_401K_ADVISOR: 'Employer 401(k) counter-tilt advisor',
    YEAR_END_CHECKLIST: 'Year-end tax & Solo 401(k) checklist',
    BACKDOOR_ROTH_EST_TAX: 'Backdoor Roth & Q4 estimated-tax guard',
    RECONCILE_1099B: 'Annual 1099-B & CPA tax pack',
    LIFECYCLE_DAF_RMD: 'Charitable DAF, RMD/QCD & § 1014 suite',
    ROTH_GLIDEPATH: 'Multi-year Roth & RMD glidepath',
    STRESS_GUARDRAILS: 'Crisis stress test & spending guardrails',
    MONTHLY_STATEMENT: 'Preview / email monthly statement',
    SAVE_SNAPSHOT: 'Save governance snapshot',
    HEALTH_AND_BACKUP: 'System health, reconciliation & backup',
    GUIDED_SETUP_WIZARD: 'Guided portfolio setup wizard',
    TOGGLE_SIMPLE_VIEW: 'Switch Simple / Expert view (3 vs 10 tabs)',
    CONTRIB_ELIGIBILITY_CHECK: 'Check HSA, IRA & 401(k) contribution eligibility',
    ROBO_MIGRATION_HELPER: 'Switching from Betterment / Wealthfront helper',
    OPEN_GLOSSARY: 'Plain-English investing glossary',
    AI_COPILOT_PACK: 'AI Copilot & Claude/Gemini project pack',
    CONTINUITY_SAFE_MODE: 'Successor runbook & SAFE_MODE',
    EXPORT_DEBUG_BUNDLE: 'Export sanitized debug bundle',
    BACKUP_ACCOUNTS_PROPS: 'Backup accounts to private ScriptProperties',
    PREVIEW_UPGRADE_DIFF: 'Preview upgrade impact (shadow diff)',
    LOAD_DEMO_HOUSEHOLD: 'Load 5-min synthetic demo household',
    SANITIZE_PUBLIC_COPY: 'Sanitize copy as public template',
    UPGRADE_LAYOUTS_SAFE: 'Upgrade layouts safely (keeps lots)',
    INSTALL_TRIGGERS: 'Install scheduled sync & email triggers',
    DISCOVER_SIMPLEFIN: 'Discover SimpleFIN account IDs',
    EXPORT_CALENDAR_ICS: 'Export deadlines calendar (.ics)',
    MOBILE_CHECKIN_PREVIEW: 'Preview mobile check-in page',
    FILL_ATTRIBUTION: 'Check order fills & off-plan trades',
    ESTATE_BENEFICIARY_AUDIT: 'Estate & beneficiary readiness check',
    HSA_RECEIPT_LEDGER: 'HSA tax-free receipt reserve',
    TAXABLE_REBALANCE_SOLVER: 'Tax-budgeted taxable rebalance solver',
    SURVIVOR_AND_SS_OPTIMIZER: 'Survivor & Social Security optimizer',
    CONCENTRATED_UNWIND_PLANNER: 'Concentrated position multi-year unwind',
    ANNUAL_VALUE_REPORT: 'Annual value, fee-savings & tax-alpha report',
    VERIFY_PUBLIC_TEMPLATE: 'Verify public template readiness (dry-run)',
    RUN_CORE_TESTS: 'Run core acceptance suite (T1-T268)',
    RUN_INGESTION_TESTS: 'Run ingestion acceptance tests (I-1 to I-12)',
    BUILD_RESET_WORKBOOK: 'Build / reset workbook structure'
  },

  // Sheet Tab Names (Layer 1, Layer 2, Layer 3)
  TABS: {
    DASHBOARD: '00_Executive_Dashboard',
    POLICY_CONFIG: '01_Policy_Config',
    ACCOUNTS_MASTER: '02_Accounts_Master',
    HOLDINGS_LOTS: '03_Holdings_&_Lots',
    TRANSACTIONS_61D: '04_Transactions_61d',
    REBALANCE_CONTRIB_ENGINE: '05_Rebalance_&_Contribution_Engine',
    TLH_DIVIDEND_ROUTER: '06_TLH_&_Dividend_Router',
    LIQUIDITY_TAX_PLANNERS: '07_Liquidity_&_Tax_Planners',
    GOVERNANCE_DECISION_LOG: '08_Governance_&_Decision_Log',
    GOVERNANCE_LOG: '08_Governance_&_Decision_Log',
    STAGED_DEPLOYMENT_PLAN: '09_Staged_Deployment_Plan'
  },

  // Tab Colors
  COLORS: {
    LAYER1_INGESTION: '#cfe2f3', // Light soft blue
    LAYER2_ENGINE: '#f3f3f3',    // Light grey
    LAYER3_DASHBOARD: '#1b365d', // Institutional Navy
    HEADER_BG: '#1b365d',        // Navy header
    HEADER_TEXT: '#ffffff',      // White text
    ALERT_RED: '#f4cccc',
    ALERT_AMBER: '#fce5cd',
    ALERT_GREEN: '#d9ead3'
  },

  // Section 2.1 Table 1A: Strategic Parameters (IPS v1.4.8)
  PARAMS: [
    ['TARGET_EQUITY_WT', 0.700, '%', 'Sec 5', 'Household global equity target weight'],
    ['TARGET_FI_WT', 0.300, '%', 'Sec 5', 'Household fixed income target weight'],
    ['ABS_ASSET_CLASS_BAND', 0.050, '%', 'Sec 5, 10', 'Absolute rebalancing band (±5% -> 65%-75% Equity)'],
    ['REL_HOLDING_BAND', 0.200, '%', 'Sec 10', 'Relative holding band (±20% of target slot weight, measured on combined slot)'],
    ['MIN_SLOT_SLEEVE_SHARE', 0.050, '%', 'Sec 13', 'Minimum steady-state position size (5.0% of sleeve, measured on combined slot)'],
    ['MAX_SINGLE_FUND_SHARE', 0.350, '%', 'Sec 13', 'Maximum single fund share of investable assets (35.0%)'],
    ['MAX_FACTOR_SHARE_OF_EQ', 0.400, '%', 'Sec 6', 'Max non-cap-weighted share of equity (currently 37.0% across AVLV+AVUV+AVDV)'],
    ['MAX_VALUE_SHARE_OF_EQ', 0.400, '%', 'Sec 6', 'Max value-plus-profitability share of equity (currently 37.0% across all value slots)'],
    ['MAX_LCV_SHARE_OF_EQ', 0.150, '%', 'Sec 6', 'Max US large-cap value share of equity across AVLV+DFLV (currently 15.0%)'],
    ['MAX_SCV_SHARE_OF_EQ', 0.250, '%', 'Sec 6', 'Max small-cap value share of equity across AVUV+DFSV+AVDV (currently 22.0%)'],
    ['MAX_MOMENTUM_SHARE_OF_EQ', 0.000, '%', 'Sec 6', 'Max standalone momentum fund share of equity (0.0%)'],
    ['TAXABLE_CAPACITY_LIMIT', 0.511, '%', 'Sec 8, 14', 'Max share of investable assets in VXUS+AVDV+VTI before ITOT=$0 and DFLV/DFSV unlock'],
    ['ROTH_FACTOR_CAPACITY_TARGET', 299430, '$', 'Sec 8', 'Combined initial target of AVUV ($133,080) + AVLV ($166,350) before ITOT spills to Roth'],
    ['ALLOCATION_FREEZE_ACTIVE', true, 'Boolean', 'Sec 14', 'Locks equity/fixed income structure and Sec 6 limits from Phase 1 through Jan review after Phase 5'],
    ['SAFE_MODE', false, 'Boolean', 'Sec 14 / ENH-B3', 'Successor autopilot: disables automated Taxable sells, TLH, partner tickers, Roth conversions & wave staging'],
    ['LAST_SEC6_LIMIT_CHANGE_DATE', '2026-11-13', 'Date', 'Sec 14', 'Enforces Two-Step Limit Rule (blocks raising slot weight in same cycle limit was raised)'],
    ['CONTRIB_DEPLOY_BDAYS', 5, 'B-Days', 'Sec 4, 10', 'Max business days after settlement to invest contribution cash (CASH_CONTRIB)'],
    ['DIV_DEPLOY_CDAYS', 30, 'C-Days', 'Sec 4, 9', 'Max calendar days after payable date to invest distribution cash (CASH_SETTLE)'],
    ['PLANNED_TAX_CONTRIB_MIN', 2000, '$/mo', 'Sec 1, 10', 'Lower bound of modeled monthly taxable contribution ($24,000/yr)'],
    ['PLANNED_TAX_CONTRIB_MAX', 5000, '$/mo', 'Sec 1, 10', 'Upper bound of modeled monthly taxable contribution ($60,000/yr)'],
    ['PLANNED_QUAL_CONTRIB_YR', 50000, '$/yr', 'Sec 1, 10', 'Modeled annual qualified contribution (~$4,167/mo)'],
    ['HOBBY_FUND_CAP', 0, '$', 'Sec 10, 13', 'Fixed dollar cap on excluded Hobby Fund (excess transfers to core)'],
    ['PHASE4_ACTIVE', false, 'Boolean', 'Sec 12', 'Treats undeployed Phase 4 cash (CASH_P4) as pro forma equity in transit'],
    ['PHASE4_QUAL_SUBBAND', 0.050, '%', 'Sec 12', 'Qualified equity sub-band (±5% around Sec 8 implied share)'],
    ['EMERGENCY_RESERVE_FLOOR', 150000, '$', 'Sec 4', 'Excluded from investable assets; 12-month essential floor'],
    ['MAX_DRAWDOWN_TRIGGER', -0.350, '%', 'Sec 3', 'Portfolio decline from peak triggering written review (37.6% expected in 10-pt factor lag stress)'],
    ['TLH_MIN_DOLLAR_LOSS', -3000, '$', 'Sec 9', 'Minimum dollar loss per position to trigger harvest'],
    ['TLH_MIN_PCT_LOSS', -0.050, '%', 'Sec 9', 'Minimum percentage loss per position/lot to trigger harvest'],
    ['UNDERWATER_LOT_ROUTING_PCT', -0.050, '%', 'Sec 9', 'Routes dividends AND contributions to partner if lot <= -5%'],
    ['FED_ORD_TAX_RATE', 0.240, '%', 'Sec 8, 9', 'Marginal federal ordinary income rate (used for after-tax view)'],
    ['FED_INTEREST_NIIT_RATE', 0.278, '%', 'Sec 9', 'Ordinary rate (24%) + NIIT (3.8%)'],
    ['FED_LTCG_NIIT_RATE', 0.188, '%', 'Sec 9', 'LTCG rate (15%) + NIIT (3.8%)'],
    ['SEC199A_SSTB_THRESHOLD', 403500, '$', 'Sec 9', '2026 MFJ SSTB QBI phase-out start'],
    ['SEC199A_SSTB_CEILING', 553500, '$', 'Sec 9', '2026 MFJ SSTB QBI phase-out end'],
    ['ACWI_IMI_INTL_WEIGHT', 0.370, '%', 'Sec 6', 'Current MSCI ACWI IMI international weight (updated Jan)'],
    ['VXUS_DEV_SHARE', 0.750, '%', 'Sec 9', 'Developed market share inside VXUS (for SPDW/SPEM split)'],
    ['DFLV_VERIFIED', true, 'Boolean', 'Sec 8, 14', 'Gate: Large-Cap Value taxable twin prospectus verified'],
    ['DFSV_VERIFIED', true, 'Boolean', 'Sec 8, 14', 'Gate: Small-Cap Value taxable twin prospectus verified'],
    ['DFSV_P1_STANDIN_RETIRED', true, 'Boolean', 'Sec 8, 14', 'Gate: DFSV retired as Phase 1 stand-in prior to taxable use'],
    ['INCOME_YEAR_TYPE', 'NORMAL', 'Enum', 'Sec 9', 'HIGH_INCOME ($0 LTCG cap) | NORMAL (LTCG_ANNUAL_BUDGET) | LOW_RETIREMENT'],
    ['LTCG_ANNUAL_BUDGET', 26600, '$', 'Sec 9', 'Annual realized LTCG cap in normal income years (~$5,000 tax cost)'],
    ['YTD_REALIZED_LTCG', 0, '$', 'Sec 9', 'Cumulative realized Taxable LTCG dollars YTD (auto-resets on new YTD_TAX_YEAR)'],
    ['YTD_TAX_YEAR', 2026, 'Year', 'Sec 9', 'Active tax year for YTD_REALIZED_LTCG budget tracking'],
    ['LAST_PHASE4_TRANCHE_DATE', '', 'Date', 'Sec 12', 'ISO date of most recent Phase 4 tranche (enforces Day-31 TLH blackout)'],
    ['FIDELITY_WAVE_ORDER_TYPE', 'DOLLAR_MARKET_SPREAD_GATED', 'Enum', 'Ops UX', 'DOLLAR_MARKET_SPREAD_GATED or FRACTIONAL_LIMIT on Fidelity wave tickets'],
    ['WAVE_EMAIL_REMINDERS', true, 'Boolean', 'Ops UX', 'Sends prescriptive HTML email briefings on T-7, T-1, T+0 & T+1 milestones'],
    ['NOTIFICATION_EMAIL', 'AUTO', 'Email', 'Ops UX', 'AUTO uses Google Sheet owner email (or enter comma-separated household emails)'],
    ['PARTNER_VERIFIED_SCHB', true, 'Boolean', 'Sec 9', 'Verified DJ US Broad Stock Market Index (distinct from CRSP/S&P TMI)'],
    ['PARTNER_VERIFIED_IXUS', true, 'Boolean', 'Sec 9', 'Verified MSCI ACWI ex USA IMI Index (distinct from FTSE Global All Cap ex US)'],
    ['PARTNER_VERIFIED_SPTM', false, 'Boolean', 'Sec 9', 'Set TRUE after logging S&P 1500 vs VTI/ITOT index verification in Tab 08'],
    ['PARTNER_VERIFIED_SPDW_SPEM', false, 'Boolean', 'Sec 9', 'Set TRUE after logging SPDW+SPEM prospectus verification in Tab 08'],
    ['PARTNER_VERIFIED_SPDW', false, 'Boolean', 'Sec 9', 'Set TRUE after logging SPDW S&P Developed Ex-US prospectus check in Tab 08'],
    ['PARTNER_VERIFIED_SPEM', false, 'Boolean', 'Sec 9', 'Set TRUE after logging SPEM S&P Emerging BMI prospectus check in Tab 08'],
    ['PARTNER_VERIFIED_DISV', false, 'Boolean', 'Sec 9', 'Set TRUE after logging DISV active factor independence check in Tab 08'],
    ['PARTNER_VERIFIED_FNDC', false, 'Boolean', 'Sec 9', 'Set TRUE after logging FNDC RAFI index & 0-Qualified-holding check in Tab 08'],
    ['DEPOSIT_MICRO_MAX_USD', 500, 'Currency', 'Sec 10', 'Max deployable cash classified as Micro deposit band (< $500 uses hold or single-ETF fill)'],
    ['DEPOSIT_LUMP_SUM_MIN_USD', 10000, 'Currency', 'Sec 10', 'Min deployable cash classified as Lump-Sum tranche (>= $10,000 flags staged split review)'],
    ['DEPOSIT_MICRO_HOLD_ENABLED', true, 'Boolean', 'Sec 10', 'Hold micro deposits below $250 in carry-forward reserve when applySizeBand is enabled'],
    ['BACKUP_RETENTION_COUNT', 12, 'Integer', 'Sec 13', 'Max weekly JSON snapshot backup files to retain in Drive backup folder before pruning'],
    ['TLH_OPERATING_MODE', 'CONSERVATIVE_HIGH_CONVICTION', 'String', 'Sec 9', 'OFF | CONSERVATIVE_HIGH_CONVICTION (Net EV >= hurdle) | FULL'],
    ['TLH_MIN_NET_EV_USD', 300, 'Currency', 'Sec 9', 'Minimum net after-friction Expected Value ($) required in CONSERVATIVE_HIGH_CONVICTION mode'],
    ['ROBO_BENCHMARK_FEE_BPS', 25, 'Integer', 'Sec 11', 'Comparable robo-advisor annual fee in bps (25 bps = 0.25%/yr) for value scorecard'],
    ['HEALTH_ALERT_EMAILS_ENABLED', true, 'Boolean', 'Sec 13', 'Send silent-when-green failure-only alert emails on >72h outage, T+1 wrong lot, or recon block'],
    ['CASH_DRAG_OPPORTUNITY_BPS', 200, 'Integer', 'Sec 4 / ENH-A6', 'Assumed equity-over-cash annualized opportunity drag in bps (200 bps = 2.0%/yr) on idle deployable cash'],
    ['STEP_UP_SHIELD_START_AGE', 72, 'Integer', 'Sec 9 / FEAT-13', 'Minimum owner age at which IRC Sec 1014 Step-Up-in-Basis lot preservation shield activates'],
    ['STEP_UP_TOLL_HURDLE_PCT', 0.120, '%', 'Sec 9 / FEAT-13', 'Embedded liquidation tax toll threshold (% of gross proceeds) locking ultra-low-basis lots under IRC Sec 1014'],
    ['MONTHLY_STATEMENT_EMAIL_ENABLED', true, 'Boolean', 'Ops UX / ENH-H5-2', 'Automatically emails a Zero-PII 1st-of-month Family Office Statement via the daily 07:00 ET trigger'],
    ['GK_INITIAL_WITHDRAWAL_RATE', 0.040, '%', 'Sec 4 / ENH-H5-1', 'Initial retirement safe withdrawal rate (4.0%) for Guyton-Klinger dynamic guardrail modeling'],
    ['GK_GUARDRAIL_BAND_PCT', 0.200, '%', 'Sec 4 / ENH-H5-1', 'Relative +-20% withdrawal-rate corridor (3.2% - 4.8%) triggering +-10% Guyton-Klinger spending adjustments'],
    ['SUCCESSOR_INACTIVITY_DAYS', 0, 'Integer', 'Sec 14 / ENH-B3', 'Opt-in inactivity check-in threshold in days (0 = disabled; e.g. 45 emails Continuity Runbook if no sync/audit for 45d)'],
    ['SUCCESSOR_CONTACT_EMAIL', '', 'Email', 'Sec 14 / ENH-B3', 'Optional spouse/successor email CCed when SUCCESSOR_INACTIVITY_DAYS > 0 threshold is exceeded'],
    ['AUTO_OPEN_COCKPIT_ON_LOAD', false, 'Boolean', 'Ops UX / ENH-H6-01', 'Automatically opens the Portfolio OS ⚡ Today sidebar when opening the Google Sheet'],
    ['TAX_PACK_CARRY_FORWARD', false, 'Boolean', 'OSS-05 / v3.6.1', 'When TRUE, allows inflation-indexed carry-forward if statutory tax pack for active year is missing (amber warning)'],
    ['TAX_PACK_INFLATION_FACTOR', 1.027, 'Number', 'OSS-05 / v3.6.1', 'C-CPI-U fallback indexing factor applied only when TAX_PACK_CARRY_FORWARD = TRUE'],
    ['WEEKLY_CHECKIN_EMAIL_ENABLED', true, 'Boolean', 'Ops UX / UX-02', 'Sends an always-on Monday 07:00 ET 60-second check-in email (Nothing to do vs N actions + heartbeat)'],
    ['UI_MODE', 'EXPERT', 'String', 'Ops UX / U1', 'Interface mode: SIMPLE (3 everyday tabs + beginner wording) or EXPERT (all 10 tabs + full technical telemetry)'],
    ['HSA_COVERAGE_TYPE', 'UNKNOWN', 'String', 'IRC § 223 / FEAT-25', 'Current health plan HSA qualification: QUALIFIED_FAMILY ($8,750), QUALIFIED_SELF ($4,400), BRONZE_OR_CATASTROPHIC_MARKETPLACE, NOT_QUALIFIED ($0), or UNKNOWN (NEEDS_INPUT -> $0 routed)'],
    ['PRIOR_YEAR_TOTAL_TAX', '', 'Currency', 'IRC § 6654 / FEAT-16', 'Prior-year Form 1040 Line 24 total tax for safe-harbor check (blank = NEEDS_INPUT)'],
    ['PRIOR_YEAR_AGI', '', 'Currency', 'IRC § 6654 / FEAT-16', 'Prior-year Form 1040 Line 11 AGI (> $150k MFJ/Single or > $75k MFS uses 110% safe harbor)'],
    ['FED_WITHHOLDING_YTD', '', 'Currency', 'IRC § 6654(g) / FEAT-16', 'YTD federal income tax withheld across W-2s and 1099-R IRA distributions'],
    ['ESTIMATES_PAID_JSON', '', 'JSON', 'IRC § 6654 / FEAT-16', 'JSON array ([{"date":"2026-04-15","amount":5000}]) or numeric total of federal estimated payments made YTD'],
    ['SE_NET_EARNINGS_YTD', '', 'Currency', 'IRC § 1401 / FEAT-16', 'Projected/YTD Schedule C or K-1 net self-employment earnings for SE tax & § 199A QBI'],
    ['SLIPPAGE_ALERT_BPS', 25, 'Bps', 'FEAT-18', 'Implementation shortfall warning threshold in basis points (default 25 bps)'],
    ['OFF_PLAN_GRACE_DAYS', 2, 'Days', 'FEAT-18', 'Matching tolerance window in days between generated order tickets and executed fills'],
    ['MOBILE_WEB_APP_URL', '', 'URL', 'UX-06', 'Optional deployed read-only Apps Script Web App URL included in weekly check-in emails and ICS events'],
    ['TAXABLE_REBAL_ST_LT_GAP_DAYS', 60, 'Days', 'FEAT-22', 'Protect near-long-term Taxable lots within N days of 365-day threshold during budgeted taxable rebalance'],
    ['HSA_ESTABLISHED_DATE', '', 'Date', 'FEAT-21 / § 223(d)(2)', 'ISO establishment date of household HSA; only medical receipts on/after this date qualify for tax-free deferred reimbursement'],
    ['FEAT22_TAXABLE_REBAL_PREVIEW', false, 'Boolean', 'FEAT-22 / R312-03', 'Preview gate: set TRUE to show Tax-budgeted Taxable rebalance solver in All tools menu']
  ],

  // Section 2.1 Table 1B: Strategy, Location & Harvest Partner Matrix (IPS v1.4.8: 63% Core / 37% Factor)
  STRATEGY_MATRIX: [
    {
      slotId: 'EQ_US_CORE',
      name: 'US Total Market Core',
      assetClass: 'Equity',
      pctSleeve: 0.380,
      pctPortfolio: 0.266,
      locationPriority: '3-Taxable / 3-Trad (Declining Residual)',
      primaryTicker: 'VTI',
      expenseRatio: 0.0003,
      taxOrQualTwin: 'ITOT (Qual Residual)',
      primaryPartner: 'SCHB',
      secondaryPartner: 'SPTM',
      partnersRing: ['SCHB', 'SPTM'],
      prohibitedTwins: ['ITOT', 'CRSP_401K'],
      benchmark: 'CRSP US Total / S&P TMI'
    },
    {
      slotId: 'EQ_INTL_CORE',
      name: 'Intl Total Market Core',
      assetClass: 'Equity',
      pctSleeve: 0.250,
      pctPortfolio: 0.175,
      locationPriority: '1-Taxable First',
      primaryTicker: 'VXUS',
      expenseRatio: 0.0005,
      taxOrQualTwin: 'Overflow Only',
      primaryPartner: 'IXUS',
      secondaryPartner: 'SPDW+SPEM',
      partnersRing: ['IXUS', 'SPDW+SPEM'],
      prohibitedTwins: ['VEU', 'SCHF', 'ACWX', 'CWI'],
      benchmark: 'FTSE Global All Cap ex US'
    },
    {
      slotId: 'EQ_US_LCV',
      name: 'US Large-Cap Value',
      assetClass: 'Equity',
      pctSleeve: 0.150,
      pctPortfolio: 0.105,
      locationPriority: '2-Roth/HSA Second (4-Tax >51.1%)',
      primaryTicker: 'AVLV',
      expenseRatio: 0.0015,
      taxOrQualTwin: 'DFLV (Tax Twin >51.1%)',
      primaryPartner: 'TBD',
      secondaryPartner: 'TBD',
      partnersRing: [],
      prohibitedTwins: ['AVLV_IN_TAX', 'DFLV_IN_QUAL', 'JMOM'],
      benchmark: 'Russell 1000 Value'
    },
    {
      slotId: 'EQ_US_SCV',
      name: 'US Small-Cap Value',
      assetClass: 'Equity',
      pctSleeve: 0.120,
      pctPortfolio: 0.084,
      locationPriority: '1-Roth/HSA First (5-Tax >51.1%)',
      primaryTicker: 'AVUV',
      expenseRatio: 0.0025,
      taxOrQualTwin: 'DFSV (Tax Twin >51.1%)',
      primaryPartner: 'TBD',
      secondaryPartner: 'TBD',
      partnersRing: [],
      prohibitedTwins: ['AVUV_IN_TAX', 'DFSV_IN_QUAL_AFTER_P1'],
      benchmark: 'Russell 2000 Value'
    },
    {
      slotId: 'EQ_INTL_SCV',
      name: 'Intl Small-Cap Value',
      assetClass: 'Equity',
      pctSleeve: 0.100,
      pctPortfolio: 0.070,
      locationPriority: '2-Taxable Second',
      primaryTicker: 'AVDV',
      expenseRatio: 0.0036,
      taxOrQualTwin: 'Overflow Only',
      primaryPartner: 'DISV',
      secondaryPartner: 'FNDC',
      partnersRing: ['DISV', 'FNDC'],
      prohibitedTwins: ['AVDS'],
      benchmark: 'MSCI World ex USA Small Cap'
    },
    {
      slotId: 'FI_TREAS',
      name: 'Interm. US Treasury',
      assetClass: 'Fixed Income',
      pctSleeve: 0.700,
      pctPortfolio: 0.210,
      locationPriority: '1-Trad Pre-Tax First',
      primaryTicker: 'SCHR',
      expenseRatio: 0.0003,
      taxOrQualTwin: 'IEF / SGOV (P1 Stand-in)',
      primaryPartner: 'N/A',
      secondaryPartner: 'N/A',
      prohibitedTwins: ['VGIT', 'SCHB'],
      benchmark: 'Bloomberg US Treas 3-10 Yr'
    },
    {
      slotId: 'FI_TIPS',
      name: 'US TIPS',
      assetClass: 'Fixed Income',
      pctSleeve: 0.300,
      pctPortfolio: 0.090,
      locationPriority: '2-Trad Pre-Tax Second',
      primaryTicker: 'SCHP',
      expenseRatio: 0.0003,
      taxOrQualTwin: 'N/A',
      primaryPartner: 'N/A',
      secondaryPartner: 'N/A',
      prohibitedTwins: ['SCHI'],
      benchmark: 'Bloomberg US TIPS Index'
    }
  ],

  // Section 2.1 Table 1C: Employer Plan Proxies
  PLAN_PROXIES: [
    ['EMP_401K_B', 'FXAIX', 'Fidelity 500 Index', 'EQ_US_CORE', 'S&P 500 Index (Not CRSP / DJ / S&P 1500)', 'PASS (No Taxable Conflict)', 'APPROVED'],
    ['EMP_401K_B', 'VTSAX', 'Vanguard Total Stock', 'EQ_US_CORE', 'CRSP US Total Market (Matches VTI!)', 'FAIL - BLOCKED BY SEC 8/9', 'PROHIBITED']
  ],

  // Section 2.2 Default Reference Accounts Registry (H7 Zero-PII Open-Source Reference Topology;
  // Private SimpleFIN ACT-... IDs & account numbers live in 02_Accounts_Master or ScriptProperty LOCAL_HOUSEHOLD_JSON)
  DEFAULT_ACCOUNTS: [
    {
      accountId: 'ACCT-EMERG-01',
      role: 'EMERG_BANK',
      accountName: 'Depository Emergency Savings',
      custodian: 'Chase',
      accountNumber: '...0001',
      owner: 'Joint',
      ownerAge: 46,
      taxBucket: 'Emergency_Reserve',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: false,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-EMERG-02',
      role: 'EMERG_BRK',
      accountName: 'Schwab Emergency Brokerage Cash',
      custodian: 'Schwab',
      accountNumber: '...0002',
      owner: 'Joint',
      ownerAge: 46,
      taxBucket: 'Emergency_Reserve',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: false,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-TAX-01',
      role: 'TAX_PRIMARY_P4',
      accountName: 'Schwab Joint Brokerage',
      custodian: 'Schwab',
      accountNumber: '...0003',
      owner: 'Joint',
      ownerAge: 46,
      taxBucket: 'Taxable',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: false,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-TAX-02',
      role: 'TAX_DCA_FRAC',
      accountName: 'Fidelity Joint Brokerage (Monthly DCA)',
      custodian: 'Fidelity',
      accountNumber: '...0004',
      owner: 'Joint',
      ownerAge: 46,
      taxBucket: 'Taxable',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: true,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-HSA-01',
      role: 'QUAL_HSA',
      accountName: 'Fidelity Health Savings Account (HSA)',
      custodian: 'Fidelity',
      accountNumber: '...0005',
      owner: 'Partner B',
      ownerAge: 44,
      taxBucket: 'Tax-Free',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: true,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-ROTH-01',
      role: 'QUAL_ROTH_B',
      accountName: 'Schwab Roth IRA (Partner B)',
      custodian: 'Schwab',
      accountNumber: '...0006',
      owner: 'Partner B',
      ownerAge: 44,
      taxBucket: 'Tax-Free',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: false,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-TRAD-01',
      role: 'QUAL_TRAD_B',
      accountName: 'Schwab Traditional IRA (Partner B)',
      custodian: 'Schwab',
      accountNumber: '...0007',
      owner: 'Partner B',
      ownerInvestorId: 'PARTNER_B',
      iraType: 'TRADITIONAL',
      ownerAge: 44,
      taxBucket: 'Tax-Deferred',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: false,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-R401K-01',
      role: 'QUAL_SOLO_ROTH',
      accountName: 'Fidelity Solo Roth 401(k) (Partner B)',
      custodian: 'Fidelity',
      accountNumber: '...0008',
      owner: 'Partner B',
      ownerAge: 44,
      taxBucket: 'Tax-Free',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: true,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-T401K-01',
      role: 'QUAL_SOLO_TRAD',
      accountName: 'Fidelity Solo Traditional 401(k) (Partner B)',
      custodian: 'Fidelity',
      accountNumber: '...0009',
      owner: 'Partner B',
      ownerAge: 44,
      taxBucket: 'Tax-Deferred',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: true,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-ROTH-02',
      role: 'QUAL_ROTH_A',
      accountName: 'Schwab Roth IRA (Partner A)',
      custodian: 'Schwab',
      accountNumber: '...0010',
      owner: 'Partner A',
      ownerAge: 46,
      taxBucket: 'Tax-Free',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: false,
      simpleFinAccountId: ''
    },
    {
      accountId: 'ACCT-TRAD-02',
      role: 'QUAL_TRAD_A',
      accountName: 'Schwab Traditional IRA (Partner A)',
      custodian: 'Schwab',
      accountNumber: '...0011',
      owner: 'Partner A',
      ownerInvestorId: 'PARTNER_A',
      iraType: 'TRADITIONAL',
      ownerAge: 46,
      taxBucket: 'Tax-Deferred',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: false,
      simpleFinAccountId: ''
    }
  ],

  // Wash Sale Identity Groups
  IDENTITY_GROUPS: {
    'VTI': 'VTI_ITOT_SCHB_SPTM',
    'ITOT': 'VTI_ITOT_SCHB_SPTM',
    'SCHB': 'VTI_ITOT_SCHB_SPTM',
    'SPTM': 'VTI_ITOT_SCHB_SPTM',
    'VXUS': 'VXUS_IXUS_SPDW_SPEM',
    'IXUS': 'VXUS_IXUS_SPDW_SPEM',
    'SPDW': 'VXUS_IXUS_SPDW_SPEM',
    'SPEM': 'VXUS_IXUS_SPDW_SPEM',
    'AVDV': 'AVDV_DISV_FNDC_AVDS',
    'DISV': 'AVDV_DISV_FNDC_AVDS',
    'FNDC': 'AVDV_DISV_FNDC_AVDS',
    'AVDS': 'AVDV_DISV_FNDC_AVDS',
    'AVUV': 'AVUV_DFSV',
    'DFSV': 'AVUV_DFSV',
    'AVLV': 'AVLV_DFLV',
    'DFLV': 'AVLV_DFLV',
    'SCHR': 'SCHR_VGIT_IEF',
    'VGIT': 'SCHR_VGIT_IEF',
    'IEF': 'SCHR_VGIT_IEF',
    'SCHP': 'SCHP_TIPS',
    'BND': 'BND_AGG',
    'AGG': 'BND_AGG'
  },

  // Current Post-Split Reference Fallback Prices (Used only if Tab 03 & GOOGLEFINANCE are unavailable)
  REFERENCE_PRICES: {
    'VTI': 340.02,
    'ITOT': 163.00,
    'SCHB': 28.73,
    'SPTM': 78.50,
    'VXUS': 82.64,
    'IXUS': 91.38,
    'SPDW': 42.10,
    'SPEM': 41.80,
    'AVLV': 78.50,
    'DFLV': 35.40,
    'AVUV': 121.50,
    'DFSV': 38.20,
    'AVDV': 103.60,
    'DISV': 75.10,
    'FNDC': 48.78,
    'AVDS': 65.00,
    'SCHR': 23.85,
    'VGIT': 58.50,
    'IEF': 93.40,
    'SGOV': 100.45,
    'SCHP': 26.20,
    'BND': 73.20,
    'AGG': 98.40,
    'VEA': 52.40,
    'VWO': 46.80,
    'VTV': 176.20,
    'VOE': 164.50,
    'VBR': 204.30,
    'SCHX': 24.80,
    'SCHA': 27.40,
    'SCHF': 40.20,
    'SCHE': 29.10,
    'SCHZ': 46.50,
    'BNDX': 49.20,
    'VTIP': 48.90,
    'MUB': 106.80,
    'LQD': 108.40
  },

  // Data Ingestion & Tax-Lot Persistence Settings (Path A & Path B)
  INGESTION: {
    SIMPLEFIN_LOOKBACK_DAYS: 45,
    SHARE_MISMATCH_TOLERANCE: 0.001,
    SPECID_AUDIT_CADENCE_DAYS: 90,
    INITIAL_SPECID_AUDIT_DATE: '2026-11-21',
    SCRIPT_PROPS: {
      SIMPLEFIN_ACCESS_URL: 'SIMPLEFIN_ACCESS_URL',
      DRIVE_LOT_DROP_FOLDER_ID: 'DRIVE_LOT_DROP_FOLDER_ID',
      DRIVE_ARCHIVE_FOLDER_ID: 'DRIVE_ARCHIVE_FOLDER_ID',
      DRIVE_BACKUP_FOLDER_ID: 'DRIVE_BACKUP_FOLDER_ID',
      LAST_SYNC_TIMESTAMP: 'LAST_SYNC_TIMESTAMP',
      LAST_SYNC_ERROR: 'LAST_SYNC_ERROR',
      LAST_SPECID_AUDIT_DATE: 'LAST_SPECID_AUDIT_DATE',
      RESIDUAL_CASH_PREFIX: 'RESIDUAL_CASH_',
      INFLOW_QUEUE_STATE_JSON: 'INFLOW_QUEUE_STATE_JSON',
      DEPLOYMENT_PLANS_JSON: 'DEPLOYMENT_PLANS_JSON',
      PENDING_PLACED_ORDERS_JSON: 'PENDING_PLACED_ORDERS_JSON',
      EXPECTED_SALE_INTENTS_JSON: 'EXPECTED_SALE_INTENTS_JSON',
      OUTSIDE_WASH_ATTESTATION_JSON: 'OUTSIDE_WASH_ATTESTATION_JSON',
      LAST_HEALTH_ALERT_SENT_JSON: 'LAST_HEALTH_ALERT_SENT_JSON',
      LAST_MONTHLY_STATEMENT_YM: 'LAST_MONTHLY_STATEMENT_YM',
      LAST_WEEKLY_CHECKIN_ISO_WEEK: 'LAST_WEEKLY_CHECKIN_ISO_WEEK',
      LAST_SUCCESSOR_CHECKIN_SENT_AT: 'LAST_SUCCESSOR_CHECKIN_SENT_AT',
      ROUTINE_LOG_JSON: 'ROUTINE_LOG_JSON',
      SCHEMA_VERSION: 'SCHEMA_VERSION',
      LAST_ACKNOWLEDGED_CONFIG_HASH: 'LAST_ACKNOWLEDGED_CONFIG_HASH',
      BENEFICIARY_REGISTRY_JSON: 'BENEFICIARY_REGISTRY_JSON',
      HSA_RECEIPTS_LEDGER_JSON: 'HSA_RECEIPTS_LEDGER_JSON',
      AI_PROVIDER: 'AI_PROVIDER',
      AI_MODEL: 'AI_MODEL',
      AI_CUSTOM_BASE_URL: 'AI_CUSTOM_BASE_URL',
      AI_API_KEY_ANTHROPIC: 'AI_API_KEY_ANTHROPIC',
      AI_API_KEY_GEMINI: 'AI_API_KEY_GEMINI',
      AI_API_KEY_OPENAI: 'AI_API_KEY_OPENAI',
      AI_API_KEY_COMPAT: 'AI_API_KEY_COMPAT',
      AI_DEFAULT_PRIVACY_MODE: 'AI_DEFAULT_PRIVACY_MODE',
      AI_CHAT_HISTORY_JSON: 'AI_CHAT_HISTORY_JSON',
      CONCEPT_VIEW_COUNTS_JSON: 'CONCEPT_VIEW_COUNTS_JSON'
    },
    LOT_SOURCES: {
      CUSTODIAN_CSV: 'CUSTODIAN_CSV',
      SYNTHETIC_TX: 'SYNTHETIC_TX',
      SIMPLEFIN_AGG: 'SIMPLEFIN_AGG'
    },
    RECON_STATUS: {
      VERIFIED: 'VERIFIED',
      UNVERIFIED_SYNTHETIC: 'UNVERIFIED_SYNTHETIC',
      SHARE_MISMATCH_ALERT: 'SHARE_MISMATCH_ALERT'
    }
  },

  // OSS-01 / OSS-05: Single-Source Public Statutory Tax Packs (1:1 parity with taxpacks/2026.json)
  STATUTORY_TAX_PACKS: {
    '2026': {
      taxYear: 2026,
      packId: 'US-2026.v4',
      stateRateModel: 'SIMPLIFIED_FLAT_RATE',
      citations: {
        standardDeduction: 'IRS Rev. Proc. 2025-32 Sec. 3.15 (OBBBA 2026 Inflation Adjustments)',
        ordinaryBrackets: 'IRC Sec. 1(j); IRS Rev. Proc. 2025-32 Table 1 (MFJ/Single/MFS/HOH)',
        ltcgBrackets: 'IRC Sec. 1(h) & Sec. 1411 NIIT; IRS Rev. Proc. 2025-32 Sec. 3.03',
        sec199A: 'IRC Sec. 199A(d)(3); IRS Rev. Proc. 2025-32 Sec. 3.27',
        retirementCaps: 'IRS Notice 2025-67 (§ 402(g), § 415(c), IRA, § 414(v)(7) $150k Roth Catch-Up, Super Catch-Up), SSA 2026 OASDI Base ($184,500), Rev. Proc. 2025-19 & OBBBA 2026 Bronze/Catastrophic HSA Rules',
        cliffs: 'CMS 2026 IRMAA Notice, HHS 2026 FPL & IRC § 36B ACA 400% FPL Cliff',
        states: '31 U.S.C. § 3124 (US Treasury state tax exemption) & 2026 State Revenue Simplified Flat/Top Marginal Schedules (50 US States + DC)'
      },
      standardDeduction: { mfj: 32200, single: 16100, mfs: 16100, hoh: 24150 },
      senior65AddOnPerPerson: { mfj: 1650, single: 2050, hoh: 2050, mfs: 1650 },
      ordinaryBrackets: {
        mfj: [
          { upTo: 24800, rate: 0.10 },
          { upTo: 100800, rate: 0.12 },
          { upTo: 211400, rate: 0.22 },
          { upTo: 403550, rate: 0.24 },
          { upTo: 512450, rate: 0.32 },
          { upTo: 768700, rate: 0.35 },
          { upTo: null, rate: 0.37 }
        ],
        single: [
          { upTo: 12400, rate: 0.10 },
          { upTo: 50400, rate: 0.12 },
          { upTo: 105700, rate: 0.22 },
          { upTo: 201775, rate: 0.24 },
          { upTo: 256225, rate: 0.32 },
          { upTo: 640600, rate: 0.35 },
          { upTo: null, rate: 0.37 }
        ],
        mfs: [
          { upTo: 12400, rate: 0.10 },
          { upTo: 50400, rate: 0.12 },
          { upTo: 105700, rate: 0.22 },
          { upTo: 201775, rate: 0.24 },
          { upTo: 256225, rate: 0.32 },
          { upTo: 384350, rate: 0.35 },
          { upTo: null, rate: 0.37 }
        ],
        hoh: [
          { upTo: 17700, rate: 0.10 },
          { upTo: 67450, rate: 0.12 },
          { upTo: 105700, rate: 0.22 },
          { upTo: 201775, rate: 0.24 },
          { upTo: 256200, rate: 0.32 },
          { upTo: 640600, rate: 0.35 },
          { upTo: null, rate: 0.37 }
        ]
      },
      ltcgBrackets: {
        mfj: [
          { upTo: 98900, rate: 0.00 },
          { upTo: 613700, rate: 0.15 },
          { upTo: null, rate: 0.20 }
        ],
        single: [
          { upTo: 49450, rate: 0.00 },
          { upTo: 545500, rate: 0.15 },
          { upTo: null, rate: 0.20 }
        ],
        mfs: [
          { upTo: 49450, rate: 0.00 },
          { upTo: 306850, rate: 0.15 },
          { upTo: null, rate: 0.20 }
        ],
        hoh: [
          { upTo: 66200, rate: 0.00 },
          { upTo: 579600, rate: 0.15 },
          { upTo: null, rate: 0.20 }
        ]
      },
      niit: { rate: 0.038, threshold: { mfj: 250000, single: 200000, mfs: 125000, hoh: 200000 } },
      sec199A: {
        sstbStart: { mfj: 403500, single: 201750, mfs: 201750, hoh: 201750 },
        sstbEnd: { mfj: 553500, single: 276750, mfs: 276750, hoh: 276750 }
      },
      retirementCaps: {
        elective402g: 24500,
        catchUp50: 8000,
        superCatchUp60To63: 11250,
        definedContribution415c: 72000,
        iraLimit: 7500,
        iraCatchUp50: 1100,
        hsaFamily: 8750,
        hsaSelf: 4400,
        hsaCatchUp55: 1000,
        qcdPerPerson: 111000,
        oasdiWageBase: 184500,
        rothCatchUpWageThreshold: 150000,
        hdhpMinDeductible: { self: 1700, family: 3400 },
        hdhpMaxOop: { self: 8500, family: 17000 }
      },
      cliffs: {
        irmaaTier1Magi: { mfj: 218000, single: 109000, hoh: 109000, mfs: 109000 },
        fpl100BaseConus: 15650,
        fpl100PerAdditionalPerson: 5500,
        aca400Fpl2PersonConus: 84600,
        charitableAgiFloorPct: 0.005,
        charitableMaxBenefitRate: 0.35,
        rothIraPhaseout: { mfj: [242000, 252000], single: [153000, 168000], hoh: [153000, 168000], mfs: [0, 10000] },
        tradIraDeductiblePhaseoutCovered: { mfj: [129000, 149000], single: [81000, 91000], hoh: [81000, 91000], mfs: [0, 10000] },
        tradIraDeductiblePhaseoutSpouseOnly: { mfj: [242000, 252000] }
      },
      states: {
        AL: { ordRate: 0.0500, ltcgRate: 0.0500, topRate: 0.0500, treasuryExempt: true },
        AK: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        AZ: { ordRate: 0.0250, ltcgRate: 0.0250, topRate: 0.0250, treasuryExempt: true },
        AR: { ordRate: 0.0390, ltcgRate: 0.0195, topRate: 0.0390, treasuryExempt: true },
        CA: { ordRate: 0.0930, ltcgRate: 0.0930, topRate: 0.1330, treasuryExempt: true },
        CO: { ordRate: 0.0440, ltcgRate: 0.0440, topRate: 0.0440, treasuryExempt: true },
        CT: { ordRate: 0.0550, ltcgRate: 0.0550, topRate: 0.0699, treasuryExempt: true },
        DE: { ordRate: 0.0660, ltcgRate: 0.0660, topRate: 0.0660, treasuryExempt: true },
        DC: { ordRate: 0.0850, ltcgRate: 0.0850, topRate: 0.1075, treasuryExempt: true },
        FL: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        GA: { ordRate: 0.0519, ltcgRate: 0.0519, topRate: 0.0519, treasuryExempt: true },
        HI: { ordRate: 0.0825, ltcgRate: 0.0725, topRate: 0.1100, treasuryExempt: true },
        ID: { ordRate: 0.0530, ltcgRate: 0.0530, topRate: 0.0530, treasuryExempt: true },
        IL: { ordRate: 0.0495, ltcgRate: 0.0495, topRate: 0.0495, treasuryExempt: true },
        IN: { ordRate: 0.0295, ltcgRate: 0.0295, topRate: 0.0295, treasuryExempt: true },
        IA: { ordRate: 0.0380, ltcgRate: 0.0380, topRate: 0.0380, treasuryExempt: true },
        KS: { ordRate: 0.0558, ltcgRate: 0.0558, topRate: 0.0558, treasuryExempt: true },
        KY: { ordRate: 0.0350, ltcgRate: 0.0350, topRate: 0.0350, treasuryExempt: true },
        LA: { ordRate: 0.0300, ltcgRate: 0.0300, topRate: 0.0300, treasuryExempt: true },
        ME: { ordRate: 0.0715, ltcgRate: 0.0715, topRate: 0.0715, treasuryExempt: true },
        MD: { ordRate: 0.0500, ltcgRate: 0.0500, topRate: 0.0575, treasuryExempt: true },
        MA: { ordRate: 0.0500, ltcgRate: 0.0500, topRate: 0.0900, treasuryExempt: true },
        MI: { ordRate: 0.0425, ltcgRate: 0.0425, topRate: 0.0425, treasuryExempt: true },
        MN: { ordRate: 0.0785, ltcgRate: 0.0785, topRate: 0.0985, treasuryExempt: true },
        MS: { ordRate: 0.0400, ltcgRate: 0.0400, topRate: 0.0400, treasuryExempt: true },
        MO: { ordRate: 0.0470, ltcgRate: 0.0470, topRate: 0.0470, treasuryExempt: true },
        MT: { ordRate: 0.0590, ltcgRate: 0.0410, topRate: 0.0590, treasuryExempt: true },
        NE: { ordRate: 0.0455, ltcgRate: 0.0455, topRate: 0.0455, treasuryExempt: true },
        NV: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        NH: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        NJ: { ordRate: 0.0637, ltcgRate: 0.0637, topRate: 0.1075, treasuryExempt: true },
        NM: { ordRate: 0.0490, ltcgRate: 0.0294, topRate: 0.0590, treasuryExempt: true },
        NY: { ordRate: 0.0685, ltcgRate: 0.0685, topRate: 0.1090, treasuryExempt: true },
        NC: { ordRate: 0.0399, ltcgRate: 0.0399, topRate: 0.0399, treasuryExempt: true },
        ND: { ordRate: 0.0195, ltcgRate: 0.0117, topRate: 0.0250, treasuryExempt: true },
        OH: { ordRate: 0.0275, ltcgRate: 0.0275, topRate: 0.0275, treasuryExempt: true },
        OK: { ordRate: 0.0475, ltcgRate: 0.0475, topRate: 0.0475, treasuryExempt: true },
        OR: { ordRate: 0.0875, ltcgRate: 0.0875, topRate: 0.0990, treasuryExempt: true },
        PA: { ordRate: 0.0307, ltcgRate: 0.0307, topRate: 0.0307, treasuryExempt: true },
        RI: { ordRate: 0.0475, ltcgRate: 0.0475, topRate: 0.0599, treasuryExempt: true },
        SC: { ordRate: 0.0600, ltcgRate: 0.0336, topRate: 0.0600, treasuryExempt: true },
        SD: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        TN: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        TX: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        UT: { ordRate: 0.0450, ltcgRate: 0.0450, topRate: 0.0450, treasuryExempt: true },
        VT: { ordRate: 0.0660, ltcgRate: 0.0396, topRate: 0.0875, treasuryExempt: true },
        VA: { ordRate: 0.0575, ltcgRate: 0.0575, topRate: 0.0575, treasuryExempt: true },
        WA: { ordRate: 0.0000, ltcgRate: 0.0700, topRate: 0.0700, treasuryExempt: true },
        WV: { ordRate: 0.0482, ltcgRate: 0.0482, topRate: 0.0482, treasuryExempt: true },
        WI: { ordRate: 0.0530, ltcgRate: 0.0371, topRate: 0.0765, treasuryExempt: true },
        WY: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true }
      }
    },
    '2027': {
      taxYear: 2027,
      packId: 'US-2027.v1',
      stateRateModel: 'SIMPLIFIED_FLAT_RATE',
      citations: {
        standardDeduction: 'IRS Rev. Proc. 2026-35 (2027 Inflation Adjustments, Basic & Aged 65+ Standard Deductions)',
        ordinaryBrackets: 'IRC Sec. 1(j); IRS Rev. Proc. 2026-35 (2027 Federal Income Tax Rate Tables — MFJ/Single/MFS/HOH)',
        ltcgBrackets: 'IRC Sec. 1(h) & Sec. 1411 NIIT; IRS Rev. Proc. 2026-35 (2027 Capital Gains & Qualified Dividends)',
        sec199A: 'IRC Sec. 199A(d)(3); IRS Rev. Proc. 2026-35 (2027 Qualified Business Income Thresholds)',
        retirementCaps: 'IRS Notice 2026-66 (§ 402(g) $25,500, § 415(c) $75,000, IRA $7,500/$1,100, QCD $114,000, § 414(v)(7) $155,000 Roth Catch-Up), SSA 2027 OASDI Base ($192,300), IRS Rev. Proc. 2026-24 (2027 HSA $4,500/$9,000 & HDHP Limits)',
        cliffs: 'CMS 2027 Medicare Part B/D IRMAA Notice ($224k/$112k Tier 1), HHS 2026 FPL ($15,960 + $5,680/person) for 2027 Plan Year IRC § 36B ACA 400% FPL Cliff ($86,560 2-person)',
        states: '31 U.S.C. § 3124 (US Treasury state tax exemption) & 2026-2027 Enacted State Revenue Simplified Flat/Top Marginal Schedules (50 US States + DC)'
      },
      standardDeduction: { mfj: 33200, single: 16600, mfs: 16600, hoh: 24925 },
      senior65AddOnPerPerson: { mfj: 1700, single: 2100, hoh: 2100, mfs: 1700 },
      ordinaryBrackets: {
        mfj: [
          { upTo: 25600, rate: 0.10 },
          { upTo: 104050, rate: 0.12 },
          { upTo: 218250, rate: 0.22 },
          { upTo: 416650, rate: 0.24 },
          { upTo: 529100, rate: 0.32 },
          { upTo: 793650, rate: 0.35 },
          { upTo: null, rate: 0.37 }
        ],
        single: [
          { upTo: 12800, rate: 0.10 },
          { upTo: 52025, rate: 0.12 },
          { upTo: 109125, rate: 0.22 },
          { upTo: 208325, rate: 0.24 },
          { upTo: 264550, rate: 0.32 },
          { upTo: 661375, rate: 0.35 },
          { upTo: null, rate: 0.37 }
        ],
        mfs: [
          { upTo: 12800, rate: 0.10 },
          { upTo: 52025, rate: 0.12 },
          { upTo: 109125, rate: 0.22 },
          { upTo: 208325, rate: 0.24 },
          { upTo: 264550, rate: 0.32 },
          { upTo: 396825, rate: 0.35 },
          { upTo: null, rate: 0.37 }
        ],
        hoh: [
          { upTo: 18250, rate: 0.10 },
          { upTo: 69650, rate: 0.12 },
          { upTo: 109100, rate: 0.22 },
          { upTo: 208300, rate: 0.24 },
          { upTo: 264550, rate: 0.32 },
          { upTo: 661350, rate: 0.35 },
          { upTo: null, rate: 0.37 }
        ]
      },
      ltcgBrackets: {
        mfj: [
          { upTo: 102100, rate: 0.00 },
          { upTo: 633600, rate: 0.15 },
          { upTo: null, rate: 0.20 }
        ],
        single: [
          { upTo: 51050, rate: 0.00 },
          { upTo: 563200, rate: 0.15 },
          { upTo: null, rate: 0.20 }
        ],
        mfs: [
          { upTo: 51050, rate: 0.00 },
          { upTo: 316800, rate: 0.15 },
          { upTo: null, rate: 0.20 }
        ],
        hoh: [
          { upTo: 68350, rate: 0.00 },
          { upTo: 598400, rate: 0.15 },
          { upTo: null, rate: 0.20 }
        ]
      },
      niit: { rate: 0.038, threshold: { mfj: 250000, single: 200000, mfs: 125000, hoh: 200000 } },
      sec199A: {
        sstbStart: { mfj: 416600, single: 208300, mfs: 208325, hoh: 208300 },
        sstbEnd: { mfj: 566600, single: 283300, mfs: 283325, hoh: 283300 }
      },
      retirementCaps: {
        elective402g: 25500,
        catchUp50: 8500,
        superCatchUp60To63: 11750,
        definedContribution415c: 75000,
        iraLimit: 7500,
        iraCatchUp50: 1100,
        hsaFamily: 9000,
        hsaSelf: 4500,
        hsaCatchUp55: 1000,
        qcdPerPerson: 114000,
        oasdiWageBase: 192300,
        rothCatchUpWageThreshold: 155000,
        hdhpMinDeductible: { self: 1750, family: 3500 },
        hdhpMaxOop: { self: 8700, family: 17400 }
      },
      cliffs: {
        irmaaTier1Magi: { mfj: 224000, single: 112000, hoh: 112000, mfs: 112000 },
        fpl100BaseConus: 15960,
        fpl100PerAdditionalPerson: 5680,
        aca400Fpl2PersonConus: 86560,
        charitableAgiFloorPct: 0.005,
        charitableMaxBenefitRate: 0.35,
        rothIraPhaseout: { mfj: [250000, 260000], single: [158000, 173000], hoh: [158000, 173000], mfs: [0, 10000] },
        tradIraDeductiblePhaseoutCovered: { mfj: [133000, 153000], single: [83000, 93000], hoh: [83000, 93000], mfs: [0, 10000] },
        tradIraDeductiblePhaseoutSpouseOnly: { mfj: [250000, 260000] }
      },
      states: {
        AL: { ordRate: 0.0500, ltcgRate: 0.0500, topRate: 0.0500, treasuryExempt: true },
        AK: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        AZ: { ordRate: 0.0250, ltcgRate: 0.0250, topRate: 0.0250, treasuryExempt: true },
        AR: { ordRate: 0.0390, ltcgRate: 0.0195, topRate: 0.0390, treasuryExempt: true },
        CA: { ordRate: 0.0930, ltcgRate: 0.0930, topRate: 0.1330, treasuryExempt: true },
        CO: { ordRate: 0.0440, ltcgRate: 0.0440, topRate: 0.0440, treasuryExempt: true },
        CT: { ordRate: 0.0550, ltcgRate: 0.0550, topRate: 0.0699, treasuryExempt: true },
        DE: { ordRate: 0.0660, ltcgRate: 0.0660, topRate: 0.0660, treasuryExempt: true },
        DC: { ordRate: 0.0850, ltcgRate: 0.0850, topRate: 0.1075, treasuryExempt: true },
        FL: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        GA: { ordRate: 0.0519, ltcgRate: 0.0519, topRate: 0.0519, treasuryExempt: true },
        HI: { ordRate: 0.0825, ltcgRate: 0.0725, topRate: 0.1100, treasuryExempt: true },
        ID: { ordRate: 0.0530, ltcgRate: 0.0530, topRate: 0.0530, treasuryExempt: true },
        IL: { ordRate: 0.0495, ltcgRate: 0.0495, topRate: 0.0495, treasuryExempt: true },
        IN: { ordRate: 0.0295, ltcgRate: 0.0295, topRate: 0.0295, treasuryExempt: true },
        IA: { ordRate: 0.0380, ltcgRate: 0.0380, topRate: 0.0380, treasuryExempt: true },
        KS: { ordRate: 0.0558, ltcgRate: 0.0558, topRate: 0.0558, treasuryExempt: true },
        KY: { ordRate: 0.0350, ltcgRate: 0.0350, topRate: 0.0350, treasuryExempt: true },
        LA: { ordRate: 0.0300, ltcgRate: 0.0300, topRate: 0.0300, treasuryExempt: true },
        ME: { ordRate: 0.0715, ltcgRate: 0.0715, topRate: 0.0715, treasuryExempt: true },
        MD: { ordRate: 0.0500, ltcgRate: 0.0500, topRate: 0.0575, treasuryExempt: true },
        MA: { ordRate: 0.0500, ltcgRate: 0.0500, topRate: 0.0900, treasuryExempt: true },
        MI: { ordRate: 0.0425, ltcgRate: 0.0425, topRate: 0.0425, treasuryExempt: true },
        MN: { ordRate: 0.0785, ltcgRate: 0.0785, topRate: 0.0985, treasuryExempt: true },
        MS: { ordRate: 0.0400, ltcgRate: 0.0400, topRate: 0.0400, treasuryExempt: true },
        MO: { ordRate: 0.0470, ltcgRate: 0.0470, topRate: 0.0470, treasuryExempt: true },
        MT: { ordRate: 0.0590, ltcgRate: 0.0410, topRate: 0.0590, treasuryExempt: true },
        NE: { ordRate: 0.0455, ltcgRate: 0.0455, topRate: 0.0455, treasuryExempt: true },
        NV: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        NH: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        NJ: { ordRate: 0.0637, ltcgRate: 0.0637, topRate: 0.1075, treasuryExempt: true },
        NM: { ordRate: 0.0490, ltcgRate: 0.0294, topRate: 0.0590, treasuryExempt: true },
        NY: { ordRate: 0.0685, ltcgRate: 0.0685, topRate: 0.1090, treasuryExempt: true },
        NC: { ordRate: 0.0399, ltcgRate: 0.0399, topRate: 0.0399, treasuryExempt: true },
        ND: { ordRate: 0.0195, ltcgRate: 0.0117, topRate: 0.0250, treasuryExempt: true },
        OH: { ordRate: 0.0275, ltcgRate: 0.0275, topRate: 0.0275, treasuryExempt: true },
        OK: { ordRate: 0.0475, ltcgRate: 0.0475, topRate: 0.0475, treasuryExempt: true },
        OR: { ordRate: 0.0875, ltcgRate: 0.0875, topRate: 0.0990, treasuryExempt: true },
        PA: { ordRate: 0.0307, ltcgRate: 0.0307, topRate: 0.0307, treasuryExempt: true },
        RI: { ordRate: 0.0475, ltcgRate: 0.0475, topRate: 0.0599, treasuryExempt: true },
        SC: { ordRate: 0.0600, ltcgRate: 0.0336, topRate: 0.0600, treasuryExempt: true },
        SD: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        TN: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        TX: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true },
        UT: { ordRate: 0.0450, ltcgRate: 0.0450, topRate: 0.0450, treasuryExempt: true },
        VT: { ordRate: 0.0660, ltcgRate: 0.0396, topRate: 0.0875, treasuryExempt: true },
        VA: { ordRate: 0.0575, ltcgRate: 0.0575, topRate: 0.0575, treasuryExempt: true },
        WA: { ordRate: 0.0000, ltcgRate: 0.0700, topRate: 0.0700, treasuryExempt: true },
        WV: { ordRate: 0.0482, ltcgRate: 0.0482, topRate: 0.0482, treasuryExempt: true },
        WI: { ordRate: 0.0530, ltcgRate: 0.0371, topRate: 0.0765, treasuryExempt: true },
        WY: { ordRate: 0.0000, ltcgRate: 0.0000, topRate: 0.0000, treasuryExempt: true }
      }
    }
  },

  // OSS-01 + DEC-05 + H7: Zero-PII Default Declarative Household Profile (Override via ScriptProperty LOCAL_HOUSEHOLD_JSON)
  HOUSEHOLD_CONFIG: {
    taxYear: '2026',
    filingStatus: 'mfj',
    stateOfResidence: 'TX',
    propertyRegime: 'COMMON_LAW',
    employmentRegime: 'SELF_EMPLOYED',
    valuationBasis: 'DUAL_REPORTING', // NOMINAL | TAX_EQUIVALENT | DUAL_REPORTING
    projectedOrdinaryRetirementRate: 0.240,
    liquidationDiscountFactor: 0.25,
    projectedMagi: 250000,
    projectedTaxableIncome: 210000,
    investors: [
      { id: 'PARTNER_A', name: 'Partner A', birthYearMonth: '1980-06', ageAtYearEnd: 46 },
      { id: 'PARTNER_B', name: 'Partner B', birthYearMonth: '1982-06', ageAtYearEnd: 44 }
    ]
  },

  // UX-04 (v3.9.0): Canonical Named-Range Jump Registry ("Take me there" without exposing A1 coords)
  NAMED_TARGETS: {
    STATUS_BANNER: { rangeName: 'POS_STATUS_BANNER', tabKey: 'DASHBOARD', a1: 'A3', label: 'System Status Banner' },
    DASH_PORTFOLIO_TOTAL: { rangeName: 'POS_DASH_PORTFOLIO_TOTAL', tabKey: 'DASHBOARD', a1: 'F18', label: 'Total Investable Portfolio' },
    ACCOUNTS_TABLE: { rangeName: 'POS_ACCOUNTS_TABLE', tabKey: 'ACCOUNTS_MASTER', a1: 'A4:O14', label: 'Your Accounts List' },
    HOLDINGS_TABLE: { rangeName: 'POS_HOLDINGS_TABLE', tabKey: 'HOLDINGS_LOTS', a1: 'A4:T25', label: 'Your Investments & Tax Lots' },
    INPUT_MONTHLY_SURPLUS: { rangeName: 'POS_ENGINE_DEPOSIT_AMT', tabKey: 'REBALANCE_CONTRIB_ENGINE', a1: 'B4', label: 'Monthly Deposit Input' },
    OUT_TICKETS_MONTHLY: { rangeName: 'POS_OUT_TICKETS_MONTHLY', tabKey: 'REBALANCE_CONTRIB_ENGINE', a1: 'A32:I45', label: 'Monthly Buy Order Tickets' },
    OUT_INFLOW_QUEUE: { rangeName: 'POS_OUT_INFLOW_QUEUE', tabKey: 'REBALANCE_CONTRIB_ENGINE', a1: 'A68:H83', label: 'Unified Cash & Dividend Queue' },
    OUT_TLH_SCANNER: { rangeName: 'POS_OUT_TLH_SCANNER', tabKey: 'TLH_DIVIDEND_ROUTER', a1: 'A5:K22', label: 'Tax-Loss Harvesting Scanner' },
    OUT_DIVIDEND_TICKETS: { rangeName: 'POS_OUT_DIVIDEND_TICKETS', tabKey: 'TLH_DIVIDEND_ROUTER', a1: 'A26:I38', label: 'Dividend Deployment Tickets' },
    OUT_STAGED_WAVES: { rangeName: 'POS_OUT_STAGED_WAVES', tabKey: 'STAGED_DEPLOYMENT_PLAN', a1: 'A4:N22', label: 'Staged Wave Deployment Schedule' }
  },

  // U5 (v3.9.0): Plain-English ETF Names for First-Time Trader Order Cards
  ETF_PLAIN_NAMES: {
    VTI: 'Vanguard Total US Stock Market ETF',
    ITOT: 'iShares Core S&P Total US Stock Market ETF',
    SCHB: 'Schwab US Broad Market ETF',
    SPTM: 'SPDR Portfolio S&P 1500 Composite Stock ETF',
    VXUS: 'Vanguard Total International Stock ETF',
    IXUS: 'iShares Core MSCI Total International Stock ETF',
    SPDW: 'SPDR Portfolio Developed World ex-US ETF',
    SPEM: 'SPDR Portfolio Emerging Markets ETF',
    BND: 'Vanguard Total Bond Market ETF',
    AGG: 'iShares Core US Aggregate Bond ETF',
    SCHR: 'Schwab Intermediate-Term US Treasury ETF',
    VGIT: 'Vanguard Intermediate-Term Treasury ETF',
    IEF: 'iShares 7-10 Year Treasury Bond ETF',
    SGOV: 'iShares 0-3 Month Treasury Bond ETF',
    SCHP: 'Schwab US TIPS Inflation-Protected ETF',
    VTIP: 'Vanguard Short-Term Inflation-Protected ETF',
    AVUV: 'Avantis US Small Cap Value ETF',
    DFSV: 'Dimensional US Small Cap Value ETF',
    AVLV: 'Avantis US Large Cap Value ETF',
    DFLV: 'Dimensional US Large Cap Value ETF',
    AVDV: 'Avantis International Small Cap Value ETF',
    DISV: 'Dimensional International Small Cap Value ETF',
    FNDC: 'Schwab Fundamental International Small Equity ETF',
    VEA: 'Vanguard FTSE Developed Markets ETF',
    VWO: 'Vanguard FTSE Emerging Markets ETF',
    VTV: 'Vanguard Value ETF',
    VOE: 'Vanguard Mid-Cap Value ETF',
    VBR: 'Vanguard Small-Cap Value ETF',
    SCHX: 'Schwab US Large-Cap ETF',
    SCHA: 'Schwab US Small-Cap ETF',
    SCHF: 'Schwab International Equity ETF',
    SCHE: 'Schwab Emerging Markets Equity ETF',
    SCHZ: 'Schwab US Aggregate Bond ETF',
    BNDX: 'Vanguard Total International Bond ETF',
    MUB: 'iShares National Muni Bond ETF',
    LQD: 'iShares Investment Grade Corporate Bond ETF'
  },

  // U8 (UX-08 / v3.9.0): Plain-English Investing Glossary for New DIY Investors
  PLAIN_ENGLISH_GLOSSARY: [
    { id: 'TAXABLE_ACCOUNT', term: 'Taxable Brokerage Account', category: 'Account Types & Eligibility', plainDefinition: 'A regular investment account with no contribution limit or withdrawal penalty, where dividends and realized gains are taxed each year.', whyItMatters: 'Portfolio OS keeps tax-efficient broad index ETFs (like VTI and VXUS) here and uses Specific Identification lots to minimize taxes.' },
    { id: 'ROTH_IRA', term: 'Roth IRA (Tax-Free)', category: 'Account Types & Eligibility', plainDefinition: 'An individual retirement account funded with after-tax dollars whose investments grow 100% tax-free and come out tax-free in retirement.', whyItMatters: 'High-expected-return stock funds go here first so long-term compounding stays completely shielded from taxes.' },
    { id: 'TRAD_ROLLOVER_IRA', term: 'Traditional / Rollover IRA (Tax-Deferred)', category: 'Account Types & Eligibility', plainDefinition: 'A pre-tax retirement account (often created when rolling over an old 401k) where taxes are deferred until you withdraw money.', whyItMatters: 'Bond funds fit best here so annual interest is sheltered. If a workplace 401(k) blocks deductible contributions, keep it in Rebalance-Only mode.' },
    { id: 'HSA_ACCOUNT', term: 'HSA (Health Savings Account)', category: 'Account Types & Eligibility', plainDefinition: 'A triple-tax-advantaged medical investment account available only while enrolled in a qualifying High-Deductible Health Plan (HDHP).', whyItMatters: 'If you switch to a PPO, HMO, or Medicare, Portfolio OS automatically sets HSA contributions to $0 (preventing the 6% IRS penalty) while still managing your existing balance.' },
    { id: 'REBALANCE_ONLY', term: 'Rebalance-Only Account (No New Deposits)', category: 'Account Types & Eligibility', plainDefinition: 'An existing IRA or HSA that stays invested and gets rebalanced tax-free, even when your current job or health plan prevents adding new money.', whyItMatters: 'Prevents accidental excess-contribution IRS penalties while keeping your overall stock/bond mix balanced.' },
    { id: 'ETF_FUND', term: 'ETF (Exchange-Traded Fund)', category: 'Placing Orders Safely', plainDefinition: 'A low-cost basket of hundreds or thousands of stocks or bonds (like VTI, VXUS, or BND) that trades on the stock exchange with a single ticker symbol.', whyItMatters: 'Instead of paying a robo-advisor 0.25%/yr forever, you own the exact same underlying ETFs directly for ~$0.00 advisory fee.' },
    { id: 'LIMIT_ORDER', term: 'Limit Order (Marketable Limit)', category: 'Placing Orders Safely', plainDefinition: 'A buy or sell order where you set the exact maximum price you will pay (or minimum price you will accept) per share — just a few cents above the quote so it fills normally without price-spike surprises.', whyItMatters: 'Never place a blank Market order on thinly traded ETFs; Portfolio OS calculates safe +5 to +10 bps limit prices automatically.' },
    { id: 'BID_ASK_SPREAD', term: 'Bid-Ask Spread', category: 'Placing Orders Safely', plainDefinition: 'The small penny gap between the highest price a buyer offers (bid) and the lowest price a seller asks (ask).', whyItMatters: 'Spreads are widest right when markets open (09:30 ET) and right before close. Waiting until 10:00 AM ET saves you hidden trading cost.' },
    { id: 'FRACTIONAL_SHARES', term: 'Fractional vs. Whole Shares', category: 'Placing Orders Safely', plainDefinition: 'Fidelity and Vanguard allow buying ETFs by exact dollar amount (fractional shares like 10.2845 sh), while Schwab requires whole shares (like 10 sh).', whyItMatters: 'Portfolio OS detects your brokerage automatically and rounds down to whole shares at Schwab so you never overdraw cash.' },
    { id: 'TRADING_WINDOW', term: '10:00–11:30 AM ET Trading Window', category: 'Placing Orders Safely', plainDefinition: 'Late morning Eastern Time when both US stock exchanges and major European markets are open together.', whyItMatters: 'International ETFs (VXUS, AVDV) have the tightest, fairest prices during this overlap window.' },
    { id: 'DRIP_OFF', term: 'DRIP = OFF (No Auto-Reinvest)', category: 'Placing Orders Safely', plainDefinition: 'Setting brokerage dividends to land in cash instead of automatically buying tiny fractional shares on random dates.', whyItMatters: 'Auto-reinvesting inside 30 days of a tax-loss sale triggers IRS wash sales. Landing dividends as cash lets Portfolio OS route them cleanly toward whatever is most underweight.' },
    { id: 'SPEC_ID', term: 'Specific Identification (SpecID / Tax-Sensitive)', category: 'Placing Orders Safely', plainDefinition: 'Telling your brokerage exactly which dated purchase batch (lot) to sell instead of defaulting to oldest-first (FIFO).', whyItMatters: 'Selling your highest-cost shares (or specific loss lots) can save thousands in unnecessary capital-gains taxes.' },
    { id: 'WASH_SALE', term: 'Wash-Sale Rule (61-Day Window)', category: 'Taxes & Wash-Sale Rules', plainDefinition: 'An IRS rule (IRC § 1091) that blocks claiming a tax loss if you buy the same or substantially identical ETF within 30 days before OR 30 days after the sale (61 days total).', whyItMatters: 'Portfolio OS monitors all household accounts across 61 days and temporarily steers new buys to safe harvest partners (like VXUS -> IXUS) so your tax deduction stays intact.' },
    { id: 'IRA_WASH_TRAP', term: 'Permanent IRA Wash-Sale Trap (Rev. Rul. 2008-5)', category: 'Taxes & Wash-Sale Rules', plainDefinition: 'Buying an ETF inside an IRA, Roth IRA, or HSA within 30 days of selling the same ETF at a loss in a Taxable account permanently destroys the tax deduction.', whyItMatters: 'Portfolio OS hard-blocks conflicting IRA/HSA buys for 30 days whenever a recent Taxable tax loss exists.' },
    { id: 'TLH_PARTNER', term: 'Tax-Loss Harvesting (TLH) & Harvest Partner', category: 'Taxes & Wash-Sale Rules', plainDefinition: 'Selling a temporarily down ETF to lock in a tax write-off (up to $3,000/yr against ordinary income) and immediately buying a similar ETF that tracks a different index.', whyItMatters: 'You stay 100% invested in the stock market while lowering this year\'s tax bill without waiting 30 days in cash.' },
    { id: 'COST_BASIS', term: 'Cost Basis & Unrealized Gain/Loss', category: 'Taxes & Wash-Sale Rules', plainDefinition: 'Cost basis is what you originally paid for your shares; unrealized gain/loss is the paper profit or loss before you sell.', whyItMatters: 'In Taxable accounts, Portfolio OS protects high-gain lots (such as legacy Betterment/Wealthfront holdings) and rebalances using new cash and IRAs first.' },
    { id: 'SEC_246C_DIV', term: '61-Day Qualified Dividend Rule (IRC § 246(c))', category: 'Taxes & Wash-Sale Rules', plainDefinition: 'To get the lower qualified tax rate on an ETF dividend, you must hold the shares more than 60 days around the ex-dividend date.', whyItMatters: 'Portfolio OS automatically checks whether selling a young lot before its ex-dividend date would cost more in dividend taxes than the loss harvest saves.' },
    { id: 'BACKDOOR_ROTH', term: 'Backdoor Roth & Pro-Rata Rule', category: 'Taxes & Wash-Sale Rules', plainDefinition: 'A legal two-step method for higher earners to fund a Roth IRA via a non-deductible Traditional IRA contribution and Roth conversion — unless pre-tax IRA balances trigger a pro-rata tax bill.', whyItMatters: 'Portfolio OS checks your Dec 31 Traditional/Rollover IRA balances and flags when rolling pre-tax money into a Solo 401(k)/401(k) clears the trap.' },
    { id: 'ASSET_ALLOCATION', term: 'Asset Allocation (Stocks vs. Bonds)', category: 'Portfolio Balance & Transfers', plainDefinition: 'The overall percentage mix between growth assets (stocks, e.g., 70%) and stability assets (bonds/Treasuries, e.g., 30%).', whyItMatters: 'Your stock-to-bond mix determines almost all of your long-term risk and return; Portfolio OS checks bands automatically so you never over-trade.' },
    { id: 'ASSET_LOCATION', term: 'Asset Location (Tax Placement)', category: 'Portfolio Balance & Transfers', plainDefinition: 'Putting each ETF into the tax bucket where it pays the least lifetime tax: bonds in Pre-Tax IRA/401(k), high-growth factor stocks in Roth/HSA, and low-drag global stocks in Taxable.', whyItMatters: 'Boosts after-tax wealth compared to mirroring identical 3-fund weights inside every account.' },
    { id: 'REBALANCE_BANDS', term: 'Rebalancing Bands', category: 'Portfolio Balance & Transfers', plainDefinition: 'Pre-set guardrails (for example ±5% around 70/30) that ignore harmless daily market wiggle and only ask you to trade when an asset drifts meaningfully off target.', whyItMatters: 'Saves time and prevents unnecessary taxable trades.' },
    { id: 'ACATS_TRANSFER', term: 'In-Kind ACATS Transfer', category: 'Portfolio Balance & Transfers', plainDefinition: 'Moving ETF shares directly from Betterment, Wealthfront, or another brokerage into Fidelity/Schwab/Vanguard without selling them first.', whyItMatters: 'Transfers your investments and original purchase dates at $0 tax cost so you can leave robo-advisor fees behind.' }
  ],

  // DEC-06: Parameterized Shadow Benchmark Schedule (for FEAT-05 TWR Attribution)
  SHADOW_BENCHMARK: [
    { ticker: 'ACWI', weight: 0.70, label: 'MSCI ACWI IMI Global Equity (70%)' },
    { ticker: 'SCHR', weight: 0.21, label: 'Bloomberg US Interm Treasury (21%)' },
    { ticker: 'SCHP', weight: 0.09, label: 'Bloomberg US TIPS (9%)' }
  ],

  // FEAT-07: Universal Look-Through Security Metadata (Decouples Tickers from Asset/Geo/Cap/Factor/FI Vectors)
  SECURITY_METADATA: {
    VTI: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.72, mid: 0.20, sm: 0.08 }, factors: { mkt: 1.00, smb: 0.02, hml: 0.00, rmw: 0.00 }, fi: { dur: 0, tips: 0 }, erBps: 3, secYield: 0.013, qualDivPct: 0.96, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    ITOT: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.72, mid: 0.20, sm: 0.08 }, factors: { mkt: 1.00, smb: 0.02, hml: 0.00, rmw: 0.00 }, fi: { dur: 0, tips: 0 }, erBps: 3, secYield: 0.013, qualDivPct: 0.96, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    SCHB: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.73, mid: 0.19, sm: 0.08 }, factors: { mkt: 1.00, smb: 0.02, hml: 0.00, rmw: 0.00 }, fi: { dur: 0, tips: 0 }, erBps: 3, secYield: 0.013, qualDivPct: 0.96, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    SPTM: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.78, mid: 0.16, sm: 0.06 }, factors: { mkt: 1.00, smb: 0.00, hml: 0.00, rmw: 0.02 }, fi: { dur: 0, tips: 0 }, erBps: 3, secYield: 0.013, qualDivPct: 0.96, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    FXAIX: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.85, mid: 0.15, sm: 0.00 }, factors: { mkt: 1.00, smb: -0.12, hml: 0.00, rmw: 0.03 }, fi: { dur: 0, tips: 0 }, erBps: 1.5, secYield: 0.013, qualDivPct: 0.97, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    VXUS: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 0.75, em: 0.25 }, cap: { lg: 0.68, mid: 0.22, sm: 0.10 }, factors: { mkt: 1.00, smb: 0.02, hml: 0.05, rmw: 0.00 }, fi: { dur: 0, tips: 0 }, erBps: 5, secYield: 0.030, qualDivPct: 0.72, usTreasPct: 0.00, ftcBps: 22, foreignGt50: true },
    IXUS: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 0.74, em: 0.26 }, cap: { lg: 0.69, mid: 0.21, sm: 0.10 }, factors: { mkt: 1.00, smb: 0.02, hml: 0.05, rmw: 0.00 }, fi: { dur: 0, tips: 0 }, erBps: 7, secYield: 0.029, qualDivPct: 0.72, usTreasPct: 0.00, ftcBps: 21, foreignGt50: true },
    SPDW: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 1.00, em: 0.00 }, cap: { lg: 0.72, mid: 0.20, sm: 0.08 }, factors: { mkt: 1.00, smb: 0.00, hml: 0.04, rmw: 0.01 }, fi: { dur: 0, tips: 0 }, erBps: 3, secYield: 0.030, qualDivPct: 0.78, usTreasPct: 0.00, ftcBps: 20, foreignGt50: true },
    SPEM: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 0.00, em: 1.00 }, cap: { lg: 0.65, mid: 0.25, sm: 0.10 }, factors: { mkt: 1.00, smb: 0.04, hml: 0.06, rmw: 0.00 }, fi: { dur: 0, tips: 0 }, erBps: 7, secYield: 0.026, qualDivPct: 0.55, usTreasPct: 0.00, ftcBps: 24, foreignGt50: true },
    AVLV: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.75, mid: 0.25, sm: 0.00 }, factors: { mkt: 1.02, smb: 0.05, hml: 0.32, rmw: 0.28 }, fi: { dur: 0, tips: 0 }, erBps: 15, secYield: 0.018, qualDivPct: 0.95, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    DFLV: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.74, mid: 0.26, sm: 0.00 }, factors: { mkt: 1.02, smb: 0.06, hml: 0.35, rmw: 0.26 }, fi: { dur: 0, tips: 0 }, erBps: 22, secYield: 0.019, qualDivPct: 0.95, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    AVUV: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.00, mid: 0.15, sm: 0.85 }, factors: { mkt: 1.08, smb: 0.78, hml: 0.52, rmw: 0.35 }, fi: { dur: 0, tips: 0 }, erBps: 25, secYield: 0.016, qualDivPct: 0.92, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    DFSV: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.00, mid: 0.16, sm: 0.84 }, factors: { mkt: 1.07, smb: 0.76, hml: 0.50, rmw: 0.32 }, fi: { dur: 0, tips: 0 }, erBps: 31, secYield: 0.016, qualDivPct: 0.92, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    AVDV: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 1.00, em: 0.00 }, cap: { lg: 0.00, mid: 0.18, sm: 0.82 }, factors: { mkt: 1.04, smb: 0.72, hml: 0.48, rmw: 0.32 }, fi: { dur: 0, tips: 0 }, erBps: 36, secYield: 0.034, qualDivPct: 0.75, usTreasPct: 0.00, ftcBps: 25, foreignGt50: true },
    DISV: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 1.00, em: 0.00 }, cap: { lg: 0.00, mid: 0.20, sm: 0.80 }, factors: { mkt: 1.04, smb: 0.70, hml: 0.46, rmw: 0.30 }, fi: { dur: 0, tips: 0 }, erBps: 42, secYield: 0.032, qualDivPct: 0.75, usTreasPct: 0.00, ftcBps: 24, foreignGt50: true },
    FNDC: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 1.00, em: 0.00 }, cap: { lg: 0.00, mid: 0.25, sm: 0.75 }, factors: { mkt: 1.02, smb: 0.65, hml: 0.40, rmw: 0.22 }, fi: { dur: 0, tips: 0 }, erBps: 39, secYield: 0.033, qualDivPct: 0.74, usTreasPct: 0.00, ftcBps: 23, foreignGt50: true },
    SCHR: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 5.20, tips: 0.0 }, erBps: 3, secYield: 0.041, qualDivPct: 0.00, usTreasPct: 1.00, ftcBps: 0, foreignGt50: false },
    IEF: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 7.10, tips: 0.0 }, erBps: 15, secYield: 0.041, qualDivPct: 0.00, usTreasPct: 1.00, ftcBps: 0, foreignGt50: false },
    SGOV: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 0.12, tips: 0.0 }, erBps: 9, secYield: 0.045, qualDivPct: 0.00, usTreasPct: 1.00, ftcBps: 0, foreignGt50: false },
    SCHP: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 6.80, tips: 1.0 }, erBps: 3, secYield: 0.038, qualDivPct: 0.00, usTreasPct: 1.00, ftcBps: 0, foreignGt50: false },
    BND: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 6.00, tips: 0.0 }, erBps: 3, secYield: 0.045, qualDivPct: 0.00, usTreasPct: 0.48, ftcBps: 0, foreignGt50: false },
    AGG: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 6.00, tips: 0.0 }, erBps: 3, secYield: 0.045, qualDivPct: 0.00, usTreasPct: 0.45, ftcBps: 0, foreignGt50: false },
    VNQ: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.45, mid: 0.40, sm: 0.15 }, factors: { mkt: 1.00, smb: 0.15, hml: 0.25, rmw: 0.10 }, fi: { dur: 0, tips: 0 }, erBps: 13, secYield: 0.039, qualDivPct: 0.05, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    AOA: { assetClass: { eq: 0.80, fi: 0.20, cash: 0 }, geo: { us: 0.62, dev: 0.28, em: 0.10 }, cap: { lg: 0.72, mid: 0.20, sm: 0.08 }, factors: { mkt: 1.00, smb: 0.01, hml: 0.01, rmw: 0.00 }, fi: { dur: 6.10, tips: 0.0 }, erBps: 15, secYield: 0.021, qualDivPct: 0.65, usTreasPct: 0.35, ftcBps: 0, foreignGt50: false },
    VEA: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 1.00, em: 0.00 }, cap: { lg: 0.72, mid: 0.20, sm: 0.08 }, factors: { mkt: 1.00, smb: 0.01, hml: 0.04, rmw: 0.01 }, fi: { dur: 0, tips: 0 }, erBps: 6, secYield: 0.030, qualDivPct: 0.78, usTreasPct: 0.00, ftcBps: 21, foreignGt50: true },
    VWO: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 0.00, em: 1.00 }, cap: { lg: 0.65, mid: 0.25, sm: 0.10 }, factors: { mkt: 1.00, smb: 0.04, hml: 0.06, rmw: 0.00 }, fi: { dur: 0, tips: 0 }, erBps: 8, secYield: 0.027, qualDivPct: 0.56, usTreasPct: 0.00, ftcBps: 24, foreignGt50: true },
    VTV: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.85, mid: 0.15, sm: 0.00 }, factors: { mkt: 0.98, smb: -0.05, hml: 0.28, rmw: 0.12 }, fi: { dur: 0, tips: 0 }, erBps: 4, secYield: 0.022, qualDivPct: 0.96, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    VOE: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.15, mid: 0.75, sm: 0.10 }, factors: { mkt: 1.02, smb: 0.28, hml: 0.34, rmw: 0.14 }, fi: { dur: 0, tips: 0 }, erBps: 7, secYield: 0.020, qualDivPct: 0.94, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    VBR: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.00, mid: 0.20, sm: 0.80 }, factors: { mkt: 1.06, smb: 0.70, hml: 0.42, rmw: 0.16 }, fi: { dur: 0, tips: 0 }, erBps: 7, secYield: 0.020, qualDivPct: 0.90, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    SCHX: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.86, mid: 0.14, sm: 0.00 }, factors: { mkt: 1.00, smb: -0.08, hml: 0.00, rmw: 0.02 }, fi: { dur: 0, tips: 0 }, erBps: 3, secYield: 0.013, qualDivPct: 0.96, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    SCHA: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0.00, mid: 0.22, sm: 0.78 }, factors: { mkt: 1.08, smb: 0.72, hml: 0.12, rmw: 0.04 }, fi: { dur: 0, tips: 0 }, erBps: 4, secYield: 0.014, qualDivPct: 0.90, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    SCHF: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 1.00, em: 0.00 }, cap: { lg: 0.74, mid: 0.20, sm: 0.06 }, factors: { mkt: 1.00, smb: 0.00, hml: 0.04, rmw: 0.01 }, fi: { dur: 0, tips: 0 }, erBps: 6, secYield: 0.030, qualDivPct: 0.78, usTreasPct: 0.00, ftcBps: 20, foreignGt50: true },
    SCHE: { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 0.00, dev: 0.00, em: 1.00 }, cap: { lg: 0.68, mid: 0.24, sm: 0.08 }, factors: { mkt: 1.00, smb: 0.03, hml: 0.05, rmw: 0.00 }, fi: { dur: 0, tips: 0 }, erBps: 11, secYield: 0.026, qualDivPct: 0.55, usTreasPct: 0.00, ftcBps: 22, foreignGt50: true },
    SCHZ: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 6.00, tips: 0.0 }, erBps: 3, secYield: 0.044, qualDivPct: 0.00, usTreasPct: 0.45, ftcBps: 0, foreignGt50: false },
    BNDX: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 0.00, dev: 0.85, em: 0.15 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 6.50, tips: 0.0 }, erBps: 7, secYield: 0.033, qualDivPct: 0.00, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    VTIP: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 2.50, tips: 1.0 }, erBps: 4, secYield: 0.036, qualDivPct: 0.00, usTreasPct: 1.00, ftcBps: 0, foreignGt50: false },
    MUB: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 6.20, tips: 0.0 }, erBps: 5, secYield: 0.031, qualDivPct: 0.00, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false },
    LQD: { assetClass: { eq: 0, fi: 1, cash: 0 }, geo: { us: 1.00, dev: 0.00, em: 0.00 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 8.20, tips: 0.0 }, erBps: 14, secYield: 0.052, qualDivPct: 0.00, usTreasPct: 0.00, ftcBps: 0, foreignGt50: false }
  },

  // DEC-03: Declarative Custodian Execution & SpecID Timing Profiles
  CUSTODIAN_PROFILES: {
    Schwab: {
      custodianId: 'SCHWAB',
      supportsFractionalEtf: false,
      specIdTiming: 'PRE_TRADE_TICKET',
      specIdWorkflowNote: 'Select Special Tax Lot / Specified Lots ON TRADE TICKET before submitting order'
    },
    Fidelity: {
      custodianId: 'FIDELITY',
      supportsFractionalEtf: true,
      specIdTiming: 'POST_TRADE_BEFORE_T1_SETTLEMENT',
      specIdWorkflowNote: 'Select Specify Shares on ticket OR reassign lots under Tax Info (YTD) before T+1 settlement'
    },
    Vanguard: {
      custodianId: 'VANGUARD',
      supportsFractionalEtf: true,
      specIdTiming: 'PRE_TRADE_TICKET',
      specIdWorkflowNote: 'Select Specific Identification cost basis method on trade ticket prior to execution'
    },
    IBKR: {
      custodianId: 'IBKR',
      supportsFractionalEtf: true,
      specIdTiming: 'POST_TRADE_BEFORE_T1_SETTLEMENT',
      specIdWorkflowNote: 'Launch Tax Optimizer before T+1 settlement cutoff to bind Specific Lot match'
    },
    Chase: {
      custodianId: 'CHASE',
      supportsFractionalEtf: false,
      specIdTiming: 'PRE_TRADE_TICKET',
      specIdWorkflowNote: 'Cash reserve depository account'
    }
  },

  // FEAT-08: Formal Index-Equivalence-Class Graph (IRC § 1091 Substantially Identical Families)
  INDEX_EQUIVALENCE_CLASSES: {
    VTI: 'CRSP_OR_SP_TMI_TWIN',
    ITOT: 'CRSP_OR_SP_TMI_TWIN',
    VTSAX: 'CRSP_OR_SP_TMI_TWIN',
    VITAX: 'CRSP_OR_SP_TMI_TWIN',
    VSTSX: 'CRSP_OR_SP_TMI_TWIN',
    FSKAX: 'CRSP_OR_SP_TMI_TWIN',
    FZROX: 'CRSP_OR_SP_TMI_TWIN',
    SWTSX: 'DJ_US_BROAD',
    SCHB: 'DJ_US_BROAD',
    SPTM: 'SP_1500_COMPOSITE',
    FXAIX: 'SP_500_LARGE',
    VFIAX: 'SP_500_LARGE',
    SWPPX: 'SP_500_LARGE',
    VOO: 'SP_500_LARGE',
    IVV: 'SP_500_LARGE',
    VXUS: 'FTSE_GLOBAL_EX_US_FAMILY',
    VEU: 'FTSE_GLOBAL_EX_US_FAMILY',
    VTIAX: 'FTSE_GLOBAL_EX_US_FAMILY',
    FTIHX: 'FTSE_GLOBAL_EX_US_FAMILY',
    FZILX: 'FTSE_GLOBAL_EX_US_FAMILY',
    SWISX: 'FTSE_GLOBAL_EX_US_FAMILY',
    SCHF: 'FTSE_GLOBAL_EX_US_FAMILY',
    IXUS: 'MSCI_ACWI_EX_US_FAMILY',
    ACWX: 'MSCI_ACWI_EX_US_FAMILY',
    CWI: 'MSCI_ACWI_EX_US_FAMILY',
    SPDW: 'SP_WORLD_EX_US_DEV',
    SPEM: 'SP_EMERGING_BMI',
    AVLV: 'US_LCV_AVANTIS_DFA_TWIN',
    DFLV: 'US_LCV_AVANTIS_DFA_TWIN',
    AVUV: 'US_SCV_AVANTIS_DFA_TWIN',
    DFSV: 'US_SCV_AVANTIS_DFA_TWIN',
    AVDV: 'AVANTIS_INTL_SCV',
    AVDS: 'AVANTIS_INTL_SCV',
    DISV: 'DFA_INTL_SCV',
    FNDC: 'RAFI_FUNDAMENTAL_INTL_SC',
    SCHR: 'US_TREAS_3_10_INTERM',
    VGIT: 'US_TREAS_3_10_INTERM',
    IEF: 'ICE_US_TREAS_7_10',
    SGOV: 'ICE_US_TREAS_0_3M',
    SCHP: 'BBG_US_TIPS_SERIES_L',
    SCHI: 'BBG_US_CORP_1_10',
    BND: 'BBG_US_AGG_BOND',
    AGG: 'BBG_US_AGG_BOND',
    VEA: 'FTSE_DEV_ALL_CAP_EX_US',
    VWO: 'FTSE_EM_ALL_CAP',
    VTV: 'CRSP_US_LARGE_VALUE',
    VOE: 'CRSP_US_MID_VALUE',
    VBR: 'CRSP_US_SMALL_VALUE',
    SCHX: 'DJ_US_LARGE_CAP',
    SCHA: 'DJ_US_SMALL_CAP',
    SCHE: 'FTSE_EM_ALL_CAP',
    SCHZ: 'BBG_US_AGG_BOND',
    BNDX: 'BBG_GLOBAL_AGG_EX_USD',
    VTIP: 'BBG_US_TIPS_0_5Y',
    MUB: 'ICE_AMT_FREE_US_MUNI',
    LQD: 'IBOXX_USD_LIQUID_IG_CORP'
  },

  // FEAT-26: Broad Robo-Exit Wash-Sale & Index Overlap Families (protects Betterment/Wealthfront switchers across overlapping ETFs)
  ROBO_WASH_EQUIVALENCE_FAMILIES: {
    VEA: 'INTL_DEV_BROAD_EX_US',
    SCHF: 'INTL_DEV_BROAD_EX_US',
    IEFA: 'INTL_DEV_BROAD_EX_US',
    EFA: 'INTL_DEV_BROAD_EX_US',
    SPDW: 'INTL_DEV_BROAD_EX_US',
    VXUS: 'INTL_ALL_CAP_EX_US',
    IXUS: 'INTL_ALL_CAP_EX_US',
    VWO: 'INTL_EM_BROAD',
    SCHE: 'INTL_EM_BROAD',
    IEMG: 'INTL_EM_BROAD',
    SPEM: 'INTL_EM_BROAD',
    VTI: 'US_BROAD_MARKET',
    ITOT: 'US_BROAD_MARKET',
    SCHB: 'US_BROAD_MARKET',
    VOO: 'US_LARGE_CORE',
    IVV: 'US_LARGE_CORE',
    SCHX: 'US_LARGE_CORE',
    VTV: 'US_LARGE_VALUE_ROBO',
    SPYV: 'US_LARGE_VALUE_ROBO',
    SCHV: 'US_LARGE_VALUE_ROBO',
    VOE: 'US_MID_VALUE_ROBO',
    IWS: 'US_MID_VALUE_ROBO',
    VBR: 'US_SMALL_VALUE_ROBO',
    IWN: 'US_SMALL_VALUE_ROBO',
    SCHA: 'US_SMALL_CAP_ROBO',
    BND: 'US_AGG_BOND',
    AGG: 'US_AGG_BOND',
    SCHZ: 'US_AGG_BOND',
    MUB: 'US_NATL_MUNI',
    TFI: 'US_NATL_MUNI',
    VTEB: 'US_NATL_MUNI',
    LQD: 'US_IG_CORP',
    SCHP: 'US_TIPS_ROBO',
    VTIP: 'US_TIPS_ROBO'
  },

  // FEAT-10 & FEAT-09: Per-Ticker Microstructure Execution Collars & Dividend Qualification Profiles
  MICROSTRUCTURE_PROFILES: {
    VTI: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid 09:30-09:45 & 15:45-16:00 ET)', secYield: 0.013, qualDivPct: 0.96 },
    ITOT: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid 09:30-09:45 & 15:45-16:00 ET)', secYield: 0.013, qualDivPct: 0.96 },
    SCHB: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid 09:30-09:45 & 15:45-16:00 ET)', secYield: 0.013, qualDivPct: 0.96 },
    SPTM: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid 09:30-09:45 & 15:45-16:00 ET)', secYield: 0.013, qualDivPct: 0.96 },
    VXUS: { collarBps: 8, maxSpreadBps: 10, window: '10:00-11:30 ET (London/EU Overlap; Avoid Open/Close)', secYield: 0.030, qualDivPct: 0.72 },
    IXUS: { collarBps: 8, maxSpreadBps: 10, window: '10:00-11:30 ET (London/EU Overlap; Avoid Open/Close)', secYield: 0.029, qualDivPct: 0.72 },
    SPDW: { collarBps: 8, maxSpreadBps: 10, window: '10:00-11:30 ET (London/EU Overlap; Avoid Open/Close)', secYield: 0.030, qualDivPct: 0.78 },
    SPEM: { collarBps: 8, maxSpreadBps: 10, window: '10:00-11:30 ET (Intl Liquidity Window; Avoid Open/Close)', secYield: 0.026, qualDivPct: 0.55 },
    AVLV: { collarBps: 10, maxSpreadBps: 10, window: '10:00-15:30 ET (Mktble Limit Required; Avoid Open/Close)', secYield: 0.018, qualDivPct: 0.95 },
    DFLV: { collarBps: 10, maxSpreadBps: 10, window: '10:00-15:30 ET (Mktble Limit Required; Avoid Open/Close)', secYield: 0.019, qualDivPct: 0.95 },
    AVUV: { collarBps: 10, maxSpreadBps: 10, window: '10:00-15:30 ET (Mktble Limit Required; Avoid Open/Close)', secYield: 0.016, qualDivPct: 0.92 },
    DFSV: { collarBps: 10, maxSpreadBps: 10, window: '10:00-15:30 ET (Mktble Limit Required; Avoid Open/Close)', secYield: 0.016, qualDivPct: 0.92 },
    AVDV: { collarBps: 10, maxSpreadBps: 10, window: '10:00-11:30 ET (London/EU Overlap; Mktble Limit <= +10bps)', secYield: 0.034, qualDivPct: 0.75 },
    DISV: { collarBps: 10, maxSpreadBps: 10, window: '10:00-11:30 ET (London/EU Overlap; Mktble Limit <= +10bps)', secYield: 0.032, qualDivPct: 0.75 },
    FNDC: { collarBps: 10, maxSpreadBps: 10, window: '10:00-11:30 ET (London/EU Overlap; Mktble Limit <= +10bps)', secYield: 0.033, qualDivPct: 0.74 },
    SCHR: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Treasury Macro Releases & Open/Close)', secYield: 0.041, qualDivPct: 0.00 },
    IEF: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.041, qualDivPct: 0.00 },
    SGOV: { collarBps: 3, maxSpreadBps: 10, window: '10:00-15:30 ET (Tight T-Bill Limit Order)', secYield: 0.045, qualDivPct: 0.00 },
    SCHP: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.038, qualDivPct: 0.00 },
    BND: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.045, qualDivPct: 0.00 },
    AGG: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.045, qualDivPct: 0.00 },
    VEA: { collarBps: 8, maxSpreadBps: 10, window: '10:00-11:30 ET (London/EU Overlap; Avoid Open/Close)', secYield: 0.030, qualDivPct: 0.78 },
    VWO: { collarBps: 8, maxSpreadBps: 10, window: '10:00-11:30 ET (Intl Liquidity Window; Avoid Open/Close)', secYield: 0.027, qualDivPct: 0.56 },
    VTV: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.022, qualDivPct: 0.96 },
    VOE: { collarBps: 8, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.020, qualDivPct: 0.94 },
    VBR: { collarBps: 8, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.020, qualDivPct: 0.90 },
    SCHX: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.013, qualDivPct: 0.96 },
    SCHA: { collarBps: 8, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.014, qualDivPct: 0.90 },
    SCHF: { collarBps: 8, maxSpreadBps: 10, window: '10:00-11:30 ET (London/EU Overlap; Avoid Open/Close)', secYield: 0.030, qualDivPct: 0.78 },
    SCHE: { collarBps: 8, maxSpreadBps: 10, window: '10:00-11:30 ET (Intl Liquidity Window; Avoid Open/Close)', secYield: 0.026, qualDivPct: 0.55 },
    SCHZ: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.044, qualDivPct: 0.00 },
    BNDX: { collarBps: 8, maxSpreadBps: 10, window: '10:00-11:30 ET (London/EU Overlap; Avoid Open/Close)', secYield: 0.033, qualDivPct: 0.00 },
    VTIP: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.036, qualDivPct: 0.00 },
    MUB: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.031, qualDivPct: 0.00 },
    LQD: { collarBps: 5, maxSpreadBps: 10, window: '10:00-15:30 ET (Avoid Open/Close)', secYield: 0.052, qualDivPct: 0.00 }
  },

  // ENH-H6-04: Typical ETF Ex-Dividend & Payable Schedules (ESTIMATED_UPCOMING only)
  ETF_DISTRIBUTION_CALENDAR: {
    QUARTERLY_EQUITY: {
      frequency: 4,
      schedule: [
        { exMmDd: '03-20', payMmDd: '03-25' },
        { exMmDd: '06-20', payMmDd: '06-25' },
        { exMmDd: '09-20', payMmDd: '09-25' },
        { exMmDd: '12-19', payMmDd: '12-24' }
      ]
    },
    MONTHLY_FIXED_INCOME: {
      frequency: 12,
      exDay: 1,
      payDay: 6
    }
  }
};

/**
 * Returns true if ticker belongs to the closed IPS v1.4.8 Core Policy, Harvest Partner, or Twin universe.
 * Any non-cash Taxable ticker outside this allowlist is automatically treated as Excluded_Satellite.
 */
function isCorePolicyTicker(ticker) {
  if (!ticker) return false;
  const t = ticker.toString().trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(CONFIG.IDENTITY_GROUPS, t) || t === 'SGOV';
}

/**
 * Resolves any primary, partner, or twin ETF ticker to its canonical Assigned_Slot_ID
 */
function resolveSlotIdForTicker(ticker) {
  if (!ticker) return 'UNMAPPED_SLOT';
  const t = ticker.toString().trim().toUpperCase();
  if (t === 'CASH_EMERG') return 'EXCLUDED_CASH';
  if (t === 'SATELLITE_SLEEVE') return 'EXCLUDED_SATELLITE';
  if (t.startsWith('CASH_')) return t;

  const tickerMap = {
    'VTI': 'EQ_US_CORE', 'ITOT': 'EQ_US_CORE', 'SCHB': 'EQ_US_CORE', 'SPTM': 'EQ_US_CORE',
    'VXUS': 'EQ_INTL_CORE', 'IXUS': 'EQ_INTL_CORE', 'SPDW': 'EQ_INTL_CORE', 'SPEM': 'EQ_INTL_CORE',
    'AVLV': 'EQ_US_LCV', 'DFLV': 'EQ_US_LCV',
    'AVUV': 'EQ_US_SCV', 'DFSV': 'EQ_US_SCV',
    'AVDV': 'EQ_INTL_SCV', 'DISV': 'EQ_INTL_SCV', 'FNDC': 'EQ_INTL_SCV', 'AVDS': 'EQ_INTL_SCV',
    'SCHR': 'FI_TREAS', 'VGIT': 'FI_TREAS', 'IEF': 'FI_TREAS', 'SGOV': 'FI_TREAS', 'BND': 'FI_TREAS', 'AGG': 'FI_TREAS',
    'SCHP': 'FI_TIPS'
  };
  return tickerMap[t] || 'NON_PLAN_LEGACY';
}

/**
 * L3: Universal Tax Bucket Normalizer (Explicit mapping; rejects "Non-Taxable"->Taxable false match & throws on unknown strings).
 * Standardizes to: 'Taxable', 'Tax-Deferred', 'Tax-Free', 'Emergency_Reserve', 'Excluded_Hobby', or 'Excluded_Satellite'
 */
function normalizeTaxBucket(bucket) {
  if (bucket === null || bucket === undefined || bucket === '') return '';
  const b = bucket.toString().trim().toLowerCase();
  if (!b) return '';
  if (b.includes('satellite')) return 'Excluded_Satellite';
  if (b.includes('hobby')) return 'Excluded_Hobby';
  if (b.includes('emerg') || b.includes('reserve') || b === 'cash' || b === 'savings') return 'Emergency_Reserve';
  // Check Roth / HSA / Tax-Free BEFORE generic IRA / 401k keywords so "Roth IRA" & "Solo Roth 401k" map to Tax-Free
  if (b.includes('roth') || b.includes('hsa') || b === 'tax-free' || b === 'tax_free' || b === 'tax free') return 'Tax-Free';
  // Check Non-Taxable & all Pre-Tax Retirement wrappers BEFORE 'taxable'
  if (
    b.includes('non-taxable') || b.includes('nontaxable') || b.includes('non taxable') ||
    b.includes('defer') || b.includes('trad') || b.includes('pre-tax') || b.includes('pretax') ||
    b.includes('rollover') || b.includes('inherited') || b.includes('beneficiary') ||
    /\b(sep|simple|ira|401k|401\(k\)|403b|403\(b\)|457)\b/.test(b)
  ) {
    return 'Tax-Deferred';
  }
  if (b === 'taxable' || b.includes('taxable') || b.includes('brokerage')) return 'Taxable';
  throw new Error(`Unrecognized taxBucket "${bucket}". Expected Taxable, Tax-Deferred, Tax-Free, Emergency_Reserve, Excluded_Hobby, or Excluded_Satellite.`);
}
CONFIG.normalizeBucket = normalizeTaxBucket;

/**
 * UX-ITER-04: Returns true only when a transaction row belongs to a Taxable account.
 * IRA, Roth IRA, 401(k), and HSA sales are tax-exempt and never trigger 1099-B gain/loss
 * reconciliation or 30-day § 1091 wash-sale shields.
 */
function isTaxableSaleRow(txn, accounts) {
  if (!txn) return false;
  const rawBucket = String(txn.taxBucket !== undefined && txn.taxBucket !== null ? txn.taxBucket : '').trim();
  if (rawBucket) {
    try { return normalizeTaxBucket(rawBucket) === 'Taxable'; } catch (e) { return false; }
  }
  const acctId = String(txn.accountId || '').trim();
  if (acctId) {
    if (Array.isArray(accounts) && accounts.length > 0) {
      const found = accounts.find(a => a && String(a.accountId || '').trim().toUpperCase() === acctId.toUpperCase());
      if (found && found.taxBucket) {
        try { return normalizeTaxBucket(found.taxBucket) === 'Taxable'; } catch (e) { return false; }
      }
    }
    if (/\b(ROTH|TIRA|RIRA|IRA|401K|HSA|EMERG)\b/i.test(acctId) || /(^|[-_])(ROTH|TIRA|RIRA|IRA|401K|HSA|EMERG)([-_]|$)/i.test(acctId)) {
      return false;
    }
  }
  return true;
}

/**
 * Digit-free deterministic UI handle for transaction rows so HTML callbacks never embed raw txnId digits.
 */
function encodeSafeSaleKey(txnId) {
  const hex = computeAuditSha256({ saleKey: String(txnId || '') }).slice(0, 16).toLowerCase();
  let alpha = 'SK_';
  for (let i = 0; i < hex.length; i++) {
    const n = parseInt(hex[i], 16);
    alpha += String.fromCharCode(65 + (isNaN(n) ? 0 : n));
  }
  return alpha;
}

// M6: Per-Partner Prospectus & Index-Independence Verification Registry
// IPS Sec 9: Secondary / unverified partners default to false until prospectus & index independence
// are explicitly verified via PARTNER_VERIFIED_<TICKER> on 01_Policy_Config + logged in Tab 08.
CONFIG.PARTNER_VERIFICATION = {
  SCHB: true,
  SPTM: false,
  IXUS: true,
  'SPDW+SPEM': false,
  SPDW: false,
  SPEM: false,
  DISV: false,
  FNDC: false
};

function isPartnerVerified(partnerTicker, policyParams, explicitVerifyMap) {
  const p = String(partnerTicker || '').trim().toUpperCase();
  if (!p || p === 'N/A' || p === 'TBD' || p === 'LOCKED') return false;
  if (explicitVerifyMap && Object.prototype.hasOwnProperty.call(explicitVerifyMap, p)) {
    return Boolean(explicitVerifyMap[p]);
  }
  const paramKey = 'PARTNER_VERIFIED_' + p.replace(/[^A-Z0-9]/g, '_');
  if (policyParams && Object.prototype.hasOwnProperty.call(policyParams, paramKey)) {
    return Boolean(policyParams[paramKey]);
  }
  return Boolean(CONFIG.PARTNER_VERIFICATION && CONFIG.PARTNER_VERIFICATION[p]);
}

function hasVerifiedPartnerForSlot(slotId, policyParams, explicitVerifyMap) {
  const slot = (CONFIG.STRATEGY_MATRIX || []).find(s => s.slotId === slotId);
  if (!slot) return false;
  const cands = []
    .concat(slot.partnersRing || [])
    .concat([slot.primaryPartner, slot.secondaryPartner])
    .filter(x => x && x !== 'N/A' && x !== 'TBD');
  return cands.some(c => isPartnerVerified(c, policyParams, explicitVerifyMap));
}

// ============================================================================
// WAVE 1 (v1.9.0): OSS-01, OSS-04, FEAT-08 & FEAT-10 PURE SHARED PRIMITIVES
// ============================================================================

function toCents(dollars) {
  return Math.round((parseFloat(dollars) || 0) * 100);
}

function fromCents(cents) {
  return Math.round(cents || 0) / 100;
}

function toMicroShares(shares) {
  return Math.round((parseFloat(shares) || 0) * 1000000);
}

function fromMicroShares(micro) {
  return Math.round(micro || 0) / 1000000;
}

function getMenuLabel(menuKey, fallback) {
  return (CONFIG.MENU_IDS && CONFIG.MENU_IDS[menuKey]) || fallback || String(menuKey || '');
}

function _normalizeTaxPackBracketCaps(pack) {
  if (!pack || typeof pack !== 'object') return pack;
  const clone = JSON.parse(JSON.stringify(pack));
  const fixScheduleMap = (schedMap) => {
    if (!schedMap || typeof schedMap !== 'object') return;
    for (const k of Object.keys(schedMap)) {
      if (Array.isArray(schedMap[k])) {
        schedMap[k] = schedMap[k].map(b => Object.assign({}, b, {
          upTo: (b.upTo === null || b.upTo === undefined) ? Infinity : b.upTo
        }));
      }
    }
  };
  fixScheduleMap(clone.ordinaryBrackets);
  fixScheduleMap(clone.ltcgBrackets);
  return clone;
}

/**
 * OSS-05 (V36-04 / V36-09): Canonical Statutory Tax Pack Resolver & Year-Rollover Guard.
 * Fail-closed (`TAX_PACK_MISSING_FOR_YEAR`) when taxYear > latest loaded pack unless TAX_PACK_CARRY_FORWARD = TRUE.
 */
function resolveStatutoryTaxPack(taxYear, options) {
  const opts = options || {};
  if (opts.taxPackOverride && typeof opts.taxPackOverride === 'object') {
    const ovYr = String(opts.taxPackOverride.taxYear || taxYear || '2026');
    return {
      status: 'OK',
      paused: false,
      carryForward: false,
      requestedYear: String(taxYear || ovYr),
      resolvedYear: ovYr,
      pack: _normalizeTaxPackBracketCaps(opts.taxPackOverride),
      bannerWarning: ''
    };
  }

  const yrStr = String(taxYear || (CONFIG.HOUSEHOLD_CONFIG && CONFIG.HOUSEHOLD_CONFIG.taxYear) || '2026').trim();
  const exact = CONFIG.STATUTORY_TAX_PACKS && CONFIG.STATUTORY_TAX_PACKS[yrStr];
  if (exact) {
    return {
      status: 'OK',
      paused: false,
      carryForward: false,
      requestedYear: yrStr,
      resolvedYear: yrStr,
      pack: _normalizeTaxPackBracketCaps(exact),
      bannerWarning: ''
    };
  }

  const pol = (opts.policyParams || opts.ss)
    ? loadPolicyParams(opts.ss, opts.policyParams)
    : {};
  const allowCarry = opts.carryForward !== undefined
    ? Boolean(opts.carryForward)
    : Boolean(getPolicyParam(pol, 'TAX_PACK_CARRY_FORWARD', false));
  const inflRaw = opts.inflationFactor !== undefined
    ? parseFloat(opts.inflationFactor)
    : parseFloat(getPolicyParam(pol, 'TAX_PACK_INFLATION_FACTOR', 1.027));
  const infl = (isFinite(inflRaw) && inflRaw > 0.8 && inflRaw < 1.25) ? inflRaw : 1.027;

  const availYears = Object.keys(CONFIG.STATUTORY_TAX_PACKS || {}).sort();
  const baseYear = availYears[availYears.length - 1] || '2026';
  const basePack = CONFIG.STATUTORY_TAX_PACKS[baseYear];

  if (!allowCarry) {
    return {
      status: 'TAX_PACK_MISSING_FOR_YEAR',
      paused: true,
      carryForward: false,
      requestedYear: yrStr,
      resolvedYear: baseYear,
      pack: _normalizeTaxPackBracketCaps(basePack),
      bannerWarning: `CRITICAL: TAX_PACK_MISSING_FOR_YEAR (${yrStr}) — year-sensitive tax/cliff planners paused until taxpacks/${yrStr}.json is loaded or TAX_PACK_CARRY_FORWARD = TRUE on 01_Policy_Config.`
    };
  }

  const deltaYrs = Math.max(1, (parseInt(yrStr, 10) || (parseInt(baseYear, 10) + 1)) - (parseInt(baseYear, 10) || 2026));
  const mult = Math.pow(infl, deltaYrs);
  const roundTo = (v, step) => (v === null || v === undefined || v === Infinity) ? Infinity : Math.round((v * mult) / step) * step;
  const indexed = _normalizeTaxPackBracketCaps(basePack);
  indexed.taxYear = parseInt(yrStr, 10) || indexed.taxYear;
  indexed.packId = `US-${yrStr}.CARRY_FORWARD_FROM_${baseYear}`;
  for (const st of Object.keys(indexed.standardDeduction || {})) {
    indexed.standardDeduction[st] = roundTo(indexed.standardDeduction[st], 50);
  }
  for (const st of Object.keys(indexed.senior65AddOnPerPerson || {})) {
    indexed.senior65AddOnPerPerson[st] = roundTo(indexed.senior65AddOnPerPerson[st], 50);
  }
  for (const st of Object.keys(indexed.ordinaryBrackets || {})) {
    indexed.ordinaryBrackets[st] = indexed.ordinaryBrackets[st].map(b => ({
      upTo: b.upTo === Infinity ? Infinity : roundTo(b.upTo, 25),
      rate: b.rate
    }));
  }
  for (const st of Object.keys(indexed.ltcgBrackets || {})) {
    indexed.ltcgBrackets[st] = indexed.ltcgBrackets[st].map(b => ({
      upTo: b.upTo === Infinity ? Infinity : roundTo(b.upTo, 50),
      rate: b.rate
    }));
  }
  if (indexed.sec199A) {
    for (const st of Object.keys(indexed.sec199A.sstbStart || {})) {
      indexed.sec199A.sstbStart[st] = roundTo(indexed.sec199A.sstbStart[st], 50);
    }
    for (const st of Object.keys(indexed.sec199A.sstbEnd || {})) {
      indexed.sec199A.sstbEnd[st] = roundTo(indexed.sec199A.sstbEnd[st], 50);
    }
  }
  if (indexed.cliffs) {
    for (const st of Object.keys(indexed.cliffs.irmaaTier1Magi || {})) {
      indexed.cliffs.irmaaTier1Magi[st] = roundTo(indexed.cliffs.irmaaTier1Magi[st], 1000);
    }
    if (indexed.cliffs.fpl100BaseConus) indexed.cliffs.fpl100BaseConus = roundTo(indexed.cliffs.fpl100BaseConus, 10);
    if (indexed.cliffs.fpl100PerAdditionalPerson) indexed.cliffs.fpl100PerAdditionalPerson = roundTo(indexed.cliffs.fpl100PerAdditionalPerson, 10);
    if (indexed.cliffs.aca400Fpl2PersonConus) {
      indexed.cliffs.aca400Fpl2PersonConus = 4 * ((indexed.cliffs.fpl100BaseConus || 15650) + (indexed.cliffs.fpl100PerAdditionalPerson || 5500));
    }
  }
  if (indexed.retirementCaps && indexed.retirementCaps.qcdPerPerson) {
    indexed.retirementCaps.qcdPerPerson = roundTo(indexed.retirementCaps.qcdPerPerson, 1000);
  }

  return {
    status: 'AMBER_CARRY_FORWARD',
    paused: false,
    carryForward: true,
    inflationFactor: infl,
    requestedYear: yrStr,
    resolvedYear: yrStr,
    pack: indexed,
    bannerWarning: `AMBER: TAX_PACK_${yrStr}_CARRY_FORWARD — statutory pack for ${yrStr} not yet loaded; using C-CPI-U (${((infl - 1) * 100).toFixed(1)}%) indexed ${baseYear} thresholds.`
  };
}

/**
 * OSS-01 + DEC-01 + DEC-05: Dynamically resolves marginal Federal + NIIT + State tax rates
 * from Statutory Tax Pack + Household Config (zero hardcoded FL/NIIT assumptions).
 */
function resolveHouseholdTaxRates(householdOverride, taxPackOverride) {
  const baseHh = getEffectiveHouseholdConfig();
  const hh = Object.assign({}, baseHh, householdOverride || {});
  const resolvedPack = resolveStatutoryTaxPack(hh.taxYear || '2026', { taxPackOverride });
  const pack = resolvedPack.pack;
  const status = (hh.filingStatus || 'mfj').toLowerCase();
  const stateCode = (hh.stateOfResidence || 'TX').toUpperCase();
  const stateProf = (pack.states && pack.states[stateCode]) || { ordRate: 0, ltcgRate: 0, treasuryExempt: true };

  const stdDed = (pack.standardDeduction && pack.standardDeduction[status]) || 32200;
  const seniorCount = Array.isArray(hh.investors)
    ? hh.investors.filter(inv => (inv.ageAtYearEnd || inv.age || 0) >= 65).length
    : 0;
  const seniorAdd = seniorCount * ((pack.senior65AddOnPerPerson && pack.senior65AddOnPerPerson[status]) || 0);
  const magi = hh.projectedMagi !== undefined ? parseFloat(hh.projectedMagi) : 250000;
  // T48 Fix: If caller overrides projectedMagi without explicitly overriding projectedTaxableIncome, recompute taxableInc from magi - stdDed - seniorAdd!
  const hasExplicitOverrideTaxable = Boolean(householdOverride && householdOverride.projectedTaxableIncome !== undefined);
  const hasExplicitOverrideMagi = Boolean(householdOverride && householdOverride.projectedTaxableIncome === undefined && householdOverride.projectedMagi !== undefined);
  const taxableInc = (hasExplicitOverrideTaxable || (!hasExplicitOverrideMagi && hh.projectedTaxableIncome !== undefined))
    ? parseFloat(hh.projectedTaxableIncome)
    : Math.max(0, magi - stdDed - seniorAdd);

  const ordBrackets = (pack.ordinaryBrackets && pack.ordinaryBrackets[status]) || pack.ordinaryBrackets.mfj;
  let fedOrdRate = 0.24;
  for (const b of ordBrackets) {
    const cap = (b.upTo === null || b.upTo === undefined) ? Infinity : b.upTo;
    if (taxableInc <= cap) {
      fedOrdRate = b.rate;
      break;
    }
  }

  const ltcgBrackets = (pack.ltcgBrackets && pack.ltcgBrackets[status]) || pack.ltcgBrackets.mfj;
  let fedLtcgRate = 0.15;
  for (const b of ltcgBrackets) {
    const cap = (b.upTo === null || b.upTo === undefined) ? Infinity : b.upTo;
    if (taxableInc <= cap) {
      fedLtcgRate = b.rate;
      break;
    }
  }

  const niitThreshold = (pack.niit && pack.niit.threshold && pack.niit.threshold[status]) || 250000;
  const niitApplies = magi > niitThreshold;
  const niitRate = niitApplies ? ((pack.niit && pack.niit.rate) || 0.038) : 0.0;

  const maxOwnerAge = Array.isArray(hh.investors) && hh.investors.length > 0
    ? Math.max(...hh.investors.map(inv => inv.ageAtYearEnd || inv.age || 0))
    : 46;

  return {
    taxYear: pack.taxYear,
    packId: pack.packId,
    taxPackStatus: resolvedPack.status,
    taxPackPaused: resolvedPack.paused,
    taxPackWarning: resolvedPack.bannerWarning,
    filingStatus: status,
    stateCode,
    magi,
    taxableIncome: taxableInc,
    fedOrdRate,
    fedLtcgRate,
    niitApplies,
    niitRate,
    stateOrdRate: stateProf.ordRate || 0,
    stateLtcgRate: stateProf.ltcgRate || 0,
    treasuryStateExempt: stateProf.treasuryExempt !== false,
    combinedOrdDivRate: fedOrdRate + niitRate + (stateProf.ordRate || 0),
    combinedQualDivRate: fedLtcgRate + niitRate + (stateProf.ltcgRate || 0),
    combinedLtcgRate: fedLtcgRate + niitRate + (stateProf.ltcgRate || 0),
    combinedTreasuryInterestRate: fedOrdRate + niitRate + (stateProf.treasuryExempt !== false ? 0 : (stateProf.ordRate || 0)),
    irmaaGateActive: maxOwnerAge >= 63,
    maxOwnerAge
  };
}

/**
 * OSS-01 Schema & Invariant Validator:
 * Rejects invalid portfolio weight sums (!= 1.0000 ± 1e-6) or cross-bucket ticker collisions.
 */
function validateHouseholdAndTaxConfig(householdCfg, taxPack, strategyMatrix) {
  const errors = [];
  const hh = householdCfg || CONFIG.HOUSEHOLD_CONFIG;
  const yrStr = String(hh.taxYear || '2026');
  const resolved = taxPack ? { paused: false, pack: taxPack } : resolveStatutoryTaxPack(yrStr);
  const pack = resolved.pack;
  const matrix = strategyMatrix || CONFIG.STRATEGY_MATRIX;

  if (!pack || resolved.paused) errors.push(`Missing statutory tax pack for year ${hh.taxYear}`);
  const wtSum = matrix.reduce((s, slot) => s + (parseFloat(slot.pctPortfolio) || 0), 0);
  if (Math.abs(wtSum - 1.0) > 1e-6) {
    errors.push(`Portfolio slot weights sum to ${wtSum.toFixed(6)} (expected 1.000000)`);
  }

  // Verify no taxable harvest partner collides with a primary ticker of another slot
  const primaries = new Set(matrix.map(s => s.primaryTicker));
  for (const slot of matrix) {
    for (const p of (slot.partnersRing || [])) {
      const legs = p.split('+');
      for (const leg of legs) {
        if (primaries.has(leg)) {
          errors.push(`Partner ${leg} in ${slot.slotId} collides with a primary slot ticker`);
        }
      }
    }
  }

  return { valid: errors.length === 0, weightSum: wtSum, errors };
}

/**
 * DEC-03: Resolves Custodian Execution & SpecID Timing Profile for an account or custodian string
 */
function getCustodianProfile(accountOrCustodian) {
  if (typeof getCustodianAdapter === 'function') {
    const adp = getCustodianAdapter(accountOrCustodian);
    if (adp) return adp;
  }
  let raw = '';
  if (typeof accountOrCustodian === 'string') {
    raw = accountOrCustodian;
  } else if (accountOrCustodian && typeof accountOrCustodian === 'object') {
    raw = accountOrCustodian.custodian || accountOrCustodian.accountId || '';
  }
  const u = raw.toUpperCase();
  if (u.includes('FID')) return CONFIG.CUSTODIAN_PROFILES.Fidelity;
  if (u.includes('SCHW')) return CONFIG.CUSTODIAN_PROFILES.Schwab;
  if (u.includes('VANG')) return CONFIG.CUSTODIAN_PROFILES.Vanguard;
  if (u.includes('IBKR') || u.includes('INTERACTIVE')) return CONFIG.CUSTODIAN_PROFILES.IBKR;
  if (u.includes('CHS') || u.includes('CHASE')) return CONFIG.CUSTODIAN_PROFILES.Chase;
  return {
    custodianId: u || 'GENERIC',
    supportsFractionalEtf: Boolean(accountOrCustodian && accountOrCustodian.fractionalSupported),
    specIdTiming: 'PRE_TRADE_TICKET',
    specIdWorkflowNote: 'Verify Specific Identification lot selection prior to T+1 settlement'
  };
}

/**
 * FEAT-10: Returns Microstructure Collar & Execution Window Metadata for a Ticker
 */
function getMicrostructureProfile(ticker) {
  const t = (ticker || '').toString().trim().toUpperCase();
  return CONFIG.MICROSTRUCTURE_PROFILES[t] || {
    collarBps: 10,
    maxSpreadBps: 10,
    window: '10:00-15:30 ET (Avoid 09:30-09:45 Open & 15:45-16:00 Close)',
    secYield: 0.015,
    qualDivPct: 0.85
  };
}

/**
 * FEAT-08: Returns Canonical Index Equivalence Class for IRC § 1091 Substantially Identical Checks
 */
function getIndexEquivalenceClass(ticker) {
  const t = (ticker || '').toString().trim().toUpperCase();
  return CONFIG.INDEX_EQUIVALENCE_CLASSES[t] || `SOLO_${t}`;
}

/**
 * IPS Sec 8/9 & ENH-A4: Evaluates an Employer 401(k)/403(b) menu ticker for IRC § 1091
 * index-equivalence conflicts against Taxable TLH primary & partner sleeves.
 */
function checkEmployerFundIndexConflict(ticker) {
  const t = (ticker || '').toString().trim().toUpperCase();
  if (!t) return { ticker: '', status: 'PROHIBITED', auditCheck: 'FAIL (Empty Ticker)', note: 'Empty ticker' };

  const proxyRow = (CONFIG.PLAN_PROXIES || []).find(p => String(p[1] || '').toUpperCase() === t);
  if (proxyRow) {
    return {
      ticker: t,
      fundName: proxyRow[2],
      slotId: proxyRow[3],
      indexTracked: proxyRow[4],
      auditCheck: proxyRow[5],
      status: proxyRow[6],
      note: proxyRow[5]
    };
  }

  const eqClass = getIndexEquivalenceClass(t);
  const taxableTlhTickers = ['VTI', 'ITOT', 'SCHB', 'SPTM', 'VXUS', 'IXUS', 'SPDW', 'SPEM', 'AVDV', 'DISV', 'FNDC'];
  const taxableClasses = new Set(taxableTlhTickers.map(x => getIndexEquivalenceClass(x)));
  if (taxableClasses.has(eqClass)) {
    return {
      ticker: t,
      equivalenceClass: eqClass,
      auditCheck: `FAIL - BLOCKED BY SEC 8/9 (${eqClass})`,
      status: 'PROHIBITED',
      note: `Prohibited: shares IRC Sec. 1091 index equivalence class (${eqClass}) with Taxable TLH sleeve`
    };
  }

  return {
    ticker: t,
    equivalenceClass: eqClass,
    auditCheck: 'PASS (No Taxable Conflict)',
    status: 'APPROVED',
    note: 'Approved: independent benchmark from Taxable TLH sleeves'
  };
}

/**
 * Investor-friendly Morningstar Category mapping for Strategy Slots & Core Cash (00_Executive_Dashboard Charts)
 */
function getMorningstarCategoryMapping() {
  return {
    EQ_US_CORE: 'US Large Blend (VTI/ITOT)',
    EQ_INTL_CORE: 'Foreign Large Blend (VXUS)',
    EQ_US_LCV: 'US Large Value (AVLV)',
    EQ_US_SCV: 'US Small Value (AVUV)',
    EQ_INTL_SCV: 'Foreign Sm/Mid Value (AVDV)',
    FI_TREAS: 'Interm. Gov Bond (SCHR)',
    FI_TIPS: 'Inflation / TIPS (SCHP)',
    CASH: 'Cash / Money Market'
  };
}

/**
 * H7 + OSS-01: Loads private household config / account overrides from ScriptProperties ('LOCAL_HOUSEHOLD_JSON')
 * when present, falling back cleanly to zero-PII CONFIG.HOUSEHOLD_CONFIG / CONFIG.DEFAULT_ACCOUNTS.
 */
function getEffectiveHouseholdConfig() {
  if (__POS_UNIT_TEST_ISOLATION__) return CONFIG.HOUSEHOLD_CONFIG;
  if (typeof globalThis !== 'undefined' && globalThis.LOCAL_HOUSEHOLD_OVERRIDE && globalThis.LOCAL_HOUSEHOLD_OVERRIDE.householdConfig) {
    return Object.assign({}, CONFIG.HOUSEHOLD_CONFIG, globalThis.LOCAL_HOUSEHOLD_OVERRIDE.householdConfig);
  }
  try {
    if (typeof PropertiesService !== 'undefined') {
      const raw = PropertiesService.getScriptProperties().getProperty('LOCAL_HOUSEHOLD_JSON');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.householdConfig && typeof parsed.householdConfig === 'object') {
          return Object.assign({}, CONFIG.HOUSEHOLD_CONFIG, parsed.householdConfig);
        } else if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.filingStatus) {
          return Object.assign({}, CONFIG.HOUSEHOLD_CONFIG, parsed);
        }
      }
    }
  } catch (e) { }
  return CONFIG.HOUSEHOLD_CONFIG;
}

function getEffectiveDefaultAccounts() {
  if (__POS_UNIT_TEST_ISOLATION__) return CONFIG.DEFAULT_ACCOUNTS;
  if (typeof globalThis !== 'undefined' && globalThis.LOCAL_HOUSEHOLD_OVERRIDE && Array.isArray(globalThis.LOCAL_HOUSEHOLD_OVERRIDE.accounts) && globalThis.LOCAL_HOUSEHOLD_OVERRIDE.accounts.length > 0) {
    return globalThis.LOCAL_HOUSEHOLD_OVERRIDE.accounts;
  }
  try {
    if (typeof PropertiesService !== 'undefined') {
      const raw = PropertiesService.getScriptProperties().getProperty('LOCAL_HOUSEHOLD_JSON');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
          return parsed.accounts;
        }
      }
    }
  } catch (e) { }
  return CONFIG.DEFAULT_ACCOUNTS;
}

/**
 * H7: Dynamically maps household account roles from any registered account list
 * (02_Accounts_Master, LOCAL_HOUSEHOLD_JSON, or synthetic CONFIG.DEFAULT_ACCOUNTS) without hardcoded PII suffixes.
 */
function resolveHouseholdAccountRoles(accountsList) {
  const accts = (Array.isArray(accountsList) && accountsList.length > 0)
    ? accountsList
    : resolveActiveAccountsConfig();

  const byRole = (roleName) => accts.find(a => a && a.role === roleName);
  const labelText = (a) => `${a.accountId || ''} ${a.accountName || ''}`.toUpperCase();
  const isFrac = (a) => a && (a.fractionalSupported !== undefined
    ? Boolean(a.fractionalSupported)
    : Boolean(getCustodianProfile(a).supportsFractionalEtf));

  const emergAccts = accts.filter(a => normalizeTaxBucket(a.taxBucket) === 'Emergency_Reserve');
  const taxAccts = accts.filter(a => normalizeTaxBucket(a.taxBucket) === 'Taxable');
  const freeAccts = accts.filter(a => normalizeTaxBucket(a.taxBucket) === 'Tax-Free');
  const defAccts = accts.filter(a => normalizeTaxBucket(a.taxBucket) === 'Tax-Deferred');

  const emergBank = byRole('EMERG_BANK') ||
    emergAccts.find(a => /CHASE|SAV|BANK|CHS/i.test(`${a.custodian || ''} ${labelText(a)}`)) ||
    emergAccts[0];
  const emergBrk = byRole('EMERG_BRK') ||
    emergAccts.find(a => a !== emergBank) ||
    emergBank;

  const taxPrimaryP4 = byRole('TAX_PRIMARY_P4') ||
    taxAccts.find(a => !isFrac(a)) ||
    taxAccts[0];
  const taxDcaFrac = byRole('TAX_DCA_FRAC') ||
    taxAccts.find(a => a !== taxPrimaryP4 && isFrac(a)) ||
    taxAccts.find(a => a !== taxPrimaryP4) ||
    taxPrimaryP4;

  const hsa = byRole('QUAL_HSA') ||
    freeAccts.find(a => /\bHSA\b|HEALTH/i.test(labelText(a)));
  const soloRoth = byRole('QUAL_SOLO_ROTH') ||
    freeAccts.find(a => a !== hsa && /401|SOLO|SEP/i.test(labelText(a)));
  const rothIras = freeAccts
    .filter(a => a !== hsa && a !== soloRoth)
    .slice()
    .sort((a, b) => (parseInt(a.ownerAge, 10) || 50) - (parseInt(b.ownerAge, 10) || 50));
  const rothIraB = byRole('QUAL_ROTH_B') ||
    rothIras.find(a => /PARTNER B|OWNER-B/i.test(String(a.owner || ''))) ||
    rothIras[0];
  const rothIraA = byRole('QUAL_ROTH_A') ||
    rothIras.find(a => a !== rothIraB && /PARTNER A|OWNER-A/i.test(String(a.owner || ''))) ||
    rothIras.find(a => a !== rothIraB);

  const soloTrad = byRole('QUAL_SOLO_TRAD') ||
    defAccts.find(a => /401|SOLO|SEP/i.test(labelText(a)));
  const tradIras = defAccts
    .filter(a => a !== soloTrad)
    .slice()
    .sort((a, b) => (parseInt(a.ownerAge, 10) || 50) - (parseInt(b.ownerAge, 10) || 50));
  const tradIraB = byRole('QUAL_TRAD_B') ||
    tradIras.find(a => /PARTNER B|OWNER-B/i.test(String(a.owner || ''))) ||
    tradIras[0];
  const tradIraA = byRole('QUAL_TRAD_A') ||
    tradIras.find(a => a !== tradIraB && /PARTNER A|OWNER-A/i.test(String(a.owner || ''))) ||
    tradIras.find(a => a !== tradIraB);

  return {
    emergBank: emergBank ? emergBank.accountId : '',
    emergBrk: emergBrk ? emergBrk.accountId : '',
    taxPrimaryP4: taxPrimaryP4 ? taxPrimaryP4.accountId : '',
    taxDcaFrac: taxDcaFrac ? taxDcaFrac.accountId : '',
    phase4SourceAccountIds: [taxPrimaryP4 && taxPrimaryP4.accountId, taxDcaFrac && taxDcaFrac.accountId].filter(Boolean),
    hsa: hsa ? hsa.accountId : '',
    soloRoth: soloRoth ? soloRoth.accountId : '',
    soloTrad: soloTrad ? soloTrad.accountId : '',
    rothIraB: rothIraB ? rothIraB.accountId : '',
    rothIraA: rothIraA ? rothIraA.accountId : '',
    tradIraB: tradIraB ? tradIraB.accountId : '',
    tradIraA: tradIraA ? tradIraA.accountId : '',
    hasFull11Topology: Boolean(taxPrimaryP4 && taxDcaFrac && hsa && soloRoth && soloTrad && rothIraB && rothIraA && tradIraB && tradIraA)
  };
}

/**
 * M5: Centralized Live Policy Config Loader (Preserves 0 and false — never uses `|| default`).
 */
function loadPolicyParams(ssOrOverride, explicitOverrideMap) {
  const map = {};
  for (const row of (CONFIG.PARAMS || [])) {
    map[row[0]] = row[1];
  }

  let ss = null;
  let overrideObj = explicitOverrideMap || null;
  if (ssOrOverride && typeof ssOrOverride.getSheetByName === 'function') {
    ss = ssOrOverride;
  } else if (ssOrOverride && typeof ssOrOverride === 'object') {
    overrideObj = ssOrOverride;
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined') {
    try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
  }

  if (ss) {
    try {
      const policySheet = ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG);
      if (policySheet) {
        const lastR = Math.min(policySheet.getLastRow(), 160);
        if (lastR >= 5) {
          const rows = policySheet.getRange(5, 1, lastR - 4, 2).getValues();
          for (const r of rows) {
            const key = String(r[0] || '').trim();
            const val = r[1];
            if (key && (Object.prototype.hasOwnProperty.call(map, key) || /^(?:FI_TARGET_(?:LEAN|BASE|STRESS|BENCHMARK|TAIL)_USD|FRACTIONAL_MAX_ORDER_USD)$/.test(key)) && val !== '' && val !== null && val !== undefined) {
              if (typeof map[key] === 'boolean') {
                map[key] = (val === true || String(val).trim().toUpperCase() === 'TRUE');
              } else if (typeof map[key] === 'number' || /^(?:FI_TARGET_(?:LEAN|BASE|STRESS|BENCHMARK|TAIL)_USD|FRACTIONAL_MAX_ORDER_USD)$/.test(key)) {
                const n = parseFloat(val);
                if (!isNaN(n)) map[key] = n;
              } else if (val instanceof Date && !isNaN(val.getTime())) {
                map[key] = val.toISOString().slice(0, 10);
              } else {
                map[key] = String(val).trim();
              }
            }
          }
        }
      }
    } catch (e) { }
  }

  if (overrideObj && typeof overrideObj === 'object') {
    for (const [k, v] of Object.entries(overrideObj)) {
      if (v !== undefined && v !== null) map[k] = v;
    }
  }
  return map;
}

function getPolicyParam(paramsMap, key, fallbackVal) {
  if (paramsMap && Object.prototype.hasOwnProperty.call(paramsMap, key) && paramsMap[key] !== undefined && paramsMap[key] !== null && paramsMap[key] !== '') {
    return paramsMap[key];
  }
  const found = (CONFIG.PARAMS || []).find(p => p[0] === key);
  if (found && found[1] !== undefined && found[1] !== '') return found[1];
  return fallbackVal;
}

/**
 * H4 + Live Schwab Fix: Full Equivalence-Universe & Custodian Fund-Name Ticker Extractor.
 * Recognizes all policy, partner, twin, proxy, and satellite ETFs even when SimpleFIN omits ticker symbols.
 */
const CUSTODIAN_SECURITY_NAME_ALIASES = [
  // N2: Match explicit Mutual Fund share classes BEFORE ETFs so VTSAX/VTIAX/FSKAX/VFIAX never book as VTI/VXUS/VOO!
  { pattern: /\bVANGUARD\s+(?:MORNINGSTAR\s+)?TOTAL\s+STOCK\s+MARKET\b.*\b(ADMIRAL|INVESTOR|INSTITUTIONAL|MUTUAL)\b/i, ticker: 'VTSAX' },
  { pattern: /\bVANGUARD\s+TOTAL\s+INT(?:ERNATIONAL|L)\s+STOCK\b.*\b(ADMIRAL|INVESTOR|INSTITUTIONAL|MUTUAL)\b/i, ticker: 'VTIAX' },
  { pattern: /\bVANGUARD\s+500\s+INDEX\b.*\b(ADMIRAL|INVESTOR|INSTITUTIONAL|MUTUAL)\b/i, ticker: 'VFIAX' },
  { pattern: /\bFIDELITY\s+ZERO\s+TOTAL\s+MARKET\b/i, ticker: 'FZROX' },
  { pattern: /\bFIDELITY\s+TOTAL\s+MARKET\s+INDEX\b/i, ticker: 'FSKAX' },
  { pattern: /\bFIDELITY\s+ZERO\s+INT(?:ERNATIONAL|L)\b/i, ticker: 'FZILX' },
  { pattern: /\bFIDELITY\s+TOTAL\s+INT(?:ERNATIONAL|L)\s+INDEX\b/i, ticker: 'FTIHX' },
  { pattern: /\bFIDELITY\s+500\s+INDEX\b/i, ticker: 'FXAIX' },
  { pattern: /\bSCHWAB\s+TOTAL\s+STOCK\s+MARKET\s+INDEX\b/i, ticker: 'SWTSX' },
  { pattern: /\bSCHWAB\s+S&P\s*500\s+INDEX\b/i, ticker: 'SWPPX' },
  { pattern: /\bSCHWAB\s+INT(?:ERNATIONAL|L)\s+INDEX\b/i, ticker: 'SWISX' },
  { pattern: /\bAVANTIS\s+U\.?S\.?\s+LARGE\s+CAP\s+VAL/i, ticker: 'AVLV' },
  { pattern: /\bAVANTIS\s+U\.?S\.?\s+SMALL\s+CAP\s+VAL/i, ticker: 'AVUV' },
  { pattern: /\bAVANTIS\s+INT(?:ERNATIONAL|L)\s+SMALL\s+CAP\s+VAL/i, ticker: 'AVDV' },
  { pattern: /\bSCHWAB\s+U\.?S\.?\s+TIPS\b/i, ticker: 'SCHP' },
  { pattern: /\b(?:INT-TRM\s+U\.?S\.?\s+TRES|INTERMEDIATE-TERM\s+U\.?S\.?\s+TREAS)/i, ticker: 'SCHR' },
  { pattern: /\bSCHWAB\s+U\.?S\.?\s+BROAD\s+MARKET/i, ticker: 'SCHB' },
  { pattern: /\bVANGUARD\s+(?:MORNINGSTAR\s+)?TOTAL\s+STOCK\s+MARKET(?:\s+ETF)?\b/i, ticker: 'VTI' },
  { pattern: /\bVANGUARD\s+TOTAL\s+INT(?:ERNATIONAL|L)\s+STOCK(?:\s+ETF)?\b/i, ticker: 'VXUS' },
  { pattern: /\bFTSE\s+ALL[- ]WORLD\s+EX[- ]US\b/i, ticker: 'VEU' },
  { pattern: /\bSCHWAB\s+INT(?:ERNATIONAL|L)\s+EQUITY\b/i, ticker: 'SCHF' },
  { pattern: /\bCORE\s+S&P\s+TOTAL\s+U\.?S\.?\s+STOCK/i, ticker: 'ITOT' },
  { pattern: /\bCORE\s+MSCI\s+TOTAL\s+INT(?:ERNATIONAL|L)/i, ticker: 'IXUS' },
  { pattern: /\bMSCI\s+ACWI\s+EX\s+U\.?S\.?/i, ticker: 'ACWX' },
  { pattern: /\bDIMENSIONAL\s+INT(?:ERNATIONAL|L)\s+SMALL\s+CAP\s+VAL/i, ticker: 'DISV' },
  { pattern: /\bDIMENSIONAL\s+U\.?S\.?\s+LARGE\s+CAP\s+VAL/i, ticker: 'DFLV' },
  { pattern: /\bDIMENSIONAL\s+U\.?S\.?\s+SMALL\s+CAP\s+VAL/i, ticker: 'DFSV' },
  { pattern: /\bFUNDAMENTAL\s+INT(?:ERNATIONAL|L)\s+SMALL/i, ticker: 'FNDC' },
  { pattern: /\bVANGUARD\s+500\s+INDEX\b/i, ticker: 'VOO' },
  { pattern: /\b0-3\s+MONTH\s+TREASURY\b/i, ticker: 'SGOV' },
  { pattern: /\bSCHWAB\s+VALUE\s+ADVANTAGE\b/i, ticker: 'SWVXX' },
  { pattern: /\bSCHWAB\s+(?:TREASURY\s+OBLIGATIONS?|U\.?S\.?\s+TREASURY\s+MONEY)\b/i, ticker: 'SNOXX' },
  { pattern: /\bSCHWAB\s+GOVERNMENT\s+MONEY\b/i, ticker: 'SNVXX' },
  { pattern: /\bFIDELITY\s+GOVERNMENT\s+MONEY\s+MARKET\b/i, ticker: 'SPAXX' },
  { pattern: /\bFIDELITY\s+GOVERNMENT\s+CASH\s+RESERVES\b/i, ticker: 'FDRXX' },
  { pattern: /\bFIDELITY\s+TREASURY\s+ONLY\s+MONEY\s+MARKET\b/i, ticker: 'FDLXX' },
  { pattern: /\bVANGUARD\s+FEDERAL\s+MONEY\s+MARKET\b/i, ticker: 'VMFXX' }
];

function extractCanonicalTicker(rawTxOrDesc, explicitDesc) {
  if (rawTxOrDesc && typeof rawTxOrDesc === 'object') {
    const directSym = String(rawTxOrDesc.symbol || rawTxOrDesc.ticker || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (directSym && directSym.length >= 2 && directSym.length <= 6 && directSym !== 'USD' && directSym !== 'CASH') {
      return directSym;
    }
  }
  const rawStr = explicitDesc !== undefined
    ? String(explicitDesc || '')
    : (typeof rawTxOrDesc === 'string' ? rawTxOrDesc : String((rawTxOrDesc && (rawTxOrDesc.description || rawTxOrDesc.memo || '')) || ''));
  const upper = rawStr.toUpperCase();
  if (!upper) return '';

  // 1. Check full known ticker dictionary (Policy + Partners + Equivalence Classes + Security Metadata + MMFs), longest symbol first
  const dictSet = new Set([
    ...Object.keys(CONFIG.IDENTITY_GROUPS || {}),
    ...Object.keys(CONFIG.INDEX_EQUIVALENCE_CLASSES || {}),
    ...Object.keys(CONFIG.SECURITY_METADATA || {}),
    'SGOV', 'SPY', 'QQQ', 'QQQM', 'BND', 'AGG', 'VGIT', 'IEF', 'TLT', 'SHY',
    'SWVXX', 'SNVXX', 'SNOXX', 'SPAXX', 'FDRXX', 'FZFXX', 'SPRXX', 'VMFXX', 'FDLXX', 'TTTXX'
  ]);
  const sortedTickers = Array.from(dictSet).sort((a, b) => b.length - a.length);
  for (const sym of sortedTickers) {
    if (new RegExp(`\\b${sym}\\b`).test(upper)) return sym;
  }

  // 2. Check custodian full security-name phrase aliases (e.g., Schwab IRA feeds without ticker symbols)
  for (const alias of CUSTODIAN_SECURITY_NAME_ALIASES) {
    if (alias.pattern.test(upper)) return alias.ticker;
  }

  // 3. Check parenthesized ticker pattern like "(VOO)" or "SYMBOL: VEU"
  const parenMatch = upper.match(/\(([A-Z]{2,5})\)/) || upper.match(/\bSYMBOL[:\s]+([A-Z]{2,5})\b/);
  if (parenMatch && !['ETF', 'USD', 'ACH', 'EFT', 'IRA', 'HSA', 'CASH', 'DIV', 'FEE'].includes(parenMatch[1])) {
    return parenMatch[1];
  }

  return '';
}

/**
 * H5: Fail-Closed Price Resolver — Never falls back to stale CONFIG.REFERENCE_PRICES or $50 when sizing live orders.
 */
function resolveTickerPriceStrict(ticker, opts) {
  const o = opts || {};
  const t = String(ticker || '').trim().toUpperCase();
  if (!t) return { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
  if (t.startsWith('CASH') || t === 'SWVXX' || t === 'SPAXX') return { ok: true, price: 1.0, source: 'CASH_PAR' };

  // 1. Explicit bid/ask quote object
  if (o.quotes && o.quotes[t] && typeof o.quotes[t] === 'object') {
    const qPx = parseFloat(o.quotes[t].ask || o.quotes[t].price || 0);
    if (qPx > 0) return { ok: true, price: qPx, source: 'LIVE_QUOTE' };
    if (Object.prototype.hasOwnProperty.call(o.quotes[t], 'price') || Object.prototype.hasOwnProperty.call(o.quotes[t], 'ask')) {
      return { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
    }
  }
  if (o.quotes && typeof o.quotes[t] === 'number') {
    return o.quotes[t] > 0
      ? { ok: true, price: o.quotes[t], source: 'LIVE_QUOTE' }
      : { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
  }

  // 2. Explicit prices map (if caller passed prices map and ticker is missing or <= 0, fail closed!)
  if (o.prices && typeof o.prices === 'object') {
    if (Object.prototype.hasOwnProperty.call(o.prices, t)) {
      const pVal = parseFloat(o.prices[t]);
      return pVal > 0
        ? { ok: true, price: pVal, source: 'EXPLICIT_PRICE' }
        : { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
    }
    // If non-empty explicit prices map was supplied for a subset of tickers, also check holdings before failing closed
    if (Array.isArray(o.holdings)) {
      const hHit = o.holdings.find(h => String(h.ticker || '').toUpperCase() === t && parseFloat(h.price) > 0);
      if (hHit) return { ok: true, price: parseFloat(hHit.price), source: 'HOLDING_LOT_PRICE' };
    }
    return { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
  }

  // 3. Live Google Sheet CFG_LIVE_PRICES Col C ONLY (GOOGLEFINANCE live feed; H5 residual: NEVER trust Tab 03 Col G which holds fallback formulas!)
  const activeSs = o.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' ? (() => { try { return SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { return null; } })() : null);
  if (activeSs) {
    try {
      const namedRange = activeSs.getRangeByName('CFG_LIVE_PRICES');
      if (namedRange) {
        const vals = namedRange.getValues();
        for (let i = 0; i < vals.length; i++) {
          if (String(vals[i][0] || '').trim().toUpperCase() === t) {
            const liveGf = parseFloat(vals[i][2]);
            if (liveGf > 0) return { ok: true, price: liveGf, source: 'GOOGLEFINANCE_LIVE' };
            return { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
          }
        }
      }
    } catch (e) { }
    return { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
  }

  // 4. Pure headless call with holdings lot prices (only when neither prices nor ss was supplied)
  if (Array.isArray(o.holdings)) {
    const hMatch = o.holdings.find(h => String(h.ticker || '').toUpperCase() === t && parseFloat(h.price) > 0);
    if (hMatch) return { ok: true, price: parseFloat(hMatch.price), source: 'HOLDING_LOT_PRICE' };
  }

  return { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
}

/**
 * H6: Persistent Year-to-Date Realized LTCG Accumulator & Auto-Reset Helper
 * Stores cumulative realized Taxable LTCG across tax years in ScriptProperties ('YTD_LTCG_LEDGER_JSON')
 * and syncs YTD_REALIZED_LTCG / YTD_TAX_YEAR on 01_Policy_Config so gains >61d old remain enforced.
 */
function recordRealizedLtcgGain(gainDollars, tradeDateStr, txnId, ssOverride) {
  const gain = parseFloat(gainDollars) || 0;
  if (gain <= 0) return { recorded: false, ytdTotal: 0 };
  const txYear = String(tradeDateStr || '').slice(0, 4) || String(new Date().getFullYear());
  let ledger = { taxYear: txYear, totalGain: 0, countedTxnIds: [] };

  try {
    if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties) {
      const props = PropertiesService.getScriptProperties();
      const raw = props.getProperty('YTD_LTCG_LEDGER_JSON');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && String(parsed.taxYear) === txYear) {
          ledger = {
            taxYear: txYear,
            totalGain: parseFloat(parsed.totalGain) || 0,
            countedTxnIds: Array.isArray(parsed.countedTxnIds) ? parsed.countedTxnIds.slice() : []
          };
        }
      }
      if (txnId && ledger.countedTxnIds.includes(String(txnId))) {
        return { recorded: false, ytdTotal: ledger.totalGain, taxYear: txYear, duplicate: true };
      }
      ledger.totalGain = fromCents(toCents(ledger.totalGain + gain));
      if (txnId) ledger.countedTxnIds.push(String(txnId));
      props.setProperty('YTD_LTCG_LEDGER_JSON', JSON.stringify(ledger));
    } else {
      ledger.totalGain = fromCents(toCents(gain));
    }
  } catch (e) { }

  // Mirror updated total to 01_Policy_Config when available
  try {
    const activeSs = ssOverride || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' ? SpreadsheetApp.getActiveSpreadsheet() : null);
    const policySheet = activeSs && activeSs.getSheetByName ? activeSs.getSheetByName(CONFIG.TABS.POLICY_CONFIG) : null;
    if (policySheet) {
      const data = policySheet.getDataRange().getValues();
      for (let r = 0; r < data.length; r++) {
        const k = String(data[r][0] || '').trim();
        if (k === 'YTD_TAX_YEAR') policySheet.getRange(r + 1, 2).setValue(parseInt(txYear, 10));
        if (k === 'YTD_REALIZED_LTCG') policySheet.getRange(r + 1, 2).setValue(ledger.totalGain);
      }
    }
  } catch (e) { }

  return { recorded: true, ytdTotal: ledger.totalGain, taxYear: txYear };
}

/**
 * H6: Dynamic Annual Realized LTCG Cap Resolver (Honors Year-Type Table, Persistent YTD Ledger & Subtracts YTD Gains).
 */
function computeRemainingLtcgBudget(policyParams, txns, options) {
  const opts = options || {};
  const yearType = String(getPolicyParam(policyParams, 'INCOME_YEAR_TYPE', 'NORMAL')).toUpperCase();
  if (yearType === 'HIGH_INCOME' || yearType === 'ZERO_CAP') {
    return { annualCap: 0, annualBudget: 0, ytdRealizedGains: 0, ytdRealizedLtcg: 0, remainingBudget: 0, remainingLtcgBudget: 0, yearType };
  }
  const rawCap = parseFloat(getPolicyParam(policyParams, 'LTCG_ANNUAL_BUDGET', 26600));
  const annualCap = !isNaN(rawCap) ? Math.max(0, rawCap) : 26600;
  const targetYear = String(opts.taxYear || new Date().getFullYear());

  // 1. Persisted YTD accumulator on 01_Policy_Config (auto-resets to 0 when YTD_TAX_YEAR != targetYear)
  const paramYear = String(getPolicyParam(policyParams, 'YTD_TAX_YEAR', targetYear));
  const persistedParamYtd = (paramYear === targetYear)
    ? Math.max(0, parseFloat(getPolicyParam(policyParams, 'YTD_REALIZED_LTCG', 0)) || 0)
    : 0;

  // 2. Optional ScriptProperties ledger (same tax year only; prevents double-counting known txnIds)
  let ledgerYtd = 0;
  let countedTxnIds = new Set();
  if (!__POS_UNIT_TEST_ISOLATION__ && opts.useScriptProps !== false) {
    try {
      if (typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties) {
        const rawLedger = PropertiesService.getScriptProperties().getProperty('YTD_LTCG_LEDGER_JSON');
        if (rawLedger) {
          const parsed = JSON.parse(rawLedger);
          if (parsed && String(parsed.taxYear) === targetYear) {
            ledgerYtd = Math.max(0, parseFloat(parsed.totalGain) || 0);
            if (Array.isArray(parsed.countedTxnIds)) {
              countedTxnIds = new Set(parsed.countedTxnIds.map(String));
            }
          }
        }
      }
    } catch (e) { }
  }

  let ytdGains = Math.max(persistedParamYtd, ledgerYtd, parseFloat(opts.ytdRealizedGains || 0) || 0);
  if (Array.isArray(txns)) {
    for (const tx of txns) {
      if (tx.txnId && countedTxnIds.has(String(tx.txnId))) continue;
      const dt = String(tx.tradeDate || tx.date || '');
      if (tx.type === 'SELL_GAIN' && (!dt || dt.startsWith(targetYear))) {
        const explicitGain = parseFloat(tx.realizedGain !== undefined ? tx.realizedGain : tx.gainDollars);
        if (!isNaN(explicitGain) && explicitGain > 0) {
          ytdGains += explicitGain;
        }
      }
    }
  }
  const remainingBudget = Math.max(0, fromCents(toCents(annualCap - ytdGains)));
  const roundedYtd = fromCents(toCents(ytdGains));
  return {
    annualCap,
    annualBudget: annualCap,
    ytdRealizedGains: roundedYtd,
    ytdRealizedLtcg: roundedYtd,
    remainingBudget,
    remainingLtcgBudget: remainingBudget,
    yearType
  };
}

/**
 * OSS-04: Deterministic SHA-256 Digest Generator (Uses Apps Script Utilities.computeDigest when present,
 * with a pure-JS deterministic 256-bit hash fallback for headless test environments).
 */
function computeAuditSha256(payloadObj) {
  const canonical = JSON.stringify(payloadObj, Object.keys(payloadObj || {}).sort());
  if (typeof Utilities !== 'undefined' && Utilities.computeDigest && Utilities.DigestAlgorithm) {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, canonical);
    return bytes.map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
  }
  // Pure-JS deterministic 256-bit (8x32-bit lane) digest for headless mock environments
  const lanes = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  for (let i = 0; i < canonical.length; i++) {
    const c = canonical.charCodeAt(i);
    const idx = i & 7;
    lanes[idx] = Math.imul(lanes[idx] ^ c, 0x01000193) >>> 0;
    lanes[(idx + 3) & 7] = (lanes[(idx + 3) & 7] + ((lanes[idx] >>> 5) | (lanes[idx] << 27))) >>> 0;
  }
  return lanes.map(v => ('00000000' + (v >>> 0).toString(16)).slice(-8)).join('');
}

/**
 * OSS-04: Headless Pure-Function Portfolio OS Evaluator (Zero SpreadsheetApp/UI I/O, Explicit Clock)
 */
function evaluatePortfolioOsPure(householdCfg, taxPack, accounts, lots, tx61d, quotes, asOfDateStr) {
  const evalDate = asOfDateStr || '2026-11-22';
  const rates = resolveHouseholdTaxRates(householdCfg, taxPack);
  const configCheck = validateHouseholdAndTaxConfig(householdCfg, taxPack, CONFIG.STRATEGY_MATRIX);

  const rebalanceEval = evaluateQuarterlyRebalance(lots || [], {
    isPhase4Active: Boolean(householdCfg && householdCfg.isPhase4Active),
    asOfDate: evalDate
  });
  const tlhRows = evaluateWashSaleAndTlh(lots || [], tx61d || [], {
    isPhase4Active: Boolean(householdCfg && householdCfg.isPhase4Active),
    specIdAudit: { isBlocked: false, reason: '' },
    householdCfg: householdCfg,
    taxPack: taxPack,
    accounts: accounts || [],
    asOfDate: evalDate
  });
  const dividendPlan = computeDividendDeploymentPlan(lots || [], tx61d || [], {
    prices: quotes || {},
    quotes: quotes || {},
    asOfDate: evalDate
  });

  const defaultInflowAcct = (accounts || []).find(a => normalizeTaxBucket(a.taxBucket) === 'Taxable') || (accounts || [])[0];
  const inflowPlan = defaultInflowAcct
    ? generateAccountConstrainedOrders({
      deployableCash: (householdCfg && householdCfg.monthlyInflow) || 0,
      targetAccount: defaultInflowAcct,
      holdings: lots || [],
      txns: tx61d || [],
      prices: quotes || {},
      quotes: quotes || {},
      asOfDate: evalDate
    })
    : { blocked: false, orders: [], totalAllocated: 0, residualCash: 0 };

  const statePayload = {
    engineSemver: CONFIG.VERSION,
    policyVersion: CONFIG.POLICY_VERSION,
    asOfDate: evalDate,
    packId: rates.packId,
    lotCount: (lots || []).length,
    txCount: (tx61d || []).length,
    totalInvestableCents: toCents(rebalanceEval.sec8.totalInvestable),
    taxableCents: toCents(rebalanceEval.sec8.totalInvestable * rebalanceEval.sec8.taxableShare),
    inflowOrderCount: inflowPlan.orders.length,
    tlhSummary: tlhRows.map(r => `${r[1]}:${r[5]}:${r[7]}`).join('|')
  };

  return {
    asOfDate: evalDate,
    engineVersion: CONFIG.VERSION,
    configValidation: configCheck,
    taxRates: rates,
    rebalanceEval,
    tlhRows,
    dividendPlan,
    inflowPlan,
    auditSha256: computeAuditSha256(statePayload)
  };
}

// ============================================================================
// v2.2.0: QA-01 CANONICAL BANNER FORMULA & OSS-03 ZERO-LEAKAGE PII SANITIZER
// ============================================================================

/**
 * QA-01: Single source of truth for the dynamic System Status Banner formula in 00_Executive_Dashboard I2:J4
 */
function getDashboardStatusBannerFormula() {
  return '="SYSTEM STATUS BANNER" & CHAR(10) & IF(COUNTIF(\'02_Accounts_Master\'!N4:N14,"GATE LOCKED")>0, "ACTION: PHASE 0 GATE LOCKED", IF(F20<150000, "AMBER: EMERG RESERVE DEFICIT", "ALL SYSTEMS NOMINAL")) & CHAR(10) & "Allocation Freeze: " & IF(INDEX(\'01_Policy_Config\'!$B:$B, MATCH("ALLOCATION_FREEZE_ACTIVE", \'01_Policy_Config\'!$A:$A, 0)), "ACTIVE (Sec 14)", "OPEN")';
}

/**
 * OSS-03: Resolves Household Accounts Registry from ScriptProperties ('LOCAL_HOUSEHOLD_JSON')
 * or global LOCAL_HOUSEHOLD_OVERRIDE when present, falling back to CONFIG.DEFAULT_ACCOUNTS.
 */
function resolveActiveAccountsConfig() {
  if (__POS_UNIT_TEST_ISOLATION__) return CONFIG.DEFAULT_ACCOUNTS;
  try {
    if (typeof globalThis !== 'undefined' && globalThis.LOCAL_HOUSEHOLD_OVERRIDE && Array.isArray(globalThis.LOCAL_HOUSEHOLD_OVERRIDE.accounts)) {
      return globalThis.LOCAL_HOUSEHOLD_OVERRIDE.accounts;
    }
    if (typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties) {
      const rawJson = PropertiesService.getScriptProperties().getProperty('LOCAL_HOUSEHOLD_JSON');
      if (rawJson) {
        const parsed = JSON.parse(rawJson);
        if (parsed && Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
          return parsed.accounts;
        }
      }
    }
  } catch (e) {
    Logger.log('resolveActiveAccountsConfig fallback notice: ' + e.message);
  }
  return CONFIG.DEFAULT_ACCOUNTS;
}

/**
 * OSS-03: Regex & Token PII Leak Scanner
 * Asserts zero matches for SSNs, emails, SimpleFIN ACT-... UUIDs, 8-12 digit raw account numbers,
 * or caller-supplied sensitive tokens before allowing debug JSON export.
 */
function scanForPiiLeaks(serializedText, knownSensitiveTokens) {
  const txt = String(serializedText || '');
  const leaks = [];

  const patterns = [
    { type: 'SSN', re: /\b\d{3}-\d{2}-\d{4}\b/g },
    { type: 'EMAIL', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
    { type: 'SIMPLEFIN_UUID', re: /\bACT-[0-9a-fA-F-]{8,}\b/g },
    { type: 'RAW_ACCT_NUMBER', re: /\b[A-Z]?\d{8,12}\b/g },
    { type: 'FORMATTED_ACCT_NUMBER', re: /\b(?!(?:19|20)\d{2}[- ](?:19|20)\d{2}\b)\d{4}[- ]\d{4}\b|\b\d{3}-\d{5,6}\b/g }
  ];

  const scanTxtRawAcct = txt
    .replace(/VALUE=DATE:(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\b/g, 'VALUE=DATE:ICSDATE')
    .replace(/(\d)\.\d{7,20}\b/g, '$1.00')
    .replace(/\b\d+\.\d+\b/g, '1.00')
    .replace(/\$\d+\b/g, '$100')
    .replace(/(":\s*-?)\d+(?=\s*[,\x7d\]\r\n])/g, '$10');
  for (const p of patterns) {
    const targetTxt = p.type === 'RAW_ACCT_NUMBER' ? scanTxtRawAcct : txt;
    const matches = targetTxt.match(p.re);
    if (matches && matches.length > 0) {
      leaks.push({ type: p.type, sample: matches[0], count: matches.length });
    }
  }

  const tokens = Array.isArray(knownSensitiveTokens) ? knownSensitiveTokens : [];
  for (const rawTok of tokens) {
    const tok = String(rawTok || '').trim();
    if (tok.length < 3) continue;
    // Ignore generic bucket/role labels, canonical anonymized output pseudonyms, and bare 3-4 digit numbers
    if (/^(Joint|Taxable|Traditional|Roth|HSA|Schwab|Fidelity|Vanguard|IBKR|Chase|Generic|Custodian|Account|REDACTED|Partner(?:\s+[A-Z])?|Owner(?:\s+[A-Z])?)$/i.test(tok)) continue;
    if (/^(?:ACCT-(?:TAX|TRAD|ROTH|EMERG|SAT|GEN|HSA|R401K|T401K)-\d+|OWNER-[A-Z0-9]+|INVESTOR_[A-Z0-9]+|TX_ANON_\d+)$/i.test(tok)) continue;
    if (/^\d{3,4}$/.test(tok)) continue;
    const escTok = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|[^A-Za-z0-9])${escTok}(?:$|[^A-Za-z0-9])`, 'i').test(txt)) {
      leaks.push({ type: 'KNOWN_TOKEN', sample: tok, count: 1 });
    }
  }

  return {
    clean: leaks.length === 0,
    leakCount: leaks.length,
    leaks
  };
}

/**
 * OSS-03 / LLM-04: Structure-Preserving Portfolio Snapshot Anonymizer
 * - Replaces account_id, owner, accountNumber, simpleFinAccountId, and free-text notes with deterministic pseudonyms.
 * - Uses CLIFF_PRESERVING mode (alpha = 1.0, exact dollars) so statutory dollar cliffs ($3,000 TLH / ACA 400% FPL / IRMAA)
 *   stay exact while account & owner identities stay pseudonymous (`ACCT-*`, `OWNER-*`).
 * - Legacy HOMOMORPHIC_SCALED / RATIO_PRESERVING options normalize cleanly to CLIFF_PRESERVING (1.0x).
 */
function sanitizePortfolioSnapshot(rawSnapshot, options) {
  const opts = options || {};
  const mode = 'CLIFF_PRESERVING';
  const alpha = 1.0;

  const src = rawSnapshot || {};
  const sensitiveTokens = Array.isArray(opts.knownSensitiveTokens) ? opts.knownSensitiveTokens.slice() : [];
  const accountMap = {};
  const ownerMap = {};
  let acctSeq = 1;
  let ownerSeq = 1;

  const mapOwner = (rawOwner) => {
    const o = String(rawOwner || 'Joint').trim();
    if (!o || /^joint$/i.test(o)) return 'JOINT';
    if (!ownerMap[o]) {
      const letter = String.fromCharCode(64 + ownerSeq);
      const pseudo = `OWNER-${letter}`;
      // Extract parenthetical first names as sensitive tokens to verify scrubbing
      const parenMatch = o.match(/\(([^)]+)\)/);
      if (parenMatch && parenMatch[1]) sensitiveTokens.push(parenMatch[1]);
      if (o.toUpperCase() !== pseudo.toUpperCase() && !/^(?:OWNER-[A-Z0-9]+|Partner\s+[A-Z])$/i.test(o)) {
        sensitiveTokens.push(o);
      }
      ownerMap[o] = pseudo;
      ownerSeq++;
    }
    return ownerMap[o];
  };

  const bucketShortCode = (b) => {
    const norm = normalizeTaxBucket(b);
    if (norm === 'Taxable') return 'TAX';
    if (norm === 'Tax-Deferred') return 'TRAD';
    if (norm === 'Tax-Free') return 'ROTH';
    if (norm === 'Emergency_Reserve') return 'EMERG';
    if (norm === 'Excluded_Satellite') return 'SAT';
    return 'GEN';
  };

  const mapAccount = (rawAcctId, taxBucket) => {
    const id = String(rawAcctId || 'UNKNOWN').trim();
    if (!accountMap[id]) {
      const code = bucketShortCode(taxBucket);
      const pseudo = `ACCT-${code}-${String(acctSeq).padStart(2, '0')}`;
      if (id.toUpperCase() !== pseudo.toUpperCase() && !/^ACCT-(?:TAX|TRAD|ROTH|EMERG|SAT|GEN|HSA|R401K|T401K)-\d+$/i.test(id)) {
        sensitiveTokens.push(id);
      }
      accountMap[id] = pseudo;
      acctSeq++;
    }
    return accountMap[id];
  };

  const sanitizedAccounts = (src.accounts || []).map((a) => {
    const cleanedAcctNum = String(a.accountNumber || '').replace(/^\.+/, '').trim();
    if (cleanedAcctNum && cleanedAcctNum.toUpperCase() !== 'REDACTED' && (cleanedAcctNum.length >= 5 || /[A-Za-z]/.test(cleanedAcctNum))) {
      sensitiveTokens.push(cleanedAcctNum);
    }
    if (a.simpleFinAccountId) sensitiveTokens.push(a.simpleFinAccountId);
    const pseudoId = mapAccount(a.accountId, a.taxBucket);
    const pseudoOwner = mapOwner(a.owner);
    return {
      accountId: pseudoId,
      accountName: `${a.custodian || 'Custodian'} ${normalizeTaxBucket(a.taxBucket) || 'Account'} (${pseudoId})`,
      custodian: a.custodian || 'Generic',
      accountNumber: 'REDACTED',
      owner: pseudoOwner,
      ownerAge: parseInt(a.ownerAge, 10) || 50,
      taxBucket: normalizeTaxBucket(a.taxBucket),
      specIdActive: Boolean(a.specIdActive),
      dripDisabled: Boolean(a.dripDisabled),
      autoEtfBuysDisabled: Boolean(a.autoEtfBuysDisabled),
      planMenuCleared: Boolean(a.planMenuCleared),
      history30dLogged: Boolean(a.history30dLogged),
      fractionalSupported: Boolean(a.fractionalSupported),
      phase0Cleared: a.phase0Cleared !== undefined
        ? Boolean(a.phase0Cleared)
        : Boolean(a.specIdActive !== false && a.dripDisabled !== false && a.autoEtfBuysDisabled !== false && a.planMenuCleared !== false && a.history30dLogged !== false),
      simpleFinAccountId: 'REDACTED'
    };
  });

  const sanitizedLots = (src.lots || []).map((lot, idx) => {
    const pseudoAcct = mapAccount(lot.accountId, lot.taxBucket);
    const ticker = String(lot.ticker || 'CASH').trim().toUpperCase();
    const isCash = ticker.startsWith('CASH');
    const rawShares = parseFloat(lot.shares) || 0;
    const price = isCash ? 1.0 : (parseFloat(lot.price) || (rawShares > 0 ? (parseFloat(lot.marketValue) || 0) / rawShares : 0));
    const scaledShares = fromMicroShares(toMicroShares(rawShares * alpha));
    const scaledMv = isCash
      ? fromCents(toCents((parseFloat(lot.marketValue) || rawShares) * alpha))
      : fromCents(toCents(scaledShares * price));

    const hasNumericBasis = lot.costBasis !== 'N/A' && lot.costBasis !== undefined && !isNaN(parseFloat(lot.costBasis));
    const rawBasis = hasNumericBasis
      ? parseFloat(lot.costBasis)
      : (!isNaN(parseFloat(lot.costBasisTotal)) ? parseFloat(lot.costBasisTotal) : 0);
    const basisPerShare = rawShares > 0 ? (rawBasis / rawShares) : 0;
    const scaledBasis = (normalizeTaxBucket(lot.taxBucket) === 'Taxable' || isCash)
      ? (isCash ? scaledMv : fromCents(toCents(scaledShares * basisPerShare)))
      : 0;
    const glDollar = normalizeTaxBucket(lot.taxBucket) === 'Taxable' && !isCash
      ? fromCents(toCents(scaledMv - scaledBasis))
      : 0;
    const glPct = (normalizeTaxBucket(lot.taxBucket) === 'Taxable' && !isCash && scaledBasis > 0)
      ? (scaledMv - scaledBasis) / scaledBasis
      : 0;

    return {
      lotId: `${pseudoAcct}_${ticker}_L${String(idx + 1).padStart(3, '0')}`,
      accountId: pseudoAcct,
      taxBucket: normalizeTaxBucket(lot.taxBucket),
      ticker,
      slotId: lot.slotId || resolveSlotIdForTicker(ticker),
      shares: scaledShares,
      price: fromCents(toCents(price)),
      marketValue: scaledMv,
      costBasis: scaledBasis,
      costBasisPerShare: fromCents(toCents(basisPerShare)),
      acquisitionDate: lot.acquisitionDate ? String(lot.acquisitionDate).slice(0, 10) : '',
      daysHeld: parseInt(lot.daysHeld, 10) || 400,
      holdingPeriod: lot.holdingPeriod || 'Long-Term',
      glDollar,
      glPct,
      unrealizedPct: glPct
    };
  });

  const sanitizedTxns = (src.tx61d || []).map((tx, idx) => {
    const pseudoAcct = mapAccount(tx.accountId, tx.taxBucket);
    const scaledAmt = fromCents(toCents((parseFloat(tx.dollarAmount !== undefined ? tx.dollarAmount : tx.amount) || 0) * alpha));
    return {
      txnId: `TX_ANON_${String(idx + 1).padStart(4, '0')}`,
      tradeDate: tx.tradeDate ? String(tx.tradeDate).slice(0, 10) : '2026-11-01',
      accountId: pseudoAcct,
      taxBucket: normalizeTaxBucket(tx.taxBucket),
      txnType: tx.txnType || tx.type || 'BUY',
      ticker: String(tx.ticker || 'CASH').trim().toUpperCase(),
      identityGroup: tx.identityGroup || CONFIG.IDENTITY_GROUPS[tx.ticker] || 'CASH',
      dollarAmount: scaledAmt
    };
  });

  const srcHh = src.householdConfig || CONFIG.HOUSEHOLD_CONFIG;
  if (srcHh.email) sensitiveTokens.push(srcHh.email);
  if (srcHh.ssn) sensitiveTokens.push(srcHh.ssn);
  const sanitizedHousehold = {
    taxYear: String(srcHh.taxYear || '2026'),
    filingStatus: srcHh.filingStatus || 'mfj',
    stateOfResidence: srcHh.stateOfResidence || 'TX',
    propertyRegime: srcHh.propertyRegime || 'COMMON_LAW',
    employmentRegime: srcHh.employmentRegime || 'SELF_EMPLOYED',
    valuationBasis: srcHh.valuationBasis || 'DUAL_REPORTING',
    projectedOrdinaryRetirementRate: srcHh.projectedOrdinaryRetirementRate || 0.24,
    projectedMagi: mode === 'CLIFF_PRESERVING'
      ? (srcHh.projectedMagi || 250000)
      : Math.round((srcHh.projectedMagi || 250000) * alpha),
    investors: (srcHh.investors || []).map((inv, idx) => {
      if (inv.name) {
        const invName = String(inv.name).trim();
        const m = invName.match(/\(([^)]+)\)/);
        if (m && m[1]) sensitiveTokens.push(m[1]);
        if (!/^(?:OWNER-[A-Z0-9]+|Partner\s+[A-Z])$/i.test(invName)) {
          sensitiveTokens.push(invName);
        }
      }
      const code = String.fromCharCode(65 + idx);
      return {
        id: `INVESTOR_${code}`,
        name: `OWNER-${code}`,
        birthYearMonth: String(inv.birthYearMonth || '1975-01').slice(0, 7),
        ageAtYearEnd: parseInt(inv.ageAtYearEnd || inv.age, 10) || 50
      };
    })
  };

  const bundle = {
    schemaVersion: 'OSS-03.v1',
    engineVersion: CONFIG.VERSION,
    policyVersion: CONFIG.POLICY_VERSION,
    sanitizationMeta: {
      mode,
      scalingFactorAlpha: alpha,
      accountsAnonymized: Object.keys(accountMap).length,
      ownersAnonymized: Object.keys(ownerMap).length
    },
    householdConfig: sanitizedHousehold,
    accounts: sanitizedAccounts,
    lots: sanitizedLots,
    tx61d: sanitizedTxns
  };

  const serialized = JSON.stringify(bundle, null, 2);
  const leakAudit = scanForPiiLeaks(serialized, sensitiveTokens);
  if (!leakAudit.clean) {
    throw new Error(`OSS-03 PII Leak Gate Blocked Export: ${JSON.stringify(leakAudit.leaks)}`);
  }

  const localDisplayMap = {};
  (src.accounts || []).forEach((a) => {
    if (!a || !a.accountId) return;
    const pId = accountMap[String(a.accountId).trim()];
    if (pId) {
      const acctNum = a.accountNumber && String(a.accountNumber).trim() && String(a.accountNumber).toUpperCase() !== 'REDACTED'
        ? ` (${String(a.accountNumber).trim()})`
        : '';
      localDisplayMap[pId] = `${a.accountName || a.accountId}${acctNum}`;
    }
    if (a.owner) {
      const pOwner = ownerMap[String(a.owner).trim()];
      if (pOwner) localDisplayMap[pOwner] = String(a.owner).trim();
    }
  });
  for (const [rawOwner, pseudoOwner] of Object.entries(ownerMap)) {
    if (!localDisplayMap[pseudoOwner]) localDisplayMap[pseudoOwner] = rawOwner;
  }

  return {
    mode,
    privacyMode: mode,
    bundle,
    serialized,
    leakAudit,
    accountsAnonymized: Object.keys(accountMap).length,
    ownersAnonymized: Object.keys(ownerMap).length,
    accountMap,
    ownerMap,
    localDisplayMap,
    alpha
  };
}

/**
 * OSS-03 / LLM-04: Exports a Zero-PII Debug Bundle from the live Google Sheet for GitHub Issue reporting
 */
function exportLiveSanitizedDebugBundle(options) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const aSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  const hSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const tSheet = ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);

  const accounts = [];
  if (aSheet && aSheet.getLastRow() >= 4) {
    const aRows = aSheet.getRange(4, 1, aSheet.getLastRow() - 3, 15).getValues();
    for (const r of aRows) {
      if (!r[0]) continue;
      accounts.push({
        accountId: r[0], accountName: r[1], custodian: r[2], accountNumber: r[3],
        owner: r[4], ownerAge: r[5], taxBucket: r[6], specIdActive: r[7],
        dripDisabled: r[8], autoEtfBuysDisabled: r[9], planMenuCleared: r[10],
        history30dLogged: r[11], fractionalSupported: r[12], simpleFinAccountId: r[14]
      });
    }
  }

  const lots = [];
  if (hSheet && hSheet.getLastRow() >= 4) {
    const hRows = hSheet.getRange(4, 1, hSheet.getLastRow() - 3, 20).getValues();
    const tz = Session.getScriptTimeZone();
    for (const r of hRows) {
      if (!r[0]) continue;
      const acqStr = r[10] instanceof Date ? Utilities.formatDate(r[10], tz, 'yyyy-MM-dd') : String(r[10] || '');
      lots.push({
        lotId: r[0], accountId: r[1], taxBucket: r[2], ticker: r[3], slotId: r[4],
        shares: r[5], price: r[6], marketValue: r[7], costBasis: r[8],
        acquisitionDate: acqStr, daysHeld: r[11], holdingPeriod: r[12]
      });
    }
  }

  const tx61d = [];
  if (tSheet && tSheet.getLastRow() >= 4) {
    const tRows = tSheet.getRange(4, 1, tSheet.getLastRow() - 3, 11).getValues();
    const tz = Session.getScriptTimeZone();
    for (const r of tRows) {
      if (!r[0]) continue;
      const dtStr = r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1] || '');
      tx61d.push({
        txnId: r[0], tradeDate: dtStr, accountId: r[2], taxBucket: r[3],
        txnType: r[4], ticker: r[5], identityGroup: r[6], dollarAmount: r[7]
      });
    }
  }

  return sanitizePortfolioSnapshot({
    householdConfig: CONFIG.HOUSEHOLD_CONFIG,
    accounts,
    lots,
    tx61d
  }, options || { mode: 'CLIFF_PRESERVING', alpha: 1.0 });
}

/**
 * OSS-03: 3 Pre-Packaged Deterministic CI Golden Fixtures
 */
const OSS_GOLDEN_FIXTURES = {
  fixture_01_boglehead_3fund: {
    fixtureId: 'fixture_01_boglehead_3fund',
    description: '$450k MFJ Boglehead 3-Fund (VTI/VXUS/SCHR), California 9.3% State Tax, Quarterly Rebalance',
    asOfDate: '2026-11-22',
    householdConfig: {
      taxYear: '2026',
      filingStatus: 'mfj',
      stateOfResidence: 'CA',
      employmentRegime: 'W2_EMPLOYER',
      projectedMagi: 240000,
      monthlyInflow: 3000,
      isPhase4Active: false,
      investors: [
        { id: 'INV_A', name: 'OWNER-A', birthYearMonth: '1984-03', ageAtYearEnd: 42 },
        { id: 'INV_B', name: 'OWNER-B', birthYearMonth: '1985-09', ageAtYearEnd: 41 }
      ]
    },
    accounts: [
      { accountId: 'ACCT-TAX-01', custodian: 'Vanguard', owner: 'JOINT', ownerAge: 42, taxBucket: 'Taxable', specIdActive: true, dripDisabled: true, autoEtfBuysDisabled: true, planMenuCleared: true, history30dLogged: true, fractionalSupported: true },
      { accountId: 'ACCT-TRAD-02', custodian: 'Vanguard', owner: 'OWNER-A', ownerAge: 42, taxBucket: 'Tax-Deferred', specIdActive: true, dripDisabled: true, autoEtfBuysDisabled: true, planMenuCleared: true, history30dLogged: true, fractionalSupported: true },
      { accountId: 'ACCT-ROTH-03', custodian: 'Vanguard', owner: 'OWNER-B', ownerAge: 41, taxBucket: 'Tax-Free', specIdActive: true, dripDisabled: true, autoEtfBuysDisabled: true, planMenuCleared: true, history30dLogged: true, fractionalSupported: true }
    ],
    lots: [
      { lotId: 'L1', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 588.20, price: 340.02, marketValue: 200000, costBasis: 165000, acquisitionDate: '2023-04-10', daysHeld: 957, holdingPeriod: 'Long-Term', glDollar: 35000, glPct: 0.2121, unrealizedPct: 0.2121 },
      { lotId: 'L2', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VXUS', slotId: 'EQ_INTL_CORE', shares: 1391.58, price: 82.64, marketValue: 115000, costBasis: 105000, acquisitionDate: '2023-04-10', daysHeld: 957, holdingPeriod: 'Long-Term', glDollar: 10000, glPct: 0.0952, unrealizedPct: 0.0952 },
      { lotId: 'L3', accountId: 'ACCT-TRAD-02', taxBucket: 'Tax-Deferred', ticker: 'SCHR', slotId: 'FI_TREAS', shares: 5660.38, price: 23.85, marketValue: 135000, costBasis: 0, acquisitionDate: '2023-04-10', daysHeld: 957, holdingPeriod: 'Long-Term', glDollar: 0, glPct: 0, unrealizedPct: 0 }
    ],
    tx61d: []
  },
  fixture_02_hnw_factor_8ticker: {
    fixtureId: 'fixture_02_hnw_factor_8ticker',
    description: '$1.584M MFJ Self-Employed Consultant, 8-ETF Core+Factor Policy, Phase 4 Ramp & § 199A QBI',
    asOfDate: '2026-11-22',
    householdConfig: {
      taxYear: '2026',
      filingStatus: 'mfj',
      stateOfResidence: 'TX',
      employmentRegime: 'SELF_EMPLOYED',
      projectedMagi: 250000,
      monthlyInflow: 3500,
      isPhase4Active: true,
      investors: [
        { id: 'INV_A', name: 'OWNER-A', birthYearMonth: '1980-06', ageAtYearEnd: 46 },
        { id: 'INV_B', name: 'OWNER-B', birthYearMonth: '1982-06', ageAtYearEnd: 44 }
      ]
    },
    accounts: [
      { accountId: 'ACCT-TAX-01', custodian: 'Fidelity', owner: 'JOINT', ownerAge: 46, taxBucket: 'Taxable', specIdActive: true, dripDisabled: true, autoEtfBuysDisabled: true, planMenuCleared: true, history30dLogged: true, fractionalSupported: true },
      { accountId: 'ACCT-TRAD-02', custodian: 'Fidelity', owner: 'OWNER-B', ownerAge: 44, taxBucket: 'Tax-Deferred', specIdActive: true, dripDisabled: true, autoEtfBuysDisabled: true, planMenuCleared: true, history30dLogged: true, fractionalSupported: true },
      { accountId: 'ACCT-ROTH-03', custodian: 'Schwab', owner: 'OWNER-A', ownerAge: 46, taxBucket: 'Tax-Free', specIdActive: true, dripDisabled: true, autoEtfBuysDisabled: true, planMenuCleared: true, history30dLogged: true, fractionalSupported: false }
    ],
    lots: [
      { lotId: 'L1', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 600, price: 340.02, marketValue: 204012, costBasis: 180000, acquisitionDate: '2024-02-01', daysHeld: 660, holdingPeriod: 'Long-Term', glDollar: 24012, glPct: 0.1334, unrealizedPct: 0.1334 },
      { lotId: 'L2', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VXUS', slotId: 'EQ_INTL_CORE', shares: 3354.31, price: 82.64, marketValue: 277200, costBasis: 250000, acquisitionDate: '2024-02-01', daysHeld: 660, holdingPeriod: 'Long-Term', glDollar: 27200, glPct: 0.1088, unrealizedPct: 0.1088 },
      { lotId: 'L3', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'AVDV', slotId: 'EQ_INTL_SCV', shares: 1070.27, price: 103.60, marketValue: 110880, costBasis: 100000, acquisitionDate: '2024-02-01', daysHeld: 660, holdingPeriod: 'Long-Term', glDollar: 10880, glPct: 0.1088, unrealizedPct: 0.1088 },
      { lotId: 'L4', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'CASH_P4', slotId: 'CASH_P4', shares: 209708, price: 1.00, marketValue: 209708, costBasis: 209708, acquisitionDate: '2026-11-01', daysHeld: 21, holdingPeriod: 'Cash', glDollar: 0, glPct: 0, unrealizedPct: 0 },
      { lotId: 'L5', accountId: 'ACCT-TRAD-02', taxBucket: 'Tax-Deferred', ticker: 'SCHR', slotId: 'FI_TREAS', shares: 13947.17, price: 23.85, marketValue: 332640, costBasis: 0, acquisitionDate: '2024-01-15', daysHeld: 677, holdingPeriod: 'Long-Term', glDollar: 0, glPct: 0, unrealizedPct: 0 },
      { lotId: 'L6', accountId: 'ACCT-TRAD-02', taxBucket: 'Tax-Deferred', ticker: 'SCHP', slotId: 'FI_TIPS', shares: 5441.22, price: 26.20, marketValue: 142560, costBasis: 0, acquisitionDate: '2024-01-15', daysHeld: 677, holdingPeriod: 'Long-Term', glDollar: 0, glPct: 0, unrealizedPct: 0 },
      { lotId: 'L7', accountId: 'ACCT-ROTH-03', taxBucket: 'Tax-Free', ticker: 'AVLV', slotId: 'EQ_US_LCV', shares: 2118.73, price: 78.50, marketValue: 166320, costBasis: 0, acquisitionDate: '2024-01-15', daysHeld: 677, holdingPeriod: 'Long-Term', glDollar: 0, glPct: 0, unrealizedPct: 0 },
      { lotId: 'L8', accountId: 'ACCT-ROTH-03', taxBucket: 'Tax-Free', ticker: 'AVUV', slotId: 'EQ_US_SCV', shares: 1157.86, price: 121.50, marketValue: 140680, costBasis: 0, acquisitionDate: '2024-01-15', daysHeld: 677, holdingPeriod: 'Long-Term', glDollar: 0, glPct: 0, unrealizedPct: 0 }
    ],
    tx61d: []
  },
  fixture_03_early_retiree_cliffs: {
    fixtureId: 'fixture_03_early_retiree_cliffs',
    description: 'Ages 59 & 63 Early Retiree Couple Bridging ACA 400% FPL ($84,600) + Medicare IRMAA 2-Yr Lookback ($218k)',
    asOfDate: '2026-11-22',
    householdConfig: {
      taxYear: '2026',
      filingStatus: 'mfj',
      stateOfResidence: 'FL',
      employmentRegime: 'RETIRED_ACA',
      projectedMagi: 72000,
      monthlyInflow: 0,
      isPhase4Active: false,
      onExchangeAca: true,
      householdSize: 2,
      annualAptcSubsidy: 15600,
      investors: [
        { id: 'INV_A', name: 'OWNER-A', birthYearMonth: '1963-04', ageAtYearEnd: 63 },
        { id: 'INV_B', name: 'OWNER-B', birthYearMonth: '1967-10', ageAtYearEnd: 59 }
      ]
    },
    accounts: [
      { accountId: 'ACCT-TAX-01', custodian: 'Schwab', owner: 'JOINT', ownerAge: 63, taxBucket: 'Taxable', specIdActive: true, dripDisabled: true, autoEtfBuysDisabled: true, planMenuCleared: true, history30dLogged: true, fractionalSupported: false },
      { accountId: 'ACCT-TRAD-02', custodian: 'Schwab', owner: 'OWNER-A', ownerAge: 63, taxBucket: 'Tax-Deferred', specIdActive: true, dripDisabled: true, autoEtfBuysDisabled: true, planMenuCleared: true, history30dLogged: true, fractionalSupported: false },
      { accountId: 'ACCT-ROTH-03', custodian: 'Schwab', owner: 'OWNER-B', ownerAge: 59, taxBucket: 'Tax-Free', specIdActive: true, dripDisabled: true, autoEtfBuysDisabled: true, planMenuCleared: true, history30dLogged: true, fractionalSupported: false }
    ],
    lots: [
      { lotId: 'L1', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 1176.40, price: 340.02, marketValue: 400000, costBasis: 240000, acquisitionDate: '2021-06-15', daysHeld: 1986, holdingPeriod: 'Long-Term', glDollar: 160000, glPct: 0.6667, unrealizedPct: 0.6667 },
      { lotId: 'L2', accountId: 'ACCT-TRAD-02', taxBucket: 'Tax-Deferred', ticker: 'SCHR', slotId: 'FI_TREAS', shares: 12578.62, price: 23.85, marketValue: 300000, costBasis: 0, acquisitionDate: '2021-06-15', daysHeld: 1986, holdingPeriod: 'Long-Term', glDollar: 0, glPct: 0, unrealizedPct: 0 },
      { lotId: 'L3', accountId: 'ACCT-ROTH-03', taxBucket: 'Tax-Free', ticker: 'AVUV', slotId: 'EQ_US_SCV', shares: 2469.14, price: 121.50, marketValue: 300000, costBasis: 0, acquisitionDate: '2021-06-15', daysHeld: 1986, holdingPeriod: 'Long-Term', glDollar: 0, glPct: 0, unrealizedPct: 0 }
    ],
    tx61d: []
  }
};

// ============================================================================
// v2.9.0: FIX-09-8 ACCOUNT MASKING & ENH-B1 UNIFIED PRE-TRADE SAFETY GATE
// ============================================================================

/**
 * FIX-09-8: Always returns a masked account suffix ('…XXXX') and never exposes full brokerage numbers.
 */
function maskAccountSuffix(rawAccountNumber, fallbackAccountId) {
  const raw = String(rawAccountNumber || '').trim().replace(/^[.\u2026]+/, '');
  if (raw && raw.toUpperCase() !== 'REDACTED') {
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 4) {
      return '\u2026' + digits.slice(-4);
    }
    const alnum = raw.replace(/[^A-Za-z0-9]/g, '');
    if (alnum) {
      return '\u2026' + (alnum.length >= 4 ? alnum.slice(-4) : alnum);
    }
  }
  const fb = String(fallbackAccountId || '').trim();
  if (fb) {
    const parts = fb.split('-').filter(Boolean);
    const tail = parts.length > 0 ? parts[parts.length - 1] : fb;
    return '\u2026' + (tail.length > 4 ? tail.slice(-4) : tail);
  }
  return '\u2026XXXX';
}

/**
 * FIX-09-8 + V36-08: Scrubs embedded 7-12 digit and hyphenated/spaced brokerage account numbers
 * (e.g. Z12345678, 1234-5678, 8492 3310, 401-998877) down to '…XXXX' while sparing year ranges like 2026-2027.
 */
function scrubRawAccountNumbersInText(text) {
  return String(text || '')
    .replace(/\b[A-Z]?\d{7,12}\b/g, (m, offset, fullStr) => {
      if (offset >= 2 && /\d\.$/.test(fullStr.slice(offset - 2, offset))) {
        return m;
      }
      if (/VALUE=DATE:$/.test(fullStr.slice(Math.max(0, offset - 11), offset)) && /^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/.test(m)) {
        return m;
      }
      if (/^\d+$/.test(m)) {
        const after = fullStr.slice(offset + m.length);
        const before = fullStr.slice(Math.max(0, offset - 6), offset);
        if (/^\.\d/.test(after)) return m;
        if (/\$\s*-?$|-\s*\$$/.test(before)) return m;
      }
      return '\u2026' + m.slice(-4);
    })
    .replace(/\b(?!(?:19|20)\d{2}[- ](?:19|20)\d{2}\b)\d{4}[- ]\d{4}\b|\b\d{3}-\d{5,6}\b/g, (m) => {
      const digits = m.replace(/\D/g, '');
      return '\u2026' + digits.slice(-4);
    });
}

/**
 * R312-01: Recursively walks objects and arrays, scrubbing only string leaves via scrubRawAccountNumbersInText()
 * and returning a structural copy without mutating numeric values or regex-scrubbing serialized JSON.
 */
function scrubStringsDeep(value, _ancestors) {
  if (typeof value === 'string') {
    return scrubRawAccountNumbersInText(value);
  }
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return new Date(value.getTime());
  }
  const seen = _ancestors || [];
  if (seen.indexOf(value) !== -1) {
    return '[Circular]';
  }
  const nextSeen = seen.concat([value]);
  if (Array.isArray(value)) {
    return value.map(item => scrubStringsDeep(item, nextSeen));
  }
  const out = {};
  for (const key of Object.keys(value)) {
    out[key] = scrubStringsDeep(value[key], nextSeen);
  }
  return out;
}

/**
 * ENH-B1: Unified Pure Pre-Trade Safety Check Gate across all Trade Ticket Generators.
 * Validates cash sufficiency, policy/bucket location allowlist, 30d Qualified wash-sale rule,
 * steady-state underwater lot routing, price validity/sanity, slot gap direction, Phase 0 / SpecID gates,
 * and SAFE_MODE invariants, returning a deterministic 64-hex ticketHash.
 */
function validateTradeTicketBundle(params) {
  const p = params || {};
  const sourceEngine = String(p.sourceEngine || 'PORTFOLIO_OS').trim();
  const rawOrders = Array.isArray(p.orders) ? p.orders : [];
  const accounts = Array.isArray(p.accounts) ? p.accounts : [];
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const policyParams = loadPolicyParams(p.ss, p.policyParams);
  const safeMode = p.safeMode !== undefined ? Boolean(p.safeMode) : Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));
  const isPhase4Active = p.isPhase4Active !== undefined
    ? Boolean(p.isPhase4Active)
    : Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', false));
  const underwaterLimit = parseFloat(getPolicyParam(policyParams, 'UNDERWATER_LOT_ROUTING_PCT', -0.050));
  const maxRefDev = p.maxRefPriceDeviation !== undefined ? parseFloat(p.maxRefPriceDeviation) : 0.35;
  const specIdAudit = p.specIdAudit || null;
  const violations = [];

  const acctMap = {};
  for (const a of accounts) {
    if (a && a.accountId) acctMap[a.accountId] = a;
  }

  const resolveBucketForOrder = (o) => {
    if (o.taxBucket) {
      try { return normalizeTaxBucket(o.taxBucket); } catch (e) { return String(o.taxBucket); }
    }
    const reg = acctMap[o.accountId];
    if (reg && reg.taxBucket) {
      try { return normalizeTaxBucket(reg.taxBucket); } catch (e) { return String(reg.taxBucket); }
    }
    const idU = String(o.accountId || '').toUpperCase();
    if (idU.includes('ROTH') || idU.includes('HSA') || idU.includes('R401K')) return 'Tax-Free';
    if (idU.includes('TRAD') || idU.includes('T401K') || idU.includes('TIRA')) return 'Tax-Deferred';
    return 'Taxable';
  };

  // Optional same-day staleness guard
  if (p.requireSameDay && p.asOfDate && p.todayIso && String(p.asOfDate).slice(0, 10) !== String(p.todayIso).slice(0, 10)) {
    violations.push({
      code: 'STALE_TICKET_DATE',
      accountId: '',
      ticker: '',
      message: `Tickets generated for ${String(p.asOfDate).slice(0, 10)} do not match current date ${String(p.todayIso).slice(0, 10)}`
    });
  }

  // Filter strictly to executable security orders (shares > 0 or dollars > 0)
  const executable = rawOrders.filter(o => {
    if (!o || !o.ticker || String(o.ticker).toUpperCase().startsWith('CASH')) return false;
    const sh = parseFloat(o.shares !== undefined ? o.shares : o.sellShares) || 0;
    const d = parseFloat(o.limitReservedDollars !== undefined ? o.limitReservedDollars : (o.orderDollars !== undefined ? o.orderDollars : (o.estDollars !== undefined ? o.estDollars : o.estProceeds))) || 0;
    return sh > 0 || d > 0;
  });

  // Track per-account cash sufficiency for BUY orders
  const cashAvailMap = {};
  if (p.availCashByAcct && typeof p.availCashByAcct === 'object') {
    for (const [k, v] of Object.entries(p.availCashByAcct)) {
      cashAvailMap[k] = fromCents(toCents(parseFloat(v) || 0));
    }
  } else if (p.checkHoldingsCash) {
    for (const h of holdings) {
      if (h && h.accountId && (String(h.slotId || '').startsWith('CASH_') || String(h.ticker || '').toUpperCase().startsWith('CASH'))) {
        cashAvailMap[h.accountId] = fromCents(toCents((cashAvailMap[h.accountId] || 0) + (parseFloat(h.marketValue) || 0)));
      }
    }
    for (const o of executable) {
      const act = String(o.action || 'BUY').toUpperCase();
      if (act === 'SELL' && o.accountId && Object.prototype.hasOwnProperty.call(cashAvailMap, o.accountId)) {
        const proceeds = parseFloat(o.estDollars !== undefined ? o.estDollars : o.estProceeds) || 0;
        cashAvailMap[o.accountId] = fromCents(toCents(cashAvailMap[o.accountId] + proceeds));
      }
    }
  }

  const buySpendByAcct = {};
  const qualDisallowedInTaxable = new Set(['ITOT', 'AVLV', 'AVUV', 'SCHR', 'SCHP', 'IEF']);
  const taxPartnerTickers = new Set(['SCHB', 'SPTM', 'IXUS', 'SPDW', 'SPEM', 'DISV', 'FNDC']);
  const taxOnlyTickers = new Set(['VTI', 'VXUS', 'AVDV', 'SCHB', 'SPTM', 'SPDW', 'SPEM', 'FNDC', 'DFLV', 'DFSV']);

  for (const o of executable) {
    const tkr = String(o.ticker || '').trim().toUpperCase();
    const act = String(o.action || o.side || 'BUY').trim().toUpperCase();
    const acctId = String(o.accountId || '').trim();
    const bucket = resolveBucketForOrder(o);
    const px = parseFloat(o.price !== undefined ? o.price : o.livePrice) || 0;
    const pxSrc = String(o.priceSource || '').trim();
    const dAmt = parseFloat(o.limitReservedDollars !== undefined ? o.limitReservedDollars : (o.orderDollars !== undefined ? o.orderDollars : (o.estDollars !== undefined ? o.estDollars : o.estProceeds))) || 0;

    // 1. Account Phase 0 gate check
    const reg = acctMap[acctId];
    if (reg && reg.phase0Cleared === false) {
      violations.push({
        code: 'PHASE0_GATE_LOCKED',
        accountId: acctId,
        ticker: tkr,
        message: `Phase 0 Hard Gate is LOCKED on ${acctId}`
      });
    }

    // 2. Taxable SpecID 90d audit gate on SELL orders
    if (act === 'SELL' && bucket === 'Taxable' && specIdAudit && specIdAudit.isBlocked) {
      violations.push({
        code: 'SPECID_AUDIT_EXPIRED',
        accountId: acctId,
        ticker: tkr,
        message: `90-day SpecID audit expired (${specIdAudit.reason || 'Run Menu #14'})`
      });
    }

    // 2b. Monthly/sync independent reconciliation block on Taxable SELL orders
    if (act === 'SELL' && bucket === 'Taxable' && p.reconBlockActive && !p.allowSafeModeWithdrawal) {
      violations.push({
        code: 'RECON_MISMATCH_BLOCK',
        accountId: acctId,
        ticker: tkr,
        message: 'Taxable SELL blocked: unresolved cash/share reconciliation discrepancy (Run Menu #21).'
      });
    }

    // 3. Price validity & quote sanity guard
    if (px <= 0 || pxSrc === 'PRICE_UNAVAILABLE') {
      violations.push({
        code: 'PRICE_UNAVAILABLE',
        accountId: acctId,
        ticker: tkr,
        message: `Missing or non-positive execution price for ${tkr} in ${acctId}`
      });
    } else if (
      (p.enforceRefPriceSanity === true || pxSrc === 'GOOGLEFINANCE_LIVE' || pxSrc === 'LIVE_QUOTE') &&
      CONFIG.REFERENCE_PRICES && CONFIG.REFERENCE_PRICES[tkr] > 0
    ) {
      const refPx = CONFIG.REFERENCE_PRICES[tkr];
      const dev = Math.abs(px - refPx) / refPx;
      if (dev > maxRefDev) {
        violations.push({
          code: 'PRICE_SANITY_DEVIATION',
          accountId: acctId,
          ticker: tkr,
          message: `Price $${px.toFixed(2)} for ${tkr} deviates ${(dev * 100).toFixed(1)}% from reference $${refPx.toFixed(2)} (>${(maxRefDev * 100).toFixed(0)}%)`
        });
      }
    }

    // 4. SAFE_MODE invariant
    if (safeMode) {
      if (act === 'SELL' && bucket === 'Taxable' && !p.allowSafeModeWithdrawal) {
        violations.push({
          code: 'SAFE_MODE_NO_SELLS',
          accountId: acctId,
          ticker: tkr,
          message: `SAFE_MODE active: Taxable SELL of ${tkr} in ${acctId} is prohibited`
        });
      }
      if (act === 'BUY' && bucket === 'Taxable' && !['VTI', 'VXUS', 'AVDV'].includes(tkr)) {
        violations.push({
          code: 'SAFE_MODE_PRIMARY_ONLY',
          accountId: acctId,
          ticker: tkr,
          message: `SAFE_MODE active: Taxable partner/twin BUY of ${tkr} in ${acctId} is prohibited`
        });
      }
    }

    if (act === 'BUY') {
      buySpendByAcct[acctId] = fromCents(toCents((buySpendByAcct[acctId] || 0) + dAmt));

      // 5. Policy & bucket ticker location universe
      if (!isCorePolicyTicker(tkr)) {
        violations.push({
          code: 'POLICY_UNIVERSE_VIOLATION',
          accountId: acctId,
          ticker: tkr,
          message: `${tkr} is outside closed IPS core/partner/twin allowlist`
        });
      } else if (bucket === 'Taxable') {
        if (qualDisallowedInTaxable.has(tkr)) {
          violations.push({
            code: 'POLICY_LOCATION_VIOLATION',
            accountId: acctId,
            ticker: tkr,
            message: `Qualified-only ETF ${tkr} is prohibited in Taxable account ${acctId}`
          });
        }
        if (taxPartnerTickers.has(tkr) && !isPartnerVerified(tkr, policyParams, p.partnerVerification)) {
          violations.push({
            code: 'UNVERIFIED_PARTNER_TICKER',
            accountId: acctId,
            ticker: tkr,
            message: `Unverified harvest partner ${tkr} cannot be purchased in ${acctId}`
          });
        }
      } else if (bucket === 'Tax-Deferred' || bucket === 'Tax-Free') {
        if (taxOnlyTickers.has(tkr)) {
          violations.push({
            code: 'POLICY_LOCATION_VIOLATION',
            accountId: acctId,
            ticker: tkr,
            message: `Taxable-only ETF ${tkr} is prohibited in Qualified account ${acctId}`
          });
        }
        // 6. 30-day Qualified wash-sale rule (Rev. Rul. 2008-5)
        const idSet = Object.entries(CONFIG.INDEX_EQUIVALENCE_CLASSES || {})
          .filter(([, cls]) => cls === getIndexEquivalenceClass(tkr))
          .map(([sym]) => sym);
        const washHit = txns.find(t =>
          isTaxableSaleRow(t) &&
          idSet.includes(String(t.ticker || '').toUpperCase()) &&
          (t.type === 'SELL_LOSS' || t.type === 'SELL_UNRECONCILED') &&
          Math.abs(parseFloat(t.daysSinceTrade !== undefined ? t.daysSinceTrade : 0)) <= 30
        );
        if (washHit) {
          violations.push({
            code: 'QUALIFIED_30D_WASH_CONFLICT',
            accountId: acctId,
            ticker: tkr,
            message: `Qualified BUY of ${tkr} in ${acctId} conflicts with ${washHit.ticker} ${washHit.type} (${washHit.daysSinceTrade}d ago)`
          });
        }
      }

      // 7. Steady-state underwater lot routing guard (when Phase 4 OFF & SAFE_MODE OFF)
      if (bucket === 'Taxable' && !isPhase4Active && !safeMode && ['VTI', 'VXUS', 'AVDV', 'DFLV', 'DFSV'].includes(tkr)) {
        const hasUnderwater = holdings.some(h => {
          try {
            return normalizeTaxBucket(h.taxBucket) === 'Taxable' &&
              String(h.ticker || '').toUpperCase() === tkr &&
              (parseFloat(h.shares) || 0) > 0 &&
              parseFloat(h.unrealizedPct) <= underwaterLimit;
          } catch (e) { return false; }
        });
        if (hasUnderwater) {
          violations.push({
            code: 'UNDERWATER_PRIMARY_BUY',
            accountId: acctId,
            ticker: tkr,
            message: `Steady-state Taxable BUY of underwater ${tkr} without partner diversion`
          });
        }
      }

      // 8. Positive slot gap direction
      if (typeof o.slotGap === 'number' && !isNaN(o.slotGap) && o.slotGap < -1.00) {
        violations.push({
          code: 'OVERWEIGHT_SLOT_BUY',
          accountId: acctId,
          ticker: tkr,
          message: `BUY ${tkr} targets overweight slot (${o.slotGap.toFixed(2)})`
        });
      }
    }
  }

  // 9. Per-account settled cash sufficiency check
  for (const [acctId, spent] of Object.entries(buySpendByAcct)) {
    if (Object.prototype.hasOwnProperty.call(cashAvailMap, acctId)) {
      const avail = cashAvailMap[acctId];
      if (toCents(spent) > toCents(avail) + 5) {
        violations.push({
          code: 'CASH_OVERDRAW',
          accountId: acctId,
          ticker: '',
          message: `Account ${acctId} BUY total $${spent.toFixed(2)} exceeds available cash $${avail.toFixed(2)}`
        });
      }
    }
  }

  const canonicalOrders = executable.map(o => ({
    accountId: String(o.accountId || ''),
    action: String(o.action || 'BUY').toUpperCase(),
    ticker: String(o.ticker || '').toUpperCase(),
    shares: parseFloat(o.shares !== undefined ? o.shares : o.sellShares) || 0,
    limitPrice: parseFloat(o.limitPrice || o.limitSellPrice || 0) || 0,
    dollars: fromCents(toCents(parseFloat(o.limitReservedDollars || o.orderDollars || o.estDollars || o.estProceeds) || 0))
  }));

  const ticketHash = computeAuditSha256({
    engineVersion: CONFIG.VERSION,
    policyVersion: CONFIG.POLICY_VERSION,
    sourceEngine,
    safeMode,
    orders: canonicalOrders
  });

  return {
    passed: violations.length === 0,
    violations,
    checkedOrderCount: executable.length,
    engineVersion: CONFIG.VERSION,
    policyVersion: CONFIG.POLICY_VERSION,
    safeMode,
    ticketHash
  };
}

/**
 * Resolves statutory state marginal/capital-gains/Treasury-exemption rates across all 50 US states + DC (ENH-D5).
 */
function resolveStateTaxProfile(stateCode, taxYear) {
  const code = String(stateCode || 'FL').trim().toUpperCase();
  const yr = String(taxYear || (typeof resolveActiveTaxYear === 'function' ? resolveActiveTaxYear().activeTaxYear : '2026'));
  const resolved = resolveStatutoryTaxPack(yr);
  const pack = (resolved && resolved.pack) || {};
  const entry = pack.states && pack.states[code] ? pack.states[code] : null;
  if (!entry) {
    return {
      stateCode: code || 'FL',
      found: false,
      ordRate: 0,
      ltcgRate: 0,
      topRate: 0,
      treasuryExempt: true
    };
  }
  return {
    stateCode: code,
    found: true,
    ordRate: Number(entry.ordRate) || 0,
    ltcgRate: Number(entry.ltcgRate) || 0,
    topRate: entry.topRate !== undefined ? Number(entry.topRate) : (Number(entry.ordRate) || 0),
    treasuryExempt: entry.treasuryExempt !== false
  };
}

/**
 * Pure Zero-PII suffix scanner using a strict synthetic allowlist rule (...0000..0099, ...1234, ...5678, ...9999)
 * instead of embedding a real-suffix deny-list in repository code.
 */
function scanForNonSyntheticAccountSuffixes(text) {
  const str = String(text || '');
  const re = /\b(?:SCHW|FID|CHS|VANG|IBKR)-[A-Z0-9]+-\d{2,4}\b|\b(?:SCHW|FID|CHS)_[A-Z0-9]+_\d{2,4}\b|(?:\.\.\.|…)(?!00\d\d\b|1234\b|5678\b|9999\b)\d{4}\b/g;
  const matches = str.match(re) || [];
  return {
    clean: matches.length === 0,
    matchCount: matches.length,
    matches
  };
}

/**
 * v3.14.0 Hard-Secret Scanner (FULL_HOUSEHOLD operational gate):
 * Blocks credentialed SimpleFIN URLs, AI provider API keys, SSNs, and raw unmasked 8-12 digit
 * brokerage account numbers while permitting real account nicknames, masked last-4s (e.g. ...1234),
 * custodian account IDs, owner names, and exact financial figures.
 */
function scanForHardSecrets(text) {
  const str = String(text || '');
  const matches = [];
  const patterns = [
    /https?:\/\/[^\s'"`<>:@]+:[^\s'"`<>@]+@[^\s'"`<>]+/g,
    /\bsk-ant-[A-Za-z0-9_-]{8,}\b/g,
    /\bsk-proj-[A-Za-z0-9_-]{8,}\b/g,
    /\bsk-or-v1-[A-Za-z0-9_-]{8,}\b/g,
    /\bsk-[A-Za-z0-9_-]{20,}\b/g,
    /\bAIza[0-9A-Za-z_-]{16,}\b/g,
    /\bxai-[A-Za-z0-9_-]{8,}\b/g,
    /\b\d{3}-\d{2}-\d{4}\b/g,
    /\b[A-Z]\d{8,11}\b/g,
    /(?<![A-Za-z0-9_.-])(?!1[6-9]\d{8}(?![0-9]))\d{9,12}\b/g
  ];
  for (const re of patterns) {
    const found = str.match(re);
    if (found && found.length) matches.push(...found);
  }
  return {
    clean: matches.length === 0,
    matchCount: matches.length,
    matches
  };
}

/**
 * Strips hard secrets (credentialed URLs, API keys, SSNs) and masks raw 8-12 digit account numbers
 * to ...last4 while preserving full operational portfolio context for FULL_HOUSEHOLD AI Copilot/MCP.
 */
function maskUnredactedOperationalText(text) {
  let s = String(text === undefined || text === null ? '' : text);
  if (!s) return s;
  s = s.replace(/https?:\/\/[^\s'"`<>:@]+:[^\s'"`<>@]+@[^\s'"`<>]+/g, '[REDACTED_CREDENTIAL_URL]');
  s = s.replace(/\bsk-(?:ant|proj|or-v1)-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_API_KEY]');
  s = s.replace(/\bsk-[A-Za-z0-9_-]{20,}\b/g, '[REDACTED_API_KEY]');
  s = s.replace(/\bAIza[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_API_KEY]');
  s = s.replace(/\bxai-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_API_KEY]');
  s = s.replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_SSN]');
  s = s.replace(/\b[A-Z]\d{8,11}\b/g, (m) => '...' + m.slice(-4));
  s = s.replace(/(?<![A-Za-z0-9_.-])(?!1[6-9]\d{8}(?![0-9]))\d{9,12}\b/g, (m) => '...' + m.slice(-4));
  return s;
}

function maskUnredactedOperationalDeep(value, seen) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return maskUnredactedOperationalText(value);
  if (typeof value !== 'object') return value;
  const activeSeen = seen || new Set();
  if (activeSeen.has(value)) return '[Circular]';
  const nextSeen = new Set(activeSeen);
  nextSeen.add(value);
  if (Array.isArray(value)) return value.map(item => maskUnredactedOperationalDeep(item, nextSeen));
  const out = {};
  for (const key of Object.keys(value)) {
    if (/^(?:apiKey|simpleFinAccessUrl|MOBILE_CHECKIN_TOKEN)$/i.test(key) || /^AI_API_KEY_/i.test(key)) {
      out[key] = value[key] ? '[REDACTED_API_KEY]' : '';
    } else {
      out[key] = maskUnredactedOperationalDeep(value[key], nextSeen);
    }
  }
  return out;
}

/**
 * ENH-H6-04: Resolves typical dividend frequency and schedule template for an ETF ticker.
 */
function getTickerDistributionSchedule(ticker) {
  const t = String(ticker || '').trim().toUpperCase();
  const cal = CONFIG.ETF_DISTRIBUTION_CALENDAR || {};
  if (['SCHR', 'VGIT', 'IEF', 'SGOV', 'SCHP', 'BND', 'AGG'].includes(t)) {
    return Object.assign({ ticker: t, cadence: 'MONTHLY' }, cal.MONTHLY_FIXED_INCOME || { frequency: 12, exDay: 1, payDay: 6 });
  }
  return Object.assign({ ticker: t, cadence: 'QUARTERLY' }, cal.QUARTERLY_EQUITY || { frequency: 4, schedule: [] });
}

/**
 * U8 (UX-08 / v3.9.0): Searches the built-in Plain-English Investing Glossary.
 */
function getPlainEnglishGlossary(query, categoryFilter) {
  const q = String(query || '').trim().toLowerCase();
  const cat = String(categoryFilter || '').trim().toLowerCase();
  const all = Array.isArray(CONFIG.PLAIN_ENGLISH_GLOSSARY) ? CONFIG.PLAIN_ENGLISH_GLOSSARY : [];
  const items = all.filter(entry => {
    if (cat && String(entry.category || '').toLowerCase() !== cat) return false;
    if (!q) return true;
    const hay = `${entry.id} ${entry.term} ${entry.category} ${entry.plainDefinition} ${entry.whyItMatters}`.toLowerCase();
    return hay.includes(q);
  });
  const categories = Array.from(new Set(items.map(i => i.category)));
  return {
    query: String(query || ''),
    categoryFilter: String(categoryFilter || ''),
    totalTerms: all.length,
    matchCount: items.length,
    categories,
    items
  };
}

/**
 * Compares two semantic version strings (e.g., "3.10.0" vs "3.9.0") numerically by major.minor.patch.
 */
function compareEngineSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function isSemverAtLeast(versionStr, minVersionStr) {
  return compareEngineSemver(versionStr, minVersionStr) >= 0;
}

/**
 * R39-02: Resolves active tax year from ET calendar date of asOfDate (with explicit planningTaxYear override)
 * and flags AMBER TAX_YEAR_SETTING_STALE whenever configured HOUSEHOLD_CONFIG.taxYear < calendar year.
 */
function resolveActiveTaxYear(params) {
  const p = params || {};
  let calIso = '';
  if (p.asOfDate && /^\d{4}-\d{2}-\d{2}/.test(String(p.asOfDate))) {
    calIso = String(p.asOfDate).slice(0, 10);
  } else if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
    try {
      calIso = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd');
    } catch (e) { }
  }
  if (!/^\d{4}-\d{2}-\d{2}/.test(calIso)) {
    calIso = new Date().toISOString().slice(0, 10);
  }
  const calendarYear = calIso.slice(0, 4);
  const hh = p.householdConfig || (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG) || {};
  const configuredYearNum = parseInt(hh.taxYear || (CONFIG.HOUSEHOLD_CONFIG && CONFIG.HOUSEHOLD_CONFIG.taxYear) || calendarYear, 10);
  const calendarYearNum = parseInt(calendarYear, 10);

  const rawOverride = p.planningTaxYear !== undefined && p.planningTaxYear !== null && String(p.planningTaxYear).trim() !== ''
    ? String(p.planningTaxYear).trim()
    : (p.taxYear !== undefined && p.taxYear !== null && String(p.taxYear).trim() !== '' ? String(p.taxYear).trim() : '');
  const activeTaxYear = rawOverride || calendarYear;
  const taxYearSettingStale = isFinite(configuredYearNum) && isFinite(calendarYearNum) && configuredYearNum < calendarYearNum;

  return {
    activeTaxYear,
    calendarYear,
    configuredTaxYear: String(configuredYearNum || calendarYear),
    taxYearSettingStale,
    warningCode: taxYearSettingStale ? 'TAX_YEAR_SETTING_STALE' : '',
    warningMessage: taxYearSettingStale
      ? `AMBER: TAX_YEAR_SETTING_STALE — HOUSEHOLD_CONFIG.taxYear (${configuredYearNum}) is older than active calendar year ${calendarYear}.`
      : ''
  };
}

/**
 * OSS-08: Shared Required-Inputs Registry & Fail-Closed NEEDS_INPUT Zero-Dollar Contract.
 */
CONFIG.REQUIRED_PLANNER_INPUTS = {
  ESTIMATED_TAX_SAFE_HARBOR: [
    { key: 'priorYearTotalTaxUsd', label: "Last year's total tax (Form 1040 line 24)", source: 'POLICY', sensitive: true, defaultAllowed: false },
    { key: 'ytdPaymentsProvided', label: 'Federal withholding or estimated payments made this year', source: 'POLICY', sensitive: true, defaultAllowed: false },
    { key: 'priorYearAgiUsd', label: 'Prior-year AGI (Form 1040 line 11)', source: 'POLICY', sensitive: true, defaultAllowed: 'DEMO_ONLY' }
  ],
  CONTRIBUTION_ELIGIBILITY_HSA: [
    { key: 'hsaCoverageType', label: 'Health plan HSA qualification (Self HDHP, Family HDHP, Bronze/Catastrophic, or Not Qualified)', source: 'POLICY', sensitive: false, defaultAllowed: false }
  ],
  CONTRIBUTION_ELIGIBILITY_IRA: [
    { key: 'earnedIncomeUsd', label: 'W-2 wages or net self-employment earnings', source: 'HOUSEHOLD', sensitive: true, defaultAllowed: false }
  ],
  BACKDOOR_ROTH_PRO_RATA: [
    { key: 'traditionalIraBalanceUsd', label: 'Dec 31 Traditional / SEP / SIMPLE / Rollover IRA balance', source: 'LEDGER', sensitive: true, defaultAllowed: false }
  ],
  MULTI_YEAR_ROTH_GLIDEPATH: [
    { key: 'startTaxableUsd', label: 'Taxable portfolio balance', source: 'LEDGER', sensitive: true, defaultAllowed: 'DEMO_ONLY' },
    { key: 'startPreTaxUsd', label: 'Pre-tax retirement balance', source: 'LEDGER', sensitive: true, defaultAllowed: 'DEMO_ONLY' },
    { key: 'annualSpendingNeedUsd', label: 'Annual retirement spending goal', source: 'HOUSEHOLD', sensitive: true, defaultAllowed: 'DEMO_ONLY' }
  ]
};

/**
 * OSS-08: Hard regex guard forbidding $\d dollar figures inside any NEEDS_INPUT summary.
 */
function scrubNeedsInputSummaryDollars(text) {
  return String(text || '')
    .replace(/\$\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKmMbB])?/g, '[amount omitted until inputs entered]')
    .replace(/\$/g, '');
}

/**
 * OSS-08: Resolves required planner inputs, returning NEEDS_INPUT when any non-defaultable input is missing,
 * and flagging assumed[] + "Example numbers" badge when DEMO_ONLY defaults are used.
 */
function resolvePlannerInputs(plannerId, providedValues, options) {
  const opts = options || {};
  const specList = (CONFIG.REQUIRED_PLANNER_INPUTS && CONFIG.REQUIRED_PLANNER_INPUTS[plannerId]) || [];
  const src = providedValues || {};
  const isDemo = Boolean(opts.demoMode || opts.isDemoFixture);
  const values = {};
  const missing = [];
  const assumed = [];

  for (const spec of specList) {
    const raw = src[spec.key];
    const hasVal = raw !== undefined && raw !== null && String(raw).trim() !== '' && !(typeof raw === 'number' && isNaN(raw));
    if (hasVal) {
      values[spec.key] = raw;
    } else if (spec.defaultAllowed === 'DEMO_ONLY' && isDemo && opts.demoDefaults && opts.demoDefaults[spec.key] !== undefined) {
      values[spec.key] = opts.demoDefaults[spec.key];
      assumed.push({ key: spec.key, label: spec.label, exampleValue: opts.demoDefaults[spec.key] });
    } else if (spec.defaultAllowed === false && !(isDemo && opts.demoDefaults && opts.demoDefaults[spec.key] !== undefined)) {
      missing.push({ key: spec.key, label: spec.label, source: spec.source });
    } else if (isDemo && opts.demoDefaults && opts.demoDefaults[spec.key] !== undefined) {
      values[spec.key] = opts.demoDefaults[spec.key];
      assumed.push({ key: spec.key, label: spec.label, exampleValue: opts.demoDefaults[spec.key] });
    } else {
      missing.push({ key: spec.key, label: spec.label, source: spec.source });
    }
  }

  return {
    plannerId,
    status: missing.length > 0 ? 'NEEDS_INPUT' : (assumed.length > 0 && isDemo ? 'DEMO_EXAMPLE' : 'OK'),
    values,
    missing,
    assumed,
    badge: (isDemo || assumed.length > 0) ? 'Example numbers' : ''
  };
}

function _fmtMillionsLabel(valUsd) {
  const n = Math.max(0, parseFloat(valUsd) || 0);
  if (n >= 1000000) return `$${(n / 1000000).toFixed(2)}M`;
  return `$${Math.round(n / 1000)}k`;
}

/**
 * OSS-10: Resolves household Financial Independence (FI) capital targets & optional outside
 * net-worth / cashflow metadata (strictly excluded from ETF weights & trade ticket math).
 */
function resolveHouseholdFiAndOutsideContext(options) {
  const o = options || {};
  const hh = o.householdConfig || (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG) || {};
  const pol = o.policyParams || ((o.ss && typeof loadPolicyParams === 'function') ? loadPolicyParams(o.ss) : {}) || {};

  const spendingUsd = Math.max(0, parseFloat(hh.annualSpendingNeedUsd) || 0);
  let defaults;
  if (spendingUsd > 0) {
    const baseFromSpend = Math.round(spendingUsd * 25);
    defaults = {
      leanUsd: Math.round(baseFromSpend * 0.80),
      baseUsd: baseFromSpend,
      stressUsd: Math.round(baseFromSpend * 1.08),
      benchmarkUsd: Math.round(baseFromSpend * 1.15),
      tailUsd: Math.round(baseFromSpend * 1.33)
    };
  } else {
    defaults = {
      leanUsd: 2000000,
      baseUsd: 2500000,
      stressUsd: 2750000,
      benchmarkUsd: 3000000,
      tailUsd: 3500000
    };
  }

  const hhFi = hh.fiTargets && typeof hh.fiTargets === 'object' ? hh.fiTargets : {};
  const explicitBase = Math.max(0, parseFloat(pol.FI_TARGET_BASE_USD !== undefined ? pol.FI_TARGET_BASE_USD : hh.fiTargetBaseUsd) || 0);
  if (explicitBase > 0 && !hhFi.leanUsd) defaults.leanUsd = Math.round(explicitBase * 0.80);
  if (explicitBase > 0) defaults.baseUsd = Math.round(explicitBase);
  if (explicitBase > 0 && !hhFi.stressUsd) defaults.stressUsd = Math.round(explicitBase * 1.08);
  if (explicitBase > 0 && !hhFi.benchmarkUsd && !(parseFloat(pol.FI_TARGET_BENCHMARK_USD) > 0)) defaults.benchmarkUsd = Math.round(explicitBase * 1.15);
  if (explicitBase > 0 && !hhFi.tailUsd) defaults.tailUsd = Math.round(explicitBase * 1.33);

  const pick = (polKey, hhVal, fallback) => {
    const pv = parseFloat(pol[polKey]);
    if (isFinite(pv) && pv > 0) return Math.round(pv);
    const hv = parseFloat(hhVal);
    if (isFinite(hv) && hv > 0) return Math.round(hv);
    return Math.round(fallback);
  };

  const fiTargets = {
    leanUsd: pick('FI_TARGET_LEAN_USD', hhFi.leanUsd, defaults.leanUsd),
    baseUsd: pick('FI_TARGET_BASE_USD', hhFi.baseUsd, defaults.baseUsd),
    stressUsd: pick('FI_TARGET_STRESS_USD', hhFi.stressUsd, defaults.stressUsd),
    benchmarkUsd: pick('FI_TARGET_BENCHMARK_USD', hhFi.benchmarkUsd, defaults.benchmarkUsd),
    tailUsd: pick('FI_TARGET_TAIL_USD', hhFi.tailUsd, defaults.tailUsd)
  };
  const labels = {
    leanShort: _fmtMillionsLabel(fiTargets.leanUsd),
    baseShort: _fmtMillionsLabel(fiTargets.baseUsd),
    stressShort: _fmtMillionsLabel(fiTargets.stressUsd),
    benchmarkShort: _fmtMillionsLabel(fiTargets.benchmarkUsd),
    tailShort: _fmtMillionsLabel(fiTargets.tailUsd)
  };

  const outObj = hh.outsideAssetsAndCashflow && typeof hh.outsideAssetsAndCashflow === 'object' ? hh.outsideAssetsAndCashflow : {};
  const outsideNetWorthUsd = Number(Math.max(0, parseFloat(outObj.outsideNetWorthUsd !== undefined ? outObj.outsideNetWorthUsd : hh.outsideNetWorthUsd) || 0).toFixed(2));
  const monthlySurplusTargetUsd = Number(Math.max(0, parseFloat(outObj.monthlySurplusTargetUsd !== undefined ? outObj.monthlySurplusTargetUsd : hh.monthlySurplusTargetUsd) || 0).toFixed(2));

  return {
    fiTargets,
    labels,
    outsideNetWorthUsd,
    monthlySurplusTargetUsd,
    tradeEngineExcluded: true
  };
}






