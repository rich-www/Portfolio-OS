/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 4: Quarterly Rebalancing, Phase 4 Tranche & 5-Step Waterfall Engine
 *
 * Implements Section 4.1, 4.3, 4.4, and 4.5 of IPS v1.4.8 Specification:
 * - Dynamic Section 8 Bidirectional Location Cascade (Taxable + Traditional <-> Roth+HSA)
 * - 51.1% Taxable Capacity Ceiling Regime Switch & Closed-Form Net Deposit Headroom
 * - Phase 4 Tranche Gap-Proportional Calculator & Pro-Forma Qualified Equity Sub-Band Check (±5%)
 * - Asset Class Band (±5% Abs) & Combined-Slot Relative Band (±20% Rel) Drift Evaluation
 * - 5-Step Prescriptive Quarterly Rebalancing Waterfall on Tab 05
 */

function runQuarterlyRebalanceCheck(mockContext) {
  const ss = mockContext ? null : SpreadsheetApp.getActiveSpreadsheet();
  const holdingsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const dashboardSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.DASHBOARD);
  const engineSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.REBALANCE_CONTRIB_ENGINE);

  const holdings = mockContext ? mockContext.holdings : _getLiveHoldings(holdingsSheet);
  const isPhase4Active = (mockContext && mockContext.isPhase4Active !== undefined)
    ? Boolean(mockContext.isPhase4Active)
    : (typeof _getPolicyParamBoolean === 'function' ? _getPolicyParamBoolean(ss, 'PHASE4_ACTIVE', true) : true);
  const remainingTranches = (mockContext && mockContext.remainingTranches)
    ? mockContext.remainingTranches
    : (engineSheet ? Math.max(1, parseInt(engineSheet.getRange('B34').getValue(), 10) || 5) : 5);

  const accountsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  const txnsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
  const accounts = (mockContext && mockContext.accounts)
    ? mockContext.accounts
    : (accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : (CONFIG.DEFAULT_ACCOUNTS || []));
  const txns = (mockContext && mockContext.txns)
    ? mockContext.txns
    : (txnsSheet && typeof _getRecentTransactions === 'function' ? _getRecentTransactions(txnsSheet) : []);

  const evaluation = evaluateQuarterlyRebalance(holdings, {
    isPhase4Active: isPhase4Active,
    remainingTranches: remainingTranches,
    accounts: accounts,
    txns: txns,
    policyParams: mockContext && mockContext.policyParams ? mockContext.policyParams : null,
    householdCfg: mockContext && mockContext.householdCfg ? mockContext.householdCfg : null,
    taxPack: mockContext && mockContext.taxPack ? mockContext.taxPack : null,
    prices: mockContext && mockContext.prices ? mockContext.prices : null,
    ss: ss
  });

  if (dashboardSheet) {
    _updateDashboardCastingMatrix(
      dashboardSheet,
      holdings,
      evaluation.sec8.totalInvestable,
      evaluation.sec8.taxableShare,
      evaluation.sec8.itotBuffer,
      evaluation.sec8.netDepositHeadroom,
      evaluation.sec8.isAboveCapacity
    );
    if (typeof verifyTaxableShareTotals === 'function') {
      verifyTaxableShareTotals(holdingsSheet, null, dashboardSheet);
    }
  }

  if (engineSheet) {
    _writeRebalanceWaterfallToSheet(engineSheet, evaluation);
  }

  return evaluation;
}

/**
 * Pure deterministic evaluator for Section 4.1, 4.3, 4.4, & 4.5
 */
function evaluateQuarterlyRebalance(holdings, options) {
  const opts = options || {};
  const policyParams = loadPolicyParams(opts.ss, opts.policyParams);
  const isPhase4Active = opts.isPhase4Active !== undefined
    ? Boolean(opts.isPhase4Active)
    : Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', true));
  const remainingTranches = Math.max(1, opts.remainingTranches || 5);

  const totalInvestable = _calculateTotalInvestable(holdings);
  const vTax = _calculateBucketValue(holdings, 'Taxable');
  const vTrad = _calculateBucketValue(holdings, 'Tax-Deferred');
  const vRoth = _calculateBucketValue(holdings, 'Tax-Free');
  const vQual = vTrad + vRoth;

  const sec8 = computeSection8Targets(totalInvestable, vTax, vTrad, vRoth, opts);

  // 1. Asset Class Band Check (±5% Absolute; Pro-Forma treats Undeployed Core Cash in Equity/Taxable as Equity during Phase 4)
  const targetEqWt = parseFloat(getPolicyParam(policyParams, 'TARGET_EQUITY_WT', 0.70));
  const absBand = parseFloat(getPolicyParam(policyParams, 'ABS_ASSET_CLASS_BAND', 0.05));
  const relBand = parseFloat(getPolicyParam(policyParams, 'REL_HOLDING_BAND', 0.20));
  const qualSubBand = parseFloat(getPolicyParam(policyParams, 'PHASE4_QUAL_SUBBAND', 0.05));

  const investedFiMv = _getCurrentSlotMarketValue(holdings, 'FI_TREAS') + _getCurrentSlotMarketValue(holdings, 'FI_TIPS');
  const investedEqMv = ['EQ_US_CORE', 'EQ_INTL_CORE', 'EQ_US_LCV', 'EQ_US_SCV', 'EQ_INTL_SCV']
    .reduce((s, id) => s + _getCurrentSlotMarketValue(holdings, id), 0);
  const taxCoreCash = holdings
    .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.slotId.startsWith('CASH_'))
    .reduce((s, h) => s + h.marketValue, 0);

  // Pro-forma Equity includes Taxable Core Cash in transit when Phase 4 is active
  const proFormaEquityMv = isPhase4Active ? (investedEqMv + taxCoreCash) : investedEqMv;
  const proFormaEquityWt = totalInvestable > 0 ? (proFormaEquityMv / totalInvestable) : 0;
  const assetClassBreach = Math.abs(proFormaEquityWt - targetEqWt) > absBand;

  // 2. Combined-Slot ±20% Relative Band Check
  const slotBreaches = [];
  CONFIG.STRATEGY_MATRIX.forEach(s => {
    const actualMv = _getCurrentSlotMarketValue(holdings, s.slotId);
    const actualWt = totalInvestable > 0 ? (actualMv / totalInvestable) : 0;
    const relDrift = s.pctPortfolio > 0 ? ((actualWt - s.pctPortfolio) / s.pctPortfolio) : 0;
    // During Phase 4, taxable equity slots awaiting deployment cash are exempt until tranches complete
    const exemptInP4 = isPhase4Active && ['EQ_US_CORE', 'EQ_INTL_CORE', 'EQ_INTL_SCV'].includes(s.slotId) && taxCoreCash > 1000;
    if (!exemptInP4 && Math.abs(relDrift) > relBand) {
      slotBreaches.push({
        slotId: s.slotId,
        actualMv,
        targetMv: sec8.householdTargets[s.slotId],
        driftDollars: sec8.householdTargets[s.slotId] - actualMv,
        relDrift
      });
    }
  });

  // 3. Phase 4 Tranche Allocation (Spec Sec 4.3)
  const taxableCashP4 = holdings
    .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.slotId === 'CASH_P4')
    .reduce((s, h) => s + h.marketValue, 0);
  const nextTrancheDollars = isPhase4Active ? (taxableCashP4 / remainingTranches) : 0;
  const p4Gaps = {
    EQ_INTL_CORE: Math.max(0, sec8.taxAlloc.EQ_INTL_CORE - _getBucketSlotMarketValue(holdings, 'Taxable', 'EQ_INTL_CORE')),
    EQ_INTL_SCV: Math.max(0, sec8.taxAlloc.EQ_INTL_SCV - _getBucketSlotMarketValue(holdings, 'Taxable', 'EQ_INTL_SCV')),
    EQ_US_CORE: Math.max(0, sec8.taxAlloc.EQ_US_CORE - _getBucketSlotMarketValue(holdings, 'Taxable', 'EQ_US_CORE'))
  };
  const p4GapSum = p4Gaps.EQ_INTL_CORE + p4Gaps.EQ_INTL_SCV + p4Gaps.EQ_US_CORE;
  // M7: Size tranches strictly from CASH_P4 and cap each slot allocation at its Section 8 slot gap
  const rawVxusSplit = p4GapSum > 0 ? Math.min(p4Gaps.EQ_INTL_CORE, nextTrancheDollars * (p4Gaps.EQ_INTL_CORE / p4GapSum)) : 0;
  const rawAvdvSplit = p4GapSum > 0 ? Math.min(p4Gaps.EQ_INTL_SCV, nextTrancheDollars * (p4Gaps.EQ_INTL_SCV / p4GapSum)) : 0;
  const rawVtiSplit = p4GapSum > 0 ? Math.min(p4Gaps.EQ_US_CORE, nextTrancheDollars * (p4Gaps.EQ_US_CORE / p4GapSum)) : 0;
  const trancheSplit = {
    trancheTotal: Math.min(nextTrancheDollars, p4GapSum),
    VXUS: rawVxusSplit,
    AVDV: rawAvdvSplit,
    VTI: rawVtiSplit
  };

  // 4. Phase 4 Qualified Equity ±5% Sub-Band Check (Spec Sec 4.4)
  const impliedQualEqTarget = vQual > 0 ? Math.max(0, (0.70 * totalInvestable - vTax) / vQual) : 0;
  const investedQualEqMv = holdings
    .filter(h => ['Tax-Deferred', 'Tax-Free'].includes(normalizeTaxBucket(h.taxBucket)) && h.slotId.startsWith('EQ_'))
    .reduce((s, h) => s + h.marketValue, 0);
  const actualQualEqShare = vQual > 0 ? (investedQualEqMv / vQual) : 0;
  const qualSubBandBreach = vQual > 0 && Math.abs(actualQualEqShare - impliedQualEqTarget) > qualSubBand;

  // 5. Build 5-Step Prescriptive Quarterly Rebalancing Waterfall (Spec Sec 4.5)
  const pendingContribCash = holdings
    .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.slotId === 'CASH_CONTRIB')
    .reduce((s, h) => s + h.marketValue, 0);
  const pendingSettleCash = holdings
    .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.slotId === 'CASH_SETTLE')
    .reduce((s, h) => s + h.marketValue, 0);
  const qualCash = holdings
    .filter(h => ['Tax-Deferred', 'Tax-Free'].includes(normalizeTaxBucket(h.taxBucket)) && h.slotId.startsWith('CASH_'))
    .reduce((s, h) => s + h.marketValue, 0);

  // H6: Dynamic year-type LTCG budget minus YTD realized gains
  const ltcgInfo = computeRemainingLtcgBudget(policyParams, opts.txns || [], opts);
  const ltcgBudget = ltcgInfo.remainingBudget;
  const anyRebalanceNeeded = assetClassBreach || slotBreaches.length > 0 || qualSubBandBreach;

  const waterfallRows = [
    [
      'Step 1',
      'Incoming Monthly Contributions (5-BDay Clock)',
      pendingContribCash > 0 ? 'ACTION DUE' : 'CLEAR',
      pendingContribCash > 0 ? 'Deploy settled CASH_CONTRIB to underweight bucket gaps via Menu #2' : 'Route next monthly surplus via Section 1 waterfall',
      'All Core Buckets',
      'VTI / VXUS / AVDV / AVUV / AVLV / SCHR',
      pendingContribCash,
      'Zero Tax (New Cash)'
    ],
    [
      'Step 2',
      'Taxable Distributions (30-CDay Clock)',
      pendingSettleCash > 0 ? 'ACTION DUE' : 'CLEAR',
      pendingSettleCash > 0 ? 'Deploy Taxable CASH_SETTLE per Tab 06 Section 2 Dividend Router' : 'No uninvested Taxable dividend cash',
      'Taxable',
      'Most Underweight Non-Underwater Slot',
      pendingSettleCash,
      'Zero Tax (Cash Div)'
    ],
    [
      'Step 3',
      'Tax-Free Qualified Account Rebalancing',
      (anyRebalanceNeeded || qualCash > 100) ? 'EXECUTE IN QUALIFIED' : 'WITHIN CORRIDOR',
      qualCash > 100
        ? 'Deploy Qualified cash & align SCHR / SCHP / ITOT / AVUV / AVLV to Section 3 targets'
        : (anyRebalanceNeeded ? 'Trade SCHR/SCHP vs. ITOT/AVUV/AVLV tax-free to absorb household drift' : 'All Qualified & Household bands nominal'),
      'Tax-Deferred & Tax-Free',
      'SCHR, SCHP, ITOT, AVUV, AVLV',
      qualCash > 100 ? qualCash : Math.abs((0.30 * totalInvestable) - investedFiMv),
      '100% Tax-Free'
    ],
    [
      'Step 4',
      'Taxable Tax-Loss Harvesting Reduction',
      isPhase4Active ? 'PHASE 4 BLACKOUT' : 'SCAN TAB 06',
      isPhase4Active
        ? 'Harvesting barred during Phase 4 through Day 31 post-final tranche (IPS Sec 12)'
        : 'If Taxable slot remains >20% overweight, harvest eligible losing lots (>= $3k & >= 5%)',
      'Taxable',
      'VTI->SCHB, VXUS->IXUS, AVDV->DISV',
      0,
      'Tax Alpha (Loss Offset)'
    ],
    [
      'Step 5',
      'Taxable Long-Term Gain Budget Cap',
      'LAST RESORT',
      `Sell Long-Term lots ONLY if Steps 1-4 fail to cure drift, capped at $${ltcgBudget.toLocaleString()}/yr LTCG budget`,
      'Taxable',
      'Long-Term Lots Only (Days > 365)',
      0,
      'Max $5,000 Tax ($26.6k LTCG @ 18.8%)'
    ]
  ];

  const xray = computePortfolioLookThroughXRay(holdings, opts.householdCfg, opts.taxPack);
  const taxEquiv = computeTaxEquivalentValuation(holdings, {
    householdCfg: opts.householdCfg,
    taxPack: opts.taxPack,
    treatTaxCashAsEq: isPhase4Active
  });
  const qualSolver = solveQualifiedRebalanceTrades(holdings, opts.accounts || CONFIG.DEFAULT_ACCOUNTS || [], {
    isPhase4Active: isPhase4Active,
    txns: opts.txns || [],
    policyParams: policyParams,
    ytdRealizedGains: opts.ytdRealizedGains,
    householdCfg: opts.householdCfg,
    taxPack: opts.taxPack,
    prices: opts.prices,
    ss: opts.ss
  });

  // Update Step 5 if Qualified pool is exhausted and taxable LTCG sale is required
  if (qualSolver.taxableSalesTriggered > 0 && waterfallRows[4]) {
    waterfallRows[4][2] = 'BOUNDED LTCG SALE';
    waterfallRows[4][3] = qualSolver.taxableSpecIdTicket || waterfallRows[4][3];
    waterfallRows[4][6] = qualSolver.taxableSalesTriggered;
  }

  return {
    sec8,
    proFormaEquityWt,
    assetClassBreach,
    slotBreaches,
    trancheSplit,
    impliedQualEqTarget,
    actualQualEqShare,
    qualSubBandBreach,
    waterfallRows,
    xray,
    taxEquiv,
    qualSolver
  };
}

// ============================================================================
// WAVE 2 (v2.0.0): FEAT-07 LOOK-THROUGH X-RAY & FEAT-06 TAX-EQUIV SOLVER
// ============================================================================

function _resolveSecurityMeta(ticker, slotId) {
  const t = (ticker || '').toString().trim().toUpperCase();
  if (CONFIG.SECURITY_METADATA && CONFIG.SECURITY_METADATA[t]) {
    return CONFIG.SECURITY_METADATA[t];
  }
  if (t.startsWith('CASH_') || (slotId && String(slotId).startsWith('CASH_'))) {
    return { assetClass: { eq: 0, fi: 0, cash: 1 }, geo: { us: 1, dev: 0, em: 0 }, cap: { lg: 0, mid: 0, sm: 0 }, factors: { mkt: 0, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 0, tips: 0 }, erBps: 0, secYield: 0, qualDivPct: 0, usTreasPct: 0, ftcBps: 0, foreignGt50: false };
  }
  const slotObj = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === slotId);
  if (slotObj && CONFIG.SECURITY_METADATA && CONFIG.SECURITY_METADATA[slotObj.primaryTicker]) {
    return CONFIG.SECURITY_METADATA[slotObj.primaryTicker];
  }
  return { assetClass: { eq: 1, fi: 0, cash: 0 }, geo: { us: 1, dev: 0, em: 0 }, cap: { lg: 0.7, mid: 0.2, sm: 0.1 }, factors: { mkt: 1, smb: 0, hml: 0, rmw: 0 }, fi: { dur: 0, tips: 0 }, erBps: 10, secYield: 0.015, qualDivPct: 0.8, usTreasPct: 0, ftcBps: 0, foreignGt50: false };
}

/**
 * FEAT-06 Dynamic Taxable Yield Tax-Drag Scorer (net of 31 U.S.C. § 3124 US Treasury State Exemption & IRC § 901 FTC)
 */
function scoreAssetLocationTaxDrag(tickerOrSlotId, householdCfg, taxPack) {
  const slotMatch = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === tickerOrSlotId);
  const ticker = slotMatch ? slotMatch.primaryTicker : String(tickerOrSlotId || 'VTI').toUpperCase();
  const meta = _resolveSecurityMeta(ticker, slotMatch ? slotMatch.slotId : null);
  const rates = resolveHouseholdTaxRates(householdCfg, taxPack);

  const yQual = (meta.secYield || 0) * (meta.qualDivPct || 0);
  const yNonQual = (meta.secYield || 0) * (1 - (meta.qualDivPct || 0));
  const pGovtExempt = meta.usTreasPct || 0;
  const yFtc = meta.foreignGt50 ? ((meta.ftcBps || 0) / 10000) : 0;

  const nonQualTaxRate = rates.fedOrdRate + rates.niitRate + (1 - pGovtExempt) * rates.stateOrdRate;
  const dragRate = (yQual * rates.combinedQualDivRate) + (yNonQual * nonQualTaxRate) - yFtc;

  return {
    ticker,
    dragRate,
    dragBps: parseFloat((dragRate * 10000).toFixed(2)),
    yQual,
    yNonQual,
    yFtc,
    stateExemptShare: pGovtExempt
  };
}

/**
 * FEAT-07: Universal Look-Through Portfolio X-Ray & All-In Friction (ER + Taxable Drag) Analyzer
 */
function computePortfolioLookThroughXRay(holdings, householdCfg, taxPack) {
  const coreHoldings = (holdings || []).filter(h => {
    const b = normalizeTaxBucket(h.taxBucket);
    return ['Taxable', 'Tax-Deferred', 'Tax-Free'].includes(b) && (h.marketValue || 0) > 0;
  });

  let totalMv = 0;
  let eqDollars = 0;
  let fiDollars = 0;
  let cashDollars = 0;
  let usEq = 0;
  let devEq = 0;
  let emEq = 0;
  let lgEq = 0;
  let midEq = 0;
  let smEq = 0;
  let smbSum = 0;
  let hmlSum = 0;
  let rmwSum = 0;
  let fiDurWeighted = 0;
  let fiTipsDollars = 0;
  let erDollars = 0;
  let taxableDragDollars = 0;
  let unlocatedDragWeightedRate = 0;
  let taxableMv = 0;

  for (const h of coreHoldings) {
    const mv = h.marketValue || 0;
    totalMv += mv;
    const meta = _resolveSecurityMeta(h.ticker, h.slotId);
    const eqSlice = mv * (meta.assetClass.eq || 0);
    const fiSlice = mv * (meta.assetClass.fi || 0);
    const cashSlice = mv * (meta.assetClass.cash || 0);

    eqDollars += eqSlice;
    fiDollars += fiSlice;
    cashDollars += cashSlice;

    usEq += eqSlice * (meta.geo.us || 0);
    devEq += eqSlice * (meta.geo.dev || 0);
    emEq += eqSlice * (meta.geo.em || 0);

    lgEq += eqSlice * (meta.cap.lg || 0);
    midEq += eqSlice * (meta.cap.mid || 0);
    smEq += eqSlice * (meta.cap.sm || 0);

    smbSum += eqSlice * (meta.factors.smb || 0);
    hmlSum += eqSlice * (meta.factors.hml || 0);
    rmwSum += eqSlice * (meta.factors.rmw || 0);

    fiDurWeighted += fiSlice * (meta.fi.dur || 0);
    fiTipsDollars += fiSlice * (meta.fi.tips || 0);

    erDollars += mv * ((meta.erBps || 0) / 10000);
    const dragInfo = scoreAssetLocationTaxDrag(h.ticker, householdCfg, taxPack);
    unlocatedDragWeightedRate += mv * dragInfo.dragRate;

    if (normalizeTaxBucket(h.taxBucket) === 'Taxable' && cashSlice === 0) {
      taxableMv += mv;
      taxableDragDollars += mv * dragInfo.dragRate;
    }
  }

  const acwiBenchmarkIntl = CONFIG.PARAMS.find(p => p[0] === 'ACWI_IMI_INTL_WEIGHT')[1] || 0.37;
  const intlEqShare = eqDollars > 0 ? ((devEq + emEq) / eqDollars) : 0;
  const usEqShare = eqDollars > 0 ? (usEq / eqDollars) : 0;
  const effectiveFiDurationYrs = fiDollars > 0 ? (fiDurWeighted / fiDollars) : 0;
  const fiTipsShare = fiDollars > 0 ? (fiTipsDollars / fiDollars) : 0;
  const weightedErBps = totalMv > 0 ? ((erDollars / totalMv) * 10000) : 0;
  const taxableDragBps = totalMv > 0 ? ((taxableDragDollars / totalMv) * 10000) : 0;
  const totalAnnualDragBps = weightedErBps + taxableDragBps;

  // Mirrored portfolio drag: if every account held the exact household mix, Taxable would bear (taxableMv/totalMv) of unlocatedDragWeightedRate
  const mirroredTaxDragDollars = totalMv > 0 ? ((taxableMv / totalMv) * unlocatedDragWeightedRate) : 0;
  const locationAlphaDollars = mirroredTaxDragDollars - taxableDragDollars;
  const locationAlphaBps = totalMv > 0 ? ((locationAlphaDollars / totalMv) * 10000) : 0;

  return {
    totalMv,
    eqDollars,
    fiDollars,
    cashDollars,
    eqShare: totalMv > 0 ? (eqDollars / totalMv) : 0,
    fiShare: totalMv > 0 ? (fiDollars / totalMv) : 0,
    usEqShare,
    intlEqShare,
    devEqShare: eqDollars > 0 ? (devEq / eqDollars) : 0,
    emEqShare: eqDollars > 0 ? (emEq / eqDollars) : 0,
    acwiIntlDrift: intlEqShare - acwiBenchmarkIntl,
    capWeights: {
      large: eqDollars > 0 ? (lgEq / eqDollars) : 0,
      mid: eqDollars > 0 ? (midEq / eqDollars) : 0,
      small: eqDollars > 0 ? (smEq / eqDollars) : 0
    },
    factorLoadings: {
      smb: eqDollars > 0 ? (smbSum / eqDollars) : 0,
      hml: eqDollars > 0 ? (hmlSum / eqDollars) : 0,
      rmw: eqDollars > 0 ? (rmwSum / eqDollars) : 0
    },
    effectiveFiDurationYrs,
    fiTipsShare,
    weightedErBps: parseFloat(weightedErBps.toFixed(2)),
    taxableDragBps: parseFloat(taxableDragBps.toFixed(2)),
    totalAnnualDragBps: parseFloat(totalAnnualDragBps.toFixed(2)),
    locationAlphaDollars: parseFloat(locationAlphaDollars.toFixed(2)),
    locationAlphaBps: parseFloat(locationAlphaBps.toFixed(2))
  };
}

/**
 * FEAT-06: Tax-Equivalent Portfolio Valuation (Discounts Pre-Tax by 1-tau_ret & Taxable Embedded Gains by tau_ltcg * d_liq)
 */
function computeTaxEquivalentValuation(holdings, options) {
  const opts = options || {};
  const hh = Object.assign({}, CONFIG.HOUSEHOLD_CONFIG, opts.householdCfg || {});
  const rates = resolveHouseholdTaxRates(hh, opts.taxPack);
  const tauRet = opts.tauRet !== undefined ? opts.tauRet : (hh.projectedOrdinaryRetirementRate !== undefined ? hh.projectedOrdinaryRetirementRate : rates.fedOrdRate);
  const dLiq = opts.dLiq !== undefined ? opts.dLiq : (hh.liquidationDiscountFactor !== undefined ? hh.liquidationDiscountFactor : 0.25);

  let nomEq = 0;
  let nomFi = 0;
  let nomTotal = 0;
  let taxEqEq = 0;
  let taxEqFi = 0;
  let taxEqTotal = 0;

  for (const h of (holdings || [])) {
    const bucket = normalizeTaxBucket(h.taxBucket);
    if (!['Taxable', 'Tax-Deferred', 'Tax-Free'].includes(bucket)) continue;
    const mv = h.marketValue || 0;
    if (mv <= 0) continue;

    let afterTaxMv = mv;
    if (bucket === 'Tax-Deferred') {
      afterTaxMv = mv * (1 - tauRet);
    } else if (bucket === 'Taxable') {
      const basis = h.costBasis !== undefined ? h.costBasis : mv;
      const gain = Math.max(0, mv - basis);
      afterTaxMv = mv - (gain * rates.combinedLtcgRate * dLiq);
    }

    const meta = _resolveSecurityMeta(h.ticker, h.slotId);
    const isTaxCashInP4 = opts.treatTaxCashAsEq && bucket === 'Taxable' && meta.assetClass.cash === 1;
    const eqFrac = isTaxCashInP4 ? 1.0 : (meta.assetClass.eq || 0);
    const fiFrac = isTaxCashInP4 ? 0.0 : (meta.assetClass.fi || 0);

    nomEq += mv * eqFrac;
    nomFi += mv * fiFrac;
    nomTotal += mv;

    taxEqEq += afterTaxMv * eqFrac;
    taxEqFi += afterTaxMv * fiFrac;
    taxEqTotal += afterTaxMv;
  }

  return {
    mode: hh.valuationBasis || 'DUAL_REPORTING',
    tauRet,
    dLiq,
    nominalTotal: nomTotal,
    afterTaxTotal: taxEqTotal,
    nominalEqWt: nomTotal > 0 ? (nomEq / nomTotal) : 0,
    nominalFiWt: nomTotal > 0 ? (nomFi / nomTotal) : 0,
    taxEquivEqWt: taxEqTotal > 0 ? (taxEqEq / taxEqTotal) : 0,
    taxEquivFiWt: taxEqTotal > 0 ? (taxEqFi / taxEqTotal) : 0
  };
}

/**
 * FEAT-06 + FEAT-07: Zero-Tax Cross-Account Qualified Rebalance Solver
 * Absorbs household drift (and restricted W-2 401k menu exposures) strictly inside Qualified accounts first;
 * triggers bounded Taxable LTCG sales (<= $26,600 LTCG budget) ONLY when Qualified capacity cannot restore ±5% bands.
 */
function solveQualifiedRebalanceTrades(holdings, accounts, options) {
  const opts = options || {};
  const policyParams = loadPolicyParams(opts.ss, opts.policyParams);
  let txns = opts.txns || [];
  if ((!txns || txns.length === 0) && opts.ss && typeof _getRecentTransactions === 'function') {
    try {
      const txSheet = opts.ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
      if (txSheet) txns = _getRecentTransactions(txSheet);
    } catch (e) { }
  }
  const ltcgInfo = computeRemainingLtcgBudget(policyParams, txns, opts);
  const ltcgCapDollars = ltcgInfo.remainingBudget;
  const totalInv = _calculateTotalInvestable(holdings);
  if (totalInv <= 0) {
    return { trades: [], blockedWashTrades: [], priceBlockedTrades: [], taxableSalesTriggered: 0, taxableSpecIdTicket: '', summaryText: 'NO ASSETS' };
  }

  const vTax = _calculateBucketValue(holdings, 'Taxable');
  const vTrad = _calculateBucketValue(holdings, 'Tax-Deferred');
  const vRoth = _calculateBucketValue(holdings, 'Tax-Free');
  const sec8 = computeSection8Targets(totalInv, vTax, vTrad, vRoth, opts);

  // Identify restricted employer-plan holdings (e.g., EMP_401K_B FXAIX or AOA) so unrestricted Qualified accounts offset them!
  const restrictedAcctIds = new Set(
    (accounts || [])
      .filter(a => a.menuType === 'RESTRICTED_PLAN_MENU' || String(a.accountId || '').startsWith('EMP_'))
      .map(a => a.accountId)
  );

  // Compute desired post-trade Qualified slot targets = max(0, HouseholdTarget_s - EffectiveTaxable_s - RestrictedQual_s)
  // QA-06a: When Phase 4 is active, credit Taxable's undeployed Core Cash against Taxable's Section 8 equity gaps
  // so the Qualified solver never mistakenly buys VXUS/AVDV inside Roth while Taxable cash is queued for tranches!
  const unresHoldings = (holdings || []).filter(h => {
    const b = normalizeTaxBucket(h.taxBucket);
    return ['Tax-Deferred', 'Tax-Free'].includes(b) && !restrictedAcctIds.has(h.accountId);
  });
  const unresTotalMv = unresHoldings.reduce((s, h) => s + (h.marketValue || 0), 0);

  const taxCashTotal = (holdings || [])
    .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && String(h.slotId || '').startsWith('CASH_'))
    .reduce((s, h) => s + (h.marketValue || 0), 0);
  const taxInvestedBySlot = {};
  for (const slot of CONFIG.STRATEGY_MATRIX) {
    taxInvestedBySlot[slot.slotId] = (holdings || [])
      .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.slotId === slot.slotId)
      .reduce((s, h) => s + (h.marketValue || 0), 0);
  }

  const plannedTaxCashBySlot = {};
  if (opts.isPhase4Active && taxCashTotal > 0) {
    const taxEligibleIds = ['EQ_INTL_CORE', 'EQ_INTL_SCV', 'EQ_US_CORE'];
    if (sec8.dflvUnlocked) taxEligibleIds.push('EQ_US_LCV');
    if (sec8.dfsvUnlocked) taxEligibleIds.push('EQ_US_SCV');
    let taxGapSum = 0;
    const taxGaps = {};
    for (const sId of taxEligibleIds) {
      taxGaps[sId] = Math.max(0, (sec8.taxAlloc[sId] || 0) - (taxInvestedBySlot[sId] || 0));
      taxGapSum += taxGaps[sId];
    }
    for (const sId of taxEligibleIds) {
      plannedTaxCashBySlot[sId] = taxGapSum > 0 ? Math.min(taxGaps[sId], taxCashTotal * (taxGaps[sId] / taxGapSum)) : 0;
    }
  }

  const rawQualDesired = {};
  let rawEqDesiredSum = 0;
  let rawFiDesiredSum = 0;
  for (const slot of CONFIG.STRATEGY_MATRIX) {
    const hhTgt = sec8.householdTargets[slot.slotId] || 0;
    // H2: Taxable owns its Section 8 International target capacity regardless of whether Phase 4 is active!
    // Qualified NEVER absorbs EQ_INTL_CORE / EQ_INTL_SCV unless Taxable total value (vTax) physically overflows Sec 8!
    const isIntlSlot = (slot.slotId === 'EQ_INTL_CORE' || slot.slotId === 'EQ_INTL_SCV');
    const effectiveTax = isIntlSlot
      ? Math.max((taxInvestedBySlot[slot.slotId] || 0) + (plannedTaxCashBySlot[slot.slotId] || 0), sec8.taxAlloc[slot.slotId] || 0)
      : ((taxInvestedBySlot[slot.slotId] || 0) + (plannedTaxCashBySlot[slot.slotId] || 0));
    const resActual = (holdings || [])
      .filter(h => restrictedAcctIds.has(h.accountId) && h.slotId === slot.slotId)
      .reduce((s, h) => s + (h.marketValue || 0), 0);
    const need = Math.max(0, hhTgt - effectiveTax - resActual);
    rawQualDesired[slot.slotId] = need;
    if (slot.assetClass === 'Fixed Income') rawFiDesiredSum += need;
    else rawEqDesiredSum += need;
  }

  // Lexicographic Priority 1: Satisfy Household 30% Fixed Income target inside Unrestricted Qualified FIRST
  // so overweight Taxable Equity never dilutes Fixed Income below 30% when Qualified capacity suffices!
  const desiredQualFiTotal = Math.min(unresTotalMv, rawFiDesiredSum);
  const desiredQualEqTotal = Math.max(0, unresTotalMv - desiredQualFiTotal);

  const fiScale = rawFiDesiredSum > 0 ? (desiredQualFiTotal / rawFiDesiredSum) : 0;
  const eqScale = rawEqDesiredSum > 0 ? (desiredQualEqTotal / rawEqDesiredSum) : 0;

  const scaledQualTargets = {};
  for (const slot of CONFIG.STRATEGY_MATRIX) {
    const factor = slot.assetClass === 'Fixed Income' ? fiScale : eqScale;
    scaledQualTargets[slot.slotId] = (rawQualDesired[slot.slotId] || 0) * factor;
  }

  // Split scaled Qualified targets across Unrestricted Tax-Deferred (FI first -> ITOT) vs Unrestricted Tax-Free (Factor first -> ITOT -> FI)
  const unresTradMv = unresHoldings.filter(h => normalizeTaxBucket(h.taxBucket) === 'Tax-Deferred').reduce((s, h) => s + (h.marketValue || 0), 0);
  const unresRothMv = unresHoldings.filter(h => normalizeTaxBucket(h.taxBucket) === 'Tax-Free').reduce((s, h) => s + (h.marketValue || 0), 0);

  const bucketTargets = { 'Tax-Deferred': {}, 'Tax-Free': {} };
  let tRem = unresTradMv;
  for (const sId of ['FI_TREAS', 'FI_TIPS', 'EQ_US_CORE', 'EQ_US_LCV', 'EQ_US_SCV', 'EQ_INTL_CORE', 'EQ_INTL_SCV']) {
    const alloc = Math.min(tRem, scaledQualTargets[sId] || 0);
    bucketTargets['Tax-Deferred'][sId] = alloc;
    tRem = Math.max(0, tRem - alloc);
  }
  let rRem = unresRothMv;
  for (const sId of ['EQ_US_SCV', 'EQ_US_LCV', 'EQ_US_CORE', 'FI_TREAS', 'FI_TIPS', 'EQ_INTL_CORE', 'EQ_INTL_SCV']) {
    const remSlot = Math.max(0, (scaledQualTargets[sId] || 0) - (bucketTargets['Tax-Deferred'][sId] || 0));
    const alloc = Math.min(rRem, remSlot);
    bucketTargets['Tax-Free'][sId] = alloc;
    rRem = Math.max(0, rRem - alloc);
  }

  // H5: Fail-closed price lookup (never falls back to stale REFERENCE_PRICES or $100!)
  const resolveExecPriceObj = (tkr) => resolveTickerPriceStrict(tkr, {
    prices: opts.prices,
    quotes: opts.quotes,
    holdings,
    ss: opts.ss
  });

  // H2: IPS Sec 8 Qualified Ticker Universe (SCHR, SCHP, ITOT, AVLV, AVUV; and distinct IXUS/DISV ONLY on genuine Sec 4 overflow)
  const resolveQualifiedTicker = (slotId) => {
    if (slotId === 'EQ_US_CORE') return 'ITOT';
    if (slotId === 'EQ_INTL_CORE') return 'IXUS'; // Distinct from Taxable VXUS on Sec 4 overflow
    if (slotId === 'EQ_INTL_SCV') return 'DISV';  // Distinct from Taxable AVDV on Sec 4 overflow
    const sObj = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === slotId);
    return sObj ? sObj.primaryTicker : slotId;
  };

  // H1: 30-day Wash-Sale Guard for Qualified Buys (blocks Rev. Rul. 2008-5 permanent loss disallowance!)
  const has30dLossConflict = (tkr) => {
    const idSet = typeof _getSubstantiallyIdenticalSet === 'function' ? _getSubstantiallyIdenticalSet(tkr) : [tkr];
    return (txns || []).find(t =>
      isTaxableSaleRow(t, accounts) &&
      idSet.includes(String(t.ticker || '').toUpperCase()) &&
      (t.type === 'SELL_LOSS' || t.type === 'SELL_UNRECONCILED') &&
      Math.abs(parseFloat(t.daysSinceTrade !== undefined ? t.daysSinceTrade : 0)) <= 30
    ) || null;
  };

  // QA-06b: Multi-Account Balance-Feasible Trade Allocation across all real Unrestricted Qualified Accounts
  const trades = [];
  const blockedWashTrades = [];
  const priceBlockedTrades = [];
  const minTradeDollars = 100;
  const slotFillOrder = {
    'Tax-Deferred': ['FI_TREAS', 'FI_TIPS', 'EQ_US_CORE', 'EQ_US_LCV', 'EQ_US_SCV', 'EQ_INTL_CORE', 'EQ_INTL_SCV'],
    'Tax-Free': ['EQ_US_SCV', 'EQ_US_LCV', 'EQ_US_CORE', 'FI_TREAS', 'FI_TIPS', 'EQ_INTL_CORE', 'EQ_INTL_SCV']
  };

  for (const bucketName of ['Tax-Deferred', 'Tax-Free']) {
    const bHoldings = unresHoldings.filter(h => normalizeTaxBucket(h.taxBucket) === bucketName && (h.marketValue || 0) > 0);
    if (bHoldings.length === 0) continue;

    // Group holdings & cash by real Account_ID so NO account ever receives orders exceeding its balance
    const roles = typeof resolveHouseholdAccountRoles === 'function' ? resolveHouseholdAccountRoles(accounts) : { soloTrad: 'ACCT-T401K-01', soloRoth: 'ACCT-R401K-01' };
    const byAcct = {};
    for (const h of bHoldings) {
      const aId = h.accountId || (bucketName === 'Tax-Deferred' ? (roles.soloTrad || 'ACCT-T401K-01') : (roles.soloRoth || 'ACCT-R401K-01'));
      if (!byAcct[aId]) {
        const reg = (accounts || []).find(a => a.accountId === aId);
        const custProf = getCustodianProfile(reg || aId);
        byAcct[aId] = {
          accountId: aId,
          fractionalSupported: reg && reg.fractionalSupported !== undefined ? Boolean(reg.fractionalSupported) : Boolean(custProf.supportsFractionalEtf),
          totalMv: 0,
          availCash: 0,
          positions: []
        };
      }
      byAcct[aId].totalMv += (h.marketValue || 0);
      if (String(h.slotId || '').startsWith('CASH_') || String(h.ticker || '').startsWith('CASH')) {
        byAcct[aId].availCash += (h.marketValue || 0);
      } else {
        byAcct[aId].positions.push({ ...h });
      }
    }

    // Sort accounts ascending by totalMv so smaller accounts (HSA, Solo 401k) take 1 clean concentrated slot first
    const acctList = Object.values(byAcct).sort((a, b) => a.totalMv - b.totalMv);
    const postSellSlotMv = {};
    for (const slot of CONFIG.STRATEGY_MATRIX) {
      postSellSlotMv[slot.slotId] = bHoldings
        .filter(h => h.slotId === slot.slotId && !String(h.slotId || '').startsWith('CASH_'))
        .reduce((s, h) => s + (h.marketValue || 0), 0);
    }

    // Pass 1: Sell overweight slots strictly from accounts that hold those positions
    for (const slot of CONFIG.STRATEGY_MATRIX) {
      const targetMv = bucketTargets[bucketName][slot.slotId] || 0;
      let excessRem = (postSellSlotMv[slot.slotId] || 0) - targetMv;
      if (excessRem < minTradeDollars) continue;

      const holdersDesc = acctList.slice().sort((a, b) => b.totalMv - a.totalMv);
      for (const acct of holdersDesc) {
        if (excessRem < minTradeDollars) break;
        for (const pos of acct.positions) {
          if (excessRem < minTradeDollars) break;
          if (pos.slotId !== slot.slotId || (pos.marketValue || 0) <= 0) continue;

          const sellTargetDollars = Math.min(pos.marketValue, excessRem);
          const pxObj = pos.price > 0 ? { ok: true, price: pos.price, source: 'HOLDING_LOT_PRICE' } : resolveExecPriceObj(pos.ticker);
          if (!pxObj.ok || pxObj.price <= 0) {
            priceBlockedTrades.push({ accountId: acct.accountId, action: 'SELL', ticker: pos.ticker, status: 'PRICE_UNAVAILABLE' });
            continue;
          }
          const px = pxObj.price;
          const micro = getMicrostructureProfile(pos.ticker);
          const shares = acct.fractionalSupported
            ? Math.min(pos.shares || (pos.marketValue / px), parseFloat((sellTargetDollars / px).toFixed(4)))
            : Math.min(pos.shares || Math.floor(pos.marketValue / px), Math.max(1, Math.floor(toCents(sellTargetDollars) / toCents(px))));
          if (shares <= 0) continue;

          const estDollars = fromCents(toCents(shares * px));
          const limitPx = fromCents(toCents(px * (1 - (micro.collarBps || 5) / 10000)));
          trades.push({
            accountId: acct.accountId,
            taxBucket: bucketName,
            action: 'SELL',
            slotId: slot.slotId,
            ticker: pos.ticker,
            shares,
            price: px,
            limitPrice: limitPx,
            estDollars,
            taxImpact: '$0.00 (Tax-Free Qualified)'
          });

          pos.marketValue = Math.max(0, pos.marketValue - estDollars);
          pos.shares = Math.max(0, (pos.shares || 0) - shares);
          acct.availCash = fromCents(toCents(acct.availCash + estDollars));
          postSellSlotMv[slot.slotId] = Math.max(0, postSellSlotMv[slot.slotId] - estDollars);
          excessRem = Math.max(0, excessRem - estDollars);
        }
      }
    }

    // Pass 2: Allocate BUY orders across accounts strictly bounded by each account's availCash
    const slotDeficits = {};
    for (const sId of slotFillOrder[bucketName]) {
      slotDeficits[sId] = Math.max(0, (bucketTargets[bucketName][sId] || 0) - (postSellSlotMv[sId] || 0));
    }

    const acctBuyTrades = {};
    for (const sId of slotFillOrder[bucketName]) {
      if (slotDeficits[sId] < minTradeDollars) continue;
      const slotObj = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === sId);
      if (!slotObj) continue;
      const execTicker = resolveQualifiedTicker(sId);

      // H1: Block any Qualified BUY whose equivalence class had a loss sale within 30 calendar days!
      const washHit = has30dLossConflict(execTicker);
      if (washHit) {
        blockedWashTrades.push({
          taxBucket: bucketName,
          slotId: sId,
          ticker: execTicker,
          blockedDollars: fromCents(toCents(slotDeficits[sId])),
          reason: `CRITICAL BLOCK: ${execTicker} conflicts with ${washHit.ticker} ${washHit.type} (${washHit.daysSinceTrade}d ago — Rev. Rul. 2008-5)`
        });
        continue;
      }

      const pxObj = resolveExecPriceObj(execTicker);
      if (!pxObj.ok || pxObj.price <= 0) {
        priceBlockedTrades.push({ taxBucket: bucketName, action: 'BUY', slotId: sId, ticker: execTicker, status: 'PRICE_UNAVAILABLE' });
        continue;
      }
      const px = pxObj.price;
      const micro = getMicrostructureProfile(execTicker);
      const limitPx = fromCents(toCents(px * (1 + (micro.collarBps || 5) / 10000)));

      for (const acct of acctList) {
        if (slotDeficits[sId] < minTradeDollars) break;
        if (acct.availCash < minTradeDollars) continue;

        const allocDollars = Math.min(acct.availCash, slotDeficits[sId]);
        const shares = acct.fractionalSupported
          ? parseFloat((allocDollars / px).toFixed(4))
          : Math.floor(toCents(allocDollars) / toCents(px));
        if (shares <= 0) continue;

        const estDollars = acct.fractionalSupported
          ? fromCents(toCents(allocDollars))
          : fromCents(toCents(shares * px));

        const tradeObj = {
          accountId: acct.accountId,
          taxBucket: bucketName,
          action: 'BUY',
          slotId: sId,
          ticker: execTicker,
          shares,
          price: px,
          priceSource: pxObj.source,
          limitPrice: limitPx,
          estDollars,
          taxImpact: '$0.00 (Tax-Free Qualified)'
        };
        trades.push(tradeObj);
        if (!acctBuyTrades[acct.accountId]) acctBuyTrades[acct.accountId] = [];
        acctBuyTrades[acct.accountId].push(tradeObj);

        acct.availCash = Math.max(0, fromCents(toCents(acct.availCash - estDollars)));
        slotDeficits[sId] = Math.max(0, slotDeficits[sId] - estDollars);
      }
    }

    // Pass 3: Whole-share greedy residual sweep inside each non-fractional Schwab IRA
    for (const acct of acctList) {
      if (acct.fractionalSupported || acct.availCash <= 0) continue;
      const myBuys = acctBuyTrades[acct.accountId] || [];
      let added = true;
      while (added) {
        added = false;
        const candidates = myBuys
          .filter(b => toCents(b.price) > 0 && toCents(b.price) <= toCents(acct.availCash) && (slotDeficits[b.slotId] || 0) >= 0.5 * b.price)
          .sort((a, b) => (slotDeficits[b.slotId] || 0) - (slotDeficits[a.slotId] || 0));
        if (candidates.length > 0) {
          const top = candidates[0];
          top.shares += 1;
          top.estDollars = fromCents(toCents(top.estDollars) + toCents(top.price));
          acct.availCash = Math.max(0, fromCents(toCents(acct.availCash) - toCents(top.price)));
          slotDeficits[top.slotId] = Math.max(0, (slotDeficits[top.slotId] || 0) - top.price);
          added = true;
        }
      }
    }
  }

  // Sort SELLs before BUYs per bucket so cash settles cleanly inside Qualified accounts
  trades.sort((a, b) => (a.taxBucket !== b.taxBucket ? a.taxBucket.localeCompare(b.taxBucket) : (a.action === 'SELL' ? -1 : 1)));

  // Check if post-Qualified-solve Household Equity still breaches 70% ± 5% (e.g., Qualified pool < 35% of portfolio!)
  const taxEqActual = (holdings || [])
    .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && (h.slotId.startsWith('EQ_') || (opts.isPhase4Active && h.slotId.startsWith('CASH_'))))
    .reduce((s, h) => s + (h.marketValue || 0), 0);
  const resEqActual = (holdings || [])
    .filter(h => restrictedAcctIds.has(h.accountId) && h.slotId.startsWith('EQ_'))
    .reduce((s, h) => s + (h.marketValue || 0), 0);
  const postSolveQualEq = ['EQ_US_CORE', 'EQ_INTL_CORE', 'EQ_US_LCV', 'EQ_US_SCV', 'EQ_INTL_SCV']
    .reduce((s, id) => s + (scaledQualTargets[id] || 0), 0);
  const postSolveTotalEqWt = totalInv > 0 ? ((taxEqActual + resEqActual + postSolveQualEq) / totalInv) : 0;

  let taxableSalesTriggered = 0;
  let taxableSpecIdTicket = '';
  const safeMode = Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));
  const absBand = CONFIG.PARAMS.find(p => p[0] === 'ABS_ASSET_CLASS_BAND')[1] || 0.05;
  if (postSolveTotalEqWt > (0.70 + absBand + 1e-6)) {
    if (safeMode) {
      taxableSalesTriggered = 0;
      taxableSpecIdTicket = 'SAFE_MODE ACTIVE: Qualified-only rebalance ($0 Taxable sales)';
    } else {
      const excessEqDollars = (postSolveTotalEqWt - 0.70) * totalInv;
      // M3: Pass overweight Taxable equity slot IDs so SpecID sells overweight slots first at lowest gain per dollar!
      const overweightEqSlotIds = ['EQ_US_CORE', 'EQ_INTL_CORE', 'EQ_US_LCV', 'EQ_US_SCV', 'EQ_INTL_SCV']
        .filter(sId => (taxInvestedBySlot[sId] || 0) > (sec8.taxAlloc[sId] || 0) + 1);
      const rawTicket = (typeof generateSpecIdSaleTicket === 'function')
        ? generateSpecIdSaleTicket({ mode: 'REBALANCE_LTCG', targetDollars: excessEqDollars, lots: holdings, accounts, overweightSlotIds: overweightEqSlotIds, policyParams })
        : { selectedLegs: [], totalProceeds: 0, totalRealizedGL: 0, ticketText: '' };

      // H6: Cap realized LTCG strictly at dynamic remaining annual budget ($0 in HIGH_INCOME years, minus YTD gains!)
      if (ltcgCapDollars <= 0) {
        taxableSalesTriggered = 0;
        taxableSpecIdTicket = `HOLD: Remaining LTCG Budget is $0.00 (${ltcgInfo.yearType}; YTD Realized: $${ltcgInfo.ytdRealizedGains.toFixed(2)})`;
      } else if (rawTicket.totalRealizedGL > ltcgCapDollars && rawTicket.totalRealizedGL > 0) {
        const capRatio = ltcgCapDollars / rawTicket.totalRealizedGL;
        const cappedTicket = generateSpecIdSaleTicket({
          mode: 'REBALANCE_LTCG',
          targetDollars: excessEqDollars * capRatio,
          lots: holdings,
          accounts,
          overweightSlotIds: overweightEqSlotIds,
          policyParams
        });
        taxableSalesTriggered = fromCents(toCents(cappedTicket.totalProceeds));
        taxableSpecIdTicket = cappedTicket.ticketText;
      } else {
        taxableSalesTriggered = fromCents(toCents(rawTicket.totalProceeds));
        taxableSpecIdTicket = rawTicket.ticketText;
      }
    }
  }

  const safetyCheck = (typeof validateTradeTicketBundle === 'function')
    ? validateTradeTicketBundle({
      sourceEngine: 'QUALIFIED_SOLVER',
      orders: trades,
      accounts,
      holdings,
      txns,
      policyParams,
      isPhase4Active: Boolean(opts.isPhase4Active),
      checkHoldingsCash: true,
      ss: opts.ss
    })
    : { passed: true, violations: [], checkedOrderCount: trades.length, ticketHash: '' };

  return {
    trades,
    blockedWashTrades,
    priceBlockedTrades,
    ltcgBudgetInfo: ltcgInfo,
    postSolveTotalEqWt,
    taxableSalesTriggered,
    taxableSpecIdTicket,
    safetyCheck,
    summaryText: `[REBAL-PLAN] Post-Solve Eq: ${(postSolveTotalEqWt * 100).toFixed(1)}% | Qualified Trades: ${trades.length} | Blocked Wash: ${blockedWashTrades.length} | Taxable Sales: $${taxableSalesTriggered.toFixed(2)}`
  };
}

function _updateDashboardCastingMatrix(sheet, holdings, totalInvestable, taxableShare, itotBuffer, netDepositHeadroom, isAboveCapacity) {
  const cardRange = sheet.getRange('C2:D4');
  const targetFormula = '="TAXABLE CAPACITY & DEPOSIT HEADROOM" & CHAR(10) & TEXT(IF(F18>0, C18/F18, 0), "0.0%") & " (Limit: 51.1%)" & CHAR(10) & "Net Deposit Headroom: " & TEXT(MAX(0, (0.511*F18 - C18)/(1 - 0.511)), "$#,##0") & " (ITOT: " & TEXT(D8+E8, "$#,##0") & ")"';
  const currentFormula = cardRange.getFormula() || '';
  if (!currentFormula || currentFormula.includes('TEXT(D8,')) {
    cardRange.setFormula(targetFormula);
  }

  if (isAboveCapacity) {
    cardRange.setBackground('#fce5cd');
  } else {
    cardRange.setBackground('#f0f4f8');
  }

  SpreadsheetApp.flush();
}

function _writeRebalanceWaterfallToSheet(sheet, evaluation) {
  const maxRow = sheet.getMaxRows();
  if (maxRow < 48) return;

  const wf = evaluation.waterfallRows;
  sheet.getRange(43, 1, wf.length, 8).setValues(wf);
  sheet.getRange(43, 7, wf.length, 1).setNumberFormat('$#,##0');

  // Write Section 6: Zero-Tax Qualified Cross-Account Rebalance Trade Tickets (Rows 51-66)
  if (evaluation.qualSolver) {
    if (sheet.getMaxRows() < 68) {
      sheet.insertRowsAfter(sheet.getMaxRows(), 68 - sheet.getMaxRows());
    }
    sheet.getRange('A51:I66').clearContent().setBackground(null);
    const qCheck = evaluation.qualSolver.safetyCheck;
    if (qCheck && !qCheck.passed) {
      const msg = (qCheck.violations && qCheck.violations[0] && qCheck.violations[0].message) || 'Safety Gate Blocked';
      sheet.getRange(51, 1, 1, 9).setValues([[
        'BLOCKED', '-', 'SAFETY GATE', '-', '⛔ DO NOT PLACE', 0, 0, 0, `${msg} [Hash ${(qCheck.ticketHash || '').slice(0, 8)}]`
      ]]).setBackground('#f4cccc').setFontWeight('bold');
      return;
    }
    const qTrades = evaluation.qualSolver.trades || [];
    if (qTrades.length > 0) {
      const qRows = qTrades.slice(0, 16).map(t => [
        t.accountId, t.taxBucket, t.action, t.slotId, t.ticker,
        t.shares, t.limitPrice, t.estDollars, t.taxImpact
      ]);
      sheet.getRange(51, 1, qRows.length, 9).setValues(qRows);
      sheet.getRange(51, 6, qRows.length, 1).setNumberFormat('#,##0.0000');
      sheet.getRange(51, 7, qRows.length, 2).setNumberFormat('$#,##0.00');
    } else {
      sheet.getRange(51, 1, 1, 9).setValues([[
        'NONE', '-', 'IN BAND', '-', 'NO QUALIFIED TRADES NEEDED', 0, 0, 0, 'Taxable Sales Triggered: $0.00'
      ]]);
    }
  }

  // Refresh Section 7 Unified Inflow Queue alongside quarterly waterfall refresh
  if (typeof buildUnifiedInflowQueue === 'function' && typeof writeUnifiedInflowQueueToSheet === 'function') {
    try {
      const q = buildUnifiedInflowQueue({ ss: sheet.getParent ? sheet.getParent() : null });
      writeUnifiedInflowQueueToSheet(sheet, q);
    } catch (e) { }
  }
}

// ============================================================================
// ENH-A4 (v2.11.0): EMPLOYER 401(k) SET-AND-FORGET COUNTER-TILT ADVISOR
// ============================================================================

/**
 * Models restricted employer 401(k)/403(b) plans (e.g. FXAIX / AOA / VXUS) as passive household exposures,
 * verifies Table 1C index-conflict status, computes optimal open-account counter-tilt buys (avoiding biweekly manual trades),
 * and emits an annual payroll election % recommendation (ENH-A4).
 */
function evaluateEmployerPlanCounterTilt(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const employerHoldings = Array.isArray(p.employerHoldings) ? p.employerHoldings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS);
  const prices = p.prices || ((typeof _extractPricesFromHoldings === 'function') ? _extractPricesFromHoldings(holdings) : CONFIG.REFERENCE_PRICES);
  const biweeklyUsd = Math.max(0, parseFloat(p.biweeklyContributionUsd) || 0);
  const payPeriods = Math.max(1, parseInt(p.payPeriodsPerYear, 10) || 26);
  const annualPayrollInflow = fromCents(toCents(biweeklyUsd * payPeriods));

  // 1. Expand employer holdings through Security_Metadata Look-Through + Table 1C proxy map
  const proxyMap = {
    'FXAIX': { slotId: 'EQ_US_CORE', assetClass: 'Equity' },
    'VFIAX': { slotId: 'EQ_US_CORE', assetClass: 'Equity' },
    'VTSAX': { slotId: 'EQ_US_CORE', assetClass: 'Equity' },
    'FSPSX': { slotId: 'EQ_INTL_CORE', assetClass: 'Equity' },
    'FXNAX': { slotId: 'FI_TREAS', assetClass: 'Fixed Income' },
    'VTIAX': { slotId: 'EQ_INTL_CORE', assetClass: 'Equity' }
  };

  let employerTotalMv = 0;
  const projectedAddedHoldings = [];
  const fundGateChecks = [];

  for (const eh of employerHoldings) {
    const tkr = String(eh.ticker || '').trim().toUpperCase();
    const mv = parseFloat(eh.marketValue) || 0;
    employerTotalMv += mv;
    const conflictRes = (typeof checkEmployerFundIndexConflict === 'function')
      ? checkEmployerFundIndexConflict(tkr)
      : { ticker: tkr, status: 'APPROVED', note: '' };
    fundGateChecks.push(conflictRes);

    const mapped = proxyMap[tkr] || { slotId: eh.slotId || resolveSlotIdForTicker(tkr), assetClass: 'Equity' };
    if (mv > 0) {
      projectedAddedHoldings.push({
        lotId: `EMP_${tkr}`,
        accountId: eh.accountId || 'EMPLOYER_401K',
        taxBucket: normalizeTaxBucket(eh.taxBucket || 'Tax-Deferred'),
        ticker: tkr,
        slotId: mapped.slotId,
        shares: parseFloat(eh.shares) || 1,
        marketValue: mv,
        costBasis: mv,
        daysHeld: 400
      });
    }
  }

  // Project passive payroll drift into preferred approved core proxy (default FXAIX unless specified)
  const approvedMenu = (Array.isArray(p.planMenuOptions) ? p.planMenuOptions : ['FXAIX', 'FXNAX', 'FSPSX'])
    .map(t => (typeof checkEmployerFundIndexConflict === 'function' ? checkEmployerFundIndexConflict(t) : { ticker: t, status: 'APPROVED' }));
  const approvedEquities = approvedMenu.filter(m => m.status === 'APPROVED' && m.ticker !== 'FXNAX');
  const approvedBonds = approvedMenu.filter(m => m.status === 'APPROVED' && m.ticker === 'FXNAX');
  const primaryPayrollTicker = (p.payrollTicker && (!checkEmployerFundIndexConflict || checkEmployerFundIndexConflict(p.payrollTicker).status === 'APPROVED'))
    ? p.payrollTicker
    : ((approvedEquities[0] && approvedEquities[0].ticker) || 'FXAIX');

  const horizonYears = Math.max(0.25, Math.min(2, parseFloat(p.horizonYears) || 1));
  const projectedPayrollAddUsd = fromCents(toCents(annualPayrollInflow * horizonYears));
  if (projectedPayrollAddUsd > 0) {
    const pSlot = (proxyMap[primaryPayrollTicker] || {}).slotId || 'EQ_US_CORE';
    projectedAddedHoldings.push({
      lotId: `EMP_PROJ_${primaryPayrollTicker}`,
      accountId: 'EMPLOYER_401K_PROJECTED',
      taxBucket: 'Tax-Deferred',
      ticker: primaryPayrollTicker,
      slotId: pSlot,
      shares: 1,
      marketValue: projectedPayrollAddUsd,
      costBasis: projectedPayrollAddUsd,
      daysHeld: 90
    });
  }

  // 2. Evaluate open-account counter-tilt orders given combined household + employer holdings
  const combinedHoldings = holdings.concat(projectedAddedHoldings);
  const roles = typeof resolveHouseholdAccountRoles === 'function'
    ? resolveHouseholdAccountRoles(accounts)
    : { taxDcaFrac: 'ACCT-TAX-02' };
  const deployAccountId = p.counterTiltAccountId || roles.taxDcaFrac || 'ACCT-TAX-02';
  const deployAccount = accounts.find(a => a && a.accountId === deployAccountId)
    || { accountId: deployAccountId, taxBucket: 'Taxable', phase0Cleared: true, fractionalSupported: true };
  const deployCash = Math.max(0, parseFloat(p.openAccountCashUsd) || 0);

  let counterTiltOrders = { orders: [], totalAllocated: 0, residualCash: deployCash };
  if (deployCash > 0 && typeof generateAccountConstrainedOrders === 'function') {
    counterTiltOrders = generateAccountConstrainedOrders({
      targetAccount: deployAccount,
      deployableCash: deployCash,
      holdings: combinedHoldings,
      txns,
      prices,
      policyParams: p.policyParams,
      isPhase4Active: Boolean(p.isPhase4Active),
      ss
    });
  }

  // 3. Annual Payroll Election % Recommendation (Set & Forget: target 70% Eq / 30% Bonds within approved menu)
  const totalComb = _calculateTotalInvestable(combinedHoldings);
  const curEqWt = totalComb > 0
    ? (['EQ_US_CORE', 'EQ_INTL_CORE', 'EQ_US_LCV', 'EQ_US_SCV', 'EQ_INTL_SCV'].reduce((s, id) => s + _getCurrentSlotMarketValue(combinedHoldings, id), 0) / totalComb)
    : 0.70;
  const bondElectionPct = curEqWt > 0.73 && approvedBonds.length > 0 ? 40 : (approvedBonds.length > 0 ? 25 : 0);
  const intlElectionPct = approvedEquities.some(e => e.ticker === 'FSPSX' || e.ticker === 'VTIAX') ? 35 : 0;
  const usElectionPct = Math.max(0, 100 - bondElectionPct - intlElectionPct);

  const electionRecommendation = [
    { ticker: primaryPayrollTicker, pct: usElectionPct, role: 'US Core S&P 500 Proxy' }
  ];
  if (intlElectionPct > 0) {
    const intlT = (approvedEquities.find(e => e.ticker === 'FSPSX' || e.ticker === 'VTIAX') || {}).ticker || 'FSPSX';
    electionRecommendation.push({ ticker: intlT, pct: intlElectionPct, role: 'International Equity Diversification' });
  }
  if (bondElectionPct > 0) {
    electionRecommendation.push({ ticker: approvedBonds[0].ticker, pct: bondElectionPct, role: 'Fixed Income Ballast' });
  }

  // 4. ENH-A4: Quarterly In-Plan 401(k) Exchange Tickets (prohibited wash-conflict exchanges + drift beyond open-account counter-tilt)
  const inPlanExchangeTickets = [];
  const primaryEmpAcctId = (employerHoldings[0] && employerHoldings[0].accountId) || 'EMPLOYER_401K';
  let empEqMv = 0;
  let empBondMv = 0;
  let empEqTicker = primaryPayrollTicker;
  let empBondTicker = (approvedBonds[0] && approvedBonds[0].ticker) || 'FXNAX';

  for (const eh of employerHoldings) {
    const tkr = String(eh.ticker || '').trim().toUpperCase();
    const mv = parseFloat(eh.marketValue) || 0;
    if (mv <= 0) continue;
    const mapped = proxyMap[tkr] || { slotId: resolveSlotIdForTicker(tkr), assetClass: 'Equity' };
    const gate = fundGateChecks.find(c => c.ticker === tkr);
    const ehAcctId = eh.accountId || primaryEmpAcctId;
    if (gate && String(gate.status).includes('PROHIBITED')) {
      inPlanExchangeTickets.push({
        accountId: ehAcctId,
        reasonCode: 'URGENT_WASH_CONFLICT_EXCHANGE',
        action: 'EXCHANGE_IN_PLAN',
        fromTicker: tkr,
        toTicker: primaryPayrollTicker,
        exchangeDollars: fromCents(toCents(mv)),
        fromPct: 100,
        toPct: 100,
        taxImpact: '$0.00 (Tax-Deferred In-Plan Exchange)',
        instruction: `[${ehAcctId}] EXCHANGE 100% ${tkr} ($${Math.round(mv).toLocaleString()}) -> ${primaryPayrollTicker} inside 401(k) (Zero tax impact; eliminates Taxable wash-sale index conflict)`
      });
    }
    if (mapped.assetClass === 'Fixed Income' || String(mapped.slotId).startsWith('FI_')) {
      empBondMv += mv;
      empBondTicker = tkr;
    } else {
      empEqMv += mv;
      if (!gate || gate.status === 'APPROVED') empEqTicker = tkr;
    }
  }

  const openOrdersEqUsd = (counterTiltOrders.orders || [])
    .filter(o => String(o.slotId || '').startsWith('EQ_'))
    .reduce((s, o) => s + (parseFloat(o.estDollars !== undefined ? o.estDollars : o.dollars) || 0), 0);
  const totalPostTilt = totalComb + (counterTiltOrders.totalAllocated || 0);
  const curEqMv = ['EQ_US_CORE', 'EQ_INTL_CORE', 'EQ_US_LCV', 'EQ_US_SCV', 'EQ_INTL_SCV']
    .reduce((s, id) => s + _getCurrentSlotMarketValue(combinedHoldings, id), 0);
  const postTiltEqWt = totalPostTilt > 0 ? ((curEqMv + openOrdersEqUsd) / totalPostTilt) : 0.70;
  const targetEqWt = (typeof getPolicyParam === 'function' ? parseFloat(getPolicyParam(p.policyParams, 'TARGET_EQUITY_WT', 0.70)) : 0.70) || 0.70;
  const absBand = (typeof getPolicyParam === 'function' ? parseFloat(getPolicyParam(p.policyParams, 'ABS_ASSET_CLASS_BAND', 0.05)) : 0.05) || 0.05;

  if (employerTotalMv > 0 && approvedBonds.length > 0 && (Math.abs(postTiltEqWt - targetEqWt) > absBand || Boolean(p.requestQuarterlyInPlanRebalance))) {
    const eqDeltaNeeded = (targetEqWt - postTiltEqWt) * totalPostTilt;
    if (eqDeltaNeeded < -500 && empEqMv >= 500) {
      const shiftUsd = Math.min(Math.abs(eqDeltaNeeded), empEqMv);
      if (shiftUsd >= 500 && (shiftUsd / employerTotalMv) >= 0.05) {
        const targetBondPct = Math.round(((empBondMv + shiftUsd) / employerTotalMv) * 100);
        const targetEqPct = Math.max(0, 100 - targetBondPct);
        inPlanExchangeTickets.push({
          accountId: primaryEmpAcctId,
          reasonCode: 'IN_PLAN_DRIFT_REBALANCE',
          action: 'EXCHANGE_IN_PLAN',
          fromTicker: empEqTicker,
          toTicker: empBondTicker,
          exchangeDollars: fromCents(toCents(shiftUsd)),
          targetEqPctInPlan: targetEqPct,
          targetBondPctInPlan: targetBondPct,
          taxImpact: '$0.00 (Tax-Deferred In-Plan Exchange)',
          instruction: `[${primaryEmpAcctId}] QUARTERLY IN-PLAN REBALANCE: Exchange $${Math.round(shiftUsd).toLocaleString()} ${empEqTicker} -> ${empBondTicker} (Target in-plan mix: ${targetEqPct}% Eq / ${targetBondPct}% FI; restores household equity toward ${(targetEqWt * 100).toFixed(0)}%)`
        });
      }
    } else if (eqDeltaNeeded > 500 && empBondMv >= 500) {
      const shiftUsd = Math.min(eqDeltaNeeded, empBondMv);
      if (shiftUsd >= 500 && (shiftUsd / employerTotalMv) >= 0.05) {
        const targetEqPct = Math.round(((empEqMv + shiftUsd) / employerTotalMv) * 100);
        const targetBondPct = Math.max(0, 100 - targetEqPct);
        inPlanExchangeTickets.push({
          accountId: primaryEmpAcctId,
          reasonCode: 'IN_PLAN_DRIFT_REBALANCE',
          action: 'EXCHANGE_IN_PLAN',
          fromTicker: empBondTicker,
          toTicker: empEqTicker,
          exchangeDollars: fromCents(toCents(shiftUsd)),
          targetEqPctInPlan: targetEqPct,
          targetBondPctInPlan: targetBondPct,
          taxImpact: '$0.00 (Tax-Deferred In-Plan Exchange)',
          instruction: `[${primaryEmpAcctId}] QUARTERLY IN-PLAN REBALANCE: Exchange $${Math.round(shiftUsd).toLocaleString()} ${empBondTicker} -> ${empEqTicker} (Target in-plan mix: ${targetEqPct}% Eq / ${targetBondPct}% FI; restores household equity toward ${(targetEqWt * 100).toFixed(0)}%)`
        });
      }
    }
  }

  return {
    employerTotalMv: fromCents(toCents(employerTotalMv)),
    biweeklyContributionUsd: biweeklyUsd,
    annualPayrollInflow,
    projectedPayrollAddUsd,
    fundGateChecks,
    combinedEqWeightPct: Number((curEqWt * 100).toFixed(2)),
    postCounterTiltEqWeightPct: Number((postTiltEqWt * 100).toFixed(2)),
    counterTiltAccountId: deployAccount.accountId,
    counterTiltOrders,
    electionRecommendation,
    inPlanRebalanceRequired: inPlanExchangeTickets.length > 0,
    inPlanExchangeTickets,
    biweeklyManualTradesNeeded: 0,
    summary: `401(k) Autopilot ($${biweeklyUsd.toFixed(0)}/biweekly = $${annualPayrollInflow.toLocaleString()}/yr): 0 biweekly manual trades needed | Annual Election: ${electionRecommendation.map(e => `${e.pct}% ${e.ticker}`).join(' / ')} | Counter-Tilt Orders: ${(counterTiltOrders.orders || []).length}${inPlanExchangeTickets.length > 0 ? ' | In-Plan Exchanges: ' + inPlanExchangeTickets.length : ''}`
  };
}

// =========================================================================
// FEAT-22: TAX-BUDGETED TAXABLE REBALANCE SOLVER (POST-QUALIFIED PASS)
// =========================================================================

/**
 * Solves optimal Taxable lot sales & partner-safe reinvestments AFTER running FEAT-06 Qualified pass first,
 * respecting LTCG_ANNUAL_BUDGET, 60-day near-LT hold guard, FEAT-13 § 1014 Step-Up shield,
 * FEAT-08 30d wash-sale exclusions, SAFE_MODE, and ENH-B1 safety validation.
 */
function solveTaxBudgetedTaxableRebalance(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const safeMode = Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0 ? p.accounts : (CONFIG.DEFAULT_ACCOUNTS || []);
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const tpRes = (typeof _resolvePackForPlanner === 'function')
    ? _resolvePackForPlanner(p, hh, { policyParams, ss })
    : (() => {
      const yr = String(p.planningTaxYear || p.taxYear || (typeof resolveActiveTaxYear === 'function' ? resolveActiveTaxYear({ planningTaxYear: p.planningTaxYear || p.taxYear, asOfDate: p.asOfDate, householdConfig: hh }).activeTaxYear : '2026'));
      const rtp = typeof resolveStatutoryTaxPack === 'function' ? resolveStatutoryTaxPack(yr, { policyParams, ss }) : { paused: false, status: 'SYNTHETIC', pack: {} };
      return { yrInfo: { activeTaxYear: yr, taxYearSettingStale: false, warningMessage: '' }, resolvedTp: rtp, pack: p.taxPack || rtp.pack || {} };
    })();
  const { yrInfo, resolvedTp, pack } = tpRes;
  if (resolvedTp && resolvedTp.paused && !p.taxPack) {
    return {
      status: 'TAX_PACK_MISSING_FOR_YEAR',
      blockedBySafeMode: false,
      activeTaxYear: yrInfo.activeTaxYear,
      taxPackStatus: resolvedTp.status,
      selectedSales: [],
      reinvestBuys: [],
      blockedTickets: [],
      proceedsByAccount: {},
      reinvestedByAccount: {},
      skippedNearLtLots: [],
      skippedStepUpLots: [],
      skippedWashLots: [],
      realizedGainUsd: 0,
      netShortTermGainLossUsd: 0,
      netLongTermGainLossUsd: 0,
      netTaxableStGainUsd: 0,
      netTaxableLtGainUsd: 0,
      estimatedTaxUsd: 0,
      driftBeforePct: 0,
      driftAfterPct: 0,
      summary: `TAX PACK PAUSED (${yrInfo.activeTaxYear}): Statutory tax pack missing; Taxable rebalancing paused until tax pack is loaded.`
    };
  }
  const rates = typeof resolveHouseholdTaxRates === 'function' ? resolveHouseholdTaxRates(hh, pack) : { combinedLtcgRate: 0.188, combinedOrdRate: 0.24, fedOrdRate: 0.24, niitRate: 0.038 };
  const stLtGapDays = p.stLtGapDays !== undefined ? Math.max(0, parseInt(p.stLtGapDays, 10) || 0) : (parseInt(getPolicyParam(policyParams, 'TAXABLE_REBAL_ST_LT_GAP_DAYS', 60), 10) || 60);
  const minTradeUsd = p.minTradeUsd !== undefined ? Math.max(10, parseFloat(p.minTradeUsd) || 250) : 250;
  const driftPenaltyLambda = p.driftPenaltyLambda !== undefined ? Math.max(0, parseFloat(p.driftPenaltyLambda) || 1.0) : 1.0;

  if (safeMode) {
    return {
      blockedBySafeMode: true,
      selectedSales: [],
      reinvestBuys: [],
      blockedTickets: [],
      proceedsByAccount: {},
      reinvestedByAccount: {},
      skippedNearLtLots: [],
      skippedStepUpLots: [],
      skippedWashLots: [],
      realizedGainUsd: 0,
      estimatedTaxUsd: 0,
      driftBeforePct: 0,
      driftAfterPct: 0,
      summary: 'SAFE_MODE ACTIVE: Taxable rebalancing sales are paused ($0 Taxable trades generated).'
    };
  }

  const qualPass = typeof solveQualifiedRebalanceTrades === 'function'
    ? solveQualifiedRebalanceTrades(holdings, accounts, {
      isPhase4Active: Boolean(p.isPhase4Active),
      txns,
      policyParams,
      ytdRealizedGains: p.ytdRealizedGains,
      householdCfg: hh,
      taxPack: pack,
      prices: p.prices,
      ss
    })
    : { trades: [] };

  const totalInv = _calculateTotalInvestable(holdings);
  const slotMv = {};
  for (const s of CONFIG.STRATEGY_MATRIX) slotMv[s.slotId] = 0;
  for (const h of holdings) {
    if (!h) continue;
    const b = normalizeTaxBucket(h.taxBucket);
    if (!['Taxable', 'Tax-Deferred', 'Tax-Free'].includes(b)) continue;
    const sId = h.slotId || (typeof resolveSlotIdForTicker === 'function' ? resolveSlotIdForTicker(h.ticker) : '');
    if (slotMv[sId] !== undefined) slotMv[sId] += (parseFloat(h.marketValue) || 0);
  }
  const slotMvPreQual = Object.assign({}, slotMv);
  for (const qt of (qualPass.trades || [])) {
    if (!qt || slotMv[qt.slotId] === undefined) continue;
    if (qt.action === 'SELL') slotMv[qt.slotId] = Math.max(0, slotMv[qt.slotId] - (qt.estDollars || 0));
    else if (qt.action === 'BUY') slotMv[qt.slotId] += (qt.estDollars || 0);
  }

  const maxAbsDriftPct = (m) => {
    if (totalInv <= 0) return 0;
    let mx = 0;
    for (const s of CONFIG.STRATEGY_MATRIX) {
      const diff = Math.abs(((m[s.slotId] || 0) / totalInv) - s.pctPortfolio);
      if (diff > mx) mx = diff;
    }
    return Number((mx * 100).toFixed(2));
  };
  const calcL2Drift = (m) => {
    if (totalInv <= 0) return 0;
    return CONFIG.STRATEGY_MATRIX.reduce((acc, s) => acc + Math.pow(((m[s.slotId] || 0) / totalInv) - s.pctPortfolio, 2), 0);
  };

  const preQualifiedMaxDriftPct = maxAbsDriftPct(slotMvPreQual);
  const driftBeforePct = maxAbsDriftPct(slotMv);
  const ltcgInfo = typeof computeRemainingLtcgBudget === 'function'
    ? computeRemainingLtcgBudget(policyParams, txns, { taxYear: p.taxYear, ytdRealizedGains: p.ytdRealizedGains })
    : { annualBudget: 26600, remainingBudget: 26600 };
  const initialGainBudgetUsd = p.annualTaxBudget !== undefined
    ? Math.max(0, parseFloat(p.annualTaxBudget) || 0)
    : Math.max(0, ltcgInfo.remainingBudget !== undefined ? ltcgInfo.remainingBudget : 26600);
  let remainingGainBudget = initialGainBudgetUsd;

  const overweightRem = {};
  const underweightNeed = {};
  for (const s of CONFIG.STRATEGY_MATRIX) {
    const tgt = s.pctPortfolio * totalInv;
    overweightRem[s.slotId] = Math.max(0, (slotMv[s.slotId] || 0) - tgt);
    underweightNeed[s.slotId] = Math.max(0, tgt - (slotMv[s.slotId] || 0));
  }

  const taxHoldings = holdings.filter(h =>
    h && normalizeTaxBucket(h.taxBucket) === 'Taxable' &&
    (parseFloat(h.shares) || 0) > 0 &&
    !String(h.ticker || '').toUpperCase().startsWith('CASH_')
  );

  // FEAT-13 § 1014 Step-Up Shield
  const stepUpEval = typeof evaluateStepUpInBasisShield === 'function'
    ? evaluateStepUpInBasisShield({ holdings: taxHoldings, accounts, householdCfg: hh, policyParams, ss })
    : { lockedLotIds: [] };
  const lockedStepUpSet = new Set(stepUpEval.lockedLotIds || []);

  // FEAT-08 30-day Buy Equivalence Window (any account)
  const eqClassOf = (tkr) => (CONFIG.INDEX_EQUIVALENCE_CLASSES && CONFIG.INDEX_EQUIVALENCE_CLASSES[String(tkr || '').toUpperCase()]) || String(tkr || '').toUpperCase();
  const recentBuyFamilies = new Set(
    txns
      .filter(t => t && ['BUY', 'REINVEST'].includes(String(t.type || t.txnType || '').toUpperCase()) && (t.daysSinceTrade === undefined || t.daysSinceTrade <= 30))
      .map(t => eqClassOf(t.ticker))
  );

  const skippedNearLtLots = [];
  const skippedStepUpLots = [];
  const skippedWashLots = [];
  const blockedTickets = [];
  const candidates = [];

  for (const h of taxHoldings) {
    const sId = h.slotId || (typeof resolveSlotIdForTicker === 'function' ? resolveSlotIdForTicker(h.ticker) : '');
    if (!overweightRem[sId] || overweightRem[sId] < minTradeUsd) continue;
    const tkr = String(h.ticker || '').trim().toUpperCase();
    const mv = Math.max(0, parseFloat(h.marketValue) || 0);
    const shares = Math.max(0, parseFloat(h.shares) || 0);
    const pxRes = typeof resolveTickerPriceStrict === 'function'
      ? resolveTickerPriceStrict(tkr, { prices: p.prices, quotes: p.quotes, holdings, ss })
      : { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
    if (!pxRes || !pxRes.ok || !(pxRes.price > 0)) {
      blockedTickets.push({
        accountId: h.accountId,
        slotId: sId,
        ticker: tkr,
        lotId: h.lotId,
        action: 'SELL',
        blocked: true,
        reason: `PRICE_UNAVAILABLE: Missing or non-positive execution price for ${tkr}`,
        violations: ['PRICE_UNAVAILABLE']
      });
      continue;
    }
    const px = pxRes.price;
    const pxSrc = pxRes.source || 'EXPLICIT_PRICE';
    const basis = h.costBasis !== undefined ? parseFloat(h.costBasis) : mv;
    const gl = mv - basis;
    const daysHeld = h.daysHeld !== undefined ? parseFloat(h.daysHeld) : 400;
    const isLt = daysHeld > 365;
    const daysToLt = isLt ? 0 : Math.max(1, 366 - daysHeld);

    if (lockedStepUpSet.has(h.lotId)) {
      skippedStepUpLots.push({ lotId: h.lotId, ticker: tkr, unrealizedGain: fromCents(toCents(gl)), reason: 'IRC § 1014 Step-Up Shield Locked' });
      continue;
    }
    if (gl < 0 && recentBuyFamilies.has(eqClassOf(tkr))) {
      skippedWashLots.push({ lotId: h.lotId, ticker: tkr, unrealizedLoss: fromCents(toCents(gl)), reason: '30d FEAT-08 Purchase Wash Block' });
      continue;
    }
    if (!isLt && gl > 0 && daysToLt <= stLtGapDays && !p.forceNearLtOverride) {
      skippedNearLtLots.push({
        lotId: h.lotId,
        ticker: tkr,
        acquisitionDate: h.acquisitionDate || '',
        daysHeld,
        daysToLt,
        unrealizedGain: fromCents(toCents(gl)),
        reason: `${tkr} lot ${h.acquisitionDate || h.lotId} (${daysToLt}d to LT)`
      });
      continue;
    }

    const effRate = isLt ? (rates.combinedLtcgRate || 0.188) : (rates.combinedOrdRate || 0.278);
    const taxCostTotal = gl * effRate;
    const taxCostPerDollar = mv > 0 ? (taxCostTotal / mv) : 0;
    const gainPerDollar = mv > 0 ? (gl / mv) : 0;
    const acctObj = accounts.find(a => a && a.accountId === h.accountId) || { accountId: h.accountId, custodian: 'Fidelity', fractionalSupported: true };
    const supportsFrac = acctObj.fractionalSupported !== undefined ? Boolean(acctObj.fractionalSupported) : true;

    candidates.push({
      lot: h,
      lotId: h.lotId,
      accountId: h.accountId,
      ticker: tkr,
      slotId: sId,
      shares,
      price: px,
      priceSource: pxSrc,
      marketValue: mv,
      costBasis: basis,
      unrealizedGL: gl,
      isLongTerm: isLt,
      daysHeld,
      effRate,
      taxCostPerDollar,
      gainPerDollar,
      supportsFractional: supportsFrac
    });
  }

  // Greedy Priority: Loss lots first (lowest/most-negative taxCostPerDollar), then lowest taxCostPerDollar gain lots
  candidates.sort((a, b) => {
    const aLoss = a.unrealizedGL < 0 ? 0 : 1;
    const bLoss = b.unrealizedGL < 0 ? 0 : 1;
    if (aLoss !== bLoss) return aLoss - bLoss;
    return a.taxCostPerDollar - b.taxCostPerDollar;
  });

  const validateSingleOrder = (order, availCashMap) => {
    if (typeof validateTradeTicketBundle !== 'function') return { passed: true, violations: [] };
    return validateTradeTicketBundle({
      sourceEngine: 'TAXABLE_REBALANCE_SOLVER',
      orders: [order],
      accounts,
      holdings,
      txns,
      policyParams,
      safeMode,
      isPhase4Active: Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', true)),
      specIdAudit: p.specIdAudit,
      reconBlockActive: Boolean(p.reconBlockActive),
      partnerVerification: p.partnerVerification,
      availCashByAcct: availCashMap,
      ss
    });
  };

  const selectedSales = [];
  const soldLotIds = new Set();
  const soldLossFamilies = new Set();
  let realizedGainUsd = 0;
  let realizedStGainLossUsd = 0;
  let realizedLtGainLossUsd = 0;
  let estimatedTaxUsd = 0;
  let cashGeneratedUsd = 0;

  for (const c of candidates) {
    const slotRoom = overweightRem[c.slotId] || 0;
    if (slotRoom < minTradeUsd) continue;

    let maxDollarSale = Math.min(c.marketValue, slotRoom);
    if (c.gainPerDollar > 0) {
      if (remainingGainBudget <= 1) continue;
      maxDollarSale = Math.min(maxDollarSale, remainingGainBudget / c.gainPerDollar);
    }
    if (maxDollarSale < minTradeUsd || c.price <= 0) continue;

    let sellShares = c.supportsFractional
      ? Math.min(c.shares, Number((maxDollarSale / c.price).toFixed(4)))
      : Math.min(c.shares, Math.floor(maxDollarSale / c.price));
    if (sellShares <= 0) continue;

    const sellProceeds = fromCents(toCents(sellShares * c.price));
    if (sellProceeds < minTradeUsd) continue;
    const shareFrac = c.shares > 0 ? Math.min(1, sellShares / c.shares) : 0;
    const sellGain = fromCents(toCents(c.unrealizedGL * shareFrac));
    const sellTax = fromCents(toCents(Math.max(0, sellGain) * c.effRate));

    if (sellGain > 0 && sellGain > remainingGainBudget + 0.5) continue;

    const sellSafety = validateSingleOrder({
      accountId: c.accountId,
      taxBucket: 'Taxable',
      action: 'SELL',
      ticker: c.ticker,
      slotId: c.slotId,
      shares: sellShares,
      price: c.price,
      priceSource: c.priceSource,
      estProceeds: sellProceeds
    });
    if (!sellSafety.passed) {
      blockedTickets.push({
        accountId: c.accountId,
        slotId: c.slotId,
        ticker: c.ticker,
        lotId: c.lotId,
        action: 'SELL',
        blocked: true,
        reason: sellSafety.violations.map(v => `${v.code}: ${v.message}`).join('; '),
        violations: sellSafety.violations.map(v => v.code)
      });
      continue;
    }

    soldLotIds.add(c.lotId);
    if (sellGain < 0) soldLossFamilies.add(eqClassOf(c.ticker));
    overweightRem[c.slotId] = Math.max(0, fromCents(toCents(overweightRem[c.slotId] - sellProceeds)));
    slotMv[c.slotId] = Math.max(0, fromCents(toCents(slotMv[c.slotId] - sellProceeds)));
    remainingGainBudget = fromCents(toCents(remainingGainBudget - sellGain));
    realizedGainUsd = fromCents(toCents(realizedGainUsd + sellGain));
    if (c.isLongTerm) {
      realizedLtGainLossUsd = fromCents(toCents(realizedLtGainLossUsd + sellGain));
    } else {
      realizedStGainLossUsd = fromCents(toCents(realizedStGainLossUsd + sellGain));
    }
    estimatedTaxUsd = fromCents(toCents(estimatedTaxUsd + sellTax));
    cashGeneratedUsd = fromCents(toCents(cashGeneratedUsd + sellProceeds));

    selectedSales.push({
      accountId: c.accountId,
      ticker: c.ticker,
      slotId: c.slotId,
      action: 'SELL',
      lotId: c.lotId,
      acquisitionDate: c.lot.acquisitionDate || '',
      holdingPeriod: c.isLongTerm ? 'Long-Term' : 'Short-Term',
      shares: sellShares,
      price: c.price,
      priceSource: c.priceSource,
      proceedsUsd: sellProceeds,
      realizedGainUsd: sellGain,
      estimatedTaxUsd: sellTax,
      partialSlice: sellShares < c.shares - 0.0001,
      safetyCheck: sellSafety,
      ticketText: `SELL ${sellShares} ${c.ticker} ${c.accountId} -> SpecID ${c.lot.acquisitionDate || c.lotId} lot (${c.unrealizedGL < 0 ? 'loss' : 'gain'} ${sellGain >= 0 ? '$' : '-$'}${Math.abs(Math.round(sellGain)).toLocaleString()}, ${c.isLongTerm ? 'LT' : 'ST'})`
    });
  }

  // 1-Pass Deterministic Local Search: Swap any partial gain sale for an unselected lower-gain overweight lot if L2 drift strictly improves
  const unselected = candidates.filter(c => !soldLotIds.has(c.lotId) && c.gainPerDollar > 0 && (overweightRem[c.slotId] || 0) >= minTradeUsd);
  for (let idx = 0; idx < selectedSales.length && unselected.length > 0; idx++) {
    const cur = selectedSales[idx];
    if (cur.realizedGainUsd <= 0 || !cur.partialSlice) continue;
    const alt = unselected.find(u => u.gainPerDollar < (cur.realizedGainUsd / Math.max(1, cur.proceedsUsd)) && u.marketValue >= cur.proceedsUsd);
    if (!alt) continue;
    const newShares = alt.supportsFractional ? Number((cur.proceedsUsd / alt.price).toFixed(4)) : Math.floor(cur.proceedsUsd / alt.price);
    const newProceeds = fromCents(toCents(newShares * alt.price));
    if (newShares <= 0 || newProceeds < minTradeUsd) continue;
    const altSafety = validateSingleOrder({
      accountId: alt.accountId,
      taxBucket: 'Taxable',
      action: 'SELL',
      ticker: alt.ticker,
      slotId: alt.slotId,
      shares: newShares,
      price: alt.price,
      priceSource: alt.priceSource,
      estProceeds: newProceeds
    });
    if (!altSafety.passed) continue;

    const testMap = Object.assign({}, slotMv);
    testMap[cur.slotId] += cur.proceedsUsd;
    testMap[alt.slotId] = Math.max(0, testMap[alt.slotId] - newProceeds);
    if (calcL2Drift(testMap) * driftPenaltyLambda < calcL2Drift(slotMv) * driftPenaltyLambda - 1e-6) {
      slotMv[cur.slotId] += cur.proceedsUsd;
      slotMv[alt.slotId] = Math.max(0, slotMv[alt.slotId] - newProceeds);
      const newGain = fromCents(toCents(newProceeds * alt.gainPerDollar));
      const newTax = fromCents(toCents(Math.max(0, newGain) * alt.effRate));
      realizedGainUsd = fromCents(toCents(realizedGainUsd - cur.realizedGainUsd + newGain));
      if (cur.holdingPeriod === 'Long-Term') {
        realizedLtGainLossUsd = fromCents(toCents(realizedLtGainLossUsd - cur.realizedGainUsd));
      } else {
        realizedStGainLossUsd = fromCents(toCents(realizedStGainLossUsd - cur.realizedGainUsd));
      }
      if (alt.isLongTerm) {
        realizedLtGainLossUsd = fromCents(toCents(realizedLtGainLossUsd + newGain));
      } else {
        realizedStGainLossUsd = fromCents(toCents(realizedStGainLossUsd + newGain));
      }
      estimatedTaxUsd = fromCents(toCents(estimatedTaxUsd - cur.estimatedTaxUsd + newTax));
      cashGeneratedUsd = fromCents(toCents(cashGeneratedUsd - cur.proceedsUsd + newProceeds));
      selectedSales[idx] = Object.assign({}, cur, {
        accountId: alt.accountId,
        ticker: alt.ticker,
        slotId: alt.slotId,
        lotId: alt.lotId,
        acquisitionDate: alt.lot.acquisitionDate || '',
        holdingPeriod: alt.isLongTerm ? 'Long-Term' : 'Short-Term',
        shares: newShares,
        price: alt.price,
        priceSource: alt.priceSource,
        proceedsUsd: newProceeds,
        realizedGainUsd: newGain,
        estimatedTaxUsd: newTax,
        partialSlice: newShares < alt.shares - 0.0001,
        safetyCheck: altSafety,
        ticketText: `SELL ${newShares} ${alt.ticker} ${alt.accountId} -> SpecID ${alt.lot.acquisitionDate || alt.lotId} lot (gain $${Math.round(newGain).toLocaleString()}, ${alt.isLongTerm ? 'LT' : 'ST'})`
      });
    }
  }

  // Track proceeds strictly per accountId so buys in each account stay capped by that account's proceeds
  const proceedsByAccount = {};
  for (const s of selectedSales) {
    if (!s || !s.accountId) continue;
    proceedsByAccount[s.accountId] = fromCents(toCents((proceedsByAccount[s.accountId] || 0) + (s.proceedsUsd || 0)));
  }

  // Reinvest sale proceeds per account across underweight Taxable slots without crossing wash/location/ENH-B1 guards
  const reinvestBuys = [];
  const reinvestedByAccount = {};
  const isPhase4Active = Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', true));
  const underwaterLimit = parseFloat(getPolicyParam(policyParams, 'UNDERWATER_LOT_ROUTING_PCT', -0.050));
  const dflvOk = Boolean(getPolicyParam(policyParams, 'DFLV_VERIFIED', true));
  const dfsvOk = Boolean(getPolicyParam(policyParams, 'DFSV_VERIFIED', true)) && Boolean(getPolicyParam(policyParams, 'DFSV_P1_STANDIN_RETIRED', true));

  const resolveTaxableBuyTicker = (slotObj) => {
    if (!slotObj) return null;
    if (['FI_TREAS', 'FI_TIPS'].includes(slotObj.slotId)) return null;
    let baseTkr = slotObj.primaryTicker;
    if (slotObj.slotId === 'EQ_US_LCV') baseTkr = dflvOk ? 'DFLV' : null;
    if (slotObj.slotId === 'EQ_US_SCV') baseTkr = dfsvOk ? 'DFSV' : null;
    if (!baseTkr) return null;

    const hasUnderwaterBase = !isPhase4Active && ['VTI', 'VXUS', 'AVDV', 'DFLV', 'DFSV'].includes(baseTkr) && holdings.some(h => {
      try {
        return normalizeTaxBucket(h.taxBucket) === 'Taxable' &&
          String(h.ticker || '').toUpperCase() === baseTkr &&
          (parseFloat(h.shares) || 0) > 0 &&
          parseFloat(h.unrealizedPct) <= underwaterLimit;
      } catch (e) { return false; }
    });

    if (soldLossFamilies.has(eqClassOf(baseTkr)) || hasUnderwaterBase) {
      const candidatesRing = [slotObj.primaryPartner, slotObj.secondaryPartner].filter(pt => pt && pt !== 'TBD' && pt !== 'N/A' && !pt.includes('+'));
      const verifiedPartner = candidatesRing.find(pt => typeof isPartnerVerified !== 'function' || isPartnerVerified(pt, policyParams, p.partnerVerification));
      return verifiedPartner || null;
    }
    return baseTkr;
  };

  const remUnderweightBySlot = Object.assign({}, underweightNeed);
  for (const [acctId, acctProceeds] of Object.entries(proceedsByAccount)) {
    if (acctProceeds < minTradeUsd) continue;
    const acctObj = accounts.find(a => a && a.accountId === acctId)
      || (CONFIG.DEFAULT_ACCOUNTS || []).find(a => a && a.accountId === acctId)
      || { accountId: acctId, taxBucket: 'Taxable', fractionalSupported: false, phase0Cleared: true };
    const buyFrac = acctObj.fractionalSupported !== undefined ? Boolean(acctObj.fractionalSupported) : false;

    const eligibleSlots = CONFIG.STRATEGY_MATRIX
      .map(s => ({ slot: s, ticker: resolveTaxableBuyTicker(s), need: remUnderweightBySlot[s.slotId] || 0 }))
      .filter(x => x.ticker && x.need >= minTradeUsd)
      .sort((a, b) => b.need - a.need);

    const totalEligibleUw = eligibleSlots.reduce((sum, x) => sum + x.need, 0);
    if (totalEligibleUw < minTradeUsd) continue;

    let acctSpent = 0;
    for (const item of eligibleSlots) {
      const s = item.slot;
      const acctRemCash = fromCents(toCents(acctProceeds - acctSpent));
      if (acctRemCash < minTradeUsd) break;
      const curNeed = remUnderweightBySlot[s.slotId] || 0;
      if (curNeed < minTradeUsd) continue;

      let alloc = Math.min(acctRemCash, curNeed, fromCents(toCents(acctProceeds * (item.need / totalEligibleUw))));
      if (alloc < minTradeUsd && Math.min(acctRemCash, curNeed) >= minTradeUsd) {
        alloc = Math.min(acctRemCash, curNeed);
      }
      if (alloc < minTradeUsd) continue;

      const pxRes = typeof resolveTickerPriceStrict === 'function'
        ? resolveTickerPriceStrict(item.ticker, { prices: p.prices, quotes: p.quotes, holdings, ss })
        : { ok: false, price: 0, source: 'PRICE_UNAVAILABLE' };
      if (!pxRes || !pxRes.ok || !(pxRes.price > 0)) {
        blockedTickets.push({
          accountId: acctId,
          slotId: s.slotId,
          ticker: item.ticker,
          action: 'BUY',
          orderDollars: alloc,
          blocked: true,
          reason: `PRICE_UNAVAILABLE: Missing or non-positive execution price for ${item.ticker} in ${acctId}`,
          violations: ['PRICE_UNAVAILABLE']
        });
        continue;
      }

      const px = pxRes.price;
      const bSh = buyFrac ? Math.floor((alloc / px) * 10000) / 10000 : Math.floor(alloc / px);
      if (bSh <= 0) continue;
      const dollars = fromCents(toCents(bSh * px));
      if (dollars < minTradeUsd || dollars > acctRemCash) continue;

      const buySafety = validateSingleOrder({
        accountId: acctId,
        taxBucket: 'Taxable',
        action: 'BUY',
        ticker: item.ticker,
        slotId: s.slotId,
        shares: bSh,
        price: px,
        priceSource: pxRes.source || 'EXPLICIT_PRICE',
        orderDollars: dollars,
        slotGap: curNeed
      }, { [acctId]: acctRemCash });
      if (!buySafety.passed) {
        blockedTickets.push({
          accountId: acctId,
          slotId: s.slotId,
          ticker: item.ticker,
          action: 'BUY',
          shares: bSh,
          orderDollars: dollars,
          blocked: true,
          reason: buySafety.violations.map(v => `${v.code}: ${v.message}`).join('; '),
          violations: buySafety.violations.map(v => v.code)
        });
        continue;
      }

      acctSpent = fromCents(toCents(acctSpent + dollars));
      reinvestedByAccount[acctId] = acctSpent;
      remUnderweightBySlot[s.slotId] = Math.max(0, fromCents(toCents(curNeed - dollars)));
      slotMv[s.slotId] += dollars;
      reinvestBuys.push({
        accountId: acctId,
        slotId: s.slotId,
        ticker: item.ticker,
        action: 'BUY',
        shares: bSh,
        price: px,
        priceSource: pxRes.source || 'EXPLICIT_PRICE',
        orderDollars: dollars,
        safetyCheck: buySafety
      });
    }
  }

  const driftAfterPct = maxAbsDriftPct(slotMv);
  // R312-09 / IRC § 1222 ST/LT gain & loss netting before tax estimate
  let netTaxableStGainUsd = 0;
  let netTaxableLtGainUsd = 0;
  if (realizedStGainLossUsd < 0 && realizedLtGainLossUsd > 0) {
    netTaxableLtGainUsd = Math.max(0, fromCents(toCents(realizedLtGainLossUsd + realizedStGainLossUsd)));
  } else if (realizedLtGainLossUsd < 0 && realizedStGainLossUsd > 0) {
    netTaxableStGainUsd = Math.max(0, fromCents(toCents(realizedStGainLossUsd + realizedLtGainLossUsd)));
  } else {
    netTaxableStGainUsd = Math.max(0, realizedStGainLossUsd);
    netTaxableLtGainUsd = Math.max(0, realizedLtGainLossUsd);
  }
  const stTaxRate = rates.combinedOrdRate || 0.24;
  const ltTaxRate = rates.combinedLtcgRate || 0.188;
  const netRealizedTaxableLossOffset = Math.max(0, fromCents(toCents(-realizedGainUsd)));
  const estTaxFinal = realizedGainUsd <= 0
    ? 0
    : fromCents(toCents(netTaxableStGainUsd * stTaxRate + netTaxableLtGainUsd * ltTaxRate));
  const saleDesc = selectedSales.map(s => s.ticketText).join(' | ');
  const skipDesc = skippedNearLtLots.length > 0 ? ` | Skipped: ${skippedNearLtLots.map(x => x.reason).join(', ')}` : '';
  const blkDesc = blockedTickets.length > 0 ? ` | Blocked: ${blockedTickets.length} ticket(s)` : '';
  const summary = `TAXABLE REBALANCE (after Qualified pass): ${selectedSales.length} Sale(s)${saleDesc ? ` (${saleDesc})` : ''} | Drift ${driftBeforePct}% -> ${driftAfterPct}% | Gain $${Math.round(realizedGainUsd).toLocaleString()} of $${Math.round(initialGainBudgetUsd).toLocaleString()} budget (Tax $${Math.round(estTaxFinal).toLocaleString()})${skipDesc}${blkDesc}`;
  const scrub = (t) => (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(t) : t);
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(scrub(summary)) : { clean: true };

  return {
    blockedBySafeMode: false,
    activeTaxYear: yrInfo.activeTaxYear,
    taxPackStatus: resolvedTp ? resolvedTp.status : 'SYNTHETIC',
    qualPassTradesCount: (qualPass.trades || []).length,
    preQualifiedMaxDriftPct,
    driftBeforePct,
    driftAfterPct,
    initialGainBudgetUsd,
    remainingGainBudgetUsd: remainingGainBudget,
    realizedGainUsd,
    netShortTermGainLossUsd: realizedStGainLossUsd,
    netLongTermGainLossUsd: realizedLtGainLossUsd,
    netTaxableStGainUsd,
    netTaxableLtGainUsd,
    netLossOffsetUsd: netRealizedTaxableLossOffset,
    estimatedTaxUsd: estTaxFinal,
    cashGeneratedUsd,
    proceedsByAccount,
    reinvestedByAccount,
    selectedSales,
    reinvestBuys,
    blockedTickets,
    skippedNearLtLots,
    skippedStepUpLots,
    skippedWashLots,
    summary: scrub(summary),
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

/**
 * Renders Zero-PII HTML Modal for FEAT-22 Tax-Budgeted Taxable Rebalance Solver.
 */
function renderTaxBudgetedTaxableRebalanceHtml(params) {
  const res = (params && Array.isArray(params.selectedSales)) ? params : solveTaxBudgetedTaxableRebalance(params || {});
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rows = (res.selectedSales || []).map(s => `
    <tr>
      <td style="padding:5px 8px; border:1px solid #d1d5db;">${esc(s.accountId)}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;"><strong>SELL ${s.shares} ${esc(s.ticker)}</strong></td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;">${esc(s.acquisitionDate || s.lotId)} (${esc(s.holdingPeriod)})</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(s.proceedsUsd).toLocaleString()}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(s.realizedGainUsd).toLocaleString()}</td>
    </tr>
  `).join('') || '<tr><td colspan="5" style="padding:6px 8px; color:#6b7280;">Zero Taxable sales needed after Qualified rebalance pass (or blocked by SAFE_MODE/budget).</td></tr>';

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; padding:12px; color:#111827; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${esc(CONFIG.VERSION)} &bull; Tax-Budgeted Taxable Rebalance Solver</h2>
        <div style="font-size:12px; opacity:0.9;">Drift ${res.driftBeforePct}% &rarr; ${res.driftAfterPct}% &bull; Gain $${Math.round(res.realizedGainUsd || 0).toLocaleString()} / $${Math.round(res.initialGainBudgetUsd || 0).toLocaleString()} budget</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <p style="font-size:12.5px; margin-top:0;">${esc(res.summary)}</p>
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:5px 8px; text-align:left;">Account</th><th style="padding:5px 8px; text-align:left;">Order</th><th style="padding:5px 8px; text-align:left;">SpecID Lot</th><th style="padding:5px 8px; text-align:right;">Proceeds</th><th style="padding:5px 8px; text-align:right;">Realized G/L</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, solver: res, zeroPiiClean: Boolean(leakCheck.clean) };
}

/**
 * Wave B (Truthifi-Style Portfolio Hygiene Audit):
 * Flags >25 bps non-policy expense-ratio drag (exempting IPS-approved tickers such as AVDV),
 * redundant Taxable index-equivalence tickers outside active 61-day wash transitions, and
 * idle non-Emergency cash / low-yield sweep holdings without adding external dependencies.
 */
function evaluatePortfolioHygieneAudit(params) {
  const p = params || {};
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const accounts = Array.isArray(p.accounts) ? p.accounts : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const policyParams = p.policyParams || {};
  const archetypeId = p.archetypeId || policyParams.PORTFOLIO_ARCHETYPE || policyParams.ARCHETYPE_ID || '';

  const DEFAULT_ER_MAP = {
    VTI: 0.0003, ITOT: 0.0003, SCHB: 0.0003, SPTM: 0.0003, VOO: 0.0003, SPY: 0.0009, IVV: 0.0003,
    VXUS: 0.0005, IXUS: 0.0007, VEA: 0.0003, VWO: 0.0007, SPDW: 0.0003, SPEM: 0.0007,
    AVLV: 0.0015, DFLV: 0.0022, AVUV: 0.0025, DFSV: 0.0031, AVDV: 0.0036, DISV: 0.0042, FNDC: 0.0039,
    BND: 0.0003, AGG: 0.0003, SCHR: 0.0003, VGIT: 0.0004, SCHP: 0.0004, SGOV: 0.0009,
    SWVXX: 0.0034, SPAXX: 0.0042, FDRXX: 0.0034, FXAIX: 0.00015, VTSAX: 0.0004, VTIAX: 0.0011,
    LEGACY_MF_HIGH_ER: 0.0075
  };
  const policyApprovedTickers = new Set(['VTI', 'ITOT', 'VXUS', 'AVLV', 'AVUV', 'AVDV', 'SCHR', 'SCHP', 'BND', 'AGG', 'SGOV']);
  if (typeof resolveStrategyMatrixForArchetype === 'function' && archetypeId) {
    try {
      const m = resolveStrategyMatrixForArchetype(archetypeId);
      if (Array.isArray(m)) {
        m.forEach(s => {
          if (s.primaryTicker) policyApprovedTickers.add(String(s.primaryTicker).toUpperCase());
          if (s.taxablePrimary) policyApprovedTickers.add(String(s.taxablePrimary).toUpperCase());
          if (s.qualifiedPrimary) policyApprovedTickers.add(String(s.qualifiedPrimary).toUpperCase());
        });
      }
    } catch (e) { }
  }
  const acctBucketMap = {};
  for (const a of accounts) {
    if (a && a.accountId) acctBucketMap[a.accountId] = typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(a.taxBucket || 'Taxable') : (a.taxBucket || 'Taxable');
  }
  const activeLossSaleEquivClasses = new Set();
  const eqFn = typeof getIndexEquivalenceClass === 'function' ? getIndexEquivalenceClass : (t => `SOLO_${t}`);
  for (const tx of txns) {
    if (!tx) continue;
    const tp = String(tx.type || '').toUpperCase();
    const d = Math.abs(parseFloat(tx.daysSinceTrade) || 0);
    if ((tp === 'SELL_LOSS' || tp === 'SELL_UNRECONCILED') && d <= 61 && tx.ticker) {
      activeLossSaleEquivClasses.add(eqFn(tx.ticker));
    }
  }

  const erThreshold = parseFloat(p.feeThresholdRatio) || 0.0025; // 25 bps
  const feeDragFlags = [];
  const cashSweepYieldFlags = [];
  const taxableByEquivClass = {};
  const qualAcctByEquivClass = {};
  const cashByKey = {};

  for (const h of holdings) {
    if (!h) continue;
    const tkr = String(h.ticker || '').trim().toUpperCase();
    const acctId = String(h.accountId || '').trim();
    const mv = Math.max(0, parseFloat(h.marketValue) || 0);
    const bucket = acctBucketMap[acctId] || (typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(h.taxBucket || 'Taxable') : (h.taxBucket || 'Taxable'));
    if (!tkr || bucket === 'Emergency_Reserve' || mv <= 0) continue;

    if (tkr.startsWith('CASH')) {
      if (tkr === 'CASH_P4' || tkr === 'CASH_EMERG') continue;
      const days = Math.max(0, parseFloat(h.daysHeld) || 0);
      const yld = h.sweepYieldPct !== undefined ? parseFloat(h.sweepYieldPct) : null;
      const lowYieldExplicit = yld !== null && !isNaN(yld) && yld < 0.01;
      if (mv > 1000 && (days > 5 || lowYieldExplicit)) {
        const key = `${acctId}::${tkr}`;
        if (!cashByKey[key]) {
          cashByKey[key] = { accountId: acctId, ticker: tkr, marketValueUsd: 0, maxDaysHeld: days, currentYieldPct: lowYieldExplicit ? Number((yld * 100).toFixed(2)) : 0 };
        }
        cashByKey[key].marketValueUsd += mv;
        cashByKey[key].maxDaysHeld = Math.max(cashByKey[key].maxDaysHeld, days);
      }
      continue;
    }

    // Fee drag check (exempt IPS-approved tickers unless caller marks h.forceAudit)
    const explicitEr = h.expenseRatio !== undefined ? parseFloat(h.expenseRatio) : (h.er !== undefined ? parseFloat(h.er) : NaN);
    const estEr = !isNaN(explicitEr) ? explicitEr : (DEFAULT_ER_MAP[tkr] !== undefined ? DEFAULT_ER_MAP[tkr] : NaN);
    const isPolicyExempt = policyApprovedTickers.has(tkr) && !h.forceFeeAudit;
    if (!isNaN(estEr) && estEr > erThreshold && !isPolicyExempt && mv >= 100) {
      const annualExcessFeeUsd = Number((mv * Math.max(0, estEr - 0.0005)).toFixed(2));
      feeDragFlags.push({
        accountId: acctId,
        ticker: tkr,
        taxBucket: bucket,
        marketValueUsd: Number(mv.toFixed(2)),
        expenseRatioBps: Number((estEr * 10000).toFixed(1)),
        annualExcessFeeUsd,
        note: `${tkr} (${(estEr * 100).toFixed(2)}% ER) exceeds 25 bps benchmark vs ~0.05% core ETF; estimate ~$${Math.round(annualExcessFeeUsd)}/yr excess fee.`
      });
    }

    const eqCls = eqFn(tkr);
    const targetMap = bucket === 'Taxable' ? taxableByEquivClass : qualAcctByEquivClass;
    const groupKey = bucket === 'Taxable' ? eqCls : `${acctId}::${eqCls}`;
    if (!targetMap[groupKey]) targetMap[groupKey] = { scope: bucket === 'Taxable' ? 'Taxable Household' : acctId, eqCls, tickers: {} };
    targetMap[groupKey].tickers[tkr] = (targetMap[groupKey].tickers[tkr] || 0) + mv;
  }

  const indexOverlapFlags = [];
  for (const grp of Object.values(taxableByEquivClass).concat(Object.values(qualAcctByEquivClass))) {
    const tkrs = Object.keys(grp.tickers);
    if (tkrs.length >= 2 && !activeLossSaleEquivClasses.has(grp.eqCls)) {
      const totalOverlapUsd = Number(tkrs.reduce((s, k) => s + grp.tickers[k], 0).toFixed(2));
      indexOverlapFlags.push({
        scope: grp.scope,
        equivalenceClass: grp.eqCls,
        tickers: tkrs,
        totalValueUsd: totalOverlapUsd,
        note: `Duplicate exposure across ${tkrs.join(' + ')} (${grp.eqCls}) in ${grp.scope} with no active 61d harvest transition.`
      });
    }
  }

  for (const item of Object.values(cashByKey)) {
    const curRate = item.currentYieldPct > 0 ? item.currentYieldPct / 100 : 0.0001;
    const pickupUsd = Number((item.marketValueUsd * Math.max(0, 0.040 - curRate)).toFixed(2));
    cashSweepYieldFlags.push({
      accountId: item.accountId,
      ticker: item.ticker,
      marketValueUsd: Number(item.marketValueUsd.toFixed(2)),
      maxDaysHeld: item.maxDaysHeld,
      annualYieldPickupUsd: pickupUsd,
      note: `$${Math.round(item.marketValueUsd).toLocaleString()} idle in ${item.accountId} (${item.ticker}, ${item.maxDaysHeld}d) vs 4.0% Treasury/MMF benchmark (~$${Math.round(pickupUsd)}/yr drag).`
    });
  }

  const totalAnnualizedDragUsd = Number((
    feeDragFlags.reduce((s, x) => s + x.annualExcessFeeUsd, 0) +
    cashSweepYieldFlags.reduce((s, x) => s + x.annualYieldPickupUsd, 0)
  ).toFixed(2));
  const totalFlags = feeDragFlags.length + indexOverlapFlags.length + cashSweepYieldFlags.length;
  const status = totalFlags === 0 ? 'CLEAN' : 'FINDINGS_DETECTED';
  const summary = totalFlags === 0
    ? 'Portfolio Hygiene Audit: CLEAN (0 fee-drag alerts >25 bps, 0 unexplained index overlaps, $0 stale low-yield cash).'
    : `Portfolio Hygiene Audit: ${totalFlags} finding(s) (${feeDragFlags.length} fee drag, ${indexOverlapFlags.length} overlap, ${cashSweepYieldFlags.length} cash sweep) totaling ~$${Math.round(totalAnnualizedDragUsd).toLocaleString()}/yr avoidable drag.`;

  return {
    status,
    totalFlags,
    totalAnnualizedDragUsd,
    feeDragFlags,
    indexOverlapFlags,
    cashSweepYieldFlags,
    summary
  };
}
