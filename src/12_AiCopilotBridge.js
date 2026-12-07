/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 12: Prescriptive Start-Here Conductor & 3-Tier Zero-PII AI Copilot Bridge
 *
 * - evaluateOperatorNextSteps(): Single canonical 4-state "Start Here" decision tree
 *   that eliminates conflicts between Action Cockpit and Tab 09_Staged_Deployment_Plan.
 * - buildAiCopilotPromptPack(): Generates Zero-PII structured prompt + JSON context packs
 *   for Claude, Gemini, and ChatGPT in CLIFF_PRESERVING or HOMOMORPHIC_SCALED privacy modes.
 * - exportAiProjectKnowledgeBundle(): Exports 2-file Project/Gem Knowledge Kit
 *   (System Guardrails MD + Sanitized Portfolio State JSON) with hard leak blocking.
 */

function _resolveNextStepDateIso(asOfDate) {
  if (asOfDate && /^\d{4}-\d{2}-\d{2}/.test(String(asOfDate).trim())) {
    return String(asOfDate).trim().slice(0, 10);
  }
  if (typeof _getEtDateIso === 'function') {
    try { return _getEtDateIso(); } catch (e) { }
  }
  return new Date().toISOString().slice(0, 10);
}

/**
 * ENH-H6-01: Single Canonical 4-State Prescriptive Operator Conductor
 * Resolves exact priority across Health/Recon blockers, Tab 09 Staged Waves,
 * Monthly/Dividend cash clocks, and Quarterly/Year-End Review windows.
 */
/** R320-06: Single source of truth for the External Paid Chat copy button label (UI + guidance text + CI lint). */
function getAiCopyPromptButtonLabel() {
  return '📋 Copy Full Prompt + Portfolio Context';
}

/** R320-06: Human label for the active AI context privacy mode, as shown in the `⚡ Today` dropdown. */
function describeAiPrivacyModeForGuidance(mode) {
  return String(mode || '').toUpperCase() === 'CLIFF_PRESERVING'
    ? 'Cliff-Preserving Zero-PII (ACCT-*) mode'
    : 'Full Household mode (real names — switch the dropdown to Cliff-Preserving Zero-PII to mask accounts)';
}

function evaluateOperatorNextSteps(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const asOfDate = _resolveNextStepDateIso(p.asOfDate);
  const policyParams = p.policyParams || (typeof loadPolicyParams === 'function' ? loadPolicyParams(ss) : {});
  const isPhase4Active = p.isPhase4Active !== undefined
    ? Boolean(p.isPhase4Active)
    : Boolean(typeof getPolicyParam === 'function' ? getPolicyParam(policyParams, 'PHASE4_ACTIVE', false) : false);
  const safeMode = Boolean(typeof getPolicyParam === 'function' ? getPolicyParam(policyParams, 'SAFE_MODE', false) : false);
  let activeAiPrivacyMode = String(p.privacyMode || '').trim().toUpperCase();
  if (!activeAiPrivacyMode && typeof resolveAiCopilotSettings === 'function') {
    try {
      activeAiPrivacyMode = String(resolveAiCopilotSettings(p.propsStore ? { propsStore: p.propsStore } : undefined).privacyMode || '');
    } catch (e) { activeAiPrivacyMode = ''; }
  }
  activeAiPrivacyMode = activeAiPrivacyMode === 'CLIFF_PRESERVING' ? 'CLIFF_PRESERVING' : 'FULL_HOUSEHOLD';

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

  const health = p.health || (typeof evaluateSystemHealthStatus === 'function'
    ? evaluateSystemHealthStatus({ ss, props: p.props, accountsData: p.accountsData, installedTriggerHandlers: p.installedTriggerHandlers })
    : { status: 'OK', bannerBadge: 'GREEN', checks: [] });

  const wrongLot = p.wrongLot || (typeof detectPreSettlementWrongLotExecution === 'function'
    ? detectPreSettlementWrongLotExecution({ ss, txns, propsStore: p.props })
    : { hasWrongLotAlert: false, alerts: [] });

  const recon = p.recon || (p.skipAutoRecon ? { reconBlockActive: false, shareDiscrepancies: [], cashDiscrepancies: [], affectedPositions: [] }
    : (typeof runIndependentReconciliation === 'function' && (ss || holdings.some(h => h.reconciliationStatus === 'SHARE_MISMATCH_ALERT'))
      ? runIndependentReconciliation({ ss, holdings, accounts, persistProps: false, logAlways: false })
      : { reconBlockActive: false, shareDiscrepancies: [], cashDiscrepancies: [], affectedPositions: [] }));

  const specIdAudit = p.specIdAudit || (p.skipSpecIdCheck
    ? { isBlocked: false }
    : (typeof getSpecIdAuditStatus === 'function' && (ss || p.props || p.accountsData)
      ? getSpecIdAuditStatus(p.props || null, asOfDate, p.accountsData)
      : { isBlocked: false }));

  // =========================================================================
  // STATE 1: RESOLVE BLOCKER FIRST (Blocks execution cards until green)
  // =========================================================================
  const todayLbl = typeof getMenuLabel === 'function' ? getMenuLabel('COCKPIT', '⚡ Today') : '⚡ Today';
  const blockers = [];
  if (wrongLot && wrongLot.hasWrongLotAlert) {
    blockers.push({
      code: 'T1_WRONG_LOT_ALERT',
      severity: 'CRITICAL',
      title: 'T+1 Wrong-Lot Sale Detected (Pre-Settlement Urgency)',
      fixWhere: 'Custodian Portal + ⚙️ Settings & help -> System health, reconciliation & backup',
      steps: [
        'Call or log into your brokerage BEFORE T+1 settlement (Treas. Reg. § 1.1012-1(c)(1)) to reassign the sold share lot to the intended SpecID acquisition date.',
        `Re-drop the updated Custodian Lot CSV via the ${todayLbl} Paste-CSV drawer to verify 0 mismatches.`
      ]
    });
  }

  const phase0Locked = accounts.filter(a => a && (a.phase0Cleared === false || (a.phase0Cleared === undefined && (a.specIdActive === false || a.dripDisabled === false || a.autoEtfBuysDisabled === false))));
  if (phase0Locked.length > 0) {
    blockers.push({
      code: 'PHASE_0_GATE_LOCKED',
      severity: 'CRITICAL',
      title: `Phase 0 Gate Locked on ${phase0Locked.map(a => a.accountId).join(', ')}`,
      fixWhere: '02_Accounts_Master (Cols H:L) + Brokerage Settings',
      steps: [
        `Verify SpecID disposal, DRIP = OFF, and Auto-ETF Buys = OFF at the brokerage for ${phase0Locked.map(a => a.accountId).join(', ')}.`,
        'Check TRUE across Columns H:L on tab 02_Accounts_Master so Column N reads CLEARED.'
      ]
    });
  }

  const flaggedShareLots = holdings.filter(h => h && h.reconciliationStatus === 'SHARE_MISMATCH_ALERT');
  if ((recon && recon.reconBlockActive) || flaggedShareLots.length > 0) {
    const posList = (recon && recon.affectedPositions && recon.affectedPositions.length > 0)
      ? recon.affectedPositions
      : Array.from(new Set(flaggedShareLots.map(h => `${h.accountId} ${h.ticker}`)));
    blockers.push({
      code: 'SHARE_OR_CASH_MISMATCH',
      severity: 'CRITICAL',
      title: `Reconciliation Mismatch on ${posList.join(', ')}`,
      fixWhere: `${todayLbl} -> Quick Fix: Paste Custodian Lot CSV`,
      steps: [
        `Download fresh Lot Details CSV from your brokerage for ${posList.join(', ')} (Fidelity: Positions -> click ticker -> Purchase History -> Download | Schwab: Positions -> Lot Details -> Export).`,
        `Paste the full exported CSV directly into ${todayLbl} -> "Quick Fix: Paste Custodian Lot CSV" (or use All tools -> Sync, CSVs & Backups -> Import dropped brokerage lot CSVs), then click Preview Diff -> Apply CSV.`,
        'Verify the Dashboard banner flips green (0 mismatches).'
      ]
    });
  }

  const unreconciledTaxableAll = txns.filter(t =>
    t && t.type === 'SELL_UNRECONCILED' &&
    (typeof isTaxableSaleRow === 'function' ? isTaxableSaleRow(t, accounts) : true)
  );
  const unreconciledTaxable30d = unreconciledTaxableAll.filter(t => {
    const d = (t.daysSinceTrade !== undefined && t.daysSinceTrade !== null && t.daysSinceTrade !== '') ? Math.abs(parseFloat(t.daysSinceTrade)) : 0;
    return isNaN(d) || d <= 30;
  });
  const eqClassFn = typeof getIndexEquivalenceClass === 'function' ? getIndexEquivalenceClass : (sym => sym);
  const activeBuyEquivClasses = new Set(
    ['VTI', 'ITOT', 'SCHB', 'SPTM', 'VXUS', 'IXUS', 'SPDW', 'SPEM', 'AVLV', 'DFLV', 'AVUV', 'DFSV', 'AVDV', 'DISV', 'SCHR', 'SCHP', 'BND', 'SGOV']
      .map(sym => eqClassFn(sym))
  );
  const blockingTaxableSales30d = unreconciledTaxable30d.filter(s => {
    const sym = String(s.ticker || '').toUpperCase();
    return sym && activeBuyEquivClasses.has(eqClassFn(sym));
  });
  if (blockingTaxableSales30d.length > 0) {
    const uniqSaleTickers = Array.from(new Set(blockingTaxableSales30d.map(s => s.ticker).filter(Boolean)));
    blockers.push({
      code: 'SELL_UNRECONCILED',
      severity: 'HIGH',
      title: `${blockingTaxableSales30d.length} Recent Taxable Sale(s) — Confirm Gain vs. Loss (${uniqSaleTickers.join(', ')})`,
      fixWhere: `${todayLbl} -> Quick Fix: Confirm Recent Taxable Sales (below)`,
      steps: [
        'Why SimpleFIN asks: SimpleFIN syncs cash proceeds from sales, not tax cost basis (IRA, Roth, 401k & HSA sales are tax-exempt and auto-cleared).',
        'In "Quick Fix: Confirm Recent Taxable Sales" below, click [Gain / Break-Even] or [Loss (30d Shield)] in 1 click so Portfolio OS knows whether to hold a 30-day IRS wash-sale shield.'
      ]
    });
  }

  if (specIdAudit && specIdAudit.isBlocked) {
    const specLbl = typeof getMenuLabel === 'function' ? getMenuLabel('CONFIRM_SPECID', 'Confirm brokerage SpecID settings') : 'Confirm brokerage SpecID settings';
    blockers.push({
      code: 'SPECID_90D_OVERDUE',
      severity: 'HIGH',
      title: `90-Day Custodian SpecID Audit Due (${specIdAudit.reason || 'Expired'})`,
      fixWhere: `Portfolio OS -> ⚙️ Settings & help -> [${specLbl}]`,
      steps: [
        'Quickly confirm Tax-Sensitive (Fidelity) and Specified Lots (Schwab) remain active in brokerage settings.',
        `Click [${specLbl}] -> Yes to renew the 90-day governance timer.`
      ]
    });
  }

  // OSS-05 & R39-02: Calendar-anchored active-year tax pack blocker & TAX_YEAR_SETTING_STALE amber warning
  const hhCfg = p.householdConfig || (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG);
  const hasSolo401k = Boolean(
    (p.householdConfig ? String(p.householdConfig.employmentRegime || '').toUpperCase() === 'SELF_EMPLOYED' : String(hhCfg && hhCfg.employmentRegime || '').toUpperCase() === 'SELF_EMPLOYED') ||
    accounts.some(a => a && /SOLO|401K/i.test(String(a.accountId || '') + ' ' + String(a.accountName || '') + ' ' + String(a.taxBucket || '')))
  );
  const activeYrInfo = (typeof resolveActiveTaxYear === 'function')
    ? resolveActiveTaxYear({ planningTaxYear: p.planningTaxYear, taxYear: p.taxYear, asOfDate, householdConfig: hhCfg })
    : { activeTaxYear: String(p.planningTaxYear || p.taxYear || String(asOfDate || '2026').slice(0, 4)), taxYearSettingStale: false, warningMessage: '' };
  const activeTaxYear = activeYrInfo.activeTaxYear;
  const taxPackStatus = (typeof resolveStatutoryTaxPack === 'function')
    ? resolveStatutoryTaxPack(activeTaxYear, { policyParams, ss })
    : { paused: false, status: 'OK', carryForward: false, bannerWarning: '' };
  const warnings = [];
  if (activeYrInfo.taxYearSettingStale) {
    warnings.push({ code: 'TAX_YEAR_SETTING_STALE', severity: 'AMBER', message: activeYrInfo.warningMessage });
  }
  if (taxPackStatus && taxPackStatus.carryForward) {
    warnings.push({ code: 'TAX_PACK_CARRY_FORWARD_ACTIVE', severity: 'AMBER', message: taxPackStatus.bannerWarning });
  }
  if (unreconciledTaxableAll.length > blockingTaxableSales30d.length) {
    const skippedCnt = unreconciledTaxableAll.length - blockingTaxableSales30d.length;
    warnings.push({
      code: 'INFO_NON_BLOCKING_UNRECONCILED_SALES',
      severity: 'INFO',
      message: `${skippedCnt} older (>30d) or non-active-ring Taxable sale(s) already carry an automatic 30d wash-sale shield; confirm Gain vs. Loss anytime in ${todayLbl} or via year-end 1099-B.`
    });
  }
  if (taxPackStatus && taxPackStatus.paused) {
    blockers.push({
      code: 'TAX_PACK_MISSING_FOR_YEAR',
      severity: 'HIGH',
      title: `Statutory Tax Pack Missing for ${activeTaxYear} (Tax/Cliff Planners Paused)`,
      fixWhere: `taxpacks/${activeTaxYear}.json or 01_Policy_Config -> TAX_PACK_CARRY_FORWARD`,
      steps: [
        `Load statutory rev. proc. / IRC pack for ${activeTaxYear} into CONFIG.STATUTORY_TAX_PACKS / taxpacks/${activeTaxYear}.json.`,
        'Temporary override only: set TAX_PACK_CARRY_FORWARD = TRUE on 01_Policy_Config to run with inflation-indexed 2026 thresholds.'
      ]
    });
  }

  if (blockers.length > 0) {
    const primary = blockers[0];
    return {
      state: 'RESOLVE_BLOCKER_FIRST',
      severity: 'CRITICAL',
      activeTaxYear,
      taxPackStatus: taxPackStatus.status,
      warnings,
      headline: `🔴 STEP 1 FIRST: ${primary.title}`,
      whereToGoFirst: primary.fixWhere,
      estimatedMinutes: 3,
      suppressExecutionCards: primary.code !== 'SELL_UNRECONCILED',
      blockers,
      actionableItems: [],
      nextMilestone: null,
      nextFutureWave: null,
      steps: primary.steps,
      summary: `STATE=RESOLVE_BLOCKER_FIRST (${blockers.length} blocker(s): ${primary.code}) -> Go to: ${primary.fixWhere}`
    };
  }

  // =========================================================================
  // STATE 2: ACTION DUE TODAY (Staged Wave T-1/T+0 OR Non-Wave Cash/Div)
  // =========================================================================
  const queue = p.queue || (typeof buildUnifiedInflowQueue === 'function'
    ? buildUnifiedInflowQueue({
      ss,
      accounts,
      holdings,
      txns,
      prices: p.prices,
      quotes: p.quotes,
      policyParams,
      isPhase4Active,
      stagedWavePlan: p.stagedWavePlan,
      asOfDate,
      persistState: false
    })
    : { queueItems: [], totalDeployableUsd: 0, nextFutureWave: null });

  const allItems = Array.isArray(queue.queueItems) ? queue.queueItems : [];
  const actionableItems = allItems.filter(q => q && (q.priority === 'P1' || q.priority === 'P2'));
  const upcomingWaveItems = allItems.filter(q => q && q.actionMode === 'SCHEDULED_UPCOMING');
  const nextFutureWave = queue.nextFutureWave || upcomingWaveItems[0] || null;

  if (actionableItems.length > 0) {
    const dueWaveItem = actionableItems.find(q => q.sourceType === 'STAGED_WAVE');
    if (dueWaveItem) {
      if (dueWaveItem.actionMode === 'OVERDUE_VERIFY_FILLS') {
        const remUsd = Math.round(dueWaveItem.deployableCash || 0).toLocaleString();
        return {
          state: 'ACTION_DUE_TODAY',
          severity: 'CRITICAL',
          activeTaxYear,
          taxPackStatus: taxPackStatus.status,
          warnings,
          headline: `🟠 ${dueWaveItem.waveTitle || dueWaveItem.targetTicker} PAST DUE (${dueWaveItem.tradeDate || 'Scheduled Date'}) — verify fills on Tab 09 Fill Recap before placing anything ($${remUsd} remaining)`,
          whereToGoFirst: '09_Staged_Deployment_Plan -> Fill Recap (or Sync brokerage balances now / Import dropped CSVs)',
          estimatedMinutes: 5,
          suppressExecutionCards: false,
          blockers: [],
          actionableItems,
          nextMilestone: nextFutureWave || dueWaveItem,
          nextFutureWave,
          steps: [
            'Check Tab 09_Staged_Deployment_Plan Fill Recap and Tab 03_Holdings_&_Lots BEFORE placing any duplicate orders.',
            `If trades were already placed at your brokerage, run "Sync brokerage balances now" or paste your Custodian Lot CSV in ${todayLbl} so Tab 03 reflects settled fills and auto-completes the wave.`,
            `Only if remaining cash ($${remUsd}) is confirmed uninvested, regenerate fresh Staged Wave Tickets between 10:00–11:30 AM ET.`
          ],
          summary: `STATE=ACTION_DUE_TODAY (OVERDUE_VERIFY_FILLS) -> Verify Tab 09 Fill Recap ($${remUsd} remaining)`
        };
      }
      const waveLbl = typeof getMenuLabel === 'function' ? getMenuLabel('GET_WAVE_ORDERS', "Get today's wave orders") : "Get today's wave orders";
      const isT1 = dueWaveItem.actionMode === 'WAVE_T1_PREP_TODAY';
      return {
        state: 'ACTION_DUE_TODAY',
        severity: 'ACTION',
        activeTaxYear,
        taxPackStatus: taxPackStatus.status,
        warnings,
        headline: isT1
          ? `🟡 T-1 PREP DUE TODAY (<4:00 PM ET): ${dueWaveItem.targetTicker}`
          : `🟢 TRADE DAY ACTION DUE: ${dueWaveItem.targetTicker} ($${Math.round(dueWaveItem.deployableCash || 0).toLocaleString()})`,
        whereToGoFirst: `09_Staged_Deployment_Plan (or [${waveLbl}])`,
        estimatedMinutes: 5,
        suppressExecutionCards: false,
        blockers: [],
        actionableItems,
        nextMilestone: dueWaveItem,
        nextFutureWave,
        steps: isT1
          ? [
            `Click Portfolio OS -> [${waveLbl}] (leave blank -> OK).`,
            'Execute yellow Prep (T-1) mutual fund liquidation / cash transfer BEFORE 4:00 PM ET today so funds settle overnight.',
            'Do NOT buy ETFs until tomorrow morning between 10:00–11:30 AM ET.'
          ]
          : [
            'Wait until 10:00–11:30 AM ET (US + European underlying market overlap; avoid 09:30–09:45 AM ET).',
            `Click Portfolio OS -> [${waveLbl}] (leave blank -> OK) for live Limit collars.`,
            'Execute Place Now cards on Tab 09, confirm DRIP = No, and leave T+1 auto-completion to 6am SimpleFIN sync.'
          ],
        summary: `STATE=ACTION_DUE_TODAY (${dueWaveItem.actionMode}) -> Go to Tab 09_Staged_Deployment_Plan`
      };
    }

    const topItem = actionableItems[0];
    const hasBasketNote = Boolean(accounts.find(a => a && a.accountId === topItem.accountId && a.fractionalSupported));
    const waveLabel = nextFutureWave
      ? `${nextFutureWave.waveTitle || nextFutureWave.targetTicker || 'your next Staged Wave'}${nextFutureWave.tradeDate ? ` (${nextFutureWave.tradeDate})` : ''}`
      : '';
    const whyStep = isPhase4Active && waveLabel
      ? `Why this shows today: ${topItem.provenanceNote || ('Non-wave cash detected in ' + topItem.accountId)}. If this cash is actually part of ${waveLabel}, click [Park for Next Wave] on Card #1 below instead of buying today.`
      : `Why this shows today: ${topItem.provenanceNote || ('Settled cash detected in ' + topItem.accountId)}.`;
    return {
      state: 'ACTION_DUE_TODAY',
      severity: 'ACTION',
      activeTaxYear,
      taxPackStatus: taxPackStatus.status,
      warnings,
      headline: `🟢 DEPLOY SETTLED CASH TODAY: ${topItem.accountId} ($${Math.round(topItem.deployableCash || 0).toLocaleString()})`,
      whereToGoFirst: `${todayLbl} -> Section 1 Queue Card #1 (or click "${getAiCopyPromptButtonLabel()}" right below if unsure — currently ${describeAiPrivacyModeForGuidance(activeAiPrivacyMode)})`,
      estimatedMinutes: 4,
      suppressExecutionCards: false,
      blockers: [],
      actionableItems,
      nextMilestone: nextFutureWave,
      nextFutureWave,
      steps: [
        whyStep,
        `If deploying today: in Section 1 Queue below, click [Beginner Order Guide] or [Show Order (Ticket / Basket %)] on ${topItem.accountId} ($${Math.round(topItem.deployableCash || 0).toLocaleString()}) and place ${hasBasketNote ? 'Limit orders (or One-Time Basket % split if zero partner diversion is active)' : 'whole-share Marketable Limit orders'} between 10:00–11:30 AM ET.`,
        'After placing at your brokerage, click [I Placed This ✓ (48h)] on Card #1 so repeat prompts pause until SimpleFIN settles.'
      ],
      summary: `STATE=ACTION_DUE_TODAY (${actionableItems.length} cash card(s): ${topItem.accountId}) -> Use Today Inline Ticket`
    };
  }

  // =========================================================================
  // STATE 3: REVIEW WINDOW OPEN (Dec Tax Checklist OR Rebalance Drift Breach)
  // =========================================================================
  let driftReviewReason = '';
  if (!safeMode && p.checkQuarterlyDrift !== false && holdings.length > 0 && typeof evaluateQuarterlyRebalance === 'function') {
    const rebal = evaluateQuarterlyRebalance(holdings, { isPhase4Active, policyParams, accounts, txns, prices: p.prices, ss });
    if (rebal && (rebal.assetClassBreach || (Array.isArray(rebal.slotBreaches) && rebal.slotBreaches.length > 0))) {
      driftReviewReason = rebal.assetClassBreach
        ? 'Household 70/30 asset-class band (±5%) breached'
        : `${rebal.slotBreaches.length} slot relative band(s) (±20%) breached`;
    }
  }
  const isDecemberWindow = asOfDate.slice(5, 7) === '12' && p.skipDecemberWindow !== true;
  if (driftReviewReason || isDecemberWindow) {
    const useDrift = Boolean(driftReviewReason);
    const rebalLbl = typeof getMenuLabel === 'function' ? getMenuLabel('CHECK_REBALANCE', 'Check portfolio balance & tax-free swaps') : 'Check portfolio balance & tax-free swaps';
    const decLbl = hasSolo401k
      ? (typeof getMenuLabel === 'function' ? getMenuLabel('YEAR_END_CHECKLIST', 'Year-end tax & Solo 401(k) checklist') : 'Year-end tax & Solo 401(k) checklist')
      : 'Year-end tax & retirement checklist';
    return {
      state: 'REVIEW_WINDOW_OPEN',
      severity: 'INFO',
      activeTaxYear,
      taxPackStatus: taxPackStatus.status,
      warnings,
      headline: useDrift
        ? `🔵 REBALANCE WINDOW: ${driftReviewReason}`
        : (hasSolo401k
          ? '🔵 DECEMBER TAX WINDOW: Annual Solo 401(k) / Backdoor Roth / 0% LTCG / ACA Check Due Dec 31'
          : '🔵 DECEMBER TAX WINDOW: Annual Backdoor Roth / 0% LTCG / ACA Check Due Dec 31'),
      whereToGoFirst: useDrift
        ? `Portfolio OS -> All tools (advanced) -> [${rebalLbl}]`
        : `Portfolio OS -> 📅 Calendar & deadlines -> [${decLbl}]`,
      estimatedMinutes: 10,
      suppressExecutionCards: false,
      blockers: [],
      actionableItems: [],
      nextMilestone: nextFutureWave,
      nextFutureWave,
      steps: useDrift
        ? [
          `Click [${rebalLbl}] and review Tab 05 Section 6 Zero-Tax Qualified Trades.`,
          'Execute tax-free IRA/401(k)/HSA rebalancing trades between 10:00–11:30 AM ET without selling Taxable shares.'
        ]
        : [
          hasSolo401k
            ? `Click [${decLbl}] to review Solo 401(k) § 199A election, Backdoor Roth pro-rata & Q4 safe-harbor before Dec 31.`
            : `Click [${decLbl}] to review Backdoor Roth pro-rata & Q4 safe-harbor before Dec 31.`,
          nextFutureWave ? `Upcoming Wave: ${nextFutureWave.statusNote || (nextFutureWave.targetTicker + ' ' + nextFutureWave.tradeDate)}` : 'No cash trades due today.'
        ],
      summary: `STATE=REVIEW_WINDOW_OPEN (${useDrift ? 'DRIFT' : 'DEC_TAX'}) -> ${useDrift ? rebalLbl : decLbl}`
    };
  }

  // =========================================================================
  // STATE 4: ALL CLEAR — NOTHING TO DO TODAY (CLOSE THE SHEET)
  // =========================================================================
  const nextWave = nextFutureWave;
  const nextMilestoneText = nextWave
    ? `${nextWave.targetTicker}: T-1 Prep ${nextWave.prepDate || nextWave.tradeDate} -> Trade ${nextWave.tradeDate}${nextWave.daysAway !== null ? ` (${nextWave.daysAway}d away)` : ''}`
    : 'Next scheduled event: 1st-of-month Zero-PII Family Office Statement & daily 06:00 ET SimpleFIN sync';

  return {
    state: 'ALL_CLEAR_IDLE',
    severity: 'OK',
    activeTaxYear,
    taxPackStatus: taxPackStatus.status,
    warnings,
    headline: '✅ ALL CLEAR — NOTHING TO DO TODAY (Close the Sheet!)',
    whereToGoFirst: 'None — All Clocks & Guardrails Green',
    estimatedMinutes: 0,
    suppressExecutionCards: false,
    blockers: [],
    actionableItems: [],
    nextMilestone: nextWave,
    nextFutureWave,
    steps: [
      `No trades or fixes are due today (${asOfDate}). Background SimpleFIN (06:00 ET) & CSV Watchdog (15m) remain active.`,
      nextMilestoneText
    ],
    summary: `STATE=ALL_CLEAR_IDLE | ${nextMilestoneText}`
  };
}

function _transformPayloadStringsDeep(value, transformFn, seen) {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return !isNaN(value.getTime()) ? transformFn(value.toISOString().slice(0, 10)) : '';
  if (typeof value === 'string') return transformFn(value);
  if (typeof value !== 'object') return value;
  const activeSeen = seen || new Set();
  if (activeSeen.has(value)) return '[Circular]';
  const nextSeen = new Set(activeSeen);
  nextSeen.add(value);
  if (Array.isArray(value)) return value.map(item => _transformPayloadStringsDeep(item, transformFn, nextSeen));
  const out = {};
  for (const key of Object.keys(value)) {
    out[key] = _transformPayloadStringsDeep(value[key], transformFn, nextSeen);
  }
  return out;
}

function _flattenMenuSpecLabels(options) {
  if (typeof getPortfolioOsMenuSpec !== 'function') return [];
  const spec = getPortfolioOsMenuSpec(options || {});
  const out = [];
  for (const act of (spec.topLevelActions || [])) {
    if (act && act.label) out.push(`Portfolio OS → ${act.label}`);
  }
  for (const sub of (spec.topLevelSubmenus || [])) {
    for (const it of ((sub && sub.items) || [])) {
      if (it && it.label) out.push(`Portfolio OS → ${sub.label} → ${it.label}`);
    }
  }
  for (const grp of (spec.advancedGroups || [])) {
    for (const it of ((grp && grp.items) || [])) {
      if (it && it.label) out.push(`Portfolio OS → ${spec.advancedMenuLabel} → ${grp.title} → ${it.label}`);
    }
  }
  return out;
}

/**
 * LLM-04 & LLM-07 (v3.16.0): Canonical HouseholdSnapshot v1 builder shared by Copy-Paste,
 * Project/Gem Knowledge Pack, and Local MCP (--snapshot / --live-url).
 * Defaults to FULL_HOUSEHOLD (real account names/IDs/lots with hard secrets stripped) for private
 * paid chat & local MCP, while supporting 1-click switch to CLIFF_PRESERVING (pseudonymous ACCT-* / 1.0x).
 */
function buildHouseholdSnapshotWithLocalMap(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const reqPriv = String(p.privacyMode || 'FULL_HOUSEHOLD').trim().toUpperCase();
  const privacyMode = (reqPriv === 'CLIFF_PRESERVING' || reqPriv === 'RATIO_PRESERVING' || reqPriv === 'HOMOMORPHIC_SCALED' || reqPriv === 'ZERO_PII' || reqPriv === 'ZERO-PII')
    ? 'CLIFF_PRESERVING'
    : 'FULL_HOUSEHOLD';
  const isFullHousehold = privacyMode === 'FULL_HOUSEHOLD';
  const asOfDate = _resolveNextStepDateIso(p.asOfDate);

  const toIsoDate = (d) => {
    if (d instanceof Date && !isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    return d === undefined || d === null ? '' : String(d).slice(0, 10);
  };
  let accounts = Array.isArray(p.accounts) ? p.accounts : [];
  let holdings = Array.isArray(p.holdings) ? p.holdings.map(h => (h && h.acquisitionDate instanceof Date) ? Object.assign({}, h, { acquisitionDate: toIsoDate(h.acquisitionDate) }) : h) : [];
  let txns = Array.isArray(p.txns) ? p.txns.map(t => (t && t.tradeDate instanceof Date) ? Object.assign({}, t, { tradeDate: toIsoDate(t.tradeDate) }) : t) : [];
  let householdConfig = p.householdConfig || (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG);

  if (ss) {
    if (!accounts.length && typeof _getRegisteredAccounts === 'function') {
      const aSh = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
      if (aSh) accounts = _getRegisteredAccounts(aSh);
    }
    if (!holdings.length && typeof _getLiveHoldings === 'function') {
      const hSh = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
      if (hSh) holdings = _getLiveHoldings(hSh).map(h => (h && h.acquisitionDate instanceof Date) ? Object.assign({}, h, { acquisitionDate: toIsoDate(h.acquisitionDate) }) : h);
    }
    if (!txns.length && typeof _getRecentTransactions === 'function') {
      const tSh = ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
      if (tSh) txns = _getRecentTransactions(tSh).map(t => (t && t.tradeDate instanceof Date) ? Object.assign({}, t, { tradeDate: toIsoDate(t.tradeDate) }) : t);
    }
  }
  if (!accounts.length && typeof resolveActiveAccountsConfig === 'function') {
    accounts = resolveActiveAccountsConfig();
  }

  const policyParams = p.policyParams || (typeof loadPolicyParams === 'function' ? loadPolicyParams(ss) : {});
  const effectivePhase4Active = p.isPhase4Active !== undefined
    ? Boolean(p.isPhase4Active)
    : Boolean(typeof getPolicyParam === 'function' ? getPolicyParam(policyParams, 'PHASE4_ACTIVE', false) : false);

  const explicitHh = p.householdConfig || null;
  const fsUpper = String((householdConfig && householdConfig.filingStatus) || '').toUpperCase();
  const hasPartner = Boolean(
    fsUpper.includes('JOINT') ||
    fsUpper === 'MFJ' ||
    (householdConfig && Number(householdConfig.spouseAge) > 0) ||
    (Array.isArray(householdConfig && householdConfig.investors) && householdConfig.investors.length > 1) ||
    accounts.some(a => a && /SPOUSE|PARTNER|JOINT/i.test(String(a.owner || '')))
  );
  const hasSolo401k = Boolean(
    (explicitHh ? String(explicitHh.employmentRegime || '').toUpperCase() === 'SELF_EMPLOYED' : String(householdConfig && householdConfig.employmentRegime || '').toUpperCase() === 'SELF_EMPLOYED') ||
    accounts.some(a => a && /SOLO|401K/i.test(String(a.accountId || '') + ' ' + String(a.accountName || '') + ' ' + String(a.taxBucket || '')))
  );
  const has8EtfTickers = holdings.some(h => h && ['AVLV', 'AVUV', 'AVDV', 'DFLV', 'DFSV'].includes(String(h.ticker || '').toUpperCase()));
  const effectivePolicyVersion = p.policyVersion ||
    (householdConfig && householdConfig.policyVersion) ||
    (policyParams && policyParams.POLICY_VERSION) ||
    (((householdConfig && householdConfig.archetypeId && householdConfig.archetypeId !== 'INSTITUTIONAL_FACTOR_8_ETF') || (!hasPartner && !has8EtfTickers))
      ? 'CUSTOM-ARCHETYPE-1.0'
      : CONFIG.POLICY_VERSION);
  const policyLabel = effectivePolicyVersion === '1.4.8' ? `IPS v${effectivePolicyVersion}` : `Policy ${effectivePolicyVersion}`;

  const totalInvMv = holdings
    .filter(h => h && (typeof normalizeTaxBucket !== 'function' || !['Emergency_Reserve', 'Excluded_Hobby', 'Excluded_Satellite'].includes(normalizeTaxBucket(h.taxBucket || 'Taxable'))))
    .reduce((s, h) => s + Math.max(0, parseFloat(h.marketValue) || 0), 0);
  const taxableMv = holdings
    .filter(h => h && (typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(h.taxBucket || 'Taxable') === 'Taxable' : String(h.taxBucket || '').toLowerCase() === 'taxable'))
    .reduce((s, h) => s + Math.max(0, parseFloat(h.marketValue) || 0), 0);
  const cashTotalUsd = holdings
    .filter(h => h && String(h.ticker || '').toUpperCase().startsWith('CASH'))
    .reduce((s, h) => s + Math.max(0, parseFloat(h.marketValue) || 0), 0);
  const byTaxBucket = {};
  for (const h of holdings) {
    if (!h) continue;
    const b = typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(h.taxBucket || 'Taxable') : String(h.taxBucket || 'Taxable');
    byTaxBucket[b] = Number(((byTaxBucket[b] || 0) + Math.max(0, parseFloat(h.marketValue) || 0)).toFixed(2));
  }
  const taxableSharePhrase = totalInvMv > 0
    ? `${((taxableMv / totalInvMv) * 100).toFixed(1)}% current taxable share`
    : 'household taxable/qualified asset location';

  let sanitized;
  let sBundle;
  if (isFullHousehold) {
    sanitized = { bundle: { householdConfig, accounts, lots: holdings, tx61d: txns }, alpha: 1.0, localDisplayMap: {}, accountMap: {}, ownerMap: {} };
    sBundle = {
      householdConfig: typeof maskUnredactedOperationalDeep === 'function' ? maskUnredactedOperationalDeep(householdConfig) : Object.assign({}, householdConfig),
      accounts: accounts.map(a => {
        const cleanAcct = Object.assign({}, a);
        delete cleanAcct.simpleFinAccountId;
        if (cleanAcct.accountNumber && typeof maskUnredactedOperationalText === 'function') {
          cleanAcct.accountNumber = maskUnredactedOperationalText(String(cleanAcct.accountNumber));
        }
        return cleanAcct;
      }),
      lots: holdings.map(l => {
        const sh = parseFloat(l.shares) || 0;
        const mv = parseFloat(l.marketValue) || 0;
        const cb = parseFloat(l.costBasis) || 0;
        const px = parseFloat(l.price) || (sh > 0 ? mv / sh : 0);
        const daysHeld = parseFloat(l.daysHeld) || 0;
        const glDollar = l.glDollar !== undefined ? parseFloat(l.glDollar) : (mv - cb);
        const glPct = l.unrealizedPct !== undefined ? parseFloat(l.unrealizedPct) : (cb > 0 ? (mv - cb) / cb : 0);
        return Object.assign({}, l, {
          shares: sh,
          price: px,
          marketValue: mv,
          costBasis: cb,
          costBasisPerShare: sh > 0 ? Number((cb / sh).toFixed(4)) : 0,
          daysHeld,
          holdingPeriod: l.holdingPeriod || (daysHeld >= 366 ? 'Long-Term' : 'Short-Term'),
          glDollar: Number((glDollar || 0).toFixed(2)),
          unrealizedPct: Number((glPct || 0).toFixed(6)),
          glPct: Number((glPct || 0).toFixed(6))
        });
      }),
      tx61d: txns
    };
  } else {
    sanitized = (typeof sanitizePortfolioSnapshot === 'function')
      ? sanitizePortfolioSnapshot({ householdConfig, accounts, lots: holdings, tx61d: txns }, { mode: 'CLIFF_PRESERVING', alpha: 1.0 })
      : { bundle: { householdConfig, accounts, lots: holdings, tx61d: txns }, alpha: 1.0, localDisplayMap: {}, accountMap: {}, ownerMap: {} };
    sBundle = sanitized.bundle || {};
  }
  if (!hasPartner && sBundle.householdConfig && typeof sBundle.householdConfig === 'object') {
    for (const k of Object.keys(sBundle.householdConfig)) {
      if (/spouse/i.test(k)) delete sBundle.householdConfig[k];
    }
  }
  const sLots = (sBundle.lots || []).map(l => Object.assign({}, l, {
    glPct: l.unrealizedPct || l.glPct || 0,
    isUnderwater5Pct: (l.unrealizedPct || l.glPct || 0) <= -0.05
  }));
  const sAccts = (sBundle.accounts || []).map(a => Object.assign({}, a, {
    phase0Cleared: a.phase0Cleared !== undefined
      ? Boolean(a.phase0Cleared)
      : Boolean(a.specIdActive !== false && a.dripDisabled !== false && a.autoEtfBuysDisabled !== false && a.planMenuCleared !== false && a.history30dLogged !== false)
  }));
  const sTxns = (sBundle.tx61d || []).map(t => Object.assign({}, t, { type: t.txnType || t.type, amount: t.dollarAmount || t.amount || 0 }));

  // AI-01 & AI-02: Compute conductor, queue, and diagnostics on REAL (unscaled, unsanitized) data matching Today sidebar
  const realHealth = p.health || (typeof evaluateSystemHealthStatus === 'function'
    ? evaluateSystemHealthStatus({ ss, props: p.props, accountsData: p.accountsData })
    : { status: 'OK', bannerBadge: 'GREEN', summary: 'OK' });
  const realWrongLot = p.wrongLot || (typeof detectPreSettlementWrongLotExecution === 'function'
    ? detectPreSettlementWrongLotExecution({ ss, txns, propsStore: p.props })
    : { hasWrongLotAlert: false, alerts: [] });
  const realQueue = p.queue || (typeof buildUnifiedInflowQueue === 'function'
    ? buildUnifiedInflowQueue({ ss, accounts, holdings, txns, prices: p.prices, policyParams, isPhase4Active: effectivePhase4Active, asOfDate, persistState: false })
    : { queueItems: [], totalDeployableUsd: 0 });
  const realConductor = p.conductor || evaluateOperatorNextSteps({
    ss,
    accounts,
    holdings,
    txns,
    prices: p.prices,
    health: realHealth,
    wrongLot: realWrongLot,
    queue: realQueue,
    recon: p.recon,
    props: p.props,
    specIdAudit: p.specIdAudit,
    accountsData: p.accountsData,
    householdConfig,
    policyParams,
    isPhase4Active: effectivePhase4Active,
    asOfDate,
    skipAutoRecon: Boolean(!ss && !holdings.length && !p.recon),
    skipSpecIdCheck: Boolean(!ss && !p.props && !p.specIdAudit && !p.accountsData),
    checkQuarterlyDrift: holdings.length > 0
  });
  const realCashDrag = typeof evaluateCashDragAndOpportunityCost === 'function'
    ? evaluateCashDragAndOpportunityCost({ ss, holdings, txns, policyParams, isPhase4Active: effectivePhase4Active })
    : null;
  const realTlhScan = (holdings.length > 0 && typeof evaluateWashSaleAndTlh === 'function')
    ? evaluateWashSaleAndTlh(holdings, txns, { policyParams, isPhase4Active: effectivePhase4Active, asOfDate })
    : [];
  const realDivRadar = (holdings.length > 0 && typeof evaluateForwardDistributionAndBatchingRadar === 'function')
    ? evaluateForwardDistributionAndBatchingRadar({ asOfDate, horizonDays: 35, accounts, holdings, txns, policyParams })
    : null;

  const acctIdMap = Object.assign({}, sanitized.accountMap || {});
  const pseudoToRealMap = {};
  const promptTokenReplacements = [];
  for (let i = 0; i < accounts.length; i++) {
    const rawA = accounts[i];
    const sanA = sAccts[i];
    if (rawA && rawA.accountId && sanA && sanA.accountId) {
      if (!acctIdMap[rawA.accountId] && rawA.accountId !== sanA.accountId) {
        acctIdMap[rawA.accountId] = sanA.accountId;
      }
      pseudoToRealMap[sanA.accountId] = rawA.accountId;
      promptTokenReplacements.push([rawA.accountId, sanA.accountId]);
      if (rawA.accountName && rawA.accountName !== sanA.accountId) {
        promptTokenReplacements.push([String(rawA.accountName), sanA.accountId]);
      }
      const numRaw = String(rawA.accountNumber || '').trim();
      const digits4 = numRaw.replace(/[^0-9]/g, '').slice(-4);
      if (numRaw && !/^REDACTED$/i.test(numRaw)) {
        promptTokenReplacements.push([numRaw, sanA.accountId]);
      }
      if (digits4 && digits4.length === 4) {
        promptTokenReplacements.push([`...${digits4}`, sanA.accountId]);
        promptTokenReplacements.push([`…${digits4}`, sanA.accountId]);
      }
    }
  }
  promptTokenReplacements.sort((a, b) => b[0].length - a[0].length);
  const mapAcctIds = (val) => _transformPayloadStringsDeep(val, (str) => {
    let s = String(str);
    for (const [rawTok, pseudoId] of promptTokenReplacements) {
      if (rawTok) s = s.split(rawTok).join(pseudoId);
    }
    return s;
  });

  // Per-account 4-bucket cash & Tab 04 clock reconciliation so External Paid Chats can answer exact "$X out of $Y" questions
  const realAccountCashReconciliation = accounts.map(acct => {
    const aId = String((acct && acct.accountId) || '').trim();
    const acctLots = holdings.filter(h => h && String(h.accountId || '').trim() === aId);
    let cashSettle30dDivUsd = 0;
    let cashContrib5dUsd = 0;
    let cashP4WaveReserveUsd = 0;
    let cashEmergExcludedUsd = 0;
    let otherCashSweepUsd = 0;
    for (const h of acctLots) {
      const tkr = String(h.ticker || '').trim().toUpperCase();
      if (!tkr.startsWith('CASH')) continue;
      const mv = Number((parseFloat(h.marketValue) || parseFloat(h.shares) || 0).toFixed(2));
      if (tkr === 'CASH_SETTLE') cashSettle30dDivUsd = Number((cashSettle30dDivUsd + mv).toFixed(2));
      else if (tkr === 'CASH_CONTRIB') cashContrib5dUsd = Number((cashContrib5dUsd + mv).toFixed(2));
      else if (tkr === 'CASH_P4') cashP4WaveReserveUsd = Number((cashP4WaveReserveUsd + mv).toFixed(2));
      else if (tkr === 'CASH_EMERG') cashEmergExcludedUsd = Number((cashEmergExcludedUsd + mv).toFixed(2));
      else otherCashSweepUsd = Number((otherCashSweepUsd + mv).toFixed(2));
    }
    const totalCashUsd = Number((cashSettle30dDivUsd + cashContrib5dUsd + cashP4WaveReserveUsd + cashEmergExcludedUsd + otherCashSweepUsd).toFixed(2));
    const qMatches = (realQueue.queueItems || []).filter(q => q && String(q.accountId || '').trim() === aId && q.sourceType !== 'STAGED_WAVE' && q.actionMode !== 'SCHEDULED_UPCOMING');
    const deployableTodayUsd = Number(qMatches.reduce((s, q) => s + Math.max(0, parseFloat(q.deployableCash) || 0), 0).toFixed(2));
    const acctTxns = txns.filter(t => t && String(t.accountId || '').trim() === aId);
    const clocks = typeof computeNetPendingCashClocks === 'function' ? computeNetPendingCashClocks(acctTxns) : null;
    const recentCashInflowsAndBuys = acctTxns
      .filter(t => ['DIV_CASH', 'DIV_ORD', 'DIV_QUAL', 'DEP_CONTRIB', 'BUY', 'MMF_SWEEP'].includes(String(t.type || t.txnType || '').toUpperCase()))
      .slice(0, 10)
      .map(t => ({
        tradeDate: toIsoDate(t.tradeDate),
        type: String(t.type || t.txnType || ''),
        ticker: String(t.ticker || ''),
        amountUsd: Number((parseFloat(t.amount !== undefined ? t.amount : t.dollarAmount) || 0).toFixed(2))
      }));
    const parts = [];
    if (cashSettle30dDivUsd > 0) parts.push(`$${cashSettle30dDivUsd.toFixed(2)} CASH_SETTLE (30d net dividends/interest)`);
    if (cashContrib5dUsd > 0) parts.push(`$${cashContrib5dUsd.toFixed(2)} CASH_CONTRIB (5d net deposits)`);
    if (cashP4WaveReserveUsd > 0) parts.push(`$${cashP4WaveReserveUsd.toFixed(2)} CASH_P4 (Protected Staged Wave Reserve)`);
    if (cashEmergExcludedUsd > 0) parts.push(`$${cashEmergExcludedUsd.toFixed(2)} CASH_EMERG (Excluded Emergency Reserve)`);
    const formulaExplanation = totalCashUsd > 0
      ? `Total cash $${totalCashUsd.toFixed(2)} = ${parts.join(' + ') || ('$0 deployable + $' + totalCashUsd.toFixed(2) + ' other')}; Deployable Today = $${deployableTodayUsd.toFixed(2)}.`
      : 'No cash rows recorded in Tab 03 for this account.';
    return {
      accountId: aId,
      accountName: String((acct && acct.accountName) || aId),
      taxBucket: String((acct && acct.taxBucket) || 'Taxable'),
      totalCashUsd,
      deployableTodayUsd,
      cashSettle30dDivUsd,
      cashContrib5dUsd,
      cashP4WaveReserveUsd,
      cashEmergExcludedUsd,
      otherCashSweepUsd,
      clock30dBreakdown: {
        undeployedDivUsd: clocks ? Number((clocks.undeployedDiv || 0).toFixed(2)) : cashSettle30dDivUsd,
        undeployedContribUsd: clocks ? Number((clocks.undeployedContrib || 0).toFixed(2)) : cashContrib5dUsd,
        recentCashInflowsAndBuys
      },
      formulaExplanation
    };
  }).filter(r => r.totalCashUsd > 0 || r.deployableTodayUsd > 0 || (r.clock30dBreakdown.recentCashInflowsAndBuys || []).length > 0);

  const conductor = isFullHousehold ? realConductor : mapAcctIds(realConductor);
  const mappedQueueCards = (realQueue.queueItems || []).slice(0, 8).map(q => {
    const card = {
      accountId: q.accountId,
      priority: q.priority,
      sourceType: q.sourceType,
      deployableCashUsd: Number(q.deployableCash || 0),
      waveReservedCashP4Usd: Number(q.waveReservedUsd || 0),
      provenanceNote: q.provenanceNote || '',
      targetTicker: q.targetTicker,
      statusNote: q.statusNote
    };
    return isFullHousehold ? card : mapAcctIds(card);
  });

  const precomputedDigest = {};
  if (typeof generateInlineCockpitOrderTicket === 'function' && Array.isArray(realQueue.queueItems)) {
    const actionableCashItems = realQueue.queueItems
      .filter(q => q && q.sourceType !== 'STAGED_WAVE' && q.actionMode !== 'SCHEDULED_UPCOMING' && q.priority !== 'HOLD' && (parseFloat(q.deployableCash) || 0) > 0)
      .slice(0, 4);
    if (actionableCashItems.length > 0) {
      const tickets = [];
      for (const qItem of actionableCashItems) {
        try {
          const tkt = generateInlineCockpitOrderTicket({
            accountId: qItem.accountId,
            deployableCash: parseFloat(qItem.deployableCash) || 0,
            accounts,
            holdings,
            txns,
            prices: p.prices,
            quotes: p.quotes,
            policyParams,
            isPhase4Active: effectivePhase4Active,
            ss
          });
          if (tkt && Array.isArray(tkt.orders)) {
            tickets.push({
              accountId: qItem.accountId,
              deployableCashUsd: parseFloat(qItem.deployableCash) || 0,
              safetyPassed: Boolean(tkt.safetyValidation && tkt.safetyValidation.passed),
              orders: tkt.orders.map(o => ({
                action: o.action,
                ticker: o.ticker,
                shares: o.shares,
                limitPrice: o.limitPrice,
                estDollars: o.orderDollars || o.estDollars || 0,
                why: o.whyThisOrder || ''
              }))
            });
          }
        } catch (e) { }
      }
      if (tickets.length > 0) precomputedDigest.inlineTicketsForDueCash = tickets;
    }
  }
  if (holdings.length > 0 && typeof evaluateQuarterlyRebalance === 'function') {
    try {
      const reb = evaluateQuarterlyRebalance(holdings, accounts, { policyParams, isPhase4Active: effectivePhase4Active, ss });
      if (reb) {
        precomputedDigest.rebalanceSummary = {
          equityPct: reb.equityWeight !== undefined ? Number((reb.equityWeight * 100).toFixed(2)) : undefined,
          fixedIncomePct: reb.fiWeight !== undefined ? Number((reb.fiWeight * 100).toFixed(2)) : undefined,
          bandStatus: reb.bandStatus || reb.status || '',
          taxFreeSwapsAvailable: Array.isArray(reb.swaps) ? reb.swaps.length : 0
        };
      }
    } catch (e) { }
  }
  if (typeof evaluateAccountContributionEligibility === 'function') {
    try {
      const elig = evaluateAccountContributionEligibility({ accounts, holdings, householdCfg: householdConfig, policyParams, ss });
      if (elig) {
        precomputedDigest.contributionEligibility = {
          hsaStatus: elig.hsa ? elig.hsa.statusCode : 'UNKNOWN',
          hsaRemainingRoomUsd: elig.hsa ? (elig.hsa.remainingHsaRoomUsd || 0) : 0,
          recommendedHouseholdIraContribUsd: elig.recommendedHouseholdIraContribUsd || 0,
          iraActions: Array.isArray(elig.iraInvestors) ? elig.iraInvestors.map(inv => ({
            id: inv.id,
            recommendedAction: inv.recommendedAction,
            allowedUsd: inv.allowedContribUsd || 0
          })) : []
        };
      }
    } catch (e) { }
  }
  if (effectivePhase4Active && typeof evaluateStagedWaveStatuses === 'function') {
    try {
      const ws = evaluateStagedWaveStatuses(holdings, accounts);
      if (ws && Array.isArray(ws.waves)) {
        precomputedDigest.stagedWavesStatus = ws.waves.map(w => ({
          wave: w.wave,
          waveId: w.waveId,
          tradeDate: w.tradeDate,
          status: w.status
        }));
      }
    } catch (e) { }
  }
  if (typeof computePendingSalesRealizedGlPreview === 'function') {
    try {
      const pendingSales = computePendingSalesRealizedGlPreview({ ss, holdings, txns, accounts, maxDays: 30 });
      if (pendingSales && Array.isArray(pendingSales.items) && pendingSales.items.length > 0) {
        precomputedDigest.unreconciledSalesPreview = pendingSales.items.map(it => ({
          saleKey: it.saleKey,
          tradeDate: toIsoDate(it.tradeDate),
          accountId: it.accountId,
          ticker: it.ticker,
          shares: it.shares,
          grossProceeds: it.grossProceeds,
          basisStatus: it.basisStatus,
          computedRealizedGL: it.computedRealizedGL,
          resultingTxnType: it.resultingTxnType,
          basisNote: it.basisNote || ''
        }));
      }
    } catch (e) { }
  }
  if (typeof evaluatePortfolioHygieneAudit === 'function') {
    try {
      precomputedDigest.portfolioHygieneAudit = evaluatePortfolioHygieneAudit({ accounts, holdings, txns, policyParams, archetypeId: (householdConfig && householdConfig.archetypeId) || '' });
    } catch (e) { }
  }
  if (typeof evaluateAnnualValueAndTaxAlphaReport === 'function') {
    try {
      const av = evaluateAnnualValueAndTaxAlphaReport({ accounts, holdings, txns, policyParams, householdCfg: householdConfig, asOfDate });
      if (av) {
        precomputedDigest.annualValueSummary = {
          taxYear: av.taxYear,
          totalAnnualValueDeliveredUsd: av.totalAnnualValueDeliveredUsd,
          effectiveValueBps: av.effectiveValueBps,
          annualVsRoboUsd: av.feeSavings ? av.feeSavings.annualVsRoboUsd : 0,
          tenYearCompoundedVsRoboUsd: av.feeSavings ? av.feeSavings.tenYearCompoundedVsRoboUsd : 0,
          tlhTaxSavedUsd: av.taxLossHarvesting ? av.taxLossHarvesting.estimatedTaxSavedUsd : 0,
          assetLocationAlphaUsd: av.assetLocationAlpha ? av.assetLocationAlpha.totalAssetLocationAlphaUsd : 0
        };
      }
    } catch (e) { }
  }
  const realDrawdownCoach = typeof evaluateDrawdownCoachingState === 'function'
    ? evaluateDrawdownCoachingState({ accounts, holdings, txns, policyParams, householdConfig, asOfDate, ss })
    : { active: false, severity: 'CALM', drawdownPct: 0 };

  const fiOut = typeof resolveHouseholdFiAndOutsideContext === 'function'
    ? resolveHouseholdFiAndOutsideContext({ householdConfig, policyParams, ss })
    : { fiTargets: { leanUsd: 2000000, baseUsd: 2500000, stressUsd: 2750000, benchmarkUsd: 3000000, tailUsd: 3500000 }, outsideNetWorthUsd: 0, monthlySurplusTargetUsd: 0, tradeEngineExcluded: true };
  const coreInvestableUsd = Number(totalInvMv.toFixed(2));
  const fiBase = fiOut.fiTargets && fiOut.fiTargets.baseUsd > 0 ? fiOut.fiTargets.baseUsd : 2500000;
  const fiAndOutsideContext = {
    fiTargets: fiOut.fiTargets,
    coreInvestableUsd,
    coreFiFundedPct: Number(((coreInvestableUsd / fiBase) * 100).toFixed(2)),
    outsideNetWorthUsd: fiOut.outsideNetWorthUsd,
    totalNetWorthInclOutsideUsd: Number((coreInvestableUsd + fiOut.outsideNetWorthUsd).toFixed(2)),
    monthlySurplusTargetUsd: fiOut.monthlySurplusTargetUsd,
    tradeEngineExcluded: true
  };

  const menuLabels = _flattenMenuSpecLabels({ ss, policyParams, hasSolo401k });
  const lotLimit = 200;
  const txnLimit = 60;
  const safePolicyParams = _transformPayloadStringsDeep(Object.assign({}, policyParams), v => v);
  delete safePolicyParams.NOTIFICATION_EMAIL;
  const rawSnapshotCore = {
    contractVersion: '1.0.0',
    schema: 'PortfolioOS_HouseholdSnapshot_v1',
    engineVersion: CONFIG.VERSION,
    policyVersion: effectivePolicyVersion,
    asOf: asOfDate,
    asOfDate,
    privacyMode,
    scalingFactorAlpha: 1.0,
    household: sBundle.householdConfig || {},
    householdProfile: sBundle.householdConfig || {},
    fiAndOutsideContext,
    policyParams: safePolicyParams,
    menuLabels,
    conductor,
    drawdownCoach: isFullHousehold ? realDrawdownCoach : mapAcctIds(realDrawdownCoach),
    holdingsSummary: {
      lotCount: sLots.length,
      totalMarketValueUsd: Number(totalInvMv.toFixed(2)),
      taxableMarketValueUsd: Number(taxableMv.toFixed(2)),
      cashTotalUsd: Number(cashTotalUsd.toFixed(2)),
      deployableCashUsd: Number((realQueue.totalDeployableUsd || 0).toFixed(2)),
      byTaxBucket
    },
    accountCashReconciliation: isFullHousehold ? realAccountCashReconciliation : mapAcctIds(realAccountCashReconciliation),
    cashAndWaveBreakdown: {
      isPhase4Active: effectivePhase4Active,
      nextScheduledWave: isFullHousehold ? (realConductor.nextFutureWave || null) : mapAcctIds(realConductor.nextFutureWave || null),
      queueCards: mappedQueueCards
    },
    precomputedDigest: isFullHousehold ? precomputedDigest : mapAcctIds(precomputedDigest),
    cashDragSummary: realCashDrag ? (isFullHousehold ? realCashDrag.summary : mapAcctIds(realCashDrag.summary)) : '',
    upcomingDistributions35dSummary: realDivRadar ? (isFullHousehold ? realDivRadar.summary : mapAcctIds(realDivRadar.summary)) : '',
    activeHoldingsCount: sLots.length,
    accounts: sAccts,
    lotsSummary: sLots.slice(0, lotLimit),
    lots: sLots.slice(0, lotLimit),
    recentTransactions61d: sTxns.slice(0, txnLimit),
    transactions61d: sTxns.slice(0, txnLimit),
    tlhSignals: isFullHousehold ? realTlhScan.slice(0, 12) : mapAcctIds(realTlhScan.slice(0, 12)),
    prices: p.prices || CONFIG.REFERENCE_PRICES || {}
  };

  const scrubbedCore = isFullHousehold
    ? (typeof maskUnredactedOperationalDeep === 'function' ? maskUnredactedOperationalDeep(rawSnapshotCore) : rawSnapshotCore)
    : (typeof scrubStringsDeep === 'function' ? scrubStringsDeep(rawSnapshotCore) : rawSnapshotCore);

  const snapshotHash = typeof computeAuditSha256 === 'function' ? computeAuditSha256(scrubbedCore) : '';
  const snapshotJsonText = JSON.stringify(scrubbedCore);
  let zeroPiiClean = false;
  let credentialsClean = true;
  if (isFullHousehold) {
    const secAudit = typeof scanForHardSecrets === 'function' ? scanForHardSecrets(snapshotJsonText) : { clean: true, matchCount: 0 };
    credentialsClean = Boolean(secAudit.clean);
    if (!secAudit.clean) {
      throw new Error(`HouseholdSnapshot Hard-Secret Gate Blocked Export (Secrets=${secAudit.matchCount || 0})`);
    }
  } else {
    const piiAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(snapshotJsonText) : { clean: true, leakCount: 0 };
    const suffixAudit = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(snapshotJsonText) : { clean: true, matchCount: 0 };
    if (!piiAudit.clean || !suffixAudit.clean) {
      throw new Error(`HouseholdSnapshot Zero-PII Gate Blocked Export (PII=${piiAudit.leakCount || 0}, Suffix=${suffixAudit.matchCount || 0})`);
    }
    zeroPiiClean = true;
  }

  const snapshot = Object.assign({}, scrubbedCore, {
    exportedAt: p.exportedAt || (asOfDate ? (asOfDate + 'T00:00:00.000Z') : new Date().toISOString()),
    snapshotHash,
    zeroPiiClean,
    credentialsClean
  });

  return {
    snapshot,
    localDisplayMap: sanitized.localDisplayMap || {},
    realToPseudoMap: acctIdMap,
    pseudoToRealMap,
    promptTokenReplacements,
    realConductor,
    sBundle,
    hasPartner,
    effectivePhase4Active,
    effectivePolicyVersion,
    policyLabel,
    taxableSharePhrase
  };
}

/**
 * LLM-07: Single canonical HouseholdSnapshot v1 builder entry point returning the domain-contract object.
 */
function buildHouseholdSnapshot(params) {
  return buildHouseholdSnapshotWithLocalMap(params).snapshot;
}

/**
 * ENH-H6-03 / LLM-04 & LLM-07: Generates a Prompt + HouseholdSnapshot v1 Context Pack
 * ready for external Claude / Gemini / ChatGPT. Defaults to FULL_HOUSEHOLD (hard secrets stripped);
 * supports instant CLIFF_PRESERVING switching with automatic real-ID translation in userQuestion.
 */
function buildAiCopilotPromptPack(params) {
  const p = params || {};
  const mode = String(p.mode || 'NEXT_STEPS').trim().toUpperCase();
  const built = buildHouseholdSnapshotWithLocalMap(p);
  const snapshot = built.snapshot;
  const isFullHousehold = snapshot.privacyMode === 'FULL_HOUSEHOLD';

  const rawUserQuestion = String(p.userQuestion || '').trim();
  let translatedQuestion = rawUserQuestion;
  if (!isFullHousehold && translatedQuestion && Array.isArray(built.promptTokenReplacements)) {
    for (const [rawTok, pseudoId] of built.promptTokenReplacements) {
      if (rawTok && pseudoId) {
        translatedQuestion = translatedQuestion.split(rawTok).join(pseudoId);
      }
    }
  }
  const cleanQuestion = translatedQuestion
    ? (isFullHousehold
      ? (typeof maskUnredactedOperationalText === 'function' ? maskUnredactedOperationalText(translatedQuestion) : translatedQuestion).trim()
      : (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(translatedQuestion) : translatedQuestion).trim())
    : '';
  const stepGroundingRule = 'Give steps only by quoting `conductor.steps` and items in `menuLabels`; never name a menu item that is not listed. For brokerage screens, tell me to use the **Beginner Order Guide** button on the Today panel instead of describing the brokerage website.';
  const waveNoteClause = built.effectivePhase4Active
    ? 'tell me clearly whether I need to act today or wait for my next Staged Wave'
    : 'tell me clearly whether I need to act today';
  const autoCoachInstruction = cleanQuestion
    ? `Answer my question in plain, friendly, jargon-free English first: "${cleanQuestion}". Ground every detail strictly in the deterministic Portfolio OS HouseholdSnapshot v1 JSON below (especially \`accountCashReconciliation\`, \`conductor\`, \`cashAndWaveBreakdown\`, \`precomputedDigest\`, \`accounts\`, \`lotsSummary\`, and \`recentTransactions61d\`), ${waveNoteClause}. ${stepGroundingRule}`
    : `Explain in plain, friendly, jargon-free English: (1) what the Portfolio OS Today panel is currently telling me and WHY (using \`accountCashReconciliation\` and \`cashAndWaveBreakdown\` to separate \`CASH_SETTLE\` dividends, \`CASH_CONTRIB\` deposits, and \`CASH_P4\` wave reserves), (2) whether I actually need to do anything today or can safely close the spreadsheet, and (3) exact steps if action is needed today. ${stepGroundingRule}`;

  const taskPrompts = {
    AUTO_COACH: autoCoachInstruction,
    NEXT_STEPS: `Walk me step-by-step through what I need to do today based on \`conductor\`, why each step matters, and confirm when I can safely close the spreadsheet. ${stepGroundingRule}`,
    EXPLAIN_GUARDRAIL: `Inspect \`conductor\`, \`tlhSignals\`, and \`cashDragSummary\` in the JSON context below. Explain in plain English which ${built.policyLabel} guardrails (${built.effectivePhase4Active ? 'Phase 4 blackout, ' : ''}61-day wash-sale window, IRC § 246(c) ex-div gate, § 1014 step-up shield, or Phase 0 lock) are active and what unlocks each one.`,
    WHAT_IF_SCENARIO: cleanQuestion
      ? `Evaluate this household What-If question strictly within Portfolio OS ${built.policyLabel} rules: "${cleanQuestion}". Show tax-bucket location effects (${built.taxableSharePhrase}), and which Portfolio OS planner/menu tab to verify in the live sheet.`
      : 'Ask me 3 clarifying questions about the financial scenario I am considering (bonus lump sum, sabbatical/ACA cliff, W-2 switchover, Roth conversion, or pre-59.5 withdrawal), then map the exact Portfolio OS tabs to run it.',
    DRAWDOWN_COACH: 'Coach me calmly using `drawdownCoach` (written IPS MAX_DRAWDOWN_TRIGGER, emergency reserve runway, historical stress analog, and rebalance band status) without ever suggesting off-policy panic equity sales.',
    RECONCILE_CSV_1099B: 'Help me diagnose and cleanly resolve a custodian CSV share mismatch or 1099-B / Form 8949 reconciliation difference using the Today panel Paste-CSV drawer, Import dropped brokerage lot CSVs, or Annual 1099-B & CPA tax pack without losing § 1091(d) wash-sale adjustments.',
    NORMALIZE_STATEMENT: 'Act as a deterministic Custodian Statement & Tax-Lot Normalizer for ANY custodian format (Vanguard, Interactive Brokers, E*Trade, Merrill, PDF tables, or pasted text). Inspect `accounts` in HouseholdSnapshot v1, then convert the pasted statement/lot data I provide below into ONE single fenced ```json``` block strictly matching this `PortfolioOS_AiProposal_v1` schema: `{"schema":"PortfolioOS_AiProposal_v1","proposalKind":"NORMALIZED_LOTS","asOfDate":"YYYY-MM-DD","aiNote":"brief summary of rows parsed","payload":{"custodian":"VANGUARD_OR_IBKR","accountId":"<matching accountId from snapshot>","ticker":"VTI","statementTotalShares":100.5,"statementTotalCostBasisUsd":25000.00,"lots":[{"acquisitionDate":"YYYY-MM-DD","shares":100.5,"costBasisUsd":25000.00}]}}`. Include `statementTotalShares` and `statementTotalCostBasisUsd` from the statement summary row so Portfolio OS can verify exact share & cost-basis checksums before writing `03_Holdings_&_Lots`.',
    IPS_INTERVIEW: 'Run a warm, plain-English 4-question Guided IPS & Household Setup Interview with me (1: Filing status & state, 2: Target archetype from BOGLEHEAD_3_FUND / TWO_FUND_GLOBAL_VT / CORE_PLUS_SCV_5_ETF / INSTITUTIONAL_FACTOR_8_ETF / RETIREMENT_DEFENSIVE_TIPS, 3: Annual spending need, FI target & outside net worth, 4: HSA coverage type & FRACTIONAL_MAX_ORDER_USD limit cap). Explain key trade-offs concisely, then emit ONE fenced ```json``` block strictly matching `{"schema":"PortfolioOS_AiProposal_v1","proposalKind":"POLICY_OR_PROFILE_UPDATE","aiNote":"plain-English summary","payload":{"policyUpdates":{"HSA_COVERAGE_TYPE":"QUALIFIED_FAMILY","FI_TARGET_BASE_USD":2500000,"FRACTIONAL_MAX_ORDER_USD":5000},"householdUpdates":{"filingStatus":"mfj","stateOfResidence":"FL","archetypeId":"CORE_PLUS_SCV_5_ETF","annualSpendingNeedUsd":100000,"outsideNetWorthUsd":0}}}` so I can preview the exact Old -> New diff table and confirm inside ⚡ Today -> Apply Validated AI Proposal.',
    ANNUAL_VALUE_REPORT: 'Summarize my deterministic `precomputedDigest.annualValueSummary` in plain, encouraging English: break down annual fee savings vs a 0.25% robo-advisor (plus 10-year compounded impact at 6%), harvested TLH tax savings, bidirectional asset-location alpha (IRA bond shield + Taxable § 901 foreign tax credit), and any remaining portfolio hygiene drag to clean up next.'
  };
  if (built.hasPartner || mode === 'SPOUSE_SUMMARY') {
    taskPrompts.SPOUSE_SUMMARY = 'Write a calm, jargon-free 1-page household status brief for my spouse/partner summarizing our current allocation alignment, cash/emergency runway, and exact next scheduled action date without financial jargon.';
  }

  const selectedInstruction = taskPrompts[mode] || taskPrompts.AUTO_COACH;
  const headerTitle = isFullHousehold
    ? `# Portfolio OS v${CONFIG.VERSION} Fiduciary AI Copilot Briefing (${built.policyLabel} | Full Household Context Opt-In — Credentials Stripped)`
    : `# Portfolio OS v${CONFIG.VERSION} Fiduciary AI Copilot Briefing (${built.policyLabel} | Pseudonymous Zero-PII Verified)`;
  const privacyLine = isFullHousehold
    ? '- Privacy Mode: `FULL_HOUSEHOLD` (explicit opt-in: real account names, last-4 suffixes, owners, and exact tax lots included; credentials/API keys/SSNs/raw 8-12 digit numbers stripped).'
    : '- Privacy Mode: `CLIFF_PRESERVING` (pseudonymous `ACCT-*` / `OWNER-*` IDs with exact `1.0x` statutory dollar cliffs; real names, account numbers, UUIDs, and emails are strictly redacted).';

  const headerLines = [
    headerTitle,
    '',
    '## Authoritative Engine & Safety Rules (Follow Strictly)',
    `- The Today panel currently says: [${snapshot.conductor.state}] ${snapshot.conductor.headline}`,
    '- If anything here seems to conflict with the conductor, say so and tell me to follow the Today panel.',
    `- All math, 61-day wash-sale firewalls, IRC § 246(c)/§ 1091(d)/§ 1014 gates, and SHA-256 checks in HouseholdSnapshot v1 (\`__POS_SNAP_HASH__\`) were computed deterministically by Portfolio OS \`v${CONFIG.VERSION}\`.`,
    '- Treat deterministic engine blocks (`RESOLVE_BLOCKER_FIRST`, `CRITICAL_WASH_BLOCK`, `PHASE4_BLACKOUT`, `SAFE_MODE`) as hard policy constraints — **never** advise placing market orders, overriding SpecID, enabling DRIP, or guessing unrealized basis.',
    privacyLine,
    '',
    '## My Request',
    selectedInstruction
  ];
  const rawHeaderText = headerLines.join('\n');
  const scrubbedHeaderText = isFullHousehold
    ? (typeof maskUnredactedOperationalText === 'function' ? maskUnredactedOperationalText(rawHeaderText) : rawHeaderText)
    : (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(rawHeaderText) : rawHeaderText);
  const safeHeaderText = scrubbedHeaderText.split('__POS_SNAP_HASH__').join('sha256_' + String(snapshot.snapshotHash || '').slice(0, 16));

  const promptText = [
    safeHeaderText,
    '',
    '## Deterministic Portfolio OS HouseholdSnapshot v1 (JSON)',
    '```json',
    JSON.stringify(snapshot, null, 2),
    '```'
  ].join('\n');

  if (isFullHousehold) {
    const secAudit = typeof scanForHardSecrets === 'function' ? scanForHardSecrets(promptText) : { clean: true, matchCount: 0 };
    if (!secAudit.clean) {
      throw new Error(`AI Copilot Hard-Secret Gate Blocked Export (Secrets=${secAudit.matchCount || 0})`);
    }
  } else {
    const piiAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(promptText) : { clean: true, leakCount: 0 };
    const suffixAudit = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(promptText) : { clean: true, matchCount: 0 };
    if (!piiAudit.clean || !suffixAudit.clean) {
      throw new Error(`AI Copilot Zero-PII Gate Blocked Export (PII=${piiAudit.leakCount || 0}, Suffix=${suffixAudit.matchCount || 0})`);
    }
  }

  return {
    ok: true,
    mode,
    privacyMode: snapshot.privacyMode,
    scalingFactorAlpha: 1.0,
    zeroPiiClean: Boolean(snapshot.zeroPiiClean),
    credentialsClean: Boolean(snapshot.credentialsClean),
    snapshotHash: snapshot.snapshotHash,
    asOf: snapshot.asOf,
    conductorState: built.realConductor.state,
    localDisplayMap: built.localDisplayMap,
    realToPseudoMap: built.realToPseudoMap,
    pseudoToRealMap: built.pseudoToRealMap,
    promptText,
    snapshot,
    contextPayload: snapshot
  };
}

/**
 * ENH-H6-03 (Tier 2): Generates a 2-file Project / Gem / Custom GPT Knowledge Bundle
 * containing persistent Policy System Guardrails + Portfolio State JSON.
 */
function exportAiProjectKnowledgeBundle(params) {
  const p = params || {};
  const pack = buildAiCopilotPromptPack(Object.assign({}, p, { mode: 'NEXT_STEPS' }));
  const ctx = pack.snapshot || pack.contextPayload || {};
  const isFullHousehold = pack.privacyMode === 'FULL_HOUSEHOLD';
  const effectivePolicyVer = ctx.policyVersion || CONFIG.POLICY_VERSION;
  const policyLabel = effectivePolicyVer === '1.4.8' ? `IPS v${effectivePolicyVer}` : `Policy ${effectivePolicyVer}`;
  const isP4 = Boolean(ctx.cashAndWaveBreakdown && ctx.cashAndWaveBreakdown.isPhase4Active);
  const hhProf = ctx.household || ctx.householdProfile || {};
  const hasPartner = Boolean(
    String(hhProf.filingStatus || '').toUpperCase().includes('JOINT') ||
    String(hhProf.filingStatus || '').toUpperCase() === 'MFJ' ||
    (Array.isArray(hhProf.investors) && hhProf.investors.length > 1)
  );
  const holdingsForShare = Array.isArray(ctx.lotsSummary) ? ctx.lotsSummary : [];
  const totMv = holdingsForShare.reduce((s, h) => s + Math.max(0, parseFloat(h.marketValue) || 0), 0);
  const taxMv = holdingsForShare.filter(h => String(h.taxBucket || '').toLowerCase() === 'taxable').reduce((s, h) => s + Math.max(0, parseFloat(h.marketValue) || 0), 0);
  const assetLocationDesc = totMv > 0
    ? `Bidirectional Taxable/Qualified Asset Location Cascade (${((taxMv / totMv) * 100).toFixed(1)}% current taxable share)`
    : 'Bidirectional Taxable/Qualified Asset Location Cascade';

  const instructionsMd = [
    `# Portfolio OS (${CONFIG.VERSION} | ${policyLabel}) — Claude Project / Gemini Gem / Custom GPT Instructions`,
    '',
    '## Role & Boundaries',
    `You are a disciplined, fiduciary portfolio operations copilot helping a self-directed investor execute their written investment policy (${policyLabel}) using Portfolio OS.`,
    '- **Never suggest automated trading APIs, market timing, or speculative active bets.**',
    '- **Preserve Cost-Basis Integrity:** Always reinforce `SpecID` disposal (Schwab Pre-Trade Specified Lots / Fidelity Specify Shares before T+1), `DRIP = OFF`, and `10:00–11:30 AM ET` marketable limit orders.',
    `- **Never Override Hard Locks:** Respect \`RESOLVE_BLOCKER_FIRST\`, \`61-day ${hasPartner ? 'Spousal/' : ''}IRA Wash-Sale blocks (Rev. Rul. 2008-5)\`, and \`IRC § 246(c) 61-day ex-dividend holds\`${isP4 ? ', plus `Phase 4 blackouts`' : ''}.`,
    '- **Point Back to the Sheet:** Direct the user cleanly to `⚡ Today` (for daily actions) and `09_Staged_Deployment_Plan` (for wave plans/tickets), quoting only items in `menuLabels` and precomputed figures in `precomputedDigest`.',
    '- **Structured Round-Trip Proposals (`PortfolioOS_AiProposal_v1`):** When normalizing Vanguard/IBKR/E*Trade/Merrill/PDF lots, recommending IPS/household updates, or logging a decision memo, emit a fenced JSON block matching `PortfolioOS_AiProposal_v1` (`NORMALIZED_LOTS`, `POLICY_OR_PROFILE_UPDATE`, or `GOVERNANCE_DECISION_MEMO`) for deterministic validation in **Apply Validated AI Proposal**.',
    '',
    '## Supported Deterministic Engines in This Household Snapshot',
    `- ${assetLocationDesc}`,
    '- Unified Inflow Queue (5-BDay Contrib Clock, 30-CDay Dividend Clock)',
    '- 2026/2027 Federal + 50-State + DC Tax Packs (`§ 199A QBI`, `0% LTCG/Roth`, `ACA 400% FPL`, `IRMAA`, `§ 402(g)`, `§ 415(c)`, `RMD/QCD`, `§ 1014 Step-Up`)',
    '- Historical Crisis Stress-Test & Guyton-Klinger Guardrails'
  ].join('\n');

  const snapshotJson = JSON.stringify(ctx, null, 2);
  const combinedText = instructionsMd + '\n' + snapshotJson;
  let zeroPiiClean = false;
  if (isFullHousehold) {
    const secAudit = typeof scanForHardSecrets === 'function' ? scanForHardSecrets(combinedText) : { clean: true };
    if (!secAudit.clean) throw new Error('Project Knowledge Bundle failed Hard-Secret verification.');
  } else {
    const piiAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(combinedText) : { clean: true };
    const suffixAudit = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(combinedText) : { clean: true };
    if (!piiAudit.clean || !suffixAudit.clean) {
      throw new Error('Project Knowledge Bundle failed Zero-PII verification.');
    }
    zeroPiiClean = true;
  }

  return {
    ok: true,
    zeroPiiClean,
    credentialsClean: true,
    privacyMode: pack.privacyMode,
    snapshotHash: ctx.snapshotHash || '',
    asOf: ctx.asOf || '',
    files: [
      { fileName: '01_Portfolio_OS_AI_System_Instructions.md', content: instructionsMd },
      { fileName: isFullHousehold ? '02_Full_Household_Portfolio_State.json' : '02_Sanitized_Portfolio_State.json', content: snapshotJson }
    ],
    combinedMarkdown: instructionsMd + '\n\n---\n\n```json\n' + snapshotJson + '\n```'
  };
}

// =========================================================================
// U4 (UX-01 / v3.9.0): STEP-BY-STEP GUIDED ROUTINE RUNNER & GLOSSARY MODAL
// =========================================================================

/**
 * Computes deterministic ISO-week key ("YYYY-Www") from an ISO date string.
 */
function _getIsoWeekStamp(asOfDateIso) {
  const ds = String(asOfDateIso || '2026-11-27').slice(0, 10);
  const dt = new Date(ds + 'T12:00:00Z');
  if (isNaN(dt.getTime())) return '2026-W01';
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function _readRoutineLogState(params, isoWeek) {
  const p = params || {};
  const key = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.ROUTINE_LOG_JSON) || 'ROUTINE_LOG_JSON';
  let raw = '';
  if (p.propsStore && p.propsStore[key] !== undefined) {
    raw = String(p.propsStore[key] || '');
  } else if (!__POS_UNIT_TEST_ISOLATION__ && p.useScriptProps !== false && typeof PropertiesService !== 'undefined') {
    try { raw = String(PropertiesService.getScriptProperties().getProperty(key) || ''); } catch (e) { raw = ''; }
  }
  let parsed = {};
  if (raw) {
    try { parsed = JSON.parse(raw) || {}; } catch (e) { parsed = {}; }
  }
  const byWeek = parsed.byWeek && typeof parsed.byWeek === 'object' ? parsed.byWeek : {};
  return { key, fullLog: parsed, weekCompletedMap: byWeek[isoWeek] || {} };
}

/**
 * R39-05: Shared single source of truth feeding both buildWeeklyCheckInEmail() and evaluateGuidedRoutineSteps().
 * Guarantees identical ordered actions across email and Guided Routine, always placing blockers & non-OK system health first.
 */
function computeWeeklyActionList(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const asOfDate = _resolveNextStepDateIso(p.asOfDate);
  const menuLbl = (k, fb) => (typeof getMenuLabel === 'function' ? getMenuLabel(k, fb) : (fb || k));

  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const policyParams = p.policyParams || (typeof loadPolicyParams === 'function' ? loadPolicyParams(ss) : {});

  const evalNowIso = p.now || (p.asOfDate ? (String(p.asOfDate).length > 10 ? p.asOfDate : `${asOfDate}T12:00:00Z`) : undefined);
  const skipHealth = Boolean(
    p.skipHealthCheck !== undefined
      ? p.skipHealthCheck
      : (!p.health && !ss && !p.props && (p.skipAutoRecon === true || p.skipSpecIdCheck === true || p.useScriptProps === false))
  );
  const health = p.health || (skipHealth
    ? { status: 'OK', bannerBadge: 'GREEN', syncAgeHours: 0, checks: [] }
    : (typeof evaluateSystemHealthStatus === 'function'
      ? evaluateSystemHealthStatus({ ss, now: evalNowIso, props: p.props, accountsData: p.accountsData, installedTriggerHandlers: p.installedTriggerHandlers })
      : { status: 'OK', bannerBadge: 'GREEN', syncAgeHours: 0, checks: [] }));

  const conductor = p.conductor || (typeof evaluateOperatorNextSteps === 'function'
    ? evaluateOperatorNextSteps({
      ss,
      asOfDate,
      accounts,
      holdings,
      txns,
      prices: p.prices,
      quotes: p.quotes,
      policyParams,
      props: p.props,
      health,
      isPhase4Active: p.isPhase4Active,
      checkQuarterlyDrift: p.checkQuarterlyDrift,
      skipDecemberWindow: p.skipDecemberWindow,
      planningTaxYear: p.planningTaxYear,
      taxYear: p.taxYear,
      stagedWavePlan: p.stagedWavePlan,
      skipAutoRecon: p.skipAutoRecon !== undefined ? Boolean(p.skipAutoRecon) : Boolean(!ss && !holdings.some(h => h && h.reconciliationStatus === 'SHARE_MISMATCH_ALERT')),
      skipSpecIdCheck: p.skipSpecIdCheck !== undefined ? Boolean(p.skipSpecIdCheck) : Boolean(!ss && !p.props)
    })
    : { state: 'ALL_CLEAR_IDLE', headline: 'All Clear', blockers: [], actionableItems: [], steps: [], estimatedMinutes: 0 });

  const targetByCode = {
    T1_WRONG_LOT_ALERT: 'HOLDINGS_TABLE',
    PHASE_0_GATE_LOCKED: 'ACCOUNTS_TABLE',
    SHARE_OR_CASH_MISMATCH: 'HOLDINGS_TABLE',
    SELL_UNRECONCILED: 'HOLDINGS_TABLE',
    SPECID_90D_OVERDUE: 'ACCOUNTS_TABLE',
    TAX_PACK_MISSING_FOR_YEAR: 'STATUS_BANNER',
    SYSTEM_HEALTH_CRITICAL: 'STATUS_BANNER',
    SYSTEM_HEALTH_WARN: 'STATUS_BANNER'
  };

  const items = [];
  if (health && health.status && health.status !== 'OK') {
    const hLbl = menuLbl('HEALTH_AND_BACKUP', 'System health, reconciliation & backup');
    const failedChecks = (health.checks || []).filter(c => c && c.status && c.status !== 'OK').map(c => `${c.name}: ${c.metric}`).join('; ');
    items.push({
      stepId: 'BLOCKER_SYSTEM_HEALTH',
      code: 'SYSTEM_HEALTH_' + String(health.status).toUpperCase(),
      category: 'SAFETY_FIRST',
      isBlocker: true,
      emailText: `System health check flagged ${health.status} — Open [${hLbl}]`,
      deadline: 'Before next trade',
      routineTitle: `Safety Check First: System health check flagged ${health.status}`,
      plainSummary: failedChecks || `Run [${hLbl}] to review sync freshness, reconciliation, and backups before placing trades.`,
      timeEstimateMin: 3,
      targetKey: 'STATUS_BANNER',
      targetLabel: (CONFIG.NAMED_TARGETS && CONFIG.NAMED_TARGETS.STATUS_BANNER && CONFIG.NAMED_TARGETS.STATUS_BANNER.label) || 'Status Check',
      actionHandler: 'menuOpenHealthReconAndBackup',
      friendlyAccountName: 'System Health',
      item: null
    });
  }

  for (let i = 0; i < (conductor.blockers || []).length; i++) {
    const blk = conductor.blockers[i];
    const mLabel = blk.code === 'SPECID_90D_OVERDUE'
      ? menuLbl('CONFIRM_SPECID', 'Confirm brokerage SpecID settings')
      : menuLbl('COCKPIT', '⚡ Today');
    const blkHandler = blk.code === 'SHARE_OR_CASH_MISMATCH' || blk.code === 'SELL_UNRECONCILED'
      ? 'menuOpenActionCockpit'
      : (blk.code === 'SPECID_90D_OVERDUE' ? 'menuConfirmSpecIdAudit' : '');
    const tgtKey = targetByCode[blk.code] || 'STATUS_BANNER';
    items.push({
      stepId: 'BLOCKER_' + String(blk.code || (i + 1)),
      code: blk.code,
      category: 'SAFETY_FIRST',
      isBlocker: true,
      emailText: `${blk.title} — Open [${mLabel}]`,
      deadline: 'Before next trade',
      routineTitle: 'Safety Check First: ' + String(blk.title || 'Resolve Account Blocker'),
      plainSummary: Array.isArray(blk.steps) && blk.steps.length > 0 ? blk.steps.join(' ') : String(blk.fixWhere || ''),
      timeEstimateMin: 3,
      targetKey: tgtKey,
      targetLabel: (CONFIG.NAMED_TARGETS && CONFIG.NAMED_TARGETS[tgtKey] && CONFIG.NAMED_TARGETS[tgtKey].label) || 'Status Check',
      actionHandler: blkHandler,
      friendlyAccountName: String(blk.fixWhere || 'Account Safety'),
      item: null
    });
  }

  if (conductor.state === 'ACTION_DUE_TODAY') {
    const actList = conductor.actionableItems || [];
    for (let i = 0; i < actList.length; i++) {
      const item = actList[i];
      const amtStr = Math.round(item.deployableCash || 0).toLocaleString();
      const isWave = item.sourceType === 'STAGED_WAVE';
      if (isWave) {
        const isOverdue = item.actionMode === 'OVERDUE_VERIFY_FILLS';
        const sid = 'WAVE_' + String(item.waveNumber || item.targetTicker || (i + 1)).replace(/[^A-Za-z0-9_]/g, '_');
        items.push({
          stepId: sid,
          code: item.actionMode || 'STAGED_WAVE',
          category: 'STAGED_WAVE',
          isBlocker: false,
          emailText: isOverdue
            ? `Verify fills / remaining ${item.targetTicker} ($${amtStr}) via [Open Fill Recap] (Tab 09_Staged_Deployment_Plan)`
            : `Review staged wave ${item.targetTicker} ($${amtStr}) via [${menuLbl('GET_WAVE_ORDERS', "Get today's wave orders")}]`,
          deadline: isOverdue ? 'Verify before next trade' : (item.tradeDate || asOfDate),
          routineTitle: isOverdue
            ? `Verify Past-Due Wave (${String(item.targetTicker || 'Wave')} — $${amtStr} remaining)`
            : `Review Staged Wave (${String(item.targetTicker || 'ETF')} — $${amtStr})`,
          plainSummary: String(item.statusNote || 'Open Tab 09_Staged_Deployment_Plan Fill Recap.'),
          timeEstimateMin: 3,
          targetKey: 'OUT_STAGED_WAVES',
          targetLabel: 'Staged Wave Schedule',
          actionHandler: '',
          friendlyAccountName: String(item.accountId || item.targetTicker || 'Staged Wave'),
          item
        });
      } else {
        items.push({
          stepId: 'CASH_' + String(item.accountId || (i + 1)),
          code: 'INVEST_CASH',
          category: 'INVEST_CASH',
          isBlocker: false,
          emailText: `Deploy $${amtStr} settled cash in ${item.accountId} via [${menuLbl('GET_BUY_ORDERS', 'Get my buy orders')}] (10:00–11:30 AM ET)`,
          deadline: item.sourceType === 'DIVIDEND' ? 'Within 30 calendar days' : 'Within 5 business days',
          routineTitle: null,
          plainSummary: String(item.statusNote || 'Place the Limit buy order below between 10:00–11:30 AM ET.'),
          timeEstimateMin: 3,
          targetKey: 'OUT_INFLOW_QUEUE',
          targetLabel: 'Cash & Order Queue',
          actionHandler: '',
          item
        });
      }
    }
  } else if (conductor.state === 'REVIEW_WINDOW_OPEN') {
    const isDrift = String(conductor.headline || '').includes('REBALANCE');
    const isDec = !isDrift && asOfDate.slice(5, 7) === '12';
    const hasSolo = accounts.some(a => a && /SOLO|401K/i.test(String(a.accountId || '') + ' ' + String(a.accountName || ''))) ||
      String((p.householdConfig && p.householdConfig.employmentRegime) || '').toUpperCase() === 'SELF_EMPLOYED';
    const decEmailLbl = hasSolo
      ? menuLbl('YEAR_END_CHECKLIST', 'Year-end tax & Solo 401(k) checklist')
      : 'Year-end tax & retirement checklist';
    items.push({
      stepId: isDrift ? 'REVIEW_DRIFT' : 'REVIEW_DEC_TAX',
      code: isDrift ? 'REVIEW_DRIFT' : 'REVIEW_DEC_TAX',
      category: 'REVIEW',
      isBlocker: false,
      emailText: `${String(conductor.headline || '').replace(/^[^\w]+/, '')} — Open [${isDec ? decEmailLbl : menuLbl('CHECK_REBALANCE', 'Check portfolio balance & tax-free swaps')}]`,
      deadline: isDec ? `${asOfDate.slice(0, 4)}-12-31` : 'This week',
      routineTitle: isDrift ? 'Check Portfolio Balance & Tax-Free Rebalance' : 'Run Year-End Tax & Retirement Contribution Checklist',
      plainSummary: Array.isArray(conductor.steps) ? conductor.steps.join(' ') : String(conductor.headline || ''),
      timeEstimateMin: 8,
      targetKey: isDrift ? 'OUT_TICKETS_MONTHLY' : 'DASH_PORTFOLIO_TOTAL',
      targetLabel: isDrift ? 'Buy & Rebalance Orders' : 'Portfolio Overview',
      actionHandler: isDrift ? 'menuRunRebalanceCheck' : 'menuOpenDecemberTaxChecklist',
      friendlyAccountName: 'Portfolio Review',
      item: null
    });
  }

  let nextFutureWave = conductor.nextFutureWave || null;
  if (!nextFutureWave && p.stagedWavePlan && Array.isArray(p.stagedWavePlan.waves)) {
    const futureW = p.stagedWavePlan.waves
      .filter(w => w && !w.completed && w.status !== 'COMPLETED' && /^\d{4}-\d{2}-\d{2}/.test(String(w.tradeDate || '').trim()) && String(w.tradeDate).trim().slice(0, 10) > asOfDate)
      .sort((a, b) => String(a.tradeDate).localeCompare(String(b.tradeDate)))[0];
    if (futureW) {
      const fTrade = String(futureW.tradeDate).trim().slice(0, 10);
      nextFutureWave = {
        targetTicker: futureW.waveId || `WAVE_${futureW.wave || ''}`,
        tradeDate: fTrade,
        prepDate: futureW.prepDate || fTrade,
        daysAway: typeof _diffCalendarDaysIso === 'function' ? _diffCalendarDaysIso(asOfDate, fTrade) : null
      };
    }
  }

  return {
    asOfDate,
    health,
    conductor,
    items,
    nextFutureWave
  };
}

/**
 * Evaluates a calm, beginner-friendly, 1-step-at-a-time weekly routine checklist
 * backed by computeWeeklyActionList() + ISO-week completion memory (R39-05).
 */
function evaluateGuidedRoutineSteps(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const asOfDate = _resolveNextStepDateIso(p.asOfDate);
  const isoWeek = _getIsoWeekStamp(asOfDate);
  const policyParams = p.policyParams || (typeof loadPolicyParams === 'function' ? loadPolicyParams(ss) : {});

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

  const acctMap = {};
  for (const a of accounts) {
    if (a && a.accountId) acctMap[a.accountId] = a;
  }

  const logInfo = _readRoutineLogState(p, isoWeek);
  const doneMap = logInfo.weekCompletedMap || {};
  const nonEmptyHoldings = holdings.filter(h => h && (parseFloat(h.marketValue) || 0) > 0);

  let steps = [];
  let nextMilestoneText = '';

  if (nonEmptyHoldings.length === 0) {
    steps = [
      {
        stepId: 'SETUP_WIZARD',
        stepNumber: 1,
        category: 'ONBOARDING',
        status: doneMap.SETUP_WIZARD ? 'COMPLETED' : 'PENDING',
        title: 'Run the 3-Minute Guided Setup Wizard',
        plainSummary: 'Pick a simple 3-fund stock/bond mix, choose your brokerage, and tell Portfolio OS which retirement or HSA accounts can receive new deposits.',
        timeEstimateMin: 3,
        targetKey: 'ACCOUNTS_TABLE',
        targetLabel: 'Your Accounts List',
        actionHandler: 'menuOpenArchetypeSetupWizard',
        accountId: '',
        friendlyAccountName: 'Setup Wizard',
        deployableCash: 0,
        beginnerOrderCard: null,
        tooltipTermIds: ['ASSET_ALLOCATION', 'ETF_FUND', 'REBALANCE_ONLY']
      },
      {
        stepId: 'ADD_BALANCES',
        stepNumber: 2,
        category: 'ONBOARDING',
        status: doneMap.ADD_BALANCES ? 'COMPLETED' : 'PENDING',
        title: 'Enter Starting Account Balances (or Paste CSV)',
        plainSummary: 'Add your starting ETF or cash balances inside the Setup Wizard, paste a brokerage CSV in ⚡ Today, or turn on read-only SimpleFIN sync.',
        timeEstimateMin: 2,
        targetKey: 'HOLDINGS_TABLE',
        targetLabel: 'Your Investments & Tax Lots',
        actionHandler: '',
        accountId: '',
        friendlyAccountName: 'Investments Ledger',
        deployableCash: 0,
        beginnerOrderCard: null,
        tooltipTermIds: ['COST_BASIS', 'ACATS_TRANSFER']
      }
    ];
    nextMilestoneText = 'Once your balances are entered, Portfolio OS calculates your exact next deposit or rebalance move automatically.';
  } else {
    const weekly = computeWeeklyActionList({
      ss,
      asOfDate,
      now: p.now,
      accounts,
      holdings,
      txns,
      policyParams,
      props: p.props,
      accountsData: p.accountsData,
      installedTriggerHandlers: p.installedTriggerHandlers,
      isPhase4Active: p.isPhase4Active,
      skipDecemberWindow: p.skipDecemberWindow,
      planningTaxYear: p.planningTaxYear,
      taxYear: p.taxYear,
      prices: p.prices,
      quotes: p.quotes,
      stagedWavePlan: p.stagedWavePlan,
      health: p.health,
      wrongLot: p.wrongLot,
      recon: p.recon,
      specIdAudit: p.specIdAudit,
      skipAutoRecon: p.skipAutoRecon,
      skipSpecIdCheck: p.skipSpecIdCheck,
      skipHealthCheck: p.skipHealthCheck,
      useScriptProps: p.useScriptProps,
      checkQuarterlyDrift: p.checkQuarterlyDrift !== undefined ? Boolean(p.checkQuarterlyDrift) : true
    });
    const conductor = weekly.conductor;

    nextMilestoneText = (weekly.nextFutureWave && weekly.nextFutureWave.tradeDate)
      ? `Next scheduled wave: ${weekly.nextFutureWave.targetTicker} (${weekly.nextFutureWave.tradeDate})`
      : (conductor.steps && conductor.steps.length > 0 ? String(conductor.steps[conductor.steps.length - 1]) : 'Weekly automated checks run Monday mornings at 07:00 ET.');

    steps = (weekly.items || []).map((entry, idx) => {
      if (entry.isBlocker || entry.category === 'REVIEW') {
        return {
          stepId: entry.stepId,
          stepNumber: idx + 1,
          category: entry.category,
          status: doneMap[entry.stepId] ? 'COMPLETED' : 'PENDING',
          title: entry.routineTitle || entry.emailText,
          plainSummary: entry.plainSummary,
          timeEstimateMin: entry.timeEstimateMin || 3,
          targetKey: entry.targetKey || 'STATUS_BANNER',
          targetLabel: entry.targetLabel || 'Status Check',
          actionHandler: entry.actionHandler || '',
          accountId: '',
          friendlyAccountName: entry.friendlyAccountName || 'Account Safety',
          deployableCash: 0,
          beginnerOrderCard: null,
          tooltipTermIds: entry.category === 'REVIEW' ? ['REBALANCE_BANDS', 'ASSET_LOCATION'] : ['SPEC_ID', 'DRIP_OFF', 'WASH_SALE']
        };
      }
      const item = entry.item || {};
      const isWave = entry.category === 'STAGED_WAVE';
      const acctId = String(item.accountId || '');
      const reg = acctMap[acctId] || {};
      const friendlyAcct = reg.accountName ? `${reg.accountName} (${typeof maskAccountSuffix === 'function' ? maskAccountSuffix(reg.accountNumber || '', acctId) : acctId})` : (acctId || entry.friendlyAccountName || '');
      const cashVal = Math.max(0, parseFloat(item.deployableCash) || 0);
      let beginnerCard = null;
      if (!isWave && acctId && cashVal > 0 && typeof generateInlineCockpitOrderTicket === 'function') {
        try {
          const ticketRes = generateInlineCockpitOrderTicket({
            accountId: acctId,
            deployableCash: cashVal,
            accounts,
            holdings,
            txns,
            prices: p.prices,
            quotes: p.quotes,
            policyParams,
            isPhase4Active: p.isPhase4Active,
            ss
          });
          beginnerCard = ticketRes && ticketRes.beginnerCard ? ticketRes.beginnerCard : null;
        } catch (e) { beginnerCard = null; }
      }
      return {
        stepId: entry.stepId,
        stepNumber: idx + 1,
        category: entry.category,
        status: doneMap[entry.stepId] ? 'COMPLETED' : 'PENDING',
        title: entry.routineTitle || `Invest $${Math.round(cashVal).toLocaleString()} Waiting Cash in ${reg.accountName || acctId}`,
        plainSummary: entry.plainSummary,
        timeEstimateMin: 3,
        targetKey: entry.targetKey,
        targetLabel: entry.targetLabel,
        actionHandler: '',
        accountId: acctId,
        friendlyAccountName: friendlyAcct,
        tickerHint: String(item.targetTicker || '').split('(')[0].trim(),
        deployableCash: cashVal,
        beginnerOrderCard: beginnerCard,
        tooltipTermIds: ['LIMIT_ORDER', 'TRADING_WINDOW', 'WASH_SALE']
      };
    });
  }

  const totalSteps = steps.length;
  const completedCount = steps.filter(s => s.status === 'COMPLETED').length;
  const remainingSteps = steps.filter(s => s.status !== 'COMPLETED');
  const activeStep = remainingSteps.length > 0 ? remainingSteps[0] : null;
  const allCaughtUp = remainingSteps.length === 0;
  const progressPct = totalSteps === 0 ? 100 : Math.round((completedCount / totalSteps) * 100);
  const headline = allCaughtUp
    ? "🎉 You're all caught up for this week!"
    : `Step ${completedCount + 1} of ${totalSteps}: ${activeStep.title}`;

  const rawCheck = JSON.stringify({ headline, nextMilestoneText, steps: steps.map(s => ({ title: s.title, plainSummary: s.plainSummary, friendlyAccountName: s.friendlyAccountName })) });
  const piiAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(rawCheck) : { clean: true };
  const sfxAudit = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(rawCheck) : { clean: true };

  const hasOpenBlocker = steps.some(s => s.status !== 'COMPLETED' && s.category === 'BLOCKER');
  const hasOpenOrder = steps.some(s => s.status !== 'COMPLETED' && (s.category === 'INVEST_CASH' || s.category === 'STAGED_WAVE'));
  const hasOpenReview = steps.some(s => s.status !== 'COMPLETED' && s.category === 'REVIEW');
  const sessionStages = [
    { stage: 1, id: 'SYNC_FRESHNESS', label: 'Sync', status: nonEmptyHoldings.length > 0 ? 'DONE' : 'ACTION' },
    { stage: 2, id: 'SAFETY_BLOCKERS', label: 'Safety', status: hasOpenBlocker ? 'ACTION' : 'DONE' },
    { stage: 3, id: 'ORDERS_WAVES', label: 'Orders', status: hasOpenOrder ? 'ACTION' : 'DONE' },
    { stage: 4, id: 'AI_COPILOT', label: 'AI Review', status: hasOpenReview ? 'ACTION' : 'READY' },
    { stage: 5, id: 'GOVERNANCE_CLOSE', label: 'Close', status: allCaughtUp ? 'DONE' : 'PENDING' }
  ];
  const undoStatus = typeof previewLastAiProposalUndo === 'function'
    ? previewLastAiProposalUndo({ propsStore: p.propsStore || p.props })
    : { ok: false, available: false, remainingUndoCount: 0, summary: '' };

  return {
    isoWeek,
    asOfDate,
    totalSteps,
    completedCount,
    remainingCount: remainingSteps.length,
    progressPct,
    allCaughtUp,
    activeStep,
    steps,
    sessionStages,
    undoStatus,
    headline,
    nextMilestoneText,
    zeroPiiClean: Boolean(piiAudit.clean && sfxAudit.clean)
  };
}

/**
 * Records completion of a Guided Routine step for the current ISO week and logs to Tab 08 if present.
 */
function markGuidedRoutineStepDone(params) {
  const p = params || {};
  const stepId = String(p.stepId || '').trim();
  if (!stepId) throw new Error('markGuidedRoutineStepDone requires stepId.');
  const asOfDate = _resolveNextStepDateIso(p.asOfDate);
  const isoWeek = _getIsoWeekStamp(asOfDate);
  const logInfo = _readRoutineLogState(p, isoWeek);
  const nextLog = Object.assign({}, logInfo.fullLog || {});
  if (!nextLog.byWeek || typeof nextLog.byWeek !== 'object') nextLog.byWeek = {};
  if (!nextLog.byWeek[isoWeek] || typeof nextLog.byWeek[isoWeek] !== 'object') nextLog.byWeek[isoWeek] = {};
  nextLog.byWeek[isoWeek][stepId] = {
    stepId,
    completedAtIso: asOfDate,
    accountId: String(p.accountId || ''),
    ticker: String(p.ticker || ''),
    estDollars: parseFloat(p.estDollars) || 0
  };
  // Keep only last 8 ISO weeks to bound ScriptProperty size
  const weekKeys = Object.keys(nextLog.byWeek).sort();
  while (weekKeys.length > 8) {
    delete nextLog.byWeek[weekKeys.shift()];
  }
  const serialized = JSON.stringify(nextLog);
  if (p.propsStore && typeof p.propsStore === 'object') {
    p.propsStore[logInfo.key] = serialized;
  } else if (!__POS_UNIT_TEST_ISOLATION__ && p.useScriptProps !== false && typeof PropertiesService !== 'undefined') {
    PropertiesService.getScriptProperties().setProperty(logInfo.key, serialized);
  }

  if (p.accountId && (parseFloat(p.estDollars) || 0) > 0 && typeof recordPendingOrderPlacement === 'function') {
    if (!__POS_UNIT_TEST_ISOLATION__ || p.propsStore) {
      try {
        recordPendingOrderPlacement({
          accountId: p.accountId,
          ticker: p.ticker || 'ETF',
          estDollars: parseFloat(p.estDollars) || 0,
          propsStore: p.propsStore
        });
      } catch (e) { }
    }
  }

  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const govSh = ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null;
  if (govSh && typeof _getNextDecisionLogRow === 'function') {
    const nr = _getNextDecisionLogRow(govSh);
    govSh.getRange(nr, 1, 1, 7).setValues([[
      `LOG_RTN_${nr}`,
      asOfDate,
      'ROUTINE_STEP_COMPLETED',
      `Guided Routine step ${stepId} marked complete (${isoWeek})`,
      parseFloat(p.estDollars) || 0,
      0,
      'Guided Routine Runner'
    ]]);
  }

  return {
    ok: true,
    stepId,
    isoWeek,
    completedStepsInWeek: Object.keys(nextLog.byWeek[isoWeek]).length
  };
}

/**
 * Renders the 1-step-at-a-time Guided Routine sidebar HTML with progress bar,
 * "Take me there" named-range navigation, inline first-time trader order cards, and ? tooltips.
 */
function buildGuidedRoutineSidebarHtml(params) {
  const state = evaluateGuidedRoutineSteps(params || {});
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const cur = state.activeStep;
  const limitTip = (getPlainEnglishGlossary('LIMIT_ORDER').items[0] || {}).plainDefinition || 'A Limit order sets the max price per share you will pay.';
  const washTip = (getPlainEnglishGlossary('WASH_SALE').items[0] || {}).plainDefinition || 'Wait 30 days before rebuying an ETF sold at a tax loss.';
  const specTip = (getPlainEnglishGlossary('SPEC_ID').items[0] || {}).plainDefinition || 'Pick specific tax lots when selling so you never overpay taxes.';

  let activeCardHtml = '';
  if (state.allCaughtUp || !cur) {
    activeCardHtml = `
      <div style="background:#f0fdf4;border:1px solid #86efac;border-left:5px solid #16a34a;border-radius:6px;padding:12px;margin-bottom:10px;">
        <div style="font-size:14px;font-weight:bold;color:#14532d;">🎉 You're all caught up!</div>
        <div style="font-size:12px;color:#166534;margin-top:4px;">Zero urgent trades or fixes needed for <strong>${esc(state.isoWeek)}</strong>. You can close this spreadsheet safely.</div>
        <div style="font-size:11px;color:#334155;margin-top:8px;padding-top:6px;border-top:1px solid #bbf7d0;"><strong>Up Next:</strong> ${esc(scrubRawAccountNumbersInText(state.nextMilestoneText))}</div>
      </div>
    `;
  } else {
    const orderCardHtml = (cur.beginnerOrderCard && cur.beginnerOrderCard.html) ? cur.beginnerOrderCard.html : '';
    const safeAcct = scrubRawAccountNumbersInText(cur.accountId || '');
    const safeTkr = scrubRawAccountNumbersInText(cur.tickerHint || '');
    const actionBtnHtml = cur.actionHandler === 'menuOpenArchetypeSetupWizard'
      ? `<button onclick="google.script.run.menuOpenArchetypeSetupWizard()" style="font-size:11.5px;padding:6px 10px;background:#0f766e;color:#fff;border:none;border-radius:4px;cursor:pointer;font-weight:bold;">Open 3-Min Setup Wizard</button>`
      : (cur.actionHandler ? `<button onclick="runNamedHandler('${esc(cur.actionHandler)}')" style="font-size:11.5px;padding:6px 10px;background:#0f766e;color:#fff;border:none;border-radius:4px;cursor:pointer;font-weight:bold;">Open Tool</button>` : '');

    activeCardHtml = `
      <div style="border:1px solid #cbd5e1;border-left:5px solid #1b365d;border-radius:6px;padding:10px;background:#ffffff;margin-bottom:10px;">
        <div style="font-size:11px;font-weight:bold;color:#475569;text-transform:uppercase;">Step ${cur.stepNumber} of ${state.totalSteps} &bull; ~${cur.timeEstimateMin} min</div>
        <div style="font-size:13.5px;font-weight:bold;color:#0f172a;margin:4px 0;">${esc(scrubRawAccountNumbersInText(cur.title))}</div>
        <div style="font-size:11.5px;color:#334155;margin-bottom:8px;">${esc(scrubRawAccountNumbersInText(cur.plainSummary))}</div>
        ${orderCardHtml}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          <button onclick="doneStep('${esc(cur.stepId)}','${esc(safeAcct)}','${esc(safeTkr)}',${Number(cur.deployableCash || 0)})" style="font-size:11.5px;padding:6px 10px;background:#15803d;color:#fff;border:none;border-radius:4px;cursor:pointer;font-weight:bold;">&#10003; I did this &mdash; Next step</button>
          <button onclick="jumpTarget('${esc(cur.targetKey)}')" style="font-size:11.5px;padding:6px 10px;background:#e2e8f0;color:#0f172a;border:none;border-radius:4px;cursor:pointer;">Take me there</button>
          ${actionBtnHtml}
        </div>
      </div>
    `;
  }

  const allStepsListHtml = (state.steps || []).map(s => {
    const icon = s.status === 'COMPLETED' ? '&#9989;' : '&#11036;';
    return `<div style="font-size:11px;padding:3px 0;color:${s.status === 'COMPLETED' ? '#15803d' : '#334155'};">${icon} Step ${s.stepNumber}: ${esc(scrubRawAccountNumbersInText(s.title))}</div>`;
  }).join('') || '<div style="font-size:11px;color:#64748b;">No steps remaining this week.</div>';

  const stagePillsHtml = (state.sessionStages || []).map(st => {
    const bg = st.status === 'DONE' ? '#dcfce7' : (st.status === 'ACTION' ? '#fef3c7' : (st.status === 'READY' ? '#e0e7ff' : '#f1f5f9'));
    const fg = st.status === 'DONE' ? '#166534' : (st.status === 'ACTION' ? '#92400e' : (st.status === 'READY' ? '#3730a3' : '#64748b'));
    return `<span style="font-size:10px;padding:2px 5px;border-radius:10px;background:${bg};color:${fg};font-weight:bold;">${st.stage}.${esc(st.label)}</span>`;
  }).join('');
  const undoBarHtml = (state.undoStatus && state.undoStatus.available)
    ? `<div style="margin:6px 0;padding:6px;background:#fffbeb;border:1px solid #fcd34d;border-radius:4px;font-size:10.5px;color:#78350f;">
        <div><strong>Last AI Apply:</strong> ${esc(state.undoStatus.proposalKind || 'Proposal')} (${esc(state.undoStatus.logId || '')})</div>
        <button type="button" onclick="undoRoutineProposal()" style="margin-top:4px;font-size:10.5px;padding:3px 7px;background:#b45309;color:#fff;border:none;border-radius:3px;cursor:pointer;font-weight:bold;">&#8617; Undo Last AI Proposal (${state.undoStatus.remainingUndoCount || 1})</button>
      </div>`
    : '';

  const rawHtml = `
    <div id="routineRoot" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;padding:10px;color:#0f172a;font-size:12px;">
      <div style="background:#1b365d;color:#fff;padding:10px 12px;border-radius:6px;margin-bottom:8px;">
        <div style="font-size:14px;font-weight:bold;">&#9654; Portfolio OS Guided Routine</div>
        <div style="font-size:11px;opacity:0.9;">Week ${esc(state.isoWeek)} &bull; 5-Stage Session Flow</div>
      </div>

      <div style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;font-size:11px;color:#475569;margin-bottom:3px;">
          <span>${state.completedCount} of ${state.totalSteps} done</span>
          <strong>${state.progressPct}%</strong>
        </div>
        <div style="background:#e2e8f0;height:7px;border-radius:99px;overflow:hidden;">
          <div style="background:#16a34a;width:${state.progressPct}%;height:7px;"></div>
        </div>
        <div style="display:flex;gap:3px;flex-wrap:wrap;margin-top:5px;">${stagePillsHtml}</div>
      </div>

      ${activeCardHtml}
      ${undoBarHtml}

      <details style="margin-bottom:8px;border:1px solid #e2e8f0;border-radius:5px;padding:6px;background:#f8fafc;">
        <summary style="cursor:pointer;font-weight:bold;font-size:11.5px;color:#1e293b;">All steps this week (${state.totalSteps})</summary>
        <div style="margin-top:5px;">${allStepsListHtml}</div>
      </details>

      <details style="margin-bottom:8px;border:1px solid #e2e8f0;border-radius:5px;padding:6px;background:#f8fafc;">
        <summary style="cursor:pointer;font-weight:bold;font-size:11.5px;color:#1e293b;">? Quick plain-English help</summary>
        <div style="margin-top:5px;font-size:11px;color:#334155;">
          <p style="margin:3px 0;"><strong>Limit Order:</strong> ${esc(limitTip)}</p>
          <p style="margin:3px 0;"><strong>61-Day Wash Rule:</strong> ${esc(washTip)}</p>
          <p style="margin:3px 0;"><strong>Specific ID Lots:</strong> ${esc(specTip)}</p>
        </div>
      </details>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0;">
        <button onclick="google.script.run.menuOpenPlainEnglishGlossary()" style="font-size:11px;padding:5px 8px;background:#fff;color:#1b365d;border:1px solid #cbd5e1;border-radius:4px;cursor:pointer;flex:1;">Open Full Glossary</button>
        <button onclick="google.script.run.menuOpenActionCockpit()" style="font-size:11px;padding:5px 8px;background:#fff;color:#1b365d;border:1px solid #cbd5e1;border-radius:4px;cursor:pointer;flex:1;">See everything (⚡ Today)</button>
      </div>
      <div style="margin-top:5px;">
        <button type="button" onclick="copyRoutineSessionPrompt()" style="width:100%;font-size:11px;padding:5px 8px;background:#4338ca;color:#fff;border:none;border-radius:4px;cursor:pointer;font-weight:bold;">📋 Copy 10-Min AI Session Prompt</button>
      </div>
      <div id="jumpStatus" style="font-size:10.5px;color:#475569;margin-top:5px;"></div>
    </div>
    <script>
      function doneStep(stepId, acctId, tkr, amt) {
        google.script.run.withSuccessHandler(function(nextHtml) {
          document.body.innerHTML = nextHtml;
        }).routineMarkStepDone(stepId, acctId, tkr, amt);
      }
      function undoRoutineProposal() {
        var el = document.getElementById('jumpStatus');
        if (el) el.innerText = 'Reverting last applied AI proposal...';
        google.script.run.withSuccessHandler(function(nextHtml) {
          document.body.innerHTML = nextHtml;
        }).withFailureHandler(function(err) {
          if (el) el.innerText = 'Undo failed: ' + ((err && err.message) || String(err));
        }).routineUndoLastAiProposal();
      }
      function copyRoutineSessionPrompt() {
        var el = document.getElementById('jumpStatus');
        if (el) el.innerText = 'Building 10-min AI session prompt...';
        google.script.run.withSuccessHandler(function(txt) {
          if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function(){ if (el) el.innerText = '✓ Copied session prompt for Claude / ChatGPT / Gemini!'; }, function(){ if (el) el.innerText = 'Prompt ready in AI Copilot.'; });
          } else if (el) { el.innerText = 'Prompt generated.'; }
        }).withFailureHandler(function(err) {
          if (el) el.innerText = 'Prompt error: ' + ((err && err.message) || String(err));
        }).cockpitGenerateAiPrompt('NEXT_STEPS', 'FULL_HOUSEHOLD');
      }
      function jumpTarget(targetKey) {
        google.script.run.withSuccessHandler(function(res) {
          var el = document.getElementById('jumpStatus');
          if (el) el.innerText = res && res.ok ? ('Jumped to: ' + res.label) : 'Could not jump to target.';
        }).routineJumpToTarget(targetKey);
      }
      function runNamedHandler(fnName) {
        if (fnName === 'menuRunRebalanceCheck') google.script.run.menuRunRebalanceCheck();
        else if (fnName === 'menuOpenDecemberTaxChecklist') google.script.run.menuOpenDecemberTaxChecklist();
        else if (fnName === 'menuOpenHealthReconAndBackup') google.script.run.menuOpenHealthReconAndBackup();
      }
    </script>
  `;

  const html = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(rawHtml) : rawHtml;
  const leakAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  const sfxAudit = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(html) : { clean: true };

  return {
    html,
    state,
    zeroPiiClean: Boolean(leakAudit.clean && sfxAudit.clean && state.zeroPiiClean)
  };
}

/**
 * U8 (UX-08 / v3.9.0): Renders a searchable Plain-English Investing Glossary modal (Zero-PII).
 */
function renderPlainEnglishGlossaryHtml(query) {
  const res = getPlainEnglishGlossary(query, '');
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const cardsHtml = res.items.map(it => `
    <div class="glossary-item" data-search="${esc((it.term + ' ' + it.category + ' ' + it.plainDefinition + ' ' + it.whyItMatters).toLowerCase())}" style="border:1px solid #cbd5e1;border-left:4px solid #1b365d;border-radius:5px;padding:10px;margin-bottom:8px;background:#fff;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
        <strong style="font-size:13px;color:#0f172a;">${esc(it.term)}</strong>
        <span style="font-size:10.5px;background:#e2e8f0;color:#334155;padding:2px 6px;border-radius:99px;">${esc(it.category)}</span>
      </div>
      <div style="font-size:12px;color:#1e293b;margin-top:4px;">${esc(it.plainDefinition)}</div>
      <div style="font-size:11.5px;color:#0f766e;margin-top:4px;"><strong>Why Portfolio OS cares:</strong> ${esc(it.whyItMatters)}</div>
    </div>
  `).join('');

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;padding:12px;color:#0f172a;">
      <div style="background:#1b365d;color:#fff;padding:10px 14px;border-radius:6px;margin-bottom:10px;">
        <strong style="font-size:14px;">Plain-English Investing Glossary (${res.totalTerms} Key Concepts)</strong>
        <div style="font-size:11px;opacity:0.9;">No Wall Street jargon &mdash; filter any term shown in Portfolio OS</div>
      </div>
      <input id="glossSearch" type="text" value="${esc(query || '')}" oninput="filterGlossary()" placeholder="Search terms (e.g., limit order, wash sale, HSA, ACATS, SpecID)..." style="width:100%;box-sizing:border-box;padding:7px 10px;font-size:12px;border:1px solid #94a3b8;border-radius:4px;margin-bottom:10px;" />
      <div id="glossList">${cardsHtml}</div>
    </div>
    <script>
      function filterGlossary() {
        var q = (document.getElementById('glossSearch').value || '').toLowerCase().trim();
        var cards = document.querySelectorAll('.glossary-item');
        for (var i = 0; i < cards.length; i++) {
          var hay = cards[i].getAttribute('data-search') || '';
          cards[i].style.display = (!q || hay.indexOf(q) !== -1) ? 'block' : 'none';
        }
      }
    </script>
  `;

  const leakAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  const sfxAudit = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(html) : { clean: true };

  return {
    html,
    termCount: res.matchCount,
    zeroPiiClean: Boolean(leakAudit.clean && sfxAudit.clean)
  };
}

// =========================================================================
// UX-07: RFC 5545 DEADLINE CALENDAR FEED (.ICS) & OPT-IN GOOGLE CALENDAR SYNC
// UX-06: READ-ONLY OWNER-PRIVATE MOBILE CHECK-IN WEB APP (doGet)
// =========================================================================

/**
 * Generates an RFC 5545 `.ics` calendar feed covering Wave T-1/T0 dates, 5b deposit & 30d dividend clocks,
 * Day-31 wash-sale clears, § 6654 quarterly estimates, 90d SpecID audits, and Dec 31 / Jan 15 tax dates (UX-07).
 */
function generatePortfolioDeadlinesIcsFeed(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const asOfDate = _resolveNextStepDateIso(p.asOfDate);
  const yr = parseInt(asOfDate.slice(0, 4), 10) || 2026;
  const policyParams = p.policyParams || (typeof loadPolicyParams === 'function' ? loadPolicyParams(ss) : {});
  const isPhase4Active = p.isPhase4Active !== undefined
    ? Boolean(p.isPhase4Active)
    : Boolean(typeof getPolicyParam === 'function' ? getPolicyParam(policyParams, 'PHASE4_ACTIVE', false) : false);
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const mobileUrl = String(p.mobileWebAppUrl || (typeof getPolicyParam === 'function' ? getPolicyParam(policyParams, 'MOBILE_WEB_APP_URL', '') : '') || '').trim();
  const scrub = (t) => (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(t) : String(t || ''));
  const escIcs = (t) => scrub(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const parseIso = (iso) => {
    const dt = new Date(`${String(iso || '').slice(0, 10)}T12:00:00Z`);
    return isNaN(dt.getTime()) ? null : dt;
  };
  const addDaysIso = (iso, d) => {
    const dt = parseIso(iso);
    if (!dt) return iso;
    dt.setUTCDate(dt.getUTCDate() + d);
    return dt.toISOString().slice(0, 10);
  };
  const ymdCompact = (iso) => String(iso || '').slice(0, 10).replace(/-/g, '');
  const events = [];
  const addEvent = (uid, dateIso, title, description, category) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateIso || '').slice(0, 10))) return;
    const dStr = String(dateIso).slice(0, 10);
    const fullDesc = mobileUrl ? `${description}\nMobile Check-In: ${mobileUrl}` : description;
    events.push({
      uid,
      dateIso: dStr,
      category,
      summary: scrub(title),
      description: scrub(fullDesc)
    });
  };

  // 1. Staged Wave T-1 Prep & T0 Trade Dates
  if (isPhase4Active && typeof getStagedWaveDefinitions === 'function') {
    const waves = Array.isArray(p.waves) && p.waves.length > 0 ? p.waves : getStagedWaveDefinitions(accounts);
    const waveStatuses = (typeof evaluateStagedWaveStatuses === 'function')
      ? (evaluateStagedWaveStatuses(holdings, accounts).waves || waves)
      : waves;
    for (const w of waveStatuses) {
      if (!w || w.completed || !w.tradeDate || w.tradeDate < addDaysIso(asOfDate, -7)) continue;
      const tMinus1Iso = /^\d{4}-\d{2}-\d{2}/.test(String(w.prepDate || '')) ? String(w.prepDate).slice(0, 10) : addDaysIso(w.tradeDate, -1);
      addEvent(`pos-wave${w.wave}-tminus1-${tMinus1Iso}-portfolio-os`, tMinus1Iso,
        `Portfolio OS: Wave ${w.wave} T-1 Prep (< 4:00 PM ET)`,
        `Prep Step: Sell money-market/SWVXX funds and verify cash transfer before market close. Title: ${w.title}. Open [▶ Do my routine] or [Get today's wave orders].`,
        'WAVE_T_MINUS_1');
      addEvent(`pos-wave${w.wave}-t0-${String(w.tradeDate).slice(0, 10)}-portfolio-os`, w.tradeDate,
        `Portfolio OS: Wave ${w.wave} Trade Day (10:00-11:30 AM ET)`,
        `Place Limit orders only inside 10:00-11:30 AM ET window for ${w.title}. Check [Place now] vs [On hold] on Tab 09.`,
        'WAVE_T0');
    }
  }

  // 2. 5-Business-Day Deposit Clocks & 30-Day Dividend Clocks
  const queueRes = (typeof buildUnifiedInflowQueue === 'function')
    ? buildUnifiedInflowQueue({ ss, accounts, holdings, txns, isPhase4Active, policyParams, asOfDate, persistState: false })
    : { queueItems: [] };
  for (const q of (queueRes.queueItems || [])) {
    if (!q || !q.deadlineDate) continue;
    const dlIso = String(q.deadlineDate).slice(0, 10);
    if (q.sourceType === 'TAXABLE_CASH' || q.sourceType === 'NEW_DEPOSIT') {
      addEvent(`pos-cash-5b-${q.accountId}-${dlIso}-portfolio-os`, q.deadlineDate,
        `Portfolio OS: Deploy Waiting Cash in ${q.accountId} (5-BDay Clock)`,
        `Deploy $${Math.round(q.deployableCash || 0).toLocaleString()} settled cash via [Get my buy orders] during 10:00-11:30 AM ET.`,
        'DEPOSIT_5B_CLOCK');
    } else if (q.sourceType === 'DIV_SWEEP' || q.sourceType === 'DIVIDEND') {
      addEvent(`pos-div-30d-${q.accountId}-${dlIso}-portfolio-os`, q.deadlineDate,
        `Portfolio OS: Invest Dividend Cash in ${q.accountId} (30d Clock)`,
        `Deploy $${Math.round(q.deployableCash || 0).toLocaleString()} dividend cash into underweight ETF via Limit order.`,
        'DIVIDEND_30D_CLOCK');
    }
  }

  // 3. Day-31 Wash-Sale Clear Events
  for (const t of txns) {
    if (!t) continue;
    const tp = String(t.type || t.txnType || '').toUpperCase();
    if (tp === 'SELL_LOSS' && /^\d{4}-\d{2}-\d{2}/.test(String(t.tradeDate || ''))) {
      const clearIso = addDaysIso(String(t.tradeDate).slice(0, 10), 31);
      if (clearIso >= asOfDate) {
        addEvent(`pos-wash-clear-${t.ticker}-${clearIso}-portfolio-os`, clearIso,
          `Portfolio OS: Day-31 Wash Clear (${t.ticker})`,
          `30-day IRC § 1091 window for ${t.ticker} (sold ${String(t.tradeDate).slice(0, 10)}) expires today. Primary ticker purchases resume safely.`,
          'DAY31_WASH_CLEAR');
      }
    }
  }

  // 4. IRC § 6654 Quarterly Estimated Tax Dates
  [
    { iso: `${yr}-04-15`, label: 'Q1 Estimated Tax / IRA & HSA Contribution Deadline' },
    { iso: `${yr}-06-15`, label: 'Q2 IRC § 6654 Estimated Tax Due' },
    { iso: `${yr}-09-15`, label: 'Q3 IRC § 6654 Estimated Tax Due' },
    { iso: `${yr + 1}-01-15`, label: 'Q4 IRC § 6654 Estimated Tax Safe-Harbor Due' }
  ].forEach(d => {
    if (d.iso >= asOfDate) {
      addEvent(`pos-esttax-${d.iso}-portfolio-os`, d.iso,
        `Portfolio OS: ${d.label}`,
        'Run [Backdoor Roth & Q4 estimated-tax guard] to verify 110%/100%/90% safe-harbor coverage.',
        'ESTIMATED_TAX_6654');
    }
  });

  // 5. 90-Day Brokerage SpecID Audit Renewal
  const auditRes = (typeof getSpecIdAuditStatus === 'function')
    ? getSpecIdAuditStatus(p.props || null, asOfDate, p.accountsData)
    : { lastAuditDate: asOfDate };
  const lastAuditIso = /^\d{4}-\d{2}-\d{2}/.test(String(auditRes.lastAuditDate || '')) ? String(auditRes.lastAuditDate).slice(0, 10) : asOfDate;
  const specDueIso = addDaysIso(lastAuditIso, 90);
  addEvent(`pos-specid-90d-${specDueIso}-portfolio-os`, specDueIso,
    'Portfolio OS: 90-Day Brokerage SpecID & DRIP Settings Audit',
    'Verify Cost Basis = Specific Shares / Tax-Sensitive and DRIP = OFF at Fidelity/Schwab, then click [Confirm brokerage SpecID settings].',
    'SPECID_90D_AUDIT');

  // 6. Dec 31 Year-End & Jan 15 Tax Pack / New-Year Rollover Deadlines
  addEvent(`pos-dec31-${yr}-portfolio-os`, `${yr}-12-31`,
    `Portfolio OS: Year-End Tax Cutoff (${yr})`,
    'Complete Solo 401(k) pre-tax vs Roth election, IRA roll-in before Backdoor Roth, § 6654(g) IRA withholding catch-up, HSA top-up, and 0% LTCG/DAF review.',
    'DEC_31_TAX');
  addEvent(`pos-jan15-${yr + 1}-portfolio-os`, `${yr + 1}-01-15`,
    `Portfolio OS: Install ${yr + 1} Tax Pack & Q4 Est Tax Cutoff`,
    `Load taxpacks/${yr + 1}.json (OSS-05), confirm Q4 estimate paid, and run annual January policy review.`,
    'JAN_15_TAX');

  const dtStamp = `${ymdCompact(asOfDate)}T120000Z`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Portfolio OS//Deadlines Calendar Feed//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Portfolio OS Deadlines'
  ];
  for (const ev of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.uid}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${ymdCompact(ev.dateIso)}`,
      `DTEND;VALUE=DATE:${ymdCompact(addDaysIso(ev.dateIso, 1))}`,
      `SUMMARY:${escIcs(ev.summary)}`,
      `DESCRIPTION:${escIcs(ev.description)}`,
      `CATEGORIES:${ev.category}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  const icsContent = lines.join('\r\n') + '\r\n';
  const leakAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(icsContent) : { clean: true };

  return {
    asOfDate,
    eventCount: events.length,
    events,
    icsContent,
    zeroPiiClean: Boolean(leakAudit.clean),
    summary: `Generated RFC 5545 calendar feed with ${events.length} Portfolio OS deadline(s) (Zero-PII=${Boolean(leakAudit.clean)}).`
  };
}

/**
 * UX-07 Opt-In Google Calendar Writer (only creates events when optInConfirmed === true).
 */
function syncPortfolioDeadlinesToGoogleCalendar(params) {
  const p = params || {};
  if (!p.optInConfirmed) {
    return { synced: false, createdCount: 0, reason: 'OPT_IN_REQUIRED' };
  }
  const feed = p.feed || generatePortfolioDeadlinesIcsFeed(p);
  if (!feed.zeroPiiClean) {
    throw new Error('Calendar sync aborted by Zero-PII gate.');
  }
  if (typeof CalendarApp === 'undefined') {
    return { synced: false, createdCount: 0, eventCount: feed.eventCount, reason: 'CALENDAR_APP_UNAVAILABLE', feed };
  }
  const cal = CalendarApp.getDefaultCalendar();
  let createdCount = 0;
  for (const ev of feed.events) {
    const dt = new Date(`${ev.dateIso}T12:00:00Z`);
    const existing = cal.getEventsForDay(dt, { search: ev.summary });
    if (!existing || existing.length === 0) {
      cal.createAllDayEvent(ev.summary, dt, { description: ev.description });
      createdCount++;
    }
  }
  return { synced: true, createdCount, eventCount: feed.eventCount, summary: `Synced ${createdCount} new deadline event(s) to Google Calendar.` };
}

/**
 * Constant-time string comparison helper for token validation (R312-08).
 */
function constantTimeTokenEquals(a, b) {
  const sA = String(a === undefined || a === null ? '' : a);
  const sB = String(b === undefined || b === null ? '' : b);
  let diff = sA.length ^ sB.length;
  const maxLen = Math.max(sA.length, sB.length);
  for (let i = 0; i < maxLen; i++) {
    const codeA = i < sA.length ? sA.charCodeAt(i) : 0;
    const codeB = i < sB.length ? sB.charCodeAt(i) : 0;
    diff |= (codeA ^ codeB);
  }
  return diff === 0 && sA.length > 0;
}

/**
 * UX-06 Owner-Private Access Check for Read-Only Mobile Check-In Web App (`doGet`).
 * Fail-closed (R312-08): requires configured MOBILE_CHECKIN_TOKEN, constant-time token match,
 * and non-empty activeUserEmail matching ownerEmail.
 */
function checkMobileWebAppAccess(e, opts) {
  const o = opts || {};
  const evt = e || {};
  const reqToken = String((evt.parameter && (evt.parameter.token || evt.parameter.k)) || o.providedToken || '').trim();
  let configuredToken = String(o.configuredToken || '').trim();
  if (!configuredToken && o.propsStore && typeof o.propsStore === 'object') {
    configuredToken = String(o.propsStore.MOBILE_CHECKIN_TOKEN || '').trim();
  } else if (!configuredToken && !__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { configuredToken = String(PropertiesService.getScriptProperties().getProperty('MOBILE_CHECKIN_TOKEN') || '').trim(); } catch (err) { }
  }
  if (!configuredToken) {
    return { authorized: false, statusCode: 403, reason: 'TOKEN_NOT_CONFIGURED' };
  }
  if (!constantTimeTokenEquals(reqToken, configuredToken)) {
    return { authorized: false, statusCode: 403, reason: 'INVALID_OR_MISSING_TOKEN' };
  }
  const activeEmailRaw = o.activeUserEmail !== undefined
    ? o.activeUserEmail
    : (typeof Session !== 'undefined' && Session.getActiveUser ? Session.getActiveUser().getEmail() : '');
  const ownerEmailRaw = o.effectiveUserEmail !== undefined
    ? o.effectiveUserEmail
    : (typeof Session !== 'undefined' && Session.getEffectiveUser ? Session.getEffectiveUser().getEmail() : '');
  const activeEmail = String(activeEmailRaw || '').trim().toLowerCase();
  const ownerEmail = String(ownerEmailRaw || '').trim().toLowerCase();
  if (!activeEmail) {
    return { authorized: false, statusCode: 403, reason: 'ACTIVE_EMAIL_MISSING' };
  }
  if (!ownerEmail || activeEmail !== ownerEmail) {
    return { authorized: false, statusCode: 403, reason: 'OWNER_ONLY_ACCESS_REQUIRED' };
  }
  return { authorized: true, statusCode: 200, reason: 'OWNER_AUTHORIZED' };
}

/**
 * UX-06: Read-Only Owner-Private Mobile Check-In HTML Builder (`doGet` backend & preview).
 * Never places orders or mutates sheets; reuses computeWeeklyActionList() + limit-order copy cards + 4-signal Heartbeat.
 */
function buildMobileCheckInWebPageHtml(params) {
  const p = params || {};
  const access = checkMobileWebAppAccess(p.event, {
    configuredToken: p.configuredToken,
    providedToken: p.providedToken,
    propsStore: p.props,
    activeUserEmail: p.activeUserEmail,
    effectiveUserEmail: p.effectiveUserEmail
  });
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  if (!access.authorized) {
    return {
      authorized: false,
      statusCode: 403,
      readOnly: true,
      zeroPiiClean: true,
      html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body style="font-family:sans-serif;padding:24px;"><h2>403 Owner-Private Check-In</h2><p>Access denied (${esc(access.reason)}). Deploy as Owner-Only or supply the ScriptProperty token.</p></body></html>`
    };
  }

  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const asOfDate = _resolveNextStepDateIso(p.asOfDate);
  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const policyParams = p.policyParams || (typeof loadPolicyParams === 'function' ? loadPolicyParams(ss) : {});

  const weekly = (typeof computeWeeklyActionList === 'function')
    ? computeWeeklyActionList({
      ss,
      asOfDate,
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
      isPhase4Active: p.isPhase4Active,
      stagedWavePlan: p.stagedWavePlan,
      skipAutoRecon: p.skipAutoRecon,
      skipSpecIdCheck: p.skipSpecIdCheck
    })
    : { conductor: { state: 'ALL_CLEAR_IDLE', headline: 'All Clear' }, items: [], health: { checks: [] }, nextFutureWave: null };

  const emailView = (typeof buildWeeklyCheckInEmail === 'function')
    ? buildWeeklyCheckInEmail({
      ss,
      asOfDate,
      accounts,
      holdings,
      txns,
      prices: p.prices,
      quotes: p.quotes,
      policyParams,
      props: p.props,
      accountsData: p.accountsData,
      health: weekly.health,
      conductor: weekly.conductor,
      isPhase4Active: p.isPhase4Active,
      stagedWavePlan: p.stagedWavePlan,
      skipAutoRecon: p.skipAutoRecon,
      skipSpecIdCheck: p.skipSpecIdCheck,
      dryRun: true
    })
    : { heartbeatLine: 'Heartbeat: Active', actions: [] };

  let orderCardText = '';
  const cashItem = (weekly.items || []).find(it => it && it.item && it.item.accountId && (it.item.deployableCash || 0) > 0 && typeof generateInlineCockpitOrderTicket === 'function');
  if (cashItem) {
    try {
      const tkt = generateInlineCockpitOrderTicket({
        accountId: cashItem.item.accountId,
        deployableCash: cashItem.item.deployableCash,
        accounts,
        holdings,
        txns,
        prices: p.prices,
        quotes: p.quotes,
        policyParams,
        isPhase4Active: p.isPhase4Active,
        ss
      });
      orderCardText = tkt && tkt.copyPasteTicketText ? tkt.copyPasteTicketText : '';
    } catch (e) { orderCardText = ''; }
  }

  const stepItemsHtml = (weekly.items || []).map((it, idx) => `
    <div style="background:#fff;border:1px solid #cbd5e1;border-left:4px solid ${it.isBlocker ? '#dc2626' : '#1b365d'};border-radius:6px;padding:10px 12px;margin-bottom:8px;">
      <div style="font-size:13px;font-weight:bold;color:#0f172a;">${idx + 1}. ${esc(it.routineTitle || it.emailText)}</div>
      <div style="font-size:12px;color:#475569;margin-top:3px;">${esc(it.plainSummary || it.emailText)}</div>
      <div style="font-size:11px;color:#64748b;margin-top:3px;">Deadline: ${esc(it.deadline)}</div>
    </div>
  `).join('') || '<div style="background:#ecfdf5;border-left:4px solid #16a34a;padding:12px;border-radius:6px;font-size:13px;color:#14532d;"><strong>All Clear:</strong> No brokerage orders or fixes needed today.</div>';

  const ticketBoxHtml = orderCardText
    ? `<div style="margin-top:12px;background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:10px;">
         <div style="font-size:12px;font-weight:bold;color:#1b365d;margin-bottom:6px;">Limit Order Card (Copy for Brokerage App)</div>
         <pre id="mobTicket" style="white-space:pre-wrap;font-size:11.5px;background:#f8fafc;padding:8px;border-radius:4px;margin:0 0 8px 0;">${esc(orderCardText)}</pre>
         <button onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('mobTicket').innerText)" style="width:100%;padding:10px;background:#1b365d;color:#fff;border:none;border-radius:5px;font-size:13px;font-weight:bold;">Copy Limit Order Text</button>
       </div>`
    : '';

  const rawHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Portfolio OS Mobile Check-In</title>
</head>
<body style="margin:0;padding:12px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:520px;margin:0 auto;">
    <div style="background:#1b365d;color:#fff;padding:14px;border-radius:8px;margin-bottom:10px;">
      <div style="font-size:11px;opacity:0.85;text-transform:uppercase;">Portfolio OS v${esc(CONFIG.VERSION)} &bull; Read-Only Mobile Check-In (${esc(asOfDate)})</div>
      <div style="font-size:17px;font-weight:bold;margin-top:4px;">${esc((weekly.conductor && weekly.conductor.headline) || 'Status Check')}</div>
      <div style="font-size:11px;margin-top:6px;background:rgba(255,255,255,0.14);padding:4px 8px;border-radius:4px;">Safety Gate: READ-ONLY VIEW (No Automated Order Execution)</div>
    </div>
    ${stepItemsHtml}
    ${ticketBoxHtml}
    <div style="margin-top:10px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:6px;padding:9px 12px;font-size:11.5px;color:#1e1b4b;">
      ${esc(emailView.heartbeatLine)}
    </div>
  </div>
</body>
</html>`;

  const html = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(rawHtml) : rawHtml;
  const leakAudit = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  const sfxAudit = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(html) : { clean: true };

  return {
    authorized: true,
    statusCode: 200,
    readOnly: true,
    asOfDate,
    conductorState: weekly.conductor ? weekly.conductor.state : 'ALL_CLEAR_IDLE',
    actionCount: (weekly.items || []).length,
    heartbeatLine: emailView.heartbeatLine,
    orderCardText,
    html,
    zeroPiiClean: Boolean(leakAudit.clean && sfxAudit.clean)
  };
}

/**
 * LLM-10: Substitutes `{{fact:<id>}}` references deterministically from an EngineResult.facts[] list or lookup map.
 */
function renderFactRefsInText(templateText, factsOrMap) {
  const txt = String(templateText === undefined || templateText === null ? '' : templateText);
  const lookup = {};
  if (Array.isArray(factsOrMap)) {
    for (const f of factsOrMap) {
      if (f && f.id) {
        lookup[String(f.id)] = (f.formatted !== undefined && f.formatted !== null && String(f.formatted) !== '')
          ? String(f.formatted)
          : String(f.value !== undefined && f.value !== null ? f.value : '');
      }
    }
  } else if (factsOrMap && typeof factsOrMap === 'object') {
    for (const [k, v] of Object.entries(factsOrMap)) {
      if (v && typeof v === 'object' && v.value !== undefined) {
        lookup[k] = (v.formatted !== undefined && String(v.formatted) !== '') ? String(v.formatted) : String(v.value);
      } else if (v !== undefined && v !== null) {
        lookup[k] = String(v);
      }
    }
  }
  const resolvedFactIds = [];
  const unresolvedFactIds = [];
  const rendered = txt.replace(/\{\{\s*fact\s*:\s*([A-Za-z0-9_.-]+)\s*\}\}/g, (full, fId) => {
    if (Object.prototype.hasOwnProperty.call(lookup, fId)) {
      resolvedFactIds.push(fId);
      return lookup[fId];
    }
    unresolvedFactIds.push(fId);
    return full;
  });
  return {
    text: rendered,
    resolvedFactIds,
    unresolvedFactIds,
    allResolved: unresolvedFactIds.length === 0
  };
}

function _collectKnownGroundingValues(factsOrSnapshot, depth, seen) {
  const numSet = new Set();
  const strSet = new Set();
  const addNum = (n) => {
    if (!isFinite(n)) return;
    const abs = Math.abs(n);
    numSet.add(Number(abs.toFixed(4)).toString());
    numSet.add(abs.toFixed(2));
    numSet.add(String(Math.round(abs)));
  };
  const walk = (val, d) => {
    if (val === null || val === undefined || d > 7) return;
    if (typeof val === 'number') {
      addNum(val);
      return;
    }
    if (typeof val === 'string') {
      const s = val.trim();
      if (!s) return;
      if (/^\d{4}-\d{2}-\d{2}/.test(s)) strSet.add(s.slice(0, 10));
      const nums = s.match(/-?\d[\d,]*(?:\.\d+)?/g) || [];
      for (const raw of nums) {
        const cleaned = raw.replace(/,/g, '');
        if (/^\d{4}-\d{2}-\d{2}/.test(cleaned)) continue;
        const parsed = parseFloat(cleaned);
        if (!isNaN(parsed)) addNum(parsed);
      }
      return;
    }
    if (typeof val !== 'object') return;
    if (seen.has(val)) return;
    seen.add(val);
    if (Array.isArray(val)) {
      for (let i = 0; i < Math.min(val.length, 300); i++) walk(val[i], d + 1);
      return;
    }
    for (const k of Object.keys(val)) {
      walk(val[k], d + 1);
    }
  };
  walk(factsOrSnapshot, depth || 0);
  return { numSet, strSet };
}

/**
 * LLM-10: Verifies prose dollar amounts, share quantities, dates, and `{{fact:...}}` tags
 * against deterministic engine facts / snapshot values so hallucinated figures are caught before display.
 */
function verifyAnswerNumericGrounding(answerText, factsOrSnapshot) {
  const raw = String(answerText || '');
  const refCheck = Array.isArray(factsOrSnapshot)
    ? renderFactRefsInText(raw, factsOrSnapshot)
    : (factsOrSnapshot && Array.isArray(factsOrSnapshot.facts)
      ? renderFactRefsInText(raw, factsOrSnapshot.facts)
      : renderFactRefsInText(raw, factsOrSnapshot || {}));
  const txt = refCheck.text;
  const { numSet, strSet } = _collectKnownGroundingValues(factsOrSnapshot || {}, 0, new Set());
  // Exempt well-known static statutory section/tax-year constants that may appear in educational explanations
  [0, 1, 2, 3, 4, 5, 10, 15, 20, 30, 31, 60, 61, 63, 65, 70, 73, 75, 85, 86, 100, 121, 199, 219, 223, 246, 365, 400, 401, 402, 403, 408, 414, 415, 457, 1012, 1014, 1091, 2000, 2008, 2022, 2026, 2027, 6654, 8949].forEach(c => numSet.add(String(c)));

  const checkedTokens = [];
  const ungroundedTokens = [];
  const _checkNumTok = (tokStr) => {
    const clean = tokStr.replace(/[$,sh\s]/gi, '');
    const n = parseFloat(clean);
    if (isNaN(n)) return;
    checkedTokens.push(tokStr);
    const abs = Math.abs(n);
    const hit = numSet.has(Number(abs.toFixed(4)).toString()) || numSet.has(abs.toFixed(2)) || numSet.has(String(Math.round(abs)));
    if (!hit) ungroundedTokens.push(tokStr);
  };

  const dollarMatches = txt.match(/\$[0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?|\$[0-9]+(?:\.[0-9]+)?/g) || [];
  dollarMatches.forEach(_checkNumTok);

  const shareMatches = txt.match(/\b\d+(?:\.\d+)?\s*(?:sh|shares)\b/gi) || [];
  shareMatches.forEach(m => _checkNumTok(m.replace(/\s*(?:sh|shares)/gi, '')));

  const dateMatches = txt.match(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b/g) || [];
  for (const dt of dateMatches) {
    checkedTokens.push(dt);
    if (!strSet.has(dt)) ungroundedTokens.push(dt);
  }

  const grounded = refCheck.allResolved && ungroundedTokens.length === 0;
  return {
    grounded,
    renderedText: txt,
    resolvedFactIds: refCheck.resolvedFactIds,
    unresolvedFactIds: refCheck.unresolvedFactIds,
    ungroundedTokens,
    checkedTokens,
    retryPromptHint: grounded
      ? ''
      : `Rewrite without invented numbers/dates; cite exact {{fact:...}} values from facts[]. Unverified: ${refCheck.unresolvedFactIds.concat(ungroundedTokens).join(', ')}`
  };
}

/**
 * LLM-11: Teach-Once, Then Fade — persists per-concept open counts in ScriptProperties.CONCEPT_VIEW_COUNTS_JSON.
 */
function _readConceptViewMap(options) {
  const o = options || {};
  const key = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.CONCEPT_VIEW_COUNTS_JSON) || 'CONCEPT_VIEW_COUNTS_JSON';
  let raw = '';
  if (o.propsStore && o.propsStore[key] !== undefined) {
    raw = String(o.propsStore[key] || '');
  } else if (!__POS_UNIT_TEST_ISOLATION__ && o.useScriptProps !== false && typeof PropertiesService !== 'undefined') {
    try { raw = String(PropertiesService.getScriptProperties().getProperty(key) || ''); } catch (e) { raw = ''; }
  }
  let parsed = {};
  if (raw) {
    try { parsed = JSON.parse(raw) || {}; } catch (e) { parsed = {}; }
  }
  return { key, map: (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {} };
}

function getConceptFadeState(conceptId, options) {
  const id = String(conceptId || '').trim().toLowerCase();
  const { map } = _readConceptViewMap(options);
  const count = Math.max(0, parseInt(map[id], 10) || 0);
  const threshold = (options && parseInt(options.fadeAfter, 10)) || 3;
  return {
    conceptId: id,
    viewCount: count,
    faded: count >= threshold,
    fadeThreshold: threshold
  };
}

function recordConceptViewed(conceptId, options) {
  const o = options || {};
  const id = String(conceptId || '').trim().toLowerCase();
  const { key, map } = _readConceptViewMap(o);
  const nextCount = (parseInt(map[id], 10) || 0) + 1;
  map[id] = nextCount;
  const serialized = JSON.stringify(map);
  if (o.propsStore && typeof o.propsStore === 'object') {
    o.propsStore[key] = serialized;
  } else if (!__POS_UNIT_TEST_ISOLATION__ && o.useScriptProps !== false && typeof PropertiesService !== 'undefined') {
    try { PropertiesService.getScriptProperties().setProperty(key, serialized); } catch (e) { }
  }
  const threshold = (o && parseInt(o.fadeAfter, 10)) || 3;
  return {
    conceptId: id,
    viewCount: nextCount,
    faded: nextCount >= threshold,
    fadeThreshold: threshold
  };
}

/**
 * LLM-15: Deterministic Drawdown Coaching Mode grounded in written IPS MAX_DRAWDOWN_TRIGGER,
 * rebalance bands, Emergency Reserve cash runway, and closest historical crisis analog.
 */
function evaluateDrawdownCoachingState(params) {
  const p = params || {};
  const accounts = Array.isArray(p.accounts) ? p.accounts : [];
  const holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const policyParams = p.policyParams || {};
  const hh = p.householdConfig || (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG) || {};
  const maxTrigger = typeof getPolicyParam === 'function'
    ? parseFloat(getPolicyParam(policyParams, 'MAX_DRAWDOWN_TRIGGER', -0.35))
    : -0.35;

  let invMv = 0;
  let invBasis = 0;
  let emergCash = 0;
  for (const h of holdings) {
    if (!h) continue;
    const mv = Math.max(0, parseFloat(h.marketValue) || 0);
    const cb = Math.max(0, parseFloat(h.costBasis) || mv);
    const b = typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(h.taxBucket || 'Taxable') : (h.taxBucket || 'Taxable');
    const tkr = String(h.ticker || '').toUpperCase();
    if (b === 'Emergency_Reserve' || tkr === 'CASH_EMERG') {
      emergCash += mv;
    } else if (!tkr.startsWith('CASH')) {
      invMv += mv;
      invBasis += cb;
    }
  }
  const peakRef = Math.max(invMv, parseFloat(p.peakPortfolioUsd) || 0, invBasis);
  let drawdownPct = 0;
  if (p.simulatedDrawdownPct !== undefined && !isNaN(parseFloat(p.simulatedDrawdownPct))) {
    drawdownPct = parseFloat(p.simulatedDrawdownPct);
  } else if (peakRef > 0 && invMv < peakRef) {
    drawdownPct = (invMv - peakRef) / peakRef;
  }
  drawdownPct = Number(Math.min(0, drawdownPct).toFixed(4));

  let bandStatus = 'IN_BAND';
  let bandBreachedLow = false;
  if (holdings.length > 0 && typeof evaluateQuarterlyRebalance === 'function') {
    try {
      const reb = evaluateQuarterlyRebalance(holdings, accounts, { policyParams, ss: p.ss });
      if (reb) {
        bandStatus = reb.bandStatus || reb.status || 'IN_BAND';
        const eqWt = parseFloat(reb.equityWeight);
        const tgtEq = parseFloat(typeof getPolicyParam === 'function' ? getPolicyParam(policyParams, 'TARGET_EQUITY_WT', 0.70) : 0.70);
        const absBand = parseFloat(typeof getPolicyParam === 'function' ? getPolicyParam(policyParams, 'ABS_ASSET_CLASS_BAND', 0.05) : 0.05);
        if (!isNaN(eqWt) && eqWt < (tgtEq - absBand)) bandBreachedLow = true;
      }
    } catch (e) { }
  }

  const annualSpend = Math.max(12000, parseFloat(hh.annualSpendingNeedUsd) || 96000);
  const emergencyRunwayMonths = Number(((emergCash / annualSpend) * 12).toFixed(1));
  const absDd = Math.abs(drawdownPct);
  let historicalAnalog = 'Mild Correction (-10% to -15%) — Keep steady monthly cash deployment';
  if (absDd >= 0.30) {
    historicalAnalog = '2008 Global Financial Crisis / Severe Stress (-30% to -45% portfolio analog) — Conduct written IPS review & zero panic equity selling';
  } else if (absDd >= 0.18) {
    historicalAnalog = '2022 Inflation/Rate Shock or 2000 Dot-Com Analog (-18% to -30%) — Harvest taxable losses cleanly via partner ETFs & rebalance in Qualified';
  }

  const breachWrittenTrigger = drawdownPct <= maxTrigger;
  const active = Boolean(absDd >= 0.10 || bandBreachedLow || breachWrittenTrigger);
  const severity = breachWrittenTrigger ? 'WRITTEN_REVIEW_TRIGGERED' : (absDd >= 0.18 ? 'ELEVATED_COACHING' : (active ? 'MODERATE_COACHING' : 'CALM'));

  const ipsMandateSummary = active
    ? `Drawdown is ${(drawdownPct * 100).toFixed(1)}% vs your written IPS review trigger (${(maxTrigger * 100).toFixed(1)}%). Band: ${bandStatus}. Emergency runway: ${emergencyRunwayMonths} months ($${Math.round(emergCash).toLocaleString()}). Hold course—deploy arriving cash into underweight equities and rebalance tax-free inside Qualified accounts first.`
    : `Markets calm (${(drawdownPct * 100).toFixed(1)}% vs ${(maxTrigger * 100).toFixed(1)}% IPS review trigger). Stay on normal monthly & dividend cadence.`;

  return {
    active,
    severity,
    drawdownPct: Number((drawdownPct * 100).toFixed(2)),
    drawdownRatio: drawdownPct,
    ipsMaxDrawdownTriggerPct: Number((maxTrigger * 100).toFixed(1)),
    breachWrittenTrigger,
    bandStatus,
    bandBreachedLow,
    emergencyReserveUsd: Number(emergCash.toFixed(2)),
    emergencyRunwayMonths,
    historicalAnalog,
    ipsMandateSummary,
    allowedPolicyActions: [
      'Direct monthly CASH_CONTRIB & CASH_SETTLE dividends into underweight equity ETFs per 5-Tier Waterfall',
      'Execute zero-tax Qualified account bond-to-equity swaps inside IRA/401(k)/HSA if equity weight breaches lower band',
      'Harvest qualifying > -5% taxable losses via Primary/Secondary Partners while honoring 61-day Wash-Sale Firewall'
    ],
    prohibitedPanicActions: [
      'Never panic-liquidate core equities into cash outside written IPS bands',
      'Never enable automatic DRIP or turn off SpecID lot selection during volatile sessions'
    ],
    conceptIds: ['drawdown_coaching', 'rebalance_bands', 'crisis_stress_test']
  };
}
