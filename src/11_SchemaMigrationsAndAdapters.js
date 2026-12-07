/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 11: Non-Disruptive Open-Source Architecture, Header-Driven Schema Migrations,
 *          Shadow-Mode Upgrade Diffing, Pluggable Custodian Adapters & Demo Household Loader
 *
 * Implements Horizon 3 Part B (ENH-D3, ENH-B6, ENH-D4, ENH-D6, ENH-D2, ENH-D5, ENH-D9).
 */

// =========================================================================
// ENH-D6: PLUGGABLE CUSTODIAN ADAPTER REGISTRY
// =========================================================================

const CUSTODIAN_ADAPTER_REGISTRY = {
  FIDELITY: {
    custodianId: 'Fidelity',
    aliases: ['FIDELITY', 'FID'],
    supportsFractionalEtf: true,
    specIdTiming: 'POST_TRADE_BEFORE_T1_SETTLEMENT',
    specIdDefaultSetting: 'Tax-Sensitive / Specific Shares',
    specIdWorkflowNote: 'Select Specify Shares on ticket OR reassign lots under Tax Info (YTD) before T+1 settlement',
    lotSelectionClickPath: 'Trade -> Sell -> Specify Shares -> Tax-Sensitive / Specific ID',
    sweepMmfs: ['SPAXX', 'FDRXX', 'FZFXX', 'FCASH'],
    lotCsvAliases: { ticker: ['Symbol'], shares: ['Quantity'], basis: ['Cost Basis Total', 'Cost Basis'], acqDate: ['Date Acquired', 'Acquired Date'] },
    form1099BAliases: { acct: ['Account'], acq: ['Date Acquired'], sold: ['Date Sold'], wash: ['Wash Sale Loss Disallowed'] }
  },
  SCHWAB: {
    custodianId: 'Schwab',
    aliases: ['SCHWAB', 'CHARLES SCHWAB', 'SCHW'],
    supportsFractionalEtf: false,
    specIdTiming: 'PRE_TRADE_TICKET',
    specIdDefaultSetting: 'Tax Lot Optimizer (or Specified Lots)',
    specIdWorkflowNote: 'Select Special Tax Lot / Specified Lots ON TRADE TICKET before submitting order',
    lotSelectionClickPath: 'Trade -> Sell -> Cost Basis Method -> Tax Lot Optimizer / Specified Lots',
    sweepMmfs: ['SWVXX', 'SNVXX', 'SNOXX'],
    lotCsvAliases: { ticker: ['Symbol'], shares: ['Qty (Quantity)', 'Quantity'], basis: ['Cost Basis'], acqDate: ['Open Date', 'Acquired Date'] },
    form1099BAliases: { acct: ['Account'], acq: ['Opened Date'], sold: ['Closed Date'], wash: ['Wash Sale Loss Adj'] }
  },
  VANGUARD: {
    custodianId: 'Vanguard',
    aliases: ['VANGUARD', 'VANG'],
    supportsFractionalEtf: true,
    specIdTiming: 'PRE_TRADE_TICKET',
    specIdDefaultSetting: 'SpecID (Specific Identification)',
    specIdWorkflowNote: 'Ensure Cost Basis Method is set to SpecID (never AvgCost for ETFs!) prior to trade',
    lotSelectionClickPath: 'Buy & Sell -> Sell ETFs -> Cost Basis: SpecID',
    sweepMmfs: ['VMFXX'],
    lotCsvAliases: { ticker: ['Investment Name', 'Symbol'], shares: ['Shares'], basis: ['Total Cost'], acqDate: ['Date Acquired'] },
    form1099BAliases: { acct: ['Account Number'], acq: ['Date Acquired'], sold: ['Date of Sale'], wash: ['Wash Sale Disallowed'] }
  },
  IBKR: {
    custodianId: 'IBKR',
    aliases: ['IBKR', 'INTERACTIVE BROKERS', 'INTERACTIVE'],
    supportsFractionalEtf: true,
    specIdTiming: 'POST_TRADE_BEFORE_T1_SETTLEMENT',
    specIdDefaultSetting: 'Tax Optimizer (LIFO / High Cost / Specific Lots)',
    specIdWorkflowNote: 'Use IBKR Client Portal Tax Optimizer before T+1 8:30 PM ET cutoff',
    lotSelectionClickPath: 'Portfolio -> Tax Optimizer -> Match Specific Lots / Highest Cost',
    sweepMmfs: ['USD', 'CORE'],
    lotCsvAliases: { ticker: ['Symbol'], shares: ['Quantity'], basis: ['Cost Basis'], acqDate: ['Open DateTime'] },
    form1099BAliases: { acct: ['ClientAccountID'], acq: ['OpenDate'], sold: ['Date/Time'], wash: ['WashSale'] }
  },
  ETRADE: {
    custodianId: 'ETrade',
    aliases: ['ETRADE', 'E*TRADE', 'MORGAN STANLEY'],
    supportsFractionalEtf: false,
    specIdTiming: 'PRE_TRADE_TICKET',
    specIdDefaultSetting: 'Specific Identification (High Cost)',
    specIdWorkflowNote: 'Select Specific Identification on order ticket and verify Tax Lot Confirmation before settlement',
    lotSelectionClickPath: 'Trading -> Stocks & ETFs -> Sell -> Tax Lot Method: Specific ID',
    sweepMmfs: ['CORE', 'USD'],
    lotCsvAliases: { ticker: ['Symbol'], shares: ['Qty #', 'Quantity'], basis: ['Total Cost'], acqDate: ['Date Acquired'] },
    form1099BAliases: { acct: ['Account'], acq: ['Date Acquired'], sold: ['Date Sold'], wash: ['Wash Sale'] }
  },
  CHASE: {
    custodianId: 'Chase',
    aliases: ['CHASE', 'JPM', 'JPMORGAN', 'CHS'],
    supportsFractionalEtf: false,
    specIdTiming: 'PRE_TRADE_TICKET',
    specIdDefaultSetting: 'N/A (Cash Reserve)',
    specIdWorkflowNote: 'Emergency cash reserve account; excluded from investable equity/bond engine',
    lotSelectionClickPath: 'N/A',
    sweepMmfs: ['CASH_EMERG'],
    lotCsvAliases: {},
    form1099BAliases: {}
  }
};

function registerCustodianAdapter(spec) {
  const s = spec || {};
  const id = String(s.custodianId || s.id || '').trim();
  if (!id) throw new Error('registerCustodianAdapter requires custodianId.');
  const key = id.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const normalized = Object.assign({
    custodianId: id,
    aliases: [id.toUpperCase()],
    supportsFractionalEtf: Boolean(s.supportsFractionalEtf),
    specIdTiming: s.specIdTiming || 'PRE_TRADE_TICKET',
    specIdWorkflowNote: s.specIdWorkflowNote || 'Verify Specific ID prior to T+1 settlement',
    sweepMmfs: Array.isArray(s.sweepMmfs) ? s.sweepMmfs : []
  }, s);
  CUSTODIAN_ADAPTER_REGISTRY[key] = normalized;
  return normalized;
}

function getCustodianAdapter(accountOrCustodian) {
  let raw = '';
  if (typeof accountOrCustodian === 'string') {
    raw = accountOrCustodian;
  } else if (accountOrCustodian && typeof accountOrCustodian === 'object') {
    raw = accountOrCustodian.custodian || accountOrCustodian.accountId || '';
  }
  const u = String(raw || '').trim().toUpperCase();
  if (!u) return null;

  for (const key of Object.keys(CUSTODIAN_ADAPTER_REGISTRY)) {
    const adp = CUSTODIAN_ADAPTER_REGISTRY[key];
    if (adp.custodianId.toUpperCase() === u) return adp;
    if (Array.isArray(adp.aliases) && adp.aliases.some(a => u.includes(String(a).toUpperCase()))) {
      return adp;
    }
  }
  return null;
}

function listRegisteredCustodianAdapters() {
  return Object.keys(CUSTODIAN_ADAPTER_REGISTRY).map(k => CUSTODIAN_ADAPTER_REGISTRY[k]);
}

// =========================================================================
// ENH-D3 / ENH-B6: HEADER-DRIVEN LEDGER RESOLVER, configHash & SCHEMA MIGRATIONS
// =========================================================================

/**
 * Maps normalized column headers in a sheet or 2D matrix so ledger reads survive
 * user-inserted or reordered columns (ENH-D3).
 */
function buildHeaderColumnMap(sheetOrMatrix, headerRowIndex1Based) {
  const hRowIdx = Math.max(1, parseInt(headerRowIndex1Based, 10) || 3);
  let rows = [];
  if (Array.isArray(sheetOrMatrix)) {
    rows = sheetOrMatrix;
  } else if (sheetOrMatrix && typeof sheetOrMatrix.getDataRange === 'function') {
    rows = sheetOrMatrix.getDataRange().getValues();
  }
  const hdrRow = rows[hRowIdx - 1] || [];
  const exactMap = {};
  const normMap = {};

  for (let c = 0; c < hdrRow.length; c++) {
    const rawH = String(hdrRow[c] || '').trim();
    if (!rawH) continue;
    exactMap[rawH] = c;
    const normKey = rawH.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (normKey && normMap[normKey] === undefined) normMap[normKey] = c;
  }
  return { headerRowIndex: hRowIdx, headers: hdrRow.map(x => String(x || '').trim()), exactMap, normMap, rows };
}

/**
 * Reads data rows below `headerRowIndex1Based` as header-keyed objects using `buildHeaderColumnMap`.
 */
function readTableByHeaders(sheetOrMatrix, headerRowIndex1Based) {
  const meta = buildHeaderColumnMap(sheetOrMatrix, headerRowIndex1Based);
  const out = [];
  for (let r = meta.headerRowIndex; r < meta.rows.length; r++) {
    const rowArr = meta.rows[r] || [];
    if (rowArr.every(v => v === '' || v === null || v === undefined)) continue;
    const obj = { _row1Based: r + 1 };
    for (const [k, cIdx] of Object.entries(meta.exactMap)) {
      obj[k] = rowArr[cIdx];
    }
    for (const [nk, cIdx] of Object.entries(meta.normMap)) {
      if (obj[nk] === undefined) obj[nk] = rowArr[cIdx];
    }
    out.push(obj);
  }
  return out;
}

/**
 * Computes deterministic SHA-256 over Portfolio OS policy parameters, strategy matrix & schema versions (ENH-B6).
 */
function computeCanonicalConfigHash(params) {
  const p = params || {};
  const canonical = {
    engineVersion: p.engineVersion || CONFIG.VERSION,
    policyVersion: p.policyVersion || CONFIG.POLICY_VERSION,
    schemaVersion: p.schemaVersion || CONFIG.SCHEMA_VERSION || 3,
    strategyMatrix: p.strategyMatrix || CONFIG.STRATEGY_MATRIX,
    policyParams: p.policyParams || CONFIG.PARAMS
  };
  return typeof computeAuditSha256 === 'function' ? computeAuditSha256(canonical) : '';
}

/**
 * Idempotent, backup-guarded SCHEMA_VERSION migration runner (ENH-D3 / ENH-B6).
 * Reads/updates SCHEMA_VERSION and LAST_ACKNOWLEDGED_CONFIG_HASH cleanly across v1 -> v2 -> v3.
 */
function runIdempotentSchemaMigrations(options) {
  const opts = options || {};
  const targetVersion = CONFIG.SCHEMA_VERSION || 3;
  const ss = opts.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const propKey = CONFIG.INGESTION.SCRIPT_PROPS.SCHEMA_VERSION || 'SCHEMA_VERSION';
  const hashKey = CONFIG.INGESTION.SCRIPT_PROPS.LAST_ACKNOWLEDGED_CONFIG_HASH || 'LAST_ACKNOWLEDGED_CONFIG_HASH';

  let curVersion = 1;
  if (opts.propsStore && opts.propsStore[propKey] !== undefined) {
    curVersion = parseInt(opts.propsStore[propKey], 10) || 1;
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    curVersion = parseInt(PropertiesService.getScriptProperties().getProperty(propKey) || '1', 10) || 1;
  }

  const applied = [];
  let preUpgradeBackup = null;

  if (curVersion < targetVersion) {
    // Safety Rule: Always take a Zero-PII JSON snapshot before applying any schema migration!
    if (typeof runWeeklyWorkbookBackup === 'function') {
      try {
        preUpgradeBackup = runWeeklyWorkbookBackup({
          ss,
          dryRun: opts.dryRun !== undefined ? Boolean(opts.dryRun) : true,
          props: opts.propsStore
        });
      } catch (e) { preUpgradeBackup = { ok: false, error: e.message }; }
    }

    if (curVersion < 2) {
      applied.push({ from: 1, to: 2, description: 'Add Tab 04 Cols L:N basis/acq & Tab 05 Sec 7 Unified Queue named bounds' });
      curVersion = 2;
    }
    if (curVersion < 3) {
      applied.push({ from: 2, to: 3, description: 'Register POS_* named ranges, Tab 08 System Health + Robo Scoreboard, and Config Hash signoff' });
      curVersion = 3;
    }
  }

  registerWorkbookNamedTargets(ss);

  const configHash = computeCanonicalConfigHash({ policyParams: opts.policyParams });
  if (opts.propsStore && typeof opts.propsStore === 'object') {
    opts.propsStore[propKey] = String(targetVersion);
    opts.propsStore[hashKey] = configHash;
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    const sp = PropertiesService.getScriptProperties();
    sp.setProperty(propKey, String(targetVersion));
    sp.setProperty(hashKey, configHash);
  }

  const govSheet = opts.govSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  if (applied.length > 0 && govSheet && typeof _getNextDecisionLogRow === 'function') {
    const nr = _getNextDecisionLogRow(govSheet);
    govSheet.getRange(nr, 1, 1, 7).setValues([[
      `LOG_SCHEMA_${nr}`,
      new Date().toISOString().slice(0, 10),
      'SCHEMA_MIGRATION_APPLIED',
      `Migrated SCHEMA_VERSION -> v${targetVersion} (${applied.length} step(s), OS v${CONFIG.VERSION}, ConfigHash ${configHash.slice(0, 10)}).`,
      '',
      '',
      'Schema Migration Engine (ENH-D3)'
    ]]);
  }

  return {
    previousVersion: applied.length > 0 ? applied[0].from : targetVersion,
    currentVersion: targetVersion,
    migrated: applied.length > 0,
    appliedSteps: applied,
    preUpgradeBackup,
    configHash
  };
}

/**
 * UX-04 (v3.9.0): Registers canonical POS_* Named Ranges across workbook sheets safely.
 */
function registerWorkbookNamedTargets(ss) {
  if (!ss || typeof ss.setNamedRange !== 'function') {
    return { registeredCount: 0, targets: [] };
  }
  const targets = CONFIG.NAMED_TARGETS || {};
  const registered = [];
  for (const [key, spec] of Object.entries(targets)) {
    try {
      const tabName = CONFIG.TABS && CONFIG.TABS[spec.tabKey];
      const sh = tabName && typeof ss.getSheetByName === 'function' ? ss.getSheetByName(tabName) : null;
      if (sh && typeof sh.getRange === 'function') {
        ss.setNamedRange(spec.rangeName, sh.getRange(spec.a1));
        registered.push(key);
      }
    } catch (e) { }
  }
  return { registeredCount: registered.length, targets: registered };
}

/**
 * UX-04 (v3.9.0): Navigates directly to a semantic Named Target ("Take me there"),
 * automatically unhiding any sheet temporarily hidden by Simple 3-Tab Mode.
 */
function navigateToNamedTarget(targetKey, ssOverride) {
  const key = String(targetKey || '').trim().toUpperCase();
  const entry = (CONFIG.NAMED_TARGETS && CONFIG.NAMED_TARGETS[key]) || null;
  if (!entry) {
    return { ok: false, error: 'Unknown targetKey: ' + key };
  }
  const ss = ssOverride || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const tabName = (CONFIG.TABS && CONFIG.TABS[entry.tabKey]) || '';
  const sh = (ss && tabName && typeof ss.getSheetByName === 'function') ? ss.getSheetByName(tabName) : null;
  if (!sh) {
    return { ok: false, targetKey: key, rangeName: entry.rangeName, tabName, rangeA1: entry.a1, label: entry.label, error: 'Target sheet not found: ' + tabName };
  }

  let wasHidden = false;
  if (typeof sh.isSheetHidden === 'function') {
    try { wasHidden = Boolean(sh.isSheetHidden()); } catch (e) { wasHidden = Boolean(sh._hidden); }
  } else {
    wasHidden = Boolean(sh._hidden);
  }
  if (wasHidden || sh._hidden) {
    if (typeof sh.showSheet === 'function') {
      try { sh.showSheet(); } catch (e) { }
    }
    sh._hidden = false;
  }

  if (typeof ss.setActiveSheet === 'function') {
    try { ss.setActiveSheet(sh); } catch (e) { }
  } else if (typeof sh.activate === 'function') {
    try { sh.activate(); } catch (e) { }
  }

  let rng = null;
  if (typeof ss.getRangeByName === 'function') {
    try { rng = ss.getRangeByName(entry.rangeName); } catch (e) { }
  }
  if (!rng && typeof sh.getRange === 'function') {
    try { rng = sh.getRange(entry.a1); } catch (e) { }
  }
  if (rng && typeof rng.activate === 'function') {
    try { rng.activate(); } catch (e) { }
  } else if (rng && typeof sh.setActiveRange === 'function') {
    try { sh.setActiveRange(rng); } catch (e) { }
  }

  return {
    ok: true,
    targetKey: key,
    rangeName: entry.rangeName,
    tabName,
    rangeA1: entry.a1,
    label: entry.label,
    autoShownFromSimpleMode: wasHidden
  };
}

// =========================================================================
// ENH-D4: FEATURE FLAGS & PRE-UPGRADE SHADOW-MODE DIFF PREVIEW
// =========================================================================

/**
 * Evaluates current portfolio purely against baseline vs. candidate policy/feature-flag overrides
 * and reports ticket/TLH diffs side by side before promoting an upgrade live (ENH-D4).
 */
function runShadowModeUpgradeDiff(params) {
  const p = params || {};
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const prices = p.prices || CONFIG.REFERENCE_PRICES;
  const baselinePol = p.baselinePolicyParams || {};
  const candidatePol = p.candidatePolicyParams || {};
  const roles = typeof resolveHouseholdAccountRoles === 'function'
    ? resolveHouseholdAccountRoles(accounts)
    : { taxDcaFrac: 'ACCT-TAX-02' };
  const targetAcct = accounts.find(a => a && a.accountId === (p.accountId || roles.taxDcaFrac))
    || accounts.find(a => normalizeTaxBucket(a.taxBucket) === 'Taxable')
    || { accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', phase0Cleared: true, fractionalSupported: true };
  const cash = parseFloat(p.depositAmount) || 3500;

  const evalSnapshot = (pol) => {
    const ordersRes = (typeof generateAccountConstrainedOrders === 'function')
      ? generateAccountConstrainedOrders({ targetAccount: targetAcct, deployableCash: cash, holdings, txns, prices, policyParams: pol })
      : { orders: [] };
    const tlhRes = (typeof evaluateWashSaleAndTlh === 'function')
      ? evaluateWashSaleAndTlh(holdings, txns, { policyParams: pol, isPhase4Active: Boolean(pol.PHASE4_ACTIVE) })
      : [];
    return {
      orderSummary: (ordersRes.orders || []).map(o => `${o.ticker}:${o.shares}@${o.limitPrice}`).join(';'),
      tlhSummary: (tlhRes || []).map(r => `${r[1]}:${r[5]}->${r[7]}`).join(';')
    };
  };

  const base = evalSnapshot(baselinePol);
  const cand = evalSnapshot(candidatePol);
  const diffs = [];
  if (base.orderSummary !== cand.orderSummary) {
    diffs.push({ engine: 'MONTHLY_ORDERS', baseline: base.orderSummary, candidate: cand.orderSummary });
  }
  if (base.tlhSummary !== cand.tlhSummary) {
    diffs.push({ engine: 'TLH_SCAN', baseline: base.tlhSummary, candidate: cand.tlhSummary });
  }

  return {
    identical: diffs.length === 0,
    diffCount: diffs.length,
    diffs,
    baselineConfigHash: computeCanonicalConfigHash({ policyParams: baselinePol }),
    candidateConfigHash: computeCanonicalConfigHash({ policyParams: candidatePol }),
    summary: diffs.length === 0
      ? 'SHADOW DIFF: 0 changes across Monthly Orders & TLH Scan (100% deterministic match).'
      : `SHADOW DIFF: ${diffs.length} change(s) detected — review diff table before promoting candidate policy.`
  };
}

// =========================================================================
// ENH-D2 / ENH-D5: DECLARATIVE policy.json & CITED STATUTORY TAX PACK VALIDATORS
// =========================================================================

function validatePolicyJsonSchema(policyObj) {
  const errs = [];
  const p = policyObj || {};
  if (!p.policyVersion) errs.push('Missing policyVersion');
  if (!Array.isArray(p.strategyMatrix) || p.strategyMatrix.length === 0) {
    errs.push('Missing strategyMatrix array');
  } else {
    const eqSum = p.strategyMatrix.filter(s => s.assetClass === 'Equity').reduce((s, x) => s + (parseFloat(x.pctPortfolio) || 0), 0);
    const fiSum = p.strategyMatrix.filter(s => s.assetClass === 'Fixed Income').reduce((s, x) => s + (parseFloat(x.pctPortfolio) || 0), 0);
    if (Math.abs((eqSum + fiSum) - 1.0) > 0.002) {
      errs.push(`Total strategyMatrix pctPortfolio sum=${(eqSum + fiSum).toFixed(4)} != 1.000`);
    }
  }
  if (!p.parameters || typeof p.parameters !== 'object') {
    errs.push('Missing parameters object');
  }
  return {
    valid: errs.length === 0,
    errors: errs,
    sha256: typeof computeAuditSha256 === 'function' ? computeAuditSha256(p) : ''
  };
}

function validateTaxPackWithCitations(packObj) {
  const errs = [];
  const tp = packObj || {};
  if (!tp.taxYear) errs.push('Missing taxYear');
  if (!tp.packId) errs.push('Missing packId');
  const requiredSections = ['standardDeduction', 'ordinaryBrackets', 'ltcgBrackets', 'sec199A', 'retirementCaps', 'cliffs'];
  for (const sec of requiredSections) {
    if (!tp[sec] || typeof tp[sec] !== 'object') errs.push(`Missing statutory section: ${sec}`);
  }
  const requiredStatuses = ['mfj', 'single', 'mfs', 'hoh'];
  for (const st of requiredStatuses) {
    if (!tp.standardDeduction || typeof tp.standardDeduction[st] !== 'number') {
      errs.push(`Missing standardDeduction.${st}`);
    }
    if (!tp.senior65AddOnPerPerson || typeof tp.senior65AddOnPerPerson[st] !== 'number') {
      errs.push(`Missing senior65AddOnPerPerson.${st}`);
    }
    if (!tp.ordinaryBrackets || !Array.isArray(tp.ordinaryBrackets[st]) || tp.ordinaryBrackets[st].length < 5) {
      errs.push(`Missing ordinaryBrackets.${st}`);
    }
    if (!tp.ltcgBrackets || !Array.isArray(tp.ltcgBrackets[st]) || tp.ltcgBrackets[st].length < 3) {
      errs.push(`Missing ltcgBrackets.${st}`);
    }
    if (!tp.niit || !tp.niit.threshold || typeof tp.niit.threshold[st] !== 'number') {
      errs.push(`Missing niit.threshold.${st}`);
    }
    if (!tp.cliffs || !tp.cliffs.irmaaTier1Magi || typeof tp.cliffs.irmaaTier1Magi[st] !== 'number') {
      errs.push(`Missing cliffs.irmaaTier1Magi.${st}`);
    }
  }
  if (!tp.citations || typeof tp.citations !== 'object' || Object.keys(tp.citations).length < 4) {
    errs.push('Missing IRS Rev. Proc. / IRC citations block (>= 4 cited authorities required)');
  }
  const stateKeys = tp.states && typeof tp.states === 'object' ? Object.keys(tp.states) : [];
  if (tp.states && typeof tp.states === 'object') {
    for (const st of stateKeys) {
      const entry = tp.states[st];
      if (!entry || typeof entry.ordRate !== 'number' || entry.ordRate < 0 || entry.ordRate > 0.20 ||
        typeof entry.ltcgRate !== 'number' || entry.ltcgRate < 0 || entry.ltcgRate > 0.20 ||
        typeof entry.treasuryExempt !== 'boolean') {
        errs.push(`Invalid state tax entry: ${st}`);
      }
    }
  }
  return {
    valid: errs.length === 0,
    errors: errs,
    citationCount: tp.citations ? Object.keys(tp.citations).length : 0,
    stateCount: stateKeys.length,
    sha256: typeof computeAuditSha256 === 'function' ? computeAuditSha256(tp) : ''
  };
}

// =========================================================================
// ENH-D9: 5-MINUTE SYNTHETIC DEMO HOUSEHOLD FIXTURE & SAFE LOADER
// =========================================================================

/**
 * Generates an anonymized, Zero-PII 11-account synthetic demo household fixture (ENH-D9)
 * so new GitHub contributors/users can test every engine in 5 minutes without linking real accounts.
 */
function buildSyntheticDemoHouseholdFixture() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map((a, idx) => Object.assign({}, a, {
    accountNumber: a.accountNumber || ('...00' + String(idx + 1).padStart(2, '0')),
    owner: idx < 4 ? 'Joint' : (idx % 2 === 0 ? 'Partner A' : 'Partner B'),
    phase0Cleared: true,
    specIdActive: true,
    dripDisabled: true,
    autoEtfBuysDisabled: true,
    planMenuCleared: true,
    history30dLogged: true
  }));

  const lots = [
    { lotId: 'DEMO_EMERG_1', accountId: 'ACCT-EMERG-01', taxBucket: 'Emergency_Reserve', ticker: 'CASH_EMERG', slotId: 'EXCLUDED_CASH', shares: 155000, price: 1, marketValue: 155000, costBasis: 155000, acquisitionDate: '2025-01-01', daysHeld: 690 },
    { lotId: 'DEMO_VTI_1', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 789, price: 340.02, marketValue: 268275.78, costBasis: 213000, acquisitionDate: '2024-03-15', daysHeld: 985 },
    { lotId: 'DEMO_VXUS_1', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', ticker: 'VXUS', slotId: 'EQ_INTL_CORE', shares: 1973, price: 82.64, marketValue: 163048.72, costBasis: 150000, acquisitionDate: '2024-06-01', daysHeld: 908 },
    { lotId: 'DEMO_AVDV_1', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'AVDV', slotId: 'EQ_INTL_SCV', shares: 947, price: 103.60, marketValue: 98109.2, costBasis: 104200, acquisitionDate: '2026-09-01', daysHeld: 86 },
    { lotId: 'DEMO_CASH_1', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', ticker: 'CASH_SETTLE', slotId: 'CASH_SETTLE', shares: 3500, price: 1, marketValue: 3500, costBasis: 3500, acquisitionDate: '2026-11-24', daysHeld: 2 },
    { lotId: 'DEMO_SCHR_1', accountId: 'ACCT-T401K-01', taxBucket: 'Tax-Deferred', ticker: 'SCHR', slotId: 'FI_TREAS', shares: 10259, price: 23.85, marketValue: 244677.15, costBasis: 244677.15, acquisitionDate: '2024-01-10', daysHeld: 1050 },
    { lotId: 'DEMO_SCHP_1', accountId: 'ACCT-TRAD-01', taxBucket: 'Tax-Deferred', ticker: 'SCHP', slotId: 'FI_TIPS', shares: 4261, price: 26.20, marketValue: 111638.2, costBasis: 111638.2, acquisitionDate: '2024-01-10', daysHeld: 1050 },
    { lotId: 'DEMO_AVLV_1', accountId: 'ACCT-ROTH-02', taxBucket: 'Tax-Free', ticker: 'AVLV', slotId: 'EQ_US_LCV', shares: 2210, price: 78.50, marketValue: 173485, costBasis: 173485, acquisitionDate: '2024-02-01', daysHeld: 1029 },
    { lotId: 'DEMO_AVUV_1', accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', ticker: 'AVUV', slotId: 'EQ_US_SCV', shares: 1460, price: 121.50, marketValue: 177390, costBasis: 177390, acquisitionDate: '2024-02-01', daysHeld: 1029 }
  ];

  const txns = [
    { txnId: 'DEMO_TX_DIV_1', tradeDate: '2026-11-24', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'DIV_CASH', ticker: 'VTI', amount: 3500, daysSinceTrade: 2 }
  ];

  return {
    fixtureId: 'SYNTHETIC_DEMO_HOUSEHOLD_V1',
    accounts,
    lots,
    txns,
    policyParams: { PHASE4_ACTIVE: false },
    prices: CONFIG.REFERENCE_PRICES
  };
}

function loadSyntheticDemoHouseholdToWorkbook(ss, options) {
  const opts = options || {};
  const fixture = buildSyntheticDemoHouseholdFixture();
  if (opts.dryRun) {
    return { ok: true, dryRun: true, accountCount: fixture.accounts.length, lotCount: fixture.lots.length, fixture };
  }
  if (!ss) throw new Error('loadSyntheticDemoHouseholdToWorkbook requires a Spreadsheet.');
  const hSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  if (hSheet && fixture.lots.length > 0) {
    const nowIso = new Date().toISOString();
    const rows = fixture.lots.map(l => [
      l.lotId, l.accountId, l.taxBucket, l.ticker, l.slotId, l.shares, l.price,
      l.marketValue, l.costBasis, l.shares > 0 ? l.costBasis / l.shares : 0, l.acquisitionDate, l.daysHeld,
      l.daysHeld > 365 ? 'Long-Term' : 'Short-Term', l.marketValue - l.costBasis,
      l.costBasis > 0 ? (l.marketValue - l.costBasis) / l.costBasis : 0,
      false, 'HOLD_POLICY', 'SYNTHETIC_DEMO', 'VERIFIED', nowIso
    ]);
    if (hSheet.getLastRow() >= 4) hSheet.getRange(4, 1, hSheet.getLastRow() - 3, 20).clearContent();
    hSheet.getRange(4, 1, rows.length, 20).setValues(rows);
  }
  return { ok: true, dryRun: false, accountCount: fixture.accounts.length, lotCount: fixture.lots.length, fixture };
}

// =========================================================================
// ENH-D7: SANITIZED PUBLIC TEMPLATE WORKBOOK EXPORTER & RESETTER
// =========================================================================

/**
 * Generates a Zero-PII Public Template Workbook specification (ENH-D7) for open-source
 * distribution ("Make a Copy" sheet / fresh GitHub adopter starter bundle).
 */
function exportSanitizedPublicTemplateSpec(params) {
  const p = params || {};
  const todayIso = p.asOfDate || new Date().toISOString().slice(0, 10);
  const starterMode = String(p.starterMode || 'REFERENCE_11_ACCT').trim().toUpperCase();
  const includeDemoLots = Boolean(p.includeDemoLots);

  let accounts;
  let lots = [];
  let txns = [];
  let uiMode = 'EXPERT';
  let archetypePolicy = null;

  if (starterMode === 'BEGINNER_3_FUND') {
    uiMode = 'SIMPLE';
    const arch = buildArchetypeConfigurationPlan({
      archetypeId: 'BOGLEHEAD_3_FUND',
      targetEquityPct: 70,
      primaryCustodian: p.primaryCustodian || 'Fidelity',
      stateOfResidence: p.stateOfResidence || 'FL',
      filingStatus: p.filingStatus || 'mfj',
      includeEmerg: true,
      includeTaxable: true,
      includeTrad: true,
      includeRoth: true,
      includeWorkplace401k: false,
      includeHsa: false,
      uiMode: 'SIMPLE',
      unlockPhase0Confirmed: false
    });
    accounts = (arch.starterAccounts || []).map(a => Object.assign({}, a, {
      simpleFinAccountId: '',
      phase0Cleared: false
    }));
    archetypePolicy = arch.policyJson;
    if (includeDemoLots) {
      lots = [
        { lotId: 'STARTER_EMERG_1', accountId: 'ACCT-EMERG-01', taxBucket: 'Emergency_Reserve', ticker: 'CASH_EMERG', slotId: 'EXCLUDED_CASH', shares: 30000, price: 1, marketValue: 30000, costBasis: 30000, acquisitionDate: '2025-01-15', daysHeld: 680 },
        { lotId: 'STARTER_VTI_1', accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 100, price: 340.02, marketValue: 34002, costBasis: 34002, acquisitionDate: '2025-03-01', daysHeld: 635 },
        { lotId: 'STARTER_VXUS_1', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VXUS', slotId: 'EQ_INTL_CORE', shares: 250, price: 82.64, marketValue: 20660, costBasis: 18500, acquisitionDate: '2025-04-01', daysHeld: 605 },
        { lotId: 'STARTER_BND_1', accountId: 'ACCT-TRAD-01', taxBucket: 'Tax-Deferred', ticker: 'BND', slotId: 'FI_TREAS', shares: 300, price: 73.80, marketValue: 22140, costBasis: 22140, acquisitionDate: '2025-03-01', daysHeld: 635 }
      ];
    }
  } else {
    accounts = (CONFIG.DEFAULT_ACCOUNTS || []).map((a, idx) => Object.assign({}, a, {
      accountNumber: a.accountNumber || ('...00' + String(idx + 1).padStart(2, '0')),
      simpleFinAccountId: '',
      phase0Cleared: false,
      specIdActive: false,
      dripDisabled: false,
      autoEtfBuysDisabled: false,
      planMenuCleared: false,
      history30dLogged: false
    }));
    const demo = includeDemoLots ? buildSyntheticDemoHouseholdFixture() : null;
    if (demo) {
      lots = demo.lots;
      txns = demo.txns;
    }
  }

  const spec = {
    schema: 'FinSME_Public_Template_Workbook_v1',
    schemaVersion: CONFIG.SCHEMA_VERSION,
    engineVersion: CONFIG.VERSION,
    policyVersion: CONFIG.POLICY_VERSION,
    starterMode,
    uiMode,
    exportedAt: todayIso,
    accounts,
    lots,
    txns,
    archetypePolicy,
    governanceLogs: [[
      'LOG_001',
      todayIso,
      'TEMPLATE_INIT',
      `Initialized clean Zero-PII Open-Source Portfolio OS v${CONFIG.VERSION} template workbook (${starterMode})`,
      0,
      0,
      'Open-Source Template Maintainer'
    ]],
    clearedSecretProps: [
      'SIMPLEFIN_ACCESS_URL',
      'LOCAL_HOUSEHOLD_JSON',
      'DRIVE_LOT_DROP_FOLDER_ID',
      'DRIVE_ARCHIVE_FOLDER_ID',
      'DRIVE_BACKUP_FOLDER_ID',
      'LAST_HEALTH_ALERT_SENT_JSON',
      'RECONCILED_SALES_BY_TXN_JSON',
      'ROUTINE_LOG_JSON',
      'MOBILE_CHECKIN_TOKEN',
      'AI_PROVIDER',
      'AI_MODEL',
      'AI_CUSTOM_BASE_URL',
      'AI_API_KEY_ANTHROPIC',
      'AI_API_KEY_GEMINI',
      'AI_API_KEY_OPENAI',
      'AI_API_KEY_COMPAT',
      'AI_DEFAULT_PRIVACY_MODE',
      'AI_CHAT_HISTORY_JSON',
      'AI_PROPOSAL_UNDO_HISTORY_JSON',
      'CONCEPT_VIEW_COUNTS_JSON'
    ]
  };

  const json = JSON.stringify(spec);
  const leakScan = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(json) : { clean: true, leakCount: 0, findings: [] };
  const suffixScan = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(json) : { clean: true, matchCount: 0 };
  const sha256 = typeof computeAuditSha256 === 'function' ? computeAuditSha256(spec) : '';

  return {
    ok: Boolean(leakScan.clean && suffixScan.clean),
    zeroPiiClean: Boolean(leakScan.clean && suffixScan.clean),
    leakCount: (leakScan.leakCount || 0) + (suffixScan.matchCount || 0),
    spec,
    sha256,
    summary: `Public Template Spec (${includeDemoLots ? 'With Demo Lots' : 'Blank Starter'} | ${starterMode}): ${accounts.length} masked accounts, ${spec.lots.length} lots | ZeroPII=${Boolean(leakScan.clean && suffixScan.clean)} | SHA=${sha256.slice(0, 12)}`
  };
}

/**
 * Sanitizes a copied Google Sheet for public GitHub distribution (requires confirmToken='PUBLIC_TEMPLATE' unless dryRun=true).
 */
function resetWorkbookToPublicTemplate(ss, options) {
  const opts = options || {};
  const tpl = exportSanitizedPublicTemplateSpec({
    includeDemoLots: Boolean(opts.includeDemoLots),
    asOfDate: opts.asOfDate,
    starterMode: opts.starterMode
  });
  if (opts.dryRun) {
    return {
      ok: tpl.ok,
      dryRun: true,
      zeroPiiClean: tpl.zeroPiiClean,
      accountCount: tpl.spec.accounts.length,
      lotCount: tpl.spec.lots.length,
      sha256: tpl.sha256,
      summary: tpl.summary
    };
  }
  if (opts.confirmToken !== 'PUBLIC_TEMPLATE') {
    throw new Error('resetWorkbookToPublicTemplate requires confirmToken="PUBLIC_TEMPLATE" when dryRun is false.');
  }
  if (!ss) throw new Error('resetWorkbookToPublicTemplate requires a Spreadsheet.');

  if (typeof buildWorkbookStructure === 'function' && !opts.skipRebuild) {
    // Only wipe personal ScriptProperties when explicitly sanitizing a public copy
    if (typeof PropertiesService !== 'undefined') {
      const props = PropertiesService.getScriptProperties();
      for (const k of tpl.spec.clearedSecretProps) {
        try { props.deleteProperty(k); } catch (e) { }
      }
    }
  }

  const clearTabRows = (tabName, startRow, numCols) => {
    const sh = ss.getSheetByName(tabName);
    if (sh && sh.getLastRow() >= startRow) {
      sh.getRange(startRow, 1, sh.getLastRow() - startRow + 1, numCols).clearContent();
    }
    return sh;
  };

  clearTabRows(CONFIG.TABS.HOLDINGS_LOTS, 4, 24);
  clearTabRows(CONFIG.TABS.TRANSACTIONS_61D, 4, 14);
  // R320-04: the hidden AI-undo snapshot sheet holds real prior lots — remove it from any public copy
  const undoSnapSh = typeof ss.getSheetByName === 'function' ? ss.getSheetByName('_AI_Undo_Snapshots') : null;
  if (undoSnapSh && typeof ss.deleteSheet === 'function') {
    try { ss.deleteSheet(undoSnapSh); } catch (e) { }
  }
  const govSh = clearTabRows(CONFIG.TABS.GOVERNANCE_DECISION_LOG, 4, 7);
  if (govSh) {
    govSh.getRange(4, 1, tpl.spec.governanceLogs.length, 7).setValues(tpl.spec.governanceLogs);
  }
  const acctSh = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  if (acctSh && acctSh.getLastRow() >= 4) {
    // Scrub simpleFinAccountId column O and mask column D
    const lastR = acctSh.getLastRow();
    acctSh.getRange(4, 15, lastR - 3, 1).clearContent();
    for (let r = 4; r <= lastR; r++) {
      const acctId = String(acctSh.getRange(r, 1).getValue() || '').trim();
      if (acctId) {
        acctSh.getRange(r, 4).setValue('...' + String(r - 3).padStart(4, '0'));
        acctSh.getRange(r, 8, 1, 5).setValues([[false, false, false, false, false]]);
      }
    }
  }
  if (typeof _updatePolicyParamValue === 'function') {
    try { _updatePolicyParamValue(ss, 'PHASE4_ACTIVE', false); } catch (e) { }
  }
  if (opts.includeDemoLots) {
    loadSyntheticDemoHouseholdToWorkbook(ss, { dryRun: false });
  }
  return {
    ok: tpl.ok,
    dryRun: false,
    zeroPiiClean: tpl.zeroPiiClean,
    accountCount: tpl.spec.accounts.length,
    lotCount: tpl.spec.lots.length,
    sha256: tpl.sha256,
    summary: tpl.summary
  };
}

/**
 * LLM-17 (Wave D): Non-destructive Public Template Readiness Auditor.
 * Verifies both BEGINNER_3_FUND and REFERENCE_11_ACCT synthetic specs pass Zero-PII gates
 * and checks whether private ScriptProperties / live non-synthetic accounts require
 * running `Sanitize copy as public template` on a copy before sharing.
 */
function auditPublicTemplateReadiness(params) {
  const p = params || {};
  const asOfDate = String(p.asOfDate || '2026-11-30').slice(0, 10);
  const b3 = exportSanitizedPublicTemplateSpec({ starterMode: 'BEGINNER_3_FUND', includeDemoLots: true, asOfDate });
  const r11 = exportSanitizedPublicTemplateSpec({ starterMode: 'REFERENCE_11_ACCT', includeDemoLots: true, asOfDate });
  const secretKeys = Array.isArray(r11 && r11.spec && r11.spec.clearedSecretProps) ? r11.spec.clearedSecretProps : [];

  let propsMap = {};
  if (p.propsStore && typeof p.propsStore === 'object') {
    propsMap = p.propsStore;
  } else if (p.inspectLiveProps === true && !__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { propsMap = PropertiesService.getScriptProperties().getProperties() || {}; } catch (e) { propsMap = {}; }
  }
  const presentPrivatePropKeys = secretKeys.filter(k => propsMap[k] !== undefined && String(propsMap[k]).trim() !== '');

  let accounts = Array.isArray(p.accounts) ? p.accounts : [];
  if (accounts.length === 0 && p.ss && typeof _getRegisteredAccounts === 'function') {
    try {
      const aSh = p.ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
      if (aSh) accounts = _getRegisteredAccounts(aSh);
    } catch (e) { accounts = []; }
  }
  let liveAccountsZeroPii = true;
  if (accounts.length > 0) {
    const acctTxt = JSON.stringify(accounts);
    const pii = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(acctTxt) : { clean: true };
    const sfx = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(acctTxt) : { clean: true };
    const hasUuid = accounts.some(a => a && a.simpleFinAccountId && !String(a.simpleFinAccountId).startsWith('ACT-00000000'));
    liveAccountsZeroPii = Boolean(pii.clean && sfx.clean && !hasUuid);
  }

  // R320-04: hidden AI-undo snapshot sheet with rows = private lot data present in this workbook
  let privateUndoSnapshotSheet = false;
  if (p.ss && typeof p.ss.getSheetByName === 'function') {
    try {
      const us = p.ss.getSheetByName('_AI_Undo_Snapshots');
      privateUndoSnapshotSheet = Boolean(us && us.getLastRow && us.getLastRow() > 1);
    } catch (e) { privateUndoSnapshotSheet = false; }
  }

  const readyToShareAsIs = presentPrivatePropKeys.length === 0 && liveAccountsZeroPii && !privateUndoSnapshotSheet && Boolean(b3.ok && b3.zeroPiiClean && r11.ok && r11.zeroPiiClean);
  const requiresSanitizeCopyFirst = !readyToShareAsIs;
  const summary = readyToShareAsIs
    ? `PUBLIC TEMPLATE READY (0 private props exposed, accounts Zero-PII clean, 3-Fund & 11-Acct synthetic specs verified).`
    : `SANITIZE COPY BEFORE SHARING: Detected ${presentPrivatePropKeys.length} private ScriptProperty key(s)${liveAccountsZeroPii ? '' : ' + non-synthetic account identifiers'}${privateUndoSnapshotSheet ? ' + hidden _AI_Undo_Snapshots sheet' : ''}. Make a copy first and run "Sanitize copy as public template" (clears ${secretKeys.length} keys).`;
  return {
    ok: Boolean(b3.ok && r11.ok),
    readyToShareAsIs,
    requiresSanitizeCopyFirst,
    presentPrivatePropKeys,
    liveAccountsZeroPii,
    privateUndoSnapshotSheet,
    beginner3FundSpecValid: Boolean(b3.ok && b3.zeroPiiClean),
    reference11AcctSpecValid: Boolean(r11.ok && r11.zeroPiiClean),
    clearedSecretPropsCount: secretKeys.length,
    summary,
    zeroPiiClean: true
  };
}

// =========================================================================
// ENH-H6-07: GUIDED ZERO-JSON PORTFOLIO ARCHETYPE SETUP WIZARD
// =========================================================================

const PORTFOLIO_ARCHETYPE_PRESETS = {
  BOGLEHEAD_3_FUND: {
    archetypeId: 'BOGLEHEAD_3_FUND',
    name: '3-Fund Boglehead (Total US / Intl / Bond)',
    description: 'Simple, ultra-low-cost 3-ETF global core with 0% factor tilt.',
    defaultEquityWt: 0.70,
    maxFactorShareOfEq: 0.00,
    maxValueShareOfEq: 0.00,
    slots: [
      { slotId: 'EQ_US_CORE', name: 'US Total Market Core', assetClass: 'Equity', relWt: 0.60, primaryTicker: 'VTI', primaryPartner: 'SCHB', secondaryPartner: 'SPTM', locationPriority: '2-Taxable / Roth' },
      { slotId: 'EQ_INTL_CORE', name: 'Intl Total Market Core', assetClass: 'Equity', relWt: 0.40, primaryTicker: 'VXUS', primaryPartner: 'IXUS', secondaryPartner: 'SPDW+SPEM', locationPriority: '1-Taxable First' },
      { slotId: 'FI_TREAS', name: 'Total / Treasury Core Bond', assetClass: 'Fixed Income', relWt: 1.00, primaryTicker: 'BND', primaryPartner: 'AGG', secondaryPartner: 'N/A', locationPriority: '1-Tax-Deferred' }
    ]
  },
  CORE_PLUS_SCV_5_ETF: {
    archetypeId: 'CORE_PLUS_SCV_5_ETF',
    name: '5-ETF Core + Small-Cap Value Tilt',
    description: 'Global Total Market core paired with 25% Small-Cap Value factor sleeve.',
    defaultEquityWt: 0.70,
    maxFactorShareOfEq: 0.30,
    maxValueShareOfEq: 0.30,
    slots: [
      { slotId: 'EQ_US_CORE', name: 'US Total Market Core', assetClass: 'Equity', relWt: 0.48, primaryTicker: 'VTI', primaryPartner: 'SCHB', secondaryPartner: 'SPTM', locationPriority: '3-Taxable / Trad' },
      { slotId: 'EQ_INTL_CORE', name: 'Intl Total Market Core', assetClass: 'Equity', relWt: 0.27, primaryTicker: 'VXUS', primaryPartner: 'IXUS', secondaryPartner: 'SPDW+SPEM', locationPriority: '1-Taxable First' },
      { slotId: 'EQ_US_SCV', name: 'US Small-Cap Value', assetClass: 'Equity', relWt: 0.15, primaryTicker: 'AVUV', primaryPartner: 'N/A', secondaryPartner: 'N/A', locationPriority: '1-Roth/HSA First' },
      { slotId: 'EQ_INTL_SCV', name: 'Intl Small-Cap Value', assetClass: 'Equity', relWt: 0.10, primaryTicker: 'AVDV', primaryPartner: 'DISV', secondaryPartner: 'FNDC', locationPriority: '1-Taxable First' },
      { slotId: 'FI_TREAS', name: 'US Intermediate Treasury', assetClass: 'Fixed Income', relWt: 1.00, primaryTicker: 'SCHR', primaryPartner: 'VGIT', secondaryPartner: 'N/A', locationPriority: '1-Tax-Deferred' }
    ]
  },
  INSTITUTIONAL_FACTOR_8_ETF: {
    archetypeId: 'INSTITUTIONAL_FACTOR_8_ETF',
    name: '8-ETF Institutional Core + Factor (IPS v1.4.8)',
    description: 'Reference IPS v1.4.8 7-slot strategy (63% Core / 37% Value+Profitability, Treasuries + TIPS).',
    defaultEquityWt: 0.70,
    maxFactorShareOfEq: 0.40,
    maxValueShareOfEq: 0.40,
    slots: (CONFIG.STRATEGY_MATRIX || []).map(s => ({
      slotId: s.slotId,
      name: s.name,
      assetClass: s.assetClass,
      relWt: s.pctSleeve,
      primaryTicker: s.primaryTicker,
      primaryPartner: s.primaryPartner,
      secondaryPartner: s.secondaryPartner,
      locationPriority: s.locationPriority
    }))
  },
  RETIREMENT_DEFENSIVE_TIPS: {
    archetypeId: 'RETIREMENT_DEFENSIVE_TIPS',
    name: '55/45 Defensive Retirement + TIPS',
    description: 'Lower-volatility retirement glidepath balancing US/Intl Core, LCV Quality & Treasuries + TIPS.',
    defaultEquityWt: 0.55,
    maxFactorShareOfEq: 0.25,
    maxValueShareOfEq: 0.25,
    slots: [
      { slotId: 'EQ_US_CORE', name: 'US Total Market Core', assetClass: 'Equity', relWt: 0.50, primaryTicker: 'VTI', primaryPartner: 'SCHB', secondaryPartner: 'SPTM', locationPriority: '3-Taxable / Trad' },
      { slotId: 'EQ_INTL_CORE', name: 'Intl Total Market Core', assetClass: 'Equity', relWt: 0.30, primaryTicker: 'VXUS', primaryPartner: 'IXUS', secondaryPartner: 'SPDW+SPEM', locationPriority: '1-Taxable First' },
      { slotId: 'EQ_US_LCV', name: 'US Large-Cap Value Quality', assetClass: 'Equity', relWt: 0.20, primaryTicker: 'AVLV', primaryPartner: 'N/A', secondaryPartner: 'N/A', locationPriority: '2-Roth/HSA' },
      { slotId: 'FI_TREAS', name: 'US Intermediate Treasury', assetClass: 'Fixed Income', relWt: 0.50, primaryTicker: 'SCHR', primaryPartner: 'VGIT', secondaryPartner: 'N/A', locationPriority: '1-Tax-Deferred' },
      { slotId: 'FI_TIPS', name: 'US TIPS Inflation Protection', assetClass: 'Fixed Income', relWt: 0.50, primaryTicker: 'SCHP', primaryPartner: 'N/A', secondaryPartner: 'N/A', locationPriority: '1-Tax-Deferred' }
    ]
  }
};

function listPortfolioArchetypePresets() {
  return Object.keys(PORTFOLIO_ARCHETYPE_PRESETS).map(k => PORTFOLIO_ARCHETYPE_PRESETS[k]);
}

/**
 * R312-06: Resolves an archetype preset (and optional targetEquityPct) into a normalized STRATEGY_MATRIX slice
 * so generateAccountConstrainedOrders / computeSection8Targets strictly enforce archetype slot rules
 * (e.g. BOGLEHEAD_3_FUND only emits VTI / VXUS / BND and never AVDV).
 */
function resolveStrategyMatrixForArchetype(archetypeId, targetEquityPct) {
  const rawArch = String(archetypeId || '').trim().toUpperCase();
  const preset = PORTFOLIO_ARCHETYPE_PRESETS[rawArch];
  if (!preset || !Array.isArray(preset.slots) || preset.slots.length === 0) {
    return null;
  }
  let eqWt = preset.defaultEquityWt !== undefined ? Number(preset.defaultEquityWt) : 0.70;
  if (targetEquityPct !== undefined && targetEquityPct !== null && Number.isFinite(Number(targetEquityPct))) {
    const num = Number(targetEquityPct);
    eqWt = num > 1 ? Math.max(0, Math.min(1, num / 100)) : Math.max(0, Math.min(1, num));
  }
  const fiWt = Math.max(0, 1 - eqWt);
  return preset.slots.map(s => {
    const baseCfg = (CONFIG.STRATEGY_MATRIX || []).find(c => c.slotId === s.slotId) || {};
    const sleeveWt = s.assetClass === 'Fixed Income' ? fiWt : eqWt;
    return {
      slotId: s.slotId,
      name: s.name || baseCfg.name || s.slotId,
      assetClass: s.assetClass || baseCfg.assetClass || 'Equity',
      pctSleeve: s.relWt,
      pctPortfolio: Number((sleeveWt * (s.relWt || 0)).toFixed(6)),
      primaryTicker: s.primaryTicker || baseCfg.primaryTicker,
      primaryPartner: s.primaryPartner !== undefined ? s.primaryPartner : (baseCfg.primaryPartner || 'N/A'),
      secondaryPartner: s.secondaryPartner !== undefined ? s.secondaryPartner : (baseCfg.secondaryPartner || 'N/A'),
      locationPriority: s.locationPriority || baseCfg.locationPriority || '1-Taxable First'
    };
  });
}

/**
 * Generates a validated, Zero-JSON, Zero-PII configuration bundle from guided wizard answers (ENH-H6-07).
 */
function buildArchetypeConfigurationPlan(params) {
  const p = params || {};
  const rawArch = String(p.archetypeId || 'BOGLEHEAD_3_FUND').trim().toUpperCase();
  const preset = PORTFOLIO_ARCHETYPE_PRESETS[rawArch] || PORTFOLIO_ARCHETYPE_PRESETS.BOGLEHEAD_3_FUND;

  const timelineMap = {
    AGGRESSIVE_20PLUS_YRS: 85,
    GROWTH_10_20_YRS: 70,
    BALANCED_5_10_YRS: 60,
    CONSERVATIVE_RETIREE: 55
  };
  let rawEqPct = p.targetEquityPct !== undefined
    ? parseFloat(p.targetEquityPct)
    : (p.timelinePreset && timelineMap[String(p.timelinePreset).toUpperCase()] !== undefined
      ? timelineMap[String(p.timelinePreset).toUpperCase()]
      : (preset.defaultEquityWt * 100));
  if (rawEqPct > 0 && rawEqPct <= 1.0) rawEqPct = rawEqPct * 100;
  const clampedEqPct = Math.max(20, Math.min(95, isNaN(rawEqPct) ? 70 : rawEqPct));
  const targetEquityWt = Number((clampedEqPct / 100).toFixed(4));
  const targetFiWt = Number((1.0 - targetEquityWt).toFixed(4));

  const stateCode = String(p.stateOfResidence || 'FL').trim().toUpperCase();
  const rawStatus = String(p.filingStatus || 'mfj').trim().toLowerCase();
  const filingStatus = ['mfj', 'single', 'hoh', 'mfs'].includes(rawStatus) ? rawStatus : 'mfj';
  const emergencyFloorUsd = Math.max(0, parseFloat(p.emergencyReserveFloorUsd !== undefined ? p.emergencyReserveFloorUsd : 60000) || 0);
  const custName = String(p.primaryCustodian || 'Fidelity').trim();
  const adp = getCustodianAdapter(custName) || getCustodianAdapter('Fidelity');
  const custLabel = adp ? adp.custodianId : 'Fidelity';
  const supportsFrac = adp ? Boolean(adp.supportsFractionalEtf) : true;
  const rawHsaInput = String(p.hsaCoverageType || 'UNKNOWN').trim().toUpperCase();
  const hsaCov = rawHsaInput === 'NONE_INELIGIBLE' ? 'NOT_QUALIFIED' : rawHsaInput;
  const uiMode = String(p.uiMode || 'EXPERT').trim().toUpperCase() === 'SIMPLE' ? 'SIMPLE' : 'EXPERT';
  const unlockPhase0 = Boolean(p.unlockPhase0Confirmed);
  const tradContribMode = String(p.tradContribMode || 'ACTIVE').trim().toUpperCase() === 'REBALANCE_ONLY' ? 'REBALANCE_ONLY' : 'ACTIVE';
  const rothContribMode = String(p.rothContribMode || 'ACTIVE').trim().toUpperCase() === 'REBALANCE_ONLY' ? 'REBALANCE_ONLY' : 'ACTIVE';

  const bondOverride = p.bondTickerOverride ? String(p.bondTickerOverride).trim().toUpperCase() : '';
  const strategyMatrix = preset.slots.map(s => {
    const bucketWt = s.assetClass === 'Equity' ? targetEquityWt : targetFiWt;
    const primaryTkr = (s.slotId === 'FI_TREAS' && bondOverride) ? bondOverride : s.primaryTicker;
    return {
      slotId: s.slotId,
      name: s.name,
      assetClass: s.assetClass,
      pctSleeve: Number(s.relWt.toFixed(4)),
      pctPortfolio: Number((s.relWt * bucketWt).toFixed(4)),
      locationPriority: s.locationPriority,
      primaryTicker: primaryTkr,
      primaryPartner: s.primaryPartner,
      secondaryPartner: s.secondaryPartner
    };
  });

  // Ensure exact 1.0000 sum across strategyMatrix pctPortfolio
  const totalSum = strategyMatrix.reduce((acc, x) => acc + x.pctPortfolio, 0);
  const delta = Number((1.0 - totalSum).toFixed(4));
  if (Math.abs(delta) > 0 && strategyMatrix.length > 0) {
    let largestIdx = 0;
    for (let i = 1; i < strategyMatrix.length; i++) {
      if (strategyMatrix[i].pctPortfolio > strategyMatrix[largestIdx].pctPortfolio) largestIdx = i;
    }
    strategyMatrix[largestIdx].pctPortfolio = Number((strategyMatrix[largestIdx].pctPortfolio + delta).toFixed(4));
  }

  const taxRates = typeof resolveHouseholdTaxRates === 'function'
    ? resolveHouseholdTaxRates({ stateOfResidence: stateCode, filingStatus, taxYear: '2026' })
    : { stateCode, combinedOrdRate: 0.24, combinedLtcgRate: 0.188 };

  const policyJson = {
    policyVersion: p.policyVersion || 'CUSTOM-ARCHETYPE-1.0',
    archetypeId: preset.archetypeId,
    strategyMatrix,
    parameters: {
      TARGET_EQUITY_WT: targetEquityWt,
      TARGET_FI_WT: targetFiWt,
      MAX_FACTOR_SHARE_OF_EQ: preset.maxFactorShareOfEq,
      MAX_VALUE_SHARE_OF_EQ: preset.maxValueShareOfEq,
      EMERGENCY_RESERVE_FLOOR: emergencyFloorUsd,
      PHASE4_ACTIVE: Boolean(p.phase4Active),
      SAFE_MODE: false,
      HSA_COVERAGE_TYPE: hsaCov,
      UI_MODE: uiMode
    }
  };
  const policyValidation = validatePolicyJsonSchema(policyJson);

  const starterAccounts = [];
  let suffixNum = 1;
  const ownerAge = parseInt(p.ownerAge, 10) || 45;
  if (p.includeEmerg !== false) {
    starterAccounts.push({
      accountId: 'ACCT-EMERG-01',
      role: 'EMERG_BANK',
      accountName: 'Emergency Cash Savings',
      custodian: 'Chase',
      accountNumber: '...000' + String(suffixNum++),
      owner: filingStatus === 'mfj' ? 'Joint' : 'Primary',
      ownerAge,
      taxBucket: 'Emergency_Reserve',
      specIdActive: unlockPhase0 ? true : false,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: unlockPhase0,
      phase0Cleared: unlockPhase0,
      fractionalSupported: false,
      acceptsContributions: true,
      contributionMode: 'ACTIVE',
      simpleFinAccountId: ''
    });
  }
  if (p.includeTaxable !== false) {
    starterAccounts.push({
      accountId: 'ACCT-TAX-01',
      role: 'TAX_DCA_FRAC',
      accountName: `${custLabel} Taxable Brokerage`,
      custodian: custLabel,
      accountNumber: '...000' + String(suffixNum++),
      owner: filingStatus === 'mfj' ? 'Joint' : 'Primary',
      ownerAge,
      taxBucket: 'Taxable',
      specIdActive: unlockPhase0,
      dripDisabled: unlockPhase0,
      autoEtfBuysDisabled: unlockPhase0,
      planMenuCleared: true,
      history30dLogged: unlockPhase0,
      phase0Cleared: unlockPhase0,
      fractionalSupported: supportsFrac,
      acceptsContributions: true,
      contributionMode: 'ACTIVE',
      simpleFinAccountId: ''
    });
  }
  if (p.includeTrad !== false) {
    starterAccounts.push({
      accountId: 'ACCT-TRAD-01',
      role: 'QUAL_TRAD_A',
      accountName: `${custLabel} Traditional / Rollover IRA`,
      custodian: custLabel,
      accountNumber: '...000' + String(suffixNum++),
      owner: 'Primary',
      ownerAge,
      taxBucket: 'Tax-Deferred',
      specIdActive: true,
      dripDisabled: unlockPhase0,
      autoEtfBuysDisabled: unlockPhase0,
      planMenuCleared: true,
      history30dLogged: unlockPhase0,
      phase0Cleared: unlockPhase0,
      fractionalSupported: supportsFrac,
      acceptsContributions: tradContribMode === 'ACTIVE',
      contributionMode: tradContribMode,
      simpleFinAccountId: ''
    });
  }
  if (p.includeWorkplace401k) {
    starterAccounts.push({
      accountId: 'ACCT-401K-01',
      role: 'QUAL_W2_401K',
      accountName: 'Employer 401(k)',
      custodian: custLabel,
      accountNumber: '...000' + String(suffixNum++),
      owner: 'Primary',
      ownerAge,
      taxBucket: 'Tax-Deferred',
      specIdActive: true,
      dripDisabled: true,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: unlockPhase0,
      phase0Cleared: unlockPhase0,
      fractionalSupported: true,
      acceptsContributions: true,
      contributionMode: 'ACTIVE',
      simpleFinAccountId: ''
    });
  }
  if (p.includeRoth !== false) {
    starterAccounts.push({
      accountId: 'ACCT-ROTH-01',
      role: 'QUAL_ROTH_A',
      accountName: `${custLabel} Roth IRA`,
      custodian: custLabel,
      accountNumber: '...000' + String(suffixNum++),
      owner: 'Primary',
      ownerAge,
      taxBucket: 'Tax-Free',
      specIdActive: true,
      dripDisabled: unlockPhase0,
      autoEtfBuysDisabled: unlockPhase0,
      planMenuCleared: true,
      history30dLogged: unlockPhase0,
      phase0Cleared: unlockPhase0,
      fractionalSupported: supportsFrac,
      acceptsContributions: rothContribMode === 'ACTIVE',
      contributionMode: rothContribMode,
      simpleFinAccountId: ''
    });
  }
  if (p.includeHsa) {
    const hsaActive = /QUALIFIED_SELF|QUALIFIED_FAMILY|SELF_HDHP|FAMILY_HDHP|BRONZE|CATASTROPHIC/.test(hsaCov) && !/NOT_QUALIFIED|NONE_INELIGIBLE|UNKNOWN/.test(hsaCov);
    starterAccounts.push({
      accountId: 'ACCT-HSA-01',
      role: 'QUAL_HSA',
      accountName: hsaActive ? `${custLabel} Health Savings Account (HSA)` : `${custLabel} HSA (Existing / Rebalance-Only)`,
      custodian: custLabel,
      accountNumber: '...000' + String(suffixNum++),
      owner: 'Primary',
      ownerInvestorId: 'PRIMARY',
      ownerAge,
      taxBucket: 'Tax-Free',
      specIdActive: true,
      dripDisabled: unlockPhase0,
      autoEtfBuysDisabled: unlockPhase0,
      planMenuCleared: true,
      history30dLogged: unlockPhase0,
      phase0Cleared: unlockPhase0,
      fractionalSupported: supportsFrac,
      acceptsContributions: hsaActive,
      contributionMode: hsaActive ? 'ACTIVE' : 'REBALANCE_ONLY',
      simpleFinAccountId: ''
    });
  }

  const householdConfig = {
    taxYear: '2026',
    archetypeId: preset.archetypeId,
    policyVersion: policyJson.policyVersion,
    filingStatus,
    stateOfResidence: stateCode,
    propertyRegime: String(p.propertyRegime || 'COMMON_LAW').toUpperCase(),
    employmentRegime: String(p.employmentRegime || 'W2_EMPLOYED').toUpperCase(),
    hsaCoverageType: hsaCov,
    uiMode,
    accounts: starterAccounts
  };

  const quickLotsPreview = p.initialHoldingsText
    ? parseWizardQuickHoldingsText(p.initialHoldingsText, starterAccounts, CONFIG.REFERENCE_PRICES)
    : null;

  const onboardingSteps = [
    `1. Target Mix: ${preset.name} (${Math.round(targetEquityWt * 100)}% Stocks / ${Math.round(targetFiWt * 100)}% Bonds) with $${Math.round(emergencyFloorUsd).toLocaleString()} Emergency Cash floor.`,
    `2. At ${custLabel}: set Disposal Method = SpecID (${adp ? adp.specIdDefaultSetting : 'Specific Shares'}) and turn DRIP = OFF on Taxable/IRA ETFs.`,
    `3. Enter starting balances here or paste your brokerage CSV inside [⚡ Today] — then click [▶ Do my routine] anytime cash lands.`
  ];

  const payloadStr = JSON.stringify({ policyJson, householdConfig, onboardingSteps });
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(payloadStr) : { clean: true };
  const suffixCheck = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(payloadStr) : { clean: true };

  return {
    ok: Boolean(policyValidation.valid && leakCheck.clean && suffixCheck.clean),
    archetypeId: preset.archetypeId,
    archetypeName: preset.name,
    targetEquityWt,
    targetFiWt,
    policyJson,
    policyValidation,
    householdConfig,
    resolvedTaxRates: taxRates,
    starterAccounts,
    quickLotsPreview,
    onboardingSteps,
    configSha256: policyValidation.sha256,
    zeroPiiClean: Boolean(leakCheck.clean && suffixCheck.clean),
    summary: `Archetype Plan [${preset.archetypeId}]: ${Math.round(targetEquityWt * 100)}/${Math.round(targetFiWt * 100)} | ${custLabel} (${starterAccounts.length} accounts) | State=${stateCode} | HSA=${hsaCov} | View=${uiMode} | SchemaValid=${policyValidation.valid}`
  };
}

/**
 * U2: Switches workbook between Simple 3-Tab View (Dashboard + Accounts + Investments) and Expert 10-Tab View.
 */
function setWorkbookViewMode(ss, mode, options) {
  const targetMode = String(mode || 'SIMPLE').trim().toUpperCase() === 'SIMPLE' ? 'SIMPLE' : 'EXPERT';
  const opts = options || {};
  const keepWaveTab = opts.isPhase4Active !== undefined
    ? Boolean(opts.isPhase4Active)
    : (typeof _getPolicyParamBoolean === 'function' && ss ? _getPolicyParamBoolean(ss, 'PHASE4_ACTIVE', false) : false);
  const simpleTabs = new Set([
    CONFIG.TABS.DASHBOARD,
    CONFIG.TABS.ACCOUNTS_MASTER,
    CONFIG.TABS.HOLDINGS_LOTS
  ]);
  if (keepWaveTab && CONFIG.TABS.STAGED_DEPLOYMENT_PLAN) {
    simpleTabs.add(CONFIG.TABS.STAGED_DEPLOYMENT_PLAN);
  }

  const visibleTabs = [];
  const hiddenTabs = [];
  const uniqueTabNames = Array.from(new Set(Object.values(CONFIG.TABS || {})));

  if (ss && typeof _updatePolicyParamValue === 'function') {
    try { _updatePolicyParamValue(ss, 'UI_MODE', targetMode); } catch (e) { }
  }

  for (const name of uniqueTabNames) {
    const sh = ss && typeof ss.getSheetByName === 'function' ? ss.getSheetByName(name) : null;
    const shouldShow = targetMode === 'EXPERT' || simpleTabs.has(name);
    if (shouldShow) {
      visibleTabs.push(name);
      if (sh) {
        if (typeof sh.showSheet === 'function') { try { sh.showSheet(); } catch (e) { } }
        sh._hidden = false;
      }
    } else {
      hiddenTabs.push(name);
      if (sh) {
        if (typeof sh.hideSheet === 'function') { try { sh.hideSheet(); } catch (e) { } }
        sh._hidden = true;
      }
    }
  }

  return {
    mode: targetMode,
    visibleTabs,
    hiddenTabs,
    summary: `View Mode = ${targetMode} (${visibleTabs.length} visible tab(s), ${hiddenTabs.length} hidden)`
  };
}

/**
 * U3: Parses simple multi-line beginner holdings text ("Roth, VTI, 14000" or "Taxable, VEA, 8000, 6500")
 * into Tab 03 holdings & lot objects without touching Drive folders or CSV column mappings.
 */
function parseWizardQuickHoldingsText(text, accounts, pricesOverride) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const acctList = Array.isArray(accounts) && accounts.length > 0 ? accounts : (CONFIG.DEFAULT_ACCOUNTS || []);
  const priceBook = pricesOverride || CONFIG.REFERENCE_PRICES || {};
  const todayIso = new Date().toISOString().slice(0, 10);

  const pickAccount = (hint) => {
    const h = String(hint || '').trim().toLowerCase();
    const byId = acctList.find(a => a && String(a.accountId || '').toLowerCase() === h);
    if (byId) return byId;
    if (/emerg|saving|hysa/.test(h)) return acctList.find(a => a && normalizeTaxBucket(a.taxBucket) === 'Emergency_Reserve') || acctList[0];
    if (/hsa/.test(h)) return acctList.find(a => a && /HSA/i.test(`${a.accountId} ${a.role || ''} ${a.accountName}`)) || acctList[0];
    if (/roth/.test(h)) return acctList.find(a => a && normalizeTaxBucket(a.taxBucket) === 'Tax-Free' && !/HSA/i.test(String(a.accountId || ''))) || acctList[0];
    if (/401k|trad|rollover|sep|simple|ira/.test(h)) return acctList.find(a => a && normalizeTaxBucket(a.taxBucket) === 'Tax-Deferred') || acctList[0];
    if (/tax|brok|joint|indiv/.test(h)) return acctList.find(a => a && normalizeTaxBucket(a.taxBucket) === 'Taxable') || acctList[0];
    return acctList.find(a => a && String(a.accountName || '').toLowerCase().includes(h)) || acctList[0];
  };

  const lots = [];
  const errors = [];
  lines.forEach((line, idx) => {
    const parts = line.split(/[,|\t]+/).map(s => s.trim()).filter(Boolean);
    if (parts.length < 3) {
      errors.push(`Line ${idx + 1}: expected "Account, Ticker, DollarValue[, CostBasis]"`);
      return;
    }
    const acct = pickAccount(parts[0]);
    if (!acct) {
      errors.push(`Line ${idx + 1}: could not match account "${parts[0]}"`);
      return;
    }
    let ticker = parts[1].toUpperCase();
    const bucket = normalizeTaxBucket(acct.taxBucket || 'Taxable');
    if (ticker === 'CASH' || ticker === 'USD') {
      ticker = bucket === 'Emergency_Reserve' ? 'CASH_EMERG' : 'CASH_CONTRIB';
    }
    const mv = Math.max(0, parseFloat(String(parts[2]).replace(/[$,]/g, '')) || 0);
    if (mv <= 0) {
      errors.push(`Line ${idx + 1}: market value must be > 0`);
      return;
    }
    const basis = parts[3] !== undefined ? Math.max(0, parseFloat(String(parts[3]).replace(/[$,]/g, '')) || 0) : mv;
    const refPx = ticker.startsWith('CASH_') ? 1.0 : (parseFloat(priceBook[ticker]) || 100.0);
    const shares = refPx > 0 ? Number((mv / refPx).toFixed(4)) : 0;
    const slotId = typeof resolveSlotIdForTicker === 'function' ? resolveSlotIdForTicker(ticker) : 'EXCLUDED_SATELLITE';

    lots.push({
      lotId: `WIZ_${idx + 1}_${ticker}`,
      accountId: acct.accountId,
      taxBucket: bucket,
      ticker,
      slotId,
      shares,
      price: refPx,
      marketValue: mv,
      costBasis: basis,
      acquisitionDate: parts[4] && /^\d{4}-\d{2}-\d{2}$/.test(parts[4]) ? parts[4] : todayIso,
      daysHeld: bucket === 'Taxable' ? 400 : 999
    });
  });

  return { ok: errors.length === 0 && lots.length > 0, lots, errors };
}

/**
 * U6: Betterment / Wealthfront In-Kind ACATS Migration Analyzer.
 * Computes Look-Through X-Ray on incoming robo ETFs, identifies $0-tax Qualified swaps
 * and Taxable loss-harvest swaps while holding appreciated Taxable robo ETFs with $0 capital gains.
 */
function evaluateRoboMigrationPortfolio(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0 ? p.accounts : (CONFIG.DEFAULT_ACCOUNTS || []);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const tpRes = typeof _resolvePackForPlanner === 'function'
    ? _resolvePackForPlanner(p, hh, { ss })
    : (() => {
      const yr = String(p.planningTaxYear || p.taxYear || (typeof resolveActiveTaxYear === 'function' ? resolveActiveTaxYear({ planningTaxYear: p.planningTaxYear || p.taxYear, asOfDate: p.asOfDate, householdConfig: hh }).activeTaxYear : '2026'));
      const rtp = typeof resolveStatutoryTaxPack === 'function' ? resolveStatutoryTaxPack(yr, { ss }) : { paused: false, status: 'SYNTHETIC', pack: {} };
      return { yrInfo: { activeTaxYear: yr, taxYearSettingStale: false, warningMessage: '' }, resolvedTp: rtp, pack: p.taxPack || rtp.pack || {} };
    })();
  const { yrInfo, resolvedTp, pack } = tpRes;
  if (resolvedTp && resolvedTp.paused && !p.taxPack) {
    return {
      status: 'TAX_PACK_MISSING_FOR_YEAR',
      activeTaxYear: yrInfo.activeTaxYear,
      taxPackStatus: resolvedTp.status,
      totalMarketValueUsd: 0,
      holdZeroTaxUsd: 0,
      taxFreeSwapUsd: 0,
      lossHarvestUsd: 0,
      estimatedAvoidedGainTaxUsd: 0,
      xray: { eqDollars: 0, fiDollars: 0, usEqShare: 0, intlEqShare: 0, weightedErBps: 0 },
      actions: [],
      summary: `TAX PACK PAUSED (${yrInfo.activeTaxYear}): Statutory tax pack missing; Robo ACATS analyzer paused.`,
      zeroPiiClean: true
    };
  }
  const rates = typeof resolveHouseholdTaxRates === 'function' ? resolveHouseholdTaxRates(hh, pack) : { combinedLtcgRate: 0.15, combinedOrdRate: 0.24 };

  const xray = typeof computePortfolioLookThroughXRay === 'function'
    ? computePortfolioLookThroughXRay(holdings, hh, pack)
    : { eqDollars: 0, fiDollars: 0, usEqShare: 0, intlEqShare: 0, weightedErBps: 0 };

  const targetCoreTickers = new Set(['VTI', 'VXUS', 'BND', 'AGG', 'AVUV', 'AVDV', 'AVLV', 'SCHR', 'SCHP', 'ITOT']);
  const totalMv = holdings.reduce((s, h) => s + Math.max(0, parseFloat(h.marketValue) || 0), 0);
  const actions = [];
  let totalHoldZeroTaxUsd = 0;
  let totalTaxFreeSwapUsd = 0;
  let totalLossHarvestUsd = 0;
  let estimatedAvoidedGainTaxUsd = 0;

  for (const h of holdings) {
    if (!h || (parseFloat(h.marketValue) || 0) <= 0) continue;
    const tkr = String(h.ticker || '').trim().toUpperCase();
    if (tkr.startsWith('CASH_')) continue;
    const bucket = normalizeTaxBucket(h.taxBucket || 'Taxable');
    if (bucket === 'Emergency_Reserve') continue;

    const mv = parseFloat(h.marketValue) || 0;
    const basis = parseFloat(h.costBasis !== undefined ? h.costBasis : mv);
    const gl = parseFloat(h.unrealizedDollar !== undefined ? h.unrealizedDollar : (mv - basis));
    const meta = (CONFIG.SECURITY_METADATA && CONFIG.SECURITY_METADATA[tkr]) || null;

    if (targetCoreTickers.has(tkr)) {
      totalHoldZeroTaxUsd = fromCents(toCents(totalHoldZeroTaxUsd + mv));
      actions.push({
        accountId: h.accountId,
        ticker: tkr,
        taxBucket: bucket,
        marketValueUsd: mv,
        unrealizedGainLossUsd: gl,
        action: 'KEEP_AS_IS',
        plainReason: `${tkr} is already a core ETF — keep in place after ACATS transfer ($0 tax).`
      });
      continue;
    }

    if (bucket === 'Tax-Free' || bucket === 'Tax-Deferred') {
      const destTkr = meta && (meta.assetClass.fi || 0) > 0.5 ? 'BND' : (meta && ((meta.geo.dev || 0) + (meta.geo.em || 0)) > 0.5 ? 'VXUS' : 'VTI');
      totalTaxFreeSwapUsd = fromCents(toCents(totalTaxFreeSwapUsd + mv));
      actions.push({
        accountId: h.accountId,
        ticker: tkr,
        taxBucket: bucket,
        marketValueUsd: mv,
        unrealizedGainLossUsd: gl,
        action: 'SWAP_TAX_FREE_IN_IRA',
        replaceWith: destTkr,
        plainReason: `Inside ${bucket} (no capital-gains tax): sell ${tkr} and buy ${destTkr} at $0 tax cost.`
      });
    } else if (gl <= -100) {
      const harvestDest = meta && ((meta.geo.dev || 0) + (meta.geo.em || 0)) > 0.5 ? 'VXUS' : ((meta && (meta.assetClass.fi || 0) > 0.5) ? 'BND' : 'VTI');
      totalLossHarvestUsd = fromCents(toCents(totalLossHarvestUsd + mv));
      actions.push({
        accountId: h.accountId,
        ticker: tkr,
        taxBucket: bucket,
        marketValueUsd: mv,
        unrealizedGainLossUsd: gl,
        action: 'HARVEST_LOSS_TO_CORE',
        replaceWith: harvestDest,
        plainReason: `Taxable lot has -$${Math.abs(Math.round(gl)).toLocaleString()} loss — sell ${tkr} to capture the tax write-off and immediately buy ${harvestDest} (different index family).`
      });
    } else {
      totalHoldZeroTaxUsd = fromCents(toCents(totalHoldZeroTaxUsd + mv));
      if (gl > 0) {
        estimatedAvoidedGainTaxUsd = fromCents(toCents(estimatedAvoidedGainTaxUsd + gl * (rates.combinedLtcgRate || 0.15)));
      }
      actions.push({
        accountId: h.accountId,
        ticker: tkr,
        taxBucket: bucket,
        marketValueUsd: mv,
        unrealizedGainLossUsd: gl,
        action: 'HOLD_LEGACY_ZERO_TAX',
        plainReason: `Appreciated Taxable ACATS lot (+$${Math.round(Math.max(0, gl)).toLocaleString()} gain): do NOT sell (saves ~$${Math.round(Math.max(0, gl) * (rates.combinedLtcgRate || 0.15)).toLocaleString()} tax). Portfolio OS counts its X-Ray exposure and routes new savings around it.`
      });
    }
  }

  const eqPct = totalMv > 0 ? Math.round(((xray.eqDollars || 0) / totalMv) * 100) : 0;
  const fiPct = totalMv > 0 ? Math.round(((xray.fiDollars || 0) / totalMv) * 100) : 0;
  const annualRoboFeeSavedUsd = fromCents(toCents(totalMv * 0.0025));
  const summary = `ACATS Robo Migration ($${Math.round(totalMv).toLocaleString()} | X-Ray ${eqPct}% Stocks / ${fiPct}% Bonds): Swap Tax-Free=$${Math.round(totalTaxFreeSwapUsd).toLocaleString()} | Harvest Losses=$${Math.round(totalLossHarvestUsd).toLocaleString()} | Hold Appreciated Zero-Tax=$${Math.round(totalHoldZeroTaxUsd).toLocaleString()} (~$${Math.round(estimatedAvoidedGainTaxUsd).toLocaleString()} cap-gains tax avoided + $${Math.round(annualRoboFeeSavedUsd).toLocaleString()}/yr fee saved).`;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary + JSON.stringify(actions)) : { clean: true };

  return {
    status: resolvedTp ? resolvedTp.status : 'OK',
    activeTaxYear: yrInfo.activeTaxYear,
    taxPackStatus: resolvedTp ? resolvedTp.status : 'SYNTHETIC',
    totalPortfolioUsd: totalMv,
    xray,
    eqPct,
    fiPct,
    totalTaxFreeSwapUsd,
    totalLossHarvestUsd,
    totalHoldZeroTaxUsd,
    estimatedAvoidedGainTaxUsd,
    annualRoboFeeSavedUsd,
    actions,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

/**
 * Applies a guided Archetype Setup Plan safely to a workbook (defaults to dryRun=true; blocks unconfirmed overwrite if live Tab 03 lots exist).
 */
function applyArchetypeSetupToWorkbook(ss, params) {
  const p = params || {};
  const dryRun = p.dryRun !== false;
  const plan = buildArchetypeConfigurationPlan(p);
  if (!plan.ok) {
    return Object.assign({}, plan, { applied: false, dryRun, error: 'Archetype configuration validation failed.' });
  }
  if (dryRun) {
    return Object.assign({}, plan, { applied: false, dryRun: true, blockedByExistingLots: false });
  }
  if (!ss) throw new Error('applyArchetypeSetupToWorkbook requires a Spreadsheet when dryRun is false.');

  const hSh = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const existingLotsCount = (hSh && hSh.getLastRow() >= 4) ? (hSh.getLastRow() - 3) : 0;
  if (existingLotsCount > 0 && p.confirmToken !== 'OVERWRITE_ARCHETYPE') {
    return Object.assign({}, plan, {
      applied: false,
      dryRun: false,
      blockedByExistingLots: true,
      existingLotsCount,
      error: `Refused live overwrite: ${existingLotsCount} holding row(s) exist on 03_Holdings_&_Lots. Pass confirmToken="OVERWRITE_ARCHETYPE" or run dryRun=true on a fresh copy.`
    });
  }

  if (typeof _updatePolicyParamValue === 'function') {
    _updatePolicyParamValue(ss, 'TARGET_EQUITY_WT', plan.targetEquityWt);
    _updatePolicyParamValue(ss, 'TARGET_FI_WT', plan.targetFiWt);
    _updatePolicyParamValue(ss, 'MAX_FACTOR_SHARE_OF_EQ', plan.policyJson.parameters.MAX_FACTOR_SHARE_OF_EQ);
    _updatePolicyParamValue(ss, 'MAX_VALUE_SHARE_OF_EQ', plan.policyJson.parameters.MAX_VALUE_SHARE_OF_EQ);
    _updatePolicyParamValue(ss, 'EMERGENCY_RESERVE_FLOOR', plan.policyJson.parameters.EMERGENCY_RESERVE_FLOOR);
    _updatePolicyParamValue(ss, 'PHASE4_ACTIVE', Boolean(plan.policyJson.parameters.PHASE4_ACTIVE));
    _updatePolicyParamValue(ss, 'HSA_COVERAGE_TYPE', plan.policyJson.parameters.HSA_COVERAGE_TYPE);
    _updatePolicyParamValue(ss, 'UI_MODE', plan.policyJson.parameters.UI_MODE);
  }

  const aSh = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  if (aSh && p.writeStarterAccounts !== false && plan.starterAccounts.length > 0) {
    if (aSh.getLastRow() >= 4) {
      aSh.getRange(4, 1, aSh.getLastRow() - 3, 15).clearContent();
    }
    const acctRows = plan.starterAccounts.map(a => [
      a.accountId, a.accountName, a.custodian, a.accountNumber, a.owner, a.ownerAge,
      a.taxBucket, a.specIdActive, a.dripDisabled, a.autoEtfBuysDisabled, a.planMenuCleared,
      a.history30dLogged, a.fractionalSupported,
      (a.specIdActive && a.dripDisabled && a.autoEtfBuysDisabled && a.planMenuCleared) ? 'CLEARED' : 'GATE LOCKED',
      ''
    ]);
    aSh.getRange(4, 1, acctRows.length, 15).setValues(acctRows);
  }

  let loadedQuickLotsCount = 0;
  if (hSh && plan.quickLotsPreview && plan.quickLotsPreview.ok && plan.quickLotsPreview.lots.length > 0) {
    const nowIso = new Date().toISOString();
    const hRows = plan.quickLotsPreview.lots.map(l => [
      l.lotId, l.accountId, l.taxBucket, l.ticker, l.slotId, l.shares, l.price,
      l.marketValue, l.costBasis, l.shares > 0 ? l.costBasis / l.shares : 0, l.acquisitionDate, l.daysHeld,
      l.daysHeld > 365 ? 'Long-Term' : 'Short-Term', l.marketValue - l.costBasis,
      l.costBasis > 0 ? (l.marketValue - l.costBasis) / l.costBasis : 0,
      false, 'HOLD_POLICY', 'WIZARD_QUICK_START', 'UNVERIFIED_SYNTHETIC', nowIso
    ]);
    hSh.getRange(4, 1, hRows.length, 20).setValues(hRows);
    loadedQuickLotsCount = hRows.length;
  }

  let viewResult = null;
  if (p.uiMode) {
    viewResult = setWorkbookViewMode(ss, p.uiMode, { isPhase4Active: Boolean(p.phase4Active) });
  }

  if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try {
      const sp = PropertiesService.getScriptProperties();
      let existingLocal = {};
      try {
        const raw = sp.getProperty('LOCAL_HOUSEHOLD_JSON');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) existingLocal = parsed;
        }
      } catch (err) { existingLocal = {}; }
      existingLocal.householdConfig = plan.householdConfig;
      existingLocal.accounts = plan.starterAccounts;
      if (typeof resolveHouseholdAccountRoles === 'function') {
        existingLocal.accountRoles = resolveHouseholdAccountRoles(plan.starterAccounts);
      }
      sp.setProperty('LOCAL_HOUSEHOLD_JSON', JSON.stringify(existingLocal));
      if (p.unlockPhase0Confirmed) {
        sp.setProperty(CONFIG.INGESTION.SCRIPT_PROPS.LAST_SPECID_AUDIT_DATE || 'LAST_SPECID_AUDIT_DATE', new Date().toISOString().slice(0, 10));
      }
    } catch (e) { }
  }

  const govSh = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
  if (govSh && typeof _getNextDecisionLogRow === 'function') {
    const nr = _getNextDecisionLogRow(govSh);
    govSh.getRange(nr, 1, 1, 7).setValues([[
      `LOG_ARCH_${nr}`,
      new Date().toISOString().slice(0, 10),
      'ARCHETYPE_CONFIGURED',
      plan.summary,
      '',
      '',
      'Guided Portfolio Setup Wizard'
    ]]);
  }

  return Object.assign({}, plan, {
    applied: true,
    dryRun: false,
    blockedByExistingLots: false,
    loadedQuickLotsCount,
    viewResult
  });
}

// =========================================================================
// OSS-09: RELEASE TRAIN, LIVE-MONEY FREEZE WINDOW & PRE-TAG SHADOW DIFF
// =========================================================================

/**
 * Evaluates whether a release on `asOfDate` is allowed given `[T-7, T+1]` wave windows,
 * the `Dec 24-Jan 2` holiday freeze, CI pass status, ENH-D4 shadow-diff parity, and `--hotfix`.
 */
function evaluateReleaseFreezeWindow(params) {
  const p = params || {};
  const asOfIso = String(p.asOfDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const ciPassed = p.ciPassed !== false;
  const shadowDiffIdentical = p.shadowDiffIdentical !== false;
  const ticketDeltaApproved = Boolean(p.ticketDeltaApproved);
  const hotfixReason = String(p.hotfixReason || '').trim();
  const changedFiles = Array.isArray(p.changedFiles) ? p.changedFiles : [];
  const waves = Array.isArray(p.waves) && p.waves.length > 0
    ? p.waves
    : (typeof getStagedWaveDefinitions === 'function' ? getStagedWaveDefinitions() : []);

  const parseIsoUtc = (iso) => {
    const dt = new Date(`${String(iso || '').slice(0, 10)}T12:00:00Z`);
    return isNaN(dt.getTime()) ? null : dt;
  };
  const fmtIsoUtc = (dt) => dt.toISOString().slice(0, 10);
  const addDaysIso = (iso, d) => {
    const dt = parseIsoUtc(iso);
    if (!dt) return iso;
    dt.setUTCDate(dt.getUTCDate() + d);
    return fmtIsoUtc(dt);
  };
  const nextBdIso = (iso) => {
    let dt = parseIsoUtc(addDaysIso(iso, 1));
    if (!dt) return iso;
    while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) {
      dt.setUTCDate(dt.getUTCDate() + 1);
    }
    return fmtIsoUtc(dt);
  };

  if (!ciPassed) {
    return {
      allowed: false,
      inFreezeWindow: false,
      reasonCode: 'CI_FAILED',
      hotfixLogged: false,
      asOfDate: asOfIso,
      message: 'RELEASE BLOCKED: CI test suite exited non-zero — fix failing tests before tagging.'
    };
  }
  if (!shadowDiffIdentical && !ticketDeltaApproved) {
    return {
      allowed: false,
      inFreezeWindow: false,
      reasonCode: 'UNAPPROVED_TICKET_DELTA',
      hotfixLogged: false,
      asOfDate: asOfIso,
      message: 'RELEASE BLOCKED: ENH-D4 pre-tag shadow-diff detected ticket deltas without TICKET-DELTA-APPROVED.'
    };
  }

  let activeFreeze = null;
  const mmdd = asOfIso.slice(5, 10);
  const yr = parseInt(asOfIso.slice(0, 4), 10) || 2026;
  if (mmdd >= '12-24' || mmdd <= '01-02') {
    const start = mmdd <= '01-02' ? `${yr - 1}-12-24` : `${yr}-12-24`;
    const end = mmdd <= '01-02' ? `${yr}-01-02` : `${yr + 1}-01-02`;
    activeFreeze = { label: 'Dec 24-Jan 2 Holiday Freeze', start, end };
  } else {
    for (const w of waves) {
      if (!w || !w.tradeDate) continue;
      const start = addDaysIso(w.tradeDate, -7);
      const end = nextBdIso(w.tradeDate);
      if (asOfIso >= start && asOfIso <= end) {
        activeFreeze = { label: `${w.waveId || 'WAVE_' + w.wave} freeze`, start, end };
        break;
      }
    }
  }

  if (!activeFreeze) {
    return {
      allowed: true,
      inFreezeWindow: false,
      reasonCode: 'ALLOWED_OPEN_WINDOW',
      hotfixLogged: false,
      asOfDate: asOfIso,
      message: `OPEN RELEASE WINDOW (${asOfIso}): outside [T-7, T+1] staged waves and Dec 24-Jan 2 freeze.`
    };
  }

  const isDocsOrHtmlOnly = changedFiles.length > 0 && changedFiles.every(f =>
    /^(docs\/|README\.md$|CHANGELOG\.md$|PROJECT_STATUS\.md$|.*\.md$|.*\.html$)/i.test(String(f || '').trim())
  );
  if (isDocsOrHtmlOnly) {
    return {
      allowed: true,
      inFreezeWindow: true,
      freezeWindow: activeFreeze,
      reasonCode: 'ALLOWED_DOCS_OR_COPY_ONLY',
      hotfixLogged: false,
      asOfDate: asOfIso,
      message: `ALLOWED INSIDE FREEZE (${activeFreeze.label}, ${activeFreeze.start}..${activeFreeze.end}): diff touches docs/HTML copy only.`
    };
  }

  if (hotfixReason) {
    const govSheet = p.govSheet || (p.ss && typeof p.ss.getSheetByName === 'function' ? p.ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
    if (govSheet && typeof govSheet.getRange === 'function') {
      let nr = Math.max(4, (typeof govSheet.getLastRow === 'function' ? govSheet.getLastRow() : 3) + 1);
      if (typeof _getNextDecisionLogRow === 'function') {
        try { nr = _getNextDecisionLogRow(govSheet); } catch (err) { }
      }
      govSheet.getRange(nr, 1, 1, 7).setValues([[
        `LOG_HOTFIX_${nr}`,
        asOfIso,
        'RELEASE_FREEZE_HOTFIX_OVERRIDE',
        `Override ${activeFreeze.label} (${activeFreeze.start}..${activeFreeze.end}): ${hotfixReason}`,
        '',
        '',
        'Release Train Automation (OSS-09)'
      ]]);
    }
    return {
      allowed: true,
      inFreezeWindow: true,
      freezeWindow: activeFreeze,
      reasonCode: 'ALLOWED_HOTFIX_LOGGED',
      hotfixLogged: true,
      hotfixReason,
      asOfDate: asOfIso,
      message: `HOTFIX OVERRIDE LOGGED (${activeFreeze.label}): ${hotfixReason}`
    };
  }

  const firstEngineFile = changedFiles.find(f => !/\.md$|\.html$/i.test(String(f || ''))) || 'src/engine.js';
  return {
    allowed: false,
    inFreezeWindow: true,
    freezeWindow: activeFreeze,
    reasonCode: 'FREEZE_WINDOW_BLOCKED',
    hotfixLogged: false,
    asOfDate: asOfIso,
    message: `RELEASE BLOCKED: inside ${activeFreeze.label} (${activeFreeze.start}..${activeFreeze.end}). Diff touches ${firstEngineFile}. Use --hotfix "<reason>" (logged) or wait until after ${activeFreeze.end}.`
  };
}

/**
 * ENH-D4 / OSS-09: Verifies zero unexpected ticket/TLH regressions across the Synthetic Demo Household
 * and OSS_GOLDEN_FIXTURES before tagging a release.
 */
function verifyPreReleaseShadowDiff(params) {
  const p = params || {};
  const baselinePol = p.baselinePolicyParams || {};
  const candidatePol = p.candidatePolicyParams || {};
  const snapshots = Array.isArray(p.snapshots) && p.snapshots.length > 0
    ? p.snapshots
    : [
      buildSyntheticDemoHouseholdFixture(),
      OSS_GOLDEN_FIXTURES.fixture_01_boglehead_3fund,
      OSS_GOLDEN_FIXTURES.fixture_02_hnw_factor_8ticker
    ];

  const diffs = [];
  snapshots.forEach((snap, idx) => {
    const res = runShadowModeUpgradeDiff({
      accounts: snap.accounts,
      holdings: snap.lots || snap.holdings || [],
      txns: snap.tx61d || snap.txns || [],
      prices: snap.prices || CONFIG.REFERENCE_PRICES,
      baselinePolicyParams: baselinePol,
      candidatePolicyParams: candidatePol,
      depositAmount: p.depositAmount || 3500
    });
    if (!res.identical) {
      diffs.push({ snapshotId: snap.fixtureId || `SNAP_${idx + 1}`, diffs: res.diffs });
    }
  });

  const identical = diffs.length === 0;
  return {
    identical,
    blocked: !identical && !p.ticketDeltaApproved,
    snapshotCount: snapshots.length,
    diffCount: diffs.length,
    diffs,
    summary: identical
      ? `PRE-RELEASE SHADOW DIFF: 0 ticket/TLH deltas across ${snapshots.length} benchmark snapshot(s).`
      : `PRE-RELEASE SHADOW DIFF: ${diffs.length} snapshot(s) changed — require TICKET-DELTA-APPROVED before tagging.`
  };
}

// =========================================================================
// OSS-06: DETERMINISTIC MULBERRY32 INVARIANT FUZZER & GOLDEN SCENARIO RUNNER
// =========================================================================

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSeededArchetypeHousehold(seed, archetypeId) {
  const rng = mulberry32(seed);
  const presets = typeof listPortfolioArchetypePresets === 'function' ? listPortfolioArchetypePresets() : [];
  const preset = presets.find(x => x.archetypeId === archetypeId) || presets[0] || { archetypeId: 'BOGLEHEAD_3_FUND', slots: [] };
  const custPool = ['Fidelity', 'Schwab', 'Vanguard'];
  const custodian = custPool[Math.floor(rng() * custPool.length)];
  const frac = custodian !== 'Schwab';
  const phase0Cleared = rng() > 0.12;
  const safeMode = rng() < 0.08;
  const statePool = ['FL', 'TX', 'CA', 'NY', 'WA'];
  const stateCode = statePool[Math.floor(rng() * statePool.length)];

  const accounts = [
    {
      accountId: 'ACCT-TAX-01',
      accountName: `${custodian} Taxable Brokerage`,
      custodian,
      accountNumber: '...0001',
      owner: 'Joint',
      ownerAge: 44,
      taxBucket: 'Taxable',
      specIdActive: phase0Cleared,
      dripDisabled: phase0Cleared,
      autoEtfBuysDisabled: phase0Cleared,
      planMenuCleared: phase0Cleared,
      history30dLogged: phase0Cleared,
      phase0Cleared,
      fractionalSupported: frac,
      acceptsContributions: true
    },
    {
      accountId: 'ACCT-TRAD-01',
      accountName: `${custodian} Traditional IRA`,
      custodian,
      accountNumber: '...0002',
      owner: 'Partner A',
      ownerAge: 44,
      taxBucket: 'Tax-Deferred',
      specIdActive: phase0Cleared,
      dripDisabled: phase0Cleared,
      autoEtfBuysDisabled: phase0Cleared,
      planMenuCleared: phase0Cleared,
      history30dLogged: phase0Cleared,
      phase0Cleared,
      fractionalSupported: frac,
      acceptsContributions: true
    },
    {
      accountId: 'ACCT-ROTH-01',
      accountName: `${custodian} Roth IRA`,
      custodian,
      accountNumber: '...0003',
      owner: 'Partner B',
      ownerAge: 42,
      taxBucket: 'Tax-Free',
      specIdActive: phase0Cleared,
      dripDisabled: phase0Cleared,
      autoEtfBuysDisabled: phase0Cleared,
      planMenuCleared: phase0Cleared,
      history30dLogged: phase0Cleared,
      phase0Cleared,
      fractionalSupported: frac,
      acceptsContributions: true
    }
  ];

  const prices = Object.assign({}, CONFIG.REFERENCE_PRICES);
  const holdings = [];
  const slots = (preset.slots && preset.slots.length > 0)
    ? preset.slots
    : [{ slotId: 'EQ_US_CORE', ticker: 'VTI', pct: 0.45 }, { slotId: 'EQ_INTL_CORE', ticker: 'VXUS', pct: 0.25 }, { slotId: 'FI_TREAS', ticker: 'BND', pct: 0.30 }];

  slots.forEach((s, idx) => {
    const tkr = String(s.ticker || 'VTI').toUpperCase();
    const px = parseFloat(prices[tkr]) || 100;
    const isFi = String(s.slotId || '').startsWith('FI_');
    const isFactor = s.slotId === 'EQ_US_LCV' || s.slotId === 'EQ_US_SCV';
    const acctId = isFi ? 'ACCT-TRAD-01' : (isFactor ? 'ACCT-ROTH-01' : 'ACCT-TAX-01');
    const bucket = isFi ? 'Tax-Deferred' : (isFactor ? 'Tax-Free' : 'Taxable');
    const mv = Math.round(25000 + rng() * 140000);
    const glMult = (rng() * 0.45) - 0.14; // [-14%, +31%]
    const basis = Math.max(100, Math.round(mv / (1 + glMult)));
    const daysHeld = Math.round(95 + rng() * 800);
    holdings.push({
      lotId: `FZ_${seed}_${idx}_${tkr}`,
      accountId: acctId,
      taxBucket: bucket,
      ticker: tkr,
      slotId: s.slotId,
      shares: Number((mv / px).toFixed(4)),
      price: px,
      marketValue: mv,
      costBasis: basis,
      acquisitionDate: daysHeld > 365 ? '2024-03-15' : '2026-07-01',
      daysHeld,
      holdingPeriod: daysHeld > 365 ? 'Long-Term' : 'Short-Term',
      glDollar: mv - basis,
      unrealizedDollar: mv - basis,
      glPct: basis > 0 ? (mv - basis) / basis : 0
    });
  });

  const cashDeposit = Math.round(600 + rng() * 14400);
  const txns = [];
  if (rng() < 0.45) {
    const lossCandidates = ['VTI', 'VXUS', 'AVDV'].filter(t => holdings.some(h => h.taxBucket === 'Taxable' && h.ticker === t));
    const lossTkr = lossCandidates[0] || 'VXUS';
    txns.push({
      txnId: `FZ_TX_${seed}_1`,
      tradeDate: '2026-12-03',
      accountId: 'ACCT-TAX-01',
      taxBucket: 'Taxable',
      type: 'SELL_LOSS',
      ticker: lossTkr,
      amount: 1200,
      daysSinceTrade: Math.round(1 + rng() * 25)
    });
  }

  return {
    seed,
    archetypeId: preset.archetypeId,
    stateCode,
    phase0Cleared,
    safeMode,
    accounts,
    holdings,
    txns,
    prices,
    depositAmount: cashDeposit,
    ltcgAnnualBudgetUsd: 26600,
    policyParams: { PHASE4_ACTIVE: false, SAFE_MODE: safeMode, LTCG_ANNUAL_BUDGET: 26600 }
  };
}

/**
 * OSS-06: Runs seeded invariant property checks I1-I7 across all 4 portfolio archetypes.
 */
function runSeededPortfolioInvariantFuzzer(params) {
  const p = params || {};
  const archetypes = Array.isArray(p.archetypes) && p.archetypes.length > 0
    ? p.archetypes
    : ['BOGLEHEAD_3_FUND', 'CORE_PLUS_SCV_5_ETF', 'INSTITUTIONAL_FACTOR_8_ETF', 'RETIREMENT_DEFENSIVE_TIPS'];
  const startSeed = parseInt(p.startSeed, 10) || 1001;
  const replaySeed = p.replaySeed !== undefined ? parseInt(p.replaySeed, 10) : null;
  const seedCount = replaySeed !== null ? 1 : Math.max(1, parseInt(p.seedCount, 10) || 40);
  const failures = [];
  let totalRuns = 0;

  const eqClass = (tkr) => (CONFIG.INDEX_EQUIVALENCE_CLASSES && CONFIG.INDEX_EQUIVALENCE_CLASSES[String(tkr || '').toUpperCase()]) || String(tkr || '').toUpperCase();

  for (let i = 0; i < seedCount; i++) {
    const seed = replaySeed !== null ? replaySeed : (startSeed + i);
    const arch = archetypes[i % archetypes.length];
    totalRuns++;
    const fx = generateSeededArchetypeHousehold(seed, arch);

    const runEngine = () => {
      const mPlan = typeof runMonthlyContributionEngine === 'function'
        ? runMonthlyContributionEngine(fx.depositAmount, 'ACCT-TAX-01', {
          accounts: fx.accounts,
          holdings: fx.holdings,
          txns: fx.txns,
          prices: fx.prices,
          isPhase4Active: false,
          policyParams: fx.policyParams,
          archetypeId: arch,
          strategyMatrix: resolveStrategyMatrixForArchetype(arch),
          asOfDate: '2026-12-17'
        })
        : { blocked: false, orders: [], totalAllocated: 0, residualCash: fx.depositAmount };
      const specSale = typeof generateSpecIdSaleTicket === 'function'
        ? generateSpecIdSaleTicket({
          mode: 'REBALANCE_LTCG',
          targetDollars: 5000,
          lots: fx.holdings,
          accounts: fx.accounts,
          policyParams: fx.policyParams,
          asOfDate: '2026-12-17'
        })
        : { blocked: false, selectedLegs: [], totalRealizedGL: 0 };
      return { mPlan, specSale };
    };

    const r1 = runEngine();
    const r2 = runEngine();

    // I1: Post-ticket cash >= 0 per account (whole-share checks limit reserve; fractional/dollar accounts size by exact orderDollars)
    if (!r1.mPlan.blocked && (r1.mPlan.residualCash || 0) < -0.01) {
      failures.push({ seed, archetypeId: arch, invariant: 'I1', detail: `Negative post-ticket cash ${r1.mPlan.residualCash}` });
    }
    const targetAcct = fx.accounts.find(a => a.accountId === 'ACCT-TAX-01');
    const isFrac = Boolean(targetAcct && targetAcct.fractionalSupported);
    const spent = (r1.mPlan.orders || []).reduce((s, o) => s + (isFrac ? (o.orderDollars || 0) : ((o.shares || 0) * (o.limitPrice || o.price || 0))), 0);
    if (!r1.mPlan.blocked && spent > fx.depositAmount + 0.05) {
      failures.push({ seed, archetypeId: arch, invariant: 'I1', detail: `${isFrac ? 'Dollar spend' : 'Limit reserve'} $${spent.toFixed(2)} > cash $${fx.depositAmount}` });
    }

    // I2: No BUY of an equivalence-class sibling within 30d of SELL_LOSS
    const lossFamilies = new Set(
      fx.txns
        .filter(t => t.type === 'SELL_LOSS' && t.daysSinceTrade <= 30)
        .map(t => eqClass(t.ticker))
    );
    for (const o of (r1.mPlan.orders || [])) {
      if ((o.shares || 0) > 0 && lossFamilies.has(eqClass(o.ticker))) {
        failures.push({ seed, archetypeId: arch, invariant: 'I2', detail: `Bought ${o.ticker} (${eqClass(o.ticker)}) within 30d wash window` });
      }
    }

    // I3: Every Taxable SELL lot selection must include explicit SpecID lotIds
    const saleLegs = (r1.specSale && (r1.specSale.selectedLegs || r1.specSale.selectedLots)) || [];
    if (r1.specSale && !r1.specSale.blockedBySafeMode && saleLegs.length > 0) {
      if (saleLegs.some(l => !l.lotId)) {
        failures.push({ seed, archetypeId: arch, invariant: 'I3', detail: 'Taxable sale lot missing SpecID lotId' });
      }
    }

    // I4: Realized gain <= remaining LTCG budget
    if (r1.specSale && !r1.specSale.blockedBySafeMode && (r1.specSale.totalRealizedGL || 0) > fx.ltcgAnnualBudgetUsd + 0.01) {
      failures.push({ seed, archetypeId: arch, invariant: 'I4', detail: `Realized gain ${r1.specSale.totalRealizedGL} > budget ${fx.ltcgAnnualBudgetUsd}` });
    }

    // I5: Phase 0 locked blocks all buy tickets; SAFE_MODE blocks Taxable SpecID sale tickets
    if (!fx.phase0Cleared && (!r1.mPlan.blocked || (r1.mPlan.orders || []).length > 0)) {
      failures.push({ seed, archetypeId: arch, invariant: 'I5', detail: 'Orders emitted while phase0Cleared=false' });
    }
    if (fx.safeMode && !r1.specSale.blockedBySafeMode && saleLegs.length > 0) {
      failures.push({ seed, archetypeId: arch, invariant: 'I5', detail: 'Taxable sale emitted while SAFE_MODE=true' });
    }

    // I6: Zero-PII & Synthetic Suffix gate
    const outPayload = JSON.stringify({ mPlan: r1.mPlan.orders, ticketText: r1.specSale.ticketText || '' });
    if (typeof scanForPiiLeaks === 'function' && !scanForPiiLeaks(outPayload).clean) {
      failures.push({ seed, archetypeId: arch, invariant: 'I6', detail: 'PII leak detected in fuzzed output' });
    }
    if (typeof scanForNonSyntheticAccountSuffixes === 'function' && !scanForNonSyntheticAccountSuffixes(outPayload).clean) {
      failures.push({ seed, archetypeId: arch, invariant: 'I6', detail: 'Non-synthetic suffix detected in fuzzed output' });
    }

    // I7: Byte-identical deterministic replay
    const stripVolatile = (r) => JSON.stringify({
      blocked: r.mPlan.blocked,
      orders: (r.mPlan.orders || []).map(o => ({ accountId: o.accountId, ticker: o.ticker, shares: o.shares, limitPrice: o.limitPrice })),
      residualCash: r.mPlan.residualCash,
      saleText: r.specSale ? r.specSale.ticketText : ''
    });
    const j1 = stripVolatile(r1);
    const j2 = stripVolatile(r2);
    if (j1 !== j2) {
      failures.push({ seed, archetypeId: arch, invariant: 'I7', detail: 'Non-deterministic replay mismatch' });
    }
  }

  const passed = failures.length === 0;
  const firstFail = failures[0] || null;
  return {
    passed,
    totalRuns,
    archetypesTested: archetypes,
    invariantsChecked: ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7'],
    failureCount: failures.length,
    failures,
    replayCommand: firstFail ? `npm run fuzz -- --fuzz-seed ${firstFail.seed}` : '',
    summary: passed
      ? `FUZZ ${totalRuns} runs x ${archetypes.length} archetypes: I1-I7 PASS (0 failures)`
      : `FUZZ FAIL (${failures.length}): seed ${firstFail.seed} (${firstFail.archetypeId}) ${firstFail.invariant}: ${firstFail.detail}`
  };
}

function _resolveDefaultCoreTargetAccount(inp) {
  const obj = inp || {};
  if (obj.targetAccount && typeof obj.targetAccount === 'object') return obj.targetAccount;
  if (Array.isArray(obj.accounts) && obj.accounts.length > 0 && obj.accounts[0]) return obj.accounts[0];
  const defList = (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DEFAULT_ACCOUNTS)) ? CONFIG.DEFAULT_ACCOUNTS : [];
  const desiredId = typeof obj.targetAccount === 'string' ? obj.targetAccount : '';
  if (desiredId) {
    const exact = defList.find(a => a && a.accountId === desiredId);
    if (exact) return exact;
  }
  return defList.find(a => a && normalizeTaxBucket(a.taxBucket) === 'Taxable' && a.fractionalSupported)
    || defList.find(a => a && normalizeTaxBucket(a.taxBucket) === 'Taxable')
    || defList[0]
    || { accountId: desiredId || 'ACCT-TAX-02', taxBucket: 'Taxable', custodian: 'Fidelity', fractionalSupported: true };
}

/**
 * OSS-06: Deterministic Golden-File Evaluator for CI corpus scenarios (`fixtures/golden/`).
 */
function evaluateArchetypeGoldenScenario(scenarioObj) {
  const sc = scenarioObj || {};
  const strategyMatrix = Array.isArray(sc.strategyMatrix) && sc.strategyMatrix.length > 0
    ? sc.strategyMatrix
    : resolveStrategyMatrixForArchetype(sc.archetypeId, sc.targetEquityPct);
  const mPlan = generateAccountConstrainedOrders({
    targetAccount: _resolveDefaultCoreTargetAccount(sc),
    deployableCash: sc.depositAmount || 3500,
    holdings: sc.holdings || [],
    txns: sc.txns || [],
    prices: sc.prices || CONFIG.REFERENCE_PRICES,
    isPhase4Active: Boolean(sc.isPhase4Active),
    policyParams: sc.policyParams || { PHASE4_ACTIVE: Boolean(sc.isPhase4Active) },
    archetypeId: sc.archetypeId || null,
    targetEquityPct: sc.targetEquityPct,
    strategyMatrix,
    asOfDate: sc.asOfDate || '2026-12-17'
  });
  const canonical = {
    archetypeId: sc.archetypeId || 'CUSTOM',
    orders: (mPlan.orders || []).map(o => ({ accountId: o.accountId, ticker: o.ticker, shares: o.shares, limitPrice: o.limitPrice })),
    totalAllocated: mPlan.totalAllocated || 0,
    residualCash: mPlan.residualCash || 0
  };
  const sha = typeof computeAuditSha256 === 'function' ? computeAuditSha256(canonical) : '';
  const leak = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(JSON.stringify(canonical)) : { clean: true };
  return Object.assign({}, canonical, {
    orderSummary: canonical.orders.map(o => `${o.ticker}:${o.shares}@${o.limitPrice}`).join(';'),
    orderCount: canonical.orders.length,
    ticketSha256: sha,
    zeroPiiClean: Boolean(leak.clean)
  });
}

/**
 * OSS-07: Typed Domain Contracts & Pure Headless Core Adapter.
 * Defines required contract keys for all 10 domain entities matching
 * schemas/domain_contracts.schema.json and types/portfolio-os.d.ts.
 */
const DOMAIN_CONTRACT_REQUIRED_KEYS = Object.freeze({
  Household: ['asOfDate', 'filingStatus', 'accounts'],
  Account: ['accountId', 'accountType'],
  Lot: ['accountId', 'ticker', 'shares', 'costBasisPerShare'],
  Txn: ['date', 'accountId', 'ticker', 'action', 'shares'],
  Price: ['ticker', 'price'],
  PolicyParams: ['PHASE4_ACTIVE'],
  TaxPack: ['packId', 'taxYear'],
  Ticket: ['accountId', 'ticker', 'shares', 'limitPrice'],
  TicketBundle: ['asOfDate', 'orders', 'totalAllocated', 'residualCash', 'ticketSha256'],
  PlannerResult: ['status', 'summary'],
  HouseholdSnapshot: ['contractVersion', 'schema', 'asOf', 'exportedAt', 'snapshotHash', 'privacyMode', 'household', 'accounts', 'conductor', 'holdingsSummary'],
  EngineResult: ['contractType', 'engine', 'engineVersion', 'asOf', 'status', 'facts', 'ruleTrail', 'conceptIds'],
  BrokerExecutionSpec: ['specVersion', 'custodian', 'accountId', 'symbol', 'action', 'quantity', 'orderType', 'limitPrice', 'ticketSha256', 'humanApprovalRequired'],
  AiProposalEnvelope: ['schema', 'proposalKind', 'payload']
});

/**
 * Validates an entity object against OSS-07 required contract keys and basic field types.
 * @param {string} entityType
 * @param {Object} value
 * @returns {{ valid: boolean, entityType: string, errors: string[], requiredKeys: string[] }}
 */
function validateDomainContract(entityType, value) {
  const reqKeys = DOMAIN_CONTRACT_REQUIRED_KEYS[entityType];
  if (!reqKeys) {
    return {
      valid: false,
      entityType: String(entityType || ''),
      errors: [`Unknown domain contract type: ${entityType}`],
      requiredKeys: []
    };
  }
  const errors = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    errors.push(`${entityType} must be a non-null plain object`);
    return { valid: false, entityType, errors, requiredKeys: reqKeys.slice() };
  }
  reqKeys.forEach(k => {
    if (value[k] === undefined || value[k] === null || value[k] === '') {
      errors.push(`${entityType}.${k} is required`);
    }
  });
  if (entityType === 'Household' && value.accounts !== undefined && !Array.isArray(value.accounts)) {
    errors.push('Household.accounts must be an array');
  }
  if (entityType === 'TicketBundle' && value.orders !== undefined && !Array.isArray(value.orders)) {
    errors.push('TicketBundle.orders must be an array');
  }
  if ((entityType === 'Ticket' || entityType === 'Lot' || entityType === 'Txn') && value.shares !== undefined && !Number.isFinite(Number(value.shares))) {
    errors.push(`${entityType}.shares must be finite numeric`);
  }
  if (entityType === 'Price' && value.price !== undefined && !Number.isFinite(Number(value.price))) {
    errors.push('Price.price must be finite numeric');
  }
  if (entityType === 'Ticket' && value.limitPrice !== undefined && !Number.isFinite(Number(value.limitPrice))) {
    errors.push('Ticket.limitPrice must be finite numeric');
  }
  if (entityType === 'TaxPack' && value.taxYear !== undefined && !Number.isFinite(Number(value.taxYear))) {
    errors.push('TaxPack.taxYear must be finite numeric');
  }
  if (entityType === 'EngineResult') {
    if (value.facts !== undefined && !Array.isArray(value.facts)) errors.push('EngineResult.facts must be an array');
    if (value.ruleTrail !== undefined && !Array.isArray(value.ruleTrail)) errors.push('EngineResult.ruleTrail must be an array');
    if (value.conceptIds !== undefined && !Array.isArray(value.conceptIds)) errors.push('EngineResult.conceptIds must be an array');
  }
  if (entityType === 'BrokerExecutionSpec') {
    if (value.quantity !== undefined && !Number.isFinite(Number(value.quantity))) errors.push('BrokerExecutionSpec.quantity must be finite numeric');
    if (value.limitPrice !== undefined && !Number.isFinite(Number(value.limitPrice))) errors.push('BrokerExecutionSpec.limitPrice must be finite numeric');
    if (value.humanApprovalRequired !== true) errors.push('BrokerExecutionSpec.humanApprovalRequired must be strict true');
  }
  if (entityType === 'AiProposalEnvelope') {
    if (value.schema !== 'PortfolioOS_AiProposal_v1') {
      errors.push('AiProposalEnvelope.schema must equal "PortfolioOS_AiProposal_v1"');
    }
    if (!['NORMALIZED_LOTS', 'POLICY_OR_PROFILE_UPDATE', 'GOVERNANCE_DECISION_MEMO'].includes(String(value.proposalKind || ''))) {
      errors.push('AiProposalEnvelope.proposalKind must be NORMALIZED_LOTS, POLICY_OR_PROFILE_UPDATE, or GOVERNANCE_DECISION_MEMO');
    }
    if (!value.payload || typeof value.payload !== 'object' || Array.isArray(value.payload)) {
      errors.push('AiProposalEnvelope.payload must be a non-null plain object');
    }
  }
  return {
    valid: errors.length === 0,
    entityType,
    errors,
    requiredKeys: reqKeys.slice()
  };
}

/**
 * Creates a pure, host-agnostic Portfolio OS core runtime adapter (OSS-07).
 * Depends strictly on injected ports rather than GAS globals.
 * @param {Object=} ports
 * @returns {Object}
 */
function createPortfolioOsCoreRuntime(ports) {
  const safePorts = Object.assign({
    clock: () => ({ asOfDate: '2026-12-17' }),
    log: null
  }, ports || {});

  function _resolveAsOfDate(explicitDate) {
    if (explicitDate) return String(explicitDate);
    if (typeof safePorts.clock === 'function') {
      const c = safePorts.clock();
      if (typeof c === 'string' && c) return c;
      if (c && c.asOfDate) return String(c.asOfDate);
    }
    return '2026-12-17';
  }

  function generateTickets(input) {
    const inp = input || {};
    const asOfDate = _resolveAsOfDate(inp.asOfDate);
    const hasPhase4Flag = inp.policyParams && inp.policyParams.PHASE4_ACTIVE !== undefined;
    const isPhase4Active = hasPhase4Flag ? Boolean(inp.policyParams.PHASE4_ACTIVE) : Boolean(inp.isPhase4Active);
    const cash = inp.deployableCash !== undefined ? Number(inp.deployableCash)
      : (inp.depositAmount !== undefined ? Number(inp.depositAmount) : 3500);
    const resolvedTarget = _resolveDefaultCoreTargetAccount(inp);
    const strategyMatrix = Array.isArray(inp.strategyMatrix) && inp.strategyMatrix.length > 0
      ? inp.strategyMatrix
      : resolveStrategyMatrixForArchetype(inp.archetypeId, inp.targetEquityPct);
    const mPlan = generateAccountConstrainedOrders({
      targetAccount: resolvedTarget,
      deployableCash: cash,
      holdings: inp.holdings || [],
      txns: inp.txns || [],
      prices: inp.prices || CONFIG.REFERENCE_PRICES,
      isPhase4Active,
      policyParams: inp.policyParams || { PHASE4_ACTIVE: isPhase4Active },
      archetypeId: inp.archetypeId || null,
      targetEquityPct: inp.targetEquityPct,
      strategyMatrix,
      asOfDate
    });
    const orders = (mPlan.orders || []).map(o => Object.assign({}, o, {
      accountId: String(o.accountId || ''),
      ticker: String(o.ticker || ''),
      shares: Number(o.shares || 0),
      limitPrice: Number(o.limitPrice || 0)
    }));
    const canonicalOrders = orders.map(o => ({
      accountId: o.accountId,
      ticker: o.ticker,
      shares: o.shares,
      limitPrice: o.limitPrice
    }));
    const canonicalHashInput = {
      archetypeId: inp.archetypeId || 'CUSTOM',
      orders: canonicalOrders,
      totalAllocated: Number(mPlan.totalAllocated || 0),
      residualCash: Number(mPlan.residualCash || 0)
    };
    const sha = typeof computeAuditSha256 === 'function' ? computeAuditSha256(canonicalHashInput) : '';
    const bundle = {
      contractType: 'TicketBundle',
      asOfDate,
      targetAccount: (resolvedTarget && resolvedTarget.accountId) || (typeof inp.targetAccount === 'string' ? inp.targetAccount : '') || (canonicalOrders[0] ? canonicalOrders[0].accountId : ''),
      orders,
      orderCount: orders.length,
      orderSummary: canonicalOrders.map(o => `${o.ticker}:${o.shares}@${o.limitPrice}`).join(';'),
      totalAllocated: canonicalHashInput.totalAllocated,
      residualCash: canonicalHashInput.residualCash,
      limitReserveDollars: Number(mPlan.limitReserveDollars || 0),
      ticketSha256: sha,
      rawPlan: mPlan
    };
    const bundleVal = validateDomainContract('TicketBundle', bundle);
    const ticketVals = orders.map(o => validateDomainContract('Ticket', o));
    const ticketErrors = [];
    ticketVals.forEach((tv, idx) => {
      if (!tv.valid) {
        tv.errors.forEach(e => ticketErrors.push(`orders[${idx}]: ${e}`));
      }
    });
    bundle.contractValidation = {
      valid: bundleVal.valid && ticketErrors.length === 0,
      bundleErrors: bundleVal.errors,
      ticketErrors
    };
    if (typeof safePorts.log === 'function') {
      safePorts.log(`generateTickets asOf=${asOfDate} orders=${orders.length} sha=${sha.slice(0, 12)}`);
    }
    return bundle;
  }

  return {
    version: CONFIG.VERSION,
    schemaVersion: CONFIG.SCHEMA_VERSION,
    contracts: DOMAIN_CONTRACT_REQUIRED_KEYS,
    validateContract: validateDomainContract,
    generateTickets,
    evaluateGoldenScenario: typeof evaluateArchetypeGoldenScenario === 'function' ? evaluateArchetypeGoldenScenario : null,
    evaluateTaxableRebalance: typeof solveTaxBudgetedTaxableRebalance === 'function' ? solveTaxBudgetedTaxableRebalance : null,
    runFuzz: typeof runSeededPortfolioInvariantFuzzer === 'function' ? runSeededPortfolioInvariantFuzzer : null,
    checkShadowDiff: typeof verifyPreReleaseShadowDiff === 'function' ? verifyPreReleaseShadowDiff : null,
    buildHouseholdSnapshot: typeof buildHouseholdSnapshot === 'function' ? buildHouseholdSnapshot : null,
    getEngineRegistry: typeof getPortfolioOsEngineRegistry === 'function' ? getPortfolioOsEngineRegistry : null,
    createSimpleFinIngestionSource: typeof createSimpleFinIngestionSource === 'function' ? createSimpleFinIngestionSource : null,
    createCustodianCsvIngestionSource: typeof createCustodianCsvIngestionSource === 'function' ? createCustodianCsvIngestionSource : null,
    validateIngestionSourcePort: typeof validateIngestionSourcePort === 'function' ? validateIngestionSourcePort : null
  };
}


