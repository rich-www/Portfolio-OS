/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 5: Specialized Tax, Liquidity & Horizon Planners
 *
 * Implements Section 4.7 of IPS v1.4.8 Specification:
 * - Section 4 Synthetic Pre-59.5 Fixed Income Withdrawal Swap Engine (+ Highest-Basis Lot Selector & Tax Gross-Up)
 * - December 31 Section 199A QBI / Solo 401(k) Corridor Optimizer
 * - Section 1 Contribution-Adjusted Required Real Return Solver
 * - Section 8 & 14 51.1% Taxable Capacity & Downsize Horizon Projector
 */

/**
 * Section 4 Synthetic Pre-59.5 Fixed Income Withdrawal Calculator
 * Formula: Swap$ = clip(0.70*P - E + 0.30*W, 0, W), with optional embedded-gain tax gross-up & lot selection.
 */
function calculateSyntheticWithdrawal(desiredNetCash, totalInvestable, totalEquity, taxableLotLoss, embeddedGainPct, taxableHoldings, householdCfg, taxPack) {
  const gainPct = Math.max(0, parseFloat(embeddedGainPct) || 0);
  const resolvedRates = (typeof resolveHouseholdTaxRates === 'function')
    ? resolveHouseholdTaxRates(householdCfg, taxPack)
    : null;
  const ltcgRate = resolvedRates
    ? resolvedRates.combinedLtcgRate
    : (CONFIG.PARAMS.find(p => p[0] === 'FED_LTCG_NIIT_RATE')[1] || 0.188);
  const grossSaleRequired = gainPct > 0 ? (desiredNetCash / (1 - ltcgRate * gainPct)) : desiredNetCash;
  const estimatedTaxReserve = Math.max(0, grossSaleRequired - desiredNetCash);

  const W = grossSaleRequired;
  const unclippedSwap = 0.70 * totalInvestable - totalEquity + 0.30 * W;
  const swapDollars = Math.min(W, Math.max(0, unclippedSwap));

  // Section 4 Lot Selection Order: VTI -> AVDV -> VXUS, Highest Cost Basis Per Share first
  let selectedLotSummary = 'VTI (Select Highest Cost-Basis Lot via SpecID)';
  let specIdTicket = 'NO TAXABLE POLICY LOTS AVAILABLE';
  let inferredLoss = Boolean(taxableLotLoss);

  if (Array.isArray(taxableHoldings) && taxableHoldings.length > 0) {
    const orderPriority = { 'VTI': 1, 'SCHB': 1, 'AVDV': 2, 'DISV': 2, 'VXUS': 3, 'IXUS': 3 };
    const candidates = taxableHoldings
      .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && orderPriority[h.ticker] && h.shares > 0)
      .map(h => ({
        ...h,
        priority: orderPriority[h.ticker],
        basisPerShare: h.shares > 0 ? (h.costBasis / h.shares) : 0
      }))
      .sort((a, b) => (a.priority !== b.priority) ? (a.priority - b.priority) : (b.basisPerShare - a.basisPerShare));

    if (candidates.length > 0) {
      const top = candidates[0];
      selectedLotSummary = `${top.accountId} ${top.ticker} (${top.lotId}: ${top.shares.toFixed(3)} sh @ $${top.basisPerShare.toFixed(2)} basis)`;
      let soldLegs = [];
      if (typeof generateSpecIdSaleTicket === 'function') {
        const ticketRes = generateSpecIdSaleTicket({
          mode: 'WITHDRAWAL',
          targetDollars: grossSaleRequired,
          lots: taxableHoldings
        });
        specIdTicket = ticketRes.ticketText;
        soldLegs = ticketRes.selectedLegs || [];
      }
      if (taxableLotLoss === undefined) {
        // L5: Evaluate VTI/US-Core loss across ALL selected disposal lots (and aggregate VTI position), not just top lot!
        const usCoreTwins = new Set(_getSubstantiallyIdenticalSet('VTI'));
        const anySoldVtiLoss = soldLegs.some(leg => usCoreTwins.has(String(leg.ticker || '').toUpperCase()) && leg.estGL < -0.01);
        const aggVtiLots = candidates.filter(c => usCoreTwins.has(String(c.ticker || '').toUpperCase()));
        const aggVtiNetLoss = aggVtiLots.length > 0 && aggVtiLots.reduce((s, c) => s + ((c.marketValue || 0) - (c.costBasis || 0)), 0) < -0.01;
        inferredLoss = anySoldVtiLoss || aggVtiNetLoss || (top.marketValue < top.costBasis);
      }
    }
  }

  // Section 4 / Rev. Rul. 2008-5 Loss-Pairing Filter:
  // VTI loss blocks ITOT in Qualified; VXUS/AVDV loss permits ITOT!
  const vtiLoss = taxableLotLoss !== undefined
    ? Boolean(taxableLotLoss && selectedLotSummary.includes('VTI'))
    : Boolean(inferredLoss && (selectedLotSummary.includes('VTI') || specIdTicket.includes('VTI')));
  const permittedBuyTickers = vtiLoss ? ['AVUV', 'AVLV'] : ['ITOT', 'AVUV', 'AVLV'];

  return {
    desiredNetCash: desiredNetCash,
    grossTaxableSale: grossSaleRequired,
    estimatedTaxReserve: estimatedTaxReserve,
    schrSwapDollars: swapDollars,
    selectedLotSummary: selectedLotSummary,
    specIdTicket: specIdTicket,
    permittedQualifiedBuys: permittedBuyTickers,
    blockedTickers: vtiLoss ? ['ITOT'] : []
  };
}

/**
 * Section 9 / 14 December 31 Section 199A QBI Corridor Check
 */
function evaluateSec199AQbiStrategy(projectedTaxableIncome) {
  const threshold = CONFIG.PARAMS.find(p => p[0] === 'SEC199A_SSTB_THRESHOLD')[1]; // 403,500
  const ceiling = CONFIG.PARAMS.find(p => p[0] === 'SEC199A_SSTB_CEILING')[1];     // 553,500

  if (projectedTaxableIncome < threshold) {
    return {
      corridor: 'BELOW_THRESHOLD',
      recommendation: 'EMPLOYEE DEFERRAL: ROTH (Pre-Tax saves only ~19.2% effective rate while full QBI applies)',
      action: 'ROTH'
    };
  } else if (projectedTaxableIncome <= ceiling) {
    return {
      corridor: 'SSTB_PHASE_OUT_CORRIDOR',
      recommendation: 'SSTB PHASE-OUT CORRIDOR (~32%-42%+ Marginal Rate): USE PRE-TAX TRADITIONAL TO RESTORE PHASED-OUT QBI',
      action: 'TRADITIONAL'
    };
  } else {
    return {
      corridor: 'ABOVE_CEILING',
      recommendation: 'ABOVE SSTB CEILING (QBI = $0): USE PRE-TAX TRADITIONAL (Saves Full 32%-35% Bracket)',
      action: 'TRADITIONAL'
    };
  }
}

/**
 * Section 1 Contribution-Adjusted Required Real Return Solver (Bisection Method)
 * Solves for real return r in:
 * FV(r) = P0*(1+r)^20 + Downsize*(1+r)^17 + (QualContrib + TaxContrib)*((1+r)^20 - 1)/r = CapitalTarget
 */
function solveRequiredRealReturn(capitalTarget, startingInvestable, annualQualContrib, annualTaxContrib, downsizeProceeds) {
  const P0 = startingInvestable > 0 ? startingInvestable : 1250000;
  const D = downsizeProceeds !== undefined ? downsizeProceeds : 200000;
  const C = (annualQualContrib || 0) + (annualTaxContrib || 0);

  const fvAt = (r) => {
    if (Math.abs(r) < 1e-7) return P0 + D + 20 * C;
    const g20 = Math.pow(1 + r, 20);
    const g17 = Math.pow(1 + r, 17);
    return P0 * g20 + D * g17 + C * ((g20 - 1) / r);
  };

  if (fvAt(-0.05) >= capitalTarget) return -0.05;
  let lo = -0.05;
  let hi = 0.15;
  for (let iter = 0; iter < 60; iter++) {
    const mid = 0.5 * (lo + hi);
    if (fvAt(mid) < capitalTarget) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * Taxable Capacity Horizon Projector (Section 8 & 14 - Synchronized with v1.4.8)
 * Evaluates the 51.1% capacity limit and closed-form net deposit headroom.
 */
function projectTaxableCapacityHorizon(currentTaxable, currentQualified, annualTaxContrib, annualQualContrib, downsizeProceeds) {
  let vTax = currentTaxable;
  let vQual = currentQualified;
  const capacityLimit = CONFIG.PARAMS.find(p => p[0] === 'TAXABLE_CAPACITY_LIMIT')[1] || 0.511;
  const rTax = 0.050;   // Expected real return on 100% equity
  const rQual = 0.0295; // Blended real return on Qualified pool

  const initialHeadroom = Math.max(0, (capacityLimit * (vTax + vQual) - vTax) / (1 - capacityLimit));
  if (downsizeProceeds && downsizeProceeds >= initialHeadroom) {
    return {
      yearsToCapacity: 0,
      triggerYear: new Date().getFullYear(),
      scenario: 'DOWNSIZE_BINDS_IMMEDIATELY',
      headroom: initialHeadroom,
      openItemAlert: true
    };
  }

  let years = 0;
  while (years <= 20) {
    const total = vTax + vQual;
    const share = total > 0 ? (vTax / total) : 0;
    if (share >= capacityLimit) {
      return {
        yearsToCapacity: years,
        triggerYear: new Date().getFullYear() + years,
        scenario: 'CONTRIBUTIONS',
        headroom: initialHeadroom,
        openItemAlert: years <= 2
      };
    }
    vTax = vTax * (1 + rTax) + (annualTaxContrib || 0);
    vQual = vQual * (1 + rQual) + (annualQualContrib || 0);
    years++;
  }
  return {
    yearsToCapacity: '>20',
    triggerYear: null,
    scenario: 'DOES_NOT_BIND',
    headroom: initialHeadroom,
    openItemAlert: false
  };
}

/**
 * Syncs the Highest-Basis Taxable Lot label into Tab 07 cell D5 from live Tab 03 holdings
 */
function refreshPlannersLiveLotHint() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const holdingsSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const plannerSheet = ss.getSheetByName(CONFIG.TABS.LIQUIDITY_TAX_PLANNERS);
  if (!holdingsSheet || !plannerSheet) return;

  const holdings = _getLiveHoldings(holdingsSheet);
  const netReq = parseFloat(plannerSheet.getRange('B4').getValue()) || 40000;
  const totalInv = _calculateTotalInvestable(holdings);
  const totalEq = holdings
    .filter(h => {
      const b = normalizeTaxBucket(h.taxBucket);
      return b !== 'Emergency_Reserve' && b !== 'Excluded_Hobby' && b !== 'Excluded_Satellite' &&
        (h.slotId.startsWith('EQ_') || h.slotId.startsWith('CASH_'));
    })
    .reduce((s, h) => s + h.marketValue, 0);

  const res = calculateSyntheticWithdrawal(netReq, totalInv, totalEq, undefined, 0, holdings);
  plannerSheet.getRange('D5').setValue(res.selectedLotSummary);
  plannerSheet.getRange('D9').setValue(res.specIdTicket);

  // QA-10b: Also populate live 0%-bracket Long-Term lot step-up ticket into Section 4 (C41:D41)
  if (typeof evaluateZeroPctLtcgAndRothOptimizer === 'function' && plannerSheet.getMaxRows() >= 41) {
    const ordAgi = parseFloat(plannerSheet.getRange('B34').getValue()) || 0;
    const rothConv = parseFloat(plannerSheet.getRange('B35').getValue()) || 0;
    const acaEnrolled = Boolean(plannerSheet.getRange('D34').getValue());
    const taxExemptInt = parseFloat(plannerSheet.getRange('D35').getValue()) || 0;
    const ltcgOpt = evaluateZeroPctLtcgAndRothOptimizer({
      projectedOrdinaryAgi: ordAgi,
      proposedRothConversion: rothConv,
      enrolledInAcaMarketplace: acaEnrolled,
      taxExemptInterest: taxExemptInt,
      taxableHoldings: holdings
    });
    plannerSheet.getRange('C41:D41').setValues([['Live 0% LTCG Lot Ticket:', ltcgOpt.instructionText]]);
  }
}

// ============================================================================
// WAVE 2 (v2.0.0): FEAT-05 DUAL PERFORMANCE ATTRIBUTION (TWR vs. XIRR)
// ============================================================================

/**
 * Pure Newton-Raphson + Bisection XIRR Solver on dated cash flows:
 * cashFlows = [{ date: 'YYYY-MM-DD', amount: -3500 }, ..., { date: 'YYYY-MM-DD', amount: +terminalValue }]
 */
function computeXirr(cashFlows) {
  if (!Array.isArray(cashFlows) || cashFlows.length < 2) return 0;
  const parsed = cashFlows
    .map(cf => ({ t: new Date(String(cf.date).slice(0, 10) + 'T12:00:00Z').getTime(), amt: parseFloat(cf.amount) || 0 }))
    .filter(cf => !isNaN(cf.t) && Math.abs(cf.amt) > 0.001)
    .sort((a, b) => a.t - b.t);
  if (parsed.length < 2) return 0;

  const t0 = parsed[0].t;
  const hasPos = parsed.some(p => p.amt > 0);
  const hasNeg = parsed.some(p => p.amt < 0);
  if (!hasPos || !hasNeg) return 0;

  const npv = (r) => {
    let sum = 0;
    for (const p of parsed) {
      const yrs = (p.t - t0) / (365.0 * 86400000);
      sum += p.amt / Math.pow(1 + r, yrs);
    }
    return sum;
  };

  let lo = -0.90;
  let hi = 5.00;
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi);
    const vLo = npv(lo);
    const vMid = npv(mid);
    if (Math.abs(vMid) < 1e-7) return mid;
    if ((vLo > 0 && vMid > 0) || (vLo < 0 && vMid < 0)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * FEAT-05 + DEC-06: Dual Performance Attribution Engine
 * - Chained Modified-Dietz Sub-Period Time-Weighted Return (TWR) vs. Parameterized Shadow Benchmark (IPS Sec 11)
 * - CPI-Deflated Money-Weighted Personal Return (XIRR) vs. IPS Sec 1 Real Return Hurdles (2.71% / 3.59%)
 */
function computePerformanceAttribution(params) {
  const subPeriods = (params && params.subPeriods) || [];
  const benchmarkPeriodReturns = (params && params.benchmarkPeriodReturns) || null;
  const benchmarkComponentReturns = (params && params.benchmarkComponentReturns) || null;
  const benchmarkWeights = (params && params.shadowBenchmark) || CONFIG.SHADOW_BENCHMARK || [];
  const cashFlows = (params && params.cashFlows) || [];
  const cpiRate = (params && params.cpiRate !== undefined) ? parseFloat(params.cpiRate) : 0.025;

  // 1. Chained Portfolio TWR (stripping out external cash flows CF_t)
  let twrGrowth = 1.0;
  for (const sp of subPeriods) {
    const mvStart = parseFloat(sp.startMv) || 0;
    const mvEnd = parseFloat(sp.endMv) || 0;
    const netCf = parseFloat(sp.netExternalCf) || 0;
    const denom = mvStart + 0.5 * netCf;
    if (denom > 0) {
      const rSub = (mvEnd - (mvStart + netCf)) / denom;
      twrGrowth *= (1 + rSub);
    }
  }
  const portfolioTwr = twrGrowth - 1.0;

  // 2. Parameterized Shadow Benchmark TWR (DEC-06)
  let benchmarkTwr = 0;
  if (Array.isArray(benchmarkPeriodReturns) && benchmarkPeriodReturns.length > 0) {
    benchmarkTwr = benchmarkPeriodReturns.reduce((acc, r) => acc * (1 + r), 1.0) - 1.0;
  } else if (benchmarkComponentReturns) {
    benchmarkTwr = benchmarkWeights.reduce((sum, b) => sum + (b.weight * (benchmarkComponentReturns[b.ticker] || 0)), 0);
  }
  const trackingDifferenceBps = parseFloat(((portfolioTwr - benchmarkTwr) * 10000).toFixed(2));

  // 3. Nominal & CPI-Deflated Real XIRR vs. Section 1 Hurdles
  const nominalXirr = computeXirr(cashFlows);
  const realXirr = ((1 + nominalXirr) / (1 + cpiRate)) - 1.0;

  return {
    portfolioTwr: parseFloat(portfolioTwr.toFixed(6)),
    benchmarkTwr: parseFloat(benchmarkTwr.toFixed(6)),
    trackingDifferenceBps,
    nominalXirr: parseFloat(nominalXirr.toFixed(6)),
    realXirr: parseFloat(realXirr.toFixed(6)),
    cpiRate,
    beatsBaseline271Bps: realXirr >= 0.0271,
    beatsOperational359Bps: realXirr >= 0.0359
  };
}

// ============================================================================
// WAVE 3 (v2.1.0): FEAT-11 ACA 400% FPL CLIFF, FEAT-02 0%-LTCG/ROTH & FEAT-14 W-2 SWITCHOVER
// ============================================================================

function _resolvePackForPlanner(params, hh, options) {
  const p = params || {};
  const opts = options || {};
  const yrInfo = typeof resolveActiveTaxYear === 'function'
    ? resolveActiveTaxYear({
      planningTaxYear: p.planningTaxYear !== undefined ? p.planningTaxYear : p.taxYear,
      asOfDate: p.asOfDate,
      householdConfig: hh
    })
    : { activeTaxYear: String(p.planningTaxYear || p.taxYear || '2026'), taxYearSettingStale: false, warningMessage: '' };
  const resolvedTp = resolveStatutoryTaxPack(yrInfo.activeTaxYear, {
    taxPackOverride: p.taxPack,
    policyParams: p.policyParams,
    ss: p.ss,
    carryForward: p.carryForwardTaxPack !== undefined ? p.carryForwardTaxPack : opts.carryForward,
    inflationFactor: p.taxPackInflationFactor
  });
  return { yrInfo, resolvedTp, pack: resolvedTp.pack };
}

/**
 * FEAT-11: Pre-65 ACA 400% FPL Hard Subsidy Cliff & Uncapped Form 8962 APTC Repayment Guardrail (OBBBA § 71305)
 */
function evaluateAcaCliffGuardrail(params) {
  const p = params || {};
  const { resolvedTp, pack } = _resolvePackForPlanner(p, CONFIG.HOUSEHOLD_CONFIG);
  const hhSize = Math.max(1, parseInt(p.householdSize, 10) || 2);
  const st = (p.stateCode || 'FL').toString().toUpperCase();
  const stateMult = st === 'AK' ? 1.25 : (st === 'HI' ? 1.15 : 1.0);

  const fpl100 = stateMult * ((pack.cliffs.fpl100BaseConus || 15650) + (hhSize - 1) * (pack.cliffs.fpl100PerAdditionalPerson || 5500));
  const fpl400Ceiling = Math.round(4.0 * fpl100);
  const safetyBuffer = p.safetyBuffer !== undefined ? parseFloat(p.safetyBuffer) : 1500;
  const safeCeiling = Math.max(0, fpl400Ceiling - safetyBuffer);

  // IRC § 36B(d)(2) ACA MAGI = AGI + Tax-Exempt Interest + Untaxed Foreign Income + Non-Taxable SS
  const baselineMagiAca = (parseFloat(p.agi) || 0) +
    (parseFloat(p.taxExemptInterest) || 0) +
    (parseFloat(p.untaxedForeignIncome) || 0) +
    (parseFloat(p.nonTaxableSocialSecurity) || 0);
  const proposedActionDollars = (parseFloat(p.proposedRothConversion) || 0) + (parseFloat(p.proposedLtcgHarvest) || 0);
  const proposedMagiAca = baselineMagiAca + proposedActionDollars;
  const subsidyAtRisk = p.annualSubsidyAtRisk !== undefined ? parseFloat(p.annualSubsidyAtRisk) : 22400;
  const enrolled = Boolean(p.enrolledInAcaMarketplace);

  if (resolvedTp.paused) {
    return {
      enrolled,
      status: 'TAX_PACK_MISSING_FOR_YEAR',
      taxPackStatus: resolvedTp.status,
      taxPackPaused: true,
      taxPackWarning: resolvedTp.bannerWarning,
      blocked: true,
      fpl400Ceiling,
      safeCeiling,
      baselineMagiAca,
      proposedMagiAca,
      maxSafeRoomDollars: 0,
      rescueDeductionNeeded: 0,
      forfeitedSubsidy: 0,
      effectiveMarginalTaxRate: 0,
      summaryText: resolvedTp.bannerWarning
    };
  }

  if (!enrolled) {
    return {
      enrolled: false,
      status: 'NOT_APPLICABLE_NON_ACA',
      taxPackStatus: resolvedTp.status,
      taxPackPaused: false,
      taxPackWarning: resolvedTp.bannerWarning,
      blocked: false,
      fpl400Ceiling,
      safeCeiling,
      baselineMagiAca,
      proposedMagiAca,
      maxSafeRoomDollars: Infinity,
      rescueDeductionNeeded: 0,
      forfeitedSubsidy: 0,
      effectiveMarginalTaxRate: 0,
      summaryText: 'Not enrolled in ACA Marketplace coverage.'
    };
  }

  const baselineAboveCliff = baselineMagiAca > fpl400Ceiling;
  const crossesCliff = proposedMagiAca > fpl400Ceiling;
  const maxSafeRoomDollars = Math.max(0, safeCeiling - baselineMagiAca);
  const rescueDeductionNeeded = baselineAboveCliff ? Math.max(0, baselineMagiAca - safeCeiling) : 0;
  const forfeitedSubsidy = crossesCliff ? subsidyAtRisk : 0;
  const effectiveMarginalTaxRate = (crossesCliff && proposedActionDollars > 0)
    ? parseFloat((forfeitedSubsidy / proposedActionDollars).toFixed(4))
    : 0;
  const rawHsaCovAca = String(p.hsaCoverageType || (p.policyParams && p.policyParams.HSA_COVERAGE_TYPE) || '').trim().toUpperCase();
  const hsaRescueBlocked = Boolean(p.enrolledInMedicare) || Boolean(p.hasDisqualifyingFsa) || /^(NONE|PPO|HMO|EPO|MEDICARE)/.test(rawHsaCovAca);

  let status = 'SAFE_BELOW_400_FPL';
  let summaryText = `[ACA SAFE] Projected ACA MAGI $${Math.round(proposedMagiAca).toLocaleString()} <= $${fpl400Ceiling.toLocaleString()} (400% FPL). Safe headroom: $${Math.round(Math.max(0, safeCeiling - proposedMagiAca)).toLocaleString()}.`;

  if (baselineAboveCliff) {
    status = 'BASELINE_ABOVE_CLIFF_RESCUE_NEEDED';
    const rescueVehicles = hsaRescueBlocked
      ? 'Pre-Tax Solo/W-2 401(k) or deductible Trad IRA (HSA ineligible under current health plan)'
      : 'Pre-Tax Solo/W-2 401(k), Trad IRA, or HSA (Bronze/Catastrophic eligible)';
    summaryText = `[ACA RESCUE NEEDED] Baseline ACA MAGI ($${Math.round(baselineMagiAca).toLocaleString()}) exceeds 400% FPL ($${fpl400Ceiling.toLocaleString()}). Contribute >= $${Math.round(rescueDeductionNeeded).toLocaleString()} to ${rescueVehicles} to rescue $${Math.round(subsidyAtRisk).toLocaleString()} APTC!`;
  } else if (crossesCliff) {
    status = 'CRITICAL_ACA_CLIFF_BLOCK';
    summaryText = `[CRITICAL CLIFF BLOCK: IRC § 36B ACA 400% FPL] Proposed $${Math.round(proposedActionDollars).toLocaleString()} conversion/gain pushes ACA MAGI from $${Math.round(baselineMagiAca).toLocaleString()} to $${Math.round(proposedMagiAca).toLocaleString()} (> $${fpl400Ceiling.toLocaleString()} cliff), forfeiting $${Math.round(forfeitedSubsidy).toLocaleString()} with ZERO repayment cap (${(effectiveMarginalTaxRate * 100).toFixed(0)}% METR). Max safe room: $${Math.round(maxSafeRoomDollars).toLocaleString()}.`;
  }

  return {
    enrolled: true,
    status,
    taxPackStatus: resolvedTp.status,
    taxPackPaused: false,
    taxPackWarning: resolvedTp.bannerWarning,
    blocked: crossesCliff,
    fpl400Ceiling,
    safeCeiling,
    baselineMagiAca,
    proposedMagiAca,
    maxSafeRoomDollars,
    rescueDeductionNeeded,
    forfeitedSubsidy,
    effectiveMarginalTaxRate,
    summaryText
  };
}

/**
 * FEAT-02 + FEAT-11 + DEC-05: Joint 0% LTCG Bracket / Basis Step-Up & Roth Conversion Optimizer
 * Co-optimizes 0% Federal LTCG room, Roth conversions, Pre-65 ACA 400% FPL cliff, and Age-63+ IRMAA Tier 1 cliff.
 */
function evaluateZeroPctLtcgAndRothOptimizer(params) {
  const p = params || {};
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, resolvedTp, pack } = _resolvePackForPlanner(p, hh);
  if (resolvedTp.paused && !p.taxPack) {
    return {
      status: 'TAX_PACK_MISSING_FOR_YEAR',
      activeTaxYear: yrInfo.activeTaxYear,
      taxPackStatus: resolvedTp.status,
      taxPackPaused: true,
      taxPackWarning: resolvedTp.bannerWarning,
      standardDeduction: 0,
      top0PctBracket: 0,
      rawRoom0Pct: 0,
      effectiveRoom0Pct: 0,
      acaCheck: { status: 'TAX_PACK_MISSING_FOR_YEAR', blocked: true, maxSafeRoomDollars: 0 },
      irmaaGateActive: false,
      irmaaRemainingAfterRoth: 0,
      selectedHarvestLegs: [],
      totalRealizedGain0Pct: 0,
      futureTaxSaved: 0,
      instructionText: resolvedTp.bannerWarning
    };
  }
  const rates = resolveHouseholdTaxRates(hh, pack);
  const status = (hh.filingStatus || 'mfj').toLowerCase();
  const safetyBuffer = p.safetyBuffer !== undefined ? parseFloat(p.safetyBuffer) : 1500;

  const stdDedBase = (pack.standardDeduction && pack.standardDeduction[status]) || 32200;
  const seniorCount = Array.isArray(hh.investors)
    ? hh.investors.filter(inv => (inv.ageAtYearEnd || inv.age || 0) >= 65).length
    : 0;
  const stdDed = stdDedBase + seniorCount * ((pack.senior65AddOnPerPerson && pack.senior65AddOnPerPerson[status]) || 0);
  const top0PctBracket = ((pack.ltcgBrackets && pack.ltcgBrackets[status]) || pack.ltcgBrackets.mfj)[0].upTo || 98900;

  const ordAgi = parseFloat(p.projectedOrdinaryAgi) || 0;
  const taxExemptInt = parseFloat(p.taxExemptInterest) || 0;
  const rothConv = parseFloat(p.proposedRothConversion) || 0;
  const taxableOrd = Math.max(0, ordAgi + rothConv - stdDed);
  const rawRoom0Pct = Math.max(0, top0PctBracket - taxableOrd);

  // Check FEAT-11 ACA 400% FPL cliff
  const acaCheck = evaluateAcaCliffGuardrail({
    agi: ordAgi,
    taxExemptInterest: taxExemptInt,
    proposedRothConversion: rothConv,
    proposedLtcgHarvest: rawRoom0Pct,
    householdSize: p.householdSize || (Array.isArray(hh.investors) ? hh.investors.length : 2),
    stateCode: hh.stateOfResidence,
    taxYear: yrInfo.activeTaxYear,
    asOfDate: p.asOfDate,
    taxPack: pack,
    enrolledInAcaMarketplace: Boolean(p.enrolledInAcaMarketplace),
    annualSubsidyAtRisk: p.annualSubsidyAtRisk,
    safetyBuffer
  });
  const acaRemainingAfterRoth = p.enrolledInAcaMarketplace
    ? Math.max(0, acaCheck.safeCeiling - (acaCheck.baselineMagiAca + rothConv))
    : Infinity;

  // Check DEC-05 Age-63+ Medicare IRMAA Tier 1 MAGI cliff
  const irmaaGateActive = rates.irmaaGateActive;
  const irmaaTier1Limit = ((pack.cliffs && pack.cliffs.irmaaTier1Magi && pack.cliffs.irmaaTier1Magi[status]) || 218000) - safetyBuffer;
  const irmaaRemainingAfterRoth = irmaaGateActive
    ? Math.max(0, irmaaTier1Limit - (ordAgi + taxExemptInt + rothConv))
    : Infinity;

  const effectiveRoom0Pct = fromCents(toCents(Math.min(rawRoom0Pct, acaRemainingAfterRoth, irmaaRemainingAfterRoth)));

  // Scan Long-Term Taxable lots with embedded gains > 0, ranked by highest embedded gain ratio (lowest Basis / FMV first!)
  const candidates = (p.taxableHoldings || [])
    .filter(l => normalizeTaxBucket(l.taxBucket) === 'Taxable' && (l.daysHeld || 0) > 365 && (l.marketValue - l.costBasis) > 0.01 && (l.shares || 0) > 0)
    .map(l => {
      const livePx = l.price || (l.marketValue / l.shares);
      const basisPerSh = l.costBasis / l.shares;
      const gainPerSh = Math.max(0, livePx - basisPerSh);
      const gainRatio = livePx > 0 ? (gainPerSh / livePx) : 0;
      return { ...l, livePx, basisPerSh, gainPerSh, gainRatio, totalGain: l.marketValue - l.costBasis };
    })
    .sort((a, b) => b.gainRatio - a.gainRatio);

  const selectedHarvestLegs = [];
  let remGainRoom = effectiveRoom0Pct;
  let totalRealizedGain0Pct = 0;

  for (const lot of candidates) {
    if (remGainRoom <= 0.01) break;
    if (lot.gainPerSh <= 0) continue;
    const custProf = getCustodianProfile(lot.accountId);
    const rawSharesNeeded = remGainRoom / lot.gainPerSh;
    const harvestShares = custProf.supportsFractionalEtf
      ? Math.min(lot.shares, parseFloat(rawSharesNeeded.toFixed(4)))
      : Math.min(lot.shares, Math.floor(rawSharesNeeded));
    if (harvestShares <= 0) continue;

    const realizedGain = fromCents(toCents(harvestShares * lot.gainPerSh));
    selectedHarvestLegs.push({
      accountId: lot.accountId,
      lotId: lot.lotId,
      ticker: lot.ticker,
      harvestShares,
      livePrice: lot.livePx,
      basisPerShare: fromCents(toCents(lot.basisPerSh)),
      realizedGain0Pct: realizedGain,
      gainRatioPct: parseFloat((lot.gainRatio * 100).toFixed(1)),
      specIdTiming: custProf.specIdTiming
    });
    totalRealizedGain0Pct = fromCents(toCents(totalRealizedGain0Pct + realizedGain));
    remGainRoom = Math.max(0, remGainRoom - realizedGain);
  }

  const futureAvoidedRate = p.futureLtcgRate !== undefined ? parseFloat(p.futureLtcgRate) : 0.188;
  const futureTaxSaved = fromCents(toCents(totalRealizedGain0Pct * futureAvoidedRate));

  const instructionText = selectedHarvestLegs.length > 0
    ? selectedHarvestLegs.map(leg =>
      `[${leg.accountId} | ${leg.specIdTiming}] SELL & IMMEDIATELY REPURCHASE ${leg.harvestShares} sh ${leg.ticker} (${leg.lotId}, Basis $${leg.basisPerShare.toFixed(2)}/sh): Realize +$${leg.realizedGain0Pct.toFixed(2)} LTCG @ 0% Tax (IRC § 1091 inapplicable to gains)`
    ).join(' ; ') + ` -> Permanent Tax Savings Worth ~$${futureTaxSaved.toFixed(2)}`
    : (effectiveRoom0Pct <= 0 ? 'NO 0%-BRACKET ROOM AVAILABLE (Capped by Ordinary AGI, ACA 400% FPL, or Age-63 IRMAA)' : 'NO ELIGIBLE LONG-TERM GAIN LOTS');

  return {
    status: resolvedTp.status,
    activeTaxYear: yrInfo.activeTaxYear,
    taxPackStatus: resolvedTp.status,
    taxPackPaused: false,
    taxPackWarning: resolvedTp.bannerWarning,
    standardDeduction: stdDed,
    top0PctBracket,
    rawRoom0Pct,
    effectiveRoom0Pct,
    acaCheck,
    irmaaGateActive,
    irmaaRemainingAfterRoth,
    selectedHarvestLegs,
    totalRealizedGain0Pct,
    futureTaxSaved,
    instructionText
  };
}

/**
 * FEAT-14 + R39-17 + R39-18: Mid-Year Consulting <-> W-2 Employer Plan Switchover, Shared IRC § 402(g) Aggregator,
 * SECURE 2.0 § 414(v)(7) Mandatory Roth Catch-Up (Prior-Year FICA > $150,000), and Hybrid Solo 401(k) Profit-Sharing Room.
 */
function evaluateEmploymentSwitchoverPlan(params) {
  const p = params || {};
  const { pack } = _resolvePackForPlanner(p, CONFIG.HOUSEHOLD_CONFIG);
  const caps = pack.retirementCaps || {};
  const ownerAge = parseInt(p.ownerAge, 10) || 44;
  const regime = (p.employmentRegime || 'HYBRID_MIDYEAR').toUpperCase();

  const base402g = caps.elective402g || 24500;
  let catchUpPortionUsd = 0;
  if (ownerAge >= 60 && ownerAge <= 63) {
    catchUpPortionUsd = (caps.superCatchUp60To63 || 11250);
  } else if (ownerAge >= 50) {
    catchUpPortionUsd = (caps.catchUp50 || 8000);
  }
  const statutory402gLimit = base402g + catchUpPortionUsd;

  const ytdSoloEmp = parseFloat(p.ytdSoloEmployeeDeferral) || 0;
  const ytdSoloEr = parseFloat(p.ytdSoloEmployerProfitSharing !== undefined ? p.ytdSoloEmployerProfitSharing : p.ytdSoloEmployerContrib) || 0;
  const ytdW2Emp = parseFloat(p.ytdW2EmployeeDeferral) || 0;
  const used402g = fromCents(toCents(ytdSoloEmp + ytdW2Emp));
  const remaining402gEmployeeRoom = fromCents(toCents(statutory402gLimit - used402g));
  const excessDeferralWarning = remaining402gEmployeeRoom < 0;

  // Separate IRC § 415(c) Employer Profit-Sharing Pool for Solo 401(k) (20% of net self-employment income, independent of unrelated W-2 plan!)
  const netConsultingQbi = Math.max(0, parseFloat(p.projectedConsultingNetQbi !== undefined ? p.projectedConsultingNetQbi : p.seNetEarningsUsd) || 0);
  const w2Wages = Math.max(0, parseFloat(p.projectedW2Wages !== undefined ? p.projectedW2Wages : p.w2Wages) || 0);
  const otherOrd = Math.max(0, parseFloat(p.spouseWagesOrOtherOrd !== undefined ? p.spouseWagesOrOtherOrd : p.otherOrdinaryIncome) || 0);
  const priorYearFicaWagesUsd = Math.max(0, parseFloat(p.priorYearFicaWagesUsd !== undefined ? p.priorYearFicaWagesUsd : p.priorYearW2FicaWagesUsd) || 0);
  const rothCatchUpWageThreshold = caps.rothCatchUpWageThreshold || 150000;
  const mandatoryRothCatchUpApplies = Boolean(catchUpPortionUsd > 0 && priorYearFicaWagesUsd > rothCatchUpWageThreshold && (/W2|HYBRID/.test(regime) || w2Wages > 0));
  const mandatoryRothCatchUpUsd = mandatoryRothCatchUpApplies ? catchUpPortionUsd : 0;

  const maxSoloEr20Pct = 0.20 * netConsultingQbi;
  const solo415cCap = (caps.definedContribution415c || 72000) + catchUpPortionUsd;
  const solo415cRem = Math.max(0, solo415cCap - ytdSoloEmp - ytdSoloEr);
  const availableSoloProfitSharing = fromCents(toCents(Math.max(0, Math.min(maxSoloEr20Pct - ytdSoloEr, solo415cRem))));

  // Hybrid QBI + W-2 Tax-Bracket Deferral Election
  const fStatus = String(p.filingStatus || (CONFIG.HOUSEHOLD_CONFIG && CONFIG.HOUSEHOLD_CONFIG.filingStatus) || 'mfj').toLowerCase();
  const stdDed = (pack.standardDeduction && pack.standardDeduction[fStatus]) || 32200;
  const sstbStart = (pack.sec199A && pack.sec199A.sstbStart && pack.sec199A.sstbStart[fStatus]) || 403500;
  const estTaxablePreDeferral = Math.max(0, netConsultingQbi + w2Wages + otherOrd - stdDed);

  let recommendedElection = 'ROTH_401K';
  let rationale = 'Projected taxable income below $403.5k (<=24% bracket): capture 100% W-2 match first, then favor Roth 401(k) deferrals.';
  if (netConsultingQbi > 0 && estTaxablePreDeferral >= sstbStart && estTaxablePreDeferral <= 625000) {
    recommendedElection = 'PRE_TAX_TRADITIONAL';
    rationale = 'Combined Consulting + W-2 income sits in/above § 199A SSTB phase-out: elect PRE-TAX W-2 401(k) + Solo Profit-Sharing to restore phased-out 20% QBI & save 32%-42%+ METR!';
  } else if (estTaxablePreDeferral > 403550) {
    recommendedElection = 'PRE_TAX_TRADITIONAL';
    rationale = 'Combined taxable income in 32%-37% bracket: elect PRE-TAX Traditional W-2 401(k) deferrals.';
  }
  if (mandatoryRothCatchUpApplies) {
    rationale += ` SECURE 2.0 § 414(v)(7) (IRS Notice 2025-67): Prior-year W-2 FICA wages ($${priorYearFicaWagesUsd.toLocaleString()}) exceed $${rothCatchUpWageThreshold.toLocaleString()} — W-2 age-50+ catch-up ($${mandatoryRothCatchUpUsd.toLocaleString()}) MUST go to Roth 401(k) after pre-tax base ($${base402g.toLocaleString()}); Schedule C Solo 401(k) SE income has no FICA wages and stays exempt.`;
  }

  // R39-18: Solo 401(k) is DORMANT only if SE net earnings == 0; with W2 + SE > 0, allow EMPLOYER_PROFIT_SHARING_ONLY
  const soloAccountMode = regime === 'SELF_EMPLOYED'
    ? 'ACTIVE_INFLOW'
    : (netConsultingQbi > 0 ? 'EMPLOYER_PROFIT_SHARING_ONLY' : 'DORMANT_REBALANCE_ONLY');
  const summaryText = `[REGIME: ${regime}] § 402(g) Cap ($${statutory402gLimit.toLocaleString()}): $${used402g.toLocaleString()} used -> Remaining W-2 Employee Room: $${remaining402gEmployeeRoom.toLocaleString()}${mandatoryRothCatchUpApplies ? ` (Includes $${mandatoryRothCatchUpUsd.toLocaleString()} Mandatory Roth Catch-Up § 414(v)(7))` : ''} | Separate Solo Profit-Sharing Room: $${availableSoloProfitSharing.toLocaleString()} | Election: ${recommendedElection} | Solo 401(k) Mode: ${soloAccountMode}`;

  return {
    ownerAge,
    employmentRegime: regime,
    base402gLimit: base402g,
    catchUpPortionUsd,
    statutory402gLimit,
    used402g,
    remaining402gEmployeeRoom,
    excessDeferralWarning,
    availableSoloProfitSharing,
    estTaxablePreDeferral,
    priorYearFicaWagesUsd,
    rothCatchUpWageThreshold,
    mandatoryRothCatchUpApplies,
    mandatoryRothCatchUpUsd,
    maxPreTaxW2BaseDeferralUsd: base402g,
    recommendedElection,
    rationale,
    soloAccountMode,
    summaryText
  };
}

function evaluateW2EmployerSwitchoverAnd402g(params, taxPack) {
  return evaluateEmploymentSwitchoverPlan(Object.assign({}, params || {}, taxPack ? { taxPack } : {}));
}

// ============================================================================
// v2.9.0: ENH-B3 CONTINUITY RUNBOOK + SAFE_MODE & ENH-C6 DECEMBER CHECKLIST
// ============================================================================

function _escPlannerHtml(val) {
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * ENH-B3: Generates a 1-page printable Household Continuity Runbook (Zero credentials / Zero raw account numbers).
 */
function generateContinuityRunbookHtml(params) {
  const p = params || {};
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const policyParams = loadPolicyParams(p.ss, p.policyParams);
  const safeModeActive = Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));
  const emergFloor = parseFloat(getPolicyParam(policyParams, 'EMERGENCY_RESERVE_FLOOR', 150000));
  const asOfDate = p.asOfDate || new Date().toISOString().slice(0, 10);

  const emergTotal = fromCents(holdings
    .filter(h => normalizeTaxBucket(h.taxBucket) === 'Emergency_Reserve')
    .reduce((s, h) => s + toCents(h.marketValue || 0), 0));
  const investableTotal = fromCents(holdings
    .filter(h => {
      const b = normalizeTaxBucket(h.taxBucket);
      return b !== 'Emergency_Reserve' && b !== 'Excluded_Hobby' && b !== 'Excluded_Satellite';
    })
    .reduce((s, h) => s + toCents(h.marketValue || 0), 0));

  const scrub = (s) => (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(s) : String(s || ''));
  const maskedAccounts = accounts.map(a => {
    const sfx = (typeof maskAccountSuffix === 'function')
      ? maskAccountSuffix(a.accountNumber || '', a.accountId)
      : ('\u2026' + String(a.accountId || '').slice(-4));
    const bal = fromCents(holdings.filter(h => h.accountId === a.accountId).reduce((s, h) => s + toCents(h.marketValue || 0), 0));
    return {
      accountId: a.accountId,
      custodian: a.custodian || 'Custodian',
      maskedSuffix: sfx,
      accountName: scrub(a.accountName || a.taxBucket || ''),
      owner: scrub(a.owner || 'Joint'),
      taxBucket: a.taxBucket || '',
      balance: bal
    };
  });

  const rowsHtml = maskedAccounts.map(m => `
    <tr>
      <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb;"><strong>${_escPlannerHtml(m.custodian)}</strong></td>
      <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb;"><code>${_escPlannerHtml(m.maskedSuffix)}</code></td>
      <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb;">${_escPlannerHtml(m.accountName)}</td>
      <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb;">${_escPlannerHtml(m.taxBucket)}</td>
      <td style="padding:6px 8px; border-bottom:1px solid #e5e7eb; text-align:right;">${m.balance > 0 ? '$' + Math.round(m.balance).toLocaleString() : '&mdash;'}</td>
    </tr>
  `).join('');

  const html = `
    <div style="max-width:760px; margin:0 auto; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; color:#111827; line-height:1.45; padding:12px;">
      <div style="background:#1b365d; color:#fff; padding:14px 16px; border-radius:6px 6px 0 0;">
        <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.8px;">Household Continuity Runbook &bull; Zero-Credential Reference</div>
        <div style="font-size:18px; font-weight:bold; margin-top:2px;">Portfolio OS Successor Guide (IPS v${_escPlannerHtml(CONFIG.POLICY_VERSION)} | Engine v${_escPlannerHtml(CONFIG.VERSION)})</div>
        <div style="font-size:12px; opacity:0.9; margin-top:2px;">Generated: ${_escPlannerHtml(asOfDate)} &bull; Current Mode: <strong>${safeModeActive ? 'SAFE_MODE AUTOPILOT ACTIVE' : 'STANDARD OPERATIONS'}</strong></div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#fff; border-radius:0 0 6px 6px;">
        <div style="background:${safeModeActive ? '#d9ead3' : '#fef3c7'}; border-left:4px solid ${safeModeActive ? '#166534' : '#b45309'}; padding:10px 12px; margin-bottom:12px; font-size:13px;">
          <strong>Immediate Cash &amp; Emergency Liquidity Floor ($${Math.round(emergFloor).toLocaleString()} Target):</strong>
          Live Emergency Reserve = <strong>$${Math.round(emergTotal).toLocaleString()}</strong> (100% excluded from market rebalancing). Investable Portfolio = <strong>$${Math.round(investableTotal).toLocaleString()}</strong>.
        </div>

        <h3 style="color:#1b365d; font-size:14px; margin:12px 0 6px 0;">1. How to Switch Portfolio OS into Successor SAFE_MODE (30 Seconds)</h3>
        <ol style="margin:0 0 12px 18px; font-size:13px;">
          <li>Open tab <code>01_Policy_Config</code> in this workbook.</li>
          <li>Find parameter row <code>SAFE_MODE</code> and change Value from <code>FALSE</code> to <code><strong>TRUE</strong></code>.</li>
          <li><strong>What SAFE_MODE Automatically Guarantees:</strong> Disables all automated Taxable sales, tax-loss harvesting (TLH), secondary harvest partner ETFs, Roth conversion sweeps, and multi-wave staging. New cash buys only primary ETFs (<code>VTI</code>, <code>VXUS</code>, <code>AVDV</code>), and rebalancing happens strictly tax-free inside Retirement/IRA/HSA accounts.</li>
        </ol>

        <h3 style="color:#1b365d; font-size:14px; margin:10px 0 6px 0;">2. Plain-English Annual Autopilot Rules (With Fee-Only CPA / Fiduciary Advisor)</h3>
        <ul style="margin:0 0 12px 18px; font-size:13px;">
          <li><strong>Rule 1 — Spend Cash Reserves First, Then Quarterly Sync:</strong> Confirm <code>DRIP = OFF</code> remains active across brokerage accounts; deploy accumulated dividend/contribution cash via <code>Portfolio OS &rarr; All tools (advanced) &rarr; [${_escPlannerHtml(typeof getMenuLabel === 'function' ? getMenuLabel('GET_BUY_ORDERS', 'Get my buy orders') : 'Get my buy orders')}]</code>.</li>
          <li><strong>Rule 2 — Need Income From Portfolio?</strong> Withdraw cash reserves above $${Math.round(emergFloor).toLocaleString()} first; otherwise use <code>07_Liquidity_&_Tax_Planners</code> &rarr; <em>Synthetic Withdrawal Swap</em> with Specific-ID tax lots (<code>${_escPlannerHtml(typeof getMenuLabel === 'function' ? getMenuLabel('CONFIRM_SPECID', 'Confirm brokerage SpecID settings') : 'Confirm brokerage SpecID settings')}</code> keeps custodian SpecID verified).</li>
          <li><strong>Rule 3 — Never Panic-Rebalance in Taxable:</strong> Use <code>Portfolio OS &rarr; All tools (advanced) &rarr; [${_escPlannerHtml(typeof getMenuLabel === 'function' ? getMenuLabel('CHECK_REBALANCE', 'Check portfolio balance & tax-free swaps') : 'Check portfolio balance & tax-free swaps')}]</code> once per quarter to trade strictly tax-free inside Qualified accounts back to <strong>70% Stocks / 30% Bonds</strong>.</li>
        </ul>

        <h3 style="color:#1b365d; font-size:14px; margin:10px 0 6px 0;">3. Household Account Directory (Masked Last-4 Suffixes Only — Zero Credentials)</h3>
        <table style="width:100%; border-collapse:collapse; font-size:12px; border:1px solid #e5e7eb;">
          <tr style="background:#334e68; color:#fff; text-align:left;">
            <th style="padding:6px 8px;">Custodian</th><th style="padding:6px 8px;">Acct Suffix</th><th style="padding:6px 8px;">Purpose / Account Name</th><th style="padding:6px 8px;">Tax Bucket</th><th style="padding:6px 8px; text-align:right;">Balance</th>
          </tr>
          ${rowsHtml}
        </table>
      </div>
    </div>
  `;

  return {
    safeModeActive,
    emergencyTotal: emergTotal,
    emergencyFloor: emergFloor,
    investableTotal,
    maskedAccounts,
    html
  };
}

/**
 * ENH-C6: Pure December Year-End Tax & Solo 401(k) Checklist Evaluator.
 */
function generateDecemberTaxChecklist(params) {
  const p = params || {};
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, pack } = _resolvePackForPlanner(p, hh);
  const taxYear = String(yrInfo.activeTaxYear);
  const policyParams = loadPolicyParams(p.ss, p.policyParams);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0 ? p.accounts : (CONFIG.DEFAULT_ACCOUNTS || []);
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const asOfDate = p.asOfDate || `${taxYear}-12-01`;

  const projectedTaxableIncome = p.projectedTaxableIncome !== undefined ? parseFloat(p.projectedTaxableIncome) : (parseFloat(hh.projectedTaxableIncome) || 210000);
  const projectedAgi = p.projectedMagi !== undefined ? parseFloat(p.projectedMagi) : (parseFloat(hh.projectedMagi) || 250000);
  const qbiEval = evaluateSec199AQbiStrategy(projectedTaxableIncome);

  const roles = (typeof resolveHouseholdAccountRoles === 'function') ? resolveHouseholdAccountRoles(accounts) : {};
  const soloOwnerAcct = accounts.find(a => a.accountId === roles.soloTrad || a.accountId === roles.soloRoth);
  const ownerAge = p.ownerAge !== undefined ? parseInt(p.ownerAge, 10) : ((soloOwnerAcct && soloOwnerAcct.ownerAge) || 44);

  const switchoverEval = evaluateEmploymentSwitchoverPlan({
    taxYear,
    filingStatus: hh.filingStatus || 'mfj',
    ownerAge,
    employmentRegime: hh.employmentRegime || 'SELF_EMPLOYED',
    projectedConsultingNetQbi: p.projectedConsultingNetQbi !== undefined ? parseFloat(p.projectedConsultingNetQbi) : Math.max(0, projectedAgi * 0.45),
    projectedW2Wages: parseFloat(p.projectedW2Wages) || 0,
    spouseWagesOrOtherOrd: parseFloat(p.spouseWagesOrOtherOrd) || Math.max(0, projectedAgi * 0.55),
    ytdSoloEmployeeDeferral: parseFloat(p.ytdSoloEmployeeDeferral) || 0,
    ytdSoloEmployerProfitSharing: parseFloat(p.ytdSoloEmployerProfitSharing) || 0,
    ytdW2EmployeeDeferral: parseFloat(p.ytdW2EmployeeDeferral) || 0
  });

  const contribElig = evaluateAccountContributionEligibility({
    ss: p.ss,
    taxYear,
    planningTaxYear: p.planningTaxYear,
    asOfDate,
    householdCfg: hh,
    accounts,
    holdings,
    txns,
    taxPack: pack,
    policyParams,
    ytdHsaContrib: p.ytdHsaContrib,
    ytdHsaContribIncludingEmployer: p.ytdHsaContribIncludingEmployer,
    hsaCoverageType: p.hsaCoverageType,
    hsaMonthsCovered: p.hsaMonthsCovered,
    hsaLastMonthRule: p.hsaLastMonthRule,
    enrolledInMedicare: p.enrolledInMedicare,
    hasDisqualifyingFsa: p.hasDisqualifyingFsa,
    earnedIncomeUsd: p.earnedIncomeUsd,
    seNetEarningsUsd: p.seNetEarningsUsd !== undefined ? p.seNetEarningsUsd : p.projectedConsultingNetQbi,
    w2Wages: p.projectedW2Wages,
    investorsOverride: p.investorsOverride
  });
  const hsaAcct = accounts.find(a => a.accountId === roles.hsa) || accounts.find(a => a && /HSA/i.test(String(a.accountId || '')));
  const ytdHsa = parseFloat(p.ytdHsaContribIncludingEmployer !== undefined ? p.ytdHsaContribIncludingEmployer : p.ytdHsaContrib) || 0;
  const hsaCapTotal = contribElig.hsa.eligible ? contribElig.hsa.maxAnnualHsaUsd : 0;
  const hsaRemaining = contribElig.hsa.eligible ? contribElig.hsa.remainingHsaRoomUsd : 0;

  const ltcgRothEval = evaluateZeroPctLtcgAndRothOptimizer({
    householdCfg: hh,
    taxPack: pack,
    projectedOrdinaryAgi: p.projectedOrdinaryAgi !== undefined ? parseFloat(p.projectedOrdinaryAgi) : projectedAgi,
    proposedRothConversion: parseFloat(p.proposedRothConversion) || 0,
    enrolledInAcaMarketplace: Boolean(p.enrolledInAcaMarketplace || hh.onExchangeAca),
    taxableHoldings: holdings
  });

  const ltcgBudgetInfo = computeRemainingLtcgBudget(policyParams, txns, { taxYear, useScriptProps: p.useScriptProps });
  const unreconciledSales = (typeof getUnreconciledSales === 'function')
    ? getUnreconciledSales(txns, Infinity, accounts)
    : txns.filter(t => t && t.type === 'SELL_UNRECONCILED' && isTaxableSaleRow(t, accounts));

  const waveEval = (typeof evaluateStagedWaveStatuses === 'function') ? evaluateStagedWaveStatuses(holdings, accounts) : { nextDueWave: 2, waves: [] };
  const wave2 = (waveEval.waves || []).find(w => w.wave === 2) || {};
  const emergTotal = fromCents(holdings.filter(h => normalizeTaxBucket(h.taxBucket) === 'Emergency_Reserve').reduce((s, h) => s + toCents(h.marketValue || 0), 0));
  const emergFloor = parseFloat(getPolicyParam(policyParams, 'EMERGENCY_RESERVE_FLOOR', 150000));
  const specIdStatus = p.specIdAudit || (typeof getSpecIdAuditStatus === 'function' ? getSpecIdAuditStatus(null, p.asOfDate, null, { useScriptProps: p.useScriptProps }) : { isBlocked: false, daysSinceAudit: 4, cadenceDays: 90 });

  const items = [
    {
      id: 'DEC-01',
      title: `Solo 401(k) Employee Deferral Election (Due Dec 31, ${taxYear})`,
      deadline: `${taxYear}-12-31`,
      status: switchoverEval.excessDeferralWarning ? 'ACTION_WARNING' : (switchoverEval.remaining402gEmployeeRoom > 0 ? 'ACTION_DUE' : 'COMPLETE'),
      actionText: `${switchoverEval.recommendedElection} (${qbiEval.corridor}): ${qbiEval.recommendation}. Remaining § 402(g) employee room = $${Math.round(switchoverEval.remaining402gEmployeeRoom).toLocaleString()} (Age ${ownerAge} cap $${Math.round(switchoverEval.statutory402gLimit).toLocaleString()}). Separate § 415(c) employer profit-sharing room = $${Math.round(switchoverEval.availableSoloProfitSharing).toLocaleString()} (fundable up to tax-filing deadline).`
    },
    {
      id: 'DEC-02',
      title: contribElig.hsa.statusCode === 'NEEDS_INPUT'
        ? 'HSA Plan Qualification Needed (Fail-Closed Until Answered)'
        : (contribElig.hsa.eligible
          ? `HSA Statutory Contribution Check (${taxYear} Cap $${hsaCapTotal.toLocaleString()})`
          : 'HSA Plan Eligibility & Rebalance-Only Check'),
      deadline: `${Number(taxYear) + 1}-04-15`,
      status: contribElig.hsa.statusCode === 'NEEDS_INPUT' ? 'NEEDS_INPUT' : (!contribElig.hsa.eligible ? 'NOT_ELIGIBLE_REBALANCE_ONLY' : (hsaRemaining > 0 ? 'REVIEW' : 'COMPLETE')),
      actionText: contribElig.hsa.statusCode === 'NEEDS_INPUT'
        ? contribElig.hsa.plainReason
        : (contribElig.hsa.eligible
          ? `Verify HSA (${roles.hsa || 'HSA'}) funding before year-end payroll close: YTD $${Math.round(ytdHsa).toLocaleString()} (incl. employer & payroll) / Cap $${Math.round(hsaCapTotal).toLocaleString()} -> Remaining room $${Math.round(hsaRemaining).toLocaleString()} (via Section 8 Tier 2).`
          : `Do NOT make new ${taxYear} HSA contributions (${contribElig.hsa.plainReason}) — IRS imposes a 6%/yr excess penalty under IRC § 4973. Existing HSA balances (${(hsaAcct && hsaAcct.accountId) || 'HSA'}) remain 100% active for tax-free rebalancing.`)
    },
    {
      id: 'DEC-03',
      title: '0% LTCG Basis Step-Up, Roth Conversion & ACA / IRMAA Cliff Check',
      deadline: `${taxYear}-12-31`,
      status: ltcgRothEval.effectiveRoom0Pct > 0 ? 'OPPORTUNITY' : 'NO_ROOM',
      actionText: `Effective 0% LTCG room = $${Math.round(ltcgRothEval.effectiveRoom0Pct).toLocaleString()} (${ltcgRothEval.acaCheck ? ltcgRothEval.acaCheck.status : 'NON_ACA'}). ${ltcgRothEval.instructionText}`
    },
    {
      id: 'DEC-04',
      title: `YTD Realized LTCG (${ltcgBudgetInfo.yearType}) & Tab 04 Unreconciled Sales`,
      deadline: `${taxYear}-12-31`,
      status: unreconciledSales.length > 0 ? 'ACTION_DUE' : 'CLEAR',
      actionText: `YTD Realized Taxable LTCG = $${Math.round(ltcgBudgetInfo.ytdRealizedGains).toLocaleString()} vs Annual Cap $${Math.round(ltcgBudgetInfo.annualCap).toLocaleString()} (Remaining: $${Math.round(ltcgBudgetInfo.remainingBudget).toLocaleString()}). ${unreconciledSales.length > 0 ? 'WARNING: ' + unreconciledSales.length + ` SELL_UNRECONCILED row(s) on Tab 04 — run [${typeof getMenuLabel === 'function' ? getMenuLabel('RECONCILE_SALE', "Record a sale's gain/loss") : "Record a sale's gain/loss"}] before Dec 31!` : '0 unreconciled sales on Tab 04.'}`
    },
    {
      id: 'DEC-05',
      title: 'Wave 2 Dec 16/17 Prep & Year-End Wash-Sale / DRIP = OFF Check',
      deadline: `${taxYear}-12-17`,
      status: wave2.completed ? 'COMPLETED' : 'SCHEDULED',
      actionText: wave2.completed
        ? 'Wave 2 is COMPLETED on Tab 09. Confirm DRIP = OFF across all IRAs/Taxable accounts.'
        : `Wave 2 scheduled ${wave2.weekdayLabel || wave2.tradeDate || 'on its trade date'} (T-1 SWVXX Prep: ${wave2.prepDate || 'prior business day'}). Confirm zero wash-sale overlap inside 30d window and DRIP = OFF.`
    },
    {
      id: 'DEC-06',
      title: `90-Day SpecID Disposal Audit & $${Math.round(emergFloor).toLocaleString()} Emergency Reserve Sign-Off`,
      deadline: `${taxYear}-12-31`,
      status: (specIdStatus.isBlocked || emergTotal < emergFloor) ? 'ACTION_DUE' : 'PASS',
      actionText: `SpecID Audit: ${specIdStatus.isBlocked ? 'EXPIRED — Confirm brokerage SpecID settings' : (specIdStatus.daysSinceAudit + 'd since audit (OK)')}. Emergency Reserve = $${Math.round(emergTotal).toLocaleString()} vs $${Math.round(emergFloor).toLocaleString()} Floor.`
    }
  ];

  // DEC-07 (FEAT-17): Backdoor Roth Pro-Rata Guard (IRC § 408(d)(2) Dec 31 deadline)
  const backdoorEval = evaluateBackdoorRothAndProRataGuard({
    taxYear,
    householdCfg: hh,
    accounts,
    holdings,
    taxPack: pack,
    investorsOverride: p.investorsOverride
  });
  const anyTrap = (backdoorEval.investors || []).some(inv => inv.proRataTrap);
  items.push({
    id: 'DEC-07',
    title: 'Backdoor Roth Pro-Rata (§ 408(d)(2)) & IRA -> Solo 401(k) Roll-In Check',
    deadline: `${taxYear}-12-31`,
    status: anyTrap ? 'ACTION_WARNING' : 'CLEAR',
    actionText: backdoorEval.summary
  });

  // DEC-08 (FEAT-16 + R39-03 + R312-05): IRC § 6654 Quarterly Safe-Harbor & Dec 31 IRA Withholding Catch-Up
  const estTaxEval = evaluateQuarterlyEstimatedTaxSafeHarbor({
    ss: p.ss,
    taxYear,
    planningTaxYear: p.planningTaxYear,
    asOfDate,
    householdCfg: hh,
    accounts,
    investorsOverride: p.investorsOverride,
    policyParams,
    taxPack: pack,
    priorYearTotalTaxUsd: p.priorYearTotalTaxUsd,
    priorYearAgiUsd: p.priorYearAgiUsd,
    withholdingYtdUsd: p.withholdingYtdUsd,
    estimatesPaid: p.estimatesPaid,
    seNetEarningsUsd: p.seNetEarningsUsd,
    w2WagesUsd: p.projectedW2Wages,
    rothConversionsYtdUsd: parseFloat(p.proposedRothConversion) || 0,
    realizedLtcgYtdUsd: ltcgBudgetInfo.ytdRealizedGains || 0,
    annualizeIncome: Boolean(p.annualizeIncome),
    demoMode: p.demoMode
  });
  items.push({
    id: 'DEC-08',
    title: `Q4 Estimated-Tax Safe Harbor (Due Jan 15, ${Number(taxYear) + 1}) & § 6654(g) Withholding`,
    deadline: `${Number(taxYear) + 1}-01-15`,
    status: estTaxEval.status === 'NEEDS_INPUT' ? 'NEEDS_INPUT' : (estTaxEval.q4AmountDueJan15Usd > 1000 ? 'ACTION_DUE' : 'PASS'),
    actionText: estTaxEval.status === 'NEEDS_INPUT'
      ? "Enter last year's total tax and what you've paid so far on 01_Policy_Config (PRIOR_YEAR_TOTAL_TAX, FED_WITHHOLDING_YTD, ESTIMATES_PAID_JSON)."
      : estTaxEval.summary
  });

  return {
    taxYear,
    asOfDate,
    qbiEval,
    switchoverEval,
    ltcgRothEval,
    ltcgBudgetInfo,
    unreconciledSales,
    wave2Completed: Boolean(wave2.completed),
    emergTotal,
    emergFloor,
    specIdStatus,
    backdoorEval,
    estTaxEval,
    items
  };
}

/**
 * ENH-C6: Renders HTML + plain text for Menu #20 modal and optional MailApp year-end briefing.
 */
function renderDecemberTaxChecklistHtml(checklist) {
  const c = checklist || {};
  const items = Array.isArray(c.items) ? c.items : [];
  const badgeStyle = (st) => {
    if (st === 'ACTION_DUE' || st === 'ACTION_WARNING') return 'background:#f4cccc; color:#990000;';
    if (st === 'OPPORTUNITY' || st === 'SCHEDULED' || st === 'REVIEW') return 'background:#fff2cc; color:#7f6000;';
    return 'background:#d9ead3; color:#274e13;';
  };

  const rowsHtml = items.map(it => `
    <div style="border:1px solid #e5e7eb; border-left:4px solid #1b365d; border-radius:4px; padding:10px 12px; margin-bottom:10px; background:#fff;">
      <div style="font-weight:bold; color:#1b365d; font-size:13.5px; margin-bottom:4px;">
        <code>${_escPlannerHtml(it.id)}</code> &bull; ${_escPlannerHtml(it.title)}
        <span style="float:right; ${badgeStyle(it.status)} padding:2px 8px; border-radius:10px; font-size:11px;">${_escPlannerHtml(it.status)}</span>
      </div>
      <div style="font-size:12.5px; color:#1f2937;">${_escPlannerHtml(it.actionText)}</div>
      <div style="font-size:11px; color:#6b7280; margin-top:4px;">Target Deadline: <strong>${_escPlannerHtml(it.deadline)}</strong></div>
    </div>
  `).join('');

  const htmlBody = `
    <div style="max-width:720px; margin:0 auto; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; color:#111827; padding:10px;">
      <div style="background:#1b365d; color:#fff; padding:14px 16px; border-radius:6px 6px 0 0;">
        <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.8px;">Portfolio OS v${_escPlannerHtml(CONFIG.VERSION)} &bull; Year-End Tax Planning</div>
        <div style="font-size:18px; font-weight:bold; margin-top:2px;">December ${_escPlannerHtml(c.taxYear)} Tax &amp; Solo 401(k) Execution Checklist</div>
        <div style="font-size:12px; opacity:0.9;">Generated ${_escPlannerHtml(c.asOfDate)} &bull; § 199A QBI Corridor: ${_escPlannerHtml(c.qbiEval ? c.qbiEval.corridor : '')}</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc; border-radius:0 0 6px 6px;">
        ${rowsHtml}
      </div>
    </div>
  `;

  const plainText = `December ${c.taxYear} Tax & Solo 401(k) Checklist (${c.asOfDate})\n\n` +
    items.map(it => `[${it.status}] ${it.id} ${it.title} (Due ${it.deadline}): ${it.actionText}`).join('\n\n');

  return {
    subject: `[Portfolio OS] December ${c.taxYear} Year-End Tax & Solo 401(k) Checklist`,
    htmlBody,
    plainText
  };
}

// =========================================================================
// v2.10.0: ENH-C3 ANNUAL CPA TAX PACK (SCHEDULE D / FORM 8949 CODE W)
// =========================================================================

/**
 * Generates an Annual CPA Tax Pack combining 1099-B reconciliation, Form 8949 Boxes A/B/D/E,
 * cross-account Code W / Rev. Rul. 2008-5 alerts, and IRC § 1091(d) tacked lots (Zero-PII) (ENH-C3).
 */
function generateAnnualTaxPackReport(params) {
  const p = params || {};
  const taxYear = parseInt(p.taxYear, 10) || new Date().getFullYear();
  const ss = p.ss || null;
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const recon = p.reconResult || (typeof reconcile1099BWithOsLedger === 'function'
    ? reconcile1099BWithOsLedger({
      taxYear,
      custodianRows: p.custodianRows || [],
      txns: p.txns || [],
      govLogs: p.govLogs || []
    })
    : { taxYear, status: 'UNKNOWN', form8949Summary: {}, discrepancies: [], codeWAdjustments: [], revRul20085Forfeitures: [], totals1099B: {} });

  const ltcgBudget = typeof computeRemainingLtcgBudget === 'function'
    ? computeRemainingLtcgBudget(loadPolicyParams(ss, p.policyParams), p.txns || [], { taxYear, ytdRealizedGains: p.ytdRealizedLtcg })
    : { annualCap: 26600, annualBudget: 26600, ytdRealizedGains: 0, remainingBudget: 26600, remainingLtcgBudget: 26600 };

  const tackedLots = holdings.filter(h =>
    normalizeTaxBucket(h.taxBucket) === 'Taxable' &&
    String(h.lotSource || '').toUpperCase().includes('WASH')
  );

  const fmtUsd = (n) => `${n < 0 ? '-' : ''}$${Math.abs(parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const boxRowsHtml = ['A', 'B', 'D', 'E'].map(b => {
    const s = recon.form8949Summary[b] || { label: `Box ${b}`, count: 0, proceeds: 0, basis: 0, codeWAdj: 0, netGL: 0 };
    return `<tr>
      <td style="padding:6px 8px; border:1px solid #d1d5db;"><strong>${_escPlannerHtml(s.label)}</strong></td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; text-align:right;">${s.count}</td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; text-align:right;">${fmtUsd(s.proceeds)}</td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; text-align:right;">${fmtUsd(s.basis)}</td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; text-align:right;">${fmtUsd(s.codeWAdj)}</td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; font-weight:bold;">${fmtUsd(s.netGL)}</td>
    </tr>`;
  }).join('');

  const alertsHtml = (recon.discrepancies || []).length === 0
    ? '<li style="color:#274e13;"><strong>0 discrepancies detected</strong> — 1099-B totals & cross-account § 1091 checks match OS ledger.</li>'
    : (recon.discrepancies || []).map(d =>
      `<li><strong>[${_escPlannerHtml(d.severity)} | ${_escPlannerHtml(d.code)}]</strong> ${_escPlannerHtml(d.detail)}</li>`
    ).join('');

  const html = `
    <div style="font-family:Arial, sans-serif; color:#111827; padding:10px; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:17px;">Portfolio OS v${_escPlannerHtml(CONFIG.VERSION)} &bull; ${taxYear} Annual CPA Tax Pack (Schedule D / Form 8949)</h2>
        <div style="font-size:12px; opacity:0.9;">Status: ${_escPlannerHtml(recon.status)} &bull; Zero-PII Export (Raw Account Numbers Redacted)</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <h3 style="margin-top:0; font-size:14px; color:#1b365d;">1. Form 8949 Summary by Box (With Cross-Account Code W Adjustments)</h3>
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff;">
          <thead>
            <tr style="background:#334e68; color:#fff;">
              <th style="padding:6px 8px; text-align:left;">Form 8949 Category</th>
              <th style="padding:6px 8px; text-align:right;">Trades</th>
              <th style="padding:6px 8px; text-align:right;">Proceeds</th>
              <th style="padding:6px 8px; text-align:right;">Cost Basis</th>
              <th style="padding:6px 8px; text-align:right;">Code W Adj</th>
              <th style="padding:6px 8px; text-align:right;">Net G/L</th>
            </tr>
          </thead>
          <tbody>${boxRowsHtml}</tbody>
        </table>

        <h3 style="font-size:14px; color:#1b365d; margin-top:16px;">2. Cross-Account Wash-Sale (§ 1091 / Rev. Rul. 2008-5) &amp; Ledger Alerts</h3>
        <ul style="font-size:12.5px; margin:6px 0 12px 18px;">${alertsHtml}</ul>

        <h3 style="font-size:14px; color:#1b365d;">3. IPS Sec 9 LTCG Budget &amp; § 1091(d) Tacked Lots</h3>
        <p style="font-size:12.5px; margin:4px 0;">
          <strong>Adjusted Net Schedule D G/L:</strong> ${fmtUsd(recon.totals1099B.adjustedNetGL || 0)} &nbsp;|&nbsp;
          <strong>IPS Normal-Year LTCG Budget:</strong> ${fmtUsd(ltcgBudget.annualBudget)} (Remaining: ${fmtUsd(ltcgBudget.remainingLtcgBudget)}) &nbsp;|&nbsp;
          <strong>Open § 1091(d) Stepped-Up Lots:</strong> ${tackedLots.length}
        </p>
      </div>
    </div>
  `;

  const plainText = [
    `Portfolio OS ${taxYear} Annual CPA Tax Pack [${recon.status}]`,
    recon.summary,
    ...(recon.discrepancies || []).map(d => `- [${d.severity}] ${d.code}: ${d.detail}`),
    `Adjusted Net Schedule D G/L: ${fmtUsd(recon.totals1099B.adjustedNetGL || 0)} | Open Tacked Lots: ${tackedLots.length}`
  ].join('\n');

  const leakScan = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return {
    taxYear,
    status: recon.status,
    recon,
    ltcgBudget,
    tackedLotCount: tackedLots.length,
    zeroPiiClean: leakScan.clean,
    html,
    plainText
  };
}

// =========================================================================
// v2.11.0 (ENH-B5): ROBO-ADVISOR FEE-AVOIDED & VERIFIED TAX-ALPHA SCORECARD
// =========================================================================

/**
 * Computes annual & cumulative robo-advisor management fees avoided (default 25 bps/yr),
 * combined with realized TLH Tax Alpha (ENH-C2) and estimated QBI/Pre-Tax shield (ENH-B5).
 */
function computeRoboFeeAndValueScorecard(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const feeBps = Math.max(0, parseFloat(getPolicyParam(policyParams, 'ROBO_BENCHMARK_FEE_BPS', 25)) || 25);
  const portfolioValue = Math.max(0, parseFloat(p.portfolioValue) || 1250000);
  const yearsActive = Math.max(0.1, parseFloat(p.yearsActive) || 1.0);
  const annualOperatorHours = Math.max(0.5, parseFloat(p.annualOperatorHours) || 2.4);

  const annualFeeAvoided = fromCents(toCents(portfolioValue * (feeBps / 10000)));
  const cumulativeFeeAvoided = fromCents(toCents(annualFeeAvoided * yearsActive));

  const tlhLedger = p.tlhLedger || (typeof computeAnnualTlhAndTaxAlphaLedger === 'function'
    ? computeAnnualTlhAndTaxAlphaLedger({ taxYear: p.taxYear, txns: p.txns || [], priorCarryforwardLoss: p.priorCarryforwardLoss })
    : { estimatedTaxDollarsSaved: 0, totalLossesHarvested: 0, ordinaryOffsetUsed: 0, carryforwardToNextYear: 0 });
  const realizedTlhAlpha = parseFloat(tlhLedger.estimatedTaxDollarsSaved) || 0;
  const estQbiElectionAlpha = Math.max(0, parseFloat(p.estQbiElectionAlpha) || 0);
  const totalVerifiedValue = fromCents(toCents(cumulativeFeeAvoided + realizedTlhAlpha + estQbiElectionAlpha));
  const valuePerOperatorHour = fromCents(toCents(totalVerifiedValue / (annualOperatorHours * Math.max(1, yearsActive))));

  return {
    portfolioValue,
    feeBps,
    annualFeeAvoided,
    cumulativeFeeAvoided,
    realizedTlhAlpha,
    estQbiElectionAlpha,
    totalVerifiedValue,
    annualOperatorHours,
    valuePerOperatorHour,
    tlhLedger,
    summary: `Robo Fee Avoided (${feeBps}bps): $${annualFeeAvoided.toLocaleString()}/yr | Cum Fees: $${cumulativeFeeAvoided.toLocaleString()} | Realized TLH Alpha: $${realizedTlhAlpha.toLocaleString()} | Effective ROI: $${valuePerOperatorHour.toLocaleString()}/hr`
  };
}

// =========================================================================
// v3.2.0 (HORIZON 4 PART B): FEAT-13 § 1014 SHIELD, ENH-C5 DAF & ENH-A5 RMD/QCD
// =========================================================================

const IRS_UNIFORM_LIFETIME_DIVISOR = {
  72: 27.4, 73: 26.5, 74: 25.5, 75: 24.6, 76: 23.7, 77: 22.9, 78: 22.0, 79: 21.1,
  80: 20.2, 81: 19.4, 82: 18.5, 83: 17.7, 84: 16.8, 85: 16.0, 86: 15.2, 87: 14.4,
  88: 13.7, 89: 12.9, 90: 12.2, 91: 11.5, 92: 10.8, 93: 10.1, 94: 9.5, 95: 8.9
};

/**
 * FEAT-13: IRC § 1014 Step-Up-in-Basis & Actuarial Lot-Preservation Shield.
 * Locks ultra-low-basis Long-Term Taxable lots against discretionary sales when
 * StepUp_Toll_Pct >= STEP_UP_TOLL_HURDLE_PCT (default 12%) and owner age >= 72.
 */
function evaluateStepUpInBasisShield(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const pack = _resolvePackForPlanner(p, hh).pack;
  const rates = resolveHouseholdTaxRates(hh, pack);
  const policyParams = loadPolicyParams(ss, p.policyParams);

  const startAge = p.stepUpShieldStartAge !== undefined
    ? parseInt(p.stepUpShieldStartAge, 10)
    : (parseInt(getPolicyParam(policyParams, 'STEP_UP_SHIELD_START_AGE', 72), 10) || 72);
  const hurdlePct = p.stepUpTollHurdlePct !== undefined
    ? parseFloat(p.stepUpTollHurdlePct)
    : (parseFloat(getPolicyParam(policyParams, 'STEP_UP_TOLL_HURDLE_PCT', 0.120)) || 0.120);
  const propRegime = String(p.propertyRegime || hh.propertyRegime || 'COMMON_LAW').toUpperCase();
  const emergencyOverride = Boolean(p.emergencyLiquidityOverride);
  const accounts = Array.isArray(p.accounts) ? p.accounts : (CONFIG.DEFAULT_ACCOUNTS || []);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];

  const evaluatedLots = [];
  const shieldedLots = [];
  const lockedLotIds = [];
  let totalAvoidedTaxDollars = 0;

  for (const l of holdings) {
    if (!l || normalizeTaxBucket(l.taxBucket || 'Taxable') !== 'Taxable') continue;
    const shares = parseFloat(l.shares) || 0;
    const mv = parseFloat(l.marketValue) || 0;
    const basis = parseFloat(l.costBasis) || 0;
    const daysHeld = parseFloat(l.daysHeld) || 0;
    if (shares <= 0 || mv <= 0 || daysHeld <= 365 || mv <= basis) continue;

    const acct = accounts.find(a => a && a.accountId === l.accountId) || {};
    const effectiveAge = Math.max(parseInt(l.ownerAge || acct.ownerAge || 0, 10) || 0, rates.maxOwnerAge || 0);
    const ownerStr = String(l.owner || acct.owner || 'Joint');
    const isJoint = /joint/i.test(ownerStr);
    const stepUpFraction = propRegime === 'COMMUNITY_PROPERTY' ? 1.0 : (isJoint ? 0.5 : 1.0);

    const gainRatio = mv > 0 ? Math.max(0, (mv - basis) / mv) : 0;
    const stepUpTollPct = gainRatio * rates.combinedLtcgRate * stepUpFraction;
    const avoidedTaxDollars = fromCents(toCents((mv - basis) * rates.combinedLtcgRate * stepUpFraction));
    const locked = !emergencyOverride && effectiveAge >= startAge && stepUpTollPct >= hurdlePct;

    const rec = {
      lotId: l.lotId || `${l.accountId}_${l.ticker}`,
      accountId: l.accountId,
      ticker: String(l.ticker || '').toUpperCase(),
      marketValue: fromCents(toCents(mv)),
      costBasis: fromCents(toCents(basis)),
      embeddedGainPct: Number((gainRatio * 100).toFixed(2)),
      stepUpFraction,
      stepUpTollPct: Number(stepUpTollPct.toFixed(4)),
      avoidedTaxDollars,
      effectiveAge,
      locked,
      status: locked ? 'STEP_UP_LOCKED' : (emergencyOverride ? 'EMERGENCY_OVERRIDE_UNLOCKED' : 'ELIGIBLE_NO_SHIELD'),
      retitlingNote: (propRegime === 'COMMON_LAW' && isJoint && gainRatio >= 0.60)
        ? 'Common-law JTWROS gets 50% step-up; review individual/trust titling with estate counsel (note IRC Sec. 1014(e) 1-yr boomerang rule).'
        : ''
    };
    evaluatedLots.push(rec);
    if (locked) {
      lockedLotIds.push(rec.lotId);
      shieldedLots.push(rec);
      totalAvoidedTaxDollars = fromCents(toCents(totalAvoidedTaxDollars + avoidedTaxDollars));
    }
  }

  return {
    shieldActiveForAge: rates.maxOwnerAge >= startAge,
    maxOwnerAge: rates.maxOwnerAge,
    startAge,
    hurdlePct,
    propertyRegime: propRegime,
    emergencyOverride,
    lockedLotIds,
    shieldedLots,
    totalAvoidedTaxDollars,
    evaluatedLots,
    summary: shieldedLots.length > 0
      ? `[SHIELD ACTIVE: IRC § 1014] ${shieldedLots.length} lot(s) STEP_UP_LOCKED (Avoided Tax Toll: $${totalAvoidedTaxDollars.toLocaleString()})`
      : `IRC § 1014 Shield: 0 lots locked (Age ${rates.maxOwnerAge} vs Start ${startAge}, Hurdle ${(hurdlePct * 100).toFixed(1)}%).`
  };
}

/**
 * ENH-C5 (FEAT-03 + DEC-02): Appreciated-Lot Charitable & Donor-Advised Fund (DAF) Optimizer.
 * Ranks Long-Term Taxable lots by highest embedded gain ratio, enforces 2026 0.5% AGI floor
 * + 35% deduction benefit cap + standard-vs-itemized hurdle, and compares against cash gifting.
 */
function evaluateCharitableDafLotOptimizer(params) {
  const p = params || {};
  const targetGift = Math.max(0, parseFloat(p.targetGiftDollars) || 0);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { resolvedTp, pack } = _resolvePackForPlanner(p, hh, { carryForward: p.carryForwardTaxPack });
  const rates = resolveHouseholdTaxRates(hh, pack);
  const holdings = Array.isArray(p.taxableHoldings) ? p.taxableHoldings : [];

  let excludedShortTermCount = 0;
  const candidates = [];
  for (const l of holdings) {
    if (!l || normalizeTaxBucket(l.taxBucket || 'Taxable') !== 'Taxable') continue;
    const shares = parseFloat(l.shares) || 0;
    const mv = parseFloat(l.marketValue) || 0;
    const basis = parseFloat(l.costBasis) || 0;
    if (shares <= 0 || mv - basis <= 0.01) continue;
    if ((parseFloat(l.daysHeld) || 0) <= 365) {
      excludedShortTermCount++;
      continue;
    }
    const livePx = parseFloat(l.price) || (mv / shares);
    const basisPerSh = basis / shares;
    const gainPerSh = Math.max(0, livePx - basisPerSh);
    const gainRatio = livePx > 0 ? (gainPerSh / livePx) : 0;
    candidates.push({
      lotId: l.lotId || `${l.accountId}_${l.ticker}`,
      accountId: l.accountId,
      ticker: String(l.ticker || '').toUpperCase(),
      slotId: l.slotId || resolveSlotIdForTicker(l.ticker),
      shares,
      livePx,
      basisPerSh,
      gainPerSh,
      gainRatio
    });
  }
  candidates.sort((a, b) => b.gainRatio - a.gainRatio);

  const wholeSharesOnly = p.wholeSharesOnly !== false;
  const selectedLots = [];
  let remDollars = targetGift;
  let actualGiftValue = 0;
  let totalBasisDonated = 0;
  let totalAvoidedGain = 0;

  for (const c of candidates) {
    if (remDollars <= 0.01) break;
    const rawSh = c.livePx > 0 ? (remDollars / c.livePx) : 0;
    const donateShares = wholeSharesOnly
      ? Math.min(c.shares, Math.floor(rawSh + 1e-9))
      : Math.min(c.shares, parseFloat(rawSh.toFixed(4)));
    if (donateShares <= 0) continue;

    const giftFmv = fromCents(toCents(donateShares * c.livePx));
    const lotBasis = fromCents(toCents(donateShares * c.basisPerSh));
    const avoidedGain = Math.max(0, fromCents(toCents(giftFmv - lotBasis)));
    selectedLots.push({
      accountId: c.accountId,
      lotId: c.lotId,
      ticker: c.ticker,
      slotId: c.slotId,
      donateShares,
      livePrice: c.livePx,
      basisPerShare: fromCents(toCents(c.basisPerSh)),
      giftFmv,
      avoidedGain,
      gainRatioPct: Number((c.gainRatio * 100).toFixed(1))
    });
    actualGiftValue = fromCents(toCents(actualGiftValue + giftFmv));
    totalBasisDonated = fromCents(toCents(totalBasisDonated + lotBasis));
    totalAvoidedGain = fromCents(toCents(totalAvoidedGain + avoidedGain));
    remDollars = Math.max(0, remDollars - giftFmv);
  }

  // DEC-02: 2026 Schedule A 0.5% AGI charitable floor, standard deduction hurdle, and 35% federal benefit cap
  const agiVal = p.agi !== undefined ? Math.max(0, parseFloat(p.agi) || 0) : rates.magi;
  const floorPct = (pack.cliffs && pack.cliffs.charitableAgiFloorPct !== undefined) ? pack.cliffs.charitableAgiFloorPct : 0.005;
  const capRate = (pack.cliffs && pack.cliffs.charitableMaxBenefitRate !== undefined) ? pack.cliffs.charitableMaxBenefitRate : 0.35;
  const stdBase = (pack.standardDeduction && pack.standardDeduction[rates.filingStatus]) || 32200;
  const seniorCount = Array.isArray(hh.investors) ? hh.investors.filter(inv => (inv.ageAtYearEnd || inv.age || 0) >= 65).length : 0;
  const stdDed = stdBase + seniorCount * ((pack.senior65AddOnPerPerson && pack.senior65AddOnPerPerson[rates.filingStatus]) || 0);
  const otherItemized = Math.max(0, parseFloat(p.otherItemizedDeductions) || 0);
  const agiFloorDollars = fromCents(toCents(agiVal * floorPct));
  const deductibleAboveFloor = Math.max(0, fromCents(toCents(actualGiftValue - agiFloorDollars)));
  const baselineDed = Math.max(stdDed, otherItemized);
  const incrementalItemizedDeduction = Math.max(0, fromCents(toCents((otherItemized + deductibleAboveFloor) - baselineDed)));

  const effectiveOrdDedRate = Math.min(rates.fedOrdRate, capRate) + (rates.stateOrdRate || 0);
  const incomeTaxSavedFromDeduction = fromCents(toCents(incrementalItemizedDeduction * effectiveOrdDedRate));
  const avoidedLtcgTax = fromCents(toCents(totalAvoidedGain * rates.combinedLtcgRate));
  const totalTaxAlpha = fromCents(toCents(incomeTaxSavedFromDeduction + avoidedLtcgTax));

  const replenishWithCash = p.replenishWithCash !== false;
  const replenishOrderHint = (replenishWithCash && actualGiftValue > 0)
    ? `Donate shares directly to DAF/Charity (never sell first), then deploy $${actualGiftValue.toLocaleString()} cash via Monthly Contribution Engine to step up portfolio cost basis.`
    : '';

  return {
    targetGiftDollars: targetGift,
    actualGiftValue,
    totalBasisDonated,
    totalAvoidedGain,
    excludedShortTermCount,
    selectedLots,
    agiFloorDollars,
    deductibleAboveFloor,
    standardDeduction: stdDed,
    otherItemizedDeductions: otherItemized,
    incrementalItemizedDeduction,
    effectiveOrdDedRate: Number(effectiveOrdDedRate.toFixed(4)),
    incomeTaxSavedFromDeduction,
    avoidedLtcgTax,
    totalTaxAlpha,
    cashGiftTaxSaved: incomeTaxSavedFromDeduction,
    advantageOverCashGift: avoidedLtcgTax,
    replenishOrderHint,
    instructionText: selectedLots.length > 0
      ? selectedLots.map(s => `[${s.accountId}] GIFT ${s.donateShares} sh ${s.ticker} (${s.lotId}, GainRatio=${s.gainRatioPct}%, FMV $${s.giftFmv.toFixed(0)}) -> Avoided LTCG $${s.avoidedGain.toFixed(0)}`).join(' ; ') + ` | Total Tax Alpha=$${totalTaxAlpha.toFixed(2)} (Ded=$${incomeTaxSavedFromDeduction.toFixed(2)} + LTCG Saved=$${avoidedLtcgTax.toFixed(2)})`
      : 'NO ELIGIBLE LONG-TERM APPRECIATED TAXABLE LOTS FOR DAF GIFT'
  };
}

/**
 * SECURE 2.0 RMD Start-Age Resolver (shared across Decumulation & Multi-Year Glidepath planners).
 */
function getRmdStartAge(birthYear) {
  const by = parseInt(birthYear, 10) || 1980;
  return by <= 1950 ? 72 : (by <= 1959 ? 73 : 75);
}

/**
 * ENH-A5 (FEAT-12): Owner-Level SECURE 2.0 RMD, $111k IRA QCD vs DAF Arbitrage & Multi-Bucket Decumulation Sequencer.
 */
function evaluateRmdQcdAndDecumulationPlan(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, resolvedTp, pack } = _resolvePackForPlanner(p, hh, { carryForward: p.carryForwardTaxPack, ss });
  if (resolvedTp.paused && !p.taxPack) {
    return {
      status: 'TAX_PACK_MISSING_FOR_YEAR',
      activeTaxYear: yrInfo.activeTaxYear,
      taxPackStatus: resolvedTp.status,
      taxYear: parseInt(yrInfo.activeTaxYear, 10) || 2026,
      owners: [],
      warnings: [],
      totalHouseholdRmd: 0,
      totalEligibleDirectIraQcd: 0,
      summary: `TAX PACK PAUSED (${yrInfo.activeTaxYear}): Statutory tax pack missing; RMD/QCD planner paused until tax pack is loaded.`
    };
  }
  const rates = resolveHouseholdTaxRates(hh, pack);
  const taxYear = parseInt(yrInfo.activeTaxYear, 10) || 2026;
  const qcdAnnualLimitPerOwner = (pack.retirementCaps && pack.retirementCaps.qcdPerPerson) || 111000;

  const ownerSpecs = Array.isArray(p.owners) && p.owners.length > 0
    ? p.owners
    : (hh.investors || []).map(inv => ({
      id: inv.id,
      name: inv.name || inv.id,
      age: inv.ageAtYearEnd || inv.age || 46,
      birthYear: parseInt(String(inv.birthYearMonth || '1980').slice(0, 4), 10) || (taxYear - (inv.ageAtYearEnd || 46)),
      tradIraBalance: 0,
      plan401kBalance: 0,
      targetQcdDollars: 0
    }));

  const ownerResults = [];
  let totalHouseholdRmd = 0;
  let totalEligibleDirectIraQcd = 0;
  const warnings = [];

  for (const ow of ownerSpecs) {
    const age = parseFloat(ow.age || ow.ageAtYearEnd) || 52;
    const birthYear = parseInt(ow.birthYear, 10) || (taxYear - Math.floor(age));
    const rmdStartAge = getRmdStartAge(birthYear);
    const divisor = IRS_UNIFORM_LIFETIME_DIVISOR[Math.min(95, Math.max(72, Math.floor(age)))] || 27.4;
    const tradIraBal = Math.max(0, parseFloat(ow.tradIraBalance) || 0);
    const plan401kBal = Math.max(0, parseFloat(ow.plan401kBalance) || 0);
    const rmdSubject = age >= rmdStartAge;

    const iraRmd = rmdSubject && tradIraBal > 0 ? fromCents(toCents(tradIraBal / divisor)) : 0;
    const plan401kRmd = rmdSubject && plan401kBal > 0 ? fromCents(toCents(plan401kBal / divisor)) : 0;
    const ownerTotalRmd = fromCents(toCents(iraRmd + plan401kRmd));

    const qcdEligibleAge = age >= 70.5;
    const requestedQcd = Math.max(0, parseFloat(ow.targetQcdDollars) || 0);
    const eligibleDirectIraQcd = qcdEligibleAge
      ? fromCents(toCents(Math.min(qcdAnnualLimitPerOwner, tradIraBal, requestedQcd)))
      : 0;

    if (qcdEligibleAge && requestedQcd > tradIraBal && plan401kBal > 0) {
      warnings.push({
        ownerId: ow.id,
        code: 'ROLLOVER_401K_TO_IRA_FOR_QCD',
        detail: `${ow.name || ow.id} has $${plan401kBal.toLocaleString()} in a 401(k) and insufficient Trad IRA ($${tradIraBal.toLocaleString()}) for a $${requestedQcd.toLocaleString()} QCD; IRC Sec. 408(d)(8)(B) excludes 401(k)s — execute partial IRA rollover before year-end.`
      });
    }
    if (rmdSubject && eligibleDirectIraQcd > 0) {
      warnings.push({
        ownerId: ow.id,
        code: 'QCD_FIRST_DOLLAR_RULE',
        detail: `Execute $${eligibleDirectIraQcd.toLocaleString()} direct IRA QCD BEFORE taking cash RMD for ${ow.name || ow.id} (IRS First-Dollar Rule).`
      });
    }

    totalHouseholdRmd = fromCents(toCents(totalHouseholdRmd + ownerTotalRmd));
    totalEligibleDirectIraQcd = fromCents(toCents(totalEligibleDirectIraQcd + eligibleDirectIraQcd));
    ownerResults.push({
      id: ow.id,
      name: ow.name || ow.id,
      age,
      birthYear,
      rmdStartAge,
      rmdSubject,
      divisor: rmdSubject ? divisor : null,
      tradIraBalance: tradIraBal,
      plan401kBalance: plan401kBal,
      iraRmd,
      plan401kRmd,
      totalRmd: ownerTotalRmd,
      qcdEligibleAge,
      qcdCap: qcdEligibleAge ? qcdAnnualLimitPerOwner : 0,
      eligibleDirectIraQcd
    });
  }

  // Compare Charity Funding Paths: IRA QCD vs Appreciated Taxable Stock DAF
  const targetCharity = Math.max(0, parseFloat(p.targetCharityDollars) || 0);
  const dafAlt = evaluateCharitableDafLotOptimizer({
    targetGiftDollars: targetCharity,
    taxableHoldings: p.taxableHoldings || [],
    agi: p.agi,
    otherItemizedDeductions: p.otherItemizedDeductions,
    householdCfg: hh,
    taxPack: pack
  });

  const maxHouseholdQcd = ownerResults.filter(o => o.qcdEligibleAge).reduce((s, o) => s + Math.min(qcdAnnualLimitPerOwner, o.tradIraBalance), 0);
  const executableQcdDollars = Math.min(targetCharity, maxHouseholdQcd);
  const irmaaSurchargeSaved = parseFloat(p.irmaaSurchargeAvoidedIfQcd) || 0;
  const qcdTaxSaved = fromCents(toCents(executableQcdDollars * rates.combinedOrdDivRate + irmaaSurchargeSaved));
  const optimalCharityPath = (executableQcdDollars >= targetCharity && targetCharity > 0 && qcdTaxSaved >= dafAlt.totalTaxAlpha)
    ? 'IRA_QCD_DIRECT'
    : (dafAlt.selectedLots.length > 0 ? 'TAXABLE_APPRECIATED_STOCK_DAF' : 'IRA_QCD_OR_CASH');

  // 5-Step Multi-Bucket Decumulation Spending Waterfall
  const stepUpEval = evaluateStepUpInBasisShield({
    holdings: p.taxableHoldings || [],
    accounts: p.accounts,
    householdCfg: hh,
    taxPack: pack,
    emergencyLiquidityOverride: p.emergencyLiquidityOverride
  });
  const lockedSet = new Set(stepUpEval.lockedLotIds || []);

  const spendingNeed = Math.max(0, parseFloat(p.annualSpendingNeedDollars) || 0);
  let remSpend = spendingNeed;

  const step1NetCashRmd = Math.max(0, fromCents(toCents(totalHouseholdRmd - totalEligibleDirectIraQcd)));
  const usedStep1Rmd = Math.min(remSpend, step1NetCashRmd);
  remSpend = Math.max(0, fromCents(toCents(remSpend - usedStep1Rmd)));

  const availTaxCash = Math.max(0, parseFloat(p.availableTaxableCashDollars) || 0);
  const step2TaxableCash = Math.min(remSpend, availTaxCash);
  remSpend = Math.max(0, fromCents(toCents(remSpend - step2TaxableCash)));

  // FEAT-21 (§ 223(d)(2)): Tax-free HSA Deferred-Reimbursement Receipt Reserve drawn before Taxable sales
  const hsaReceiptEval = p.hsaReceiptLedger
    ? (p.hsaReceiptLedger.actionableTaxFreeReserveUsd !== undefined
      ? p.hsaReceiptLedger
      : (typeof evaluateHsaReceiptReserveLedger === 'function' ? evaluateHsaReceiptReserveLedger(p.hsaReceiptLedger) : null))
    : null;
  const availHsaReceipt = Math.max(0, parseFloat(
    p.availableHsaReceiptReserveDollars !== undefined
      ? p.availableHsaReceiptReserveDollars
      : (hsaReceiptEval ? hsaReceiptEval.actionableTaxFreeReserveUsd : 0)
  ) || 0);
  const step2bHsaReceiptReserve = Math.min(remSpend, availHsaReceipt);
  remSpend = Math.max(0, fromCents(toCents(remSpend - step2bHsaReceiptReserve)));

  const unlockedTaxLots = (p.taxableHoldings || []).filter(l =>
    l && normalizeTaxBucket(l.taxBucket || 'Taxable') === 'Taxable' &&
    !_isCashEquivalentTicker(l.ticker) &&
    !lockedSet.has(l.lotId) &&
    (l.shares || 0) > 0
  );
  const unlockedTaxCap = fromCents(unlockedTaxLots.reduce((s, l) => s + toCents(l.marketValue || 0), 0));
  const step3UnlockedTaxLots = Math.min(remSpend, unlockedTaxCap);
  remSpend = Math.max(0, fromCents(toCents(remSpend - step3UnlockedTaxLots)));

  const preTaxBalTotal = ownerSpecs.reduce((s, o) => s + (parseFloat(o.tradIraBalance) || 0) + (parseFloat(o.plan401kBalance) || 0), 0);
  const remPreTaxBal = Math.max(0, fromCents(toCents(preTaxBalTotal - totalHouseholdRmd)));
  const preTaxRoom = p.preTaxBracketFillRoomDollars !== undefined ? Math.max(0, parseFloat(p.preTaxBracketFillRoomDollars)) : remPreTaxBal;
  const step4BracketPreTax = Math.min(remSpend, remPreTaxBal, preTaxRoom);
  remSpend = Math.max(0, fromCents(toCents(remSpend - step4BracketPreTax)));

  const availRothHsa = Math.max(0, parseFloat(p.availableRothHsaDollars) || 0);
  const step5RothHsa = Math.min(remSpend, availRothHsa);
  remSpend = Math.max(0, fromCents(toCents(remSpend - step5RothHsa)));

  return {
    activeTaxYear: yrInfo.activeTaxYear,
    taxYear,
    taxPackStatus: resolvedTp.status,
    taxPackPaused: resolvedTp.paused,
    taxPackWarning: resolvedTp.bannerWarning,
    owners: ownerResults,
    totalHouseholdRmd,
    totalEligibleDirectIraQcd,
    netCashRmdObligation: step1NetCashRmd,
    charityArbitrage: {
      targetCharityDollars: targetCharity,
      executableQcdDollars,
      qcdTaxSaved,
      dafStockTaxAlpha: dafAlt.totalTaxAlpha,
      recommendedPath: optimalCharityPath,
      netQcdAdvantage: fromCents(toCents(qcdTaxSaved - dafAlt.totalTaxAlpha))
    },
    hsaReceiptReserve: hsaReceiptEval,
    stepUpShield: stepUpEval,
    waterfall: {
      annualSpendingNeedDollars: spendingNeed,
      step1NetCashRmd: usedStep1Rmd,
      step2TaxableCash,
      step2bHsaReceiptReserve,
      step3UnlockedTaxLots,
      step4BracketPreTax,
      step5RothHsa,
      unfundedShortfall: remSpend
    },
    warnings,
    summary: `Decumulation (${taxYear}): Total RMD=$${totalHouseholdRmd.toLocaleString()} | QCD=$${totalEligibleDirectIraQcd.toLocaleString()} | Charity=${optimalCharityPath} | ShieldedLots=${stepUpEval.lockedLotIds.length}${step2bHsaReceiptReserve > 0 ? ` | HSA Receipt Reserve=$${step2bHsaReceiptReserve.toLocaleString()}` : ''} | Shortfall=$${remSpend.toFixed(0)}`
  };
}

/**
 * Generates Zero-PII HTML Modal combining Charitable DAF, RMD/QCD Arbitrage, and § 1014 Shield (Menu #24).
 */
function generateLifecycleAndCharitableReportHtml(params) {
  const p = params || {};
  const daf = p.daf || evaluateCharitableDafLotOptimizer({
    targetGiftDollars: p.targetGiftDollars !== undefined ? p.targetGiftDollars : 15000,
    taxableHoldings: p.holdings || p.taxableHoldings || [],
    householdCfg: p.householdCfg
  });
  const decum = p.decum || evaluateRmdQcdAndDecumulationPlan({
    owners: p.owners,
    taxableHoldings: p.holdings || p.taxableHoldings || [],
    accounts: p.accounts,
    targetCharityDollars: p.targetGiftDollars !== undefined ? p.targetGiftDollars : 15000,
    annualSpendingNeedDollars: p.annualSpendingNeedDollars !== undefined ? p.annualSpendingNeedDollars : 100000,
    availableTaxableCashDollars: p.availableTaxableCashDollars || 0,
    availableRothHsaDollars: p.availableRothHsaDollars || 0,
    householdCfg: p.householdCfg
  });

  const lotRows = daf.selectedLots.map(s => `
    <tr>
      <td style="padding:5px 8px; border:1px solid #d1d5db;">${_escPlannerHtml(s.accountId)}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;"><strong>${_escPlannerHtml(s.ticker)}</strong> (${_escPlannerHtml(s.lotId)})</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">${s.donateShares} sh</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${s.giftFmv.toLocaleString()}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">${s.gainRatioPct}% ($${s.avoidedGain.toLocaleString()})</td>
    </tr>
  `).join('') || '<tr><td colspan="5" style="padding:6px 8px; color:#6b7280;">No eligible Long-Term appreciated Taxable lots found (&gt;365d).</td></tr>';

  const html = `
    <div style="font-family:Arial, sans-serif; color:#111827; padding:10px; max-width:840px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${_escPlannerHtml(CONFIG.VERSION)} &bull; Charitable DAF, RMD/QCD &amp; § 1014 Step-Up Suite</h2>
        <div style="font-size:12px; opacity:0.9;">Zero-PII Lifecycle Planner &bull; ${decum.owners.length} Household Owner(s) &bull; Shield Hurdle ${(decum.stepUpShield.hurdlePct * 100).toFixed(1)}%</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <h3 style="margin-top:0; font-size:14px; color:#1b365d;">1. Appreciated-Lot Charitable / DAF Optimizer (Target $${Math.round(daf.targetGiftDollars).toLocaleString()})</h3>
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff; margin-bottom:8px;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:5px 8px; text-align:left;">Account</th><th style="padding:5px 8px; text-align:left;">Lot</th><th style="padding:5px 8px; text-align:right;">Shares</th><th style="padding:5px 8px; text-align:right;">Gift FMV</th><th style="padding:5px 8px; text-align:right;">Gain Ratio (Avoided)</th></tr></thead>
          <tbody>${lotRows}</tbody>
        </table>
        <div style="font-size:12px;"><strong>2026 Floor (0.5% AGI):</strong> $${daf.agiFloorDollars.toLocaleString()} | <strong>Total Tax Alpha vs Cash:</strong> $${daf.totalTaxAlpha.toLocaleString()} (+$${daf.advantageOverCashGift.toLocaleString()} avoided LTCG)</div>

        <h3 style="font-size:14px; color:#1b365d; margin-top:14px;">2. Owner RMD, $111k IRA QCD &amp; 5-Step Decumulation Waterfall</h3>
        <div style="font-size:12px;">
          <strong>Household RMD:</strong> $${decum.totalHouseholdRmd.toLocaleString()} | <strong>Approved Direct QCD:</strong> $${decum.totalEligibleDirectIraQcd.toLocaleString()} | <strong>Recommended Philanthropy Path:</strong> ${_escPlannerHtml(decum.charityArbitrage.recommendedPath)}<br/>
          <strong>Spending Waterfall ($${decum.waterfall.annualSpendingNeedDollars.toLocaleString()}):</strong>
          (1) Net RMD $${decum.waterfall.step1NetCashRmd.toLocaleString()} &rarr;
          (2) Tax Cash $${decum.waterfall.step2TaxableCash.toLocaleString()} &rarr;
          (3) High-Basis Lots $${decum.waterfall.step3UnlockedTaxLots.toLocaleString()} &rarr;
          (4) Pre-Tax Fill $${decum.waterfall.step4BracketPreTax.toLocaleString()} &rarr;
          (5) Roth/HSA $${decum.waterfall.step5RothHsa.toLocaleString()}
        </div>

        <h3 style="font-size:14px; color:#1b365d; margin-top:14px;">3. IRC § 1014 Step-Up-in-Basis Lot Shield</h3>
        <div style="font-size:12px;">${_escPlannerHtml(decum.stepUpShield.summary)}</div>
      </div>
    </div>
  `;

  const leakScan = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, zeroPiiClean: leakScan.clean, daf, decum };
}

// =========================================================================
// v3.3.0 (HORIZON 5): STRESS SIMULATOR + GUYTON-KLINGER & FAMILY OFFICE STATEMENT
// =========================================================================

const STRESS_SCENARIO_LIBRARY = [
  {
    id: 'DOTCOM_2000_2002',
    name: '2000-2002 Dot-Com Crash (Value Cushion)',
    shocks: { EQ_US_CORE: -0.45, EQ_INTL_CORE: -0.42, EQ_US_LCV: -0.10, EQ_US_SCV: 0.04, EQ_INTL_SCV: -0.08, FI_TREAS: 0.26, FI_TIPS: 0.28, CASH: 0.04 }
  },
  {
    id: 'GFC_2008_TROUGH',
    name: '2008-2009 Global Financial Crisis Trough',
    shocks: { EQ_US_CORE: -0.51, EQ_INTL_CORE: -0.56, EQ_US_LCV: -0.53, EQ_US_SCV: -0.55, EQ_INTL_SCV: -0.57, FI_TREAS: 0.13, FI_TIPS: -0.02, CASH: 0.02 }
  },
  {
    id: 'INFLATION_RATE_SHOCK_2022',
    name: '2022 Dual Stock/Bond Rate Shock',
    shocks: { EQ_US_CORE: -0.195, EQ_INTL_CORE: -0.160, EQ_US_LCV: -0.055, EQ_US_SCV: -0.045, EQ_INTL_SCV: -0.105, FI_TREAS: -0.125, FI_TIPS: -0.118, CASH: 0.015 }
  },
  {
    id: 'IPS_SEC3_10YR_FACTOR_LAG',
    name: 'IPS Sec 3 Severe Bear + 10-Pt Factor Lag (-37.6% Ref)',
    shocks: { EQ_US_CORE: -0.50, EQ_INTL_CORE: -0.50, EQ_US_LCV: -0.60, EQ_US_SCV: -0.60, EQ_INTL_SCV: -0.60, FI_TREAS: 0.00, FI_TIPS: 0.00, CASH: 0.00 }
  },
  {
    id: 'STAGFLATION_1973_1974',
    name: '1973-1974 Oil Stagflation (TIPS Protection)',
    shocks: { EQ_US_CORE: -0.38, EQ_INTL_CORE: -0.32, EQ_US_LCV: -0.22, EQ_US_SCV: -0.20, EQ_INTL_SCV: -0.24, FI_TREAS: -0.04, FI_TIPS: 0.11, CASH: 0.06 }
  }
];

/**
 * ENH-H5-1: Simulates historical crises + IPS Sec 3 severe factor-lag bear scenarios against live holdings,
 * tests IPS -35% drawdown review trigger, and evaluates Guyton-Klinger dynamic spending guardrails.
 */
function evaluatePortfolioStressAndGuardrails(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const holdings = Array.isArray(p.holdings)
    ? p.holdings
    : (ss && ss.getSheetByName && ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) && typeof _getLiveHoldings === 'function'
      ? _getLiveHoldings(ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS))
      : []);

  const maxDrawdownTrigger = parseFloat(getPolicyParam(policyParams, 'MAX_DRAWDOWN_TRIGGER', -0.35)) || -0.35;
  const targetEqWt = parseFloat(getPolicyParam(policyParams, 'TARGET_EQUITY_WT', 0.70)) || 0.70;
  const absBand = parseFloat(getPolicyParam(policyParams, 'ABS_ASSET_CLASS_BAND', 0.05)) || 0.05;
  const annualSpendingNeed = Math.max(1000, parseFloat(p.annualSpendingNeedUsd) || 100000);

  let emergencyReserve = 0;
  const investableHoldings = [];
  for (const h of holdings) {
    if (!h) continue;
    const b = normalizeTaxBucket(h.taxBucket || 'Taxable');
    const mv = parseFloat(h.marketValue) || 0;
    if (b === 'Emergency_Reserve') {
      emergencyReserve += mv;
      continue;
    }
    if (b === 'Excluded_Hobby' || b === 'Excluded_Satellite') continue;
    investableHoldings.push(h);
  }
  const startInvestable = fromCents(investableHoldings.reduce((s, h) => s + toCents(h.marketValue || 0), 0));

  const scenarios = (Array.isArray(p.scenarios) && p.scenarios.length > 0 ? p.scenarios : STRESS_SCENARIO_LIBRARY).map(sc => {
    let postEq = 0;
    let postFi = 0;
    let postCash = 0;
    for (const h of investableHoldings) {
      const mv = parseFloat(h.marketValue) || 0;
      const sId = String(h.slotId || '').toUpperCase();
      const tkr = String(h.ticker || '').toUpperCase();
      let shockKey = sId;
      if (sId.startsWith('CASH_') || tkr.startsWith('CASH_')) shockKey = 'CASH';
      else if (sc.shocks[sId] === undefined) shockKey = sId.startsWith('FI_') ? 'FI_TREAS' : 'EQ_US_CORE';
      const ret = sc.shocks[shockKey] !== undefined ? sc.shocks[shockKey] : 0;
      const postMv = Math.max(0, mv * (1 + ret));
      if (sId.startsWith('FI_')) postFi += postMv;
      else if (shockKey === 'CASH') postCash += postMv;
      else postEq += postMv;
    }
    const postTotal = fromCents(toCents(postEq + postFi + postCash));
    const dollarLoss = fromCents(toCents(postTotal - startInvestable));
    const drawdownPct = startInvestable > 0 ? Number(((postTotal - startInvestable) / startInvestable).toFixed(4)) : 0;
    const postEqPlusCash = fromCents(toCents(postEq + postCash));
    const postShockEqWt = postTotal > 0 ? Number((postEqPlusCash / postTotal).toFixed(4)) : 0;
    const breachesReview = drawdownPct <= maxDrawdownTrigger;
    const rebalanceAction = postShockEqWt < (targetEqWt - absBand)
      ? 'BUY_EQUITIES_FROM_BONDS'
      : (postShockEqWt > (targetEqWt + absBand) ? 'TRIM_EQUITIES_TO_BONDS' : 'HOLD_WITHIN_BANDS');
    const rebalanceShiftUsd = fromCents(toCents(Math.abs(targetEqWt * postTotal - postEqPlusCash)));
    const crisisRunwayYears = Number(((emergencyReserve + postFi) / annualSpendingNeed).toFixed(1));

    return {
      id: sc.id,
      name: sc.name,
      startInvestable,
      postShockInvestable: postTotal,
      dollarLoss,
      drawdownPct,
      postShockEqWt,
      breachesIps35PctReview: breachesReview,
      rebalanceAction,
      rebalanceShiftUsd,
      crisisRunwayYears
    };
  });

  // Guyton-Klinger Dynamic Retirement Spending Guardrails
  const gkIn = p.guytonKlingerInput || {};
  const gkPortfolio = Math.max(1, parseFloat(gkIn.portfolioValue !== undefined ? gkIn.portfolioValue : startInvestable) || 1250000);
  const initRate = parseFloat(gkIn.initialWithdrawalRate !== undefined ? gkIn.initialWithdrawalRate : getPolicyParam(policyParams, 'GK_INITIAL_WITHDRAWAL_RATE', 0.040)) || 0.040;
  const bandPct = parseFloat(gkIn.guardrailBandPct !== undefined ? gkIn.guardrailBandPct : getPolicyParam(policyParams, 'GK_GUARDRAIL_BAND_PCT', 0.200)) || 0.200;
  const cutRaisePct = parseFloat(gkIn.adjustmentPct !== undefined ? gkIn.adjustmentPct : 0.10) || 0.10;
  const curWithdrawal = parseFloat(gkIn.currentWithdrawalDollars !== undefined ? gkIn.currentWithdrawalDollars : (gkPortfolio * initRate)) || 0;
  const remYears = parseInt(gkIn.remainingHorizonYears !== undefined ? gkIn.remainingHorizonYears : 30, 10);
  const priorRet = parseFloat(gkIn.priorYearPortfolioReturn !== undefined ? gkIn.priorYearPortfolioReturn : 0.06);
  const inflationRate = parseFloat(gkIn.inflationRate !== undefined ? gkIn.inflationRate : 0.025);

  const upperRateCeiling = Number((initRate * (1 + bandPct)).toFixed(4));
  const lowerRateFloor = Number((initRate * (1 - bandPct)).toFixed(4));
  const currentRate = Number((curWithdrawal / gkPortfolio).toFixed(4));
  const inflationFreeze = priorRet < 0 && currentRate > initRate;
  const baseWithdrawal = inflationFreeze ? curWithdrawal : (curWithdrawal * (1 + inflationRate));

  let recommendedWithdrawalDollars = fromCents(toCents(baseWithdrawal));
  let ruleTriggered = inflationFreeze ? 'INFLATION_FREEZE_ONLY' : 'WITHIN_GUARDRAILS';
  if (currentRate > upperRateCeiling && remYears >= 15) {
    recommendedWithdrawalDollars = fromCents(toCents(baseWithdrawal * (1 - cutRaisePct)));
    ruleTriggered = 'CAPITAL_PRESERVATION_CUT_10PCT';
  } else if (currentRate < lowerRateFloor) {
    recommendedWithdrawalDollars = fromCents(toCents(baseWithdrawal * (1 + cutRaisePct)));
    ruleTriggered = 'PROSPERITY_RAISE_10PCT';
  }
  const postAdjustmentRate = Number((recommendedWithdrawalDollars / gkPortfolio).toFixed(4));

  return {
    startInvestable,
    emergencyReserve: fromCents(toCents(emergencyReserve)),
    maxDrawdownTrigger,
    scenarios,
    guytonKlinger: {
      portfolioValue: fromCents(toCents(gkPortfolio)),
      currentWithdrawalDollars: fromCents(toCents(curWithdrawal)),
      currentRate,
      initialWithdrawalRate: initRate,
      upperRateCeiling,
      lowerRateFloor,
      inflationFreeze,
      recommendedWithdrawalDollars,
      postAdjustmentRate,
      ruleTriggered
    }
  };
}

/**
 * Renders Zero-PII HTML Modal for Menu #25 (Historical Stress Simulator & Guyton-Klinger Guardrails).
 */
function renderStressAndGuardrailsHtml(stressEval) {
  const s = stressEval || evaluatePortfolioStressAndGuardrails({});
  const gk = s.guytonKlinger || {};
  const rows = (s.scenarios || []).map(sc => `
    <tr>
      <td style="padding:6px 8px; border:1px solid #d1d5db;"><strong>${_escPlannerHtml(sc.name)}</strong></td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(sc.postShockInvestable).toLocaleString()}</td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; color:#991b1b; font-weight:bold;">${(sc.drawdownPct * 100).toFixed(1)}%</td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; text-align:right;">${(sc.postShockEqWt * 100).toFixed(1)}%</td>
      <td style="padding:6px 8px; border:1px solid #d1d5db;">${sc.breachesIps35PctReview ? 'REVIEW (-35% BREACHED)' : 'HOLD POLICY'} (${_escPlannerHtml(sc.rebalanceAction)} $${Math.round(sc.rebalanceShiftUsd).toLocaleString()})</td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; text-align:right;">${sc.crisisRunwayYears} yrs</td>
    </tr>
  `).join('');

  const html = `
    <div style="font-family:Arial, sans-serif; color:#111827; padding:10px; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${_escPlannerHtml(CONFIG.VERSION)} &bull; Crisis Stress-Test &amp; Guyton-Klinger Guardrails</h2>
        <div style="font-size:12px; opacity:0.9;">Baseline Investable: $${Math.round(s.startInvestable).toLocaleString()} &bull; Emergency Floor: $${Math.round(s.emergencyReserve).toLocaleString()} &bull; IPS Sec 3 Trigger: ${(s.maxDrawdownTrigger * 100).toFixed(0)}%</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff; margin-bottom:12px;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:6px 8px; text-align:left;">Scenario</th><th style="padding:6px 8px; text-align:right;">Post-Shock</th><th style="padding:6px 8px; text-align:right;">Drawdown</th><th style="padding:6px 8px; text-align:right;">Post Eq%</th><th style="padding:6px 8px; text-align:left;">IPS Rebalance Action</th><th style="padding:6px 8px; text-align:right;">Bond+Cash Runway</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="background:#fff; border:1px solid #d1d5db; padding:10px 12px; border-radius:4px; font-size:12.5px;">
          <strong>Guyton-Klinger Dynamic Spending Guardrails:</strong> Rule = <code>${_escPlannerHtml(gk.ruleTriggered)}</code> | Current Rate = ${(gk.currentRate * 100).toFixed(2)}% (Band ${(gk.lowerRateFloor * 100).toFixed(1)}%–${(gk.upperRateCeiling * 100).toFixed(1)}%) | Recommended Annual Draw = <strong>$${Math.round(gk.recommendedWithdrawalDollars || 0).toLocaleString()}</strong> (${(gk.postAdjustmentRate * 100).toFixed(2)}%)
        </div>
      </div>
    </div>
  `;
  const leakScan = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, zeroPiiClean: leakScan.clean };
}

/**
 * ENH-H5-2: Generates Zero-PII 1st-of-Month "Family Office Statement" HTML Email & Executive Summary.
 */
function generateMonthlyExecutiveStatement(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const holdings = Array.isArray(p.holdings)
    ? p.holdings
    : (ss && ss.getSheetByName && ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) && typeof _getLiveHoldings === 'function'
      ? _getLiveHoldings(ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS))
      : []);
  const txns = Array.isArray(p.txns)
    ? p.txns
    : (ss && ss.getSheetByName && ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) && typeof _getRecentTransactions === 'function'
      ? _getRecentTransactions(ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D))
      : []);
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const asOfDate = String(p.asOfDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const monthKey = asOfDate.slice(0, 7);

  let investableTotal = 0, taxableTotal = 0, eqPlusCashTotal = 0, fiTotal = 0, emergTotal = 0, satelliteTotal = 0;
  for (const h of holdings) {
    if (!h) continue;
    const b = normalizeTaxBucket(h.taxBucket || 'Taxable');
    const sId = String(h.slotId || '').toUpperCase();
    const mv = parseFloat(h.marketValue) || 0;
    if (b === 'Emergency_Reserve') { emergTotal += mv; continue; }
    if (b === 'Excluded_Hobby' || b === 'Excluded_Satellite' || sId === 'EXCLUDED_SATELLITE') { satelliteTotal += mv; continue; }
    investableTotal += mv;
    if (b === 'Taxable') taxableTotal += mv;
    if (sId.startsWith('FI_')) fiTotal += mv;
    else eqPlusCashTotal += mv;
  }
  investableTotal = fromCents(toCents(investableTotal));
  emergTotal = fromCents(toCents(emergTotal));
  satelliteTotal = fromCents(toCents(satelliteTotal));
  const allInNetWorth = fromCents(toCents(investableTotal + emergTotal + satelliteTotal));
  const eqWtPct = investableTotal > 0 ? Number(((eqPlusCashTotal / investableTotal) * 100).toFixed(1)) : 0;
  const fiWtPct = investableTotal > 0 ? Number(((fiTotal / investableTotal) * 100).toFixed(1)) : 0;
  const taxableSharePct = investableTotal > 0 ? Number(((taxableTotal / investableTotal) * 100).toFixed(1)) : 0;
  const taxCapLim = parseFloat(getPolicyParam(policyParams, 'TAXABLE_CAPACITY_LIMIT', 0.511)) || 0.511;
  const headroomTo511Usd = fromCents(toCents(Math.max(0, (taxCapLim * investableTotal - taxableTotal) / (1 - taxCapLim))));

  let priorInvestable = p.priorInvestableTotal !== undefined ? parseFloat(p.priorInvestableTotal) : null;
  if (priorInvestable === null && ss) {
    const govSh = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
    if (govSh && govSh.getLastRow() >= 4) {
      const rows = govSh.getRange(4, 1, govSh.getLastRow() - 3, 7).getValues();
      for (let i = rows.length - 1; i >= 0; i--) {
        if (String(rows[i][2] || '').trim() === 'MONTHLY_SNAPSHOT' && parseFloat(rows[i][4]) > 0) {
          priorInvestable = parseFloat(rows[i][4]);
          break;
        }
      }
    }
  }
  const momDeltaUsd = priorInvestable !== null ? fromCents(toCents(investableTotal - priorInvestable)) : null;

  const cashDrag = p.cashDrag || (typeof evaluateCashDragAndOpportunityCost === 'function'
    ? evaluateCashDragAndOpportunityCost({ ss, holdings, txns, policyParams })
    : { status: 'OPTIMAL_ZERO_DRAG', totalIdleDeployableUsd: 0, overdueCashUsd: 0, annualizedDragUsd: 0, summary: 'Cash Drag: $0 idle' });
  const health = p.health || (typeof evaluateSystemHealthStatus === 'function'
    ? evaluateSystemHealthStatus({ ss, props: p.props, accountsData: p.accountsData })
    : { status: 'OK', bannerBadge: 'GREEN', summary: 'System Health: OK [GREEN]', checks: [] });
  const scorecard = p.scorecard || computeRoboFeeAndValueScorecard({
    ss,
    portfolioValue: investableTotal > 0 ? investableTotal : 1250000,
    txns,
    policyParams
  });
  const waveEval = (typeof evaluateStagedWaveStatuses === 'function')
    ? evaluateStagedWaveStatuses(holdings, accounts)
    : { nextDueWave: null, waves: [] };
  const nextWaveMeta = waveEval.nextDueWave && waveEval.waves ? waveEval.waves[waveEval.nextDueWave - 1] : null;

  const subject = `[Portfolio OS] ${monthKey} Monthly Family Office Statement — All-In Net Worth $${Math.round(allInNetWorth).toLocaleString()}`;
  const htmlBody = `
    <div style="max-width:720px; margin:0 auto; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; color:#111827; padding:10px;">
      <div style="background:#1b365d; color:#fff; padding:14px 18px; border-radius:6px 6px 0 0;">
        <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.8px;">Zero-PII Family Office Executive Brief &bull; Engine v${_escPlannerHtml(CONFIG.VERSION)}</div>
        <div style="font-size:18px; font-weight:bold; margin-top:2px;">Monthly Portfolio Statement (${_escPlannerHtml(monthKey)})</div>
        <div style="font-size:12px; opacity:0.9;">Generated ${_escPlannerHtml(asOfDate)} &bull; System Health: <strong>${_escPlannerHtml(health.status)} [${_escPlannerHtml(health.bannerBadge)}]</strong></div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 18px; background:#fff; border-radius:0 0 6px 6px;">
        <div style="background:#f0f4f8; padding:10px 12px; border-radius:5px; margin-bottom:12px; font-size:13px;">
          <strong>All-In Liquid Net Worth:</strong> $${Math.round(allInNetWorth).toLocaleString()}
          (Core Investable: <strong>$${Math.round(investableTotal).toLocaleString()}</strong>${momDeltaUsd !== null ? ` &bull; MoM: ${momDeltaUsd >= 0 ? '+' : '-'}$${Math.abs(Math.round(momDeltaUsd)).toLocaleString()}` : ''})<br/>
          <strong>Emergency Reserve:</strong> $${Math.round(emergTotal).toLocaleString()} &bull; <strong>Excluded Satellite:</strong> $${Math.round(satelliteTotal).toLocaleString()}
        </div>
        <table style="width:100%; border-collapse:collapse; font-size:12.5px; margin-bottom:12px;">
          <tr><td style="padding:6px; border-bottom:1px solid #e5e7eb;"><strong>Asset Allocation (Target 70/30)</strong></td><td style="padding:6px; border-bottom:1px solid #e5e7eb; text-align:right;">${eqWtPct}% Eq+Cash / ${fiWtPct}% Fixed Income</td></tr>
          <tr><td style="padding:6px; border-bottom:1px solid #e5e7eb;"><strong>Taxable Share vs 51.1% Capacity</strong></td><td style="padding:6px; border-bottom:1px solid #e5e7eb; text-align:right;">${taxableSharePct}% (Headroom: $${Math.round(headroomTo511Usd).toLocaleString()})</td></tr>
          <tr><td style="padding:6px; border-bottom:1px solid #e5e7eb;"><strong>Cash-Drag Monitor (ENH-A6)</strong></td><td style="padding:6px; border-bottom:1px solid #e5e7eb; text-align:right;">$${Math.round(cashDrag.totalIdleDeployableUsd || 0).toLocaleString()} idle ($${Math.round(cashDrag.annualizedDragUsd || 0).toLocaleString()}/yr drag)</td></tr>
          <tr><td style="padding:6px; border-bottom:1px solid #e5e7eb;"><strong>0.25% Robo Fee Avoided + Tax Alpha</strong></td><td style="padding:6px; border-bottom:1px solid #e5e7eb; text-align:right;">$${Math.round(scorecard.annualFeeAvoided).toLocaleString()}/yr fee avoided + $${Math.round(scorecard.realizedTlhAlpha).toLocaleString()} TLH</td></tr>
          <tr><td style="padding:6px;"><strong>Next Scheduled Phase 4 Wave</strong></td><td style="padding:6px; text-align:right;">${nextWaveMeta ? `Wave ${nextWaveMeta.wave}: ${_escPlannerHtml(nextWaveMeta.weekdayLabel)}` : 'Phase 4 Complete'}</td></tr>
        </table>
      </div>
    </div>
  `;

  const plainText = [
    subject,
    `Health: ${health.status} [${health.bannerBadge}] | Equity/FI: ${eqWtPct}% / ${fiWtPct}% | Taxable Share: ${taxableSharePct}% ($${Math.round(headroomTo511Usd).toLocaleString()} headroom)`,
    cashDrag.summary,
    scorecard.summary
  ].join('\n');

  const leakScan = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(htmlBody) : { clean: true };
  return {
    asOfDate,
    monthKey,
    allInNetWorth,
    investableTotal,
    emergTotal,
    satelliteTotal,
    momDeltaUsd,
    eqWtPct,
    fiWtPct,
    taxableSharePct,
    headroomTo511Usd,
    cashDrag,
    health,
    scorecard,
    subject,
    htmlBody,
    plainText,
    zeroPiiClean: leakScan.clean
  };
}

/**
 * ENH-B3 (Opt-In): Checks whether operator sync/audit/backup activity has been silent
 * for >= SUCCESSOR_INACTIVITY_DAYS (default 0 = disabled) and builds a Zero-PII
 * Continuity Check-In briefing with 7-day cooldown deduplication.
 */
function evaluateSuccessorInactivityCheckIn(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const thresholdDays = Math.max(0, parseInt(getPolicyParam(policyParams, 'SUCCESSOR_INACTIVITY_DAYS', 0), 10) || 0);
  const asOfDate = String(p.asOfDate || (typeof Utilities !== 'undefined' ? Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd') : new Date().toISOString().slice(0, 10))).slice(0, 10);

  if (thresholdDays <= 0) {
    return {
      enabled: false,
      triggered: false,
      shouldSendEmail: false,
      reason: 'DISABLED_BY_DEFAULT',
      thresholdDays: 0,
      inactiveDays: 0,
      asOfDate
    };
  }

  let props = p.props || p.propsStore || null;
  if (!props && !__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { props = PropertiesService.getScriptProperties().getProperties(); } catch (e) { props = {}; }
  }
  props = props || {};

  const parseDateMs = (raw) => {
    const str = String(raw || '').trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
    const ms = Date.parse(str + 'T00:00:00Z');
    return isNaN(ms) ? null : ms;
  };
  const asOfMs = parseDateMs(asOfDate) || Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');

  const activityDates = [
    props.LAST_SYNC_TIMESTAMP,
    props.LAST_SPECID_AUDIT_DATE,
    props.LAST_BACKUP_TIMESTAMP
  ].map(parseDateMs).filter(ms => ms !== null);

  let latestActivityDate = '';
  let inactiveDays = thresholdDays + 1;
  if (activityDates.length > 0) {
    const latestMs = Math.max(...activityDates);
    latestActivityDate = new Date(latestMs).toISOString().slice(0, 10);
    inactiveDays = Math.max(0, Math.floor((asOfMs - latestMs) / 86400000));
  }

  if (inactiveDays < thresholdDays) {
    return {
      enabled: true,
      triggered: false,
      shouldSendEmail: false,
      reason: 'ACTIVITY_WITHIN_THRESHOLD',
      thresholdDays,
      inactiveDays,
      latestActivityDate,
      asOfDate
    };
  }

  const propCooldownKey = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.LAST_SUCCESSOR_CHECKIN_SENT_AT) || 'LAST_SUCCESSOR_CHECKIN_SENT_AT';
  const lastSentMs = parseDateMs(props[propCooldownKey]);
  if (lastSentMs !== null) {
    const daysSinceCheckIn = Math.floor((asOfMs - lastSentMs) / 86400000);
    if (daysSinceCheckIn < 7) {
      return {
        enabled: true,
        triggered: true,
        shouldSendEmail: false,
        reason: 'DEDUPED_7D_COOLDOWN',
        thresholdDays,
        inactiveDays,
        daysSinceCheckIn,
        latestActivityDate,
        asOfDate
      };
    }
  }

  const runbook = generateContinuityRunbookHtml({
    ss,
    policyParams,
    holdings: p.holdings,
    accounts: p.accounts,
    asOfDate
  });
  const subject = `[Portfolio OS Continuity Check-In] No Sync/Audit Activity for ${inactiveDays} Days`;
  const htmlBody = `
    <div style="font-family:Arial, sans-serif; color:#111827;">
      <div style="background:#fef3c7; border-left:4px solid #b45309; padding:10px 14px; margin-bottom:12px; font-size:13px;">
        <strong>Opt-In Inactivity Continuity Notice:</strong> Portfolio OS has recorded no SimpleFIN sync, SpecID audit, or weekly JSON backup since <strong>${_escPlannerHtml(latestActivityDate || 'UNKNOWN')}</strong> (${inactiveDays} days ago; configured threshold: ${thresholdDays} days). Your household Continuity Runbook is attached below for convenient reference.
      </div>
      ${runbook.html}
    </div>
  `;
  const plainText = `${subject}\nLast recorded activity: ${latestActivityDate || 'UNKNOWN'} (${inactiveDays} days ago, threshold ${thresholdDays}d).\nSAFE_MODE is currently ${runbook.safeModeActive ? 'ACTIVE' : 'OFF'}. Open 01_Policy_Config -> SAFE_MODE to toggle if needed.`;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(htmlBody) : { clean: true };

  return {
    enabled: true,
    triggered: true,
    shouldSendEmail: Boolean(leakCheck.clean),
    zeroPiiClean: Boolean(leakCheck.clean),
    reason: leakCheck.clean ? 'INACTIVITY_THRESHOLD_EXCEEDED' : 'BLOCKED_PII_SCAN',
    thresholdDays,
    inactiveDays,
    latestActivityDate,
    asOfDate,
    subject,
    htmlBody,
    plainText
  };
}

/**
 * ENH-B3 (Opt-In): Dispatches the Continuity Check-In email when inactive >= N days,
 * writing LAST_SUCCESSOR_CHECKIN_SENT_AT for 7-day deduplication.
 */
function dispatchSuccessorInactivityCheckInIfDue(options) {
  const opts = options || {};
  const ss = opts.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, opts.policyParams);
  const evalRes = evaluateSuccessorInactivityCheckIn({
    ss,
    policyParams,
    holdings: opts.holdings,
    accounts: opts.accounts,
    props: opts.props || opts.propsStore,
    asOfDate: opts.asOfDate
  });
  if (!evalRes.shouldSendEmail) {
    return { sent: false, reason: evalRes.reason, eval: evalRes };
  }

  const successorEmail = String(getPolicyParam(policyParams, 'SUCCESSOR_CONTACT_EMAIL', '') || '').trim();
  const baseRecipient = (typeof _resolveNotificationRecipient === 'function' && ss)
    ? _resolveNotificationRecipient(ss).recipient
    : '';
  const recipients = [];
  if (opts.recipient) recipients.push(String(opts.recipient).trim());
  if (baseRecipient && !recipients.includes(baseRecipient)) recipients.push(baseRecipient);
  if (successorEmail) {
    for (const em of successorEmail.split(',').map(x => x.trim()).filter(Boolean)) {
      if (!recipients.includes(em)) recipients.push(em);
    }
  }
  const recipientList = recipients.join(', ');

  const propKey = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.LAST_SUCCESSOR_CHECKIN_SENT_AT) || 'LAST_SUCCESSOR_CHECKIN_SENT_AT';
  if (!opts.dryRun && !__POS_UNIT_TEST_ISOLATION__) {
    if (!recipientList) {
      return { sent: false, reason: 'NO_RECIPIENT', eval: evalRes };
    }
    if (typeof MailApp !== 'undefined' && MailApp.sendEmail) {
      MailApp.sendEmail({
        to: recipientList,
        subject: evalRes.subject,
        body: evalRes.plainText,
        htmlBody: evalRes.htmlBody
      });
    }
    if (typeof PropertiesService !== 'undefined') {
      try { PropertiesService.getScriptProperties().setProperty(propKey, evalRes.asOfDate); } catch (e) { }
    }
  }
  if (opts.propsStore && typeof opts.propsStore === 'object') {
    opts.propsStore[propKey] = evalRes.asOfDate;
  }

  return {
    sent: true,
    dryRun: Boolean(opts.dryRun),
    reason: 'SENT',
    recipientList: recipientList || 'dry-run@example.com',
    subject: evalRes.subject,
    eval: evalRes
  };
}

// =========================================================================
// ENH-H6-06: MULTI-YEAR RETIREMENT BRIDGE, ROTH CONVERSION & RMD/IRMAA GLIDEPATH
// =========================================================================

function _calcGlidepathBracketTax(taxableDollars, brackets) {
  const amt = Math.max(0, parseFloat(taxableDollars) || 0);
  if (amt <= 0 || !Array.isArray(brackets) || brackets.length === 0) return 0;
  let tax = 0;
  let prev = 0;
  for (const br of brackets) {
    const cap = br.upTo === undefined || br.upTo === null ? Infinity : br.upTo;
    if (amt <= prev) break;
    const slice = Math.min(amt, cap) - prev;
    if (slice > 0) tax += slice * (parseFloat(br.rate) || 0);
    prev = cap;
  }
  return fromCents(toCents(tax));
}

function _calcGlidepathStackedLtcgTax(taxableOrd, ltcgAmt, ltcgBrackets) {
  const gain = Math.max(0, parseFloat(ltcgAmt) || 0);
  if (gain <= 0 || !Array.isArray(ltcgBrackets) || ltcgBrackets.length === 0) return 0;
  let ord = Math.max(0, parseFloat(taxableOrd) || 0);
  let tax = 0;
  let rem = gain;
  let prev = 0;
  for (const br of ltcgBrackets) {
    const cap = br.upTo === undefined || br.upTo === null ? Infinity : br.upTo;
    if (ord >= cap) {
      prev = cap;
      continue;
    }
    const start = Math.max(prev, ord);
    const room = cap === Infinity ? rem : Math.max(0, cap - start);
    const taxed = Math.min(rem, room);
    if (taxed > 0) {
      tax += taxed * (parseFloat(br.rate) || 0);
      rem -= taxed;
      ord += taxed;
    }
    prev = cap;
    if (rem <= 0) break;
  }
  return fromCents(toCents(tax));
}

function _computeAnnualIrmaaSurcharge(lookbackMagi, filingStatus, enrolleeCount) {
  const status = String(filingStatus || 'mfj').toLowerCase();
  const count = Math.max(0, parseInt(enrolleeCount !== undefined ? enrolleeCount : (status === 'mfj' ? 2 : 1), 10) || 0);
  if (count <= 0) return 0;
  const magi = Math.max(0, parseFloat(lookbackMagi) || 0);
  let tiers;
  if (status === 'mfj') {
    tiers = [
      { upTo: 218000, perPersonAnnual: 0 },
      { upTo: 274000, perPersonAnnual: 1100 },
      { upTo: 342000, perPersonAnnual: 2750 },
      { upTo: 410000, perPersonAnnual: 4400 },
      { upTo: 750000, perPersonAnnual: 6050 },
      { upTo: Infinity, perPersonAnnual: 6600 }
    ];
  } else if (status === 'mfs') {
    tiers = [
      { upTo: 109000, perPersonAnnual: 0 },
      { upTo: 391000, perPersonAnnual: 6050 },
      { upTo: Infinity, perPersonAnnual: 6600 }
    ];
  } else {
    tiers = [
      { upTo: 109000, perPersonAnnual: 0 },
      { upTo: 137000, perPersonAnnual: 1100 },
      { upTo: 171000, perPersonAnnual: 2750 },
      { upTo: 205000, perPersonAnnual: 4400 },
      { upTo: 500000, perPersonAnnual: 6050 },
      { upTo: Infinity, perPersonAnnual: 6600 }
    ];
  }
  for (const t of tiers) {
    if (magi <= t.upTo) return fromCents(toCents(t.perPersonAnnual * count));
  }
  return fromCents(toCents(6600 * count));
}

/**
 * Deterministic Multi-Year Retirement Bridge, Roth Conversion & RMD/IRMAA Glidepath Solver (ages Current -> 85).
 * V36-06 / R39-07: Models staggered per-spouse ages/RMDs/SS/Medicare enrollees, all 4 filing statuses,
 * explicit assumption badges/header, single getRmdStartAge(birthYear), and fail-closed NEEDS_INPUT guard.
 */
function evaluateMultiYearTaxAndRothGlidepath(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const safeModeActive = Boolean(p.safeMode !== undefined ? p.safeMode : getPolicyParam(policyParams, 'SAFE_MODE', false));
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, resolvedTp, pack } = _resolvePackForPlanner(p, hh, { carryForward: p.carryForwardTaxPack });
  const reqStatus = String(p.filingStatus || hh.filingStatus || 'mfj').toLowerCase();
  const status = ['mfj', 'single', 'mfs', 'hoh'].includes(reqStatus) ? reqStatus : 'mfj';
  const stateCode = String(p.stateOfResidence || hh.stateOfResidence || 'FL').trim().toUpperCase();
  const stateProf = typeof resolveStateTaxProfile === 'function' ? resolveStateTaxProfile(stateCode, yrInfo.activeTaxYear) : { ordRate: 0, ltcgRate: 0 };

  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  let sumTax = 0;
  let sumTaxBasis = 0;
  let sumPreTax = 0;
  let sumRoth = 0;
  const preTaxByAcct = {};
  for (const h of holdings) {
    if (!h) continue;
    const b = normalizeTaxBucket(h.taxBucket || 'Taxable');
    const mv = Math.max(0, parseFloat(h.marketValue) || 0);
    if (b === 'Taxable') {
      sumTax += mv;
      sumTaxBasis += Math.max(0, parseFloat(h.costBasis) || mv * 0.65);
    } else if (b === 'Tax-Deferred') {
      sumPreTax += mv;
      const aid = String(h.accountId || '').trim();
      if (aid) preTaxByAcct[aid] = (preTaxByAcct[aid] || 0) + mv;
    } else if (b === 'Tax-Free') {
      sumRoth += mv;
    }
  }

  const requireExplicit = Boolean(p.requireExplicitBalances === true || (p.strictOssMode === true && !p.demoMode));
  const hasAnyBalanceInput = holdings.length > 0 || p.startTaxableUsd !== undefined || p.startPreTaxUsd !== undefined || p.startRothUsd !== undefined;
  if (requireExplicit && !hasAnyBalanceInput) {
    const rawMissing = 'Multi-year Roth glidepath needs starting Taxable, Pre-Tax, and Roth balances (or load the Demo Household) before projecting conversions.';
    return {
      status: 'NEEDS_INPUT',
      taxYear: yrInfo.activeTaxYear,
      filingStatus: status,
      taxPackStatus: resolvedTp.status,
      taxPackPaused: resolvedTp.paused,
      taxPackWarning: resolvedTp.bannerWarning,
      missing: ['holdingsOrStartingBalances'],
      assumed: [],
      assumptionsDetail: [],
      badge: '',
      investorsModeled: [],
      years: [],
      baselineYears: [],
      summary: typeof scrubNeedsInputSummaryDollars === 'function' ? scrubNeedsInputSummaryDollars(rawMissing) : rawMissing,
      zeroPiiClean: true
    };
  }

  const activeCalYear = parseInt(yrInfo.activeTaxYear, 10) || 2026;
  const scalarExplicit = p.startAge !== undefined || p.birthYear !== undefined;
  let investorProfiles = [];

  if (Array.isArray(p.investors) && p.investors.length > 0) {
    investorProfiles = p.investors.map((inv, idx) => {
      const age = Math.max(40, Math.min(84, parseInt(inv.startAge !== undefined ? inv.startAge : (inv.ageAtYearEnd || inv.age), 10) || (idx === 0 ? 52 : 49)));
      const by = parseInt(inv.birthYear, 10) || parseInt(String(inv.birthYearMonth || '').slice(0, 4), 10) || (activeCalYear - age);
      return {
        id: inv.id || `PARTNER_${String.fromCharCode(65 + idx)}`,
        name: inv.name || `Partner ${String.fromCharCode(65 + idx)}`,
        startAge: age,
        birthYear: by,
        rmdStartAge: getRmdStartAge(by),
        retirementAge: Math.max(age, parseInt(inv.retirementAge !== undefined ? inv.retirementAge : (p.retirementAge !== undefined ? p.retirementAge : age), 10) || age),
        ssStartAge: parseInt(inv.ssStartAge !== undefined ? inv.ssStartAge : (p.ssStartAge !== undefined ? p.ssStartAge : 67), 10) || 67,
        ssAnnualUsd: inv.ssAnnualUsd !== undefined ? Math.max(0, parseFloat(inv.ssAnnualUsd) || 0) : null,
        preTaxShare: inv.preTaxShare !== undefined ? Math.max(0, parseFloat(inv.preTaxShare) || 0) : null
      };
    });
  } else if (!scalarExplicit && status === 'mfj' && Array.isArray(hh.investors) && hh.investors.length > 0) {
    investorProfiles = hh.investors.map((inv, idx) => {
      const byParsed = parseInt(String(inv.birthYearMonth || '').slice(0, 4), 10);
      const age = Math.max(40, Math.min(84, parseInt(inv.ageAtYearEnd || inv.age, 10) || (byParsed ? (activeCalYear - byParsed) : (idx === 0 ? 52 : 49))));
      const by = byParsed || (activeCalYear - age);
      return {
        id: inv.id || `PARTNER_${String.fromCharCode(65 + idx)}`,
        name: inv.name || `Partner ${String.fromCharCode(65 + idx)}`,
        startAge: age,
        birthYear: by,
        rmdStartAge: getRmdStartAge(by),
        retirementAge: Math.max(age, parseInt(p.retirementAge !== undefined ? p.retirementAge : age, 10) || age),
        ssStartAge: parseInt(p.ssStartAge !== undefined ? p.ssStartAge : 67, 10) || 67,
        ssAnnualUsd: null,
        preTaxShare: null
      };
    });
  } else {
    const pStartAge = Math.max(40, Math.min(84, parseInt(p.startAge, 10) || 58));
    const pBirthYear = parseInt(p.birthYear, 10) || (activeCalYear - pStartAge);
    const pRetAge = Math.max(pStartAge, parseInt(p.retirementAge, 10) || pStartAge);
    investorProfiles.push({
      id: 'PRIMARY',
      name: status === 'mfj' ? 'Partner A' : 'Primary',
      startAge: pStartAge,
      birthYear: pBirthYear,
      rmdStartAge: getRmdStartAge(pBirthYear),
      retirementAge: pRetAge,
      ssStartAge: parseInt(p.ssStartAge, 10) || 67,
      ssAnnualUsd: null,
      preTaxShare: null
    });
    if (status === 'mfj' && (p.spouseStartAge !== undefined || p.spouseBirthYear !== undefined)) {
      const sAge = Math.max(40, Math.min(84, parseInt(p.spouseStartAge, 10) || (pStartAge - 3)));
      const sBy = parseInt(p.spouseBirthYear, 10) || (activeCalYear - sAge);
      investorProfiles.push({
        id: 'SPOUSE',
        name: 'Partner B',
        startAge: sAge,
        birthYear: sBy,
        rmdStartAge: getRmdStartAge(sBy),
        retirementAge: Math.max(sAge, parseInt(p.spouseRetirementAge, 10) || sAge),
        ssStartAge: parseInt(p.spouseSsStartAge, 10) || 67,
        ssAnnualUsd: p.spouseSsAnnualUsd !== undefined ? Math.max(0, parseFloat(p.spouseSsAnnualUsd) || 0) : null,
        preTaxShare: null
      });
    }
  }

  const startAge = investorProfiles[0].startAge;
  const endAge = Math.max(startAge + 1, Math.min(95, parseInt(p.endAge, 10) || 85));
  const retirementAge = investorProfiles[0].retirementAge;
  const birthYear = investorProfiles[0].birthYear;
  const rmdStartAge = investorProfiles[0].rmdStartAge;

  const glideAssumed = [];
  const assumptionsDetail = [];
  const markAssumed = (key, value, label) => {
    glideAssumed.push(`${key}=${value} (Example)`);
    assumptionsDetail.push({ key, value, label, assumption: true });
  };
  if (p.startTaxableUsd === undefined && sumTax === 0) markAssumed('startTaxableUsd', 450000, 'Starting Taxable Balance');
  if (p.startPreTaxUsd === undefined && sumPreTax === 0) markAssumed('startPreTaxUsd', 1400000, 'Starting Pre-Tax IRA/401(k) Balance');
  if (p.startRothUsd === undefined && sumRoth === 0) markAssumed('startRothUsd', 350000, 'Starting Roth/HSA Balance');
  const initTaxable = p.startTaxableUsd !== undefined ? Math.max(0, parseFloat(p.startTaxableUsd) || 0) : (sumTax > 0 ? sumTax : 450000);
  const initPreTax = p.startPreTaxUsd !== undefined ? Math.max(0, parseFloat(p.startPreTaxUsd) || 0) : (sumPreTax > 0 ? sumPreTax : 1400000);
  const initRoth = p.startRothUsd !== undefined ? Math.max(0, parseFloat(p.startRothUsd) || 0) : (sumRoth > 0 ? sumRoth : 350000);
  const basisRatio = p.taxableBasisRatio !== undefined
    ? Math.max(0.1, Math.min(1.0, parseFloat(p.taxableBasisRatio) || 0.65))
    : (sumTax > 0 ? Math.max(0.1, Math.min(1.0, sumTaxBasis / sumTax)) : 0.65);

  if (p.preRetirementOrdIncomeUsd === undefined) markAssumed('preRetirementOrdIncomeUsd', 320000, 'Pre-Retirement Ordinary Income');
  if (p.annualSpendingNeedUsd === undefined) markAssumed('annualSpendingNeedUsd', 100000, 'Annual Retirement Spending');
  if (p.socialSecurityAnnualUsd === undefined && !investorProfiles.every(inv => inv.ssAnnualUsd !== null)) {
    markAssumed('socialSecurityAnnualUsd', 48000, 'Annual Social Security Benefit');
  }
  const preRetirementOrdUsd = Math.max(0, parseFloat(p.preRetirementOrdIncomeUsd !== undefined ? p.preRetirementOrdIncomeUsd : 320000) || 0);
  const annualSpendingUsd = Math.max(0, parseFloat(p.annualSpendingNeedUsd !== undefined ? p.annualSpendingNeedUsd : 100000) || 0);
  const ssAnnualUsd = Math.max(0, parseFloat(p.socialSecurityAnnualUsd !== undefined ? p.socialSecurityAnnualUsd : 48000) || 0);
  const ssStartAge = parseInt(p.ssStartAge, 10) || 67;
  const annualQcdGoal = Math.max(0, parseFloat(p.annualQcdGoalUsd) || 0);
  const enrolledInAcaPre65 = p.enrolledInAcaPre65 !== undefined ? Boolean(p.enrolledInAcaPre65) : Boolean(hh.onExchangeAca !== false);
  const acaSubsidyAtRisk = Math.max(0, parseFloat(p.annualAcaSubsidyAtRisk !== undefined ? p.annualAcaSubsidyAtRisk : 22400) || 0);
  const conversionCeilingPolicy = String(p.conversionCeilingPolicy || 'AUTO_CLIMBER').trim().toUpperCase();
  const realReturnRate = p.realReturnRate !== undefined ? parseFloat(p.realReturnRate) : 0.045;
  const safetyBuffer = p.safetyBuffer !== undefined ? parseFloat(p.safetyBuffer) : 1500;
  const defaultEnrolleeCount = status === 'mfj' ? 2 : 1;

  // Resolve per-investor Pre-Tax share & SS splits cleanly for staggered two-spouse modeling
  const invCount = investorProfiles.length;
  const hasAccountsList = Array.isArray(p.accounts) && p.accounts.length > 0 && sumPreTax > 0;
  let assignedShareSum = 0;
  investorProfiles.forEach((inv, idx) => {
    if (inv.ssAnnualUsd === null) {
      inv.ssAnnualUsd = fromCents(toCents(ssAnnualUsd / invCount));
    }
    if (inv.preTaxShare === null) {
      if (hasAccountsList && typeof _matchAccountToInvestor === 'function') {
        const matchedSum = p.accounts
          .filter(a => a && normalizeTaxBucket(a.taxBucket) === 'Tax-Deferred' && _matchAccountToInvestor(a, inv, investorProfiles))
          .reduce((s, a) => s + (preTaxByAcct[a.accountId] || 0), 0);
        inv.preTaxShare = matchedSum > 0 ? (matchedSum / sumPreTax) : (1 / invCount);
      } else {
        inv.preTaxShare = 1 / invCount;
      }
    }
    assignedShareSum += inv.preTaxShare;
  });
  if (assignedShareSum > 0) {
    investorProfiles.forEach(inv => { inv.preTaxShare = inv.preTaxShare / assignedShareSum; });
  }

  const stdDedBase = (pack.standardDeduction && pack.standardDeduction[status]) || (status === 'mfj' ? 32200 : (status === 'hoh' ? 24150 : 16100));
  const seniorAddOn = (pack.senior65AddOnPerPerson && pack.senior65AddOnPerPerson[status]) || (status === 'mfj' || status === 'mfs' ? 1650 : 2050);
  const ordBrackets = (pack.ordinaryBrackets && pack.ordinaryBrackets[status]) || pack.ordinaryBrackets.mfj;
  const ltcgBrackets = (pack.ltcgBrackets && pack.ltcgBrackets[status]) || pack.ltcgBrackets.mfj;
  const niitThresh = (pack.niit && pack.niit.threshold && pack.niit.threshold[status]) || (status === 'mfj' ? 250000 : (status === 'mfs' ? 125000 : 200000));
  const niitRate = (pack.niit && pack.niit.rate) || 0.038;
  const qcdCap = (pack.retirementCaps && pack.retirementCaps.qcdPerPerson) || 111000;
  const irmaaTier1 = ((pack.cliffs && pack.cliffs.irmaaTier1Magi && (pack.cliffs.irmaaTier1Magi[status] || pack.cliffs.irmaaTier1Magi.single)) || (status === 'mfj' ? 218000 : 109000));
  const acaFpl400 = evaluateAcaCliffGuardrail({ enrolledInAcaMarketplace: true, householdSize: status === 'mfj' ? 2 : 1, stateCode, taxPack: pack }).fpl400Ceiling;

  const topBracketCap = (targetRate) => {
    const match = ordBrackets.find(b => Math.abs((b.rate || 0) - targetRate) < 0.005);
    return match ? match.upTo : 211400;
  };
  const top10Cap = topBracketCap(0.10);
  const top12Cap = topBracketCap(0.12);
  const top22Cap = topBracketCap(0.22);
  const top24Cap = topBracketCap(0.24);
  const terminalPreTaxRate = p.terminalPreTaxTaxRate !== undefined
    ? Math.max(0, parseFloat(p.terminalPreTaxTaxRate) || 0)
    : (parseFloat(hh.projectedOrdinaryRetirementRate) || 0.24);
  const rmdDivAtStart = IRS_UNIFORM_LIFETIME_DIVISOR[Math.min(95, Math.max(72, rmdStartAge))] || 24.6;
  const seniorStdAtRmd = stdDedBase + (status === 'mfj' ? 2 : 1) * seniorAddOn;
  const ssTaxableAtRmd = ssAnnualUsd * 0.85;
  const floor10AtRmd = Math.max(0, (seniorStdAtRmd + top10Cap) - ssTaxableAtRmd) * rmdDivAtStart;
  const cap12AtRmd = Math.max(0, (seniorStdAtRmd + top12Cap) - ssTaxableAtRmd) * rmdDivAtStart;

  const isMultiInvestorStaggered = investorProfiles.length > 1;
  const maxYearSpan = endAge - startAge;

  const simulate = (enableConversions) => {
    let balTax = initTaxable;
    let balPreByInv = investorProfiles.map(inv => fromCents(toCents(initPreTax * inv.preTaxShare)));
    let balPre = balPreByInv.reduce((s, v) => fromCents(toCents(s + v)), 0);
    let balRoth = initRoth;
    let cumTaxUsd = 0;
    let cumIrmaaUsd = 0;
    let cumAcaLossUsd = 0;
    let totalConvertedUsd = 0;
    let irmaaBreachYears = 0;
    const magiByAge = {};
    const years = [];

    const scalePreBuckets = (reductionAmt) => {
      if (reductionAmt <= 0 || balPre <= 0) return;
      const amt = Math.min(balPre, reductionAmt);
      let rem = amt;
      for (let idx = 0; idx < balPreByInv.length; idx++) {
        const take = idx === balPreByInv.length - 1
          ? Math.min(balPreByInv[idx], rem)
          : Math.min(balPreByInv[idx], fromCents(toCents(amt * (balPreByInv[idx] / balPre))));
        balPreByInv[idx] = Math.max(0, fromCents(toCents(balPreByInv[idx] - take)));
        rem = Math.max(0, fromCents(toCents(rem - take)));
      }
      balPre = balPreByInv.reduce((s, v) => fromCents(toCents(s + v)), 0);
    };

    for (let yrIdx = 0; yrIdx <= maxYearSpan; yrIdx++) {
      const age = startAge + yrIdx;
      const curAges = investorProfiles.map(inv => inv.startAge + yrIdx);
      const seniorCount = isMultiInvestorStaggered
        ? curAges.filter(a => a >= 65).length
        : (age >= 65 ? defaultEnrolleeCount : 0);
      const medicareEnrollees = isMultiInvestorStaggered
        ? curAges.filter(a => a >= 65).length
        : (age >= 65 ? defaultEnrolleeCount : 0);
      const anyLookback63 = isMultiInvestorStaggered
        ? curAges.some(a => a >= 63)
        : (age >= 63);
      const stdDed = stdDedBase + seniorCount * seniorAddOn;
      const retired = isMultiInvestorStaggered
        ? investorProfiles.every((inv, idx) => curAges[idx] >= inv.retirementAge)
        : (age >= retirementAge);
      const workingSpouses = investorProfiles.filter((inv, idx) => curAges[idx] < inv.retirementAge).length;
      const earnedOrd = workingSpouses > 0
        ? fromCents(toCents(preRetirementOrdUsd * (workingSpouses / investorProfiles.length)))
        : 0;
      const grossSs = isMultiInvestorStaggered
        ? investorProfiles.reduce((s, inv, idx) => fromCents(toCents(s + (curAges[idx] >= inv.ssStartAge ? inv.ssAnnualUsd : 0))), 0)
        : (age >= ssStartAge ? ssAnnualUsd : 0);
      const useSec86 = Boolean(p.useSec86ProvisionalSs);
      const divTotal = balTax * 0.018;
      const ordDiv = divTotal * 0.25;
      const qualDiv = divTotal * 0.75;

      let grossRmd = 0;
      let qcdUsed = 0;
      let taxableRmd = 0;
      let qcdRemGoal = annualQcdGoal;
      investorProfiles.forEach((inv, idx) => {
        const invAge = curAges[idx];
        const invPre = balPreByInv[idx] || 0;
        if (invAge >= inv.rmdStartAge && invPre > 0) {
          const div = IRS_UNIFORM_LIFETIME_DIVISOR[Math.min(95, Math.max(72, invAge))] || 16.0;
          const invRmd = Math.min(invPre, fromCents(toCents(invPre / div)));
          let invQcd = 0;
          if (invAge >= 70.5 && qcdRemGoal > 0) {
            invQcd = Math.min(invRmd, qcdRemGoal, qcdCap);
            qcdRemGoal = Math.max(0, fromCents(toCents(qcdRemGoal - invQcd)));
          }
          balPreByInv[idx] = Math.max(0, fromCents(toCents(invPre - invRmd)));
          grossRmd = fromCents(toCents(grossRmd + invRmd));
          qcdUsed = fromCents(toCents(qcdUsed + invQcd));
          taxableRmd = fromCents(toCents(taxableRmd + Math.max(0, invRmd - invQcd)));
        }
      });
      balPre = balPreByInv.reduce((s, v) => fromCents(toCents(s + v)), 0);

      let spendGap = retired ? Math.max(0, annualSpendingUsd - (grossSs + taxableRmd + divTotal)) : 0;
      let taxDraw = 0;
      let preDraw = 0;
      let rothDraw = 0;
      if (spendGap > 0 && balTax > 0) {
        taxDraw = Math.min(balTax, spendGap);
        balTax = Math.max(0, fromCents(toCents(balTax - taxDraw)));
        spendGap = Math.max(0, spendGap - taxDraw);
      }
      if (spendGap > 0 && balPre > 0) {
        preDraw = Math.min(balPre, spendGap);
        scalePreBuckets(preDraw);
        spendGap = Math.max(0, spendGap - preDraw);
      }
      if (spendGap > 0 && balRoth > 0) {
        rothDraw = Math.min(balRoth, spendGap);
        balRoth = Math.max(0, fromCents(toCents(balRoth - rothDraw)));
        spendGap = Math.max(0, spendGap - rothDraw);
      }

      const capGainRealized = fromCents(toCents(taxDraw * (1 - basisRatio)));
      const nonSsOrdBase = earnedOrd + ordDiv + taxableRmd + preDraw;
      const preConvTaxableSs = useSec86 && typeof computeSec86TaxableSocialSecurity === 'function'
        ? computeSec86TaxableSocialSecurity(grossSs, nonSsOrdBase + qualDiv + capGainRealized, status, 0).taxableSsUsd
        : (grossSs * 0.85);
      const baseOrdBeforeConv = nonSsOrdBase + preConvTaxableSs;
      const baseMagiBeforeConv = baseOrdBeforeConv + qualDiv + capGainRealized;

      const allUnder65 = isMultiInvestorStaggered ? curAges.every(a => a < 65) : (age < 65);
      const anyUnderRmd = isMultiInvestorStaggered ? investorProfiles.some((inv, idx) => curAges[idx] < inv.rmdStartAge) : (age < rmdStartAge);
      let activeCeilingRule = 'NONE_DISABLED';
      let ceilingMagi = 0;
      if (retired && allUnder65 && enrolledInAcaPre65) {
        activeCeilingRule = 'ACA_400_FPL_BRIDGE';
        ceilingMagi = Math.max(0, acaFpl400 - safetyBuffer);
      } else if (conversionCeilingPolicy === 'TOP_12_PCT') {
        activeCeilingRule = 'FED_12_PCT_BRACKET';
        ceilingMagi = stdDed + top12Cap;
      } else if (conversionCeilingPolicy === 'TOP_22_PCT') {
        activeCeilingRule = 'FED_22_PCT_BRACKET';
        ceilingMagi = stdDed + top22Cap;
      } else if (conversionCeilingPolicy === 'TOP_24_PCT') {
        activeCeilingRule = 'FED_24_PCT_BRACKET';
        ceilingMagi = stdDed + top24Cap;
      } else if (anyLookback63) {
        activeCeilingRule = anyUnderRmd ? 'GOLDEN_WINDOW_IRMAA_T1' : 'RMD_ERA_IRMAA_T1';
        ceilingMagi = Math.max(0, irmaaTier1 - safetyBuffer);
      } else {
        activeCeilingRule = 'PRE_63_22_PCT_WINDOW';
        ceilingMagi = stdDed + top22Cap;
      }

      let rothConversionUsd = 0;
      if (enableConversions && !safeModeActive && retired && balPre > 0) {
        if (conversionCeilingPolicy === 'AUTO_CLIMBER' && activeCeilingRule !== 'ACA_400_FPL_BRIDGE') {
          const disc = Math.pow(1 + Math.max(0, realReturnRate), Math.max(0, rmdStartAge - age));
          const floor10Present = floor10AtRmd / disc;
          const cap12Present = cap12AtRmd / disc;
          const ceiling12 = Math.min(ceilingMagi, stdDed + top12Cap);
          const room12 = Math.max(0, ceiling12 - baseMagiBeforeConv);
          const lowBracketConv = Math.min(room12, Math.max(0, balPre - floor10Present));
          const remAfterLow = Math.max(0, balPre - lowBracketConv);
          const roomAbove12 = Math.max(0, ceilingMagi - Math.max(baseMagiBeforeConv, ceiling12));
          const highBracketConv = Math.min(roomAbove12, Math.max(0, remAfterLow - cap12Present));
          rothConversionUsd = Math.min(balPre, fromCents(toCents(lowBracketConv + highBracketConv)));
        } else {
          const room = Math.max(0, ceilingMagi - baseMagiBeforeConv);
          rothConversionUsd = Math.min(balPre, fromCents(toCents(room)));
        }
        if (rothConversionUsd > 0) {
          scalePreBuckets(rothConversionUsd);
          balRoth = fromCents(toCents(balRoth + rothConversionUsd));
          totalConvertedUsd = fromCents(toCents(totalConvertedUsd + rothConversionUsd));
        }
      }

      const finalTaxableSs = useSec86 && typeof computeSec86TaxableSocialSecurity === 'function'
        ? computeSec86TaxableSocialSecurity(grossSs, nonSsOrdBase + qualDiv + capGainRealized + rothConversionUsd, status, 0).taxableSsUsd
        : (grossSs * 0.85);
      const ordIncome = nonSsOrdBase + finalTaxableSs + rothConversionUsd;
      const totalLtcgAndQual = qualDiv + capGainRealized;
      const magiUsd = fromCents(toCents(ordIncome + totalLtcgAndQual));
      magiByAge[age] = magiUsd;

      const taxableOrd = Math.max(0, ordIncome - stdDed);
      const fedOrdTax = _calcGlidepathBracketTax(taxableOrd, ordBrackets);
      const fedLtcgTax = _calcGlidepathStackedLtcgTax(taxableOrd, totalLtcgAndQual, ltcgBrackets);
      const niitBase = Math.max(0, Math.min(ordDiv + qualDiv + capGainRealized, magiUsd - niitThresh));
      const niitTax = fromCents(toCents(niitBase * niitRate));
      const stateTax = fromCents(toCents(Math.max(0, ordIncome - stdDed) * (stateProf.ordRate || 0) + totalLtcgAndQual * (stateProf.ltcgRate || 0)));

      const irmaaLookbackMagi = medicareEnrollees > 0 ? (magiByAge[age - 2] !== undefined ? magiByAge[age - 2] : magiUsd) : 0;
      const irmaaSurchargeUsd = medicareEnrollees > 0 ? _computeAnnualIrmaaSurcharge(irmaaLookbackMagi, status, medicareEnrollees) : 0;
      if (irmaaSurchargeUsd > 0) irmaaBreachYears++;

      const acaCliffForfeitUsd = (retired && allUnder65 && enrolledInAcaPre65 && magiUsd > acaFpl400) ? acaSubsidyAtRisk : 0;
      const annualTaxUsd = fromCents(toCents(fedOrdTax + fedLtcgTax + niitTax + stateTax));

      let remTaxPay = annualTaxUsd + irmaaSurchargeUsd + acaCliffForfeitUsd;
      if (balTax >= remTaxPay) {
        balTax = fromCents(toCents(balTax - remTaxPay));
      } else {
        remTaxPay -= balTax;
        balTax = 0;
        scalePreBuckets(remTaxPay);
      }

      cumTaxUsd = fromCents(toCents(cumTaxUsd + annualTaxUsd));
      cumIrmaaUsd = fromCents(toCents(cumIrmaaUsd + irmaaSurchargeUsd));
      cumAcaLossUsd = fromCents(toCents(cumAcaLossUsd + acaCliffForfeitUsd));

      balTax = fromCents(toCents(balTax * (1 + realReturnRate)));
      balPreByInv = balPreByInv.map(v => fromCents(toCents(v * (1 + realReturnRate))));
      balPre = balPreByInv.reduce((s, v) => fromCents(toCents(s + v)), 0);
      balRoth = fromCents(toCents(balRoth * (1 + realReturnRate)));

      years.push({
        age,
        investorAges: curAges.slice(),
        medicareEnrolleeCount: medicareEnrollees,
        retired,
        activeCeilingRule,
        ceilingMagi: fromCents(toCents(ceilingMagi)),
        magiUsd,
        grossRmd: fromCents(toCents(grossRmd)),
        qcdUsed: fromCents(toCents(qcdUsed)),
        rothConversionUsd,
        annualTaxUsd,
        irmaaSurchargeUsd,
        acaCliffForfeitUsd,
        endTaxableUsd: balTax,
        endPreTaxUsd: balPre,
        endRothUsd: balRoth,
        endTotalUsd: fromCents(toCents(balTax + balPre + balRoth))
      });
    }

    const row75 = years.find(y => y.age === Math.max(rmdStartAge, 75)) || years[years.length - 1];
    const terminalPreTaxTaxUsd = fromCents(toCents(balPre * terminalPreTaxRate));
    const totalTaxAndSurchargesUsd = fromCents(toCents(cumTaxUsd + cumIrmaaUsd + cumAcaLossUsd));
    const totalEconomicTaxAndSurchargesUsd = fromCents(toCents(totalTaxAndSurchargesUsd + terminalPreTaxTaxUsd));
    const afterTaxEndNetWorthUsd = fromCents(toCents(balTax + balRoth + Math.max(0, balPre - terminalPreTaxTaxUsd)));
    return {
      years,
      summary: {
        totalConvertedUsd,
        cumulativeIncomeTaxUsd: cumTaxUsd,
        cumulativeIrmaaUsd: cumIrmaaUsd,
        cumulativeAcaLossUsd: cumAcaLossUsd,
        terminalPreTaxTaxUsd,
        totalTaxAndSurchargesUsd,
        totalEconomicTaxAndSurchargesUsd,
        irmaaBreachYears,
        rmdAtAge75PlusUsd: row75 ? row75.grossRmd : 0,
        endTotalNetWorthUsd: years.length > 0 ? years[years.length - 1].endTotalUsd : 0,
        afterTaxEndNetWorthUsd,
        endRothUsd: years.length > 0 ? years[years.length - 1].endRothUsd : 0
      }
    };
  };

  const baseline = simulate(false);
  const optimized = simulate(true);

  const lifetimeTaxAndIrmaaSavedUsd = fromCents(toCents(baseline.summary.totalEconomicTaxAndSurchargesUsd - optimized.summary.totalEconomicTaxAndSurchargesUsd));
  const afterTaxWealthGainUsd = fromCents(toCents(optimized.summary.afterTaxEndNetWorthUsd - baseline.summary.afterTaxEndNetWorthUsd));
  const rmdReductionAtAge75Usd = fromCents(toCents(baseline.summary.rmdAtAge75PlusUsd - optimized.summary.rmdAtAge75PlusUsd));
  const rmdReductionAtAge75Pct = baseline.summary.rmdAtAge75PlusUsd > 0
    ? Number(((rmdReductionAtAge75Usd / baseline.summary.rmdAtAge75PlusUsd) * 100).toFixed(1))
    : 0;
  const irmaaBreachYearsAvoided = Math.max(0, baseline.summary.irmaaBreachYears - optimized.summary.irmaaBreachYears);
  const yr1 = optimized.years[0] || {};
  const nextActionYear1 = safeModeActive
    ? 'SAFE_MODE is active: automated multi-year Roth conversions are paused ($0 conversion modeled).'
    : (yr1.rothConversionUsd > 0
      ? `Year 1 (Age ${yr1.age}): Execute $${Math.round(yr1.rothConversionUsd).toLocaleString()} Trad -> Roth conversion under ${yr1.activeCeilingRule} (projected MAGI $${Math.round(yr1.magiUsd).toLocaleString()} vs ceiling $${Math.round(yr1.ceilingMagi).toLocaleString()}).`
      : `Year 1 (Age ${yr1.age}): $0 Roth conversion (${yr1.activeCeilingRule}; MAGI $${Math.round(yr1.magiUsd || 0).toLocaleString()} already near/at ceiling).`);

  const summary = `Roth Glidepath (${startAge}->${endAge}, ${status.toUpperCase()}, RMD@${rmdStartAge}): Convert $${Math.round(optimized.summary.totalConvertedUsd).toLocaleString()} | Age-${Math.max(rmdStartAge, 75)} RMD Cut -$${Math.round(rmdReductionAtAge75Usd).toLocaleString()}/yr (-${rmdReductionAtAge75Pct}%) | Lifetime Tax+IRMAA Delta $${Math.round(lifetimeTaxAndIrmaaSavedUsd).toLocaleString()}`;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary + '\n' + nextActionYear1) : { clean: true };

  return {
    status: 'OK',
    filingStatus: status,
    taxPackStatus: resolvedTp.status,
    taxPackPaused: resolvedTp.paused,
    taxPackWarning: resolvedTp.bannerWarning,
    assumed: glideAssumed,
    assumptionsDetail,
    badge: (glideAssumed.length > 0 || p.demoMode) ? 'Example numbers' : '',
    investorsModeled: investorProfiles,
    startAge,
    endAge,
    retirementAge,
    rmdStartAge,
    conversionCeilingPolicy,
    safeModeActive,
    baselineSummary: baseline.summary,
    optimizedSummary: optimized.summary,
    lifetimeTaxAndIrmaaSavedUsd,
    afterTaxWealthGainUsd,
    rmdReductionAtAge75Usd,
    rmdReductionAtAge75Pct,
    irmaaBreachYearsAvoided,
    nextActionYear1,
    years: optimized.years,
    baselineYears: baseline.years,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

/**
 * Renders Zero-PII HTML Modal for Multi-Year Retirement Bridge, Roth & RMD Glidepath Solver (V36-06).
 */
function renderMultiYearRothGlidepathHtml(glidepath) {
  const g = glidepath || evaluateMultiYearTaxAndRothGlidepath({});
  if (g.status === 'NEEDS_INPUT') {
    const missingHtml = `
      <div style="font-family:Arial, sans-serif; color:#111827; padding:12px; max-width:860px;">
        <div style="background:#fef3c7; border-left:5px solid #b45309; padding:12px 14px; border-radius:4px;">
          <strong>Needs Portfolio Input:</strong> ${_escPlannerHtml(g.summary || 'Enter starting balances or load the Demo Household to simulate multi-year Roth conversions.')}
        </div>
      </div>
    `;
    return { html: missingHtml, zeroPiiClean: true };
  }

  const b = g.baselineSummary || {};
  const o = g.optimizedSummary || {};
  const invBanner = (g.investorsModeled || []).map(iv => `${iv.name || iv.id}: Age ${iv.startAge} (RMD@${iv.rmdStartAge})`).join(' | ');
  const assumptionsBanner = (g.assumed && g.assumed.length > 0)
    ? `<div style="background:#fffbeb; border:1px solid #fcd34d; border-left:4px solid #d97706; padding:8px 10px; margin-bottom:10px; font-size:11.5px; border-radius:4px;">
         <strong>Assumptions Applied${g.badge ? ` (${_escPlannerHtml(g.badge)})` : ''}:</strong> ${_escPlannerHtml(g.assumed.join(' ; '))}
       </div>`
    : '';
  const rowsHtml = (g.years || []).filter((y, idx) => idx === 0 || y.age === 63 || y.age === 65 || y.age === g.rmdStartAge || y.age === 75 || y.age === g.endAge || idx % 5 === 0)
    .map(y => `
      <tr>
        <td style="padding:5px 7px; border:1px solid #d1d5db; font-weight:bold;">${y.age}${Array.isArray(y.investorAges) && y.investorAges.length > 1 ? ` (${y.investorAges.join('/')})` : ''}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db;"><code>${_escPlannerHtml(y.activeCeilingRule)}</code></td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(y.rothConversionUsd).toLocaleString()}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(y.grossRmd).toLocaleString()}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(y.magiUsd).toLocaleString()}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(y.annualTaxUsd + y.irmaaSurchargeUsd).toLocaleString()}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(y.endRothUsd).toLocaleString()}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(y.endTotalUsd).toLocaleString()}</td>
      </tr>
    `).join('');

  const html = `
    <div style="font-family:Arial, sans-serif; color:#111827; padding:10px; max-width:880px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${_escPlannerHtml(CONFIG.VERSION)} &bull; Multi-Year Retirement Bridge, Roth &amp; RMD/IRMAA Glidepath</h2>
        <div style="font-size:12px; opacity:0.9;">Status: ${_escPlannerHtml(String(g.filingStatus || 'mfj').toUpperCase())} &bull; ${_escPlannerHtml(invBanner || `Ages ${g.startAge} -> ${g.endAge} (RMD@${g.rmdStartAge})`)} &bull; Ceiling: ${_escPlannerHtml(g.conversionCeilingPolicy)}</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        ${assumptionsBanner}
        <div style="background:#ecfdf5; border-left:4px solid #16a34a; padding:10px 12px; margin-bottom:12px; font-size:12.5px;">
          <strong>Year-1 Action:</strong> ${_escPlannerHtml(g.nextActionYear1)}
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:12px; font-size:12px;">
          <div style="flex:1; background:#fff; border:1px solid #d1d5db; padding:8px 10px; border-radius:4px;"><strong>Total Converted:</strong> $${Math.round(o.totalConvertedUsd || 0).toLocaleString()}<br/><strong>End Roth Balance:</strong> $${Math.round(o.endRothUsd || 0).toLocaleString()}</div>
          <div style="flex:1; background:#fff; border:1px solid #d1d5db; padding:8px 10px; border-radius:4px;"><strong>Age-${Math.max(g.rmdStartAge, 75)} RMD Reduction:</strong> -$${Math.round(g.rmdReductionAtAge75Usd || 0).toLocaleString()}/yr (-${g.rmdReductionAtAge75Pct}%)<br/><strong>Baseline RMD:</strong> $${Math.round(b.rmdAtAge75PlusUsd || 0).toLocaleString()}/yr</div>
          <div style="flex:1; background:#fff; border:1px solid #d1d5db; padding:8px 10px; border-radius:4px;"><strong>Lifetime Tax + IRMAA Delta:</strong> $${Math.round(g.lifetimeTaxAndIrmaaSavedUsd || 0).toLocaleString()}<br/><strong>IRMAA Breach Yrs Avoided:</strong> ${g.irmaaBreachYearsAvoided}</div>
        </div>
        <table style="width:100%; border-collapse:collapse; font-size:11.5px; background:#fff;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:5px 7px;">Age</th><th style="padding:5px 7px; text-align:left;">Ceiling Rule</th><th style="padding:5px 7px; text-align:right;">Roth Conv</th><th style="padding:5px 7px; text-align:right;">Gross RMD</th><th style="padding:5px 7px; text-align:right;">MAGI</th><th style="padding:5px 7px; text-align:right;">Tax+IRMAA</th><th style="padding:5px 7px; text-align:right;">End Roth</th><th style="padding:5px 7px; text-align:right;">End Total</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, zeroPiiClean: Boolean(leakCheck.clean) };
}

// =========================================================================
// FEAT-17: BACKDOOR ROTH PRO-RATA (§ 408(d)(2)) & IRA -> SOLO 401(k) ROLL-IN GUARD
// =========================================================================

function _matchAccountToInvestor(acct, inv, allInvestors) {
  if (!acct || !inv) return false;
  const invId = String(inv.id || '').trim().toUpperCase();
  const acctInvId = String(acct.ownerInvestorId || '').trim().toUpperCase();
  if (acctInvId) {
    return Boolean(invId && acctInvId === invId);
  }
  const label = inv.label || inv.name || inv.id || '';
  const ownerTag = String(inv.ownerMatch || label).trim().toLowerCase();
  const acctOwner = String(acct.owner || '').trim().toLowerCase();
  const roleUp = String(acct.role || '').toUpperCase();
  if (acctOwner && ownerTag && (acctOwner === ownerTag || acctOwner === String(inv.name || '').trim().toLowerCase() || acctOwner === String(inv.id || '').trim().toLowerCase())) {
    return true;
  }
  if ((ownerTag.includes('partner a') || invId === 'PARTNER_A' || invId === 'INVESTOR_A') && roleUp.endsWith('_A')) return true;
  if ((ownerTag.includes('partner b') || invId === 'PARTNER_B' || invId === 'INVESTOR_B') && roleUp.endsWith('_B')) return true;
  return Array.isArray(allInvestors) && allInvestors.length === 1 && !acctOwner.includes('spouse');
}

function _isInheritedIraAccount(acct) {
  if (!acct) return false;
  const iraTypeUp = String(acct.iraType || '').trim().toUpperCase();
  if (iraTypeUp === 'INHERITED' || iraTypeUp === 'BENEFICIARY') return true;
  const desc = `${acct.role || ''} ${acct.accountName || ''} ${acct.accountId || ''}`.toUpperCase();
  return /\bINHERITED\b|\bBENEFICIARY\b/.test(desc);
}

/**
 * Evaluates per-spouse Backdoor Roth pro-rata taxation on Dec 31 Traditional/SEP/SIMPLE/Rollover IRA balances
 * (IRC § 408(d)(2) / Form 8606 — excluding Inherited IRAs per R39-06 and failing closed NEEDS_INPUT on unknown balances per R39-14)
 * and maps pre-Dec-31 Solo 401(k) roll-in remediation + Mega-Backdoor headroom.
 */
function evaluateBackdoorRothAndProRataGuard(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, resolvedTp, pack } = _resolvePackForPlanner(p, hh);
  const taxYear = parseInt(yrInfo.activeTaxYear, 10) || 2026;
  const status = String(p.filingStatus || hh.filingStatus || 'mfj').toLowerCase();
  const magi = p.projectedMagi !== undefined ? parseFloat(p.projectedMagi) : (parseFloat(hh.projectedMagi) || 0);

  const phaseouts = (pack.cliffs && pack.cliffs.rothIraPhaseout) || {
    mfj: [242000, 252000],
    single: [153000, 168000],
    hoh: [153000, 168000],
    mfs: [0, 10000]
  };
  const poRange = phaseouts[status] || phaseouts.mfj;
  const directRothPhasedOut = magi >= poRange[0];

  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0 ? p.accounts : (CONFIG.DEFAULT_ACCOUNTS || []);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const caps = pack.retirementCaps || {};
  const iraBaseLimit = caps.iraLimit || 7500;
  const iraCatchUp50 = caps.iraCatchUp50 || 1100;
  const dc415cCap = caps.definedContribution415c || 72000;

  const rawInvestors = Array.isArray(p.investorsOverride) && p.investorsOverride.length > 0
    ? p.investorsOverride
    : (Array.isArray(hh.investors) && hh.investors.length > 0
      ? hh.investors
      : [{ id: 'INVESTOR_A', name: 'Partner A', ageAtYearEnd: 46, employmentStatus: hh.employmentRegime || 'SELF_EMPLOYED' }]);

  const balByAcctId = {};
  for (const h of holdings) {
    if (!h || !h.accountId) continue;
    balByAcctId[h.accountId] = fromCents(toCents((balByAcctId[h.accountId] || 0) + (parseFloat(h.marketValue) || 0)));
  }

  const investorResults = rawInvestors.map((inv, idx) => {
    const label = inv.label || inv.name || inv.id || `Partner ${idx === 0 ? 'A' : 'B'}`;
    const age = parseInt(inv.ageAtYearEnd || inv.age, 10) || 44;
    const annualIraCap = iraBaseLimit + (age >= 50 ? iraCatchUp50 : 0);
    const plannedBackdoorUsd = inv.plannedBackdoorAmount !== undefined
      ? Math.max(0, parseFloat(inv.plannedBackdoorAmount) || 0)
      : (p.plannedBackdoorAmount !== undefined ? Math.max(0, parseFloat(p.plannedBackdoorAmount) || 0) : annualIraCap);

    // Match individual non-Inherited Traditional/SEP/SIMPLE/Rollover IRA accounts strictly (R39-06: exclude Inherited IRAs & 401k/403b/HSA)
    const ownerTradIras = accounts.filter(a => {
      if (!a || normalizeTaxBucket(a.taxBucket) !== 'Tax-Deferred') return false;
      if (_isInheritedIraAccount(a)) return false;
      const acctIdUp = String(a.accountId || '').toUpperCase();
      const roleUp = String(a.role || '').toUpperCase();
      const nameUp = String(a.accountName || '').toUpperCase();
      if (acctIdUp.includes('401K') || roleUp.includes('401K') || nameUp.includes('401K') || acctIdUp.includes('403B') || roleUp.includes('403B')) return false;
      return _matchAccountToInvestor(a, inv, rawInvestors);
    });

    const solo401kAccts = accounts.filter(a => {
      if (!a) return false;
      const acctIdUp = String(a.accountId || '').toUpperCase();
      const roleUp = String(a.role || '').toUpperCase();
      const is401k = acctIdUp.includes('T401K') || acctIdUp.includes('R401K') || roleUp.includes('SOLO');
      return is401k && _matchAccountToInvestor(a, inv, rawInvestors);
    });

    const hasKnownTradIraBal = inv.traditionalIraBalanceUsd !== undefined ||
      ownerTradIras.length === 0 ||
      ownerTradIras.every(a => Object.prototype.hasOwnProperty.call(balByAcctId, a.accountId) || a.balanceUsd !== undefined);
    const inferredTradIraBal = ownerTradIras.reduce((s, a) => s + (balByAcctId[a.accountId] || parseFloat(a.balanceUsd) || 0), 0);
    const traditionalIraBalanceUsd = inv.traditionalIraBalanceUsd !== undefined
      ? Math.max(0, parseFloat(inv.traditionalIraBalanceUsd) || 0)
      : inferredTradIraBal;
    const nondeductibleBasis8606Usd = Math.max(0, parseFloat(inv.nondeductibleBasis8606 || inv.nondeductibleBasis8606Usd) || 0);
    const preTaxIraUsd = Math.max(0, fromCents(toCents(traditionalIraBalanceUsd - nondeductibleBasis8606Usd)));

    const contribIncludedInBalance = Boolean(inv.contribAlreadyInIraBalance);
    const basisAfterContrib = fromCents(toCents(nondeductibleBasis8606Usd + (contribIncludedInBalance ? 0 : plannedBackdoorUsd)));
    const totalDec31Pool = fromCents(toCents(preTaxIraUsd + basisAfterContrib));
    const taxableFraction = totalDec31Pool > 0 ? Number((preTaxIraUsd / totalDec31Pool).toFixed(4)) : 0;
    const taxableConversionUsd = fromCents(toCents(plannedBackdoorUsd * taxableFraction));
    const nontaxableBasisUsedUsd = fromCents(toCents(plannedBackdoorUsd - taxableConversionUsd));

    const soloTradTarget = (solo401kAccts.find(a => normalizeTaxBucket(a.taxBucket) === 'Tax-Deferred') || {}).accountId || null;
    const solo401kAcceptsRollIns = inv.solo401kAcceptsRollIns !== undefined
      ? Boolean(inv.solo401kAcceptsRollIns)
      : Boolean(p.solo401kAcceptsRollIns !== undefined ? p.solo401kAcceptsRollIns : true);
    const hasSolo401k = inv.hasSolo401k !== undefined
      ? Boolean(inv.hasSolo401k)
      : (solo401kAccts.length > 0 || String(inv.employmentStatus || '').toUpperCase().includes('SELF'));
    const canRollIntoSolo401k = Boolean(hasSolo401k && solo401kAcceptsRollIns && soloTradTarget);
    const proRataTrap = hasKnownTradIraBal && directRothPhasedOut && plannedBackdoorUsd > 0 && taxableFraction > 0.05;
    const srcIraIds = ownerTradIras.map(a => a.accountId).join(', ') || 'Traditional IRA';

    let statusCode = 'CLEAN_BACKDOOR_READY';
    let remedyCode = 'NONE';
    let actionMessage = `${label}: Clean Backdoor Roth path — $0 pre-tax IRA balance (0.0% taxable under IRC § 408(d)(2)).`;
    let postRollInTaxableFraction = taxableFraction;
    let assetLocationImpact = 'Neutral';

    if (!directRothPhasedOut && magi > 0) {
      statusCode = 'DIRECT_ROTH_ELIGIBLE';
      actionMessage = `${label}: MAGI ($${Math.round(magi).toLocaleString()}) is below Roth phase-out ($${poRange[0].toLocaleString()}) — direct Roth IRA contribution allowed.`;
    } else if (!hasKnownTradIraBal) {
      statusCode = 'NEEDS_INPUT';
      remedyCode = 'ENTER_DEC31_IRA_BALANCE';
      actionMessage = typeof scrubNeedsInputSummaryDollars === 'function'
        ? scrubNeedsInputSummaryDollars(`${label}: Existing Traditional/Rollover IRA (${srcIraIds}) has unknown balance — enter Dec 31 IRA balance or load Tab 03 holdings before Backdoor Roth evaluation.`)
        : `${label}: Existing Traditional/Rollover IRA (${srcIraIds}) has unknown balance — enter Dec 31 balance before Backdoor Roth evaluation.`;
    } else if (proRataTrap) {
      statusCode = 'PRO_RATA_TRAP';
      if (canRollIntoSolo401k && preTaxIraUsd > 0) {
        remedyCode = 'ROLL_PRETAX_IRA_TO_SOLO_401K_BEFORE_DEC_31';
        postRollInTaxableFraction = 0;
        assetLocationImpact = 'None (both Tax-Deferred, SCHR/SCHP)';
        actionMessage = `⛔ BACKDOOR ROTH (${label}): $${Math.round(plannedBackdoorUsd).toLocaleString()} conversion would be ${(taxableFraction * 100).toFixed(1)}% taxable ($${Math.round(taxableConversionUsd).toLocaleString()}) due to $${Math.round(preTaxIraUsd).toLocaleString()} pre-tax IRA in ${srcIraIds}. FIX: Roll ${srcIraIds} pre-tax balance into ${soloTradTarget} before Dec 31 (${nondeductibleBasis8606Usd > 0 ? 'leave $' + Math.round(nondeductibleBasis8606Usd).toLocaleString() + ' § 408(d)(3)(A)(ii) after-tax basis behind, then convert clean' : 'then convert clean -> 0% taxable'}). Asset-location impact: ${assetLocationImpact}.`;
      } else {
        remedyCode = 'AVOID_BACKDOOR_OR_ROLL_TO_W2_401K';
        actionMessage = `⛔ BACKDOOR ROTH (${label}): $${Math.round(plannedBackdoorUsd).toLocaleString()} conversion would be ${(taxableFraction * 100).toFixed(1)}% taxable ($${Math.round(taxableConversionUsd).toLocaleString()}) — $${Math.round(preTaxIraUsd).toLocaleString()} pre-tax IRA in ${srcIraIds} and NO Solo 401(k) roll-in target detected. Do NOT convert unless rolled into an eligible employer 401(k) plan before Dec 31.`;
      }
    }

    const empAndEr401kUsed = (parseFloat(inv.employeeDeferralsUsedUsd) || 0) + (parseFloat(inv.employerProfitSharingUsedUsd) || 0);
    const megaBackdoorRoomUsd = inv.afterTax401kSupported
      ? Math.max(0, fromCents(toCents(dc415cCap - empAndEr401kUsed)))
      : 0;

    return {
      investorId: inv.id || label,
      label,
      age,
      annualIraCap,
      plannedBackdoorUsd: statusCode === 'NEEDS_INPUT' ? 0 : plannedBackdoorUsd,
      traditionalIraBalanceUsd: statusCode === 'NEEDS_INPUT' ? null : traditionalIraBalanceUsd,
      nondeductibleBasis8606Usd,
      preTaxIraUsd: statusCode === 'NEEDS_INPUT' ? 0 : preTaxIraUsd,
      taxableFraction,
      taxablePct: Number((taxableFraction * 100).toFixed(1)),
      taxableConversionUsd: statusCode === 'NEEDS_INPUT' ? 0 : taxableConversionUsd,
      nontaxableBasisUsedUsd: statusCode === 'NEEDS_INPUT' ? 0 : nontaxableBasisUsedUsd,
      proRataTrap,
      hasSolo401k,
      canRollIntoSolo401k,
      solo401kRollInTarget: soloTradTarget && hasSolo401k && solo401kAcceptsRollIns ? soloTradTarget : null,
      postRollInTaxableFraction,
      assetLocationImpact,
      megaBackdoorRoomUsd,
      status: statusCode,
      remedyCode,
      actionMessage
    };
  });

  const anyTrap = investorResults.some(r => r.proRataTrap);
  const anyNeedsInput = investorResults.some(r => r.status === 'NEEDS_INPUT');
  const summary = investorResults.map(r => r.actionMessage).join(' | ');
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary) : { clean: true };

  return {
    status: anyNeedsInput && !anyTrap ? 'NEEDS_INPUT' : (anyTrap ? 'PRO_RATA_TRAP' : 'OK'),
    taxYear,
    filingStatus: status,
    magi,
    directRothPhasedOut,
    proRataTrapDetected: anyTrap,
    needsInput: anyNeedsInput,
    taxPackStatus: resolvedTp.status,
    investors: investorResults,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

// =========================================================================
// FEAT-16 + R39-03 + OSS-08: IRC § 6654 QUARTERLY ESTIMATED-TAX & SE TAX GUARD
// =========================================================================

/**
 * Computes IRC § 6654 quarterly federal/state safe-harbor estimated-tax obligations,
 * including § 1401 SE Tax, 0.9% Additional Medicare Tax (§ 3101(b)(2)), § 199A QBI deduction,
 * optional § 6654(d)(2) annualized Q4 conversion timing, and NEEDS_INPUT zero-dollar fail-closed guard.
 */
function evaluateQuarterlyEstimatedTaxSafeHarbor(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, resolvedTp, pack } = _resolvePackForPlanner(p, hh);
  const taxYear = parseInt(yrInfo.activeTaxYear, 10) || 2026;
  const status = String(p.filingStatus || hh.filingStatus || 'mfj').toLowerCase();
  const stateCode = String(p.stateOfResidence || hh.stateOfResidence || 'FL').trim().toUpperCase();
  const stateProf = (pack.states && pack.states[stateCode]) || { ordRate: 0, ltcgRate: 0 };

  const isDemo = Boolean(p.demoMode || String(getPolicyParam(policyParams, 'UI_MODE', '')).trim().toUpperCase() === 'DEMO');
  const rawPriorTax = p.priorYearTotalTaxUsd !== undefined ? p.priorYearTotalTaxUsd : getPolicyParam(policyParams, 'PRIOR_YEAR_TOTAL_TAX', '');
  const rawPriorAgi = p.priorYearAgiUsd !== undefined ? p.priorYearAgiUsd : getPolicyParam(policyParams, 'PRIOR_YEAR_AGI', '');
  const rawWithholding = p.withholdingYtdUsd !== undefined ? p.withholdingYtdUsd : getPolicyParam(policyParams, 'FED_WITHHOLDING_YTD', '');
  const rawEstimates = p.estimatesPaid !== undefined ? p.estimatesPaid : getPolicyParam(policyParams, 'ESTIMATES_PAID_JSON', '');
  const rawSeNet = p.seNetEarningsUsd !== undefined ? p.seNetEarningsUsd : getPolicyParam(policyParams, 'SE_NET_EARNINGS_YTD', '');
  const rawW2 = p.w2WagesUsd !== undefined
    ? p.w2WagesUsd
    : (p.w2Wages !== undefined ? p.w2Wages : getPolicyParam(policyParams, 'W2_WAGES_YTD', ''));

  const hasNum = (v) => v !== undefined && v !== null && String(v).trim() !== '' && isFinite(parseFloat(v));
  const hasPosNum = (v) => hasNum(v) && parseFloat(v) > 0;
  const currentYearIncomeKnown = Boolean(
    isDemo ||
    hasPosNum(rawSeNet) ||
    hasPosNum(rawW2) ||
    hasPosNum(p.projectedOrdinaryIncomeUsd) ||
    hasPosNum(p.currentYearProjectedTaxUsd) ||
    hasPosNum(p.currentYearTaxPreQ4Usd)
  );
  const hasEstimatesVal = Array.isArray(rawEstimates) || (rawEstimates !== undefined && rawEstimates !== null && String(rawEstimates).trim() !== '');
  const hasPaymentsProvided = hasNum(rawWithholding) || hasEstimatesVal || hasNum(p.currentYearProjectedTaxUsd) || hasNum(p.currentYearTaxPreQ4Usd);

  const reqCheck = typeof resolvePlannerInputs === 'function'
    ? resolvePlannerInputs('ESTIMATED_TAX_SAFE_HARBOR', {
      priorYearTotalTaxUsd: hasNum(rawPriorTax) ? parseFloat(rawPriorTax) : '',
      ytdPaymentsProvided: hasPaymentsProvided ? true : '',
      priorYearAgiUsd: hasNum(rawPriorAgi) ? parseFloat(rawPriorAgi) : ''
    }, {
      demoMode: isDemo,
      demoDefaults: { priorYearTotalTaxUsd: 55000, ytdPaymentsProvided: true, priorYearAgiUsd: 250000 }
    })
    : { status: (hasNum(rawPriorTax) && hasPaymentsProvided) ? 'OK' : 'NEEDS_INPUT', missing: [], assumed: [], badge: '' };

  if (reqCheck.status === 'NEEDS_INPUT') {
    const rawMsg = `ℹ️ Q4 estimate needs ${reqCheck.missing.map(m => m.label).join(' and ')} -> [Enter on 01_Policy_Config]. No payment amount shown until then.`;
    const safeSummary = typeof scrubNeedsInputSummaryDollars === 'function' ? scrubNeedsInputSummaryDollars(rawMsg) : rawMsg;
    return {
      status: 'NEEDS_INPUT',
      missing: reqCheck.missing,
      assumed: [],
      badge: '',
      taxYear,
      filingStatus: status,
      stateCode,
      taxPackStatus: resolvedTp.status,
      bindingRule: 'NEEDS_INPUT',
      safeHarborPriorPct: 0,
      priorYearAgiUsd: 0,
      priorYearTotalTaxUsd: 0,
      priorYearSafeHarborUsd: 0,
      currentYearProjectedTaxUsd: 0,
      currentYear90PctUsd: 0,
      requiredAnnualPaymentUsd: 0,
      withholdingYtdUsd: 0,
      totalEstimatesPaidUsd: 0,
      totalPaidYtdUsd: 0,
      seTaxUsd: 0,
      halfSeDeductionUsd: 0,
      additionalMedicareTaxUsd: 0,
      qbiDeductionUsd: 0,
      quarters: [],
      q4AmountDueJan15Usd: 0,
      earlyQuarterShortfallUsd: 0,
      iraWithholdingCatchUpSuggestedUsd: 0,
      stateEstimatedTaxDueUsd: 0,
      deMinimisExempt: false,
      summary: safeSummary,
      zeroPiiClean: true
    };
  }

  const priorYearAgiUsd = hasNum(rawPriorAgi)
    ? Math.max(0, parseFloat(rawPriorAgi) || 0)
    : (isDemo ? (parseFloat(hh.projectedMagi) || 250000) : 0);
  const priorYearTotalTaxUsd = hasNum(rawPriorTax) ? Math.max(0, parseFloat(rawPriorTax) || 0) : 55000;
  const safeHarborAgiCutoff = status === 'mfs' ? 75000 : 150000;
  const safeHarborPriorPct = priorYearAgiUsd > safeHarborAgiCutoff ? 1.10 : 1.00;
  const priorYearSafeHarborUsd = fromCents(toCents(priorYearTotalTaxUsd * safeHarborPriorPct));

  const stdDed = (pack.standardDeduction && pack.standardDeduction[status]) || 32200;
  const seniorCount = Array.isArray(hh.investors) ? hh.investors.filter(inv => (inv.ageAtYearEnd || inv.age || 0) >= 65).length : 0;
  const seniorAdd = seniorCount * ((pack.senior65AddOnPerPerson && pack.senior65AddOnPerPerson[status]) || 0);
  const ordBrackets = (pack.ordinaryBrackets && pack.ordinaryBrackets[status]) || pack.ordinaryBrackets.mfj;
  const ltcgBrackets = (pack.ltcgBrackets && pack.ltcgBrackets[status]) || pack.ltcgBrackets.mfj;
  const niitThresh = (pack.niit && pack.niit.threshold && pack.niit.threshold[status]) || 250000;
  const niitRate = (pack.niit && pack.niit.rate) || 0.038;
  const caps = pack.retirementCaps || {};
  const oasdiBase = caps.oasdiWageBase || 184500;

  const seNetEarningsUsd = Math.max(0, parseFloat(rawSeNet) || 0);
  const w2WagesUsd = Math.max(0, parseFloat(rawW2) || 0);
  const baseOrdIncomeUsd = p.projectedOrdinaryIncomeUsd !== undefined
    ? Math.max(0, parseFloat(p.projectedOrdinaryIncomeUsd) || 0)
    : (seNetEarningsUsd > 0 || w2WagesUsd > 0
      ? (seNetEarningsUsd + w2WagesUsd)
      : (isDemo ? Math.max(0, parseFloat(hh.projectedMagi || 250000) || 0) : 0));
  const rothConvUsd = Math.max(0, parseFloat(p.rothConversionsYtdUsd) || 0);
  const realizedLtcgUsd = Math.max(0, parseFloat(p.realizedLtcgYtdUsd) || 0);
  const realizedStcgUsd = Math.max(0, parseFloat(p.realizedStcgYtdUsd) || 0);
  const dividendsOrdUsd = Math.max(0, parseFloat(p.ordinaryDividendsUsd) || 0);
  const dividendsQualUsd = Math.max(0, parseFloat(p.qualifiedDividendsUsd) || 0);

  // R39-03: IRC § 1401 Self-Employment Tax, 0.9% Additional Medicare Tax (§ 3101(b)(2)), & § 199A QBI Deduction
  const netSe9235 = seNetEarningsUsd > 0 ? (0.9235 * seNetEarningsUsd) : 0;
  const oasdiRoom = Math.max(0, oasdiBase - w2WagesUsd);
  const oasdiSeTax = seNetEarningsUsd > 0 ? (0.124 * Math.min(netSe9235, oasdiRoom)) : 0;
  const medicareSeTax = seNetEarningsUsd > 0 ? (0.029 * netSe9235) : 0;
  const seTaxUsd = fromCents(toCents(oasdiSeTax + medicareSeTax));
  const halfSeDeductionUsd = fromCents(toCents(0.5 * seTaxUsd));
  const addlMedThresh = status === 'mfj' ? 250000 : (status === 'mfs' ? 125000 : 200000);
  const combinedFicaAndSeMedicare = w2WagesUsd + netSe9235;
  const additionalMedicareTaxUsd = fromCents(toCents(0.009 * Math.max(0, combinedFicaAndSeMedicare - addlMedThresh)));

  const computeTotalFedDetails = (extraOrdUsd, extraLtcgUsd) => {
    const grossOrd = baseOrdIncomeUsd + rothConvUsd + realizedStcgUsd + dividendsOrdUsd + (extraOrdUsd || 0);
    const agiOrdAfterSeDed = Math.max(0, grossOrd - halfSeDeductionUsd);
    const totLtcg = realizedLtcgUsd + dividendsQualUsd + (extraLtcgUsd || 0);
    const taxableBeforeQbi = Math.max(0, agiOrdAfterSeDed - (stdDed + seniorAdd));

    // IRC § 199A QBI deduction using pack thresholds & evaluateSec199AQbiStrategy
    let qbiDeductionUsd = 0;
    const rawQbiPool = p.qbiEligibleIncomeUsd !== undefined ? Math.max(0, parseFloat(p.qbiEligibleIncomeUsd) || 0) : seNetEarningsUsd;
    const qbiBusinessIncome = Math.max(0, rawQbiPool - halfSeDeductionUsd - (parseFloat(p.seRetirementDeductionUsd) || 0));
    if (qbiBusinessIncome > 0 && taxableBeforeQbi > 0) {
      const sstbStrat = typeof evaluateSec199AQbiStrategy === 'function' ? evaluateSec199AQbiStrategy(taxableBeforeQbi) : { corridor: 'BELOW_THRESHOLD' };
      const qbiSstbStart = (pack.sec199A && pack.sec199A.sstbStart && pack.sec199A.sstbStart[status]) || 403500;
      const qbiSstbEnd = (pack.sec199A && pack.sec199A.sstbEnd && pack.sec199A.sstbEnd[status]) || 553500;
      const isSstb = p.isSstb !== undefined ? Boolean(p.isSstb) : false;
      let qbiPhase = 1.0;
      if (isSstb || sstbStrat.corridor !== 'BELOW_THRESHOLD') {
        if (taxableBeforeQbi >= qbiSstbEnd) qbiPhase = isSstb ? 0 : 1.0;
        else if (taxableBeforeQbi > qbiSstbStart && isSstb) qbiPhase = Math.max(0, (qbiSstbEnd - taxableBeforeQbi) / Math.max(1, qbiSstbEnd - qbiSstbStart));
      }
      qbiDeductionUsd = fromCents(toCents(Math.min(0.20 * qbiBusinessIncome * qbiPhase, 0.20 * taxableBeforeQbi)));
    }

    const taxOrd = Math.max(0, taxableBeforeQbi - qbiDeductionUsd);
    const ordTax = _calcGlidepathBracketTax(taxOrd, ordBrackets);
    const ltcgTax = _calcGlidepathStackedLtcgTax(taxOrd, totLtcg, ltcgBrackets);
    const magiTot = agiOrdAfterSeDed + totLtcg;
    const invInc = realizedStcgUsd + realizedLtcgUsd + dividendsOrdUsd + dividendsQualUsd + (extraLtcgUsd || 0);
    const niitTax = fromCents(toCents(Math.max(0, Math.min(invInc, magiTot - niitThresh)) * niitRate));
    return {
      totalFedTax: fromCents(toCents(ordTax + ltcgTax + niitTax + seTaxUsd + additionalMedicareTaxUsd)),
      qbiDeductionUsd
    };
  };

  const annualizeIncome = Boolean(p.annualizeIncome);
  const q4LumpyOrdUsd = Math.max(0, parseFloat(p.q4LumpyOrdinaryUsd !== undefined ? p.q4LumpyOrdinaryUsd : (annualizeIncome ? (p.q4RothConversionAfterSep15Usd || 0) : 0)) || 0);
  const q4LumpyLtcgUsd = Math.max(0, parseFloat(p.q4LumpyLtcgUsd) || 0);

  const baseFedDetails = computeTotalFedDetails(0, 0);
  const baseCurrentYearTaxUsd = p.currentYearTaxPreQ4Usd !== undefined
    ? Math.max(0, parseFloat(p.currentYearTaxPreQ4Usd) || 0)
    : baseFedDetails.totalFedTax;
  const currentYearProjectedTaxUsd = p.currentYearProjectedTaxUsd !== undefined
    ? Math.max(0, parseFloat(p.currentYearProjectedTaxUsd) || 0)
    : (baseCurrentYearTaxUsd + (q4LumpyOrdUsd > 0 || q4LumpyLtcgUsd > 0 ? Math.max(0, computeTotalFedDetails(q4LumpyOrdUsd, q4LumpyLtcgUsd).totalFedTax - baseFedDetails.totalFedTax) : 0));

  const currentYear90PctUsd = fromCents(toCents(0.90 * currentYearProjectedTaxUsd));
  const usePriorOnlyForUnknownIncome = !currentYearIncomeKnown && priorYearTotalTaxUsd > 0;
  const usePriorForZeroProjection = currentYearIncomeKnown && currentYearProjectedTaxUsd <= 0 && priorYearTotalTaxUsd > 0;
  let requiredAnnualPaymentUsd;
  let bindingRule;
  if (usePriorOnlyForUnknownIncome || usePriorForZeroProjection) {
    requiredAnnualPaymentUsd = priorYearSafeHarborUsd;
    bindingRule = 'PRIOR_YEAR_SAFE_HARBOR_ONLY';
  } else if (priorYearTotalTaxUsd > 0) {
    requiredAnnualPaymentUsd = Math.min(currentYear90PctUsd, priorYearSafeHarborUsd);
    bindingRule = priorYearSafeHarborUsd <= currentYear90PctUsd
      ? `PRIOR_YEAR_${Math.round(safeHarborPriorPct * 100)}PCT_SAFE_HARBOR`
      : 'CURRENT_YEAR_90PCT_SAFE_HARBOR';
  } else {
    requiredAnnualPaymentUsd = currentYear90PctUsd;
    bindingRule = 'CURRENT_YEAR_90PCT_SAFE_HARBOR';
  }

  const baseRequiredAnnualUsd = (usePriorOnlyForUnknownIncome || usePriorForZeroProjection)
    ? priorYearSafeHarborUsd
    : (annualizeIncome && priorYearTotalTaxUsd > 0
      ? Math.min(fromCents(toCents(0.90 * baseCurrentYearTaxUsd)), priorYearSafeHarborUsd)
      : requiredAnnualPaymentUsd);

  const withholdingYtdUsd = Math.max(0, parseFloat(rawWithholding) || 0);
  let estimatesPaidList = [];
  if (Array.isArray(rawEstimates)) {
    estimatesPaidList = rawEstimates;
  } else if (typeof rawEstimates === 'string' && rawEstimates.trim()) {
    const tStr = rawEstimates.trim();
    if (tStr.startsWith('[')) {
      try { estimatesPaidList = JSON.parse(tStr) || []; } catch (e) { estimatesPaidList = []; }
    } else if (isFinite(parseFloat(tStr)) && parseFloat(tStr) > 0) {
      estimatesPaidList = [{ date: `${taxYear}-04-15`, amount: parseFloat(tStr) }];
    }
  } else if (typeof rawEstimates === 'number' && isFinite(rawEstimates) && rawEstimates > 0) {
    estimatesPaidList = [{ date: `${taxYear}-04-15`, amount: rawEstimates }];
  }
  const totalEstimatesPaidUsd = fromCents(estimatesPaidList.reduce((s, e) => s + toCents(parseFloat(e && e.amount) || 0), 0));
  const totalPaidYtdUsd = fromCents(toCents(withholdingYtdUsd + totalEstimatesPaidUsd));

  const quarterSpecs = [
    { q: 'Q1', dueDate: `${taxYear}-04-15`, cumShare: 0.25 },
    { q: 'Q2', dueDate: `${taxYear}-06-15`, cumShare: 0.50 },
    { q: 'Q3', dueDate: `${taxYear}-09-15`, cumShare: 0.75 },
    { q: 'Q4', dueDate: `${taxYear + 1}-01-15`, cumShare: 1.00 }
  ];

  const quarters = quarterSpecs.map((qs, idx) => {
    const cumReq = qs.q === 'Q4'
      ? requiredAnnualPaymentUsd
      : (annualizeIncome ? fromCents(toCents(baseRequiredAnnualUsd * qs.cumShare)) : fromCents(toCents(requiredAnnualPaymentUsd * qs.cumShare)));
    const prevCumReq = idx === 0
      ? 0
      : (annualizeIncome ? fromCents(toCents(baseRequiredAnnualUsd * quarterSpecs[idx - 1].cumShare)) : fromCents(toCents(requiredAnnualPaymentUsd * quarterSpecs[idx - 1].cumShare)));
    const quarterlyInstallmentUsd = Math.max(0, fromCents(toCents(cumReq - prevCumReq)));
    const withholdingAllocatedUsd = fromCents(toCents(withholdingYtdUsd * qs.cumShare));
    const estCumThroughDue = fromCents(estimatesPaidList
      .filter(e => !e.date || String(e.date).slice(0, 10) <= qs.dueDate)
      .reduce((s, e) => s + toCents(parseFloat(e && e.amount) || 0), 0));
    const paidCumUsd = fromCents(toCents(withholdingAllocatedUsd + estCumThroughDue));
    const shortfallUsd = Math.max(0, fromCents(toCents(cumReq - paidCumUsd)));
    return {
      quarter: qs.q,
      dueDate: qs.dueDate,
      cumulativeRequiredUsd: cumReq,
      quarterlyInstallmentUsd,
      cumulativePaidUsd: paidCumUsd,
      shortfallUsd
    };
  });

  const q4Row = quarters[3];
  const netTaxRemainingUsd = Math.max(0, fromCents(toCents(currentYearProjectedTaxUsd - totalPaidYtdUsd)));
  const deMinimisExempt = (currentYearIncomeKnown && currentYearProjectedTaxUsd > 0) ? (netTaxRemainingUsd < 1000) : false;
  const q4AmountDueJan15Usd = deMinimisExempt ? 0 : q4Row.shortfallUsd;
  const earlyQuarterShortfallUsd = Math.max(quarters[0].shortfallUsd, quarters[1].shortfallUsd, quarters[2].shortfallUsd);

  // R312-05: IRA withholding catch-up (§ 6654(g)) is penalty-free ONLY if Trad/Rollover/SEP IRA owner >= 59.5 on Dec 31
  const acctSource = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
  const invList = Array.isArray(p.investorsOverride) && p.investorsOverride.length > 0
    ? p.investorsOverride
    : (Array.isArray(hh.investors) ? hh.investors : []);
  const calcAgeAtDec31 = (birthYm, rawAge) => {
    const s = String(birthYm || '').trim();
    const m = /^(\d{4})-(\d{2})$/.exec(s);
    if (m) {
      const by = parseInt(m[1], 10);
      const bm = parseInt(m[2], 10);
      if (by > 1900 && bm >= 1 && bm <= 12) {
        return (taxYear - by) + ((12 - bm) / 12);
      }
    }
    const n = parseFloat(rawAge);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const tradIraAccts = acctSource.filter(a => {
    if (!a) return false;
    const bucket = typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(a.taxBucket || '') : String(a.taxBucket || '');
    const roleUp = String(a.role || a.accountType || '').toUpperCase();
    const nameUp = String(a.accountName || a.accountId || '').toUpperCase();
    return /TRAD|ROLLOVER|SEP/.test(roleUp) || (/IRA/.test(nameUp) && !/ROTH/.test(nameUp) && bucket === 'Tax-Deferred');
  });
  const iraOwnerAges = [];
  if (p.iraOwnerAge !== undefined && p.iraOwnerAge !== null && isFinite(parseFloat(p.iraOwnerAge))) {
    iraOwnerAges.push(parseFloat(p.iraOwnerAge));
  }
  tradIraAccts.forEach(a => {
    let matchedInv = null;
    if (typeof _matchAccountToInvestor === 'function' && invList.length > 0) {
      matchedInv = invList.find(inv => _matchAccountToInvestor(a, inv, invList)) || null;
    }
    const ageVal = calcAgeAtDec31(
      a.ownerBirthYearMonth || (matchedInv && matchedInv.birthYearMonth),
      a.ownerAge !== undefined ? a.ownerAge : (matchedInv && (matchedInv.ageAtYearEnd !== undefined ? matchedInv.ageAtYearEnd : matchedInv.age))
    );
    if (ageVal !== null) iraOwnerAges.push(ageVal);
  });
  if (iraOwnerAges.length === 0) {
    invList.forEach(inv => {
      const ageVal = calcAgeAtDec31(inv && inv.birthYearMonth, inv && (inv.ageAtYearEnd !== undefined ? inv.ageAtYearEnd : inv.age));
      if (ageVal !== null) iraOwnerAges.push(ageVal);
    });
  }
  const iraOwnerAgeDec31 = Number((iraOwnerAges.length > 0 ? Math.max(...iraOwnerAges) : 46).toFixed(2));
  const iraWithholdingPenaltyFreeEligible = iraOwnerAgeDec31 >= 59.5;
  const iraWithholdingCatchUpSuggestedUsd = (q4AmountDueJan15Usd > 0 && iraWithholdingPenaltyFreeEligible)
    ? q4AmountDueJan15Usd
    : 0;
  const iraWithholdingText = iraWithholdingPenaltyFreeEligible
    ? `Alternative: withhold $${Math.round(iraWithholdingCatchUpSuggestedUsd).toLocaleString()} from Trad IRA before ${taxYear}-12-31 (credited evenly across all 4 quarters, § 6654(g); owner age ${iraOwnerAgeDec31.toFixed(1)} >= 59.5 penalty-free).`
    : `IRA withholding caveat (age ${iraOwnerAgeDec31.toFixed(1)} < 59.5 on ${taxYear}-12-31): § 6654(g) Trad IRA withholding is NOT penalty-free unless you replace the gross amount from other cash within 60 days (limit: one indirect rollover per 12 months under IRC § 408(d)(3)(B)); otherwise 10% IRC § 72(t) penalty applies.`;

  const stateEstimatedTaxDueUsd = (stateProf.ordRate || 0) > 0
    ? fromCents(toCents(Math.max(0, (baseOrdIncomeUsd + rothConvUsd - halfSeDeductionUsd - stdDed) * stateProf.ordRate + (realizedLtcgUsd + dividendsQualUsd) * (stateProf.ltcgRate || 0)) - (parseFloat(p.statePaidYtdUsd) || 0)))
    : 0;

  const badgePrefix = reqCheck.badge ? `[${reqCheck.badge}] ` : '';
  const curYrNote = !currentYearIncomeKnown ? ' (current-year income not entered, using prior-year safe harbor)' : '';
  const seNote = seTaxUsd > 0 ? ` [Incl. § 1401 SE tax $${Math.round(seTaxUsd).toLocaleString()}${additionalMedicareTaxUsd > 0 ? ', Addl Med $' + Math.round(additionalMedicareTaxUsd).toLocaleString() : ''}${baseFedDetails.qbiDeductionUsd > 0 ? ', § 199A QBI ded $' + Math.round(baseFedDetails.qbiDeductionUsd).toLocaleString() : ''}]` : '';
  const summary = q4AmountDueJan15Usd > 0
    ? `${badgePrefix}⚠️ Q4 ESTIMATE (due ${q4Row.dueDate}): pay $${Math.round(q4AmountDueJan15Usd).toLocaleString()} federal.${curYrNote}${seNote} YTD paid $${Math.round(totalPaidYtdUsd).toLocaleString()} vs safe-harbor $${Math.round(requiredAnnualPaymentUsd).toLocaleString()} (${Math.round(safeHarborPriorPct * 100)}% prior-yr / 90% cur-yr${annualizeIncome ? ', Annualized § 6654(d)(2)' : ''}). ${iraWithholdingText}`
    : `${badgePrefix}✅ SAFE HARBOR MET (${taxYear}): YTD paid $${Math.round(totalPaidYtdUsd).toLocaleString()} >= required $${Math.round(requiredAnnualPaymentUsd).toLocaleString()} (${bindingRule}).${curYrNote}${seNote} $0 federal due ${q4Row.dueDate}.`;

  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary) : { clean: true };

  return {
    status: reqCheck.status,
    missing: reqCheck.missing,
    assumed: reqCheck.assumed,
    badge: reqCheck.badge,
    taxYear,
    filingStatus: status,
    stateCode,
    taxPackStatus: resolvedTp.status,
    priorYearAgiUsd,
    priorYearTotalTaxUsd,
    safeHarborPriorPct,
    priorYearSafeHarborUsd,
    seNetEarningsUsd,
    seTaxUsd,
    halfSeDeductionUsd,
    additionalMedicareTaxUsd,
    qbiDeductionUsd: baseFedDetails.qbiDeductionUsd,
    currentYearProjectedTaxUsd,
    currentYear90PctUsd,
    requiredAnnualPaymentUsd,
    bindingRule,
    annualizeIncome,
    withholdingYtdUsd,
    totalEstimatesPaidUsd,
    totalPaidYtdUsd,
    quarters,
    q4AmountDueJan15Usd,
    earlyQuarterShortfallUsd,
    iraOwnerAgeDec31,
    iraWithholdingPenaltyFreeEligible,
    iraWithholdingCatchUpSuggestedUsd,
    stateEstimatedTaxDueUsd,
    deMinimisExempt,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

/**
 * Renders Zero-PII HTML Modal combining FEAT-17 (Backdoor Roth Pro-Rata) & FEAT-16 (§ 6654 Safe-Harbor).
 */
function renderBackdoorRothAndEstimatedTaxHtml(params) {
  const p = params || {};
  const backdoor = p.backdoor || evaluateBackdoorRothAndProRataGuard(p);
  const estTax = p.estTax || evaluateQuarterlyEstimatedTaxSafeHarbor(p);
  const invRows = (backdoor.investors || []).map(inv => `
    <tr>
      <td style="padding:5px 7px; border:1px solid #d1d5db; font-weight:bold;">${_escPlannerHtml(inv.label)}</td>
      <td style="padding:5px 7px; border:1px solid #d1d5db;"><code>${_escPlannerHtml(inv.status)}</code></td>
      <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">${inv.status === 'NEEDS_INPUT' ? '&mdash;' : '$' + Math.round(inv.preTaxIraUsd || 0).toLocaleString()}</td>
      <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">${inv.status === 'NEEDS_INPUT' ? '&mdash;' : inv.taxablePct + '% ($' + Math.round(inv.taxableConversionUsd || 0).toLocaleString() + ')'}</td>
      <td style="padding:5px 7px; border:1px solid #d1d5db;">${_escPlannerHtml(inv.solo401kRollInTarget || 'None')}</td>
    </tr>
  `).join('');
  const qRows = (estTax.quarters || []).length === 0
    ? '<tr><td colspan="6" style="padding:8px; text-align:center; color:#4b5563;">Enter PRIOR_YEAR_TOTAL_TAX and FED_WITHHOLDING_YTD / ESTIMATES_PAID_JSON on 01_Policy_Config to compute quarterly installments.</td></tr>'
    : (estTax.quarters || []).map(q => `
      <tr>
        <td style="padding:5px 7px; border:1px solid #d1d5db; font-weight:bold;">${_escPlannerHtml(q.quarter)}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db;">${_escPlannerHtml(q.dueDate)}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(q.quarterlyInstallmentUsd).toLocaleString()}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(q.cumulativeRequiredUsd).toLocaleString()}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(q.cumulativePaidUsd).toLocaleString()}</td>
        <td style="padding:5px 7px; border:1px solid #d1d5db; text-align:right;">$${Math.round(q.shortfallUsd).toLocaleString()}</td>
      </tr>
    `).join('');

  const html = `
    <div style="font-family:Arial, sans-serif; color:#111827; padding:10px; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${_escPlannerHtml(CONFIG.VERSION)} &bull; Backdoor Roth Pro-Rata (§ 408(d)(2)) &amp; Quarterly Estimated Tax (§ 6654)</h2>
        <div style="font-size:12px; opacity:0.9;">Zero-PII Pre-Dec-31 &amp; Jan 15 Safe-Harbor Guard &bull; Rule: ${_escPlannerHtml(estTax.bindingRule || 'NEEDS_INPUT')}</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <h3 style="margin-top:0; font-size:14px; color:#1b365d;">1. Backdoor Roth Pro-Rata &amp; IRA &rarr; Solo 401(k) Roll-In Guard (Due Dec 31)</h3>
        <div style="font-size:12px; margin-bottom:8px;">${_escPlannerHtml(backdoor.summary)}</div>
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff; margin-bottom:12px;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:5px 7px; text-align:left;">Investor</th><th style="padding:5px 7px; text-align:left;">Status</th><th style="padding:5px 7px; text-align:right;">Pre-Tax IRA</th><th style="padding:5px 7px; text-align:right;">Taxable Share</th><th style="padding:5px 7px; text-align:left;">Solo 401(k) Roll-In</th></tr></thead>
          <tbody>${invRows}</tbody>
        </table>
        <h3 style="font-size:14px; color:#1b365d;">2. IRC § 6654 Quarterly Safe-Harbor Schedule (${Math.round((estTax.safeHarborPriorPct || 0) * 100)}% Prior / 90% Current)</h3>
        <div style="font-size:12px; margin-bottom:8px;">${_escPlannerHtml(estTax.summary)}</div>
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:5px 7px;">Qtr</th><th style="padding:5px 7px; text-align:left;">Due Date</th><th style="padding:5px 7px; text-align:right;">Installment</th><th style="padding:5px 7px; text-align:right;">Cumul Req</th><th style="padding:5px 7px; text-align:right;">Cumul Paid</th><th style="padding:5px 7px; text-align:right;">Shortfall</th></tr></thead>
          <tbody>${qRows}</tbody>
        </table>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, zeroPiiClean: Boolean(leakCheck.clean), backdoor, estTax };
}

// =========================================================================
// FEAT-25 (v3.8.0 -> v3.10.0 Hardened): HSA, IRA (§ 219(g) / § 408A) & REBALANCE_ONLY ENGINE
// =========================================================================

function _computeIrsPhaseOutLimit(fullLimit, magi, rangeArr) {
  if (!Array.isArray(rangeArr) || rangeArr.length < 2 || fullLimit <= 0) return fullLimit;
  const lo = parseFloat(rangeArr[0]) || 0;
  const hi = parseFloat(rangeArr[1]) || lo;
  if (magi <= lo) return fullLimit;
  if (magi >= hi || hi <= lo) return 0;
  const fracRemaining = (hi - magi) / (hi - lo);
  // IRC § 219(g)(2) & § 408A(c)(3): round up to next $10 increment with $200 de minimis floor inside phaseout
  const raw = Math.ceil((fullLimit * fracRemaining) / 10) * 10;
  return Math.max(200, Math.min(fullLimit, raw));
}

function _classifyHsaPlanQualification(rawCovInput, tierHint, planDeductibleUsd, planMaxOopUsd, caps, context) {
  const up = String(rawCovInput || '').trim().toUpperCase();
  const ctx = context || {};
  const yr = parseInt(ctx.taxYear, 10) || 2026;
  const marketUp = String(ctx.planSource || ctx.hsaPlanMarket || '').trim().toUpperCase();
  if (!up || up === 'UNKNOWN' || up === 'UNSET' || up === 'BLANK') {
    return 'UNKNOWN';
  }
  if (up === 'NOT_QUALIFIED' || up === 'NONE_INELIGIBLE' || up === 'NO_HDHP' || up === 'NONE' || up === 'MEDICARE' || up === 'INDEMNITY') {
    return 'NOT_QUALIFIED';
  }
  const hasBronzeOrCat = /BRONZE|CATASTROPHIC/.test(up);
  const hasQualifiedHdhp = /QUALIFIED_FAMILY|QUALIFIED_SELF|FAMILY_HDHP|SELF_HDHP|HDHP/.test(up) || up === 'QUALIFIED';
  if (!hasBronzeOrCat && !hasQualifiedHdhp) {
    // Network type alone (bare PPO, HMO, EPO) without HDHP / QUALIFIED / BRONZE / CATASTROPHIC is not an HSA-qualified HDHP
    return 'NOT_QUALIFIED';
  }
  if (hasBronzeOrCat) {
    // R312-09 / OBBBA IRC § 223(c)(2) & IRS Notice 2026-5 (eff. Jan 1, 2026):
    // Bronze/Catastrophic plans qualify only in 2026+ as individual-market plans offered on an ACA Exchange
    // (on-Exchange purchase OR off-Exchange purchase of an individual plan available on an Exchange; excludes employer/group/SHOP and non-Exchange plans).
    const isGroup = Boolean(ctx.isGroupPlan) || /EMPLOYER|GROUP|SHOP/.test(up) || /EMPLOYER|GROUP|SHOP/.test(marketUp);
    const explicitNonExchange = /NON_EXCHANGE|NOT_ON_EXCHANGE|PRIVATE_ONLY/.test(up) ||
      /NON_EXCHANGE|NOT_ON_EXCHANGE|PRIVATE_ONLY/.test(marketUp) ||
      ctx.exchangeAvailableIndividualPlan === false ||
      (ctx.purchasedOnExchange === false && ctx.exchangeAvailableIndividualPlan !== true) ||
      (marketUp === 'OFF_EXCHANGE' && ctx.exchangeAvailableIndividualPlan !== true);
    if (yr < 2026 || isGroup || explicitNonExchange) {
      return 'NOT_QUALIFIED';
    }
  }
  const isFamily = /FAMILY/.test(up) || String(tierHint || '').trim().toUpperCase() === 'FAMILY';
  // Optional statutory deductible / OOP max verification when caller supplies plan numbers (skip check for 2026 OBBBA Bronze/Catastrophic)
  if (!hasBronzeOrCat) {
    const minDed = caps && caps.hdhpMinDeductible ? (isFamily ? caps.hdhpMinDeductible.family : caps.hdhpMinDeductible.self) : (isFamily ? 3400 : 1700);
    const maxOop = caps && caps.hdhpMaxOop ? (isFamily ? caps.hdhpMaxOop.family : caps.hdhpMaxOop.self) : (isFamily ? 17000 : 8500);
    if (planDeductibleUsd !== undefined && planDeductibleUsd !== null && String(planDeductibleUsd).trim() !== '' && (parseFloat(planDeductibleUsd) || 0) < minDed) {
      return 'NOT_QUALIFIED';
    }
    if (planMaxOopUsd !== undefined && planMaxOopUsd !== null && String(planMaxOopUsd).trim() !== '' && (parseFloat(planMaxOopUsd) || 0) > maxOop) {
      return 'NOT_QUALIFIED';
    }
  }
  if (hasBronzeOrCat) {
    return isFamily ? 'BRONZE_OR_CATASTROPHIC_FAMILY' : 'BRONZE_OR_CATASTROPHIC_SELF';
  }
  return isFamily ? 'QUALIFIED_FAMILY' : 'QUALIFIED_SELF';
}

/**
 * Evaluates active contribution eligibility vs REBALANCE_ONLY status across:
 * - HSA (IRC § 223 fail-closed UNKNOWN -> NEEDS_INPUT, HMO/PPO HDHP + 2026 Bronze/Catastrophic qualification, monthly proration & 13m test warning, shared spousal family limit + per-spouse age-55+ catch-up, employer + payroll YTD)
 * - Traditional & Roth IRAs (IRC § 219(b)(1) strict earned-income / § 401(c)(2) SE comp, § 219(g)(5) active-participant check ignoring dormant 401k, § 408A Open-Roth guidance, § 408(d)(2) pro-rata & NEEDS_INPUT unknown balance)
 * - Solo 401(k) Employer Profit-Sharing alongside W-2 when SE > 0 (R39-18)
 */
function evaluateAccountContributionEligibility(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, resolvedTp, pack } = _resolvePackForPlanner(p, hh);
  const taxYear = parseInt(yrInfo.activeTaxYear, 10) || 2026;
  const status = String(p.filingStatus || hh.filingStatus || 'mfj').toLowerCase();
  const magi = p.projectedMagi !== undefined ? Math.max(0, parseFloat(p.projectedMagi) || 0) : (parseFloat(hh.projectedMagi) || 0);
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0 ? p.accounts : (CONFIG.DEFAULT_ACCOUNTS || []);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const caps = pack.retirementCaps || {};
  const cliffs = pack.cliffs || {};

  const rawInvestors = Array.isArray(p.investorsOverride) && p.investorsOverride.length > 0
    ? p.investorsOverride
    : (Array.isArray(hh.investors) && hh.investors.length > 0
      ? hh.investors
      : [{ id: 'PRIMARY', name: 'Primary', ageAtYearEnd: 45, employmentStatus: p.employmentRegime || hh.employmentRegime || '' }]);

  // 1. HSA Eligibility (IRC § 223 — R39-09, R39-10, R39-15, R39-16, R312-09)
  const rawCovInput = String(
    p.hsaCoverageType !== undefined
      ? p.hsaCoverageType
      : (getPolicyParam(policyParams, 'HSA_COVERAGE_TYPE', '') || hh.hsaCoverageType || 'UNKNOWN')
  ).trim().toUpperCase();
  const hsaPlanContext = {
    taxYear,
    planSource: p.hsaPlanMarket !== undefined ? p.hsaPlanMarket : (p.planSource !== undefined ? p.planSource : getPolicyParam(policyParams, 'HSA_PLAN_MARKET', '')),
    isGroupPlan: p.hsaIsGroupPlan !== undefined ? Boolean(p.hsaIsGroupPlan) : Boolean(p.isGroupPlan),
    purchasedOnExchange: p.purchasedOnExchange !== undefined ? p.purchasedOnExchange : (p.hsaPurchasedOnExchange !== undefined ? p.hsaPurchasedOnExchange : undefined),
    exchangeAvailableIndividualPlan: p.exchangeAvailableIndividualPlan !== undefined
      ? p.exchangeAvailableIndividualPlan
      : (p.hsaPlanExchangeAvailable !== undefined ? p.hsaPlanExchangeAvailable : undefined)
  };
  const normalizedHsaCov = _classifyHsaPlanQualification(rawCovInput, p.hsaTier, p.planDeductibleUsd, p.planMaxOopUsd, caps, hsaPlanContext);

  const hsaAccounts = accounts.filter(a => a && (a.role === 'QUAL_HSA' || /HSA/i.test(String(a.accountId || '')) || /\bHSA\b/i.test(String(a.accountName || ''))));
  const anyActiveHsaAcct = hsaAccounts.some(a => a.acceptsContributions !== false && String(a.contributionMode || '').toUpperCase() !== 'REBALANCE_ONLY');
  const hsaMarkedRebalanceOnly = hsaAccounts.length > 0 && !anyActiveHsaAcct;

  const hsaMonthsCovered = p.hsaMonthsCovered !== undefined ? Math.max(0, Math.min(12, parseInt(p.hsaMonthsCovered, 10) || 0)) : 12;
  const hsaLastMonthRule = Boolean(p.hsaLastMonthRule);
  const hsaProrateFactor = hsaLastMonthRule ? 1.0 : (hsaMonthsCovered / 12);
  const testingPeriodWarning = ((hsaMonthsCovered > 0 && hsaMonthsCovered < 12) || Boolean(p.hsaMidYearStart))
    ? 'IRC § 223(b)(8) 13-month testing period: if using the December last-month rule to contribute the full annual cap after a mid-year start, HDHP coverage must remain active through Dec 31 of next year (otherwise 10% penalty + income inclusion).'
    : '';

  const isFamilyPlan = normalizedHsaCov === 'QUALIFIED_FAMILY' || normalizedHsaCov === 'BRONZE_OR_CATASTROPHIC_FAMILY';
  const rawBaseHsaCap = normalizedHsaCov === 'UNKNOWN' || normalizedHsaCov === 'NOT_QUALIFIED'
    ? 0
    : (isFamilyPlan ? (caps.hsaFamily || 8750) : (caps.hsaSelf || 4400));
  const hsaBaseCapProrated = fromCents(toCents(rawBaseHsaCap * hsaProrateFactor));

  const anyMedicareGlobal = Boolean(p.enrolledInMedicare !== undefined ? p.enrolledInMedicare : hh.enrolledInMedicare);
  const hasDisqualifyingFsa = Boolean(p.hasDisqualifyingFsa !== undefined ? p.hasDisqualifyingFsa : hh.hasDisqualifyingFsa);

  // Per-investor HSA & Age-55+ Catch-Up Ownership Attribution (R39-15)
  const hsaByInvestor = rawInvestors.map((inv, idx) => {
    const label = inv.label || inv.name || inv.id || `Investor ${idx + 1}`;
    const invOwnHsa = hsaAccounts.filter(a => _matchAccountToInvestor(a, inv, rawInvestors));
    const activeOwnHsa = invOwnHsa.find(a => a.acceptsContributions !== false && String(a.contributionMode || '').toUpperCase() !== 'REBALANCE_ONLY');
    const invHsaAge = Math.max(
      parseInt(inv.ageAtYearEnd || inv.age, 10) || 0,
      invOwnHsa.length > 0 ? Math.max(...invOwnHsa.map(a => parseInt(a.ownerAge, 10) || 0)) : 0
    ) || (idx === 0 && hsaAccounts.length > 0 ? (parseInt(hsaAccounts[0].ownerAge, 10) || 44) : 44);
    const invMedicare = Boolean(inv.enrolledInMedicare !== undefined ? inv.enrolledInMedicare : (anyMedicareGlobal || invHsaAge >= 65));
    const invCov = inv.hsaCoverage !== undefined
      ? _classifyHsaPlanQualification(inv.hsaCoverage, inv.hsaTier, inv.planDeductibleUsd, inv.planMaxOopUsd, caps, hsaPlanContext)
      : normalizedHsaCov;
    const invHasHdhp = invCov !== 'UNKNOWN' && invCov !== 'NOT_QUALIFIED' && !invMedicare && !hasDisqualifyingFsa;
    const invCatchUp55Eligible = invHasHdhp && invHsaAge >= 55;
    const rawCatchUp = invCatchUp55Eligible ? fromCents(toCents((caps.hsaCatchUp55 || 1000) * hsaProrateFactor)) : 0;
    const catchUpAllowedInOwnHsa = rawCatchUp > 0 && Boolean(activeOwnHsa);
    const catchUpAccountId = activeOwnHsa ? activeOwnHsa.accountId : null;
    const catchUpNote = rawCatchUp > 0 && !activeOwnHsa
      ? `Age ${invHsaAge} qualifies for $${Math.round(rawCatchUp).toLocaleString()} § 223(b)(3) catch-up ONLY inside ${label}'s own HSA (open an HSA in ${label}'s name — cannot contribute to spouse's HSA).`
      : (catchUpAllowedInOwnHsa ? `Includes $${Math.round(rawCatchUp).toLocaleString()} age-55+ catch-up in ${catchUpAccountId}.` : '');
    return {
      investorId: inv.id || label,
      label,
      age: invHsaAge,
      coverageType: invCov,
      enrolledInMedicare: invMedicare,
      ownHsaAccountId: catchUpAccountId,
      catchUp55Eligible: invCatchUp55Eligible,
      catchUp55Usd: catchUpAllowedInOwnHsa ? rawCatchUp : 0,
      missedCatchUpNeedsOwnHsaUsd: (rawCatchUp > 0 && !activeOwnHsa) ? rawCatchUp : 0,
      note: catchUpNote
    };
  });

  // Also preserve catch-up if single HSA account explicitly specifies ownerAge >= 55 even if investor array ages are younger (e.g. T140 age56Accounts)
  let totalEligibleCatchUpUsd = fromCents(hsaByInvestor.reduce((s, r) => s + toCents(r.catchUp55Usd), 0));
  const hsaAcctMaxAge = hsaAccounts.length > 0 ? Math.max(...hsaAccounts.map(a => parseInt(a.ownerAge, 10) || 0)) : (parseInt(p.hsaOwnerAge || p.ownerAge, 10) || 44);
  if (totalEligibleCatchUpUsd === 0 && hsaBaseCapProrated > 0 && hsaAcctMaxAge >= 55 && anyActiveHsaAcct && !anyMedicareGlobal && !hasDisqualifyingFsa) {
    totalEligibleCatchUpUsd = fromCents(toCents((caps.hsaCatchUp55 || 1000) * hsaProrateFactor));
  }
  const enrolledInMedicare = Boolean(p.enrolledInMedicare !== undefined ? p.enrolledInMedicare : (hh.enrolledInMedicare || (hsaAccounts.length > 0 && hsaAccounts.every(a => (parseInt(a.ownerAge, 10) || 44) >= 65))));
  const ytdHsaContribUsd = p.ytdHsaContribIncludingEmployer !== undefined
    ? Math.max(0, parseFloat(p.ytdHsaContribIncludingEmployer) || 0)
    : Math.max(0, (parseFloat(p.ytdHsaContrib) || 0) + (parseFloat(p.employerHsaContribUsd) || 0));

  let hsaEligible = true;
  let hsaStatusCode = isFamilyPlan ? 'ELIGIBLE_QUALIFIED_FAMILY' : 'ELIGIBLE_QUALIFIED_SELF';
  let hsaMaxAnnualUsd = fromCents(toCents(hsaBaseCapProrated + totalEligibleCatchUpUsd));
  let hsaPlainReason = `Eligible for ${isFamilyPlan ? 'Family' : 'Self-Only'}${normalizedHsaCov.includes('BRONZE') ? ' Marketplace Bronze/Catastrophic' : ' HSA-Qualified HDHP'} up to $${hsaMaxAnnualUsd.toLocaleString()}/yr (including employer & payroll cafeteria-plan contributions).`;

  if (enrolledInMedicare) {
    hsaEligible = false;
    hsaStatusCode = 'MEDICARE_DISQUALIFIED_IRC_223B7';
    hsaMaxAnnualUsd = 0;
    hsaPlainReason = 'Enrolled in Medicare (IRC § 223(b)(7) — beware 6-month Part A retroactive lookback); $0 new HSA allowed, keep existing HSA in Rebalance-Only mode.';
  } else if (hasDisqualifyingFsa) {
    hsaEligible = false;
    hsaStatusCode = 'FSA_DISQUALIFIED_IRC_223C1';
    hsaMaxAnnualUsd = 0;
    hsaPlainReason = 'Covered by a non-limited-purpose Healthcare FSA (IRC § 223(c)(1)); $0 new HSA allowed.';
  } else if (normalizedHsaCov === 'UNKNOWN') {
    hsaEligible = false;
    hsaStatusCode = 'NEEDS_INPUT';
    hsaMaxAnnualUsd = 0;
    hsaPlainReason = typeof scrubNeedsInputSummaryDollars === 'function'
      ? scrubNeedsInputSummaryDollars('HSA eligibility needs your health plan qualification (HSA-qualified Self/Family HDHP, 2026 Bronze/Catastrophic Marketplace plan, or Not Qualified) — no HSA contribution routed until answered.')
      : 'HSA eligibility needs your health plan qualification — no HSA contribution routed until answered.';
  } else if (normalizedHsaCov === 'NOT_QUALIFIED') {
    hsaEligible = false;
    hsaStatusCode = 'NO_HDHP_PLAN_INELIGIBLE';
    hsaMaxAnnualUsd = 0;
    hsaPlainReason = /BRONZE|CATASTROPHIC/.test(rawCovInput)
      ? `Bronze/Catastrophic plan not eligible here (OBBBA IRC § 223(c)(2) & IRS Notice 2026-5 require taxYear >= 2026 and an individual-market plan available on an ACA Exchange — on-Exchange purchase or same individual plan off-Exchange; employer/group/SHOP & non-Exchange plans do not qualify unless meeting statutory HDHP limits).`
      : 'Current health plan is not an HSA-eligible HDHP; contributing triggers a 6%/yr IRC § 4973 penalty. Existing HSA stays active for tax-free rebalancing.';
  } else if (hsaMarkedRebalanceOnly) {
    hsaEligible = false;
    hsaStatusCode = 'DORMANT_REBALANCE_ONLY';
    hsaMaxAnnualUsd = 0;
    hsaPlainReason = 'HSA account marked Rebalance-Only (acceptsContributions = FALSE); existing balance stays active for tax-free growth.';
  } else if (hsaMonthsCovered < 12) {
    hsaPlainReason += ` Prorated for ${hsaMonthsCovered}/12 months.`;
  }
  if (hsaEligible && hsaByInvestor.some(r => r.note)) {
    hsaPlainReason += ' ' + hsaByInvestor.filter(r => r.note).map(r => r.note).join(' ');
  }
  if (hsaEligible && testingPeriodWarning) {
    hsaPlainReason += ' ' + testingPeriodWarning;
  }

  const hsaRemainingRoomUsd = hsaEligible ? Math.max(0, fromCents(toCents(hsaMaxAnnualUsd - ytdHsaContribUsd))) : 0;

  // 2. Per-Investor IRA & Workplace 401(k) Eligibility (R39-11..R39-14, R39-19 — zero MAGI fallback!)
  const regimeUp = String(p.employmentRegime || hh.employmentRegime || 'SELF_EMPLOYED').toUpperCase();
  const workplaceEnumRe = /^(W2|W2_FULL_TIME|W2_EMPLOYED|HYBRID|HYBRID_MIDYEAR|HYBRID_W2_AND_CONSULTING)$/;
  const seNetFromParams = p.seNetEarningsUsd !== undefined
    ? Math.max(0, parseFloat(p.seNetEarningsUsd) || 0)
    : (p.projectedConsultingNetQbi !== undefined ? Math.max(0, parseFloat(p.projectedConsultingNetQbi) || 0) : null);
  const w2FromParams = p.w2Wages !== undefined ? Math.max(0, parseFloat(p.w2Wages) || 0) : null;

  const computeSeCompensation401c2 = (seNetUsd, w2OtherUsd, ownPlanUsd) => {
    if (!(seNetUsd > 0)) return 0;
    const net9235 = 0.9235 * seNetUsd;
    const oasdiBase = caps.oasdiWageBase || 184500;
    const oasdi = 0.124 * Math.min(net9235, Math.max(0, oasdiBase - (w2OtherUsd || 0)));
    const halfSe = 0.5 * (oasdi + 0.029 * net9235);
    return Math.max(0, fromCents(toCents(seNetUsd - halfSe - (ownPlanUsd || 0))));
  };

  const resolveStreamEarned = () => {
    const expHh = p.earnedIncomeUsd !== undefined ? parseFloat(p.earnedIncomeUsd) : (hh.earnedIncomeUsd !== undefined ? parseFloat(hh.earnedIncomeUsd) : null);
    if (expHh !== null && isFinite(expHh)) return Math.max(0, expHh);
    if (regimeUp === 'RETIRED' || regimeUp === 'NO_EARNED_INCOME') return 0;
    const anyInvEarned = rawInvestors.some(iv => iv.earnedIncomeUsd !== undefined || iv.w2WagesUsd !== undefined || iv.seNetEarningsUsd !== undefined);
    if (anyInvEarned) {
      return rawInvestors.reduce((sum, iv) => {
        if (iv.earnedIncomeUsd !== undefined) return sum + Math.max(0, parseFloat(iv.earnedIncomeUsd) || 0);
        const w2Inv = Math.max(0, parseFloat(iv.w2WagesUsd) || 0);
        const seInv = parseFloat(iv.seNetEarningsUsd) || 0;
        return sum + w2Inv + computeSeCompensation401c2(seInv, w2Inv, parseFloat(iv.ownPlanContribUsd) || 0);
      }, 0);
    }
    if (w2FromParams !== null || seNetFromParams !== null) {
      const w2v = w2FromParams || 0;
      const sev = seNetFromParams || 0;
      return w2v + computeSeCompensation401c2(sev, w2v, parseFloat(p.ownPlanContribUsd) || 0);
    }
    return null; // Unknown earned income -> fail closed NEEDS_INPUT (never fall back to MAGI!)
  };

  const householdEarnedIncomeRaw = resolveStreamEarned();
  const householdEarnedKnown = householdEarnedIncomeRaw !== null;
  const householdEarnedIncomeUsd = householdEarnedKnown ? householdEarnedIncomeRaw : 0;

  const backdoorEval = evaluateBackdoorRothAndProRataGuard({
    taxYear,
    filingStatus: status,
    projectedMagi: magi,
    householdCfg: hh,
    accounts,
    holdings,
    taxPack: pack,
    investorsOverride: p.investorsOverride
  });

  const rothPhaseouts = cliffs.rothIraPhaseout || { mfj: [242000, 252000], single: [153000, 168000], hoh: [153000, 168000], mfs: [0, 10000] };
  const tradCoveredPhaseouts = cliffs.tradIraDeductiblePhaseoutCovered || { mfj: [129000, 149000], single: [81000, 91000], hoh: [81000, 91000], mfs: [0, 10000] };
  const tradSpouseOnlyPhaseout = cliffs.tradIraDeductiblePhaseoutSpouseOnly || { mfj: [242000, 252000] };

  // Check active workplace retirement plan participation (§ 219(g)(5)) — ignore dormant/REBALANCE_ONLY 401(k)s unless current-year txns exist
  const hasCurrentYearPlanContrib = (acctId) => txns.some(t =>
    t && t.accountId === acctId &&
    String(t.tradeDate || '').slice(0, 4) === String(taxYear) &&
    /CONTRIB|BUY|MATCH|DEFERRAL|PROFIT/i.test(String(t.type || t.txnType || ''))
  );
  const isActiveWorkplaceAcct = (a, inv) => {
    if (!a) return false;
    const txt = `${a.accountId || ''} ${a.role || ''} ${a.accountName || ''}`.toUpperCase();
    if (!txt.includes('401K') && !txt.includes('403B')) return false;
    if (hasCurrentYearPlanContrib(a.accountId)) return true;
    if (a.acceptsContributions === false || String(a.contributionMode || '').toUpperCase() === 'REBALANCE_ONLY') return false;
    const isSolo = /T401K|R401K|SOLO/.test(txt);
    if (isSolo) {
      // Existing Solo 401(k) makes owner active participant only if contributions occurred or active SE employer/employee flow is specified
      const hasFlow = Boolean((inv && (inv.activeParticipantThisYear === 'YES' || (parseFloat(inv.employeeDeferralsUsedUsd) || 0) > 0 || (parseFloat(inv.employerProfitSharingUsedUsd) || 0) > 0)) || (parseFloat(p.ytdSoloEmployeeDeferral) || 0) > 0 || (parseFloat(p.ytdSoloEmployerProfitSharing) || 0) > 0 || seNetFromParams > 0);
      return hasFlow;
    }
    return true;
  };

  let remEarnedIncomePool = householdEarnedIncomeUsd;

  const iraInvestors = rawInvestors.map((inv, idx) => {
    const label = inv.label || inv.name || inv.id || `Investor ${idx + 1}`;
    const age = parseInt(inv.ageAtYearEnd || inv.age, 10) || 44;
    const statutoryIraCap = (caps.iraLimit || 7500) + (age >= 50 ? (caps.iraCatchUp50 || 1100) : 0);

    let invEarnedKnown = householdEarnedKnown || inv.earnedIncomeUsd !== undefined || inv.w2WagesUsd !== undefined || inv.seNetEarningsUsd !== undefined;
    let invDirectEarned = null;
    if (inv.earnedIncomeUsd !== undefined) invDirectEarned = Math.max(0, parseFloat(inv.earnedIncomeUsd) || 0);
    else if (inv.w2WagesUsd !== undefined || inv.seNetEarningsUsd !== undefined) {
      const w2i = Math.max(0, parseFloat(inv.w2WagesUsd) || 0);
      const sei = parseFloat(inv.seNetEarningsUsd) || 0;
      invDirectEarned = w2i + computeSeCompensation401c2(sei, w2i, parseFloat(inv.ownPlanContribUsd) || 0);
    }
    const usableEarned = invDirectEarned !== null ? invDirectEarned : remEarnedIncomePool;
    const earnedLimitedCap = invEarnedKnown ? Math.min(statutoryIraCap, Math.max(0, usableEarned)) : 0;
    if (invDirectEarned === null && householdEarnedKnown) {
      remEarnedIncomePool = Math.max(0, remEarnedIncomePool - earnedLimitedCap);
    }

    const ownerIras = accounts.filter(a => {
      if (!a || _isInheritedIraAccount(a)) return false;
      const b = normalizeTaxBucket(a.taxBucket);
      if (b !== 'Tax-Deferred' && b !== 'Tax-Free') return false;
      const txt = `${a.accountId || ''} ${a.role || ''} ${a.accountName || ''}`.toUpperCase();
      if (txt.includes('401K') || txt.includes('403B') || txt.includes('HSA')) return false;
      return _matchAccountToInvestor(a, inv, rawInvestors);
    });

    const ownerActive401kAccts = accounts.filter(a => {
      if (!a) return false;
      const txt = `${a.accountId || ''} ${a.role || ''} ${a.accountName || ''}`.toUpperCase();
      if (!txt.includes('401K') && !txt.includes('403B')) return false;
      return _matchAccountToInvestor(a, inv, rawInvestors) && isActiveWorkplaceAcct(a, inv);
    });

    const rawActiveFlag = String(inv.activeParticipantThisYear !== undefined ? inv.activeParticipantThisYear : (p.activeParticipantThisYear !== undefined ? p.activeParticipantThisYear : '')).trim().toUpperCase();
    const invEmpRegime = String(inv.employmentStatus || p.employmentRegime || hh.employmentRegime || '').trim().toUpperCase();
    const activeParticipantUnknown = rawActiveFlag === 'UNKNOWN';

    const coveredByWorkplacePlan = rawActiveFlag === 'YES'
      ? true
      : (rawActiveFlag === 'NO'
        ? false
        : (inv.coveredByWorkplacePlan !== undefined
          ? Boolean(inv.coveredByWorkplacePlan)
          : (p.coveredByWorkplacePlan !== undefined
            ? Boolean(p.coveredByWorkplacePlan)
            : (ownerActive401kAccts.length > 0 || workplaceEnumRe.test(invEmpRegime)))));

    const anyActiveHousehold401k = accounts.some(a => isActiveWorkplaceAcct(a, null));
    const spouseCoveredByWorkplacePlan = inv.spouseCoveredByWorkplacePlan !== undefined
      ? Boolean(inv.spouseCoveredByWorkplacePlan)
      : (p.spouseCoveredByWorkplacePlan !== undefined
        ? Boolean(p.spouseCoveredByWorkplacePlan)
        : (status === 'mfj' && anyActiveHousehold401k && !coveredByWorkplacePlan));

    const rPo = rothPhaseouts[status] || rothPhaseouts.mfj;
    const directRothIraLimitUsd = _computeIrsPhaseOutLimit(earnedLimitedCap, magi, rPo);

    let deductibleTradIraLimitUsd = earnedLimitedCap;
    if (coveredByWorkplacePlan) {
      deductibleTradIraLimitUsd = _computeIrsPhaseOutLimit(earnedLimitedCap, magi, tradCoveredPhaseouts[status] || tradCoveredPhaseouts.mfj);
    } else if (status === 'mfj' && spouseCoveredByWorkplacePlan) {
      deductibleTradIraLimitUsd = _computeIrsPhaseOutLimit(earnedLimitedCap, magi, tradSpouseOnlyPhaseout.mfj || [242000, 252000]);
    }

    const activeTradIras = ownerIras.filter(a => normalizeTaxBucket(a.taxBucket) === 'Tax-Deferred' && a.acceptsContributions !== false && String(a.contributionMode || '').toUpperCase() !== 'REBALANCE_ONLY');
    const ownerRothIras = ownerIras.filter(a => normalizeTaxBucket(a.taxBucket) === 'Tax-Free');
    const activeRothIras = ownerRothIras.filter(a => a.acceptsContributions !== false && String(a.contributionMode || '').toUpperCase() !== 'REBALANCE_ONLY');
    const allOwnerIrasDormant = ownerIras.length > 0 && activeTradIras.length === 0 && activeRothIras.length === 0;

    const bdMatch = (backdoorEval.investors || []).find(b => b.label === label) || { status: 'OK', proRataTrap: false, preTaxIraUsd: 0, taxablePct: 0, canRollIntoSolo401k: false, solo401kRollInTarget: null };
    const prefCustodian = (ownerIras[0] && ownerIras[0].custodian) || (accounts.find(a => a && a.custodian && a.role !== 'EMERG_BANK') || {}).custodian || 'Fidelity';

    let recommendedAction = 'CONTRIBUTE_DIRECT_ROTH';
    let recommendedNewIraContribUsd = directRothIraLimitUsd;
    let plainExplanation = '';

    if (allOwnerIrasDormant) {
      recommendedAction = 'USER_MARKED_REBALANCE_ONLY';
      recommendedNewIraContribUsd = 0;
      plainExplanation = 'Existing IRA accounts are set to Rebalance-Only ($0 new deposits; tax-free rebalancing active).';
    } else if (!invEarnedKnown) {
      recommendedAction = 'NEEDS_INPUT';
      recommendedNewIraContribUsd = 0;
      plainExplanation = typeof scrubNeedsInputSummaryDollars === 'function'
        ? scrubNeedsInputSummaryDollars('IRA eligibility needs earned income (W-2 wages or net self-employment earnings) — passive MAGI does not qualify under IRC § 219(b)(1).')
        : 'IRA eligibility needs earned income (W-2 wages or net self-employment earnings).';
    } else if (earnedLimitedCap === 0) {
      recommendedAction = 'BLOCKED_NO_EARNED_INCOME';
      recommendedNewIraContribUsd = 0;
      plainExplanation = 'No earned income (IRC § 219(b)(1)) — $0 new Traditional or Roth IRA contributions permitted; existing IRAs stay Rebalance-Only.';
    } else if (activeParticipantUnknown && directRothIraLimitUsd === 0 && magi > ((tradCoveredPhaseouts[status] || tradCoveredPhaseouts.mfj)[0] || 81000)) {
      recommendedAction = 'NEEDS_INPUT';
      recommendedNewIraContribUsd = 0;
      plainExplanation = typeof scrubNeedsInputSummaryDollars === 'function'
        ? scrubNeedsInputSummaryDollars('IRA deductibility needs activeParticipantThisYear (whether you or your spouse participated in a workplace 401(k)/403(b) this year per IRC § 219(g)(5)).')
        : 'IRA deductibility needs activeParticipantThisYear before recommending a Traditional IRA contribution.';
    } else if (directRothIraLimitUsd > 0 && activeRothIras.length !== 0) {
      recommendedAction = 'CONTRIBUTE_DIRECT_ROTH';
      recommendedNewIraContribUsd = directRothIraLimitUsd;
      plainExplanation = coveredByWorkplacePlan && deductibleTradIraLimitUsd === 0
        ? `Covered by workplace 401(k) above § 219(g) Trad IRA deduction limit, but within § 408A Roth limit ($${directRothIraLimitUsd.toLocaleString()} Direct Roth).`
        : `Eligible for up to $${directRothIraLimitUsd.toLocaleString()} Direct Roth IRA.`;
    } else if (directRothIraLimitUsd > 0 && ownerRothIras.length === 0) {
      recommendedAction = 'OPEN_ROTH_IRA_AND_CONTRIBUTE';
      recommendedNewIraContribUsd = directRothIraLimitUsd;
      plainExplanation = `Direct Roth IRA eligible up to $${directRothIraLimitUsd.toLocaleString()} — Open a Roth IRA at ${prefCustodian} and contribute up to $${directRothIraLimitUsd.toLocaleString()}.`;
    } else if (deductibleTradIraLimitUsd > 0 && (activeTradIras.length !== 0 || !coveredByWorkplacePlan)) {
      recommendedAction = 'CONTRIBUTE_DEDUCTIBLE_TRAD_IRA';
      recommendedNewIraContribUsd = deductibleTradIraLimitUsd;
      plainExplanation = `Direct Roth phased out at MAGI $${Math.round(magi).toLocaleString()}; eligible for $${deductibleTradIraLimitUsd.toLocaleString()} deductible Traditional IRA${activeTradIras.length === 0 ? ' (open a Traditional IRA at ' + prefCustodian + ')' : ''}.`;
    } else if (bdMatch.status === 'NEEDS_INPUT') {
      recommendedAction = 'NEEDS_INPUT';
      recommendedNewIraContribUsd = 0;
      plainExplanation = typeof scrubNeedsInputSummaryDollars === 'function'
        ? scrubNeedsInputSummaryDollars(bdMatch.actionMessage)
        : bdMatch.actionMessage;
    } else if (!bdMatch.proRataTrap && earnedLimitedCap > 0) {
      recommendedAction = 'BACKDOOR_ROTH_CLEAN';
      recommendedNewIraContribUsd = earnedLimitedCap;
      plainExplanation = `Workplace plan phases out deductible Trad IRA and MAGI phases out Direct Roth, but $0 pre-tax IRA balance clears a clean $${earnedLimitedCap.toLocaleString()} Backdoor Roth.`;
    } else {
      recommendedAction = 'SKIP_IRA_CONTRIB_REBALANCE_ONLY';
      recommendedNewIraContribUsd = 0;
      plainExplanation = `Covered by workplace 401(k) above IRS § 219(g) & § 408A phaseouts AND holds $${Math.round(bdMatch.preTaxIraUsd).toLocaleString()} pre-tax Rollover/Trad IRA (${bdMatch.taxablePct}% pro-rata trap)${bdMatch.canRollIntoSolo401k ? ` unless rolled into ${bdMatch.solo401kRollInTarget} before Dec 31` : ''} — keep IRA Rebalance-Only ($0 new contribution) and direct savings to 401(k) / Taxable.`;
    }

    return {
      label,
      age,
      earnedIncomeKnown: invEarnedKnown,
      earnedIncomeUsd: invDirectEarned !== null ? invDirectEarned : (invEarnedKnown ? usableEarned : null),
      coveredByWorkplacePlan,
      spouseCoveredByWorkplacePlan,
      statutoryIraCapUsd: statutoryIraCap,
      earnedLimitedCapUsd: earnedLimitedCap,
      deductibleTradIraLimitUsd,
      directRothIraLimitUsd,
      proRataTrap: Boolean(bdMatch.proRataTrap),
      preTaxIraBalanceUsd: bdMatch.preTaxIraUsd || 0,
      recommendedAction,
      recommendedNewIraContribUsd,
      rebalanceEligible: ownerIras.length > 0,
      plainExplanation
    };
  });

  const recommendedHouseholdIraContribUsd = iraInvestors.reduce((s, inv) => s + (inv.recommendedNewIraContribUsd || 0), 0);
  const seEarningsHousehold = seNetFromParams || 0;

  // 3. Per-account Active vs Rebalance-Only vs EMPLOYER_PROFIT_SHARING_ONLY (R39-18) summary
  const accountStatuses = accounts.map(a => {
    const id = String(a.accountId || '');
    const nm = String(a.accountName || id);
    const b = normalizeTaxBucket(a.taxBucket || 'Taxable');
    const explicitlyDormant = a.acceptsContributions === false || String(a.contributionMode || '').toUpperCase() === 'REBALANCE_ONLY';
    let canContribute = !explicitlyDormant;
    let code = explicitlyDormant ? 'REBALANCE_ONLY' : 'ACTIVE_ELIGIBLE';
    let note = explicitlyDormant ? 'Marked Existing / Rebalance-Only' : 'Ready for new savings + rebalancing';

    if (a.role === 'QUAL_HSA' || /HSA/i.test(id) || /\bHSA\b/i.test(nm)) {
      canContribute = hsaEligible && !explicitlyDormant;
      code = hsaEligible && !explicitlyDormant ? 'ACTIVE_HSA' : hsaStatusCode;
      note = hsaPlainReason;
    } else if (/T401K|R401K|SOLO/i.test(`${id} ${a.role || ''}`) && regimeUp === 'W2_FULL_TIME') {
      if (seEarningsHousehold > 0 && !explicitlyDormant) {
        canContribute = true;
        code = 'EMPLOYER_PROFIT_SHARING_ONLY';
        note = 'W-2 employment active with continuing consulting/SE net earnings: § 402(g) employee deferrals share W-2 cap, while separate § 415(c) Solo employer profit-sharing (20% net SE) remains eligible.';
      } else {
        canContribute = false;
        code = 'DORMANT_REBALANCE_ONLY';
        note = 'W-2 employment active with $0 self-employment earnings — Solo 401(k) stays Rebalance-Only (new deferrals go to employer 401(k)).';
      }
    } else if (b === 'Tax-Deferred' || b === 'Tax-Free') {
      const invMatch = iraInvestors.find((iv, idx) => _matchAccountToInvestor(a, rawInvestors[idx], rawInvestors)) || iraInvestors[0];
      if (!/401K|403B/i.test(`${id} ${a.role || ''} ${nm}`) && invMatch && invMatch.recommendedNewIraContribUsd === 0) {
        canContribute = false;
        code = invMatch.recommendedAction;
        note = invMatch.plainExplanation;
      }
    }

    return {
      accountId: id,
      accountName: nm,
      taxBucket: b,
      acceptsContributions: canContribute,
      rebalanceEligible: true,
      newContributionStatus: code,
      plainReason: note
    };
  });

  const hsaSummaryPart = hsaStatusCode === 'NEEDS_INPUT'
    ? 'HSA=NEEDS_INPUT'
    : (hsaEligible ? '$' + hsaRemainingRoomUsd.toLocaleString() : '$0 (' + hsaStatusCode + ')');
  const anyIraNeedsInput = iraInvestors.some(i => i.recommendedAction === 'NEEDS_INPUT');
  const iraSummaryPart = anyIraNeedsInput && recommendedHouseholdIraContribUsd === 0
    ? 'NEEDS_INPUT'
    : '$' + recommendedHouseholdIraContribUsd.toLocaleString();
  const summary = `Eligibility (${taxYear}): HSA=${hsaSummaryPart} | IRA Recommended=${iraSummaryPart} (${iraInvestors.map(i => i.label + ':' + i.recommendedAction).join(', ')})`;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary) : { clean: true };

  return {
    status: (hsaStatusCode === 'NEEDS_INPUT' || anyIraNeedsInput) ? 'NEEDS_INPUT' : 'OK',
    taxYear,
    filingStatus: status,
    projectedMagiUsd: magi,
    householdEarnedIncomeUsd,
    hsa: {
      coverageType: normalizedHsaCov,
      eligible: hsaEligible,
      statusCode: hsaStatusCode,
      monthsCovered: hsaMonthsCovered,
      lastMonthRule: hsaLastMonthRule,
      testingPeriodWarning,
      hsaByInvestor,
      maxAnnualHsaUsd: hsaMaxAnnualUsd,
      ytdContributedUsd: ytdHsaContribUsd,
      remainingHsaRoomUsd: hsaRemainingRoomUsd,
      rebalanceEligible: hsaAccounts.length > 0,
      plainReason: hsaPlainReason
    },
    iraInvestors,
    recommendedHouseholdIraContribUsd,
    accountStatuses,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

/**
 * Renders Zero-PII HTML Modal explaining active vs Rebalance-Only account contribution eligibility.
 */
function renderContributionEligibilityHtml(params) {
  const elig = evaluateAccountContributionEligibility(params || {});
  const acctRows = (elig.accountStatuses || []).map(a => {
    const safeName = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(a.accountName) : a.accountName;
    const badge = a.acceptsContributions
      ? '<span style="background:#dcfce7; color:#166534; padding:2px 7px; border-radius:10px; font-size:11px; font-weight:bold;">ACTIVE</span>'
      : '<span style="background:#fef3c7; color:#92400e; padding:2px 7px; border-radius:10px; font-size:11px; font-weight:bold;">REBALANCE-ONLY ($0 NEW)</span>';
    return `<tr>
      <td style="padding:6px 8px; border:1px solid #d1d5db;"><strong>${_escPlannerHtml(safeName)}</strong><br/><span style="font-size:11px; color:#4b5563;">${_escPlannerHtml(a.taxBucket)}</span></td>
      <td style="padding:6px 8px; border:1px solid #d1d5db;">${badge}</td>
      <td style="padding:6px 8px; border:1px solid #d1d5db; font-size:12px;">${_escPlannerHtml(a.plainReason)}</td>
    </tr>`;
  }).join('');

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; color:#111827; padding:12px; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS &bull; Where Can You Legally Contribute This Year? (${elig.taxYear})</h2>
        <div style="font-size:12px; opacity:0.9;">HSA Health-Plan Check (§ 223) + Workplace 401(k) / IRA Phaseout Check (§ 219(g) &amp; § 408A)</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <div style="background:${elig.hsa.eligible ? '#ecfdf5' : '#fef2f2'}; border-left:4px solid ${elig.hsa.eligible ? '#16a34a' : '#dc2626'}; padding:10px 12px; border-radius:4px; margin-bottom:12px;">
          <strong>Health Savings Account (HSA):</strong> ${_escPlannerHtml(elig.hsa.plainReason)}
        </div>
        <table style="width:100%; border-collapse:collapse; font-size:12.5px; background:#fff;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:6px 8px; text-align:left;">Account</th><th style="padding:6px 8px; text-align:left;">Status</th><th style="padding:6px 8px; text-align:left;">Rule &amp; What Happens</th></tr></thead>
          <tbody>${acctRows}</tbody>
        </table>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, eligibility: elig, zeroPiiClean: Boolean(leakCheck.clean) };
}

// =========================================================================
// FEAT-26: ROBO-EXIT TAX-COST, CROSS-TICKER WASH & CONSOLIDATION PLANNER
// =========================================================================

function parseRoboLotsCsv(csvText) {
  const lines = String(csvText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const parseCsvCols = (line) => {
    if (typeof _parseCsvLine === 'function') return _parseCsvLine(line);
    return line.split(',').map(s => s.trim().replace(/^"|"$/g, ''));
  };
  const hdrs = parseCsvCols(lines[0]).map(h => h.toLowerCase());
  const colIdx = (preds) => hdrs.findIndex(h => preds.some(fn => fn(h)));
  const cAcct = colIdx([h => h.includes('account')]);
  const cBucket = colIdx([h => h.includes('bucket') || h.includes('type')]);
  const cTkr = colIdx([h => h === 'ticker' || h === 'symbol' || h.includes('ticker') || h.includes('symbol')]);
  const cShares = colIdx([h => h.includes('share') || h.includes('qty') || h.includes('quantity')]);
  const cMv = colIdx([h => h.includes('market value') || h === 'value']);
  const cBasis = colIdx([h => h.includes('cost basis') || h === 'basis']);
  const cAcq = colIdx([h => h.includes('acq') || h.includes('open') || h.includes('purchase')]);
  if (cTkr === -1 || cMv === -1) return [];

  const num = (v) => parseFloat(String(v || '0').replace(/[$,\s]/g, '')) || 0;
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvCols(lines[i]);
    const tkr = String(cols[cTkr] || '').toUpperCase().replace(/[^A-Z0-9.-]/g, '');
    if (!tkr) continue;
    const mv = Math.max(0, num(cols[cMv]));
    if (mv <= 0) continue;
    const basis = cBasis !== -1 ? Math.max(0, num(cols[cBasis])) : mv;
    const shares = cShares !== -1 ? Math.max(0, num(cols[cShares])) : 0;
    const acq = cAcq !== -1 ? String(cols[cAcq] || '').trim().slice(0, 10) : '';
    const rawBucket = cBucket !== -1 ? String(cols[cBucket] || '') : '';
    const acct = cAcct !== -1 && cols[cAcct] ? String(cols[cAcct]).trim() : 'ACCT-ROBO-TAX-01';
    const inferredBucket = /roth|hsa/i.test(`${acct} ${rawBucket}`)
      ? 'Tax-Free'
      : (/ira|401k|trad|rollover/i.test(`${acct} ${rawBucket}`) ? 'Tax-Deferred' : 'Taxable');
    out.push({
      lotId: `ROBO_${i}_${tkr}`,
      accountId: acct,
      taxBucket: rawBucket ? normalizeTaxBucket(rawBucket) : inferredBucket,
      ticker: tkr,
      shares,
      marketValue: mv,
      costBasis: basis,
      acquisitionDate: /^\d{4}-\d{2}-\d{2}/.test(acq) ? acq : '2024-01-15',
      daysHeld: /^\d{4}-\d{2}-\d{2}/.test(acq) ? 400 : 400
    });
  }
  return out;
}

/**
 * FEAT-26: Betterment / Wealthfront In-Kind ACATS Exit, Pre-ACATS Shutoff Warning,
 * Cross-Ticker Robo Wash-Sale Scan (VEA <-> SCHF <-> IEFA), Multi-Year Scheduled Unwind,
 * Muni Bond (MUB) Tax-Equivalent Yield Check & Tracking-Drift Trade-off Analyzer.
 */
function evaluateRoboExitConsolidationPlan(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, pack } = _resolvePackForPlanner(p, hh, { carryForward: p.carryForwardTaxPack });
  const rates = resolveHouseholdTaxRates(hh, pack);
  const roboName = String(p.roboName || 'Betterment / Wealthfront').trim();
  const baseDateIso = String(p.plannedSaleDate || p.acatsExpectedCompleteDate || p.asOfDate || `${yrInfo.activeTaxYear}-12-15`).slice(0, 10);
  const acatsInitIso = String(p.acatsInitiatedDate || baseDateIso).slice(0, 10);
  const horizonYears = Math.max(1, Math.min(10, parseInt(p.consolidationHorizonYears, 10) || 3));
  const startYear = (parseInt(String(baseDateIso).slice(0, 4), 10) || parseInt(yrInfo.activeTaxYear, 10) || 2026) + (String(baseDateIso).slice(5, 7) === '12' ? 1 : 0);

  const ltcgBudgetParam = parseFloat(getPolicyParam(policyParams, 'LTCG_ANNUAL_BUDGET', 26600));
  const annualGainBudgetUsd = p.annualGainBudgetUsd !== undefined
    ? Math.max(0, parseFloat(p.annualGainBudgetUsd) || 0)
    : Math.max(ltcgBudgetParam, Math.max(0, parseFloat(p.zeroPctBracketRoomUsd) || 0) + ltcgBudgetParam);
  const irmaaHeadroomUsd = p.irmaaHeadroomUsd !== undefined ? Math.max(0, parseFloat(p.irmaaHeadroomUsd) || 0) : Infinity;
  const effectiveAnnualCapUsd = Math.min(annualGainBudgetUsd > 0 ? annualGainBudgetUsd : 10000, irmaaHeadroomUsd);
  const smallGainSellNowMax = p.smallGainSellNowUsd !== undefined ? Math.max(0, parseFloat(p.smallGainSellNowUsd) || 0) : 500;
  const annualDafGoalUsd = Math.max(0, parseFloat(p.annualDafGoalUsd) || 0);
  const totalDafRoomUsd = fromCents(toCents(annualDafGoalUsd * horizonYears));

  let lots = Array.isArray(p.lots) && p.lots.length > 0 ? p.lots.slice() : [];
  if (lots.length === 0 && p.roboLotsCsv) {
    lots = parseRoboLotsCsv(p.roboLotsCsv);
  }
  const coreTickers = new Set(Array.isArray(p.coreTickers) && p.coreTickers.length > 0
    ? p.coreTickers.map(t => String(t).trim().toUpperCase())
    : ['VTI', 'VXUS', 'BND', 'AGG', 'AVUV', 'AVDV', 'AVLV', 'SCHR', 'SCHP', 'ITOT']);

  const isoToMs = (iso) => {
    const dt = new Date(`${String(iso || '').slice(0, 10)}T12:00:00Z`);
    return isNaN(dt.getTime()) ? null : dt.getTime();
  };
  const addDaysIso = (iso, days) => {
    const ms = isoToMs(iso);
    if (ms === null) return iso;
    return new Date(ms + days * 86400000).toISOString().slice(0, 10);
  };
  const shutoffByDateIso = addDaysIso(acatsInitIso, -31);

  const eqFamilyFor = (tkr) => {
    const up = String(tkr || '').trim().toUpperCase();
    return {
      core: (CONFIG.INDEX_EQUIVALENCE_CLASSES && CONFIG.INDEX_EQUIVALENCE_CLASSES[up]) || '',
      robo: (CONFIG.ROBO_WASH_EQUIVALENCE_FAMILIES && CONFIG.ROBO_WASH_EQUIVALENCE_FAMILIES[up]) || ''
    };
  };

  // MUB tax-equivalent yield vs US Treasury yield check
  const fedEffMuniRate = Math.min(0.408, Math.max(0, (rates.fedOrdRate || 0.24) + (rates.niitApplies ? 0.038 : 0)));
  const mubYield = (CONFIG.SECURITY_METADATA && CONFIG.SECURITY_METADATA.MUB && CONFIG.SECURITY_METADATA.MUB.secYield) || 0.031;
  const treasYield = (CONFIG.SECURITY_METADATA && CONFIG.SECURITY_METADATA.SCHR && CONFIG.SECURITY_METADATA.SCHR.secYield) || 0.041;
  const mubTaxEquivalentYield = Number((mubYield / Math.max(0.2, 1 - fedEffMuniRate)).toFixed(4));
  const keepMubByYield = mubTaxEquivalentYield >= treasYield;

  // Build recent robo buy ledger for cross-ticker 30-day wash check
  const roboBuys = []
    .concat(Array.isArray(p.recentRoboBuys) ? p.recentRoboBuys : [])
    .concat((Array.isArray(p.txns) ? p.txns : []).filter(t => String(t.type || t.txnType || '').toUpperCase() === 'BUY'))
    .map(b => ({
      ticker: String(b.ticker || '').trim().toUpperCase(),
      tradeDate: String(b.tradeDate || b.date || '').slice(0, 10),
      amount: parseFloat(b.amount || b.dollarAmount) || 0
    }))
    .filter(b => b.ticker && /^\d{4}-\d{2}-\d{2}/.test(b.tradeDate));

  const findRoboBuyWashConflict = (saleTicker, saleDateIso) => {
    const saleMs = isoToMs(saleDateIso);
    if (saleMs === null) return null;
    const saleFam = eqFamilyFor(saleTicker);
    for (const buy of roboBuys) {
      const buyMs = isoToMs(buy.tradeDate);
      if (buyMs === null) continue;
      const diff = Math.abs(Math.round((saleMs - buyMs) / 86400000));
      if (diff <= 30) {
        const buyFam = eqFamilyFor(buy.ticker);
        const sameTkr = buy.ticker === saleTicker;
        const coreMatch = Boolean(saleFam.core && buyFam.core && saleFam.core === buyFam.core);
        const roboMatch = Boolean(saleFam.robo && buyFam.robo && saleFam.robo === buyFam.robo);
        if (sameTkr || coreMatch || roboMatch) {
          return {
            buyTicker: buy.ticker,
            buyDate: buy.tradeDate,
            daysApart: diff,
            safeSaleDateIso: addDaysIso(buy.tradeDate, 31)
          };
        }
      }
    }
    return null;
  };

  let keepInKindUsd = 0;
  let taxFreeSwapUsd = 0;
  let sellNowUsd = 0;
  let sellNowNetGlUsd = 0;
  let sellScheduledUsd = 0;
  let sellScheduledGainUsd = 0;
  let giftDafUsd = 0;
  let giftDafAvoidedGainUsd = 0;
  let legacyErDragAnnualUsd = 0;
  const washRiskAlerts = [];
  const classifiedLots = [];

  // Pre-sort Taxable non-core lots so highest-gain-ratio LT lots claim DAF first if annualDafGoalUsd > 0
  const normalizedLots = lots.map((h, idx) => {
    const tkr = String(h.ticker || '').trim().toUpperCase();
    const bucket = normalizeTaxBucket(h.taxBucket || 'Taxable');
    const mv = Math.max(0, parseFloat(h.marketValue) || 0);
    const basis = h.costBasis !== undefined ? Math.max(0, parseFloat(h.costBasis) || 0) : mv;
    const gl = h.unrealizedDollar !== undefined ? parseFloat(h.unrealizedDollar) : fromCents(toCents(mv - basis));
    const daysHeld = h.daysHeld !== undefined ? parseFloat(h.daysHeld) : 400;
    const saleDate = String(h.plannedSaleDate || baseDateIso).slice(0, 10);
    const rawPx = parseFloat(h.price) || (CONFIG.REFERENCE_PRICES && CONFIG.REFERENCE_PRICES[tkr]) || 0;
    const rawSh = h.shares !== undefined && parseFloat(h.shares) > 0
      ? parseFloat(h.shares)
      : (rawPx > 0 ? (mv / rawPx) : 0);
    return {
      idx,
      lotId: h.lotId || `LOT_${idx + 1}_${tkr}`,
      accountId: h.accountId || 'ACCT-ROBO-TAX-01',
      taxBucket: bucket,
      ticker: tkr,
      shares: rawSh > 0 ? Number(rawSh.toFixed(6)) : 0,
      marketValueUsd: mv,
      costBasisUsd: basis,
      unrealizedGainLossUsd: gl,
      gainRatio: mv > 0 ? gl / mv : 0,
      daysHeld,
      longTerm: daysHeld > 365,
      plannedSaleDate: saleDate
    };
  }).filter(l => l.marketValueUsd > 0 && !l.ticker.startsWith('CASH_'));

  // Step 1: Identify DAF lots (highest gain ratio Long-Term non-core Taxable lots)
  const dafLotIds = new Set();
  if (totalDafRoomUsd > 0) {
    let remDaf = totalDafRoomUsd;
    const dafCands = normalizedLots
      .filter(l => l.taxBucket === 'Taxable' && !coreTickers.has(l.ticker) && !(l.ticker === 'MUB' && keepMubByYield) && l.longTerm && l.unrealizedGainLossUsd > 100)
      .slice()
      .sort((a, b) => b.gainRatio - a.gainRatio);
    for (const c of dafCands) {
      if (remDaf <= 50) break;
      if (c.marketValueUsd <= remDaf + 100) {
        dafLotIds.add(c.lotId);
        remDaf = Math.max(0, fromCents(toCents(remDaf - c.marketValueUsd)));
      }
    }
  }

  // Step 2: Classify every lot
  const scheduleQueue = [];
  for (const l of normalizedLots) {
    const meta = (CONFIG.SECURITY_METADATA && CONFIG.SECURITY_METADATA[l.ticker]) || { erBps: 10 };
    const excessErBps = Math.max(0, (meta.erBps || 10) - 4);

    if (l.taxBucket === 'Tax-Free' || l.taxBucket === 'Tax-Deferred') {
      if (coreTickers.has(l.ticker)) {
        keepInKindUsd = fromCents(toCents(keepInKindUsd + l.marketValueUsd));
        classifiedLots.push(Object.assign({}, l, { action: 'KEEP_IN_KIND', washRisk: false, scheduledYear: null, reason: `Core target ETF inside ${l.taxBucket}` }));
      } else {
        taxFreeSwapUsd = fromCents(toCents(taxFreeSwapUsd + l.marketValueUsd));
        classifiedLots.push(Object.assign({}, l, { action: 'SWAP_TAX_FREE_IN_IRA', washRisk: false, scheduledYear: startYear, reason: `Swap inside ${l.taxBucket} at $0 tax cost` }));
      }
      continue;
    }

    if (coreTickers.has(l.ticker)) {
      keepInKindUsd = fromCents(toCents(keepInKindUsd + l.marketValueUsd));
      classifiedLots.push(Object.assign({}, l, { action: 'KEEP_IN_KIND', washRisk: false, scheduledYear: null, reason: 'Maps directly to core target slot — transfer in-kind ($0 tax).' }));
      continue;
    }

    if (l.ticker === 'MUB') {
      if (keepMubByYield) {
        keepInKindUsd = fromCents(toCents(keepInKindUsd + l.marketValueUsd));
        classifiedLots.push(Object.assign({}, l, {
          action: 'KEEP_IN_KIND',
          washRisk: false,
          scheduledYear: null,
          reason: `MUB muni TEY ${(mubTaxEquivalentYield * 100).toFixed(2)}% >= Treasury ${(treasYield * 100).toFixed(2)}% in your bracket — keep MUB.`
        }));
      } else {
        scheduleQueue.push(l);
      }
      continue;
    }

    if (dafLotIds.has(l.lotId)) {
      giftDafUsd = fromCents(toCents(giftDafUsd + l.marketValueUsd));
      giftDafAvoidedGainUsd = fromCents(toCents(giftDafAvoidedGainUsd + Math.max(0, l.unrealizedGainLossUsd)));
      classifiedLots.push(Object.assign({}, l, {
        action: 'GIFT_DAF',
        washRisk: false,
        scheduledYear: startYear,
        reason: `Highest-gain Long-Term lot (${Math.round(l.gainRatio * 100)}% gain): gift shares directly to DAF (FEAT-03).`
      }));
      continue;
    }

    if (l.unrealizedGainLossUsd <= smallGainSellNowMax) {
      const washHit = l.unrealizedGainLossUsd < 0 ? findRoboBuyWashConflict(l.ticker, l.plannedSaleDate) : null;
      if (washHit) {
        washRiskAlerts.push({
          lotId: l.lotId,
          ticker: l.ticker,
          plannedSaleDate: l.plannedSaleDate,
          conflictingBuyTicker: washHit.buyTicker,
          conflictingBuyDate: washHit.buyDate,
          safeSaleDateIso: washHit.safeSaleDateIso,
          status: 'WASH_RISK',
          message: `${washHit.buyTicker} buy on ${washHit.buyDate} washes ${l.ticker} loss sale on ${l.plannedSaleDate} — wait until ${washHit.safeSaleDateIso}.`
        });
      }
      sellNowUsd = fromCents(toCents(sellNowUsd + l.marketValueUsd));
      sellNowNetGlUsd = fromCents(toCents(sellNowNetGlUsd + l.unrealizedGainLossUsd));
      classifiedLots.push(Object.assign({}, l, {
        action: 'SELL_NOW',
        washRisk: Boolean(washHit),
        status: washHit ? 'WASH_RISK' : 'READY',
        safeSaleDateIso: washHit ? washHit.safeSaleDateIso : l.plannedSaleDate,
        scheduledYear: startYear,
        reason: washHit
          ? `WAIT UNTIL ${washHit.safeSaleDateIso}: WASH_RISK against ${washHit.buyTicker} buy on ${washHit.buyDate}.`
          : (l.unrealizedGainLossUsd < 0 ? 'Tax-loss lot: harvest immediately after 31d robo shutoff.' : 'Small gain <= threshold: liquidate cleanly into core.')
      }));
      continue;
    }

    scheduleQueue.push(l);
  }

  // Schedule remaining appreciated lots across consolidationHorizonYears within effectiveAnnualCapUsd
  scheduleQueue.sort((a, b) => a.gainRatio - b.gainRatio);
  const yearlySchedule = [];
  for (let y = 0; y < horizonYears; y++) {
    yearlySchedule.push({
      year: startYear + y,
      gainBudgetUsd: effectiveAnnualCapUsd,
      plannedGainUsd: 0,
      plannedProceedsUsd: 0,
      lots: []
    });
  }

  let heldBeyondHorizonUsd = 0;
  for (const l of scheduleQueue) {
    let assignedBucket = null;
    for (const ys of yearlySchedule) {
      if ((ys.plannedGainUsd + l.unrealizedGainLossUsd) <= ys.gainBudgetUsd + 1) {
        assignedBucket = ys;
        break;
      }
    }
    if (!assignedBucket) {
      assignedBucket = yearlySchedule.find(ys => ys.plannedGainUsd < ys.gainBudgetUsd);
    }
    const meta = (CONFIG.SECURITY_METADATA && CONFIG.SECURITY_METADATA[l.ticker]) || { erBps: 10 };
    const erDrag = fromCents(toCents(l.marketValueUsd * (Math.max(0, (meta.erBps || 10) - 4) / 10000)));
    legacyErDragAnnualUsd = fromCents(toCents(legacyErDragAnnualUsd + erDrag));

    if (assignedBucket) {
      assignedBucket.plannedGainUsd = fromCents(toCents(assignedBucket.plannedGainUsd + l.unrealizedGainLossUsd));
      assignedBucket.plannedProceedsUsd = fromCents(toCents(assignedBucket.plannedProceedsUsd + l.marketValueUsd));
      assignedBucket.lots.push(l.lotId);
      sellScheduledUsd = fromCents(toCents(sellScheduledUsd + l.marketValueUsd));
      sellScheduledGainUsd = fromCents(toCents(sellScheduledGainUsd + l.unrealizedGainLossUsd));
      classifiedLots.push(Object.assign({}, l, {
        action: 'SELL_SCHEDULED',
        washRisk: false,
        scheduledYear: assignedBucket.year,
        reason: `Schedule sale in ${assignedBucket.year} inside $${Math.round(effectiveAnnualCapUsd).toLocaleString()}/yr gain budget.`
      }));
    } else {
      heldBeyondHorizonUsd = fromCents(toCents(heldBeyondHorizonUsd + l.marketValueUsd));
      classifiedLots.push(Object.assign({}, l, {
        action: 'KEEP_IN_KIND',
        washRisk: false,
        scheduledYear: null,
        reason: `Annual gain cap full for ${horizonYears}y horizon — keep in kind; X-Ray tracks exposure with $0 cap-gains tax.`
      }));
      keepInKindUsd = fromCents(toCents(keepInKindUsd + l.marketValueUsd));
    }
  }

  const totalPortfolioUsd = normalizedLots.reduce((s, l) => fromCents(toCents(s + l.marketValueUsd)), 0);
  const lumpSumTaxCostUsd = fromCents(toCents(Math.max(0, sellScheduledGainUsd) * (rates.combinedLtcgRate || 0.188)));
  const distinctTickersAll = new Set(normalizedLots.map(l => l.ticker));
  const distinctTickersKeep = new Set(classifiedLots.filter(l => l.action === 'KEEP_IN_KIND').map(l => l.ticker));
  const distinctTickersSellNow = new Set(classifiedLots.filter(l => l.action === 'SELL_NOW').map(l => l.ticker));
  const distinctTickersSched = new Set(classifiedLots.filter(l => l.action === 'SELL_SCHEDULED').map(l => l.ticker));
  const distinctTickersDaf = new Set(classifiedLots.filter(l => l.action === 'GIFT_DAF').map(l => l.ticker));

  const shutoffAlert = `Turn off ${roboName} Tax Loss Harvesting+, auto-deposit, and auto-rebalancing before ${shutoffByDateIso} (31 days before ACATS/loss sales).`;
  const summary = `ROBO EXIT PLAN (${distinctTickersAll.size} funds, $${Math.round(totalPortfolioUsd).toLocaleString()}): Keep ${distinctTickersKeep.size} in kind ($${Math.round(keepInKindUsd).toLocaleString()}), Sell ${distinctTickersSellNow.size} now (net $${Math.round(sellNowNetGlUsd).toLocaleString()}), Schedule ${distinctTickersSched.size} over ${startYear}-${startYear + horizonYears - 1}${distinctTickersDaf.size > 0 ? `, Gift ${distinctTickersDaf.size} to DAF` : ''}.${washRiskAlerts.length > 0 ? ` WASH_RISK (${washRiskAlerts.length}): ${washRiskAlerts[0].message}` : ''}`;

  // Wave C Guardrail 1: ACATS Fractional-Sliver Cash-in-Lieu & ±30-Day § 1091 Wash-Sale Trap Audit
  const acatsPositions = [];
  const acatsWarnings = [];
  let totalEstimatedCashInLieuUsd = 0;
  let totalFractionalNetGlUsd = 0;
  let underwaterWashTrapCount = 0;
  for (const l of normalizedLots) {
    if (l.taxBucket !== 'Taxable' || !(l.shares > 0)) continue;
    const wholeSharesInKind = Math.floor(l.shares + 1e-9);
    const fractionalSliverShares = Number(Math.max(0, l.shares - wholeSharesInKind).toFixed(6));
    if (fractionalSliverShares >= 0.0001) {
      const sliverFraction = fractionalSliverShares / l.shares;
      const estimatedCashInLieuUsd = fromCents(toCents(l.marketValueUsd * sliverFraction));
      const estimatedFractionalRealizedGlUsd = fromCents(toCents(l.unrealizedGainLossUsd * sliverFraction));
      const underwaterWashSaleTrap = estimatedFractionalRealizedGlUsd < -0.01;
      totalEstimatedCashInLieuUsd = fromCents(toCents(totalEstimatedCashInLieuUsd + estimatedCashInLieuUsd));
      totalFractionalNetGlUsd = fromCents(toCents(totalFractionalNetGlUsd + estimatedFractionalRealizedGlUsd));
      if (underwaterWashSaleTrap) {
        underwaterWashTrapCount++;
        acatsWarnings.push(`ACATS Cash-in-Lieu Wash Trap (${l.ticker}): ${fractionalSliverShares} fractional shares force ~$${Math.abs(estimatedFractionalRealizedGlUsd).toFixed(2)} realized loss; avoid buying/DRIPing ${l.ticker} or an equivalent ETF across Taxable/IRA/401k within +/-30 days.`);
      }
      acatsPositions.push({
        lotId: l.lotId,
        accountId: l.accountId,
        ticker: l.ticker,
        totalShares: l.shares,
        wholeSharesInKind,
        fractionalSliverShares,
        estimatedCashInLieuUsd,
        estimatedFractionalRealizedGlUsd,
        underwaterWashSaleTrap
      });
    }
  }
  const acatsFractionalAudit = {
    fractionalPositionCount: acatsPositions.length,
    totalEstimatedCashInLieuUsd,
    totalFractionalNetGlUsd,
    underwaterWashTrapCount,
    positions: acatsPositions,
    warnings: acatsWarnings
  };

  // Wave C Guardrail 2: HSA Wrapper Fee & Forced Cash Minimum Trap (95% Core + Standalone $0-Fee Fidelity HSA)
  const hsaBalFromLots = normalizedLots
    .filter(l => /HSA/i.test(l.accountId) || l.taxBucket === 'HSA')
    .reduce((s, l) => s + l.marketValueUsd, 0);
  const sourceHsaBalanceUsd = p.sourceHsaBalanceUsd !== undefined ? Math.max(0, parseFloat(p.sourceHsaBalanceUsd) || 0) : fromCents(toCents(hsaBalFromLots));
  const sourceHsaWrapperFeeBps = Math.max(0, parseFloat(p.sourceHsaWrapperFeeBps) || 0);
  const sourceHsaCashMinimumUsd = Math.max(0, parseFloat(p.sourceHsaCashMinimumUsd) || 0);
  const annualWrapperFeeDragUsd = fromCents(toCents(sourceHsaBalanceUsd * (sourceHsaWrapperFeeBps / 10000)));
  const annualForcedCashDragUsd = fromCents(toCents(Math.min(sourceHsaBalanceUsd > 0 ? sourceHsaBalanceUsd : sourceHsaCashMinimumUsd, sourceHsaCashMinimumUsd) * 0.065));
  const totalAnnualHsaDragUsd = fromCents(toCents(annualWrapperFeeDragUsd + annualForcedCashDragUsd));
  const hsaRecommendation = totalAnnualHsaDragUsd > 0 ? 'KEEP_STANDALONE_ZERO_FEE_FIDELITY_HSA' : 'CONSOLIDATE_OR_NO_HSA_DRAG';
  const hsaConsolidationAudit = {
    sourceHsaBalanceUsd,
    sourceHsaWrapperFeeBps,
    sourceHsaCashMinimumUsd,
    annualWrapperFeeDragUsd,
    annualForcedCashDragUsd,
    totalAnnualHsaDragUsd,
    recommendation: hsaRecommendation,
    note: totalAnnualHsaDragUsd > 0
      ? `Avoid $${totalAnnualHsaDragUsd.toFixed(0)}/yr HSA wrapper/cash-minimum drag via 95% Single-Broker Core + Standalone $0-Fee Fidelity HSA.`
      : 'No HSA wrapper fee or forced cash-minimum drag detected.'
  };

  // Wave C Guardrail 3: Solo 401(k) Plan-Document & $250k Form 5500-EZ Audit
  const soloAccts = Array.isArray(p.accounts) ? p.accounts.filter(a => a && /SOLO|401K/i.test(String(a.accountId || '') + ' ' + String(a.accountName || ''))) : [];
  const soloBalanceFromLots = normalizedLots
    .filter(l => /SOLO|401K/i.test(String(l.accountId || '')))
    .reduce((s, l) => s + l.marketValueUsd, 0);
  const combinedSolo401kBalanceUsd = p.combinedSolo401kBalanceUsd !== undefined ? Math.max(0, parseFloat(p.combinedSolo401kBalanceUsd) || 0) : fromCents(toCents(soloBalanceFromLots));
  const hasSolo401kPlan = Boolean(p.hasSolo401k || soloAccts.length > 0 || combinedSolo401kBalanceUsd > 0);
  const targetSupportsRothSolo401k = p.targetSupportsRothSolo401k !== false;
  const requiresMegaBackdoorAfterTax = Boolean(p.requiresMegaBackdoorAfterTax);
  const targetSupportsAfterTaxMegaBackdoor = Boolean(p.targetSupportsAfterTaxMegaBackdoor);
  const form5500EzRequired = combinedSolo401kBalanceUsd >= 250000;
  const soloCaveats = [];
  if (hasSolo401kPlan && !targetSupportsRothSolo401k) {
    soloCaveats.push('Target custodian prototype Solo 401(k) lacks Designated Roth sub-account; verify plan adoption agreement before rollover.');
  }
  if (hasSolo401kPlan && requiresMegaBackdoorAfterTax && !targetSupportsAfterTaxMegaBackdoor) {
    soloCaveats.push('Standard brokerage prototype Solo 401(k)s generally omit voluntary after-tax Mega-Backdoor Roth & split 1099-R reporting — use a custom non-prototype plan if needed.');
  }
  if (form5500EzRequired) {
    soloCaveats.push(`Combined Solo 401(k) assets ($${Math.round(combinedSolo401kBalanceUsd).toLocaleString()}) meet/exceed $250,000: annual IRS Form 5500-EZ (and final Form 5500-EZ upon plan termination/rollover) is mandatory.`);
  }
  const solo401kPlanDocAudit = {
    hasSolo401kPlan,
    combinedSolo401kBalanceUsd,
    targetSupportsRothSolo401k,
    requiresMegaBackdoorAfterTax,
    targetSupportsAfterTaxMegaBackdoor,
    form5500EzRequired,
    caveats: soloCaveats
  };

  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary + '\n' + shutoffAlert + '\n' + acatsWarnings.join('\n') + '\n' + soloCaveats.join('\n')) : { clean: true };

  return {
    roboName,
    totalPortfolioUsd,
    lotCount: normalizedLots.length,
    tickerCount: distinctTickersAll.size,
    shutoffByDateIso,
    preAcatsShutoffAlert: shutoffAlert,
    washRiskCount: washRiskAlerts.length,
    washRiskAlerts,
    acatsFractionalAudit,
    hsaConsolidationAudit,
    solo401kPlanDocAudit,
    mubCheck: {
      mubYield,
      treasuryYield: treasYield,
      mubTaxEquivalentYield,
      decision: keepMubByYield ? 'KEEP_MUB_IN_TAXABLE' : 'SCHEDULE_MUB_EXIT'
    },
    driftTradeoff: {
      annualLegacyErDragUsd: legacyErDragAnnualUsd,
      immediateLiquidationTaxCostUsd: lumpSumTaxCostUsd,
      breakEvenYearsToHold: legacyErDragAnnualUsd > 0 ? Number((lumpSumTaxCostUsd / legacyErDragAnnualUsd).toFixed(1)) : 99
    },
    countsByAction: {
      keepInKindLots: classifiedLots.filter(l => l.action === 'KEEP_IN_KIND').length,
      sellNowLots: classifiedLots.filter(l => l.action === 'SELL_NOW').length,
      sellScheduledLots: classifiedLots.filter(l => l.action === 'SELL_SCHEDULED').length,
      giftDafLots: classifiedLots.filter(l => l.action === 'GIFT_DAF').length,
      taxFreeSwapLots: classifiedLots.filter(l => l.action === 'SWAP_TAX_FREE_IN_IRA').length
    },
    totals: {
      keepInKindUsd,
      taxFreeSwapUsd,
      sellNowUsd,
      sellNowNetGlUsd,
      sellScheduledUsd,
      sellScheduledGainUsd,
      giftDafUsd,
      giftDafAvoidedGainUsd,
      heldBeyondHorizonUsd
    },
    yearlySchedule,
    classifiedLots,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

/**
 * Renders Zero-PII HTML Modal for FEAT-26 Robo-Exit Tax-Cost & Consolidation Planner.
 */
function renderRoboExitConsolidationHtml(planInput) {
  const plan = (planInput && planInput.classifiedLots) ? planInput : evaluateRoboExitConsolidationPlan(planInput || {});
  const schedRows = (plan.yearlySchedule || []).map(y => `
    <tr>
      <td style="padding:5px 8px; border:1px solid #d1d5db; font-weight:bold;">${y.year}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(y.gainBudgetUsd).toLocaleString()}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(y.plannedGainUsd).toLocaleString()}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(y.plannedProceedsUsd).toLocaleString()}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">${y.lots.length}</td>
    </tr>
  `).join('');

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; color:#111827; padding:12px; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${_escPlannerHtml(CONFIG.VERSION)} &bull; Robo-Exit Tax-Cost &amp; Consolidation Plan (${_escPlannerHtml(plan.roboName)})</h2>
        <div style="font-size:12px; opacity:0.9;">${plan.lotCount} Lot(s) across ${plan.tickerCount} ETF(s) &bull; MUB Muni Check: ${_escPlannerHtml(plan.mubCheck.decision)} (${(plan.mubCheck.mubTaxEquivalentYield * 100).toFixed(2)}% TEY vs ${(plan.mubCheck.treasuryYield * 100).toFixed(2)}% UST)</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <div style="background:#fef3c7; border-left:4px solid #b45309; padding:9px 12px; margin-bottom:10px; font-size:12px;">
          <strong>Pre-ACATS Checklist:</strong> ${_escPlannerHtml(plan.preAcatsShutoffAlert)}
        </div>
        ${plan.washRiskCount > 0 ? `<div style="background:#fef2f2; border-left:4px solid #dc2626; padding:9px 12px; margin-bottom:10px; font-size:12px;"><strong>${plan.washRiskCount} Cross-Ticker Wash Risk(s):</strong> ${_escPlannerHtml(plan.washRiskAlerts.map(w => w.message).join(' | '))}</div>` : ''}
        <p style="font-size:12.5px; margin:6px 0 12px 0;">${_escPlannerHtml(plan.summary)}</p>
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff; margin-bottom:10px;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:5px 8px; text-align:left;">Tax Year</th><th style="padding:5px 8px; text-align:right;">Gain Cap</th><th style="padding:5px 8px; text-align:right;">Planned Gains</th><th style="padding:5px 8px; text-align:right;">Proceeds</th><th style="padding:5px 8px; text-align:right;">Lots</th></tr></thead>
          <tbody>${schedRows}</tbody>
        </table>
        <div style="font-size:11.5px; color:#334155;"><strong>Hold vs Sell Trade-Off:</strong> Carrying scheduled legacy funds costs ~$${Math.round(plan.driftTradeoff.annualLegacyErDragUsd).toLocaleString()}/yr in ER drag vs $${Math.round(plan.driftTradeoff.immediateLiquidationTaxCostUsd).toLocaleString()} immediate cap-gains tax (~${plan.driftTradeoff.breakEvenYearsToHold} yr break-even).</div>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, zeroPiiClean: Boolean(leakCheck.clean), plan };
}

// =========================================================================
// FEAT-20: BENEFICIARY, TITLING & ESTATE-READINESS REGISTRY (ZERO-PII)
// =========================================================================

function savePrivateBeneficiaryRegistry(registryByAccountId, options) {
  const opts = options || {};
  const propKey = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.BENEFICIARY_REGISTRY_JSON) || 'BENEFICIARY_REGISTRY_JSON';
  const payload = JSON.stringify(registryByAccountId || {});
  if (opts.propsStore && typeof opts.propsStore === 'object') {
    opts.propsStore[propKey] = payload;
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    PropertiesService.getScriptProperties().setProperty(propKey, payload);
  }
  return { savedCount: Object.keys(registryByAccountId || {}).length, propKey };
}

function loadPrivateBeneficiaryRegistry(options) {
  const opts = options || {};
  const propKey = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.BENEFICIARY_REGISTRY_JSON) || 'BENEFICIARY_REGISTRY_JSON';
  let raw = '';
  if (opts.propsStore && opts.propsStore[propKey] !== undefined) {
    raw = typeof opts.propsStore[propKey] === 'string' ? opts.propsStore[propKey] : JSON.stringify(opts.propsStore[propKey]);
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { raw = String(PropertiesService.getScriptProperties().getProperty(propKey) || ''); } catch (e) { raw = ''; }
  }
  if (!raw) return {};
  try { return JSON.parse(raw) || {}; } catch (e) { return {}; }
}

/**
 * FEAT-20: Audits primary/contingent beneficiaries, TOD/Trust titling, HSA non-spouse tax traps (§ 223(f)(8)(B)),
 * minor-child EDB 10-year rules (§ 401(a)(9)(E)), and 365-day / life-event re-verification flags with Zero-PII outputs.
 */
function evaluateEstateAndBeneficiaryReadiness(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const asOfDate = String(p.asOfDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0 ? p.accounts : (CONFIG.DEFAULT_ACCOUNTS || []);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const curFingerprint = `${String(hh.filingStatus || 'mfj').toLowerCase()}:${(hh.investors || []).length}`;
  const registry = p.registry || loadPrivateBeneficiaryRegistry({ propsStore: p.props || p.propsStore });

  const mvByAcct = {};
  for (const h of holdings) {
    if (!h) continue;
    mvByAcct[h.accountId] = fromCents(toCents((mvByAcct[h.accountId] || 0) + (parseFloat(h.marketValue) || 0)));
  }

  const diffDays = (aIso, bIso) => {
    const da = new Date(`${String(aIso || '').slice(0, 10)}T12:00:00Z`);
    const db = new Date(`${String(bIso || '').slice(0, 10)}T12:00:00Z`);
    if (isNaN(da.getTime()) || isNaN(db.getTime())) return 9999;
    return Math.round((db.getTime() - da.getTime()) / 86400000);
  };

  const redactRole = (arr, typeHint) => {
    if (!Array.isArray(arr) || arr.length === 0) return 'NONE';
    const up = String(typeHint || '').trim().toUpperCase();
    if (up === 'SPOUSE') return `SPOUSE_SET(${arr.length})`;
    if (up === 'ESTATE') return 'ESTATE';
    if (up === 'TRUST') return `TRUST_SET(${arr.length})`;
    if (up === 'CHILD') return `CHILD_SET(${arr.length})`;
    if (up === 'NON_SPOUSE') return `NON_SPOUSE_HEIR(${arr.length})`;
    return `DESIGNATED(${arr.length})`;
  };

  const sensitiveNames = [];
  const findings = [];
  const accountFlags = [];
  let verifiedCount = 0;
  let totalProbateExposureUsd = 0;

  for (const acct of accounts) {
    if (!acct || !acct.accountId) continue;
    const aid = acct.accountId;
    const bucket = normalizeTaxBucket(acct.taxBucket || 'Taxable');
    const reg = registry[aid] || {};
    const mv = mvByAcct[aid] || 0;
    const isHsa = /HSA/i.test(`${aid} ${acct.role || ''} ${acct.accountName || ''}`);
    const isRet = bucket === 'Tax-Deferred' || bucket === 'Tax-Free';
    const primary = Array.isArray(reg.primaryBeneficiaries) ? reg.primaryBeneficiaries : [];
    const contingent = Array.isArray(reg.contingent) ? reg.contingent : (Array.isArray(reg.contingentBeneficiaries) ? reg.contingentBeneficiaries : []);
    const isRoleKeyword = (s) => /^(ESTATE|NONE|SPOUSE|TRUST|CHILD|CHILDREN|CHARITY|DESIGNATED|CONTINGENT|PER[\s_-]?STIRPES|PRO[\s_-]?RATA)$/i.test(String(s || '').trim());
    primary.concat(contingent).forEach(nm => {
      if (nm && String(nm).trim().length >= 3 && !isRoleKeyword(nm)) sensitiveNames.push(String(nm).trim());
    });
    if (reg.trustName && String(reg.trustName).trim().length >= 3 && !isRoleKeyword(reg.trustName)) {
      sensitiveNames.push(String(reg.trustName).trim());
    }

    const pType = String(reg.primaryType || (primary.length === 0 ? 'NONE' : 'DESIGNATED')).toUpperCase();
    const acctIssues = [];

    if (isRet && (primary.length === 0 || pType === 'ESTATE' || pType === 'NONE' || primary.some(x => /^estate$/i.test(String(x || '').trim())))) {
      acctIssues.push({ accountId: aid, code: 'IRA_ESTATE_OR_BLANK', severity: 'CRITICAL', detail: `${aid} (${acct.accountName || aid}) has blank/Estate primary beneficiary — destroys spousal/10-yr options and forces probate.` });
    }
    if (isHsa && primary.length > 0 && pType !== 'SPOUSE' && pType !== 'NONE') {
      acctIssues.push({ accountId: aid, code: 'HSA_NON_SPOUSE_HEIR', severity: 'HIGH', detail: `${aid} non-spouse HSA beneficiary -> full $${Math.round(mv).toLocaleString()} FMV taxable ordinary income to heir at death (IRC § 223(f)(8)(B)).` });
    }
    if (isRet && primary.length > 0 && contingent.length === 0) {
      acctIssues.push({ accountId: aid, code: 'NO_CONTINGENT', severity: 'HIGH', detail: `${aid} is missing a contingent beneficiary (adds probate risk on simultaneous/second death).` });
    }
    if ((bucket === 'Taxable' || bucket === 'Emergency_Reserve') && !reg.todPod && !reg.trustTitled) {
      totalProbateExposureUsd = fromCents(toCents(totalProbateExposureUsd + mv));
      acctIssues.push({ accountId: aid, code: 'TAXABLE_NO_TOD_OR_TRUST', severity: 'MEDIUM', detail: `${aid} missing TOD/POD or Revocable Trust titling (probate exposure $${Math.round(mv).toLocaleString()}).` });
    }
    if (reg.hasMinorChildBeneficiary) {
      acctIssues.push({ accountId: aid, code: 'MINOR_CHILD_EDB_10YR_RULE', severity: 'ADVISORY', detail: `${aid} names a minor child: Eligible Designated Beneficiary until majority age 21, then 10-yr rule applies (IRC § 401(a)(9)(E)).` });
    }

    const lastVer = String(reg.lastVerifiedDate || '').slice(0, 10);
    const daysSinceVer = lastVer ? diffDays(lastVer, asOfDate) : 9999;
    const lifeEventChanged = Boolean(reg.verifiedHouseholdFingerprint && reg.verifiedHouseholdFingerprint !== curFingerprint);
    if (!lastVer || daysSinceVer > 365 || lifeEventChanged) {
      acctIssues.push({
        accountId: aid,
        code: lifeEventChanged ? 'LIFE_EVENT_REVERIFY' : 'STALE_OVER_365D',
        severity: 'AMBER',
        detail: lifeEventChanged
          ? `${aid} household filing/investor structure changed since last review — re-verify beneficiaries.`
          : `${aid} beneficiary check ${lastVer ? `is ${daysSinceVer}d old (>365d)` : 'never verified'} — verify at custodian.`
      });
    }

    const isVerifiedClean = acctIssues.filter(i => i.severity !== 'ADVISORY').length === 0;
    if (isVerifiedClean) verifiedCount++;
    findings.push(...acctIssues);
    accountFlags.push({
      accountId: aid,
      taxBucket: bucket,
      flag: isVerifiedClean ? '✓' : '✗',
      primaryRole: redactRole(primary, pType),
      contingentRole: contingent.length > 0 ? `CONTINGENT_SET(${contingent.length})` : 'NONE',
      perStirpes: Boolean(reg.perStirpes),
      todOrTrust: Boolean(reg.todPod || reg.trustTitled),
      lastVerifiedDate: lastVer || 'UNVERIFIED',
      issues: acctIssues.map(i => i.code)
    });
  }

  const criticalCount = findings.filter(f => f.severity === 'CRITICAL' || f.severity === 'HIGH').length;
  const topDetails = findings.slice(0, 3).map(f => `✗ ${f.detail}`).join(' | ');
  const summary = `ESTATE READINESS: ${verifiedCount}/${accountFlags.length} accounts verified${topDetails ? ' | ' + topDetails : ' — all primary, contingent, TOD/Trust, and 365d checks GREEN ✓'}`;
  const scrub = (s) => (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(s) : s);
  const safeSummary = scrub(summary);
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(safeSummary + JSON.stringify(accountFlags), sensitiveNames) : { clean: true };

  return {
    asOfDate,
    verifiedCount,
    totalAccounts: accountFlags.length,
    allGreen: findings.filter(f => f.severity !== 'ADVISORY').length === 0,
    criticalOrHighCount: criticalCount,
    probateExposureUsd: totalProbateExposureUsd,
    accountFlags,
    findings,
    summary: safeSummary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

function renderEstateReadinessHtml(params) {
  const res = (params && Array.isArray(params.accountFlags)) ? params : evaluateEstateAndBeneficiaryReadiness(params || {});
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rows = (res.accountFlags || []).map(a => `
    <tr>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:center; font-weight:bold; color:${a.flag === '✓' ? '#15803d' : '#dc2626'};">${esc(a.flag)}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;"><strong>${esc(a.accountId)}</strong> (${esc(a.taxBucket)})</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;">${esc(a.primaryRole)}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;">${esc(a.contingentRole)}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;">${a.todOrTrust ? 'YES' : 'NO'}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;">${esc(a.lastVerifiedDate)}</td>
    </tr>
  `).join('');
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; padding:12px; color:#111827; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${esc(CONFIG.VERSION)} &bull; Beneficiary, Titling &amp; Estate Readiness (Zero-PII)</h2>
        <div style="font-size:12px; opacity:0.9;">Names stay exclusively inside private ScriptProperties &bull; Probate Exposure: $${Math.round(res.probateExposureUsd || 0).toLocaleString()}</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <p style="font-size:12.5px; margin-top:0;">${esc(res.summary)}</p>
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:5px 8px;">OK</th><th style="padding:5px 8px; text-align:left;">Account</th><th style="padding:5px 8px; text-align:left;">Primary</th><th style="padding:5px 8px; text-align:left;">Contingent</th><th style="padding:5px 8px; text-align:left;">TOD/Trust</th><th style="padding:5px 8px; text-align:left;">Verified</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, estate: res, zeroPiiClean: Boolean(leakCheck.clean && res.zeroPiiClean) };
}

// =========================================================================
// FEAT-21: HSA DEFERRED-REIMBURSEMENT RECEIPT LEDGER (IRC § 223(d)(2))
// =========================================================================

/**
 * Validates unreimbursed qualified medical receipts incurred on/after HSA establishment (§ 223(d)(2)),
 * computing the 0%-tax liquidity reserve wired ahead of Taxable sales in ENH-A5 Decumulation.
 */
function evaluateHsaReceiptReserveLedger(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const estDate = String(p.hsaEstablishedDate || getPolicyParam(policyParams, 'HSA_ESTABLISHED_DATE', '') || '').slice(0, 10);
  const receipts = Array.isArray(p.receipts) ? p.receipts : [];
  const reimbursedSet = new Set(Array.isArray(p.reimbursedIds) ? p.reimbursedIds.map(String) : []);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, resolvedTp, pack } = _resolvePackForPlanner(p, hh, { policyParams, ss });
  if (resolvedTp.paused && !p.taxPack) {
    return {
      status: 'TAX_PACK_MISSING_FOR_YEAR',
      activeTaxYear: yrInfo.activeTaxYear,
      taxPackStatus: resolvedTp.status,
      hsaEstablishedDate: estDate,
      eligibleCount: 0,
      rejectedCount: 0,
      eligibleUnreimbursedTotalUsd: 0,
      actionableTaxFreeReserveUsd: 0,
      avoidedLtcgTaxVsTaxableSaleUsd: 0,
      avoidedOrdTaxVsPost65NonMedUsd: 0,
      acceptedReceipts: [],
      rejectedReceipts: [],
      summary: `TAX PACK PAUSED (${yrInfo.activeTaxYear}): Statutory tax pack missing; HSA receipt ledger paused.`,
      zeroPiiClean: true
    };
  }
  const rates = typeof resolveHouseholdTaxRates === 'function' ? resolveHouseholdTaxRates(hh, pack) : { combinedLtcgRate: 0.15, combinedOrdRate: 0.24 };

  const acceptedReceipts = [];
  const rejectedReceipts = [];
  let eligibleUnreimbursedTotalUsd = 0;

  receipts.forEach((r, idx) => {
    if (!r) return;
    const rid = String(r.receiptId || r.id || `REC_${idx + 1}`);
    const dt = String(r.date || '').slice(0, 10);
    const amt = Math.max(0, parseFloat(r.amount) || 0);
    if (amt <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(dt)) {
      rejectedReceipts.push({ receiptId: rid, date: dt, amount: amt, reason: 'INVALID_RECEIPT' });
      return;
    }
    if (!estDate || dt < estDate) {
      rejectedReceipts.push({ receiptId: rid, date: dt, amount: amt, reason: 'PRE_HSA_ESTABLISHMENT' });
      return;
    }
    if (r.reimbursed || reimbursedSet.has(rid)) {
      rejectedReceipts.push({ receiptId: rid, date: dt, amount: amt, reason: 'ALREADY_REIMBURSED' });
      return;
    }
    if (r.deductedOnSchedA) {
      rejectedReceipts.push({ receiptId: rid, date: dt, amount: amt, reason: 'DEDUCTED_ON_SCHED_A' });
      return;
    }
    eligibleUnreimbursedTotalUsd = fromCents(toCents(eligibleUnreimbursedTotalUsd + amt));
    acceptedReceipts.push({ receiptId: rid, date: dt, amount: amt, payeeHash: String(r.payeeHash || 'HASHED_PROVIDER') });
  });

  const availHsa = p.availableHsaBalanceUsd !== undefined ? Math.max(0, parseFloat(p.availableHsaBalanceUsd) || 0) : eligibleUnreimbursedTotalUsd;
  const actionableTaxFreeReserveUsd = Math.min(eligibleUnreimbursedTotalUsd, availHsa);
  const avoidedLtcgTaxVsTaxableSaleUsd = fromCents(toCents(actionableTaxFreeReserveUsd * (rates.combinedLtcgRate || 0.15)));
  const avoidedOrdTaxVsPost65NonMedUsd = fromCents(toCents(actionableTaxFreeReserveUsd * (rates.fedOrdRate || 0.24)));

  const summary = `HSA RECEIPT RESERVE: $${Math.round(actionableTaxFreeReserveUsd).toLocaleString()} reimbursable 0%-tax (${acceptedReceipts.length} receipts since ${estDate || 'UNSET'}, ${rejectedReceipts.length} rejected) — draws before Taxable sales (saves ~$${Math.round(avoidedLtcgTaxVsTaxableSaleUsd).toLocaleString()} LTCG or $${Math.round(avoidedOrdTaxVsPost65NonMedUsd).toLocaleString()} post-65 ordinary tax).`;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary) : { clean: true };

  return {
    status: 'OK',
    activeTaxYear: yrInfo.activeTaxYear,
    taxPackStatus: resolvedTp.status,
    hsaEstablishedDate: estDate,
    eligibleCount: acceptedReceipts.length,
    rejectedCount: rejectedReceipts.length,
    eligibleUnreimbursedTotalUsd,
    actionableTaxFreeReserveUsd,
    avoidedLtcgTaxVsTaxableSaleUsd,
    avoidedOrdTaxVsPost65NonMedUsd,
    acceptedReceipts,
    rejectedReceipts,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

function renderHsaReceiptReserveHtml(params) {
  const res = (params && Array.isArray(params.acceptedReceipts)) ? params : evaluateHsaReceiptReserveLedger(params || {});
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; padding:12px; color:#111827; max-width:780px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${esc(CONFIG.VERSION)} &bull; HSA Deferred-Reimbursement Receipt Ledger (§ 223(d)(2))</h2>
        <div style="font-size:12px; opacity:0.9;">HSA Established: ${esc(res.hsaEstablishedDate || 'NOT_SET')} &bull; 0%-Tax Liquidity Reserve</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <p style="font-size:12.5px; margin-top:0;">${esc(res.summary)}</p>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, ledger: res, zeroPiiClean: Boolean(leakCheck.clean && res.zeroPiiClean) };
}

// =========================================================================
// FEAT-24: SOCIAL SECURITY CLAIMING (62-70 9x9 GRID) & § 86 TAX TORPEDO
// FEAT-19: SURVIVOR / FIRST-DEATH TRANSITION PLANNER
// FEAT-23: CONCENTRATED / LEGACY POSITION MULTI-YEAR UNWIND SCHEDULER
// =========================================================================

/**
 * Statutory IRC § 86 Provisional-Income Social Security Taxation Calculator (unindexed $32k/$44k MFJ, $25k/$34k Single/HOH).
 */
function computeSec86TaxableSocialSecurity(grossSsUsd, otherMagiExclSsUsd, filingStatus, taxExemptInterestUsd) {
  const grossSs = Math.max(0, parseFloat(grossSsUsd) || 0);
  if (grossSs <= 0) return { grossSsUsd: 0, provisionalIncomeUsd: 0, taxableSsUsd: 0, inclusionPct: 0, inTorpedoZone: false };
  const status = String(filingStatus || 'mfj').toLowerCase();
  const otherMagi = Math.max(0, parseFloat(otherMagiExclSsUsd) || 0);
  const taxExempt = Math.max(0, parseFloat(taxExemptInterestUsd) || 0);
  const provisional = fromCents(toCents(otherMagi + taxExempt + 0.5 * grossSs));

  let base1 = 25000;
  let base2 = 34000;
  if (status === 'mfj') {
    base1 = 32000;
    base2 = 44000;
  } else if (status === 'mfs') {
    base1 = 0;
    base2 = 0;
  }

  let taxable = 0;
  if (status === 'mfs' && base1 === 0) {
    taxable = Math.min(0.85 * grossSs, 0.85 * provisional);
  } else if (provisional <= base1) {
    taxable = 0;
  } else if (provisional <= base2) {
    taxable = Math.min(0.50 * grossSs, 0.50 * (provisional - base1));
  } else {
    const tier1Cap = Math.min(0.50 * grossSs, 0.50 * (base2 - base1));
    taxable = Math.min(0.85 * grossSs, tier1Cap + 0.85 * (provisional - base2));
  }

  taxable = fromCents(toCents(taxable));
  return {
    grossSsUsd: grossSs,
    provisionalIncomeUsd: provisional,
    taxableSsUsd: taxable,
    inclusionPct: Number(((taxable / grossSs) * 100).toFixed(1)),
    inTorpedoZone: provisional > base1 && taxable < 0.85 * grossSs
  };
}

/**
 * Exact SSA Claiming Adjustment Factor relative to Full Retirement Age (birth year -> FRA, -5/9% first 36m, -5/12% beyond 36m, +2/3%/mo delayed).
 */
function computeSocialSecurityClaimingFactor(birthYear, claimAgeYears, claimAgeMonths) {
  const by = parseInt(birthYear, 10) || 1965;
  let fraMonths = 67 * 12;
  if (by <= 1937) fraMonths = 65 * 12;
  else if (by <= 1942) fraMonths = 65 * 12 + (by - 1937) * 2;
  else if (by <= 1954) fraMonths = 66 * 12;
  else if (by <= 1959) fraMonths = 66 * 12 + (by - 1954) * 2;

  const claimMonths = (parseInt(claimAgeYears, 10) || 67) * 12 + (parseInt(claimAgeMonths, 10) || 0);
  const diffMonths = claimMonths - fraMonths;
  let factor = 1.0;
  if (diffMonths < 0) {
    const earlyM = Math.abs(diffMonths);
    const first36 = Math.min(36, earlyM);
    const extraM = Math.max(0, earlyM - 36);
    factor = 1.0 - (first36 * (5 / 900)) - (extraM * (5 / 1200));
  } else if (diffMonths > 0) {
    factor = 1.0 + (diffMonths * (2 / 300));
  }
  return {
    birthYear: by,
    fraYears: Number((fraMonths / 12).toFixed(2)),
    claimAge: Number((claimMonths / 12).toFixed(2)),
    diffMonths,
    factor: Number(factor.toFixed(6))
  };
}

/**
 * FEAT-24: Evaluates all claiming ages 62..70 (single 9 or spousal 9x9 grid), § 86 torpedo impact,
 * survivor benefit maximization, and net lifetime after-tax income vs @67 baseline.
 */
function evaluateSocialSecurityAndTorpedoOptimizer(params) {
  const p = params || {};
  const status = String(p.filingStatus || 'mfj').toLowerCase();
  const invA = Object.assign({ id: 'PARTNER_A', birthYear: 1980, piaMonthlyUsd: 3000, deathAge: 88 }, p.investorA || (Array.isArray(p.investors) && p.investors[0]) || {});
  const invB = p.investorB || (Array.isArray(p.investors) && p.investors[1]) || null;
  const endAge = Math.max(80, Math.min(100, parseInt(p.horizonAge, 10) || 95));
  const otherRetirementIncomeUsd = Math.max(0, parseFloat(p.otherRetirementOrdIncomeUsd) || 36000);
  const marginalFedRate = parseFloat(p.marginalFedRate) || 0.22;
  const isCoupled = Boolean(status === 'mfj' && invB);

  const scoreSingle = (claimA) => {
    const fA = computeSocialSecurityClaimingFactor(invA.birthYear, claimA, 0).factor;
    const ownMo = invA.piaMonthlyUsd * fA;
    let lifetimeAfterTax = 0;
    for (let age = 62; age <= endAge; age++) {
      const gross = age >= claimA ? (ownMo * 12) : 0;
      const sec86 = computeSec86TaxableSocialSecurity(gross, otherRetirementIncomeUsd, status, 0);
      const ssTax = sec86.taxableSsUsd * marginalFedRate;
      lifetimeAfterTax += (gross - ssTax);
    }
    return {
      claimAgeA: claimA,
      claimAgeB: null,
      monthlyAtStartA: fromCents(toCents(ownMo)),
      monthlyAtStartB: 0,
      survivorMonthlyUsd: fromCents(toCents(ownMo)),
      lifetimeAfterTaxUsd: fromCents(toCents(lifetimeAfterTax))
    };
  };

  const scoreCouple = (claimA, claimB) => {
    const fA = computeSocialSecurityClaimingFactor(invA.birthYear, claimA, 0).factor;
    const fB = computeSocialSecurityClaimingFactor(invB.birthYear || 1982, claimB, 0).factor;
    const rawA = invA.piaMonthlyUsd * fA;
    const rawB = invB.piaMonthlyUsd * fB;
    const spousalCapB = invA.piaMonthlyUsd * 0.50;
    const spousalCapA = invB.piaMonthlyUsd * 0.50;
    const effA = Math.max(rawA, (invB && claimA >= claimB) ? Math.min(spousalCapA, spousalCapA) : rawA);
    const effB = Math.max(rawB, (claimB >= claimA) ? Math.min(spousalCapB, rawB < spousalCapB ? spousalCapB : rawB) : rawB);
    const survivorMo = Math.max(rawA, rawB);
    const firstDeathAgeA = parseInt(invA.deathAge, 10) || 84;
    const deathAgeB = parseInt(invB.deathAge, 10) || 92;

    let lifetimeAfterTax = 0;
    for (let ageA = 62; ageA <= endAge; ageA++) {
      const ageB = ageA - ((invB.birthYear || 1982) - (invA.birthYear || 1980));
      const aAlive = ageA <= firstDeathAgeA;
      const bAlive = ageB <= deathAgeB;
      if (!aAlive && !bAlive) break;

      let gross = 0;
      let curStatus = 'mfj';
      if (aAlive && bAlive) {
        const payA = ageA >= claimA ? (ageB >= claimB ? effA : rawA) : 0;
        const payB = ageB >= claimB ? (ageA >= claimA ? effB : rawB) : 0;
        gross = (payA + payB) * 12;
      } else {
        curStatus = 'single';
        gross = survivorMo * 12;
      }
      const sec86 = computeSec86TaxableSocialSecurity(gross, otherRetirementIncomeUsd, curStatus, 0);
      const ssTax = sec86.taxableSsUsd * marginalFedRate;
      lifetimeAfterTax += (gross - ssTax);
    }
    return {
      claimAgeA: claimA,
      claimAgeB: claimB,
      monthlyAtStartA: fromCents(toCents(rawA)),
      monthlyAtStartB: fromCents(toCents(rawB)),
      survivorMonthlyUsd: fromCents(toCents(survivorMo)),
      lifetimeAfterTaxUsd: fromCents(toCents(lifetimeAfterTax))
    };
  };

  const candidates = [];
  if (!isCoupled) {
    for (let a = 62; a <= 70; a++) candidates.push(scoreSingle(a));
  } else {
    for (let a = 62; a <= 70; a++) {
      for (let b = 62; b <= 70; b++) {
        candidates.push(scoreCouple(a, b));
      }
    }
  }

  candidates.sort((x, y) => y.lifetimeAfterTaxUsd - x.lifetimeAfterTaxUsd);
  const optimal = candidates[0];
  const baseline67 = candidates.find(c => c.claimAgeA === 67 && (!isCoupled || c.claimAgeB === 67)) || optimal;
  const lifetimeGainVs67Usd = fromCents(toCents(optimal.lifetimeAfterTaxUsd - baseline67.lifetimeAfterTaxUsd));
  const summary = isCoupled
    ? `SS CLAIMING (9x9): Partner A @${optimal.claimAgeA} / Partner B @${optimal.claimAgeB} -> +$${Math.round(lifetimeGainVs67Usd).toLocaleString()} after-tax lifetime vs @67/@67 (Survivor $${Math.round(optimal.survivorMonthlyUsd).toLocaleString()}/mo).`
    : `SS CLAIMING: Claim @${optimal.claimAgeA} ($${Math.round(optimal.monthlyAtStartA).toLocaleString()}/mo) -> +$${Math.round(lifetimeGainVs67Usd).toLocaleString()} after-tax lifetime vs @67.`;

  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary) : { clean: true };
  return {
    filingStatus: status,
    gridCombinationsEvaluated: candidates.length,
    optimal,
    baseline67,
    lifetimeGainVs67Usd,
    allCandidates: candidates,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

/**
 * FEAT-19: Survivor / First-Death Transition Planner — models § 6013(a)(2) year-of-death MFJ -> Single
 * widow(er) tax penalty + Single IRMAA cliff, § 1014 Common-Law 50% vs § 1014(b)(6) Community-Property
 * 100% step-up, Spousal vs Inherited IRA RMD election, and pre-death MFJ Roth conversion lever.
 */
function evaluateSurvivorTransitionPlan(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, pack } = _resolvePackForPlanner(p, hh, { carryForward: p.carryForwardTaxPack });
  const propertyRegime = String(p.propertyRegime || hh.propertyRegime || 'COMMON_LAW').trim().toUpperCase();
  const isCommunityProp = propertyRegime.includes('COMMUNITY');
  const firstDeathAge = Math.max(55, Math.min(95, parseInt(p.assumedFirstDeathAge, 10) || 78));
  const survivorAge = Math.max(50, Math.min(95, parseInt(p.survivorAgeAtFirstDeath, 10) || (firstDeathAge - 3)));
  const decedentAge = firstDeathAge;
  const hasDependentChild = Boolean(p.hasDependentChild);
  const jointTaxableMv = Math.max(0, parseFloat(p.jointTaxableValueUsd) || 0);
  const jointTaxableBasis = p.jointTaxableBasisUsd !== undefined ? Math.max(0, parseFloat(p.jointTaxableBasisUsd) || 0) : (jointTaxableMv * 0.50);
  const decedentSoloTaxableMv = Math.max(0, parseFloat(p.decedentIndividualTaxableUsd) || 0);
  const decedentSoloTaxableBasis = p.decedentIndividualBasisUsd !== undefined ? Math.max(0, parseFloat(p.decedentIndividualBasisUsd) || 0) : (decedentSoloTaxableMv * 0.50);
  const combinedPreTaxUsd = Math.max(0, parseFloat(p.combinedPreTaxBalanceUsd) || 0);
  const ssSurvivorAnnualUsd = Math.max(0, parseFloat(p.survivorAnnualSsUsd) || 48000);
  const taxableDivIncomeUsd = fromCents(toCents(jointTaxableMv * 0.015));

  // § 1014 Basis Step-Up
  const jointUnrealizedGain = Math.max(0, fromCents(toCents(jointTaxableMv - jointTaxableBasis)));
  const jointStepUpPct = isCommunityProp ? 1.00 : 0.50;
  const jointStepUpUsd = fromCents(toCents(jointUnrealizedGain * jointStepUpPct));
  const soloStepUpUsd = Math.max(0, fromCents(toCents(decedentSoloTaxableMv - decedentSoloTaxableBasis)));
  const totalStepUpBasisAddedUsd = fromCents(toCents(jointStepUpUsd + soloStepUpUsd));

  // RMD on combined pre-tax balance at first death
  const rmdDivisor = IRS_UNIFORM_LIFETIME_DIVISOR[Math.min(95, Math.max(72, survivorAge))] || 24.6;
  const survivorRmdUsd = combinedPreTaxUsd > 0 && survivorAge >= 73 ? fromCents(toCents(combinedPreTaxUsd / rmdDivisor)) : 0;
  const survivorOrdIncome = survivorRmdUsd + taxableDivIncomeUsd + (ssSurvivorAnnualUsd * 0.85);

  const mfjStd = (pack.standardDeduction && pack.standardDeduction.mfj) || 32200;
  const singleStd = (pack.standardDeduction && pack.standardDeduction.single) || 16100;
  const mfjBr = (pack.ordinaryBrackets && pack.ordinaryBrackets.mfj) || [];
  const sngBr = (pack.ordinaryBrackets && pack.ordinaryBrackets.single) || [];

  const mfjFedTax = _calcGlidepathBracketTax(Math.max(0, survivorOrdIncome - mfjStd), mfjBr);
  const singleFedTax = _calcGlidepathBracketTax(Math.max(0, survivorOrdIncome - singleStd), sngBr);
  const mfjIrmaa = survivorAge >= 65 ? _computeAnnualIrmaaSurcharge(survivorOrdIncome, 'mfj', 1) : 0;
  const singleIrmaa = survivorAge >= 65 ? _computeAnnualIrmaaSurcharge(survivorOrdIncome, 'single', 1) : 0;

  const annualWidowFederalTaxDeltaUsd = Math.max(0, fromCents(toCents(singleFedTax - mfjFedTax)));
  const annualWidowIrmaaDeltaUsd = Math.max(0, fromCents(toCents(singleIrmaa - mfjIrmaa)));
  const annualWidowPenaltyUsd = fromCents(toCents(annualWidowFederalTaxDeltaUsd + annualWidowIrmaaDeltaUsd));

  // Spousal Rollover vs Inherited IRA (§ 401(a)(9)(B)(iv))
  const iraElection = survivorAge < 59.5
    ? 'INHERITED_IRA_UNTIL_59_5_THEN_ROLLOVER'
    : (decedentAge < survivorAge ? 'SPOUSAL_INHERITED_RMD_DEFER_TO_DECEDENT_AGE' : 'SPOUSAL_ROLLOVER_TO_OWN_IRA');

  const filingTimeline = hasDependentChild
    ? 'Year of Death: MFJ (§ 6013(a)(2)) -> Years +1/+2: Qualifying Surviving Spouse (§ 2(a)) -> Year +3+: Single'
    : 'Year of Death: MFJ (§ 6013(a)(2)) -> Year +1+: Single (Widow/Widower Penalty Starts)';

  const recExtraMfjRothConvUsd = combinedPreTaxUsd > 500000 ? 60000 : 0;
  const suppressJointLowBasisHarvesting = Math.max(decedentAge, survivorAge) >= (parseInt(getPolicyParam(loadPolicyParams(ss, p.policyParams), 'STEP_UP_SHIELD_START_AGE', 72), 10) || 72);

  const summary = `SURVIVOR STRESS (First death @${firstDeathAge}, ${isCommunityProp ? 'Community § 1014(b)(6)' : 'Common-Law'}): +$${Math.round(annualWidowFederalTaxDeltaUsd).toLocaleString()}/yr Fed Tax + $${Math.round(annualWidowIrmaaDeltaUsd).toLocaleString()}/yr Single IRMAA (RMD $${Math.round(survivorRmdUsd).toLocaleString()}) | § 1014 Step-Up: $${Math.round(totalStepUpBasisAddedUsd).toLocaleString()} | IRA Election: ${iraElection}.`;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary) : { clean: true };

  return {
    taxYear: yrInfo.activeTaxYear,
    propertyRegime: isCommunityProp ? 'COMMUNITY_PROPERTY' : 'COMMON_LAW',
    assumedFirstDeathAge: firstDeathAge,
    survivorAgeAtFirstDeath: survivorAge,
    filingTimeline,
    stepUpBasisAddedUsd: totalStepUpBasisAddedUsd,
    jointStepUpPct,
    survivorRmdUsd,
    survivorMagiUsd: fromCents(toCents(survivorOrdIncome)),
    mfjFedTaxUsd: mfjFedTax,
    singleFedTaxUsd: singleFedTax,
    annualWidowFederalTaxDeltaUsd,
    singleIrmaaUsd: singleIrmaa,
    annualWidowIrmaaDeltaUsd,
    annualWidowPenaltyUsd,
    iraElection,
    recommendedExtraMfjRothConversionUsd: recExtraMfjRothConvUsd,
    suppressJointLowBasisHarvesting,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

function renderSurvivorAndSocialSecurityHtml(params) {
  const p = params || {};
  const surv = p.survivor || evaluateSurvivorTransitionPlan(p);
  const ssOpt = p.ssOptimizer || evaluateSocialSecurityAndTorpedoOptimizer(p);
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; padding:12px; color:#111827; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${esc(CONFIG.VERSION)} &bull; Survivor Transition (§ 1014) &amp; Social Security 9x9 Optimizer (§ 86)</h2>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <h3 style="margin-top:0; font-size:14px; color:#1b365d;">1. First-Death &amp; Widow(er) Tax Penalty Analysis</h3>
        <p style="font-size:12.5px;">${esc(surv.summary)}</p>
        <h3 style="font-size:14px; color:#1b365d;">2. Social Security Claiming (62–70) &amp; § 86 Tax-Torpedo Grid</h3>
        <p style="font-size:12.5px;">${esc(ssOpt.summary)}</p>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, survivor: surv, ssOptimizer: ssOpt, zeroPiiClean: Boolean(leakCheck.clean && surv.zeroPiiClean && ssOpt.zeroPiiClean) };
}

/**
 * FEAT-23: Concentrated / Legacy Position Multi-Year Unwind Scheduler over 0% bracket,
 * LTCG_ANNUAL_BUDGET, FEAT-03 DAF gifting, 2-year IRMAA_{y+2} lookback headroom, and § 1014 step-up hold.
 */
function evaluateConcentratedPositionUnwindPlan(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || {});
  const { yrInfo, pack } = _resolvePackForPlanner(p, hh, { carryForward: p.carryForwardTaxPack });
  const rates = resolveHouseholdTaxRates(hh, pack);
  const pos = p.position || {};
  const ticker = String(pos.ticker || p.ticker || 'CONC_STOCK').trim().toUpperCase();
  const singleNameVol = Math.max(0.05, parseFloat(pos.singleNameVol) || 0.35);
  const targetMaxWeight = Math.max(0.01, Math.min(0.50, parseFloat(p.targetMaxWeight) || 0.05));
  const horizonYears = Math.max(1, Math.min(15, parseInt(p.horizonYears, 10) || 5));
  const startYear = parseInt(p.startYear || yrInfo.activeTaxYear, 10) || 2026;
  const annualDafGoal = Math.max(0, parseFloat(p.annualDafGoal) || 0);
  const ownerAge = p.ownerAge !== undefined ? parseInt(p.ownerAge, 10) : 46;
  const stepUpAge = p.stepUpShieldStartAge !== undefined
    ? parseInt(p.stepUpShieldStartAge, 10)
    : (parseInt(getPolicyParam(policyParams, 'STEP_UP_SHIELD_START_AGE', 72), 10) || 72);
  const stepUpHurdle = parseFloat(getPolicyParam(policyParams, 'STEP_UP_TOLL_HURDLE_PCT', 0.12)) || 0.12;
  const irmaaGuard = p.irmaaGuard !== false;
  const irmaaHeadroomUsd = p.irmaaHeadroomUsd !== undefined ? Math.max(0, parseFloat(p.irmaaHeadroomUsd) || 0) : Infinity;
  const zeroPctRoom = p.useZeroPctBracket ? Math.max(0, parseFloat(p.zeroPctBracketRoomUsd) || 0) : 0;
  const baseLtcgBudget = p.ltcgAnnualBudgetUsd !== undefined
    ? Math.max(0, parseFloat(p.ltcgAnnualBudgetUsd) || 0)
    : (parseFloat(getPolicyParam(policyParams, 'LTCG_ANNUAL_BUDGET', 26600)) || 26600);
  const rawAnnualGainCap = Math.min(Math.max(baseLtcgBudget, zeroPctRoom + baseLtcgBudget), irmaaGuard ? irmaaHeadroomUsd : Infinity);

  let lots = Array.isArray(pos.lots) ? pos.lots.map((l, idx) => {
    const mv = Math.max(0, parseFloat(l.marketValue) || 0);
    const basis = l.costBasis !== undefined ? Math.max(0, parseFloat(l.costBasis) || 0) : (mv * 0.20);
    const gl = fromCents(toCents(mv - basis));
    const daysHeld = l.daysHeld !== undefined ? parseFloat(l.daysHeld) : 600;
    const taxRate = daysHeld > 365 ? (rates.combinedLtcgRate || 0.188) : (rates.combinedOrdRate || 0.278);
    const tollPct = mv > 0 ? ((Math.max(0, gl) * taxRate) / mv) : 0;
    return {
      lotId: l.lotId || `CONC_${idx + 1}`,
      ticker,
      marketValueUsd: mv,
      remainingMv: mv,
      costBasisUsd: basis,
      gainRatio: mv > 0 ? (gl / mv) : 0,
      daysHeld,
      longTerm: daysHeld > 365,
      tollPct
    };
  }) : [];

  if (lots.length === 0 && (parseFloat(p.positionValueUsd) || 0) > 0) {
    const mv = parseFloat(p.positionValueUsd) || 600000;
    const basisPct = p.basisPct !== undefined ? parseFloat(p.basisPct) : 0.20;
    lots.push({
      lotId: `CONC_1_${ticker}`,
      ticker,
      marketValueUsd: mv,
      remainingMv: mv,
      costBasisUsd: fromCents(toCents(mv * basisPct)),
      gainRatio: 1 - basisPct,
      daysHeld: 800,
      longTerm: true,
      tollPct: (1 - basisPct) * (rates.combinedLtcgRate || 0.188)
    });
  }

  const startPositionUsd = lots.reduce((s, l) => fromCents(toCents(s + l.marketValueUsd)), 0);
  const totalPortfolioUsd = Math.max(startPositionUsd, parseFloat(p.totalPortfolioUsd) || (startPositionUsd * 5));
  const startWeight = totalPortfolioUsd > 0 ? Number((startPositionUsd / totalPortfolioUsd).toFixed(4)) : 0;
  const concentrationRiskScore = Number((startWeight * singleNameVol).toFixed(4));
  const targetMaxUsd = fromCents(toCents(totalPortfolioUsd * targetMaxWeight));
  let remainingExcessUsd = Math.max(0, fromCents(toCents(startPositionUsd - targetMaxUsd)));

  // Step-up hold when ownerAge >= STEP_UP_SHIELD_START_AGE
  const heldForStepUpLots = [];
  if (ownerAge >= stepUpAge) {
    for (const l of lots) {
      if (l.tollPct >= stepUpHurdle) {
        heldForStepUpLots.push({ lotId: l.lotId, marketValueUsd: l.marketValueUsd, tollPct: Number((l.tollPct * 100).toFixed(1)), action: 'HOLD_FOR_STEP_UP' });
        l.heldForStepUp = true;
      }
    }
  }

  const schedule = [];
  let totalUnwindTaxUsd = 0;
  let totalDafGiftedUsd = 0;
  let totalSoldUsd = 0;
  let totalGainRealizedUsd = 0;

  for (let y = 0; y < horizonYears; y++) {
    const taxYr = startYear + y;
    const irmaaLookbackYr = taxYr + 2;
    let yrSoldUsd = 0;
    let yrGainUsd = 0;
    let yrTaxUsd = 0;
    let yrDafUsd = 0;

    // 1. Gift highest-gain Long-Term lots to DAF up to annualDafGoal
    if (annualDafGoal > 0 && remainingExcessUsd > 50) {
      let remDaf = Math.min(annualDafGoal, remainingExcessUsd);
      const dafOrder = lots.filter(l => !l.heldForStepUp && l.remainingMv > 10 && l.longTerm && l.gainRatio > 0).sort((a, b) => b.gainRatio - a.gainRatio);
      for (const l of dafOrder) {
        if (remDaf <= 10) break;
        const take = Math.min(l.remainingMv, remDaf);
        l.remainingMv = fromCents(toCents(l.remainingMv - take));
        remDaf = fromCents(toCents(remDaf - take));
        remainingExcessUsd = Math.max(0, fromCents(toCents(remainingExcessUsd - take)));
        yrDafUsd = fromCents(toCents(yrDafUsd + take));
        totalDafGiftedUsd = fromCents(toCents(totalDafGiftedUsd + take));
      }
    }

    // 2. Sell highest-basis (lowest-gain-ratio) lots up to annualGainCap & remainingExcessUsd
    if (remainingExcessUsd > 50 && rawAnnualGainCap > 0) {
      let remGainCap = rawAnnualGainCap;
      const sellOrder = lots.filter(l => !l.heldForStepUp && l.remainingMv > 10).sort((a, b) => a.gainRatio - b.gainRatio);
      for (const l of sellOrder) {
        if (remainingExcessUsd <= 10) break;
        const maxByGain = l.gainRatio > 0 ? (remGainCap / l.gainRatio) : l.remainingMv;
        const take = Math.min(l.remainingMv, remainingExcessUsd, maxByGain);
        if (take <= 10) continue;
        const gain = fromCents(toCents(take * l.gainRatio));
        const effRate = l.longTerm ? (rates.combinedLtcgRate || 0.188) : (rates.combinedOrdRate || 0.278);
        const zeroSlice = zeroPctRoom > 0 ? Math.min(Math.max(0, gain), Math.max(0, zeroPctRoom - yrGainUsd)) : 0;
        const taxableSlice = Math.max(0, gain - zeroSlice);
        const tax = fromCents(toCents(taxableSlice * effRate));

        l.remainingMv = fromCents(toCents(l.remainingMv - take));
        remainingExcessUsd = Math.max(0, fromCents(toCents(remainingExcessUsd - take)));
        remGainCap = Math.max(0, fromCents(toCents(remGainCap - gain)));
        yrSoldUsd = fromCents(toCents(yrSoldUsd + take));
        yrGainUsd = fromCents(toCents(yrGainUsd + gain));
        yrTaxUsd = fromCents(toCents(yrTaxUsd + tax));
        totalSoldUsd = fromCents(toCents(totalSoldUsd + take));
        totalGainRealizedUsd = fromCents(toCents(totalGainRealizedUsd + gain));
        totalUnwindTaxUsd = fromCents(toCents(totalUnwindTaxUsd + tax));
      }
    }

    schedule.push({
      taxYear: taxYr,
      irmaaLookbackImpactYear: irmaaLookbackYr,
      sellProceedsUsd: yrSoldUsd,
      realizedGainUsd: yrGainUsd,
      estimatedTaxUsd: yrTaxUsd,
      dafGiftUsd: yrDafUsd,
      endWeightPct: Number(((totalPortfolioUsd > 0 ? ((lots.reduce((s, l) => s + l.remainingMv, 0)) / totalPortfolioUsd) : 0) * 100).toFixed(1))
    });
  }

  const endPositionUsd = lots.reduce((s, l) => fromCents(toCents(s + l.remainingMv)), 0);
  const endWeight = totalPortfolioUsd > 0 ? Number((endPositionUsd / totalPortfolioUsd).toFixed(4)) : 0;
  const totalLumpGain = lots.reduce((s, l) => s + Math.max(0, l.marketValueUsd - l.costBasisUsd), 0);
  const immediateLumpSaleTaxUsd = fromCents(toCents(totalLumpGain * ((rates.combinedLtcgRate || 0.188) + 0.038)));
  const lifetimeTaxSavedUsd = fromCents(toCents(immediateLumpSaleTaxUsd - totalUnwindTaxUsd));

  const summary = `UNWIND PLAN (${ticker}, ${(startWeight * 100).toFixed(1)}% -> ${(endWeight * 100).toFixed(1)}%, VolScore ${concentrationRiskScore}): ${schedule.length}yr schedule (Sell $${Math.round(totalSoldUsd).toLocaleString()} + DAF $${Math.round(totalDafGiftedUsd).toLocaleString()}, HeldStepUp=${heldForStepUpLots.length}) | Unwind Tax $${Math.round(totalUnwindTaxUsd).toLocaleString()} vs $${Math.round(immediateLumpSaleTaxUsd).toLocaleString()} lump sale | Wash Rule: Block open-market ${ticker} buys +/-30d of any loss lot.`;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary) : { clean: true };

  return {
    ticker,
    startPositionUsd,
    endPositionUsd,
    startWeightPct: Number((startWeight * 100).toFixed(1)),
    endWeightPct: Number((endWeight * 100).toFixed(1)),
    targetMaxWeightPct: Number((targetMaxWeight * 100).toFixed(1)),
    concentrationRiskScore,
    heldForStepUpCount: heldForStepUpLots.length,
    heldForStepUpLots,
    totalSoldUsd,
    totalDafGiftedUsd,
    totalGainRealizedUsd,
    totalUnwindTaxUsd,
    immediateLumpSaleTaxUsd,
    lifetimeTaxSavedUsd,
    washRuleAdvisory: `FEAT-08 / ENH-B8: Avoid purchasing ${ticker} (or RSU auto-sell/buy overlap) within 30 days of any loss disposal.`,
    schedule,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

function renderConcentratedUnwindHtml(params) {
  const plan = (params && Array.isArray(params.schedule)) ? params : evaluateConcentratedPositionUnwindPlan(params || {});
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rows = (plan.schedule || []).map(r => `
    <tr>
      <td style="padding:5px 8px; border:1px solid #d1d5db;"><strong>${r.taxYear}</strong> (IRMAA ${r.irmaaLookbackImpactYear})</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(r.sellProceedsUsd).toLocaleString()}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(r.realizedGainUsd).toLocaleString()}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(r.dafGiftUsd).toLocaleString()}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">$${Math.round(r.estimatedTaxUsd).toLocaleString()}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">${r.endWeightPct}%</td>
    </tr>
  `).join('');
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; padding:12px; color:#111827; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${esc(CONFIG.VERSION)} &bull; Concentrated Position Unwind Scheduler (${esc(plan.ticker)})</h2>
        <div style="font-size:12px; opacity:0.9;">Weight ${plan.startWeightPct}% &rarr; ${plan.endWeightPct}% &bull; Held for § 1014 Step-Up: ${plan.heldForStepUpCount} lot(s)</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        <p style="font-size:12.5px; margin-top:0;">${esc(plan.summary)}</p>
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:5px 8px; text-align:left;">Year (IRMAA+2)</th><th style="padding:5px 8px; text-align:right;">Sell Proceeds</th><th style="padding:5px 8px; text-align:right;">Gain</th><th style="padding:5px 8px; text-align:right;">DAF Gift</th><th style="padding:5px 8px; text-align:right;">Est Tax</th><th style="padding:5px 8px; text-align:right;">End Wt</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, plan, zeroPiiClean: Boolean(leakCheck.clean && plan.zeroPiiClean) };
}

/**
 * LLM-13: Multi-Variable Tax-Cliff Trade-Off Grid Engine.
 * Evaluates incremental $5k steps of Roth Conversion or LTCG Harvest across ordinary brackets,
 * 0% LTCG headroom, 3.8% NIIT, ACA 400% FPL cliff, Medicare IRMAA tiers, Sec 199A QBI phaseout,
 * and IRC Sec 86 Social Security provisional-income torpedo using official 2026/2027 tax packs.
 */
function evaluateTaxCliffTradeoffGrid(params) {
  const p = params || {};
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : {}), p.householdConfig || p.householdCfg || {});
  const { yrInfo, resolvedTp, pack } = _resolvePackForPlanner(p, hh);
  if (resolvedTp.paused && !p.taxPack) {
    return {
      status: 'PAUSED_MISSING_TAX_PACK',
      taxPackPaused: true,
      taxYear: yrInfo.activeTaxYear,
      packId: resolvedTp.packId || 'MISSING',
      warning: resolvedTp.bannerWarning || `Statutory tax pack missing for ${yrInfo.activeTaxYear}`,
      rows: [],
      frontierSummary: {},
      summary: `Paused: Statutory Tax Pack for ${yrInfo.activeTaxYear} is not available yet.`
    };
  }

  const status = String(p.filingStatus || hh.filingStatus || 'mfj').toLowerCase();
  const stateCode = String(p.stateOfResidence || hh.stateOfResidence || 'TX').toUpperCase();
  const actionMode = String(p.actionMode || 'ROTH_CONVERSION').trim().toUpperCase() === 'LTCG_HARVEST' ? 'LTCG_HARVEST' : 'ROTH_CONVERSION';
  const baseOrdAgi = Math.max(0, parseFloat(p.projectedOrdinaryAgi !== undefined ? p.projectedOrdinaryAgi : (hh.projectedMagi || 80000)) || 0);
  const taxExemptInt = Math.max(0, parseFloat(p.taxExemptInterest) || 0);
  const ssGrossAnnual = Math.max(0, parseFloat(p.ssGrossAnnualBenefitUsd) || 0);
  const enrolledAca = Boolean(p.enrolledInAcaMarketplace || p.enrolledInAcaPre65);
  const isSstb = p.isSstb !== undefined ? Boolean(p.isSstb) : true;
  const maxOwnerAge = Array.isArray(hh.investors) && hh.investors.length > 0
    ? Math.max(...hh.investors.map(inv => inv.ageAtYearEnd || inv.age || 0))
    : 52;
  const irmaaGateActive = p.checkIrmaa !== undefined ? Boolean(p.checkIrmaa) : (maxOwnerAge >= 63);

  const minUsd = Math.max(0, parseFloat(p.minUsd) || 0);
  const maxUsd = Math.max(minUsd, parseFloat(p.maxUsd !== undefined ? p.maxUsd : 100000) || 100000);
  const stepUsd = Math.max(1000, parseFloat(p.stepUsd) || 5000);

  const stdDed = ((pack.standardDeduction && pack.standardDeduction[status]) || 32200) +
    ((Array.isArray(hh.investors) ? hh.investors.filter(i => (i.ageAtYearEnd || i.age || 0) >= 65).length : 0) * ((pack.senior65AddOnPerPerson && pack.senior65AddOnPerPerson[status]) || 0));
  const ordBrackets = (pack.ordinaryBrackets && pack.ordinaryBrackets[status]) || pack.ordinaryBrackets.mfj;
  const ltcgBrackets = (pack.ltcgBrackets && pack.ltcgBrackets[status]) || pack.ltcgBrackets.mfj;
  const zeroPctTop = (ltcgBrackets[0] && ltcgBrackets[0].upTo) || 98900;
  const stateProf = (pack.states && pack.states[stateCode]) || { ordRate: 0, ltcgRate: 0 };
  const niitThresh = (pack.niit && pack.niit.threshold && pack.niit.threshold[status]) || 250000;
  const niitRateVal = (pack.niit && pack.niit.rate) || 0.038;
  const qbiThresh = (pack.sec199A && pack.sec199A.threshold && pack.sec199A.threshold[status]) || 403500;
  const qbiPhaseSpan = status === 'mfj' ? 150000 : 75000;
  const aca400Ceiling = ((pack.cliffs && pack.cliffs.fpl100BaseConus) || 15650) * 4 +
    Math.max(0, ((p.householdSize || (Array.isArray(hh.investors) ? hh.investors.length : 2)) - 1)) * ((pack.cliffs && pack.cliffs.fpl100PerAdditionalPerson) || 5500) * 4;
  const irmaaTier1 = (pack.cliffs && pack.cliffs.irmaaTier1Magi && pack.cliffs.irmaaTier1Magi[status]) || 218000;
  const ssBase1 = status === 'mfj' ? 32000 : 25000;
  const ssBase2 = status === 'mfj' ? 44000 : 34000;

  const _computeBracketTax = (ordTaxable, ltcgTaxable) => {
    let ordTax = 0;
    let prev = 0;
    let topOrdRate = ordBrackets[0].rate;
    for (const b of ordBrackets) {
      const cap = (b.upTo === null || b.upTo === undefined) ? Infinity : b.upTo;
      if (ordTaxable > prev) {
        const slice = Math.min(ordTaxable, cap) - prev;
        ordTax += slice * b.rate;
        topOrdRate = b.rate;
      }
      prev = cap;
      if (ordTaxable <= cap) break;
    }
    let cgTax = 0;
    let cgPrev = ordTaxable;
    let topCgRate = ltcgBrackets[0].rate;
    const totalTaxable = ordTaxable + ltcgTaxable;
    for (const b of ltcgBrackets) {
      const cap = (b.upTo === null || b.upTo === undefined) ? Infinity : b.upTo;
      if (totalTaxable > cgPrev && cap > cgPrev) {
        const slice = Math.min(totalTaxable, cap) - cgPrev;
        cgTax += Math.max(0, slice) * b.rate;
        topCgRate = b.rate;
        cgPrev = Math.min(totalTaxable, cap);
      }
      if (totalTaxable <= cap) break;
    }
    if (ltcgTaxable <= 0) {
      topCgRate = ltcgBrackets.find(b => b.upTo === null || b.upTo === undefined || ordTaxable <= b.upTo).rate;
    }
    return { totalFedTax: ordTax + cgTax, topOrdRate, topCgRate };
  };

  const baseOrdTaxable = Math.max(0, baseOrdAgi - stdDed);
  const baseTaxObj = _computeBracketTax(baseOrdTaxable, 0);
  const baseAgiTotal = baseOrdAgi + taxExemptInt;
  const baseNiit = Math.max(0, baseAgiTotal - niitThresh) * 0 * niitRateVal; // 0 investment income at base step

  const rows = [];
  for (let sAmt = minUsd; sAmt <= maxUsd && rows.length < 41; sAmt += stepUsd) {
    const addedOrd = actionMode === 'ROTH_CONVERSION' ? sAmt : 0;
    const addedCg = actionMode === 'LTCG_HARVEST' ? sAmt : 0;
    const resAgi = baseOrdAgi + addedOrd + addedCg;
    const ordTaxable = Math.max(0, baseOrdAgi + addedOrd - stdDed);
    const cgTaxable = actionMode === 'LTCG_HARVEST'
      ? Math.max(0, Math.min(addedCg, baseOrdAgi + addedCg - stdDed - ordTaxable))
      : 0;
    const resTaxable = Math.max(0, resAgi - stdDed);
    const fedObj = _computeBracketTax(ordTaxable, cgTaxable);

    const magiForNiit = resAgi + taxExemptInt;
    const niitApplies = magiForNiit > niitThresh;
    const niitTaxUsd = (actionMode === 'LTCG_HARVEST' && niitApplies)
      ? Math.min(cgTaxable, Math.max(0, magiForNiit - niitThresh)) * niitRateVal
      : 0;
    const stateTaxUsd = (addedOrd * (stateProf.ordRate || 0)) + (cgTaxable * (stateProf.ltcgRate || 0));
    const totalTaxAtStep = fedObj.totalFedTax + niitTaxUsd + stateTaxUsd;
    const incrementalTaxUsd = Number(Math.max(0, totalTaxAtStep - baseTaxObj.totalFedTax - baseNiit).toFixed(2));
    const effectiveStepTaxRate = sAmt > 0 ? Number(((incrementalTaxUsd / sAmt) * 100).toFixed(2)) : 0;

    const zeroPctRoomRem = Math.max(0, zeroPctTop - resTaxable);
    const acaBreached = (resAgi + taxExemptInt) > aca400Ceiling;
    const irmaaBreached = (resAgi + taxExemptInt) > irmaaTier1;
    const qbiZone = !isSstb
      ? 'FULL_20PCT_NON_SSTB'
      : (resTaxable <= qbiThresh ? 'BELOW_CLIFF_FULL_QBI' : (resTaxable < qbiThresh + qbiPhaseSpan ? 'PHASEOUT_ZONE' : 'PHASED_OUT'));
    const provisionalInc = baseOrdAgi + addedOrd + addedCg + taxExemptInt + 0.5 * ssGrossAnnual;
    const ssTorpedoActive = ssGrossAnnual > 0 && provisionalInc > ssBase1;

    const cliffsCrossed = [];
    if (resTaxable > zeroPctTop && baseOrdTaxable <= zeroPctTop) cliffsCrossed.push('0%_LTCG_CEILING');
    if (acaBreached) cliffsCrossed.push(enrolledAca ? 'ACA_400_FPL_ACTIVE' : 'ACA_400_FPL_REF');
    if (irmaaBreached) cliffsCrossed.push(irmaaGateActive ? 'IRMAA_TIER1_ACTIVE' : 'IRMAA_TIER1_REF');
    if (qbiZone === 'PHASEOUT_ZONE') cliffsCrossed.push('SEC_199A_QBI_PHASEOUT');
    if (niitApplies) cliffsCrossed.push('NIIT_3.8PCT');
    if (ssTorpedoActive && provisionalInc <= ssBase2) cliffsCrossed.push('SEC_86_SS_50PCT_ZONE');
    if (ssTorpedoActive && provisionalInc > ssBase2) cliffsCrossed.push('SEC_86_SS_85PCT_TORPEDO');

    rows.push({
      stepAmountUsd: sAmt,
      resultingAgiUsd: Number(resAgi.toFixed(2)),
      resultingTaxableIncomeUsd: Number(resTaxable.toFixed(2)),
      marginalFedOrdRatePct: Number((fedObj.topOrdRate * 100).toFixed(1)),
      marginalFedLtcgRatePct: Number((fedObj.topCgRate * 100).toFixed(1)),
      stateRatePct: Number((((actionMode === 'ROTH_CONVERSION' ? stateProf.ordRate : stateProf.ltcgRate) || 0) * 100).toFixed(2)),
      niitApplies,
      incrementalTaxUsd,
      effectiveStepTaxRatePct: effectiveStepTaxRate,
      zeroPctLtcgRoomRemainingUsd: Number(zeroPctRoomRem.toFixed(2)),
      aca400FplCeilingUsd: aca400Ceiling,
      acaCliffBreached: acaBreached,
      irmaaTier1CeilingUsd: irmaaTier1,
      irmaaCliffBreached: irmaaBreached,
      sec199AQbiZone: qbiZone,
      ssTorpedoActive,
      cliffsCrossed
    });
  }

  const lastZeroLtcgRow = rows.slice().reverse().find(r => r.resultingTaxableIncomeUsd <= zeroPctTop) || rows[0];
  const lastAcaSafeRow = rows.slice().reverse().find(r => !r.acaCliffBreached) || null;
  const lastIrmaaSafeRow = rows.slice().reverse().find(r => !r.irmaaCliffBreached) || null;
  const lastQbiFullRow = rows.slice().reverse().find(r => r.sec199AQbiZone === 'BELOW_CLIFF_FULL_QBI') || null;

  const frontierSummary = {
    actionMode,
    taxYear: pack.taxYear,
    packId: pack.packId,
    maxZeroPctLtcgStepUsd: lastZeroLtcgRow ? lastZeroLtcgRow.stepAmountUsd : 0,
    maxBeforeAcaCliffUsd: lastAcaSafeRow ? lastAcaSafeRow.stepAmountUsd : 0,
    maxBeforeIrmaaTier1Usd: lastIrmaaSafeRow ? lastIrmaaSafeRow.stepAmountUsd : 0,
    maxBeforeQbiPhaseoutUsd: lastQbiFullRow ? lastQbiFullRow.stepAmountUsd : 0,
    aca400FplCeilingUsd: aca400Ceiling,
    irmaaTier1CeilingUsd: irmaaTier1,
    qbiThresholdUsd: qbiThresh,
    zeroPctLtcgCeilingUsd: zeroPctTop
  };

  const summary = `Tax-Cliff Trade-Off Grid (${pack.packId} | ${actionMode}, $${stepUsd.toLocaleString()} steps from $${baseOrdAgi.toLocaleString()} AGI): max <= ACA 400% FPL ($${aca400Ceiling.toLocaleString()}) is $${frontierSummary.maxBeforeAcaCliffUsd.toLocaleString()}; max <= IRMAA T1 ($${irmaaTier1.toLocaleString()}) is $${frontierSummary.maxBeforeIrmaaTier1Usd.toLocaleString()}; max 0% LTCG room is $${frontierSummary.maxZeroPctLtcgStepUsd.toLocaleString()}.`;
  return {
    status: 'OK',
    taxPackPaused: false,
    taxYear: pack.taxYear,
    packId: pack.packId,
    actionMode,
    filingStatus: status,
    stateCode,
    baseOrdinaryAgiUsd: baseOrdAgi,
    stepUsd,
    rowCount: rows.length,
    rows,
    frontierSummary,
    summary
  };
}

/**
 * LLM-20 (Wave D): Annual Value, Fee-Savings & Tax-Alpha Report
 * Quantifies dollars & basis-points saved across Advisory Fee Avoidance (vs 25 bps Robo & 85 bps Trad Advisor),
 * Harvested TLH / IRC § 1211+1222 tax savings, Bidirectional Asset Location (Ordinary Bond Shield + § 901 FTC),
 * and Portfolio Hygiene / Execution Discipline while strictly excluding Emergency_Reserve and outsideNetWorthUsd.
 */
function evaluateAnnualValueAndTaxAlphaReport(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const hh = Object.assign({}, (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG), p.householdCfg || p.householdConfig || {});
  const { yrInfo, pack } = _resolvePackForPlanner(p, hh, { carryForward: true });
  const rates = resolveHouseholdTaxRates(hh, pack);
  const taxYear = parseInt(yrInfo.activeTaxYear, 10) || 2026;

  let accounts = Array.isArray(p.accounts) ? p.accounts : [];
  let holdings = Array.isArray(p.holdings) ? p.holdings : [];
  let txns = Array.isArray(p.txns) ? p.txns : [];
  if (ss) {
    if (!accounts.length && typeof _getRegisteredAccounts === 'function') {
      const aSh = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
      if (aSh) accounts = _getRegisteredAccounts(aSh);
    }
    if (!holdings.length && typeof _getLiveHoldings === 'function') {
      const hSh = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
      if (hSh) holdings = _getLiveHoldings(hSh);
    }
    if (!txns.length && typeof _getRecentTransactions === 'function') {
      const tSh = ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
      if (tSh) txns = _getRecentTransactions(tSh);
    }
  }
  if (!accounts.length && typeof resolveActiveAccountsConfig === 'function') {
    accounts = resolveActiveAccountsConfig(p.propsStore ? { propsStore: p.propsStore } : undefined);
  }

  let investableAumUsd = 0;
  let emergencyReserveUsd = 0;
  let qualifiedBondMvUsd = 0;
  let taxableIntlMvUsd = 0;
  const bondTickers = new Set(['SCHR', 'SCHP', 'BND', 'AGG', 'VGIT', 'TIPS', 'VTEB', 'MUB']);
  const intlTickers = new Set(['VXUS', 'IXUS', 'AVDV', 'DISV', 'VEA', 'VWO', 'SCHF', 'IEFA', 'SPDW', 'SPEM', 'FNDC']);

  for (const h of (holdings || [])) {
    if (!h) continue;
    const mv = Math.max(0, parseFloat(h.marketValue) || 0);
    if (mv <= 0) continue;
    const bkt = normalizeTaxBucket(h.taxBucket || 'Taxable');
    if (bkt === 'Emergency_Reserve') {
      emergencyReserveUsd = fromCents(toCents(emergencyReserveUsd + mv));
      continue;
    }
    investableAumUsd = fromCents(toCents(investableAumUsd + mv));
    const tkr = String(h.ticker || '').trim().toUpperCase();
    const slotId = String(h.slotId || '').trim().toUpperCase();
    if ((bkt === 'Tax-Deferred' || bkt === 'Tax-Free') && (bondTickers.has(tkr) || slotId.startsWith('FI_'))) {
      qualifiedBondMvUsd = fromCents(toCents(qualifiedBondMvUsd + mv));
    }
    if (bkt === 'Taxable' && (intlTickers.has(tkr) || slotId.startsWith('EQ_INTL'))) {
      taxableIntlMvUsd = fromCents(toCents(taxableIntlMvUsd + mv));
    }
  }

  const roboFeeBps = Math.max(0, parseFloat(p.roboFeeBps !== undefined ? p.roboFeeBps : getPolicyParam(policyParams, 'ROBO_BENCHMARK_FEE_BPS', 25)) || 25);
  const traditionalAdvisorFeeBps = Math.max(0, parseFloat(p.traditionalAdvisorFeeBps) || 85);
  const annualVsRoboUsd = fromCents(toCents(investableAumUsd * (roboFeeBps / 10000)));
  const annualVsTraditionalAdvisorUsd = fromCents(toCents(investableAumUsd * (traditionalAdvisorFeeBps / 10000)));
  const tenYearCompoundedVsRoboUsd = fromCents(toCents(annualVsRoboUsd * ((Math.pow(1.06, 10) - 1) / 0.06)));

  const tlhLedger = typeof computeAnnualTlhAndTaxAlphaLedger === 'function'
    ? computeAnnualTlhAndTaxAlphaLedger({ taxYear, txns, householdCfg: hh, taxPack: pack, priorCarryforwardLoss: p.priorCarryforwardLoss })
    : { totalLossesHarvested: 0, estimatedTaxDollarsSaved: 0, ordinaryOffsetUsed: 0, carryforwardToNextYear: 0, washSaleDisallowed: 0 };

  const bondShieldAnnualUsd = fromCents(toCents(qualifiedBondMvUsd * 0.041 * (rates.combinedOrdDivRate || 0.278)));
  const foreignTaxCreditPreservedUsd = fromCents(toCents(taxableIntlMvUsd * 0.0022));
  const totalAssetLocationAlphaUsd = fromCents(toCents(bondShieldAnnualUsd + foreignTaxCreditPreservedUsd));

  const hygiene = typeof evaluatePortfolioHygieneAudit === 'function'
    ? evaluatePortfolioHygieneAudit({ accounts, holdings, txns, policyParams })
    : { totalAnnualizedDragUsd: 0 };
  const fillAttr = typeof evaluateTicketToFillAttribution === 'function'
    ? evaluateTicketToFillAttribution({ accounts, txns, policyParams, portfolioAumUsd: investableAumUsd, asOfDate: p.asOfDate })
    : { matchedCount: 0, offPlanCount: 0, avgShortfallBps: 0 };

  const estimatedTaxSavedUsd = Number(tlhLedger.estimatedTaxDollarsSaved || 0);
  const totalAnnualValueDeliveredUsd = fromCents(toCents(annualVsRoboUsd + estimatedTaxSavedUsd + totalAssetLocationAlphaUsd));
  const effectiveValueBps = investableAumUsd > 0
    ? Number(((totalAnnualValueDeliveredUsd / investableAumUsd) * 10000).toFixed(1))
    : 0;

  const summary = `ANNUAL VALUE & TAX-ALPHA REPORT (${taxYear} | ${pack.packId}): Investable AUM $${Math.round(investableAumUsd).toLocaleString()} -> Total Value Delivered ~$${Math.round(totalAnnualValueDeliveredUsd).toLocaleString()}/yr (${effectiveValueBps} bps): $${Math.round(annualVsRoboUsd).toLocaleString()} vs ${roboFeeBps}bps Robo ($${Math.round(tenYearCompoundedVsRoboUsd).toLocaleString()} 10y @ 6%), $${Math.round(estimatedTaxSavedUsd).toLocaleString()} TLH tax saved, $${Math.round(totalAssetLocationAlphaUsd).toLocaleString()} asset-location shield.`;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary) : { clean: true };

  return {
    status: 'OK',
    taxYear,
    packId: pack.packId,
    investableAumUsd,
    emergencyReserveUsd,
    totalAnnualValueDeliveredUsd,
    effectiveValueBps,
    feeSavings: {
      roboFeeBps,
      traditionalAdvisorFeeBps,
      annualVsRoboUsd,
      annualVsTraditionalAdvisorUsd,
      tenYearCompoundedVsRoboUsd
    },
    taxLossHarvesting: {
      totalLossesHarvestedUsd: Number(tlhLedger.totalLossesHarvested || 0),
      estimatedTaxSavedUsd,
      ordinaryOffsetUsedUsd: Number(tlhLedger.ordinaryOffsetUsed || 0),
      carryforwardToNextYearUsd: Number(tlhLedger.carryforwardToNextYear || 0),
      washSaleDisallowedUsd: Number(tlhLedger.washSaleDisallowed || 0)
    },
    assetLocationAlpha: {
      qualifiedBondMvUsd,
      taxableIntlMvUsd,
      bondShieldAnnualUsd,
      foreignTaxCreditPreservedUsd,
      totalAssetLocationAlphaUsd
    },
    hygieneAndExecution: {
      remainingAvoidableDragUsd: Number(hygiene.totalAnnualizedDragUsd || 0),
      matchedFillCount: Number(fillAttr.matchedCount || 0),
      offPlanCount: Number(fillAttr.offPlanCount || 0),
      avgShortfallBps: Number(fillAttr.avgShortfallBps || 0)
    },
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

/**
 * Renders Zero-PII HTML Modal for LLM-20 Annual Value, Fee-Savings & Tax-Alpha Report.
 */
function renderAnnualValueAndTaxAlphaHtml(params) {
  const rpt = evaluateAnnualValueAndTaxAlphaReport(params);
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;padding:12px;color:#0f172a;font-size:12px;">
      <div style="background:#1b365d;color:#fff;padding:10px 14px;border-radius:6px;margin-bottom:10px;">
        <div style="font-size:15px;font-weight:bold;">Annual Value, Fee-Savings &amp; Tax-Alpha Report (${esc(rpt.taxYear)} | ${esc(rpt.packId)})</div>
        <div style="font-size:11px;opacity:0.9;">Investable AUM: $${Math.round(rpt.investableAumUsd).toLocaleString()} (Emergency Reserve &amp; Outside Net Worth excluded)</div>
      </div>
      <div style="background:#f0fdf4;border:1px solid #86efac;border-left:5px solid #16a34a;border-radius:5px;padding:10px;margin-bottom:10px;">
        <div style="font-size:18px;font-weight:bold;color:#14532d;">~$${Math.round(rpt.totalAnnualValueDeliveredUsd).toLocaleString()}/yr Value Delivered (${rpt.effectiveValueBps} bps)</div>
        <div style="font-size:11px;color:#166534;">10-Year Compounded Advisory Fee Savings (vs ${rpt.feeSavings.roboFeeBps} bps Robo @ 6%): <strong>$${Math.round(rpt.feeSavings.tenYearCompoundedVsRoboUsd).toLocaleString()}</strong></div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
        <thead><tr style="background:#f1f5f9;text-align:left;"><th style="padding:6px;">Value Pillar</th><th style="padding:6px;">Basis / Scope</th><th style="padding:6px;">Annual Impact</th></tr></thead>
        <tbody>
          <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;"><strong>1. Advisory Fee Avoidance</strong></td><td style="padding:6px;border-bottom:1px solid #e2e8f0;">vs ${rpt.feeSavings.roboFeeBps} bps Robo (Trad ${rpt.feeSavings.traditionalAdvisorFeeBps} bps: $${Math.round(rpt.feeSavings.annualVsTraditionalAdvisorUsd).toLocaleString()}/yr)</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;font-weight:bold;color:#15803d;">$${Math.round(rpt.feeSavings.annualVsRoboUsd).toLocaleString()}</td></tr>
          <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;"><strong>2. TLH &amp; Wash-Sale Shield</strong></td><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Harvested $${Math.round(rpt.taxLossHarvesting.totalLossesHarvestedUsd).toLocaleString()} &bull; Disallowed $${Math.round(rpt.taxLossHarvesting.washSaleDisallowedUsd).toLocaleString()}</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;font-weight:bold;color:#15803d;">$${Math.round(rpt.taxLossHarvesting.estimatedTaxSavedUsd).toLocaleString()}</td></tr>
          <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;"><strong>3. Asset Location Alpha</strong></td><td style="padding:6px;border-bottom:1px solid #e2e8f0;">$${Math.round(rpt.assetLocationAlpha.qualifiedBondMvUsd).toLocaleString()} Bonds in IRA + $${Math.round(rpt.assetLocationAlpha.taxableIntlMvUsd).toLocaleString()} Intl &sect;901 FTC</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;font-weight:bold;color:#15803d;">$${Math.round(rpt.assetLocationAlpha.totalAssetLocationAlphaUsd).toLocaleString()}</td></tr>
          <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;"><strong>4. Hygiene &amp; Fills</strong></td><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Matched fills: ${rpt.hygieneAndExecution.matchedFillCount} &bull; Off-plan: ${rpt.hygieneAndExecution.offPlanCount}</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Drag: $${Math.round(rpt.hygieneAndExecution.remainingAvoidableDragUsd).toLocaleString()}/yr</td></tr>
        </tbody>
      </table>
    </div>
  `;
  const cleanHtml = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(html) : html;
  const leak = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(cleanHtml) : { clean: true };
  return { html: cleanHtml, report: rpt, zeroPiiClean: Boolean(rpt.zeroPiiClean && leak.clean) };
}




