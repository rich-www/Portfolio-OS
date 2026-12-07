/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 10: Interactive Staged Deployment Command Center & 1-Click Wave Ticket Engine (Tab 09)
 *
 * Turns a multi-month staged capital deployment plan (Waves 1-8) into live, self-adjusting,
 * limit-collar-safe, click-by-click custodian order tickets inside Google Sheets:
 * - Auto-detects next unfinished wave directly from live 03_Holdings_&_Lots positions & cash
 * - Supports on-demand pro-forma previewing of any future wave (1-8) prior to execution
 * - Sizes Schwab whole-share Limit orders via FLOOR(Alloc / Limit_Price) so collar reserves never exceed cash
 * - Automatically sweeps accrued SWVXX / SPAXX money-market interest across Waves 3-8
 * - Emits T-1 SWVXX mutual-fund liquidation & Emergency Floor transfer prep instructions
 */

/**
 * Fictional REFERENCE staged-deployment schedule (illustrative only — not any real household's plan).
 * Households supply their own schedule via LOCAL_HOUSEHOLD_JSON.stagedDeploymentWaves, or a private
 * bundle overlay may define PRIVATE_STAGED_WAVES (never shipped in the public repository).
 * Optional per-wave `prepNote` is appended to the T-1 prep instruction (e.g. 'post-holiday').
 */
const REFERENCE_STAGED_WAVES = [
  {
    wave: 1,
    waveId: 'WAVE_1',
    tradeDate: '2026-11-30',
    prepDate: '2026-11-29 / Pre-Market',
    weekdayLabel: 'Mon, Nov 30, 2026',
    title: 'HSA + Solo Roth + SCHP TIPS Ballast + 1/3 Roth Equity + Div Sweep',
    accountsSummary: 'ACCT-HSA-01, ACCT-R401K-01, ACCT-ROTH-01, ACCT-ROTH-02, ACCT-TAX-02 (Div)',
    plannedBonds: 40000,
    plannedEquities: 35000,
    holidayNote: 'Example: first full trading week after Thanksgiving; $0 Taxable CASH_P4 touched'
  },
  {
    wave: 2,
    waveId: 'WAVE_2',
    tradeDate: '2027-01-05',
    prepDate: 'Mon, Jan 4, 2027',
    weekdayLabel: 'Tue, Jan 5, 2027',
    title: 'Day 31+ Wash-Sale Clear: 100% SCHR Treasuries + 2/3 Roth Equity (AVUV)',
    accountsSummary: 'ACCT-T401K-01, ACCT-TRAD-02, ACCT-TRAD-01, ACCT-ROTH-01, ACCT-ROTH-02',
    plannedBonds: 55000,
    plannedEquities: 30000,
    holidayNote: 'Example: clears the 30-day wash-sale window after Wave 1 and the holiday weeks'
  },
  {
    wave: 3,
    waveId: 'WAVE_3',
    tradeDate: '2027-02-09',
    prepDate: 'Mon, Feb 8, 2027',
    weekdayLabel: 'Tue, Feb 9, 2027',
    title: 'Finish All 7 Qualified Accounts (AVLV + ITOT) + ACCT-TAX-02 Taxable',
    accountsSummary: 'ACCT-ROTH-02, ACCT-ROTH-01 (Qual 100% Done!) + ACCT-TAX-02',
    plannedBonds: 0,
    plannedEquities: 30000,
    holidayNote: 'Example: Primary Taxable P4 cash stays in MMF'
  },
  {
    wave: 4,
    waveId: 'WAVE_4',
    tradeDate: '2027-03-09',
    prepDate: 'Mon, Mar 8, 2027',
    weekdayLabel: 'Tue, Mar 9, 2027',
    title: 'Primary Taxable Tranche 1 of 5 (20% of P4 Cash -> VXUS / AVDV / VTI)',
    accountsSummary: 'ACCT-TAX-01 (Whole-Share Limit Orders)',
    plannedBonds: 0,
    plannedEquities: 30000,
    holidayNote: 'Example: sell tranche MMF on the prior business day'
  },
  {
    wave: 5,
    waveId: 'WAVE_5',
    tradeDate: '2027-04-13',
    prepDate: 'Mon, Apr 12, 2027',
    weekdayLabel: 'Tue, Apr 13, 2027',
    title: 'Primary Taxable Tranche 2 of 5 (25% of Rem P4 -> VXUS / AVDV / VTI)',
    accountsSummary: 'ACCT-TAX-01 + Q1 Menu #5 Qualified Drift Check',
    plannedBonds: 0,
    plannedEquities: 30000,
    holidayNote: 'Example: avoids quad-witching and holiday-shortened weeks'
  },
  {
    wave: 6,
    waveId: 'WAVE_6',
    tradeDate: '2027-05-11',
    prepDate: 'Mon, May 10, 2027',
    weekdayLabel: 'Tue, May 11, 2027',
    title: 'Primary Taxable Tranche 3 of 5 (33.3% of Rem P4 -> VXUS / AVDV / VTI)',
    accountsSummary: 'ACCT-TAX-01 (Whole-Share Limit Orders)',
    plannedBonds: 0,
    plannedEquities: 30000,
    holidayNote: 'Example: full US & European session overlap'
  },
  {
    wave: 7,
    waveId: 'WAVE_7',
    tradeDate: '2027-06-08',
    prepDate: 'Mon, Jun 7, 2027',
    weekdayLabel: 'Tue, Jun 8, 2027',
    title: 'Primary Taxable Tranche 4 of 5 (50% of Rem P4 -> VXUS / AVDV / VTI)',
    accountsSummary: 'ACCT-TAX-01 (Whole-Share Limit Orders)',
    plannedBonds: 0,
    plannedEquities: 30000,
    holidayNote: 'Example: sell tranche MMF on the prior business day'
  },
  {
    wave: 8,
    waveId: 'WAVE_8',
    tradeDate: '2027-07-13',
    prepDate: 'Mon, Jul 12, 2027',
    weekdayLabel: 'Tue, Jul 13, 2027',
    title: 'Primary Taxable Final Tranche 5 of 5 (100% of Rem P4 -> VXUS / AVDV / VTI)',
    accountsSummary: 'ACCT-TAX-01 + Q2 Menu #5 Final Household Snap',
    plannedBonds: 0,
    plannedEquities: 30000,
    holidayNote: 'Example: final tranche; auto-stamps LAST_PHASE4_TRANCHE_DATE!'
  }
];

// Private overlay (if bundled) wins; otherwise the fictional reference schedule is used.
const DEFAULT_STAGED_WAVES = (typeof PRIVATE_STAGED_WAVES !== 'undefined' && Array.isArray(PRIVATE_STAGED_WAVES) && PRIVATE_STAGED_WAVES.length > 0)
  ? PRIVATE_STAGED_WAVES
  : REFERENCE_STAGED_WAVES;

// Primary-taxable CASH_P4 balance below which Waves 4..8 count as COMPLETED (11-account topology).
// Fictional reference ladder; a private overlay may supply PRIVATE_P4_CASH_DONE_THRESHOLDS.
const REFERENCE_P4_CASH_DONE_THRESHOLDS = [481400, 374800, 268300, 157800, 1000];
const P4_CASH_DONE_THRESHOLDS = (typeof PRIVATE_P4_CASH_DONE_THRESHOLDS !== 'undefined' && Array.isArray(PRIVATE_P4_CASH_DONE_THRESHOLDS) && PRIVATE_P4_CASH_DONE_THRESHOLDS.length === 5)
  ? PRIVATE_P4_CASH_DONE_THRESHOLDS
  : REFERENCE_P4_CASH_DONE_THRESHOLDS;

/**
 * Display helpers derived from a wave definition (replaces hardcoded per-wave calendar strings).
 * e.g. prepDate 'Mon, Jan 4, 2027' -> 'Mon Jan 4'; tradeDate ISO -> 'Tue Jan 5' / 'Tue, Jan 5, 2027' / 'Jan 5'.
 */
function _stagedWaveDateText(waveDef) {
  const w = waveDef || {};
  const wdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const iso = /^\d{4}-\d{2}-\d{2}/.test(String(w.tradeDate || '')) ? String(w.tradeDate).slice(0, 10) : '';
  const dt = iso ? new Date(iso + 'T12:00:00Z') : null;
  const ok = dt && !isNaN(dt.getTime());
  const prepLabel = String(w.prepDate || '');
  const prepMatch = prepLabel.match(/^([A-Z][a-z]{2}),\s*([A-Z][a-z]{2})\s+(\d{1,2})/);
  return {
    tradeIso: iso,
    tradeShort: ok ? `${wdays[dt.getUTCDay()]} ${mons[dt.getUTCMonth()]} ${dt.getUTCDate()}` : 'Trade Day',
    tradeLong: ok ? `${wdays[dt.getUTCDay()]}, ${mons[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}` : 'Trade Day',
    tradeMonDay: ok ? `${mons[dt.getUTCMonth()]} ${dt.getUTCDate()}` : 'Trade Day',
    prepShort: prepMatch ? `${prepMatch[1]} ${prepMatch[2]} ${prepMatch[3]}` : '1 B-Day Prior',
    prepNote: w.prepNote ? String(w.prepNote) : ''
  };
}

function _replaceSyntheticIdsWithRoles(text, roles) {
  if (!roles || !text) return text;
  const map = {
    'ACCT-HSA-01': roles.hsa,
    'ACCT-R401K-01': roles.soloRoth,
    'ACCT-T401K-01': roles.soloTrad,
    'ACCT-ROTH-01': roles.rothIraB,
    'ACCT-ROTH-02': roles.rothIraA,
    'ACCT-TRAD-01': roles.tradIraB,
    'ACCT-TRAD-02': roles.tradIraA,
    'ACCT-TAX-01': roles.taxPrimaryP4,
    'ACCT-TAX-02': roles.taxDcaFrac,
    'ACCT-EMERG-01': roles.emergBank,
    'ACCT-EMERG-02': roles.emergBrk
  };
  let out = String(text);
  for (const [syn, real] of Object.entries(map)) {
    if (real) out = out.split(syn).join(real);
  }
  return out;
}

function getStagedWaveDefinitions(accountsList, options) {
  const opts = options || {};
  let baseWaves = DEFAULT_STAGED_WAVES;
  if (Array.isArray(opts.stagedDeploymentWaves) && opts.stagedDeploymentWaves.length > 0) {
    baseWaves = opts.stagedDeploymentWaves;
  } else {
    try {
      let localObj = null;
      if (opts.localHouseholdJson) {
        localObj = typeof opts.localHouseholdJson === 'string'
          ? JSON.parse(opts.localHouseholdJson)
          : opts.localHouseholdJson;
      } else if (opts.propsStore && opts.propsStore.LOCAL_HOUSEHOLD_JSON) {
        localObj = typeof opts.propsStore.LOCAL_HOUSEHOLD_JSON === 'string'
          ? JSON.parse(opts.propsStore.LOCAL_HOUSEHOLD_JSON)
          : opts.propsStore.LOCAL_HOUSEHOLD_JSON;
      } else if (typeof PropertiesService !== 'undefined') {
        const raw = PropertiesService.getScriptProperties().getProperty('LOCAL_HOUSEHOLD_JSON');
        if (raw) localObj = JSON.parse(raw);
      }
      if (localObj && Array.isArray(localObj.stagedDeploymentWaves) && localObj.stagedDeploymentWaves.length > 0) {
        baseWaves = localObj.stagedDeploymentWaves;
      }
    } catch (e) { }
  }
  const roles = (typeof resolveHouseholdAccountRoles === 'function')
    ? resolveHouseholdAccountRoles(accountsList)
    : null;
  if (!roles) return baseWaves;
  return baseWaves.map(w => {
    const scrub = (s) => (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(s) : s);
    return Object.assign({}, w, {
      title: scrub(_replaceSyntheticIdsWithRoles(w.title, roles)),
      accountsSummary: scrub(_replaceSyntheticIdsWithRoles(w.accountsSummary, roles))
    });
  });
}

function _computePhase5DateInfo(lastTradeDateIso) {
  const baseStr = /^\d{4}-\d{2}-\d{2}/.test(String(lastTradeDateIso || '').trim())
    ? String(lastTradeDateIso).trim().slice(0, 10)
    : String((DEFAULT_STAGED_WAVES[DEFAULT_STAGED_WAVES.length - 1] || {}).tradeDate || '').slice(0, 10);
  const dt = new Date(baseStr + 'T12:00:00Z');
  if (isNaN(dt.getTime())) {
    return { iso: '', displayLabel: 'Day 31 after final wave', shortUpper: 'DAY 31' };
  }
  dt.setUTCDate(dt.getUTCDate() + 31);
  const iso = dt.toISOString().slice(0, 10);
  const wdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const wd = wdays[dt.getUTCDay()];
  const mon = mons[dt.getUTCMonth()];
  const day = dt.getUTCDate();
  const yr = dt.getUTCFullYear();
  return {
    iso,
    displayLabel: `${wd}, ${mon} ${day}, ${yr}`,
    shortUpper: `${mon.toUpperCase()} ${day}`
  };
}

/**
 * Evaluates live completion status of all configured staged waves directly from 03_Holdings_&_Lots.
 */
function evaluateStagedWaveStatuses(holdings, accounts, options) {
  const waves = getStagedWaveDefinitions(accounts, options);
  const hList = holdings || [];
  const roles = (typeof resolveHouseholdAccountRoles === 'function')
    ? resolveHouseholdAccountRoles(accounts)
    : {
      hsa: 'ACCT-HSA-01', soloRoth: 'ACCT-R401K-01', soloTrad: 'ACCT-T401K-01',
      rothIraB: 'ACCT-ROTH-01', rothIraA: 'ACCT-ROTH-02', tradIraB: 'ACCT-TRAD-01', tradIraA: 'ACCT-TRAD-02',
      taxPrimaryP4: 'ACCT-TAX-01', taxDcaFrac: 'ACCT-TAX-02', hasFull11Topology: false
    };

  const posMv = (acctId, tkr) => hList
    .filter(h => h.accountId === acctId && (!tkr || h.ticker === tkr) && !String(h.slotId || '').startsWith('CASH_'))
    .reduce((s, h) => s + (h.marketValue || 0), 0);
  const acctCash = (acctId) => hList
    .filter(h => h.accountId === acctId && String(h.slotId || '').startsWith('CASH_'))
    .reduce((s, h) => s + (h.marketValue || 0), 0);
  const acctP4 = (acctId) => hList
    .filter(h => h.accountId === acctId && h.slotId === 'CASH_P4')
    .reduce((s, h) => s + (h.marketValue || 0), 0);

  const completedFlags = [];
  if (roles.hasFull11Topology) {
    const w1Done = posMv(roles.hsa, 'AVUV') > 5000 && posMv(roles.rothIraB, 'SCHP') > 50000 && posMv(roles.rothIraA, 'AVLV') > 10000;
    const w2Done = w1Done && posMv(roles.tradIraB, 'SCHR') > 50000 && posMv(roles.rothIraA, 'AVUV') > 50000;
    const w3Done = w2Done && acctCash(roles.rothIraB) < 1500 && acctCash(roles.rothIraA) < 1500 && acctP4(roles.taxDcaFrac) < 1000;
    const taxP4Cash = acctP4(roles.taxPrimaryP4);
    const taxP4Eq = posMv(roles.taxPrimaryP4, null);
    const ladder = P4_CASH_DONE_THRESHOLDS;
    const w4Done = w3Done && taxP4Eq > 80000 && taxP4Cash < ladder[0];
    const w5Done = w4Done && taxP4Cash < ladder[1];
    const w6Done = w5Done && taxP4Cash < ladder[2];
    const w7Done = w6Done && taxP4Cash < ladder[3];
    const w8Done = w7Done && taxP4Cash < ladder[4];
    completedFlags.push(w1Done, w2Done, w3Done, w4Done, w5Done, w6Done, w7Done, w8Done);
  } else {
    // Generic open-source fallback for custom account registries
    const qualCash = hList.filter(h => ['Tax-Deferred', 'Tax-Free'].includes(normalizeTaxBucket(h.taxBucket)) && String(h.slotId || '').startsWith('CASH_')).reduce((s, h) => s + (h.marketValue || 0), 0);
    const taxP4 = hList.filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.slotId === 'CASH_P4').reduce((s, h) => s + (h.marketValue || 0), 0);
    const qualInvested = hList.filter(h => ['Tax-Deferred', 'Tax-Free'].includes(normalizeTaxBucket(h.taxBucket)) && !String(h.slotId || '').startsWith('CASH_')).reduce((s, h) => s + (h.marketValue || 0), 0);
    const w1 = qualInvested > 50000;
    const w2 = w1 && qualCash < 150000;
    const w3 = w2 && qualCash < 2000;
    completedFlags.push(w1, w2, w3, w3 && taxP4 < 550000, w3 && taxP4 < 420000, w3 && taxP4 < 280000, w3 && taxP4 < 140000, w3 && taxP4 < 1000);
  }

  // R320-14: an incomplete wave whose tradeDate has passed is OVERDUE_VERIFY_FILLS (fills may already exist at the
  // brokerage but not yet in Tab 03). Raw `status` stays NEXT DUE/SCHEDULED for Tab 09 Col E formulas/formatting.
  const asOfIso = options && options.asOfDate ? String(options.asOfDate).slice(0, 10) : '';
  let nextDueWave = null;
  const statuses = waves.map((w, idx) => {
    const isDone = Boolean(completedFlags[idx]);
    let status = 'SCHEDULED';
    if (isDone) {
      status = 'COMPLETED';
    } else if (nextDueWave === null) {
      status = 'NEXT DUE';
      nextDueWave = w.wave;
    }
    const overdue = isStagedWaveOverdue(w, isDone, asOfIso);
    return Object.assign({}, w, { completed: isDone, status, overdue, executionStatus: overdue ? 'OVERDUE_VERIFY_FILLS' : status });
  });

  const waveCount = waves.length || 8;
  const activeFlags = waves.map((_, idx) => Boolean(completedFlags[idx]));
  if (nextDueWave === null) nextDueWave = (waves[waves.length - 1] && waves[waves.length - 1].wave) || waveCount;
  return {
    waves: statuses,
    nextDueWave,
    overdueWaveNumbers: statuses.filter(s => s.overdue).map(s => s.wave),
    allComplete: activeFlags.length > 0 && activeFlags.every(Boolean),
    completedCount: activeFlags.filter(Boolean).length
  };
}

/** R320-14: True when an incomplete wave's ISO tradeDate is strictly before the evaluation date. */
function isStagedWaveOverdue(waveDef, isCompleted, asOfIso) {
  if (isCompleted || !waveDef) return false;
  const tradeIso = String(waveDef.tradeDate || '').trim();
  const evalIso = String(asOfIso || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(tradeIso) && /^\d{4}-\d{2}-\d{2}$/.test(evalIso) && evalIso > tradeIso;
}

/**
 * CT-01: Single source of truth for Tab 09 Column E (E8:E16).
 * Writes plain string values from evaluateStagedWaveStatuses() — zero formulas.
 */
function refreshStagedWaveStatusColumn(ss, options) {
  const opts = options || {};
  const targetSs = ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const sheet = opts.sheet || (targetSs && targetSs.getSheetByName ? targetSs.getSheetByName(CONFIG.TABS.STAGED_DEPLOYMENT_PLAN) : null);
  if (!sheet) return { updated: false, reason: 'NO_SHEET' };

  let accounts = Array.isArray(opts.accounts) && opts.accounts.length > 0 ? opts.accounts : null;
  if (!accounts && targetSs && targetSs.getSheetByName && typeof _getRegisteredAccounts === 'function') {
    const aSh = targetSs.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
    if (aSh) accounts = _getRegisteredAccounts(aSh);
  }
  if (!accounts || !accounts.length) {
    accounts = typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS;
  }

  let holdings = Array.isArray(opts.holdings) ? opts.holdings : null;
  if (!holdings && targetSs && targetSs.getSheetByName && typeof _getLiveHoldings === 'function') {
    const hSh = targetSs.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
    if (hSh) holdings = _getLiveHoldings(hSh);
  }
  if (!Array.isArray(holdings)) holdings = [];

  const statusEval = opts.statusEval || evaluateStagedWaveStatuses(holdings, accounts, opts);
  const evalWaves = Array.isArray(statusEval.waves) ? statusEval.waves : [];
  const colValues = [];
  for (let i = 0; i < 8; i++) {
    colValues.push([i < evalWaves.length ? String(evalWaves[i].status || 'SCHEDULED') : '']);
  }
  const lastWave = evalWaves[evalWaves.length - 1];
  const p5Info = _computePhase5DateInfo(lastWave ? lastWave.tradeDate : '');
  const p5Status = statusEval.allComplete
    ? `READY ON ${p5Info.shortUpper}`
    : `AWAITING WAVE ${(lastWave && lastWave.wave) || evalWaves.length || 8}`;
  colValues.push([p5Status]);

  sheet.getRange(8, 5, 9, 1).setValues(colValues);
  return {
    updated: true,
    statuses: evalWaves.map(w => w.status),
    phase5Status: p5Status,
    statusEval
  };
}

/**
 * FIX-09-1: Pure Ticket Computation Entry Point (NEVER mutates any Google Sheet).
 */
function computeWaveTickets(requestedWaveNum, opts) {
  const o = opts || {};
  const ss = o.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const holdingsSheet = ss && ss.getSheetByName ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const accountsSheet = ss && ss.getSheetByName ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const txnsSheet = ss && ss.getSheetByName ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null;

  const holdings = o.holdings || (holdingsSheet ? _getLiveHoldings(holdingsSheet) : []);
  const accounts = o.accounts ||
    (accountsSheet && typeof _getRegisteredAccounts === 'function'
      ? _getRegisteredAccounts(accountsSheet)
      : (typeof getEffectiveDefaultAccounts === 'function' ? getEffectiveDefaultAccounts() : CONFIG.DEFAULT_ACCOUNTS));
  const txns = o.txns || (txnsSheet && typeof _getRecentTransactions === 'function' ? _getRecentTransactions(txnsSheet) : []);

  return computeStagedWaveExecutionPlan({
    requestedWave: requestedWaveNum,
    holdings,
    accounts,
    txns,
    prices: o.prices || null,
    quotes: o.quotes || null,
    policyParams: o.policyParams || null,
    asOfDate: o.asOfDate || null,
    executionGuardDate: o.executionGuardDate || null,
    nowDate: o.nowDate || null,
    ss
  });
}

/**
 * Interactive / Automated Entry Point: Generates step-by-step tickets for a requested wave
 * (or auto-detects the next unfinished wave when requestedWaveNum is null/blank) and writes to Tab 09.
 */
function runStagedWaveTicketGenerator(requestedWaveNum, mockContext) {
  const ss = mockContext ? null : SpreadsheetApp.getActiveSpreadsheet();
  const holdingsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const accountsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  const txnsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);

  let stagedSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.STAGED_DEPLOYMENT_PLAN);
  if (!mockContext && !stagedSheet && ss) {
    stagedSheet = ss.insertSheet(CONFIG.TABS.STAGED_DEPLOYMENT_PLAN);
    stagedSheet.setTabColor(CONFIG.COLORS.LAYER2_ENGINE);
    if (typeof _buildStagedDeploymentPlanTab === 'function') {
      _buildStagedDeploymentPlanTab(stagedSheet);
    }
  }

  const holdings = mockContext ? mockContext.holdings : _getLiveHoldings(holdingsSheet);
  const accounts = mockContext && mockContext.accounts
    ? mockContext.accounts
    : (accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : (typeof getEffectiveDefaultAccounts === 'function' ? getEffectiveDefaultAccounts() : CONFIG.DEFAULT_ACCOUNTS));
  const txns = mockContext && mockContext.txns
    ? mockContext.txns
    : (txnsSheet && typeof _getRecentTransactions === 'function' ? _getRecentTransactions(txnsSheet) : []);

  // M11: If running live and Wave 8 has completed while LAST_PHASE4_TRANCHE_DATE is still blank, auto-stamp Wave 8 tradeDate!
  if (!mockContext && ss && typeof _getPolicyParamString === 'function' && typeof _updatePolicyParamValue === 'function') {
    try {
      const liveEval = evaluateStagedWaveStatuses(holdings, accounts);
      const w8 = liveEval && liveEval.waves && liveEval.waves[7];
      if (w8 && w8.completed && w8.tradeDate && !_getPolicyParamString(ss, 'LAST_PHASE4_TRANCHE_DATE', '')) {
        _updatePolicyParamValue(ss, 'LAST_PHASE4_TRANCHE_DATE', w8.tradeDate);
      }
    } catch (e) { }
  }

  const plan = computeStagedWaveExecutionPlan({
    requestedWave: requestedWaveNum,
    holdings,
    accounts,
    txns,
    prices: mockContext && mockContext.prices ? mockContext.prices : null,
    quotes: mockContext && mockContext.quotes ? mockContext.quotes : null,
    policyParams: mockContext && mockContext.policyParams ? mockContext.policyParams : null,
    asOfDate: mockContext && mockContext.asOfDate ? mockContext.asOfDate : null,
    ss
  });

  if (stagedSheet) {
    renderWaveTicketsToSheet(stagedSheet, plan);
  }

  return plan;
}

function _getEtDateIso(dtObj) {
  const dt = dtObj || new Date();
  try {
    if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
      return Utilities.formatDate(dt, 'America/New_York', 'yyyy-MM-dd');
    }
    return dt.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  } catch (e) {
    return dt.toISOString().slice(0, 10);
  }
}

function _getEtTimestampLabel(dtObj) {
  const dt = dtObj || new Date();
  try {
    if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
      return Utilities.formatDate(dt, 'America/New_York', 'yyyy-MM-dd HH:mm') + ' ET';
    }
  } catch (e) { }
  return dt.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

function _buildCompletedWaveRecapRows(waveNum, waveDef, rawHoldings, accounts, txns) {
  const roles = (typeof resolveHouseholdAccountRoles === 'function')
    ? resolveHouseholdAccountRoles(accounts)
    : {
      hsa: 'ACCT-HSA-01', soloRoth: 'ACCT-R401K-01', soloTrad: 'ACCT-T401K-01',
      rothIraB: 'ACCT-ROTH-01', rothIraA: 'ACCT-ROTH-02', tradIraB: 'ACCT-TRAD-01', tradIraA: 'ACCT-TRAD-02',
      taxPrimaryP4: 'ACCT-TAX-01', taxDcaFrac: 'ACCT-TAX-02'
    };

  const waveScopeMap = {
    1: [
      { accountId: roles.hsa, ticker: 'AVUV' },
      { accountId: roles.soloRoth, ticker: 'AVUV' },
      { accountId: roles.rothIraB, ticker: 'SCHP' },
      { accountId: roles.rothIraB, ticker: 'AVLV' },
      { accountId: roles.rothIraA, ticker: 'AVLV' },
      { accountId: roles.taxDcaFrac, ticker: 'VTI' }
    ],
    2: [
      { accountId: roles.soloTrad, ticker: 'SCHR' },
      { accountId: roles.tradIraA, ticker: 'SCHR' },
      { accountId: roles.tradIraB, ticker: 'SCHR' },
      { accountId: roles.rothIraB, ticker: 'SCHR' },
      { accountId: roles.rothIraA, ticker: 'AVUV' }
    ],
    3: [
      { accountId: roles.rothIraB, ticker: 'AVLV' },
      { accountId: roles.rothIraA, ticker: 'AVLV' },
      { accountId: roles.rothIraA, ticker: 'ITOT' },
      { accountId: roles.taxDcaFrac, ticker: 'VTI' },
      { accountId: roles.taxDcaFrac, ticker: 'VXUS' },
      { accountId: roles.taxDcaFrac, ticker: 'AVDV' }
    ]
  };
  const scopePairs = waveScopeMap[waveNum] || [
    { accountId: roles.taxPrimaryP4, ticker: 'VXUS' },
    { accountId: roles.taxPrimaryP4, ticker: 'AVDV' },
    { accountId: roles.taxPrimaryP4, ticker: 'VTI' }
  ];

  const scopedAcctSet = new Set(scopePairs.map(p => p.accountId).filter(Boolean));
  const getMaskedAcct = (acctId) => {
    const reg = (accounts || []).find(a => a.accountId === acctId);
    const sfx = (typeof maskAccountSuffix === 'function')
      ? maskAccountSuffix(reg ? reg.accountNumber : '', acctId)
      : ('\u2026' + String(acctId || '').slice(-4));
    return `${reg ? reg.custodian : 'Account'} (${sfx})`;
  };

  const recapRows = [];
  const coveredPairs = new Set();
  const tradeDt = waveDef && waveDef.tradeDate ? waveDef.tradeDate : '';

  // 1. Pull matching settled BUY fills from 61d transactions around tradeDate
  for (const t of (txns || [])) {
    if (!t || (t.type !== 'BUY' && t.type !== 'DRIP_BUY')) continue;
    const tkr = String(t.ticker || '').toUpperCase();
    if (!tkr || tkr.startsWith('CASH')) continue;
    const tDt = t.tradeDate instanceof Date ? t.tradeDate.toISOString().slice(0, 10) : String(t.tradeDate || '').slice(0, 10);
    const diffD = (tradeDt && tDt) ? Math.abs(_diffCalendarDaysIso(tradeDt, tDt)) : 99;
    const inAcct = scopedAcctSet.has(t.accountId);
    const matchesPair = scopePairs.some(p => p.accountId === t.accountId && p.ticker === tkr);
    if ((inAcct && diffD <= 5) || matchesPair) {
      coveredPairs.add(`${t.accountId}|${tkr}`);
      const slot = resolveSlotIdForTicker(tkr);
      recapRows.push({
        recapLabel: `Settled ${tDt || tradeDt}`,
        accountId: t.accountId,
        accountLabel: getMaskedAcct(t.accountId),
        ticker: tkr,
        slotId: slot,
        isFi: slot.startsWith('FI_'),
        shares: parseFloat(t.shares) || 0,
        dollars: Math.abs(parseFloat(t.amount) || 0),
        source: 'Tab 04 Settled Fill',
        note: `Verified ${t.type} in ${getMaskedAcct(t.accountId)}`
      });
    }
  }

  // 2. Supplement from current Tab 03 holdings (handles Qualified SIMPLEFIN_AGG or >61d waves cleanly)
  for (const pair of scopePairs) {
    if (!pair.accountId) continue;
    const key = `${pair.accountId}|${pair.ticker}`;
    if (coveredPairs.has(key)) continue;
    const matchingLots = (rawHoldings || []).filter(h =>
      h.accountId === pair.accountId &&
      String(h.ticker || '').toUpperCase() === pair.ticker &&
      !String(h.slotId || '').startsWith('CASH_') &&
      (h.marketValue || 0) > 100
    );
    if (matchingLots.length > 0) {
      const sh = matchingLots.reduce((s, h) => s + (parseFloat(h.shares) || 0), 0);
      const mv = fromCents(matchingLots.reduce((s, h) => s + toCents(h.marketValue || 0), 0));
      const slot = resolveSlotIdForTicker(pair.ticker);
      recapRows.push({
        recapLabel: 'Held Position',
        accountId: pair.accountId,
        accountLabel: getMaskedAcct(pair.accountId),
        ticker: pair.ticker,
        slotId: slot,
        isFi: slot.startsWith('FI_'),
        shares: sh,
        dollars: mv,
        source: 'Tab 03 Live Holding',
        note: 'Wave completed — settled position confirmed on Tab 03 (0 executable orders remaining)'
      });
    }
  }

  return recapRows;
}

/**
 * Pure Deterministic Staged Wave Order Generator (Waves 1-8).
 * Supports COMPLETED_RECAP, NEXT_DUE_LIVE, and FUTURE_PREVIEW states with Plan <-> Tickets reconciliation.
 */
function computeStagedWaveExecutionPlan(params) {
  const p = params || {};
  const accounts = p.accounts || CONFIG.DEFAULT_ACCOUNTS || [];
  const txns = p.txns || [];
  const rawHoldings = (p.holdings || []).map(h => Object.assign({}, h));
  const statusEval = evaluateStagedWaveStatuses(rawHoldings, accounts);
  const policyParams = loadPolicyParams(p.ss, p.policyParams);
  const safeMode = Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));

  const explicitWaveRequested = Boolean(p.requestedWave && p.requestedWave >= 1 && p.requestedWave <= 8);
  const targetWave = explicitWaveRequested
    ? Math.floor(p.requestedWave)
    : statusEval.nextDueWave;

  const waveDef = statusEval.waves.find(w => w.wave === targetWave) || DEFAULT_STAGED_WAVES[targetWave - 1];
  const isCompletedWave = Boolean(waveDef && waveDef.completed) || (targetWave < statusEval.nextDueWave);
  const isFuturePreview = !isCompletedWave && (targetWave > statusEval.nextDueWave);
  const renderState = isCompletedWave ? 'COMPLETED_RECAP' : (isFuturePreview ? 'FUTURE_PREVIEW' : 'NEXT_DUE_LIVE');

  const nowDate = p.nowDate || new Date();
  const realTodayEtIso = _getEtDateIso(nowDate);
  const generatedDateIso = p.asOfDate ? String(p.asOfDate).slice(0, 10) : realTodayEtIso;
  const generatedAtLabel = `${_getEtTimestampLabel(nowDate)} · v${CONFIG.VERSION} · ${p.prices ? 'Explicit Quotes' : 'CFG_LIVE_PRICES'}`;

  const baseWindowStatus = _getEtTradingWindowStatus(nowDate);
  let windowStatus = baseWindowStatus;
  if (renderState === 'COMPLETED_RECAP') {
    windowStatus = {
      code: 'COMPLETED_RECAP',
      label: `WAVE ${targetWave} COMPLETED — Read-only settled Fill Recap below. Zero executable orders remain for this wave.`,
      bg: '#d9ead3',
      fg: '#274e13'
    };
  } else if (renderState === 'FUTURE_PREVIEW') {
    windowStatus = {
      code: 'FUTURE_PREVIEW',
      label: `PREVIEW ONLY (Wave ${targetWave} Scheduled ${waveDef ? waveDef.weekdayLabel : ''}) — Pro-forma estimate, NOT for execution today!`,
      bg: '#f3f4f6',
      fg: '#374151'
    };
  } else if (generatedDateIso !== realTodayEtIso) {
    const waveLbl = typeof getMenuLabel === 'function' ? getMenuLabel('GET_WAVE_ORDERS', "Get today's wave orders") : "Get today's wave orders";
    windowStatus = {
      code: 'STALE_TICKETS',
      label: `STALE TICKETS (Generated ${generatedDateIso} vs Today ${realTodayEtIso}) — Re-run ${waveLbl} before placing any order!`,
      bg: '#f4cccc',
      fg: '#990000'
    };
  }

  // R320-14: Past-due incomplete wave => OVERDUE_VERIFY_FILLS. The guard date is the LATER of the requested
  // asOfDate (defaults to real ET today) and the caller's engine date (`executionGuardDate`), so a back-dated
  // model/MCP request can never re-open executable broker specs.
  const guardDateIso = [generatedDateIso, p.executionGuardDate ? String(p.executionGuardDate).slice(0, 10) : '']
    .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop() || generatedDateIso;
  const overdueVerifyFills = renderState !== 'COMPLETED_RECAP' && isStagedWaveOverdue(waveDef, false, guardDateIso);
  if (overdueVerifyFills) {
    windowStatus = {
      code: 'OVERDUE_VERIFY_FILLS',
      label: `WAVE ${targetWave} PAST DUE (trade date ${waveDef.tradeDate}) — verify fills on Tab 09 Fill Recap / Tab 03 BEFORE placing anything. Broker execution specs are suppressed until fills are reconciled.`,
      bg: '#f4cccc',
      fg: '#990000'
    };
  }

  let workingHoldings = rawHoldings.map(h => Object.assign({}, h));
  let prepSteps = [];
  let orderSteps = [];
  let blockedOrders = [];
  let executableOrders = [];
  let onHoldOrders = [];
  let recapRows = [];
  let accountSubtotals = [];
  let totalBondDollars = 0;
  let totalEquityDollars = 0;
  let washSaleStatus = 'CLEAR (0 Wash-Sale Conflicts on Wave Tickers)';
  let safeModeBlocked = false;

  const unreconciledSales30d = (txns || []).filter(t =>
    t && isTaxableSaleRow(t, accounts) && t.type === 'SELL_UNRECONCILED' && Math.abs(parseFloat(t.daysSinceTrade !== undefined ? t.daysSinceTrade : 0)) <= 30
  );
  const todayLbl = typeof getMenuLabel === 'function' ? getMenuLabel('COCKPIT', '⚡ Today') : '⚡ Today';
  const unreconciledNotice = unreconciledSales30d.length > 0
    ? `⚠️ ${unreconciledSales30d.length} SELL_UNRECONCILED sale(s) in <=30d window treated as potential loss — confirm Gain vs. Loss in ${todayLbl}!`
    : '';

  if (renderState === 'COMPLETED_RECAP') {
    recapRows = _buildCompletedWaveRecapRows(targetWave, waveDef, rawHoldings, accounts, txns);
    totalBondDollars = fromCents(recapRows.filter(r => r.isFi).reduce((s, r) => s + toCents(r.dollars || 0), 0));
    totalEquityDollars = fromCents(recapRows.filter(r => !r.isFi).reduce((s, r) => s + toCents(r.dollars || 0), 0));
  } else if (safeMode) {
    safeModeBlocked = true;
    washSaleStatus = 'SAFE_MODE ACTIVE — Multi-wave staging paused for successor autopilot';
    windowStatus = {
      code: 'SAFE_MODE_PAUSED',
      label: 'SAFE_MODE ACTIVE — Multi-wave staging paused; run Monthly Contribution (Record a deposit) for primary-ticker autopilot only.',
      bg: '#fce5cd',
      fg: '#7f6000'
    };
  } else {
    // If previewing a future wave ahead of schedule, simulate intermediate waves on cloned holdings first
    if (isFuturePreview) {
      for (let w = statusEval.nextDueWave; w < targetWave; w++) {
        const simStep = _buildSingleWaveTickets(w, workingHoldings, accounts, txns, p.prices, p.ss, p.policyParams, p.quotes, generatedDateIso);
        workingHoldings = _applySimulatedWaveToHoldings(workingHoldings, simStep, accounts);
      }
    }

    const waveResult = _buildSingleWaveTickets(targetWave, workingHoldings, accounts, txns, p.prices, p.ss, p.policyParams, p.quotes, generatedDateIso);
    prepSteps = waveResult.prepSteps;
    orderSteps = waveResult.orderSteps;
    blockedOrders = waveResult.blockedOrders || [];
    executableOrders = orderSteps.filter(o => (o.shares || 0) > 0 && !o.blockedByWashSale && o.priceStatus !== 'PRICE_UNAVAILABLE');
    onHoldOrders = blockedOrders.slice();
    totalBondDollars = waveResult.totalBondDollars;
    totalEquityDollars = waveResult.totalEquityDollars;
    washSaleStatus = waveResult.washSaleStatus;

    // Build per-account order & cash-left subtotals (FIX-09-6)
    const subMap = {};
    for (const o of executableOrders) {
      const reg = (accounts || []).find(a => a.accountId === o.accountId);
      const sfx = (typeof maskAccountSuffix === 'function')
        ? maskAccountSuffix(reg ? reg.accountNumber : '', o.accountId)
        : ('\u2026' + String(o.accountId || '').slice(-4));
      if (!subMap[o.accountId]) {
        subMap[o.accountId] = {
          accountId: o.accountId,
          accountSuffix: sfx,
          custodian: reg ? reg.custodian : '',
          orderCount: 0,
          totalEstDollars: 0,
          totalReservedDollars: 0,
          cashRemaining: o.remCashAfter || 0
        };
      }
      subMap[o.accountId].orderCount += 1;
      subMap[o.accountId].totalEstDollars = fromCents(toCents(subMap[o.accountId].totalEstDollars + (o.estDollars || 0)));
      subMap[o.accountId].totalReservedDollars = fromCents(toCents(subMap[o.accountId].totalReservedDollars + (o.limitReservedDollars || 0)));
      subMap[o.accountId].cashRemaining = o.remCashAfter || 0;
    }
    accountSubtotals = Object.values(subMap);
  }

  // ENH-B1: Unified Pre-Trade Safety Check Gate over executable orders
  const availCashMap = {};
  for (const h of workingHoldings) {
    if (h && h.accountId && (String(h.slotId || '').startsWith('CASH_') || String(h.ticker || '').toUpperCase().startsWith('CASH'))) {
      availCashMap[h.accountId] = fromCents(toCents((availCashMap[h.accountId] || 0) + (parseFloat(h.marketValue) || 0)));
    }
  }
  for (const pr of prepSteps) {
    if (pr && pr.actionType && pr.actionType.includes('TRANSFER CASH') && pr.estDollars > 0 && pr.accountId) {
      availCashMap[pr.accountId] = Math.max(0, fromCents(toCents((availCashMap[pr.accountId] || 0) - pr.estDollars)));
    }
  }
  const safetyCheck = (typeof validateTradeTicketBundle === 'function')
    ? validateTradeTicketBundle({
      sourceEngine: `STAGED_WAVE_${targetWave}`,
      orders: executableOrders.map(o => ({
        accountId: o.accountId,
        action: 'BUY',
        ticker: o.ticker,
        slotId: o.slotId,
        shares: o.shares,
        price: o.livePrice,
        priceSource: o.priceSource,
        limitPrice: o.limitPrice,
        orderDollars: o.estDollars,
        limitReservedDollars: o.limitReservedDollars
      })),
      accounts,
      holdings: workingHoldings,
      txns,
      availCashByAcct: availCashMap,
      policyParams,
      isPhase4Active: true,
      asOfDate: generatedDateIso,
      ss: p.ss
    })
    : { passed: true, violations: [], checkedOrderCount: executableOrders.length, ticketHash: '' };

  // FIX-09-4: Plan <-> Tickets Reconciliation Object
  const plannedBonds = waveDef ? (parseFloat(waveDef.plannedBonds) || 0) : 0;
  const plannedEquities = waveDef ? (parseFloat(waveDef.plannedEquities) || 0) : 0;
  const plannedTotal = fromCents(toCents(plannedBonds + plannedEquities));
  const ticketBonds = fromCents(toCents(totalBondDollars));
  const ticketEquities = fromCents(toCents(totalEquityDollars));
  const ticketTotal = fromCents(toCents(ticketBonds + ticketEquities));
  const diffBonds = fromCents(toCents(ticketBonds - plannedBonds));
  const diffEquities = fromCents(toCents(ticketEquities - plannedEquities));
  const diffTotal = fromCents(toCents(ticketTotal - plannedTotal));
  const diffPct = plannedTotal > 0 ? Math.abs(diffTotal) / plannedTotal : 0;

  let reconSeverity = 'GREEN';
  if (!safetyCheck.passed || onHoldOrders.length > 0 || (renderState !== 'COMPLETED_RECAP' && diffPct > 0.10)) {
    reconSeverity = 'RED';
  } else if (diffPct > 0.02) {
    reconSeverity = 'AMBER';
  }
  let whySummary = 'Within ±2% of baseline wave schedule';
  if (!safetyCheck.passed && safetyCheck.violations[0]) {
    whySummary = `Safety Gate: ${safetyCheck.violations[0].message}`;
  } else if (onHoldOrders.length > 0) {
    whySummary = `${onHoldOrders.length} order(s) on hold (${washSaleStatus})`;
  } else if (unreconciledNotice) {
    whySummary = unreconciledNotice;
  } else if (renderState === 'COMPLETED_RECAP') {
    whySummary = 'Settled fills / live Tab 03 holdings vs baseline estimate';
  } else if (diffPct > 0.02) {
    whySummary = 'Accrued MMF interest, Section 8 drift & whole-share collar rounding';
  }
  const reconciliation = {
    plannedBonds,
    plannedEquities,
    plannedTotal,
    ticketBonds,
    ticketEquities,
    ticketTotal,
    diffBonds,
    diffEquities,
    diffTotal,
    diffPct,
    severity: reconSeverity,
    whySummary
  };

  let modeStr = 'LIVE_EXECUTION (Direct from Tab 03 Balances)';
  if (renderState === 'COMPLETED_RECAP') modeStr = 'COMPLETED_RECAP (Settled Wave — Read-Only Fill Summary)';
  else if (safeModeBlocked) modeStr = 'SAFE_MODE_PAUSED (Staging Disabled in Autopilot)';
  else if (renderState === 'FUTURE_PREVIEW') modeStr = 'PRO_FORMA_PREVIEW — NOT FOR EXECUTION (Simulated Prior Unfinished Waves)';
  if (overdueVerifyFills && !safeModeBlocked) modeStr = 'OVERDUE_VERIFY_FILLS — Verify Tab 09 Fill Recap / Tab 03 before placing anything (broker execution specs suppressed)';

  const brokerExecutionSpec = (!overdueVerifyFills && typeof buildBrokerExecutionSpecs === 'function')
    ? buildBrokerExecutionSpecs(executableOrders, {
      accounts,
      ticketSha256: safetyCheck && safetyCheck.ticketHash ? safetyCheck.ticketHash : 'UNSIGNED_NO_HASH',
      safetyPassed: Boolean(safetyCheck && safetyCheck.passed)
    })
    : [];

  return {
    selectedWave: targetWave,
    nextDueWave: statusEval.nextDueWave,
    overdueVerifyFills,
    executionStatus: overdueVerifyFills ? 'OVERDUE_VERIFY_FILLS' : renderState,
    executionGuardDate: guardDateIso,
    explicitWaveRequested,
    completedCount: statusEval.completedCount,
    allComplete: statusEval.allComplete,
    renderState,
    safeModeBlocked,
    mode: modeStr,
    generatedDateIso,
    generatedAtLabel,
    windowStatus,
    waveMeta: waveDef,
    wavesSummary: statusEval.waves,
    prepSteps,
    orderSteps,
    executableOrders,
    onHoldOrders,
    blockedOrders,
    recapRows,
    accountSubtotals,
    reconciliation,
    unreconciledSales30d,
    unreconciledNotice,
    safetyCheck,
    brokerExecutionSpec,
    allSteps: prepSteps.concat(orderSteps),
    totalBondDollars: ticketBonds,
    totalEquityDollars: ticketEquities,
    washSaleStatus
  };
}

function _getEtTradingWindowStatus(nowDate) {
  const now = nowDate || new Date();
  let dayNum = 1;
  let hhmm = 1030;
  try {
    if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
      const parts = Utilities.formatDate(now, 'America/New_York', 'u:HH:mm').split(':');
      dayNum = parseInt(parts[0], 10);
      hhmm = parseInt(parts[1], 10) * 100 + parseInt(parts[2], 10);
    } else {
      const etStr = now.toLocaleString('en-US', { timeZone: 'America/New_York', hour12: false, weekday: 'short', hour: '2-digit', minute: '2-digit' });
      const isWknd = etStr.startsWith('Sat') || etStr.startsWith('Sun');
      dayNum = isWknd ? 6 : 1;
      const m = etStr.match(/(\d{2}):(\d{2})/);
      if (m) hhmm = parseInt(m[1], 10) * 100 + parseInt(m[2], 10);
    }
  } catch (e) { }

  if (dayNum >= 6 || hhmm < 930 || hhmm >= 1600) {
    return {
      code: 'OFF_HOURS',
      label: 'OFF-HOURS PREVIEW — Prices are prior close. Re-click Menu at 10:00 AM ET on Trade Day before submitting!',
      bg: '#fff2cc',
      fg: '#7f6000'
    };
  }
  if (hhmm < 1000) {
    return {
      code: 'EARLY_OPEN',
      label: 'EARLY OPEN (09:30–10:00 ET) — Wait until 10:00 AM ET & re-click Menu so spreads tighten and Ask updates.',
      bg: '#fff2cc',
      fg: '#7f6000'
    };
  }
  if (hhmm >= 1530) {
    return {
      code: 'CLOSE_BLACKOUT',
      label: 'LATE-DAY CUTOFF (15:30–16:00 ET) — Avoid closing auction volatility; re-run tomorrow at 10:00 AM ET.',
      bg: '#f4cccc',
      fg: '#990000'
    };
  }
  return {
    code: 'LIVE_WINDOW',
    label: 'LIVE TRADING WINDOW OPEN (10:00 AM – 3:30 PM ET) — Safe to submit orders now.',
    bg: '#d9ead3',
    fg: '#274e13'
  };
}

function _buildSingleWaveTickets(waveNum, holdings, accounts, txns, explicitPrices, ss, explicitPolicyParams, explicitQuotes, evalDateIso) {
  const hList = holdings.map(h => Object.assign({}, h));
  const policyParams = loadPolicyParams(ss, explicitPolicyParams);
  const fidelityOrderMode = String(getPolicyParam(policyParams, 'FIDELITY_WAVE_ORDER_TYPE', 'DOLLAR_MARKET_SPREAD_GATED')).toUpperCase();
  const prepSteps = [];
  const orderSteps = [];
  const blockedOrders = [];
  const criticalWashConflicts = [];
  const taxableWashWarnings = [];
  let totalBondDollars = 0;
  let totalEquityDollars = 0;
  let execOrderCounter = 0;
  const scrub = (s) => (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(s) : String(s || ''));

  // H5: Strict fail-closed price lookup (never falls back to stale REFERENCE_PRICES or $100!)
  const resolvePriceObj = (tkr) => resolveTickerPriceStrict(tkr, {
    prices: explicitPrices,
    quotes: explicitQuotes,
    holdings: hList,
    ss
  });

  const getLimitCollar = (tkr, rawPx) => {
    const micro = getMicrostructureProfile(tkr);
    const collarBps = (micro.collarBps || 10) <= 8 ? 15 : 20;
    const maxSpreadBps = micro.maxSpreadBps || 10;
    const limitPx = fromCents(toCents(rawPx * (1 + collarBps / 10000)));
    const maxSpreadDollars = fromCents(Math.max(1, toCents(rawPx * (maxSpreadBps / 10000))));
    const qObj = explicitQuotes && explicitQuotes[tkr] && typeof explicitQuotes[tkr] === 'object' ? explicitQuotes[tkr] : null;
    const hasBidAsk = Boolean(qObj && parseFloat(qObj.bid) > 0 && parseFloat(qObj.ask) > 0);
    const spreadStatus = hasBidAsk
      ? ((((parseFloat(qObj.ask) - parseFloat(qObj.bid)) / (0.5 * (parseFloat(qObj.ask) + parseFloat(qObj.bid)))) * 10000) > maxSpreadBps
        ? `HALT_CHECK_SPREAD (> ${maxSpreadBps} bps)`
        : 'OK')
      : `CHECK_SPREAD_MANUALLY (<= $${maxSpreadDollars.toFixed(2)})`;
    return { limitPx, collarBps, maxSpreadDollars, maxSpreadBps, spreadStatus, window: micro.window || '10:00-15:30 ET' };
  };

  const acctSuffix = (acctId) => {
    const reg = (accounts || []).find(a => a.accountId === acctId);
    if (typeof maskAccountSuffix === 'function') {
      return maskAccountSuffix(reg && reg.accountNumber ? reg.accountNumber : '', acctId);
    }
    const parts = String(acctId).split('-');
    return '\u2026' + parts[parts.length - 1];
  };

  const acctLabel = (acctId) => {
    const reg = (accounts || []).find(a => a.accountId === acctId);
    if (!reg) return acctId;
    const rawDesc = scrub(reg.accountName || reg.owner || '');
    return `${reg.custodian} \u2014 ${acctSuffix(acctId)} (${rawDesc})`;
  };

  const isFractionalAcct = (acctId, orderDollars) => {
    const reg = (accounts || []).find(a => a.accountId === acctId);
    if (typeof resolveEffectiveFractionalSupport === 'function') {
      return resolveEffectiveFractionalSupport(reg || { accountId: acctId }, orderDollars || 0, policyParams).effectiveFractional;
    }
    if (reg && reg.fractionalSupported !== undefined) return Boolean(reg.fractionalSupported);
    const custProf = getCustodianProfile(reg || acctId);
    return Boolean(custProf && custProf.supportsFractionalEtf);
  };

  const getAcctBucket = (acctId) => {
    const reg = (accounts || []).find(a => a.accountId === acctId);
    if (reg && reg.taxBucket) return normalizeTaxBucket(reg.taxBucket);
    if (acctId.includes('TIRA') || acctId.includes('T401K')) return 'Tax-Deferred';
    if (acctId.includes('BRK')) return 'Taxable';
    return 'Tax-Free';
  };

  const cashByAcct = {};
  for (const h of hList) {
    if (String(h.slotId || '').startsWith('CASH_')) {
      cashByAcct[h.accountId] = fromCents(toCents((cashByAcct[h.accountId] || 0) + (h.marketValue || 0)));
    }
  }

  const slotMv = (slotId) => hList
    .filter(h => h.slotId === slotId && !String(h.slotId || '').startsWith('CASH_'))
    .reduce((s, h) => s + (h.marketValue || 0), 0);

  const pushBuyOrder = (acctId, slotId, tkr, targetAllocDollars, customNote) => {
    const avail = cashByAcct[acctId] || 0;
    const alloc = Math.min(avail, Math.max(0, targetAllocDollars));
    if (alloc < 25) return null;

    // C1: Check 30-day Wash-Sale Window across ALL waves (1-8) BEFORE emitting Qualified or Taxable buy tickets!
    const idSet = typeof _getSubstantiallyIdenticalSet === 'function' ? _getSubstantiallyIdenticalSet(tkr) : [tkr];
    const washHit = (txns || []).find(t =>
      isTaxableSaleRow(t, accounts) &&
      idSet.includes(String(t.ticker || '').toUpperCase()) &&
      (t.type === 'SELL_LOSS' || t.type === 'SELL_UNRECONCILED') &&
      Math.abs(parseFloat(t.daysSinceTrade !== undefined ? t.daysSinceTrade : 0)) <= 30
    );
    const acctBucket = getAcctBucket(acctId);
    if (washHit && (acctBucket === 'Tax-Deferred' || acctBucket === 'Tax-Free')) {
      const msg = `${tkr} in ${acctId} blocked by ${washHit.ticker} ${washHit.type} (${washHit.daysSinceTrade}d ago — Rev. Rul. 2008-5)`;
      criticalWashConflicts.push(msg);
      const refIso = evalDateIso || _getEtDateIso();
      let unblockDateIso = '';
      if (washHit.tradeDate) {
        const saleIso = washHit.tradeDate instanceof Date ? washHit.tradeDate.toISOString().slice(0, 10) : String(washHit.tradeDate).slice(0, 10);
        const saleDt = _parseIsoUtc(saleIso);
        if (saleDt) {
          saleDt.setUTCDate(saleDt.getUTCDate() + 31);
          unblockDateIso = _formatIsoUtc(saleDt);
        }
      }
      if (!unblockDateIso && refIso) {
        const refDt = _parseIsoUtc(refIso);
        if (refDt) {
          const daysRem = Math.max(1, 31 - Math.abs(Math.round(parseFloat(washHit.daysSinceTrade || 0))));
          refDt.setUTCDate(refDt.getUTCDate() + daysRem);
          unblockDateIso = _formatIsoUtc(refDt);
        }
      }
      const holdIdx = blockedOrders.length + 1;
      const blockedStep = {
        stepId: `HOLD-${holdIdx}`,
        timing: unblockDateIso ? `Unblocks ${unblockDateIso}` : 'HOLD UNTIL DAY 31',
        accountId: acctId,
        accountLabel: acctLabel(acctId),
        liveAcctCash: avail,
        actionType: 'CRITICAL BLOCK — 30D WASH SALE',
        ticker: tkr,
        slotId,
        shares: 0,
        qtyDisplay: '0 Shares (CRITICAL WASH BLOCK)',
        livePrice: 0,
        priceSource: 'BLOCKED_WASH_SALE',
        priceStatus: 'BLOCKED_WASH_SALE',
        limitPrice: 0,
        collarBps: 0,
        maxSpreadDollars: 0,
        spreadStatus: 'BLOCKED',
        estDollars: 0,
        limitReservedDollars: 0,
        remCashAfter: avail,
        blockedByWashSale: true,
        unblockDateIso: unblockDateIso,
        instructions: `CRITICAL BLOCK (Rev. Rul. 2008-5): Do NOT buy ${tkr} in Qualified account ${acctLabel(acctId)} within 30 calendar days of ${washHit.ticker} ${washHit.type} (${washHit.daysSinceTrade}d ago). Wait until ${unblockDateIso || 'Day 31'} so loss is not permanently forfeited!`
      };
      orderSteps.push(blockedStep);
      blockedStep.whyThisOrder = typeof explainOrderDecisionPlainEnglish === 'function'
        ? explainOrderDecisionPlainEnglish(blockedStep, { holdings: hList, txns })
        : '';
      blockedOrders.push(blockedStep);
      return null;
    }
    if (washHit && acctBucket === 'Taxable') {
      taxableWashWarnings.push(`${tkr} in ${acctId} overlaps ${washHit.ticker} ${washHit.type} (${washHit.daysSinceTrade}d ago)`);
    }

    // H5: Fail closed if live price is unavailable
    const pxObj = resolvePriceObj(tkr);
    if (!pxObj.ok || pxObj.price <= 0) {
      const holdIdx = blockedOrders.length + 1;
      const haltedStep = {
        stepId: `HOLD-${holdIdx}`,
        timing: 'HALT — REFRESH QUOTES',
        accountId: acctId,
        accountLabel: acctLabel(acctId),
        liveAcctCash: avail,
        actionType: 'HALT — PRICE_UNAVAILABLE',
        ticker: tkr,
        slotId,
        shares: 0,
        qtyDisplay: '0 Shares (PRICE_UNAVAILABLE)',
        livePrice: 0,
        priceSource: 'PRICE_UNAVAILABLE',
        priceStatus: 'PRICE_UNAVAILABLE',
        limitPrice: 0,
        collarBps: 0,
        maxSpreadDollars: 0,
        spreadStatus: 'HALT_PRICE_UNAVAILABLE',
        estDollars: 0,
        limitReservedDollars: 0,
        remCashAfter: avail,
        instructions: `HALT (PRICE_UNAVAILABLE): Live quote missing for ${tkr}. Refresh GOOGLEFINANCE on 01_Policy_Config / 03_Holdings_&_Lots before sizing order!`
      };
      orderSteps.push(haltedStep);
      blockedOrders.push(haltedStep);
      return null;
    }

    const px = pxObj.price;
    const { limitPx, collarBps, maxSpreadDollars, spreadStatus } = getLimitCollar(tkr, px);
    const frac = isFractionalAcct(acctId, alloc);
    const sfx = acctSuffix(acctId);
    const isFi = slotId.startsWith('FI_');

    let shares = 0;
    let estDollars = 0;
    let limitReservedDollars = 0;
    let qtyDisplay = '';
    let actionType = '';
    let clickPath = '';

    if (frac) {
      shares = Math.floor((alloc / limitPx) * 1000) / 1000;
      if (shares <= 0) return null;
      estDollars = fromCents(toCents(alloc));
      limitReservedDollars = estDollars;
      if (fidelityOrderMode === 'FRACTIONAL_LIMIT') {
        // M12 Option B: Strict collared Fractional Limit Order
        qtyDisplay = `${shares.toFixed(3)} sh (or $${estDollars.toFixed(2)})`;
        actionType = 'BUY — Fractional Limit (Day)';
        clickPath = [
          `1. Fidelity.com -> Trade -> Acct ${sfx} -> Buy ${tkr}${customNote ? ' (' + customNote + ')' : ''} [Src: ${pxObj.source}]`,
          `2. [${spreadStatus}] Enter Shares: ${shares.toFixed(3)} | Order: Limit @ $${limitPx.toFixed(2)} (+${collarBps} bps) | Day`,
          `3. Confirm Dividends = Deposit to Core`
        ].join('\n');
      } else {
        // M12 Option A (Default): Spread-gated Dollar Market (Day) with explicit M2 manual spread check
        qtyDisplay = `$${estDollars.toFixed(2)} Dollars`;
        actionType = 'BUY — Dollar Market (Day)';
        clickPath = [
          `1. Fidelity.com -> Trade -> Acct ${sfx} -> Buy ${tkr}${customNote ? ' (' + customNote + ')' : ''} [Src: ${pxObj.source}]`,
          `2. [${spreadStatus}] Enter Dollars = $${estDollars.toFixed(2)} | Order = Market (Day)`,
          `3. Confirm Dividends = Deposit to Core (Fallback if wide spread: ${shares.toFixed(3)} sh @ Limit $${limitPx.toFixed(2)})`
        ].join('\n');
      }
    } else {
      // Schwab: Whole-share Marketable Limit Buy sized strictly against limitPx so Shares * Limit_Price <= Available Cash!
      const limitCents = toCents(limitPx);
      shares = limitCents > 0 ? Math.floor(toCents(alloc) / limitCents) : 0;
      if (shares <= 0) return null;
      estDollars = fromCents(shares * toCents(px));
      limitReservedDollars = fromCents(shares * limitCents);
      qtyDisplay = `${shares.toLocaleString()} Shares (Whole)`;
      actionType = 'BUY — Limit Order (Day)';
      const rolesDrip = (typeof resolveHouseholdAccountRoles === 'function') ? resolveHouseholdAccountRoles(accounts) : { taxPrimaryP4: 'ACCT-TAX-01' };
      const dripWarn = tkr === 'ITOT' || acctId === rolesDrip.taxPrimaryP4 ? 'CRITICAL: Reinvest? = No' : 'Reinvest? = No';
      clickPath = [
        `1. Schwab.com -> Trade -> Stocks & ETFs -> Acct ${sfx} -> Buy ${tkr}${customNote ? ' (' + customNote + ')' : ''} [Src: ${pxObj.source}]`,
        `2. Enter Qty: ${shares} Shares | Order: Limit @ $${limitPx.toFixed(2)} (+${collarBps} bps) | Timing: Day`,
        `3. [${spreadStatus}] & Confirm ${dripWarn}`
      ].join('\n');
    }

    const preCash = avail;
    cashByAcct[acctId] = Math.max(0, fromCents(toCents(avail - limitReservedDollars)));
    if (isFi) totalBondDollars = fromCents(toCents(totalBondDollars + estDollars));
    else totalEquityDollars = fromCents(toCents(totalEquityDollars + estDollars));

    execOrderCounter++;
    const stepObj = {
      stepId: `W${waveNum}-${execOrderCounter}`,
      timing: '10:00 AM–3:30 PM ET (Best: 10:00–11:30)',
      accountId: acctId,
      accountLabel: acctLabel(acctId),
      liveAcctCash: preCash,
      actionType,
      ticker: tkr,
      slotId,
      shares,
      qtyDisplay,
      livePrice: px,
      priceSource: pxObj.source,
      priceStatus: 'OK',
      limitPrice: limitPx,
      collarBps,
      maxSpreadDollars,
      spreadStatus,
      estDollars,
      limitReservedDollars,
      remCashAfter: cashByAcct[acctId],
      instructions: clickPath
    };
    stepObj.whyThisOrder = typeof explainOrderDecisionPlainEnglish === 'function'
      ? explainOrderDecisionPlainEnglish(stepObj, { holdings: hList, txns })
      : '';
    stepObj.explanation3Depth = typeof buildThreeDepthTradeExplanation === 'function'
      ? buildThreeDepthTradeExplanation(stepObj, { holdings: hList, txns })
      : null;
    orderSteps.push(stepObj);
    return stepObj;
  };

  const roles = (typeof resolveHouseholdAccountRoles === 'function')
    ? resolveHouseholdAccountRoles(accounts)
    : {
      emergBank: 'ACCT-EMERG-01', emergBrk: 'ACCT-EMERG-02',
      taxPrimaryP4: 'ACCT-TAX-01', taxDcaFrac: 'ACCT-TAX-02',
      hsa: 'ACCT-HSA-01', soloRoth: 'ACCT-R401K-01', soloTrad: 'ACCT-T401K-01',
      rothIraB: 'ACCT-ROTH-01', rothIraA: 'ACCT-ROTH-02',
      tradIraB: 'ACCT-TRAD-01', tradIraA: 'ACCT-TRAD-02'
    };
  const taxP4Id = roles.taxPrimaryP4 || 'ACCT-TAX-01';
  const taxDcaId = roles.taxDcaFrac || 'ACCT-TAX-02';
  const emergBrkId = roles.emergBrk || 'ACCT-EMERG-02';

  // Check Emergency Reserve Floor for Wave 1 Prep
  const emergMv = hList
    .filter(h => normalizeTaxBucket(h.taxBucket) === 'Emergency_Reserve')
    .reduce((s, h) => s + (h.marketValue || 0), 0);
  const emergFloor = (CONFIG.PARAMS.find(x => x[0] === 'EMERGENCY_RESERVE_FLOOR') || [null, 150000])[1];

  if (waveNum === 1 && emergMv > 0 && emergMv < emergFloor && (cashByAcct[taxP4Id] || 0) >= 1000) {
    const transferAmt = Math.max(1000, Math.ceil((emergFloor - emergMv + 500) / 100) * 100);
    const preTaxP4 = cashByAcct[taxP4Id];
    cashByAcct[taxP4Id] = fromCents(toCents(preTaxP4 - transferAmt));
    const p4CashRow = hList.find(h => h.accountId === taxP4Id && h.slotId === 'CASH_P4');
    if (p4CashRow) p4CashRow.marketValue = Math.max(0, p4CashRow.marketValue - transferAmt);

    prepSteps.push({
      stepId: 'Prep-1',
      timing: 'Tonight / Pre-Market',
      accountId: taxP4Id,
      accountLabel: `${taxP4Id} -> ${emergBrkId}`,
      liveAcctCash: preTaxP4,
      actionType: 'TRANSFER CASH (Internal)',
      ticker: 'CASH',
      slotId: 'EXCLUDED_CASH',
      shares: transferAmt,
      qtyDisplay: `$${transferAmt.toLocaleString()}.00 Cash`,
      livePrice: 1,
      limitPrice: 1,
      collarBps: 0,
      estDollars: transferAmt,
      limitReservedDollars: transferAmt,
      remCashAfter: cashByAcct[taxP4Id],
      instructions: `Custodian Transfer -> Move Money -> From: ${taxP4Id} (${acctSuffix(taxP4Id)}) -> To: ${emergBrkId} (${acctSuffix(emergBrkId)}) -> $${transferAmt.toLocaleString()}.00 (Cures -$${Math.round(emergFloor - emergMv)} floor deficit -> Banner GREEN)`
    });
  }

  const totalInvestable = _calculateTotalInvestable(hList);

  if (waveNum === 1) {
    prepSteps.push({
      stepId: `Prep-${prepSteps.length + 1}`,
      timing: 'Pre-Market Check',
      accountId: roles.rothIraB,
      accountLabel: `${roles.rothIraB} & ${roles.rothIraA}`,
      liveAcctCash: (cashByAcct[roles.rothIraB] || 0) + (cashByAcct[roles.rothIraA] || 0),
      actionType: 'CHECK / SELL SWVXX',
      ticker: 'SWVXX',
      slotId: 'CASH_P4',
      shares: 0,
      qtyDisplay: 'Any SWVXX needed for Wave 1 Roth buys',
      livePrice: 1,
      limitPrice: 1,
      collarBps: 0,
      estDollars: 0,
      limitReservedDollars: 0,
      remCashAfter: (cashByAcct[roles.rothIraB] || 0) + (cashByAcct[roles.rothIraA] || 0),
      instructions: `Brokerage Positions (${acctSuffix(roles.rothIraB)} & ${acctSuffix(roles.rothIraA)}): Confirm required Roth cash sits in Sweep Cash (or place SWVXX sell order first).`
    });

    // 1. 100% of HSA -> AVUV
    pushBuyOrder(roles.hsa, 'EQ_US_SCV', 'AVUV', cashByAcct[roles.hsa] || 0, '100% of HSA Deployed');
    // 2. 100% of Solo Roth -> AVUV
    pushBuyOrder(roles.soloRoth, 'EQ_US_SCV', 'AVUV', cashByAcct[roles.soloRoth] || 0, '100% of Solo Roth Deployed');
    // 3. Household 9.0% SCHP TIPS Target inside Roth IRA (B)
    const schpNeed = Math.max(0, 0.090 * totalInvestable - slotMv('FI_TIPS'));
    pushBuyOrder(roles.rothIraB, 'FI_TIPS', 'SCHP', schpNeed, 'Completes 9% Household TIPS Ballast');

    // 4 & 5. ~60% of each Roth IRA's AVLV target (~1/3 of total Roth Equity; 0 prior wash-sale overlap!)
    const hhAvuvNeedAfterHsa = Math.max(0, 0.084 * totalInvestable - slotMv('EQ_US_SCV') - totalEquityDollars);
    const rothATotal = hList.filter(h => h.accountId === roles.rothIraA).reduce((s, h) => s + (h.marketValue || 0), 0);
    const avlvRothAFullTarget = Math.max(0, rothATotal - hhAvuvNeedAfterHsa);
    const hhAvlvNeed = Math.max(0, 0.105 * totalInvestable - slotMv('EQ_US_LCV'));
    const avlvRothBFullTarget = Math.max(0, hhAvlvNeed - avlvRothAFullTarget);

    pushBuyOrder(roles.rothIraB, 'EQ_US_LCV', 'AVLV', 0.60 * avlvRothBFullTarget, 'Wave 1 Roth Equity Slice (0 Wash-Sale Overlap)');
    pushBuyOrder(roles.rothIraA, 'EQ_US_LCV', 'AVLV', 0.60 * avlvRothAFullTarget, 'Wave 1 Roth Equity Slice (0 Wash-Sale Overlap)');

    // 6. Deploy 100% of settled dividend (CASH_SETTLE) in primary Taxable DCA -> VTI
    const dcaSettle = hList
      .filter(h => h.accountId === taxDcaId && h.slotId === 'CASH_SETTLE')
      .reduce((s, h) => s + (h.marketValue || 0), 0);
    if (dcaSettle >= 10) {
      pushBuyOrder(taxDcaId, 'EQ_US_CORE', 'VTI', dcaSettle, 'Clears 30-Day Dividend Clock');
    }
  } else if (waveNum === 2) {
    const w2Text = _stagedWaveDateText(DEFAULT_STAGED_WAVES[1]);
    prepSteps.push({
      stepId: 'Prep-1',
      timing: `T-1 Day Prior (${w2Text.prepShort}, Before 4:00 PM ET)`,
      accountId: roles.tradIraB,
      accountLabel: `All 4 Schwab IRAs (${acctSuffix(roles.tradIraB)}, ${acctSuffix(roles.tradIraA)}, ${acctSuffix(roles.rothIraB)}, ${acctSuffix(roles.rothIraA)})`,
      liveAcctCash: (cashByAcct[roles.tradIraB] || 0) + (cashByAcct[roles.tradIraA] || 0) + (cashByAcct[roles.rothIraB] || 0) + (cashByAcct[roles.rothIraA] || 0),
      actionType: 'SELL SWVXX (If Held)',
      ticker: 'SWVXX',
      slotId: 'CASH_P4',
      shares: 0,
      qtyDisplay: 'Sell SWVXX for Wave 2 Buys',
      livePrice: 1,
      limitPrice: 1,
      collarBps: 0,
      estDollars: 0,
      limitReservedDollars: 0,
      remCashAfter: (cashByAcct[roles.tradIraB] || 0) + (cashByAcct[roles.tradIraA] || 0) + (cashByAcct[roles.rothIraB] || 0) + (cashByAcct[roles.rothIraA] || 0),
      instructions: `On ${w2Text.prepShort} (${w2Text.prepNote ? w2Text.prepNote + ', ' : ''}before 4:00 PM ET): Sell any purchased SWVXX in ${acctSuffix(roles.tradIraB)}, ${acctSuffix(roles.tradIraA)}, ${acctSuffix(roles.rothIraB)}, and ${acctSuffix(roles.rothIraA)} so settled cash is ready ${w2Text.tradeShort} (Day 31 Wash-Sale Clear!).`
    });

    // 1-3. 100% of all 3 Tax-Deferred Traditional accounts -> SCHR
    const b1 = pushBuyOrder(roles.soloTrad, 'FI_TREAS', 'SCHR', cashByAcct[roles.soloTrad] || 0, '100% of Solo Trad Deployed (Day 31 Clear)');
    const b2 = pushBuyOrder(roles.tradIraA, 'FI_TREAS', 'SCHR', cashByAcct[roles.tradIraA] || 0, '100% of Trad IRA (A) Deployed');
    const b3 = pushBuyOrder(roles.tradIraB, 'FI_TREAS', 'SCHR', cashByAcct[roles.tradIraB] || 0, '100% of Trad IRA (B) Deployed');

    const addedTradSchr = (b1 ? b1.estDollars : 0) + (b2 ? b2.estDollars : 0) + (b3 ? b3.estDollars : 0);
    const remSchrNeed = Math.max(0, 0.210 * totalInvestable - slotMv('FI_TREAS') - addedTradSchr);
    // 4. Spillover SCHR in Roth IRA (B) -> completes 30% Household Fixed Income Ballast!
    pushBuyOrder(roles.rothIraB, 'FI_TREAS', 'SCHR', remSchrNeed, 'Completes 21% SCHR & Full 30% Bond Ballast!');

    // 5. Remaining Household 8.4% AVUV Target in Roth IRA (A) (Day 31 Clear!)
    const remAvuvNeed = Math.max(0, 0.084 * totalInvestable - slotMv('EQ_US_SCV'));
    pushBuyOrder(roles.rothIraA, 'EQ_US_SCV', 'AVUV', remAvuvNeed, 'Completes 8.4% Household AVUV Target (Day 31 Clear)');
  } else if (waveNum === 3) {
    const w3Text = _stagedWaveDateText(DEFAULT_STAGED_WAVES[2]);
    prepSteps.push({
      stepId: 'Prep-1',
      timing: `T-1 Day Prior (${w3Text.prepShort}, Before 4:00 PM ET)`,
      accountId: roles.rothIraB,
      accountLabel: `${roles.rothIraB} & ${roles.rothIraA}`,
      liveAcctCash: (cashByAcct[roles.rothIraB] || 0) + (cashByAcct[roles.rothIraA] || 0),
      actionType: 'SELL REMAINING SWVXX',
      ticker: 'SWVXX',
      slotId: 'CASH_P4',
      shares: 0,
      qtyDisplay: '100% of Remaining IRA SWVXX',
      livePrice: 1,
      limitPrice: 1,
      collarBps: 0,
      estDollars: 0,
      limitReservedDollars: 0,
      remCashAfter: (cashByAcct[roles.rothIraB] || 0) + (cashByAcct[roles.rothIraA] || 0),
      instructions: `On ${w3Text.prepShort} (${w3Text.prepNote ? w3Text.prepNote + ', ' : ''}before 4:00 PM ET): Sell 100% of any remaining SWVXX in ${acctSuffix(roles.rothIraB)} & ${acctSuffix(roles.rothIraA)} so all 7 Qualified accounts complete to $0 dust on ${w3Text.tradeShort}.`
    });

    // 1. Complete ALL remaining Qualified cash across all 7 Qualified accounts via Multi-Account Solver
    const qualPlan = solveQualifiedRebalanceTrades(hList, accounts, {
      isPhase4Active: true,
      txns,
      policyParams,
      prices: explicitPrices,
      quotes: explicitQuotes,
      ss
    });
    const buyTrades = qualPlan.trades.filter(qt => qt.action === 'BUY');
    for (let i = 0; i < buyTrades.length; i++) {
      const qt = buyTrades[i];
      const hasLaterSameAcct = buyTrades.slice(i + 1).some(later => later.accountId === qt.accountId);
      const targetAmt = hasLaterSameAcct ? (qt.estDollars * 1.002) : (cashByAcct[qt.accountId] || qt.estDollars);
      pushBuyOrder(qt.accountId, qt.slotId, qt.ticker, targetAmt, 'Final Qualified Completion (Sweeps Accrued Interest)');
    }

    // 2. M7 + L4: Deploy Fractional Taxable DCA CASH_P4 strictly via Gap-Proportional Section 8 Routing
    const dcaCashP4 = hList
      .filter(h => h.accountId === taxDcaId && h.slotId === 'CASH_P4')
      .reduce((s, h) => s + (h.marketValue || 0), 0);
    if (dcaCashP4 >= 50) {
      _pushGapProportionalTaxableBuys(taxDcaId, dcaCashP4, hList, pushBuyOrder, 'Gap-Proportional Phase 4 Completion', accounts, policyParams);
    }
  } else if (waveNum >= 4 && waveNum <= 8) {
    const remTranches = 9 - waveNum; // Wave 4->5, Wave 5->4, Wave 6->3, Wave 7->2, Wave 8->1
    // M7: Tranches draw EXCLUSIVELY from CASH_P4 (never inflating tranches with CASH_CONTRIB or CASH_SETTLE!)
    const taxP4Cash = hList
      .filter(h => h.accountId === taxP4Id && h.slotId === 'CASH_P4')
      .reduce((s, h) => s + (h.marketValue || 0), 0);
    const trancheBudget = remTranches > 0 ? fromCents(Math.floor(toCents(taxP4Cash) / remTranches)) : 0;
    const waveDef = DEFAULT_STAGED_WAVES[waveNum - 1];
    const swvxxSellAmt = remTranches === 1 ? taxP4Cash : Math.min(taxP4Cash, Math.ceil(trancheBudget / 100) * 100);

    if (taxP4Cash >= 100) {
      prepSteps.push({
        stepId: 'Prep-1',
        timing: `T-1 Day Prior (${waveDef ? waveDef.prepDate : '1 B-Day Prior'}, Before 4:00 PM ET)`,
        accountId: taxP4Id,
        accountLabel: acctLabel(taxP4Id),
        liveAcctCash: taxP4Cash,
        actionType: 'SELL SWVXX (Mutual Fund)',
        ticker: 'SWVXX',
        slotId: 'CASH_P4',
        shares: swvxxSellAmt,
        qtyDisplay: remTranches === 1 ? `ALL Remaining SWVXX (~$${Math.round(swvxxSellAmt).toLocaleString()})` : `$${Math.round(swvxxSellAmt).toLocaleString()}.00 of SWVXX`,
        livePrice: 1,
        limitPrice: 1,
        collarBps: 0,
        estDollars: 0,
        limitReservedDollars: 0,
        remCashAfter: taxP4Cash,
        instructions: `Schwab.com -> Trade -> Mutual Funds -> Acct ${acctSuffix(taxP4Id)} -> Action: Sell -> Symbol: SWVXX -> ${remTranches === 1 ? 'Sell All Dollars/Shares' : 'Dollar Amount: $' + Math.round(swvxxSellAmt).toLocaleString()} (Settles 4:00 PM ET T-1 so settled cash is ready for Tranche ${6 - remTranches}/5!).`
      });

      _pushGapProportionalTaxableBuys(
        taxP4Id,
        trancheBudget,
        hList,
        pushBuyOrder,
        `Taxable Tranche ${6 - remTranches} of 5 (1/${remTranches} of CASH_P4)`,
        accounts,
        policyParams
      );
    }

    if (waveNum === 8) {
      // M11: Record LAST_PHASE4_TRANCHE_DATE on the final wave's Trade Date, NOT Day 31!
      const w8Text = _stagedWaveDateText(waveDef);
      const w8Unlock = _computePhase5DateInfo(w8Text.tradeIso);
      const w8UnlockMonDay = w8Unlock.shortUpper ? w8Unlock.displayLabel.replace(/^[A-Z][a-z]{2},\s*/, '').replace(/,\s*\d{4}$/, '') : 'Day 31';
      const w8Day30 = (function () {
        const d = new Date(String(w8Unlock.iso) + 'T12:00:00Z');
        if (isNaN(d.getTime())) return 'Day 30';
        d.setUTCDate(d.getUTCDate() - 1);
        const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${mons[d.getUTCMonth()]} ${d.getUTCDate()}`;
      })();
      prepSteps.push({
        stepId: 'Post-Wave-8',
        timing: `Trade Day (${w8Text.tradeLong}) -> Day 31 Unlock (${w8Unlock.displayLabel})`,
        accountId: 'ALL_ACCOUNTS',
        accountLabel: '01_Policy_Config & Custodian CSV Drop',
        liveAcctCash: 0,
        actionType: 'PHASE 5 VERIFICATION',
        ticker: 'POLICY',
        slotId: 'GOVERNANCE',
        shares: 0,
        qtyDisplay: `Lock Tranche Date ${w8Text.tradeIso} -> Unlock ${w8UnlockMonDay}`,
        livePrice: 0,
        limitPrice: 0,
        collarBps: 0,
        estDollars: 0,
        limitReservedDollars: 0,
        remCashAfter: 0,
        instructions: `M11 Guard: Confirm LAST_PHASE4_TRANCHE_DATE = ${w8Text.tradeIso} is stamped on Trade Date ${w8Text.tradeMonDay} (auto-set by SimpleFIN Sync to protect the 30-day TLH blackout through ${w8Day30}!). Then on ${w8Unlock.displayLabel} (Day 31): set PHASE4_ACTIVE = FALSE on 01_Policy_Config and run Menu #7 -> #8 -> #5 -> #9!`
      });
    }
  }

  // C1: Summarize 30-day wash-sale gate across ALL waves (1-8)
  let washSaleStatus = 'CLEAR (0 Wash-Sale Conflicts on Wave Tickers)';
  if (criticalWashConflicts.length > 0) {
    washSaleStatus = `CRITICAL BLOCK: ${criticalWashConflicts.join('; ')}`;
  } else if (taxableWashWarnings.length > 0) {
    washSaleStatus = `REVIEW 30D WINDOW: ${taxableWashWarnings.join('; ')}`;
  }

  totalBondDollars = fromCents(orderSteps.filter(o => String(o.slotId || '').startsWith('FI_')).reduce((s, o) => s + toCents(o.estDollars), 0));
  totalEquityDollars = fromCents(orderSteps.filter(o => !String(o.slotId || '').startsWith('FI_')).reduce((s, o) => s + toCents(o.estDollars), 0));

  return {
    prepSteps,
    orderSteps,
    blockedOrders,
    totalBondDollars,
    totalEquityDollars,
    washSaleStatus
  };
}

/**
 * Gap-Proportional Taxable Order Allocator with Limit-Collar-Safe Whole-Share Greedy Top-Up
 */
function _pushGapProportionalTaxableBuys(acctId, budgetDollars, hList, pushBuyOrderFn, noteLabel, accountsList, policyParams) {
  const totalInvestable = _calculateTotalInvestable(hList);
  const vTax = _calculateBucketValue(hList, 'Taxable');
  const vTrad = _calculateBucketValue(hList, 'Tax-Deferred');
  const vRoth = _calculateBucketValue(hList, 'Tax-Free');
  const sec8 = computeSection8Targets(totalInvestable, vTax, vTrad, vRoth);

  const taxSlots = ['EQ_INTL_CORE', 'EQ_INTL_SCV', 'EQ_US_CORE'];
  if (sec8.dflvUnlocked) taxSlots.push('EQ_US_LCV');
  if (sec8.dfsvUnlocked) taxSlots.push('EQ_US_SCV');

  const gaps = taxSlots.map(sId => {
    const slotObj = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === sId);
    const curTaxSlotMv = hList
      .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.slotId === sId)
      .reduce((s, h) => s + (h.marketValue || 0), 0);
    const tkr = sId === 'EQ_US_LCV' ? 'DFLV' : (sId === 'EQ_US_SCV' ? 'DFSV' : slotObj.primaryTicker);
    return { slotId: sId, ticker: tkr, gap: Math.max(0, (sec8.taxAlloc[sId] || 0) - curTaxSlotMv) };
  }).filter(g => g.gap > 1);

  const gapSum = gaps.reduce((s, g) => s + g.gap, 0);
  if (gapSum <= 0) return;

  const createdLegs = [];
  let reservedSumCents = 0;
  const cappedBudgetDollars = Math.min(budgetDollars, gapSum);
  const budgetCents = toCents(cappedBudgetDollars);

  for (const g of gaps) {
    // M7: Cap each slot purchase strictly at its Section 8 gap
    const legBudget = Math.min(g.gap, cappedBudgetDollars * (g.gap / gapSum));
    const created = pushBuyOrderFn(acctId, g.slotId, g.ticker, legBudget, noteLabel);
    if (created) {
      createdLegs.push({ order: created, origGap: g.gap });
      reservedSumCents += toCents(created.limitReservedDollars);
    }
  }

  // L7 + Wave B Size Gate: Resolve fractional capability from registered account + FRACTIONAL_MAX_ORDER_USD
  const regAcct = (accountsList || CONFIG.DEFAULT_ACCOUNTS || []).find(a => a.accountId === acctId);
  const custProf = getCustodianProfile(regAcct || acctId);
  const isFrac = (typeof resolveEffectiveFractionalSupport === 'function')
    ? resolveEffectiveFractionalSupport(regAcct || { accountId: acctId }, cappedBudgetDollars, policyParams).effectiveFractional
    : (regAcct && regAcct.fractionalSupported !== undefined
      ? Boolean(regAcct.fractionalSupported)
      : Boolean(custProf && custProf.supportsFractionalEtf));
  if (!isFrac && createdLegs.length > 0) {
    let remTrancheCents = Math.max(0, budgetCents - reservedSumCents);
    let toppedUp = true;
    while (toppedUp) {
      toppedUp = false;
      // Pass 1: Top up legs that still have >= 1 full share of slot-specific gap;
      // Pass 2: If sub-1-share residuals across VTI ($340) + AVDV ($95) + VXUS ($75) sum to >= 1 share of VXUS/AVDV,
      // sweep into the leg with the largest remaining dollar gap so < 1 share of cash dust remains!
      let candidates = createdLegs
        .filter(c => toCents(c.order.limitPrice) <= remTrancheCents && (c.origGap - c.order.estDollars) >= c.order.livePrice)
        .sort((a, b) => (b.origGap - b.order.estDollars) - (a.origGap - a.order.estDollars));
      if (candidates.length === 0) {
        candidates = createdLegs
          .filter(c => toCents(c.order.limitPrice) <= remTrancheCents)
          .sort((a, b) => (b.origGap - b.order.estDollars) - (a.origGap - a.order.estDollars));
      }
      if (candidates.length > 0) {
        const best = candidates[0].order;
        const limC = toCents(best.limitPrice);
        const pxC = toCents(best.livePrice);
        best.shares += 1;
        best.estDollars = fromCents(toCents(best.estDollars) + pxC);
        best.limitReservedDollars = fromCents(toCents(best.limitReservedDollars) + limC);
        best.remCashAfter = Math.max(0, fromCents(toCents(best.remCashAfter) - limC));
        best.qtyDisplay = `${best.shares.toLocaleString()} Shares (Whole)`;
        best.instructions = best.instructions.replace(/Qty:\s*\d+/, `Qty: ${best.shares}`);
        remTrancheCents -= limC;
        toppedUp = true;
      }
    }
  }
}

function _applySimulatedWaveToHoldings(holdings, waveStep, accountsList) {
  const next = holdings.map(h => Object.assign({}, h));
  const accts = accountsList || (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS);

  // Apply Emergency Cash transfer if simulated in Prep
  for (const pr of waveStep.prepSteps) {
    if (pr.actionType.includes('TRANSFER CASH') && pr.estDollars > 0) {
      const p4 = next.find(h => h.accountId === pr.accountId && h.slotId === 'CASH_P4');
      if (p4) p4.marketValue = Math.max(0, p4.marketValue - pr.estDollars);
      const em = next.find(h => normalizeTaxBucket(h.taxBucket) === 'Emergency_Reserve');
      if (em) em.marketValue += pr.estDollars;
    }
  }

  // Apply Buy orders: deduct estDollars from account cash rows & add/increment ETF holding row
  for (const ord of waveStep.orderSteps) {
    let toDeduct = ord.estDollars;
    const cashRows = next
      .filter(h => h.accountId === ord.accountId && String(h.slotId || '').startsWith('CASH_'))
      .sort((a, b) => (a.slotId === 'CASH_SETTLE' ? -1 : 1)); // consume CASH_SETTLE first, then CASH_P4
    for (const cr of cashRows) {
      if (toDeduct <= 0) break;
      const take = Math.min(cr.marketValue, toDeduct);
      cr.marketValue = fromCents(toCents(cr.marketValue - take));
      cr.shares = cr.marketValue;
      toDeduct = fromCents(toCents(toDeduct - take));
    }

    const reg = accts.find(a => a.accountId === ord.accountId);
    const bucket = reg ? reg.taxBucket : (ord.accountId.includes('TIRA') || ord.accountId.includes('T401K') || ord.accountId.includes('TRAD') ? 'Tax-Deferred' : (ord.accountId.includes('BRK') || ord.accountId.includes('TAX') ? 'Taxable' : 'Tax-Free'));
    const existingPos = next.find(h => h.accountId === ord.accountId && h.ticker === ord.ticker);
    if (existingPos) {
      existingPos.shares += ord.shares;
      existingPos.marketValue = fromCents(toCents(existingPos.marketValue + ord.estDollars));
      existingPos.costBasis = fromCents(toCents((existingPos.costBasis || 0) + ord.estDollars));
    } else {
      next.push({
        lotId: `SIM_${ord.accountId}_${ord.ticker}`,
        accountId: ord.accountId,
        taxBucket: bucket,
        ticker: ord.ticker,
        slotId: ord.slotId,
        shares: ord.shares,
        price: ord.livePrice,
        marketValue: ord.estDollars,
        costBasis: ord.estDollars,
        daysHeld: 1,
        holdingPeriod: 'Short-Term',
        glDollar: 0,
        glPct: 0,
        unrealizedPct: 0
      });
    }
  }
  return next;
}

/**
 * FIX-09-1..8: Renders generated Wave tickets, Completed Fill Recap, or Preview into Tab 09 Section 2
 * using a compact 6-column (1,160px) zero-horizontal-scroll card layout with Section 1 highlight sync.
 */
function renderWaveTicketsToSheet(sheet, plan) {
  if (!sheet || !plan) return;
  if (sheet.getMaxRows() < 55) {
    sheet.insertRowsAfter(sheet.getMaxRows(), 55 - sheet.getMaxRows());
  }
  if (sheet.getMaxColumns() < 6) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), 6 - sheet.getMaxColumns());
  } else if (sheet.getMaxColumns() > 6) {
    sheet.deleteColumns(7, sheet.getMaxColumns() - 6);
  }

  // Highlight active selected wave row in Section 1 (Rows 8..15) and write live E8:E16 values (CT-01)
  for (let w = 1; w <= 8; w++) {
    const rIdx = 7 + w;
    const isSel = w === plan.selectedWave;
    const rowBg = isSel ? '#e8f0fe' : (rIdx % 2 === 0 ? '#ffffff' : '#f8fafc');
    try {
      sheet.getRange(rIdx, 1, 1, 6).setBackground(rowBg);
    } catch (e) { }
  }
  if (Array.isArray(plan.wavesSummary) && plan.wavesSummary.length > 0) {
    const statusEval = {
      waves: plan.wavesSummary,
      allComplete: Boolean(plan.allComplete || plan.wavesSummary.every(w => w && (w.completed || w.status === 'COMPLETED')))
    };
    refreshStagedWaveStatusColumn(sheet.getParent ? sheet.getParent() : null, { sheet, statusEval });
  } else {
    refreshStagedWaveStatusColumn(sheet.getParent ? sheet.getParent() : null, { sheet });
  }

  // Keep Row 17 F17 selector synchronized
  try {
    const selVal = (plan.selectedWave === plan.nextDueWave && !plan.explicitWaveRequested)
      ? 'Next due (auto)'
      : `Wave ${plan.selectedWave}`;
    sheet.getRange('F17').setValue(selVal);
  } catch (e) { }

  const wMeta = plan.waveMeta || {};
  const win = plan.windowStatus || { code: 'OFF_HOURS', label: '10:00 AM – 3:30 PM ET Recommended', bg: '#d9ead3', fg: '#274e13' };
  const isGateBlocked = Boolean(plan.safetyCheck && !plan.safetyCheck.passed);
  const stateTag = isGateBlocked
    ? '⛔ SAFETY GATE BLOCKED — DO NOT PLACE'
    : (plan.renderState === 'COMPLETED_RECAP'
      ? 'COMPLETED · FILL RECAP (READ-ONLY)'
      : (plan.renderState === 'FUTURE_PREVIEW' ? 'PREVIEW — NOT FOR EXECUTION' : 'NEXT DUE'));
  const hdrBg = isGateBlocked
    ? '#990000'
    : (plan.renderState === 'COMPLETED_RECAP' ? '#1e4620' : (plan.renderState === 'FUTURE_PREVIEW' ? '#4b5563' : '#1b365d'));

  const totalWavesCount = (Array.isArray(plan.wavesSummary) && plan.wavesSummary.length > 0) ? plan.wavesSummary.length : 8;
  const waveMenuLbl = typeof getMenuLabel === 'function' ? getMenuLabel('GET_WAVE_ORDERS', "Get today's wave orders") : "Get today's wave orders";
  sheet.getRange('A18:F18').merge().setValue(
    `2. WAVE ${plan.selectedWave} OF ${totalWavesCount} · ${stateTag} · ${wMeta.weekdayLabel || ''} (Prep: ${wMeta.prepDate || ''}) | Generated ${plan.generatedAtLabel || ''}`
  ).setBackground(hdrBg).setFontColor('#ffffff').setFontWeight('bold').setFontSize(10.5).setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(18, 30);

  // FIX-09-5: Formula-driven TODAY() staleness guard on NEXT_DUE_LIVE
  const bannerRange = sheet.getRange('A19:F19').merge();
  if (isGateBlocked) {
    const firstErr = (plan.safetyCheck.violations && plan.safetyCheck.violations[0] && plan.safetyCheck.violations[0].message) || 'Pre-Trade Invariant Failed';
    bannerRange.setValue(`⛔ SAFETY GATE BLOCKED — DO NOT PLACE ANY ORDER: ${firstErr}`)
      .setBackground('#f4cccc').setFontColor('#990000');
  } else if (plan.renderState === 'NEXT_DUE_LIVE' && !plan.safeModeBlocked && /^\d{4}-\d{2}-\d{2}$/.test(plan.generatedDateIso || '')) {
    const parts = plan.generatedDateIso.split('-').map(x => parseInt(x, 10));
    const esc = (s) => String(s || '').replace(/"/g, '""');
    const staleMsg = `\u26d4 STALE TICKETS (Generated ${plan.generatedDateIso}) \u2014 Re-run Portfolio OS -> ${waveMenuLbl} at 10:00 AM ET before placing any order!`;
    const liveMsg = `${win.label} | Wash-Sale: ${plan.washSaleStatus}`;
    bannerRange.setFormula(`=IF(TODAY()>DATE(${parts[0]},${parts[1]},${parts[2]}),"${esc(staleMsg)}","${esc(liveMsg)}")`)
      .setBackground(win.bg || '#d9ead3').setFontColor(win.fg || '#274e13');
  } else {
    bannerRange.setValue(`${win.label} | Wash-Sale: ${plan.washSaleStatus}`)
      .setBackground(win.bg || '#f3f4f6').setFontColor(win.fg || '#374151');
  }
  bannerRange.setFontWeight('bold').setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(19, 36);

  // FIX-09-4 & FIX-09-7: Plan <-> Tickets Reconciliation Strip (Row 20)
  const rec = plan.reconciliation || { plannedTotal: 0, ticketTotal: 0, diffTotal: 0, diffPct: 0, severity: 'GREEN', whySummary: '' };
  const recBg = rec.severity === 'RED' ? '#f4cccc' : (rec.severity === 'AMBER' ? '#fce5cd' : '#d9ead3');
  const recFg = rec.severity === 'RED' ? '#990000' : (rec.severity === 'AMBER' ? '#7f6000' : '#274e13');
  const hashTag = plan.safetyCheck && plan.safetyCheck.ticketHash ? ` | Ticket SHA: ${plan.safetyCheck.ticketHash.slice(0, 10)}` : '';
  const signDiff = `${rec.diffTotal >= 0 ? '+' : '-'}$${Math.round(Math.abs(rec.diffTotal)).toLocaleString()}`;
  sheet.getRange('A20:F20').merge().setValue(
    `Plan <-> Tickets: Planned $${Math.round(rec.plannedTotal).toLocaleString()} vs ${plan.renderState === 'COMPLETED_RECAP' ? 'Settled/Held' : 'Tickets'} $${Math.round(rec.ticketTotal).toLocaleString()} (Diff ${signDiff}, ${(rec.diffPct * 100).toFixed(1)}% — ${rec.whySummary})${hashTag}`
  ).setBackground(recBg).setFontColor(recFg).setFontWeight('bold').setFontSize(9.5).setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(20, 28);

  // Row 21 Headers
  const headers21 = plan.renderState === 'COMPLETED_RECAP'
    ? ['Settled Status', 'Custodian & Account', 'ETF Ticker', 'Shares / Source', 'Position / Fill ($)', 'Completed Wave Recap Note']
    : ['Step & Window', 'Custodian & Account', 'Action & Ticker', 'Qty & Price Guard', 'Order Amount', 'Prescriptive Step-by-Step Instructions'];
  sheet.getRange(21, 1, 1, 6).setValues([headers21])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold').setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(21, 28);

  const clearRows = Math.max(26, sheet.getMaxRows() - 21);
  sheet.getRange(22, 1, clearRows, 6).clearContent().setBackground(null).setFontWeight('normal').setFontColor('#000000');

  let rows = [];
  const rowStyles = [];

  if (plan.renderState === 'COMPLETED_RECAP') {
    if (plan.recapRows && plan.recapRows.length > 0) {
      rows = plan.recapRows.map(rc => {
        rowStyles.push({ bg: '#f0fdf4', height: 48 });
        return [
          `${rc.recapLabel}`,
          `${rc.accountLabel}`,
          `SETTLED — ${rc.ticker}`,
          `${rc.shares > 0 ? rc.shares.toFixed(3) + ' sh' : 'Agg Holding'}\n(${rc.source})`,
          `$${Math.round(rc.dollars || 0).toLocaleString()}`,
          rc.note
        ];
      });
    } else {
      rowStyles.push({ bg: '#f0fdf4', height: 46 });
      rows = [['COMPLETED', 'All Accounts', 'WAVE SETTLED', '0 Orders Remaining', '$0', 'Wave status verified COMPLETED from Tab 03. No pending BUY tickets remain.']];
    }
  } else {
    const isPrev = plan.renderState === 'FUTURE_PREVIEW';
    const amtPrefix = isPrev ? 'Est. ' : '';
    const appendStepRow = (s, groupTag) => {
      let guardLine = 'Prep / Internal';
      if (s.actionType && s.actionType.includes('Dollar Market')) {
        guardLine = `Market $ (Spread <= $${(s.maxSpreadDollars || 0.10).toFixed(2)})`;
      } else if (s.limitPrice > 0 && s.actionType && s.actionType.startsWith('BUY')) {
        guardLine = `Limit <= $${s.limitPrice.toFixed(2)} (Ref $${(s.livePrice || 0).toFixed(2)})`;
      } else if (s.unblockDateIso) {
        guardLine = `Unblocks: ${s.unblockDateIso}`;
      }
      const acctCell = `${s.accountLabel}\nAvail Cash: $${Math.round(s.liveAcctCash || 0).toLocaleString()}`;
      const actionCell = s.ticker && s.ticker !== 'CASH' && s.ticker !== 'POLICY'
        ? `${s.actionType}\nTicker: ${s.ticker}`
        : `${s.actionType}`;
      const qtyCell = `${s.qtyDisplay}\n${guardLine}`;
      const amtCell = s.estDollars > 0
        ? `${amtPrefix}$${Math.round(s.estDollars).toLocaleString()}\nRem Cash: $${Math.round(s.remCashAfter || 0).toLocaleString()}`
        : `${groupTag}\nRem Cash: $${Math.round(s.remCashAfter || 0).toLocaleString()}`;
      const isHold = groupTag === 'On Hold';
      const isPrep = groupTag === 'Prep (T-1)';
      rowStyles.push({
        bg: isHold ? '#f4cccc' : (isPrep ? '#fff2cc' : (rows.length % 2 === 0 ? '#ffffff' : '#f8fafc')),
        height: isPrep ? 54 : 68
      });
      const instrText = s.whyThisOrder ? `${s.instructions}\n💡 Why: ${s.whyThisOrder}` : s.instructions;
      rows.push([`${s.stepId}\n${s.timing}`, acctCell, actionCell, qtyCell, amtCell, instrText]);
    };

    for (const pr of (plan.prepSteps || [])) appendStepRow(pr, 'Prep (T-1)');
    for (const ex of (plan.executableOrders || [])) appendStepRow(ex, 'Place now');
    for (const hd of (plan.onHoldOrders || [])) appendStepRow(hd, 'On Hold');

    if (plan.accountSubtotals && plan.accountSubtotals.length > 0) {
      const subText = plan.accountSubtotals.map(st =>
        `${st.custodian || 'Acct'} ${st.accountSuffix}: ${st.orderCount} order(s), ${amtPrefix}$${Math.round(st.totalEstDollars).toLocaleString()}, cash left $${Math.round(st.cashRemaining).toLocaleString()}`
      ).join('  |  ');
      rowStyles.push({ bg: '#eef2f6', height: 34 });
      rows.push(['SUBTOTALS', 'Per-Account Totals', `${plan.executableOrders.length} Executable`, `Cash Left Included`, `${amtPrefix}$${Math.round(rec.ticketTotal).toLocaleString()}`, subText]);
    }
  }

  if (rows.length > 0) {
    sheet.getRange(22, 1, rows.length, 6).setNumberFormat('@');
    sheet.getRange(22, 1, rows.length, 6).setValues(rows).setWrap(true).setVerticalAlignment('middle');
    for (let i = 0; i < rows.length; i++) {
      const rIdx = 22 + i;
      const st = rowStyles[i] || { bg: '#ffffff', height: 58 };
      sheet.getRange(rIdx, 1, 1, 6).setBackground(st.bg);
      sheet.getRange(rIdx, 1).setFontWeight('bold').setHorizontalAlignment('center');
      sheet.getRange(rIdx, 3, 1, 3).setFontWeight('bold');
      sheet.setRowHeight(rIdx, st.height);
    }
  }

  const footerRow = 22 + rows.length + 1;
  sheet.getRange(footerRow, 1, 1, 6).merge().setValue(
    'WHAT HAPPENS AFTER TODAY\'S TRADES (ZERO MANUAL CHECKOFF):\n' +
    '1) Confirm DRIP = No on new ETFs.  2) Next business day (T+1), SimpleFIN Sync (Menu #6 or 6am auto-sync) updates Tab 03 and flips this wave to COMPLETED automatically.  ' +
    '3) Want this checklist in your inbox? Click Portfolio OS -> 📧 Email Staged Wave Briefing & Roadmap Now.'
  ).setBackground('#e8f0fe').setFontColor('#1b365d').setFontWeight('bold').setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(footerRow, 54);

  const colWidths = [95, 185, 225, 155, 135, 365];
  for (let c = 0; c < colWidths.length; c++) {
    sheet.setColumnWidth(c + 1, colWidths[c]);
  }
}

function _writeStagedWaveTicketsToSheet(sheet, plan) {
  return renderWaveTicketsToSheet(sheet, plan);
}

// ============================================================================
// v2.4.0: Automated Prescriptive HTML Email Briefing & Lifecycle Reminder Engine
// ============================================================================

const US_MARKET_HOLIDAYS_SET = {
  '2026-01-01': true, '2026-01-19': true, '2026-02-16': true, '2026-04-03': true,
  '2026-05-25': true, '2026-06-19': true, '2026-07-03': true, '2026-09-07': true,
  '2026-11-26': true, '2026-12-25': true,
  '2027-01-01': true, '2027-01-18': true, '2027-02-15': true, '2027-03-26': true,
  '2027-05-31': true, '2027-06-18': true, '2027-07-05': true, '2027-09-06': true,
  '2027-11-25': true, '2027-12-24': true
};

function _parseIsoUtc(isoStr) {
  const parts = String(isoStr || '').trim().split('-');
  if (parts.length !== 3) return null;
  return new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
}

function _formatIsoUtc(dt) {
  const y = dt.getUTCFullYear();
  const m = ('0' + (dt.getUTCMonth() + 1)).slice(-2);
  const d = ('0' + dt.getUTCDate()).slice(-2);
  return `${y}-${m}-${d}`;
}

function _isUsTradingDayUtc(dt) {
  const dow = dt.getUTCDay();
  if (dow === 0 || dow === 6) return false;
  return !US_MARKET_HOLIDAYS_SET[_formatIsoUtc(dt)];
}

function _prevBusinessDayIso(isoStr) {
  const dt = _parseIsoUtc(isoStr);
  if (!dt) return '';
  for (let i = 0; i < 10; i++) {
    dt.setUTCDate(dt.getUTCDate() - 1);
    if (_isUsTradingDayUtc(dt)) return _formatIsoUtc(dt);
  }
  return '';
}

function _nextBusinessDayIso(isoStr) {
  const dt = _parseIsoUtc(isoStr);
  if (!dt) return '';
  for (let i = 0; i < 10; i++) {
    dt.setUTCDate(dt.getUTCDate() + 1);
    if (_isUsTradingDayUtc(dt)) return _formatIsoUtc(dt);
  }
  return '';
}

function _diffCalendarDaysIso(fromIso, toIso) {
  const a = _parseIsoUtc(fromIso);
  const b = _parseIsoUtc(toIso);
  if (!a || !b) return 9999;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

/**
 * Pure Lifecycle Milestone Evaluator (T-7 Lookahead, T-1 SWVXX Prep, T+0 Trade Day, T+1 Settlement & Next-Month Handoff).
 */
function evaluateWaveReminderMilestone(evalDateIso, wavesSummary) {
  const waves = Array.isArray(wavesSummary) && wavesSummary.length > 0 ? wavesSummary : getStagedWaveDefinitions();
  const todayIso = String(evalDateIso || '').trim();

  for (let i = 0; i < waves.length; i++) {
    const w = waves[i];
    if (!w || !w.tradeDate) continue;
    const nextWave = i + 1 < waves.length ? waves[i + 1] : null;
    const tMinus1 = _prevBusinessDayIso(w.tradeDate);
    const tPlus1 = _nextBusinessDayIso(w.tradeDate);
    const daysOut = _diffCalendarDaysIso(todayIso, w.tradeDate);

    // 1. T+1 Post-Trade Follow-Up & Next-Month Preview (fires whether w already auto-flipped COMPLETED at 6am or still pending!)
    if (todayIso === tPlus1) {
      return {
        shouldSend: true,
        milestone: 'T_PLUS_1',
        milestoneLabel: 'POST-TRADE T+1 CHECK & NEXT MONTH PREVIEW',
        targetWave: w.wave,
        waveMeta: w,
        nextWaveMeta: nextWave,
        dedupeKey: `WAVE_REMINDER_${w.wave}_T_PLUS_1_${todayIso}`
      };
    }
    // 2. T+0 Scheduled Trade Morning (fires if wave not yet marked completed)
    if (todayIso === w.tradeDate && !w.completed) {
      return {
        shouldSend: true,
        milestone: 'T_0',
        milestoneLabel: 'ACTION TODAY: WAVE TRADE TICKETS (10:00–11:30 AM ET)',
        targetWave: w.wave,
        waveMeta: w,
        nextWaveMeta: nextWave,
        dedupeKey: `WAVE_REMINDER_${w.wave}_T_0_${todayIso}`
      };
    }
    // 3. T-1 Business Day Prior (SWVXX Liquidation & Cash Prep)
    if (todayIso === tMinus1 && !w.completed) {
      return {
        shouldSend: true,
        milestone: 'T_MINUS_1',
        milestoneLabel: 'ACTION TODAY (<4:00 PM ET): T-1 SWVXX & CASH PREP',
        targetWave: w.wave,
        waveMeta: w,
        nextWaveMeta: nextWave,
        dedupeKey: `WAVE_REMINDER_${w.wave}_T_MINUS_1_${todayIso}`
      };
    }
    // 4. T-7 Calendar Day Heads-Up
    if (daysOut === 7 && !w.completed) {
      return {
        shouldSend: true,
        milestone: 'T_MINUS_7',
        milestoneLabel: '1-WEEK HEADS-UP: UPCOMING STAGED WAVE',
        targetWave: w.wave,
        waveMeta: w,
        nextWaveMeta: nextWave,
        dedupeKey: `WAVE_REMINDER_${w.wave}_T_MINUS_7_${todayIso}`
      };
    }
  }

  return {
    shouldSend: false,
    milestone: 'NONE',
    milestoneLabel: 'NO SCHEDULED MILESTONE TODAY',
    targetWave: null,
    waveMeta: null,
    nextWaveMeta: null,
    dedupeKey: ''
  };
}

function _escEmailHtml(val) {
  const safeStr = (typeof scrubRawAccountNumbersInText === 'function')
    ? scrubRawAccountNumbersInText(val == null ? '' : val)
    : String(val == null ? '' : val);
  return safeStr
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Pure Prescriptive HTML Email Renderer (Works headlessly for T38 & live via MailApp).
 */
function renderStagedWaveEmailHtml(opts) {
  const o = opts || {};
  const plan = o.plan || {};
  const milestone = o.milestone || 'ON_DEMAND';
  const todayIso = o.evalDateIso || '';
  const sheetUrl = o.sheetUrl || '';
  const wMeta = plan.waveMeta || {};
  const wavesList = plan.wavesSummary || [];
  const nextWave = o.nextWaveMeta || wavesList.find(w => w.wave === (plan.selectedWave || 1) + 1) || null;

  let badgeText = 'ON-DEMAND STAGED DEPLOYMENT BRIEFING';
  let headerBg = '#1b365d';
  let subjectPrefix = `[Portfolio OS] Wave ${plan.selectedWave} Roadmap & Prescriptive Order Guide`;
  let actionChecklistHtml = '';

  if (milestone === 'T_MINUS_7') {
    badgeText = 'T-7 DAYS HEADS-UP — NEXT WEEK\'S WAVE';
    headerBg = '#1b365d';
    subjectPrefix = `[Portfolio OS] 1-Week Heads-Up: Wave ${plan.selectedWave} (${wMeta.weekdayLabel})`;
    actionChecklistHtml = `
      <li><strong>No trades to place today.</strong> Your uninvested cash continues earning ~4%+ in <code>SWVXX</code> / <code>SPAXX</code>.</li>
      <li><strong>Mark T-1 Prep Day (${_escEmailHtml(wMeta.prepDate)}, before 4:00 PM ET):</strong> You will receive a T-1 email with exact <code>SWVXX</code> mutual fund liquidation amounts so cash settles overnight.</li>
      <li><strong>Mark Trade Day (${_escEmailHtml(wMeta.weekdayLabel)}, 10:00–11:30 AM ET):</strong> Planned deployment is <strong>$${Math.round(plan.totalBondDollars || 0).toLocaleString()} Bonds</strong> + <strong>$${Math.round(plan.totalEquityDollars || 0).toLocaleString()} Equities</strong> across <code>${_escEmailHtml(wMeta.accountsSummary)}</code>.</li>
    `;
  } else if (milestone === 'T_MINUS_1') {
    badgeText = 'ACTION TODAY (BEFORE 4:00 PM ET) — T-1 SWVXX PREP';
    headerBg = '#b45309';
    subjectPrefix = `[ACTION TODAY <4PM ET] Wave ${plan.selectedWave} T-1 SWVXX & Cash Prep`;
    actionChecklistHtml = `
      <li><strong>Step 1 — Execute the Yellow Prep Card(s) Below Before 4:00 PM ET Today:</strong> Sell any purchased <code>SWVXX</code> mutual fund shares in the listed Schwab account(s) so proceeds settle into sweep cash overnight.</li>
      <li><strong>Step 2 — Do NOT Place ETF Buy Orders Today:</strong> Wait until tomorrow (<strong>${_escEmailHtml(wMeta.weekdayLabel)}</strong>) between <strong>10:00 AM – 11:30 AM ET</strong>.</li>
      <li><strong>Step 3 — Watch for Tomorrow's 7:00 AM ET Briefing:</strong> Tomorrow's email will contain your full Trade Day order cards.</li>
    `;
  } else if (milestone === 'T_0') {
    badgeText = 'TRADE DAY — EXECUTE BETWEEN 10:00 AM & 3:30 PM ET';
    headerBg = '#1e4620';
    subjectPrefix = `[TRADE DAY] Wave ${plan.selectedWave} Prescriptive Order Tickets (${wMeta.weekdayLabel})`;
    const waveOrderActionLbl = typeof getMenuLabel === 'function' ? getMenuLabel('GET_WAVE_ORDERS', "Get today's wave orders") : "Get today's wave orders";
    actionChecklistHtml = `
      <li><strong>Step 1 — Wait Until 10:00 AM ET:</strong> Avoid 9:30–9:45 AM opening spread distortion. Ideal window is <strong>10:00–11:30 AM ET</strong> (hard cutoff <strong>3:30 PM ET</strong>).</li>
      <li><strong>Step 2 — Refresh Live Prices in Sheet at 10:00 AM ET:</strong> Open the Google Sheet and click <code>Portfolio OS &rarr; ${_escEmailHtml(waveOrderActionLbl)}</code> (leave blank &rarr; OK) so limit collars reflect live morning quotes.</li>
      <li><strong>Step 3 — Place Each Order Card Below:</strong>
        <ul>
          <li><strong>Fidelity (<code>FID-*</code>):</strong> Confirm <code>Ask - Bid</code> spread is within the card's guard, then enter a <strong>Dollar Market Order (Day)</strong>.</li>
          <li><strong>Schwab (<code>SCHW-*</code>):</strong> Enter the exact <strong>Whole-Share Limit Order (Day)</strong> and verify <strong>Reinvest Dividends = No</strong>.</li>
        </ul>
      </li>
      <li><strong>Step 4 — Done for Today!</strong> You do <strong>NOT</strong> need to manually check off or mark anything complete. Tomorrow's T+1 email will confirm automatic completion.</li>
    `;
  } else if (milestone === 'T_PLUS_1') {
    badgeText = 'POST-TRADE T+1 FOLLOW-UP & NEXT MONTH PREVIEW';
    headerBg = '#1b365d';
    const isAlreadyDone = Boolean(wMeta.completed);
    subjectPrefix = `[Post-Trade T+1] Verify Wave ${plan.selectedWave} Completion & Next Wave Date`;
    const waveOrderActionLbl = typeof getMenuLabel === 'function' ? getMenuLabel('GET_WAVE_ORDERS', "Get today's wave orders") : "Get today's wave orders";
    actionChecklistHtml = `
      <li><strong>Step 1 — Confirm Automatic Wave Completion (${isAlreadyDone ? 'ALREADY VERIFIED COMPLETED!' : 'Run 1-Click Sync'}):</strong>
        ${isAlreadyDone
        ? `Your morning sync already detected your settled positions — <strong>Wave ${plan.selectedWave} is officially marked COMPLETED</strong> on Tab 09!`
        : `Open your Google Sheet and click <code>Portfolio OS &rarr; 6. Sync SimpleFIN Balances &amp; Transactions Now</code>. Once settled trades post to Tab 03, <strong>Wave ${plan.selectedWave} flips to COMPLETED automatically</strong> (zero manual checkoff).`}
      </li>
      <li><strong>Step 2 — Had Any Unfilled Order Yesterday?</strong> If cash remains uninvested, simply click <code>${_escEmailHtml(waveOrderActionLbl)}</code> at <strong>10:00 AM ET today</strong> — it sizes only what is left.</li>
      <li><strong>Step 3 — Verify <code>DRIP = OFF</code>:</strong> Confirm Dividend Reinvestment is set to <strong>No / Deposit to Core</strong> on newly purchased ETFs (and if Taxable lots settled, optionally drop CSVs &amp; run <code>Menu #7</code> + <code>#8</code>).</li>
      ${nextWave ? `<li><strong>Step 4 — Next Month's Scheduled Wave (Wave ${nextWave.wave}):</strong> T-1 Prep on <strong>${_escEmailHtml(nextWave.prepDate)}</strong> &rarr; Trade Day on <strong>${_escEmailHtml(nextWave.weekdayLabel)}</strong> (<em>${_escEmailHtml(nextWave.title)}</em>). We will email you 7 days prior!</li>` : '<li><strong>All 8 Staged Waves Reached!</strong> Next milestone: Phase 5 Verification (Day 31 post-Wave 8).</li>'}
    `;
  } else {
    // ON_DEMAND (Menu-triggered anytime)
    const recentWave = wavesList.filter(w => w.completed).slice(-1)[0] || null;
    // Also check if a wave's tradeDate was today or yesterday (e.g. Wave 1 filled today, awaiting T+1 settlement!)
    const justTradedToday = wavesList.find(w => !w.completed && (w.tradeDate === todayIso || _nextBusinessDayIso(w.tradeDate) === todayIso));
    actionChecklistHtml = `
      ${justTradedToday ? `<li><strong>Finished Wave ${justTradedToday.wave} Trades Today?</strong> You do <strong>NOT</strong> need to mark anything complete! Tomorrow (<code>T+1</code>, ${_escEmailHtml(_nextBusinessDayIso(justTradedToday.tradeDate))}), run <code>Portfolio OS &rarr; 6. Sync SimpleFIN Balances &amp; Transactions Now</code> (or let 6:00 AM auto-sync run) and Wave ${justTradedToday.wave} will flip to <strong>COMPLETED</strong> automatically. Also double-check <code>DRIP = No</code> on new ETFs.</li>` : ''}
      ${recentWave && !justTradedToday ? `<li><strong>Latest Completed Wave:</strong> Wave ${recentWave.wave} (${_escEmailHtml(recentWave.weekdayLabel)}) is verified <strong>COMPLETED</strong>.</li>` : ''}
      <li><strong>Active / Next Due Wave Shown Below:</strong> <strong>Wave ${plan.selectedWave} of 8</strong> — T-1 Prep: <strong>${_escEmailHtml(wMeta.prepDate)}</strong> | Trade Day: <strong>${_escEmailHtml(wMeta.weekdayLabel)} (10:00–11:30 AM ET)</strong>.</li>
      <li><strong>Automated Lifecycle Emails:</strong> When <code>Menu #10</code> triggers are installed and <code>WAVE_EMAIL_REMINDERS = TRUE</code>, you automatically receive prescriptive emails at <strong>T-7</strong>, <strong>T-1</strong>, <strong>T+0</strong>, and <strong>T+1</strong>.</li>
    `;
  }

  const cardsToRender = (milestone === 'T_PLUS_1' && wMeta.completed && nextWave && plan.selectedWave === wMeta.wave)
    ? []
    : (plan.allSteps || []);

  const stepCardsHtml = cardsToRender.map(s => {
    const isPrep = String(s.stepId || '').startsWith('Prep') || String(s.stepId || '').startsWith('Post');
    const cardBorder = isPrep ? '#d97706' : '#1b365d';
    const cardHeaderBg = isPrep ? '#fef3c7' : '#e8f0fe';
    const cardHeaderFg = isPrep ? '#92400e' : '#1b365d';
    const guardDesc = (s.actionType && s.actionType.includes('Dollar Market'))
      ? `Market $ Order (Confirm Ask - Bid <= $${(s.maxSpreadDollars || 0.10).toFixed(2)})`
      : (s.limitPrice > 0 && s.actionType && s.actionType.startsWith('BUY')
        ? `Limit <= $${s.limitPrice.toFixed(2)} (+${s.collarBps || 15} bps over $${(s.livePrice || 0).toFixed(2)})`
        : 'N/A (Prep / Internal Action)');

    const instrLines = String(s.instructions || '')
      .split('\n')
      .filter(Boolean)
      .map(ln => `<div style="margin-bottom:5px; line-height:1.45;">${_escEmailHtml(ln)}</div>`)
      .join('');

    return `
      <div style="border:1px solid ${cardBorder}; border-left:5px solid ${cardBorder}; border-radius:6px; margin-bottom:14px; background:#ffffff; overflow:hidden;">
        <div style="background:${cardHeaderBg}; color:${cardHeaderFg}; padding:8px 12px; font-weight:bold; font-size:14px;">
          ${_escEmailHtml(s.stepId)} &bull; ${_escEmailHtml(s.actionType)}${s.ticker && s.ticker !== 'CASH' ? ' &mdash; ' + _escEmailHtml(s.ticker) : ''}
          <span style="float:right;">${s.estDollars > 0 ? 'Est. $' + Math.round(s.estDollars).toLocaleString() : _escEmailHtml(s.timing)}</span>
        </div>
        <div style="padding:10px 12px; font-size:13px; color:#1f2937;">
          <table style="width:100%; border-collapse:collapse; margin-bottom:8px; font-size:12.5px;">
            <tr>
              <td style="padding:3px 0; width:50%;"><strong>Account:</strong> ${_escEmailHtml(s.accountLabel)}</td>
              <td style="padding:3px 0; width:50%;"><strong>When:</strong> ${_escEmailHtml(s.timing)}</td>
            </tr>
            <tr>
              <td style="padding:3px 0;"><strong>Exact Qty / Dollars:</strong> <span style="color:#1b365d; font-weight:bold;">${_escEmailHtml(s.qtyDisplay)}</span></td>
              <td style="padding:3px 0;"><strong>Price / Spread Guard:</strong> ${_escEmailHtml(guardDesc)}</td>
            </tr>
            <tr>
              <td style="padding:3px 0;"><strong>Available Cash:</strong> $${Math.round(s.liveAcctCash || 0).toLocaleString()}</td>
              <td style="padding:3px 0;"><strong>Est. Cash Remaining:</strong> $${Math.round(s.remCashAfter || 0).toLocaleString()}</td>
            </tr>
          </table>
          <div style="background:#f8fafc; border-top:1px solid #e5e7eb; padding:8px 10px; border-radius:4px; font-size:13px;">
            <div style="font-weight:bold; color:#334e68; margin-bottom:4px;">Step-by-Step Custodian Instructions:</div>
            ${instrLines}
          </div>
        </div>
      </div>
    `;
  }).join('');

  const nextWaveBannerHtml = nextWave ? `
    <div style="background:#f0fdf4; border:1px solid #86efac; border-radius:6px; padding:12px 14px; margin:16px 0;">
      <div style="font-weight:bold; color:#166534; font-size:14px; margin-bottom:4px;">
        UPCOMING NEXT WAVE: Wave ${nextWave.wave} of 8 &mdash; ${_escEmailHtml(nextWave.weekdayLabel)}
      </div>
      <div style="font-size:13px; color:#14532d; line-height:1.45;">
        <strong>T-1 SWVXX Prep Date:</strong> ${_escEmailHtml(nextWave.prepDate)} (Before 4:00 PM ET)<br>
        <strong>Focus:</strong> ${_escEmailHtml(nextWave.title)}<br>
        <strong>Accounts:</strong> ${_escEmailHtml(nextWave.accountsSummary)}
      </div>
    </div>
  ` : '';

  const scheduleRowsHtml = wavesList.map(w => {
    const stBg = w.status === 'COMPLETED' ? '#dcfce7' : (w.status === 'NEXT DUE' ? '#fef3c7' : '#f3f4f6');
    const stFg = w.status === 'COMPLETED' ? '#166534' : (w.status === 'NEXT DUE' ? '#92400e' : '#374151');
    return `
      <tr>
        <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb; font-weight:bold;">Wave ${w.wave}</td>
        <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb;">${_escEmailHtml(w.weekdayLabel)}<br><span style="color:#6b7280; font-size:11px;">Prep: ${_escEmailHtml(w.prepDate)}</span></td>
        <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb;">${_escEmailHtml(w.title)}</td>
        <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb; text-align:center;">
          <span style="background:${stBg}; color:${stFg}; padding:2px 7px; border-radius:10px; font-weight:bold; font-size:11px;">${_escEmailHtml(w.status)}</span>
        </td>
      </tr>
    `;
  }).join('');

  const htmlBody = `
    <div style="max-width:680px; margin:0 auto; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; color:#111827; line-height:1.5;">
      <div style="background:${headerBg}; color:#ffffff; padding:16px 18px; border-radius:8px 8px 0 0;">
        <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.8px; opacity:0.9;">${_escEmailHtml(badgeText)}</div>
        <div style="font-size:19px; font-weight:bold; margin-top:4px;">Wave ${plan.selectedWave} of 8 &mdash; ${_escEmailHtml(wMeta.weekdayLabel || '')}</div>
        <div style="font-size:13px; margin-top:3px; opacity:0.95;">${_escEmailHtml(wMeta.title || '')}</div>
      </div>

      <div style="border:1px solid #d1d5db; border-top:none; padding:16px 18px; border-radius:0 0 8px 8px; background:#ffffff;">
        ${sheetUrl ? `<div style="margin-bottom:14px;"><a href="${_escEmailHtml(sheetUrl)}" style="display:inline-block; background:#1b365d; color:#ffffff; text-decoration:none; padding:8px 14px; border-radius:5px; font-weight:bold; font-size:13px;">Open Portfolio OS Google Sheet &rarr; Tab 09</a></div>` : ''}

        <div style="background:#f8fafc; border-left:4px solid #1b365d; padding:12px 14px; border-radius:4px; margin-bottom:16px;">
          <div style="font-weight:bold; color:#1b365d; font-size:14px; margin-bottom:6px;">What To Do Step-by-Step:</div>
          <ol style="margin:0; padding-left:18px; font-size:13.5px; color:#1f2937;">
            ${actionChecklistHtml}
          </ol>
        </div>

        ${plan.renderState === 'COMPLETED_RECAP' && plan.recapRows && plan.recapRows.length > 0 ? `
          <div style="font-weight:bold; font-size:15px; color:#1e4620; margin:16px 0 8px 0;">
            Completed Wave ${plan.selectedWave} Settled Fill Recap (Read-Only)
          </div>
          <table style="width:100%; border-collapse:collapse; font-size:12px; border:1px solid #d1d5db; margin-bottom:14px;">
            <tr style="background:#1e4620; color:#ffffff; text-align:left;">
              <th style="padding:6px 8px;">Status</th><th style="padding:6px 8px;">Account</th><th style="padding:6px 8px;">Ticker</th><th style="padding:6px 8px; text-align:right;">Settled/Held</th>
            </tr>
            ${plan.recapRows.map(rc => `
              <tr>
                <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb;">${_escEmailHtml(rc.recapLabel)}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb;">${_escEmailHtml(rc.accountLabel)}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb;"><strong>${_escEmailHtml(rc.ticker)}</strong> (${_escEmailHtml(rc.source)})</td>
                <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb; text-align:right;">$${Math.round(rc.dollars || 0).toLocaleString()}</td>
              </tr>
            `).join('')}
          </table>
        ` : ''}

        ${cardsToRender.length > 0 ? `
          <div style="font-weight:bold; font-size:15px; color:#1b365d; margin:16px 0 8px 0;">
            Prescriptive Action Cards — Wave ${plan.selectedWave} (${_escEmailHtml(plan.washSaleStatus || 'Wash-Sale Checked')})
          </div>
          <div style="font-size:12px; color:#4b5563; margin-bottom:10px;">
            Reference quotes shown below; on Trade Morning at 10:00 AM ET, click <strong>${_escEmailHtml(typeof getMenuLabel === 'function' ? getMenuLabel('GET_WAVE_ORDERS', "Get today's wave orders") : "Get today's wave orders")}</strong> in the Sheet for live Ask collars.
          </div>
          ${stepCardsHtml}
        ` : ''}

        ${nextWaveBannerHtml}

        <div style="font-weight:bold; font-size:14px; color:#1b365d; margin:18px 0 8px 0;">
          8-Wave Deployment Progress (${plan.completedCount || 0} / 8 Completed)
        </div>
        <table style="width:100%; border-collapse:collapse; font-size:12px; border:1px solid #e5e7eb;">
          <tr style="background:#334e68; color:#ffffff; text-align:left;">
            <th style="padding:6px 8px;">Wave</th>
            <th style="padding:6px 8px;">Dates</th>
            <th style="padding:6px 8px;">Focus</th>
            <th style="padding:6px 8px; text-align:center;">Status</th>
          </tr>
          ${scheduleRowsHtml}
        </table>

        <div style="margin-top:14px; font-size:11.5px; color:#6b7280; border-top:1px solid #e5e7eb; padding-top:10px;">
          Generated by Portfolio OS v${_escEmailHtml(CONFIG.VERSION)} (IPS v${_escEmailHtml(CONFIG.POLICY_VERSION)})${plan.generatedAtLabel ? ' &bull; ' + _escEmailHtml(plan.generatedAtLabel) : ''}${plan.safetyCheck && plan.safetyCheck.ticketHash ? ' &bull; Ticket SHA: ' + _escEmailHtml(plan.safetyCheck.ticketHash.slice(0, 12)) : ''}. To adjust email recipients or pause reminders, edit <code>NOTIFICATION_EMAIL</code> or <code>WAVE_EMAIL_REMINDERS</code> on <code>01_Policy_Config</code>.
        </div>
      </div>
    </div>
  `;

  return {
    subject: subjectPrefix,
    htmlBody,
    plainText: `${subjectPrefix}\nWave ${plan.selectedWave}: ${wMeta.weekdayLabel} — ${wMeta.title}\nOpen your Portfolio OS Google Sheet -> Tab 09_Staged_Deployment_Plan for live tickets.`
  };
}

function _resolveNotificationRecipient(ss) {
  let cfgVal = 'AUTO';
  let remindersEnabled = true;
  if (ss) {
    const policySheet = ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG);
    if (policySheet) {
      const data = policySheet.getDataRange().getValues();
      for (let r = 0; r < data.length; r++) {
        const key = String(data[r][0] || '').trim();
        if (key === 'NOTIFICATION_EMAIL' && data[r][1]) cfgVal = String(data[r][1]).trim();
        if (key === 'WAVE_EMAIL_REMINDERS' && data[r][1] !== '') remindersEnabled = Boolean(data[r][1]);
      }
    }
  }
  let recipient = cfgVal;
  if (!recipient || recipient.toUpperCase() === 'AUTO') {
    recipient = '';
    try {
      if (typeof Session !== 'undefined') {
        recipient = Session.getEffectiveUser().getEmail() || Session.getActiveUser().getEmail() || '';
      }
    } catch (e) { }
  }
  return { recipient, remindersEnabled };
}

/**
 * Sends an immediate On-Demand (or Milestone) HTML Email Briefing to the configured household recipient.
 */
function sendStagedWaveBriefingEmail(requestedWaveNum, milestoneOverride) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const { recipient } = _resolveNotificationRecipient(ss);
  if (!recipient) {
    throw new Error('Could not resolve recipient email. Set NOTIFICATION_EMAIL on 01_Policy_Config to your email address.');
  }

  const todayIso = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd');
  // FIX-09-1: Pure ticket computation — never overwrites Tab 09 during email sends!
  const plan = computeWaveTickets(requestedWaveNum || null, { ss });
  const rendered = renderStagedWaveEmailHtml({
    plan,
    milestone: milestoneOverride || 'ON_DEMAND',
    evalDateIso: todayIso,
    sheetUrl: ss ? ss.getUrl() : ''
  });

  MailApp.sendEmail({
    to: recipient,
    subject: rendered.subject,
    body: rendered.plainText,
    htmlBody: rendered.htmlBody
  });

  return {
    recipient,
    subject: rendered.subject,
    selectedWave: plan.selectedWave
  };
}

/**
 * Daily 07:00 AM ET Automated Trigger Entry Point: Checks if today is T-7, T-1, T+0, or T+1 for any wave,
 * and sends a deduplicated prescriptive HTML briefing email when matched (FIX-09-1: pure compute only!).
 */
function runDailyStagedDeploymentReminderCheck() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const { recipient, remindersEnabled } = _resolveNotificationRecipient(ss);
  if (!remindersEnabled || !recipient) return { sent: false, reason: 'DISABLED_OR_NO_EMAIL' };

  const holdingsSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const accountsSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  const holdings = holdingsSheet ? _getLiveHoldings(holdingsSheet) : [];
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : (typeof getEffectiveDefaultAccounts === 'function' ? getEffectiveDefaultAccounts() : CONFIG.DEFAULT_ACCOUNTS);

  const statusEval = evaluateStagedWaveStatuses(holdings, accounts);
  try { refreshStagedWaveStatusColumn(ss, { holdings, accounts, statusEval }); } catch (e) { }
  // M11: Stamp LAST_PHASE4_TRANCHE_DATE automatically once Wave 8 reaches COMPLETED
  const w8 = statusEval && statusEval.waves && statusEval.waves[7];
  if (w8 && w8.completed && w8.tradeDate && typeof _getPolicyParamString === 'function' && typeof _updatePolicyParamValue === 'function') {
    try {
      if (!_getPolicyParamString(ss, 'LAST_PHASE4_TRANCHE_DATE', '')) {
        _updatePolicyParamValue(ss, 'LAST_PHASE4_TRANCHE_DATE', w8.tradeDate);
      }
    } catch (e) { }
  }
  const todayIso = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd');
  // ENH-B4+: Silent-when-green failure-only alert dispatcher (>72h sync outage, T+1 wrong-lot, expired orders, or recon block)
  if (typeof evaluateAndDispatchHealthAlertEmail === 'function') {
    try { evaluateAndDispatchHealthAlertEmail({ ss, dryRun: false }); } catch (e) { }
  }
  // ENH-H5-2: Zero-PII 1st-of-month Family Office Statement dispatcher (idempotent per YYYY-MM)
  if (typeof dispatchMonthlyExecutiveStatementIfDue === 'function') {
    try { dispatchMonthlyExecutiveStatementIfDue({ ss, asOfDate: todayIso, dryRun: false }); } catch (e) { }
  }
  // ENH-B3 (Opt-In): Successor N-day inactivity continuity check-in (0 = disabled by default)
  if (typeof dispatchSuccessorInactivityCheckInIfDue === 'function') {
    try { dispatchSuccessorInactivityCheckInIfDue({ ss, asOfDate: todayIso, holdings, accounts, dryRun: false }); } catch (e) { }
  }
  // UX-02: Always-send Monday 07:00 ET 60-Second Check-In Email (ISO-week deduped)
  if (typeof sendWeeklyCheckInEmail === 'function') {
    try {
      const todayUtc = _parseIsoUtc(todayIso);
      if (todayUtc && todayUtc.getUTCDay() === 1) {
        sendWeeklyCheckInEmail({ ss, asOfDate: todayIso, holdings, accounts, dryRun: false });
      }
    } catch (e) { }
  }
  const check = evaluateWaveReminderMilestone(todayIso, statusEval.waves);
  if (!check.shouldSend || !check.targetWave) {
    return { sent: false, reason: 'NO_MILESTONE_TODAY', todayIso };
  }

  const props = PropertiesService.getScriptProperties();
  if (check.dedupeKey && props.getProperty(check.dedupeKey)) {
    return { sent: false, reason: 'ALREADY_SENT', dedupeKey: check.dedupeKey };
  }

  // FIX-09-1: Compute milestone email cards purely without mutating Tab 09 (prevents T+1 overwriting Tab 09 with Wave 1!)
  const plan = computeWaveTickets(check.targetWave, { ss, holdings, accounts });
  const rendered = renderStagedWaveEmailHtml({
    plan,
    milestone: check.milestone,
    nextWaveMeta: check.nextWaveMeta,
    evalDateIso: todayIso,
    sheetUrl: ss ? ss.getUrl() : ''
  });

  MailApp.sendEmail({
    to: recipient,
    subject: rendered.subject,
    body: rendered.plainText,
    htmlBody: rendered.htmlBody
  });

  if (check.dedupeKey) {
    props.setProperty(check.dedupeKey, new Date().toISOString());
  }
  return { sent: true, milestone: check.milestone, wave: check.targetWave, recipient };
}

/**
 * Installs (idempotently) ONLY the daily 07:00 AM ET Wave Email Reminder trigger (for users with or without SimpleFIN).
 */
function installWaveEmailReminderTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  for (const t of triggers) {
    if (t.getHandlerFunction() === 'runDailyStagedDeploymentReminderCheck') {
      ScriptApp.deleteTrigger(t);
    }
  }
  ScriptApp.newTrigger('runDailyStagedDeploymentReminderCheck')
    .timeBased()
    .everyDays(1)
    .atHour(7)
    .inTimezone('America/New_York')
    .create();
}

// ============================================================================
// v2.10.0: ENH-A3 GENERIC DECLARATIVE MULTI-TRANCHE DEPLOYMENT PLAN ENGINE
// ============================================================================

/**
 * Validates and normalizes a declarative multi-tranche DeploymentPlan specification (ENH-A3).
 * Supports arbitrary future campaigns (annual bonuses, inheritance lump sums, Stage 4 waves).
 */
function createDeploymentPlan(spec) {
  const s = spec || {};
  const planId = String(s.planId || `PLAN_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`).trim();
  const name = String(s.name || 'Custom Multi-Tranche Deployment Plan').trim();
  const rawTranches = Array.isArray(s.tranches) ? s.tranches : [];
  if (rawTranches.length === 0) {
    throw new Error('createDeploymentPlan requires at least one tranche in spec.tranches.');
  }

  const tranches = rawTranches.map((tr, idx) => {
    const tId = String(tr.trancheId || `T${idx + 1}`).trim();
    const acctId = String(tr.accountId || '').trim();
    const bucket = normalizeTaxBucket(tr.taxBucket || 'Taxable');
    const amountUsd = fromCents(toCents(Math.max(0, parseFloat(tr.amountUsd !== undefined ? tr.amountUsd : tr.plannedAmount) || 0)));
    const ticker = String(tr.ticker || '').trim().toUpperCase();
    const slotId = String(tr.slotId || '').trim();
    return {
      order: idx + 1,
      trancheId: tId,
      name: String(tr.name || `Tranche ${idx + 1}`).trim(),
      targetDate: String(tr.targetDate || '').trim(),
      accountId: acctId,
      taxBucket: bucket,
      slotId,
      ticker,
      amountUsd,
      mode: String(tr.mode || (bucket === 'Taxable' ? 'GAP_PROPORTIONAL_OR_TICKER' : 'EXACT_TICKER')).trim(),
      alreadyFunded: Boolean(tr.alreadyFunded)
    };
  });

  const computedTotal = fromCents(tranches.reduce((sum, t) => sum + toCents(t.amountUsd), 0));
  const totalBudgetUsd = s.totalBudgetUsd !== undefined
    ? fromCents(toCents(Math.max(0, parseFloat(s.totalBudgetUsd) || 0)))
    : computedTotal;

  const core = {
    schema: 'FinSME_DeploymentPlan_v1',
    planId,
    name,
    createdAt: s.createdAt || new Date().toISOString().slice(0, 10),
    totalBudgetUsd,
    tranches
  };
  const sha256 = typeof computeAuditSha256 === 'function' ? computeAuditSha256(core) : '';
  return { ...core, sha256 };
}

/**
 * Generates a declarative ENH-A3 DeploymentPlan mirror of Stage 4 Waves 1-8.
 */
function getDefaultStage4DeploymentPlan(accounts) {
  const waves = getStagedWaveDefinitions(accounts);
  const roles = (typeof resolveHouseholdAccountRoles === 'function')
    ? resolveHouseholdAccountRoles(accounts)
    : { hsa: 'ACCT-HSA-01', tradIraB: 'ACCT-TRAD-01', rothIraB: 'ACCT-ROTH-01', taxPrimaryP4: 'ACCT-TAX-01' };

  const tranches = waves.map((w, idx) => {
    const waveNum = w.wave || w.waveNum || (idx + 1);
    const titleStr = String(w.title || w.name || `Wave ${waveNum}`);
    const acctSummary = String(w.bucket || w.accountsSummary || '');
    const explicitAcct = Array.isArray(w.accounts) && w.accounts.length === 1 ? w.accounts[0] : '';

    let taxBucket = 'Taxable';
    let primaryAcct = roles.taxPrimaryP4 || 'ACCT-TAX-01';
    if (explicitAcct && String(w.bucket || '').toLowerCase().includes('free')) {
      taxBucket = 'Tax-Free';
      primaryAcct = explicitAcct;
    } else if (waveNum === 1) {
      taxBucket = 'Tax-Free';
      primaryAcct = explicitAcct || roles.hsa || 'ACCT-HSA-01';
    } else if (waveNum === 2) {
      taxBucket = 'Tax-Deferred';
      primaryAcct = explicitAcct || roles.tradIraB || 'ACCT-TRAD-01';
    } else if (waveNum === 3) {
      taxBucket = 'Tax-Free';
      primaryAcct = explicitAcct || roles.rothIraB || 'ACCT-ROTH-01';
    } else if (acctSummary && !/TAXABLE|TAX-01|TAX-02/i.test(acctSummary) && /ROTH|HSA|FREE/i.test(acctSummary)) {
      taxBucket = 'Tax-Free';
      primaryAcct = explicitAcct || roles.rothIraB || 'ACCT-ROTH-01';
    } else if (acctSummary && !/TAXABLE|TAX-01|TAX-02/i.test(acctSummary) && /TRAD|401K|DEFERRED/i.test(acctSummary)) {
      taxBucket = 'Tax-Deferred';
      primaryAcct = explicitAcct || roles.tradIraB || 'ACCT-TRAD-01';
    } else if (explicitAcct) {
      primaryAcct = explicitAcct;
    }

    return {
      trancheId: w.waveId || `W${waveNum}`,
      name: titleStr,
      targetDate: String(w.tradeDate || w.targetDate || ''),
      accountId: primaryAcct,
      taxBucket,
      slotId: 'MULTI_SLOT',
      ticker: '',
      amountUsd: (parseFloat(w.plannedBonds) || 0) + (parseFloat(w.plannedEquities) || 0),
      mode: taxBucket === 'Taxable' ? 'TAXABLE_GAP_PROPORTIONAL' : 'QUALIFIED_WAVE'
    };
  });

  return createDeploymentPlan({
    planId: 'STAGE4_PHASE4_DEFAULT',
    name: 'Stage 4 Phase 4 (8-Wave Transition Reference)',
    tranches
  });
}

/**
 * Pure evaluator for any generic DeploymentPlan (ENH-A3).
 * Checks schedule readiness, Phase 0 gates, wash-sale locks, settled completions,
 * strict pricing & unified safety validation without mutating sheets.
 */
function evaluateGenericDeploymentPlan(planObj, context) {
  const ctx = context || {};
  const plan = (planObj && Array.isArray(planObj.tranches)) ? planObj : createDeploymentPlan(planObj);
  const ss = ctx.ss || null;
  const holdings = Array.isArray(ctx.holdings) ? ctx.holdings : [];
  const txns = Array.isArray(ctx.txns) ? ctx.txns : [];
  const accounts = Array.isArray(ctx.accounts) ? ctx.accounts : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS);
  const prices = ctx.prices || (typeof _extractPricesFromHoldings === 'function' ? _extractPricesFromHoldings(holdings) : CONFIG.REFERENCE_PRICES);
  const asOfDate = ctx.asOfDate || new Date().toISOString().slice(0, 10);

  const stage4Eval = (plan.planId === 'STAGE4_PHASE4_DEFAULT' && typeof evaluateStagedWaveStatuses === 'function')
    ? evaluateStagedWaveStatuses(holdings, accounts)
    : null;

  const acctMap = {};
  for (const a of accounts) {
    if (a && a.accountId) acctMap[a.accountId] = a;
  }

  let completedUsd = 0;
  let remainingUsd = 0;
  const evaluatedTranches = [];
  const executableOrders = [];
  const blockedOrders = [];
  let nextDueTranche = null;

  for (let tIdx = 0; tIdx < plan.tranches.length; tIdx++) {
    const tr = plan.tranches[tIdx];
    const acct = acctMap[tr.accountId] || { accountId: tr.accountId, taxBucket: tr.taxBucket, phase0Cleared: false, fractionalSupported: true };
    const matchedTxnsUsd = fromCents(txns
      .filter(t =>
        t.accountId === tr.accountId &&
        String(t.type || '').toUpperCase() === 'BUY' &&
        (!tr.ticker || String(t.ticker || '').toUpperCase() === tr.ticker) &&
        (!tr.targetDate || String(t.tradeDate || '') >= tr.targetDate)
      )
      .reduce((s, t) => s + toCents(t.amount || 0), 0));

    const stage4Wave = stage4Eval && Array.isArray(stage4Eval.waves) ? stage4Eval.waves[tIdx] : null;
    const isCompleted = tr.alreadyFunded ||
      Boolean(stage4Wave && stage4Wave.completed) ||
      (tr.amountUsd > 0 && matchedTxnsUsd >= tr.amountUsd * 0.90);
    if (isCompleted) {
      completedUsd = fromCents(toCents(completedUsd) + toCents(tr.amountUsd));
      evaluatedTranches.push({ ...tr, status: 'COMPLETED', filledUsd: matchedTxnsUsd || tr.amountUsd, reason: 'Settled tranche target met' });
      continue;
    }

    remainingUsd = fromCents(toCents(remainingUsd) + toCents(tr.amountUsd));

    // Gate 1: Phase 0
    if (!acct.phase0Cleared) {
      const blk = { ...tr, status: 'BLOCKED', reason: `Phase 0 gate locked on ${tr.accountId}` };
      evaluatedTranches.push(blk);
      blockedOrders.push(blk);
      continue;
    }

    // Gate 2: Date schedule
    const isDueNow = !tr.targetDate || asOfDate >= tr.targetDate;
    if (!isDueNow) {
      evaluatedTranches.push({ ...tr, status: 'SCHEDULED', filledUsd: matchedTxnsUsd, reason: `Scheduled for ${tr.targetDate}` });
      continue;
    }

    // Delegate Stage 4 multi-slot waves when due instead of falling back to single-ticker 'VTI'
    if (stage4Wave && tr.slotId === 'MULTI_SLOT' && !tr.ticker && typeof computeWaveTickets === 'function') {
      const wPlan = computeWaveTickets(stage4Wave.wave || (tIdx + 1), {
        ss, holdings, accounts, txns, prices, quotes: ctx.quotes, policyParams: ctx.policyParams, asOfDate
      });
      if (!nextDueTranche) nextDueTranche = tr.trancheId;
      const wOrders = (wPlan && Array.isArray(wPlan.executableOrders)) ? wPlan.executableOrders : [];
      for (const wo of wOrders) executableOrders.push(wo);
      evaluatedTranches.push({
        ...tr,
        status: 'ACTION DUE',
        targetTicker: wOrders.map(o => o.ticker).join(', ') || 'TAB_09_WAVE',
        shares: wOrders.reduce((s, o) => s + (o.shares || 0), 0),
        estDollars: wOrders.reduce((s, o) => s + (o.estDollars || 0), 0),
        reason: `${tr.name} (${wOrders.length} wave ticket(s) via Tab 09)`
      });
      continue;
    }

    // Determine target ticker (respecting wash-sale partner diversion on Taxable if slotId is supplied)
    let targetTicker = tr.ticker || 'VTI';
    let routingNote = tr.name;
    if (tr.taxBucket === 'Taxable' && tr.slotId && tr.slotId !== 'MULTI_SLOT') {
      const slot = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === tr.slotId);
      if (slot && typeof determineTaxableExecutionTicker === 'function') {
        const route = determineTaxableExecutionTicker(slot, holdings, txns, {
          isPhase4Active: Boolean(ctx.isPhase4Active),
          policyParams: ctx.policyParams,
          partnerVerification: ctx.partnerVerification,
          ss
        });
        if (route.redirectToOtherSlots) {
          const blk = { ...tr, status: 'BLOCKED', reason: route.reason };
          evaluatedTranches.push(blk);
          blockedOrders.push(blk);
          continue;
        }
        targetTicker = route.ticker;
        routingNote = route.reason;
      }
    }

    const priceRes = typeof resolveTickerPriceStrict === 'function'
      ? resolveTickerPriceStrict(targetTicker, { prices, quotes: ctx.quotes, holdings, ss })
      : { ok: Boolean(prices[targetTicker]), price: prices[targetTicker] || 0, source: 'PRICES_MAP' };
    if (!priceRes.ok || priceRes.price <= 0) {
      const blk = { ...tr, status: 'BLOCKED', reason: `PRICE_UNAVAILABLE for ${targetTicker}` };
      evaluatedTranches.push(blk);
      blockedOrders.push(blk);
      continue;
    }

    const micro = typeof getMicrostructureProfile === 'function' ? getMicrostructureProfile(targetTicker) : { collarBps: 10, window: '10:00-15:30 ET' };
    const limitPrice = fromCents(toCents(priceRes.price * (1 + (micro.collarBps || 10) / 10000)));
    const supportsFrac = Boolean(acct.fractionalSupported);
    const shares = supportsFrac
      ? parseFloat((tr.amountUsd / limitPrice).toFixed(4))
      : Math.floor(tr.amountUsd / limitPrice);
    const estDollars = fromCents(toCents(shares * priceRes.price));

    const orderObj = {
      trancheId: tr.trancheId,
      accountId: tr.accountId,
      taxBucket: tr.taxBucket,
      action: 'BUY',
      slotId: tr.slotId || 'CUSTOM',
      ticker: targetTicker,
      shares,
      price: priceRes.price,
      limitPrice,
      estDollars,
      reason: routingNote,
      orderTicketText: `[${tr.trancheId} | ${tr.accountId}] BUY ${shares} sh ${targetTicker} @ Limit <= $${limitPrice.toFixed(2)} (~$${estDollars.toFixed(2)})`
    };
    if (!nextDueTranche) nextDueTranche = tr.trancheId;
    executableOrders.push(orderObj);
    evaluatedTranches.push({ ...tr, status: 'ACTION DUE', targetTicker, shares, estDollars, reason: routingNote });
  }

  const safetyCheck = (typeof validateTradeTicketBundle === 'function')
    ? validateTradeTicketBundle({
      sourceEngine: 'GENERIC_DEPLOYMENT_PLAN',
      orders: executableOrders,
      accounts,
      holdings,
      txns,
      policyParams: ctx.policyParams,
      partnerVerification: ctx.partnerVerification,
      isPhase4Active: Boolean(ctx.isPhase4Active),
      asOfDate,
      ss
    })
    : { passed: true, violations: [], checkedOrderCount: executableOrders.length, ticketHash: '' };

  return {
    planId: plan.planId,
    name: plan.name,
    asOfDate,
    totalPlannedUsd: plan.totalBudgetUsd,
    completedUsd,
    remainingUsd,
    nextDueTranche,
    tranches: evaluatedTranches,
    executableOrders,
    blockedOrders,
    safetyCheck,
    summary: `${plan.name}: $${completedUsd.toFixed(0)}/$${plan.totalBudgetUsd.toFixed(0)} complete | Next Due: ${nextDueTranche || 'NONE'} (${executableOrders.length} orders, ${blockedOrders.length} blocked)`
  };
}

/**
 * Lists saved ENH-A3 DeploymentPlans from DEPLOYMENT_PLANS_JSON (always including the Stage 4 reference plan).
 */
function listSavedDeploymentPlans(ss, propsOverride) {
  let stored = [];
  try {
    const raw = (propsOverride && propsOverride[CONFIG.INGESTION.SCRIPT_PROPS.DEPLOYMENT_PLANS_JSON])
      || (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined' ? PropertiesService.getScriptProperties().getProperty(CONFIG.INGESTION.SCRIPT_PROPS.DEPLOYMENT_PLANS_JSON) : '');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) stored = parsed;
    }
  } catch (e) { }
  if (!stored.some(p => p && p.planId === 'STAGE4_PHASE4_DEFAULT')) {
    stored = [getDefaultStage4DeploymentPlan()].concat(stored);
  }
  return stored;
}

/**
 * Saves/updates an ENH-A3 DeploymentPlan to DEPLOYMENT_PLANS_JSON and logs an immutable Tab 08 event.
 */
function saveDeploymentPlan(planObj, govSheet, propsOverride) {
  const normalized = createDeploymentPlan(planObj);
  const existing = listSavedDeploymentPlans(null, propsOverride).filter(p => p.planId !== normalized.planId);
  existing.push(normalized);

  if (propsOverride && typeof propsOverride === 'object') {
    propsOverride[CONFIG.INGESTION.SCRIPT_PROPS.DEPLOYMENT_PLANS_JSON] = JSON.stringify(existing);
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    PropertiesService.getScriptProperties().setProperty(
      CONFIG.INGESTION.SCRIPT_PROPS.DEPLOYMENT_PLANS_JSON,
      JSON.stringify(existing)
    );
  }

  if (govSheet && typeof _getNextDecisionLogRow === 'function') {
    const nr = _getNextDecisionLogRow(govSheet);
    govSheet.getRange(nr, 1, 1, 7).setValues([[
      `LOG_PLAN_${nr}`,
      new Date().toISOString().slice(0, 10),
      'DEPLOYMENT_PLAN_SAVED',
      `Saved DeploymentPlan ${normalized.planId} ("${normalized.name}", ${normalized.tranches.length} tranche(s), $${normalized.totalBudgetUsd.toFixed(2)}, SHA ${(normalized.sha256 || '').slice(0, 10)})`,
      '',
      '',
      'DeploymentPlan Engine (Menu #22)'
    ]]);
  }
  return normalized;
}

// ============================================================================
// ENH-E2 (v2.11.0): 1-CLICK LUMP-SUM DECISION WIZARD (TODAY VS AUTO-STAGED)
// ============================================================================

/**
 * Generates a side-by-side comparison for any lump-sum deposit (>= $10k):
 * Option A: Invest 100% today via Section 8 / gap-proportional sizing.
 * Option B: Auto-Stage across N monthly mid-week US trading days avoiding holidays, Quad Witching & 30d wash locks.
 */
function buildLumpSumStagingComparison(params) {
  const p = params || {};
  const amountUsd = Math.max(0, parseFloat(p.amountUsd) || 0);
  const waveCount = Math.max(2, Math.min(8, parseInt(p.waveCount, 10) || 4));
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const prices = p.prices || ((typeof _extractPricesFromHoldings === 'function') ? _extractPricesFromHoldings(holdings) : CONFIG.REFERENCE_PRICES);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const roles = typeof resolveHouseholdAccountRoles === 'function'
    ? resolveHouseholdAccountRoles(accounts)
    : { taxDcaFrac: 'ACCT-TAX-02', taxPrimaryP4: 'ACCT-TAX-01' };

  const targetAccountId = p.accountId || (amountUsd >= 50000 ? (roles.taxPrimaryP4 || 'ACCT-TAX-01') : (roles.taxDcaFrac || 'ACCT-TAX-02'));
  const targetAcct = accounts.find(a => a && a.accountId === targetAccountId)
    || { accountId: targetAccountId, taxBucket: p.taxBucket || 'Taxable', phase0Cleared: true, fractionalSupported: true };
  const startIso = p.startDateIso || new Date().toISOString().slice(0, 10);

  // Option A: Deploy 100% Today
  const optionAToday = (typeof generateAccountConstrainedOrders === 'function')
    ? generateAccountConstrainedOrders({
      targetAccount: targetAcct,
      deployableCash: amountUsd,
      holdings,
      txns,
      prices,
      policyParams,
      isPhase4Active: Boolean(p.isPhase4Active !== undefined ? p.isPhase4Active : getPolicyParam(policyParams, 'PHASE4_ACTIVE', false)),
      ss
    })
    : { orders: [], totalAllocated: 0, residualCash: amountUsd };

  // Option B: Auto-Stage across N monthly mid-week US trading days
  const pickTradingDateNear = (baseIso, monthOffset) => {
    const dt = _parseIsoUtc(baseIso) || new Date();
    dt.setUTCMonth(dt.getUTCMonth() + monthOffset);
    // Avoid 3rd-Friday Quad Witching week in Mar/Jun/Sep/Dec (days 15..21 -> shift to Tuesday/Wednesday)
    for (let step = 0; step < 10; step++) {
      const candidateIso = _formatIsoUtc(dt);
      const dow = dt.getUTCDay();
      const dom = dt.getUTCDate();
      const mon = dt.getUTCMonth() + 1;
      const isQuadWeekFri = (dow === 5 && dom >= 15 && dom <= 21 && (mon === 3 || mon === 6 || mon === 9 || mon === 12));
      if (_isUsTradingDayUtc(dt) && dow >= 2 && dow <= 4 && !isQuadWeekFri) {
        return candidateIso;
      }
      dt.setUTCDate(dt.getUTCDate() + 1);
    }
    return _nextBusinessDayIso(_formatIsoUtc(dt));
  };

  const perWaveCents = Math.floor(toCents(amountUsd) / waveCount);
  const remCents = toCents(amountUsd) - perWaveCents * waveCount;
  const topSlotOrder = ['EQ_INTL_CORE', 'EQ_US_CORE', 'EQ_INTL_SCV'];
  const tranches = [];
  for (let i = 0; i < waveCount; i++) {
    const tAmt = fromCents(perWaveCents + (i === waveCount - 1 ? remCents : 0));
    const slotId = topSlotOrder[i % topSlotOrder.length];
    const slotMeta = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === slotId) || { primaryTicker: 'VTI' };
    tranches.push({
      trancheId: `LS_${i + 1}`,
      name: `Lump-Sum Tranche ${i + 1}/${waveCount} (${slotMeta.primaryTicker})`,
      targetDate: pickTradingDateNear(startIso, i),
      accountId: targetAcct.accountId,
      taxBucket: normalizeTaxBucket(targetAcct.taxBucket),
      slotId,
      ticker: slotMeta.primaryTicker,
      amountUsd: tAmt,
      mode: 'TAXABLE_GAP_PROPORTIONAL'
    });
  }

  const stagedPlan = createDeploymentPlan({
    planId: p.planId || `LUMP_SUM_${startIso.replace(/-/g, '')}_${waveCount}W`,
    name: p.planName || `Lump-Sum ${waveCount}-Wave Deployment ($${Math.round(amountUsd).toLocaleString()})`,
    totalBudgetUsd: amountUsd,
    tranches
  });

  const hasWavePlan = Boolean(p.hasWavePlan !== undefined
    ? p.hasWavePlan
    : (p.isPhase4Active !== undefined ? p.isPhase4Active : getPolicyParam(policyParams, 'PHASE4_ACTIVE', false)));
  const stageHint = hasWavePlan
    ? ' To actually stage it, add the tranches to your wave plan (Tab 09).'
    : ' To actually stage it, add the tranches to your wave plan (Tab 09), or invest it via the cash card above.';

  return {
    amountUsd,
    targetAccountId: targetAcct.accountId,
    waveCount,
    optionAToday: {
      orderCount: (optionAToday.orders || []).length,
      totalAllocated: optionAToday.totalAllocated || 0,
      residualCash: optionAToday.residualCash || 0,
      orders: optionAToday.orders || [],
      safetyPassed: Boolean(!optionAToday.safetyCheck || optionAToday.safetyCheck.passed)
    },
    optionBStaged: stagedPlan,
    summary: `Lump-Sum $${amountUsd.toLocaleString()}: Option A = ${(optionAToday.orders || []).length} immediate order(s) | Option B = ${waveCount} mid-week tranches (${tranches[0].targetDate} -> ${tranches[tranches.length - 1].targetDate}).${stageHint}`
  };
}

/**
 * Commits Option B of buildLumpSumStagingComparison via saveDeploymentPlan & logs to Tab 08.
 */
function commitAutoStagedLumpSumPlan(params) {
  const p = params || {};
  const cmp = p.comparison || buildLumpSumStagingComparison(p);
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const govSheet = p.govSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  const saved = saveDeploymentPlan(cmp.optionBStaged, govSheet, p.propsOverride);
  return {
    savedPlan: saved,
    comparison: cmp,
    summary: `Committed ${saved.planId}: ${saved.tranches.length} tranches ($${saved.totalBudgetUsd.toLocaleString()})`
  };
}

/**
 * ENH-H5-2: Idempotent 1st-of-month dispatcher for the Zero-PII Family Office Statement email.
 * Sends once per YYYY-MM on the 1st of each month (or anytime when forceOnDemand = true).
 */
function dispatchMonthlyExecutiveStatementIfDue(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  if (!Boolean(getPolicyParam(policyParams, 'MONTHLY_STATEMENT_EMAIL_ENABLED', true)) && !p.forceOnDemand) {
    return { sent: false, reason: 'DISABLED' };
  }

  const todayIso = String(p.asOfDate || (typeof Utilities !== 'undefined' ? Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd') : new Date().toISOString().slice(0, 10))).slice(0, 10);
  const currentYm = todayIso.slice(0, 7);
  if (!p.forceOnDemand && todayIso.slice(8, 10) !== '01') {
    return { sent: false, reason: 'NOT_FIRST_OF_MONTH', asOfDate: todayIso };
  }

  const propKey = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.LAST_MONTHLY_STATEMENT_YM) || 'LAST_MONTHLY_STATEMENT_YM';
  let lastYm = '';
  if (p.propsStore && p.propsStore[propKey]) {
    lastYm = String(p.propsStore[propKey]).trim();
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { lastYm = String(PropertiesService.getScriptProperties().getProperty(propKey) || '').trim(); } catch (e) { }
  }
  if (!p.forceOnDemand && lastYm === currentYm) {
    return { sent: false, reason: 'ALREADY_SENT_THIS_MONTH', monthKey: currentYm };
  }

  const stmt = generateMonthlyExecutiveStatement({
    ss,
    holdings: p.holdings,
    txns: p.txns,
    accounts: p.accounts,
    policyParams,
    asOfDate: todayIso,
    priorInvestableTotal: p.priorInvestableTotal,
    props: p.props,
    accountsData: p.accountsData
  });

  if (!p.dryRun) {
    const resolved = _resolveNotificationRecipient(ss);
    const to = p.recipient || resolved.recipient;
    if (!to) return { sent: false, reason: 'NO_RECIPIENT', monthKey: currentYm };
    if (typeof MailApp !== 'undefined' && MailApp.sendEmail) {
      MailApp.sendEmail({
        to,
        subject: stmt.subject,
        body: stmt.plainText,
        htmlBody: stmt.htmlBody
      });
    }
    if (p.propsStore && typeof p.propsStore === 'object') {
      p.propsStore[propKey] = currentYm;
    } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
      try { PropertiesService.getScriptProperties().setProperty(propKey, currentYm); } catch (e) { }
    }
  } else if (p.propsStore && typeof p.propsStore === 'object') {
    p.propsStore[propKey] = currentYm;
  }

  return {
    sent: true,
    dryRun: Boolean(p.dryRun),
    monthKey: currentYm,
    subject: stmt.subject,
    statement: stmt
  };
}

// =========================================================================
// UX-02: MONDAY 07:00 ET 60-SECOND CHECK-IN EMAIL (ALWAYS-SEND HEARTBEAT)
// =========================================================================

function _computeIsoWeekKey(isoDateStr) {
  const dt = _parseIsoUtc(String(isoDateStr || '').slice(0, 10)) || new Date();
  const d = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function _resolveNextTaxDeadlineLabel(asOfIso) {
  const iso = String(asOfIso || '').slice(0, 10);
  const yr = parseInt(iso.slice(0, 4), 10) || 2026;
  const candidates = [
    { date: `${yr}-01-15`, label: `Jan 15, ${yr} (Q4 Est Tax)` },
    { date: `${yr}-04-15`, label: `Apr 15, ${yr} (Tax Filing / IRA & HSA)` },
    { date: `${yr}-06-15`, label: `Jun 15, ${yr} (Q2 Est Tax)` },
    { date: `${yr}-09-15`, label: `Sep 15, ${yr} (Q3 Est Tax)` },
    { date: `${yr}-12-31`, label: `Dec 31, ${yr} (Solo 401k / Backdoor Roth / 0% LTCG)` },
    { date: `${yr + 1}-01-15`, label: `Jan 15, ${yr + 1} (Q4 Est Tax)` }
  ];
  const hit = candidates.find(c => c.date >= iso);
  return hit ? hit.label : `Dec 31, ${yr}`;
}

/**
 * Pure UX-02 Monday Check-In Email builder: always emits clear subject ("Nothing to do" vs "N things (~M min)"),
 * plain-English numbered actions citing CONFIG.MENU_IDS labels, and a 4-signal Heartbeat bar.
 */
function buildWeeklyCheckInEmail(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const todayIso = (p.asOfDate && /^\d{4}-\d{2}-\d{2}/.test(String(p.asOfDate))) ? String(p.asOfDate).slice(0, 10) : _getEtDateIso();
  const menuLbl = (k, fb) => (typeof getMenuLabel === 'function' ? getMenuLabel(k, fb) : (fb || k));

  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const policyParams = loadPolicyParams(ss, p.policyParams);

  const evalNowIso = p.now || (p.asOfDate ? (String(p.asOfDate).length > 10 ? p.asOfDate : `${todayIso}T12:00:00Z`) : undefined);
  const weekly = (typeof computeWeeklyActionList === 'function')
    ? computeWeeklyActionList({
      ss,
      asOfDate: todayIso,
      now: evalNowIso,
      accounts,
      holdings,
      txns,
      prices: p.prices,
      quotes: p.quotes,
      policyParams,
      props: p.props,
      accountsData: p.accountsData,
      installedTriggerHandlers: p.installedTriggerHandlers,
      health: p.health,
      conductor: p.conductor,
      isPhase4Active: p.isPhase4Active,
      checkQuarterlyDrift: p.checkQuarterlyDrift,
      skipDecemberWindow: p.skipDecemberWindow,
      planningTaxYear: p.planningTaxYear,
      taxYear: p.taxYear,
      stagedWavePlan: p.stagedWavePlan,
      skipAutoRecon: Boolean(!ss && p.skipAutoRecon !== false && !holdings.some(h => h && h.reconciliationStatus === 'SHARE_MISMATCH_ALERT')),
      skipSpecIdCheck: Boolean(!ss && !p.props && p.skipSpecIdCheck !== false)
    })
    : null;
  const health = (weekly && weekly.health) || p.health || { status: 'OK', bannerBadge: 'GREEN', syncAgeHours: 0, checks: [] };
  const conductor = (weekly && weekly.conductor) || p.conductor || { state: 'ALL_CLEAR_IDLE', headline: 'All Clear', steps: [], estimatedMinutes: 0 };

  const syncChk = (health.checks || []).find(c => c.id === 'HLTH-01');
  const bkpChk = (health.checks || []).find(c => c.id === 'HLTH-04');
  const syncLabel = syncChk ? syncChk.metric : 'Active (06:00 ET)';
  const backupLabel = bkpChk ? bkpChk.metric : 'Weekly Auto';
  // R39-04: Heartbeat "Next wave" shows strictly the first future uncompleted wave (never a past-due wave)
  const candFutureWave = (weekly && weekly.nextFutureWave) || conductor.nextFutureWave || null;
  const nextWaveObj = candFutureWave && /^\d{4}-\d{2}-\d{2}/.test(String(candFutureWave.tradeDate || '')) && String(candFutureWave.tradeDate).slice(0, 10) > todayIso
    ? candFutureWave
    : null;
  const nextWaveLabel = nextWaveObj
    ? `${nextWaveObj.targetTicker || 'Wave'} (${nextWaveObj.tradeDate}${nextWaveObj.daysAway !== null && nextWaveObj.daysAway !== undefined ? `, ${nextWaveObj.daysAway}d` : ''})`
    : 'Steady-state (no upcoming wave pending)';
  const nextTaxDeadlineLabel = _resolveNextTaxDeadlineLabel(todayIso);
  const heartbeatLine = `Heartbeat: Last sync: ${syncLabel} | Last backup: ${backupLabel} | Next wave: ${nextWaveLabel} | Next tax deadline: ${nextTaxDeadlineLabel}`;

  const actions = (weekly && Array.isArray(weekly.items))
    ? weekly.items.map(it => ({ text: it.emailText, deadline: it.deadline, stepId: it.stepId }))
    : [];

  const cappedActions = actions.slice(0, 5);
  const estMinutes = cappedActions.length === 0 ? 1 : Math.max(3, Math.min(20, (conductor.estimatedMinutes || (cappedActions.length * 4))));
  const subjectRaw = cappedActions.length === 0
    ? 'Portfolio OS: ✅ Nothing to do this week'
    : `Portfolio OS: ${cappedActions.length} ${cappedActions.length === 1 ? 'thing' : 'things'} this week (~${estMinutes} min)`;

  const stepsPlain = cappedActions.length === 0
    ? ['Nothing to place or fix this week — all sync, lot, wash-sale, and cash clocks are green.']
    : cappedActions.map((a, idx) => `${idx + 1}. ${a.text} (Deadline: ${a.deadline})`);

  const stepsHtml = cappedActions.length === 0
    ? '<li style="margin-bottom:6px;">Nothing to place or fix this week &mdash; all sync, lot, wash-sale, and cash clocks are green. You can skip opening the Sheet.</li>'
    : cappedActions.map(a => `<li style="margin-bottom:6px;">${_escEmailHtml(a.text)} <span style="color:#4b5563;">(Deadline: <strong>${_escEmailHtml(a.deadline)}</strong>)</span></li>`).join('');

  const mobileWebAppUrl = String(p.mobileWebAppUrl !== undefined ? p.mobileWebAppUrl : (getPolicyParam(policyParams, 'MOBILE_WEB_APP_URL', '') || '')).trim();
  const mobileBtnHtml = /^https?:\/\//i.test(mobileWebAppUrl)
    ? ` <a href="${_escEmailHtml(mobileWebAppUrl)}" style="display:inline-block;background:#0f766e;color:#fff;text-decoration:none;padding:8px 14px;border-radius:5px;font-weight:bold;font-size:12.5px;margin-left:6px;">Open Mobile Check-In</a>`
    : '';
  const sheetBtnHtml = p.sheetUrl
    ? `<div style="margin-top:12px;"><a href="${_escEmailHtml(p.sheetUrl)}" style="display:inline-block;background:#1b365d;color:#fff;text-decoration:none;padding:8px 14px;border-radius:5px;font-weight:bold;font-size:12.5px;">Open Portfolio OS Sheet &rarr; [${_escEmailHtml(menuLbl('COCKPIT', '⚡ Today'))}]</a>${mobileBtnHtml}</div>`
    : (mobileBtnHtml ? `<div style="margin-top:12px;">${mobileBtnHtml}</div>` : '');

  const htmlRaw = `
    <div style="max-width:660px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;line-height:1.5;">
      <div style="background:${cappedActions.length === 0 ? '#1e4620' : '#1b365d'};color:#fff;padding:14px 18px;border-radius:8px 8px 0 0;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.6px;opacity:0.9;">Portfolio OS v${_escEmailHtml(CONFIG.VERSION)} &bull; Monday 60-Second Check-In (${_escEmailHtml(todayIso)})</div>
        <div style="font-size:18px;font-weight:bold;margin-top:4px;">${_escEmailHtml(subjectRaw.replace('Portfolio OS: ', ''))}</div>
      </div>
      <div style="border:1px solid #d1d5db;border-top:none;padding:16px 18px;border-radius:0 0 8px 8px;background:#fff;">
        <div style="background:#f8fafc;border-left:4px solid #1b365d;padding:10px 14px;border-radius:4px;margin-bottom:14px;">
          <div style="font-weight:bold;color:#1b365d;margin-bottom:6px;">Your Steps This Week (${cappedActions.length}):</div>
          <ol style="margin:0;padding-left:18px;font-size:13px;">${stepsHtml}</ol>
        </div>
        <div style="background:#eef2ff;border:1px solid #c7d2fe;padding:9px 12px;border-radius:5px;font-size:11.5px;color:#1e1b4b;">
          <strong>${_escEmailHtml(heartbeatLine.split(':')[0])}:</strong> ${_escEmailHtml(heartbeatLine.split(':').slice(1).join(':'))}
        </div>
        ${sheetBtnHtml}
      </div>
    </div>
  `;

  const plainRaw = [
    `${subjectRaw} (${todayIso})`,
    '',
    ...stepsPlain,
    '',
    heartbeatLine,
    ...(/^https?:\/\//i.test(mobileWebAppUrl) ? [`Mobile Check-In: ${mobileWebAppUrl}`] : [])
  ].join('\n');

  const scrub = (t) => (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(t) : String(t || ''));
  const subject = scrub(subjectRaw);
  const plainText = scrub(plainRaw);
  const htmlBody = scrub(htmlRaw);
  const pii1 = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(subject + '\n' + plainText + '\n' + htmlBody) : { clean: true };
  const pii2 = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(subject + '\n' + plainText + '\n' + htmlBody) : { clean: true };

  return {
    asOfDate: todayIso,
    isoWeekKey: _computeIsoWeekKey(todayIso),
    actionCount: cappedActions.length,
    estimatedMinutes: estMinutes,
    subject,
    plainText,
    htmlBody,
    heartbeatLine: scrub(heartbeatLine),
    mobileWebAppUrl,
    actions: cappedActions,
    zeroPiiClean: Boolean(pii1.clean && pii2.clean)
  };
}

/**
 * UX-02 Dispatcher: Always sends the Monday 07:00 ET check-in email (ISO-week deduped via LAST_WEEKLY_CHECKIN_ISO_WEEK).
 */
function sendWeeklyCheckInEmail(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const enabled = p.enabled !== undefined ? Boolean(p.enabled) : Boolean(getPolicyParam(policyParams, 'WEEKLY_CHECKIN_EMAIL_ENABLED', true));
  const todayIso = (p.asOfDate && /^\d{4}-\d{2}-\d{2}/.test(String(p.asOfDate))) ? String(p.asOfDate).slice(0, 10) : _getEtDateIso();
  const isoWeekKey = _computeIsoWeekKey(todayIso);
  const propKey = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.LAST_WEEKLY_CHECKIN_ISO_WEEK) || 'LAST_WEEKLY_CHECKIN_ISO_WEEK';

  if (!enabled && !p.forceOnDemand) {
    return { sent: false, reason: 'DISABLED_BY_POLICY', isoWeekKey };
  }

  let prevWeek = '';
  if (p.propsStore && typeof p.propsStore === 'object') {
    prevWeek = String(p.propsStore[propKey] || '').trim();
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { prevWeek = String(PropertiesService.getScriptProperties().getProperty(propKey) || '').trim(); } catch (e) { }
  }
  if (!p.forceOnDemand && prevWeek === isoWeekKey) {
    return { sent: false, reason: 'ALREADY_SENT_THIS_WEEK', isoWeekKey };
  }

  const email = buildWeeklyCheckInEmail(Object.assign({}, p, {
    ss,
    asOfDate: todayIso,
    policyParams,
    sheetUrl: p.sheetUrl || (ss && ss.getUrl ? ss.getUrl() : '')
  }));
  if (!email.zeroPiiClean) {
    throw new Error('UX-02 Weekly Check-In Email blocked by Zero-PII gate.');
  }

  if (!p.dryRun) {
    const resolved = _resolveNotificationRecipient(ss);
    const to = p.recipient || resolved.recipient;
    if (!to) return { sent: false, reason: 'NO_RECIPIENT', isoWeekKey };
    if (typeof MailApp !== 'undefined' && MailApp.sendEmail) {
      MailApp.sendEmail({
        to,
        subject: email.subject,
        body: email.plainText,
        htmlBody: email.htmlBody
      });
    }
  }

  if (p.propsStore && typeof p.propsStore === 'object') {
    p.propsStore[propKey] = isoWeekKey;
  } else if (!p.dryRun && !__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { PropertiesService.getScriptProperties().setProperty(propKey, isoWeekKey); } catch (e) { }
  }

  return Object.assign({ sent: true, dryRun: Boolean(p.dryRun) }, email);
}
