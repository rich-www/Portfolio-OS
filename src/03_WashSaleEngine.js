/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 3: 61-Day Wash-Sale, Tax-Loss Harvesting & 30-Day Dividend Router
 *
 * Implements Section 4.5 Step 2 & Section 4.6 of IPS v1.4.8 Specification:
 * - Phase 4 Harvest Blackout Gate (PHASE4_ACTIVE & 31-day post-tranche lock)
 * - 61-Day Multi-Account Acquisition Radar (Trailing 30d, Trade Date, Forward 30d)
 * - Rev. Rul. 2008-5 Permanent Basis Disallowance Block on IRA/HSA/401(k) Purchases
 * - Daisy-Chain Partner Selection (Primary -> Secondary [incl. 75% SPDW + 25% SPEM & FNDC Qual check])
 * - Partner Harvesting Support (Double-Dip Daisy-Chain, T5)
 * - Section 2: 30-Calendar-Day Taxable Distribution (CASH_SETTLE) Router
 */

function runWashSaleScan(mockContext) {
  const ss = mockContext ? null : SpreadsheetApp.getActiveSpreadsheet();
  const holdingsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const txnsSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
  const tlhSheet = mockContext ? null : ss.getSheetByName(CONFIG.TABS.TLH_DIVIDEND_ROUTER);

  const holdings = mockContext ? mockContext.holdings : _getLiveHoldings(holdingsSheet);
  const txns = mockContext ? mockContext.txns : _getRecentTransactions(txnsSheet);
  const isPhase4Active = (mockContext && mockContext.isPhase4Active !== undefined)
    ? Boolean(mockContext.isPhase4Active)
    : (typeof _getPolicyParamBoolean === 'function' ? _getPolicyParamBoolean(ss, 'PHASE4_ACTIVE', true) : false);
  const specIdAudit = (mockContext && mockContext.specIdAudit)
    ? mockContext.specIdAudit
    : ((typeof getSpecIdAuditStatus === 'function') ? getSpecIdAuditStatus() : { isBlocked: false, reason: '' });

  const tlhRows = evaluateWashSaleAndTlh(holdings, txns, {
    isPhase4Active: isPhase4Active,
    specIdAudit: specIdAudit,
    policyParams: mockContext && mockContext.policyParams ? mockContext.policyParams : null,
    ss: ss
  });

  const dividendPlan = computeDividendDeploymentPlan(holdings, txns, {
    prices: mockContext && mockContext.prices ? mockContext.prices : null,
    isPhase4Active: isPhase4Active,
    ss: ss
  });

  if (tlhSheet) {
    _writeTlhAndDividendResultsToSheet(tlhSheet, tlhRows, dividendPlan);
  }
  // M9: Reconcile live § 1091(d) wash-sale basis adjustments (Tab 03 Cols U:W) & Rev. Rul. 2008-5 forfeitures (Tab 08)
  if (!mockContext && ss && holdingsSheet && txnsSheet) {
    const govSheet = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
    reconcileLiveWashSaleColumnsAndForfeitures(holdingsSheet, txnsSheet, govSheet);
  }

  return { tlhRows, dividendPlan };
}

/**
 * Pure deterministic evaluator for 61-day Wash-Sale & TLH across all Taxable Equity Slots
 * (including Primary Ticker AND retained Primary Partner double-dip harvesting per T5).
 */
function evaluateWashSaleAndTlh(holdings, txns, options) {
  const opts = options || {};
  const policyParams = loadPolicyParams(opts.ss, opts.policyParams);
  const isPhase4Active = opts.isPhase4Active !== undefined
    ? Boolean(opts.isPhase4Active)
    : Boolean(getPolicyParam(policyParams, 'PHASE4_ACTIVE', true));
  const lastPhase4TrancheDate = String(opts.lastPhase4TrancheDate !== undefined
    ? opts.lastPhase4TrancheDate
    : getPolicyParam(policyParams, 'LAST_PHASE4_TRANCHE_DATE', '')).trim().slice(0, 10);
  let withinPostPhase4Day31 = false;
  let daysSinceLastTranche = null;
  if (lastPhase4TrancheDate && /^\d{4}-\d{2}-\d{2}$/.test(lastPhase4TrancheDate)) {
    const evalRef = opts.asOfDate ? new Date(opts.asOfDate + 'T12:00:00Z') : new Date();
    const trDt = new Date(lastPhase4TrancheDate + 'T12:00:00Z');
    daysSinceLastTranche = Math.floor((evalRef.getTime() - trDt.getTime()) / 86400000);
    if (daysSinceLastTranche >= 0 && daysSinceLastTranche < 31) {
      withinPostPhase4Day31 = true;
    }
  }
  const specIdAudit = opts.specIdAudit || { isBlocked: false, reason: '' };
  const safeMode = Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));
  const tlhMode = String(getPolicyParam(policyParams, 'TLH_OPERATING_MODE', 'CONSERVATIVE_HIGH_CONVICTION')).trim().toUpperCase();
  const minNetEvUsd = Math.max(0, parseFloat(getPolicyParam(policyParams, 'TLH_MIN_NET_EV_USD', 300)) || 300);
  const enforceEvGate = opts.enforceEvGate === true ||
    tlhMode === 'OFF' ||
    Boolean(opts.policyParams && (opts.policyParams.TLH_OPERATING_MODE !== undefined || opts.policyParams.TLH_MIN_NET_EV_USD !== undefined));
  const pctThreshold = parseFloat(getPolicyParam(policyParams, 'TLH_MIN_PCT_LOSS', -0.050));
  const dollarThreshold = parseFloat(getPolicyParam(policyParams, 'TLH_MIN_DOLLAR_LOSS', -3000));

  const results = [];
  const equitySlots = CONFIG.STRATEGY_MATRIX.filter(s => s.assetClass === 'Equity');

  for (const slot of equitySlots) {
    // Evaluate Primary Ticker (and Twin if DFLV/DFSV held in Taxable), plus Primary Partner if held in Taxable (T5)
    const candidateTickers = [slot.primaryTicker];
    if (slot.slotId === 'EQ_US_LCV' && holdings.some(h => h.ticker === 'DFLV' && normalizeTaxBucket(h.taxBucket) === 'Taxable')) {
      candidateTickers[0] = 'DFLV';
    } else if (slot.slotId === 'EQ_US_SCV' && holdings.some(h => h.ticker === 'DFSV' && normalizeTaxBucket(h.taxBucket) === 'Taxable')) {
      candidateTickers[0] = 'DFSV';
    }
    if (slot.primaryPartner && slot.primaryPartner !== 'N/A' && slot.primaryPartner !== 'TBD') {
      const partnerHeldInTax = holdings.some(
        h => h.ticker === slot.primaryPartner && normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.shares > 0
      );
      if (partnerHeldInTax) candidateTickers.push(slot.primaryPartner);
    }

    // Only emit rows for the 3 core taxable slots (plus any >51.1% or split partner slots actively held in Taxable)
    const isCoreTaxSlot = ['EQ_US_CORE', 'EQ_INTL_CORE', 'EQ_INTL_SCV'].includes(slot.slotId);
    const anyTaxablePresence = holdings.some(
      h => h.slotId === slot.slotId && normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.shares > 0
    );
    if (!isCoreTaxSlot && !anyTaxablePresence) continue;

    for (const candidateTicker of candidateTickers) {
      const taxableLots = holdings.filter(
        h => h.ticker === candidateTicker && normalizeTaxBucket(h.taxBucket) === 'Taxable'
      );

      let eligibleLossDollars = 0;
      let totalEligibleCost = 0;
      let qualifyingLotsCount = 0;
      const deferred246cChecks = [];
      const harvestableLots = [];

      for (const lot of taxableLots) {
        if (lot.unrealizedPct <= pctThreshold) {
          const gate246c = evaluateSection246cGate(lot, txns, opts);
          if (gate246c.defer) {
            deferred246cChecks.push(gate246c);
          } else {
            const loss = lot.marketValue - lot.costBasis;
            eligibleLossDollars += loss;
            totalEligibleCost += lot.costBasis;
            qualifyingLotsCount++;
            harvestableLots.push(lot);
          }
        }
      }

      const weightedLossPct = totalEligibleCost > 0 ? (eligibleLossDollars / totalEligibleCost) : 0;
      const meetsDollarThreshold = eligibleLossDollars <= dollarThreshold;
      const isHarvestEligible = meetsDollarThreshold && (qualifyingLotsCount > 0);

      // 30-Day Backward Acquisition Scan on the specific ticker / substantially identical twin
      const scanResult = _scan30DayAcquisitionsForTicker(candidateTicker, txns);

      let harvestDecision = 'HOLD';
      let targetPartner = 'N/A';
      let lockUntilDate = '';
      let specIdTicket = '';
      let eligibilityLabel = 'NOT ELIGIBLE';
      const hasShareMismatch = taxableLots.some(
        l => l.reconciliationStatus === CONFIG.INGESTION.RECON_STATUS.SHARE_MISMATCH_ALERT
      );

      if (hasShareMismatch) {
        harvestDecision = 'BLOCKED: SHARE_MISMATCH_ALERT - DROP FRESH CUSTODIAN LOT CSV BEFORE HARVESTING';
        targetPartner = 'BLOCKED';
      } else if (specIdAudit.isBlocked) {
        harvestDecision = `BLOCKED: ${specIdAudit.reason} - CONFIRM CUSTODIAN SPECID VIA MENU #14`;
        targetPartner = 'BLOCKED';
      } else if (safeMode) {
        eligibilityLabel = 'SAFE_MODE';
        harvestDecision = 'SAFE_MODE ACTIVE: TAX-LOSS HARVESTING DISABLED (AUTOPILOT)';
        targetPartner = 'SAFE_MODE_HOLD';
      } else if (tlhMode === 'OFF') {
        eligibilityLabel = 'TLH_OFF';
        harvestDecision = 'TLH_OPERATING_MODE = OFF (Policy Disabled)';
        targetPartner = 'HOLD';
      } else if (isPhase4Active || withinPostPhase4Day31) {
        harvestDecision = withinPostPhase4Day31 && !isPhase4Active
          ? `BLACKOUT: POST-PHASE 4 DAY ${daysSinceLastTranche}/31 WINDOW (LAST TRANCHE ${lastPhase4TrancheDate} — WAIT UNTIL DAY 31)`
          : (isHarvestEligible
            ? 'BLACKOUT: PHASE 4 ACTIVE (SEC 12 - WAIT UNTIL DAY 31 POST-FINAL TRANCHE)'
            : 'BLACKOUT: PHASE 4 DEPLOYMENT ACTIVE (SEC 12)');
        targetPartner = 'PHASE4_BLACKOUT';
      } else if (!isHarvestEligible && deferred246cChecks.length > 0) {
        const topDefer = deferred246cChecks[0];
        eligibilityLabel = 'DEFER_246C';
        harvestDecision = topDefer.message;
        targetPartner = 'HOLD_FOR_QUAL_DIV';
        lockUntilDate = topDefer.unlockDate;
      } else if (isHarvestEligible) {
        if (scanResult.hasQualifiedPurchase) {
          harvestDecision = 'CRITICAL BLOCK: IRA/HSA WASH SALE (REV RUL 2008-5 PERMANENT DISALLOWANCE)';
          targetPartner = 'BLOCKED';
        } else if (scanResult.hasTaxablePurchase) {
          harvestDecision = 'PARTIAL WASH SALE - SELL UNMATCHED LOTS ONLY OR WAIT UNTIL DAY 31';
          targetPartner = 'WAIT';
        } else {
          const partnerCheck = _selectHarvestPartner(slot, candidateTicker, txns, holdings, { policyParams, partnerVerification: opts.partnerVerification });
          if (partnerCheck.level === 'LOCKED') {
            harvestDecision = 'WAIT_UNTIL_DAY_31: ALL REPLACEMENT PARTNERS INSIDE 61-DAY WINDOW';
            targetPartner = partnerCheck.partnerTicker;
          } else {
            const totalHarvestMv = harvestableLots.reduce((s, l) => s + (parseFloat(l.marketValue) || 0), 0);
            const evRes = computeTlhCandidateNetEv({
              ticker: candidateTicker,
              lossDollars: eligibleLossDollars,
              marketValue: totalHarvestMv,
              daysHeld: harvestableLots[0] ? harvestableLots[0].daysHeld : 90,
              ordinaryOffsetRemainingUsd: opts.ordinaryOffsetRemainingUsd,
              minNetEvUsd,
              tlhMode,
              householdCfg: opts.householdCfg,
              taxPack: opts.taxPack
            });
            if (enforceEvGate && tlhMode === 'CONSERVATIVE_HIGH_CONVICTION' && !evRes.passesEvGate) {
              eligibilityLabel = 'SKIP_LOW_EV';
              harvestDecision = evRes.plainEnglishRationale;
              targetPartner = 'HOLD_LOW_EV';
            } else {
              eligibilityLabel = 'ELIGIBLE';
              harvestDecision = `HARVEST LOSS (${candidateTicker})`;
              targetPartner = partnerCheck.partnerTicker;
              const evalRef = opts.asOfDate ? new Date(opts.asOfDate + 'T12:00:00Z') : new Date();
              const d30 = _addCalendarDays(evalRef, 30);
              lockUntilDate = d30.toISOString().slice(0, 10);
              const ticketRes = generateSpecIdSaleTicket({
                mode: 'TLH',
                ticker: candidateTicker,
                lots: harvestableLots,
                accounts: opts.accounts || [],
                asOfDate: opts.asOfDate
              });
              specIdTicket = `${ticketRes.ticketText} | ${evRes.plainEnglishRationale}`;
            }
          }
        }
      } else {
        harvestDecision = (eligibleLossDollars < 0) ? 'HOLD (BELOW $3K & 5% THRESHOLD)' : 'NO LOSS';
      }

      results.push([
        slot.slotId,
        candidateTicker,
        eligibleLossDollars !== 0 ? eligibleLossDollars : (deferred246cChecks[0] ? deferred246cChecks[0].lotLoss : 0),
        weightedLossPct !== 0 ? weightedLossPct : (deferred246cChecks[0] ? deferred246cChecks[0].lotLossPct : 0),
        scanResult.summary,
        eligibilityLabel,
        harvestDecision,
        targetPartner,
        lockUntilDate,
        specIdTicket
      ]);
    }
  }

  return results;
}

/**
 * Checks trailing 30-day acquisitions of the same ticker or prohibited identical twin
 * (e.g. VTI <-> ITOT, SCHR <-> VGIT, AVUV <-> DFSV, AVLV <-> DFLV; NOT distinct-index harvest partners!).
 */
function _getSubstantiallyIdenticalSet(ticker) {
  const t = (ticker || '').toString().trim().toUpperCase();
  if (CONFIG.INDEX_EQUIVALENCE_CLASSES && CONFIG.INDEX_EQUIVALENCE_CLASSES[t]) {
    const eqClass = CONFIG.INDEX_EQUIVALENCE_CLASSES[t];
    return Object.entries(CONFIG.INDEX_EQUIVALENCE_CLASSES)
      .filter(([, cls]) => cls === eqClass)
      .map(([sym]) => sym);
  }
  return [t];
}

function _scan30DayAcquisitionsForTicker(ticker, txns) {
  const identicalTickers = _getSubstantiallyIdenticalSet(ticker);
  let hasQualified = false;
  let hasTaxable = false;
  let hasUnidentified = false;
  let count = 0;
  const buyTypes = new Set(['BUY', 'DRIP_BUY', 'PENDING_BUY', 'SATELLITE_BUY']);

  for (const txn of (txns || [])) {
    if (txn.daysSinceTrade >= 0 && txn.daysSinceTrade <= 30) {
      if (txn.type === 'BUY_NEEDS_REVIEW') {
        hasUnidentified = true;
        const normB = normalizeTaxBucket(txn.taxBucket);
        if (normB === 'Tax-Deferred' || normB === 'Tax-Free') hasQualified = true;
        else hasTaxable = true;
        count++;
        continue;
      }
      if (buyTypes.has(txn.type)) {
        const txnTicker = (txn.ticker || '').toString().toUpperCase();
        if (identicalTickers.includes(txnTicker)) {
          count++;
          const normBucket = normalizeTaxBucket(txn.taxBucket);
          if (normBucket === 'Tax-Deferred' || normBucket === 'Tax-Free') {
            hasQualified = true;
          } else if (normBucket === 'Taxable') {
            hasTaxable = true;
          }
        }
      }
    }
  }

  let summary = 'CLEAR (No 30d Identical Buys)';
  if (hasUnidentified) {
    summary = `CRITICAL REVIEW: Unidentified ETF/Fund buy in <=30d window!`;
  } else if (hasQualified) {
    summary = `CRITICAL: ${count} identical buy(s) in Qualified Account!`;
  } else if (hasTaxable) {
    summary = `WARNING: ${count} buy(s) in Taxable Account (<=30d)`;
  }

  return { hasQualifiedPurchase: hasQualified, hasTaxablePurchase: hasTaxable, hasUnidentifiedBuy: hasUnidentified, summary };
}

/**
 * Daisy-Chain Partner Selection (supports harvesting Primary -> P1/P2 AND harvesting P1 -> Original/P2 per IPS Sec 9)
 */
function _selectHarvestPartner(slot, soldTicker, txns, holdings, options) {
  const opts = options || {};
  const policyParams = opts.policyParams || loadPolicyParams(null, null);
  const orig = slot.primaryTicker;
  const ring = Array.isArray(slot.partnersRing) && slot.partnersRing.length > 0
    ? slot.partnersRing
    : [slot.primaryPartner, slot.secondaryPartner].filter(p => p && p !== 'N/A' && p !== 'TBD');
  const devShare = Math.round(parseFloat(getPolicyParam(policyParams, 'VXUS_DEV_SHARE', 0.75)) * 100);
  const emShare = 100 - devShare;

  const isLocked30d = (ticker) => {
    if (!ticker || ticker === 'N/A' || ticker === 'TBD') return true;
    // M6: Refuse to route to unverified replacement partners (primary ticker return in double-dip is always verified)
    if (ticker !== orig && !isPartnerVerified(ticker, policyParams, opts.partnerVerification)) return true;
    if (ticker === 'SPDW+SPEM') {
      const spdwSet = _getSubstantiallyIdenticalSet('SPDW');
      const spemSet = _getSubstantiallyIdenticalSet('SPEM');
      return (txns || []).some(t => isTaxableSaleRow(t) && (spdwSet.includes((t.ticker || '').toUpperCase()) || spemSet.includes((t.ticker || '').toUpperCase())) && (t.type === 'SELL_LOSS' || t.type === 'SELL_UNRECONCILED') && Math.abs(t.daysSinceTrade) <= 30);
    }
    if (ticker === 'FNDC' && Array.isArray(holdings)) {
      const qualFndc = holdings.some(h => h.ticker === 'FNDC' && h.shares > 0 && ['Tax-Deferred', 'Tax-Free'].includes(normalizeTaxBucket(h.taxBucket)));
      if (qualFndc) return true; // IPS Sec 9: FNDC eligible only after Qualified FNDC is 100% liquidated
    }
    const idSet = _getSubstantiallyIdenticalSet(ticker);
    // Block if equivalence class had a loss sale within 30c days OR is held in any Qualified/HSA account
    if (Array.isArray(holdings)) {
      const heldInQual = holdings.some(h => idSet.includes((h.ticker || '').toUpperCase()) && h.shares > 0 && ['Tax-Deferred', 'Tax-Free'].includes(normalizeTaxBucket(h.taxBucket)));
      if (heldInQual && ticker !== orig) return true;
    }
    return (txns || []).some(t => isTaxableSaleRow(t) && idSet.includes((t.ticker || '').toUpperCase()) && (t.type === 'SELL_LOSS' || t.type === 'SELL_UNRECONCILED') && Math.abs(t.daysSinceTrade) <= 30);
  };

  const formatCandidate = (cand, idx) => {
    const tierLabel = idx === 0 ? 'Primary Partner' : (idx === 1 ? 'Secondary Partner' : `Tier-${idx + 1} Partner`);
    if (cand === 'SPDW+SPEM') return `${devShare}% SPDW + ${emShare}% SPEM (${tierLabel})`;
    return `${cand} (${tierLabel})`;
  };

  if (soldTicker === orig) {
    for (let i = 0; i < ring.length; i++) {
      if (!isLocked30d(ring[i])) {
        return { partnerTicker: formatCandidate(ring[i], i), rawTicker: ring[i], level: i === 0 ? 'PRIMARY' : 'SECONDARY' };
      }
    }
  } else {
    // Harvesting a Partner in the ring (Double-Dip / Cascade): try Original first if unlocked, then remaining ring tiers
    if (!isLocked30d(orig)) {
      return { partnerTicker: `${orig} (Return to Original)`, rawTicker: orig, level: 'ORIGINAL' };
    }
    for (let i = 0; i < ring.length; i++) {
      if (ring[i] !== soldTicker && !isLocked30d(ring[i])) {
        return { partnerTicker: formatCandidate(ring[i], i), rawTicker: ring[i], level: 'SECONDARY' };
      }
    }
  }

  return { partnerTicker: 'WAIT_UNTIL_DAY_31', rawTicker: 'WAIT_UNTIL_DAY_31', level: 'LOCKED' };
}

/**
 * FEAT-09: IRC § 246(c) Qualified Dividend (61-of-121-Day) & § 852(b)(4) Ex-Date Net-Alpha Gate
 */
function evaluateSection246cGate(lot, txns, options) {
  const opts = options || {};
  const daysHeld = lot.daysHeld !== undefined ? parseFloat(lot.daysHeld) : 400;
  const lotLoss = (lot.marketValue || 0) - (lot.costBasis || 0);
  const lotLossPct = (lot.costBasis || 0) > 0 ? (lotLoss / lot.costBasis) : 0;
  const rates = resolveHouseholdTaxRates(opts.householdCfg, opts.taxPack);
  const deferralGamma = opts.deferralGamma !== undefined ? opts.deferralGamma : 0.65;
  const minNetBenefit = opts.minNetTaxBenefit !== undefined ? opts.minNetTaxBenefit : 250;

  // M8 (IRC § 852(b)(4)): On lots held <= 180 days across an ETF LTCG distribution, loss up to LTCG_DIST
  // is recharacterized from Short-Term (ordinary rate) to Long-Term (LTCG rate) — NOT automatically disallowed!
  let ltcgDistDollars = 0;
  if (daysHeld <= 180 && Array.isArray(txns)) {
    ltcgDistDollars = txns
      .filter(t => (t.ticker || '').toUpperCase() === (lot.ticker || '').toUpperCase() && t.type === 'LTCG_DIST' && Math.abs(t.daysSinceTrade || 0) <= 180)
      .reduce((s, t) => s + Math.abs(parseFloat(t.amount || 0)), 0);
  }
  const absLoss = Math.abs(lotLoss);
  const recharacterizedLtLoss = (daysHeld <= 180 && ltcgDistDollars > 0) ? Math.min(absLoss, ltcgDistDollars) : 0;
  const unRecharacterizedLoss = Math.max(0, absLoss - recharacterizedLtLoss);

  // M8: Short-term losses (daysHeld <= 365) offset ordinary income at combinedOrdDivRate; Long-term at combinedLtcgRate!
  const baseLossRate = daysHeld <= 365 ? rates.combinedOrdDivRate : rates.combinedLtcgRate;
  const normalNetFactor = Math.max(0.03, baseLossRate * (1 - deferralGamma));
  const recharLtNetFactor = Math.max(0.03, rates.combinedLtcgRate * (1 - deferralGamma));
  const benefitTlh = (unRecharacterizedLoss * normalNetFactor) + (recharacterizedLtLoss * recharLtNetFactor);

  // Lots already held > 60 days satisfy IRC § 246(c)(1)(A) immediately (check § 852(b)(4) net benefit if <= 180d & LTCG_DIST)
  if (daysHeld > 60) {
    if (recharacterizedLtLoss > 0 && benefitTlh < minNetBenefit) {
      const unlock852 = _computeLotUnlockDate(lot.acquisitionDate, 181, opts.asOfDate, daysHeld);
      return {
        defer: true,
        code: 'DEFER_852B4',
        lotLoss,
        lotLossPct,
        recharacterizedLtLoss,
        benefitTlh,
        unlockDate: unlock852,
        message: `[GUARDRAIL: IRC § 852(b)(4) HOLD] Lot ${lot.lotId || lot.ticker} held ${daysHeld}d across $${Math.round(ltcgDistDollars)} LTCG dist (Recharacterized Benefit $${Math.round(benefitTlh)} < $${minNetBenefit}). Defer until ${unlock852}.`
      };
    }
    return {
      defer: false,
      code: recharacterizedLtLoss > 0 ? 'CLEAR_852B4_RECHAR' : 'CLEAR_HELD_GT_60D',
      lotLoss,
      lotLossPct,
      recharacterizedLtLoss,
      benefitTlh,
      unlockDate: '',
      message: ''
    };
  }

  // Check if lot captured (or sits within ±60 calendar days of) an ex-dividend date
  const tkr = (lot.ticker || '').toUpperCase();
  const micro = getMicrostructureProfile(tkr);
  if ((micro.qualDivPct || 0) <= 0) {
    return { defer: false, code: 'NON_QUAL_DIV_ASSET', lotLoss, lotLossPct, recharacterizedLtLoss, benefitTlh, unlockDate: '', message: '' };
  }

  const recentDivTxn = Array.isArray(txns)
    ? txns.find(t => (t.ticker || '').toUpperCase() === tkr && (t.type === 'DIV_CASH' || t.type === 'EX_DIV') && Math.abs(t.daysSinceTrade || 0) <= 60)
    : null;
  const exDateStr = (opts.exDates && opts.exDates[tkr]) ? opts.exDates[tkr] : null;
  let withinExWindow = Boolean(recentDivTxn || lot.capturedDivDollars > 0);
  if (!withinExWindow && exDateStr) {
    const evalRef = opts.asOfDate ? new Date(opts.asOfDate + 'T12:00:00Z') : new Date();
    const exDt = new Date(exDateStr + 'T12:00:00Z');
    const diffDays = Math.abs(Math.round((evalRef.getTime() - exDt.getTime()) / 86400000));
    if (diffDays <= 60) withinExWindow = true;
  }

  if (!withinExWindow) {
    return { defer: false, code: 'NO_ACTIVE_EX_WINDOW', lotLoss, lotLossPct, recharacterizedLtLoss, benefitTlh, unlockDate: '', message: '' };
  }

  const estGrossDiv = lot.capturedDivDollars !== undefined
    ? parseFloat(lot.capturedDivDollars)
    : (recentDivTxn && recentDivTxn.amount > 0 ? parseFloat(recentDivTxn.amount) : ((lot.marketValue || 0) * ((micro.secYield || 0.02) / 4)));
  const qualDivDollars = estGrossDiv * (micro.qualDivPct || 0.75);
  const rateSpread = Math.max(0, rates.combinedOrdDivRate - rates.combinedQualDivRate);
  const penalty246c = qualDivDollars * rateSpread;
  const netAlpha = benefitTlh - penalty246c;

  if (netAlpha < minNetBenefit) {
    const unlockDate = _computeLotUnlockDate(lot.acquisitionDate, 61, opts.asOfDate, daysHeld);
    return {
      defer: true,
      code: 'DEFER_246C',
      lotLoss,
      lotLossPct,
      recharacterizedLtLoss,
      penalty246c,
      benefitTlh,
      netAlpha,
      unlockDate,
      message: `[GUARDRAIL: IRC § 246(c) HOLD] Defer ${lot.lotId || tkr} (${daysHeld}d/61d held; QualDiv ~$${Math.round(qualDivDollars)}, Rechar Penalty -$${Math.round(penalty246c)}, NetAlpha $${Math.round(netAlpha)} < $${minNetBenefit}). Safe harvest: ${unlockDate}.`
    };
  }

  return { defer: false, code: 'NET_ALPHA_POSITIVE', lotLoss, lotLossPct, recharacterizedLtLoss, penalty246c, benefitTlh, netAlpha, unlockDate: '', message: '' };
}

function _computeLotUnlockDate(acqDateRaw, requiredDays, asOfDateStr, daysHeldFallback) {
  const ref = asOfDateStr ? new Date(asOfDateStr + 'T12:00:00Z') : new Date();
  if (acqDateRaw) {
    const acq = new Date(String(acqDateRaw).slice(0, 10) + 'T12:00:00Z');
    if (!isNaN(acq.getTime())) {
      return _addCalendarDays(acq, requiredDays).toISOString().slice(0, 10);
    }
  }
  const rem = Math.max(1, requiredDays - (parseFloat(daysHeldFallback) || 0));
  return _addCalendarDays(ref, rem).toISOString().slice(0, 10);
}

/**
 * FEAT-01 + DEC-03: Copy-Pasteable Custodian SpecID Trade Ticket Generator
 * Supports mode: 'TLH' | 'WITHDRAWAL' | 'REBALANCE_LTCG'
 */
function generateSpecIdSaleTicket(params) {
  const p = params || {};
  const mode = p.mode || 'TLH';
  const allLots = p.lots || [];
  const targetDollars = p.targetDollars ? parseFloat(p.targetDollars) : null;
  const accounts = p.accounts || (typeof getEffectiveDefaultAccounts === 'function' ? getEffectiveDefaultAccounts() : CONFIG.DEFAULT_ACCOUNTS) || [];
  const policyParams = loadPolicyParams(p.ss, p.policyParams);
  const safeMode = Boolean(getPolicyParam(policyParams, 'SAFE_MODE', false));

  if (safeMode && (mode === 'TLH' || mode === 'REBALANCE_LTCG')) {
    const smCheck = (typeof validateTradeTicketBundle === 'function')
      ? validateTradeTicketBundle({ sourceEngine: `SPECID_${mode}`, orders: [], accounts, holdings: allLots, policyParams, ss: p.ss })
      : { passed: true, violations: [], checkedOrderCount: 0, ticketHash: '' };
    return {
      selectedLegs: [],
      totalProceeds: 0,
      totalRealizedGL: 0,
      blockedBySafeMode: true,
      safetyCheck: smCheck,
      ticketText: 'SAFE_MODE ACTIVE: Automated Taxable ETF sales are disabled.'
    };
  }

  let candidates = allLots.filter(l => normalizeTaxBucket(l.taxBucket) === 'Taxable' && (l.shares || 0) > 0);
  if (params && params.ticker) {
    candidates = candidates.filter(l => (l.ticker || '').toUpperCase() === params.ticker.toUpperCase());
  }
  if (params && params.accountId) {
    candidates = candidates.filter(l => l.accountId === params.accountId);
  }

  if (mode === 'TLH') {
    candidates = candidates
      .filter(l => (l.unrealizedPct !== undefined ? l.unrealizedPct : ((l.marketValue - l.costBasis) / (l.costBasis || 1))) <= -0.05 && (l.daysHeld === undefined || l.daysHeld > 30))
      .sort((a, b) => ((a.marketValue - a.costBasis) - (b.marketValue - b.costBasis))); // Largest dollar loss first
  } else if (mode === 'WITHDRAWAL') {
    const sec4Priority = { VTI: 1, SCHB: 1, SPTM: 1, AVDV: 2, DISV: 2, FNDC: 2, VXUS: 3, IXUS: 3, SPDW: 3, SPEM: 3 };
    candidates = candidates
      .filter(l => sec4Priority[(l.ticker || '').toUpperCase()] !== undefined)
      .sort((a, b) => {
        const pa = sec4Priority[(a.ticker || '').toUpperCase()] || 99;
        const pb = sec4Priority[(b.ticker || '').toUpperCase()] || 99;
        if (pa !== pb) return pa - pb;
        const ba = a.shares > 0 ? (a.costBasis / a.shares) : 0;
        const bb = b.shares > 0 ? (b.costBasis / b.shares) : 0;
        return bb - ba; // Highest cost basis per share first
      });
  } else if (mode === 'REBALANCE_LTCG') {
    // M3: Filter strictly to overweight slots first (when provided), then sort by embedded gain per dollar of proceeds ASCENDING!
    let ltCandidates = candidates.filter(l => (l.daysHeld || 0) > 365);
    if (params && Array.isArray(params.overweightSlotIds) && params.overweightSlotIds.length > 0) {
      const owSet = new Set(params.overweightSlotIds);
      const owMatches = ltCandidates.filter(l => owSet.has(l.slotId || resolveSlotIdForTicker(l.ticker)));
      if (owMatches.length > 0) ltCandidates = owMatches;
    }
    const getGainPerDollarProceeds = (lot) => {
      const px = lot.price || (lot.shares > 0 ? (lot.marketValue / lot.shares) : 0);
      const bps = lot.shares > 0 ? (lot.costBasis / lot.shares) : 0;
      if (px > 0) return (px - bps) / px;
      return (lot.marketValue || 0) > 0 ? (((lot.marketValue || 0) - (lot.costBasis || 0)) / lot.marketValue) : 0;
    };
    candidates = ltCandidates.sort((a, b) => getGainPerDollarProceeds(a) - getGainPerDollarProceeds(b));
  }

  let shieldedStepUpLots = [];
  if ((mode === 'WITHDRAWAL' || mode === 'REBALANCE_LTCG') && !p.emergencyLiquidityOverride && typeof evaluateStepUpInBasisShield === 'function') {
    const shield = evaluateStepUpInBasisShield({
      holdings: candidates,
      accounts,
      householdCfg: p.householdCfg,
      policyParams,
      ss: p.ss
    });
    if (shield && Array.isArray(shield.shieldedLots) && shield.shieldedLots.length > 0) {
      shieldedStepUpLots = shield.shieldedLots;
      const lockedSet = new Set(shield.lockedLotIds || []);
      candidates = candidates.filter(c => !lockedSet.has(c.lotId));
      if (candidates.length === 0) {
        return {
          selectedLegs: [],
          totalProceeds: 0,
          totalRealizedGL: 0,
          shieldedStepUpLots,
          ticketText: `SHIELDED_IRC_1014_STEP_UP: Eligible low-basis lots locked (${shieldedStepUpLots.map(s => s.lotId).join(', ')}) to preserve tax-free basis step-up at death.`
        };
      }
    }
  }

  if (candidates.length === 0) {
    return { selectedLegs: [], totalProceeds: 0, totalRealizedGL: 0, shieldedStepUpLots, ticketText: 'NO ELIGIBLE SPECID LOTS' };
  }

  const selectedLegs = [];
  let remainingDollars = targetDollars;
  let totalProceeds = 0;
  let totalRealizedGL = 0;

  for (const lot of candidates) {
    if (remainingDollars !== null && remainingDollars <= 0.01) break;
    const acctObj = accounts.find(a => a.accountId === lot.accountId) || { accountId: lot.accountId, custodian: lot.accountId };
    const custProf = getCustodianProfile(acctObj);
    const supportsFrac = acctObj.fractionalSupported !== undefined ? Boolean(acctObj.fractionalSupported) : custProf.supportsFractionalEtf;
    const pxRes = resolveTickerPriceStrict(lot.ticker, {
      quotes: p.quotes,
      prices: p.prices,
      holdings: (parseFloat(lot.price) > 0 ? [lot] : []),
      ss: p.ss
    });
    if (!pxRes.ok || pxRes.price <= 0) {
      return {
        selectedLegs: [],
        totalProceeds: 0,
        totalRealizedGL: 0,
        priceStatus: 'PRICE_UNAVAILABLE',
        ticketText: `PRICE_UNAVAILABLE: Live quote unavailable for ${lot.ticker}`
      };
    }
    const livePrice = pxRes.price;
    const basisPerShare = lot.shares > 0 ? (lot.costBasis / lot.shares) : 0;
    const micro = getMicrostructureProfile(lot.ticker);
    const limitSellPrice = fromCents(toCents(livePrice * (1 - (micro.collarBps || 5) / 10000)));

    let sellShares = lot.shares;
    if (remainingDollars !== null && remainingDollars < lot.marketValue) {
      const rawSh = livePrice > 0 ? (remainingDollars / livePrice) : 0;
      sellShares = supportsFrac
        ? Math.min(lot.shares, parseFloat(rawSh.toFixed(4)))
        : Math.min(lot.shares, Math.max(1, Math.ceil(rawSh)));
    }
    if (sellShares <= 0) continue;

    const estProceeds = sellShares * livePrice;
    const estGL = sellShares * (livePrice - basisPerShare);
    const termLabel = (lot.daysHeld || 400) > 365 ? 'Long-Term' : 'Short-Term';
    const acqStr = lot.acquisitionDate ? String(lot.acquisitionDate).slice(0, 10) : (lot.lotId || 'SPECID_LOT');

    selectedLegs.push({
      accountId: lot.accountId,
      lotId: lot.lotId,
      ticker: lot.ticker,
      acqDate: acqStr,
      sellShares,
      basisPerShare,
      limitSellPrice,
      estProceeds,
      estGL,
      termLabel,
      specIdTiming: custProf.specIdTiming
    });

    totalProceeds += estProceeds;
    totalRealizedGL += estGL;
    if (remainingDollars !== null) {
      remainingDollars = Math.max(0, remainingDollars - estProceeds);
    }
  }

  const ticketText = selectedLegs.map(leg =>
    `[${leg.accountId} | ${leg.specIdTiming}] SELL ${leg.sellShares} sh ${leg.ticker} (SpecID) @ Limit >= $${leg.limitSellPrice.toFixed(2)} -> Select Lot: Acq ${leg.acqDate} (${leg.lotId}) | Basis $${leg.basisPerShare.toFixed(2)}/sh | Est G/L: ${leg.estGL >= 0 ? '+' : '-'}$${Math.abs(leg.estGL).toFixed(2)} (${leg.termLabel})`
  ).join(' ; ');

  const safetyCheck = (typeof validateTradeTicketBundle === 'function')
    ? validateTradeTicketBundle({
      sourceEngine: `SPECID_${mode}`,
      orders: selectedLegs.map(leg => ({
        accountId: leg.accountId,
        action: 'SELL',
        ticker: leg.ticker,
        taxBucket: 'Taxable',
        shares: leg.sellShares,
        price: leg.limitSellPrice,
        priceSource: 'SPECID_LOT',
        limitPrice: leg.limitSellPrice,
        estProceeds: leg.estProceeds
      })),
      accounts,
      holdings: allLots,
      policyParams,
      specIdAudit: p.specIdAudit || null,
      allowSafeModeWithdrawal: mode === 'WITHDRAWAL',
      ss: p.ss
    })
    : { passed: true, violations: [], checkedOrderCount: selectedLegs.length, ticketHash: '' };

  return { selectedLegs, totalProceeds, totalRealizedGL, shieldedStepUpLots, ticketText, safetyCheck };
}

/**
 * FEAT-04 + DEC-04: IRC § 1091(d) Wash-Sale Basis Adjustment & § 1223(3) Holding-Period Tacking
 * Chronological share-by-share matching across [Sale_Trade_Date - 30 calendar days, Sale_Trade_Date + 30 calendar days]
 * per Treas. Reg. § 1.1091-1(c)-(d).
 */
function computeWashSaleBasisAdjustment(soldLots, replacementBuys) {
  const sortedSales = (soldLots || [])
    .filter(s => (s.marketValue - s.costBasis) < 0 && (s.shares || 0) > 0)
    .slice()
    .sort((a, b) => String(a.saleDate || '').localeCompare(String(b.saleDate || '')));

  const buyPool = (replacementBuys || []).map(b => ({
    ...b,
    remainingUnmatchedShares: b.shares || 0,
    unadjustedCostBasisTotal: b.costBasisTotal !== undefined ? b.costBasisTotal : ((b.shares || 0) * (b.price || 0)),
    wsBasisAdj1091d: 0,
    tackedAcquisitionDate: '',
    permanentForfeitureDollars: 0
  })).sort((a, b) => String(a.tradeDate || '').localeCompare(String(b.tradeDate || '')));

  const saleMatches = [];

  for (const sale of sortedSales) {
    const saleDt = new Date(String(sale.saleDate) + 'T12:00:00Z');
    const idSet = _getSubstantiallyIdenticalSet(sale.ticker);
    const totalLossAbs = Math.abs(sale.marketValue - sale.costBasis);
    const lossPerShare = totalLossAbs / sale.shares;
    let unmatchedSoldShares = sale.shares;
    let disallowedTaxableDollars = 0;
    let permanentlyForfeitedDollars = 0;

    for (const buy of buyPool) {
      if (unmatchedSoldShares <= 1e-6) break;
      if (buy.remainingUnmatchedShares <= 1e-6) continue;
      if (!idSet.includes((buy.ticker || '').toUpperCase())) continue;

      const buyDt = new Date(String(buy.tradeDate) + 'T12:00:00Z');
      const diffCalendarDays = Math.abs(Math.round((buyDt.getTime() - saleDt.getTime()) / 86400000));
      if (diffCalendarDays > 30) continue; // Strict 30 calendar days before/after trade date (DEC-04)

      const matchedSh = Math.min(unmatchedSoldShares, buy.remainingUnmatchedShares);
      const matchedLoss = fromCents(toCents(matchedSh * lossPerShare));
      const normBucket = normalizeTaxBucket(buy.taxBucket);

      if (normBucket === 'Tax-Deferred' || normBucket === 'Tax-Free') {
        // Rev. Rul. 2008-5: IRA/Roth/HSA purchase permanently erases the deduction with zero basis step-up!
        buy.permanentForfeitureDollars = fromCents(toCents(buy.permanentForfeitureDollars + matchedLoss));
        permanentlyForfeitedDollars = fromCents(toCents(permanentlyForfeitedDollars + matchedLoss));
      } else {
        // IRC § 1091(d) + § 1223(3): Add disallowed loss to Taxable replacement basis & tack original acquisition date
        buy.wsBasisAdj1091d = fromCents(toCents(buy.wsBasisAdj1091d + matchedLoss));
        if (!buy.tackedAcquisitionDate || String(sale.acquisitionDate) < buy.tackedAcquisitionDate) {
          buy.tackedAcquisitionDate = String(sale.acquisitionDate || '');
        }
        disallowedTaxableDollars = fromCents(toCents(disallowedTaxableDollars + matchedLoss));
      }

      buy.remainingUnmatchedShares = fromMicroShares(toMicroShares(buy.remainingUnmatchedShares - matchedSh));
      unmatchedSoldShares = fromMicroShares(toMicroShares(unmatchedSoldShares - matchedSh));
    }

    const allowedLossDollars = fromCents(toCents(unmatchedSoldShares * lossPerShare));
    saleMatches.push({
      lotId: sale.lotId,
      ticker: sale.ticker,
      soldShares: sale.shares,
      matchedShares: fromMicroShares(toMicroShares(sale.shares - unmatchedSoldShares)),
      unmatchedShares: unmatchedSoldShares,
      disallowedTaxableDollars,
      permanentlyForfeitedDollars,
      allowedLossDollars
    });
  }

  const adjustedReplacementLots = buyPool.map(b => ({
    lotId: b.lotId,
    accountId: b.accountId,
    taxBucket: b.taxBucket,
    ticker: b.ticker,
    shares: b.shares,
    tradeDate: b.tradeDate,
    unadjustedCostBasisTotal: fromCents(toCents(b.unadjustedCostBasisTotal)),
    wsBasisAdj1091d: b.wsBasisAdj1091d,
    adjustedCostBasisTotal: fromCents(toCents(b.unadjustedCostBasisTotal + b.wsBasisAdj1091d)),
    adjustedBasisPerShare: b.shares > 0 ? fromCents(toCents((b.unadjustedCostBasisTotal + b.wsBasisAdj1091d) / b.shares)) : 0,
    tackedAcquisitionDate: b.tackedAcquisitionDate,
    permanentForfeitureDollars: b.permanentForfeitureDollars
  }));

  return { saleMatches, adjustedReplacementLots };
}

/**
 * M9 + N4: Reconciles live § 1091(d) Wash-Sale Basis Step-Up / § 1223(3) Holding Tacking into Tab 03 Cols U:W
 * and logs any Rev. Rul. 2008-5 permanent IRA/HSA wash-sale forfeitures onto Tab 08.
 * Strictly requires real known shares, loss, and acquisition date (never estimates proceeds * 0.05 or REFERENCE_PRICES);
 * logs NEEDS_BASIS on Tab 08 whenever basis metadata is incomplete.
 */
function reconcileLiveWashSaleColumnsAndForfeitures(holdingsSheet, txnsSheet, govSheet, options) {
  const opts = options || {};
  if (!holdingsSheet || !txnsSheet) return { updatedLotsCount: 0, forfeituresLogged: 0, needsBasisLogged: 0 };

  const hData = holdingsSheet.getDataRange().getValues();
  const tData = txnsSheet.getDataRange().getValues();
  const soldLots = Array.isArray(opts.soldLots) ? opts.soldLots.slice() : [];

  let storedSalesMap = {};
  try {
    if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties) {
      const raw = PropertiesService.getScriptProperties().getProperty('RECONCILED_SALES_BY_TXN_JSON');
      if (raw) storedSalesMap = JSON.parse(raw) || {};
    }
  } catch (e) { storedSalesMap = {}; }

  const existingLogs = govSheet
    ? govSheet.getDataRange().getValues().map(row => String(row[3] || '')).join('\n')
    : '';
  let loggedSnapshot = existingLogs;
  let needsBasisLogged = 0;

  const logNeedsBasis = (txnId, tkr, dtStr, reasonDetail) => {
    if (!govSheet) return;
    const tag = `[WS-NEEDS-BASIS:${txnId}]`;
    if (loggedSnapshot.includes(tag)) return;
    const nextR = Math.max(4, govSheet.getLastRow() + 1);
    const logDate = new Date().toISOString().slice(0, 10);
    govSheet.getRange(nextR, 1, 1, 7).setValues([[
      `LOG_BASIS_${nextR}`,
      logDate,
      'NEEDS_BASIS',
      `${tag} Skipped automated § 1091(d) / Form 8949 wash-sale calculation for ${tkr} (${dtStr}): ${reasonDetail}. Drop Custodian Lot/Closed-Positions CSV.`,
      '',
      '',
      'Automated Wash-Sale Engine'
    ]]);
    loggedSnapshot += '\n' + tag;
    needsBasisLogged++;
  };

  const hasExplicitSoldLots = soldLots.length > 0;
  const reconciledSellLossRows = [];

  if (!hasExplicitSoldLots) {
    for (let r = 3; r < tData.length; r++) {
      const txnId = String(tData[r][0] || '').trim();
      if (!txnId) continue;
      const tType = String(tData[r][4] || '').trim();
      if (tType !== 'SELL_LOSS') continue;
      if (!isTaxableSaleRow({ taxBucket: tData[r][3], accountId: tData[r][2] })) continue;

      const rawDt = tData[r][1];
      const dtStr = rawDt instanceof Date ? rawDt.toISOString().slice(0, 10) : String(rawDt || '').slice(0, 10);
      const tkr = String(tData[r][5] || '').trim().toUpperCase();
      const proceeds = Math.abs(parseFloat(tData[r][7]) || 0);

      const overrideMeta = (opts.saleMetaByTxnId && opts.saleMetaByTxnId[txnId]) || storedSalesMap[txnId] || {};
      const sheetShares = parseFloat(tData[r][11]);
      const sheetGL = parseFloat(tData[r][12]);
      const sheetAcqRaw = tData[r][13];
      const sheetAcq = sheetAcqRaw instanceof Date ? sheetAcqRaw.toISOString().slice(0, 10) : String(sheetAcqRaw || '').trim().slice(0, 10);

      const knownShares = parseFloat(overrideMeta.shares) > 0 ? parseFloat(overrideMeta.shares) : (!isNaN(sheetShares) && sheetShares > 0 ? sheetShares : 0);
      const explicitLossFromOpt = Math.abs(parseFloat((opts.lossByTxnId && opts.lossByTxnId[txnId]) || overrideMeta.lossDollars || 0));
      const knownLoss = explicitLossFromOpt > 0
        ? explicitLossFromOpt
        : ((!isNaN(sheetGL) && sheetGL < 0) ? Math.abs(sheetGL) : (parseFloat(overrideMeta.realizedGL) < 0 ? Math.abs(parseFloat(overrideMeta.realizedGL)) : 0));
      const knownAcqDate = String(overrideMeta.acquisitionDate || sheetAcq || '').trim().slice(0, 10);

      if (knownShares > 0 && knownLoss > 0 && /^\d{4}-\d{2}-\d{2}$/.test(knownAcqDate)) {
        const lotObj = {
          lotId: txnId,
          ticker: tkr,
          shares: knownShares,
          marketValue: proceeds,
          costBasis: fromCents(toCents(proceeds + knownLoss)),
          saleDate: dtStr,
          acquisitionDate: knownAcqDate
        };
        soldLots.push(lotObj);
        reconciledSellLossRows.push(lotObj);
      } else {
        logNeedsBasis(txnId, tkr, dtStr, 'exact lot basis, shares, or acquisition date unavailable');
      }
    }
  }
  if (soldLots.length === 0) {
    return { updatedLotsCount: 0, forfeituresLogged: 0, needsBasisLogged };
  }

  const replacementBuys = [];
  const rowNumByLotId = {};
  for (let r = 3; r < hData.length; r++) {
    const lotId = String(hData[r][0] || '').trim();
    if (!lotId) continue;
    const tkr = String(hData[r][3] || '').trim().toUpperCase();
    if (!tkr || tkr.startsWith('CASH')) continue;
    const sh = parseFloat(hData[r][5]) || 0;
    if (sh <= 0) continue;
    const rawAcq = hData[r][10];
    const acqStr = rawAcq instanceof Date ? rawAcq.toISOString().slice(0, 10) : String(rawAcq || '').slice(0, 10);
    if (!acqStr) continue;
    const unadj = parseFloat(hData[r][20]) > 0 ? parseFloat(hData[r][20]) : (parseFloat(hData[r][8]) || 0);
    rowNumByLotId[lotId] = r + 1;
    replacementBuys.push({
      lotId,
      accountId: String(hData[r][1] || ''),
      taxBucket: String(hData[r][2] || 'Taxable'),
      ticker: tkr,
      shares: sh,
      tradeDate: acqStr,
      costBasisTotal: unadj
    });
  }

  // Also include Qualified BUY / SATELLITE_BUY rows from Tab 04 ONLY when real shares are known (Col L or opts.sharesByTxnId)
  for (let r = 3; r < tData.length; r++) {
    const txId = String(tData[r][0] || '').trim();
    const bkt = String(tData[r][3] || '');
    const tType = String(tData[r][4] || '').trim();
    if (!txId || !['BUY', 'DRIP_BUY', 'SATELLITE_BUY'].includes(tType)) continue;
    const normB = normalizeTaxBucket(bkt);
    if (normB !== 'Tax-Deferred' && normB !== 'Tax-Free') continue;
    const rawDt = tData[r][1];
    const dtStr = rawDt instanceof Date ? rawDt.toISOString().slice(0, 10) : String(rawDt || '').slice(0, 10);
    const tkr = String(tData[r][5] || '').trim().toUpperCase();
    const amt = Math.abs(parseFloat(tData[r][7]) || 0);
    const overrideSh = parseFloat(opts.sharesByTxnId && opts.sharesByTxnId[txId]);
    const sheetSh = parseFloat(tData[r][11]);
    const actualSh = (!isNaN(overrideSh) && overrideSh > 0)
      ? overrideSh
      : ((!isNaN(sheetSh) && sheetSh > 0) ? sheetSh : 0);

    if (actualSh <= 0) {
      // Log NEEDS_BASIS if this Qualified buy is within 30 calendar days of an identical-class reconciled loss sale
      const buyDtMs = dtStr ? new Date(dtStr + 'T12:00:00Z').getTime() : NaN;
      const buySet = _getSubstantiallyIdenticalSet(tkr);
      const nearLoss = !isNaN(buyDtMs) && soldLots.some(s => {
        if (!buySet.includes(String(s.ticker || '').toUpperCase())) return false;
        const saleDtMs = new Date(String(s.saleDate) + 'T12:00:00Z').getTime();
        return !isNaN(saleDtMs) && Math.abs(Math.round((buyDtMs - saleDtMs) / 86400000)) <= 30;
      });
      if (nearLoss) {
        logNeedsBasis(txId, tkr, dtStr, 'Qualified replacement BUY missing exact share quantity (no estimation permitted)');
      }
      continue;
    }

    replacementBuys.push({
      lotId: `QUAL_TX_${txId}`,
      accountId: String(tData[r][2] || ''),
      taxBucket: normB,
      ticker: tkr,
      shares: actualSh,
      tradeDate: dtStr,
      costBasisTotal: amt
    });
  }

  const wsRes = computeWashSaleBasisAdjustment(soldLots, replacementBuys);
  let updatedLotsCount = 0;
  for (const adj of wsRes.adjustedReplacementLots) {
    const rNum = rowNumByLotId[adj.lotId];
    if (rNum && adj.wsBasisAdj1091d > 0) {
      holdingsSheet.getRange(rNum, 21, 1, 3).setValues([[
        adj.unadjustedCostBasisTotal,
        adj.wsBasisAdj1091d,
        adj.tackedAcquisitionDate || ''
      ]]);
      updatedLotsCount++;
    }
  }

  let forfeituresLogged = 0;
  if (govSheet) {
    for (const sm of wsRes.saleMatches) {
      if (sm.permanentlyForfeitedDollars > 0) {
        const tag = `[WS-FORFEIT:${sm.lotId}]`;
        if (!loggedSnapshot.includes(tag)) {
          const nextR = Math.max(4, govSheet.getLastRow() + 1);
          govSheet.getRange(nextR, 1, 1, 7).setValues([[
            `LOG_WS_${nextR}`,
            new Date().toISOString().slice(0, 10),
            'REV_RUL_2008_5_FORFEITURE',
            `${tag} Permanent IRA/HSA wash-sale disallowance of $${sm.permanentlyForfeitedDollars.toFixed(2)} on ${sm.ticker} (${sm.matchedShares} sh matched). Report Form 8949 Code W.`,
            0,
            0,
            'Automated Wash-Sale Engine'
          ]]);
          loggedSnapshot += '\n' + tag;
          forfeituresLogged++;
        }
      }
    }
  }

  return { updatedLotsCount, forfeituresLogged, needsBasisLogged, wsRes };
}

/**
 * Section 2 of Tab 06: 30-Calendar-Day Taxable Distribution (CASH_SETTLE) Router
 * Routes accumulated taxable dividend cash to the most underweight non-conflicted Taxable slot.
 */
function computeDividendDeploymentPlan(holdings, txns, options) {
  const opts = options || {};
  const taxableSettleRows = holdings.filter(
    h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.slotId === 'CASH_SETTLE' && h.marketValue > 0.01
  );
  if (taxableSettleRows.length === 0) return [];

  const totalInvestable = _calculateTotalInvestable(holdings);
  const vTax = _calculateBucketValue(holdings, 'Taxable');
  const vTrad = _calculateBucketValue(holdings, 'Tax-Deferred');
  const vRoth = _calculateBucketValue(holdings, 'Tax-Free');
  const sec8 = (typeof computeSection8Targets === 'function')
    ? computeSection8Targets(totalInvestable, vTax, vTrad, vRoth)
    : null;

  const taxSlots = ['EQ_INTL_CORE', 'EQ_INTL_SCV', 'EQ_US_CORE'];
  if (sec8 && sec8.isAboveCapacity) {
    taxSlots.push('EQ_US_LCV', 'EQ_US_SCV');
  }

  // Rank taxable slots by largest dollar deficit vs Section 8 Taxable target
  const rankedGaps = taxSlots.map(slotId => {
    const slotObj = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === slotId);
    const targetMv = sec8 ? (sec8.taxAlloc[slotId] || 0) : (slotObj.pctPortfolio * totalInvestable);
    const currentMv = holdings
      .filter(h => normalizeTaxBucket(h.taxBucket) === 'Taxable' && h.slotId === slotId)
      .reduce((s, h) => s + h.marketValue, 0);
    return { slot: slotObj, gap: Math.max(0, targetMv - currentMv) };
  }).sort((a, b) => b.gap - a.gap);

  const planRows = [];
  for (const settleRow of taxableSettleRows) {
    const acctDivTxns = txns
      .filter(t => t.accountId === settleRow.accountId && t.type === 'DIV_CASH' && t.daysSinceTrade >= 0 && t.daysSinceTrade <= 30)
      .sort((a, b) => b.daysSinceTrade - a.daysSinceTrade); // oldest unpaid dividend sets tightest 30d deadline

    let deadlineStr = '';
    if (acctDivTxns.length > 0 && acctDivTxns[0].tradeDate instanceof Date && !isNaN(acctDivTxns[0].tradeDate.getTime())) {
      const dl = _addCalendarDays(acctDivTxns[0].tradeDate, 30);
      deadlineStr = (typeof Utilities !== 'undefined')
        ? Utilities.formatDate(dl, Session.getScriptTimeZone(), 'yyyy-MM-dd')
        : dl.toISOString().slice(0, 10);
    } else {
      const dl = _addCalendarDays(new Date(), 30);
      deadlineStr = (typeof Utilities !== 'undefined')
        ? Utilities.formatDate(dl, Session.getScriptTimeZone(), 'yyyy-MM-dd')
        : dl.toISOString().slice(0, 10);
    }

    // Pick most underweight slot that isn't completely wash-sale locked; apply underwater/split routing
    let chosenTicker = 'VTI';
    let chosenSlotId = 'EQ_US_CORE';
    let routingNote = 'Most underweight Taxable slot (<=30d Dividend Clock)';

    for (const candidate of rankedGaps) {
      const decision = (typeof determineTaxableExecutionTicker === 'function')
        ? determineTaxableExecutionTicker(candidate.slot, holdings, txns, {
          isPhase4Active: Boolean(opts.isPhase4Active),
          policyParams: opts.policyParams,
          partnerVerification: opts.partnerVerification,
          ss: opts.ss
        })
        : { ticker: candidate.slot.primaryTicker, reason: `Underweight ${candidate.slot.slotId}`, redirectToOtherSlots: false };
      if (!decision.redirectToOtherSlots) {
        chosenTicker = decision.ticker;
        chosenSlotId = candidate.slot.slotId;
        routingNote = `${decision.reason} (Gap: $${candidate.gap.toFixed(0)})`;
        break;
      }
    }

    const priceRes = resolveTickerPriceStrict(chosenTicker, { prices: opts.prices, quotes: opts.quotes, holdings, ss: opts.ss });
    if (!priceRes.ok || priceRes.price <= 0) {
      planRows.push([
        settleRow.accountId,
        settleRow.marketValue,
        deadlineStr,
        chosenSlotId,
        chosenTicker,
        0,
        0,
        `${routingNote} [HALT: PRICE_UNAVAILABLE]`,
        'PRICE_UNAVAILABLE — Refresh live quotes before placing dividend order'
      ]);
      continue;
    }
    const price = priceRes.price;

    const micro = getMicrostructureProfile(chosenTicker);
    const limitBuyPrice = fromCents(toCents(price * (1 + (micro.collarBps || 5) / 10000)));
    const execCollarSummary = `Limit <= $${limitBuyPrice.toFixed(2)} (+${micro.collarBps}bps | Src: ${priceRes.source}) | ${micro.window}`;

    planRows.push([
      settleRow.accountId,
      settleRow.marketValue,
      deadlineStr,
      chosenSlotId,
      chosenTicker,
      price,
      price > 0 ? parseFloat((settleRow.marketValue / price).toFixed(4)) : 0,
      routingNote,
      execCollarSummary
    ]);
  }

  return planRows;
}

function _getRecentTransactions(sheet) {
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  const txns = [];
  const now = new Date().getTime();

  for (let r = 3; r < data.length; r++) {
    if (!data[r][0]) continue;
    const tradeDate = new Date(data[r][1]);
    const daysSince = Math.floor((now - tradeDate.getTime()) / (1000 * 60 * 60 * 24));

    txns.push({
      txnId: data[r][0],
      tradeDate: tradeDate,
      accountId: data[r][2],
      taxBucket: data[r][3],
      type: data[r][4],
      ticker: data[r][5],
      amount: parseFloat(data[r][7]) || 0,
      daysSinceTrade: daysSince
    });
  }
  return txns;
}

function _addCalendarDays(date, days) {
  const result = new Date(date.getTime());
  result.setDate(result.getDate() + days);
  return result;
}

function _writeTlhAndDividendResultsToSheet(sheet, tlhRows, dividendRows) {
  sheet.getRange('A4:J11').clearContent();
  if (tlhRows.length > 0) {
    const slice = tlhRows.slice(0, 8).map(r => r.length >= 10 ? r.slice(0, 10) : r.concat(['']));
    sheet.getRange(4, 1, slice.length, 10).setValues(slice);
    sheet.getRange(4, 3, slice.length, 1).setNumberFormat('$#,##0.00');
    sheet.getRange(4, 4, slice.length, 1).setNumberFormat('0.0%');
  }

  sheet.getRange('A15:I24').clearContent();
  if (dividendRows && dividendRows.length > 0) {
    const dSlice = dividendRows.slice(0, 10).map(r => r.length >= 9 ? r.slice(0, 9) : r.concat(['']));
    sheet.getRange(15, 1, dSlice.length, 9).setValues(dSlice);
    sheet.getRange(15, 2, dSlice.length, 1).setNumberFormat('$#,##0.00');
    sheet.getRange(15, 6, dSlice.length, 1).setNumberFormat('$#,##0.00');
    sheet.getRange(15, 7, dSlice.length, 1).setNumberFormat('#,##0.0000');
  } else {
    sheet.getRange(15, 1, 1, 9).setValues([[
      'NONE', 0, '-', '-', 'NO PENDING CASH_SETTLE', 0, 0, 'All Taxable dividend settlement cash ($0) deployed within 30d window.', '-'
    ]]);
    sheet.getRange(15, 2).setNumberFormat('$#,##0.00');
  }
}

// =========================================================================
// ENH-C3: CROSS-ACCOUNT FORM 8949 / CODE W / REV. RUL. 2008-5 RECONCILER
// =========================================================================

/**
 * Reconciles custodian 1099-B rows against Portfolio OS realized sales ledger & 61-day transaction stream (ENH-C3).
 * Detects cross-account IRA wash-sale forfeitures (Rev. Rul. 2008-5), Code W gaps, and unreconciled sales.
 */
function reconcile1099BWithOsLedger(params) {
  const p = params || {};
  const taxYear = parseInt(p.taxYear, 10) || new Date().getFullYear();
  const tolUsd = typeof p.toleranceUsd === 'number' ? p.toleranceUsd : 1.0;
  const custodianRows = Array.isArray(p.custodianRows) ? p.custodianRows : [];
  const allTxns = Array.isArray(p.txns) ? p.txns : [];
  const govLogs = Array.isArray(p.govLogs) ? p.govLogs : [];

  const yearPrefix = `${taxYear}-`;
  const toIso = (d) => {
    if (!d) return '';
    if (d instanceof Date) return d.toISOString().slice(0, 10);
    return String(d).trim().slice(0, 10);
  };

  const taxableSalesOs = allTxns.filter(t => {
    const dt = toIso(t.tradeDate);
    const tp = String(t.type || '').toUpperCase();
    const bucket = normalizeTaxBucket(t.taxBucket || 'Taxable');
    return dt.startsWith(yearPrefix) && bucket === 'Taxable' && (tp === 'SELL_GAIN' || tp === 'SELL_LOSS' || tp === 'SELL_UNRECONCILED');
  });

  const allBuys = allTxns.filter(t => String(t.type || '').toUpperCase() === 'BUY');
  const discrepancies = [];
  const codeWAdjustments = [];
  const revRul20085Forfeitures = [];
  const unreconciledSales = taxableSalesOs.filter(t => String(t.type || '').toUpperCase() === 'SELL_UNRECONCILED');

  if (unreconciledSales.length > 0) {
    for (const u of unreconciledSales) {
      discrepancies.push({
        severity: 'CRITICAL',
        code: 'UNRECONCILED_OS_SALE',
        ticker: u.ticker,
        soldDate: toIso(u.tradeDate),
        detail: `${u.txnId || u.ticker} ($${(parseFloat(u.amount) || 0).toFixed(2)}) is still SELL_UNRECONCILED in OS ledger — reconcile via ${typeof getMenuLabel === 'function' ? getMenuLabel('COCKPIT', '⚡ Today') : '⚡ Today'} or Record a sale's gain/loss.`
      });
    }
  }

  // Group Form 8949 totals by Box (A, B, D, E)
  const form8949Summary = {
    A: { label: 'Short-Term Covered (Box A)', proceeds: 0, basis: 0, codeWAdj: 0, netGL: 0, count: 0 },
    B: { label: 'Short-Term Noncovered (Box B)', proceeds: 0, basis: 0, codeWAdj: 0, netGL: 0, count: 0 },
    D: { label: 'Long-Term Covered (Box D)', proceeds: 0, basis: 0, codeWAdj: 0, netGL: 0, count: 0 },
    E: { label: 'Long-Term Noncovered (Box E)', proceeds: 0, basis: 0, codeWAdj: 0, netGL: 0, count: 0 }
  };

  let tot1099Proc = 0, tot1099Cost = 0, tot1099Wash = 0, tot1099Gl = 0;

  for (const row of custodianRows) {
    const soldDt = toIso(row.soldDate);
    if (soldDt && !soldDt.startsWith(yearPrefix)) continue;

    const box = form8949Summary[row.form8949Box] ? row.form8949Box : (row.term === 'LONG' ? 'D' : 'A');
    const bSlot = form8949Summary[box];
    bSlot.proceeds = fromCents(toCents(bSlot.proceeds) + toCents(row.proceeds || 0));
    bSlot.basis = fromCents(toCents(bSlot.basis) + toCents(row.costBasis || 0));
    bSlot.codeWAdj = fromCents(toCents(bSlot.codeWAdj) + toCents(row.washSaleDisallowed || 0));
    bSlot.netGL = fromCents(toCents(bSlot.netGL) + toCents(row.gainLoss || 0));
    bSlot.count += 1;

    tot1099Proc = fromCents(toCents(tot1099Proc) + toCents(row.proceeds || 0));
    tot1099Cost = fromCents(toCents(tot1099Cost) + toCents(row.costBasis || 0));
    tot1099Wash = fromCents(toCents(tot1099Wash) + toCents(row.washSaleDisallowed || 0));
    tot1099Gl = fromCents(toCents(tot1099Gl) + toCents(row.gainLoss || 0));

    // Match against OS sale & check 61d cross-account wash-sale triggers when custodian shows loss without wash adjustment
    const rowGroup = getIndexEquivalenceClass(row.ticker);
    const osMatch = taxableSalesOs.find(t =>
      (String(t.ticker || '').toUpperCase() === row.ticker || getIndexEquivalenceClass(t.ticker) === rowGroup) &&
      toIso(t.tradeDate) === soldDt
    );

    if (!osMatch && custodianRows.length > 0 && !p.skipMissingOsSaleCheck) {
      discrepancies.push({
        severity: 'WARN',
        code: 'MISSING_OS_SALE_MATCH',
        ticker: row.ticker,
        soldDate: soldDt,
        detail: `1099-B reports ${row.ticker} sale on ${soldDt} ($${(row.proceeds || 0).toFixed(2)}), not found in Tab 04.`
      });
    } else if (osMatch && osMatch.realizedGL !== undefined && osMatch.realizedGL !== null && !isNaN(parseFloat(osMatch.realizedGL))) {
      const osGl = fromCents(toCents(parseFloat(osMatch.realizedGL)));
      const diff = Math.abs(osGl - (row.gainLoss || 0));
      if (diff > tolUsd) {
        discrepancies.push({
          severity: 'WARN',
          code: 'GL_DRIFT',
          ticker: row.ticker,
          soldDate: soldDt,
          detail: `G/L diff on ${row.ticker} (${soldDt}): 1099-B=${(row.gainLoss || 0).toFixed(2)} vs OS=${osGl.toFixed(2)}.`
        });
      }
    }

    // Cross-account IRC § 1091 / Rev. Rul. 2008-5 detection:
    // Custodians rarely report Code W across different institutions OR across Taxable <-> IRA!
    if ((row.gainLoss || 0) < -0.01) {
      const soldMs = new Date(`${soldDt}T12:00:00Z`).getTime();
      const crossAccountBuys = allBuys.filter(b => {
        const bGroup = getIndexEquivalenceClass(b.ticker);
        if (bGroup !== rowGroup) return false;
        const bDt = toIso(b.tradeDate);
        if (!bDt) return false;
        const diffDays = Math.abs((new Date(`${bDt}T12:00:00Z`).getTime() - soldMs) / 86400000);
        return diffDays <= 30;
      });

      const iraBuys = crossAccountBuys.filter(b => {
        const bk = normalizeTaxBucket(b.taxBucket || 'Taxable');
        return bk === 'Tax-Free' || bk === 'Tax-Deferred' || bk === 'HSA';
      });

      if (iraBuys.length > 0 && (row.washSaleDisallowed || 0) === 0) {
        const disallowedAmt = Math.abs(row.gainLoss || 0);
        revRul20085Forfeitures.push({
          ticker: row.ticker,
          soldDate: soldDt,
          disallowedLoss: disallowedAmt,
          iraAccountId: iraBuys[0].accountId,
          iraTicker: iraBuys[0].ticker,
          iraTradeDate: toIso(iraBuys[0].tradeDate),
          form8949Code: 'W',
          taxRule: 'Rev. Rul. 2008-5 (Permanent Loss Disallowance — ZERO Basis Step-Up)'
        });
        codeWAdjustments.push({
          ticker: row.ticker,
          soldDate: soldDt,
          form8949Box: box,
          code: 'W',
          adjustmentAmount: disallowedAmt,
          source: 'OS_CROSS_ACCOUNT_IRA_WASH'
        });
        discrepancies.push({
          severity: 'CRITICAL',
          code: 'CROSS_ACCOUNT_CODE_W_REQUIRED',
          ticker: row.ticker,
          soldDate: soldDt,
          detail: `CPA ALERT (Rev. Rul. 2008-5): ${row.ticker} $${disallowedAmt.toFixed(2)} loss replaced in ${iraBuys[0].accountId} (${iraBuys[0].ticker} on ${toIso(iraBuys[0].tradeDate)}) — Custodian 1099-B shows $0 wash; add Form 8949 Code W (+$${disallowedAmt.toFixed(2)})!`
        });
      } else if (crossAccountBuys.length > 0 && (row.washSaleDisallowed || 0) === 0) {
        const disallowedAmt = Math.abs(row.gainLoss || 0);
        codeWAdjustments.push({
          ticker: row.ticker,
          soldDate: soldDt,
          form8949Box: box,
          code: 'W',
          adjustmentAmount: disallowedAmt,
          source: 'OS_CROSS_BROKER_TAXABLE_WASH'
        });
        discrepancies.push({
          severity: 'WARN',
          code: 'CROSS_BROKER_CODE_W_REQUIRED',
          ticker: row.ticker,
          soldDate: soldDt,
          detail: `CPA ALERT (IRC § 1091(d)): ${row.ticker} loss replaced across taxable broker/account (${crossAccountBuys[0].accountId}) within 30d — add Code W & tack basis.`
        });
      }
    }

    if ((row.washSaleDisallowed || 0) > 0) {
      codeWAdjustments.push({
        ticker: row.ticker,
        soldDate: soldDt,
        form8949Box: box,
        code: 'W',
        adjustmentAmount: row.washSaleDisallowed,
        source: 'CUSTODIAN_1099B'
      });
    }
  }

  // Also include logged Tab 08 REV_RUL_2008_5 events not already matched in 1099-B list
  for (const log of govLogs) {
    const ev = String(log.eventType || log[2] || '').toUpperCase();
    const dt = toIso(log.date || log[1]);
    if (ev.includes('REV_RUL_2008_5') && dt.startsWith(yearPrefix)) {
      const desc = String(log.description || log[3] || '');
      if (!revRul20085Forfeitures.some(f => desc.includes(f.ticker))) {
        revRul20085Forfeitures.push({
          ticker: 'LOGGED_2008_5',
          soldDate: dt,
          disallowedLoss: parseFloat(log.amount || log[5]) || 0,
          form8949Code: 'W',
          taxRule: desc
        });
      }
    }
  }

  const totOsProceeds = fromCents(taxableSalesOs.reduce((s, t) => s + toCents(t.amount || 0), 0));
  const totOsGl = fromCents(taxableSalesOs.reduce((s, t) => s + toCents(parseFloat(t.realizedGL) || 0), 0));
  const status = discrepancies.length === 0 ? 'RECONCILED' : 'ACTION_REQUIRED';

  return {
    taxYear,
    status,
    discrepancyCount: discrepancies.length,
    unreconciledCount: unreconciledSales.length,
    form8949Summary,
    discrepancies,
    codeWAdjustments,
    revRul20085Forfeitures,
    totals1099B: {
      proceeds: tot1099Proc,
      costBasis: tot1099Cost,
      washSaleDisallowed: tot1099Wash,
      netGL: tot1099Gl,
      adjustedNetGL: fromCents(toCents(tot1099Gl) + codeWAdjustments.filter(c => c.source !== 'CUSTODIAN_1099B').reduce((s, c) => s + toCents(c.adjustmentAmount), 0))
    },
    totalsOs: {
      saleCount: taxableSalesOs.length,
      proceeds: totOsProceeds,
      realizedGL: totOsGl
    },
    summary: `1099-B Tax Year ${taxYear} Recon [${status}]: ${custodianRows.length} 1099-B row(s) | ${unreconciledSales.length} unreconciled OS sale(s) | ${codeWAdjustments.length} Code W adj | ${revRul20085Forfeitures.length} Rev. Rul. 2008-5 alert(s)`
  };
}

// =========================================================================
// ENH-C1 / ENH-B8 / ENH-C2 (v2.11.0): TLH NET-EV GATE, OUTSIDE WASH ATTESTATION & TAX-ALPHA LEDGER
// =========================================================================

/**
 * Computes conservative net after-friction Expected Value ($) of a TLH harvest candidate (ENH-C1).
 * Accounts for § 1211(b) $3,000 ordinary offset vs future deferral discount, round-trip spread, and 30d tracking drag.
 */
function computeTlhCandidateNetEv(params) {
  const p = params || {};
  const absLoss = Math.abs(parseFloat(p.lossDollars) || 0);
  const mv = Math.max(0, parseFloat(p.marketValue) || absLoss * 5);
  const daysHeld = p.daysHeld !== undefined ? parseFloat(p.daysHeld) : 90;
  const tlhMode = String(p.tlhMode || 'CONSERVATIVE_HIGH_CONVICTION').toUpperCase();
  const hurdleUsd = p.minNetEvUsd !== undefined ? Math.max(0, parseFloat(p.minNetEvUsd)) : 300;
  const rates = typeof resolveHouseholdTaxRates === 'function'
    ? resolveHouseholdTaxRates(p.householdCfg, p.taxPack)
    : { combinedOrdDivRate: 0.32, combinedLtcgRate: 0.188 };

  const ordRoom = p.ordinaryOffsetRemainingUsd !== undefined ? Math.max(0, parseFloat(p.ordinaryOffsetRemainingUsd)) : 3000;
  const deferralGamma = p.deferralGamma !== undefined ? parseFloat(p.deferralGamma) : 0.65;
  const ordSlice = Math.min(absLoss, ordRoom);
  const excessSlice = Math.max(0, absLoss - ordSlice);
  const baseRate = daysHeld <= 365 ? (rates.combinedOrdDivRate || 0.32) : (rates.combinedLtcgRate || 0.188);

  // Ordinary offset saves ordinary vs deferred future LTCG; excess loss defers future LTCG
  const ordNetSpread = Math.max(0.05, (rates.combinedOrdDivRate || 0.32) - (rates.combinedLtcgRate || 0.188) * deferralGamma);
  const deferredNetSpread = Math.max(0.02, baseRate * (1 - deferralGamma));
  const grossBenefitUsd = fromCents(toCents(ordSlice * ordNetSpread + excessSlice * deferredNetSpread));

  const micro = typeof getMicrostructureProfile === 'function' ? getMicrostructureProfile(p.ticker) : { maxSpreadBps: 8 };
  const spreadBps = p.spreadBps !== undefined ? parseFloat(p.spreadBps) : (micro.maxSpreadBps || 8);
  const spreadFriction = mv * (2 * spreadBps / 10000);
  const trackingDrag = mv * 0.0002;
  const qualDivPenalty = Math.max(0, parseFloat(p.qualDivPenalty246cUsd) || 0);
  const frictionUsd = fromCents(toCents(spreadFriction + trackingDrag + qualDivPenalty));
  const netEvUsd = fromCents(toCents(grossBenefitUsd - frictionUsd));
  const passesEvGate = tlhMode === 'OFF'
    ? false
    : (tlhMode === 'FULL' ? netEvUsd > 0 : netEvUsd >= hurdleUsd);

  const plainEnglishRationale = passesEvGate
    ? `Worth +$${Math.round(netEvUsd)} net EV (after $${Math.round(frictionUsd)} friction; >= $${Math.round(hurdleUsd)} hurdle)`
    : `SKIPPED: +$${Math.round(netEvUsd)} net EV < $${Math.round(hurdleUsd)} hurdle — not worth a 30-day lockout`;

  return {
    mode: tlhMode,
    lossDollars: -absLoss,
    grossBenefitUsd,
    frictionUsd,
    netEvUsd,
    hurdleUsd,
    passesEvGate,
    plainEnglishRationale
  };
}

/**
 * Records an immutable Outside-Account 30-Day Acquisition Attestation before placing TLH harvests (ENH-B8).
 */
function recordOutsideAccountWashAttestation(params) {
  const p = params || {};
  const now = p.now ? new Date(p.now) : new Date();
  const propKey = CONFIG.INGESTION.SCRIPT_PROPS.OUTSIDE_WASH_ATTESTATION_JSON;
  const ticker = String(p.ticker || 'HOUSEHOLD').trim().toUpperCase();
  const rec = {
    attestedAtIso: now.toISOString(),
    attestedDate: now.toISOString().slice(0, 10),
    ticker,
    noOutsideBuysConfirmed: p.noOutsideBuysConfirmed !== false,
    signedBy: String(p.signedBy || 'Partners A & B').trim(),
    notes: String(p.notes || 'Confirmed zero buys/DRIP of replacement/identical ETFs in untracked spouse/401k accounts').trim()
  };

  if (p.propsStore && typeof p.propsStore === 'object') {
    p.propsStore[propKey] = JSON.stringify(rec);
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    PropertiesService.getScriptProperties().setProperty(propKey, JSON.stringify(rec));
  }

  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const govSheet = p.govSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  if (govSheet && typeof _getNextDecisionLogRow === 'function') {
    const nr = _getNextDecisionLogRow(govSheet);
    govSheet.getRange(nr, 1, 1, 7).setValues([[
      `LOG_WASH_ATT_${nr}`,
      rec.attestedDate,
      'OUTSIDE_WASH_ATTESTATION',
      `Confirmed 0 untracked 30d acquisitions (${rec.ticker}): ${rec.notes}`,
      '',
      '',
      rec.signedBy
    ]]);
  }
  return rec;
}

/**
 * Checks whether an outside-account wash attestation is fresh (within maxAgeDays, default 7 days) (ENH-B8).
 */
function getOutsideAccountWashAttestationStatus(params) {
  const p = params || {};
  const now = p.now ? new Date(p.now) : new Date();
  const maxAgeDays = Math.max(1, parseInt(p.maxAgeDays, 10) || 7);
  const propKey = CONFIG.INGESTION.SCRIPT_PROPS.OUTSIDE_WASH_ATTESTATION_JSON;
  let rec = null;

  try {
    const raw = (p.propsStore && p.propsStore[propKey])
      || (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined' ? PropertiesService.getScriptProperties().getProperty(propKey) : '');
    if (raw) rec = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch (e) { rec = null; }

  if (!rec || !rec.attestedAtIso || !rec.noOutsideBuysConfirmed) {
    return { fresh: false, daysAgo: null, attestation: rec, message: 'REQUIRED: Run Menu "Confirm Outside-Account 30d Wash Attestation" before harvesting.' };
  }
  const dt = new Date(rec.attestedAtIso);
  const daysAgo = Math.max(0, Math.floor((now.getTime() - dt.getTime()) / 86400000));
  return {
    fresh: daysAgo <= maxAgeDays,
    daysAgo,
    attestation: rec,
    message: daysAgo <= maxAgeDays
      ? `VERIFIED (${daysAgo}d ago by ${rec.signedBy})`
      : `EXPIRED (${daysAgo}d > ${maxAgeDays}d limit — re-attest via Menu)`
  };
}

/**
 * Computes Annual TLH & Realized Tax-Alpha Ledger: net ST/LT realized losses, $3,000 § 1211(b) ordinary offset,
 * § 1212(b) capital-loss carryforward to next tax year, and estimated tax dollars saved (ENH-C2).
 */
function computeAnnualTlhAndTaxAlphaLedger(params) {
  const p = params || {};
  const taxYear = parseInt(p.taxYear, 10) || new Date().getFullYear();
  const yearPrefix = `${taxYear}-`;
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const priorCarryforwardLoss = Math.max(0, parseFloat(p.priorCarryforwardLoss) || 0);
  const rates = typeof resolveHouseholdTaxRates === 'function'
    ? resolveHouseholdTaxRates(p.householdCfg, p.taxPack)
    : { combinedOrdDivRate: 0.32, combinedLtcgRate: 0.188 };
  const filingStatus = String((p.householdCfg && p.householdCfg.filingStatus) || 'mfj').toLowerCase();
  const maxOrdOffset = filingStatus === 'mfs' ? 1500 : 3000;

  let stGains = 0, stLosses = 0, ltGains = 0, ltLosses = 0, washDisallowed = 0;

  for (const t of txns) {
    const dt = (t.tradeDate instanceof Date) ? t.tradeDate.toISOString().slice(0, 10) : String(t.tradeDate || '').slice(0, 10);
    if (!dt.startsWith(yearPrefix)) continue;
    if (normalizeTaxBucket(t.taxBucket || 'Taxable') !== 'Taxable') continue;
    const tp = String(t.type || t.txnType || '').toUpperCase();
    if (tp !== 'SELL_LOSS' && tp !== 'SELL_GAIN') continue;

    const gl = parseFloat(t.realizedGL !== undefined ? t.realizedGL : t.realizedGainLoss);
    if (isNaN(gl)) continue;
    const isLt = t.isLongTerm === true || String(t.term || '').toUpperCase() === 'LONG';
    if (gl >= 0) {
      if (isLt) ltGains = fromCents(toCents(ltGains) + toCents(gl));
      else stGains = fromCents(toCents(stGains) + toCents(gl));
    } else {
      if (isLt) ltLosses = fromCents(toCents(ltLosses) + toCents(Math.abs(gl)));
      else stLosses = fromCents(toCents(stLosses) + toCents(Math.abs(gl)));
    }
    if (t.washSaleDisallowed) {
      washDisallowed = fromCents(toCents(washDisallowed) + toCents(Math.abs(parseFloat(t.washSaleDisallowed) || 0)));
    }
  }

  const netRealizedGL = fromCents(toCents(stGains - stLosses + ltGains - ltLosses));
  const netAfterCarryforward = fromCents(toCents(netRealizedGL - priorCarryforwardLoss));
  const netCapitalLoss = Math.max(0, -netAfterCarryforward);
  const ordinaryOffsetUsed = fromCents(Math.min(toCents(maxOrdOffset), toCents(netCapitalLoss)));
  const carryforwardToNextYear = fromCents(Math.max(0, toCents(netCapitalLoss) - toCents(ordinaryOffsetUsed)));

  const totalLossesHarvested = fromCents(toCents(stLosses) + toCents(ltLosses));
  // AUD-04 / IRC § 1222(5)-(10): Same-bucket netting first, then cross-bucket (ST loss offsets LT gain; LT loss offsets ST gain), then prior carryforward
  const sameStOffset = Math.min(stGains, stLosses);
  const sameLtOffset = Math.min(ltGains, ltLosses);
  const remStGain = Math.max(0, fromCents(toCents(stGains - sameStOffset)));
  const remStLoss = Math.max(0, fromCents(toCents(stLosses - sameStOffset)));
  const remLtGain = Math.max(0, fromCents(toCents(ltGains - sameLtOffset)));
  const remLtLoss = Math.max(0, fromCents(toCents(ltLosses - sameLtOffset)));
  const crossStLossOffsetsLtGain = Math.min(remStLoss, remLtGain);
  const crossLtLossOffsetsStGain = Math.min(remLtLoss, remStGain);

  let remCf = priorCarryforwardLoss;
  const unOffsetStGain = Math.max(0, fromCents(toCents(remStGain - crossLtLossOffsetsStGain)));
  const cfOffsetsStGain = Math.min(remCf, unOffsetStGain);
  remCf = Math.max(0, fromCents(toCents(remCf - cfOffsetsStGain)));
  const unOffsetLtGain = Math.max(0, fromCents(toCents(remLtGain - crossStLossOffsetsLtGain)));
  const cfOffsetsLtGain = Math.min(remCf, unOffsetLtGain);

  const ordRate = rates.combinedOrdDivRate || 0.278;
  const ltcgRate = rates.combinedLtcgRate || 0.188;
  const estimatedTaxDollarsSaved = fromCents(toCents(
    (ordinaryOffsetUsed + sameStOffset + crossLtLossOffsetsStGain + cfOffsetsStGain) * ordRate +
    (sameLtOffset + crossStLossOffsetsLtGain + cfOffsetsLtGain) * ltcgRate
  ));

  return {
    taxYear,
    stGains,
    stLosses,
    ltGains,
    ltLosses,
    totalLossesHarvested,
    priorCarryforwardLoss,
    netRealizedGL,
    ordinaryOffsetUsed,
    maxOrdinaryOffsetCap: maxOrdOffset,
    carryforwardToNextYear,
    crossStLossOffsetsLtGain,
    crossLtLossOffsetsStGain,
    washDisallowed,
    estimatedTaxDollarsSaved,
    summary: `TY${taxYear} TLH Ledger: $${totalLossesHarvested.toFixed(0)} losses | $${ordinaryOffsetUsed.toFixed(0)} ord offset | $${carryforwardToNextYear.toFixed(0)} c/f | Est Tax Saved $${estimatedTaxDollarsSaved.toFixed(0)}`
  };
}
