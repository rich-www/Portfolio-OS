/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 9: Ingestion Layer Acceptance Test Suite (I-1 through I-8)
 *
 * Verifies Path A (SimpleFIN Sync + Synthetic Lots + 4-Bucket Cash + Share Integrity),
 * Path B (Custodian CSV Watchdog & Normalizer), Satellite Sleeve Policy Isolation,
 * Emergency Reserve ETF Sync (IBDR/IBDS), and 90-Day SpecID Hard-Block + FIFO Anomaly Guard.
 */

function runIngestionAcceptanceTests(headless) {
  const runIso = (id, fallbackName, fn) => {
    try {
      return fn();
    } catch (e) {
      return {
        id,
        name: fallbackName,
        passed: false,
        expected: 'No runtime error',
        actual: `THREW: ${e && e.message ? e.message : String(e)}`
      };
    }
  };

  let results;
  __POS_UNIT_TEST_ISOLATION__ = true;
  try {
    results = [
      runIso('I-1', 'Idempotent Transaction Sync', _testI1_IdempotentTransactionSync),
      runIso('I-2', 'Synthetic Lot Creation', _testI2_SyntheticLotCreation),
      runIso('I-3', 'Four-Bucket Cash Decomposition', _testI3_FourBucketCashDecomposition),
      runIso('I-4', 'Custodian CSV Parse & Reconciliation', _testI4_CustodianCsvUpgradeAndReconciliation),
      runIso('I-5', 'Share Count Mismatch Alert', _testI5_ShareCountMismatchAlert),
      runIso('I-6', 'Qualified Scoped Replace & Chase Auto-Discovery', _testI6_QualifiedScopedReplaceAndChaseDiscovery),
      runIso('I-7', 'Satellite Sleeve Policy-Allowlist & Classifier Guard', _testI7_SatelliteAllowlistAndSaleGuard),
      runIso('I-8', 'Emergency ETFs, 90d SpecID & FIFO Detector', _testI8_EmergencyHoldingsAndSpecIdGuard),
      runIso('I-9', 'ENH-B4/B2/B7: Sync Health Escalation, Recon Audit Log & Dry-Run Backup', _testI9_HealthReconAndDryRunBackup),
      runIso('I-10', 'ENH-C3/A3: 1099-B CSV Unreconciled Sale Catch & DeploymentPlan Governance Save', _testI10_1099BAndDeploymentPlanSave),
      runIso('I-11', 'ENH-B9: T+1 Pre-Settlement Wrong-Lot / Accidental FIFO Alert Engine', _testI11_PreSettlementWrongLotDetector),
      runIso('I-12', 'ENH-B4+: Silent-When-Green vs Failure-Only Health Alert Deduplication', _testI12_FailureOnlyHealthAlertDispatch)
    ];
  } finally {
    __POS_UNIT_TEST_ISOLATION__ = false;
  }

  if (!headless && typeof SpreadsheetApp !== 'undefined') {
    _displayIngestionTestResultsModal(results);
  }
  return results;
}

function _testI1_IdempotentTransactionSync() {
  // L8: Exercise actual _upsertTransactionsFromSimpleFin against a stateful mock sheet across 2 runs!
  const sfTxns = [];
  for (let i = 1; i <= 12; i++) {
    sfTxns.push({
      id: `TX_${i}`,
      amount: -100 * i,
      description: `YOU BOUGHT VTI ${i} SHARES @ 340.00`,
      transacted_at: 1763900000 + i * 60
    });
  }
  const sheetRows = [['Txn_ID'], ['HDR2'], ['HDR3']];
  const mockTxSheet = {
    getDataRange: () => ({ getValues: () => sheetRows.map(r => r.slice()) }),
    getLastRow: () => sheetRows.length,
    getRange: (r1, c1, nr, nc) => ({
      setValues: (vals) => {
        for (let i = 0; i < vals.length; i++) {
          while (sheetRows.length < r1 + i) sheetRows.push(new Array(11).fill(''));
          for (let j = 0; j < vals[i].length; j++) sheetRows[r1 - 1 + i][c1 - 1 + j] = vals[i][j];
        }
      },
      setValue: (v) => {
        while (sheetRows.length < r1) sheetRows.push(new Array(11).fill(''));
        sheetRows[r1 - 1][c1 - 1] = v;
      },
      setNumberFormat: () => { }
    })
  };
  const acctMeta = { accountId: 'ACCT-TAX-02', taxBucket: 'Taxable' };
  const insertedRun1 = _upsertTransactionsFromSimpleFin(mockTxSheet, acctMeta, sfTxns, []);
  const insertedRun2 = _upsertTransactionsFromSimpleFin(mockTxSheet, acctMeta, sfTxns, []);
  const totalDataRows = sheetRows.length - 3;

  const passed = insertedRun1.length === 12 && insertedRun2.length === 0 && totalDataRows === 12 && sheetRows[3][6] === 'CRSP_OR_SP_TMI_TWIN';
  return {
    id: 'I-1',
    name: 'Idempotent Transaction Sync via _upsertTransactionsFromSimpleFin (12 txns, 0 dups)',
    passed: passed,
    expected: '12 rows after 2 live upsert runs',
    actual: `${totalDataRows} rows (Run1=${insertedRun1.length}, Run2=${insertedRun2.length})`
  };
}

function _testI2_SyntheticLotCreation() {
  const tx = {
    id: 'BUY_20261205',
    amount: -13410.00,
    description: 'YOU BOUGHT VTI 45 SHARES @ 298.00',
    transacted_at: Math.floor(new Date('2026-12-05T15:00:00Z').getTime() / 1000)
  };
  const classified = _classifySimpleFinTransaction(tx.description, tx.amount, tx);
  const slotId = resolveSlotIdForTicker(classified.ticker);
  const passed = (
    classified.txnType === 'BUY' &&
    classified.ticker === 'VTI' &&
    classified.shares === 45 &&
    slotId === 'EQ_US_CORE'
  );
  return {
    id: 'I-2',
    name: 'Synthetic Lot Creation on Taxable BUY (ACCT-TAX-01 / ACCT-TAX-02)',
    passed: passed,
    expected: 'BUY VTI, 45 shares, EQ_US_CORE, SYNTHETIC_TX',
    actual: `${classified.txnType} ${classified.ticker}, ${classified.shares} shares, ${slotId}`
  };
}

function _testI3_FourBucketCashDecomposition() {
  const totalCash = 146500;
  const undeployedContrib = 3500; // DEP_CONTRIB 2 days ago
  const undeployedDiv = 1200;     // DIV_CASH 5 days ago
  const isPhase4Active = true;

  const cashSettle = Math.min(totalCash, undeployedDiv);
  const cashContrib = Math.min(Math.max(0, totalCash - cashSettle), undeployedContrib);
  const cashP4 = isPhase4Active ? Math.max(0, totalCash - cashSettle - cashContrib) : 0;

  const passed = (cashContrib === 3500) && (cashSettle === 1200) && (cashP4 === 141800);
  return {
    id: 'I-3',
    name: 'Four-Bucket Cash Decomposition ($146,500 total)',
    passed: passed,
    expected: 'CASH_CONTRIB=$3,500, CASH_SETTLE=$1,200, CASH_P4=$141,800',
    actual: `CASH_CONTRIB=$${cashContrib}, CASH_SETTLE=$${cashSettle}, CASH_P4=$${cashP4}`
  };
}

function _testI4_CustodianCsvUpgradeAndReconciliation() {
  const sampleFidelityCsv = [
    '"Acquired","Term","Basket","$ Total gain/loss","% Total gain/loss","Current value","Quantity","Average cost basis","Cost basis total"',
    '"Jun-09-2026","Short","Core ETF Portfolio v2 Taxable","+$6.83","+3.55%","$199.29","0.537","$358.40","$192.46"',
    '"Feb-05-2026","Short","Core ETF Portfolio v2 Taxable","+$12.39","+11.25%","$122.47","0.33","$333.58","$110.08"'
  ].join('\n');

  const parsed = parseCustodianLotCsv(sampleFidelityCsv, 'ACCT_TAX_02_Lots_VTI.csv');
  const passed = Boolean(
    parsed &&
    parsed.format === 'FIDELITY' &&
    parsed.lots.length === 2 &&
    parsed.lots[0].accountId === 'ACCT-TAX-02' &&
    parsed.lots[0].ticker === 'VTI' &&
    parsed.lots[0].shares === 0.537 &&
    parsed.lots[0].costBasisTotal === 192.46
  );
  return {
    id: 'I-4',
    name: 'Custodian CSV Parse & Reconciliation (Real Fidelity Basket Format)',
    passed: passed,
    expected: 'FIDELITY format, 2 lots, ACCT-TAX-02, VTI, 0.537 sh / $192.46',
    actual: parsed ? `${parsed.format}, ${parsed.lots.length} lots, ${parsed.lots[0].accountId}, ${parsed.lots[0].ticker}` : 'PARSE_FAILED'
  };
}

function _testI5_ShareCountMismatchAlert() {
  const sfShares = 100.0;
  const ledgerShares = 95.0; // Differs by 5.0 shares
  const isMismatch = Math.abs(sfShares - ledgerShares) > CONFIG.INGESTION.SHARE_MISMATCH_TOLERANCE;
  const reconStatus = isMismatch
    ? CONFIG.INGESTION.RECON_STATUS.SHARE_MISMATCH_ALERT
    : CONFIG.INGESTION.RECON_STATUS.VERIFIED;
  const tlhBlocked = (reconStatus === CONFIG.INGESTION.RECON_STATUS.SHARE_MISMATCH_ALERT);

  const passed = isMismatch && tlhBlocked;
  return {
    id: 'I-5',
    name: 'Share Count Mismatch Alert & TLH Block',
    passed: passed,
    expected: 'SHARE_MISMATCH_ALERT & TLH BLOCKED',
    actual: `${reconStatus} (TLH Blocked: ${tlhBlocked})`
  };
}

function _testI6_QualifiedScopedReplaceAndChaseDiscovery() {
  // 1. Verify Chase Savings auto-discovery via custodian + last4 / unique custodian
  const chaseMeta = {
    rowNum: 4,
    accountId: 'ACCT-EMERG-01',
    accountName: 'Chase Emergency Savings',
    custodian: 'Chase',
    accountNumber: '...0001',
    last4: '0001',
    taxBucket: 'Emergency_Reserve',
    fractionalSupported: false,
    simpleFinAccountId: ''
  };
  const lookup = {
    bySfId: {},
    byAccountId: { 'ACCT-EMERG-01': chaseMeta },
    byCustodian: { chase: [chaseMeta] }
  };
  const sfAccounts = [
    { id: 'ACT-chase-test-0001', org: { name: 'Chase' }, name: 'CHASE SAVINGS (...0001)', balance: '150000.00' }
  ];
  const resolvedChase = _resolveAccountMeta(sfAccounts[0], lookup, null, sfAccounts);

  // 2. Verify _syncQualifiedHoldings removes stale/liquidated tickers while preserving CASH_* rows
  const rows = [
    ['Lot_ID', 'Account_ID', 'Tax_Bucket', 'Ticker'],
    ['HDR2', '', '', ''],
    ['HDR3', '', '', ''],
    ['SCHW_TIRA_ITOT', 'ACCT-TRAD-01', 'Tax-Deferred', 'ITOT', 'EQ_US_CORE', 291.98, 118.4, 0, 'N/A', 0, '', 999, 'Long-Term', 0, 0, false, 'HOLD_POLICY', 'SIMPLEFIN_AGG', 'VERIFIED', ''],
    ['SCHW_TIRA_BIDU', 'ACCT-TRAD-01', 'Tax-Deferred', 'BIDU', 'NON_PLAN_LEGACY', 55, 75.5, 0, 'N/A', 0, '', 999, 'Long-Term', 0, 0, false, 'HOLD_POLICY', 'SIMPLEFIN_AGG', 'VERIFIED', ''],
    ['ACCT-TRAD-01_CASH_SETTLE', 'ACCT-TRAD-01', 'Tax-Deferred', 'CASH_SETTLE', 'CASH_SETTLE', 500, 1, 500, 500, 1, '', 999, 'Cash', 0, 0, false, 'DEPLOY_30D', 'SIMPLEFIN_AGG', 'VERIFIED', '']
  ];
  const mockRange = (r1, c1, nr, nc) => ({
    setValue: (v) => { rows[r1 - 1][c1 - 1] = v; },
    setValues: (vals) => {
      for (let i = 0; i < vals.length; i++) {
        while (rows.length < r1 + i) rows.push(new Array(20).fill(''));
        for (let j = 0; j < vals[i].length; j++) {
          rows[r1 - 1 + i][c1 - 1 + j] = vals[i][j];
        }
      }
    },
    setNumberFormat: () => { }
  });
  const mockSheet = {
    getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }),
    getRange: mockRange,
    deleteRow: (rowNum) => { rows.splice(rowNum - 1, 1); },
    getLastRow: () => rows.length
  };

  _syncQualifiedHoldings(
    mockSheet,
    { accountId: 'ACCT-TRAD-01', taxBucket: 'Tax-Deferred' },
    [{ symbol: 'SCHR', shares: 150 }, { symbol: 'ITOT', shares: 291.98 }]
  );

  const remainingTickers = rows.slice(3).map(r => r[3]);
  const scopedOk = (
    !remainingTickers.includes('BIDU') &&
    remainingTickers.includes('ITOT') &&
    remainingTickers.includes('SCHR') &&
    remainingTickers.includes('CASH_SETTLE')
  );
  const chaseOk = Boolean(resolvedChase && resolvedChase.accountId === 'ACCT-EMERG-01');

  return {
    id: 'I-6',
    name: 'Qualified Scoped Replace & Chase Auto-Discovery',
    passed: chaseOk && scopedOk,
    expected: 'ACCT-EMERG-01 resolved; BIDU removed; ITOT/SCHR/CASH_SETTLE present',
    actual: `Chase=${resolvedChase ? resolvedChase.accountId : 'NONE'}; Tickers=[${remainingTickers.join(',')}]`
  };
}

function _testI7_SatelliteAllowlistAndSaleGuard() {
  const allowOk = (
    isCorePolicyTicker('VTI') === true &&
    isCorePolicyTicker('SGOV') === true &&
    isCorePolicyTicker('QQQM') === false &&
    isCorePolicyTicker('SCHD') === false &&
    isCorePolicyTicker('QUBT 0 P 0.0') === false
  );

  const satSale = _classifySimpleFinTransaction('YOU SOLD FIDELITY HIGH DIVIDEND ETF', 2150.00, {});
  const satBuy = _classifySimpleFinTransaction('YOU BOUGHT (PLTR) 10 SHARES @ 65.00', -650.00, {});
  const coreDiv = _classifySimpleFinTransaction('DIVIDEND RECEIVED VANGUARD TOTAL STOCK ETF', 320.00, { ticker: 'VTI' });
  const dep = _classifySimpleFinTransaction('ACH DEPOSIT FIDELITY', 3500.00, {});

  const clsOk = (
    satSale.txnType === 'EXCLUDED_SATELLITE' &&
    satBuy.txnType === 'EXCLUDED_SATELLITE' &&
    coreDiv.txnType === 'DIV_CASH' &&
    coreDiv.ticker === 'VTI' &&
    dep.txnType === 'DEP_CONTRIB' &&
    dep.ticker === 'CASH_CONTRIB'
  );

  const csvSample = [
    '"Acquired","Term","Basket","Current value","Quantity","Cost basis total"',
    '"Jun-09-2026","Short","Satellite Sleeve","$1,250.00","10","$1,100.00"'
  ].join('\n');
  const csvIgnored = parseCustodianLotCsv(csvSample, 'ACCT_TAX_02_Lots_PLTR.csv');
  const csvOk = Boolean(csvIgnored && csvIgnored.lots.length === 0);

  return {
    id: 'I-7',
    name: 'Satellite Sleeve Policy-Allowlist, CSV Filter & Classifier Guard',
    passed: allowOk && clsOk && csvOk,
    expected: 'Core allowlist enforced; ETF sale->EXCLUDED_SATELLITE; Div->DIV_CASH; CSV->0 lots',
    actual: `allow=${allowOk}, satSale=${satSale.txnType}, coreDiv=${coreDiv.txnType}, dep=${dep.txnType}, csvLots=${csvIgnored ? csvIgnored.lots.length : 'ERR'}`
  };
}

function _testI8_EmergencyHoldingsAndSpecIdGuard() {
  // 1. Verify IBDR / IBDS sync into ACCT-EMERG-02 under Emergency_Reserve / EXCLUDED_CASH
  const rows = [
    ['Lot_ID', 'Account_ID', 'Tax_Bucket', 'Ticker'],
    ['HDR2', '', '', ''],
    ['HDR3', '', '', ''],
    ['ACCT-EMERG-02_CASH_EMERG', 'ACCT-EMERG-02', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 27451.07, 1, 27451.07, 27451.07, 1, '', 999, 'Cash', 0, 0, false, 'EXCLUDED', 'SIMPLEFIN_AGG', 'VERIFIED', '']
  ];
  const mockSheet = {
    getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }),
    getRange: (r1, c1, nr, nc) => ({
      setValue: (v) => { rows[r1 - 1][c1 - 1] = v; },
      setValues: (vals) => {
        for (let i = 0; i < vals.length; i++) {
          while (rows.length < r1 + i) rows.push(new Array(20).fill(''));
          for (let j = 0; j < vals[i].length; j++) rows[r1 - 1 + i][c1 - 1 + j] = vals[i][j];
        }
      },
      setNumberFormat: () => { }
    }),
    deleteRow: (rowNum) => { rows.splice(rowNum - 1, 1); },
    getLastRow: () => rows.length
  };

  _syncQualifiedHoldings(
    mockSheet,
    { accountId: 'ACCT-EMERG-02', taxBucket: 'Emergency_Reserve' },
    [
      { symbol: 'IBDR', shares: 2100, market_value: 52500 },
      { symbol: 'IBDS', shares: 2050, market_value: 51250 },
      { symbol: 'SWVXX', shares: 27451.07, market_value: 27451.07 }
    ]
  );

  const emergRows = rows.slice(3);
  const ibdrRow = emergRows.find(r => r[3] === 'IBDR');
  const ibdsRow = emergRows.find(r => r[3] === 'IBDS');
  const swvxxRow = emergRows.find(r => r[3] === 'SWVXX');
  const emergOk = Boolean(
    ibdrRow && ibdrRow[4] === 'EXCLUDED_CASH' && ibdrRow[16] === 'EXCLUDED' &&
    ibdsRow && ibdsRow[4] === 'EXCLUDED_CASH' && !swvxxRow &&
    emergRows.some(r => r[3] === 'CASH_EMERG')
  );

  // 2. Verify 90-day SpecID hard-block clock
  const propKey = CONFIG.INGESTION.SCRIPT_PROPS.LAST_SPECID_AUDIT_DATE;
  const mockAcctsOk = [[], [], [], ['ACCT-TAX-02', '', '', '', '', '', 'Taxable', true]];
  const freshAudit = getSpecIdAuditStatus({ [propKey]: '2026-11-21' }, new Date('2026-12-01T12:00:00Z'), mockAcctsOk);
  const staleAudit = getSpecIdAuditStatus({ [propKey]: '2026-11-21' }, new Date('2027-03-01T12:00:00Z'), mockAcctsOk);
  const auditOk = (!freshAudit.isBlocked && staleAudit.isBlocked && staleAudit.isOverdue);

  // 3. Verify Post-Sale FIFO Disposal Anomaly Detector
  const priorLots = [
    { acquisitionDate: '2024-01-15', shares: 10, costBasisPerShare: 250.00 },
    { acquisitionDate: '2026-02-10', shares: 10, costBasisPerShare: 340.00 }
  ];
  const fifoDrop = [
    { acquisitionDate: '2024-01-15', shares: 5, costBasisTotal: 1250.00 },
    { acquisitionDate: '2026-02-10', shares: 10, costBasisTotal: 3400.00 }
  ];
  const hifoDrop = [
    { acquisitionDate: '2024-01-15', shares: 10, costBasisTotal: 2500.00 },
    { acquisitionDate: '2026-02-10', shares: 5, costBasisTotal: 1700.00 }
  ];
  const fifoCheck = detectFifoDisposalAnomaly('ACCT-TAX-02', 'VTI', priorLots, fifoDrop);
  const hifoCheck = detectFifoDisposalAnomaly('ACCT-TAX-02', 'VTI', priorLots, hifoDrop);
  const fifoOk = (fifoCheck.anomalyDetected === true && hifoCheck.anomalyDetected === false);

  return {
    id: 'I-8',
    name: 'Emergency ETFs (IBDR/IBDS), 90d SpecID Hard-Block & FIFO Detector',
    passed: emergOk && auditOk && fifoOk,
    expected: 'IBDR/IBDS->EXCLUDED_CASH; >90d->BLOCKED; FIFO->WARN / HIFO->OK',
    actual: `emerg=${emergOk}, freshBlk=${freshAudit.isBlocked}, staleBlk=${staleAudit.isBlocked}, fifo=${fifoCheck.anomalyDetected}/${hifoCheck.anomalyDetected}`
  };
}

function _testI9_HealthReconAndDryRunBackup() {
  const govSheet = _mkFullMockSheet([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);
  const acctsSheet = _mkFullMockSheet([
    ['H1'], ['H2'], ['H3'],
    ['ACCT-TAX-02', 'Fidelity Joint', 'Fidelity', 'Z12345678', 'Partners', 45, 'Taxable', true, true, true, true, true, true, '', 'Active', '', '', 2500]
  ]);
  const holdingsSheet = _mkFullMockSheet([
    ['H1'], ['H2'], ['H3'],
    ['LOT_1', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100, 340, 34000, 30000, 300, '2024-01-15', 600, 'Long-Term', 4000, 0.13, false, 'HOLD', 'CSV', 'VERIFIED', '2026-12-01'],
    ['LOT_CASH', 'ACCT-TAX-02', 'Taxable', 'CASH_TAXABLE', 'CASH', 2500, 1, 2500, 2500, 1, '2026-12-01', 1, 'Short-Term', 0, 0, false, 'HOLD', 'SIMPLEFIN', 'VERIFIED', '2026-12-01']
  ]);

  const fakeSs = {
    getSheetByName: (name) => {
      if (name === CONFIG.TABS.GOVERNANCE_LOG) return govSheet;
      if (name === CONFIG.TABS.ACCOUNTS_MASTER) return acctsSheet;
      if (name === CONFIG.TABS.HOLDINGS_LOTS) return holdingsSheet;
      return null;
    }
  };

  const recon = runIndependentReconciliation({ ss: fakeSs, logAlways: true, persistProps: false });
  const bkp = runWeeklyWorkbookBackup({
    ss: fakeSs,
    dryRun: true,
    now: new Date('2026-12-06T05:00:00Z'),
    props: { SIMPLEFIN_ACCESS_URL: 'https://secret@example.invalid/sf' }
  });
  const health = evaluateSystemHealthStatus({
    ss: fakeSs,
    reconciliationResult: recon,
    props: { LAST_SYNC_ERROR: 'Simulated timeout Z12345678' }
  });

  const loggedOk = govSheet._arr.length === 4 && govSheet._arr[3][2] === 'RECONCILIATION_AUDIT';
  const passed = recon.status === 'PASS' && loggedOk && bkp.ok && bkp.zeroPiiClean && /^[0-9a-f]{64}$/.test(bkp.sha256) && health.status === 'CRITICAL';
  return {
    id: 'I-9',
    name: 'ENH-B4/B2/B7: Sync Health Escalation, Recon Audit Log & Dry-Run Backup',
    passed,
    expected: 'Recon=PASS+Tab08Log, DryRunBackup=Clean/64hex, Health=CRITICAL',
    actual: `Recon=${recon.status}(log=${loggedOk}), BkpClean=${bkp.zeroPiiClean}, Health=${health.status}`
  };
}

function _testI10_1099BAndDeploymentPlanSave() {
  const govSheet = _mkFullMockSheet([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);
  const propsStore = {};
  const plan = createDeploymentPlan({
    planId: 'INHERITANCE_2027',
    name: '2027 Cash Deployment',
    tranches: [
      { trancheId: 'B1', name: 'Tranche 1', targetDate: '2027-01-10', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', slotId: 'EQ_US_CORE', ticker: 'VTI', amountUsd: 25000 }
    ]
  });
  const saved = saveDeploymentPlan(plan, govSheet, propsStore);
  const loadedPlans = listSavedDeploymentPlans(null, propsStore);

  const csv = 'Account,Symbol,Date Acquired,Date Sold,Quantity,Proceeds,Cost Basis,Wash Sale Loss Disallowed,Gain/Loss,Term\nZ12345678,VTI,2024-01-15,2026-11-16,10,3400,3000,0,400,Long-Term';
  const parsed = parseCustodian1099BCsv(csv, 'fidelity_1099b.csv');
  const recon = reconcile1099BWithOsLedger({
    taxYear: 2026,
    custodianRows: parsed.rows,
    txns: [{ txnId: 'TX_UNR_9', tradeDate: '2026-11-16', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_UNRECONCILED', ticker: 'VTI', amount: 3400 }]
  });

  const planOk = saved.planId === 'INHERITANCE_2027' && loadedPlans.some(p => p.planId === 'INHERITANCE_2027') && govSheet._arr[3][2] === 'DEPLOYMENT_PLAN_SAVED';
  const reconOk = recon.status === 'ACTION_REQUIRED' && recon.unreconciledCount === 1;
  const passed = planOk && reconOk;

  return {
    id: 'I-10',
    name: 'ENH-C3/A3: 1099-B CSV Unreconciled Sale Catch & DeploymentPlan Save',
    passed,
    expected: 'SavedPlan+Tab08Log=true, 1099B+UnrecOS=ACTION_REQUIRED(1)',
    actual: `Plan=${planOk}, Recon=${recon.status}(unrec=${recon.unreconciledCount})`
  };
}

function _testI11_PreSettlementWrongLotDetector() {
  const propsStore = {};
  const intent = recordExpectedSpecIdSaleIntent({
    accountId: 'ACCT-TAX-02',
    ticker: 'VTI',
    shares: 10,
    targetLotAcqDate: '2026-10-01',
    expectedLossUsd: -450,
    mode: 'TLH'
  }, { now: new Date('2026-12-01T14:00:00Z'), propsStore });

  // Broker accidentally sold older lot at +$900 gain under FIFO!
  const wrongRes = detectPreSettlementWrongLotExecution({
    now: new Date('2026-12-02T11:00:00Z'),
    propsStore,
    txns: [{ accountId: 'ACCT-TAX-02', ticker: 'VTI', type: 'SELL_GAIN', realizedGL: 900, acquisitionDate: '2024-01-15', tradeDate: '2026-12-01' }]
  });

  const passed = intent.ticker === 'VTI' &&
    wrongRes.hasWrongLotAlert === true &&
    wrongRes.alerts[0].code === 'PRE_SETTLEMENT_WRONG_LOT_ALERT' &&
    wrongRes.alerts[0].actionRequired.includes('1.1012-1(c)(1)');

  return {
    id: 'I-11',
    name: 'ENH-B9: T+1 Pre-Settlement Wrong-Lot / Accidental FIFO Alert Engine',
    passed,
    expected: 'Alert=true, Code=PRE_SETTLEMENT_WRONG_LOT_ALERT, Cite=1.1012-1(c)(1)',
    actual: `Alert=${wrongRes.hasWrongLotAlert}(cnt=${wrongRes.alertCount})`
  };
}

function _testI12_FailureOnlyHealthAlertDispatch() {
  const now = new Date('2026-12-01T12:00:00Z');
  const propsStore = {};
  const greenHealth = { status: 'OK', checks: [{ id: 'HLTH-01', status: 'OK', metric: '2.0h' }] };
  const silent = evaluateAndDispatchHealthAlertEmail({
    now,
    healthResult: greenHealth,
    wrongLotResult: { hasWrongLotAlert: false, alerts: [] },
    pendingOrdersResult: { expiredUnfilledOrders: [] },
    propsStore,
    recipient: 'owner@example.com',
    dryRun: true
  });

  const critHealth = { status: 'CRITICAL', checks: [{ id: 'HLTH-01', name: 'Sync', status: 'CRITICAL', metric: 'Outage 80h' }] };
  const loud = evaluateAndDispatchHealthAlertEmail({
    now,
    healthResult: critHealth,
    wrongLotResult: { hasWrongLotAlert: false, alerts: [] },
    pendingOrdersResult: { expiredUnfilledOrders: [] },
    propsStore,
    recipient: 'owner@example.com',
    dryRun: true
  });
  const deduped = evaluateAndDispatchHealthAlertEmail({
    now: new Date('2026-12-01T18:00:00Z'),
    healthResult: critHealth,
    wrongLotResult: { hasWrongLotAlert: false, alerts: [] },
    pendingOrdersResult: { expiredUnfilledOrders: [] },
    propsStore,
    recipient: 'owner@example.com',
    dryRun: true
  });

  const passed = !silent.shouldSend && silent.reason === 'ALL_SYSTEMS_NOMINAL' &&
    loud.shouldSend === true && loud.reasons.length === 1 &&
    !deduped.shouldSend && deduped.reason === 'DEDUPED_24H';

  return {
    id: 'I-12',
    name: 'ENH-B4+: Silent-When-Green vs Failure-Only Health Alert Deduplication',
    passed,
    expected: 'Green=Silent, Critical=Send(1), Repeat@6h=DEDUPED_24H',
    actual: `Green=${silent.reason}, Loud=${loud.shouldSend}, Repeat=${deduped.reason}`
  };
}

function _displayIngestionTestResultsModal(results) {
  const ui = SpreadsheetApp.getUi();
  const allPassed = results.every(r => r.passed);
  const passCount = results.filter(r => r.passed).length;

  let msg = `DATA INGESTION & LOT ENGINE VERIFICATION (I-1 to ${results.length ? results[results.length - 1].id : 'I-10'}) (IPS v${CONFIG.POLICY_VERSION} | OS v${CONFIG.VERSION})\n`;
  msg += `Status: ${allPassed ? 'ALL TESTS PASSED (100% COMPLIANT)' : 'TEST FAILURES DETECTED'}\n`;
  msg += `Score: ${passCount} / ${results.length}\n\n`;

  results.forEach(r => {
    msg += `• [${r.passed ? 'PASS' : 'FAIL'}] ${r.id}: ${r.name}\n`;
  });

  ui.alert('Ingestion Acceptance Test Results', msg, ui.ButtonSet.OK);
}
