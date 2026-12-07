/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 2: Monthly Contribution & Section 8 Location Cascade Engine
 *
 * Implements Section 4.1 & 4.2 of IPS v1.4.8 Specification:
 * - Phase 0 Hard Gate Enforcement (T1: blocks orders if account gate != CLEARED)
 * - 5-Tier Monthly Surplus Funding Cascade (T12)
 * - Bidirectional Section 8 Location & Overflow Cascade (Taxable 51.1% + Trad <-> Roth/HSA)
 * - Account-Constrained Gap-Proportional Allocation Formula
 * - Section 9 30-Day Post-Harvest Split-Slot Routing (T4) & Underwater Lot <= -5% Partner Routing (T6)
 * - Live GOOGLEFINANCE Price Lookup + Schwab Whole-Share FLOOR Rounding & Persistent Residual Carry (T9)
 * - 5-Business-Day Deployment Clock
 */

function runMonthlyContributionEngine(depositAmount, targetAccountId, mockContext) {
  const ss = mockContext ? null : SpreadsheetApp.getActiveSpreadsheet();
  const holdingsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const accountsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  const engineSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.REBALANCE_CONTRIB_ENGINE);
  const txnsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
  const ui = mockContext ? null : SpreadsheetApp.getUi();

  const accounts = mockContext ? mockContext.accounts : _getRegisteredAccounts(accountsSheet);
  const targetAccount = accounts.find(a => a.accountId === targetAccountId);
  if (!targetAccount) {
    if (ui) ui.alert('Error', `Account ${targetAccountId} not found in Accounts Master.`, ui.ButtonSet.OK);
    return { blocked: true, reason: `ACCOUNT_NOT_FOUND: ${targetAccountId}`, orders: [] };
  }

  // 1. Enforce Phase 0 Hard Gate (T1)
  const isPhase0Cleared = targetAccount.phase0Cleared !== undefined
    ? Boolean(targetAccount.phase0Cleared)
    : Boolean(targetAccount.specIdActive && targetAccount.dripDisabled && targetAccount.autoEtfBuysDisabled && targetAccount.planMenuCleared && targetAccount.history30dLogged);
  if (!isPhase0Cleared) {
    const blockReason = `PHASE 0 HARD GATE LOCKED ON ${targetAccountId} (Verify SpecID, DRIP=OFF, Auto-ETF-Buys=OFF, Plan Menu & 30d History)`;
    if (engineSheet) {
      engineSheet.getRange('A13:K20').clearContent();
      engineSheet.getRange(13, 1, 1, 11).setValues([[
        targetAccountId, 'BLOCKED', 'BLOCKED', blockReason, 0, 0, 0, 0, 0, 0, blockReason
      ]]);
    }
    if (ui) ui.alert('Phase 0 Hard Gate Locked', blockReason, ui.ButtonSet.OK);
    return { blocked: true, reason: blockReason, orders: [] };
  }

  const holdings = mockContext ? mockContext.holdings : _getLiveHoldings(holdingsSheet);
  const txns = mockContext
    ? (mockContext.txns || [])
    : (typeof _getRecentTransactions === 'function' ? _getRecentTransactions(txnsSheet) : []);

  // 2. Retrieve Prior Carried Cash Residual (r_{a, t-1})
  const priorResidual = (mockContext && mockContext.priorResidual !== undefined)
    ? (parseFloat(mockContext.priorResidual) || 0)
    : _getCarriedCashResidual(targetAccountId, engineSheet);

  const deployableCash = (parseFloat(depositAmount) || 0) + priorResidual;
  const isPhase4Active = (mockContext && mockContext.isPhase4Active !== undefined)
    ? Boolean(mockContext.isPhase4Active)
    : (ss && typeof _getPolicyParamBoolean === 'function' ? _getPolicyParamBoolean(ss, 'PHASE4_ACTIVE', false) : false);

  const plan = generateAccountConstrainedOrders({
    depositAmount: parseFloat(depositAmount) || 0,
    priorResidual: priorResidual,
    deployableCash: deployableCash,
    targetAccount: targetAccount,
    holdings: holdings,
    txns: txns,
    isPhase4Active: isPhase4Active,
    policyParams: mockContext && mockContext.policyParams ? mockContext.policyParams : null,
    partnerVerification: mockContext && mockContext.partnerVerification ? mockContext.partnerVerification : null,
    strategyMatrix: mockContext && mockContext.strategyMatrix ? mockContext.strategyMatrix : null,
    archetypeId: mockContext && mockContext.archetypeId ? mockContext.archetypeId : null,
    prices: mockContext && mockContext.prices ? mockContext.prices : null,
    quotes: mockContext && mockContext.quotes ? mockContext.quotes : null,
    asOfDate: mockContext && mockContext.asOfDate ? mockContext.asOfDate : null,
    ss: ss
  });

  // Persist new residual cash carry-forward for whole-share accounts (Schwab)
  if (!mockContext) {
    _saveCarriedCashResidual(targetAccountId, plan.residualCash);
  }

  if (engineSheet) {
    _writeOrdersToSheet(engineSheet, plan.orders, depositAmount, priorResidual, plan.residualCash, targetAccountId, plan.safetyCheck);
  }

  if (ui) {
    const deadlineDate = _addBusinessDays(new Date(), 5);
    const deadlineStr = Utilities.formatDate(deadlineDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    let summaryMsg = `Generated monthly orders for ${targetAccountId}:\n`;
    summaryMsg += `New Deposit: $${Number(depositAmount).toFixed(2)} + Carried Residual: $${priorResidual.toFixed(2)} = $${deployableCash.toFixed(2)} Deployable\n\n`;
    plan.orders.forEach(o => {
      summaryMsg += `• BUY ${o.shares} shs of ${o.ticker} (~$${o.orderDollars.toFixed(2)}) [${o.reason}]\n`;
    });
    summaryMsg += `\nTotal Invested: $${plan.totalAllocated.toFixed(2)}`;
    summaryMsg += `\nNew Residual Cash Carried Forward: $${plan.residualCash.toFixed(2)}`;
    summaryMsg += `\nREQUIRED DEPLOYMENT DEADLINE: ${deadlineStr} (<= 5 Business Days)`;
    ui.alert('Monthly Contribution Orders Generated', summaryMsg, ui.ButtonSet.OK);
  }

  return plan;
}

/**
 * Pure Section 4.2 Step 1: 5-Tier Monthly Surplus Funding Cascade (T12)
 */
function computeFiveTierSurplusCascade(surplus, currentEmergCash, hsaRoom, scheduledQualContrib, currentHobbyVal, hobbyCapOverride, options) {
  const opts = options || {};
  const policyParams = loadPolicyParams(opts.ss, opts.policyParams);
  const M = Math.max(0, parseFloat(surplus) || 0);
  const emergFloor = parseFloat(getPolicyParam(policyParams, 'EMERGENCY_RESERVE_FLOOR', 150000));
  const hobbyCap = hobbyCapOverride !== undefined
    ? parseFloat(hobbyCapOverride) || 0
    : parseFloat(getPolicyParam(policyParams, 'HOBBY_FUND_CAP', 0));

  const tier1Emerg = Math.min(M, Math.max(0, emergFloor - (parseFloat(currentEmergCash) || 0)));
  const rem1 = Math.max(0, M - tier1Emerg);

  const tier2Hsa = Math.min(rem1, Math.max(0, parseFloat(hsaRoom) || 0));
  const rem2 = Math.max(0, rem1 - tier2Hsa);

  const tier3Qual = Math.min(rem2, Math.max(0, parseFloat(scheduledQualContrib) || 0));
  const rem3 = Math.max(0, rem2 - tier3Qual);

  // L1 (Tech Spec §4.2): When HOBBY_FUND_CAP > 0, fund Core Taxable up to planned monthly max,
  // then Tier 5 Hobby up to remaining cap room, and sweep any excess above Hobby cap back into Core Taxable!
  const hobbyRoom = Math.max(0, hobbyCap - (parseFloat(currentHobbyVal) || 0));
  let tier4Taxable = rem3;
  let tier5Hobby = 0;
  if (hobbyRoom > 0 && rem3 > 0) {
    const coreMonthlyTarget = opts.coreTaxableTarget !== undefined
      ? Math.max(0, parseFloat(opts.coreTaxableTarget) || 0)
      : parseFloat(getPolicyParam(policyParams, 'PLANNED_TAX_CONTRIB_MAX', 5000));
    const initialCore = Math.min(rem3, coreMonthlyTarget);
    const afterCore = Math.max(0, rem3 - initialCore);
    tier5Hobby = Math.min(afterCore, hobbyRoom);
    const hobbyOverflowToCore = Math.max(0, afterCore - tier5Hobby);
    tier4Taxable = initialCore + hobbyOverflowToCore;
  }

  return {
    surplus: M,
    tier1Emerg,
    tier2Hsa,
    tier3Qual,
    tier4Taxable,
    tier5Hobby
  };
}

/**
 * Pure Section 4.1 Bidirectional Location & 51.1% Capacity Cascade:
 * Reconciles Taxable (VXUS -> AVDV -> VTI -> DFLV -> DFSV),
 * Traditional (SCHR -> SCHP -> ITOT -> AVLV -> AVUV),
 * and Roth+HSA (AVUV -> AVLV -> ITOT -> SCHR -> SCHP) across all balance regimes.
 */
function computeSection8Targets(totalInvestable, vTax, vTrad, vRoth, options) {
  const opts = options || {};
  const policyParams = loadPolicyParams(opts.ss, opts.policyParams);
  const P = Math.max(0, totalInvestable || 0);
  const capacityLimit = parseFloat(getPolicyParam(policyParams, 'TAXABLE_CAPACITY_LIMIT', 0.511));
  const dflvVerifiedFlag = opts.dflvVerified !== undefined
    ? Boolean(opts.dflvVerified)
    : Boolean(getPolicyParam(policyParams, 'DFLV_VERIFIED', true));
  const dfsvVerifiedFlag = opts.dfsvVerified !== undefined
    ? Boolean(opts.dfsvVerified)
    : Boolean(getPolicyParam(policyParams, 'DFSV_VERIFIED', true));
  const dfsvRetired = opts.dfsvStandInRetired !== undefined
    ? Boolean(opts.dfsvStandInRetired)
    : Boolean(getPolicyParam(policyParams, 'DFSV_P1_STANDIN_RETIRED', true));
  // M6 + ENH-B3: IPS requires verified partners before unlocking DFLV/DFSV, and SAFE_MODE keeps Twins locked!
  const safeMode = Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));
  const dflvPartnerReady = Boolean(opts.allowUnpartneredTwinUnlock) || hasVerifiedPartnerForSlot('EQ_US_LCV', policyParams, opts.partnerVerification);
  const dfsvPartnerReady = Boolean(opts.allowUnpartneredTwinUnlock) || hasVerifiedPartnerForSlot('EQ_US_SCV', policyParams, opts.partnerVerification);
  const dflvVerified = !safeMode && dflvVerifiedFlag && dflvPartnerReady;
  const dfsvVerified = !safeMode && dfsvVerifiedFlag && dfsvPartnerReady;

  const taxableShare = P > 0 ? (vTax / P) : 0;
  const isAboveCapacity = taxableShare >= capacityLimit;

  const activeMatrix = Array.isArray(opts.strategyMatrix) && opts.strategyMatrix.length > 0
    ? opts.strategyMatrix
    : CONFIG.STRATEGY_MATRIX;
  const householdTargets = {};
  activeMatrix.forEach(s => {
    if (!s || !s.slotId) return;
    householdTargets[s.slotId] = s.pctPortfolio * P;
  });

  // 1. Taxable Cascade
  const taxAlloc = {
    EQ_INTL_CORE: 0, EQ_INTL_SCV: 0, EQ_US_CORE: 0,
    EQ_US_LCV: 0, EQ_US_SCV: 0, FI_TREAS: 0, FI_TIPS: 0
  };
  taxAlloc.EQ_INTL_CORE = Math.min(vTax, householdTargets.EQ_INTL_CORE || 0);
  const r1 = Math.max(0, vTax - taxAlloc.EQ_INTL_CORE);

  taxAlloc.EQ_INTL_SCV = Math.min(r1, householdTargets.EQ_INTL_SCV || 0);
  const r2 = Math.max(0, r1 - taxAlloc.EQ_INTL_SCV);

  taxAlloc.EQ_US_CORE = Math.min(r2, householdTargets.EQ_US_CORE || 0);
  const r3 = Math.max(0, r2 - taxAlloc.EQ_US_CORE);

  if (r3 > 0 && dflvVerified) {
    taxAlloc.EQ_US_LCV = Math.min(r3, householdTargets.EQ_US_LCV || 0);
  }
  const r4 = Math.max(0, r3 - taxAlloc.EQ_US_LCV);

  if (r4 > 0 && dfsvVerified && dfsvRetired) {
    taxAlloc.EQ_US_SCV = Math.min(r4, householdTargets.EQ_US_SCV || 0);
  }

  // 2. Remaining Qualified Pool Targets (Q_s = Household_s - Tax_s)
  const qualRem = {
    FI_TREAS: householdTargets.FI_TREAS || 0,
    FI_TIPS: householdTargets.FI_TIPS || 0,
    EQ_US_CORE: Math.max(0, (householdTargets.EQ_US_CORE || 0) - taxAlloc.EQ_US_CORE),
    EQ_US_LCV: Math.max(0, (householdTargets.EQ_US_LCV || 0) - taxAlloc.EQ_US_LCV),
    EQ_US_SCV: Math.max(0, (householdTargets.EQ_US_SCV || 0) - taxAlloc.EQ_US_SCV),
    EQ_INTL_CORE: Math.max(0, (householdTargets.EQ_INTL_CORE || 0) - taxAlloc.EQ_INTL_CORE),
    EQ_INTL_SCV: Math.max(0, (householdTargets.EQ_INTL_SCV || 0) - taxAlloc.EQ_INTL_SCV)
  };

  // 3. Traditional Pre-Tax Fill Order: SCHR -> SCHP -> ITOT -> AVLV -> AVUV (-> Intl overflow)
  const tradAlloc = {
    FI_TREAS: 0, FI_TIPS: 0, EQ_US_CORE: 0, EQ_US_LCV: 0, EQ_US_SCV: 0, EQ_INTL_CORE: 0, EQ_INTL_SCV: 0
  };
  let tRem = Math.max(0, vTrad || 0);
  for (const sId of ['FI_TREAS', 'FI_TIPS', 'EQ_US_CORE', 'EQ_US_LCV', 'EQ_US_SCV', 'EQ_INTL_CORE', 'EQ_INTL_SCV']) {
    tradAlloc[sId] = Math.min(tRem, qualRem[sId]);
    tRem = Math.max(0, tRem - tradAlloc[sId]);
  }

  // 4. Roth + HSA Fill Order: AVUV -> AVLV -> ITOT -> SCHR -> SCHP (-> Intl overflow)
  const rothAlloc = {
    FI_TREAS: 0, FI_TIPS: 0, EQ_US_CORE: 0, EQ_US_LCV: 0, EQ_US_SCV: 0, EQ_INTL_CORE: 0, EQ_INTL_SCV: 0
  };
  let rothRem = Math.max(0, vRoth || 0);
  for (const sId of ['EQ_US_SCV', 'EQ_US_LCV', 'EQ_US_CORE', 'FI_TREAS', 'FI_TIPS', 'EQ_INTL_CORE', 'EQ_INTL_SCV']) {
    const slotLeftForRoth = Math.max(0, qualRem[sId] - tradAlloc[sId]);
    rothAlloc[sId] = Math.min(rothRem, slotLeftForRoth);
    rothRem = Math.max(0, rothRem - rothAlloc[sId]);
  }

  const itotBuffer = qualRem.EQ_US_CORE;
  const netDepositHeadroom = Math.max(0, (capacityLimit * P - vTax) / (1 - capacityLimit));

  return {
    totalInvestable: P,
    taxableShare,
    isAboveCapacity,
    dflvUnlocked: Boolean(dflvVerified),
    dfsvUnlocked: Boolean(dfsvVerified && dfsvRetired),
    itotBuffer,
    netDepositHeadroom,
    householdTargets,
    strategyMatrix: activeMatrix,
    taxAlloc,
    tradAlloc,
    rothAlloc
  };
}

/**
 * Pure Section 4.2 Steps 2–4: Account-Constrained Gap-Proportional Order Generator
 */
function generateAccountConstrainedOrders(params) {
  const { targetAccount, deployableCash, holdings, txns, prices, quotes, ss } = params;
  const normBucket = normalizeTaxBucket(targetAccount.taxBucket);
  const policyParams = loadPolicyParams(ss, params.policyParams);
  const custProfile = (typeof getCustodianProfile === 'function')
    ? getCustodianProfile(targetAccount)
    : { supportsFractionalEtf: Boolean(targetAccount.fractionalSupported) };
  const fracGate = resolveEffectiveFractionalSupport(targetAccount, deployableCash, policyParams, params.householdCfg);
  const supportsFractional = fracGate.effectiveFractional;

  const totalInvestablePre = _calculateTotalInvestable(holdings);
  const vTaxPre = _calculateBucketValue(holdings, 'Taxable');
  const vTradPre = _calculateBucketValue(holdings, 'Tax-Deferred');
  const vRothPre = _calculateBucketValue(holdings, 'Tax-Free');

  // ENH-A2: Size-Aware Deposit Band Classification (opt-in enforcement via params.applySizeBand === true to preserve exact T1-T66 invariants)
  const sizePolicy = classifyDepositSizeBand({
    amount: deployableCash,
    policyParams,
    ss
  });

  // Include new cash arrival in pro-forma bucket & total if not already in Tab 03 cash rows
  const totalInvestable = totalInvestablePre > 0 ? totalInvestablePre : deployableCash;
  const strategyMatrix = Array.isArray(params.strategyMatrix) && params.strategyMatrix.length > 0
    ? params.strategyMatrix
    : (params.archetypeId && typeof resolveStrategyMatrixForArchetype === 'function'
      ? resolveStrategyMatrixForArchetype(params.archetypeId, params.targetEquityPct)
      : null);
  const sec8 = computeSection8Targets(totalInvestable, vTaxPre, vTradPre, vRothPre, {
    ss,
    policyParams: params.policyParams,
    partnerVerification: params.partnerVerification,
    strategyMatrix
  });

  if (params.applySizeBand === true && sizePolicy.holdInReserve) {
    const emptySafety = (typeof validateTradeTicketBundle === 'function')
      ? validateTradeTicketBundle({
        sourceEngine: 'MONTHLY_CONTRIB',
        orders: [],
        accounts: [targetAccount],
        holdings,
        txns,
        policyParams: params.policyParams,
        partnerVerification: params.partnerVerification,
        isPhase4Active: Boolean(params.isPhase4Active),
        ss
      })
      : { passed: true, violations: [], checkedOrderCount: 0, ticketHash: '' };
    return {
      blocked: false,
      heldBySizePolicy: true,
      orders: [],
      totalAllocated: 0,
      residualCash: fromCents(toCents(deployableCash)),
      safetyCheck: emptySafety,
      sec8,
      sizePolicy
    };
  }

  const eligibleSlots = _getEligibleSlotsForBucket(normBucket, sec8, strategyMatrix);
  const candidateItems = [];

  for (const slot of eligibleSlots) {
    let bucketTarget = 0;
    let bucketCurrent = 0;
    if (normBucket === 'Taxable') {
      bucketTarget = sec8.taxAlloc[slot.slotId] || 0;
      bucketCurrent = _getBucketSlotMarketValue(holdings, 'Taxable', slot.slotId);
    } else if (normBucket === 'Tax-Deferred') {
      bucketTarget = sec8.tradAlloc[slot.slotId] || 0;
      bucketCurrent = _getBucketSlotMarketValue(holdings, 'Tax-Deferred', slot.slotId);
    } else if (normBucket === 'Tax-Free') {
      bucketTarget = sec8.rothAlloc[slot.slotId] || 0;
      bucketCurrent = _getBucketSlotMarketValue(holdings, 'Tax-Free', slot.slotId);
    }

    // Fallback to household gap if bucket target is 0 (e.g., fresh deposit pushing bucket above prior snapshot)
    const hhGap = Math.max(0, (sec8.householdTargets[slot.slotId] || 0) - _getCurrentSlotMarketValue(holdings, slot.slotId));
    const rawBucketGap = Math.max(0, bucketTarget - bucketCurrent);
    const effectiveGap = rawBucketGap > 0 ? rawBucketGap : hhGap;

    const routing = (normBucket === 'Taxable')
      ? determineTaxableExecutionTicker(slot, holdings, txns, {
        isPhase4Active: Boolean(params.isPhase4Active),
        policyParams: params.policyParams,
        partnerVerification: params.partnerVerification,
        ss
      })
      : { ticker: _getQualifiedTickerForSlot(slot), reason: `Underweight ${slot.name} (${normBucket})`, redirectToOtherSlots: false };

    if (!routing.redirectToOtherSlots) {
      candidateItems.push({ slot, gap: effectiveGap, routing });
    }
  }

  let workingCandidates = candidateItems;
  if (params.applySizeBand === true && sizePolicy.singleEtfOnly && candidateItems.length > 1) {
    let best = candidateItems[0];
    for (let i = 1; i < candidateItems.length; i++) {
      if (candidateItems[i].gap > best.gap) best = candidateItems[i];
    }
    workingCandidates = [best];
  }

  let totalGap = workingCandidates.reduce((s, c) => s + c.gap, 0);
  const hadPositiveGap = totalGap > 0;
  // M1 (Tech Spec §4.2 Step 2): Holdings at or above target receive $0! Never split equally across overweight holdings.
  if (!hadPositiveGap) {
    const emptySafety = (typeof validateTradeTicketBundle === 'function')
      ? validateTradeTicketBundle({
        sourceEngine: 'MONTHLY_CONTRIB',
        orders: [],
        accounts: [targetAccount],
        holdings,
        txns,
        policyParams: params.policyParams,
        partnerVerification: params.partnerVerification,
        isPhase4Active: Boolean(params.isPhase4Active),
        ss
      })
      : { passed: true, violations: [], checkedOrderCount: 0, ticketHash: '' };
    return {
      blocked: false,
      allSlotsAtOrAboveTarget: true,
      orders: [],
      totalAllocated: 0,
      residualCash: fromCents(toCents(deployableCash)),
      safetyCheck: emptySafety,
      sec8,
      sizePolicy
    };
  }

  const orders = [];
  let totalAllocatedCents = 0;
  let totalLimitReservedCents = 0;
  const deployableCents = toCents(deployableCash);
  const devShare = parseFloat(getPolicyParam(policyParams, 'VXUS_DEV_SHARE', 0.75));

  for (const item of workingCandidates) {
    const unroundedAlloc = totalGap > 0 ? (deployableCash * (item.gap / totalGap)) : 0;
    if (unroundedAlloc <= 0.01) continue;

    // Expand SPDW+SPEM 75%/25% pair if secondary partner was selected for VXUS
    const legs = item.routing.ticker === 'SPDW+SPEM'
      ? [
        { ticker: 'SPDW', alloc: unroundedAlloc * devShare, legGap: item.gap * devShare, reason: `${item.routing.reason} (${Math.round(devShare * 100)}% Developed)` },
        { ticker: 'SPEM', alloc: unroundedAlloc * (1 - devShare), legGap: item.gap * (1 - devShare), reason: `${item.routing.reason} (${Math.round((1 - devShare) * 100)}% Emerging)` }
      ]
      : [{ ticker: item.routing.ticker, alloc: unroundedAlloc, legGap: item.gap, reason: item.routing.reason }];

    for (const leg of legs) {
      const qObj = quotes && quotes[leg.ticker] && typeof quotes[leg.ticker] === 'object' ? quotes[leg.ticker] : null;
      const priceRes = resolveTickerPriceStrict(leg.ticker, { prices, quotes, holdings, ss });
      const rawPrice = priceRes.ok ? priceRes.price : 0;
      const priceSource = priceRes.source;

      const micro = getMicrostructureProfile(leg.ticker);
      if (!priceRes.ok || rawPrice <= 0) {
        // H5: Fail closed — emit 0 shares and explicit PRICE_UNAVAILABLE status instead of $50/stale fallback!
        orders.push({
          accountId: targetAccount.accountId,
          slotId: item.slot.slotId,
          ticker: leg.ticker,
          reason: `${leg.reason} [BLOCKED: PRICE_UNAVAILABLE]`,
          slotGap: leg.legGap,
          hadRealDeficit: hadPositiveGap && leg.legGap > 0,
          allocDollars: leg.alloc,
          price: 0,
          priceSource: 'PRICE_UNAVAILABLE',
          priceStatus: 'PRICE_UNAVAILABLE',
          limitPrice: 0,
          collarBps: micro.collarBps,
          executionWindow: micro.window,
          spreadBps: 0,
          spreadStatus: 'HALT_PRICE_UNAVAILABLE',
          shares: 0,
          orderDollars: 0
        });
        continue;
      }

      const hasExplicitBidAsk = Boolean(qObj && parseFloat(qObj.ask) > 0 && parseFloat(qObj.bid) > 0);
      const askRef = hasExplicitBidAsk ? parseFloat(qObj.ask) : rawPrice;
      const bidRef = hasExplicitBidAsk ? parseFloat(qObj.bid) : rawPrice;
      const midRef = 0.5 * (askRef + bidRef);
      const spreadBps = (hasExplicitBidAsk && midRef > 0) ? (((askRef - bidRef) / midRef) * 10000) : 0;
      const maxSpd = micro.maxSpreadBps || 10;
      // M2: Without live bid/ask quotes, instruct operator to verify spread manually instead of claiming 'OK'
      const spreadStatus = hasExplicitBidAsk
        ? (spreadBps > maxSpd ? `HALT_CHECK_SPREAD (${spreadBps.toFixed(1)} bps > ${maxSpd} bps Sec 14)` : 'OK')
        : `CHECK_SPREAD_MANUALLY (<= ${maxSpd} bps)`;
      const limitPrice = fromCents(toCents(askRef * (1 + (micro.collarBps || 5) / 10000)));

      let shares = 0;
      let orderCents = toCents(leg.alloc);
      let limitReservedCents = orderCents;

      if (!supportsFractional) {
        // L2: Size whole shares against collared limitPrice so Shares * Limit_Price never exceeds available cash!
        const limitCents = toCents(limitPrice);
        const priceCents = toCents(rawPrice);
        shares = limitCents > 0 ? Math.floor(toCents(leg.alloc) / limitCents) : 0;
        orderCents = shares * priceCents;
        limitReservedCents = shares * limitCents;
      } else {
        shares = rawPrice > 0 ? parseFloat((leg.alloc / rawPrice).toFixed(4)) : 0;
        orderCents = toCents(leg.alloc);
        limitReservedCents = orderCents;
      }

      totalAllocatedCents += orderCents;
      totalLimitReservedCents += limitReservedCents;
      orders.push({
        accountId: targetAccount.accountId,
        slotId: item.slot.slotId,
        ticker: leg.ticker,
        reason: leg.reason,
        slotGap: leg.legGap,
        hadRealDeficit: hadPositiveGap && leg.legGap > 0,
        allocDollars: leg.alloc,
        price: rawPrice,
        priceSource: priceSource,
        priceStatus: 'OK',
        limitPrice: limitPrice,
        collarBps: micro.collarBps,
        executionWindow: micro.window,
        spreadBps: parseFloat(spreadBps.toFixed(2)),
        spreadStatus: spreadStatus,
        shares: shares,
        orderDollars: fromCents(orderCents)
      });
    }
  }

  // FEAT-10 + L2: Greedy Whole-Share Residual Sweep bounded strictly by collared limitPrice <= remLimitCents!
  let residualCents = Math.max(0, deployableCents - totalAllocatedCents);
  let remLimitCents = Math.max(0, deployableCents - totalLimitReservedCents);
  if (!supportsFractional && remLimitCents > 0 && orders.length > 0) {
    let boughtExtra = true;
    while (boughtExtra) {
      boughtExtra = false;
      const affordable = orders
        .filter(o => {
          const limCents = toCents(o.limitPrice || o.price);
          const unfilledGap = o.hadRealDeficit ? (o.slotGap - o.orderDollars) : 0;
          return o.priceStatus === 'OK' && limCents > 0 && limCents <= remLimitCents && unfilledGap >= o.price && !o.spreadStatus.startsWith('HALT_');
        })
        .sort((a, b) => (b.slotGap - b.orderDollars) - (a.slotGap - a.orderDollars));

      if (affordable.length > 0) {
        const top = affordable[0];
        const pCents = toCents(top.price);
        const limCents = toCents(top.limitPrice || top.price);
        top.shares += 1;
        top.orderDollars = fromCents(toCents(top.orderDollars) + pCents);
        if (!top.reason.includes('[+Greedy Top-Up]')) {
          top.reason += ' [+Greedy Top-Up]';
        }
        totalAllocatedCents += pCents;
        totalLimitReservedCents += limCents;
        residualCents = Math.max(0, deployableCents - totalAllocatedCents);
        remLimitCents = Math.max(0, deployableCents - totalLimitReservedCents);
        boughtExtra = true;
      }
    }
  }

  // Attach prescriptive orderTicketText (FEAT-10 + H5 Price Source + M2 Spread Guard) & UX-05 / LLM-11 Plain-English Explainers
  for (const o of orders) {
    o.whyThisOrder = explainOrderDecisionPlainEnglish(o, { holdings, txns, targetAccount, isPhase4Active: Boolean(params.isPhase4Active) });
    o.explanation3Depth = buildThreeDepthTradeExplanation(o, { holdings, txns, targetAccount, isPhase4Active: Boolean(params.isPhase4Active), fractionalPolicy: fracGate });
    if (o.priceStatus === 'PRICE_UNAVAILABLE') {
      o.orderTicketText = `[PRICE_UNAVAILABLE] HALT BUY ${o.ticker} in ${o.accountId} — Live quote missing; refresh GOOGLEFINANCE or supply live quote before sizing!`;
      continue;
    }
    const modeTag = supportsFractional ? 'Fractional/Basket' : (fracGate.sizeGatedToWholeShare ? 'Whole-Share (Size-Gated Limit)' : 'Whole-Share');
    const statusPrefix = o.spreadStatus !== 'OK' ? `[${o.spreadStatus}] ` : '';
    o.orderTicketText = `${statusPrefix}[${o.accountId} | ${modeTag} | Src: ${o.priceSource}] BUY ${o.shares} sh ${o.ticker} @ Mktble Limit <= $${o.limitPrice.toFixed(2)} (+${o.collarBps}bps) (~$${o.orderDollars.toFixed(2)}) | Window: ${o.executionWindow}`;
  }

  const filteredOrders = orders.filter(o => o.shares > 0 || o.spreadStatus.startsWith('HALT_') || o.priceStatus === 'PRICE_UNAVAILABLE');
  const residualCash = fromCents(residualCents);
  const availMap = {};
  availMap[targetAccount.accountId] = deployableCash;
  const safetyCheck = (typeof validateTradeTicketBundle === 'function')
    ? validateTradeTicketBundle({
      sourceEngine: 'MONTHLY_CONTRIB',
      orders: filteredOrders,
      accounts: [targetAccount],
      holdings,
      txns,
      availCashByAcct: availMap,
      policyParams: params.policyParams,
      partnerVerification: params.partnerVerification,
      isPhase4Active: Boolean(params.isPhase4Active),
      asOfDate: params.asOfDate,
      ss
    })
    : { passed: true, violations: [], checkedOrderCount: filteredOrders.length, ticketHash: '' };
  const brokerExecutionSpec = buildBrokerExecutionSpecs(filteredOrders, {
    accounts: [targetAccount],
    isFractional: supportsFractional,
    ticketSha256: safetyCheck && safetyCheck.ticketHash ? safetyCheck.ticketHash : 'UNSIGNED_NO_HASH',
    safetyPassed: Boolean(safetyCheck && safetyCheck.passed)
  });
  return {
    blocked: false,
    orders: filteredOrders,
    totalAllocated: fromCents(totalAllocatedCents),
    residualCash,
    safetyCheck,
    brokerExecutionSpec,
    effectiveFractional: supportsFractional,
    fractionalPolicy: fracGate,
    sec8,
    sizePolicy
  };
}

/**
 * Section 9 Taxable Execution Ticker Filter (Spec Sec 4.2 Step 3):
 * - Case A: Active 30-day post-harvest window -> route to active replacement partner (T4)
 * - Case B: Any open lot <= -5.0% underwater -> route to Primary Partner (T6), or redirect if locked
 * - Case C: Normal -> Primary Ticker (or DFLV / DFSV above 51.1%)
 */
function determineTaxableExecutionTicker(slot, holdings, txns, options) {
  const opts = options || {};
  const policyParams = loadPolicyParams(opts.ss, opts.policyParams);
  const safeMode = Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));
  const primaryTicker = safeMode
    ? slot.primaryTicker
    : (slot.slotId === 'EQ_US_LCV' ? 'DFLV' : (slot.slotId === 'EQ_US_SCV' ? 'DFSV' : slot.primaryTicker));
  const p1 = slot.primaryPartner;
  const p2 = slot.secondaryPartner;
  const p1Ok = isPartnerVerified(p1, policyParams, opts.partnerVerification);
  const p2Ok = isPartnerVerified(p2, policyParams, opts.partnerVerification);
  const underwaterLimit = parseFloat(getPolicyParam(policyParams, 'UNDERWATER_LOT_ROUTING_PCT', -0.050));

  const hadLossSale30d = (tkr) => {
    if (!tkr || tkr === 'N/A' || tkr === 'TBD') return false;
    if (tkr === 'SPDW+SPEM') {
      return (txns || []).some(t => isTaxableSaleRow(t) && (t.ticker === 'SPDW' || t.ticker === 'SPEM') && (t.type === 'SELL_LOSS' || t.type === 'SELL_UNRECONCILED') && t.daysSinceTrade >= 0 && t.daysSinceTrade <= 30);
    }
    return (txns || []).some(t => isTaxableSaleRow(t) && t.ticker === tkr && (t.type === 'SELL_LOSS' || t.type === 'SELL_UNRECONCILED') && t.daysSinceTrade >= 0 && t.daysSinceTrade <= 30);
  };

  // ENH-B3: In successor SAFE_MODE, never open partner/twin tickers; wait out 30d loss locks or deploy to primary ticker
  if (safeMode) {
    if (hadLossSale30d(primaryTicker)) {
      return {
        ticker: 'LOCKED',
        reason: `SAFE_MODE: 30d loss window active on ${primaryTicker} — hold cash / redirect rather than opening partner ticker`,
        redirectToOtherSlots: true
      };
    }
    return {
      ticker: slot.primaryTicker,
      reason: `SAFE_MODE Autopilot -> Primary Ticker Only (${slot.primaryTicker})`,
      redirectToOtherSlots: false
    };
  }

  // Case A: Primary ticker was harvested within trailing 30 calendar days (Slot is Split, T4)
  if (hadLossSale30d(primaryTicker)) {
    if (p1Ok && !hadLossSale30d(p1)) {
      return {
        ticker: p1,
        reason: `30d Post-Harvest Split-Slot Lock on ${primaryTicker} -> Routed to ${p1} (Sec 9)`,
        redirectToOtherSlots: false
      };
    }
    if (p2Ok && !hadLossSale30d(p2)) {
      return {
        ticker: p2,
        reason: `30d Lock on ${primaryTicker} & ${p1} -> Routed to Secondary Partner ${p2}`,
        redirectToOtherSlots: false
      };
    }
    return { ticker: 'LOCKED', reason: 'All verified slot partners locked/unavailable in 30d loss window', redirectToOtherSlots: true };
  }

  // Case B: Unharvested Taxable lot <= -5.0% underwater in steady state (T6)
  const lots = (holdings || []).filter(
    h => h.ticker === primaryTicker && normalizeTaxBucket(h.taxBucket) === 'Taxable'
  );
  const isUnderwater = !opts.isPhase4Active && lots.some(lot => lot.unrealizedPct <= underwaterLimit);

  if (isUnderwater) {
    if (p1Ok && !hadLossSale30d(p1)) {
      return {
        ticker: p1,
        reason: `${primaryTicker} lot <= -5% underwater -> Routed to Primary Partner ${p1} (Sec 9)`,
        redirectToOtherSlots: false
      };
    }
    if (p2Ok && !hadLossSale30d(p2)) {
      return {
        ticker: p2,
        reason: `${primaryTicker} underwater & ${p1} locked/unverified -> Routed to ${p2}`,
        redirectToOtherSlots: false
      };
    }
    return { ticker: 'LOCKED', reason: `${primaryTicker} underwater & verified partners unavailable -> Redirected`, redirectToOtherSlots: true };
  }

  // Case C: Normal Core Purchase
  return {
    ticker: primaryTicker,
    reason: `Underweight ${slot.name} slot`,
    redirectToOtherSlots: false
  };
}

function _getQualifiedTickerForSlot(slot) {
  if (slot.slotId === 'EQ_US_CORE') return 'ITOT';
  return slot.primaryTicker;
}

function _getEligibleSlotsForBucket(normBucket, sec8, strategyMatrix) {
  const activeMatrix = Array.isArray(strategyMatrix) && strategyMatrix.length > 0
    ? strategyMatrix
    : ((sec8 && Array.isArray(sec8.strategyMatrix) && sec8.strategyMatrix.length > 0) ? sec8.strategyMatrix : CONFIG.STRATEGY_MATRIX);
  const slotSet = new Set(activeMatrix.map(s => s && s.slotId).filter(Boolean));

  if (normBucket === 'Taxable') {
    const list = activeMatrix.filter(
      s => s.slotId === 'EQ_INTL_CORE' || s.slotId === 'EQ_INTL_SCV' || s.slotId === 'EQ_US_CORE'
    );
    if (sec8 && sec8.isAboveCapacity) {
      const lcv = activeMatrix.find(s => s.slotId === 'EQ_US_LCV');
      const scv = activeMatrix.find(s => s.slotId === 'EQ_US_SCV');
      if (lcv && sec8.dflvUnlocked) list.push({ ...lcv, primaryTicker: 'DFLV' });
      if (scv && sec8.dfsvUnlocked) list.push({ ...scv, primaryTicker: 'DFSV' });
    }
    return list;
  }
  if (normBucket === 'Tax-Deferred') {
    const slots = ['FI_TREAS', 'FI_TIPS', 'EQ_US_CORE', 'EQ_US_LCV', 'EQ_US_SCV'];
    return slots
      .filter(id => slotSet.has(id) && (!sec8 || (sec8.tradAlloc[id] || 0) > 0 || ['FI_TREAS', 'FI_TIPS', 'EQ_US_CORE'].includes(id)))
      .map(id => activeMatrix.find(s => s.slotId === id))
      .filter(Boolean);
  }
  if (normBucket === 'Tax-Free') {
    const slots = ['EQ_US_SCV', 'EQ_US_LCV', 'EQ_US_CORE', 'FI_TREAS', 'FI_TIPS'];
    return slots
      .filter(id => slotSet.has(id) && (!sec8 || (sec8.rothAlloc[id] || 0) > 0 || ['EQ_US_SCV', 'EQ_US_LCV'].includes(id)))
      .map(id => activeMatrix.find(s => s.slotId === id))
      .filter(Boolean);
  }
  return [];
}

/**
 * H5: Live Price Resolver — Delegates to fail-closed resolveTickerPriceStrict (returns 0 when unavailable; never $50 or stale seed!).
 */
function _fetchTickerPrice(ticker, ss, holdings, opts) {
  const res = resolveTickerPriceStrict(ticker, Object.assign({ ss, holdings }, opts || {}));
  return res.ok ? res.price : 0;
}

function _getCarriedCashResidual(accountId, engineSheet) {
  if (engineSheet) {
    const sheetAcct = (engineSheet.getRange('B5').getValue() || '').toString().trim();
    const sheetRes = parseFloat(engineSheet.getRange('B8').getValue());
    if (sheetAcct === accountId && !isNaN(sheetRes) && sheetRes > 0) {
      return sheetRes;
    }
  }
  if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    const key = (CONFIG.INGESTION.SCRIPT_PROPS.RESIDUAL_CASH_PREFIX || 'RESIDUAL_CASH_') + accountId;
    const stored = PropertiesService.getScriptProperties().getProperty(key);
    if (stored) return parseFloat(stored) || 0;
  }
  return 0;
}

function _saveCarriedCashResidual(accountId, residualAmount) {
  if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    const key = (CONFIG.INGESTION.SCRIPT_PROPS.RESIDUAL_CASH_PREFIX || 'RESIDUAL_CASH_') + accountId;
    PropertiesService.getScriptProperties().setProperty(key, Number(residualAmount || 0).toFixed(2));
  }
}

function _getLiveHoldings(sheet) {
  const data = sheet.getDataRange().getValues();
  const holdings = [];
  const tz = (typeof Session !== 'undefined' && Session.getScriptTimeZone) ? Session.getScriptTimeZone() : 'America/New_York';
  for (let r = 3; r < data.length; r++) {
    if (!data[r][0]) continue;
    const rawAcq = data[r][10];
    const acqStr = (rawAcq instanceof Date && !isNaN(rawAcq.getTime()))
      ? ((typeof Utilities !== 'undefined' && Utilities.formatDate)
        ? Utilities.formatDate(rawAcq, tz, 'yyyy-MM-dd')
        : rawAcq.toISOString().slice(0, 10))
      : String(rawAcq || '').trim().slice(0, 10);
    const parsedDays = parseFloat(data[r][11]);
    const daysHeld = !isNaN(parsedDays) ? parsedDays : 999;
    const holdingPeriod = String(data[r][12] || (daysHeld > 365 ? 'Long-Term' : 'Short-Term')).trim();
    holdings.push({
      lotId: data[r][0],
      accountId: data[r][1],
      taxBucket: data[r][2],
      ticker: data[r][3],
      slotId: data[r][4],
      shares: parseFloat(data[r][5]) || 0,
      price: parseFloat(data[r][6]) || 0,
      marketValue: parseFloat(data[r][7]) || 0,
      costBasis: parseFloat(data[r][8]) || 0,
      acquisitionDate: acqStr,
      daysHeld: daysHeld,
      holdingPeriod: holdingPeriod,
      glDollar: parseFloat(data[r][13]) || 0,
      unrealizedPct: parseFloat(data[r][14]) || 0,
      lotSource: data[r][17] || '',
      reconciliationStatus: data[r][18] || 'VERIFIED',
      lastUpdatedUtc: data[r][19] || ''
    });
  }
  return holdings;
}

function _calculateTotalInvestable(holdings) {
  return holdings
    .filter(h => {
      const b = normalizeTaxBucket(h.taxBucket);
      return b !== 'Emergency_Reserve' && b !== 'Excluded_Hobby' && b !== 'Excluded_Satellite';
    })
    .reduce((sum, h) => sum + h.marketValue, 0);
}

function _calculateBucketValue(holdings, bucket) {
  const targetNorm = normalizeTaxBucket(bucket);
  return holdings
    .filter(h => normalizeTaxBucket(h.taxBucket) === targetNorm)
    .reduce((sum, h) => sum + h.marketValue, 0);
}

function _getCurrentSlotMarketValue(holdings, slotId) {
  return holdings
    .filter(h => {
      const b = normalizeTaxBucket(h.taxBucket);
      return h.slotId === slotId && b !== 'Emergency_Reserve' && b !== 'Excluded_Hobby' && b !== 'Excluded_Satellite';
    })
    .reduce((sum, h) => sum + h.marketValue, 0);
}

function _getBucketSlotMarketValue(holdings, bucket, slotId) {
  const targetNorm = normalizeTaxBucket(bucket);
  return holdings
    .filter(h => normalizeTaxBucket(h.taxBucket) === targetNorm && h.slotId === slotId)
    .reduce((sum, h) => sum + h.marketValue, 0);
}

function _getRegisteredAccounts(sheet) {
  const data = sheet.getDataRange().getValues();
  const accounts = [];
  for (let r = 3; r < data.length; r++) {
    if (!data[r][0]) continue;
    const gatesOk = Boolean(data[r][7]) && Boolean(data[r][8]) && Boolean(data[r][9]) && Boolean(data[r][10]) && Boolean(data[r][11]);
    const gateText = (data[r][13] || '').toString().trim().toUpperCase();
    accounts.push({
      accountId: data[r][0],
      accountName: data[r][1],
      custodian: data[r][2],
      accountNumber: data[r][3],
      taxBucket: data[r][6],
      specIdActive: Boolean(data[r][7]),
      dripDisabled: Boolean(data[r][8]),
      autoEtfBuysDisabled: Boolean(data[r][9]),
      planMenuCleared: Boolean(data[r][10]),
      history30dLogged: Boolean(data[r][11]),
      fractionalSupported: Boolean(data[r][12]),
      phase0Cleared: gateText === 'CLEARED' || gatesOk
    });
  }
  return accounts;
}

/**
 * Resets the Monthly Order List on Tab 05
 */
function clearMonthlyOrders() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.TABS.REBALANCE_CONTRIB_ENGINE);
  if (sheet) {
    sheet.getRange('A13:K20').clearContent();
    sheet.getRange('B4').setValue(0);
    sheet.getRange('B8').setValue(0);
  }
}

function _addBusinessDays(startDate, nDays) {
  let count = 0;
  let curDate = new Date(startDate.getTime());
  while (count < nDays) {
    curDate.setDate(curDate.getDate() + 1);
    const dayOfWeek = curDate.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      count++;
    }
  }
  return curDate;
}

function _writeOrdersToSheet(sheet, orders, depositAmount, priorResidual, newResidualCash, targetAccountId, safetyCheck) {
  sheet.getRange('A13:K20').clearContent().setBackground(null);
  sheet.getRange('B4').setValue(depositAmount);
  sheet.getRange('B5').setValue(targetAccountId);
  sheet.getRange('B6').setValue(new Date());
  sheet.getRange('B8').setValue(newResidualCash);

  if (safetyCheck && !safetyCheck.passed) {
    const firstMsg = (safetyCheck.violations && safetyCheck.violations[0] && safetyCheck.violations[0].message) || 'Invariant violation';
    sheet.getRange(13, 1, 1, 11).setValues([[
      targetAccountId, 'BLOCKED', 'SAFETY GATE', `⛔ SAFETY GATE BLOCKED — DO NOT PLACE: ${firstMsg}`,
      0, 0, 0, 0, 0, 0, `SAFETY GATE BLOCKED [${(safetyCheck.ticketHash || '').slice(0, 8)}]: ${firstMsg}`
    ]]).setBackground('#f4cccc').setFontWeight('bold');
    return;
  }

  if (orders.length > 0) {
    const slice = orders.slice(0, 8);
    const rows = slice.map((o, idx) => [
      o.accountId,
      o.slotId,
      o.ticker,
      o.reason,
      o.slotGap,
      o.allocDollars,
      o.price,
      o.shares,
      idx === slice.length - 1 ? newResidualCash : 0,
      o.limitPrice || o.price,
      o.orderTicketText || ''
    ]);
    sheet.getRange(13, 1, rows.length, 11).setValues(rows);
    sheet.getRange(13, 5, rows.length, 3).setNumberFormat('$#,##0.00');
    sheet.getRange(13, 8, rows.length, 1).setNumberFormat('#,##0.0000');
    sheet.getRange(13, 9, rows.length, 2).setNumberFormat('$#,##0.00');
  }
}

// =========================================================================
// ENH-A2: SIZE-AWARE DEPOSIT BAND POLICY
// ENH-A1: UNIFIED DEPOSIT, DIVIDEND & DISTRIBUTION ACTION QUEUE
// =========================================================================

/**
 * Classifies deployable cash into Micro (< $500), Regular ($500–$10k), or Lump-Sum (>= $10k)
 * bands to prevent tiny scattered whole-share residuals or unpaced single-day lump-sum fills (ENH-A2).
 */
function classifyDepositSizeBand(params) {
  const p = params || {};
  const amount = Math.max(0, parseFloat(p.amount !== undefined ? p.amount : p.deployableCash) || 0);
  const policyMap = (p.policyParams && !p.ss) ? p.policyParams : loadPolicyParams(p.ss, p.policyParams);
  const microMaxUsd = Math.max(50, parseFloat(getPolicyParam(policyMap, 'DEPOSIT_MICRO_MAX_USD', 500)) || 500);
  const lumpSumMinUsd = Math.max(microMaxUsd, parseFloat(getPolicyParam(policyMap, 'DEPOSIT_LUMP_SUM_MIN_USD', 10000)) || 10000);
  const holdEnabled = Boolean(getPolicyParam(policyMap, 'DEPOSIT_MICRO_HOLD_ENABLED', true));
  const holdFloorUsd = typeof p.microHoldFloorUsd === 'number' ? p.microHoldFloorUsd : Math.min(250, microMaxUsd * 0.5);

  if (amount <= 0.01) {
    return {
      band: 'EMPTY',
      action: 'NO_CASH',
      singleEtfOnly: false,
      holdInReserve: false,
      stagedSplitRecommended: false,
      microMaxUsd,
      lumpSumMinUsd,
      summary: 'No deployable cash ($0.00)'
    };
  }
  if (amount < microMaxUsd) {
    const hold = holdEnabled && amount < holdFloorUsd;
    return {
      band: 'MICRO',
      action: hold ? 'HOLD_CARRY_FORWARD' : 'SINGLE_WIDEST_GAP_ETF',
      singleEtfOnly: true,
      holdInReserve: hold,
      stagedSplitRecommended: false,
      microMaxUsd,
      lumpSumMinUsd,
      summary: hold
        ? `MICRO ($${amount.toFixed(2)} < $${holdFloorUsd.toFixed(0)}): Hold in carry-forward reserve`
        : `MICRO ($${amount.toFixed(2)} < $${microMaxUsd.toFixed(0)}): Route 100% to single widest-gap ETF`
    };
  }
  if (amount < lumpSumMinUsd) {
    return {
      band: 'REGULAR',
      action: 'GAP_PROPORTIONAL',
      singleEtfOnly: false,
      holdInReserve: false,
      stagedSplitRecommended: false,
      microMaxUsd,
      lumpSumMinUsd,
      summary: `REGULAR ($${amount.toFixed(2)}): Gap-proportional deployment across eligible underweight slots`
    };
  }
  return {
    band: 'LUMP_SUM',
    action: 'GAP_PROPORTIONAL_STAGED_REVIEW',
    singleEtfOnly: false,
    holdInReserve: false,
    stagedSplitRecommended: true,
    microMaxUsd,
    lumpSumMinUsd,
    summary: `LUMP_SUM ($${amount.toFixed(2)} >= $${lumpSumMinUsd.toFixed(0)}): Review Staged Plan (Tab 09) or gap-proportional split`
  };
}

/**
 * Consolidates Taxable Cash + Pending Dividends + Qualified Account Cash + Due Staged Waves
 * into a single prioritized, size-band-aware Action Queue for Tab 05 Section 7 (ENH-A1).
 */
function buildUnifiedInflowQueue(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const now = p.now ? new Date(p.now) : new Date();
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const isPhase4Active = p.isPhase4Active !== undefined
    ? Boolean(p.isPhase4Active)
    : Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', false));

  let accounts = Array.isArray(p.accounts) ? p.accounts : [];
  let holdings = Array.isArray(p.holdings) ? p.holdings : [];
  let txns = Array.isArray(p.txns) ? p.txns : [];

  if (ss) {
    if (!accounts.length) {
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

  const prices = p.prices || ((typeof _extractPricesFromHoldings === 'function') ? _extractPricesFromHoldings(holdings) : {});
  const todayIso = p.asOfDate
    ? String(p.asOfDate).slice(0, 10)
    : ((typeof Utilities !== 'undefined' && Utilities.formatDate)
      ? Utilities.formatDate(now, 'America/New_York', 'yyyy-MM-dd')
      : now.toISOString().slice(0, 10));

  // ENH-H6-01: Resolve unfinished Tab 09 Staged Waves FIRST so wave-earmarked cash is never double-routed by ad-hoc queue cards
  const waveSource = p.stagedWavePlan
    || ((isPhase4Active && typeof evaluateStagedWaveStatuses === 'function') ? evaluateStagedWaveStatuses(holdings, accounts) : null);
  const unfinishedWaveAccountIds = new Set();
  if (isPhase4Active && waveSource && Array.isArray(waveSource.waves)) {
    const knownIds = accounts.map(a => a && a.accountId).filter(Boolean);
    for (const w of waveSource.waves) {
      if (!w || w.completed || w.status === 'COMPLETED') continue;
      if (w.accountId && knownIds.includes(w.accountId)) unfinishedWaveAccountIds.add(w.accountId);
      if (Array.isArray(w.accounts)) {
        for (const id of w.accounts) {
          if (id) unfinishedWaveAccountIds.add(id);
        }
      }
      const sumUpper = String(w.accountsSummary || '').toUpperCase();
      if (sumUpper) {
        for (const id of knownIds) {
          if (sumUpper.includes(String(id).toUpperCase())) unfinishedWaveAccountIds.add(id);
        }
      }
    }
  }

  let earlyNextWave = null;
  if (waveSource && Array.isArray(waveSource.waves)) {
    const futureWaves = waveSource.waves
      .filter(w => w && !w.completed && w.status !== 'COMPLETED' && /^\d{4}-\d{2}-\d{2}/.test(String(w.tradeDate || '').trim()) && String(w.tradeDate).trim().slice(0, 10) > todayIso)
      .sort((a, b) => String(a.tradeDate).localeCompare(String(b.tradeDate)));
    if (futureWaves.length > 0) {
      const fw = futureWaves[0];
      const fwTrade = String(fw.tradeDate).trim().slice(0, 10);
      const fwPrep = /^\d{4}-\d{2}-\d{2}/.test(String(fw.prepDate || '').trim())
        ? String(fw.prepDate).trim().slice(0, 10)
        : (typeof _prevBusinessDayIso === 'function' ? _prevBusinessDayIso(fwTrade) : String(fw.prepDate || fwTrade));
      earlyNextWave = {
        targetTicker: fw.waveId || `WAVE_${fw.wave || ''}`,
        waveTitle: fw.name || fw.title || fw.waveId || `Wave ${fw.wave || ''}`,
        tradeDate: fwTrade,
        prepDate: fwPrep,
        daysAway: typeof _diffCalendarDaysIso === 'function' ? _diffCalendarDaysIso(todayIso, fwTrade) : null,
        plannedAmount: parseFloat(fw.plannedAmount !== undefined ? fw.plannedAmount : ((fw.plannedBonds || 0) + (fw.plannedEquities || 0))) || 0
      };
    }
  }

  const cashByAcct = {};
  const waveReservedByAcct = {};
  const bucketBreakdownByAcct = {};
  for (const h of holdings) {
    const tkr = String(h.ticker || '').toUpperCase();
    const sId = String(h.slotId || '').toUpperCase();
    const b = normalizeTaxBucket(h.taxBucket);
    if (b === 'Excluded_Hobby' || b === 'Excluded_Satellite' || b === 'Emergency_Reserve') continue;
    const mvVal = Math.max(0, parseFloat(h.marketValue) || 0);
    // During Phase 4, CASH_P4 is earmarked for Staged Waves (Tab 09) rather than ad-hoc monthly DCA
    if (isPhase4Active && tkr === 'CASH_P4') {
      waveReservedByAcct[h.accountId] = (waveReservedByAcct[h.accountId] || 0) + mvVal;
      continue;
    }
    // Also isolate sweep/reserve cash on accounts reserved for unfinished Tab 09 waves (keep explicit Taxable CASH_CONTRIB / CASH_SETTLE clocks actionable)
    if (isPhase4Active && unfinishedWaveAccountIds.has(h.accountId)) {
      if (b !== 'Taxable' && (tkr.startsWith('CASH') || tkr === 'SPAXX' || tkr === 'SWVXX' || tkr === 'FDRXX')) {
        waveReservedByAcct[h.accountId] = (waveReservedByAcct[h.accountId] || 0) + mvVal;
        continue;
      }
      if (b === 'Taxable' && (tkr === 'SPAXX' || tkr === 'SWVXX' || tkr === 'FDRXX')) {
        waveReservedByAcct[h.accountId] = (waveReservedByAcct[h.accountId] || 0) + mvVal;
        continue;
      }
    }
    if (tkr.startsWith('CASH') || tkr === 'SPAXX' || tkr === 'SWVXX' || tkr === 'FDRXX') {
      cashByAcct[h.accountId] = (cashByAcct[h.accountId] || 0) + mvVal;
      if (!bucketBreakdownByAcct[h.accountId]) {
        bucketBreakdownByAcct[h.accountId] = { contribUsd: 0, settleUsd: 0, otherCashUsd: 0 };
      }
      if (tkr === 'CASH_CONTRIB' || sId === 'CASH_CONTRIB') bucketBreakdownByAcct[h.accountId].contribUsd += mvVal;
      else if (tkr === 'CASH_SETTLE' || sId === 'CASH_SETTLE') bucketBreakdownByAcct[h.accountId].settleUsd += mvVal;
      else bucketBreakdownByAcct[h.accountId].otherCashUsd += mvVal;
    }
  }

  // ENH-E2: Suppress cash already marked "Placed (48h)" while awaiting T+1 SimpleFIN settlement
  const pendingState = getActivePendingOrders({ txns, now, propsStore: p.propsStore });
  const pendingBuyByAcct = pendingState.pendingBuyUsdByAccount || {};

  const queueItems = [];
  const sizePolicyByAccount = {};
  let totalDeployableUsd = 0;

  for (const acct of accounts) {
    if (!acct || !acct.accountId) continue;
    const bucket = normalizeTaxBucket(acct.taxBucket);
    if (bucket === 'Emergency_Reserve' || bucket === 'Excluded_Hobby' || bucket === 'Excluded_Satellite') continue;

    const rawAcctCash = acct.cashBalance !== undefined
      ? Math.max(0, parseFloat(acct.cashBalance) || 0)
      : Math.max(0, cashByAcct[acct.accountId] || 0);
    const placedHoldUsd = pendingBuyByAcct[acct.accountId] || 0;
    const acctCash = Math.max(0, fromCents(toCents(rawAcctCash) - toCents(placedHoldUsd)));
    if (rawAcctCash < 1) continue;
    if (acctCash < 1 && placedHoldUsd >= 1) {
      queueItems.push({
        priority: 'P3',
        sourceType: 'PENDING_SETTLEMENT_48H',
        accountId: acct.accountId,
        taxBucket: bucket,
        deployableCash: 0,
        sizeBand: 'PLACED',
        actionMode: 'AWAIT_T1_SETTLEMENT',
        targetTicker: '-',
        estDisplay: `$${placedHoldUsd.toFixed(2)}`,
        statusNote: `Marked Placed ($${placedHoldUsd.toFixed(2)}) — suppressed for 48h while awaiting T+1 SimpleFIN fill`
      });
      continue;
    }

    const acctTxns = txns.filter(t => t.accountId === acct.accountId);
    const pendingClocks = (typeof computeNetPendingCashClocks === 'function')
      ? computeNetPendingCashClocks(acctTxns)
      : { undeployedDiv: 0, undeployedContrib: 0 };

    const sourceType = pendingClocks.undeployedDiv > 0
      ? (acctCash > pendingClocks.undeployedDiv + 10 ? 'CASH + DIVIDEND' : 'DIVIDEND')
      : (bucket === 'Taxable' ? 'TAXABLE_CASH' : 'QUALIFIED_CASH');

    const sizePolicy = classifyDepositSizeBand({ amount: acctCash, policyParams, ss });
    sizePolicyByAccount[acct.accountId] = sizePolicy;

    let actionPreview = sizePolicy.action;
    let targetTicker = '-';
    let estDisplay = `$${acctCash.toFixed(2)}`;
    let statusNote = sizePolicy.summary;
    let priority = 'P2';

    if (!acct.phase0Cleared) {
      priority = 'HOLD';
      actionPreview = 'PHASE0_BLOCKED';
      statusNote = '⛔ Phase 0 Gate Locked — verify Tab 02 gates before placing buys';
    } else if (sizePolicy.holdInReserve) {
      priority = 'P3';
      actionPreview = 'HOLD_CARRY_FORWARD';
      targetTicker = 'RESIDUAL';
    } else {
      const sim = generateAccountConstrainedOrders({
        targetAccount: acct,
        deployableCash: acctCash,
        holdings,
        txns,
        prices,
        quotes: p.quotes,
        policyParams: p.policyParams,
        partnerVerification: p.partnerVerification,
        isPhase4Active,
        applySizeBand: true,
        ss
      });

      if (sim.blocked) {
        priority = 'HOLD';
        statusNote = sim.reason || 'Blocked by gate';
      } else if (sim.allSlotsAtOrAboveTarget || !sim.orders || sim.orders.length === 0) {
        priority = 'P3';
        actionPreview = 'ALL_AT_TARGET_OR_HOLD';
        statusNote = 'Underweight slots filled or residual < 1 share — hold';
      } else {
        priority = acctCash >= sizePolicy.lumpSumMinUsd ? 'P1' : (bucket === 'Taxable' && pendingClocks.undeployedDiv > 0 ? 'P1' : 'P2');
        targetTicker = sim.orders.map(o => `${o.ticker}(${o.shares}sh)`).join(', ');
        estDisplay = `$${(sim.totalAllocated || acctCash).toFixed(2)}`;
        statusNote = (sim.safetyCheck && !sim.safetyCheck.passed)
          ? `⛔ SAFETY GATE BLOCKED: ${(sim.safetyCheck.violations[0] || {}).message || 'Check violations'}`
          : `${sim.orders.length} order(s) ready | Residual $${(sim.residualCash || 0).toFixed(2)}`;
      }
    }

    const waveResUsd = fromCents(toCents(waveReservedByAcct[acct.accountId] || 0));
    const bkd = bucketBreakdownByAcct[acct.accountId] || { contribUsd: 0, settleUsd: 0, otherCashUsd: 0 };
    const recDeposits = acctTxns.filter(t => t && t.type === 'DEP_CONTRIB' && (t.daysSinceTrade === undefined || (t.daysSinceTrade >= 0 && t.daysSinceTrade <= 14)));
    const recDivs = acctTxns.filter(t => t && t.type === 'DIV_CASH' && (t.daysSinceTrade === undefined || (t.daysSinceTrade >= 0 && t.daysSinceTrade <= 30)));
    const sourceParts = [];
    if (recDeposits.length > 0) {
      const depSum = recDeposits.reduce((s, t) => s + Math.abs(parseFloat(t.amount) || 0), 0);
      sourceParts.push(`$${Math.round(depSum).toLocaleString()} recent deposit/credit on Tab 04`);
    }
    if (recDivs.length > 0) {
      const divSum = recDivs.reduce((s, t) => s + Math.abs(parseFloat(t.amount) || 0), 0);
      sourceParts.push(`$${Math.round(divSum).toLocaleString()} recent dividend/interest on Tab 04`);
    }
    if (sourceParts.length === 0) {
      if (bkd.contribUsd > 0 && bkd.settleUsd > 0) sourceParts.push('Tab 03 CASH_CONTRIB + CASH_SETTLE rows');
      else if (bkd.contribUsd > 0) sourceParts.push('Tab 03 CASH_CONTRIB row');
      else if (bkd.settleUsd > 0) sourceParts.push('Tab 03 CASH_SETTLE row');
      else sourceParts.push('Tab 03 unreserved cash / sweep balance');
    }
    const nextWaveLbl = earlyNextWave
      ? `${earlyNextWave.waveTitle || earlyNextWave.targetTicker} (${earlyNextWave.tradeDate})`
      : 'your next Staged Wave';
    let provenanceNote = `Why showing: ${sourceParts.join(' + ')}`;
    if (waveResUsd > 0 && earlyNextWave) {
      provenanceNote += ` (separate from $${Math.round(waveResUsd).toLocaleString()} reserved in CASH_P4 for ${nextWaveLbl})`;
    } else if (isPhase4Active) {
      provenanceNote += ` — if this belongs to ${nextWaveLbl}, click [Park for Next Wave]`;
    }

    totalDeployableUsd += acctCash;
    queueItems.push({
      priority,
      sourceType,
      accountId: acct.accountId,
      taxBucket: bucket,
      deployableCash: Number(acctCash.toFixed(2)),
      waveReservedUsd: waveResUsd,
      provenanceNote,
      sizeBand: sizePolicy.band,
      actionMode: actionPreview,
      targetTicker,
      estDisplay,
      statusNote
    });
  }

  // ENH-H6-01 + V36-03: Calendar-aware Staged Wave card (only [P1] on/after T-1 prep or trade date; overdue uncompleted waves emit OVERDUE_VERIFY_FILLS with remaining unfilled dollars; future waves show calm SCHEDULED countdown)
  if (waveSource && Array.isArray(waveSource.waves)) {
    const dueWaves = waveSource.waves.filter(w => w.status === 'ACTION DUE' || w.status === 'NEXT DUE');
    const knownAcctIds = accounts.map(a => a && a.accountId).filter(Boolean);
    for (const w of dueWaves) {
      const plannedAmt = parseFloat(w.plannedAmount !== undefined ? w.plannedAmount : ((w.plannedBonds || 0) + (w.plannedEquities || 0))) || 0;
      const acctLabel = w.accountId || w.accountsSummary || 'STAGE4_PLAN';
      const inferredBucket = w.taxBucket || (/TAX-01|TAX-02|TAXABLE/i.test(String(acctLabel)) && !/ROTH|TRAD|401K|HSA/i.test(String(acctLabel)) ? 'Taxable' : 'Qualified/Mixed');
      const rawTrade = String(w.tradeDate || '').trim();
      const rawPrep = String(w.prepDate || '').trim();
      const tradeIso = /^\d{4}-\d{2}-\d{2}$/.test(rawTrade) ? rawTrade : '';
      const prepIso = /^\d{4}-\d{2}-\d{2}$/.test(rawPrep)
        ? rawPrep
        : (tradeIso && typeof _prevBusinessDayIso === 'function' ? _prevBusinessDayIso(tradeIso) : '');
      const tPlus1Iso = (tradeIso && typeof _nextBusinessDayIso === 'function')
        ? _nextBusinessDayIso(tradeIso)
        : tradeIso;
      const isOverdueWave = !w.completed && w.status !== 'COMPLETED' && Boolean(tradeIso) && Boolean(tPlus1Iso) && todayIso > tPlus1Iso;
      const isWaveDueNow = (!tradeIso && w.status === 'ACTION DUE') ||
        (Boolean(tradeIso) && (todayIso >= tradeIso || (Boolean(prepIso) && todayIso >= prepIso)));
      const targetIso = prepIso || tradeIso;
      const daysAway = (!isWaveDueNow && targetIso && typeof _diffCalendarDaysIso === 'function')
        ? _diffCalendarDaysIso(todayIso, targetIso)
        : null;
      const isPrepToday = !isOverdueWave && isWaveDueNow && prepIso && todayIso === prepIso && (!tradeIso || todayIso < tradeIso);
      const priority = (isOverdueWave || isWaveDueNow) ? 'P1' : 'P3';
      const actionMode = isOverdueWave
        ? 'OVERDUE_VERIFY_FILLS'
        : (isWaveDueNow ? (isPrepToday ? 'WAVE_T1_PREP_TODAY' : 'FOLLOW_TAB_09_WAVE') : 'SCHEDULED_UPCOMING');

      // R39-04: Compute overdue wave remaining strictly from planned - filled lots/buys dated >= wave tradeDate (never cash/sweep balances!)
      const waveAcctSet = new Set();
      if (w.accountId && knownAcctIds.includes(w.accountId)) waveAcctSet.add(w.accountId);
      if (Array.isArray(w.accounts)) {
        for (const id of w.accounts) {
          if (id) waveAcctSet.add(id);
        }
      }
      const sumUp = String(w.accountsSummary || '').toUpperCase();
      if (sumUp) {
        for (const id of knownAcctIds) {
          if (sumUp.includes(String(id).toUpperCase())) waveAcctSet.add(id);
        }
      }
      const isCashLike = (slotStr, tkrStr) => String(slotStr || '').startsWith('CASH_') || /^(CASH|SPAXX|SWVXX|FDRXX|VMFXX)/i.test(String(tkrStr || ''));
      const filledLotsUsd = tradeIso
        ? holdings
          .filter(h => h && (waveAcctSet.size === 0 || waveAcctSet.has(h.accountId)) && !isCashLike(h.slotId, h.ticker) && String(h.acquisitionDate || '').slice(0, 10) >= tradeIso)
          .reduce((s, h) => s + (parseFloat(h.costBasis) || parseFloat(h.marketValue) || 0), 0)
        : 0;
      const filledBuysUsd = tradeIso
        ? txns
          .filter(t => t && (waveAcctSet.size === 0 || waveAcctSet.has(t.accountId)) && String(t.type || t.txnType || '').toUpperCase() === 'BUY' && !isCashLike('', t.ticker) && String(t.tradeDate || '').slice(0, 10) >= tradeIso)
          .reduce((s, t) => s + Math.abs(parseFloat(t.amount) || 0), 0)
        : 0;
      const filledOnOrAfterWaveUsd = Math.max(filledLotsUsd, filledBuysUsd);
      const remainingWaveAmt = w.remainingAmount !== undefined
        ? Math.max(0, parseFloat(w.remainingAmount) || 0)
        : (w.filledAmount !== undefined
          ? Math.max(0, plannedAmt - (parseFloat(w.filledAmount) || 0))
          : (isOverdueWave && tradeIso ? Math.max(0, plannedAmt - filledOnOrAfterWaveUsd) : plannedAmt));
      if (isOverdueWave && remainingWaveAmt <= 0.50) continue;

      const waveTitle = w.name || w.title || w.waveId || `Wave ${w.wave || ''}`;
      const statusNote = isOverdueWave
        ? `PAST DUE (${w.weekdayLabel || tradeIso}) — verify fills on Tab 09 Fill Recap before placing anything`
        : (isWaveDueNow
          ? (isPrepToday
            ? `T-1 PREP DUE TODAY (<4pm ET): ${waveTitle} — open Tab 09 / Generate Wave Tickets`
            : `${waveTitle}: ${tradeIso ? tradeIso + ' — ' : ''}open Tab 09 / Generate Staged Wave Tickets`)
          : `SCHEDULED UPCOMING (No action today): ${waveTitle} — Prep ${rawPrep || prepIso || tradeIso} -> Trade ${tradeIso}${daysAway !== null ? ` (${daysAway}d away)` : ''}`);
      queueItems.push({
        priority,
        sourceType: 'STAGED_WAVE',
        accountId: acctLabel,
        taxBucket: inferredBucket,
        deployableCash: Number(remainingWaveAmt.toFixed(2)),
        plannedAmount: Number(plannedAmt.toFixed(2)),
        remainingUnfilledUsd: Number(remainingWaveAmt.toFixed(2)),
        sizeBand: 'LUMP_SUM',
        actionMode,
        targetTicker: w.waveId || `WAVE_${w.wave || ''}`,
        waveTitle,
        tradeDate: tradeIso,
        prepDate: prepIso || rawPrep,
        daysAway,
        estDisplay: `$${remainingWaveAmt.toFixed(0)}`,
        statusNote
      });
    }
  }

  const pRank = { P1: 1, HOLD: 2, P2: 3, P3: 4 };
  queueItems.sort((a, b) => (pRank[a.priority] || 9) - (pRank[b.priority] || 9) || (b.deployableCash - a.deployableCash));

  const actionCount = queueItems.filter(q => q.priority === 'P1' || q.priority === 'P2').length;
  const blockedCount = queueItems.filter(q => q.priority === 'HOLD').length;
  const nextFutureWave = earlyNextWave;
  const result = {
    generatedAt: now.toISOString(),
    totalDeployableUsd: Number(totalDeployableUsd.toFixed(2)),
    actionCount,
    blockedCount,
    nextFutureWave,
    queueItems,
    sizePolicyByAccount,
    summary: `Unified Inflow Queue: ${queueItems.length} item(s) | $${totalDeployableUsd.toFixed(2)} deployable | ${actionCount} ready / ${blockedCount} held`
  };

  if (p.persistState !== false && !__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try {
      PropertiesService.getScriptProperties().setProperty(
        CONFIG.INGESTION.SCRIPT_PROPS.INFLOW_QUEUE_STATE_JSON,
        JSON.stringify({
          generatedAt: result.generatedAt,
          totalDeployableUsd: result.totalDeployableUsd,
          actionCount,
          blockedCount
        })
      );
    } catch (e) { }
  }

  return result;
}

/**
 * Renders the Unified Inflow & Distribution Action Queue into Tab 05 Section 7 (Rows 70-83).
 */
function writeUnifiedInflowQueueToSheet(engineSheet, queue) {
  if (!engineSheet) return;
  if (engineSheet.getMaxRows() < 85) {
    engineSheet.insertRowsAfter(engineSheet.getMaxRows(), 85 - engineSheet.getMaxRows());
  }
  engineSheet.getRange('A70:I83').clearContent().setBackground(null);

  const items = (queue && Array.isArray(queue.queueItems)) ? queue.queueItems : [];
  if (items.length === 0) {
    engineSheet.getRange(70, 1, 1, 9).setValues([[
      'OK', 'NONE', '-', 0, 'EMPTY', 'NO_ACTION_DUE', '-', '$0.00', 'All cash & dividends deployed or held below threshold.'
    ]]);
    engineSheet.getRange(70, 4).setNumberFormat('$#,##0.00');
    return;
  }

  const slice = items.slice(0, 14);
  const rows = slice.map(q => [
    q.priority,
    q.sourceType,
    q.accountId,
    q.deployableCash,
    q.sizeBand,
    q.actionMode,
    q.targetTicker,
    q.estDisplay,
    q.statusNote
  ]);
  engineSheet.getRange(70, 1, rows.length, 9).setValues(rows);
  engineSheet.getRange(70, 4, rows.length, 1).setNumberFormat('$#,##0.00');
  for (let i = 0; i < slice.length; i++) {
    if (slice[i].priority === 'HOLD' || String(slice[i].statusNote || '').includes('BLOCKED')) {
      engineSheet.getRange(70 + i, 1, 1, 9).setBackground('#f4cccc');
    } else if (slice[i].priority === 'P1') {
      engineSheet.getRange(70 + i, 1, 1, 9).setBackground('#d9ead3');
    }
  }
}

// =========================================================================
// ENH-E2 (v2.11.0): 48-HOUR PENDING ORDER MEMORY & PRE-TRANSFER ROUTER
// =========================================================================

/**
 * Records a user-placed trade ticket for 48 hours in PENDING_PLACED_ORDERS_JSON so repeat syncs/cockpit views
 * do not double-buy unsettled cash, and flags expired unfilled limit orders (ENH-E2).
 */
function recordPendingOrderPlacement(orderSpec, options) {
  const opts = options || {};
  const now = opts.now ? new Date(opts.now) : new Date();
  const holdHours = Math.max(1, parseFloat(opts.holdHours) || 48);
  const expires = new Date(now.getTime() + holdHours * 3600000);
  const propKey = CONFIG.INGESTION.SCRIPT_PROPS.PENDING_PLACED_ORDERS_JSON;

  let list = [];
  if (opts.propsStore && Array.isArray(opts.propsStore[propKey])) {
    list = opts.propsStore[propKey].slice();
  } else if (opts.propsStore && typeof opts.propsStore[propKey] === 'string') {
    try { list = JSON.parse(opts.propsStore[propKey]) || []; } catch (e) { list = []; }
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { list = JSON.parse(PropertiesService.getScriptProperties().getProperty(propKey) || '[]') || []; } catch (e) { list = []; }
  }

  const s = orderSpec || {};
  const rec = {
    placementId: s.placementId || `ORD_${now.getTime()}_${Math.floor(Math.random() * 1000)}`,
    accountId: String(s.accountId || '').trim(),
    ticker: String(s.ticker || '').trim().toUpperCase(),
    side: String(s.side || s.action || 'BUY').trim().toUpperCase(),
    estDollars: fromCents(toCents(parseFloat(s.estDollars !== undefined ? s.estDollars : s.amountUsd) || 0)),
    shares: parseFloat(s.shares) || 0,
    placedAtIso: now.toISOString(),
    expiresAtIso: expires.toISOString()
  };

  // Dedupe identical open placement on same account + ticker within window
  list = list.filter(x => !(x.accountId === rec.accountId && x.ticker === rec.ticker && x.side === rec.side));
  list.push(rec);

  if (opts.propsStore && typeof opts.propsStore === 'object') {
    opts.propsStore[propKey] = JSON.stringify(list);
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    PropertiesService.getScriptProperties().setProperty(propKey, JSON.stringify(list));
  }
  return rec;
}

/**
 * Evaluates placed orders against Tab 04 settled transactions and the 48h TTL clock.
 * Returns active un-expired holds, per-account BUY dollar suppression, and expired unfilled alerts.
 */
function getActivePendingOrders(options) {
  const opts = options || {};
  const now = opts.now ? new Date(opts.now) : new Date();
  const txns = Array.isArray(opts.txns) ? opts.txns : [];
  const propKey = CONFIG.INGESTION.SCRIPT_PROPS.PENDING_PLACED_ORDERS_JSON;

  let list = [];
  if (opts.propsStore && Array.isArray(opts.propsStore[propKey])) {
    list = opts.propsStore[propKey].slice();
  } else if (opts.propsStore && typeof opts.propsStore[propKey] === 'string') {
    try { list = JSON.parse(opts.propsStore[propKey]) || []; } catch (e) { list = []; }
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { list = JSON.parse(PropertiesService.getScriptProperties().getProperty(propKey) || '[]') || []; } catch (e) { list = []; }
  }

  const toDateStr = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d || '').trim().slice(0, 10));
  const activeOrders = [];
  const filledOrders = [];
  const expiredUnfilledOrders = [];
  const pendingBuyUsdByAccount = {};

  for (const ord of list) {
    const placedDate = String(ord.placedAtIso || '').slice(0, 10);
    const isMatchedFill = txns.some(t => {
      const tType = String(t.type || t.txnType || '').toUpperCase();
      const sideMatch = ord.side === 'BUY' ? (tType === 'BUY' || tType === 'DRIP_BUY') : tType.startsWith('SELL');
      return t.accountId === ord.accountId &&
        String(t.ticker || '').toUpperCase() === ord.ticker &&
        sideMatch &&
        (!placedDate || toDateStr(t.tradeDate) >= placedDate);
    });

    if (isMatchedFill) {
      filledOrders.push(ord);
      continue;
    }

    const expMs = new Date(ord.expiresAtIso || 0).getTime();
    if (!isNaN(expMs) && now.getTime() > expMs) {
      expiredUnfilledOrders.push(ord);
      continue;
    }

    activeOrders.push(ord);
    if (ord.side === 'BUY') {
      pendingBuyUsdByAccount[ord.accountId] = fromCents(toCents(pendingBuyUsdByAccount[ord.accountId] || 0) + toCents(ord.estDollars || 0));
    }
  }

  return {
    activeOrders,
    filledOrders,
    expiredUnfilledOrders,
    pendingBuyUsdByAccount
  };
}

/**
 * ENH-E2 Pre-Transfer Monthly Savings Router ("Where Should New Savings Go First?").
 * Answers where to ACH new monthly cash (Emergency Floor -> HSA -> W-2/Solo 401k Election -> Taxable DCA)
 * before transferring money between bank and brokerage accounts.
 */
function routeNewMonthlySavingsPreTransfer(params) {
  const p = params || {};
  const amountUsd = Math.max(0, parseFloat(p.amountUsd !== undefined ? p.amountUsd : p.surplus) || 0);
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS);
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const prices = p.prices || ((typeof _extractPricesFromHoldings === 'function') ? _extractPricesFromHoldings(holdings) : CONFIG.REFERENCE_PRICES);
  const roles = (typeof resolveHouseholdAccountRoles === 'function')
    ? resolveHouseholdAccountRoles(accounts)
    : { emergBank: 'ACCT-EMERG-01', hsa: 'ACCT-HSA-01', soloTrad: 'ACCT-T401K-01', soloRoth: 'ACCT-R401K-01', taxDcaFrac: 'ACCT-TAX-02' };

  const emergTotal = holdings
    .filter(h => normalizeTaxBucket(h.taxBucket) === 'Emergency_Reserve')
    .reduce((s, h) => s + (parseFloat(h.marketValue) || 0), 0);

  const hhCfg = p.householdCfg || ((typeof getEffectiveHouseholdConfig === 'function') ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG);
  const activeYrInfo = typeof resolveActiveTaxYear === 'function'
    ? resolveActiveTaxYear({ planningTaxYear: p.planningTaxYear, taxYear: p.taxYear, asOfDate: p.asOfDate, householdConfig: hhCfg })
    : { activeTaxYear: String(p.taxYear || hhCfg.taxYear || '2026') };
  const resolvedTp = typeof resolveStatutoryTaxPack === 'function'
    ? resolveStatutoryTaxPack(activeYrInfo.activeTaxYear, { taxPackOverride: p.taxPack, policyParams, ss })
    : { pack: {} };
  const pack = p.taxPack || (resolvedTp && resolvedTp.pack) || {};
  const contribElig = (typeof evaluateAccountContributionEligibility === 'function')
    ? evaluateAccountContributionEligibility({
      ss,
      householdCfg: hhCfg,
      accounts,
      holdings,
      policyParams,
      taxPack: pack,
      ytdHsaContrib: p.ytdHsaContrib,
      hsaCoverageType: p.hsaCoverageType,
      enrolledInMedicare: p.enrolledInMedicare,
      hasDisqualifyingFsa: p.hasDisqualifyingFsa,
      earnedIncomeUsd: p.earnedIncomeUsd,
      w2Wages: p.w2Wages,
      projectedConsultingNetQbi: p.projectedConsultingNetQbi,
      coveredByWorkplacePlan: p.coveredByWorkplacePlan,
      spouseCoveredByWorkplacePlan: p.spouseCoveredByWorkplacePlan,
      employmentRegime: p.employmentRegime
    })
    : null;

  const activeHsaAcct = accounts.find(a => a && (a.role === 'QUAL_HSA' || /HSA/i.test(String(a.accountId || ''))) && a.acceptsContributions !== false && String(a.contributionMode || '').toUpperCase() !== 'REBALANCE_ONLY');
  const hsaCap = (pack.retirementCaps && pack.retirementCaps.hsaFamily) || 8750;
  const hsaRoom = p.hsaRoom !== undefined
    ? Math.max(0, parseFloat(p.hsaRoom))
    : (contribElig
      ? ((activeHsaAcct && contribElig.hsa.eligible) ? contribElig.hsa.remainingHsaRoomUsd : 0)
      : Math.max(0, hsaCap - (parseFloat(p.ytdHsaContrib) || 0)));

  const skippedTiers = [];
  if (p.hsaRoom === undefined && contribElig && (!contribElig.hsa.eligible || !activeHsaAcct)) {
    skippedTiers.push({ tier: 'TIER 2 (HSA)', reason: contribElig.hsa.plainReason });
  }

  let switchEval = null;
  if (typeof evaluateW2EmployerSwitchoverAnd402g === 'function' && (p.w2Wages !== undefined || p.projectedConsultingNetQbi !== undefined || p.priorYearFicaWagesUsd !== undefined)) {
    switchEval = evaluateW2EmployerSwitchoverAnd402g({
      ownerAge: parseInt(p.ownerAge || hhCfg.ownerAge, 10) || 44,
      employmentRegime: p.employmentRegime || hhCfg.employmentRegime || 'HYBRID_W2_AND_CONSULTING',
      w2Wages: parseFloat(p.w2Wages) || 0,
      otherOrdinaryIncome: parseFloat(p.spouseWagesOrOtherOrd) || 0,
      projectedConsultingNetQbi: parseFloat(p.projectedConsultingNetQbi) || 0,
      priorYearFicaWagesUsd: parseFloat(p.priorYearFicaWagesUsd) || 0,
      ytdW2EmployeeDeferral: parseFloat(p.ytdW2Deferral) || 0,
      ytdSoloEmployeeDeferral: parseFloat(p.ytdSoloEmpDeferral) || 0,
      ytdSoloEmployerContrib: parseFloat(p.ytdSoloErContrib) || 0,
      filingStatus: hhCfg.filingStatus || 'mfj'
    }, pack);
  }

  const hasActiveQualAcct = (idOrRole) => accounts.some(a => a && (a.accountId === idOrRole || a.role === idOrRole) && a.acceptsContributions !== false && String(a.contributionMode || '').toUpperCase() !== 'REBALANCE_ONLY');
  const qualRoomAvailable = switchEval
    ? (switchEval.remaining402gEmployeeRoom + switchEval.availableSoloProfitSharing)
    : 0;
  const iraRoomAvailable = contribElig ? contribElig.recommendedHouseholdIraContribUsd : 0;
  const autoQualCap = (qualRoomAvailable > 0 && (hasActiveQualAcct(roles.soloTrad) || hasActiveQualAcct(roles.soloRoth)))
    ? qualRoomAvailable
    : iraRoomAvailable;
  const scheduledQualCap = p.scheduledQualContrib !== undefined
    ? Math.max(0, parseFloat(p.scheduledQualContrib) || 0)
    : Math.min(amountUsd, autoQualCap);

  if (p.scheduledQualContrib === undefined && contribElig && qualRoomAvailable === 0 && iraRoomAvailable === 0) {
    const firstInv = (contribElig.iraInvestors || [])[0];
    if (firstInv) skippedTiers.push({ tier: 'TIER 3 (IRA)', reason: firstInv.plainExplanation });
  }

  const cascade = computeFiveTierSurplusCascade(
    amountUsd,
    emergTotal,
    hsaRoom,
    scheduledQualCap,
    parseFloat(p.currentHobbyVal) || 0,
    p.hobbyCapOverride,
    { ss, policyParams, coreTaxableTarget: p.coreTaxableTarget }
  );

  const steps = [];
  const maskFor = (acctId) => {
    const a = accounts.find(x => x && x.accountId === acctId);
    return a && typeof maskAccountSuffix === 'function' ? maskAccountSuffix(a.accountNumber, acctId) : acctId;
  };

  if (cascade.tier1Emerg > 0) {
    steps.push({
      tier: 'TIER 1',
      destinationAccountId: roles.emergBank || 'ACCT-EMERG-01',
      accountMask: maskFor(roles.emergBank || 'ACCT-EMERG-01'),
      amountUsd: fromCents(toCents(cascade.tier1Emerg)),
      taxRule: 'Emergency Reserve Floor (Cash / HYSA)',
      buyPreview: 'Keep liquid in HYSA / Treasury reserve — do NOT invest in equities.'
    });
  }
  if (cascade.tier2Hsa > 0) {
    steps.push({
      tier: 'TIER 2',
      destinationAccountId: roles.hsa || 'ACCT-HSA-01',
      accountMask: maskFor(roles.hsa || 'ACCT-HSA-01'),
      amountUsd: fromCents(toCents(cascade.tier2Hsa)),
      taxRule: 'Triple-Tax-Free HSA (§ 223)',
      buyPreview: 'Invest inside HSA via Section 8 Roth/HSA cascade (AVUV / AVLV).'
    });
  }
  if (cascade.tier3Qual > 0) {
    const usingIraFallback = p.scheduledQualContrib === undefined && qualRoomAvailable === 0 && iraRoomAvailable > 0;
    if (usingIraFallback) {
      const invTop = (contribElig && contribElig.iraInvestors && contribElig.iraInvestors[0]) || {};
      const preferRoth = invTop.recommendedAction === 'CONTRIBUTE_DIRECT_ROTH' || invTop.recommendedAction === 'BACKDOOR_ROTH_CLEAN';
      const rothDestAcct = accounts.find(a => a && normalizeTaxBucket(a.taxBucket) === 'Tax-Free' && !/401K|HSA/i.test(String(a.accountId || '')) && a.acceptsContributions !== false);
      const tradDestAcct = accounts.find(a => a && normalizeTaxBucket(a.taxBucket) === 'Tax-Deferred' && !/401K/i.test(String(a.accountId || '')) && a.acceptsContributions !== false);
      const iraDest = (preferRoth ? (rothDestAcct || tradDestAcct) : (tradDestAcct || rothDestAcct)) || { accountId: roles.rothIraA || 'ACCT-ROTH-01' };
      steps.push({
        tier: 'TIER 3',
        destinationAccountId: iraDest.accountId,
        accountMask: maskFor(iraDest.accountId),
        amountUsd: fromCents(toCents(cascade.tier3Qual)),
        taxRule: invTop.plainExplanation || 'Eligible IRA Contribution',
        buyPreview: preferRoth ? 'Roth IRA Factor/Core ETFs (tax-free growth)' : 'Traditional IRA Treasury/TIPS (SCHR / SCHP)'
      });
    } else {
      const elec = switchEval ? switchEval.recommendedElection : 'PRE_TAX_TRADITIONAL';
      const qualDest = elec === 'PRE_TAX_TRADITIONAL' ? (roles.soloTrad || 'ACCT-T401K-01') : (roles.soloRoth || 'ACCT-R401K-01');
      steps.push({
        tier: 'TIER 3',
        destinationAccountId: qualDest,
        accountMask: maskFor(qualDest),
        amountUsd: fromCents(toCents(cascade.tier3Qual)),
        taxRule: switchEval ? `Election: ${elec} (${switchEval.employmentRegime})` : 'Employer / Solo 401(k)',
        buyPreview: elec === 'PRE_TAX_TRADITIONAL' ? 'Traditional Bond Ballast (SCHR / SCHP)' : 'Roth Equity Factor Growth (AVLV / AVUV)'
      });
    }
  }

  let taxableOrdersPreview = null;
  if (cascade.tier4Taxable > 0) {
    const taxAcct = accounts.find(a => a && a.accountId === (roles.taxDcaFrac || 'ACCT-TAX-02'))
      || accounts.find(a => normalizeTaxBucket(a.taxBucket) === 'Taxable')
      || { accountId: roles.taxDcaFrac || 'ACCT-TAX-02', taxBucket: 'Taxable', phase0Cleared: true, fractionalSupported: true };
    taxableOrdersPreview = generateAccountConstrainedOrders({
      targetAccount: taxAcct,
      deployableCash: cascade.tier4Taxable,
      holdings,
      txns,
      prices,
      policyParams,
      isPhase4Active: Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', false)),
      applySizeBand: true,
      ss
    });
    const orderSummary = (taxableOrdersPreview.orders && taxableOrdersPreview.orders.length > 0)
      ? taxableOrdersPreview.orders.map(o => `BUY ${o.shares} sh ${o.ticker} ($${o.orderDollars.toFixed(0)})`).join(', ')
      : (taxableOrdersPreview.sizePolicy ? taxableOrdersPreview.sizePolicy.summary : 'Hold carry-forward');
    steps.push({
      tier: 'TIER 4',
      destinationAccountId: taxAcct.accountId,
      accountMask: maskFor(taxAcct.accountId),
      amountUsd: fromCents(toCents(cascade.tier4Taxable)),
      taxRule: 'Taxable DCA (51.1% Capacity + Wash-Sale Guarded)',
      buyPreview: orderSummary
    });
  }
  if (cascade.tier5Hobby > 0) {
    steps.push({
      tier: 'TIER 5',
      destinationAccountId: 'HOBBY_SLEEVE',
      accountMask: 'CAPPED',
      amountUsd: fromCents(toCents(cascade.tier5Hobby)),
      taxRule: 'Satellite / Hobby Overflow Cap',
      buyPreview: 'Optional discretionary sleeve within IPS hobby cap.'
    });
  }

  return {
    amountUsd,
    cascade,
    switchEval,
    eligibility: contribElig,
    skippedTiers,
    steps,
    taxableOrdersPreview,
    summary: `Pre-Transfer Routing ($${amountUsd.toFixed(0)}): ` + steps.map(s => `${s.tier} -> ${s.destinationAccountId} $${s.amountUsd.toFixed(0)}`).join(' | ')
  };
}

// =========================================================================
// v3.1.0 (ENH-A6): CASH-DRAG MONITOR & OPPORTUNITY-COST TRACKER
// =========================================================================

/**
 * Evaluates uninvested deployable cash age (CONTRIB > 5 B-Days / ~7 C-Days, DIV > 30 C-Days)
 * and annualized opportunity drag (default 200 bps = 2.0%/yr equity premium over cash sweep).
 * Excludes Emergency_Reserve and active Phase 4 intentional staged tranches (CASH_P4).
 */
function evaluateCashDragAndOpportunityCost(params) {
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

  const policyParams = loadPolicyParams(ss, p.policyParams);
  const dragBps = p.opportunityDragBps !== undefined
    ? Math.max(0, parseFloat(p.opportunityDragBps) || 0)
    : Math.max(0, parseFloat(getPolicyParam(policyParams, 'CASH_DRAG_OPPORTUNITY_BPS', 200)) || 200);
  const phase4Active = p.isPhase4Active !== undefined
    ? Boolean(p.isPhase4Active)
    : Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', false));

  const idleItems = [];
  let stagedExemptCashUsd = 0;

  for (const h of holdings) {
    if (!h) continue;
    const bucket = normalizeTaxBucket(h.taxBucket || 'Taxable');
    if (bucket === 'Emergency_Reserve' || bucket === 'Excluded_Hobby' || bucket === 'Excluded_Satellite') continue;

    const ticker = String(h.ticker || '').trim().toUpperCase();
    const slotId = String(h.slotId || '').trim().toUpperCase();
    const mv = Math.max(0, parseFloat(h.marketValue) || 0);
    if (mv <= 0.01) continue;

    const isCash = ticker.startsWith('CASH_') || slotId.startsWith('CASH_') ||
      ['SPAXX', 'FDRXX', 'FZFXX', 'FCASH', 'SWVXX', 'SNVXX', 'SNOXX', 'VMFXX'].includes(ticker);
    if (!isCash) continue;

    if ((slotId === 'CASH_P4' || ticker === 'CASH_P4') && phase4Active) {
      stagedExemptCashUsd = fromCents(toCents(stagedExemptCashUsd + mv));
      continue;
    }

    const acctId = String(h.accountId || '').trim();
    const fallbackAge = (h.daysHeld !== undefined && h.daysHeld < 900) ? Math.max(0, parseFloat(h.daysHeld) || 0) : 0;
    let ageDays = fallbackAge;
    let reasonCode = 'IDLE_DEPLOYABLE';
    let maxWindowDays = 7;

    if (slotId === 'CASH_CONTRIB' || ticker === 'CASH_CONTRIB') {
      const matchingTx = txns.filter(t => t && t.accountId === acctId && t.type === 'DEP_CONTRIB' && t.daysSinceTrade !== undefined && t.daysSinceTrade >= 0);
      if (matchingTx.length > 0) {
        ageDays = Math.max(...matchingTx.map(t => parseFloat(t.daysSinceTrade) || 0));
      }
      maxWindowDays = 7; // 5 business days ~= 7 calendar days
      reasonCode = ageDays > maxWindowDays ? 'OVERDUE_5BD_CONTRIB' : 'CONTRIB_CLOCK_ACTIVE';
    } else if (slotId === 'CASH_SETTLE' || ticker === 'CASH_SETTLE') {
      const matchingTx = txns.filter(t => t && t.accountId === acctId && t.type === 'DIV_CASH' && t.daysSinceTrade !== undefined && t.daysSinceTrade >= 0);
      if (matchingTx.length > 0) {
        ageDays = Math.max(...matchingTx.map(t => parseFloat(t.daysSinceTrade) || 0));
      }
      maxWindowDays = 30;
      reasonCode = ageDays > maxWindowDays ? 'OVERDUE_30CD_DIV' : 'DIV_CLOCK_ACTIVE';
    } else {
      maxWindowDays = 7;
      reasonCode = ageDays > maxWindowDays ? 'OVERDUE_IDLE_CASH' : 'IDLE_CASH_ACTIVE';
    }

    const overdue = ageDays > maxWindowDays;
    const itemAnnualDrag = fromCents(toCents(mv * (dragBps / 10000)));
    const itemAccruedDrag = fromCents(toCents(mv * (dragBps / 10000) * (ageDays / 365)));
    idleItems.push({
      accountId: acctId,
      taxBucket: bucket,
      ticker: ticker || slotId,
      slotId,
      amountUsd: fromCents(toCents(mv)),
      ageDays: Math.round(ageDays),
      maxWindowDays,
      overdue,
      reasonCode,
      annualizedDragUsd: itemAnnualDrag,
      accruedDragUsd: itemAccruedDrag
    });
  }

  const totalIdleDeployableUsd = fromCents(idleItems.reduce((s, it) => s + toCents(it.amountUsd), 0));
  const overdueCashUsd = fromCents(idleItems.filter(it => it.overdue).reduce((s, it) => s + toCents(it.amountUsd), 0));
  const annualizedDragUsd = fromCents(toCents(totalIdleDeployableUsd * (dragBps / 10000)));
  const accruedDragUsd = fromCents(idleItems.reduce((s, it) => s + toCents(it.accruedDragUsd), 0));
  const maxAgeDays = idleItems.length > 0 ? Math.max(...idleItems.map(it => it.ageDays)) : 0;

  let status = 'OPTIMAL_ZERO_DRAG';
  if (overdueCashUsd > 0) status = 'OVERDUE_ALERT';
  else if (totalIdleDeployableUsd > 0) status = 'ACTIVE_CLOCK';

  const summary = totalIdleDeployableUsd <= 0
    ? (phase4Active
      ? `Cash Drag: $0 idle deployable cash ($${Math.round(stagedExemptCashUsd).toLocaleString()} Phase 4 staged exempt).`
      : 'Cash Drag: $0 idle deployable cash.')
    : `Cash Drag [${status}]: $${Math.round(totalIdleDeployableUsd).toLocaleString()} idle (max ${maxAgeDays}d, $${Math.round(overdueCashUsd).toLocaleString()} overdue) -> ~$${annualizedDragUsd.toFixed(0)}/yr (${dragBps} bps) drag`;

  return {
    status,
    dragBps,
    phase4Active,
    totalIdleDeployableUsd,
    overdueCashUsd,
    stagedExemptCashUsd,
    annualizedDragUsd,
    accruedDragUsd,
    maxAgeDays,
    idleItems,
    summary
  };
}

// =========================================================================
// ENH-H6-02: INLINE COCKPIT ORDER TICKET & FIDELITY BASKET % CALCULATOR
// =========================================================================

/**
 * Generates a ready-to-paste custodian order ticket + dynamic Fidelity Basket % split
 * directly from live cash without modal typing prompts (Zero-PII verified).
 */
function generateInlineCockpitOrderTicket(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const accountId = String(p.accountId || '').trim() || 'ACCT-TAX-02';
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
    accounts = resolveActiveAccountsConfig();
  }

  const targetAccount = accounts.find(a => a && a.accountId === accountId) || {
    accountId,
    custodian: /TAX-02|HSA|R401K|T401K/i.test(accountId) ? 'Fidelity' : 'Schwab',
    taxBucket: /TAX/i.test(accountId) ? 'Taxable' : (/TRAD|T401K/i.test(accountId) ? 'Tax-Deferred' : 'Tax-Free'),
    fractionalSupported: /TAX-02|HSA|R401K|T401K/i.test(accountId),
    phase0Cleared: true
  };

  let deployableCash = parseFloat(p.deployableCash);
  if (isNaN(deployableCash) || deployableCash <= 0) {
    deployableCash = holdings
      .filter(h => h && h.accountId === accountId && /^(CASH|SPAXX|SWVXX|FDRXX)/i.test(String(h.ticker || '')))
      .reduce((s, h) => s + (parseFloat(h.marketValue) || 0), 0);
  }
  deployableCash = Math.max(0, fromCents(toCents(deployableCash)));

  const prices = p.prices || ((typeof _extractPricesFromHoldings === 'function') ? _extractPricesFromHoldings(holdings) : CONFIG.REFERENCE_PRICES);
  const policyParams = p.policyParams || loadPolicyParams(ss);
  const isPhase4Active = p.isPhase4Active !== undefined
    ? Boolean(p.isPhase4Active)
    : Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', false));

  const sim = generateAccountConstrainedOrders({
    targetAccount,
    deployableCash,
    holdings,
    txns,
    prices,
    quotes: p.quotes,
    policyParams,
    archetypeId: p.archetypeId || policyParams.PORTFOLIO_ARCHETYPE || policyParams.ARCHETYPE_ID || undefined,
    strategyMatrix: p.strategyMatrix,
    partnerVerification: p.partnerVerification,
    isPhase4Active,
    applySizeBand: p.applySizeBand !== false,
    ss
  });

  const orders = sim.orders || [];
  const useFrac = sim.effectiveFractional !== undefined ? Boolean(sim.effectiveFractional) : Boolean(targetAccount.fractionalSupported);
  let fidelityBasketAllocation = {
    basketEligible: false,
    hasPartnerDiversion: false,
    weights: [],
    warning: ''
  };

  if (useFrac && orders.length > 0 && (sim.totalAllocated || 0) > 0) {
    const partnerTickers = new Set(['SCHB', 'SPTM', 'IXUS', 'SPDW', 'SPEM', 'DISV', 'FNDC']);
    const diverted = orders.filter(o => partnerTickers.has(String(o.ticker || '').toUpperCase()));
    if (diverted.length > 0) {
      fidelityBasketAllocation = {
        basketEligible: false,
        hasPartnerDiversion: true,
        weights: [],
        warning: `DO NOT USE SAVED BASKET: Underwater/wash partner diversion (${diverted.map(d => d.ticker).join(', ')}) active — place individual ETF orders below.`
      };
    } else {
      const weights = orders.map(o => {
        const ordUsd = o.orderDollars !== undefined ? o.orderDollars : (o.allocDollars || 0);
        return {
          ticker: o.ticker,
          dollars: fromCents(toCents(ordUsd)),
          pct: Number((((ordUsd || 0) / sim.totalAllocated) * 100).toFixed(1))
        };
      });
      const pctSum = Number(weights.reduce((s, w) => s + w.pct, 0).toFixed(1));
      if (weights.length > 0 && Math.abs(pctSum - 100.0) > 0.01) {
        let maxIdx = 0;
        for (let i = 1; i < weights.length; i++) {
          if (weights[i].dollars > weights[maxIdx].dollars) maxIdx = i;
        }
        weights[maxIdx].pct = Number((weights[maxIdx].pct + (100.0 - pctSum)).toFixed(1));
      }
      fidelityBasketAllocation = {
        basketEligible: true,
        hasPartnerDiversion: false,
        weights,
        warning: `One-Time Fidelity Basket Split ($${Number(sim.totalAllocated).toFixed(2)}): ${weights.map(w => `${w.pct}% ${w.ticker}`).join(' | ')}`
      };
    }
  }

  const acctSuffix = (typeof maskAccountSuffix === 'function')
    ? maskAccountSuffix(targetAccount.accountNumber || '', accountId)
    : accountId;
  const headerLine = `[${accountId} (${acctSuffix}) | Deploy $${deployableCash.toFixed(2)} | Place 10:00–11:30 AM ET]`;
  const lines = [headerLine];
  if (sim.blocked) {
    lines.push(`⛔ BLOCKED: ${sim.reason || 'Gate locked'}`);
  } else if (orders.length === 0) {
    lines.push(`HOLD / $0 ORDERS: ${sim.reason || 'Residual below 1 share or all slots at target.'}`);
  } else {
    orders.forEach((o, idx) => {
      const qtyStr = useFrac ? `${Number(o.shares).toFixed(4)} sh ($${Number(o.allocDollars).toFixed(2)})` : `${o.shares} sh`;
      lines.push(`${idx + 1}) BUY ${qtyStr} ${o.ticker} @ Limit <= $${Number(o.limitPrice || o.price || 0).toFixed(2)} [${o.reason}]`);
      if (o.whyThisOrder) {
        lines.push(`   ↳ Why: ${o.whyThisOrder}`);
      }
    });
    if (fidelityBasketAllocation.warning) lines.push(fidelityBasketAllocation.warning);
    lines.push(`Est. Allocated: $${Number(sim.totalAllocated || 0).toFixed(2)} | Residual: $${Number(sim.residualCash || 0).toFixed(2)} | B1 SHA: ${(sim.safetyCheck && sim.safetyCheck.ticketHash ? sim.safetyCheck.ticketHash.slice(0, 12) : 'NONE')}`);
  }

  const rawText = lines.join('\n');
  const copyPasteTicketText = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(rawText) : rawText;
  const leakAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(copyPasteTicketText) : { clean: true };

  const ticketCore = {
    ok: !sim.blocked && Boolean(sim.safetyCheck ? sim.safetyCheck.passed : true),
    blocked: Boolean(sim.blocked),
    reason: sim.reason || '',
    accountId,
    deployableCash,
    orders,
    totalAllocated: sim.totalAllocated || 0,
    residualCash: sim.residualCash || 0,
    effectiveFractional: useFrac,
    fractionalPolicy: sim.fractionalPolicy || null,
    fidelityBasketAllocation,
    safetyCheck: sim.safetyCheck || { passed: !sim.blocked, ticketHash: '' },
    brokerExecutionSpec: sim.brokerExecutionSpec || [],
    copyPasteTicketText,
    zeroPiiClean: Boolean(leakAudit.clean)
  };
  ticketCore.beginnerCard = formatBeginnerBrokerageOrderCard(ticketCore, {
    custodian: targetAccount.custodian,
    accountName: targetAccount.accountName || accountId,
    accountNumber: targetAccount.accountNumber || '',
    fractionalSupported: useFrac
  });

  return ticketCore;
}

// =========================================================================
// UX-05: PLAIN-ENGLISH "WHY THIS ORDER?" DECISION TRACE EXPLAINER
// =========================================================================

/**
 * Generates a plain-English one-sentence explanation from an order's trace without touching share/dollar math.
 */
function explainOrderDecisionPlainEnglish(order, context) {
  const o = order || {};
  const ctx = context || {};
  const holdings = Array.isArray(ctx.holdings) ? ctx.holdings : [];
  const tkr = String(o.ticker || '').trim().toUpperCase();
  const reason = String(o.reason || '').toUpperCase();
  const actionType = String(o.actionType || o.action || '').toUpperCase();
  const slotId = String(o.slotId || '').trim();
  const gapVal = parseFloat(o.slotGap);
  const gapStr = (!isNaN(gapVal) && gapVal > 0) ? `$${Math.round(gapVal).toLocaleString()}` : 'underweight';
  const limPx = parseFloat(o.limitPrice) || 0;

  // 1. T-1 Prep liquidation / transfer
  if (actionType.includes('LIQUIDATE') || actionType.includes('SELL') || actionType.includes('TRANSFER CASH')) {
    return 'Moving/liquidating money-market reserve before 4:00 PM ET today (T-1) so settled cash is ready for tomorrow morning ETF limit orders.';
  }

  // 2. Wash-sale hard hold (On Hold card)
  if (o.blockedByWashSale || actionType.includes('WASH') || reason.includes('WASH_BLOCK')) {
    const unblockNote = o.unblockDateIso ? `until ${o.unblockDateIso}` : 'until Day 31';
    return `Holding off on ${tkr} ${unblockNote} so buying inside an IRA/401(k)/HSA cannot permanently disallow a recent taxable tax loss (Rev. Rul. 2008-5).`;
  }

  // 3. Tax-loss / wash-sale harvest partner diversion
  const primaryForPartner = {
    IXUS: 'VXUS', SPDW: 'VXUS', SPEM: 'VXUS',
    SCHB: 'VTI', SPTM: 'VTI',
    DISV: 'AVDV', FNDC: 'AVDV'
  };
  const primaryTkr = primaryForPartner[tkr] || null;
  if (primaryTkr || reason.includes('PARTNER') || reason.includes('UNDERWATER') || reason.includes('WASH')) {
    const targetPrimary = primaryTkr || 'the primary ETF';
    let worstLossPct = null;
    for (const h of holdings) {
      if (!h || normalizeTaxBucket(h.taxBucket || 'Taxable') !== 'Taxable') continue;
      if (String(h.ticker || '').trim().toUpperCase() === targetPrimary && (parseFloat(h.shares) || 0) > 0) {
        const up = parseFloat(h.unrealizedPct);
        if (!isNaN(up) && (worstLossPct === null || up < worstLossPct)) worstLossPct = up;
      }
    }
    if (worstLossPct !== null && worstLossPct < 0) {
      return `Buying ${tkr} instead of ${targetPrimary} because your ${targetPrimary} lot is down ${(Math.abs(worstLossPct) * 100).toFixed(1)}% — keeping a clean 30-day window to harvest that tax loss.`;
    }
    return `Buying ${tkr} instead of ${targetPrimary} to stay fully invested in the ${slotId || 'target'} sleeve without triggering a 30-day wash-sale conflict.`;
  }

  // 4. Bucket-aware tax-location explanation
  const acct = ctx.targetAccount || {};
  const acctId = String(o.accountId || acct.accountId || '');
  let bucket = acct.taxBucket ? normalizeTaxBucket(acct.taxBucket) : '';
  if (!bucket) {
    if (/TRAD|T401K|TIRA/i.test(acctId)) bucket = 'Tax-Deferred';
    else if (/ROTH|HSA|R401K/i.test(acctId)) bucket = 'Tax-Free';
    else bucket = 'Taxable';
  }
  const limText = limPx > 0 ? ` using a $${limPx.toFixed(2)} limit price collar` : '';
  if (bucket === 'Tax-Deferred') {
    return `Buying ${tkr} inside Pre-Tax Traditional so ordinary bond interest is sheltered from current income tax while closing a ${gapStr} target gap${limText}.`;
  }
  if (bucket === 'Tax-Free') {
    return `Buying ${tkr} inside Tax-Free Roth/HSA so long-term factor equity growth compounds tax-free while closing a ${gapStr} target gap${limText}.`;
  }
  const ftcNote = (tkr === 'VXUS' || tkr === 'AVDV') ? ' (preserving Foreign Tax Credit eligibility)' : '';
  return `Buying ${tkr} in Taxable to close a ${gapStr} underweight gap with low tax drag${ftcNote}${limText}.`;
}

/**
 * Wave B: Size-gated fractional vs whole-share Limit policy (FRACTIONAL_MAX_ORDER_USD).
 * Preserves uncapped fractional behavior when threshold is 0 or unset; enforces whole-share Limit above threshold.
 */
function resolveEffectiveFractionalSupport(targetAccount, orderOrDeployableUsd, policyParams, householdCfg) {
  const acct = targetAccount || {};
  const pol = policyParams && typeof policyParams === 'object' ? policyParams : {};
  const hh = householdCfg && typeof householdCfg === 'object'
    ? householdCfg
    : (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : {}) || {};
  const custProfile = (typeof getCustodianProfile === 'function')
    ? getCustodianProfile(acct)
    : { supportsFractionalEtf: Boolean(acct.fractionalSupported) };
  const acctSupportsFrac = acct.fractionalSupported !== undefined
    ? Boolean(acct.fractionalSupported)
    : Boolean(custProfile && custProfile.supportsFractionalEtf);
  const capCandidates = [
    acct.fractionalMaxOrderUsd,
    pol.FRACTIONAL_MAX_ORDER_USD,
    hh.fractionalMaxOrderUsd
  ];
  let maxOrderCapUsd = 0;
  for (const c of capCandidates) {
    const n = parseFloat(c);
    if (isFinite(n) && n > 0) {
      maxOrderCapUsd = n;
      break;
    }
  }
  const amtUsd = Math.max(0, parseFloat(orderOrDeployableUsd) || 0);
  const sizeGatedToWholeShare = Boolean(acctSupportsFrac && maxOrderCapUsd > 0 && amtUsd > maxOrderCapUsd);
  const effectiveFractional = Boolean(acctSupportsFrac && !sizeGatedToWholeShare);
  return {
    effectiveFractional,
    acctSupportsFrac,
    maxOrderCapUsd,
    orderDollarsChecked: Number(amtUsd.toFixed(2)),
    sizeGatedToWholeShare,
    executionRegime: effectiveFractional
      ? 'FRACTIONAL_DOLLAR_SWEEP'
      : (sizeGatedToWholeShare ? 'WHOLE_SHARE_LIMIT_SIZE_GATED' : 'WHOLE_SHARE_LIMIT')
  };
}

/**
 * Wave B: Emits canonical Dual-MCP "Brain + Hands" BrokerExecutionSpec objects for approved executable orders.
 * R320-07 fail-closed rules:
 *  - Emits NOTHING unless the bundle passed the pre-trade safety gate (`safetyPassed === true`) AND carries a
 *    valid 64-hex `ticketSha256` (no 'UNSIGNED_NO_HASH' specs reach a broker MCP).
 *  - Rejects non-positive quantities on BOTH buys and sells.
 *  - BUY specs use `taxLotMethod: 'NOT_APPLICABLE_BUY'`; SELL specs require non-empty `specificLotIds`.
 *  - Custodian comes only from the registered account (`UNKNOWN_CUSTODIAN` otherwise) — never inferred from IDs.
 */
function buildBrokerExecutionSpecs(orders, options) {
  const o = options || {};
  const list = Array.isArray(orders) ? orders : [];
  const accts = Array.isArray(o.accounts) ? o.accounts : [];
  const specSha = String(o.ticketSha256 || '').trim().toLowerCase();
  if (o.safetyPassed !== true || !/^[0-9a-f]{64}$/.test(specSha)) return [];
  const specs = [];
  for (const ord of list) {
    if (!ord) continue;
    const sh = parseFloat(ord.shares);
    if (!Number.isFinite(sh) || sh <= 0) continue;
    const actRaw = String(ord.actionType || ord.action || 'BUY').toUpperCase();
    const isSell = actRaw.includes('SELL');
    if (ord.blockedByWashSale || String(ord.priceStatus || '').includes('UNAVAILABLE') || String(ord.spreadStatus || '').startsWith('HALT_')) continue;
    if (!String(ord.ticker || '').trim() || /^(?:CASH|POLICY|SWVXX)$/i.test(String(ord.ticker || '').trim())) continue;
    const lotIds = Array.isArray(ord.specificLotIds) ? ord.specificLotIds.map(x => String(x || '').trim()).filter(Boolean) : [];
    if (isSell && lotIds.length === 0) continue;

    const acctId = String(ord.accountId || '').trim();
    const acctObj = accts.find(a => a && a.accountId === acctId) || {};
    const cust = String(acctObj.custodian || '').trim() || 'UNKNOWN_CUSTODIAN';
    const acctMask = typeof maskAccountSuffix === 'function'
      ? maskAccountSuffix(acctObj.accountNumber || '', acctId)
      : ('...' + acctId.slice(-4));
    const limPx = Number(Math.max(0, parseFloat(ord.limitPrice) || parseFloat(ord.livePrice) || parseFloat(ord.price) || 0).toFixed(2));
    const micro = typeof getMicrostructureProfile === 'function' ? getMicrostructureProfile(ord.ticker) : { maxSpreadBps: 10, window: '10:00-11:30 ET' };
    const maxSpreadBps = parseFloat(ord.maxSpreadBps) || micro.maxSpreadBps || 10;
    const maxBidAskSpreadUsd = parseFloat(ord.maxSpreadDollars) || Number((limPx * (maxSpreadBps / 10000)).toFixed(4));
    const isFrac = o.isFractional !== undefined
      ? Boolean(o.isFractional)
      : (Math.abs(sh - Math.round(sh)) > 1e-6 || String(actRaw).includes('DOLLAR'));
    const ruleTrail = (ord.explanation3Depth && Array.isArray(ord.explanation3Depth.ruleTrail))
      ? ord.explanation3Depth.ruleTrail.slice()
      : ['IPS-SEC-8-LOCATION', isFrac ? 'FRAC-SIZE-GATE' : 'LIMIT-COLLAR-BPS'];
    specs.push({
      specVersion: '1.0.0',
      custodian: cust,
      accountId: acctId,
      accountMask: acctMask,
      symbol: String(ord.ticker).trim().toUpperCase(),
      action: isSell ? 'SELL' : 'BUY',
      quantity: Number(sh.toFixed(4)),
      isFractional: isFrac,
      orderType: isFrac ? 'DOLLAR_MARKET_SPREAD_GATED' : 'LIMIT',
      limitPrice: limPx,
      maxBidAskSpreadUsd,
      maxSpreadBps,
      timeInForce: 'DAY',
      executionWindowEt: String(ord.executionWindow || ord.timing || micro.window || '10:00-11:30 AM ET'),
      taxLotMethod: isSell ? 'SPECIFIC_LOT' : 'NOT_APPLICABLE_BUY',
      specificLotIds: isSell ? lotIds : [],
      ruleTrail,
      ticketSha256: specSha,
      safetyPassed: true,
      humanApprovalRequired: true
    });
  }
  return specs;
}

function _capWordsHard(text, maxWords) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  const clipped = words.slice(0, Math.max(1, maxWords - 1)).join(' ').replace(/[.,;:—-]+$/, '');
  return clipped + '...';
}

/**
 * LLM-11: Builds hard-word-capped 3-depth trade explanations (<=25 / <=120 / <=400 words)
 * tied to deterministic ruleTrail, Concept Library v1, and the investor's own SpecID vs FIFO lots.
 */
function buildThreeDepthTradeExplanation(order, context) {
  const o = order || {};
  const ctx = context || {};
  const holdings = Array.isArray(ctx.holdings) ? ctx.holdings : [];
  const tkr = String(o.ticker || '').trim().toUpperCase();
  const reason = String(o.reason || '').toUpperCase();
  const actionType = String(o.actionType || o.action || '').toUpperCase();
  const isSell = actionType.includes('SELL');
  const sh = parseFloat(o.shares) || 0;
  const limPx = parseFloat(o.limitPrice) || parseFloat(o.livePrice) || parseFloat(o.price) || 0;
  const estUsd = parseFloat(o.orderDollars) || parseFloat(o.estDollars) || Number((sh * limPx).toFixed(2));
  const fracPol = ctx.fractionalPolicy || {};

  const ruleTrail = ['IPS-SEC-8-LOCATION'];
  let conceptId = 'five_tier_waterfall';
  if (o.blockedByWashSale || reason.includes('WASH_BLOCK')) {
    ruleTrail.push('WASH-61D-REV-RUL-2008-5');
    conceptId = 'spousal_ira_wash_2008_5';
  } else if (reason.includes('PARTNER') || reason.includes('UNDERWATER') || reason.includes('WASH') || ['IXUS', 'SCHB', 'SPTM', 'SPDW', 'SPEM', 'DISV', 'FNDC'].includes(tkr)) {
    ruleTrail.push('WASH-PARTNER-DIVERT');
    conceptId = 'substantially_identical';
  } else if (fracPol.sizeGatedToWholeShare) {
    ruleTrail.push('FRAC-SIZE-GATE');
    conceptId = 'fractional_size_gate';
  } else if (isSell) {
    ruleTrail.push('SPECID-BEFORE-T1');
    conceptId = 'specid_before_t1';
  } else {
    ruleTrail.push('WATERFALL-GAP-FILL');
  }
  if (limPx > 0) ruleTrail.push('LIMIT-COLLAR-BPS');

  const baseOneLine = explainOrderDecisionPlainEnglish(o, ctx);
  const oneLineWhy = _capWordsHard(baseOneLine, 25);

  const card = typeof getConceptCardById === 'function' ? getConceptCardById(conceptId) : null;
  const cardTeach = card ? card.teachMe : 'Portfolio OS sizes trades deterministically to keep your asset allocation inside IPS bands without tax leaks.';
  const orderFact = sh > 0
    ? `This ${isSell ? 'sell' : 'buy'} for ${sh} sh of ${tkr}${limPx > 0 ? ` uses a $${limPx.toFixed(2)} Limit price (~$${estUsd.toFixed(0)} total)` : ''}${fracPol.sizeGatedToWholeShare ? ` and switched to whole-share Limit because the order exceeds your $${fracPol.maxOrderCapUsd.toLocaleString()} fractional cap` : ''}.`
    : `Hold status keeps your ${tkr} tax status intact.`;
  const teachMe = _capWordsHard(`${orderFact} ${cardTeach}`, 120);

  // Worked example in the household's own live lots (SpecID vs FIFO on Taxable lots when present)
  const taxableSameTkrLots = holdings
    .filter(h => h && String(h.ticker || '').trim().toUpperCase() === tkr && String(h.taxBucket || '').toLowerCase() === 'taxable' && (parseFloat(h.shares) || 0) > 0)
    .slice()
    .sort((a, b) => String(a.acquisitionDate || '9999-99-99').localeCompare(String(b.acquisitionDate || '9999-99-99')));
  let workedExample = '';
  if (taxableSameTkrLots.length >= 2) {
    const oldest = taxableSameTkrLots[0];
    const highestBasis = taxableSameTkrLots.slice().sort((a, b) => {
      const aBps = (parseFloat(a.costBasisPerShare) || ((parseFloat(a.costBasis) || 0) / Math.max(0.0001, parseFloat(a.shares) || 1)));
      const bBps = (parseFloat(b.costBasisPerShare) || ((parseFloat(b.costBasis) || 0) / Math.max(0.0001, parseFloat(b.shares) || 1)));
      return bBps - aBps;
    })[0];
    const pxNow = limPx > 0 ? limPx : (parseFloat(oldest.price) || 100);
    const oldBps = parseFloat(oldest.costBasisPerShare) || ((parseFloat(oldest.costBasis) || 0) / Math.max(0.0001, parseFloat(oldest.shares) || 1));
    const bestBps = parseFloat(highestBasis.costBasisPerShare) || ((parseFloat(highestBasis.costBasis) || 0) / Math.max(0.0001, parseFloat(highestBasis.shares) || 1));
    const exShares = Math.min(sh > 0 ? sh : 20, parseFloat(oldest.shares) || 20, parseFloat(highestBasis.shares) || 20);
    const fifoGl = (pxNow - oldBps) * exShares;
    const specIdGl = (pxNow - bestBps) * exShares;
    workedExample = `Worked Lot Example (${exShares.toFixed(2)} sh ${tkr}): Default FIFO sells ${oldest.lotId || oldest.acquisitionDate} ($${oldBps.toFixed(2)}/sh basis -> ${fifoGl >= 0 ? '+' : '-'}$${Math.abs(fifoGl).toFixed(0)} gain/loss), whereas SpecID picks ${highestBasis.lotId || highestBasis.acquisitionDate} ($${bestBps.toFixed(2)}/sh -> ${specIdGl >= 0 ? '+' : '-'}$${Math.abs(specIdGl).toFixed(0)} gain/loss). Selection locks irreversibly at T+1 settlement.`;
  } else if (sh > 0 && limPx > 0) {
    const collarReserve = sh * limPx;
    workedExample = `Worked Order Check: ${sh} sh x $${limPx.toFixed(2)} collared Limit reserves $${collarReserve.toFixed(2)} against settled cash before execution, capping adverse fill slippage while maintaining SpecID lot identity.`;
  }

  const refText = card ? `[${card.ipsAndStatutoryRef}] ${card.deepDive}` : 'Governed by IPS v1.4.8 deterministic rules.';
  const goDeeper = _capWordsHard(`${refText} ${workedExample}`, 400);

  return {
    conceptId,
    ruleTrail,
    oneLineWhy,
    teachMe,
    goDeeper,
    wordCounts: {
      oneLineWhy: _countWordsMonth(oneLineWhy),
      teachMe: _countWordsMonth(teachMe),
      goDeeper: _countWordsMonth(goDeeper)
    }
  };
}

function _countWordsMonth(text) {
  const s = String(text || '').trim();
  return s ? s.split(/\s+/).filter(Boolean).length : 0;
}

// =========================================================================
// ENH-H6-04: FORWARD 35-DAY DISTRIBUTION & CLOCK-SAFE BATCHING RADAR
// =========================================================================

/**
 * Forecasts upcoming 35-day ETF distributions strictly as ESTIMATED_UPCOMING (never claiming cash early),
 * compares payable dates against active 5-BDay / 30-CDay IPS clocks for safe batching,
 * and flags young Taxable lots approaching ex-date under IRC § 246(c) (61-of-121-day rule).
 */
function evaluateForwardDistributionAndBatchingRadar(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = p.policyParams || loadPolicyParams(ss);
  const horizonDays = Math.max(1, parseInt(p.horizonDays, 10) || 35);
  const minBatchUsd = Math.max(0, parseFloat(p.minBatchUsd !== undefined ? p.minBatchUsd : 100) || 0);
  const asOfDate = (p.asOfDate && /^\d{4}-\d{2}-\d{2}/.test(String(p.asOfDate).trim()))
    ? String(p.asOfDate).trim().slice(0, 10)
    : ((typeof _getEtDateIso === 'function') ? _getEtDateIso() : new Date().toISOString().slice(0, 10));
  const asOfMs = Date.parse(asOfDate + 'T12:00:00Z');
  const startYr = parseInt(asOfDate.slice(0, 4), 10) || 2026;

  let holdings = Array.isArray(p.holdings) ? p.holdings : [];
  let txns = Array.isArray(p.txns) ? p.txns : [];
  if (ss) {
    if (!holdings.length && typeof _getLiveHoldings === 'function') {
      const hSh = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
      if (hSh) holdings = _getLiveHoldings(hSh);
    }
    if (!txns.length && typeof _getRecentTransactions === 'function') {
      const tSh = ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
      if (tSh) txns = _getRecentTransactions(tSh);
    }
  }

  const calOverride = p.distributionCalendarOverride || {};
  const getEventsForTicker = (ticker) => {
    const t = String(ticker || '').trim().toUpperCase();
    const ov = calOverride[t];
    if (ov) {
      const list = Array.isArray(ov) ? ov : [ov];
      return list.map(ev => ({
        exDate: String(ev.exDate || '').slice(0, 10),
        payDate: String(ev.payDate || ev.exDate || '').slice(0, 10),
        frequency: parseInt(ev.frequency, 10) || ((typeof getTickerDistributionSchedule === 'function' ? getTickerDistributionSchedule(t).frequency : 4) || 4)
      }));
    }
    const sched = typeof getTickerDistributionSchedule === 'function'
      ? getTickerDistributionSchedule(t)
      : { cadence: 'QUARTERLY', frequency: 4, schedule: [] };
    const out = [];
    for (const yr of [startYr, startYr + 1]) {
      if (sched.cadence === 'MONTHLY') {
        for (let m = 1; m <= 12; m++) {
          const mm = String(m).padStart(2, '0');
          const exD = String(sched.exDay || 1).padStart(2, '0');
          const payD = String(sched.payDay || 6).padStart(2, '0');
          out.push({ exDate: `${yr}-${mm}-${exD}`, payDate: `${yr}-${mm}-${payD}`, frequency: sched.frequency || 12 });
        }
      } else {
        for (const q of (sched.schedule || [])) {
          out.push({ exDate: `${yr}-${q.exMmDd}`, payDate: `${yr}-${q.payMmDd}`, frequency: sched.frequency || 4 });
        }
      }
    }
    return out;
  };

  // Aggregate position MV by (accountId, ticker)
  const posByAcctTicker = {};
  for (const h of holdings) {
    if (!h) continue;
    const b = normalizeTaxBucket(h.taxBucket || 'Taxable');
    if (b === 'Emergency_Reserve' || b === 'Excluded_Hobby' || b === 'Excluded_Satellite') continue;
    const tkr = String(h.ticker || '').trim().toUpperCase();
    if (!tkr || tkr.startsWith('CASH') || ['SPAXX', 'FDRXX', 'FZFXX', 'FCASH', 'SWVXX', 'SNVXX', 'SNOXX', 'VMFXX'].includes(tkr)) continue;
    const mv = Math.max(0, parseFloat(h.marketValue) || 0);
    if (mv <= 0) continue;
    const key = `${h.accountId}::${tkr}`;
    if (!posByAcctTicker[key]) {
      posByAcctTicker[key] = { accountId: h.accountId, taxBucket: b, ticker: tkr, marketValue: 0 };
    }
    posByAcctTicker[key].marketValue += mv;
  }

  const upcomingDistributions = [];
  const upcomingExByTicker = {};
  for (const pos of Object.values(posByAcctTicker)) {
    const micro = getMicrostructureProfile(pos.ticker);
    const events = getEventsForTicker(pos.ticker);
    for (const ev of events) {
      const exMs = Date.parse(ev.exDate + 'T12:00:00Z');
      const payMs = Date.parse(ev.payDate + 'T12:00:00Z');
      if (isNaN(exMs) && isNaN(payMs)) continue;
      const daysUntilEx = !isNaN(exMs) ? Math.round((exMs - asOfMs) / 86400000) : 999;
      const daysUntilPayable = !isNaN(payMs) ? Math.round((payMs - asOfMs) / 86400000) : 999;
      if ((daysUntilEx >= 0 && daysUntilEx <= horizonDays) || (daysUntilPayable >= 0 && daysUntilPayable <= horizonDays)) {
        const freq = Math.max(1, ev.frequency || 4);
        const estGrossUsd = fromCents(toCents(pos.marketValue * ((micro.secYield || 0.02) / freq)));
        if (estGrossUsd <= 0) continue;
        upcomingDistributions.push({
          status: 'ESTIMATED_UPCOMING',
          includedInDeployableCash: false,
          accountId: pos.accountId,
          taxBucket: pos.taxBucket,
          ticker: pos.ticker,
          exDate: ev.exDate,
          payDate: ev.payDate,
          daysUntilEx,
          daysUntilPayable,
          estGrossUsd,
          qualDivPct: micro.qualDivPct || 0
        });
        if (daysUntilEx >= 0 && daysUntilEx <= horizonDays) {
          if (!upcomingExByTicker[pos.ticker] || daysUntilEx < upcomingExByTicker[pos.ticker].daysUntilEx) {
            upcomingExByTicker[pos.ticker] = { exDate: ev.exDate, daysUntilEx };
          }
        }
      }
    }
  }
  upcomingDistributions.sort((a, b) => a.daysUntilPayable - b.daysUntilPayable || b.estGrossUsd - a.estGrossUsd);

  // Clock-safe batching advisory: compare idle settled cash clocks vs 1..5d upcoming payable dates
  const cashDrag = evaluateCashDragAndOpportunityCost({ ss, holdings, txns, policyParams });
  const batchingAdvisories = [];
  for (const idle of (cashDrag.idleItems || [])) {
    const soonPays = upcomingDistributions.filter(u =>
      u.accountId === idle.accountId && u.daysUntilPayable >= 1 && u.daysUntilPayable <= 5
    );
    if (soonPays.length === 0) continue;
    const soonSum = fromCents(soonPays.reduce((s, u) => s + toCents(u.estGrossUsd), 0));
    if (soonSum < minBatchUsd) continue;
    const earliest = soonPays.slice().sort((a, b) => a.daysUntilPayable - b.daysUntilPayable)[0];
    const remClockDays = Math.max(0, idle.maxWindowDays - idle.ageDays);
    const waitDays = earliest.daysUntilPayable;
    const isSafe = waitDays <= (remClockDays - 1);
    const decision = isSafe ? 'OPTIONAL_BATCH_SAFE' : 'DEPLOY_NOW_CLOCK_PRIORITY';
    batchingAdvisories.push({
      accountId: idle.accountId,
      settledCashUsd: idle.amountUsd,
      clockType: idle.reasonCode,
      maxWindowDays: idle.maxWindowDays,
      cashAgeDays: idle.ageDays,
      remainingClockDays: remClockDays,
      upcomingTicker: earliest.ticker,
      upcomingPayDate: earliest.payDate,
      daysUntilPayable: waitDays,
      upcomingEstimatedUsd: soonSum,
      decision,
      message: isSafe
        ? `OPTIONAL BATCH SAFE [${idle.accountId}]: Settled $${idle.amountUsd.toFixed(0)} (${idle.ageDays}d/${idle.maxWindowDays}d clock, ${remClockDays}d left) can safely wait ${waitDays}d for ${earliest.payDate} ~$${soonSum.toFixed(0)} ${earliest.ticker} payable.`
        : `DEPLOY NOW — CLOCK PRIORITY [${idle.accountId}]: Deploy settled $${idle.amountUsd.toFixed(0)} today (${idle.ageDays}d/${idle.maxWindowDays}d clock, only ${remClockDays}d left); waiting ${waitDays}d for ${earliest.payDate} ~$${soonSum.toFixed(0)} would crowd the IPS deadline.`
    });
  }

  // Forward IRC § 246(c) Alert: young Taxable lots (<=60d held) approaching ex-dividend dates
  const sec246cHoldAlerts = [];
  for (const h of holdings) {
    if (!h || normalizeTaxBucket(h.taxBucket || 'Taxable') !== 'Taxable') continue;
    const shares = parseFloat(h.shares) || 0;
    const daysHeld = parseFloat(h.daysHeld);
    if (shares <= 0 || isNaN(daysHeld) || daysHeld > 60) continue;
    const tkr = String(h.ticker || '').trim().toUpperCase();
    const micro = getMicrostructureProfile(tkr);
    const upEx = upcomingExByTicker[tkr];
    if ((micro.qualDivPct || 0) > 0 && upEx) {
      sec246cHoldAlerts.push({
        code: 'IRC_246C_HOLD_THROUGH_EX_DATE',
        lotId: h.lotId || `${h.accountId}_${tkr}`,
        accountId: h.accountId,
        ticker: tkr,
        daysHeld,
        upcomingExDate: upEx.exDate,
        daysUntilEx: upEx.daysUntilEx,
        safeAfterDaysHeld: 61,
        message: `IRC § 246(c) Hold [${h.accountId} ${tkr} (${h.lotId || 'lot'})]: held ${daysHeld}d with Ex-Date ${upEx.exDate} (${upEx.daysUntilEx}d away) — keep lot held past Day 61 to preserve qualified dividend tax rate.`
      });
    }
  }

  const totalEstimatedUpcomingUsd = fromCents(upcomingDistributions.reduce((s, u) => s + toCents(u.estGrossUsd), 0));
  const summary = upcomingDistributions.length > 0
    ? `35d Dividend Radar [${asOfDate}]: ${upcomingDistributions.length} ESTIMATED_UPCOMING payout(s) ~$${totalEstimatedUpcomingUsd.toFixed(2)} (0% included in settled cash) | ${batchingAdvisories.length} batch note(s) | ${sec246cHoldAlerts.length} § 246(c) hold alert(s)`
    : `35d Dividend Radar [${asOfDate}]: 0 scheduled ETF payouts in next ${horizonDays}d.`;

  const leakScan = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary + JSON.stringify(upcomingDistributions)) : { clean: true };
  return {
    asOfDate,
    horizonDays,
    status: 'ESTIMATED_UPCOMING_ONLY',
    totalEstimatedUpcomingUsd,
    upcomingDistributions,
    batchingAdvisories,
    sec246cHoldAlerts,
    summary,
    zeroPiiClean: Boolean(leakScan.clean)
  };
}

// =========================================================================
// ENH-H6-05: CROSS-ACCOUNT WHOLE-SHARE COUPON & RESIDUAL DUST SWEEPER
// =========================================================================

/**
 * Evaluates sub-allocation coupon/residual cash across all Phase-0-cleared household accounts:
 * - Fractional custodians (e.g. Fidelity): sweeps >= minFractionalSweepUsd down to $0.00 dust.
 * - Whole-share custodians (e.g. Schwab): sweeps into affordable lower-priced underweight slots when #1 ETF
 *   exceeds cash, or emits Carry-Forward + sibling-account drift-offset instructions when below cheapest 1-share price.
 */
function evaluateHouseholdResidualCashSweep(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = p.policyParams || loadPolicyParams(ss);
  const minFractionalSweepUsd = Math.max(1, parseFloat(p.minFractionalSweepUsd !== undefined ? p.minFractionalSweepUsd : 10) || 10);
  const isPhase4Active = p.isPhase4Active !== undefined
    ? Boolean(p.isPhase4Active)
    : Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', false));
  const safeMode = Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));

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
    accounts = resolveActiveAccountsConfig();
  }
  const prices = p.prices || ((typeof _extractPricesFromHoldings === 'function') ? _extractPricesFromHoldings(holdings) : CONFIG.REFERENCE_PRICES);

  const waveSource = p.stagedWavePlan
    || ((isPhase4Active && typeof evaluateStagedWaveStatuses === 'function') ? evaluateStagedWaveStatuses(holdings, accounts) : null);
  const unfinishedWaveAccountIds = new Set();
  if (isPhase4Active && waveSource && Array.isArray(waveSource.waves)) {
    const knownIds = accounts.map(a => a && a.accountId).filter(Boolean);
    for (const w of waveSource.waves) {
      if (!w || w.completed || w.status === 'COMPLETED') continue;
      if (w.accountId && knownIds.includes(w.accountId)) unfinishedWaveAccountIds.add(w.accountId);
      if (Array.isArray(w.accounts)) {
        for (const id of w.accounts) if (id) unfinishedWaveAccountIds.add(id);
      }
    }
  }

  const totalInvestable = _calculateTotalInvestable(holdings);
  const vTax = _calculateBucketValue(holdings, 'Taxable');
  const vTrad = _calculateBucketValue(holdings, 'Tax-Deferred');
  const vRoth = _calculateBucketValue(holdings, 'Tax-Free');
  const sec8 = computeSection8Targets(totalInvestable, vTax, vTrad, vRoth, {
    ss,
    policyParams,
    partnerVerification: p.partnerVerification
  });
  const cashByAcct = {};
  for (const h of holdings) {
    if (!h) continue;
    const b = normalizeTaxBucket(h.taxBucket || 'Taxable');
    if (b === 'Emergency_Reserve' || b === 'Excluded_Hobby' || b === 'Excluded_Satellite') continue;
    const tkr = String(h.ticker || '').trim().toUpperCase();
    if (isPhase4Active && tkr === 'CASH_P4') continue;
    if (isPhase4Active && unfinishedWaveAccountIds.has(h.accountId)) {
      if (b !== 'Taxable' && (tkr.startsWith('CASH') || ['SPAXX', 'SWVXX', 'FDRXX'].includes(tkr))) continue;
      if (b === 'Taxable' && ['SPAXX', 'SWVXX', 'FDRXX'].includes(tkr)) continue;
    }
    if (tkr.startsWith('CASH') || ['SPAXX', 'FDRXX', 'FZFXX', 'FCASH', 'SWVXX', 'SNVXX', 'SNOXX', 'VMFXX'].includes(tkr)) {
      cashByAcct[h.accountId] = fromCents(toCents((cashByAcct[h.accountId] || 0) + (parseFloat(h.marketValue) || 0)));
    }
  }

  const isFracAcct = (a) => {
    if (!a) return false;
    if (a.fractionalSupported !== undefined) return Boolean(a.fractionalSupported);
    return typeof getCustodianProfile === 'function' ? Boolean(getCustodianProfile(a).supportsFractionalEtf) : false;
  };
  const fracAccounts = accounts.filter(a => a && a.phase0Cleared !== false && isFracAcct(a));

  const accountPlans = [];
  const allSweepOrders = [];
  let totalResidualBeforeCents = 0;
  let totalSweptCents = 0;

  for (const acct of accounts) {
    if (!acct || !acct.accountId) continue;
    const bucket = normalizeTaxBucket(acct.taxBucket || 'Taxable');
    if (bucket === 'Emergency_Reserve' || bucket === 'Excluded_Hobby' || bucket === 'Excluded_Satellite') continue;
    const cashUsd = cashByAcct[acct.accountId] || 0;
    if (cashUsd < 1.0) continue;

    totalResidualBeforeCents += toCents(cashUsd);
    const supportsFrac = isFracAcct(acct);

    if (acct.phase0Cleared === false) {
      accountPlans.push({
        accountId: acct.accountId,
        taxBucket: bucket,
        fractionalSupported: supportsFrac,
        availableCashUsd: cashUsd,
        action: 'BLOCKED_PHASE_0_GATE',
        orders: [],
        sweptUsd: 0,
        postSweepCarryUsd: cashUsd,
        note: 'Clear Phase 0 gates on 02_Accounts_Master before sweeping residual cash.'
      });
      continue;
    }

    const eligibleSlots = _getEligibleSlotsForBucket(bucket, sec8);
    const candidates = [];
    for (const slot of eligibleSlots) {
      const bucketTarget = bucket === 'Taxable'
        ? (sec8.taxAlloc[slot.slotId] || 0)
        : (bucket === 'Tax-Deferred' ? (sec8.tradAlloc[slot.slotId] || 0) : (sec8.rothAlloc[slot.slotId] || 0));
      const bucketCurrent = _getBucketSlotMarketValue(holdings, bucket, slot.slotId);
      const hhGap = Math.max(0, (sec8.householdTargets[slot.slotId] || 0) - _getCurrentSlotMarketValue(holdings, slot.slotId));
      const effectiveGap = Math.max(0, bucketTarget - bucketCurrent) > 0 ? Math.max(0, bucketTarget - bucketCurrent) : hhGap;
      if (effectiveGap <= 0) continue;

      let ticker = '';
      let reason = '';
      if (bucket === 'Taxable') {
        const routing = determineTaxableExecutionTicker(slot, holdings, txns, { isPhase4Active, policyParams, partnerVerification: p.partnerVerification, ss });
        if (routing.redirectToOtherSlots || routing.ticker === 'WAIT_UNTIL_DAY_31') continue;
        ticker = routing.ticker;
        reason = routing.reason;
      } else {
        ticker = _getQualifiedTickerForSlot(slot);
        if (safeMode && ticker === 'ITOT') continue;
        const idSet = typeof _getSubstantiallyIdenticalSet === 'function' ? _getSubstantiallyIdenticalSet(ticker) : [ticker];
        const lossLocked30d = txns.some(t => t && isTaxableSaleRow(t, accounts) && idSet.includes(String(t.ticker || '').toUpperCase()) && (t.type === 'SELL_LOSS' || t.type === 'SELL_UNRECONCILED') && Math.abs(t.daysSinceTrade || 0) <= 30);
        if (lossLocked30d) continue;
        reason = `Underweight ${slot.name} (${bucket})`;
      }

      if (ticker.includes('+')) continue; // Avoid split-pair complexity on sub-allocation dust sweeps
      const priceRes = resolveTickerPriceStrict(ticker, { prices, quotes: p.quotes, holdings, ss });
      if (!priceRes.ok || priceRes.price <= 0) continue;
      const micro = getMicrostructureProfile(ticker);
      const limitPrice = fromCents(toCents(priceRes.price * (1 + (micro.collarBps || 5) / 10000)));
      candidates.push({ slot, ticker, gap: effectiveGap, price: priceRes.price, limitPrice, reason, micro });
    }

    candidates.sort((a, b) => b.gap - a.gap);

    const orders = [];
    let action = 'ALL_SLOTS_AT_TARGET_HOLD';
    let sweptCents = 0;
    let dollarsNeededForNextShare = 0;
    let fractionalSiblingAccountId = '';
    let note = '';

    if (candidates.length === 0) {
      note = 'All eligible underweight slots are at target or temporarily wash-locked — hold residual cash.';
    } else if (supportsFrac) {
      if (cashUsd < minFractionalSweepUsd) {
        action = 'HOLD_SUB_MIN_FRACTIONAL_DUST';
        note = `Residual $${cashUsd.toFixed(2)} below $${minFractionalSweepUsd.toFixed(0)} fractional sweep floor.`;
      } else {
        const top = candidates[0];
        const shares = parseFloat((cashUsd / top.price).toFixed(4));
        sweptCents = toCents(cashUsd);
        action = 'SWEEP_FRACTIONAL_NOW';
        orders.push({
          accountId: acct.accountId,
          taxBucket: bucket,
          slotId: top.slot.slotId,
          ticker: top.ticker,
          action: 'BUY',
          shares,
          price: top.price,
          limitPrice: top.limitPrice,
          orderDollars: cashUsd,
          reason: `${top.reason} [Residual Dust Sweep]`
        });
        note = `Fractional sweep: BUY ${shares.toFixed(4)} sh ${top.ticker} ($${cashUsd.toFixed(2)}) @ Limit <= $${top.limitPrice.toFixed(2)} ($0.00 dust left).`;
      }
    } else {
      let remCents = toCents(cashUsd);
      const primaryCand = candidates[0];
      const affordable = candidates.filter(c => toCents(c.limitPrice) <= remCents);
      if (affordable.length === 0) {
        action = 'CARRY_FORWARD_UNTIL_NEXT_INFLOW';
        const cheapest = candidates.slice().sort((a, b) => a.limitPrice - b.limitPrice)[0];
        dollarsNeededForNextShare = fromCents(toCents(cheapest.limitPrice) - remCents);
        const sibling = fracAccounts.find(f => normalizeTaxBucket(f.taxBucket) === bucket) || fracAccounts[0];
        fractionalSiblingAccountId = sibling ? sibling.accountId : '';
        note = `Sub-1-share dust ($${cashUsd.toFixed(2)} < 1 sh ${cheapest.ticker} Limit $${cheapest.limitPrice.toFixed(2)}): carry forward +$${dollarsNeededForNextShare.toFixed(2)} until next inflow${fractionalSiblingAccountId ? ` (offset drift in fractional sibling ${fractionalSiblingAccountId})` : ''}.`;
      } else {
        const chosen = affordable[0];
        const isFallbackLowerPx = chosen.ticker !== primaryCand.ticker;
        action = isFallbackLowerPx ? 'SWEEP_LOWER_PRICED_UNDERWEIGHT_SLOT' : 'BUY_WHOLE_PRIMARY';
        for (const cand of affordable) {
          const limCents = toCents(cand.limitPrice);
          const pCents = toCents(cand.price);
          if (limCents <= 0 || remCents < limCents) continue;
          const sh = Math.floor(remCents / limCents);
          if (sh <= 0) continue;
          const ordCents = sh * pCents;
          remCents -= sh * limCents;
          sweptCents += ordCents;
          orders.push({
            accountId: acct.accountId,
            taxBucket: bucket,
            slotId: cand.slot.slotId,
            ticker: cand.ticker,
            action: 'BUY',
            shares: sh,
            price: cand.price,
            limitPrice: cand.limitPrice,
            orderDollars: fromCents(ordCents),
            reason: `${cand.reason} [${isFallbackLowerPx && cand === chosen ? 'Whole-Share Lower-Px Substitute' : 'Whole-Share Dust Sweep'}]`
          });
        }
        note = orders.map(o => `BUY ${o.shares} sh ${o.ticker} ($${o.orderDollars.toFixed(2)}) @ Limit <= $${o.limitPrice.toFixed(2)}`).join(' + ');
      }
    }

    totalSweptCents += sweptCents;
    for (const o of orders) allSweepOrders.push(o);
    accountPlans.push({
      accountId: acct.accountId,
      taxBucket: bucket,
      fractionalSupported: supportsFrac,
      availableCashUsd: cashUsd,
      action,
      orders,
      sweptUsd: fromCents(sweptCents),
      postSweepCarryUsd: fromCents(Math.max(0, toCents(cashUsd) - sweptCents)),
      dollarsNeededForNextShare,
      fractionalSiblingAccountId,
      note
    });
  }

  const safetyCheck = (typeof validateTradeTicketBundle === 'function')
    ? validateTradeTicketBundle({
      sourceEngine: 'RESIDUAL_CASH_SWEEP',
      orders: allSweepOrders,
      accounts,
      holdings,
      txns,
      policyParams,
      partnerVerification: p.partnerVerification,
      isPhase4Active,
      ss
    })
    : { passed: true, violations: [], checkedOrderCount: allSweepOrders.length, ticketHash: '' };

  const totalResidualCashBeforeUsd = fromCents(totalResidualBeforeCents);
  const totalSweptUsd = fromCents(totalSweptCents);
  const totalPostSweepCarryUsd = fromCents(Math.max(0, totalResidualBeforeCents - totalSweptCents));
  const summary = `Residual Dust Sweep: $${totalResidualCashBeforeUsd.toFixed(2)} detected -> $${totalSweptUsd.toFixed(2)} swept across ${allSweepOrders.length} order(s) | $${totalPostSweepCarryUsd.toFixed(2)} carry-forward`;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(summary + JSON.stringify(accountPlans)) : { clean: true };

  return {
    totalResidualCashBeforeUsd,
    totalSweptUsd,
    totalPostSweepCarryUsd,
    accountPlans,
    orders: allSweepOrders,
    safetyCheck,
    summary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

// =========================================================================
// U5 (v3.9.0): FIRST-TIME TRADER BEGINNER BROKERAGE ORDER CARDS
// =========================================================================

/**
 * Returns a plain-English ETF fund name from CONFIG.ETF_PLAIN_NAMES.
 */
function getEtfPlainName(ticker) {
  const t = String(ticker || '').trim().toUpperCase();
  return (CONFIG.ETF_PLAIN_NAMES && CONFIG.ETF_PLAIN_NAMES[t]) || `${t} ETF`;
}

/**
 * Generates exact click-by-click brokerage order entry instructions for Fidelity,
 * Charles Schwab, Vanguard, or generic brokerages + a 1-sentence Limit order explainer.
 */
function getCustodianStepByStepTradeGuide(custodianOrAccount, order) {
  const ord = order || {};
  const tkr = String(ord.ticker || 'ETF').trim().toUpperCase();
  const act = String(ord.action || 'BUY').trim().toUpperCase();
  const isSell = act === 'SELL';
  const limPx = parseFloat(ord.limitPrice || ord.limitSellPrice || ord.price || 0) || 0;
  const pxLabel = limPx > 0 ? `$${limPx.toFixed(2)}` : 'the limit price shown';
  const shNum = parseFloat(ord.shares !== undefined ? ord.shares : ord.sellShares) || 0;
  const ordDollars = parseFloat(ord.orderDollars !== undefined ? ord.orderDollars : (ord.allocDollars !== undefined ? ord.allocDollars : ord.estDollars)) || 0;
  const prof = (typeof getCustodianProfile === 'function')
    ? getCustodianProfile(custodianOrAccount)
    : { custodianId: typeof custodianOrAccount === 'string' ? custodianOrAccount : 'Brokerage', supportsFractionalEtf: false };
  const custId = String(prof.custodianId || 'Brokerage');
  const custLower = custId.toLowerCase();
  const supportsFrac = Boolean(
    (typeof custodianOrAccount === 'object' && custodianOrAccount && custodianOrAccount.fractionalSupported !== undefined)
      ? custodianOrAccount.fractionalSupported
      : prof.supportsFractionalEtf
  );

  const qtyInstruction = (!isSell && supportsFrac && ordDollars > 0)
    ? `Dollars: $${ordDollars.toFixed(2)} (about ${shNum.toFixed(4)} shares)`
    : `${Math.round(shNum)} whole share(s) (about $${ordDollars.toFixed(2)})`;

  const limitOrderExplainer = isSell
    ? `A Limit sell order sets the lowest price you are willing to accept (${pxLabel}) so market swings never fill your shares far below fair value.`
    : `A Limit buy order sets the highest price you are willing to pay per share (${pxLabel}, just a few cents above the current price) so your order fills normally without a sudden price spike.`;

  let steps = [];
  let postTradeNote = 'Keep Automatic Dividend Reinvestment (DRIP) turned OFF so dividends arrive as cash for your next routine check-in.';

  if (custLower.includes('fidelity')) {
    steps = [
      'Log in at Fidelity.com and click Accounts & Trade -> Trade (select your target account).',
      `Set Trade = ETFs, Symbol = ${tkr}, Action = ${isSell ? 'Sell' : 'Buy'}, Quantity = ${qtyInstruction}.`,
      `Set Order Type = Limit and Limit Price = ${pxLabel}, Time in Force = Day.`,
      isSell
        ? 'Important: Click Specify Shares (or Tax-Sensitive / Highest Cost) before submitting, and double-check lots under Tax Info (YTD) before next-day settlement.'
        : 'Preview Order between 10:00-11:30 AM ET -> click Place Order.'
    ];
    if (isSell) {
      postTradeNote = 'Fidelity SpecID Check: Confirm your chosen share lot under Positions -> Closed Positions / Tax Info (YTD) before T+1 settlement.';
    }
  } else if (custLower.includes('schwab')) {
    steps = [
      'Log in at Schwab.com and click Trade -> All-In-One Trade Ticket (select your target account).',
      `Enter Symbol = ${tkr}, Action = ${isSell ? 'Sell' : 'Buy'}, Quantity = ${qtyInstruction} (Schwab ETFs use whole shares).`,
      `Set Order Type = Limit at ${pxLabel} and Timing = Day.`,
      isSell
        ? 'CRITICAL at Schwab: Click Cost Basis Method -> Specified Lots ON this trade ticket BEFORE clicking Review Order!'
        : 'Review Order between 10:00-11:30 AM ET -> click Place Order.'
    ];
    if (isSell) {
      postTradeNote = 'Schwab SpecID Rule: Specified Lots must be chosen on the order ticket before submitting.';
    }
  } else if (custLower.includes('vanguard')) {
    steps = [
      'Log in at Vanguard.com and click Transact -> Buy & sell -> Trade ETFs & stocks.',
      `Choose Action = ${isSell ? 'Sell' : 'Buy'}, Symbol = ${tkr}, Quantity = ${qtyInstruction}.`,
      `Select Order Type = Limit at ${pxLabel} and Duration = Day.`,
      isSell
        ? 'Confirm Cost Basis Method = SpecID (Specific Identification — never AvgCost for ETFs) and submit between 10:00-11:30 AM ET.'
        : 'Preview & Submit between 10:00-11:30 AM ET.'
    ];
  } else {
    steps = [
      `Log in to ${custId} -> Trade ETFs and select your target account.`,
      `Select Action = ${isSell ? 'Sell' : 'Buy'}, Ticker = ${tkr}, Quantity = ${qtyInstruction}.`,
      `Choose Order Type = Limit at ${pxLabel}, Time in Force = Day (avoid blank Market orders).`,
      isSell
        ? 'Select Specific Identification / High-Cost tax lots before confirming, ideally between 10:00-11:30 AM ET.'
        : 'Place the order during 10:00-11:30 AM ET when US & international market prices are steadiest.'
    ];
  }

  return {
    custodianId: custId,
    ticker: tkr,
    action: act,
    orderModeLabel: (!isSell && supportsFrac) ? 'Fractional Dollar Limit Order' : 'Whole-Share Limit Order',
    limitOrderExplainer,
    windowNote: 'Best time to place: 10:00 AM - 11:30 AM ET on market days (tightest ETF pricing).',
    steps,
    postTradeNote
  };
}

/**
 * Formats a beginner-friendly, Zero-PII Brokerage Order Card (with plain-English ETF names,
 * Limit-order tooltip, collapsible custodian clicks, and a collapsed technical drawer) without
 * modifying any share/dollar math or copyPasteTicketText.
 */
function formatBeginnerBrokerageOrderCard(ticketResult, options) {
  const t = ticketResult || {};
  const opt = options || {};
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const acctId = String(t.accountId || opt.accountId || 'ACCT');
  const custId = String(opt.custodian || (t.custodian || (/TAX-02|HSA|R401K|T401K/i.test(acctId) ? 'Fidelity' : 'Schwab')));
  const acctLabelBase = String(opt.accountName || acctId);
  const maskedSuffix = typeof maskAccountSuffix === 'function' ? maskAccountSuffix(opt.accountNumber || '', acctId) : '';
  const friendlyAccountRaw = maskedSuffix && !acctLabelBase.includes(maskedSuffix)
    ? `${acctLabelBase} (${maskedSuffix})`
    : acctLabelBase;
  const friendlyAccount = typeof scrubRawAccountNumbersInText === 'function'
    ? scrubRawAccountNumbersInText(friendlyAccountRaw)
    : friendlyAccountRaw;

  const orders = Array.isArray(t.orders) ? t.orders : [];
  const cashUsd = parseFloat(t.deployableCash) || 0;
  const totalAlloc = parseFloat(t.totalAllocated) || orders.reduce((s, o) => s + (parseFloat(o.allocDollars || o.orderDollars) || 0), 0);
  const residual = parseFloat(t.residualCash) || Math.max(0, cashUsd - totalAlloc);
  const limitOrderTooltip = 'What is a Limit order? It sets the max price per share you will pay (usually a few cents above current market price) so a quick market blip never overcharges you.';
  const tradingWindowTip = '10:00 AM - 11:30 AM ET (when US and international stock markets overlap for fair pricing).';

  const orderCards = orders.map((o, idx) => {
    const tkr = String(o.ticker || '').toUpperCase();
    const act = String(o.action || 'BUY').toUpperCase();
    const sh = parseFloat(o.shares !== undefined ? o.shares : o.sellShares) || 0;
    const dollars = parseFloat(o.allocDollars !== undefined ? o.allocDollars : (o.orderDollars || 0)) || 0;
    const limPx = parseFloat(o.limitPrice || o.limitSellPrice || o.price || 0) || 0;
    const supportsFrac = Boolean(opt.fractionalSupported !== undefined ? opt.fractionalSupported : (sh % 1 !== 0));
    const qtyLabel = supportsFrac
      ? `$${dollars.toFixed(2)} (~${sh.toFixed(4)} shares)`
      : `${Math.round(sh)} whole share(s) (~$${dollars.toFixed(2)})`;
    const guide = getCustodianStepByStepTradeGuide({ custodian: custId, fractionalSupported: supportsFrac }, o);
    const plainName = getEtfPlainName(tkr);
    const whyText = o.whyThisOrder || (typeof explainOrderDecisionPlainEnglish === 'function'
      ? explainOrderDecisionPlainEnglish(o, { targetAccount: { accountId: acctId } })
      : `Invests idle cash into ${plainName}.`);

    return {
      index: idx + 1,
      action: act,
      ticker: tkr,
      etfPlainName: plainName,
      quantityLabel: qtyLabel,
      estDollars: dollars,
      limitPrice: limPx,
      whyPlainEnglish: whyText,
      custodianGuide: guide
    };
  });

  let headline = '';
  if (t.blocked) {
    headline = `Safety Pause on ${friendlyAccount}`;
  } else if (orderCards.length === 0) {
    headline = `No ETF Buy Needed Yet in ${friendlyAccount}`;
  } else {
    headline = `Ready to ${orderCards[0].action === 'SELL' ? 'Sell' : 'Buy'} ${orderCards.length} ETF${orderCards.length > 1 ? 's' : ''} in ${friendlyAccount} ($${totalAlloc.toFixed(2)})`;
  }

  const basketBanner = (t.fidelityBasketAllocation && t.fidelityBasketAllocation.warning)
    ? String(t.fidelityBasketAllocation.warning)
    : '';
  const shaShort = (t.safetyCheck && t.safetyCheck.ticketHash) ? String(t.safetyCheck.ticketHash).slice(0, 12) : 'NONE';
  const technicalSummaryLine = `Account ID: ${acctId} | Allocated: $${totalAlloc.toFixed(2)} | Leftover Cash: $${residual.toFixed(2)} | Safety Check SHA: ${shaShort}`;

  let htmlBody = '';
  if (t.blocked) {
    htmlBody = `<div style="background:#fef2f2;border:1px solid #fecaca;padding:8px;border-radius:4px;color:#991b1b;font-size:11.5px;"><strong>Safety Pause:</strong> ${esc(t.reason || 'Finish your brokerage safety checklist first.')}</div>`;
  } else if (orderCards.length === 0) {
    htmlBody = `<div style="background:#f8fafc;border:1px solid #cbd5e1;padding:8px;border-radius:4px;color:#334155;font-size:11.5px;">${esc(t.reason || 'Cash amount is smaller than 1 share right now — it will carry forward safely to your next deposit.')}</div>`;
  } else {
    const cardsHtml = orderCards.map(oc => {
      const stepsLi = oc.custodianGuide.steps.map(s => `<li style="margin-bottom:3px;">${esc(s)}</li>`).join('');
      return `
        <div style="border:1px solid #cbd5e1;border-left:4px solid #0f766e;border-radius:4px;padding:8px;margin-bottom:7px;background:#ffffff;">
          <div style="font-size:12px;font-weight:bold;color:#0f172a;">${oc.index}. ${esc(oc.action)} ${esc(oc.ticker)} &mdash; ${esc(oc.etfPlainName)}</div>
          <div style="font-size:11.5px;color:#1e293b;margin-top:3px;"><strong>Amount:</strong> ${esc(oc.quantityLabel)} &bull; <strong>Limit Price:</strong> $${oc.limitPrice.toFixed(2)}</div>
          <div style="font-size:11px;color:#334155;margin-top:3px;"><strong>Why this order?</strong> ${esc(oc.whyPlainEnglish)}</div>
          <details style="margin-top:5px;font-size:11px;color:#1f2937;">
            <summary style="cursor:pointer;color:#0f766e;font-weight:bold;">Show exact clicks at ${esc(oc.custodianGuide.custodianId)}</summary>
            <ol style="margin:5px 0 3px 18px;padding:0;">${stepsLi}</ol>
            <div style="font-size:10.5px;color:#475569;">${esc(oc.custodianGuide.postTradeNote)}</div>
          </details>
        </div>
      `;
    }).join('');

    htmlBody = `
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:8px;border-radius:4px;margin-bottom:7px;">
        <div style="font-size:12px;font-weight:bold;color:#14532d;">${esc(headline)}</div>
        <div style="font-size:11px;color:#166534;margin-top:2px;"><strong>When to place:</strong> ${esc(tradingWindowTip)}</div>
        ${basketBanner ? `<div style="font-size:11px;color:#0f172a;margin-top:4px;background:#fff;padding:4px 6px;border-radius:3px;border:1px solid #d1d5db;">${esc(basketBanner)}</div>` : ''}
      </div>
      ${cardsHtml}
      <details style="margin-top:4px;font-size:10.5px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;padding:5px 7px;border-radius:4px;">
        <summary style="cursor:pointer;font-weight:bold;">? What is a Limit order?</summary>
        <div style="margin-top:3px;">${esc(limitOrderTooltip)}</div>
      </details>
      <details style="margin-top:4px;font-size:10.5px;color:#64748b;background:#f8fafc;border:1px solid #e2e8f0;padding:5px 7px;border-radius:4px;">
        <summary style="cursor:pointer;">Technical &amp; audit details</summary>
        <div style="margin-top:3px;font-family:monospace;">${esc(technicalSummaryLine)}</div>
      </details>
    `;
  }

  const plainLines = [
    headline,
    `When: ${tradingWindowTip}`,
    ...orderCards.map(oc => `${oc.index}) ${oc.action} ${oc.ticker} (${oc.etfPlainName}): ${oc.quantityLabel} @ Limit $${oc.limitPrice.toFixed(2)} — ${oc.whyPlainEnglish}`)
  ];
  if (basketBanner) plainLines.push(basketBanner);
  plainLines.push(`Tip: ${limitOrderTooltip}`, technicalSummaryLine);

  const rawPlain = plainLines.join('\n');
  const plainText = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(rawPlain) : rawPlain;
  const safeHtml = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(htmlBody) : htmlBody;
  const leakAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(plainText + '\n' + safeHtml) : { clean: true };
  const suffixAudit = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(plainText + '\n' + safeHtml) : { clean: true };

  return {
    accountId: acctId,
    custodian: custId,
    friendlyAccount,
    headline,
    tradingWindowTip,
    limitOrderTooltip,
    basketBanner,
    technicalSummaryLine,
    orderCards,
    plainText,
    html: safeHtml,
    zeroPiiClean: Boolean(leakAudit.clean && suffixAudit.clean)
  };
}


