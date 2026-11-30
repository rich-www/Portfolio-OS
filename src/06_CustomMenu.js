/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 6: Custom Menu & User Interface Actions
 *
 * Automatically creates the "Portfolio OS" custom menu in Google Sheets
 */

/**
 * UX-03: Declarative 4-Item Verb-First Menu Specification + "All tools (advanced)" Submenu
 * Pure structure allows both onOpen() and headless acceptance tests (T135) to verify 100% handler coverage.
 */
function getPortfolioOsMenuSpec(options) {
  const opts = options || {};
  const lbl = (k, fb) => (typeof getMenuLabel === 'function' ? getMenuLabel(k, fb) : (fb || k));
  let showFeat22Preview = false;
  if (opts.enableFeat22Preview !== undefined) {
    showFeat22Preview = Boolean(opts.enableFeat22Preview);
  } else if (opts.policyParams && opts.policyParams.FEAT22_TAXABLE_REBAL_PREVIEW !== undefined) {
    showFeat22Preview = Boolean(opts.policyParams.FEAT22_TAXABLE_REBAL_PREVIEW);
  } else if (!__POS_UNIT_TEST_ISOLATION__ && opts.ss && typeof _getPolicyParamBoolean === 'function') {
    try {
      showFeat22Preview = _getPolicyParamBoolean(opts.ss, 'FEAT22_TAXABLE_REBAL_PREVIEW', false);
    } catch (e) {
      showFeat22Preview = false;
    }
  }

  const syncCsvItems = [
    { label: lbl('SYNC_SIMPLEFIN', 'Sync brokerage balances now'), handler: 'menuSyncSimpleFinNow' },
    { label: lbl('PROCESS_LOT_CSVS', 'Import dropped brokerage lot CSVs'), handler: 'menuProcessLotDrops' },
    { label: lbl('VERIFY_SHARE_INTEGRITY', 'Verify taxable share totals'), handler: 'menuVerifyTaxableShareIntegrity' },
    { label: lbl('DISCOVER_SIMPLEFIN', 'Discover SimpleFIN account IDs'), handler: 'menuListSimpleFinAccounts' }
  ];

  const settingsHelpItems = [
    { label: lbl('AI_SETTINGS_PROFILE', 'AI Copilot, API keys & household profile'), handler: 'menuOpenAiSettingsAndProfileModal' },
    { label: lbl('GUIDED_SETUP_WIZARD', 'Guided portfolio setup wizard'), handler: 'menuOpenArchetypeSetupWizard' },
    { label: lbl('TOGGLE_SIMPLE_VIEW', 'Switch Simple / Expert view (3 vs 10 tabs)'), handler: 'menuToggleSimpleAdvancedTabs' },
    { label: lbl('CONFIRM_SPECID', 'Confirm brokerage SpecID settings'), handler: 'menuConfirmSpecIdAudit' },
    { label: lbl('HEALTH_AND_BACKUP', 'System health, reconciliation & backup'), handler: 'menuOpenHealthReconAndBackup' },
    { label: lbl('INSTALL_TRIGGERS', 'Install scheduled sync & email triggers'), handler: 'menuInstallIngestionTriggers' },
    { label: lbl('UPGRADE_LAYOUTS_SAFE', 'Upgrade layouts safely (keeps lots)'), handler: 'menuUpgradeLayoutsSafe' },
    { label: lbl('OPEN_GLOSSARY', 'Plain-English investing glossary'), handler: 'menuOpenPlainEnglishGlossary' }
  ];

  const advancedGroups = [
    {
      title: 'Manual fallback & tax tools',
      items: [
        { label: lbl('GET_BUY_ORDERS', 'Get my buy orders'), handler: 'menuOpenUnifiedInflowQueue' },
        { label: lbl('RECONCILE_SALE', "Record a sale's gain/loss"), handler: 'menuReconcileUnreconciledSale' },
        { label: lbl('RECONCILE_1099B', 'Annual 1099-B & CPA tax pack'), handler: 'menuOpen1099BTaxPack' },
        { label: lbl('SEND_WEEKLY_CHECKIN', 'Send weekly check-in email now'), handler: 'menuSendWeeklyCheckInNow' },
        { label: lbl('EXPORT_CALENDAR_ICS', 'Export deadlines calendar (.ics)'), handler: 'menuExportDeadlinesCalendarIcs' },
        { label: lbl('CONTINUITY_SAFE_MODE', 'Successor runbook & SAFE_MODE'), handler: 'menuOpenContinuityRunbook' },
        ...(showFeat22Preview ? [{ label: lbl('TAXABLE_REBALANCE_SOLVER', 'Tax-budgeted taxable rebalance solver'), handler: 'menuOpenTaxBudgetedRebalanceSolver' }] : [])
      ]
    },
    {
      title: 'Developer, templates & QA',
      items: [
        { label: lbl('BACKUP_ACCOUNTS_PROPS', 'Backup accounts to private ScriptProperties'), handler: 'menuSaveLocalHouseholdConfigToProps' },
        { label: lbl('LOAD_DEMO_HOUSEHOLD', 'Load 5-min synthetic demo household'), handler: 'menuLoadSyntheticDemoHousehold' },
        { label: lbl('SANITIZE_PUBLIC_COPY', 'Sanitize copy as public template'), handler: 'menuSanitizeCopyAsPublicTemplate' },
        { label: lbl('RUN_CORE_TESTS', 'Run core acceptance suite (T1-T213)'), handler: 'menuRunAcceptanceTests' },
        { label: lbl('RUN_INGESTION_TESTS', 'Run ingestion acceptance tests (I-1 to I-12)'), handler: 'menuRunIngestionTests' },
        { label: lbl('BUILD_RESET_WORKBOOK', 'Build / reset workbook structure'), handler: 'buildWorkbookStructure' }
      ]
    }
  ];

  return {
    topLevelActions: [
      { label: lbl('DO_MY_ROUTINE', '▶ Do my routine'), handler: 'menuDoMyRoutine' },
      { label: lbl('COCKPIT', '⚡ Today'), handler: 'menuOpenActionCockpit' },
      { label: lbl('AI_COPILOT_WORKSPACE', '🤖 AI Copilot (full view)'), handler: 'menuOpenAiCopilotWorkspace' },
      { label: lbl('GET_WAVE_ORDERS', "Get today's wave orders"), handler: 'menuGenerateStagedWaveTickets' }
    ],
    topLevelSubmenus: [
      { label: lbl('SYNC_AND_CSVS_MENU', '🔄 Sync & CSVs'), items: syncCsvItems },
      { label: lbl('SETTINGS_HELP', '⚙️ Settings & help'), items: settingsHelpItems }
    ],
    advancedMenuLabel: lbl('ALL_TOOLS_ADVANCED', 'All tools (advanced)'),
    advancedGroups
  };
}

function onOpen(e) {
  const ui = SpreadsheetApp.getUi();
  const isAuthNone = Boolean(
    e && e.authMode !== undefined &&
    ((typeof ScriptApp !== 'undefined' && ScriptApp.AuthMode && e.authMode === ScriptApp.AuthMode.NONE) ||
      String(e.authMode) === 'NONE')
  );
  let ss = null;
  if (!isAuthNone) {
    try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (err) { ss = null; }
  }
  let spec;
  try {
    spec = getPortfolioOsMenuSpec({ ss });
  } catch (err) {
    spec = getPortfolioOsMenuSpec({ ss: null });
  }
  const rootMenu = ui.createMenu('Portfolio OS');

  for (const act of spec.topLevelActions) {
    rootMenu.addItem(act.label, act.handler);
  }
  for (const sub of spec.topLevelSubmenus) {
    const subUi = ui.createMenu(sub.label);
    for (const it of sub.items) {
      subUi.addItem(it.label, it.handler);
    }
    rootMenu.addSubMenu(subUi);
  }

  rootMenu.addSeparator();
  const advUi = ui.createMenu(spec.advancedMenuLabel);
  for (const grp of spec.advancedGroups) {
    const grpUi = ui.createMenu(grp.title);
    for (const it of grp.items) {
      grpUi.addItem(it.label, it.handler);
    }
    advUi.addSubMenu(grpUi);
  }
  rootMenu.addSubMenu(advUi);
  rootMenu.addToUi();

  try {
    if (!isAuthNone && ss && typeof _getPolicyParamBoolean === 'function' && _getPolicyParamBoolean(ss, 'AUTO_OPEN_COCKPIT_ON_LOAD', false)) {
      menuOpenActionCockpit();
    }
  } catch (err) { }
}

function menuDoMyRoutine() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  try {
    const aSh = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
    const tSh = ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null;
    const accts = aSh && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(aSh) : [];
    if (tSh && typeof healNonTaxableUnreconciledSales === 'function') healNonTaxableUnreconciledSales(tSh, accts);
  } catch (e) { }
  const res = buildGuidedRoutineSidebarHtml({ ss });
  ui.showSidebar(HtmlService.createHtmlOutput(res.html).setTitle('Portfolio OS Guided Routine'));
}

function menuOpenPlainEnglishGlossary() {
  const ui = SpreadsheetApp.getUi();
  const view = renderPlainEnglishGlossaryHtml('');
  ui.showModalDialog(
    HtmlService.createHtmlOutput(view.html).setWidth(820).setHeight(580),
    'Plain-English Investing Glossary'
  );
}

function routineMarkStepDone(stepId, accountId, ticker, estDollars) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  markGuidedRoutineStepDone({
    ss,
    stepId,
    accountId,
    ticker,
    estDollars: parseFloat(estDollars) || 0
  });
  return buildGuidedRoutineSidebarHtml({ ss }).html;
}

function routineJumpToTarget(targetKey) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return navigateToNamedTarget(targetKey, ss);
}

function menuSendWeeklyCheckInNow() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const res = sendWeeklyCheckInEmail({ ss, forceOnDemand: true, dryRun: false });
  if (!res.sent) {
    ui.alert('Weekly Check-In Email Not Sent', `Reason: ${res.reason || 'Check NOTIFICATION_EMAIL on 01_Policy_Config.'}`, ui.ButtonSet.OK);
    return;
  }
  ui.alert('Weekly Check-In Email Sent', `Sent "${res.subject}" (${res.isoWeekKey}).\n\n${res.heartbeatLine}`, ui.ButtonSet.OK);
}

function menuOpenBackdoorRothAndEstTaxModal() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const accountsSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  const holdingsSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : (typeof getEffectiveDefaultAccounts === 'function' ? getEffectiveDefaultAccounts() : []);
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const view = renderBackdoorRothAndEstimatedTaxHtml({ ss, accounts, holdings });
  ui.showModalDialog(
    HtmlService.createHtmlOutput(view.html).setWidth(880).setHeight(620),
    'Backdoor Roth Pro-Rata & Q4 Estimated-Tax Safe Harbor'
  );
}

function menuUpgradeLayoutsSafe() {
  const ui = SpreadsheetApp.getUi();
  upgradeEngineAndGovernanceTabs();
  try { onOpen(); } catch (e) { }
  ui.alert(
    `Portfolio OS Open-Source & Today Suite Upgraded (v${CONFIG.VERSION} | Schema v${CONFIG.SCHEMA_VERSION})`,
    'Safely upgraded Tabs 00, 01, 05, 06, 07, 08, 09 — preserving all Accounts (Tab 02), Lots (Tab 03), Transactions (Tab 04) & Decision Logs while activating Guided Routine Runner (▶ Do my routine), Estate & Beneficiary Audit, HSA Receipt Reserve Ledger, Tax-Budgeted Taxable Rebalance, Survivor & Social Security Optimizer, and Concentrated Unwind Planner!',
    ui.ButtonSet.OK
  );
}

function menuSaveLocalHouseholdConfigToProps() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const acctSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  if (!acctSheet || acctSheet.getLastRow() < 4) {
    ui.alert('No Accounts Found', '02_Accounts_Master has no account rows to back up.', ui.ButtonSet.OK);
    return;
  }
  const vals = acctSheet.getRange(4, 1, acctSheet.getLastRow() - 3, 15).getValues();
  const accounts = vals.filter(r => r[0]).map(r => ({
    accountId: String(r[0]).trim(),
    accountName: String(r[1] || '').trim(),
    custodian: String(r[2] || '').trim(),
    accountNumber: String(r[3] || '').trim(),
    owner: String(r[4] || '').trim(),
    ownerAge: parseInt(r[5], 10) || 50,
    taxBucket: String(r[6] || '').trim(),
    specIdActive: Boolean(r[7]),
    dripDisabled: Boolean(r[8]),
    autoEtfBuysDisabled: Boolean(r[9]),
    planMenuCleared: Boolean(r[10]),
    history30dLogged: Boolean(r[11]),
    fractionalSupported: Boolean(r[12]),
    simpleFinAccountId: String(r[14] || '').trim()
  }));
  const props = PropertiesService.getScriptProperties();
  let existing = {};
  try { existing = JSON.parse(props.getProperty('LOCAL_HOUSEHOLD_JSON') || '{}'); } catch (e) { existing = {}; }
  existing.accounts = accounts;
  if (typeof resolveHouseholdAccountRoles === 'function') {
    existing.accountRoles = resolveHouseholdAccountRoles(accounts);
  }
  if (!existing.householdConfig) existing.householdConfig = CONFIG.HOUSEHOLD_CONFIG;
  props.setProperty('LOCAL_HOUSEHOLD_JSON', JSON.stringify(existing));
  ui.alert(
    'Private Household Registry Saved',
    `Backed up ${accounts.length} account(s) (including SimpleFIN IDs) to private ScriptProperty LOCAL_HOUSEHOLD_JSON — completely isolated from Git source code!`,
    ui.ButtonSet.OK
  );
}

function menuSendStagedWaveEmailNow() {
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt(
    '📧 Send Prescriptive Staged Wave Email Briefing',
    'Leave BLANK and click OK to email your NEXT DUE wave + 8-Wave Roadmap & T+1 guidance,\n' +
    'OR enter a wave number (1 to 8) to email prescriptive instructions for a specific wave:',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;

  const rawTxt = resp.getResponseText().trim();
  let waveNum = null;
  if (rawTxt !== '') {
    waveNum = parseInt(rawTxt, 10);
    if (isNaN(waveNum) || waveNum < 1 || waveNum > 8) {
      ui.alert('Invalid Wave Number', 'Please leave blank for Auto-Detect or enter an integer between 1 and 8.', ui.ButtonSet.OK);
      return;
    }
  }

  const sent = sendStagedWaveBriefingEmail(waveNum, 'ON_DEMAND');

  // Check if daily 07:00 AM ET automated reminder trigger is installed; offer 1-click setup if missing!
  let hasReminderTrigger = false;
  try {
    hasReminderTrigger = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'runDailyStagedDeploymentReminderCheck');
  } catch (e) { }

  if (!hasReminderTrigger && typeof installWaveEmailReminderTrigger === 'function') {
    const enableResp = ui.alert(
      'Email Sent! Enable Automatic Upcoming Reminders?',
      `Sent "${sent.subject}" to ${sent.recipient}.\n\n` +
      'Would you also like to enable automatic 7:00 AM ET email reminders on milestone days only:\n' +
      '• T-7 Days (1-Week Heads-Up)\n' +
      '• T-1 Business Day (SWVXX Liquidation Prep)\n' +
      '• T+0 Trade Morning (Prescriptive Order Cards)\n' +
      '• T+1 Next Business Day (Verify Auto-Completion & Next Month Date)?',
      ui.ButtonSet.YES_NO
    );
    if (enableResp === ui.Button.YES) {
      installWaveEmailReminderTrigger();
      ui.alert('Automated Wave Reminders Active', 'Daily 7:00 AM ET check installed! Emails will only be sent on T-7, T-1, T+0, and T+1 milestone dates.', ui.ButtonSet.OK);
    }
    return;
  }

  ui.alert(
    'Staged Wave Briefing Emailed',
    `Sent "${sent.subject}" to ${sent.recipient}!\n(Automated T-7 / T-1 / T+0 / T+1 daily check is ACTIVE).`,
    ui.ButtonSet.OK
  );
}

function menuGenerateStagedWaveTickets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  let defaultSelector = 'Next due (auto)';
  try {
    const selRng = ss ? ss.getRangeByName('STAGED_SELECTED_WAVE') : null;
    if (selRng && selRng.getValue()) defaultSelector = String(selRng.getValue()).trim();
  } catch (e) { }

  const resp = ui.prompt(
    '🚀 Staged Capital Deployment Ticket Generator (Waves 1–8)',
    `Current Tab 09 F17 Selector: "${defaultSelector}"\n` +
    'Leave BLANK and click OK to honor F17 (or enter 1–8 for a specific wave, or 0 for Next Due auto-detect):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;

  const rawTxt = resp.getResponseText().trim();
  let waveNum = null;
  if (rawTxt !== '') {
    if (/^(auto|0)$/i.test(rawTxt)) {
      waveNum = null;
    } else {
      waveNum = parseInt(rawTxt, 10);
      if (isNaN(waveNum) || waveNum < 1 || waveNum > 8) {
        ui.alert('Invalid Wave Number', 'Please leave blank for Auto-Detect or enter an integer between 1 and 8.', ui.ButtonSet.OK);
        return;
      }
    }
  } else {
    const m = defaultSelector.match(/^Wave\s+(\d)$/i);
    if (m) waveNum = parseInt(m[1], 10);
  }

  const plan = runStagedWaveTicketGenerator(waveNum);
  const stagedSheet = ss.getSheetByName(CONFIG.TABS.STAGED_DEPLOYMENT_PLAN);
  if (stagedSheet) stagedSheet.activate();

  let msg = `Wave ${plan.selectedWave} of 8 (${plan.waveMeta.weekdayLabel}) [${plan.renderState}]\n`;
  msg += `Window: ${plan.windowStatus ? plan.windowStatus.label : '10:00–11:30 AM ET Recommended'}\n`;
  msg += `Wash-Sale Check: ${plan.washSaleStatus}\n`;
  if (plan.safetyCheck && plan.safetyCheck.ticketHash) {
    msg += `Pre-Trade Safety Gate: ${plan.safetyCheck.passed ? 'PASS' : 'BLOCKED'} (SHA ${plan.safetyCheck.ticketHash.slice(0, 10)})\n`;
  }
  msg += '\n';

  if (plan.renderState === 'COMPLETED_RECAP') {
    msg += `COMPLETED WAVE RECAP (${plan.recapRows.length} item(s), 0 pending BUY orders):\n`;
    plan.recapRows.slice(0, 8).forEach(rc => {
      msg += `• [${rc.accountLabel}] ${rc.ticker}: $${Math.round(rc.dollars || 0).toLocaleString()} (${rc.source})\n`;
    });
  } else {
    if (plan.prepSteps.length > 0) {
      msg += `PREP STEPS (${plan.prepSteps.length}):\n`;
      plan.prepSteps.forEach(p => {
        msg += `• [${p.stepId}] ${p.actionType}: ${p.qtyDisplay} (${p.accountLabel || p.accountId})\n`;
      });
      msg += '\n';
    }
    msg += `BUY ORDERS (${plan.executableOrders.length}):\n`;
    plan.executableOrders.forEach(o => {
      const pxStr = o.actionType.includes('Dollar Market')
        ? `${o.qtyDisplay} (Spread <= $${o.maxSpreadDollars.toFixed(2)})`
        : `${o.qtyDisplay} @ Limit <= $${o.limitPrice.toFixed(2)}`;
      msg += `• [${o.stepId} | ${o.accountLabel || o.accountId}] BUY ${o.ticker}: ${pxStr}\n`;
    });
    if (plan.onHoldOrders && plan.onHoldOrders.length > 0) {
      msg += `\nON HOLD (${plan.onHoldOrders.length}):\n`;
      plan.onHoldOrders.forEach(h => {
        msg += `• [${h.stepId}] ${h.ticker}: ${h.actionType}${h.unblockDateIso ? ' (Unblocks ' + h.unblockDateIso + ')' : ''}\n`;
      });
    }
  }
  msg += `\nFull details and Plan ↔ Tickets reconciliation are on Tab 09_Staged_Deployment_Plan.`;
  ui.alert('Staged Wave Order Tickets Ready', msg, ui.ButtonSet.OK);
}

/**
 * Interactive prompt for Monthly Contribution Order generation
 */
function menuGenerateMonthlyOrders() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt(
    'Monthly Contribution Order Generator (5-Business-Day Clock)',
    'Enter settled contribution deposit amount (e.g. 3500):',
    ui.ButtonSet.OK_CANCEL
  );

  if (response.getSelectedButton() !== ui.Button.OK) return;

  const depositAmount = parseFloat(response.getResponseText());
  if (isNaN(depositAmount) || depositAmount <= 0) {
    ui.alert('Invalid Input', 'Please enter a valid positive dollar amount.', ui.ButtonSet.OK);
    return;
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const acctsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const regAccts = (acctsSheet && typeof _getRegisteredAccounts === 'function') ? _getRegisteredAccounts(acctsSheet) : null;
  const roles = typeof resolveHouseholdAccountRoles === 'function' ? resolveHouseholdAccountRoles(regAccts) : { taxDcaFrac: 'ACCT-TAX-02' };
  const defaultTaxAcct = roles.taxDcaFrac || 'ACCT-TAX-02';

  const accountResponse = ui.prompt(
    'Target Account',
    `Enter target Account_ID (default: ${defaultTaxAcct}):`,
    ui.ButtonSet.OK_CANCEL
  );

  const targetAccount = (accountResponse.getSelectedButton() === ui.Button.OK && accountResponse.getResponseText().trim())
    ? accountResponse.getResponseText().trim()
    : defaultTaxAcct;

  runMonthlyContributionEngine(depositAmount, targetAccount);
}

/**
 * Menu trigger for Wash Sale, TLH & 30d Dividend Router scan
 */
function menuScanWashSales() {
  const ui = SpreadsheetApp.getUi();
  const res = runWashSaleScan();
  const divCount = res && res.dividendPlan ? res.dividendPlan.length : 0;
  ui.alert(
    'Wash Sale, TLH & Dividend Scan Complete',
    `Updated Tab 06_TLH_&_Dividend_Router:\n• Section 1: 61-day Wash-Sale & Phase 4 Blackout / TLH scan\n• Section 2: ${divCount} pending Taxable dividend (CASH_SETTLE) deployment ticket(s).`,
    ui.ButtonSet.OK
  );
}

/**
 * Menu trigger for Rebalance check & 5-Step Waterfall
 */
function menuRunRebalanceCheck() {
  const ui = SpreadsheetApp.getUi();
  const res = runQuarterlyRebalanceCheck();
  if (typeof refreshPlannersLiveLotHint === 'function') refreshPlannersLiveLotHint();
  const eqPct = ((res.proFormaEquityWt || 0) * 100).toFixed(1);
  ui.alert(
    'Quarterly Rebalance & Waterfall Complete',
    `Refreshed Dashboard & Tab 05_Rebalance_&_Contribution_Engine:\n• Pro-Forma Equity: ${eqPct}% (Target: 70.0% ± 5.0%)\n• Net Deposit Headroom to 51.1%: $${Math.round(res.sec8.netDepositHeadroom).toLocaleString()}\n• 5-Step Prescriptive Waterfall updated in Section 5 of Tab 05.`,
    ui.ButtonSet.OK
  );
}

/**
 * Menu trigger for running T1-T14 acceptance tests
 */
function menuRunAcceptanceTests() {
  runAllAcceptanceTests();
}

function menuSyncSimpleFinNow() {
  const ui = SpreadsheetApp.getUi();
  const res = runSimpleFinSync();
  const mismatchNote = res.mismatchTickers.length > 0
    ? `\n\nWARNING: Share mismatch detected on: ${res.mismatchTickers.join(', ')}. Drop fresh custodian lot CSV before harvesting.`
    : '\n\nAll taxable share totals verified.';
  ui.alert('SimpleFIN Sync Complete', `Synced ${res.accountsSynced} account(s).${mismatchNote}`, ui.ButtonSet.OK);
}

function menuProcessLotDrops() {
  const ui = SpreadsheetApp.getUi();
  const res = processCustodianLotDrops();
  const count = typeof res === 'object' ? res.processedCount : res;
  const anomalies = (res && Array.isArray(res.fifoAnomalies)) ? res.fifoAnomalies : [];
  let msg = `Processed and archived ${count} custodian lot CSV file(s).`;
  if (anomalies.length > 0) {
    msg += '\n\n⚠️ POSSIBLE FIFO DISPOSAL ANOMALY DETECTED:\n' + anomalies.map(a =>
      `• ${a.accountId} ${a.ticker}: oldest lot (${a.oldestDate} @ $${a.oldestBasis.toFixed(2)}/sh) decreased while newer higher-basis lot (${a.untouchedNewerDate} @ $${a.untouchedNewerBasis.toFixed(2)}/sh) remained untouched! Verify custodian SpecID / Tax-Sensitive setting immediately.`
    ).join('\n');
  }
  ui.alert('Custodian CSV Watchdog Complete', msg, ui.ButtonSet.OK);
}

function menuVerifyTaxableShareIntegrity() {
  const ui = SpreadsheetApp.getUi();
  const mismatches = verifyTaxableShareTotals();
  if (mismatches.length > 0) {
    ui.alert('Share Mismatch Alert', `SHARE_MISMATCH_ALERT active on: ${mismatches.join(', ')}. Drop fresh custodian lot CSV before harvesting.`, ui.ButtonSet.OK);
  } else {
    ui.alert('Share Integrity Verified', 'All taxable lot share totals are nominal.', ui.ButtonSet.OK);
  }
}

function menuLogGovernanceSnapshot() {
  const ui = SpreadsheetApp.getUi();
  appendMonthlyGovernanceSnapshot();
  ui.alert('Governance Snapshot Logged', 'Monthly governance snapshot appended to 08_Governance_&_Decision_Log.', ui.ButtonSet.OK);
}

function menuInstallIngestionTriggers() {
  const ui = SpreadsheetApp.getUi();
  installIngestionTriggers();
  ui.alert(
    'Triggers Installed',
    `Daily 06:00 ET SimpleFIN sync, 07:00 ET Staged Wave Reminder, 15-minute CSV Watchdog, and Sunday 05:00 ET Zero-PII JSON Backup triggers are now active (OS v${CONFIG.VERSION}).`,
    ui.ButtonSet.OK
  );
}

function menuRunIngestionTests() {
  runIngestionAcceptanceTests();
}

function menuListSimpleFinAccounts() {
  const ui = SpreadsheetApp.getUi();
  const discovery = listSimpleFinAccounts();
  const lines = discovery.accounts.map(a =>
    `${a.org} | ${a.name} | $${a.balance.toFixed(2)} | ID: ${a.id} | Match: ${a.matchedAccountId || 'UNMAPPED'} (${a.matchType})`
  );
  const plainReport = lines.join('\n');
  Logger.log('=== SimpleFIN Account Discovery ===\n' + plainReport);

  const escapeHtml = (str) => String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const rowsHtml = discovery.accounts.map(a => `
    <tr>
      <td>${escapeHtml(a.org)}</td>
      <td>${escapeHtml(a.name)}</td>
      <td style="text-align:right;">$${a.balance.toFixed(2)}</td>
      <td><code>${escapeHtml(a.id)}</code></td>
      <td>${escapeHtml(a.matchedAccountId || 'UNMAPPED')} <small>(${escapeHtml(a.matchType)})</small></td>
    </tr>
  `).join('');

  const html = `
    <div style="font-family: Arial, sans-serif; font-size: 12px; padding: 8px;">
      <p><strong>Found ${discovery.accounts.length} SimpleFIN account(s)</strong>
      ${discovery.autoMappedCount > 0 ? ` — auto-backfilled <strong>${discovery.autoMappedCount}</strong> ID(s) into <code>02_Accounts_Master</code> Col O.` : '.'}</p>
      <table border="1" cellpadding="5" cellspacing="0" style="border-collapse: collapse; width: 100%; margin-bottom: 10px;">
        <tr style="background:#1b365d; color:#fff;">
          <th>Institution</th><th>Account Name</th><th>Balance</th><th>SimpleFIN Account ID (Col O)</th><th>Tab 02 Match</th>
        </tr>
        ${rowsHtml}
      </table>
      <p><strong>Copy-Ready Output (also written to Apps Script Execution Log):</strong></p>
      <textarea readonly style="width:100%; height:130px; font-family:monospace; font-size:11px;">${escapeHtml(plainReport)}</textarea>
    </div>
  `;

  ui.showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(820).setHeight(460),
    'SimpleFIN Account ID Discovery'
  );
}

function menuConfirmSpecIdAudit() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const acctsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const regAccts = (acctsSheet && typeof _getRegisteredAccounts === 'function') ? _getRegisteredAccounts(acctsSheet) : null;
  const roles = typeof resolveHouseholdAccountRoles === 'function'
    ? resolveHouseholdAccountRoles(regAccts)
    : { taxDcaFrac: 'ACCT-TAX-02', taxPrimaryP4: 'ACCT-TAX-01' };
  const status = getSpecIdAuditStatus();
  const promptMsg = [
    `Current Last Audit Date: ${status.lastAuditDate} (${status.daysSinceAudit} day(s) ago; hard-block threshold: ${status.cadenceDays} days)`,
    status.isBlocked ? `Status: HARD-BLOCKED (${status.reason})\n` : 'Status: ACTIVE & COMPLIANT\n',
    'Please confirm you have verified ALL THREE Phase 0 custodian settings:',
    `1. Fidelity (${roles.taxDcaFrac || 'ACCT-TAX-02'}): Cost Basis Disposal = Tax-Sensitive / Specific ID (NOT FIFO)`,
    `2. Schwab (${roles.taxPrimaryP4 || 'ACCT-TAX-01'}): Cost Basis Method = Tax Lot Optimizer / High Cost (NOT FIFO)`,
    '3. DRIP & Recurring Automated ETF Buys remain DISABLED on both Taxable accounts',
    '',
    'Click YES to log this 90-day governance attestation to Tab 08 and reset the SpecID audit clock.'
  ].join('\n');

  const choice = ui.alert('Quarterly Custodian SpecID & Phase 0 Audit', promptMsg, ui.ButtonSet.YES_NO);
  if (choice !== ui.Button.YES) return;

  const updated = confirmSpecIdAudit('Partners A & B');
  ui.alert(
    'SpecID Audit Logged',
    `Confirmed on ${updated.auditDate}. Next 90-day verification due by ${updated.nextDueDate}.\nLogged to 08_Governance_&_Decision_Log (${updated.logId}).`,
    ui.ButtonSet.OK
  );
}

function menuExportSanitizedDebugBundle() {
  const ui = SpreadsheetApp.getUi();
  const exported = exportLiveSanitizedDebugBundle({ mode: 'RATIO_PRESERVING', alpha: 0.418 });
  const escapeHtml = (str) => String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const html = `
    <div style="font-family: Arial, sans-serif; font-size: 12px; padding: 8px;">
      <p><strong>Zero-PII Debug Bundle Ready (OSS-03 Homomorphic Sanitizer)</strong></p>
      <ul>
        <li><strong>Accounts Anonymized:</strong> ${exported.accountsAnonymized} &nbsp;|&nbsp; <strong>Owners Anonymized:</strong> ${exported.ownersAnonymized}</li>
        <li><strong>Homomorphic Ratio Scalar (&alpha;):</strong> ${exported.alpha}x (100% portfolio weights &amp; % G/L preserved)</li>
        <li><strong>Regex &amp; Token PII Leak Scan:</strong> <span style="color:#274e13; font-weight:bold;">0 LEAKS DETECTED (SAFE FOR GITHUB ISSUE)</span></li>
      </ul>
      <textarea readonly style="width:100%; height:310px; font-family:monospace; font-size:11px;">${escapeHtml(exported.serialized)}</textarea>
    </div>
  `;
  ui.showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(780).setHeight(460),
    'Export Sanitized Debug Bundle (Zero-PII OSS-03)'
  );
}

/**
 * FIX-09-7: Menu #18 — Interactive Gain/Loss Reconciler for Tab 04 SELL_UNRECONCILED rows.
 */
function menuReconcileUnreconciledSale() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const txnsSheet = ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null;
  if (!txnsSheet) {
    ui.alert('Missing Tab', '04_Transactions_61d sheet not found.', ui.ButtonSet.OK);
    return;
  }

  const pending = typeof getUnreconciledSales === 'function' ? getUnreconciledSales(txnsSheet) : [];
  if (pending.length === 0) {
    ui.alert('All Sales Reconciled', 'Zero SELL_UNRECONCILED transactions found on 04_Transactions_61d!', ui.ButtonSet.OK);
    return;
  }

  let target = pending[0];
  if (pending.length > 1) {
    const listText = pending.map((s, idx) =>
      `${idx + 1}. ${s.txnId} | ${s.tradeDate} | ${s.accountId} | ${s.ticker} | $${s.grossProceeds.toFixed(2)}`
    ).join('\n');
    const pick = ui.prompt(
      'Select Unreconciled Sale to Reconcile',
      `Enter 1–${pending.length} (or leave blank for #1):\n\n${listText}`,
      ui.ButtonSet.OK_CANCEL
    );
    if (pick.getSelectedButton() !== ui.Button.OK) return;
    const n = parseInt(pick.getResponseText().trim(), 10);
    if (!isNaN(n) && n >= 1 && n <= pending.length) target = pending[n - 1];
  }

  const glPrompt = ui.prompt(
    `Reconcile ${target.ticker} Sale (${target.tradeDate})`,
    `Txn_ID: ${target.txnId}\nAccount: ${target.accountId}\nGross Proceeds: $${target.grossProceeds.toFixed(2)}\n\n` +
    'Enter realized net Gain (+) or Loss (-) in dollars from Custodian Closed Positions (e.g. 748.76 or -1250.00):',
    ui.ButtonSet.OK_CANCEL
  );
  if (glPrompt.getSelectedButton() !== ui.Button.OK) return;
  const realizedGL = parseFloat(glPrompt.getResponseText().replace(/[$,\s]/g, ''));
  if (isNaN(realizedGL)) {
    ui.alert('Invalid Dollar Amount', 'Please enter a valid signed dollar gain/loss (e.g. 748.76 or -1250).', ui.ButtonSet.OK);
    return;
  }

  const acqPrompt = ui.prompt(
    'Optional Sold Lot Acquisition Date (YYYY-MM-DD)',
    'Enter original lot Acquisition Date (e.g. 2024-03-15) to verify Short-Term vs Long-Term, or leave blank:',
    ui.ButtonSet.OK_CANCEL
  );
  if (acqPrompt.getSelectedButton() !== ui.Button.OK) return;
  const acqDate = acqPrompt.getResponseText().trim();

  const res = reconcileTransactionSaleGainLoss({
    ss,
    txnsSheet,
    govSheet: ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG),
    txnId: target.txnId,
    realizedGL,
    acquisitionDate: acqDate
  });
  if (!res.ok) {
    ui.alert('Reconcile Failed', res.reason || 'Unknown error.', ui.ButtonSet.OK);
    return;
  }

  if (typeof runWashSaleScan === 'function') { try { runWashSaleScan(); } catch (e) { } }
  if (typeof runStagedWaveTicketGenerator === 'function') { try { runStagedWaveTicketGenerator(null); } catch (e) { } }

  ui.alert(
    'Sale Reconciled Permanently',
    `Updated ${res.txnId} (${res.ticker} on ${res.tradeDate}):\n` +
    `• ${res.previousType} -> ${res.newType} (${res.realizedGL >= 0 ? '+' : '-'}$${Math.abs(res.realizedGL).toFixed(2)})\n` +
    `• Persisted against future SimpleFIN syncs & logged to Tab 08.`,
    ui.ButtonSet.OK
  );
}

/**
 * ENH-B3: Menu #19 — Displays 1-Page Printable Continuity Runbook & Successor SAFE_MODE Guide.
 */
function menuOpenContinuityRunbook() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : null;
  const todayIso = typeof _getEtDateIso === 'function' ? _getEtDateIso() : new Date().toISOString().slice(0, 10);

  const runbook = generateContinuityRunbookHtml({ ss, accounts, holdings, asOfDate: todayIso });
  ui.showModalDialog(
    HtmlService.createHtmlOutput(runbook.html).setWidth(820).setHeight(620),
    'Household Continuity Runbook & Successor SAFE_MODE Guide (Print via Ctrl+P)'
  );
}

/**
 * ENH-C6: Menu #20 — Live December Year-End Tax & Solo 401(k) Checklist (+ optional Email).
 */
function menuOpenDecemberTaxChecklist() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const txnsSheet = ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null;
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : null;
  const txns = txnsSheet && typeof _getRecentTransactions === 'function' ? _getRecentTransactions(txnsSheet) : [];
  const todayIso = typeof _getEtDateIso === 'function' ? _getEtDateIso() : new Date().toISOString().slice(0, 10);

  const checklist = generateDecemberTaxChecklist({ ss, holdings, accounts, txns, asOfDate: todayIso });
  const rendered = renderDecemberTaxChecklistHtml(checklist);

  ui.showModalDialog(
    HtmlService.createHtmlOutput(rendered.htmlBody).setWidth(780).setHeight(580),
    `December ${checklist.taxYear} Year-End Tax & Solo 401(k) Checklist`
  );

  const emailChoice = ui.alert(
    'Email Year-End Checklist?',
    `Would you also like to email "${rendered.subject}" to your configured NOTIFICATION_EMAIL recipient?`,
    ui.ButtonSet.YES_NO
  );
  if (emailChoice === ui.Button.YES && typeof _resolveNotificationRecipient === 'function') {
    const { recipient } = _resolveNotificationRecipient(ss);
    if (recipient) {
      MailApp.sendEmail({
        to: recipient,
        subject: rendered.subject,
        body: rendered.plainText,
        htmlBody: rendered.htmlBody
      });
      ui.alert('Year-End Checklist Emailed', `Sent "${rendered.subject}" to ${recipient}.`, ui.ButtonSet.OK);
    } else {
      ui.alert('Missing Recipient', 'Configure NOTIFICATION_EMAIL on 01_Policy_Config before emailing.', ui.ButtonSet.OK);
    }
  }
}

/**
 * ENH-A1 / ENH-A2: Refreshes Tab 05 Section 7 Unified Inflow Queue & shows prioritized summary modal.
 */
function menuOpenUnifiedInflowQueue() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const queue = buildUnifiedInflowQueue({ ss });
  const engineSheet = ss ? ss.getSheetByName(CONFIG.TABS.REBALANCE_CONTRIB_ENGINE) : null;
  if (engineSheet && typeof writeUnifiedInflowQueueToSheet === 'function') {
    writeUnifiedInflowQueueToSheet(engineSheet, queue);
  }
  const lines = [queue.summary, ''];
  for (const q of (queue.queueItems || []).slice(0, 12)) {
    lines.push(`[${q.priority}] ${q.accountId} (${q.sourceType}) — $${q.deployableCash.toFixed(2)} [${q.sizeBand}] -> ${q.targetTicker} (${q.actionMode})`);
  }
  ui.alert('Unified Inflow & Distribution Queue (Tab 05 Sec 7)', lines.join('\n'), ui.ButtonSet.OK);
}

/**
 * ENH-B4 / ENH-B2 / ENH-B7: Opens Interactive Operational Health, Cash/Share Recon & Weekly Backup Dialog.
 */
function menuOpenHealthReconAndBackup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const health = evaluateSystemHealthStatus({ ss });
  const lines = [
    health.summary,
    '',
    ...(health.checks || []).map(c => `• [${c.status}] ${c.id} ${c.name}: ${c.metric} (Target: ${c.target})`),
    '',
    'Run Independent Cash & Share Reconciliation now? (YES = Reconcile + Update Tab 08 Card, NO = Prompt for Backup)'
  ];
  const choice = ui.alert('System Health, Reconciliation & Backup', lines.join('\n'), ui.ButtonSet.YES_NO_CANCEL);
  if (choice === ui.Button.YES) {
    // Also clean stale non-core SHARE_MISMATCH_ALERT flags and pull live SimpleFIN balances/holdings if configured
    if (typeof verifyTaxableShareTotals === 'function') {
      try { verifyTaxableShareTotals(); } catch (e) { }
    }
    let sfAccounts = null;
    try {
      const hasUrl = typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties().getProperty(CONFIG.INGESTION.SCRIPT_PROPS.SIMPLEFIN_ACCESS_URL);
      if (hasUrl && typeof _fetchSimpleFinAccountsPayload === 'function' && typeof _buildAccountLookupMap === 'function' && typeof _resolveAccountMeta === 'function') {
        const payload = _fetchSimpleFinAccountsPayload(false);
        const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
        if (payload && Array.isArray(payload.accounts) && accountsSheet) {
          const lookup = _buildAccountLookupMap(accountsSheet);
          sfAccounts = [];
          for (const sfAccount of payload.accounts) {
            const accountMeta = _resolveAccountMeta(sfAccount, lookup, accountsSheet, payload.accounts);
            if (accountMeta) sfAccounts.push({ accountMeta, sfAccount });
          }
        }
      }
    } catch (e) { sfAccounts = null; }

    const recon = runIndependentReconciliation({ ss, simpleFinAccounts: sfAccounts, logAlways: true });
    const govSheet = ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null;
    if (govSheet && typeof _buildGovernanceTab === 'function') _buildGovernanceTab(govSheet, true);
    const msgLines = [recon.summary];
    if (Array.isArray(recon.detailLines) && recon.detailLines.length > 0) {
      msgLines.push('', 'Itemized Discrepancies:', ...recon.detailLines.slice(0, 12));
      if (recon.shareDiscrepancies && recon.shareDiscrepancies.length > 0) {
        msgLines.push('', `How to clear share drift: export a fresh Custodian Tax-Lots/Positions CSV into your Drive Lot Drop folder and run [${getMenuLabel('PROCESS_LOT_CSVS', 'Import dropped brokerage lot CSVs')}], then re-run [${getMenuLabel('HEALTH_AND_BACKUP', 'System health, reconciliation & backup')}].`);
      }
    }
    ui.alert('Independent Reconciliation Complete', msgLines.join('\n'), ui.ButtonSet.OK);
    return;
  }
  if (choice === ui.Button.NO) {
    const bkpChoice = ui.alert(
      'Run Weekly Zero-PII JSON Backup Now?',
      'Creates a Zero-PII JSON snapshot in DRIVE_BACKUP_FOLDER_ID and prunes old snapshots beyond BACKUP_RETENTION_COUNT (12).',
      ui.ButtonSet.YES_NO
    );
    if (bkpChoice === ui.Button.YES) {
      const bkp = runWeeklyWorkbookBackup({ ss });
      if (!bkp.ok) {
        ui.alert('Backup Skipped', `Could not write backup: ${bkp.skippedReason}. Set DRIVE_BACKUP_FOLDER_ID in Script Properties.`, ui.ButtonSet.OK);
      } else {
        const govSheet = ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null;
        if (govSheet && typeof _buildGovernanceTab === 'function') _buildGovernanceTab(govSheet, true);
        ui.alert('Zero-PII Backup Saved', `Created ${bkp.fileName}\nSHA-256: ${bkp.sha256}\nPruned Old Files: ${bkp.prunedCount}`, ui.ButtonSet.OK);
      }
    }
  }
}

/**
 * ENH-A3: Menu #22 — Inspect or evaluate Generic Multi-Tranche Deployment Plans.
 */
function menuManageDeploymentPlans() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const plans = listSavedDeploymentPlans(ss);
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const txnsSheet = ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null;
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : null;
  const txns = txnsSheet && typeof _getRecentTransactions === 'function' ? _getRecentTransactions(txnsSheet) : [];
  const todayIso = typeof _getEtDateIso === 'function' ? _getEtDateIso() : new Date().toISOString().slice(0, 10);

  const lines = [`Saved DeploymentPlans (${plans.length}):`, ''];
  for (const plan of plans) {
    const evalRes = evaluateGenericDeploymentPlan(plan, { ss, holdings, accounts, txns, asOfDate: todayIso });
    lines.push(`• ${evalRes.summary}`);
  }
  ui.alert('Multi-Tranche Deployment Plans', lines.join('\n'), ui.ButtonSet.OK);
}

/**
 * ENH-C3: Menu #23 — Interactive 1099-B CSV Reconciler & Annual CPA Tax Pack modal.
 */
function menuOpen1099BTaxPack() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const taxYear = new Date().getFullYear();
  const resp = ui.prompt(
    `Annual 1099-B Reconciler & CPA Tax Pack (${taxYear})`,
    'Paste Fidelity or Schwab 1099-B / Realized Gain-Loss CSV text (or leave blank to generate ledger-only Tax Pack for current YTD sales):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;

  const csvText = String(resp.getResponseText() || '').trim();
  const parsed = csvText ? parseCustodian1099BCsv(csvText, 'custodian_1099b.csv') : { rows: [] };
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const txnsSheet = ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null;
  const govSheet = ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null;
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const txns = txnsSheet && typeof _getRecentTransactions === 'function' ? _getRecentTransactions(txnsSheet) : [];
  const govLogs = govSheet && govSheet.getLastRow() >= 4
    ? govSheet.getRange(4, 1, govSheet.getLastRow() - 3, 7).getValues()
    : [];

  const pack = generateAnnualTaxPackReport({
    ss,
    taxYear,
    custodianRows: parsed.rows,
    holdings,
    txns,
    govLogs
  });

  ui.showModalDialog(
    HtmlService.createHtmlOutput(pack.html).setWidth(880).setHeight(580),
    `Annual CPA Tax Pack (${taxYear} — Schedule D / Form 8949)`
  );
}

// =========================================================================
// ENH-E2 / ENH-B8 / ENH-A4 (v2.11.0): DOCKED ACTION COCKPIT SIDEBAR & HELPERS
// =========================================================================

/**
 * Pure HTML builder for the Docked Right-Hand Portfolio OS Action Cockpit Sidebar (Zero-PII verified).
 */
function buildActionCockpitHtml(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const accountsList = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
  const acctNameMap = {};
  for (const a of accountsList) {
    if (a && a.accountId) acctNameMap[a.accountId] = a.accountName || a.accountId;
  }

  let txnsList = Array.isArray(p.txns) ? p.txns : null;
  if (!txnsList && ss) {
    try {
      const tSh = ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
      if (tSh && typeof healNonTaxableUnreconciledSales === 'function') {
        healNonTaxableUnreconciledSales(tSh, accountsList);
      }
      if (tSh && typeof _getRecentTransactions === 'function') {
        txnsList = _getRecentTransactions(tSh);
      }
    } catch (e) { }
  }
  if (!Array.isArray(txnsList)) txnsList = [];

  let derivedPortfolioVal = 0;
  if (p.portfolioValue !== undefined && p.portfolioValue !== null) {
    derivedPortfolioVal = Math.max(0, parseFloat(p.portfolioValue) || 0);
  } else if (Array.isArray(p.holdings)) {
    derivedPortfolioVal = p.holdings
      .filter(h => h && (typeof normalizeTaxBucket !== 'function' || normalizeTaxBucket(h.taxBucket || 'Taxable') !== 'Emergency_Reserve'))
      .reduce((s, h) => s + Math.max(0, parseFloat(h.marketValue) || 0), 0);
  } else if (ss) {
    try {
      const dSh = ss.getSheetByName(CONFIG.TABS.DASHBOARD);
      if (dSh) derivedPortfolioVal = Math.max(0, parseFloat(dSh.getRange('F18').getValue()) || 0);
    } catch (e) { }
  }

  const policyParamsMap = p.policyParams || (typeof loadPolicyParams === 'function' ? loadPolicyParams(ss) : {});
  const effectivePhase4Active = p.isPhase4Active !== undefined
    ? Boolean(p.isPhase4Active)
    : Boolean(typeof getPolicyParam === 'function' ? getPolicyParam(policyParamsMap, 'PHASE4_ACTIVE', false) : false);

  const health = p.health || (typeof evaluateSystemHealthStatus === 'function' ? evaluateSystemHealthStatus({ ss, props: p.props, accountsData: p.accountsData }) : { status: 'OK', bannerBadge: 'GREEN', summary: 'OK' });
  const queue = p.queue || (typeof buildUnifiedInflowQueue === 'function' ? buildUnifiedInflowQueue({ ss, accounts: p.accounts, holdings: p.holdings, txns: txnsList, prices: p.prices, policyParams: p.policyParams, isPhase4Active: effectivePhase4Active, persistState: false }) : { queueItems: [], totalDeployableUsd: 0 });
  const scorecard = p.scorecard || (typeof computeRoboFeeAndValueScorecard === 'function'
    ? computeRoboFeeAndValueScorecard({ ss, portfolioValue: derivedPortfolioVal, txns: txnsList })
    : { annualFeeAvoided: Math.round(derivedPortfolioVal * 0.0025), feeBps: 25, realizedTlhAlpha: 0 });
  const annualFeeAvoidedDisplay = derivedPortfolioVal > 0
    ? `$${Math.round(scorecard.annualFeeAvoided || 0).toLocaleString()}/yr`
    : '$0/yr (add holdings in Setup Wizard)';
  const wrongLot = p.wrongLot || (typeof detectPreSettlementWrongLotExecution === 'function' ? detectPreSettlementWrongLotExecution({ ss, txns: txnsList, propsStore: p.props }) : { hasWrongLotAlert: false, alerts: [] });
  const cashDrag = p.cashDrag || (typeof evaluateCashDragAndOpportunityCost === 'function'
    ? evaluateCashDragAndOpportunityCost({ ss, holdings: p.holdings, txns: txnsList, policyParams: p.policyParams, isPhase4Active: effectivePhase4Active })
    : { status: 'OPTIMAL_ZERO_DRAG', totalIdleDeployableUsd: 0, overdueCashUsd: 0, annualizedDragUsd: 0, maxAgeDays: 0, summary: 'Cash Drag: $0 idle' });
  const conductor = p.conductor || (typeof evaluateOperatorNextSteps === 'function'
    ? evaluateOperatorNextSteps({
      ss,
      asOfDate: p.asOfDate,
      accounts: p.accounts,
      holdings: p.holdings,
      txns: txnsList,
      prices: p.prices,
      health,
      wrongLot,
      queue,
      recon: p.recon,
      props: p.props,
      specIdAudit: p.specIdAudit,
      accountsData: p.accountsData,
      householdConfig: p.householdConfig,
      policyParams: p.policyParams,
      isPhase4Active: effectivePhase4Active,
      skipAutoRecon: Boolean(!ss && !p.holdings && !p.recon),
      skipSpecIdCheck: Boolean(!ss && !p.props && !p.specIdAudit && !p.accountsData)
    })
    : { state: 'ACTION_DUE_TODAY', headline: 'Review Action Queue Below', whereToGoFirst: '⚡ Today', estimatedMinutes: 5, suppressExecutionCards: false, steps: [] });

  const badgeBg = health.status === 'CRITICAL' ? '#f4cccc' : (health.status === 'WARN' ? '#fce5cd' : '#d9ead3');
  const badgeFg = health.status === 'CRITICAL' ? '#990000' : (health.status === 'WARN' ? '#7f6000' : '#274e13');
  const dragBg = cashDrag.status === 'OVERDUE_ALERT' ? '#f4cccc' : (cashDrag.totalIdleDeployableUsd > 0 ? '#fce5cd' : '#d9ead3');
  const dragFg = cashDrag.status === 'OVERDUE_ALERT' ? '#990000' : (cashDrag.totalIdleDeployableUsd > 0 ? '#7f6000' : '#274e13');
  const condBg = conductor.severity === 'CRITICAL' ? '#fef2f2' : (conductor.severity === 'ACTION' ? '#ecfdf5' : (conductor.severity === 'INFO' ? '#eff6ff' : '#f0fdf4'));
  const condBorder = conductor.severity === 'CRITICAL' ? '#dc2626' : (conductor.severity === 'ACTION' ? '#16a34a' : (conductor.severity === 'INFO' ? '#2563eb' : '#15803d'));
  const condStepsHtml = (conductor.steps || []).map((st, idx) => `<li>${esc(scrubRawAccountNumbersInText(st))}</li>`).join('');

  const renderQueueCard = (item) => {
    const safeAcct = scrubRawAccountNumbersInText(String(item.accountId || ''));
    const friendlyRaw = acctNameMap[item.accountId] ? `${acctNameMap[item.accountId]} (${safeAcct})` : safeAcct;
    const friendlyLabel = scrubRawAccountNumbersInText(friendlyRaw);
    const safeNote = scrubRawAccountNumbersInText(String(item.statusNote || ''));
    const safeTicker = scrubRawAccountNumbersInText(String(item.targetTicker || ''));
    const safeProv = item.provenanceNote ? scrubRawAccountNumbersInText(String(item.provenanceNote)) : '';
    const isPlaced = item.sourceType === 'PENDING_SETTLEMENT_48H';
    const isUpcomingWave = item.actionMode === 'SCHEDULED_UPCOMING';
    const isDueWave = item.sourceType === 'STAGED_WAVE' && !isUpcomingWave;
    const canInlineTicket = !conductor.suppressExecutionCards && !isPlaced && !isUpcomingWave && !isDueWave && item.priority !== 'HOLD' && item.deployableCash > 0;
    const waveMenuLbl = typeof getMenuLabel === 'function' ? getMenuLabel('GET_WAVE_ORDERS', "Get today's wave orders") : "Get today's wave orders";
    return `
      <div style="border:1px solid #d1d5db; border-left:4px solid ${item.priority === 'HOLD' ? '#c62828' : (isUpcomingWave ? '#64748b' : '#1b365d')}; border-radius:4px; padding:8px; margin-bottom:8px; background:#fff;">
        <div style="font-size:11.5px; font-weight:bold; color:#1b365d;">[${esc(item.priority)}] ${esc(friendlyLabel)} &bull; $${Number(item.deployableCash || 0).toFixed(0)}</div>
        <div style="font-size:11px; color:#374151; margin:3px 0;">${esc(safeTicker)} — ${esc(safeNote)}</div>
        ${safeProv ? `<div style="font-size:10.5px; color:#475569; background:#f8fafc; border-radius:3px; padding:3px 5px; margin:3px 0;">${esc(safeProv)}</div>` : ''}
        ${canInlineTicket
        ? `<div style="display:flex; gap:5px; margin-top:4px; flex-wrap:wrap;">
             <button onclick="previewBeginnerCard('${esc(safeAcct)}',${Number(item.deployableCash || 0)})" style="font-size:11px; padding:3px 7px; background:#0f766e; color:#fff; border:none; border-radius:3px; cursor:pointer;">Beginner Order Guide</button>
             <button onclick="previewTicket('${esc(safeAcct)}',${Number(item.deployableCash || 0)})" style="font-size:11px; padding:3px 7px; background:#334155; color:#fff; border:none; border-radius:3px; cursor:pointer;">Show Order (Ticket / Basket %)</button>
             <button onclick="markPlaced('${esc(safeAcct)}','${esc(safeTicker.split('(')[0])}',${Number(item.deployableCash || 0)})" style="font-size:11px; padding:3px 7px; background:#1b365d; color:#fff; border:none; border-radius:3px; cursor:pointer;">I Placed This ✓ (48h)</button>
             ${effectivePhase4Active ? `<button onclick="parkForWave('${esc(safeAcct)}')" style="font-size:11px; padding:3px 7px; background:#b45309; color:#fff; border:none; border-radius:3px; cursor:pointer;">Park for Next Wave &#128467;</button>` : ''}
           </div>`
        : (isDueWave
          ? `<div>
               <button onclick="openStagedWavePlan()" style="font-size:11px; padding:3px 8px; background:#15803d; color:#fff; border:none; border-radius:3px; cursor:pointer;">${esc(waveMenuLbl)} &rarr;</button>
               <div style="font-size:10.5px; color:#4b5563; margin-top:3px;">Completes automatically after the next-morning sync. No need to mark it.</div>
             </div>`
          : '')}
      </div>
    `;
  };
  const visibleQueueItems = (queue.queueItems || []).slice(0, 8);
  const waveGroupItems = visibleQueueItems.filter(it => it && (it.sourceType === 'STAGED_WAVE' || it.actionMode === 'SCHEDULED_UPCOMING'));
  const otherCashItems = visibleQueueItems.filter(it => it && it.sourceType !== 'STAGED_WAVE' && it.actionMode !== 'SCHEDULED_UPCOMING');
  const queueSectionsHtml = [
    waveGroupItems.length > 0
      ? `<div style="font-size:11px; font-weight:bold; color:#334e68; margin:4px 0;">Wave plan</div>${waveGroupItems.map(renderQueueCard).join('')}`
      : '',
    otherCashItems.length > 0
      ? `<div style="font-size:11px; font-weight:bold; color:#334e68; margin:6px 0 4px 0;">Other cash &amp; dividends</div>${otherCashItems.map(renderQueueCard).join('')}`
      : ''
  ].filter(Boolean).join('');
  const queueCardsHtml = queueSectionsHtml || '<div style="font-size:12px; color:#6b7280;">All cash deployed ($0 waiting). You are all caught up!</div>';

  const pendingTaxableSales30d = typeof getUnreconciledSales === 'function'
    ? getUnreconciledSales(txnsList, 30, accountsList)
    : [];
  const saleRowsHtml = pendingTaxableSales30d.slice(0, 10).map(s => {
    const safeKey = esc(s.saleKey || '');
    const safeDate = esc(scrubRawAccountNumbersInText(String(s.tradeDate || '')));
    const safeAcct = esc(scrubRawAccountNumbersInText(String(s.accountId || '')));
    const safeTkr = esc(scrubRawAccountNumbersInText(String(s.ticker || '')));
    const proceedsStr = Number(s.grossProceeds || 0).toFixed(2);
    return `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:4px; border-top:1px solid #fecaca; padding:4px 0; font-size:10.5px;">
        <div style="flex:1; min-width:0;"><strong>${safeTkr}</strong> &bull; ${safeAcct} (${safeDate}) &bull; $${proceedsStr}</div>
        <input id="gl_${safeKey}" type="text" placeholder="$ G/L (opt)" style="width:66px; font-size:10px; padding:2px;" />
        <button onclick="quickResolveSale('${safeKey}','GAIN')" style="font-size:10px; padding:2px 6px; background:#15803d; color:#fff; border:none; border-radius:3px; cursor:pointer;">Gain &check;</button>
        <button onclick="quickResolveSale('${safeKey}','LOSS')" style="font-size:10px; padding:2px 6px; background:#b45309; color:#fff; border:none; border-radius:3px; cursor:pointer;">Loss &#128737;</button>
      </div>`;
  }).join('');
  const bulkSaleBtnsHtml = pendingTaxableSales30d.length >= 2
    ? `<div style="display:flex; gap:5px; margin:5px 0;">
         <button onclick="quickResolveAllSales('GAIN')" style="flex:1; font-size:10.5px; padding:4px 6px; background:#15803d; color:#fff; border:none; border-radius:3px; cursor:pointer;">All Gain / Break-Even &check;</button>
         <button onclick="quickResolveAllSales('LOSS')" style="flex:1; font-size:10.5px; padding:4px 6px; background:#b45309; color:#fff; border:none; border-radius:3px; cursor:pointer;">All Loss (30d Shield) &#128737;</button>
       </div>`
    : '';
  const unreconciledSalesDrawerHtml = pendingTaxableSales30d.length > 0
    ? `
      <details open style="margin:8px 0; border:1px solid #dc2626; border-radius:4px; padding:6px; background:#fef2f2;">
        <summary style="font-weight:bold; color:#991b1b; cursor:pointer; font-size:11.5px;">🧾 Quick Fix: Confirm Recent Taxable Sale(s) (${pendingTaxableSales30d.length})</summary>
        <div style="font-size:10.5px; color:#4b5563; margin:4px 0;">
          SimpleFIN syncs cash proceeds from sales, not tax cost basis (IRA, Roth, 401(k) &amp; HSA sales are tax-exempt and auto-cleared). Confirm Gain vs. Loss in 1 click so Portfolio OS knows whether to hold a 30-day IRS wash-sale shield:
        </div>
        ${bulkSaleBtnsHtml}
        ${saleRowsHtml}
        <div id="saleReconOut" style="font-size:10.5px; margin-top:4px; color:#1f2937;"></div>
      </details>`
    : '';

  const csvDrawerOpen = Array.isArray(conductor.blockers) && conductor.blockers.some(b => b && b.code === 'SHARE_OR_CASH_MISMATCH');
  const taxableCsvAccounts = accountsList.filter(a => a && a.accountId && (typeof normalizeTaxBucket !== 'function' || normalizeTaxBucket(a.taxBucket || 'Taxable') === 'Taxable'));
  const csvAcctOptionsHtml = (taxableCsvAccounts.length > 0 ? taxableCsvAccounts : accountsList)
    .filter(a => a && a.accountId)
    .map(a => {
      const safeId = scrubRawAccountNumbersInText(String(a.accountId));
      const safeName = scrubRawAccountNumbersInText(String(a.accountName || a.accountId));
      return `<option value="${esc(safeId)}">${esc(safeId)} (${esc(safeName)})</option>`;
    }).join('');
  const wrongLotHtml = wrongLot.hasWrongLotAlert
    ? `<div style="background:#f4cccc; color:#990000; padding:8px; border-radius:4px; font-size:11.5px; margin-bottom:10px; font-weight:bold;">🚨 ${esc(wrongLot.summary)}</div>`
    : '';

  const aiSettings = typeof resolveAiCopilotSettings === 'function'
    ? resolveAiCopilotSettings({ propsStore: p.props })
    : { provider: 'ANTHROPIC', providerLabel: 'Anthropic Claude', model: 'claude-haiku-4-5', privacyMode: 'CLIFF_PRESERVING', hasActiveApiKey: false };
  const quickPrompts = typeof getContextAwareQuickPrompts === 'function'
    ? getContextAwareQuickPrompts({ conductor, queue, pendingSalesCount: pendingTaxableSales30d.length, isPhase4Active: effectivePhase4Active, asOfDate: p.asOfDate })
    : [{ label: "Explain today's step", question: "Explain what Portfolio OS is asking me to do today and whether I should trade or wait." }];
  const _rawChatHistory = typeof getAiCopilotChatHistory === 'function'
    ? getAiCopilotChatHistory({ propsStore: p.props }).slice(-4)
    : [];
  const _localAcctMap = (typeof sanitizePortfolioSnapshot === 'function' && Array.isArray(p.accounts) && p.accounts.length > 0)
    ? sanitizePortfolioSnapshot({ accounts: p.accounts, holdings: [], txns: [] }).localDisplayMap
    : null;
  const chatHistory = _rawChatHistory.map(turn => ({
    ...turn,
    user: (typeof rehydratePseudonymousTextForLocalDisplay === 'function' && _localAcctMap)
      ? rehydratePseudonymousTextForLocalDisplay(turn.user, _localAcctMap) : turn.user,
    assistant: (typeof rehydratePseudonymousTextForLocalDisplay === 'function' && _localAcctMap)
      ? rehydratePseudonymousTextForLocalDisplay(turn.assistant, _localAcctMap) : turn.assistant
  }));
  const quickChipsHtml = quickPrompts.map((qp, idx) =>
    `<button type="button" onclick="askAiChip(${idx})" data-q="${esc(qp.question)}" id="aiChip_${idx}" style="font-size:10.5px; padding:3px 7px; background:#e0e7ff; color:#1e3a8a; border:1px solid #c7d2fe; border-radius:12px; cursor:pointer; font-weight:500;">${esc(qp.label)}</button>`
  ).join('');
  const chatThreadHtml = chatHistory.length > 0
    ? chatHistory.map(turn => `
        <div style="margin-bottom:6px;">
          <div style="font-size:10.5px; background:#eff6ff; border-radius:4px; padding:4px 6px; color:#1e3a8a; margin-bottom:2px;"><strong>You:</strong> ${esc(turn.user)}</div>
          <div style="font-size:11px; background:#fff; border:1px solid #e2e8f0; border-radius:4px; padding:5px 7px; color:#0f172a; white-space:pre-wrap;">${esc(turn.assistant)}</div>
        </div>
      `).join('')
    : `<div style="font-size:10.5px; color:#64748b; padding:4px 0;">${aiSettings.hasActiveApiKey ? 'Ask anything about your cash, waves, tax lots, wash sales, or year-end planning.' : 'No API key saved yet — click ⚙️ Settings to connect Claude, Gemini, OpenAI, or Grok, OR click Copy Prompt to paste into your paid web AI chat.'}</div>`;
  const aiProviderBadge = aiSettings.hasActiveApiKey
    ? `${aiSettings.providerLabel} • ${aiSettings.model}`
    : 'External Chat Mode (No API Key Saved)';

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; padding:10px; color:#111827; font-size:12px;">
      <div style="background:#1b365d; color:#fff; padding:10px 12px; border-radius:5px; margin-bottom:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <div style="font-size:14px; font-weight:bold;">⚡ Today</div>
          <div style="display:flex; gap:4px;">
            <button type="button" onclick="openAiWorkspaceModal()" title="Open Full-Screen AI Workspace" style="font-size:10.5px; padding:2px 6px; background:rgba(255,255,255,0.16); color:#fff; border:1px solid rgba(255,255,255,0.28); border-radius:3px; cursor:pointer;">⤢ Full AI</button>
            <button type="button" onclick="openAiSettingsModal()" title="Configure AI Keys & Household Profile" style="font-size:10.5px; padding:2px 6px; background:rgba(255,255,255,0.16); color:#fff; border:1px solid rgba(255,255,255,0.28); border-radius:3px; cursor:pointer;">⚙️ AI / Profile</button>
          </div>
        </div>
        <div style="font-size:11px; opacity:0.9; margin-top:2px;">v${esc(CONFIG.VERSION)} &bull; 0.25% Robo Fee Avoided: <strong>${esc(annualFeeAvoidedDisplay)}</strong></div>
      </div>

      <div style="background:${condBg}; border:1px solid ${condBorder}; border-left:5px solid ${condBorder}; border-radius:4px; padding:8px 10px; margin-bottom:8px;">
        <div style="font-weight:bold; font-size:12px; color:#111827;">${esc(scrubRawAccountNumbersInText(conductor.headline))}</div>
        <div style="font-size:11px; color:#374151; margin-top:2px;"><strong>Start Here:</strong> ${esc(scrubRawAccountNumbersInText(conductor.whereToGoFirst))} (~${Number(conductor.estimatedMinutes || 0)} min)</div>
        ${condStepsHtml ? `<ol style="margin:5px 0 0 16px; padding:0; font-size:11px; color:#1f2937;">${condStepsHtml}</ol>` : ''}
      </div>

      <div style="background:#f8fafc; border:1px solid #c7d2fe; border-left:4px solid #4338ca; border-radius:4px; padding:8px 9px; margin-bottom:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:4px;">
          <div style="font-size:11.5px; font-weight:bold; color:#1e3a8a;">🤖 Portfolio OS AI Copilot</div>
          <span style="font-size:10px; background:#e0e7ff; color:#3730a3; padding:1px 6px; border-radius:10px;">${esc(aiProviderBadge)}</span>
        </div>
        <div style="font-size:10px; color:#475569; margin-bottom:5px;">Ask Claude / Gemini / ChatGPT with your live deterministic engines.</div>
        <div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:6px;">${quickChipsHtml}</div>
        <div id="aiChatThread" style="max-height:210px; overflow-y:auto; margin-bottom:6px;">${chatThreadHtml}</div>
        <div id="aiProposedActions" style="margin-bottom:5px;"></div>
        <div style="display:flex; gap:4px; flex-wrap:wrap;">
          <input id="aiQuestionInput" type="text" placeholder="Ask about waves, orders, taxes, or paste CSV..." style="flex:1; min-width:140px; font-size:11px; padding:4px 6px; border:1px solid #cbd5e1; border-radius:3px;" onkeydown="if(event.key==='Enter'){sendAiCopilotQuestion();}" />
          <button type="button" onclick="sendAiCopilotQuestion()" style="font-size:11px; font-weight:bold; padding:4px 9px; background:#4338ca; color:#fff; border:none; border-radius:3px; cursor:pointer;">Ask AI</button>
        </div>
        <div style="display:flex; gap:4px; margin-top:4px; flex-wrap:wrap;">
          <button type="button" onclick="copyAiContextPrompt()" style="flex:1; font-size:10.5px; padding:3px 7px; background:#334155; color:#fff; border:none; border-radius:3px; cursor:pointer;">📋 Copy Full Prompt (Claude / ChatGPT / Gemini)</button>
          <button type="button" onclick="clearAiChat()" style="font-size:10.5px; padding:3px 7px; background:#e2e8f0; color:#334155; border:none; border-radius:3px; cursor:pointer;">Clear</button>
        </div>
        <div id="aiCopyStatus" style="font-size:10.5px; color:#15803d; margin-top:3px; min-height:14px;"></div>
        <div style="font-size:10px; color:#475569; margin:2px 0 4px 0;">If the AI disagrees with ⚡ Today, follow ⚡ Today. Defaults to Anonymized Account IDs (Zero-PII Exact Dollars); real account names never leave your sheet unless you opt in below.</div>
        <details id="aiAdvDetails" style="margin-top:2px; font-size:10px; color:#475569;">
          <summary style="cursor:pointer;">Privacy, prompt preview &amp; external MCP pack</summary>
          <div style="margin:4px 0;">
            <select id="aiPrivacyMode" onchange="onAiPrivacyChange()" style="width:100%; font-size:10.5px; padding:3px; margin-bottom:4px;">
              <option value="CLIFF_PRESERVING" ${aiSettings.privacyMode !== 'FULL_HOUSEHOLD' ? 'selected' : ''}>Anonymized Account IDs (Default — Zero-PII Exact Dollars)</option>
              <option value="FULL_HOUSEHOLD" ${aiSettings.privacyMode === 'FULL_HOUSEHOLD' ? 'selected' : ''}>Full Household Context (Opt-In — sends real account names/IDs)</option>
            </select>
            <div id="aiPrivacyWarn" style="display:${aiSettings.privacyMode === 'FULL_HOUSEHOLD' ? 'block' : 'none'}; font-size:10px; color:#991b1b; background:#fef2f2; border:1px solid #fecaca; border-radius:3px; padding:3px 5px; margin-bottom:4px;">Warning: Full Household mode sends real account names and IDs to your chosen AI provider (API keys &amp; SSNs stay stripped).</div>
          </div>
          <textarea id="aiOut" rows="4" readonly placeholder="Copied prompt preview appears here..." style="width:100%; box-sizing:border-box; font-size:10px; margin-top:3px; padding:4px;"></textarea>
          <button type="button" onclick="openAiWorkspaceModal()" style="margin-top:4px; font-size:10px; padding:3px 6px; background:#1b365d; color:#fff; border:none; border-radius:3px; cursor:pointer; width:100%;">Open Full AI Workspace, Project Bundle &amp; MCP Setup</button>
        </details>
      </div>

      <div style="background:${badgeBg}; color:${badgeFg}; padding:6px 10px; border-radius:4px; font-weight:bold; margin-bottom:5px; font-size:11px;">
        Health: ${esc(health.status)} [${esc(health.bannerBadge)}]
      </div>
      <div style="background:${dragBg}; color:${dragFg}; padding:6px 10px; border-radius:4px; font-size:11px; margin-bottom:8px;">
        <strong>Cash-Drag Monitor:</strong> $${Math.round(cashDrag.totalIdleDeployableUsd || 0).toLocaleString()} idle (${cashDrag.maxAgeDays || 0}d max, $${Math.round(cashDrag.overdueCashUsd || 0).toLocaleString()} overdue) &bull; ~$${Math.round(cashDrag.annualizedDragUsd || 0).toLocaleString()}/yr drag
      </div>
      ${wrongLotHtml}

      <div style="font-weight:bold; color:#1b365d; margin-bottom:6px;">1. Money waiting to be invested ($${Math.round(queue.totalDeployableUsd || 0).toLocaleString()})</div>
      ${queueCardsHtml}
      <div id="beginnerCardOut" style="display:none; margin:6px 0;"></div>
      <pre id="ticketOut" style="display:none; white-space:pre-wrap; font-size:10.5px; background:#f8fafc; border:1px solid #cbd5e1; padding:7px; border-radius:4px; margin:6px 0;"></pre>
      ${unreconciledSalesDrawerHtml}
      <details${csvDrawerOpen ? ' open' : ''} style="margin:8px 0; border:1px solid ${csvDrawerOpen ? '#dc2626' : '#e5e7eb'}; border-radius:4px; padding:6px; background:#f8fafc;">
        <summary style="font-weight:bold; color:#1b365d; cursor:pointer; font-size:11.5px;">🧩 Quick Fix: Paste Custodian Lot CSV</summary>
        <div style="font-size:10.5px; color:#4b5563; margin:4px 0;">
          <strong>How to download:</strong> Fidelity (Positions &rarr; click ticker &rarr; Purchase History &rarr; Download) &bull; Schwab (Positions &rarr; Lot Details &rarr; Export). Paste the full file as-is &mdash; preamble headers, disclaimers &amp; &sect; 1091(d) tax basis adjustments are handled automatically.
        </div>
        <div style="display:flex; gap:4px; margin:4px 0;">
          <select id="csvAcctOverride" style="flex:1; font-size:10.5px; padding:3px;">
            <option value="">Account: Auto-detect from CSV</option>
            ${csvAcctOptionsHtml}
          </select>
          <input id="csvTickerOverride" type="text" placeholder="Ticker: Auto" style="width:76px; font-size:10.5px; padding:3px; text-transform:uppercase;" />
        </div>
        <textarea id="csvPasteBox" rows="4" placeholder='VTI (VANGUARD TOTAL STOCK MARKET ETF)&#10;"Acquired","Term","Basket","$ Total gain/loss","% Total gain/loss","Current value","Quantity","Average cost basis","Cost basis total"' style="width:100%; box-sizing:border-box; font-size:10.5px; padding:4px;"></textarea>
        <div style="display:flex; gap:6px; margin-top:4px;">
          <button onclick="previewCsv()" style="font-size:11px; padding:3px 8px; background:#334e68; color:#fff; border:none; border-radius:3px; cursor:pointer;">Preview Diff</button>
          <button onclick="applyCsv()" style="font-size:11px; padding:3px 8px; background:#15803d; color:#fff; border:none; border-radius:3px; cursor:pointer;">Apply CSV</button>
        </div>
        <div id="csvOut" style="font-size:10.5px; margin-top:4px; color:#1f2937;"></div>
      </details>
    </div>
    <script>
      var _proposedActionsCache = [];
      function _selectedAiPrivacyMode() {
        var sel = document.getElementById('aiPrivacyMode');
        return (sel && sel.value === 'FULL_HOUSEHOLD') ? 'FULL_HOUSEHOLD' : 'CLIFF_PRESERVING';
      }
      function onAiPrivacyChange() {
        var w = document.getElementById('aiPrivacyWarn');
        if (w) w.style.display = (_selectedAiPrivacyMode() === 'FULL_HOUSEHOLD') ? 'block' : 'none';
      }
      function _escHtml(s) {
        return String(s === undefined || s === null ? '' : s)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      }
      function askAiChip(idx) {
        var btn = document.getElementById('aiChip_' + idx);
        var q = btn ? (btn.getAttribute('data-q') || btn.innerText) : '';
        var inp = document.getElementById('aiQuestionInput');
        if (inp) inp.value = q;
        sendAiCopilotQuestion();
      }
      function renderAiTurnResult(res) {
        var thread = document.getElementById('aiChatThread');
        var actBox = document.getElementById('aiProposedActions');
        var stEl = document.getElementById('aiCopyStatus');
        if (!res) return;
        if (res.needsApiKey && res.fallbackPromptText) {
          copyTextWithFallback(res.fallbackPromptText, stEl, 'No API key saved — copied full prompt for Claude/ChatGPT/Gemini!');
          return;
        }
        if (!res.ok) {
          if (stEl) { stEl.style.color = '#b91c1c'; stEl.innerText = res.error || 'AI Copilot call failed.'; }
          return;
        }
        var histList = Array.isArray(res.displayHistory) ? res.displayHistory : (Array.isArray(res.history) ? res.history : []);
        if (histList.length > 0 && thread) {
          thread.innerHTML = histList.slice(-4).map(function(turn) {
            return '<div style="margin-bottom:6px;">' +
              '<div style="font-size:10.5px; background:#eff6ff; border-radius:4px; padding:4px 6px; color:#1e3a8a; margin-bottom:2px;"><strong>You:</strong> ' + _escHtml(turn.user) + '</div>' +
              '<div style="font-size:11px; background:#fff; border:1px solid #e2e8f0; border-radius:4px; padding:5px 7px; color:#0f172a; white-space:pre-wrap;">' + _escHtml(turn.assistant) + '</div>' +
              '</div>';
          }).join('');
          thread.scrollTop = thread.scrollHeight;
        }
        _proposedActionsCache = Array.isArray(res.proposedActions) ? res.proposedActions : [];
        if (actBox) {
          actBox.innerHTML = _proposedActionsCache.map(function(act, i) {
            var bodyHtml = act.confirmCardHtml
              ? act.confirmCardHtml
              : ('<div style="color:#92400e; margin-bottom:4px;">' + _escHtml(act.summary) + '</div>' +
                 (act.modelNote ? ('<div style="font-size:10px; color:#475569; margin-bottom:4px;"><strong>AI\'s note:</strong> ' + _escHtml(act.modelNote) + '</div>') : ''));
            return '<div id="aiCard_' + i + '" style="border:1px solid #f59e0b; background:#fffbeb; border-radius:4px; padding:6px; margin-bottom:4px; font-size:10.5px;">' +
              bodyHtml +
              '<button type="button" onclick="confirmAiAction(' + i + ')" style="font-size:10.5px; font-weight:bold; padding:3px 8px; background:#15803d; color:#fff; border:none; border-radius:3px; cursor:pointer;">✓ ' + _escHtml(act.buttonLabel || 'Confirm & Apply') + '</button>' +
              '</div>';
          }).join('');
        }
        if (stEl) {
          stEl.style.color = '#15803d';
          var tcCount = Array.isArray(res.toolCallsExecuted) ? res.toolCallsExecuted.length : 0;
          stEl.innerText = '✓ Answered via ' + (res.model || res.provider) + (tcCount ? (' (' + tcCount + ' live engine checks)') : '');
        }
      }
      function sendAiCopilotQuestion() {
        var inp = document.getElementById('aiQuestionInput');
        var stEl = document.getElementById('aiCopyStatus');
        var q = inp ? (inp.value || '').trim() : '';
        if (!q) {
          if (stEl) { stEl.style.color = '#b45309'; stEl.innerText = 'Type a question or click a quick chip above.'; }
          return;
        }
        var pv = _selectedAiPrivacyMode();
        if (stEl) { stEl.style.color = '#475569'; stEl.innerText = 'Running deterministic tools & asking AI...'; }
        google.script.run.withSuccessHandler(function(res){
          renderAiTurnResult(res);
          if (res && res.ok && inp) inp.value = '';
        }).withFailureHandler(function(err){
          if (stEl) { stEl.style.color = '#b91c1c'; stEl.innerText = (err && err.message) || String(err); }
        }).cockpitRunAiCopilotTurn(q, pv);
      }
      function confirmAiAction(idx) {
        var act = _proposedActionsCache[idx];
        var stEl = document.getElementById('aiCopyStatus');
        if (!act) return;
        var cardEl = document.getElementById('aiCard_' + idx);
        var userGlByKey = {};
        if (cardEl) {
          var glInputs = cardEl.querySelectorAll('.pos-sale-gl-input');
          for (var g = 0; g < glInputs.length; g++) {
            var k = glInputs[g].getAttribute('data-sale-key') || '';
            var rawVal = String(glInputs[g].value || '').trim();
            if (!rawVal || isNaN(parseFloat(rawVal))) {
              if (stEl) { stEl.style.color = '#b91c1c'; stEl.innerText = 'Enter your custodian Closed-Positions G/L ($) before confirming.'; }
              glInputs[g].focus();
              return;
            }
            if (k) userGlByKey[k] = parseFloat(rawVal);
          }
        }
        if (stEl) { stEl.style.color = '#475569'; stEl.innerText = 'Applying confirmed action to sheet...'; }
        google.script.run.withSuccessHandler(function(res){
          if (stEl) {
            stEl.style.color = (res && res.ok) ? '#15803d' : '#b91c1c';
            stEl.innerText = (res && (res.summary || res.error)) || 'Action completed.';
          }
          if (res && res.ok) {
            setTimeout(function(){ google.script.run.menuOpenActionCockpit(); }, 700);
          }
        }).cockpitConfirmAiAction(JSON.stringify(act), JSON.stringify(userGlByKey));
      }
      function clearAiChat() {
        google.script.run.withSuccessHandler(function(){
          var thread = document.getElementById('aiChatThread');
          var actBox = document.getElementById('aiProposedActions');
          var stEl = document.getElementById('aiCopyStatus');
          if (thread) thread.innerHTML = '<div style="font-size:10.5px; color:#64748b;">Chat cleared.</div>';
          if (actBox) actBox.innerHTML = '';
          if (stEl) stEl.innerText = '';
        }).cockpitClearAiHistory();
      }
      function openAiWorkspaceModal() { google.script.run.menuOpenAiCopilotWorkspace(); }
      function openAiSettingsModal() { google.script.run.menuOpenAiSettingsAndProfileModal(); }
      function previewBeginnerCard(acct, amt) {
        var box = document.getElementById('beginnerCardOut');
        box.style.display = 'block';
        box.innerHTML = '<div style="font-size:11px;color:#475569;">Building click-by-click brokerage order guide...</div>';
        google.script.run.withSuccessHandler(function(html){ box.innerHTML = html; }).cockpitPreviewBeginnerOrderCard(acct, amt);
      }
      function previewTicket(acct, amt) {
        var box = document.getElementById('ticketOut');
        box.style.display = 'block';
        box.innerText = 'Computing live Limit + Basket % ticket...';
        google.script.run.withSuccessHandler(function(txt){ box.innerText = txt; }).cockpitPreviewInlineTicket(acct, amt);
      }
      function openStagedWavePlan() {
        google.script.run.menuGenerateStagedWaveTickets();
      }
      function quickResolveSale(saleKey, outcome) {
        var outEl = document.getElementById('saleReconOut');
        var glEl = document.getElementById('gl_' + saleKey);
        var glVal = glEl ? glEl.value : '';
        if (outEl) outEl.innerText = 'Updating sale & clearing false locks...';
        google.script.run.withSuccessHandler(function(msg){
          if (outEl) outEl.innerText = msg;
          if (String(msg || '').indexOf('[RESOLVED') === 0) {
            setTimeout(function(){ google.script.run.menuOpenActionCockpit(); }, 500);
          }
        }).cockpitQuickResolveSale(saleKey, outcome, glVal);
      }
      function quickResolveAllSales(outcome) {
        var outEl = document.getElementById('saleReconOut');
        if (outEl) outEl.innerText = 'Updating all recent Taxable sales...';
        google.script.run.withSuccessHandler(function(msg){
          if (outEl) outEl.innerText = msg;
          if (String(msg || '').indexOf('[RESOLVED') === 0) {
            setTimeout(function(){ google.script.run.menuOpenActionCockpit(); }, 500);
          }
        }).cockpitQuickResolveAllSales(outcome);
      }
      function previewCsv() {
        var csv = document.getElementById('csvPasteBox').value || '';
        var acct = (document.getElementById('csvAcctOverride') && document.getElementById('csvAcctOverride').value) || '';
        var tkr = (document.getElementById('csvTickerOverride') && document.getElementById('csvTickerOverride').value) || '';
        google.script.run.withSuccessHandler(function(msg){ document.getElementById('csvOut').innerText = msg; }).cockpitPreviewLotCsv(csv, acct, tkr);
      }
      function applyCsv() {
        var csv = document.getElementById('csvPasteBox').value || '';
        var acct = (document.getElementById('csvAcctOverride') && document.getElementById('csvAcctOverride').value) || '';
        var tkr = (document.getElementById('csvTickerOverride') && document.getElementById('csvTickerOverride').value) || '';
        google.script.run.withSuccessHandler(function(msg){
          var outEl = document.getElementById('csvOut');
          if (String(msg || '').indexOf('[APPLIED') === 0) {
            outEl.innerText = msg + ' — Refreshing...';
            setTimeout(function(){ google.script.run.menuOpenActionCockpit(); }, 600);
          } else {
            outEl.innerText = msg;
          }
        }).cockpitApplyLotCsv(csv, acct, tkr);
      }
      function copyTextWithFallback(txt, stEl, successMsg) {
        var outEl = document.getElementById('aiOut');
        var advEl = document.getElementById('aiAdvDetails');
        if (outEl) outEl.value = txt;
        var doneUi = function(ok) {
          if (!stEl) return;
          if (ok) {
            stEl.style.color = '#15803d';
            stEl.innerText = successMsg || '✓ Copied prompt! Paste (Ctrl+V) into Claude, Gemini, or ChatGPT.';
          } else {
            if (advEl) advEl.open = true;
            if (outEl) { outEl.focus(); outEl.select(); }
            stEl.style.color = '#b45309';
            stEl.innerText = 'Prompt selected below — press Ctrl+C to copy.';
          }
        };
        if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function(){ doneUi(true); }, function(){
            var copied = false;
            try {
              var ta = document.createElement('textarea');
              ta.value = txt;
              ta.style.position = 'fixed';
              ta.style.opacity = '0';
              document.body.appendChild(ta);
              ta.select();
              copied = document.execCommand('copy');
              document.body.removeChild(ta);
            } catch (e) { copied = false; }
            doneUi(copied);
          });
        } else {
          var copied2 = false;
          try {
            var ta2 = document.createElement('textarea');
            ta2.value = txt;
            ta2.style.position = 'fixed';
            ta2.style.opacity = '0';
            document.body.appendChild(ta2);
            ta2.select();
            copied2 = document.execCommand('copy');
            document.body.removeChild(ta2);
          } catch (e) { copied2 = false; }
          doneUi(copied2);
        }
      }
      function copyAiContextPrompt() {
        var qEl = document.getElementById('aiQuestionInput');
        var stEl = document.getElementById('aiCopyStatus');
        var q = qEl ? (qEl.value || '') : '';
        var pv = _selectedAiPrivacyMode();
        if (stEl) { stEl.style.color = '#475569'; stEl.innerText = 'Building portfolio context...'; }
        google.script.run.withSuccessHandler(function(txt){
          copyTextWithFallback(txt, stEl, '✓ Copied Full Context Prompt! Paste (Ctrl+V) into Claude, ChatGPT, or Gemini.');
        }).cockpitBuildOneClickAiCoachPrompt(q, pv);
      }
      function parkForWave(acct) {
        var box = document.getElementById('ticketOut');
        if (box) { box.style.display = 'block'; box.innerText = 'Parking cash into CASH_P4 Staged Wave reserve...'; }
        google.script.run.withSuccessHandler(function(msg){
          if (box) { box.style.display = 'block'; box.innerText = msg; }
          if (String(msg || '').indexOf('[PARKED') === 0) {
            setTimeout(function(){ google.script.run.menuOpenActionCockpit(); }, 500);
          }
        }).cockpitParkAccountCashForWave(acct);
      }
      function markPlaced(acct, tkr, amt) {
        var box = document.getElementById('ticketOut');
        if (box) { box.style.display = 'block'; }
        google.script.run.withSuccessHandler(function(msg){ if (box) box.innerText = msg; }).cockpitMarkOrderPlaced({ accountId: acct, ticker: tkr, estDollars: amt });
      }
    </script>
  `;

  const leakScan = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  const suffixScan = typeof scanForNonSyntheticAccountSuffixes === 'function' ? scanForNonSyntheticAccountSuffixes(html) : { clean: true };
  const secretScan = typeof scanForHardSecrets === 'function' ? scanForHardSecrets(html) : { clean: true };
  return { html, conductor, zeroPiiClean: Boolean(leakScan.clean && suffixScan.clean && secretScan.clean), summary: `${conductor.state} | Queue $${queue.totalDeployableUsd || 0}` };
}

function cockpitPreviewInlineTicket(accountId, deployableCash) {
  const res = generateInlineCockpitOrderTicket({ accountId, deployableCash: parseFloat(deployableCash) || 0 });
  return res.copyPasteTicketText;
}

function cockpitPreviewBeginnerOrderCard(accountId, deployableCash) {
  const res = generateInlineCockpitOrderTicket({ accountId, deployableCash: parseFloat(deployableCash) || 0 });
  return (res && res.beginnerCard && res.beginnerCard.html) ? res.beginnerCard.html : res.copyPasteTicketText;
}

function cockpitPreviewLotCsv(csvText, accountIdOverride, tickerOverride) {
  const res = previewAndApplyPastedCustodianLotCsv({ csvText, accountIdOverride, tickerOverride, dryRun: true });
  return res.ok ? res.summary : (res.error || 'Could not parse CSV.');
}

function cockpitApplyLotCsv(csvText, accountIdOverride, tickerOverride) {
  const res = previewAndApplyPastedCustodianLotCsv({ csvText, accountIdOverride, tickerOverride, dryRun: false });
  return res.ok ? res.summary : (res.error || 'Could not apply CSV.');
}

function cockpitQuickResolveSale(saleKey, outcome, optionalGl) {
  const res = quickResolveUnreconciledSalesBatch({ saleKey, outcome, realizedGL: optionalGl, maxDays: 30 });
  return res.ok ? res.summary : (res.error || res.summary || 'Could not update sale.');
}

function cockpitQuickResolveAllSales(outcome) {
  const res = quickResolveUnreconciledSalesBatch({ resolveAll: true, outcome, maxDays: 30 });
  return res.ok ? res.summary : (res.error || res.summary || 'Could not update sales.');
}

function cockpitGenerateAiPrompt(mode, privacyMode) {
  const res = buildAiCopilotPromptPack({ mode, privacyMode });
  return res.promptText;
}

function cockpitBuildOneClickAiCoachPrompt(userQuestion, privacyMode) {
  const pvUpper = String(privacyMode || 'CLIFF_PRESERVING').trim().toUpperCase();
  const normalizedPv = pvUpper === 'FULL_HOUSEHOLD' ? 'FULL_HOUSEHOLD' : 'CLIFF_PRESERVING';
  const res = buildAiCopilotPromptPack({
    mode: 'AUTO_COACH',
    privacyMode: normalizedPv,
    userQuestion: String(userQuestion || '').trim()
  });
  return res.promptText;
}

function cockpitParkAccountCashForWave(accountId) {
  const res = parkAccountCashIntoPhase4Wave({ accountId: String(accountId || '').trim() });
  return res.ok ? res.summary : (res.error || res.summary || 'Could not park cash.');
}

function cockpitRunAiCopilotTurn(userMessage, privacyMode) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return runPortfolioOsAiCopilotTurn({
    ss,
    userMessage: String(userMessage || ''),
    privacyMode: privacyMode || undefined
  });
}

function cockpitConfirmAiAction(actionJson, userGlMapJson) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const spec = typeof actionJson === 'string' ? JSON.parse(actionJson) : (actionJson || {});
  let userSuppliedGlBySaleKey = {};
  if (userGlMapJson) {
    try {
      userSuppliedGlBySaleKey = typeof userGlMapJson === 'string' ? JSON.parse(userGlMapJson) : (userGlMapJson || {});
    } catch (e) { userSuppliedGlBySaleKey = {}; }
  }
  return executeConfirmedCopilotAction(spec, { ss, userSuppliedGlBySaleKey });
}

function cockpitClearAiHistory() {
  return clearAiCopilotChatHistory({});
}

function aiSettingsSave(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return saveAiCopilotAndHouseholdSettings(payload || {}, { ss });
}

function aiSettingsTestConnection(payload) {
  return testAiProviderConnection(payload || {}, {});
}

function aiExportMcpSnapshotJson(privacyMode) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return JSON.stringify(exportLiveHouseholdMcpSnapshot({ ss, privacyMode: privacyMode || 'CLIFF_PRESERVING' }), null, 2);
}

function buildAiCopilotWorkspaceHtml(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const settings = typeof resolveAiCopilotSettings === 'function'
    ? resolveAiCopilotSettings({ propsStore: p.props })
    : { provider: 'ANTHROPIC', providerLabel: 'Anthropic Claude', model: 'claude-haiku-4-5', privacyMode: 'CLIFF_PRESERVING', hasActiveApiKey: false };
  const bundle = typeof exportAiProjectKnowledgeBundle === 'function'
    ? exportAiProjectKnowledgeBundle({
      ss,
      accounts: p.accounts,
      holdings: p.holdings,
      txns: p.txns,
      prices: p.prices,
      policyParams: p.policyParams,
      householdConfig: p.householdConfig,
      asOfDate: p.asOfDate,
      props: p.props,
      privacyMode: settings.privacyMode || 'CLIFF_PRESERVING'
    })
    : { combinedMarkdown: '', privacyMode: 'CLIFF_PRESERVING', credentialsClean: true };
  const _rawWsHist = typeof getAiCopilotChatHistory === 'function' ? getAiCopilotChatHistory({ propsStore: p.props }) : [];
  const _wsLocalMap = (typeof sanitizePortfolioSnapshot === 'function' && Array.isArray(p.accounts) && p.accounts.length > 0)
    ? sanitizePortfolioSnapshot({ accounts: p.accounts, holdings: [], txns: [] }).localDisplayMap
    : null;
  const history = _rawWsHist.map(h => ({
    ...h,
    user: (typeof rehydratePseudonymousTextForLocalDisplay === 'function' && _wsLocalMap) ? rehydratePseudonymousTextForLocalDisplay(h.user, _wsLocalMap) : h.user,
    assistant: (typeof rehydratePseudonymousTextForLocalDisplay === 'function' && _wsLocalMap) ? rehydratePseudonymousTextForLocalDisplay(h.assistant, _wsLocalMap) : h.assistant
  }));
  const plannerChips = [
    { label: 'Explain today & trades', q: "Walk me through today's conductor status, any cash waiting, and whether I should trade or wait." },
    { label: 'Monthly $3.5k savings', q: 'Where should $3,500 of new monthly savings go first across Emergency, HSA, Retirement, and Taxable?' },
    { label: 'Lump-sum $40k vs 4 waves', q: 'Compare deploying $40,000 today vs 4 monthly waves and show exact basket splits.' },
    { label: 'TLH, Wash & 401(k)', q: 'Run a 61-day wash-sale scan, check High-Conviction TLH EV, and check Employer 401(k) counter-tilt.' },
    { label: 'Rebalance & Swaps', q: 'Check equity/bond band drift and any tax-free swap opportunities inside Qualified accounts.' },
    { label: 'Dec Tax & Backdoor Roth', q: 'Run December Solo 401(k)/tax checklist, Backdoor Roth pro-rata § 408(d)(2), and Q4 estimated tax safe harbor.' },
    { label: 'Roth Glidepath & Stress', q: 'Simulate my multi-year Roth conversion glidepath, ACA/IRMAA headroom, and Guyton-Klinger stress guardrails.' },
    { label: 'SS & Survivor § 1014', q: 'Evaluate Social Security tax-torpedo timing and Survivor § 1014 step-up protection.' }
  ];
  const chipsHtml = plannerChips.map((c, idx) =>
    `<button type="button" onclick="wsAskChip(${idx})" id="wsChip_${idx}" data-q="${esc(c.q)}" style="font-size:11px; padding:4px 8px; background:#e0e7ff; color:#1e3a8a; border:1px solid #c7d2fe; border-radius:12px; cursor:pointer;">${esc(c.label)}</button>`
  ).join('');
  const histHtml = history.length > 0
    ? history.map(h => `
        <div style="margin-bottom:8px;">
          <div style="background:#eff6ff; padding:6px 8px; border-radius:4px; font-size:11.5px; color:#1e3a8a; margin-bottom:3px;"><strong>You:</strong> ${esc(h.user)}</div>
          <div style="background:#fff; border:1px solid #e2e8f0; padding:7px 9px; border-radius:4px; font-size:12px; color:#0f172a; white-space:pre-wrap;">${esc(h.assistant)}</div>
        </div>`).join('')
    : '<div style="font-size:12px; color:#64748b;">Ask a question on the left or click any deterministic routine pill above. All 18 Portfolio OS engines are wired into the AI Copilot.</div>';

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; padding:12px; color:#111827; font-size:12px;">
      <div style="background:#1b365d; color:#fff; padding:10px 14px; border-radius:5px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
        <div>
          <strong>🤖 Portfolio OS AI Copilot Workspace (v${esc(CONFIG.VERSION)})</strong>
          <div style="font-size:11px; opacity:0.9;">Active Provider: ${esc(settings.providerLabel)} (${esc(settings.model)}) &bull; Privacy: ${esc(settings.privacyMode)}</div>
        </div>
        <button type="button" onclick="google.script.run.menuOpenAiSettingsAndProfileModal()" style="padding:5px 9px; background:rgba(255,255,255,0.18); color:#fff; border:1px solid rgba(255,255,255,0.3); border-radius:4px; cursor:pointer; font-size:11px;">⚙️ API Keys &amp; Profile</button>
      </div>
      <div style="display:grid; grid-template-columns:1.45fr 1fr; gap:12px;">
        <div>
          <div style="display:flex; gap:5px; flex-wrap:wrap; margin-bottom:8px;">${chipsHtml}</div>
          <div id="wsThread" style="height:360px; overflow-y:auto; border:1px solid #cbd5e1; border-radius:5px; padding:8px; background:#f8fafc; margin-bottom:8px;">${histHtml}</div>
          <div id="wsActions" style="margin-bottom:6px;"></div>
          <div style="display:flex; gap:6px;">
            <input id="wsInput" type="text" placeholder="Ask Claude, Gemini, OpenAI, or Grok anything about your portfolio..." style="flex:1; padding:6px 8px; border:1px solid #cbd5e1; border-radius:4px; font-size:12px;" onkeydown="if(event.key==='Enter'){wsSend();}" />
            <button type="button" onclick="wsSend()" style="padding:6px 12px; background:#4338ca; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">Ask AI</button>
            <button type="button" onclick="wsClear()" style="padding:6px 9px; background:#e2e8f0; color:#334155; border:none; border-radius:4px; cursor:pointer;">Clear</button>
          </div>
          <div id="wsStatus" style="font-size:11px; color:#15803d; margin-top:4px; min-height:16px;"></div>
        </div>
        <div style="border:1px solid #cbd5e1; border-radius:5px; padding:9px; background:#f8fafc;">
          <div style="font-weight:bold; color:#1b365d; margin-bottom:6px;">External Paid Chat &amp; Live Local MCP Bridge</div>
          <div style="font-size:11px; color:#475569; margin-bottom:6px;">Prefer Claude Pro/Max, ChatGPT Plus/Pro, or Gemini Advanced web chat? Copy the complete 2-file Project/Gem pack (system rules + unredacted JSON + precomputed order tickets):</div>
          <button type="button" onclick="wsCopyBundle()" style="width:100%; padding:6px 8px; background:#0f766e; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold; margin-bottom:6px;">📋 Copy Project / Gem / Custom GPT Pack</button>
          <textarea id="wsBundleBox" rows="12" readonly style="width:100%; font-family:monospace; font-size:10px; box-sizing:border-box; padding:5px; margin-bottom:8px;">${esc(bundle.combinedMarkdown || '')}</textarea>
          <div style="font-weight:bold; color:#1b365d; margin-bottom:4px;">Claude Desktop / Gemini CLI / Cursor MCP</div>
          <div style="font-size:10.5px; color:#475569; margin-bottom:5px;">Save a live household snapshot JSON and pass <code>--snapshot</code> to <code>mcp/portfolio_os_mcp_server.js</code>:</div>
          <button type="button" onclick="wsExportMcp()" style="width:100%; padding:5px 8px; background:#334155; color:#fff; border:none; border-radius:4px; cursor:pointer; font-size:11px;">Export Live MCP Snapshot JSON</button>
          <textarea id="wsMcpOut" rows="5" readonly placeholder="Click Export above for MCP snapshot JSON..." style="width:100%; font-family:monospace; font-size:10px; box-sizing:border-box; padding:4px; margin-top:4px;"></textarea>
        </div>
      </div>
    </div>
    <script>
      var _wsActs = [];
      function _wsEsc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
      function wsAskChip(i){ var el=document.getElementById('wsChip_'+i); if(el){ document.getElementById('wsInput').value = el.getAttribute('data-q') || el.innerText; wsSend(); } }
      function wsSend(){
        var inp=document.getElementById('wsInput'), st=document.getElementById('wsStatus'), q=(inp.value||'').trim();
        if(!q){ st.style.color='#b45309'; st.innerText='Enter a question first.'; return; }
        st.style.color='#475569'; st.innerText='Running deterministic tools & contacting AI provider...';
        google.script.run.withSuccessHandler(function(res){
          if(!res){ return; }
          if(res.needsApiKey && res.fallbackPromptText){ document.getElementById('wsBundleBox').value=res.fallbackPromptText; st.style.color='#b45309'; st.innerText=res.error; return; }
          if(!res.ok){ st.style.color='#b91c1c'; st.innerText=res.error||'Error'; return; }
          var wsHist = Array.isArray(res.displayHistory) ? res.displayHistory : (Array.isArray(res.history) ? res.history : []);
          if(wsHist.length > 0){
            var th=document.getElementById('wsThread');
            th.innerHTML = wsHist.map(function(h){
              return '<div style="margin-bottom:8px;"><div style="background:#eff6ff;padding:6px 8px;border-radius:4px;font-size:11.5px;color:#1e3a8a;margin-bottom:3px;"><strong>You:</strong> '+_wsEsc(h.user)+'</div><div style="background:#fff;border:1px solid #e2e8f0;padding:7px 9px;border-radius:4px;font-size:12px;color:#0f172a;white-space:pre-wrap;">'+_wsEsc(h.assistant)+'</div></div>';
            }).join('');
            th.scrollTop = th.scrollHeight;
          }
          _wsActs = Array.isArray(res.proposedActions) ? res.proposedActions : [];
          document.getElementById('wsActions').innerHTML = _wsActs.map(function(a, idx){
            var bodyHtml = a.confirmCardHtml ? a.confirmCardHtml : ('<div>'+_wsEsc(a.summary)+'</div>' + (a.modelNote ? ('<div style="font-size:10px;color:#475569;margin-top:3px;"><strong>AI\'s note:</strong> '+_wsEsc(a.modelNote)+'</div>') : ''));
            return '<div id="wsCard_'+idx+'" style="border:1px solid #f59e0b;background:#fffbeb;padding:6px;border-radius:4px;margin-bottom:4px;font-size:11px;">'+bodyHtml+'<button type="button" onclick="wsConfirm('+idx+')" style="margin-top:4px;padding:4px 9px;background:#15803d;color:#fff;border:none;border-radius:3px;cursor:pointer;font-weight:bold;">✓ '+_wsEsc(a.buttonLabel||'Confirm & Apply')+'</button></div>';
          }).join('');
          st.style.color='#15803d'; st.innerText='✓ '+res.model+' answered ('+(res.toolCallsExecuted?res.toolCallsExecuted.length:0)+' tool calls)';
          inp.value='';
        }).cockpitRunAiCopilotTurn(q, '${esc(settings.privacyMode || 'FULL_HOUSEHOLD')}');
      }
      function wsConfirm(idx){
        var act=_wsActs[idx], st=document.getElementById('wsStatus');
        if(!act) return;
        var card=document.getElementById('wsCard_'+idx), userGl={};
        if(card){
          var glInps=card.querySelectorAll('.pos-sale-gl-input');
          for(var g=0;g<glInps.length;g++){
            var sk=glInps[g].getAttribute('data-sale-key')||'';
            var rv=String(glInps[g].value||'').trim();
            if(!rv||isNaN(parseFloat(rv))){ st.style.color='#b91c1c'; st.innerText='Enter custodian Closed-Positions G/L ($) before confirming.'; glInps[g].focus(); return; }
            if(sk) userGl[sk]=parseFloat(rv);
          }
        }
        st.style.color='#475569'; st.innerText='Applying confirmed action...';
        google.script.run.withSuccessHandler(function(r){ st.style.color=(r&&r.ok)?'#15803d':'#b91c1c'; st.innerText=(r&&(r.summary||r.error))||'Done'; }).cockpitConfirmAiAction(JSON.stringify(act), JSON.stringify(userGl));
      }
      function wsClear(){ google.script.run.withSuccessHandler(function(){ document.getElementById('wsThread').innerHTML=''; document.getElementById('wsActions').innerHTML=''; }).cockpitClearAiHistory(); }
      function wsCopyBundle(){
        var box=document.getElementById('wsBundleBox'), st=document.getElementById('wsStatus');
        box.select();
        if(navigator && navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(box.value).then(function(){ st.style.color='#15803d'; st.innerText='✓ Copied Project/Gem knowledge pack!'; }); }
      }
      function wsExportMcp(){
        google.script.run.withSuccessHandler(function(json){
          var el=document.getElementById('wsMcpOut'); el.value=json; el.select();
          document.getElementById('wsStatus').innerText='✓ Generated live MCP Snapshot JSON below — save as portfolio_snapshot.json.';
        }).aiExportMcpSnapshotJson('${esc(settings.privacyMode || 'CLIFF_PRESERVING')}');
      }
    </script>
  `;
  return { html, credentialsClean: true };
}

function menuOpenAiCopilotWorkspace() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const view = buildAiCopilotWorkspaceHtml({ ss });
  ui.showModalDialog(
    HtmlService.createHtmlOutput(view.html).setWidth(920).setHeight(680),
    'Portfolio OS AI Copilot Workspace'
  );
}

function buildAiSettingsAndProfileHtml(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const modelPack = (typeof CONFIG !== 'undefined' && CONFIG.AI_MODEL_PACK) ? CONFIG.AI_MODEL_PACK : { packId: 'AI-MODELS-2026-11.v1', reviewedOn: '2026-11-29', maxAgeDaysWarning: 120, providers: {} };
  const settings = typeof resolveAiCopilotSettings === 'function'
    ? resolveAiCopilotSettings({ propsStore: p.props })
    : { provider: 'ANTHROPIC', model: 'claude-haiku-4-5', customBaseUrl: '', privacyMode: 'CLIFF_PRESERVING', maskedKeysByProvider: {} };
  const packFreshness = typeof evaluateAiModelPackFreshness === 'function'
    ? evaluateAiModelPackFreshness(p.asOfDate, modelPack)
    : { staleWarning: false, packId: modelPack.packId || 'AI-MODELS-2026-11.v1', reviewedOn: modelPack.reviewedOn || '2026-11-29', warningMessage: '' };
  const activePackProv = (modelPack.providers && modelPack.providers[settings.provider]) || { defaultFastModel: settings.model || '', presets: [] };
  const presetList = Array.isArray(activePackProv.presets) ? activePackProv.presets : [];
  const isPresetMatch = presetList.some(pr => pr.id === settings.model);
  const presetOptionsHtml = presetList.map(pr =>
    `<option value="${esc(pr.id)}" ${settings.model === pr.id ? 'selected' : ''}>${esc(pr.label)} [${esc(pr.id)}]</option>`
  ).join('') + `<option value="__CUSTOM__" ${!isPresetMatch ? 'selected' : ''}>Custom model ID...</option>`;
  const packJsonSafe = JSON.stringify(modelPack.providers || {}).replace(/<\//g, '<\\/');
  const hh = p.householdConfig || (typeof getEffectiveHouseholdConfig === 'function' ? getEffectiveHouseholdConfig() : CONFIG.HOUSEHOLD_CONFIG) || {};
  const pol = p.policyParams || (typeof loadPolicyParams === 'function' ? loadPolicyParams(ss) : {});
  const inv0 = (Array.isArray(hh.investors) && hh.investors[0]) || { id: 'PRIMARY', ageAtYearEnd: 50, coveredByWorkplacePlan: false };
  const inv1 = (Array.isArray(hh.investors) && hh.investors[1]) || { id: 'SPOUSE', ageAtYearEnd: '', coveredByWorkplacePlan: false };
  const hsaCov = String(hh.hsaCoverageType || (typeof getPolicyParam === 'function' ? getPolicyParam(pol, 'HSA_COVERAGE_TYPE', 'UNKNOWN') : 'UNKNOWN') || 'UNKNOWN');

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; padding:14px; color:#111827; font-size:12.5px;">
      <div style="background:#1b365d; color:#fff; padding:10px 14px; border-radius:5px; margin-bottom:12px;">
        <strong>⚙️ AI Copilot API Keys &amp; Household Tax Profile (v${esc(CONFIG.VERSION)})</strong>
        <div style="font-size:11px; opacity:0.9;">API keys &amp; profile details save strictly to Google Apps Script's private <code>ScriptProperties</code> — never to sheet cells or Git.</div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">
        <div style="border:1px solid #cbd5e1; border-radius:5px; padding:10px; background:#f8fafc;">
          <div style="font-weight:bold; color:#1e3a8a; margin-bottom:8px;">1. AI Provider &amp; API Key (All 4 Supported)</div>
          ${packFreshness.staleWarning ? `<div style="font-size:11px; color:#92400e; background:#fef3c7; border:1px solid #fcd34d; border-radius:4px; padding:5px 7px; margin-bottom:7px;">${esc(packFreshness.warningMessage)}</div>` : ''}
          ${settings.modelMigratedFrom ? `<div style="font-size:11px; color:#1e40af; background:#dbeafe; border:1px solid #93c5fd; border-radius:4px; padding:5px 7px; margin-bottom:7px;">Migrated deprecated model <code>${esc(settings.modelMigratedFrom)}</code> &rarr; <code>${esc(settings.model)}</code> (Model Pack ${esc(modelPack.packId || '')}).</div>` : ''}
          <label style="display:block; margin-bottom:7px;"><strong>Provider:</strong><br/>
            <select id="setProv" onchange="onProvChange()" style="width:100%; padding:5px;">
              <option value="ANTHROPIC" ${settings.provider === 'ANTHROPIC' ? 'selected' : ''}>Anthropic Claude (Haiku 4.5 / Sonnet 4.5 / Opus 4.5)</option>
              <option value="GEMINI" ${settings.provider === 'GEMINI' ? 'selected' : ''}>Google Gemini (2.5 Flash / Pro Latest)</option>
              <option value="OPENAI" ${settings.provider === 'OPENAI' ? 'selected' : ''}>OpenAI ChatGPT API (GPT-4.1 Mini / GPT-4.1 / o4-mini)</option>
              <option value="OPENROUTER_COMPAT" ${settings.provider === 'OPENROUTER_COMPAT' ? 'selected' : ''}>OpenRouter / xAI Grok / Custom OpenAI-Compatible</option>
            </select>
          </label>
          <div style="margin-bottom:7px;"><strong>Model Preset (${esc(modelPack.packId || '')} &bull; reviewed ${esc(modelPack.reviewedOn || '')}):</strong><br/>
            <select id="setModelPreset" onchange="onModelPresetChange()" style="width:100%; padding:5px; margin-bottom:4px;">${presetOptionsHtml}</select>
            <input id="setModel" type="text" value="${esc(settings.model || '')}" placeholder="Model ID" style="width:100%; padding:5px; box-sizing:border-box; display:${isPresetMatch ? 'none' : 'block'};" />
          </div>
          <label style="display:block; margin-bottom:7px;"><strong>Custom Base URL (OpenRouter / xAI Grok / Local):</strong><br/>
            <input id="setUrl" type="text" value="${esc(settings.customBaseUrl || '')}" placeholder="Leave blank for default endpoint" style="width:100%; padding:5px; box-sizing:border-box;" />
          </label>
          <label style="display:block; margin-bottom:7px;"><strong>Paste API Key (${esc((settings.maskedKeysByProvider && settings.maskedKeysByProvider[settings.provider]) || 'Not set')}):</strong><br/>
            <input id="setKey" type="password" oninput="autoDetectKey()" placeholder="Paste key (sk-ant-, AIza, sk-proj-, sk-or-, xai-...)" style="width:100%; padding:5px; box-sizing:border-box;" />
          </label>
          <div style="margin-bottom:8px;"><strong>Default AI Context Privacy:</strong><br/>
            <select id="setPriv" onchange="onSetPrivChange()" style="width:100%; padding:5px;">
              <option value="CLIFF_PRESERVING" ${settings.privacyMode !== 'FULL_HOUSEHOLD' ? 'selected' : ''}>Anonymized Account IDs (Default — Zero-PII Exact Dollars)</option>
              <option value="FULL_HOUSEHOLD" ${settings.privacyMode === 'FULL_HOUSEHOLD' ? 'selected' : ''}>Full Household Context (Opt-In — sends real account names/IDs; strips keys/SSNs)</option>
            </select>
            <div id="setPrivWarn" style="display:${settings.privacyMode === 'FULL_HOUSEHOLD' ? 'block' : 'none'}; font-size:10.5px; color:#991b1b; background:#fef2f2; border:1px solid #fecaca; border-radius:3px; padding:4px 6px; margin-top:4px;">Warning: Full Household mode includes real account names and institutional labels in AI prompts. Keep Anonymized (Default) unless you explicitly want unredacted names sent to your provider.</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" onclick="testConn()" style="flex:1; padding:6px; background:#0f766e; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">🔌 Test Connection</button>
            <button type="button" onclick="saveAll(false)" style="flex:1; padding:6px; background:#4338ca; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">Save Settings &amp; Profile</button>
          </div>
          <div style="margin-top:6px;">
            <button type="button" onclick="saveAll(true)" style="font-size:10.5px; padding:3px 7px; background:#fee2e2; color:#991b1b; border:1px solid #fecaca; border-radius:3px; cursor:pointer;">Remove Saved Key for Active Provider</button>
          </div>
        </div>

        <div style="border:1px solid #cbd5e1; border-radius:5px; padding:10px; background:#f8fafc;">
          <div style="font-weight:bold; color:#1b365d; margin-bottom:8px;">2. Household Tax &amp; Demographic Profile (LOCAL_HOUSEHOLD_JSON)</div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px;">
            <label><strong>Filing Status:</strong><br/>
              <select id="hhStatus" style="width:100%; padding:4px;">
                <option value="mfj" ${String(hh.filingStatus).toLowerCase() === 'mfj' ? 'selected' : ''}>Married Filing Jointly</option>
                <option value="single" ${String(hh.filingStatus).toLowerCase() === 'single' ? 'selected' : ''}>Single</option>
                <option value="hoh" ${String(hh.filingStatus).toLowerCase() === 'hoh' ? 'selected' : ''}>Head of Household</option>
                <option value="mfs" ${String(hh.filingStatus).toLowerCase() === 'mfs' ? 'selected' : ''}>Married Filing Separately</option>
              </select>
            </label>
            <label><strong>State (2-letter):</strong><br/>
              <input id="hhState" type="text" maxlength="2" value="${esc(hh.stateOfResidence || 'FL')}" style="width:100%; padding:4px; box-sizing:border-box;" />
            </label>
            <label><strong>Employment Regime:</strong><br/>
              <select id="hhEmp" style="width:100%; padding:4px;">
                <option value="SELF_EMPLOYED" ${hh.employmentRegime === 'SELF_EMPLOYED' ? 'selected' : ''}>Self-Employed / Business</option>
                <option value="W2_FULL_TIME" ${hh.employmentRegime === 'W2_FULL_TIME' ? 'selected' : ''}>W-2 Salaried</option>
                <option value="MIXED_HOUSEHOLD" ${hh.employmentRegime === 'MIXED_HOUSEHOLD' ? 'selected' : ''}>Mixed (W-2 + SE)</option>
                <option value="RETIRED" ${hh.employmentRegime === 'RETIRED' ? 'selected' : ''}>Retired</option>
              </select>
            </label>
            <label><strong>HSA Plan Status:</strong><br/>
              <select id="hhHsa" style="width:100%; padding:4px;">
                <option value="UNKNOWN" ${hsaCov === 'UNKNOWN' ? 'selected' : ''}>Unknown (confirm)</option>
                <option value="QUALIFIED_FAMILY" ${hsaCov === 'QUALIFIED_FAMILY' ? 'selected' : ''}>Family HDHP ($8,750)</option>
                <option value="QUALIFIED_SELF" ${hsaCov === 'QUALIFIED_SELF' ? 'selected' : ''}>Self HDHP ($4,400)</option>
                <option value="NOT_QUALIFIED" ${hsaCov === 'NOT_QUALIFIED' ? 'selected' : ''}>Not HSA-Eligible ($0)</option>
              </select>
            </label>
            <label><strong>Projected MAGI ($):</strong><br/>
              <input id="hhMagi" type="number" value="${esc(hh.projectedMagi || '')}" style="width:100%; padding:4px; box-sizing:border-box;" />
            </label>
            <label><strong>Earned Income ($):</strong><br/>
              <input id="hhEarned" type="number" value="${esc(hh.earnedIncomeUsd || '')}" style="width:100%; padding:4px; box-sizing:border-box;" />
            </label>
            <label><strong>Annual Spending ($):</strong><br/>
              <input id="hhSpend" type="number" value="${esc(hh.annualSpendingNeedUsd || '')}" style="width:100%; padding:4px; box-sizing:border-box;" />
            </label>
            <label><strong>Primary Age (Yr-End):</strong><br/>
              <input id="hhAge1" type="number" value="${esc(inv0.ageAtYearEnd || '')}" style="width:100%; padding:4px; box-sizing:border-box;" />
            </label>
          </div>
          <div style="margin-top:8px; display:grid; grid-template-columns:1fr 1fr; gap:7px;">
            <label><strong>Spouse/Partner Age (blank if Single):</strong><br/>
              <input id="hhAge2" type="number" value="${esc(inv1.ageAtYearEnd || '')}" style="width:100%; padding:4px; box-sizing:border-box;" />
            </label>
            <label style="display:flex; align-items:center; gap:5px; margin-top:16px; font-size:11.5px;">
              <input id="hh401k" type="checkbox" ${inv0.coveredByWorkplacePlan || inv1.coveredByWorkplacePlan ? 'checked' : ''} /> Workplace 401(k) Covered
            </label>
          </div>
        </div>
      </div>
      <div id="setStatus" style="margin-top:10px; font-size:12px; font-weight:bold; color:#15803d;"></div>
    </div>
    <script>
      var _modelPackProviders = ${packJsonSafe};
      function _populatePresetDropdown(prov, selectedId) {
        var presetSel = document.getElementById('setModelPreset');
        var mod = document.getElementById('setModel');
        var cfg = _modelPackProviders[prov] || {};
        var presets = Array.isArray(cfg.presets) ? cfg.presets : [];
        var target = selectedId || cfg.defaultFastModel || '';
        presetSel.innerHTML = '';
        var matched = false;
        for (var i = 0; i < presets.length; i++) {
          var opt = document.createElement('option');
          opt.value = presets[i].id;
          opt.text = presets[i].label + ' [' + presets[i].id + ']';
          if (presets[i].id === target) { opt.selected = true; matched = true; }
          presetSel.appendChild(opt);
        }
        var custOpt = document.createElement('option');
        custOpt.value = '__CUSTOM__';
        custOpt.text = 'Custom model ID...';
        if (!matched) custOpt.selected = true;
        presetSel.appendChild(custOpt);
        mod.value = target;
        mod.style.display = matched ? 'none' : 'block';
      }
      function onProvChange(){
        var p = document.getElementById('setProv').value;
        var defId = (_modelPackProviders[p] && _modelPackProviders[p].defaultFastModel) || '';
        _populatePresetDropdown(p, defId);
      }
      function onModelPresetChange(){
        var presetSel = document.getElementById('setModelPreset');
        var mod = document.getElementById('setModel');
        if (presetSel.value === '__CUSTOM__') {
          mod.style.display = 'block';
          mod.focus();
        } else {
          mod.value = presetSel.value;
          mod.style.display = 'none';
        }
      }
      function onSetPrivChange(){
        var w = document.getElementById('setPrivWarn');
        if (w) w.style.display = (document.getElementById('setPriv').value === 'FULL_HOUSEHOLD') ? 'block' : 'none';
      }
      function autoDetectKey(){
        var k = (document.getElementById('setKey').value || '').trim();
        var sel = document.getElementById('setProv'), url = document.getElementById('setUrl');
        if(k.indexOf('sk-ant-')===0){ sel.value='ANTHROPIC'; url.value=''; onProvChange(); }
        else if(k.indexOf('AIza')===0){ sel.value='GEMINI'; url.value=''; onProvChange(); }
        else if(k.indexOf('xai-')===0){ sel.value='OPENROUTER_COMPAT'; url.value='https://api.x.ai/v1/chat/completions'; _populatePresetDropdown('OPENROUTER_COMPAT', 'grok-3'); }
        else if(k.indexOf('sk-or-')===0){ sel.value='OPENROUTER_COMPAT'; url.value='https://openrouter.ai/api/v1/chat/completions'; onProvChange(); }
        else if(k.indexOf('sk-')===0){ sel.value='OPENAI'; url.value=''; onProvChange(); }
      }
      function _collectPayload(clearKey){
        var age1 = parseInt(document.getElementById('hhAge1').value, 10);
        var age2Raw = document.getElementById('hhAge2').value;
        var age2 = parseInt(age2Raw, 10);
        var cov = document.getElementById('hh401k').checked;
        var inv = [{ id: 'PRIMARY', ageAtYearEnd: isNaN(age1) ? 50 : age1, coveredByWorkplacePlan: cov }];
        if(!isNaN(age2) && age2 > 0) inv.push({ id: 'SPOUSE', ageAtYearEnd: age2, coveredByWorkplacePlan: cov });
        return {
          provider: document.getElementById('setProv').value,
          model: document.getElementById('setModel').value,
          customBaseUrl: document.getElementById('setUrl').value,
          apiKey: document.getElementById('setKey').value,
          privacyMode: document.getElementById('setPriv').value,
          clearKey: Boolean(clearKey),
          householdConfig: {
            filingStatus: document.getElementById('hhStatus').value,
            stateOfResidence: (document.getElementById('hhState').value || 'FL').toUpperCase(),
            employmentRegime: document.getElementById('hhEmp').value,
            hsaCoverageType: document.getElementById('hhHsa').value,
            projectedMagi: parseFloat(document.getElementById('hhMagi').value) || undefined,
            earnedIncomeUsd: parseFloat(document.getElementById('hhEarned').value) || undefined,
            annualSpendingNeedUsd: parseFloat(document.getElementById('hhSpend').value) || undefined,
            investors: inv
          }
        };
      }
      function testConn(){
        var st = document.getElementById('setStatus');
        st.style.color='#475569'; st.innerText='Testing provider connection...';
        google.script.run.withSuccessHandler(function(r){
          st.style.color = (r && r.ok) ? '#15803d' : '#b91c1c';
          st.innerText = (r && r.ok) ? ('✓ Connected to ' + r.providerLabel + ' (' + r.model + ') in ' + r.elapsedMs + 'ms!') : ((r && r.error) || 'Connection failed');
        }).aiSettingsTestConnection(_collectPayload(false));
      }
      function saveAll(clearKey){
        var st = document.getElementById('setStatus');
        st.style.color='#475569'; st.innerText='Saving to private ScriptProperties...';
        google.script.run.withSuccessHandler(function(r){
          st.style.color = (r && r.ok) ? '#15803d' : '#b91c1c';
          st.innerText = (r && r.ok) ? ('✓ Saved! Active: ' + r.settings.providerLabel + ' (' + r.settings.model + '). Refresh ⚡ Today to chat.') : 'Save failed';
          document.getElementById('setKey').value = '';
        }).aiSettingsSave(_collectPayload(clearKey));
      }
    </script>
  `;
  return { html, credentialsClean: true };
}

function menuOpenAiSettingsAndProfileModal() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const view = buildAiSettingsAndProfileHtml({ ss });
  ui.showModalDialog(
    HtmlService.createHtmlOutput(view.html).setWidth(820).setHeight(620),
    'AI Copilot Settings, API Keys & Household Profile'
  );
}

function menuOpenAiCopilotModal() {
  return menuOpenAiCopilotWorkspace();
}

function menuOpenActionCockpit() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  try {
    const aSh = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
    const tSh = ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null;
    const accts = aSh && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(aSh) : [];
    if (tSh && typeof healNonTaxableUnreconciledSales === 'function') healNonTaxableUnreconciledSales(tSh, accts);
  } catch (e) { }
  const res = buildActionCockpitHtml({ ss });
  ui.showSidebar(HtmlService.createHtmlOutput(res.html).setTitle('Today: what to do now'));
}

function cockpitMarkOrderPlaced(payload) {
  const rec = recordPendingOrderPlacement(payload || {});
  return `Marked PLACED for 48h: ${rec.accountId} ${rec.ticker} ($${rec.estDollars.toFixed(2)}). T+1 SimpleFIN sync auto-clears on fill.`;
}

function cockpitPreviewPreTransferSavings(amountUsd) {
  const res = routeNewMonthlySavingsPreTransfer({ amountUsd: parseFloat(amountUsd) || 0 });
  return res.steps.map(s => `${s.tier} [${s.destinationAccountId}]: $${s.amountUsd.toFixed(0)} — ${s.buyPreview}`).join('\n') || res.summary;
}

function cockpitPreviewLumpSum(amountUsd, waveCount) {
  const res = buildLumpSumStagingComparison({ amountUsd: parseFloat(amountUsd) || 0, waveCount: parseInt(waveCount, 10) || 4 });
  return { summary: res.summary };
}

function cockpitCommitStagedPlan(amountUsd, waveCount) {
  const res = commitAutoStagedLumpSumPlan({ amountUsd: parseFloat(amountUsd) || 0, waveCount: parseInt(waveCount, 10) || 4 });
  return res.summary;
}

function menuConfirmOutsideWashAttestation() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const st = getOutsideAccountWashAttestationStatus({});
    const choice = ui.alert(
    'Outside-Account 30-Day Acquisition Attestation',
    `Current Status: ${st.message}\n\nConfirm that ZERO untracked spouse, HSA, 401(k), or outside accounts purchased (or DRIPed) an identical or replacement ETF within the trailing/forward 30-day window?`,
    ui.ButtonSet.YES_NO
  );
  if (choice !== ui.Button.YES) return;
  const saved = recordOutsideAccountWashAttestation({ ss, signedBy: 'Household Owner' });
  ui.alert('Attestation Logged', `Recorded outside-account clearance on ${saved.attestedDate} to Tab 08.`, ui.ButtonSet.OK);
}

function menuOpenEmployer401kCounterTilt() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt(
    'Employer 401(k) Counter-Tilt & Annual Election Advisor',
    'Enter biweekly total payroll contribution ($ e.g. 942):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  const biweekly = parseFloat(resp.getResponseText()) || 0;
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : null;

  const evalRes = evaluateEmployerPlanCounterTilt({
    biweeklyContributionUsd: biweekly,
    holdings,
    accounts,
    ss
  });
  const exchangeLines = (evalRes.inPlanExchangeTickets || []).map(t => '• ' + t.instruction);
  const body = exchangeLines.length > 0
    ? `${evalRes.summary}\n\nQuarterly In-Plan 401(k) Exchange Tickets:\n${exchangeLines.join('\n')}`
    : evalRes.summary;
  ui.alert('Employer 401(k) Counter-Tilt Summary', body, ui.ButtonSet.OK);
}

function menuPreviewShadowUpgradeDiff() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const txnsSheet = ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null;
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : null;
  const txns = txnsSheet && typeof _getRecentTransactions === 'function' ? _getRecentTransactions(txnsSheet) : [];

  const diff = runShadowModeUpgradeDiff({
    accounts,
    holdings,
    txns,
    candidatePolicyParams: { TLH_OPERATING_MODE: 'CONSERVATIVE_HIGH_CONVICTION' }
  });
  const lines = [
    diff.summary,
    `Baseline ConfigHash: ${diff.baselineConfigHash.slice(0, 12)}...`,
    `Candidate ConfigHash: ${diff.candidateConfigHash.slice(0, 12)}...`,
    ...diff.diffs.map(d => `• [${d.engine}] Baseline="${d.baseline}" vs Candidate="${d.candidate}"`)
  ];
  ui.alert('Shadow-Mode Upgrade Diff Preview', lines.join('\n'), ui.ButtonSet.OK);
}

function menuLoadSyntheticDemoHousehold() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const choice = ui.alert(
    'Load 5-Minute Synthetic Demo Household?',
    'WARNING: This replaces 03_Holdings_&_Lots with anonymized synthetic demo lots ($1.584M across Equity/Bonds/Cash) for walkthrough/testing.\nOnly proceed on a fresh/copy demo workbook!',
    ui.ButtonSet.YES_NO
  );
  if (choice !== ui.Button.YES) return;
  const res = loadSyntheticDemoHouseholdToWorkbook(ss, { dryRun: false });
  upgradeEngineAndGovernanceTabs();
  ui.alert('Synthetic Demo Household Loaded', `Loaded ${res.lotCount} demo lots across ${res.accountCount} accounts.`, ui.ButtonSet.OK);
}

function menuOpenLifecycleAndCharitableSuite() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt(
    'Charitable DAF, RMD/QCD & § 1014 Decumulation Suite',
    'Enter Target Charitable / DAF Gift ($ e.g. 15000):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  const targetGift = Math.max(0, parseFloat(resp.getResponseText()) || 15000);
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : null;

  const rep = generateLifecycleAndCharitableReportHtml({
    targetGiftDollars: targetGift,
    holdings,
    accounts
  });
  ui.showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(860).setHeight(580),
    'Lifecycle Decumulation, RMD/QCD & Charitable DAF Suite (Zero-PII)'
  );
}

function menuSanitizeCopyAsPublicTemplate() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const prompt = ui.prompt(
    'Sanitize Copy as Public Template Workbook',
    'WARNING: This clears all holdings (Tab 03), transactions (Tab 04), personal logs, raw account numbers & secret ScriptProperties!\nType PUBLIC_TEMPLATE to confirm you are on a COPY (never your live workbook):',
    ui.ButtonSet.OK_CANCEL
  );
  if (prompt.getSelectedButton() !== ui.Button.OK) return;
  const token = String(prompt.getResponseText() || '').trim();
  if (token !== 'PUBLIC_TEMPLATE') {
    ui.alert('Cancelled', 'Did not receive PUBLIC_TEMPLATE confirmation. No workbook changes made.', ui.ButtonSet.OK);
    return;
  }
  const res = resetWorkbookToPublicTemplate(ss, { dryRun: false, confirmToken: 'PUBLIC_TEMPLATE', includeDemoLots: true });
  ui.alert('Public Template Ready', `${res.summary}\nThis workbook copy is now safe to share as an open-source template.`, ui.ButtonSet.OK);
}

function menuOpenStressAndGuardrailsSimulator() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt(
    'Historical Crisis Stress-Test & Guyton-Klinger Guardrails',
    'Enter modeled Annual Retirement Spending / Draw ($ e.g. 100000):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  const spend = Math.max(1000, parseFloat(resp.getResponseText()) || 100000);
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const stressEval = evaluatePortfolioStressAndGuardrails({
    ss,
    holdings,
    annualSpendingNeedUsd: spend,
    guytonKlingerInput: { currentWithdrawalDollars: spend }
  });
  const rep = renderStressAndGuardrailsHtml(stressEval);
  ui.showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(880).setHeight(560),
    'Crisis Stress Simulator & Guyton-Klinger Guardrails (Zero-PII)'
  );
}

function menuOpenMonthlyExecutiveStatement() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const todayIso = typeof _getEtDateIso === 'function' ? _getEtDateIso() : new Date().toISOString().slice(0, 10);
  const stmt = generateMonthlyExecutiveStatement({ ss, asOfDate: todayIso });
  const choice = ui.alert(
    'Monthly Household Portfolio Statement',
    `${stmt.subject}\n\nClick YES to email this Zero-PII statement now, NO to preview it on screen only.`,
    ui.ButtonSet.YES_NO_CANCEL
  );
  if (choice === ui.Button.CANCEL) return;
  if (choice === ui.Button.YES) {
    const res = dispatchMonthlyExecutiveStatementIfDue({ ss, asOfDate: todayIso, forceOnDemand: true, dryRun: false });
    ui.alert('Monthly Statement Sent', res.sent ? `Emailed: ${res.subject}` : `Skipped: ${res.reason}`, ui.ButtonSet.OK);
    return;
  }
  ui.showModalDialog(
    HtmlService.createHtmlOutput(stmt.htmlBody).setWidth(760).setHeight(540),
    stmt.subject
  );
}

function cockpitPreviewDividendAndDustRadar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const radar = evaluateForwardDistributionAndBatchingRadar({ ss, horizonDays: 35 });
  const sweep = evaluateHouseholdResidualCashSweep({ ss });
  const lines = [radar.summary];
  (radar.batchingAdvisories || []).forEach(b => lines.push('• ' + b.message));
  (radar.sec246cHoldAlerts || []).forEach(a => lines.push('• ' + a.message));
  lines.push('', sweep.summary);
  (sweep.accountPlans || []).forEach(p => lines.push(`• [${p.accountId}] ${p.action}: ${p.note}`));
  return lines.join('\n');
}

function menuOpenMultiYearRothGlidepath() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt(
    'Multi-Year Retirement Bridge, Roth Conversion & RMD/IRMAA Glidepath',
    'Enter Start Age and Retirement Age separated by comma (e.g. 58,58 or 52,58):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  const parts = String(resp.getResponseText() || '58,58').split(',').map(x => parseInt(x.trim(), 10));
  const startAge = parts[0] || 58;
  const retirementAge = parts[1] || startAge;
  const hSh = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const holdings = hSh && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(hSh) : [];
  const res = evaluateMultiYearTaxAndRothGlidepath({ ss, holdings, startAge, retirementAge });
  const rep = renderMultiYearRothGlidepathHtml(res);
  ui.showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(900).setHeight(600),
    'Multi-Year Retirement Bridge, Roth & RMD Glidepath (Zero-PII)'
  );
}

function menuToggleSimpleAdvancedTabs() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const curMode = typeof loadPolicyParams === 'function'
    ? String(getPolicyParam(loadPolicyParams(ss), 'UI_MODE', 'EXPERT') || 'EXPERT').toUpperCase()
    : 'EXPERT';
  const nextMode = curMode === 'SIMPLE' ? 'EXPERT' : 'SIMPLE';
  const res = setWorkbookViewMode(ss, nextMode);
  ui.alert(
    nextMode === 'SIMPLE' ? 'Switched to Simple 3-Tab View' : 'Switched to Expert 10-Tab View',
    `${res.summary}\n\nNote: All math, formulas, and safety checks continue running in the background regardless of hidden tabs.`,
    ui.ButtonSet.OK
  );
}

function menuOpenContributionEligibilityModal() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : (typeof getEffectiveDefaultAccounts === 'function' ? getEffectiveDefaultAccounts() : []);
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const rep = renderContributionEligibilityHtml({ ss, accounts, holdings });
  ui.showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(860).setHeight(560),
    'HSA, IRA & 401(k) Contribution Eligibility Check'
  );
}

function menuOpenRoboMigrationHelper() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const holdingsSheet = ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null;
  const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const accounts = accountsSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : [];
  const exitPlan = evaluateRoboExitConsolidationPlan({ ss, lots: holdings, accounts });
  const rep = renderRoboExitConsolidationHtml(exitPlan);
  ui.showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(880).setHeight(600),
    'Robo-Exit Tax-Cost & Betterment/Wealthfront Consolidation Plan'
  );
}

function menuOpenTicketToFillAttribution() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const txSh = ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null;
  const txns = txSh && typeof _getRecentTransactions === 'function' ? _getRecentTransactions(txSh) : [];
  const rep = renderTicketToFillAttributionHtml({ ss, txns });
  ui.showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(860).setHeight(560),
    'Ticket-to-Fill Attribution & Off-Plan Trade Detector'
  );
}

function menuExportDeadlinesCalendarIcs() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const feed = generatePortfolioDeadlinesIcsFeed({ ss });
  const esc = (v) => String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const b64 = (typeof Utilities !== 'undefined' && Utilities.base64Encode) ? Utilities.base64Encode(feed.icsContent) : '';
  const dlLink = b64
    ? `<a download="portfolio_os_deadlines.ics" href="data:text/calendar;base64,${b64}" style="display:inline-block;padding:8px 12px;background:#15803d;color:#fff;text-decoration:none;border-radius:4px;font-weight:bold;">Download .ics File</a>`
    : '';
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;padding:12px;color:#0f172a;">
      <div style="background:#1b365d;color:#fff;padding:10px 14px;border-radius:6px;margin-bottom:10px;">
        <strong>📅 Portfolio OS Deadlines Calendar Feed (.ics)</strong>
        <div style="font-size:11px;opacity:0.9;">${esc(feed.summary)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        ${dlLink}
        <button onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('icsBox').value)" style="padding:8px 12px;background:#1b365d;color:#fff;border:none;border-radius:4px;cursor:pointer;font-weight:bold;">Copy .ics Text</button>
        <button onclick="google.script.run.withSuccessHandler(function(m){document.getElementById('calMsg').innerText=m;}).cockpitOptInGoogleCalendarSync()" style="padding:8px 12px;background:#0f766e;color:#fff;border:none;border-radius:4px;cursor:pointer;font-weight:bold;">Sync Directly to My Google Calendar</button>
      </div>
      <div id="calMsg" style="font-size:12px;color:#15803d;margin-bottom:6px;"></div>
      <textarea id="icsBox" rows="16" style="width:100%;font-family:monospace;font-size:11px;box-sizing:border-box;padding:6px;">${esc(feed.icsContent)}</textarea>
    </div>
  `;
  ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(780).setHeight(560), 'Portfolio OS Deadlines Calendar (.ics)');
}

function cockpitOptInGoogleCalendarSync() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const res = syncPortfolioDeadlinesToGoogleCalendar({ ss, optInConfirmed: true });
  return res.summary || res.reason || 'Calendar sync complete.';
}

function menuPreviewMobileCheckInPage() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  let tok = '';
  try {
    if (typeof PropertiesService !== 'undefined') {
      tok = String(PropertiesService.getScriptProperties().getProperty('MOBILE_CHECKIN_TOKEN') || '').trim();
    }
  } catch (e) { }
  const page = buildMobileCheckInWebPageHtml({ ss, providedToken: tok });
  ui.showModalDialog(
    HtmlService.createHtmlOutput(page.html).setWidth(560).setHeight(640),
    'Mobile Check-In Preview (Read-Only)'
  );
}

/**
 * UX-06 / v3.14.0: Apps Script Web App Entrypoint (Deploy -> New deployment -> Web app -> Execute as: Me, Who has access: Only myself).
 * Supports both Mobile Check-In HTML and `?format=mcp_json` for Live Local MCP sync.
 */
function doGet(e) {
  const ss = !__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null;
  const evt = e || {};
  if (evt.parameter && String(evt.parameter.format || '').toLowerCase() === 'mcp_json') {
    const access = typeof checkMobileWebAppAccess === 'function' ? checkMobileWebAppAccess(evt, {}) : { authorized: false, statusCode: 403, reason: 'ACCESS_FN_MISSING' };
    if (!access.authorized) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, statusCode: 403, error: access.reason || 'Unauthorized' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    const pv = String(evt.parameter.privacy || '').toLowerCase() === 'zero-pii' ? 'CLIFF_PRESERVING' : 'FULL_HOUSEHOLD';
    const snap = exportLiveHouseholdMcpSnapshot({ ss, privacyMode: pv });
    return ContentService.createTextOutput(JSON.stringify(snap, null, 2))
      .setMimeType(ContentService.MimeType.JSON);
  }
  const page = buildMobileCheckInWebPageHtml({ ss, event: evt });
  return HtmlService.createHtmlOutput(page.html)
    .setTitle('Portfolio OS Mobile Check-In')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DENY);
}

function menuOpenArchetypeSetupWizard() {
  const ui = SpreadsheetApp.getUi();
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; padding:14px; font-size:12.5px; color:#111827;">
      <div style="background:#1b365d; color:#fff; padding:10px 14px; border-radius:5px; margin-bottom:12px;">
        <strong>🧭 Guided Portfolio Setup Wizard (v${CONFIG.VERSION})</strong>
        <div style="font-size:11px; opacity:0.9;">Pick a simple index mix, tell us which accounts &amp; health plan you have, and start investing in 3 minutes.</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
        <label><strong>1. Portfolio Style:</strong><br/>
          <select id="archId" style="width:100%; padding:5px;">
            <option value="BOGLEHEAD_3_FUND" selected>Simple 3-Fund Index (VTI / VXUS / BND — Recommended)</option>
            <option value="CORE_PLUS_SCV_5_ETF">5-ETF Core + Small-Cap Value Tilt</option>
            <option value="INSTITUTIONAL_FACTOR_8_ETF">8-ETF Institutional Factor (IPS v1.4.8)</option>
            <option value="RETIREMENT_DEFENSIVE_TIPS">55/45 Defensive Retirement + TIPS</option>
          </select>
        </label>
        <label><strong>Investment Timeline / Risk (% Stocks):</strong><br/>
          <select id="eqPct" style="width:100%; padding:5px;">
            <option value="85">20+ Years (Aggressive: 85% Stocks / 15% Bonds)</option>
            <option value="70" selected>10–20 Years (Growth: 70% Stocks / 30% Bonds)</option>
            <option value="60">5–10 Years (Balanced: 60% Stocks / 40% Bonds)</option>
            <option value="55">Near / In Retirement (55% Stocks / 45% Bonds)</option>
          </select>
        </label>
        <label><strong>Primary Brokerage:</strong><br/>
          <select id="custId" style="width:100%; padding:5px;">
            <option value="Fidelity">Fidelity (Fractional Shares Supported)</option>
            <option value="Schwab">Schwab (Whole Shares)</option>
            <option value="Vanguard">Vanguard (Fractional Vanguard ETFs)</option>
            <option value="IBKR">Interactive Brokers (IBKR)</option>
            <option value="ETrade">E*Trade</option>
          </select>
        </label>
        <label><strong>State &amp; Filing Status:</strong><br/>
          <div style="display:flex; gap:6px;">
            <input id="stCode" type="text" value="FL" maxlength="2" style="width:65px; padding:5px; text-transform:uppercase;" />
            <select id="filSt" style="flex:1; padding:5px;"><option value="single">Single</option><option value="mfj" selected>Married Filing Jointly</option><option value="hoh">Head of Household</option></select>
          </div>
        </label>
        <label><strong>2. Health Plan (HSA Contribution Rule):</strong><br/>
          <select id="hsaCov" style="width:100%; padding:5px;">
            <option value="UNKNOWN" selected>Not Sure / Select Plan (Safe $0 Default Until Verified)</option>
            <option value="QUALIFIED_FAMILY">HSA-Qualified High-Deductible Family Plan ($8,750/yr incl. employer)</option>
            <option value="QUALIFIED_SELF">HSA-Qualified High-Deductible Self-Only Plan ($4,400/yr incl. employer)</option>
            <option value="BRONZE_OR_CATASTROPHIC_MARKETPLACE">2026 ACA Bronze / Catastrophic Marketplace Plan (HSA-Eligible)</option>
            <option value="NOT_QUALIFIED">Traditional PPO / HMO (Non-HDHP) / Medicare / General FSA ($0 new HSA)</option>
          </select>
        </label>
        <label><strong>Existing Traditional / Rollover IRA Rule:</strong><br/>
          <select id="tradMode" style="width:100%; padding:5px;">
            <option value="ACTIVE">Active (Accepts New Contributions)</option>
            <option value="REBALANCE_ONLY">Existing Balance Only (401(k)/Income Limited — Rebalance Only)</option>
          </select>
        </label>
        <label><strong>Emergency Cash Reserve Goal ($):</strong><br/>
          <input id="emFloor" type="number" value="60000" min="0" style="width:100%; padding:5px; box-sizing:border-box;" />
        </label>
        <label><strong>3-Fund Bond ETF:</strong><br/>
          <select id="bondTkr" style="width:100%; padding:5px;">
            <option value="">Default (BND / SCHR)</option>
            <option value="BND">BND (Vanguard Total Bond)</option>
            <option value="AGG">AGG (iShares Core US Agg)</option>
            <option value="SCHR">SCHR (US Interm Treasury)</option>
          </select>
        </label>
      </div>
      <div style="margin-bottom:8px; font-size:12px;">
        <strong>Accounts to Include:</strong>
        <label style="margin-left:6px;"><input type="checkbox" id="incTax" checked /> Brokerage</label>
        <label style="margin-left:8px;"><input type="checkbox" id="incRoth" checked /> Roth IRA</label>
        <label style="margin-left:8px;"><input type="checkbox" id="incTrad" checked /> Trad/Rollover IRA</label>
        <label style="margin-left:8px;"><input type="checkbox" id="inc401k" /> Employer 401(k)</label>
        <label style="margin-left:8px;"><input type="checkbox" id="incHsa" /> HSA</label>
      </div>
      <div style="margin-bottom:8px;">
        <strong>3. Optional Starting Balances (or leave blank &amp; paste CSV later):</strong>
        <textarea id="initHold" rows="3" placeholder="Example (one per line):&#10;Emergency, CASH, 25000&#10;Roth, VTI, 18000&#10;Taxable, VXUS, 12000, 10500" style="width:100%; box-sizing:border-box; font-size:11px; padding:4px; margin-top:3px;"></textarea>
      </div>
      <div style="margin-bottom:10px; font-size:11.5px; background:#fefce8; border:1px solid #fde047; padding:6px 8px; border-radius:4px;">
        <label><input type="checkbox" id="unlockP0" checked /> <strong>4. Brokerage Safety Check:</strong> I set <code>DRIP = OFF</code> (no auto-reinvest) and Cost Basis = <code>Specific Shares / Tax-Sensitive</code> at my brokerage so Portfolio OS won't accidentally trigger wash sales.</label><br/>
        <label><input type="checkbox" id="simpleTabs" checked /> Start in <strong>Simple 3-Tab View</strong> (hides technical calculation sheets; reversible anytime)</label>
      </div>
      <div style="display:flex; gap:8px; margin-bottom:10px;">
        <button onclick="prevWiz()" style="padding:6px 12px; background:#334e68; color:#fff; border:none; border-radius:4px; cursor:pointer;">1. Preview Plan</button>
        <button onclick="applyWiz()" style="padding:6px 12px; background:#15803d; color:#fff; border:none; border-radius:4px; cursor:pointer;">2. Apply Setup</button>
      </div>
      <pre id="wizOut" style="white-space:pre-wrap; background:#f8fafc; border:1px solid #d1d5db; padding:8px; border-radius:4px; max-height:170px; overflow:auto; font-size:11px;">Click "1. Preview Plan" to check target weights, tax rates, and starting accounts.</pre>
    </div>
    <script>
      function _wizPayload() {
        return {
          archetypeId: document.getElementById('archId').value,
          targetEquityPct: parseFloat(document.getElementById('eqPct').value) || 70,
          primaryCustodian: document.getElementById('custId').value,
          stateOfResidence: (document.getElementById('stCode').value || 'FL').toUpperCase(),
          filingStatus: document.getElementById('filSt').value,
          hsaCoverageType: document.getElementById('hsaCov').value,
          tradContribMode: document.getElementById('tradMode').value,
          emergencyReserveFloorUsd: parseFloat(document.getElementById('emFloor').value) || 60000,
          bondTickerOverride: document.getElementById('bondTkr').value,
          includeTaxable: document.getElementById('incTax').checked,
          includeRoth: document.getElementById('incRoth').checked,
          includeTrad: document.getElementById('incTrad').checked,
          includeWorkplace401k: document.getElementById('inc401k').checked,
          includeHsa: document.getElementById('incHsa').checked,
          initialHoldingsText: document.getElementById('initHold').value || '',
          unlockPhase0Confirmed: document.getElementById('unlockP0').checked,
          uiMode: document.getElementById('simpleTabs').checked ? 'SIMPLE' : 'EXPERT'
        };
      }
      function prevWiz() {
        google.script.run.withSuccessHandler(function(txt){ document.getElementById('wizOut').innerText = txt; }).cockpitPreviewArchetypeWizard(_wizPayload());
      }
      function applyWiz() {
        google.script.run.withSuccessHandler(function(txt){ document.getElementById('wizOut').innerText = txt; }).cockpitApplyArchetypeWizard(_wizPayload());
      }
    </script>
  `;
  ui.showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(760).setHeight(620),
    'Guided Portfolio Setup Wizard'
  );
}

function cockpitPreviewArchetypeWizard(payload) {
  const plan = buildArchetypeConfigurationPlan(payload || {});
  const slots = (plan.policyJson && plan.policyJson.strategyMatrix || []).map(s =>
    `• ${s.slotId} (${s.primaryTicker}): ${(s.pctPortfolio * 100).toFixed(2)}% of Portfolio [${s.locationPriority}]`
  );
  return [plan.summary, '', 'Target Slots:', ...slots, '', 'Next Steps:', ...(plan.onboardingSteps || [])].join('\n');
}

function cockpitApplyArchetypeWizard(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const res = applyArchetypeSetupToWorkbook(ss, Object.assign({}, payload || {}, { dryRun: false }));
  if (!res.applied) return res.error || 'Setup not applied.';
  const lbl = typeof getMenuLabel === 'function' ? getMenuLabel('UPGRADE_LAYOUTS_SAFE', 'Upgrade layouts safely (keeps lots)') : 'Upgrade layouts safely (keeps lots)';
  return `APPLIED: ${res.summary}\nLoaded Quick Lots: ${res.loadedQuickLotsCount || 0}\nSHA-256: ${String(res.configSha256 || '').slice(0, 12)}\nTip: Click [⚡ Today] anytime to deploy cash.`;
}

function _loadMenuPlannerLiveInputs(ss) {
  if (!ss) return { accounts: CONFIG.DEFAULT_ACCOUNTS || [], holdings: [], txns: [] };
  const holdingsSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const holdings = holdingsSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
  const txnsSheet = ss.getSheetByName(CONFIG.TABS.TRANSACTION_LOG);
  const txns = txnsSheet && typeof _getLiveTxns === 'function' ? _getLiveTxns(txnsSheet) : [];
  let accounts = CONFIG.DEFAULT_ACCOUNTS || [];
  try {
    const acctSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
    if (acctSheet && acctSheet.getLastRow() >= 4) {
      const vals = acctSheet.getRange(4, 1, acctSheet.getLastRow() - 3, 15).getValues();
      const parsed = vals.filter(r => r[0]).map(r => ({
        accountId: String(r[0]).trim(),
        accountName: String(r[1] || '').trim(),
        custodian: String(r[2] || '').trim(),
        owner: String(r[4] || '').trim(),
        ownerAge: parseInt(r[5], 10) || 50,
        taxBucket: String(r[6] || '').trim()
      }));
      if (parsed.length > 0) accounts = parsed;
    }
  } catch (e) { }
  return { accounts, holdings, txns };
}

function menuOpenTaxBudgetedRebalanceSolver() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const snap = _loadMenuPlannerLiveInputs(ss);
  const rep = renderTaxBudgetedTaxableRebalanceHtml(Object.assign({ ss }, snap));
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(760).setHeight(620),
    'Tax-Budgeted Taxable Rebalance Solver (FEAT-22)'
  );
}

function menuOpenEstateBeneficiaryAudit() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const snap = _loadMenuPlannerLiveInputs(ss);
  const rep = renderEstateReadinessHtml(Object.assign({ ss }, snap));
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(760).setHeight(600),
    'Estate & Beneficiary Readiness Audit (FEAT-20)'
  );
}

function menuOpenHsaReceiptLedger() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const snap = _loadMenuPlannerLiveInputs(ss);
  let receipts = [];
  let hsaBalance = 0;
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(CONFIG.INGESTION.SCRIPT_PROPS.HSA_RECEIPTS_LEDGER_JSON);
    if (raw) receipts = JSON.parse(raw);
  } catch (e) { receipts = []; }
  for (const h of (snap.holdings || [])) {
    if (h && /HSA/i.test(`${h.accountId || ''} ${h.taxBucket || ''}`)) {
      hsaBalance += (parseFloat(h.marketValue) || 0);
    }
  }
  const rep = renderHsaReceiptReserveHtml({
    ss,
    receipts: Array.isArray(receipts) ? receipts : [],
    availableHsaBalanceUsd: hsaBalance > 0 ? hsaBalance : undefined
  });
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(740).setHeight(560),
    'HSA Receipt Reserve Ledger (FEAT-21)'
  );
}

function menuOpenSurvivorAndSsOptimizer() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const snap = _loadMenuPlannerLiveInputs(ss);
  let jointTaxable = 0;
  let jointBasis = 0;
  let combinedPreTax = 0;
  for (const h of (snap.holdings || [])) {
    if (!h) continue;
    const mv = parseFloat(h.marketValue) || 0;
    const cb = parseFloat(h.costBasis) || (mv * 0.65);
    const b = normalizeTaxBucket(h.taxBucket || '');
    if (b === 'Taxable') {
      jointTaxable += mv;
      jointBasis += cb;
    } else if (b === 'Tax-Deferred') {
      combinedPreTax += mv;
    }
  }
  const survivor = evaluateSurvivorTransitionPlan({
    ss,
    jointTaxableValueUsd: jointTaxable,
    jointTaxableBasisUsd: jointBasis,
    combinedPreTaxBalanceUsd: combinedPreTax
  });
  const ssOptimizer = evaluateSocialSecurityAndTorpedoOptimizer({ ss });
  const rep = renderSurvivorAndSocialSecurityHtml({ survivor, ssOptimizer });
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(780).setHeight(620),
    'Survivor Transition & Social Security Optimizer (FEAT-19 / FEAT-24)'
  );
}

function menuOpenConcentratedUnwindPlanner() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const snap = _loadMenuPlannerLiveInputs(ss);
  let totalPort = 0;
  const byTicker = {};
  for (const h of (snap.holdings || [])) {
    if (!h || !h.ticker || h.ticker === 'CASH') continue;
    const mv = parseFloat(h.marketValue) || 0;
    totalPort += mv;
    if (normalizeTaxBucket(h.taxBucket || '') === 'Taxable') {
      byTicker[h.ticker] = byTicker[h.ticker] || [];
      byTicker[h.ticker].push({
        lotId: h.lotId || `${h.accountId}_${h.ticker}`,
        marketValue: mv,
        costBasis: parseFloat(h.costBasis) || (mv * 0.4),
        daysHeld: parseFloat(h.holdingPeriodDays) || 600
      });
    }
  }
  const tickers = Object.keys(byTicker).sort((a, b) => {
    const sumA = byTicker[a].reduce((s, l) => s + l.marketValue, 0);
    const sumB = byTicker[b].reduce((s, l) => s + l.marketValue, 0);
    return sumB - sumA;
  });
  const topTicker = tickers[0] || 'CONC_STOCK';
  const rep = renderConcentratedUnwindHtml({
    ss,
    ticker: topTicker,
    position: { ticker: topTicker, lots: byTicker[topTicker] || [] },
    totalPortfolioUsd: totalPort > 0 ? totalPort : 500000
  });
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(rep.html).setWidth(760).setHeight(600),
    'Concentrated Position Multi-Year Unwind Planner (FEAT-23)'
  );
}

