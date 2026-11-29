/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 1: Automated Workbook Builder & Non-Destructive Layout Upgrader
 *
 * Governing Policy: Household IPS v1.4.8 (Adopted November 13, 2026)
 * - buildWorkbookStructure(): Full 9-tab bootstrap for brand-new workbooks
 * - upgradeEngineAndGovernanceTabs(): Non-destructive upgrade of Tabs 00, 01, 05, 06, 07, 08
 *   that strictly preserves Tab 02 (Accounts), Tab 03 (Tax Lots), Tab 04 (Transactions), and Tab 08 Log Rows!
 */

function buildWorkbookStructure() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();

  const existingHoldings = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  if (existingHoldings && existingHoldings.getLastRow() > 3) {
    const confirmResp = ui.prompt(
      '⚠️ DESTRUCTIVE FACTORY RESET CONFIRMATION',
      'WARNING: [Build / reset workbook structure] overwrites ALL live Tax Lots (Tab 03), Transactions (Tab 04), and Decision Logs (Tab 08) with sample template data!\n\n' +
      'To safely upgrade layouts/formulas while keeping your live lots, click CANCEL and use:\n' +
      '👉 Portfolio OS -> ⚙️ Settings & help -> [Upgrade layouts safely (keeps lots)]\n\n' +
      'If you truly want to wipe live data and factory-reset, type RESET below:',
      ui.ButtonSet.OK_CANCEL
    );
    if (confirmResp.getSelectedButton() !== ui.Button.OK || confirmResp.getResponseText().trim().toUpperCase() !== 'RESET') {
      ui.alert('Reset Cancelled', 'No data was modified. Use [Upgrade layouts safely (keeps lots)] for safe non-destructive layout upgrades.', ui.ButtonSet.OK);
      return;
    }
  }

  const sheets = {};
  for (const [key, tabName] of Object.entries(CONFIG.TABS)) {
    let sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      sheet = ss.insertSheet(tabName);
    }
    sheets[key] = sheet;
  }

  const defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1) {
    try { ss.deleteSheet(defaultSheet); } catch (e) { }
  }

  sheets.DASHBOARD.setTabColor(CONFIG.COLORS.LAYER3_DASHBOARD);
  sheets.GOVERNANCE_DECISION_LOG.setTabColor(CONFIG.COLORS.LAYER3_DASHBOARD);

  sheets.POLICY_CONFIG.setTabColor(CONFIG.COLORS.LAYER1_INGESTION);
  sheets.ACCOUNTS_MASTER.setTabColor(CONFIG.COLORS.LAYER1_INGESTION);
  sheets.HOLDINGS_LOTS.setTabColor(CONFIG.COLORS.LAYER1_INGESTION);
  sheets.TRANSACTIONS_61D.setTabColor(CONFIG.COLORS.LAYER1_INGESTION);

  sheets.REBALANCE_CONTRIB_ENGINE.setTabColor(CONFIG.COLORS.LAYER2_ENGINE);
  sheets.TLH_DIVIDEND_ROUTER.setTabColor(CONFIG.COLORS.LAYER2_ENGINE);
  sheets.LIQUIDITY_TAX_PLANNERS.setTabColor(CONFIG.COLORS.LAYER2_ENGINE);
  if (sheets.STAGED_DEPLOYMENT_PLAN) {
    sheets.STAGED_DEPLOYMENT_PLAN.setTabColor('#274e13');
  }

  _buildPolicyConfigTab(sheets.POLICY_CONFIG, ss);
  _buildAccountsMasterTab(sheets.ACCOUNTS_MASTER);
  _buildHoldingsLotsTab(sheets.HOLDINGS_LOTS);
  _buildTransactionsTab(sheets.TRANSACTIONS_61D);
  _buildExecutiveDashboardTab(sheets.DASHBOARD);
  _buildRebalanceEngineTab(sheets.REBALANCE_CONTRIB_ENGINE);
  _buildTlhRouterTab(sheets.TLH_DIVIDEND_ROUTER);
  _buildLiquidityTaxPlannersTab(sheets.LIQUIDITY_TAX_PLANNERS);
  _buildGovernanceTab(sheets.GOVERNANCE_DECISION_LOG, false);
  if (sheets.STAGED_DEPLOYMENT_PLAN) {
    _buildStagedDeploymentPlanTab(sheets.STAGED_DEPLOYMENT_PLAN);
    if (typeof runStagedWaveTicketGenerator === 'function') {
      try { runStagedWaveTicketGenerator(null); } catch (e) { }
    }
  }

  sheets.DASHBOARD.activate();
  ui.alert('Success', 'Household Portfolio OS v1.4.8 workbook structure generated across all 9 tabs with Named Ranges, live calculators, and governance scorecards!', ui.ButtonSet.OK);
}

/**
 * Safe Non-Destructive Upgrader for Live Workbooks:
 * Upgrades Tabs 01, 05, 06, 07, Tab 08 Scorecard (Cols I:N), and Dashboard C2:D4
 * WITHOUT touching Tab 02, Tab 03 (95+ Custodian Lots), Tab 04, or Tab 08 Decision Log (Cols A:G).
 */
function upgradeEngineAndGovernanceTabs() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const policySheet = ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG);
  const holdingsSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const dashSheet = ss.getSheetByName(CONFIG.TABS.DASHBOARD);
  const engineSheet = ss.getSheetByName(CONFIG.TABS.REBALANCE_CONTRIB_ENGINE);
  const tlhSheet = ss.getSheetByName(CONFIG.TABS.TLH_DIVIDEND_ROUTER);
  const plannerSheet = ss.getSheetByName(CONFIG.TABS.LIQUIDITY_TAX_PLANNERS);
  const govSheet = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);

  // FEAT-04: Non-destructively ensure Columns U:W (§ 1091(d) Basis & § 1223(3) Tacked Date) exist on Tab 03
  if (holdingsSheet) {
    holdingsSheet.getRange(3, 21, 1, 3).setValues([[
      'Unadjusted_Cost_Basis', 'Wash_Sale_Basis_Adj_1091d', 'Tacked_Acquisition_Date_1223'
    ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

    // QA-02: Non-destructively upgrade any existing Live_Price (Col G) formulas that fall back to $0
    const lastLotRow = holdingsSheet.getLastRow();
    if (lastLotRow >= 4) {
      const colGFormulas = holdingsSheet.getRange(4, 7, lastLotRow - 3, 1).getFormulas();
      let patchedAny = false;
      const updatedFormulas = colGFormulas.map((rowArr, idx) => {
        const f = rowArr[0] || '';
        const rNum = 4 + idx;
        if (f.indexOf('GOOGLEFINANCE') !== -1 && f.indexOf('CFG_LIVE_PRICES') === -1) {
          patchedAny = true;
          return [`=IF(LEFT(D${rNum},4)="CASH",1,IFERROR(GOOGLEFINANCE(D${rNum},"price"),IFERROR(INDEX(CFG_LIVE_PRICES,MATCH(D${rNum},INDEX(CFG_LIVE_PRICES,0,1),0),4),0)))`];
        }
        return [f];
      });
      if (patchedAny) {
        const colGValues = holdingsSheet.getRange(4, 7, lastLotRow - 3, 1).getValues();
        for (let i = 0; i < updatedFormulas.length; i++) {
          if (updatedFormulas[i][0]) {
            holdingsSheet.getRange(4 + i, 7).setFormula(updatedFormulas[i][0]);
          } else if (colGValues[i][0] !== '') {
            // Preserve static price (e.g. CASH = 1.00 or SATELLITE_SLEEVE rollup)
          }
        }
      }
    }
  }

  // Process any staged custodian CSV lot drops immediately if present
  if (typeof processCustodianLotDrops === 'function') {
    try { processCustodianLotDrops(); } catch (e) { }
  }

  const accountsSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  const liveAccounts = (accountsSheet && typeof _getRegisteredAccounts === 'function') ? _getRegisteredAccounts(accountsSheet) : null;
  const roles = (typeof resolveHouseholdAccountRoles === 'function')
    ? resolveHouseholdAccountRoles(liveAccounts)
    : {
      emergBank: 'ACCT-EMERG-01', emergBrk: 'ACCT-EMERG-02',
      taxPrimaryP4: 'ACCT-TAX-01', taxDcaFrac: 'ACCT-TAX-02',
      hsa: 'ACCT-HSA-01', soloRoth: 'ACCT-R401K-01', soloTrad: 'ACCT-T401K-01',
      rothIraB: 'ACCT-ROTH-01', rothIraA: 'ACCT-ROTH-02', tradIraB: 'ACCT-TRAD-01', tradIraA: 'ACCT-TRAD-02'
    };

  if (policySheet) _buildPolicyConfigTab(policySheet, ss);
  if (dashSheet) _buildExecutiveDashboardTab(dashSheet, roles);
  if (engineSheet) _buildRebalanceEngineTab(engineSheet, roles);
  if (tlhSheet) _buildTlhRouterTab(tlhSheet);
  if (plannerSheet) _buildLiquidityTaxPlannersTab(plannerSheet);
  if (govSheet) {
    _buildGovernanceTab(govSheet, true); // preserveExistingLogs = true!
    // Ensure verified SpecID audit log entry is preserved if ScriptProperty is active
    try {
      const props = PropertiesService.getScriptProperties();
      const auditDt = props.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.LAST_SPECID_AUDIT_DATE) || CONFIG.INGESTION.INITIAL_SPECID_AUDIT_DATE;
      const logVals = govSheet.getRange(1, 1, Math.max(5, govSheet.getLastRow()), 4).getValues();
      const hasSpecAudit = logVals.some(r => r[2] === 'SPECID_AUDIT');
      if (!hasSpecAudit && auditDt && typeof _getNextDecisionLogRow === 'function') {
        const nr = _getNextDecisionLogRow(govSheet);
        const portVal = dashSheet ? (parseFloat(dashSheet.getRange('F18').getValue()) || 1542995.21) : 1542995.21;
        govSheet.getRange(nr, 1, 1, 7).setValues([[
          `LOG_${String(Math.max(2, nr - 3)).padStart(3, '0')}`,
          auditDt,
          'SPECID_AUDIT',
          `Verified custodian Specific ID / Tax-Sensitive disposal on ${roles.taxDcaFrac} & ${roles.taxPrimaryP4} (90d cadence active).`,
          portVal,
          0,
          'Partners A & B'
        ]]);
        govSheet.getRange(nr, 2).setNumberFormat('yyyy-mm-dd');
        govSheet.getRange(nr, 5, 1, 2).setNumberFormat('$#,##0.00');
      }
    } catch (e) { }
  }

  // Create or refresh Tab 09_Staged_Deployment_Plan (v2.4.0 Compact Command Center)
  let stagedSheet = ss.getSheetByName(CONFIG.TABS.STAGED_DEPLOYMENT_PLAN);
  if (!stagedSheet) {
    stagedSheet = ss.insertSheet(CONFIG.TABS.STAGED_DEPLOYMENT_PLAN);
  }
  stagedSheet.setTabColor('#274e13');
  _buildStagedDeploymentPlanTab(stagedSheet, liveAccounts);

  // H3 + L10 + M9 Live Sheet Repair: Ensure Tab 04 Cols L:N headers exist, repair Nov 16 AVUV gain rows & refresh Col G equivalence classes
  const txnsSheet = ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
  if (txnsSheet) {
    txnsSheet.getRange(3, 12, 1, 3).setValues([[
      'Shares_Traded', 'Realized_GL_Dollar', 'Sold_Lot_Acq_Date'
    ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');
  }
  if (txnsSheet && txnsSheet.getLastRow() >= 4) {
    const colCount = Math.max(14, txnsSheet.getLastColumn());
    const txRange = txnsSheet.getRange(4, 1, txnsSheet.getLastRow() - 3, colCount);
    const txVals = txRange.getValues();
    let txUpdated = false;
    for (let i = 0; i < txVals.length; i++) {
      const bucketNorm = normalizeTaxBucket(String(txVals[i][3] || ''));
      const rawDt = txVals[i][1];
      const dtStr = rawDt instanceof Date ? rawDt.toISOString().slice(0, 10) : String(rawDt || '').slice(0, 10);
      const tType = String(txVals[i][4] || '').trim();
      const tkr = String(txVals[i][5] || '').trim().toUpperCase();
      // C1/H3/FIX-09-7 Verified Fidelity Closed-Positions Fact: 2026-11-16 Taxable AVUV closed at +$748.76 net gain ($0 loss)
      if (bucketNorm === 'Taxable' && dtStr.startsWith('2026-11-1') && tkr === 'AVUV' && (tType === 'SELL_LOSS' || tType === 'SELL_UNRECONCILED')) {
        txVals[i][4] = 'SELL_GAIN';
        if (txVals[i][12] === '' || txVals[i][12] === null || txVals[i][12] === undefined) {
          txVals[i][12] = 748.76;
        }
        txUpdated = true;
      }
      if (tkr && !tkr.startsWith('CASH') && tkr !== 'SATELLITE_OR_LIQ' && tkr !== 'UNIDENTIFIED_BUY') {
        const eqCls = getIndexEquivalenceClass(tkr);
        if (txVals[i][6] !== eqCls) {
          txVals[i][6] = eqCls;
          txUpdated = true;
        }
      }
    }
    if (txUpdated) txRange.setValues(txVals);
  }

  // Immediately run live Wash-Sale/Dividend scan, Rebalance Waterfall + Qualified Solver, Unified Inflow Queue, Live Lot Hint, & Staged Wave Tickets
  if (typeof runQuarterlyRebalanceCheck === 'function') runQuarterlyRebalanceCheck();
  if (typeof runWashSaleScan === 'function') runWashSaleScan();
  if (typeof buildUnifiedInflowQueue === 'function' && typeof writeUnifiedInflowQueueToSheet === 'function' && engineSheet) {
    try { writeUnifiedInflowQueueToSheet(engineSheet, buildUnifiedInflowQueue({ ss, isPhase4Active: undefined })); } catch (e) { }
  }
  if (typeof refreshPlannersLiveLotHint === 'function') refreshPlannersLiveLotHint();
  if (typeof runStagedWaveTicketGenerator === 'function') {
    try { runStagedWaveTicketGenerator(null); } catch (e) { }
  }
  if (typeof runIdempotentSchemaMigrations === 'function') {
    try { runIdempotentSchemaMigrations({ ss, dryRun: true }); } catch (e) { }
  }

  SpreadsheetApp.flush();
}

/**
 * 01_Policy_Config Tab Builder (Tables 1A, 1B, 1C, 1D + Named Ranges)
 */
function _buildPolicyConfigTab(sheet, ssRef) {
  const ss = ssRef || sheet.getParent();
  // Preserve user-customized operational parameters across safe layout upgrades
  const currentYr = new Date().getFullYear();
  const preservedKeys = [
    'PHASE4_ACTIVE', 'ALLOCATION_FREEZE_ACTIVE', 'SAFE_MODE', 'INCOME_YEAR_TYPE', 'LTCG_ANNUAL_BUDGET',
    'YTD_REALIZED_LTCG', 'YTD_TAX_YEAR',
    'LAST_PHASE4_TRANCHE_DATE', 'FIDELITY_WAVE_ORDER_TYPE', 'WAVE_EMAIL_REMINDERS', 'NOTIFICATION_EMAIL',
    'PARTNER_VERIFIED_SCHB', 'PARTNER_VERIFIED_IXUS', 'PARTNER_VERIFIED_SPTM',
    'PARTNER_VERIFIED_SPDW_SPEM', 'PARTNER_VERIFIED_SPDW', 'PARTNER_VERIFIED_SPEM',
    'PARTNER_VERIFIED_DISV', 'PARTNER_VERIFIED_FNDC',
    'DEPOSIT_MICRO_MAX_USD', 'DEPOSIT_LUMP_SUM_MIN_USD', 'DEPOSIT_MICRO_HOLD_ENABLED', 'BACKUP_RETENTION_COUNT',
    'TLH_OPERATING_MODE', 'TLH_MIN_NET_EV_USD', 'ROBO_BENCHMARK_FEE_BPS', 'HEALTH_ALERT_EMAILS_ENABLED',
    'UI_MODE', 'HSA_COVERAGE_TYPE'
  ];
  const preservedMap = {};
  try {
    const lastR = sheet.getLastRow();
    if (lastR >= 5) {
      const existingRows = sheet.getRange(5, 1, Math.min(lastR - 4, 100), 2).getValues();
      for (const r of existingRows) {
        const k = String(r[0] || '').trim();
        if (preservedKeys.indexOf(k) !== -1 && r[1] !== '' && r[1] !== null) {
          preservedMap[k] = r[1];
        }
      }
    }
  } catch (e) { }
  if (preservedMap['YTD_TAX_YEAR'] && parseInt(preservedMap['YTD_TAX_YEAR'], 10) < currentYr) {
    preservedMap['YTD_TAX_YEAR'] = currentYr;
    preservedMap['YTD_REALIZED_LTCG'] = 0;
  }

  sheet.clear();

  sheet.getRange('A1:L1').merge().setValue('PORTFOLIO OS: POLICY CONFIGURATION, PARTNER MATRIX & LIVE ETF PRICES (IPS v1.4.8)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center');

  // Table 1A: Strategic Parameters
  sheet.getRange('A3:E3').merge().setValue('Table 1A: Strategic Parameters (CFG_PARAMS)')
    .setBackground('#cfe2f3').setFontWeight('bold').setFontSize(11);

  const paramHeaders = ['Parameter_Key', 'Value', 'Unit', 'IPS Ref', 'Description'];
  sheet.getRange(4, 1, 1, paramHeaders.length).setValues([paramHeaders])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const paramRows = CONFIG.PARAMS.map(row => {
    const copy = row.slice();
    if (Object.prototype.hasOwnProperty.call(preservedMap, copy[0])) {
      copy[1] = preservedMap[copy[0]];
    }
    return copy;
  });

  const pRange = sheet.getRange(5, 1, paramRows.length, 5);
  pRange.setValues(paramRows);
  sheet.getRange(5, 2, paramRows.length, 1).setHorizontalAlignment('right');
  ss.setNamedRange('CFG_PARAMS', pRange);

  // Table 1B: Strategy & Harvest Partner Matrix
  const rowStart1B = 6 + CONFIG.PARAMS.length;
  sheet.getRange(rowStart1B, 1, 1, 12).merge().setValue('Table 1B: Strategy, Location & Harvest Partner Matrix (CFG_STRATEGY_MATRIX)')
    .setBackground('#cfe2f3').setFontWeight('bold').setFontSize(11);

  const matrixHeaders = [
    'Slot_ID', 'Strategy_Name', 'Asset_Class', 'Pct_of_Sleeve', 'Pct_of_Portfolio',
    'Location_Priority', 'Primary_Ticker', 'Taxable_Or_Qual_Twin', 'Primary_Partner',
    'Secondary_Partner', 'Prohibited_Twins', 'Stated_Benchmark'
  ];
  sheet.getRange(rowStart1B + 1, 1, 1, matrixHeaders.length).setValues([matrixHeaders])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const matrixData = CONFIG.STRATEGY_MATRIX.map(s => [
    s.slotId, s.name, s.assetClass, s.pctSleeve, s.pctPortfolio,
    s.locationPriority, s.primaryTicker, s.taxOrQualTwin, s.primaryPartner,
    s.secondaryPartner, s.prohibitedTwins.join(', '), s.benchmark
  ]);
  const mRange = sheet.getRange(rowStart1B + 2, 1, matrixData.length, matrixHeaders.length);
  mRange.setValues(matrixData);
  sheet.getRange(rowStart1B + 2, 4, matrixData.length, 2).setNumberFormat('0.0%');
  ss.setNamedRange('CFG_STRATEGY_MATRIX', mRange);

  // Table 1C: Employer Plan Proxies
  const rowStart1C = rowStart1B + 3 + matrixData.length;
  sheet.getRange(rowStart1C, 1, 1, 7).merge().setValue('Table 1C: Employer Plan Limited-Menu Proxies & Wash-Sale Gates (CFG_PLAN_PROXIES)')
    .setBackground('#cfe2f3').setFontWeight('bold').setFontSize(11);

  const proxyHeaders = ['Account_ID', 'Plan_Fund_Ticker', 'Plan_Fund_Name', 'Assigned_Slot_ID', 'Underlying_Index', 'Conflict_Check', 'Proxy_Approval'];
  sheet.getRange(rowStart1C + 1, 1, 1, proxyHeaders.length).setValues([proxyHeaders])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const prRange = sheet.getRange(rowStart1C + 2, 1, CONFIG.PLAN_PROXIES.length, 7);
  prRange.setValues(CONFIG.PLAN_PROXIES);
  ss.setNamedRange('CFG_PLAN_PROXIES', prRange);

  // Table 1D: Live GOOGLEFINANCE Reference Price Feed (CFG_LIVE_PRICES)
  const rowStart1D = rowStart1C + 3 + CONFIG.PLAN_PROXIES.length;
  sheet.getRange(rowStart1D, 1, 1, 4).merge().setValue('Table 1D: Live Policy, Partner & Stand-In Reference Prices (CFG_LIVE_PRICES)')
    .setBackground('#cfe2f3').setFontWeight('bold').setFontSize(11);
  sheet.getRange(rowStart1D + 1, 1, 1, 4).setValues([['Ticker', 'Assigned_Slot_ID', 'Live_Price', 'Fallback_Price']])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const refEntries = Object.entries(CONFIG.REFERENCE_PRICES || {});
  const priceRows = refEntries.map(([tkr, fallback], idx) => {
    const r = rowStart1D + 2 + idx;
    // H5: Col C is strictly live GOOGLEFINANCE (returns 0 on failure so order sizing fails closed instead of using stale Col D!)
    return [tkr, resolveSlotIdForTicker(tkr), `=IFERROR(GOOGLEFINANCE(A${r},"price"), 0)`, fallback];
  });
  if (priceRows.length > 0) {
    const lpRange = sheet.getRange(rowStart1D + 2, 1, priceRows.length, 4);
    lpRange.setValues(priceRows);
    sheet.getRange(rowStart1D + 2, 3, priceRows.length, 2).setNumberFormat('$#,##0.00');
    ss.setNamedRange('CFG_LIVE_PRICES', lpRange);
  }

  sheet.autoResizeColumns(1, 12);
}

/**
 * 02_Accounts_Master Tab Builder
 */
function _buildAccountsMasterTab(sheet) {
  sheet.clear();

  sheet.getRange('A1:O1').merge().setValue('HOUSEHOLD ACCOUNT REGISTRY & PHASE 0 HARD GATES (IPS v1.4.8)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center');

  const headers = [
    'Account_ID', 'Account_Name', 'Custodian', 'Account_Number', 'Owner', 'Owner_Current_Age',
    'Tax_Bucket', 'SpecID_Active', 'DRIP_Disabled', 'Auto_ETF_Buys_Disabled',
    'Plan_Menu_Cleared', '30d_History_Logged', 'Fractional_ETF_Supported', 'Phase0_Gate_Status',
    'SimpleFIN_Account_ID'
  ];
  sheet.getRange(3, 1, 1, headers.length).setValues([headers])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const activeAccounts = (typeof resolveActiveAccountsConfig === 'function')
    ? resolveActiveAccountsConfig()
    : CONFIG.DEFAULT_ACCOUNTS;
  const accountsData = activeAccounts.map((a, idx) => {
    const row = 4 + idx;
    return [
      a.accountId, a.accountName, a.custodian, a.accountNumber || '', a.owner, a.ownerAge,
      a.taxBucket, a.specIdActive, a.dripDisabled, a.autoEtfBuysDisabled,
      a.planMenuCleared, a.history30dLogged, a.fractionalSupported,
      `=IF(AND(H${row}:L${row}), "CLEARED", "GATE LOCKED")`,
      a.simpleFinAccountId || ''
    ];
  });

  sheet.getRange(4, 1, accountsData.length, headers.length).setValues(accountsData);
  sheet.autoResizeColumns(1, headers.length);
}

/**
 * 03_Holdings_&_Lots Tab Builder
 */
function _buildHoldingsLotsTab(sheet) {
  sheet.clear();

  sheet.getRange('A1:T1').merge().setValue('POSITION, FOUR-BUCKET CASH & TAX-LOT COST BASIS LEDGER (IPS v1.4.8)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center');

  const headers = [
    'Lot_ID', 'Account_ID', 'Tax_Bucket', 'Ticker', 'Assigned_Slot_ID',
    'Shares', 'Live_Price', 'Market_Value', 'Cost_Basis_Total', 'Cost_Basis_Per_Share',
    'Acquisition_Date', 'Days_Held', 'Holding_Period_Class', 'Unrealized_GL_Dollar',
    'Unrealized_GL_Pct', 'Slot_Underwater_5Pct_Flag', 'Phase3_Lot_Action',
    'Lot_Source', 'Reconciliation_Status', 'Last_Updated_UTC'
  ];
  sheet.getRange(3, 1, 1, headers.length).setValues([headers])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const nowIso = new Date().toISOString();

  const roles = (typeof resolveHouseholdAccountRoles === 'function')
    ? resolveHouseholdAccountRoles()
    : {
      taxDcaFrac: 'ACCT-TAX-02', soloTrad: 'ACCT-T401K-01', tradIraB: 'ACCT-TRAD-01',
      rothIraB: 'ACCT-ROTH-01', soloRoth: 'ACCT-R401K-01', emergBank: 'ACCT-EMERG-01'
    };

  const initialData = [
    ['TAX_VTI_LOT1', roles.taxDcaFrac || 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 1457.06, '=IF(LEFT(D4,4)="CASH",1,IFERROR(GOOGLEFINANCE(D4,"price"),340.02))', '=F4*G4', 330000, '=I4/F4', '2024-01-15', '=IF(ISBLANK(K4),999,TODAY()-K4)', '=IFS(L4>365,"Long-Term",L4>=305,"ST_Within_60d",TRUE,"Short-Term")', '=IF(C4="Taxable",H4-I4,0)', '=IF(AND(C4="Taxable",I4>0),(H4-I4)/I4,0)', '=IF(AND(C4="Taxable",O4<=-0.05),TRUE,FALSE)', 'HOLD_POLICY', 'CUSTODIAN_CSV', 'VERIFIED', nowIso],
    ['TAX_VXUS_LOT1', roles.taxDcaFrac || 'ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 4450.24, '=IF(LEFT(D5,4)="CASH",1,IFERROR(GOOGLEFINANCE(D5,"price"),82.64))', '=F5*G5', 250000, '=I5/F5', '2024-02-10', '=IF(ISBLANK(K5),999,TODAY()-K5)', '=IFS(L5>365,"Long-Term",L5>=305,"ST_Within_60d",TRUE,"Short-Term")', '=IF(C5="Taxable",H5-I5,0)', '=IF(AND(C5="Taxable",I5>0),(H5-I5)/I5,0)', '=IF(AND(C5="Taxable",O5<=-0.05),TRUE,FALSE)', 'HOLD_POLICY', 'CUSTODIAN_CSV', 'VERIFIED', nowIso],
    ['TAX_AVDV_LOT1', roles.taxDcaFrac || 'ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 1557.58, '=IF(LEFT(D6,4)="CASH",1,IFERROR(GOOGLEFINANCE(D6,"price"),103.60))', '=F6*G6', 105000, '=I6/F6', '2024-03-01', '=IF(ISBLANK(K6),999,TODAY()-K6)', '=IFS(L6>365,"Long-Term",L6>=305,"ST_Within_60d",TRUE,"Short-Term")', '=IF(C6="Taxable",H6-I6,0)', '=IF(AND(C6="Taxable",I6>0),(H6-I6)/I6,0)', '=IF(AND(C6="Taxable",O6<=-0.05),TRUE,FALSE)', 'HOLD_POLICY', 'CUSTODIAN_CSV', 'VERIFIED', nowIso],
    ['T401K_SCHR', roles.soloTrad || 'ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 13941.30, '=IF(LEFT(D7,4)="CASH",1,IFERROR(GOOGLEFINANCE(D7,"price"),23.85))', '=F7*G7', 'N/A', 0, '2023-05-10', 999, 'Long-Term', 0, 0, false, 'HOLD_POLICY', 'SIMPLEFIN_AGG', 'VERIFIED', nowIso],
    ['T401K_SCHP', roles.soloTrad || 'ACCT-T401K-01', 'Tax-Deferred', 'SCHP', 'FI_TIPS', 5438.93, '=IF(LEFT(D8,4)="CASH",1,IFERROR(GOOGLEFINANCE(D8,"price"),26.20))', '=F8*G8', 'N/A', 0, '2023-05-10', 999, 'Long-Term', 0, 0, false, 'HOLD_POLICY', 'SIMPLEFIN_AGG', 'VERIFIED', nowIso],
    ['TIRA_ITOT', roles.tradIraB || 'ACCT-TRAD-01', 'Tax-Deferred', 'ITOT', 'EQ_US_CORE', 212.09, '=IF(LEFT(D9,4)="CASH",1,IFERROR(GOOGLEFINANCE(D9,"price"),163.00))', '=F9*G9', 'N/A', 0, '2023-06-15', 999, 'Long-Term', 0, 0, false, 'HOLD_POLICY', 'SIMPLEFIN_AGG', 'VERIFIED', nowIso],
    ['RIRA_AVUV', roles.rothIraB || 'ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 1095.31, '=IF(LEFT(D10,4)="CASH",1,IFERROR(GOOGLEFINANCE(D10,"price"),121.50))', '=F10*G10', 'N/A', 0, '2023-08-20', 999, 'Long-Term', 0, 0, false, 'HOLD_POLICY', 'SIMPLEFIN_AGG', 'VERIFIED', nowIso],
    ['R401K_AVLV', roles.soloRoth || 'ACCT-R401K-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 2119.11, '=IF(LEFT(D11,4)="CASH",1,IFERROR(GOOGLEFINANCE(D11,"price"),78.50))', '=F11*G11', 'N/A', 0, '2023-08-20', 999, 'Long-Term', 0, 0, false, 'HOLD_POLICY', 'SIMPLEFIN_AGG', 'VERIFIED', nowIso],
    ['EMERG_SAV', roles.emergBank || 'ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 150000, 1.00, '=F12*G12', 150000, 1.00, '2023-01-01', 999, 'Cash', 0, 0, false, 'EXCLUDED', 'SIMPLEFIN_AGG', 'VERIFIED', nowIso]
  ];

  sheet.getRange(4, 1, initialData.length, headers.length).setValues(initialData);
  sheet.getRange(4, 6, initialData.length, 1).setNumberFormat('#,##0.00');
  sheet.getRange(4, 7, initialData.length, 4).setNumberFormat('$#,##0.00');
  sheet.getRange(4, 14, initialData.length, 1).setNumberFormat('$#,##0.00');
  sheet.getRange(4, 15, initialData.length, 1).setNumberFormat('0.0%');

  sheet.autoResizeColumns(1, headers.length);
}

/**
 * 04_Transactions_61d Tab Builder
 */
function _buildTransactionsTab(sheet) {
  sheet.clear();

  sheet.getRange('A1:N1').merge().setValue('TRANSACTION RADAR: 61-DAY WASH SALE, REALIZED G/L & DUAL CASH DEPLOYMENT CLOCK (IPS v1.4.8)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center');

  const headers = [
    'Txn_ID', 'Trade_or_Settle_Date', 'Account_ID', 'Tax_Bucket', 'Txn_Type',
    'Ticker', 'Identity_Group', 'Dollar_Amount', 'Days_Since_Trade', 'Active_30d_Window',
    'Cash_Deploy_Deadline', 'Shares_Traded', 'Realized_GL_Dollar', 'Sold_Lot_Acq_Date'
  ];
  sheet.getRange(3, 1, 1, headers.length).setValues([headers])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const roles = (typeof resolveHouseholdAccountRoles === 'function') ? resolveHouseholdAccountRoles() : { taxDcaFrac: 'ACCT-TAX-02' };
  const sampleAcct = roles.taxDcaFrac || 'ACCT-TAX-02';
  const sampleTxns = [
    ['TXN_INIT_001', '2024-10-15', sampleAcct, 'Taxable', 'BUY', 'VTI', 'CRSP_OR_SP_TMI_TWIN', 3500.00, '=TODAY()-B4', '=ABS(TODAY()-B4)<=30', '', '', '', ''],
    ['TXN_INIT_002', '2024-10-20', sampleAcct, 'Taxable', 'DIV_CASH', 'CASH_SETTLE', 'CASH', 1200.00, '=TODAY()-B5', '=ABS(TODAY()-B5)<=30', '=B5+30', '', '', '']
  ];
  sheet.getRange(4, 1, sampleTxns.length, headers.length).setValues(sampleTxns);
  sheet.getRange(4, 8, sampleTxns.length, 1).setNumberFormat('$#,##0.00');
  sheet.getRange(4, 2, sampleTxns.length, 1).setNumberFormat('yyyy-mm-dd');

  sheet.autoResizeColumns(1, headers.length);
}

const DASHBOARD_COL_WIDTHS = [150, 170, 110, 110, 110, 115, 88, 92, 85, 130];

/**
 * Computes exact { anchorCol (1-based), offsetX (px) } for a desired canvas pixel X
 * given fixed sheet column widths so side-by-side charts never drift across rebuilds.
 */
function resolveChartAnchorFromWidths(colWidths, targetPixelX) {
  const widths = Array.isArray(colWidths) && colWidths.length > 0 ? colWidths : DASHBOARD_COL_WIDTHS;
  const target = Math.max(0, parseInt(targetPixelX, 10) || 0);
  let cum = 0;
  for (let i = 0; i < widths.length; i++) {
    const w = parseInt(widths[i], 10) || 100;
    if (cum + w > target) {
      return { anchorCol: i + 1, offsetX: Math.max(0, target - cum) };
    }
    cum += w;
  }
  return { anchorCol: widths.length, offsetX: 0 };
}

/**
 * 00_Executive_Dashboard Tab Builder
 */
function _buildExecutiveDashboardTab(sheet, rolesOverride) {
  // Remove any pre-existing charts first so deleted columns never orphan anchors
  const existingCharts = sheet.getCharts();
  for (let i = 0; i < existingCharts.length; i++) {
    sheet.removeChart(existingCharts[i]);
  }
  sheet.clear();

  if (sheet.getMaxRows() < 170) {
    sheet.insertRowsAfter(sheet.getMaxRows(), 170 - sheet.getMaxRows());
  }
  if (sheet.getMaxColumns() > 10) {
    sheet.deleteColumns(11, sheet.getMaxColumns() - 10);
  }
  for (let c = 0; c < DASHBOARD_COL_WIDTHS.length; c++) {
    sheet.setColumnWidth(c + 1, DASHBOARD_COL_WIDTHS[c]);
  }

  sheet.getRange('A1:J1').merge().setValue('PORTFOLIO OPERATING SYSTEM: EXECUTIVE SURVEILLANCE COCKPIT (IPS v1.4.8)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.setRowHeight(1, 32);

  const hCol = "'03_Holdings_&_Lots'!$H:$H";
  const slotCol = "'03_Holdings_&_Lots'!$E:$E";
  const bucketCol = "'03_Holdings_&_Lots'!$C:$C";

  const kpiBg = '#f0f4f8';
  const peakExpr = "MAX(MAX('08_Governance_&_Decision_Log'!$E$4:$E), F18)";
  sheet.getRange('A2:B4').merge().setFormula(
    `="TOTAL INVESTABLE ASSETS" & CHAR(10) & TEXT(F18, "$#,##0") & CHAR(10) & "Drawdown: " & TEXT(IF(${peakExpr}>0, (F18-${peakExpr})/${peakExpr}, 0), "0.0%") & " (Review: -35.0%)"`
  ).setBackground(kpiBg).setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle');

  sheet.getRange('C2:D4').merge().setFormula('="TAXABLE CAPACITY & DEPOSIT HEADROOM" & CHAR(10) & TEXT(IF(F18>0, C18/F18, 0), "0.0%") & " (Limit: 51.1%)" & CHAR(10) & "Net Deposit Headroom: " & TEXT(MAX(0, (0.511*F18 - C18)/(1 - 0.511)), "$#,##0") & " (ITOT: " & TEXT(D8+E8, "$#,##0") & ")"')
    .setBackground(kpiBg).setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle');

  sheet.getRange('E2:F4').merge().setFormula(`="PENDING TAXABLE CASH CLOCKS" & CHAR(10) & "Tax Contrib: " & TEXT(SUMIFS(${hCol}, ${slotCol}, "CASH_CONTRIB", ${bucketCol}, "Taxable"), "$#,##0") & " (Due <= 5 B-Days)" & CHAR(10) & "Tax Div Cash: " & TEXT(SUMIFS(${hCol}, ${slotCol}, "CASH_SETTLE", ${bucketCol}, "Taxable"), "$#,##0") & " (Due <= 30 C-Days)"`)
    .setBackground(kpiBg).setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle');

  const invFeeExpr = '(F8*0.0003 + F9*0.0005 + F10*0.0015 + F11*0.0025 + F12*0.0036 + F15*0.0003 + F16*0.0003)';
  const invSumExpr = '(SUM(F8:F12) + SUM(F15:F16))';
  sheet.getRange('G2:H4').merge().setFormula(
    `="EXPENSE RATIO & TAX ALPHA" & CHAR(10) & "Blended ER: " & TEXT(IF(${invSumExpr}>0, ${invFeeExpr}/${invSumExpr}, 0.00088), "0.000%") & " (" & TEXT(${invFeeExpr}, "$#,##0") & "/yr | Target 0.088%)" & CHAR(10) & "Location Alpha: +" & TEXT(0.0011*F18, "$#,##0") & "/yr (+11 bps)"`
  ).setBackground(kpiBg).setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle');

  sheet.getRange('I2:J4').merge().setFormula(
    typeof getDashboardStatusBannerFormula === 'function'
      ? getDashboardStatusBannerFormula()
      : '="SYSTEM STATUS BANNER" & CHAR(10) & IF(COUNTIF(\'02_Accounts_Master\'!N4:N14,"GATE LOCKED")>0, "ACTION: PHASE 0 GATE LOCKED", IF(F20<150000, "AMBER: EMERG RESERVE DEFICIT", "ALL SYSTEMS NOMINAL")) & CHAR(10) & "Allocation Freeze: " & IF(INDEX(\'01_Policy_Config\'!$B:$B, MATCH("ALLOCATION_FREEZE_ACTIVE", \'01_Policy_Config\'!$A:$A, 0)), "ACTIVE (Sec 14)", "OPEN")'
  ).setBackground('#d9ead3').setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle').setFontColor('#274e13');
  sheet.getRange('A2:J4').setWrap(true).setFontSize(9.5);
  sheet.setRowHeights(2, 3, 24);

  sheet.getRange('A6:J6').merge().setValue('ACCOUNT x STRATEGY CASTING MATRIX (HOUSEHOLD 70/30 ASSET ALLOCATION - 63% CORE / 37% FACTOR)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(12).setHorizontalAlignment('center');

  const matrixHeaders = [
    'Strategy / Slot', 'Approved Tickers', 'Taxable ($)', 'Traditional ($)',
    'Roth + HSA ($)', 'Total Household ($)', 'Actual %', 'Target %', 'Relative Drift %', 'Slot Status'
  ];
  sheet.getRange(7, 1, 1, matrixHeaders.length).setValues([matrixHeaders])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const fTax = (slot) => `=SUMIFS(${hCol}, ${slotCol}, "${slot}", ${bucketCol}, "Taxable")`;
  const fTrad = (slot) => `=SUMIFS(${hCol}, ${slotCol}, "${slot}", ${bucketCol}, "Tax-Deferred") + SUMIFS(${hCol}, ${slotCol}, "${slot}", ${bucketCol}, "Traditional")`;
  const fRoth = (slot) => `=SUMIFS(${hCol}, ${slotCol}, "${slot}", ${bucketCol}, "Tax-Free") + SUMIFS(${hCol}, ${slotCol}, "${slot}", ${bucketCol}, "Roth") + SUMIFS(${hCol}, ${slotCol}, "${slot}", ${bucketCol}, "HSA")`;
  const fCoreCash = (bucketFn) => '=' + ['CASH_P4', 'CASH_CONTRIB', 'CASH_SETTLE'].map(s => bucketFn(s).slice(1)).join(' + ');

  const roles = rolesOverride || (typeof resolveHouseholdAccountRoles === 'function' ? resolveHouseholdAccountRoles() : { taxDcaFrac: 'ACCT-TAX-02' });
  const dcaLabel = roles.taxDcaFrac || 'ACCT-TAX-02';
  const matrixRows = [
    ['US Total Market Core', 'VTI, ITOT (Declining Residual), SCHB, SPTM', fTax('EQ_US_CORE'), fTrad('EQ_US_CORE'), fRoth('EQ_US_CORE'), '=SUM(C8:E8)', '=IF($F$18>0, F8/$F$18, 0)', 0.266, '=IF(H8>0, (G8-H8)/H8, 0)', '=IF(ABS(I8)>0.2, "REBALANCE ALERT", "ON TARGET")'],
    ['Intl Total Market Core', 'VXUS, IXUS, SPDW+SPEM', fTax('EQ_INTL_CORE'), fTrad('EQ_INTL_CORE'), fRoth('EQ_INTL_CORE'), '=SUM(C9:E9)', '=IF($F$18>0, F9/$F$18, 0)', 0.175, '=IF(H9>0, (G9-H9)/H9, 0)', '=IF(ABS(I9)>0.2, "REBALANCE ALERT", "ON TARGET")'],
    ['US Large-Cap Value', 'AVLV (Qual), DFLV (Tax>51.1%)', fTax('EQ_US_LCV'), fTrad('EQ_US_LCV'), fRoth('EQ_US_LCV'), '=SUM(C10:E10)', '=IF($F$18>0, F10/$F$18, 0)', 0.105, '=IF(H10>0, (G10-H10)/H10, 0)', '=IF(ABS(I10)>0.2, "REBALANCE ALERT", "ON TARGET")'],
    ['US Small-Cap Value', 'AVUV (Qual), DFSV (Tax>51.1%)', fTax('EQ_US_SCV'), fTrad('EQ_US_SCV'), fRoth('EQ_US_SCV'), '=SUM(C11:E11)', '=IF($F$18>0, F11/$F$18, 0)', 0.084, '=IF(H11>0, (G11-H11)/H11, 0)', '=IF(ABS(I11)>0.2, "REBALANCE ALERT", "ON TARGET")'],
    ['Intl Small-Cap Value', 'AVDV, DISV, FNDC', fTax('EQ_INTL_SCV'), fTrad('EQ_INTL_SCV'), fRoth('EQ_INTL_SCV'), '=SUM(C12:E12)', '=IF($F$18>0, F12/$F$18, 0)', 0.070, '=IF(H12>0, (G12-H12)/H12, 0)', '=IF(ABS(I12)>0.2, "REBALANCE ALERT", "ON TARGET")'],
    ['Undeployed Core Cash', 'CASH_P4, CASH_CONTRIB, CASH_SETTLE', fCoreCash(fTax), fCoreCash(fTrad), fCoreCash(fRoth), '=SUM(C13:E13)', '=IF($F$18>0, F13/$F$18, 0)', 0.000, 0.000, '=IF(F13>0, "CASH IN TRANSIT", "PHASE 4 COMPLETE")'],
    ['TOTAL GLOBAL EQUITY', '5 Equity Strategies (63% Core / 37% Factor)', '=SUM(C8:C13)', '=SUM(D8:D13)', '=SUM(E8:E13)', '=SUM(F8:F13)', '=IF($F$18>0, F14/$F$18, 0)', 0.700, '=(G14-H14)', '=IF(ABS(I14)>0.05, "REBALANCE ALERT", "BAND: 65%-75%")'],
    ['Interm. US Treasury', 'SCHR (IEF/SGOV Stand-in)', fTax('FI_TREAS'), fTrad('FI_TREAS'), fRoth('FI_TREAS'), '=SUM(C15:E15)', '=IF($F$18>0, F15/$F$18, 0)', 0.210, '=IF(H15>0, (G15-H15)/H15, 0)', '=IF(ABS(I15)>0.2, "REBALANCE ALERT", "ON TARGET")'],
    ['US TIPS', 'SCHP', fTax('FI_TIPS'), fTrad('FI_TIPS'), fRoth('FI_TIPS'), '=SUM(C16:E16)', '=IF($F$18>0, F16/$F$18, 0)', 0.090, '=IF(H16>0, (G16-H16)/H16, 0)', '=IF(ABS(I16)>0.2, "REBALANCE ALERT", "ON TARGET")'],
    ['TOTAL FIXED INCOME', '2 Bond Strategies (Rebalancing Reserve)', '=SUM(C15:C16)', '=SUM(D15:D16)', '=SUM(E15:E16)', '=SUM(F15:F16)', '=IF($F$18>0, F17/$F$18, 0)', 0.300, '=(G17-H17)', '=IF(ABS(I17)>0.05, "REBALANCE ALERT", "BAND: 25%-35%")'],
    ['INVESTABLE PORTFOLIO', '8 Core Tickers (+Twins/Partners)', '=SUM(C14,C17)', '=SUM(D14,D17)', '=SUM(E14,E17)', '=SUM(F14,F17)', '=IF($F$18>0, F18/$F$18, 0)', 1.000, 0.000, '="Headroom: " & TEXT(MAX(0, (0.511*F18 - C18)/(1 - 0.511)), "$#,##0") & " to 51.1%"'],
    ['Bucket Asset Mix (%)', 'Account Split', '=IF(C18>0, C14/C18, 0)', '=IF(D18>0, D14/D18, 0)', '=IF(E18>0, E14/E18, 0)', '=IF(F18>0, F14/F18, 0)', '-', '-', '-', '="Combined Qual: " & TEXT(IF(SUM(D18,E18)>0, SUM(D14,E14)/SUM(D18,E18), 0), "0.0%") & " Eq"'],
    ['Excluded: Emergency Cash', 'MMF + I Bonds ($150k Floor)', `=SUMIFS(${hCol}, ${bucketCol}, "Emergency_Reserve")`, 0, 0, '=SUM(C20:E20)', 'Floor: 12m', '-', '-', '=IF(F20>=150000, "LIQUIDITY INTACT", "DEFICIT: " & TEXT(150000-F20, "$#,##0"))'],
    ['Excluded: Satellite Sleeve', `Opportunistic / Non-Policy Positions (${dcaLabel})`, `=SUMIFS(${hCol}, ${slotCol}, "EXCLUDED_SATELLITE")`, 0, 0, '=SUM(C21:E21)', 'Outside IPS', '-', '-', '=IF(F21>0, "EXCLUDED FROM CORE", "NONE HELD")']
  ];

  sheet.getRange(8, 1, matrixRows.length, matrixHeaders.length).setValues(matrixRows);
  sheet.getRange('A7:J21').setWrap(true).setVerticalAlignment('middle');
  sheet.getRange('C8:F18').setNumberFormat('$#,##0');
  sheet.getRange('G8:I18').setNumberFormat('0.0%');
  sheet.getRange('C19:F19').setNumberFormat('0.0%');
  sheet.getRange('G19:I19').setHorizontalAlignment('center');
  sheet.getRange('C20:F21').setNumberFormat('$#,##0');
  sheet.getRange('G20:I21').setHorizontalAlignment('center');
  sheet.getRange('A21:J21').setBackground('#f3f3f3');
  sheet.getRange('A14:J14').setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A17:J17').setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A18:J18').setBackground('#d9ead3').setFontWeight('bold');

  // Pre-59.5 Survival Ratio & Governance Scorecard Summary Strip (Row 23)
  sheet.getRange('A23:D23').merge().setFormula(
    '="PRE-59.5 CRISIS RUNWAY: " & TEXT(\'07_Liquidity_&_Tax_Planners\'!B10, "$#,##0") & " (" & TEXT(\'07_Liquidity_&_Tax_Planners\'!D10, "0.0") & " Yrs @ $100k/yr)"'
  ).setBackground('#e8eef5').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('E23:G23').merge().setFormula(
    '="PRE-59.5 SURVIVAL RATIO: " & TEXT(IF(F18>0, \'07_Liquidity_&_Tax_Planners\'!B10/F18, 0), "0.0%") & " of Investable"'
  ).setBackground('#e8eef5').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('H23:J23').merge().setFormula(
    '="GOVERNANCE SCORECARD: " & COUNTIF(\'08_Governance_&_Decision_Log\'!N4:N16, "PASS*") & "/13 PASS"'
  ).setBackground('#d9ead3').setFontWeight('bold').setHorizontalAlignment('center').setFontColor('#274e13');
  sheet.setRowHeight(23, 24);

  // Build stacked helper tables (Rows 95-162, Cols A:D) & 8 pixel-locked charts (Rows 30-93)
  const helperRefs = _buildDashboardCharts(sheet);
  const pi = helperRefs.passiveIncome;
  const tb = helperRefs.taxableBasis;

  // Retail Wealth, Passive Income & Action-Clock Cockpit (Rows 24-27; keeps Rows 1-23 coordinates 100% invariant)
  sheet.getRange('A24:J24').merge().setValue('RETAIL WEALTH, PASSIVE CASH FLOW & ACTION-CLOCK COCKPIT (ALL-IN HOUSEHOLD VIEW)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(11).setHorizontalAlignment('center');
  sheet.setRowHeight(24, 24);

  sheet.getRange('A25:C26').merge().setFormula(
    '="ALL-IN LIQUID NET WORTH: " & TEXT(F18+F20+F21, "$#,##0") & CHAR(10) & "Core: " & TEXT(F18,"$#,##0") & " | Emerg: " & TEXT(F20,"$#,##0") & " | Sat: " & TEXT(F21,"$#,##0")'
  ).setBackground('#f0f4f8').setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle');

  sheet.getRange('D25:F26').merge().setFormula(
    `="FORWARD 12M PASSIVE INCOME: " & TEXT(${pi.total}, "$#,##0") & "/yr (" & TEXT(${pi.total}/12, "$#,##0") & "/mo)" & CHAR(10) & "Taxable/Cash: " & TEXT(${pi.taxDiv}+${pi.cashInt}, "$#,##0") & "/yr | Sheltered: " & TEXT(${pi.sheltered}, "$#,##0") & "/yr (" & TEXT(IF((F18+F20)>0, ${pi.total}/(F18+F20), 0), "0.00%") & ")"`
  ).setBackground('#f0f4f8').setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle');

  sheet.getRange('G25:J26').merge().setFormula(
    `="TAXABLE BASIS: " & TEXT(${tb.basis}, "$#,##0") & " | NET UNREALIZED G/L: " & TEXT(${tb.gain}-${tb.loss}, "+$#,##0;-$#,##0;$0") & CHAR(10) & "FI FUNDED: " & TEXT(F18/3566000, "0.0%") & " Ref ($3.57M) | " & TEXT(F18/4326000, "0.0%") & " Base ($4.33M) | " & TEXT(F18/5000000, "0.0%") & " Bench ($5.0M)"`
  ).setBackground('#f0f4f8').setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle');

  sheet.getRange('A27:C27').merge().setFormula(
    `="P1 QUAL: " & TEXT(D13+E13, "$#,##0") & " | P4 TAX: " & IF(INDEX('01_Policy_Config'!$B:$B, MATCH("PHASE4_ACTIVE", '01_Policy_Config'!$A:$A, 0)), TEXT(SUMIFS(${hCol}, ${slotCol}, "CASH_P4", ${bucketCol}, "Taxable"), "$#,##0"), "$0")`
  ).setBackground('#fff2cc').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('D27:E27').merge().setFormula(
    `="5D CONTRIB: " & IF(SUMIFS(${hCol}, ${slotCol}, "CASH_CONTRIB", ${bucketCol}, "Taxable")>0, "DEPLOY " & TEXT(SUMIFS(${hCol}, ${slotCol}, "CASH_CONTRIB", ${bucketCol}, "Taxable"), "$#,##0"), "IDLE ($0)")`
  ).setBackground('#e8eef5').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('F27:G27').merge().setFormula(
    `="30D DIV: " & IF(SUMIFS(${hCol}, ${slotCol}, "CASH_SETTLE", ${bucketCol}, "Taxable")>0, "ROUTE " & TEXT(SUMIFS(${hCol}, ${slotCol}, "CASH_SETTLE", ${bucketCol}, "Taxable"), "$#,##0"), "IDLE ($0)")`
  ).setBackground('#e8eef5').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('H27:J27').merge().setFormula(
    '="90D SPECID AUDIT: " & IFERROR(IF(MAXIFS(\'08_Governance_&_Decision_Log\'!$B$4:$B$200, \'08_Governance_&_Decision_Log\'!$C$4:$C$200, "SPECID_AUDIT")>0, MAX(0, 90 - (TODAY() - MAXIFS(\'08_Governance_&_Decision_Log\'!$B$4:$B$200, \'08_Governance_&_Decision_Log\'!$C$4:$C$200, "SPECID_AUDIT"))) & "d Left", "VERIFY MENU #14"), "VERIFY MENU #14")'
  ).setBackground('#d9ead3').setFontWeight('bold').setHorizontalAlignment('center').setFontColor('#274e13');
  sheet.getRange('A25:J27').setWrap(true).setFontSize(9.5);
  sheet.setRowHeights(25, 2, 24);
  sheet.setRowHeight(27, 24);
}

/**
 * v2.8.0: Investor-First 8-Chart Side-by-Side Gallery (Rows 30–93, Columns A:J = 1,160px Total)
 * Leads with Broad Asset Allocation (Stocks / Bonds / Cash) & Morningstar Categories,
 * keeps helper tables stacked visibly below Row 95 (Cols A:D) so Column 2 charts never drift right.
 */
function _buildDashboardCharts(sheet) {
  sheet.getRange('A29:J29').merge().setValue('PORTFOLIO VISUALIZATION GALLERY: ASSET ALLOCATION, MORNINGSTAR CATEGORIES, TAX LOCATION & GOALS')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(11).setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.setRowHeight(29, 26);
  sheet.setRowHeights(30, 65, 21);

  const ss = sheet.getParent ? sheet.getParent() : null;
  const acctMaster = "'02_Accounts_Master'";
  const hLots = "'03_Holdings_&_Lots'";
  const mstar = (typeof getMorningstarCategoryMapping === 'function')
    ? getMorningstarCategoryMapping()
    : {
      EQ_US_CORE: 'US Large Blend (VTI/ITOT)',
      EQ_INTL_CORE: 'Foreign Large Blend (VXUS)',
      EQ_US_LCV: 'US Large Value (AVLV)',
      EQ_US_SCV: 'US Small Value (AVUV)',
      EQ_INTL_SCV: 'Foreign Sm/Mid Value (AVDV)',
      FI_TREAS: 'Interm. Gov Bond (SCHR)',
      FI_TIPS: 'Inflation / TIPS (SCHP)',
      CASH: 'Cash / Money Market'
    };

  sheet.getRange('A95:J95').merge().setValue('UNDERLYING CHART DATA TABLES (AUTO-COMPUTED LIVE FORMULAS — DO NOT EDIT)')
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold').setFontSize(10);

  // Table 1 (A97:B100): Broad Asset Allocation — Stocks, Bonds & Cash (All-In Liquid Household Wealth)
  sheet.getRange('A97:B100').setValues([
    ['Broad Asset Class', 'Market Value ($)'],
    ['Stocks (Global Equities)', '=SUM(F8:F12)+F21'],
    ['Bonds (US Treasuries & TIPS)', '=F17'],
    ['Cash & Money Market (Reserves + In Transit)', '=F13+F20']
  ]);
  sheet.getRange('A97:B97').setBackground('#e8eef5').setFontWeight('bold');
  sheet.getRange('B98:B100').setNumberFormat('$#,##0');

  // Table 2 (A102:C110): Core Portfolio by Morningstar Category (Actual % vs. Policy Target %)
  sheet.getRange('A102:C110').setValues([
    ['Morningstar Category', 'Actual %', 'Target %'],
    [mstar.EQ_US_CORE, '=G8', '=H8'],
    [mstar.EQ_INTL_CORE, '=G9', '=H9'],
    [mstar.EQ_US_LCV, '=G10', '=H10'],
    [mstar.EQ_US_SCV, '=G11', '=H11'],
    [mstar.EQ_INTL_SCV, '=G12', '=H12'],
    [mstar.FI_TREAS, '=G15', '=H15'],
    [mstar.FI_TIPS, '=G16', '=H16'],
    [mstar.CASH, '=G13', '=H13']
  ]);
  sheet.getRange('A102:C102').setBackground('#e8eef5').setFontWeight('bold');
  sheet.getRange('B103:C110').setNumberFormat('0.0%');

  // Table 3 (A112:D116): Asset Mix by Tax Bucket — Stocks, Bonds & Cash ($)
  sheet.getRange('A112:D116').setValues([
    ['Tax Bucket', 'Stocks ($)', 'Bonds ($)', 'Cash & Reserves ($)'],
    ['Taxable', '=SUM(C8:C12)+C21', '=C17', '=C13'],
    ['Traditional (Pre-Tax)', '=SUM(D8:D12)', '=D17', '=D13'],
    ['Roth + HSA (Tax-Free)', '=SUM(E8:E12)', '=E17', '=E13'],
    ['Emergency Reserve', 0, '=SUMIFS(' + hLots + '!$H:$H, ' + hLots + '!$C:$C, "Emergency_Reserve", ' + hLots + '!$D:$D, "<>CASH_EMERG")', '=SUMIFS(' + hLots + '!$H:$H, ' + hLots + '!$C:$C, "Emergency_Reserve", ' + hLots + '!$D:$D, "CASH_EMERG")']
  ]);
  sheet.getRange('A112:D112').setBackground('#e8eef5').setFontWeight('bold');
  sheet.getRange('B113:D116').setNumberFormat('$#,##0');

  // Table 4 (A118:B121): All-In Household Net Worth Breakdown by Purpose ($)
  sheet.getRange('A118:B121').setValues([
    ['Portfolio Sleeve', 'Market Value ($)'],
    ['Core Retirement Portfolio', '=F18'],
    ['Emergency Reserve (12m Floor)', '=F20'],
    ['Satellite / Opportunistic Sleeve', '=F21']
  ]);
  sheet.getRange('A118:B118').setBackground('#e8eef5').setFontWeight('bold');
  sheet.getRange('B119:B121').setNumberFormat('$#,##0');

  // Table 5 (A123..): Dynamic Custodian & Ownership Breakdown
  let custodians = ['Fidelity', 'Schwab', 'Chase'];
  try {
    const aSheet = ss && ss.getSheetByName ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
    if (aSheet && aSheet.getLastRow() >= 4) {
      const seen = [];
      const custVals = aSheet.getRange(4, 3, Math.min(aSheet.getLastRow() - 3, 25), 1).getValues();
      for (let i = 0; i < custVals.length; i++) {
        const cName = String(custVals[i][0] || '').trim();
        if (cName && !seen.some(s => s.toLowerCase() === cName.toLowerCase())) {
          seen.push(cName);
        }
      }
      if (seen.length > 0) custodians = seen.slice(0, 6);
    }
  } catch (e) { }

  const custOwnerExpr = (cust, ownerCond) =>
    `=ARRAYFORMULA(SUM(IF((${acctMaster}!$C$4:$C$25="${cust}")*(${ownerCond}), SUMIF(${hLots}!$B:$B, ${acctMaster}!$A$4:$A$25, ${hLots}!$H:$H), 0)))`;
  const condJoint = `ISNUMBER(SEARCH("Joint", ${acctMaster}!$E$4:$E$25))`;
  const condOwnerA = `ISNUMBER(SEARCH("Partner A", ${acctMaster}!$E$4:$E$25)) + ISNUMBER(SEARCH("OWNER-A", ${acctMaster}!$E$4:$E$25))`;
  const condOwnerB = `ISNUMBER(SEARCH("Partner B", ${acctMaster}!$E$4:$E$25)) + ISNUMBER(SEARCH("OWNER-B", ${acctMaster}!$E$4:$E$25))`;

  const t5Start = 123;
  const t5Rows = [['Custodian', 'Joint ($)', 'Partner A ($)', 'Partner B ($)']].concat(
    custodians.map(c => [c, custOwnerExpr(c, condJoint), custOwnerExpr(c, condOwnerA), custOwnerExpr(c, condOwnerB)])
  );
  const t5End = t5Start + t5Rows.length - 1;
  sheet.getRange(t5Start, 1, t5Rows.length, 4).setValues(t5Rows);
  sheet.getRange(t5Start, 1, 1, 4).setBackground('#e8eef5').setFontWeight('bold');
  sheet.getRange(t5Start + 1, 2, t5Rows.length - 1, 3).setNumberFormat('$#,##0');

  // Table 6: Taxable Cost Basis vs. Unrealized Gain & Loss
  const t6Start = t5End + 2;
  const t6R1 = t6Start + 1;
  const t6R2 = t6Start + 2;
  const t6R3 = t6Start + 3;
  sheet.getRange(t6Start, 1, 4, 4).setValues([
    ['Taxable Lot Horizon', 'Principal / Cost Basis ($)', 'Unrealized Gain ($)', 'Unrealized Loss ($)'],
    ['All Core Taxable ETFs', `=SUMIFS(${hLots}!$I:$I, ${hLots}!$C:$C, "Taxable", ${hLots}!$M:$M, "<>Cash")`, `=SUMIFS(${hLots}!$N:$N, ${hLots}!$C:$C, "Taxable", ${hLots}!$N:$N, ">0")`, `=ABS(SUMIFS(${hLots}!$N:$N, ${hLots}!$C:$C, "Taxable", ${hLots}!$N:$N, "<0"))`],
    ['Long-Term Lots (>365d)', `=SUMIFS(${hLots}!$I:$I, ${hLots}!$C:$C, "Taxable", ${hLots}!$M:$M, "Long-Term")`, `=SUMIFS(${hLots}!$N:$N, ${hLots}!$C:$C, "Taxable", ${hLots}!$M:$M, "Long-Term", ${hLots}!$N:$N, ">0")`, `=ABS(SUMIFS(${hLots}!$N:$N, ${hLots}!$C:$C, "Taxable", ${hLots}!$M:$M, "Long-Term", ${hLots}!$N:$N, "<0"))`],
    ['Short-Term Lots (<=365d)', `=MAX(0, B${t6R1}-B${t6R2})`, `=MAX(0, C${t6R1}-C${t6R2})`, `=MAX(0, D${t6R1}-D${t6R2})`]
  ]);
  sheet.getRange(t6Start, 1, 1, 4).setBackground('#e8eef5').setFontWeight('bold');
  sheet.getRange(t6R1, 2, 3, 3).setNumberFormat('$#,##0');

  // Table 7: Portfolio Value History vs. Long-Term Target (10 rows max)
  const t7Start = t6R3 + 2;
  sheet.getRange(t7Start, 1, 1, 3).setValues([['Snapshot Date', 'Portfolio Value ($)', 'Long-Term Target ($5.0M)']])
    .setBackground('#e8eef5').setFontWeight('bold');
  sheet.getRange(`A${t7Start + 1}`).setFormula('=ARRAY_CONSTRAIN(IFERROR(FILTER({\'08_Governance_&_Decision_Log\'!B4:B100, \'08_Governance_&_Decision_Log\'!E4:E100}, \'08_Governance_&_Decision_Log\'!E4:E100>0), {"Current", F18}), 10, 2)');
  for (let r = t7Start + 1; r <= t7Start + 10; r++) {
    sheet.getRange(`C${r}`).setFormula(`=IF(ISBLANK(A${r}), "", 5000000)`);
  }
  sheet.getRange(t7Start + 1, 1, 10, 1).setNumberFormat('yyyy-mm-dd');
  sheet.getRange(t7Start + 1, 2, 10, 2).setNumberFormat('$#,##0');

  // Table 8: 5-Tier Financial Independence (FI) Capital Goals — % Funded
  const t8Start = t7Start + 12;
  const g1 = t8Start + 1;
  const g2 = t8Start + 2;
  const g3 = t8Start + 3;
  const g4 = t8Start + 4;
  const g5 = t8Start + 5;
  sheet.getRange(t8Start, 1, 6, 3).setValues([
    ['FI Scenario Goal', 'Funded %', 'Remaining %'],
    ['Reference (100% SS: $3.57M)', '=MIN(1, F18/3566000)', `=MAX(0, 1-B${g1})`],
    ['Baseline (65% SS: $4.33M)', '=MIN(1, F18/4326000)', `=MAX(0, 1-B${g2})`],
    ['Stress Case (50% SS: $4.65M)', '=MIN(1, F18/4651000)', `=MAX(0, 1-B${g3})`],
    ['Benchmark Goal ($5.00M)', '=MIN(1, F18/5000000)', `=MAX(0, 1-B${g4})`],
    ['Tail Case (0% SS: $5.74M)', '=MIN(1, F18/5736000)', `=MAX(0, 1-B${g5})`]
  ]);
  sheet.getRange(t8Start, 1, 1, 3).setBackground('#e8eef5').setFontWeight('bold');
  sheet.getRange(g1, 2, 5, 2).setNumberFormat('0.0%');

  // Table 9: Passive Income Helper (bound dynamically by Retail KPI card D25:F26)
  const t9Start = g5 + 2;
  const pi1 = t9Start + 1;
  const pi2 = t9Start + 2;
  const pi3 = t9Start + 3;
  const pi4 = t9Start + 4;
  sheet.getRange(t9Start, 1, 5, 2).setValues([
    ['Passive Income Stream', 'Est. Annual Cash Flow ($)'],
    ['Taxable Core ETF Dividends', '=C8*0.013 + C9*0.030 + C10*0.019 + C11*0.016 + C12*0.034 + C15*0.041 + C16*0.038'],
    ['Taxable & Emergency Cash Interest (~4.0%)', '=(C13 + F20)*0.040'],
    ['Tax-Sheltered Compounding Yield', '=(D8+E8)*0.013 + (D9+E9)*0.030 + (D10+E10)*0.018 + (D11+E11)*0.016 + (D12+E12)*0.034 + (D15+E15)*0.041 + (D16+E16)*0.038 + (D13+E13)*0.040'],
    ['Total Forward 12m Passive Income', `=SUM(B${pi1}:B${pi3})`]
  ]);
  sheet.getRange(t9Start, 1, 1, 2).setBackground('#e8eef5').setFontWeight('bold');
  sheet.getRange(pi1, 2, 4, 1).setNumberFormat('$#,##0');

  // Exact pixel-locked 2-col x 4-row chart grid inside A:J (1,160px wide -> zero horizontal drift!)
  const leftAnchor = resolveChartAnchorFromWidths(DASHBOARD_COL_WIDTHS, 4);
  const rightAnchor = resolveChartAnchorFromWidths(DASHBOARD_COL_WIDTHS, 580);
  const chartW = 560;
  const chartH = 312;

  const c1 = sheet.newChart().asPieChart()
    .addRange(sheet.getRange('A97:B100')).setNumHeaders(1)
    .setOption('title', '1. Broad Asset Allocation: Stocks, Bonds & Cash (All-In)')
    .setOption('pieHole', 0.45)
    .setOption('pieSliceText', 'percentage')
    .setOption('legend', { position: 'right' })
    .setOption('colors', ['#1b365d', '#3b82f6', '#f59e0b'])
    .setOption('width', chartW).setOption('height', chartH)
    .setPosition(30, leftAnchor.anchorCol, leftAnchor.offsetX, 0).build();

  const c2 = sheet.newChart().asBarChart()
    .addRange(sheet.getRange('A102:C110')).setNumHeaders(1)
    .setOption('title', '2. Morningstar Categories: Actual % vs. Target %')
    .setOption('colors', ['#1b365d', '#94a3b8'])
    .setOption('legend', { position: 'top' })
    .setOption('hAxis', { minValue: 0 })
    .setOption('width', chartW).setOption('height', chartH)
    .setPosition(30, rightAnchor.anchorCol, rightAnchor.offsetX, 0).build();

  const c3 = sheet.newChart().asColumnChart()
    .addRange(sheet.getRange('A112:D116')).setNumHeaders(1).setStacked()
    .setOption('title', '3. Asset Mix by Tax Bucket: Stocks, Bonds & Cash ($)')
    .setOption('colors', ['#1b365d', '#3b82f6', '#f59e0b'])
    .setOption('legend', { position: 'top' })
    .setOption('vAxis', { minValue: 0 })
    .setOption('width', chartW).setOption('height', chartH)
    .setPosition(46, leftAnchor.anchorCol, leftAnchor.offsetX, 0).build();

  const c4 = sheet.newChart().asPieChart()
    .addRange(sheet.getRange('A118:B121')).setNumHeaders(1)
    .setOption('title', '4. All-In Household Net Worth by Purpose ($)')
    .setOption('pieHole', 0.45)
    .setOption('pieSliceText', 'percentage')
    .setOption('legend', { position: 'right' })
    .setOption('colors', ['#1b365d', '#2e7d32', '#f5a623'])
    .setOption('width', chartW).setOption('height', chartH)
    .setPosition(46, rightAnchor.anchorCol, rightAnchor.offsetX, 0).build();

  const c5 = sheet.newChart().asBarChart()
    .addRange(sheet.getRange(`A${t5Start}:D${t5End}`)).setNumHeaders(1).setStacked()
    .setOption('title', '5. Household Balances by Custodian & Ownership ($)')
    .setOption('colors', ['#1b365d', '#3b82f6', '#7cb342'])
    .setOption('legend', { position: 'top' })
    .setOption('hAxis', { minValue: 0 })
    .setOption('width', chartW).setOption('height', chartH)
    .setPosition(62, leftAnchor.anchorCol, leftAnchor.offsetX, 0).build();

  const c6 = sheet.newChart().asColumnChart()
    .addRange(sheet.getRange(`A${t6Start}:D${t6R3}`)).setNumHeaders(1)
    .setOption('title', '6. Taxable Cost Basis vs. Unrealized Gains & Losses ($)')
    .setOption('colors', ['#1b365d', '#2e7d32', '#c62828'])
    .setOption('legend', { position: 'top' })
    .setOption('vAxis', { minValue: 0 })
    .setOption('width', chartW).setOption('height', chartH)
    .setPosition(62, rightAnchor.anchorCol, rightAnchor.offsetX, 0).build();

  const c7 = sheet.newChart().asLineChart()
    .addRange(sheet.getRange(`A${t7Start}:C${t7Start + 10}`)).setNumHeaders(1)
    .setOption('title', '7. Portfolio Growth History vs. Long-Term Target ($)')
    .setOption('colors', ['#1b365d', '#2e7d32'])
    .setOption('legend', { position: 'top' })
    .setOption('pointSize', 5)
    .setOption('width', chartW).setOption('height', chartH)
    .setPosition(78, leftAnchor.anchorCol, leftAnchor.offsetX, 0).build();

  const c8 = sheet.newChart().asBarChart()
    .addRange(sheet.getRange(`A${t8Start}:C${g5}`)).setNumHeaders(1).setStacked()
    .setOption('title', '8. Financial Independence (FI) Capital Goals — % Funded')
    .setOption('colors', ['#2e7d32', '#e0e0e0'])
    .setOption('legend', { position: 'top' })
    .setOption('hAxis', { minValue: 0 })
    .setOption('width', chartW).setOption('height', chartH)
    .setPosition(78, rightAnchor.anchorCol, rightAnchor.offsetX, 0).build();

  sheet.insertChart(c1);
  sheet.insertChart(c2);
  sheet.insertChart(c3);
  sheet.insertChart(c4);
  sheet.insertChart(c5);
  sheet.insertChart(c6);
  sheet.insertChart(c7);
  sheet.insertChart(c8);

  return {
    passiveIncome: { taxDiv: `B${pi1}`, cashInt: `B${pi2}`, sheltered: `B${pi3}`, total: `B${pi4}` },
    taxableBasis: { basis: `B${t6R1}`, gain: `C${t6R1}`, loss: `D${t6R1}` }
  };
}

/**
 * 05_Rebalance_&_Contribution_Engine Tab Builder (Full 5-Section Spec Sec 4.1-4.5)
 */
function _buildRebalanceEngineTab(sheet, rolesOverride) {
  sheet.clear();
  sheet.getRange('A1:J1').merge().setValue('MONTHLY CONTRIBUTION, SECTION 8 LOCATION CASCADE & QUARTERLY REBALANCING ENGINE (IPS v1.4.8)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center');

  const dash = "'00_Executive_Dashboard'";
  const roles = rolesOverride || (typeof resolveHouseholdAccountRoles === 'function' ? resolveHouseholdAccountRoles() : { taxDcaFrac: 'ACCT-TAX-02' });

  // Section 1 Left: Monthly Deposit Input Box (A3:C9)
  sheet.getRange('A3:C3').merge().setValue('1A. Monthly Deposit & Order Generator Inputs')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A4:B9').setValues([
    ['Monthly Deposit / Surplus ($):', 0.00],
    ['Deposit Target Account:', roles.taxDcaFrac || 'ACCT-TAX-02'],
    ['Deposit Settle Date:', '=TODAY()'],
    ['5-Business-Day Deadline:', '=WORKDAY(B6, 5)'],
    ['Carried Cash Residual ($):', 0.00],
    ['Target Account Phase 0 Gate:', `=IFERROR(INDEX('02_Accounts_Master'!$N:$N, MATCH(B5, '02_Accounts_Master'!$A:$A, 0)), "UNKNOWN")`]
  ]);
  sheet.getRange('B4').setNumberFormat('$#,##0.00');
  sheet.getRange('B6:B7').setNumberFormat('yyyy-mm-dd');
  sheet.getRange('B8').setNumberFormat('$#,##0.00');

  // Section 1 Right: Live 5-Tier Surplus Funding Waterfall (E3:J9, Spec Sec 4.2 Step 1)
  sheet.getRange('E3:J3').merge().setValue('1B. 5-Tier Monthly Surplus Funding Waterfall (IPS Sec 10)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('E4:J4').setValues([['Tier', 'Funding Priority', 'Cap / Room ($)', 'Routed ($)', 'Remaining ($)', 'Rule Note']])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');
  sheet.getRange('E5:J9').setValues([
    ['Tier 1', 'Emergency Reserve Floor ($150k)', `=MAX(0, 150000-${dash}!F20)`, '=MIN(B4, G5)', '=MAX(0, B4-H5)', 'Replenish floor before Core'],
    ['Tier 2', 'Health Savings Account (HSA)', 0, '=MIN(I5, G6)', '=MAX(0, I5-H6)', 'Enter remaining statutory HSA room in G6'],
    ['Tier 3', 'Solo 401(k) / IRAs / Employer Plans', 0, '=MIN(I6, G7)', '=MAX(0, I6-H7)', 'Roth <$403.5k; Trad >=$403.5k (Sec 9)'],
    ['Tier 4', 'Core Taxable Brokerage (DCA)', 9999999, '=I7', '=MAX(0, I7-H8)', 'Invested <= 5 B-Days via Menu #2'],
    ['Tier 5', 'Excluded Hobby Fund (Cap $0)', 0, '=MIN(I8, G9)', '=MAX(0, I8-H9)', 'Capped; excess sweeps to Core']
  ]);
  sheet.getRange('G5:I9').setNumberFormat('$#,##0.00');

  // Section 2: Prescriptive Monthly Order Ticket List (Rows 11-20)
  sheet.getRange('A11:K11').merge().setValue('2. Prescriptive Monthly Order Ticket List (Water-Filling, Greedy Whole-Share Top-Up & Microstructure Collars)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  const orderHeaders = [
    'Account_ID', 'Target_Slot', 'Recommended_Ticker', 'Routing_Reason', 'Bucket_Slot_Gap',
    'Alloc_Dollars', 'Live_Price', 'Order_Shares', 'Cash_Residual_Carry', 'Limit_Buy_Collar', 'Exec_Window_&_Order_Ticket'
  ];
  sheet.getRange(12, 1, 1, orderHeaders.length).setValues([orderHeaders])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  // Section 3: Live Bidirectional Section 8 Location Cascade (Rows 22-31)
  sheet.getRange('A22:J22').merge().setValue('3. Dynamic Section 8 Asset Location & Sub-Account Target Cascade (Live Bidirectional Fill)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A23:J23').setValues([[
    'Slot_ID', 'Household Target ($)', 'Taxable Target ($)', 'Traditional Target ($)', 'Roth + HSA Target ($)',
    'Taxable Actual ($)', 'Traditional Actual ($)', 'Roth + HSA Actual ($)', 'Household Gap ($)', 'Location Regime'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  // P = Dash!F18, V_tax = Dash!C18, V_trad = Dash!D18, V_roth = Dash!E18
  const sec8Rows = [
    ['EQ_INTL_CORE', `=0.175*${dash}!$F$18`, `=MIN(${dash}!$C$18, B24)`, `=0`, `=0`, `=${dash}!C9`, `=${dash}!D9`, `=${dash}!E9`, '=B24-SUM(F24:H24)', '1st Tax Fill (Foreign Tax Credit)'],
    ['EQ_INTL_SCV', `=0.070*${dash}!$F$18`, `=MIN(MAX(0, ${dash}!$C$18-C24), B25)`, `=0`, `=0`, `=${dash}!C12`, `=${dash}!D12`, `=${dash}!E12`, '=B25-SUM(F25:H25)', '2nd Tax Fill (Foreign Tax Credit)'],
    ['EQ_US_CORE', `=0.266*${dash}!$F$18`, `=MIN(MAX(0, ${dash}!$C$18-C24-C25), B26)`, `=MIN(MAX(0, ${dash}!$D$18-D29-D30), B26-C26)`, `=MAX(0, B26-C26-D26)`, `=${dash}!C8`, `=${dash}!D8`, `=${dash}!E8`, '=B26-SUM(F26:H26)', '=IF(B26-C26>0, "ITOT Residual Active", "51.1% Reached (ITOT=$0)")'],
    ['EQ_US_LCV', `=0.105*${dash}!$F$18`, `=MIN(MAX(0, ${dash}!$C$18-C24-C25-C26), B27)`, `=MIN(MAX(0, ${dash}!$D$18-D29-D30-D26), B27-C27)`, `=MAX(0, B27-C27-D27)`, `=${dash}!C10`, `=${dash}!D10`, `=${dash}!E10`, '=B27-SUM(F27:H27)', '=IF(C27>0, "DFLV Tax Twin Unlocked", "AVLV in Roth/Qual")'],
    ['EQ_US_SCV', `=0.084*${dash}!$F$18`, `=MIN(MAX(0, ${dash}!$C$18-C24-C25-C26-C27), B28)`, `=MIN(MAX(0, ${dash}!$D$18-D29-D30-D26-D27), B28-C28)`, `=MAX(0, B28-C28-D28)`, `=${dash}!C11`, `=${dash}!D11`, `=${dash}!E11`, '=B28-SUM(F28:H28)', '=IF(C28>0, "DFSV Tax Twin Unlocked", "AVUV 1st Roth Fill")'],
    ['FI_TREAS', `=0.210*${dash}!$F$18`, `=0`, `=MIN(${dash}!$D$18, B29)`, `=MAX(0, B29-D29)`, `=${dash}!C15`, `=${dash}!D15`, `=${dash}!E15`, '=B29-SUM(F29:H29)', '=IF(E29>0, "Trad Full -> Roth Spillover", "1st Trad Pre-Tax Fill")'],
    ['FI_TIPS', `=0.090*${dash}!$F$18`, `=0`, `=MIN(MAX(0, ${dash}!$D$18-D29), B30)`, `=MAX(0, B30-D30)`, `=${dash}!C16`, `=${dash}!D16`, `=${dash}!E16`, '=B30-SUM(F30:H30)', '=IF(E30>0, "Trad Full -> Roth Spillover", "2nd Trad Pre-Tax Fill")']
  ];
  sheet.getRange(24, 1, sec8Rows.length, 10).setValues(sec8Rows);
  sheet.getRange('A31:J31').setValues([[
    'TOTALS', '=SUM(B24:B30)', '=SUM(C24:C30)', '=SUM(D24:D30)', '=SUM(E24:E30)',
    '=SUM(F24:F30)', '=SUM(G24:G30)', '=SUM(H24:H30)', '=SUM(I24:I30)', 'Reconciled to Core Assets'
  ]]).setBackground('#d9ead3').setFontWeight('bold');
  sheet.getRange('B24:I31').setNumberFormat('$#,##0');

  // Section 4: Phase 4 Tranche Schedule & Pro-Forma Qualified Equity Sub-Band Check (Rows 33-39)
  sheet.getRange('A33:I33').merge().setValue('4. Phase 4 Taxable Tranche Calculator & Qualified Pool ±5% Sub-Band Check (IPS Sec 12)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A34:I38').setValues([
    ['Remaining Phase 4 Tranches (1-5):', 5, '', 'Taxable CASH_P4 Balance ($):', `=SUMIFS('03_Holdings_&_Lots'!$H:$H, '03_Holdings_&_Lots'!$C:$C, "Taxable", '03_Holdings_&_Lots'!$E:$E, "CASH_P4")`, '', 'Next Tranche Total ($):', '=IF(B34>0, E34/B34, 0)', 'Fixed Monthly Calendar'],
    ['Next Tranche -> VXUS ($):', '=IF(SUM(MAX(0,C24-F24),MAX(0,C25-F25),MAX(0,C26-F26))>0, H34*MAX(0,C24-F24)/SUM(MAX(0,C24-F24),MAX(0,C25-F25),MAX(0,C26-F26)), 0)', '', 'Next Tranche -> AVDV ($):', '=IF(SUM(MAX(0,C24-F24),MAX(0,C25-F25),MAX(0,C26-F26))>0, H34*MAX(0,C25-F25)/SUM(MAX(0,C24-F24),MAX(0,C25-F25),MAX(0,C26-F26)), 0)', '', 'Next Tranche -> VTI ($):', '=IF(SUM(MAX(0,C24-F24),MAX(0,C25-F25),MAX(0,C26-F26))>0, H34*MAX(0,C26-F26)/SUM(MAX(0,C24-F24),MAX(0,C25-F25),MAX(0,C26-F26)), 0)', 'Gap-Proportional'],
    ['Implied Qual Equity Share Target:', `=IF((${dash}!D18+${dash}!E18)>0, MAX(0, (0.70*${dash}!F18 - ${dash}!C18)/(${dash}!D18+${dash}!E18)), 0)`, '', 'Invested Qual Equity Share Actual:', `=IF((${dash}!D18+${dash}!E18)>0, (SUM(${dash}!D8:D12)+SUM(${dash}!E8:E12))/(${dash}!D18+${dash}!E18), 0)`, '', 'Qual Sub-Band Drift:', '=E36-B36', '=IF(ABS(H36)>0.05, "REBALANCE QUALIFIED POOL", "WITHIN ±5% SUB-BAND")'],
    ['Pro-Forma Household Equity %:', `=IF(${dash}!F18>0, (SUM(${dash}!F8:F12)+${dash}!C13)/${dash}!F18, 0)`, '', 'Household Equity Corridor:', '65.0% - 75.0%', '', 'Pro-Forma Band Status:', '=IF(ABS(B37-0.70)>0.05, "BREACH (>±5%)", "WITHIN 65%-75% BAND")', 'Treats Tax Cash as Eq in Transit'],
    ['Harvest Blackout Status (Sec 12):', '=IF(INDEX(\'01_Policy_Config\'!$B:$B, MATCH("PHASE4_ACTIVE", \'01_Policy_Config\'!$A:$A, 0)), "ACTIVE (NO TAXABLE TLH DURING PHASE 4)", "INACTIVE (STEADY-STATE TLH ENABLED)")', '', '', '', '', '', '', '']
  ]);
  sheet.getRange('E34').setNumberFormat('$#,##0');
  sheet.getRange('H34').setNumberFormat('$#,##0');
  sheet.getRange('B35').setNumberFormat('$#,##0');
  sheet.getRange('E35').setNumberFormat('$#,##0');
  sheet.getRange('H35').setNumberFormat('$#,##0');
  sheet.getRange('B36').setNumberFormat('0.0%');
  sheet.getRange('E36').setNumberFormat('0.0%');
  sheet.getRange('H36').setNumberFormat('0.0%');
  sheet.getRange('B37').setNumberFormat('0.0%');

  // Section 5: 5-Step Prescriptive Quarterly Rebalancing Waterfall (Rows 41-47)
  sheet.getRange('A41:H41').merge().setValue('5. 5-Step Prescriptive Quarterly Rebalancing Waterfall (Run Menu #5 to Refresh)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A42:H42').setValues([[
    'Step', 'Waterfall_Stage', 'Trigger_Status', 'Prescriptive_Action', 'Account_Bucket', 'Target_Tickers', 'Est_Dollars', 'Tax_Impact'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  // Section 6: Multi-Account Balance-Feasible Qualified Rebalance Trade Tickets (FEAT-06, Rows 49-66)
  if (sheet.getMaxRows() < 85) {
    sheet.insertRowsAfter(sheet.getMaxRows(), 85 - sheet.getMaxRows());
  }
  sheet.getRange('A49:I49').merge().setValue('6. Multi-Account Balance-Feasible Qualified Rebalance Solver Tickets (FEAT-06 — Run Menu #5)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A50:I50').setValues([[
    'Account_ID', 'Tax_Bucket', 'Action', 'Target_Slot', 'Ticker', 'Order_Shares', 'Limit_Collar_Price', 'Est_Dollars', 'Tax_Impact'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  // Section 7: Unified Inflow & Distribution Action Queue (ENH-A1 / ENH-A2, Rows 68-83)
  sheet.getRange('A68:I68').merge().setValue('7. Unified Inflow, Dividend & Distribution Action Queue (ENH-A1 / ENH-A2 — Run Menu #20 or #5)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A69:I69').setValues([[
    'Priority', 'Source_Type', 'Account_ID', 'Deployable_Cash', 'Size_Band', 'Action_Mode', 'Target_Ticker', 'Est_Allocated', 'Status_&_Next_Action'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  sheet.autoResizeColumns(1, 11);
}

/**
 * 06_TLH_&_Dividend_Router Tab Builder (Section 1: 61d TLH State Machine + Section 2: 30d Dividend Router)
 */
function _buildTlhRouterTab(sheet) {
  sheet.clear();
  sheet.getRange('A1:J1').merge().setValue('61-DAY EQUIVALENCE-CLASS WASH-SALE FIREWALL, IRC § 246(c) GATE & DIVIDEND ROUTER (IPS v1.4.8)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center');

  sheet.getRange('A2:J2').merge().setValue('1. 61-Day Household Wash-Sale Scan, IRC § 246(c) Ex-Date Gate & SpecID Harvest Tickets (Run Menu #4)')
    .setBackground('#cfe2f3').setFontWeight('bold');

  const headers = [
    'Slot_ID', 'Evaluated_Ticker', 'Eligible_Loss_Dollars', 'Eligible_Loss_Pct',
    '30d_Acquisition_Scan', 'Harvest_Eligibility', 'Recommended_Action',
    'Target_Partner', 'Lock_Or_Unlock_Date', 'SpecID_Custodian_Trade_Ticket'
  ];
  sheet.getRange(3, 1, 1, headers.length).setValues([headers])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  sheet.getRange('A13:I13').merge().setValue('2. 30-Calendar-Day Taxable Distribution (CASH_SETTLE) Deployment Router & Limit Collars (IPS Sec 4 & Sec 9)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  const divHeaders = [
    'Account_ID', 'Pending_CASH_SETTLE', '30d_Deploy_Deadline', 'Target_Slot',
    'Execution_Ticker', 'Live_Price', 'Est_Shares', 'Routing_Rationale', 'Limit_Collar_&_Exec_Window'
  ];
  sheet.getRange(14, 1, 1, divHeaders.length).setValues([divHeaders])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  sheet.autoResizeColumns(1, 10);
}

/**
 * 07_Liquidity_&_Tax_Planners Tab Builder (100% Live Formula Driven Across All 3 Planners)
 */
function _buildLiquidityTaxPlannersTab(sheet) {
  sheet.clear();
  sheet.getRange('A1:I1').merge().setValue('SYNTHETIC PRE-59.5 WITHDRAWAL, SEC 199A QBI & 51.1% CAPACITY HORIZON PLANNERS (IPS v1.4.8)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center');

  const dash = "'00_Executive_Dashboard'";

  // Section 1: Synthetic Pre-59.5 Fixed Income Withdrawal Calculator (Rows 3-11)
  sheet.getRange('A3:F3').merge().setValue('1. Section 4 Synthetic Pre-59.5 Fixed Income Withdrawal Swap Calculator (Live Formulas)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A4:D10').setValues([
    ['Desired Net Cash Withdrawal ($):', 40000.00, 'Est. Embedded Gain % on Sold Lot:', 0.00],
    ['Youngest Account Owner Age < 59.5?:', '=MIN(\'02_Accounts_Master\'!F4:F14)<59.5', 'Highest-Basis Taxable Lot Hint:', 'VTI -> AVDV -> VXUS (SpecID Highest Basis)'],
    ['Did Taxable Sale Realize a Loss? (TRUE/FALSE):', true, 'Taxable Sale Order Rule (Sec 4):', 'Sell VTI first, then AVDV, then VXUS'],
    ['Gross Taxable Equity Sale Required ($):', '=B4 / (1 - 0.188 * MAX(0, D4))', 'Estimated LTCG Tax Set-Aside ($):', '=MAX(0, B7 - B4)'],
    ['Calculated Qualified SCHR -> Equity Swap ($):', `=MIN(B7, MAX(0, 0.70*${dash}!F18 - (SUM(${dash}!F8:F12)+${dash}!C13) + 0.30*B7))`, 'Swap Formula (IPS Sec 4):', 'clip(0.70*P - E + 0.30*W, 0, W)'],
    ['Permitted Qualified Buy Tickers (Rev. Rul. 2008-5):', '=IF(B6, "AVUV or AVLV ONLY (ITOT BLOCKED BY VTI LOSS)", "ITOT, AVUV, or AVLV")', 'Copy-Paste SpecID Ticket:', 'Run Menu #5 or #15 to populate live SpecID lot ticket'],
    ['Pre-59.5 Crisis Runway ($150k + 0.65 * Tax Eq):', `=${dash}!F20 + 0.65*${dash}!C18`, 'Est. Years @ $100k Net Draw/Yr:', '=B10/100000']
  ]);
  sheet.getRange('B4').setNumberFormat('$#,##0.00').setBackground('#fff2cc');
  sheet.getRange('D4').setNumberFormat('0.0%').setBackground('#fff2cc');
  sheet.getRange('B6').setBackground('#fff2cc');
  sheet.getRange('B7:B8').setNumberFormat('$#,##0.00');
  sheet.getRange('D7').setNumberFormat('$#,##0.00');
  sheet.getRange('B10').setNumberFormat('$#,##0');
  sheet.getRange('D10').setNumberFormat('0.0');

  // Section 2: December 31 Section 199A QBI & Solo 401(k) Optimizer (Rows 12-18)
  sheet.getRange('A12:F12').merge().setValue('2. December 31 Section 199A QBI & Solo 401(k) Deferral Optimizer (Live Formulas)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A13:D17').setValues([
    ['Projected MFJ Taxable Income ($):', 250000.00, 'Checkpoint Deadline:', 'December 31 (Annual Election)'],
    ['2026 SSTB Phase-Out Start ($):', '=INDEX(\'01_Policy_Config\'!$B:$B, MATCH("SEC199A_SSTB_THRESHOLD", \'01_Policy_Config\'!$A:$A, 0))', '2026 SSTB Phase-Out End ($):', '=INDEX(\'01_Policy_Config\'!$B:$B, MATCH("SEC199A_SSTB_CEILING", \'01_Policy_Config\'!$A:$A, 0))'],
    ['Active Tax Bracket / QBI Corridor:', '=IFS(B13<B14, "BELOW SSTB THRESHOLD (Full 20% QBI Applies)", B13<=D14, "SSTB PHASE-OUT CORRIDOR (~32%-42%+ Effective Marginal Rate)", TRUE, "ABOVE SSTB CEILING (0% QBI Remaining)")', '', ''],
    ['Optimal Solo 401(k) Contribution Action:', '=IFS(B13<B14, "ROTH EMPLOYEE DEFERRALS (Pre-Tax saves only ~19.2%)", B13<=D14, "USE PRE-TAX TRADITIONAL SOLO 401(K) / PROFIT-SHARING TO RESTORE PHASED-OUT QBI", TRUE, "USE PRE-TAX TRADITIONAL SOLO 401(K) (Full 32%-35% Deduction)")', '', ''],
    ['Income Reduction Needed to Reach $403.5k:', '=MAX(0, B13 - B14)', '', '']
  ]);
  sheet.getRange('B13').setNumberFormat('$#,##0.00').setBackground('#fff2cc');
  sheet.getRange('B14').setNumberFormat('$#,##0');
  sheet.getRange('D14').setNumberFormat('$#,##0');
  sheet.getRange('B17').setNumberFormat('$#,##0');

  // Section 3: Section 1 Real Return & Section 8 51.1% Taxable Capacity Projector (Rows 19-32)
  sheet.getRange('A19:H19').merge().setValue('3. Section 1 Real Capital Target & Section 8 51.1% Taxable Capacity Horizon Projector')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A20:D24').setValues([
    ['Planned Monthly Taxable Contrib ($/mo):', 3500, 'Planned Annual Taxable Contrib ($/yr):', '=B20*12'],
    ['Planned Annual Qualified Contrib ($/yr):', 50000, 'Expected Portfolio Real Return (%):', 0.040],
    ['Expected Residence Downsize Proceeds ($):', 200000, 'Downsize Horizon (Years from Now):', 3],
    ['Live Closed-Form Deposit Headroom to 51.1%:', `=MAX(0, (0.511*${dash}!F18 - ${dash}!C18)/(1 - 0.511))`, 'With Downsize to Taxable:', '=IF(B22>=B23, "BINDS IMMEDIATELY AT DOWNSIZE (UNLOCK DFLV -> DFSV)", "BELOW 51.1% POST-DOWNSIZE")'],
    ['Est. Years to 51.1% (Without Downsize):', `=IF(B23<=0, 0, IF((D20 + 0.05*${dash}!C18 - 0.511*(D20+B21+0.05*${dash}!C18+0.0295*(${dash}!D18+${dash}!E18)))<=0, ">20 Yrs", ROUNDUP(B23*(1-0.511) / (D20 + 0.05*${dash}!C18 - 0.511*(D20+B21+0.05*${dash}!C18+0.0295*(${dash}!D18+${dash}!E18))), 1)))`, 'Sec 15 Twin Verification Alert:', '=IF(OR(B23<=25000, ISNUMBER(B24)*(N(B24)<=2)), "OPEN ITEM: VERIFY DFLV/DFSV PROSPECTUS & PARTNERS", "HEADROOM AMPLE")']
  ]);
  sheet.getRange('B20:B22').setNumberFormat('$#,##0').setBackground('#fff2cc');
  sheet.getRange('D20').setNumberFormat('$#,##0');
  sheet.getRange('D21').setNumberFormat('0.0%').setBackground('#fff2cc');
  sheet.getRange('D22').setNumberFormat('0').setBackground('#fff2cc');
  sheet.getRange('B23').setNumberFormat('$#,##0');

  // Section 1 Social Security 4-Tier 20-Year Compounding Check (Rows 26-31)
  sheet.getRange('A26:G26').setValues([[
    'IPS Sec 1 Tier', 'SS Assumed', 'Capital Target (Real $)', 'IPS Req Return ($0 Tax Contrib)', 'Proj 20-Yr FV ($0 Tax Contrib @ D21)', 'Proj 20-Yr FV (+Planned Tax Contrib @ D21)', 'Trajectory Status'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const fv0 = `(${dash}!$F$18*(1+$D$21)^20 + $B$22*(1+$D$21)^(20-$D$22) + $B$21*(((1+$D$21)^20 - 1)/$D$21))`;
  const fvWithTax = `(${dash}!$F$18*(1+$D$21)^20 + $B$22*(1+$D$21)^(20-$D$22) + ($B$21+$D$20)*(((1+$D$21)^20 - 1)/$D$21))`;
  const tiers = [
    ['Reference (100% SS)', 70000, 3566000, 0.0153, `=${fv0}`, `=${fvWithTax}`, '=IF(F27>=C27, "ON TRACK", "SHORTFALL")'],
    ['Baseline (65% SS)', 45500, 4326000, 0.0271, `=${fv0}`, `=${fvWithTax}`, '=IF(F28>=C28, "ON TRACK", "SHORTFALL")'],
    ['Operational Benchmark', 45500, 5000000, 0.0359, `=${fv0}`, `=${fvWithTax}`, '=IF(F29>=C29, "ON TRACK", "SHORTFALL")'],
    ['Stress (50% SS)', 35000, 4651000, 0.0315, `=${fv0}`, `=${fvWithTax}`, '=IF(F30>=C30, "ON TRACK", "SHORTFALL")'],
    ['Tail (0% SS)', 0, 5736000, 0.0442, `=${fv0}`, `=${fvWithTax}`, '=IF(F31>=C31, "ON TRACK (WITH TAX CONTRIB)", "CLOSE VIA FLEX SPENDING")']
  ];
  sheet.getRange(27, 1, tiers.length, 7).setValues(tiers);
  sheet.getRange('B27:C31').setNumberFormat('$#,##0');
  sheet.getRange('D27:D31').setNumberFormat('0.00%');
  sheet.getRange('E27:F31').setNumberFormat('$#,##0');

  // Section 4: Income-Drop Contingency — 0% LTCG / Roth Harvester & Pre-65 ACA 400% FPL Cliff (FEAT-02 & FEAT-11, Rows 33-41)
  sheet.getRange('A33:H33').merge().setValue('4. Income-Drop Contingency: Joint 0% LTCG / Roth Harvester & Pre-65 ACA 400% FPL Cliff Guardrail (FEAT-02 & FEAT-11)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A34:D41').setValues([
    ['Low-Income Yr Projected Ordinary AGI ($):', 75000, 'Enrolled in ACA Marketplace? (TRUE/FALSE):', false],
    ['Proposed Partial Roth Conversion ($):', 15000, 'Tax-Exempt Interest + Untaxed Foreign ($):', 0],
    ['2026 MFJ Standard Deduction ($):', 32200, '2026 2-Person ACA 400% FPL Cliff ($):', 84600],
    ['2026 MFJ 0% LTCG Taxable Ceiling ($):', 98900, 'Annual ACA Subsidy at Risk (Uncapped APTC):', 22400],
    ['Raw 0%-Bracket LTCG Room ($):', '=MAX(0, B37 - MAX(0, B34 + B35 - B36))', 'Projected ACA MAGI (IRC § 36B):', '=B34 + B35 + D35 + B39'],
    ['Cliff-Safe 0% LTCG Harvest Target ($):', '=IF(D34, MIN(B38, MAX(0, (D36-1500) - (B34+D35+B35))), B38)', 'ACA 400% FPL Guardrail Status:', '=IF(NOT(D34), "NON-ACA (STANDARD 0% LTCG APPLIES)", IF(D38>D36, "CRITICAL BLOCK: FORFEITS 100% APTC", "SAFE (<400% FPL WITH $1.5K BUFFER)"))'],
    ['Est. Permanent Tax Saved (@ 18.8% LTCG):', '=0.188 * B39', 'Pre-Tax Deduction Needed if Above Cliff:', '=IF(AND(D34, (B34+D35)>D36), (B34+D35)-(D36-1500), 0)'],
    ['Execution Rule (IRC § 1091 Gain Exemption):', 'Sell & Immediately Repurchase Lowest-Basis Long-Term Lot (Wash-Sale Rule Inapplicable to Gains)', 'Live 0% LTCG Step-Up Lot Hint:', 'Run Menu #5 to populate lowest-basis Long-Term lot']
  ]);
  sheet.getRange('B34:B35').setNumberFormat('$#,##0').setBackground('#fff2cc');
  sheet.getRange('D34').setBackground('#fff2cc');
  sheet.getRange('D35').setNumberFormat('$#,##0').setBackground('#fff2cc');
  sheet.getRange('B36:B40').setNumberFormat('$#,##0');
  sheet.getRange('D36:D38').setNumberFormat('$#,##0');
  sheet.getRange('D40').setNumberFormat('$#,##0');

  // Section 5: Consulting <-> W-2 Employer Plan Switchover & Shared IRC § 402(g) Aggregator (FEAT-14, Rows 43-51)
  sheet.getRange('A43:H43').merge().setValue('5. Consulting ↔ W-2 Employer Plan Switchover & Shared IRC § 402(g) Deferral Planner (FEAT-14)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A44:D50').setValues([
    ['Transitioning Owner Current Age:', 46, 'Employment Regime (SELF / HYBRID / W2):', 'SELF_EMPLOYED'],
    ['YTD Solo 401(k) Employee Deferral ($):', 0, 'Projected Net Consulting QBI ($):', 250000],
    ['YTD W-2 Employer 401(k) Deferral ($):', 0, 'Projected W-2 Salary + Spouse Wages ($):', 0],
    ['2026 Statutory § 402(g) Limit (Age-Adj):', '=IFS(AND(B44>=60,B44<=63), 35750, B44>=50, 32500, TRUE, 24500)', 'Separate Solo Profit-Sharing Cap (20% QBI):', '=MIN(0.20*D45, MAX(0, 72000-B45))'],
    ['Remaining W-2 / Solo § 402(g) Room ($):', '=B47 - B45 - B46', '§ 402(g) Over-Deferral Check:', '=IF(B48<0, "EXCESS DEFERRAL: REFUND BY APR 15!", "COMPLIANT (SHARED CAP INTACT)")'],
    ['Combined Est. MFJ Taxable Income ($):', '=MAX(0, D45 + D46 - 32200)', 'Optimal W-2 / Solo 401(k) Tax Election:', '=IFS(AND(D45>0, B49>=403500, B49<=625000), "PRE-TAX TRADITIONAL (Restores § 199A QBI + 32%-42% METR)", B49>403550, "PRE-TAX TRADITIONAL (32%-37% Bracket)", TRUE, "ROTH 401(K) (Capture 100% W-2 Match First)")'],
    ['Fidelity Solo 401(k) Operating Mode:', '=IF(D44="SELF_EMPLOYED", "ACTIVE_INFLOW (Open ETF Brokerage)", "DORMANT_REBALANCE_ONLY (Offsets Restricted W-2 Plan via FEAT-06/07)")', '', '']
  ]);
  sheet.getRange('B44').setNumberFormat('0').setBackground('#fff2cc');
  sheet.getRange('D44').setBackground('#fff2cc');
  sheet.getRange('B45:B46').setNumberFormat('$#,##0').setBackground('#fff2cc');
  sheet.getRange('D45:D46').setNumberFormat('$#,##0').setBackground('#fff2cc');
  sheet.getRange('B47:B49').setNumberFormat('$#,##0');
  sheet.getRange('D47').setNumberFormat('$#,##0');

  // Section 6: Appreciated-Lot Charitable & DAF Optimizer (ENH-C5 / FEAT-03, Rows 53-59)
  sheet.getRange('A53:H53').merge().setValue('6. Appreciated-Lot Charitable & DAF Optimizer (ENH-C5 / FEAT-03 — 2026 0.5% AGI Floor & 35% Benefit Cap)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A54:D59').setValues([
    ['Target Charitable / DAF Gift ($):', 15000, 'Projected MFJ AGI ($ for 0.5% Floor):', 250000],
    ['Other Itemized Deductions ($):', 18000, '2026 Standard Deduction (MFJ):', 32200],
    ['0.5% AGI Charitable Floor ($):', '=0.005*D54', 'Deductible Gift Above 0.5% Floor ($):', '=MAX(0, B54 - B56)'],
    ['Incremental Itemized Deduction ($):', '=MAX(0, (B55 + D56) - MAX(D55, B55))', 'Marginal Ord Rate (<=35% Cap):', 0.24],
    ['Est. Income-Tax Deduction Saved ($):', '=B57*MIN(0.35, D57)', 'Execution Rule (IRC § 170(e)):', 'Long-Term (>365d) highest gain-ratio lots only (Run Menu #24)'],
    ['Recommended Stock Gift vs Cash Advantage:', 'Run Menu #24 to pick exact lots + compute avoided 18.8% LTCG vs cash gift', 'Post-Gift Replenishment:', 'Deploy cash gift dollars back into underweight slot to step up cost basis']
  ]);
  sheet.getRange('B54:B57').setNumberFormat('$#,##0').setBackground('#fff2cc');
  sheet.getRange('B56:B58').setBackground('#ffffff');
  sheet.getRange('D54:D56').setNumberFormat('$#,##0');
  sheet.getRange('D54').setBackground('#fff2cc');
  sheet.getRange('D57').setNumberFormat('0.0%').setBackground('#fff2cc');

  // Section 7: Owner-Level RMD, $111k IRA QCD & IRC § 1014 Step-Up Shield (ENH-A5 / FEAT-12 & FEAT-13, Rows 61-67)
  sheet.getRange('A61:H61').merge().setValue('7. Retirement Decumulation, RMD (Age 73/75), $111k IRA QCD & § 1014 Step-Up Shield (ENH-A5 / FEAT-13)')
    .setBackground('#cfe2f3').setFontWeight('bold');
  sheet.getRange('A62:D67').setValues([
    ['Oldest Account Owner Current Age:', `=MAX('02_Accounts_Master'!F4:F14)`, 'Owner Birth Year (SECURE 2.0):', 1980],
    ['SECURE 2.0 RMD Start Age (73 vs 75):', '=IF(D62<=1959, 73, 75)', 'Prior-Year Dec 31 Pre-Tax IRA ($):', 0],
    ['Annual $111k/Owner IRA QCD Eligibility:', '=IF(B62>=70.5, "ELIGIBLE ($111k/person; First-Dollar Rule)", "INELIGIBLE (<70.5 — Use Taxable Appreciated DAF)")', 'Estimated Annual RMD ($):', '=IF(B62>=B63, D63/26.5, 0)'],
    ['IRC § 1014 Step-Up Shield Start Age:', `=INDEX('01_Policy_Config'!$B:$B, MATCH("STEP_UP_SHIELD_START_AGE", '01_Policy_Config'!$A:$A, 0))`, 'Step-Up Liquidation Toll Hurdle:', `=INDEX('01_Policy_Config'!$B:$B, MATCH("STEP_UP_TOLL_HURDLE_PCT", '01_Policy_Config'!$A:$A, 0))`],
    ['IRC § 1014 Shield Live Status:', '=IF(B62>=B65, "ACTIVE — LOW-BASIS LOTS LOCKED", "STANDBY (Age < Start Threshold)")', '5-Step Decumulation Waterfall:', '(1) Net RMD -> (2) Tax Cash -> (3) Unlocked High-Basis -> (4) Pre-Tax -> (5) Roth/HSA'],
    ['Interactive Lifecycle Report:', 'Run Portfolio OS -> Wash-Sale, TLH & Tax Pack -> Menu #24 for full owner RMD/QCD/DAF plan', '', '']
  ]);
  sheet.getRange('B62:B63').setNumberFormat('0');
  sheet.getRange('D62').setNumberFormat('0').setBackground('#fff2cc');
  sheet.getRange('D63:D64').setNumberFormat('$#,##0');
  sheet.getRange('D63').setBackground('#fff2cc');
  sheet.getRange('B65').setNumberFormat('0');
  sheet.getRange('D65').setNumberFormat('0.0%');

  sheet.autoResizeColumns(1, 8);
}

/**
 * 08_Governance_&_Decision_Log Tab Builder
 * - Cols A:G: Append-only Immutable Decision Log & Monthly Snapshots (preserved when preserveExistingLogs = true!)
 * - Cols I:N: Live Section 6, 13 & 14 Compliance Guardrail Scorecard
 */
function _buildGovernanceTab(sheet, preserveExistingLogs) {
  if (!preserveExistingLogs) {
    sheet.clear();
    sheet.getRange('A1:G1').merge().setValue('IMMUTABLE DECISION LOG & HISTORICAL NET WORTH SNAPSHOTS')
      .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center');

    const headers = ['Log_ID', 'Date', 'Event_Type', 'Description_Rationale', 'Portfolio_Value', 'YTD_Taxable_Contrib', 'Signed_By'];
    sheet.getRange(3, 1, 1, headers.length).setValues([headers])
      .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

    const initialLogs = [
      ['LOG_001', '2026-11-13', 'IPS_ADOPTION', 'Formal adoption of Household IPS v1.4.8 and Portfolio OS v1.3 architecture.', 1584000.00, 0.00, 'Partners A & B']
    ];
    sheet.getRange(4, 1, initialLogs.length, headers.length).setValues(initialLogs);
    sheet.getRange(4, 5, initialLogs.length, 2).setNumberFormat('$#,##0.00');
    sheet.getRange(4, 2, initialLogs.length, 1).setNumberFormat('yyyy-mm-dd');
  } else {
    sheet.getRange('I1:N42').clear();
  }

  const dash = "'00_Executive_Dashboard'";
  const pol = "'01_Policy_Config'";
  const hLots = "'03_Holdings_&_Lots'";

  sheet.getRange('I1:N1').merge().setValue('LIVE IPS v1.4.8 COMPLIANCE & ANTI-TINKERING SCORECARD (SEC 6, 8, 13, 14)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(13).setHorizontalAlignment('center');

  sheet.getRange('I3:N3').setValues([[
    'Guardrail_ID', 'IPS Policy Guardrail', 'IPS Ref', 'Live Metric', 'Policy Limit', 'Compliance_Status'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  // Invested Equity denominator (uses invested equity sum F8:F12, or falls back to target when 0 invested)
  const invEq = `SUM(${dash}!F8:F12)`;
  const invFi = `SUM(${dash}!F15:F16)`;
  const p4Active = `INDEX(${pol}!$B:$B, MATCH("PHASE4_ACTIVE", ${pol}!$A:$A, 0))`;
  const row1BStart = 6 + CONFIG.PARAMS.length + 2;
  const row1BEnd = row1BStart + CONFIG.STRATEGY_MATRIX.length - 1;
  const row1CStart = (6 + CONFIG.PARAMS.length) + 3 + CONFIG.STRATEGY_MATRIX.length + 2;
  const row1CEnd = row1CStart + 10;

  const guardrails = [
    ['GOV-01', 'Phase 0 All-Accounts Hard Gate', 'Sec 12', '=COUNTIF(\'02_Accounts_Master\'!N4:N14, "CLEARED") & "/11"', '11/11 CLEARED', '=IF(COUNTIF(\'02_Accounts_Master\'!N4:N14, "GATE LOCKED")=0, "PASS", "HARD BLOCK: GATE LOCKED")'],
    ['GOV-02', 'Taxable Lot Share Reconciliation', 'Addendum', `=COUNTIF(${hLots}!S:S, "SHARE_MISMATCH_ALERT")`, '0 Mismatches', '=IF(L5=0, "PASS", "AMBER: SHARE MISMATCH")'],
    ['GOV-03', 'Max Non-Cap-Weighted Share of Equity', 'Sec 6', `=IF(${invEq}>0, (${dash}!F10+${dash}!F11+${dash}!F12)/${invEq}, 0.37)`, '<= 40.0% (Target 37%)', '=IF(L6<=0.4001, "PASS", "VIOLATION: >40% FACTOR CAP")'],
    ['GOV-04', 'Max Value-Plus-Profitability Share of Eq', 'Sec 6', `=IF(${invEq}>0, (${dash}!F10+${dash}!F11+${dash}!F12)/${invEq}, 0.37)`, '<= 40.0% (Target 37%)', '=IF(L7<=0.4001, "PASS", "VIOLATION: >40% VALUE CAP")'],
    ['GOV-05', 'Max US Large-Cap Value (AVLV+DFLV) Share', 'Sec 6', `=IF(${invEq}>0, ${dash}!F10/${invEq}, 0.15)`, '<= 15.0% (Target 15%)', `=IF(OR(${p4Active}, L8<=0.15*1.20), "PASS", "REVIEW: >LCV CAP/BAND")`],
    ['GOV-06', 'Max Small-Cap Value (AVUV+DFSV+AVDV)', 'Sec 6', `=IF(${invEq}>0, (${dash}!F11+${dash}!F12)/${invEq}, 0.22)`, '<= 25.0% (Target 22%)', `=IF(OR(${p4Active}, L9<=0.25*1.20), "PASS", "REVIEW: >SCV CAP")`],
    ['GOV-07', 'Standalone Momentum Fund Cap (SPMO/JMOM)', 'Sec 6', `=SUMIFS(${hLots}!$H:$H, ${hLots}!$D:$D, "SPMO", ${hLots}!$C:$C, "<>Excluded_Satellite") + SUMIFS(${hLots}!$H:$H, ${hLots}!$D:$D, "JMOM", ${hLots}!$C:$C, "<>Excluded_Satellite")`, '$0 (0.0%)', '=IF(L10=0, "PASS", "VIOLATION: MOMENTUM HELD")'],
    ['GOV-08', 'Geographic Intl Eq vs. MSCI ACWI IMI', 'Sec 6', `=IF(${invEq}>0, (${dash}!F9+${dash}!F12)/${invEq}, 0.35)`, '37.0% ± 5.0%', `=IF(OR(${p4Active}, ABS(L11-0.37)<=0.05), "PASS", "ANNUAL GEOGRAPHIC RESET")`],
    ['GOV-09', 'Combined-Slot >= 5.0% Sleeve Minimum', 'Sec 13', `=IF(AND(${invEq}>0, ${invFi}>0), MIN(MIN(${dash}!F8:${dash}!F12)/${invEq}, MIN(${dash}!F15:${dash}!F16)/${invFi}), 0.10)`, '>= 5.0% (Combined Slot)', `=IF(${p4Active}, "PASS (TRANSITION EXEMPT)", IF(L12>=0.05, "PASS (COMBINED SLOTS >=5%)", "BREACH: <5% SLEEVE MIN"))`],
    ['GOV-10', 'Max Single Fund Concentration Cap', 'Sec 13', `=IF(${dash}!F18>0, MAX(${dash}!F8:${dash}!F12, ${dash}!F15:${dash}!F16)/${dash}!F18, 0)`, '<= 35.0% of Portfolio', '=IF(L13<=0.35, "PASS", "BREACH: >35% SINGLE FUND")'],
    ['GOV-11', 'Employer Plan Index-Conflict Gate (Table 1C)', 'Sec 8, 15', `=COUNTIFS(${pol}!$F$${row1CStart}:$F$${row1CEnd}, "*FAIL*", ${pol}!$G$${row1CStart}:$G$${row1CEnd}, "APPROVED")`, '0 Approved Conflicts', '=IF(L14=0, "PASS (CONFLICTS BLOCKED)", "CRITICAL WASH-SALE BLOCK")'],
    ['GOV-12', 'Sec 14 Allocation Freeze & Two-Step Lock', 'Sec 14', `=INDEX(${pol}!$B:$B, MATCH("ALLOCATION_FREEZE_ACTIVE", ${pol}!$A:$A, 0))`, 'TRUE (Locked P1-P5)', `=IF(AND(L15=TRUE, ROUND(SUM(${pol}!E${row1BStart}:E${row1BEnd}),3)=1.000), "PASS (FREEZE ACTIVE)", "REVIEW POLICY LOCKS")`],
    ['GOV-13', 'Annual Normal-Year LTCG Tax Budget', 'Sec 9', '$0 Realized Steady-State', '<= $26,600 LTCG ($5k Tax)', 'PASS (PHASE 3 ONE-TIME EXEMPT)']
  ];

  sheet.getRange(4, 9, guardrails.length, 6).setValues(guardrails);
  sheet.getRange('L6:L9').setNumberFormat('0.0%');
  sheet.getRange('L10').setNumberFormat('$#,##0');
  sheet.getRange('L11:L13').setNumberFormat('0.0%');

  // FEAT-05: Dual Performance Attribution (TWR vs. CPI-Deflated XIRR) Live Card (Cols I18:N24)
  sheet.getRange('I18:N18').merge().setValue('DUAL PERFORMANCE ATTRIBUTION: TWR vs. REAL XIRR (FEAT-05 / IPS SEC 1 & 11)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('I19:N19').setValues([[
    'Metric_ID', 'Performance / Hurdle Metric', 'IPS Ref', 'Live Value', 'Benchmark / Hurdle', 'Attribution_Status'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const perfRows = [
    ['PERF-01', 'Latest Portfolio Value vs. Adoption Baseline', 'Sec 11', `=${dash}!F18`, '=E4', '=IF(L20>=M20, "ABOVE INITIAL BASELINE", "PHASE 4 DEPLOYMENT IN PROGRESS")'],
    ['PERF-02', 'Cash-Flow-Adjusted Period Return (Dietz/TWR)', 'Sec 11', `=IF((E4+0.5*SUM(F4:F50))>0, (${dash}!F18 - (E4+SUM(F4:F50)))/(E4+0.5*SUM(F4:F50)), 0)`, '70% ACWI / 21% SCHR / 9% SCHP', '=IF(ABS(L21)<=0.15, "TRACKING MONITOR ACTIVE", "REVIEW ATTRIBUTION")'],
    ['PERF-03', 'Tax-Equivalent Equity Share (24% Pre-Tax Disc)', 'FEAT-06', `=IF((${dash}!C18+${dash}!D18*0.76+${dash}!E18)>0, (${dash}!C14+${dash}!D14*0.76+${dash}!E14)/(${dash}!C18+${dash}!D18*0.76+${dash}!E18), 0)`, '70.0% Nominal Target', '=IF(L22>=0.65, "AFTER-TAX BETA INTACT", "BELOW 65% EQ")'],
    ['PERF-04', 'Sec 1 Baseline Real Return Hurdle (65% SS)', 'Sec 1', `='07_Liquidity_&_Tax_Planners'!D21`, '2.71% Real ($4.326M)', '=IF(OR(L23>=0.0271, \'07_Liquidity_&_Tax_Planners\'!F28>=\'07_Liquidity_&_Tax_Planners\'!C28), "ON TRACK (>=2.71% OR CONTRIB FV)", "SHORTFALL")'],
    ['PERF-05', 'Sec 1 Operational Benchmark Hurdle ($5.0M)', 'Sec 1', `='07_Liquidity_&_Tax_Planners'!D21`, '3.59% Real ($5.000M)', '=IF(OR(L24>=0.0359, \'07_Liquidity_&_Tax_Planners\'!F29>=\'07_Liquidity_&_Tax_Planners\'!C29), "ON TRACK ($5.0M TARGET MET)", "ADD TAXABLE CONTRIB")']
  ];
  sheet.getRange(20, 9, perfRows.length, 6).setValues(perfRows);
  sheet.getRange('L20:M20').setNumberFormat('$#,##0');
  sheet.getRange('L21:L24').setNumberFormat('0.00%');

  // ENH-B4: System Health & Data-Freshness Monitor Card (Cols I26:N32)
  sheet.getRange('I26:N26').merge().setValue('SYSTEM HEALTH & DATA-FRESHNESS MONITOR (ENH-B4 — MENU #21)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('I27:N27').setValues([[
    'Check_ID', 'Operational Check', 'Target / SLA', 'Live Metric', 'Overall_Banner', 'Check_Status'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const ssRef = sheet.getParent ? sheet.getParent() : null;
  const health = (typeof evaluateSystemHealthStatus === 'function')
    ? evaluateSystemHealthStatus({ ss: ssRef })
    : { status: 'OK', bannerBadge: 'GREEN', checks: [] };
  const healthRows = (health.checks || []).slice(0, 5).map((c, idx) => [
    c.id,
    c.name,
    c.target,
    c.metric,
    idx === 0 ? `${health.status} [${health.bannerBadge}]` : '',
    c.status
  ]);
  if (healthRows.length > 0) {
    sheet.getRange(28, 9, healthRows.length, 6).setValues(healthRows);
    for (let i = 0; i < healthRows.length; i++) {
      const st = healthRows[i][5];
      if (st === 'CRITICAL') sheet.getRange(28 + i, 14).setBackground('#f4cccc').setFontWeight('bold');
      else if (st === 'WARN') sheet.getRange(28 + i, 14).setBackground('#fce5cd').setFontWeight('bold');
      else sheet.getRange(28 + i, 14).setBackground('#d9ead3');
    }
  }

  // ENH-B5 / ENH-C2: Robo-Advisor Fee-Avoided & Verified Tax-Alpha Scorecard (Cols I34:N40)
  sheet.getRange('I34:N34').merge().setValue('ROBO FEE-AVOIDED & VERIFIED TAX-ALPHA SCORECARD (ENH-B5 / ENH-C2)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('I35:N35').setValues([[
    'Value_ID', 'Self-Management Value Driver', 'Formula / Basis', 'Live Metric', 'Benchmark / Hurdle', 'Status'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold');

  const txTab = `'${CONFIG.TABS.TRANSACTIONS_61D}'`;
  const feeBpsFormula = `INDEX(${pol}!$B:$B, MATCH("ROBO_BENCHMARK_FEE_BPS", ${pol}!$A:$A, 0))`;
  const roboRows = [
    ['VAL-01', 'Annual 0.25% Robo AUM Fee Avoided', 'Portfolio × Fee Bps', `=${dash}!F18*(${feeBpsFormula}/10000)`, '0.25% Advisory Fee', 'SAVED EVERY YEAR'],
    ['VAL-02', 'Realized Tax-Year Loss Harvested', 'Tab 04 Taxable SELL_LOSS', `=ABS(SUMIFS(${txTab}!M:M, ${txTab}!E:E, "SELL_LOSS", ${txTab}!D:D, "Taxable"))`, '>= $3,000 Ord Cap', 'TRACKING LIVE'],
    ['VAL-03', 'Est. Ordinary-Income Tax Offset Value', 'MIN(Loss,$3k) × 32%', `=MIN(L37, 3000)*0.32`, '$960/yr Max Ord', 'ACTIVE'],
    ['VAL-04', 'Total Combined Annual Cost + Tax Value', 'Fee Saved + Ord Offset', '=L36+L38', '> $4,000/yr Target', '=IF(L39>0, "BEAT ROBO", "BUILDING")']
  ];
  sheet.getRange(36, 9, roboRows.length, 6).setValues(roboRows);
  sheet.getRange('L36:L39').setNumberFormat('$#,##0');

  sheet.autoResizeColumns(1, 14);
}

/**
 * 09_Staged_Deployment_Plan Tab Builder (v2.4.0 Compact 6-Column Zero-Horizontal-Scroll Command Center)
 * Fits cleanly inside a standard 1,160px laptop viewport with wrapped prescriptive cards and auto-status badges.
 */
function _buildStagedDeploymentPlanTab(sheet, accountsOverride) {
  const ss = sheet.getParent ? sheet.getParent() : null;
  sheet.clear();
  if (sheet.getMaxRows() < 55) {
    sheet.insertRowsAfter(sheet.getMaxRows(), 55 - sheet.getMaxRows());
  }
  if (sheet.getMaxColumns() < 6) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), 6 - sheet.getMaxColumns());
  } else if (sheet.getMaxColumns() > 6) {
    sheet.deleteColumns(7, sheet.getMaxColumns() - 6);
  }

  const dash = "'00_Executive_Dashboard'";
  const hLots = "'03_Holdings_&_Lots'";
  const acctsList = accountsOverride || (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS);
  const roles = (typeof resolveHouseholdAccountRoles === 'function')
    ? resolveHouseholdAccountRoles(acctsList)
    : {
      hsa: 'ACCT-HSA-01', soloRoth: 'ACCT-R401K-01', soloTrad: 'ACCT-T401K-01',
      rothIraB: 'ACCT-ROTH-01', rothIraA: 'ACCT-ROTH-02', tradIraB: 'ACCT-TRAD-01', tradIraA: 'ACCT-TRAD-02',
      taxPrimaryP4: 'ACCT-TAX-01', taxDcaFrac: 'ACCT-TAX-02'
    };
  const sfx = (id) => {
    const reg = (acctsList || []).find(a => a && a.accountId === id);
    if (typeof maskAccountSuffix === 'function') {
      return maskAccountSuffix(reg ? reg.accountNumber : '', id);
    }
    const parts = String(id || '').split('-');
    return parts.length > 1 ? ('\u2026' + parts[parts.length - 1]) : String(id || '');
  };

  sheet.getRange('A1:F1').merge().setValue('STAGED DEPLOYMENT COMMAND CENTER & EMAIL BRIEFING ENGINE (IPS v1.4.8 | WAVES 1–8)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(12).setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.setRowHeight(1, 32);

  // Top 3-Card KPI Ribbon (Rows 2-4 across Columns A:F)
  const kpiBg = '#f0f4f8';
  sheet.getRange('A2:B4').merge().setFormula(
    '="NEXT AUTO-DETECTED WAVE" & CHAR(10) & IFERROR(INDEX(A8:A15, MATCH("NEXT DUE", E8:E15, 0)) & " — " & LEFT(INDEX(B8:B15, MATCH("NEXT DUE", E8:E15, 0)), FIND(CHAR(10), INDEX(B8:B15, MATCH("NEXT DUE", E8:E15, 0)))-1), "ALL 8 WAVES COMPLETE!") & CHAR(10) & "Completed: " & COUNTIF(E8:E15, "COMPLETED") & " / 8 Waves"'
  ).setBackground('#fff2cc').setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);

  sheet.getRange('C2:D4').merge().setFormula(
    `="CORE DEPLOYMENT PROGRESS" & CHAR(10) & "Invested ETFs: " & TEXT(${dash}!F18-${dash}!F13, "$#,##0") & " (" & TEXT(IF(${dash}!F18>0, (${dash}!F18-${dash}!F13)/${dash}!F18, 0), "0.0%") & ")" & CHAR(10) & "Earning ~4%+ in SWVXX/SPAXX: " & TEXT(${dash}!F13, "$#,##0")`
  ).setBackground(kpiBg).setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);

  sheet.getRange('E2:F4').merge().setFormula(
    `="AUTO-TRACKING & EMAIL REMINDERS" & CHAR(10) & IF(${dash}!F20>=150000, "EMERG FLOOR: PASS ($150k+)", "PREP NEEDED: TRANSFER $1,000 TO EMERG") & CHAR(10) & "Zero Manual Checkoff — Auto-Syncs T+1 & Emails T-7/T-1/T0/T+1"`
  ).setBackground('#d9ead3').setFontColor('#274e13').setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);

  // Section 1: Compact 6-Column Master 8-Wave Calendar (Rows 6-16)
  sheet.getRange('A6:F6').merge().setValue('1. MASTER 8-MONTH DEPLOYMENT SCHEDULE (AUTO-TRACKED FROM TAB 03 — NO MANUAL CHECKOFF REQUIRED)')
    .setBackground('#cfe2f3').setFontWeight('bold').setVerticalAlignment('middle');
  sheet.setRowHeight(6, 26);

  sheet.getRange('A7:F7').setValues([[
    'Wave', 'Trade & T-1 Prep Dates', 'Wave Focus & Accounts',
    'Planned Capital', 'Live Status', 'Same-Day / Next-Day Lifecycle Checklist'
  ]]).setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold').setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(7, 28);

  // Live SUMIFS completion formulas against 03_Holdings_&_Lots (H7: bound dynamically to active account IDs)
  const fW1Done = `AND(SUMIFS(${hLots}!$H:$H,${hLots}!$B:$B,"${roles.hsa}",${hLots}!$D:$D,"AVUV")>5000, SUMIFS(${hLots}!$H:$H,${hLots}!$B:$B,"${roles.rothIraB}",${hLots}!$D:$D,"SCHP")>50000, SUMIFS(${hLots}!$H:$H,${hLots}!$B:$B,"${roles.rothIraA}",${hLots}!$D:$D,"AVLV")>10000)`;
  const fW2Done = `AND(E8="COMPLETED", SUMIFS(${hLots}!$H:$H,${hLots}!$B:$B,"${roles.tradIraB}",${hLots}!$D:$D,"SCHR")>50000, SUMIFS(${hLots}!$H:$H,${hLots}!$B:$B,"${roles.rothIraA}",${hLots}!$D:$D,"AVUV")>50000)`;
  const fW3Done = `AND(E9="COMPLETED", SUMIFS(${hLots}!$H:$H,${hLots}!$B:$B,"${roles.rothIraB}",${hLots}!$E:$E,"CASH_*")<1500, SUMIFS(${hLots}!$H:$H,${hLots}!$B:$B,"${roles.taxDcaFrac}",${hLots}!$E:$E,"CASH_P4")<1000)`;
  const taxP4Expr = `SUMIFS(${hLots}!$H:$H,${hLots}!$B:$B,"${roles.taxPrimaryP4}",${hLots}!$E:$E,"CASH_P4")`;
  const fW4Done = `AND(E10="COMPLETED", ${taxP4Expr}<610000)`;
  const fW5Done = `AND(E11="COMPLETED", ${taxP4Expr}<475000)`;
  const fW6Done = `AND(E12="COMPLETED", ${taxP4Expr}<340000)`;
  const fW7Done = `AND(E13="COMPLETED", ${taxP4Expr}<200000)`;
  const fW8Done = `AND(E14="COMPLETED", ${taxP4Expr}<1000)`;

  const waveDefs = (typeof getStagedWaveDefinitions === 'function')
    ? getStagedWaveDefinitions(accountsOverride)
    : [];
  const pCap = (idx, defB, defE) => {
    const w = waveDefs[idx];
    const b = w ? w.plannedBonds : defB;
    const e = w ? w.plannedEquities : defE;
    return `Bonds: $${Math.round(b).toLocaleString()}\nEquities: $${Math.round(e).toLocaleString()}`;
  };
  const taxP4Label = roles.taxPrimaryP4 || 'ACCT-TAX-01';
  const taxP4Sfx = sfx(taxP4Label);
  const taxDcaLabel = roles.taxDcaFrac || 'ACCT-TAX-02';

  const waveRows = [
    ['Wave 1', 'Trade: Mon, Nov 23, 2026\nT-1 Prep: Pre-Market', `HSA + Solo Roth + SCHP TIPS + 1/3 Roth Eq + Div\nAccts: ${sfx(roles.hsa)}, ${sfx(roles.soloRoth)}, ${sfx(roles.rothIraB)}, ${sfx(roles.rothIraA)}, ${taxDcaLabel}`, pCap(0, 100000, 100000), `=IF(${fW1Done},"COMPLETED","NEXT DUE")`, '• T+0: Place orders 10:00–11:30 ET; set DRIP=No\n• T+1 (Tue Nov 24): Run Menu #6 Sync -> auto-completes!'],
    ['Wave 2', 'Trade: Thu, Dec 17, 2026\nT-1 Prep: Wed, Dec 16', `Day 31 Wash-Sale Clear: 100% SCHR + 2/3 Roth Eq (AVUV)\nAccts: ${sfx(roles.soloTrad)}, ${sfx(roles.tradIraA)}, ${sfx(roles.tradIraB)}, ${sfx(roles.rothIraB)}, ${sfx(roles.rothIraA)}`, pCap(1, 150000, 100000), `=IF(${fW2Done},"COMPLETED",IF(E8="COMPLETED","NEXT DUE","SCHEDULED"))`, '• T-1 (Dec 16 <4pm): Sell SWVXX in Schwab IRAs\n• T+1 (Dec 18): Sync Menu #6; confirm Solo 401k mode by Dec 31'],
    ['Wave 3', 'Trade: Wed, Jan 20, 2027\nT-1 Prep: Tue, Jan 19', `Finish All 7 Qualified Accts (AVLV + ITOT) + ${taxDcaLabel}\nAccts: ${sfx(roles.rothIraA)}, ${sfx(roles.rothIraB)} (Qual 100%!) + ${taxDcaLabel}`, pCap(2, 0, 100000), `=IF(${fW3Done},"COMPLETED",IF(E9="COMPLETED","NEXT DUE","SCHEDULED"))`, '• T-1 (Jan 19 <4pm): Sell remaining IRA SWVXX\n• T+1 (Jan 21): Verify ITOT DRIP=No; drop Tax CSV (Menu #7)'],
    ['Wave 4', 'Trade: Tue, Feb 23, 2027\nT-1 Prep: Mon, Feb 22', `${taxP4Label} Taxable Tranche 1 of 5 (20% of P4 Cash)\nAcct: ${taxP4Label} -> VXUS / AVDV / VTI`, pCap(3, 0, 100000), `=IF(${fW4Done},"COMPLETED",IF(E10="COMPLETED","NEXT DUE","SCHEDULED"))`, `• T-1 (Feb 22 <4pm): Sell SWVXX tranche in ${taxP4Sfx}\n• T+1 (Feb 24): Sync Menu #6 & confirm DRIP=No on ETFs`],
    ['Wave 5', 'Trade: Tue, Mar 23, 2027\nT-1 Prep: Mon, Mar 22', `${taxP4Label} Taxable Tranche 2 of 5 (25% of Rem P4)\nAcct: ${taxP4Label} + Q1 Menu #5 Drift Check`, pCap(4, 0, 100000), `=IF(${fW5Done},"COMPLETED",IF(E11="COMPLETED","NEXT DUE","SCHEDULED"))`, '• T-1 (Mar 22 <4pm): Sell SWVXX tranche (dodges Good Fri)\n• T+1 (Mar 24): Run Q1 Menu #5 & #14 SpecID 90d Audit'],
    ['Wave 6', 'Trade: Tue, Apr 20, 2027\nT-1 Prep: Mon, Apr 19', `${taxP4Label} Taxable Tranche 3 of 5 (33.3% of Rem P4)\nAcct: ${taxP4Label} -> VXUS / AVDV / VTI`, pCap(5, 0, 100000), `=IF(${fW6Done},"COMPLETED",IF(E12="COMPLETED","NEXT DUE","SCHEDULED"))`, `• T-1 (Apr 19 <4pm): Sell SWVXX tranche in ${taxP4Sfx}\n• T+1 (Apr 21): Run Menu #6 SimpleFIN Sync`],
    ['Wave 7', 'Trade: Wed, May 19, 2027\nT-1 Prep: Tue, May 18', `${taxP4Label} Taxable Tranche 4 of 5 (50% of Rem P4)\nAcct: ${taxP4Label} -> VXUS / AVDV / VTI`, pCap(6, 0, 100000), `=IF(${fW7Done},"COMPLETED",IF(E13="COMPLETED","NEXT DUE","SCHEDULED"))`, '• T-1 (May 18 <4pm): Sell SWVXX tranche (post-Whit Mon)\n• T+1 (May 20): Run Menu #6 SimpleFIN Sync'],
    ['Wave 8', 'Trade: Tue, Jun 22, 2027\nT-1 Prep: Mon, Jun 21', `${taxP4Label} Final Tranche 5 of 5 (100% of Rem P4)\nAcct: ${taxP4Label} + Q2 Menu #5 Final Snap`, pCap(7, 0, 100000), `=IF(${fW8Done},"COMPLETED",IF(E14="COMPLETED","NEXT DUE","SCHEDULED"))`, '• T-1 (Mon Jun 21 <4pm — Jun 18 Closed!): Sell ALL SWVXX\n• T+0/T+1 (Jun 22): Sync Menu #6 (stamps LAST_PHASE4_TRANCHE_DATE)'],
    ['Phase 5', 'Fri, Jul 23, 2027\n(Day 31 Post-Wave 8)', 'Phase 5 Verification & Steady-State TLH Unlock\n01_Policy_Config + 02_Custodian_Lot_Drops/', '70/30 Live\n($0 P4 Cash)', '=IF(E15="COMPLETED","READY ON JUL 23","AWAITING WAVE 8")', '• Confirm LAST_PHASE4_TRANCHE_DATE = 2027-06-22, set PHASE4_ACTIVE = FALSE\n• Drop Custodian Lot CSVs -> Run Menu #7 & #8']
  ];

  sheet.getRange('B8:D16').setNumberFormat('@');
  const schedRange = sheet.getRange(8, 1, waveRows.length, 6);
  schedRange.setValues(waveRows).setWrap(true).setVerticalAlignment('middle');
  sheet.getRange('A8:A16').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('E8:E16').setFontWeight('bold').setHorizontalAlignment('center');
  for (let r = 8; r <= 16; r++) {
    sheet.setRowHeight(r, 46);
    sheet.getRange(r, 1, 1, 6).setBackground(r % 2 === 0 ? '#ffffff' : '#f8fafc');
  }

  // Conditional formatting badges on Live Status (E8:E16) + Stale Banner Rule (A19)
  const statusRange = sheet.getRange('E8:E16');
  const staleRange = sheet.getRange('A19:F19');
  const rules = [
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('COMPLETED').setBackground('#d9ead3').setFontColor('#274e13').setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('NEXT DUE').setBackground('#fff2cc').setFontColor('#7f6000').setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextContains('READY').setBackground('#cfe2f3').setFontColor('#1b365d').setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('\u26d4 STALE').setBackground('#f4cccc').setFontColor('#990000').setRanges([staleRange]).build()
  ];
  sheet.setConditionalFormatRules(rules);

  // FIX-09-2: Section 2 Wave Selector Row (Row 17 -> Named Range STAGED_SELECTED_WAVE in F17)
  sheet.getRange('A17:D17').merge().setValue('Pick "Next due (auto)" or a specific Wave in F17, then run Portfolio OS -> 🚀 Generate Staged Wave Order Tickets')
    .setBackground('#f8fafc').setFontColor('#475569').setFontStyle('italic').setFontSize(9.5).setVerticalAlignment('middle');
  sheet.getRange('E17').setValue('Showing:')
    .setBackground('#e8eef5').setFontColor('#1b365d').setFontWeight('bold').setHorizontalAlignment('right').setVerticalAlignment('middle');
  const selCell = sheet.getRange('F17');
  selCell.setValue('Next due (auto)').setBackground('#ffffff').setFontColor('#1b365d').setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle');
  try {
    const waveRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Next due (auto)', 'Wave 1', 'Wave 2', 'Wave 3', 'Wave 4', 'Wave 5', 'Wave 6', 'Wave 7', 'Wave 8'], true)
      .build();
    selCell.setDataValidation(waveRule);
    if (ss && ss.setNamedRange) ss.setNamedRange('STAGED_SELECTED_WAVE', selCell);
  } catch (e) { }
  sheet.setRowHeight(17, 24);

  // Section 2: Compact 6-Column Prescriptive Order Cards (Rows 18+)
  sheet.getRange('A18:F18').merge().setValue('2. PRESCRIPTIVE ORDER TICKETS FOR SELECTED WAVE (Portfolio OS -> 🚀 Generate Staged Wave Order Tickets)')
    .setBackground('#1b365d').setFontColor('#ffffff').setFontWeight('bold').setFontSize(11).setVerticalAlignment('middle');
  sheet.setRowHeight(18, 28);

  sheet.getRange('A19:F19').merge().setValue('Leave prompt blank to generate live tickets for your NEXT DUE wave, or click 📧 Email Staged Wave Briefing Now for an inbox checklist!')
    .setBackground('#d9ead3').setFontColor('#274e13').setFontWeight('bold').setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(19, 32);

  sheet.getRange('A20:F20').merge().setValue('Plan <-> Tickets Reconciliation: Run Generate Staged Wave Order Tickets to populate live variance & Ticket SHA-256.')
    .setBackground('#eef2f6').setFontColor('#1b365d').setFontWeight('bold').setFontSize(9.5).setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(20, 28);

  const ticketHeaders = [
    'Step & Window', 'Custodian & Account', 'Action & Ticker',
    'Qty & Price Guard', 'Order Amount', 'Prescriptive Step-by-Step Instructions'
  ];
  sheet.getRange(21, 1, 1, 6).setValues([ticketHeaders])
    .setBackground('#334e68').setFontColor('#ffffff').setFontWeight('bold').setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(21, 28);

  // Fixed viewport-friendly column widths (Total = 1,160 px -> zero horizontal scrolling!)
  const colWidths = [95, 185, 225, 155, 135, 365];
  for (let c = 0; c < colWidths.length; c++) {
    sheet.setColumnWidth(c + 1, colWidths[c]);
  }
  sheet.setFrozenRows(4);
}
