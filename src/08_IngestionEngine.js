/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 8: Dual-Path Data Ingestion & Tax-Lot Persistence Engine
 *
 * Implements:
 * - Path A: Daily SimpleFIN Bridge Sync + Synthetic Tax-Lot Appender + 4-Bucket Cash Segregation
 * - Path B: Google Drive /02_Custodian_Lot_Drops/ CSV Watchdog & Normalizer (Schwab & Fidelity)
 * - Continuous Share-Count Integrity Check (SHARE_MISMATCH_ALERT)
 * - Monthly Governance Snapshot Logger
 */

/**
 * Path A Entry Point: Polls SimpleFIN Bridge /accounts (or accepts a mockPayload for testing)
 */
function runSimpleFinSync(mockPayload) {
  const hasMockPayload = Boolean(mockPayload && Array.isArray(mockPayload.accounts));
  let scriptLock = null;
  if (!hasMockPayload && typeof LockService !== 'undefined' && LockService.getScriptLock) {
    scriptLock = LockService.getScriptLock();
    if (!scriptLock.tryLock(25000)) {
      Logger.log('Skipped concurrent runSimpleFinSync: ScriptLock busy.');
      return { accountsSynced: 0, mismatchTickers: [], skippedLocked: true };
    }
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const accountsSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
    const holdingsSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
    const txnsSheet = ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
    const dashboardSheet = ss.getSheetByName(CONFIG.TABS.DASHBOARD);

    // Guard against Apps Script time-driven trigger event object (e.g. { triggerUid, hour: 6 })
    const payload = hasMockPayload ? mockPayload : _fetchSimpleFinAccountsPayload();
    if (!payload || !Array.isArray(payload.accounts)) {
      throw new Error('Invalid SimpleFIN payload: missing accounts array.');
    }

    const accountLookup = _buildAccountLookupMap(accountsSheet);
    const isPhase4Active = _getPolicyParamBoolean(ss, 'PHASE4_ACTIVE', true);
    const preSyncHoldings = (holdingsSheet && typeof _getLiveHoldings === 'function') ? _getLiveHoldings(holdingsSheet) : [];
    const matchedSfAccounts = [];
    let latestTaxableBuyDate = '';

    for (const sfAccount of payload.accounts) {
      const accountMeta = _resolveAccountMeta(sfAccount, accountLookup, accountsSheet, payload.accounts);
      if (!accountMeta) continue;

      matchedSfAccounts.push({ accountMeta, sfAccount });
      const normBucket = normalizeTaxBucket(accountMeta.taxBucket);

      // 1. Upsert transactions into 04_Transactions_61d (passing preSyncHoldings for H3/M9/H6 gain/loss & basis resolution)
      const insertedTxns = _upsertTransactionsFromSimpleFin(
        txnsSheet,
        accountMeta,
        sfAccount.transactions || [],
        preSyncHoldings
      );

      // 2. For Taxable accounts: create Synthetic Tax Lots ONLY for Core Policy BUY txns,
      //    and upsert Option 1 Excluded_Satellite aggregate rollup row for non-policy positions.
      if (normBucket === 'Taxable') {
        const holdingsMap = _indexSfHoldings(sfAccount.holdings || []);
        const ledgerShareTotals = _getLedgerShareTotalsByAccount(holdingsSheet, accountMeta.accountId);

        for (const txRecord of insertedTxns) {
          if (txRecord.txnType === 'BUY' && txRecord.ticker && isCorePolicyTicker(txRecord.ticker)) {
            if (isPhase4Active && txRecord.tradeDate && (!latestTaxableBuyDate || txRecord.tradeDate > latestTaxableBuyDate)) {
              latestTaxableBuyDate = txRecord.tradeDate;
            }
            const sfHolding = holdingsMap[txRecord.ticker];
            const prevShares = ledgerShareTotals[txRecord.ticker] || 0;
            const holdingDelta = sfHolding ? Math.max(0, sfHolding.shares - prevShares) : 0;
            appendSyntheticLotFromTx(holdingsSheet, accountMeta, txRecord, holdingDelta);
            ledgerShareTotals[txRecord.ticker] = prevShares + (txRecord.shares || holdingDelta);
          }
        }

        _syncTaxableSatelliteRollup(holdingsSheet, accountMeta, sfAccount.holdings || []);
      }

      // 3. For Qualified & Emergency_Reserve accounts, sync non-cash aggregate holdings from SimpleFIN
      if (normBucket === 'Tax-Deferred' || normBucket === 'Tax-Free' || normBucket === 'Emergency_Reserve') {
        _syncQualifiedHoldings(holdingsSheet, accountMeta, sfAccount.holdings || []);
      }

      // 4. Four-Bucket Cash Segregation
      _syncFourBucketCash(holdingsSheet, txnsSheet, accountMeta, sfAccount, isPhase4Active);
    }

    // 5. Continuous Share-Count Integrity Check on Taxable accounts
    const mismatchTickers = verifyTaxableShareTotals(holdingsSheet, matchedSfAccounts, dashboardSheet);

    // 5a. UX-ITER-04: Self-heal any historical Qualified/IRA/HSA sales misclassified as SELL_UNRECONCILED
    try {
      healNonTaxableUnreconciledSales(txnsSheet, Object.values(accountLookup.byAccountId || {}));
    } catch (e) { }

    // 5b. M9: Reconcile live § 1091(d) basis step-ups (Tab 03 Cols U:W) & Rev. Rul. 2008-5 forfeitures (Tab 08)
    if (typeof reconcileLiveWashSaleColumnsAndForfeitures === 'function' && holdingsSheet && txnsSheet) {
      const govSheet = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
      try { reconcileLiveWashSaleColumnsAndForfeitures(holdingsSheet, txnsSheet, govSheet); } catch (e) { }
    }

    // 5c. M11: Auto-stamp LAST_PHASE4_TRANCHE_DATE whenever Phase 4 Taxable BUY fills sync (or Wave 8 completes)
    let stampTrancheDate = latestTaxableBuyDate;
    if (typeof evaluateStagedWaveStatuses === 'function' && holdingsSheet) {
      try {
        const postHoldings = typeof _getLiveHoldings === 'function' ? _getLiveHoldings(holdingsSheet) : [];
        const accts = matchedSfAccounts.map(m => m.accountMeta);
        const wEval = evaluateStagedWaveStatuses(postHoldings, accts);
        const w8 = wEval && wEval.waves && wEval.waves[7];
        if (w8 && w8.completed && w8.tradeDate) {
          const existingP4Dt = _getPolicyParamString(ss, 'LAST_PHASE4_TRANCHE_DATE', '');
          if (!existingP4Dt) stampTrancheDate = w8.tradeDate;
        }
      } catch (e) { }
    }
    if (stampTrancheDate) {
      const curP4Dt = _getPolicyParamString(ss, 'LAST_PHASE4_TRANCHE_DATE', '');
      if (!curP4Dt || stampTrancheDate > curP4Dt) {
        _updatePolicyParamValue(ss, 'LAST_PHASE4_TRANCHE_DATE', stampTrancheDate);
      }
    }

    // 6. Record last sync timestamp, clear prior sync error, run lightweight reconciliation & auto-advance Tab 09 (live sync only)
    if (!hasMockPayload) {
      const props = PropertiesService.getScriptProperties();
      props.setProperty(
        CONFIG.INGESTION.SCRIPT_PROPS.LAST_SYNC_TIMESTAMP,
        new Date().toISOString()
      );
      props.deleteProperty(CONFIG.INGESTION.SCRIPT_PROPS.LAST_SYNC_ERROR);
      if (typeof runIndependentReconciliation === 'function') {
        try {
          runIndependentReconciliation({
            ss,
            simpleFinAccounts: matchedSfAccounts,
            logAlways: false,
            quietUi: true,
            persistProps: true
          });
        } catch (reconErr) { }
      }
      try {
        const selRng = ss ? ss.getRangeByName('STAGED_SELECTED_WAVE') : null;
        if (selRng) selRng.setValue('Next due (auto)');
      } catch (e) { }
      if (typeof refreshStagedWaveStatusColumn === 'function') {
        try { refreshStagedWaveStatusColumn(ss); } catch (e) { }
      }
      if (typeof runStagedWaveTicketGenerator === 'function') {
        try { runStagedWaveTicketGenerator(null); } catch (e) { }
      }
      if (typeof autoExportLatestHouseholdSnapshotToDrive === 'function') {
        try { autoExportLatestHouseholdSnapshotToDrive({ ss }); } catch (e) { }
      }
    }

    return {
      accountsSynced: matchedSfAccounts.length,
      mismatchTickers: mismatchTickers
    };
  } catch (syncErr) {
    if (!hasMockPayload && typeof PropertiesService !== 'undefined') {
      try {
        PropertiesService.getScriptProperties().setProperty(
          CONFIG.INGESTION.SCRIPT_PROPS.LAST_SYNC_ERROR,
          `${new Date().toISOString()}: ${syncErr && syncErr.message ? syncErr.message : String(syncErr)}`
        );
      } catch (propErr) { }
    }
    throw syncErr;
  } finally {
    if (scriptLock) {
      try { scriptLock.releaseLock(); } catch (e) { }
    }
  }
}

/**
 * Fetches /accounts?start-date=... from SimpleFIN Bridge using ScriptProperties
 */
function _fetchSimpleFinAccountsPayload(balancesOnly) {
  const props = PropertiesService.getScriptProperties();
  const accessUrl = props.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.SIMPLEFIN_ACCESS_URL);
  if (!accessUrl) {
    throw new Error('Missing ScriptProperty: SIMPLEFIN_ACCESS_URL. Set it in Project Settings -> Script Properties.');
  }

  const parsed = _parseBasicAuthUrl(accessUrl);
  let endpoint;
  if (balancesOnly) {
    endpoint = `${parsed.baseUrl.replace(/\/+$/, '')}/accounts?balances-only=1`;
  } else {
    const lookbackSeconds = CONFIG.INGESTION.SIMPLEFIN_LOOKBACK_DAYS * 86400;
    const startDateEpoch = Math.floor(Date.now() / 1000) - lookbackSeconds;
    endpoint = `${parsed.baseUrl.replace(/\/+$/, '')}/accounts?start-date=${startDateEpoch}`;
  }

  const options = {
    method: 'get',
    headers: {
      Authorization: 'Basic ' + Utilities.base64Encode(`${parsed.username}:${parsed.password}`)
    },
    muteHttpExceptions: true
  };

  const response = UrlFetchApp.fetch(endpoint, options);
  const code = response.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error(`SimpleFIN API error (HTTP ${code}): ${response.getContentText()}`);
  }

  return JSON.parse(response.getContentText());
}

function _parseBasicAuthUrl(rawUrl) {
  const match = rawUrl.match(/^(https?:\/\/)([^:@]+):([^@]+)@(.+)$/i);
  if (!match) {
    throw new Error('SIMPLEFIN_ACCESS_URL must include embedded Basic Auth credentials (https://user:pass@host/simplefin).');
  }
  return {
    username: decodeURIComponent(match[2]),
    password: decodeURIComponent(match[3]),
    baseUrl: `${match[1]}${match[4]}`
  };
}

/**
 * Builds lookup maps from 02_Accounts_Master (supports SimpleFIN_Account_ID in Col O, Account_ID in Col A, and custodian+last4 discovery)
 */
function _buildAccountLookupMap(accountsSheet) {
  const data = accountsSheet.getDataRange().getValues();
  const bySfId = {};
  const byAccountId = {};
  const byCustodian = {};

  for (let r = 3; r < data.length; r++) {
    const accountId = (data[r][0] || '').toString().trim();
    if (!accountId) continue;
    const accountNumber = (data[r][3] || '').toString().trim();
    const custodian = (data[r][2] || '').toString().trim();
    const meta = {
      rowNum: r + 1,
      accountId: accountId,
      accountName: (data[r][1] || '').toString().trim(),
      custodian: custodian,
      accountNumber: accountNumber,
      last4: _extractLast4Digits(accountNumber),
      taxBucket: normalizeTaxBucket(data[r][6]),
      fractionalSupported: Boolean(data[r][12]),
      simpleFinAccountId: (data[r][14] || '').toString().trim()
    };
    byAccountId[accountId] = meta;
    if (meta.simpleFinAccountId) {
      bySfId[meta.simpleFinAccountId] = meta;
    }
    const custKey = custodian.toLowerCase();
    if (custKey) {
      if (!byCustodian[custKey]) byCustodian[custKey] = [];
      byCustodian[custKey].push(meta);
    }
  }
  return { bySfId, byAccountId, byCustodian };
}

function _extractLast4Digits(str) {
  const digits = (str || '').toString().replace(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : '';
}

function _getSfOrgLabel(sfAccount) {
  if (!sfAccount) return '';
  if (sfAccount.org) {
    return (sfAccount.org.name || sfAccount.org.domain || sfAccount.org.id || '').toString().trim();
  }
  return '';
}

function _resolveAccountMeta(sfAccount, lookup, accountsSheet, allSfAccounts) {
  if (!sfAccount) return null;
  if (sfAccount.id && lookup.bySfId[sfAccount.id]) {
    return lookup.bySfId[sfAccount.id];
  }
  if (sfAccount.id && lookup.byAccountId[sfAccount.id]) {
    return lookup.byAccountId[sfAccount.id];
  }

  // Fallback auto-discovery for unmapped accounts (e.g., newly linked Emergency Savings ACCT-EMERG-01)
  const sfSearchText = `${_getSfOrgLabel(sfAccount)} ${sfAccount.name || ''} ${sfAccount.id || ''}`.toLowerCase();
  const candidates = [];

  for (const custKey of Object.keys(lookup.byCustodian || {})) {
    if (!sfSearchText.includes(custKey)) continue;
    const unmappedForCustodian = lookup.byCustodian[custKey].filter(m => !m.simpleFinAccountId);

    // Priority 1: Custodian + last-4 digits match
    const last4Matches = unmappedForCustodian.filter(m => m.last4 && sfSearchText.includes(m.last4));
    if (last4Matches.length === 1) {
      candidates.push({ meta: last4Matches[0], reason: 'AUTO_CUSTODIAN_LAST4' });
      continue;
    }

    // Priority 2: Single unmapped account for that custodian AND single unmapped SimpleFIN account for that custodian
    if (unmappedForCustodian.length === 1 && Array.isArray(allSfAccounts)) {
      const sfForCustodian = allSfAccounts.filter(a => {
        const txt = `${_getSfOrgLabel(a)} ${a.name || ''}`.toLowerCase();
        return txt.includes(custKey) && (!a.id || !lookup.bySfId[a.id]);
      });
      if (sfForCustodian.length === 1) {
        candidates.push({ meta: unmappedForCustodian[0], reason: 'AUTO_UNIQUE_CUSTODIAN' });
      }
    }
  }

  if (candidates.length === 1 && sfAccount.id) {
    const matched = candidates[0].meta;
    matched.simpleFinAccountId = sfAccount.id;
    matched._autoDiscoveredReason = candidates[0].reason;
    lookup.bySfId[sfAccount.id] = matched;
    if (accountsSheet && matched.rowNum >= 4) {
      accountsSheet.getRange(matched.rowNum, 15).setValue(sfAccount.id);
    }
    return matched;
  }

  return null;
}

/**
 * Administrative Helper: Lists all SimpleFIN Bridge accounts & their ACT-... IDs,
 * matching against 02_Accounts_Master and auto-backfilling unambiguous blank Col O cells.
 */
function listSimpleFinAccounts(mockPayload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
  const payload = mockPayload || _fetchSimpleFinAccountsPayload(true);
  if (!payload || !Array.isArray(payload.accounts)) {
    throw new Error('Invalid SimpleFIN payload: missing accounts array.');
  }

  const lookup = accountsSheet ? _buildAccountLookupMap(accountsSheet) : { bySfId: {}, byAccountId: {}, byCustodian: {} };
  let autoMappedCount = 0;

  const accounts = payload.accounts.map(sfAccount => {
    const wasExact = Boolean(sfAccount.id && (lookup.bySfId[sfAccount.id] || lookup.byAccountId[sfAccount.id]));
    const matched = _resolveAccountMeta(sfAccount, lookup, accountsSheet, payload.accounts);
    let matchType = 'UNMAPPED';
    if (matched) {
      if (wasExact) {
        matchType = 'EXACT_COL_O';
      } else {
        matchType = matched._autoDiscoveredReason || 'AUTO_DISCOVERED';
        autoMappedCount++;
      }
    }
    return {
      id: sfAccount.id || '',
      org: _getSfOrgLabel(sfAccount) || 'Unknown',
      name: sfAccount.name || '',
      balance: parseFloat(sfAccount.balance) || 0,
      matchedAccountId: matched ? matched.accountId : '',
      matchType: matchType
    };
  });

  return { accounts, autoMappedCount };
}

/**
 * Idempotent upsert of SimpleFIN transactions into 04_Transactions_61d.
 * Re-evaluates existing rows in the 45-day sync window if classification rules improve.
 */
function _upsertTransactionsFromSimpleFin(txnsSheet, accountMeta, sfTransactions, preSyncHoldings) {
  const existingData = txnsSheet.getDataRange().getValues();
  const existingRowById = {};
  for (let r = 3; r < existingData.length; r++) {
    const id = existingData[r][0] ? existingData[r][0].toString().trim() : '';
    if (id) {
      existingRowById[id] = {
        rowNum: r + 1,
        tradeDate: existingData[r][1] instanceof Date ? existingData[r][1].toISOString().slice(0, 10) : String(existingData[r][1] || '').slice(0, 10),
        txnType: existingData[r][4],
        ticker: existingData[r][5],
        idGrp: existingData[r][6],
        shares: existingData[r][11],
        realizedGL: existingData[r][12],
        acqDate: existingData[r][13]
      };
    }
  }

  const inserted = [];
  let nextRow = Math.max(4, txnsSheet.getLastRow() + 1);
  const parentSs = txnsSheet && typeof txnsSheet.getParent === 'function' ? txnsSheet.getParent() : null;

  let reconciledOverrides = {};
  if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties) {
    try {
      const rawOv = PropertiesService.getScriptProperties().getProperty('RECONCILED_SALES_BY_TXN_JSON');
      if (rawOv) reconciledOverrides = JSON.parse(rawOv) || {};
    } catch (e) { reconciledOverrides = {}; }
  }

  for (const tx of sfTransactions) {
    const txnId = `${accountMeta.accountId}_${tx.id}`;
    const amount = parseFloat(tx.amount) || 0;
    const desc = (tx.description || '').toString();
    let classified = _classifySimpleFinTransaction(desc, amount, tx, accountMeta, preSyncHoldings);
    if (reconciledOverrides[txnId]) {
      const ov = reconciledOverrides[txnId];
      classified = Object.assign({}, classified, {
        txnType: ov.txnType || classified.txnType,
        ticker: ov.ticker || classified.ticker,
        realizedGL: ov.realizedGL !== undefined ? ov.realizedGL : classified.realizedGL,
        shares: (parseFloat(ov.shares) > 0 ? parseFloat(ov.shares) : classified.shares),
        acquisitionDate: ov.acquisitionDate || classified.acquisitionDate,
        isLongTerm: ov.isLongTerm !== undefined ? ov.isLongTerm : classified.isLongTerm
      });
    }
    const resolvedTicker = classified.ticker || 'CASH';
    // L10: Write true IRC § 1091 substantially-identical equivalence class (never conflating distinct harvest partners!)
    const identityGroup = (!resolvedTicker || resolvedTicker.startsWith('CASH') || resolvedTicker === 'SATELLITE_OR_LIQ' || resolvedTicker === 'UNIDENTIFIED_BUY')
      ? resolvedTicker
      : getIndexEquivalenceClass(resolvedTicker);

    const existing = existingRowById[txnId];
    if (existing) {
      // Preserve manually/CSV-reconciled SELL_GAIN or SELL_LOSS if re-sync only sees SELL_UNRECONCILED
      const keepReconciledSale = (classified.txnType === 'SELL_UNRECONCILED' && (existing.txnType === 'SELL_GAIN' || existing.txnType === 'SELL_LOSS'));
      const finalType = keepReconciledSale ? existing.txnType : classified.txnType;
      const rNum = existing.rowNum;
      if (existing.txnType !== finalType || existing.ticker !== resolvedTicker || existing.idGrp !== identityGroup) {
        let deadlineFormula = '';
        if (finalType === 'DEP_CONTRIB') deadlineFormula = `=WORKDAY(B${rNum}, 5)`;
        else if (finalType === 'DIV_CASH') deadlineFormula = `=B${rNum}+30`;
        txnsSheet.getRange(rNum, 5, 1, 3).setValues([[finalType, resolvedTicker, identityGroup]]);
        txnsSheet.getRange(rNum, 11).setValue(deadlineFormula);
      }
      // M9 + H6: Backfill Cols L:N if empty & record newly discovered LTCG gains
      const updSh = (!existing.shares && classified.shares > 0) ? classified.shares : existing.shares;
      const updGL = ((existing.realizedGL === '' || existing.realizedGL === undefined) && classified.realizedGL !== null && classified.realizedGL !== undefined)
        ? classified.realizedGL : existing.realizedGL;
      const updAcq = (!existing.acqDate && classified.acquisitionDate) ? classified.acquisitionDate : existing.acqDate;
      if (updSh !== existing.shares || updGL !== existing.realizedGL || updAcq !== existing.acqDate) {
        txnsSheet.getRange(rNum, 12, 1, 3).setValues([[updSh || '', updGL !== undefined && updGL !== null ? updGL : '', updAcq || '']]);
      }
      if (normalizeTaxBucket(accountMeta.taxBucket) === 'Taxable' && finalType === 'SELL_GAIN' && classified.realizedGL > 0 && classified.isLongTerm !== false && typeof recordRealizedLtcgGain === 'function') {
        recordRealizedLtcgGain(classified.realizedGL, existing.tradeDate, txnId, parentSs);
      }
      continue;
    }
    existingRowById[txnId] = { rowNum: nextRow, txnType: classified.txnType, ticker: resolvedTicker, idGrp: identityGroup };

    const tradeEpoch = tx.transacted_at || tx.posted || Math.floor(Date.now() / 1000);
    const tradeDate = new Date(tradeEpoch * 1000);
    const tradeDateStr = (typeof Utilities !== 'undefined' && Utilities.formatDate && typeof Session !== 'undefined' && Session.getScriptTimeZone)
      ? Utilities.formatDate(tradeDate, Session.getScriptTimeZone(), 'yyyy-MM-dd')
      : tradeDate.toISOString().slice(0, 10);

    let deadlineFormula = '';
    if (classified.txnType === 'DEP_CONTRIB') {
      deadlineFormula = `=WORKDAY(B${nextRow}, 5)`;
    } else if (classified.txnType === 'DIV_CASH') {
      deadlineFormula = `=B${nextRow}+30`;
    }

    const rowValues = [
      txnId,
      tradeDateStr,
      accountMeta.accountId,
      accountMeta.taxBucket,
      classified.txnType,
      resolvedTicker,
      identityGroup,
      Math.abs(amount),
      `=TODAY()-B${nextRow}`,
      `=ABS(TODAY()-B${nextRow})<=30`,
      deadlineFormula,
      classified.shares > 0 ? classified.shares : '',
      (classified.realizedGL !== null && classified.realizedGL !== undefined) ? classified.realizedGL : '',
      classified.acquisitionDate || ''
    ];

    txnsSheet.getRange(nextRow, 1, 1, 14).setValues([rowValues]);
    txnsSheet.getRange(nextRow, 2).setNumberFormat('yyyy-mm-dd');
    txnsSheet.getRange(nextRow, 8).setNumberFormat('$#,##0.00');

    // H6: Persist realized Taxable LTCG into YTD ledger when reconciled from lot basis or gain/loss field
    if (normalizeTaxBucket(accountMeta.taxBucket) === 'Taxable' && classified.txnType === 'SELL_GAIN' && classified.realizedGL > 0 && classified.isLongTerm !== false && typeof recordRealizedLtcgGain === 'function') {
      recordRealizedLtcgGain(classified.realizedGL, tradeDateStr, txnId, parentSs);
    }

    inserted.push({
      txnId: txnId,
      tradeDate: tradeDateStr,
      accountId: accountMeta.accountId,
      taxBucket: accountMeta.taxBucket,
      txnType: classified.txnType,
      ticker: classified.ticker,
      shares: classified.shares,
      realizedGL: classified.realizedGL,
      acquisitionDate: classified.acquisitionDate,
      grossDollarAmount: Math.abs(amount)
    });
    nextRow++;
  }

  return inserted;
}

/**
 * Deterministic transaction classifier for SimpleFIN descriptions & amounts.
 * Protects DEP_CONTRIB (5-day clock) and DIV_CASH (30-day clock) from ETF/Satellite trade proceeds.
 */
function _classifySimpleFinTransaction(description, amount, rawTx, accountMeta, holdingsForBasis) {
  const upperDesc = (description || '').toUpperCase();
  const explicitTicker = rawTx && (rawTx.ticker || rawTx.symbol) ? String(rawTx.ticker || rawTx.symbol).trim().toUpperCase() : '';
  const extractedTicker = explicitTicker || _extractTickerFromDescription(upperDesc, rawTx);
  const isPolicy = isCorePolicyTicker(extractedTicker);
  const isEquivTracked = Boolean(extractedTicker && CONFIG.INDEX_EQUIVALENCE_CLASSES && CONFIG.INDEX_EQUIVALENCE_CLASSES[extractedTicker]);
  const explicitShares = rawTx && rawTx.shares !== undefined ? parseFloat(rawTx.shares) : NaN;
  const extractedShares = !isNaN(explicitShares) ? Math.abs(explicitShares) : _extractSharesFromDescription(upperDesc);

  const hasExplicitSellVerb = /\b(SOLD|SELL|SALE|REDEMPTION)\b/.test(upperDesc);
  const hasExplicitBuyVerb = /\b(BOUGHT|BUY|PURCHASE)\b/.test(upperDesc);
  const hasTradeMechanics = hasExplicitSellVerb ||
    hasExplicitBuyVerb ||
    /\b(SHARES|SHS)\b/.test(upperDesc) ||
    /@\s*\$?\d/.test(upperDesc) ||
    (!isNaN(explicitShares) && Math.abs(explicitShares) > 0);
  const hasDivKeyword = /\b(DIVIDEND|DIV|INTEREST|INT|CAP\s*GAIN|DISTRIBUTION)\b/.test(upperDesc);
  const looksLikeSecurityName = /\b(ETF|INDEX|TRUST|FUND|AVANTIS|ISHARES|VANGUARD|DIMENSIONAL|CAPITAL GROUP|FRANKLIN|SPDR|INVESCO|SCHWAB\s+STRATEGIC|SCHWAB\s+U\.?S\.?)\b/.test(upperDesc);
  const looksLikeDeposit = /\b(ACH|EFT|DEPOSIT|CONTRIB|TRANSFER|WIRE|DIRECT\s*DEP|PAYROLL|ROLLOVER|MONEYLINK|JOURNAL|CHECK)\b/.test(upperDesc);
  const isExplicitRollover = /\b(ROLLOVER|TRUSTEE|INTERNAL\s*TRANSFER|JOURNAL|TOA|ACCT\s*TRANSFER|CONSOLIDAT)\b/.test(upperDesc);
  const acctIdUpper = accountMeta && accountMeta.accountId ? String(accountMeta.accountId).toUpperCase() : '';
  const acctLabelUpper = `${acctIdUpper} ${String((accountMeta && accountMeta.accountName) || '').toUpperCase()}`;
  const normAcctBucket = (accountMeta && accountMeta.taxBucket)
    ? (() => { try { return normalizeTaxBucket(accountMeta.taxBucket); } catch (e) { return ''; } })()
    : '';
  const isIraOrHsaAccount = /\b(TIRA|RIRA|IRA|ROTH|TRAD|HSA)\b/.test(acctLabelUpper) ||
    ((normAcctBucket === 'Tax-Free' || normAcctBucket === 'Tax-Deferred') && !/401|SOLO|SEP/i.test(acctLabelUpper));
  const isStatutoryIraRollover = isIraOrHsaAccount && amount > 10000;

  const isMmfTicker = Boolean(extractedTicker && typeof _isCashEquivalentTicker === 'function' && !extractedTicker.startsWith('CASH') && _isCashEquivalentTicker(extractedTicker));
  const isMmfPhrase = /\b(MONEY\s+MKT|MONEY\s+MARKET|MONEY\s+FUND|CASH\s+ALTERNATIVES?\s+(?:PURCHASE|REDEMPTION|DIVIDEND|INTEREST)|SWEEP\s+INTO|SWEEP\s+FROM|REDEMPTION\s+FROM\s+CORE)\b/i.test(upperDesc);
  if (isMmfTicker || isMmfPhrase) {
    if (amount > 0 && hasDivKeyword && !hasExplicitSellVerb) {
      return { txnType: 'DIV_CASH', ticker: 'CASH_SETTLE', shares: 0 };
    }
    return { txnType: 'MMF_SWEEP', ticker: extractedTicker || 'CASH_SWEEP', shares: extractedShares };
  }

  if (upperDesc.includes('REINVEST') && amount < 0) {
    if (isPolicy) return { txnType: 'DRIP_BUY', ticker: extractedTicker, shares: extractedShares };
    if (isEquivTracked) return { txnType: 'SATELLITE_BUY', ticker: extractedTicker, shares: extractedShares };
    if (!extractedTicker) return { txnType: 'BUY_NEEDS_REVIEW', ticker: 'UNIDENTIFIED_BUY', shares: extractedShares };
    return { txnType: 'EXCLUDED_SATELLITE', ticker: extractedTicker, shares: 0 };
  }

  // 1. Explicit security sales (H3/M9/H6: resolve gain vs loss + exact realizedGL & acqDate from lot basis; never assume SELL_LOSS blindly!)
  if (amount > 0 && hasTradeMechanics) {
    if (isPolicy || isEquivTracked) {
      const saleDet = _resolveSaleGainOrLossDetails(upperDesc, amount, extractedTicker, extractedShares, rawTx, accountMeta, holdingsForBasis);
      return { txnType: saleDet.txnType, ticker: extractedTicker, shares: extractedShares, realizedGL: saleDet.realizedGL, acquisitionDate: saleDet.acquisitionDate, isLongTerm: saleDet.isLongTerm };
    }
    return { txnType: 'EXCLUDED_SATELLITE', ticker: extractedTicker || 'SATELLITE_OR_LIQ', shares: 0 };
  }

  // 2. Genuine cash dividends / interest
  if (amount > 0 && hasDivKeyword) {
    return { txnType: 'DIV_CASH', ticker: isPolicy ? extractedTicker : 'CASH_SETTLE', shares: 0 };
  }

  // 3. Fallback sale detection when custodian omits SOLD/SHARES but names a security/ticker without deposit terms
  if (amount > 0 && (extractedTicker || looksLikeSecurityName) && !looksLikeDeposit) {
    if (isPolicy || isEquivTracked) {
      const saleDet = _resolveSaleGainOrLossDetails(upperDesc, amount, extractedTicker, extractedShares, rawTx, accountMeta, holdingsForBasis);
      return { txnType: saleDet.txnType, ticker: extractedTicker, shares: extractedShares, realizedGL: saleDet.realizedGL, acquisitionDate: saleDet.acquisitionDate, isLongTerm: saleDet.isLongTerm };
    }
    return { txnType: 'EXCLUDED_SATELLITE', ticker: extractedTicker || 'SATELLITE_OR_LIQ', shares: 0 };
  }

  // 4. Security purchases (H4: keep equivalence-class buys on wash radar as SATELLITE_BUY & flag untickered buys as BUY_NEEDS_REVIEW!)
  if (amount < 0 && (extractedTicker || hasExplicitBuyVerb || hasTradeMechanics || looksLikeSecurityName)) {
    if (isPolicy) {
      return { txnType: 'BUY', ticker: extractedTicker, shares: extractedShares };
    }
    if (isEquivTracked) {
      return { txnType: 'SATELLITE_BUY', ticker: extractedTicker, shares: extractedShares };
    }
    if (!extractedTicker) {
      return { txnType: 'BUY_NEEDS_REVIEW', ticker: 'UNIDENTIFIED_BUY', shares: extractedShares };
    }
    return { txnType: 'EXCLUDED_SATELLITE', ticker: extractedTicker, shares: 0 };
  }

  // 5. Internal Rollover / Trustee-to-Trustee Consolidation vs. Genuine External Contribution (5-day clock)
  if (amount > 0 && !extractedTicker && (isExplicitRollover || isStatutoryIraRollover)) {
    return { txnType: 'ROLLOVER_XFER', ticker: 'CASH_P4', shares: 0 };
  }

  if (amount > 0 && !extractedTicker) {
    return { txnType: 'DEP_CONTRIB', ticker: 'CASH_CONTRIB', shares: 0 };
  }

  return { txnType: amount >= 0 ? 'DEP_CONTRIB' : 'OTHER', ticker: extractedTicker || 'CASH', shares: 0 };
}

function _resolveSaleGainOrLossType(upperDesc, grossProceeds, ticker, sharesSold, rawTx, accountMeta, holdingsForBasis) {
  return _resolveSaleGainOrLossDetails(upperDesc, grossProceeds, ticker, sharesSold, rawTx, accountMeta, holdingsForBasis).txnType;
}

function _resolveSaleGainOrLossDetails(upperDesc, grossProceeds, ticker, sharesSold, rawTx, accountMeta, holdingsForBasis) {
  if (accountMeta && !isTaxableSaleRow({ taxBucket: accountMeta.taxBucket, accountId: accountMeta.accountId }, [accountMeta])) {
    return { txnType: 'SELL_QUALIFIED', realizedGL: 0, acquisitionDate: '', isLongTerm: null };
  }
  if (/\bLOSS\b/.test(upperDesc) && !/\bGAIN\b/.test(upperDesc)) {
    return { txnType: 'SELL_LOSS', realizedGL: null, acquisitionDate: '', isLongTerm: null };
  }
  if (/\bGAIN\b/.test(upperDesc) && !/\bLOSS\b/.test(upperDesc)) {
    return { txnType: 'SELL_GAIN', realizedGL: null, acquisitionDate: '', isLongTerm: null };
  }
  if (rawTx && (rawTx.realizedGain !== undefined || rawTx.gainLoss !== undefined)) {
    const gl = parseFloat(rawTx.realizedGain !== undefined ? rawTx.realizedGain : rawTx.gainLoss);
    if (!isNaN(gl)) {
      const rawAcq = rawTx.acquisitionDate ? _normalizeCsvDate(rawTx.acquisitionDate) : '';
      const isLt = rawTx.holdingPeriod ? !/short/i.test(String(rawTx.holdingPeriod)) : null;
      return { txnType: gl < -0.005 ? 'SELL_LOSS' : 'SELL_GAIN', realizedGL: fromCents(toCents(gl)), acquisitionDate: rawAcq, isLongTerm: isLt };
    }
  }
  const acctId = accountMeta && accountMeta.accountId ? String(accountMeta.accountId) : '';
  if (Array.isArray(holdingsForBasis) && ticker) {
    const matchingLots = holdingsForBasis.filter(h =>
      (!acctId || h.accountId === acctId) &&
      String(h.ticker || '').toUpperCase() === ticker.toUpperCase() &&
      (h.shares || 0) > 0 &&
      (h.costBasis || 0) > 0
    );
    if (matchingLots.length > 0) {
      const totSh = matchingLots.reduce((s, l) => s + (l.shares || 0), 0);
      const totBasis = matchingLots.reduce((s, l) => s + (l.costBasis || 0), 0);
      const totMv = matchingLots.reduce((s, l) => s + (l.marketValue || 0), 0);
      const distinctAcqDates = Array.from(new Set(matchingLots.map(l => l.acquisitionDate ? String(l.acquisitionDate).slice(0, 10) : '').filter(Boolean)));
      const singleOrFullAcq = distinctAcqDates.length === 1
        ? distinctAcqDates[0]
        : (sharesSold > 0 && sharesSold >= totSh - 0.002 && distinctAcqDates.length > 0 ? distinctAcqDates.sort()[0] : '');
      const isLt = matchingLots.every(l => (l.daysHeld || 0) > 365) ? true : (matchingLots.every(l => (l.daysHeld || 0) <= 365) ? false : null);

      if (sharesSold > 0 && totSh > 0) {
        const avgBasis = totBasis / totSh;
        const estGL = fromCents(toCents(Math.abs(grossProceeds) - sharesSold * avgBasis));
        return {
          txnType: estGL < -0.005 ? 'SELL_LOSS' : 'SELL_GAIN',
          realizedGL: (matchingLots.length === 1 || sharesSold >= totSh - 0.002) ? estGL : null,
          acquisitionDate: singleOrFullAcq,
          isLongTerm: isLt
        };
      }
      if (totMv > 0 && totBasis > 0) {
        return {
          txnType: totMv < (totBasis - 0.01) ? 'SELL_LOSS' : 'SELL_GAIN',
          realizedGL: null,
          acquisitionDate: '',
          isLongTerm: isLt
        };
      }
    }
  }
  return { txnType: 'SELL_UNRECONCILED', realizedGL: null, acquisitionDate: '', isLongTerm: null };
}

function _extractTickerFromDescription(upperDesc, rawTx) {
  // N3: Strictly accept ONLY explicit symbol/ticker fields, known universe tickers, security-name aliases,
  // or parenthesized (TICKER) / SYMBOL: TICKER cues — never guess arbitrary capitalized words after BUY/SOLD!
  if (typeof extractCanonicalTicker === 'function') {
    const canon = extractCanonicalTicker(rawTx || upperDesc, upperDesc);
    if (canon) return canon;
  }
  return '';
}

function _extractSharesFromDescription(upperDesc) {
  const match = upperDesc.match(/(\d+(?:\.\d+)?)\s*(?:SHARES|SHS|@)/i);
  if (match) return parseFloat(match[1]);
  return 0;
}

function _buildLivePriceFormula(rowNum, numericFallback) {
  const fb = (numericFallback !== undefined && !isNaN(parseFloat(numericFallback))) ? parseFloat(numericFallback) : 0;
  return `=IF(LEFT(D${rowNum},4)="CASH",1,IFERROR(GOOGLEFINANCE(D${rowNum},"price"),IFERROR(INDEX(CFG_LIVE_PRICES,MATCH(D${rowNum},INDEX(CFG_LIVE_PRICES,0,1),0),4),${fb})))`;
}

/**
 * Appends a Synthetic Tax Lot to 03_Holdings_&_Lots for a newly settled Taxable BUY.
 * M10: Keyed on canonical tx_uid / txnId hash so same-day partial or fractional fills never collide!
 */
function appendSyntheticLotFromTx(holdingsSheet, accountMeta, txRecord, holdingSharesDelta) {
  const data = holdingsSheet.getDataRange().getValues();
  const dateCompact = String(txRecord.tradeDate || '').replace(/-/g, '');
  const uidSeed = txRecord.txnId || computeCanonicalTxUid({
    accountId: accountMeta.accountId,
    tradeDate: txRecord.tradeDate,
    canonicalAction: 'BUY',
    ticker: txRecord.ticker,
    qty: txRecord.shares || holdingSharesDelta || 0,
    netAmount: txRecord.grossDollarAmount || 0,
    rowOrdinalWithinDay: txRecord.rowOrdinalWithinDay || 1
  });
  const uidHash = computeAuditSha256({ synKey: uidSeed }).slice(0, 8).toUpperCase();
  const lotId = `${accountMeta.accountId}_${txRecord.ticker}_${dateCompact}_${uidHash}_SYN`;

  // Deduplicate strictly on canonical lotId (and skip if CUSTODIAN_CSV lots already cover this exact trade date + shares)
  for (let r = 3; r < data.length; r++) {
    const existingLotId = (data[r][0] || '').toString();
    if (existingLotId === lotId) {
      return false;
    }
  }

  const sharesBought = txRecord.shares > 0 ? txRecord.shares : (holdingSharesDelta > 0 ? holdingSharesDelta : 0);
  const nextRow = Math.max(4, holdingsSheet.getLastRow() + 1);
  const slotId = resolveSlotIdForTicker(txRecord.ticker);
  const nowIso = new Date().toISOString();
  const impliedPrice = (sharesBought > 0 && txRecord.grossDollarAmount > 0)
    ? parseFloat((txRecord.grossDollarAmount / sharesBought).toFixed(4))
    : (CONFIG.REFERENCE_PRICES[txRecord.ticker] || 0);

  const rowValues = [
    lotId,
    accountMeta.accountId,
    accountMeta.taxBucket,
    txRecord.ticker,
    slotId,
    sharesBought,
    _buildLivePriceFormula(nextRow, impliedPrice),
    `=F${nextRow}*G${nextRow}`,
    txRecord.grossDollarAmount,
    `=IF(F${nextRow}>0,I${nextRow}/F${nextRow},0)`,
    txRecord.tradeDate,
    `=IF(ISBLANK(K${nextRow}),999,TODAY()-K${nextRow})`,
    `=IFS(L${nextRow}>365,"Long-Term",L${nextRow}>=305,"ST_Within_60d",TRUE,"Short-Term")`,
    `=IF(C${nextRow}="Taxable",H${nextRow}-I${nextRow},0)`,
    `=IF(AND(C${nextRow}="Taxable",I${nextRow}>0),(H${nextRow}-I${nextRow})/I${nextRow},0)`,
    `=IF(AND(C${nextRow}="Taxable",O${nextRow}<=-0.05),TRUE,FALSE)`,
    'HOLD_POLICY',
    CONFIG.INGESTION.LOT_SOURCES.SYNTHETIC_TX,
    CONFIG.INGESTION.RECON_STATUS.UNVERIFIED_SYNTHETIC,
    nowIso
  ];

  holdingsSheet.getRange(nextRow, 1, 1, 20).setValues([rowValues]);
  _formatHoldingsRow(holdingsSheet, nextRow);
  return true;
}

/**
 * Scoped replace of non-cash security holdings for Qualified (Tax-Deferred, Tax-Free)
 * and Emergency_Reserve accounts (e.g. IBDR, IBDS Treasury ETFs in Emergency Brokerage).
 * Preserves CASH_* bucket rows while removing seeded/liquidated tickers and redundant MMFs.
 */
function _syncQualifiedHoldings(holdingsSheet, accountMeta, sfHoldings) {
  if (!Array.isArray(sfHoldings)) return;

  const normBucket = normalizeTaxBucket(accountMeta.taxBucket);
  const isEmergency = normBucket === 'Emergency_Reserve';
  const incomingMap = {};

  for (const h of sfHoldings) {
    const ticker = (h.symbol || h.ticker || '').toString().trim().toUpperCase();
    if (!ticker || _isCashEquivalentTicker(ticker)) continue;
    const shares = parseFloat(h.shares) || 0;
    if (shares <= 0) continue;
    const mv = parseFloat(h.market_value) || 0;
    if (!incomingMap[ticker]) incomingMap[ticker] = { shares: 0, marketValue: 0 };
    incomingMap[ticker].shares += shares;
    incomingMap[ticker].marketValue += mv;
  }

  const data = holdingsSheet.getDataRange().getValues();
  const nowIso = new Date().toISOString();
  const rowsToDelete = [];
  const updatedTickers = new Set();

  for (let r = 3; r < data.length; r++) {
    if (data[r][1] !== accountMeta.accountId) continue;
    const rowTicker = (data[r][3] || '').toString().trim().toUpperCase();
    // Preserve four-bucket CASH_* rows; remove stale MMF (*_AGG) or liquidated security rows
    if (rowTicker.startsWith('CASH_')) continue;
    if (!rowTicker || _isCashEquivalentTicker(rowTicker)) {
      rowsToDelete.push(r + 1);
      continue;
    }

    if (Object.prototype.hasOwnProperty.call(incomingMap, rowTicker) && !updatedTickers.has(rowTicker)) {
      const rowNum = r + 1;
      const item = incomingMap[rowTicker];
      const fallbackPrice = (item.shares > 0 && item.marketValue > 0)
        ? parseFloat((item.marketValue / item.shares).toFixed(4))
        : 0;
      const slotId = isEmergency ? 'EXCLUDED_CASH' : resolveSlotIdForTicker(rowTicker);
      holdingsSheet.getRange(rowNum, 5, 1, 3).setValues([[
        slotId,
        item.shares,
        _buildLivePriceFormula(rowNum, fallbackPrice)
      ]]);
      holdingsSheet.getRange(rowNum, 18, 1, 3).setValues([[
        CONFIG.INGESTION.LOT_SOURCES.SIMPLEFIN_AGG,
        CONFIG.INGESTION.RECON_STATUS.VERIFIED,
        nowIso
      ]]);
      updatedTickers.add(rowTicker);
    } else {
      // Remove stale seeded rows or liquidated legacy tickers (or duplicate aggregate rows)
      rowsToDelete.push(r + 1);
    }
  }

  for (let i = rowsToDelete.length - 1; i >= 0; i--) {
    holdingsSheet.deleteRow(rowsToDelete[i]);
  }

  for (const ticker of Object.keys(incomingMap)) {
    if (updatedTickers.has(ticker)) continue;
    const item = incomingMap[ticker];
    const shares = item.shares;
    const fallbackPrice = (shares > 0 && item.marketValue > 0)
      ? parseFloat((item.marketValue / shares).toFixed(4))
      : 0;
    const nextRow = Math.max(4, holdingsSheet.getLastRow() + 1);
    const lotId = `${accountMeta.accountId}_${ticker}_AGG`;
    const slotId = isEmergency ? 'EXCLUDED_CASH' : resolveSlotIdForTicker(ticker);
    const holdingClass = isEmergency ? 'Emergency_ETF' : 'Long-Term';
    const lotAction = isEmergency ? 'EXCLUDED' : 'HOLD_POLICY';
    const rowValues = [
      lotId, accountMeta.accountId, accountMeta.taxBucket, ticker, slotId,
      shares, _buildLivePriceFormula(nextRow, fallbackPrice),
      `=F${nextRow}*G${nextRow}`, 'N/A', 0, '', 999, holdingClass, 0, 0, false, lotAction,
      CONFIG.INGESTION.LOT_SOURCES.SIMPLEFIN_AGG, CONFIG.INGESTION.RECON_STATUS.VERIFIED, nowIso
    ];
    holdingsSheet.getRange(nextRow, 1, 1, 20).setValues([rowValues]);
    _formatHoldingsRow(holdingsSheet, nextRow);
  }
}

/**
 * B1: Chronological FIFO BUY-Netting for 30d DIV_CASH & 14d DEP_CONTRIB Cash Clocks.
 * Ensures settled Core ETF BUY fills clear CASH_SETTLE / CASH_CONTRIB clocks even while CASH_P4 rests in the account.
 */
function computeNetPendingCashClocks(accountTxns) {
  const txList = (accountTxns || [])
    .filter(t => t && (t.daysSinceTrade === undefined || (t.daysSinceTrade >= 0 && t.daysSinceTrade <= 30)))
    .map(t => {
      const dt = t.tradeDate instanceof Date ? t.tradeDate.toISOString().slice(0, 10) : String(t.tradeDate || '').slice(0, 10);
      return Object.assign({}, t, { _dtStr: dt });
    })
    .sort((a, b) => {
      if (a._dtStr && b._dtStr && a._dtStr !== b._dtStr) return a._dtStr.localeCompare(b._dtStr);
      return (b.daysSinceTrade || 0) - (a.daysSinceTrade || 0);
    });

  // Group chronologically by trade date so same-day buys net existing clocks first, then same-day clocks
  const byDate = {};
  const orderedDates = [];
  for (const t of txList) {
    const key = t._dtStr || `D_${t.daysSinceTrade || 0}`;
    if (!byDate[key]) {
      byDate[key] = [];
      orderedDates.push(key);
    }
    byDate[key].push(t);
  }

  let divPool = 0;
  let contribPool = 0;

  const applyBuyOutflow = (buyAmt) => {
    let rem = Math.abs(parseFloat(buyAmt) || 0);
    if (rem <= 0) return 0;
    const takeDiv = Math.min(divPool, rem);
    divPool = fromCents(toCents(divPool - takeDiv));
    rem = fromCents(toCents(rem - takeDiv));
    const takeContrib = Math.min(contribPool, rem);
    contribPool = fromCents(toCents(contribPool - takeContrib));
    rem = fromCents(toCents(rem - takeContrib));
    return rem;
  };

  for (const dtKey of orderedDates) {
    const dayTxns = byDate[dtKey];
    let dayBuyOutflow = dayTxns
      .filter(t => (t.type === 'BUY' || t.type === 'DRIP_BUY') && (!t.ticker || isCorePolicyTicker(t.ticker)))
      .reduce((s, t) => s + Math.abs(parseFloat(t.amount) || 0), 0);

    // 1. Apply today's BUYs against prior days' unsettled clocks first
    if (dayBuyOutflow > 0) {
      dayBuyOutflow = applyBuyOutflow(dayBuyOutflow);
    }
    // 2. Credit today's incoming DIV_CASH (<=30d) & DEP_CONTRIB (<=14d)
    for (const t of dayTxns) {
      const amt = Math.abs(parseFloat(t.amount) || 0);
      if (t.type === 'DIV_CASH' && (t.daysSinceTrade === undefined || t.daysSinceTrade <= 30)) {
        divPool = fromCents(toCents(divPool + amt));
      } else if (t.type === 'DEP_CONTRIB' && (t.daysSinceTrade === undefined || t.daysSinceTrade <= 14)) {
        contribPool = fromCents(toCents(contribPool + amt));
      }
    }
    // 3. Apply any leftover same-day BUY against same-day inflows
    if (dayBuyOutflow > 0) {
      applyBuyOutflow(dayBuyOutflow);
    }
  }

  return {
    undeployedDiv: Math.max(0, divPool),
    undeployedContrib: Math.max(0, contribPool)
  };
}

/**
 * Four-Bucket Cash Segregation (CASH_EMERG, CASH_SETTLE, CASH_CONTRIB, CASH_P4)
 */
function _syncFourBucketCash(holdingsSheet, txnsSheet, accountMeta, sfAccount, isPhase4Active) {
  const totalBalance = parseFloat(sfAccount.balance) || 0;
  const holdingsMv = (sfAccount.holdings || [])
    .filter(h => !_isCashEquivalentTicker(h.symbol || h.ticker))
    .reduce((sum, h) => sum + (parseFloat(h.market_value) || 0), 0);
  const totalCash = Math.max(0, totalBalance - holdingsMv);
  const normBucket = normalizeTaxBucket(accountMeta.taxBucket);

  if (normBucket === 'Emergency_Reserve') {
    _upsertCashBucketRow(holdingsSheet, accountMeta, 'CASH_EMERG', 'EXCLUDED_CASH', totalCash, 'EXCLUDED');
    return;
  }

  const txns = _getRecentTransactions(txnsSheet).filter(t => t.accountId === accountMeta.accountId);
  const netClocks = computeNetPendingCashClocks(txns);

  const settleCash = Math.min(totalCash, netClocks.undeployedDiv);
  const contribCash = Math.min(Math.max(0, totalCash - settleCash), netClocks.undeployedContrib);
  const remainingCash = Math.max(0, totalCash - settleCash - contribCash);

  _upsertCashBucketRow(holdingsSheet, accountMeta, 'CASH_SETTLE', 'CASH_SETTLE', settleCash, 'DEPLOY_30D');
  _upsertCashBucketRow(holdingsSheet, accountMeta, 'CASH_CONTRIB', 'CASH_CONTRIB', contribCash, 'DEPLOY_5D');

  if (isPhase4Active || remainingCash > 0) {
    _upsertCashBucketRow(holdingsSheet, accountMeta, 'CASH_P4', 'CASH_P4', remainingCash, 'PHASE4_TRANCHE');
  }
}

/**
 * Option 1 Satellite / Opportunistic Sleeve Rollup:
 * Automatically aggregates all non-policy Taxable holdings into one Excluded_Satellite row
 * so Satellite positions stay 100% outside Core assets, 51.1% capacity, and TLH lot checks.
 */
function _syncTaxableSatelliteRollup(holdingsSheet, accountMeta, sfHoldings) {
  if (!Array.isArray(sfHoldings)) return;

  const satelliteMv = sfHoldings
    .filter(h => {
      const ticker = (h.symbol || h.ticker || '').toString().trim().toUpperCase();
      return ticker && !_isCashEquivalentTicker(ticker) && !isCorePolicyTicker(ticker);
    })
    .reduce((sum, h) => sum + (parseFloat(h.market_value) || 0), 0);

  const data = holdingsSheet.getDataRange().getValues();
  const nowIso = new Date().toISOString();
  const lotId = `${accountMeta.accountId}_SATELLITE_AGG`;
  const matchingRows = [];

  for (let r = 3; r < data.length; r++) {
    if (data[r][1] === accountMeta.accountId && data[r][3] === 'SATELLITE_SLEEVE') {
      matchingRows.push(r + 1);
    }
  }

  if (matchingRows.length > 0) {
    if (satelliteMv <= 0) {
      for (let i = matchingRows.length - 1; i >= 0; i--) {
        holdingsSheet.deleteRow(matchingRows[i]);
      }
      return;
    }
    // Remove any accidental duplicate rollup rows before updating primary row
    for (let i = matchingRows.length - 1; i >= 1; i--) {
      holdingsSheet.deleteRow(matchingRows[i]);
    }
    const existingRow = matchingRows[0];
    holdingsSheet.getRange(existingRow, 3).setValue('Excluded_Satellite');
    holdingsSheet.getRange(existingRow, 5).setValue('EXCLUDED_SATELLITE');
    holdingsSheet.getRange(existingRow, 6, 1, 2).setValues([[1, satelliteMv]]);
    holdingsSheet.getRange(existingRow, 18, 1, 3).setValues([[
      CONFIG.INGESTION.LOT_SOURCES.SIMPLEFIN_AGG,
      CONFIG.INGESTION.RECON_STATUS.VERIFIED,
      nowIso
    ]]);
    return;
  }

  if (satelliteMv <= 0) return;

  const nextRow = Math.max(4, holdingsSheet.getLastRow() + 1);
  const rowValues = [
    lotId, accountMeta.accountId, 'Excluded_Satellite', 'SATELLITE_SLEEVE', 'EXCLUDED_SATELLITE',
    1, satelliteMv, `=F${nextRow}*G${nextRow}`, 'N/A', 0, '', 999, 'Excluded', 0, 0, false,
    'EXCLUDED', CONFIG.INGESTION.LOT_SOURCES.SIMPLEFIN_AGG, CONFIG.INGESTION.RECON_STATUS.VERIFIED, nowIso
  ];
  holdingsSheet.getRange(nextRow, 1, 1, 20).setValues([rowValues]);
  _formatHoldingsRow(holdingsSheet, nextRow);
}

function _upsertCashBucketRow(holdingsSheet, accountMeta, cashTicker, slotId, amount, phase3Action) {
  const data = holdingsSheet.getDataRange().getValues();
  const nowIso = new Date().toISOString();
  const lotId = `${accountMeta.accountId}_${cashTicker}`;

  for (let r = 3; r < data.length; r++) {
    if (data[r][1] === accountMeta.accountId && data[r][3] === cashTicker) {
      const rowNum = r + 1;
      holdingsSheet.getRange(rowNum, 6).setValue(amount);
      holdingsSheet.getRange(rowNum, 9).setValue(amount);
      holdingsSheet.getRange(rowNum, 18, 1, 3).setValues([[
        CONFIG.INGESTION.LOT_SOURCES.SIMPLEFIN_AGG,
        CONFIG.INGESTION.RECON_STATUS.VERIFIED,
        nowIso
      ]]);
      return;
    }
  }

  if (amount <= 0) return;

  const nextRow = Math.max(4, holdingsSheet.getLastRow() + 1);
  const rowValues = [
    lotId, accountMeta.accountId, accountMeta.taxBucket, cashTicker, slotId,
    amount, 1.00, `=F${nextRow}*G${nextRow}`, amount, 1.00, '', 999, 'Cash', 0, 0, false,
    phase3Action, CONFIG.INGESTION.LOT_SOURCES.SIMPLEFIN_AGG, CONFIG.INGESTION.RECON_STATUS.VERIFIED, nowIso
  ];
  holdingsSheet.getRange(nextRow, 1, 1, 20).setValues([rowValues]);
  _formatHoldingsRow(holdingsSheet, nextRow);
}

/**
 * Continuous Share-Count Integrity Check across all Taxable holdings
 */
function verifyTaxableShareTotals(holdingsSheet, matchedSfAccounts, dashboardSheet) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const hSheet = holdingsSheet || ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
  const dSheet = dashboardSheet || ss.getSheetByName(CONFIG.TABS.DASHBOARD);

  const data = hSheet.getDataRange().getValues();
  const mismatchTickers = new Set();

  if (Array.isArray(matchedSfAccounts)) {
    for (const entry of matchedSfAccounts) {
      const accountMeta = entry.accountMeta;
      if (normalizeTaxBucket(accountMeta.taxBucket) !== 'Taxable') continue;

      for (const sfH of (entry.sfAccount.holdings || [])) {
        const ticker = (sfH.symbol || sfH.ticker || '').toString().trim().toUpperCase();
        if (!ticker || _isCashEquivalentTicker(ticker) || !isCorePolicyTicker(ticker)) continue;

        const sfShares = parseFloat(sfH.shares) || 0;
        let ledgerShares = 0;
        const matchingRows = [];

        for (let r = 3; r < data.length; r++) {
          if (data[r][1] === accountMeta.accountId && data[r][3] === ticker) {
            ledgerShares += parseFloat(data[r][5]) || 0;
            matchingRows.push(r + 1);
          }
        }

        const isMismatch = Math.abs(sfShares - ledgerShares) > CONFIG.INGESTION.SHARE_MISMATCH_TOLERANCE;
        const nowIso = new Date().toISOString();

        for (const rowNum of matchingRows) {
          if (isMismatch) {
            hSheet.getRange(rowNum, 19, 1, 2).setValues([[
              CONFIG.INGESTION.RECON_STATUS.SHARE_MISMATCH_ALERT,
              nowIso
            ]]);
          } else if (data[rowNum - 1][18] === CONFIG.INGESTION.RECON_STATUS.SHARE_MISMATCH_ALERT) {
            const restoredStatus = data[rowNum - 1][17] === CONFIG.INGESTION.LOT_SOURCES.SYNTHETIC_TX
              ? CONFIG.INGESTION.RECON_STATUS.UNVERIFIED_SYNTHETIC
              : CONFIG.INGESTION.RECON_STATUS.VERIFIED;
            hSheet.getRange(rowNum, 19, 1, 2).setValues([[restoredStatus, nowIso]]);
          }
        }

        if (isMismatch) {
          mismatchTickers.add(ticker);
        }
      }
    }
  } else {
    // Standalone menu check: scan sheet for SHARE_MISMATCH_ALERT flags ONLY on Taxable Core Policy tickers,
    // and auto-clear any stale SHARE_MISMATCH_ALERT left on Excluded_Satellite / non-core rows.
    const nowIso = new Date().toISOString();
    for (let r = 3; r < data.length; r++) {
      if (data[r][18] === CONFIG.INGESTION.RECON_STATUS.SHARE_MISMATCH_ALERT && data[r][3]) {
        const ticker = data[r][3].toString().trim().toUpperCase();
        const assetClass = String(data[r][2] || '').trim();
        const isCoreTaxable = normalizeTaxBucket(assetClass) === 'Taxable' && isCorePolicyTicker(ticker);
        if (isCoreTaxable) {
          mismatchTickers.add(ticker);
        } else if (hSheet && hSheet.getRange) {
          const restored = (assetClass === 'Excluded_Satellite' || assetClass === 'Emergency_Reserve')
            ? 'EXCLUDED'
            : CONFIG.INGESTION.RECON_STATUS.VERIFIED;
          hSheet.getRange(r + 1, 19, 1, 2).setValues([[restored, nowIso]]);
        }
      }
    }
  }

  const mismatchList = Array.from(mismatchTickers);
  const specIdAudit = getSpecIdAuditStatus();
  if (dSheet) {
    const bannerRange = dSheet.getRange('I2:J4');
    if (mismatchList.length > 0) {
      bannerRange
        .setValue(`LOT SHARE MISMATCH ON [${mismatchList.join(', ')}]\nDROP FRESH CUSTODIAN LOT CSV\nBEFORE HARVESTING`)
        .setBackground(CONFIG.COLORS.ALERT_AMBER)
        .setFontColor('#7f6000');
    } else if (specIdAudit.isBlocked) {
      bannerRange
        .setValue(`TLH BLOCKED: ${specIdAudit.reason}\nCONFIRM FID/SCHW SPECID SETTINGS\nVIA ⚙️ Settings & help -> Confirm brokerage SpecID settings`)
        .setBackground(CONFIG.COLORS.ALERT_AMBER)
        .setFontColor('#7f6000');
    } else {
      const liveBannerFormula = (typeof getDashboardStatusBannerFormula === 'function')
        ? getDashboardStatusBannerFormula()
        : '="SYSTEM STATUS BANNER" & CHAR(10) & IF(COUNTIF(\'02_Accounts_Master\'!N4:N14,"GATE LOCKED")>0, "ACTION: PHASE 0 GATE LOCKED", IF(F20<150000, "AMBER: EMERG RESERVE DEFICIT", "ALL SYSTEMS NOMINAL")) & CHAR(10) & "Allocation Freeze: " & IF(INDEX(\'01_Policy_Config\'!$B:$B, MATCH("ALLOCATION_FREEZE_ACTIVE", \'01_Policy_Config\'!$A:$A, 0)), "ACTIVE (Sec 14)", "OPEN")';
      bannerRange
        .setFormula(liveBannerFormula)
        .setBackground(CONFIG.COLORS.ALERT_GREEN)
        .setFontColor('#274e13');
    }
  }

  return mismatchList;
}

/**
 * Evaluates 90-day periodic custodian Specific ID / disposal method attestation & Tab 02 SpecID_Active flags.
 * Hard-blocks automated TLH execution if > 90 days overdue or if any Taxable SpecID_Active flag is FALSE.
 */
function getSpecIdAuditStatus(overrideProps, referenceDate, overrideAccountsData, opts) {
  const o = opts || {};
  const allowScriptProps = o.useScriptProps !== false &&
    !__POS_UNIT_TEST_ISOLATION__ &&
    typeof PropertiesService !== 'undefined' &&
    Boolean(PropertiesService.getScriptProperties);
  const cadenceDays = CONFIG.INGESTION.SPECID_AUDIT_CADENCE_DAYS || 90;
  const propKey = CONFIG.INGESTION.SCRIPT_PROPS.LAST_SPECID_AUDIT_DATE;
  let lastAuditDate = '';

  if (overrideProps) {
    lastAuditDate = (overrideProps[propKey] || '').toString().trim();
  } else if (allowScriptProps) {
    const props = PropertiesService.getScriptProperties();
    lastAuditDate = (props.getProperty(propKey) || '').toString().trim();
    if (!lastAuditDate) {
      lastAuditDate = CONFIG.INGESTION.INITIAL_SPECID_AUDIT_DATE || '2026-11-21';
      props.setProperty(propKey, lastAuditDate);
    }
  } else {
    lastAuditDate = CONFIG.INGESTION.INITIAL_SPECID_AUDIT_DATE || '2026-11-21';
  }

  const ref = referenceDate ? new Date(referenceDate) : new Date();
  const auditDt = lastAuditDate ? new Date(`${lastAuditDate}T00:00:00`) : new Date(0);
  const daysSinceAudit = isNaN(auditDt.getTime())
    ? 999
    : Math.max(0, Math.floor((ref.getTime() - auditDt.getTime()) / 86400000));

  const unverifiedAccounts = [];
  let acctData = overrideAccountsData;
  if (!acctData && !overrideProps && o.useScriptProps !== false && !__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const accountsSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;
    if (accountsSheet) acctData = accountsSheet.getDataRange().getValues();
  }
  if (Array.isArray(acctData)) {
    for (let r = 3; r < acctData.length; r++) {
      const acctId = (acctData[r][0] || '').toString().trim();
      if (!acctId) continue;
      if (normalizeTaxBucket(acctData[r][6]) === 'Taxable' && acctData[r][7] !== true) {
        unverifiedAccounts.push(acctId);
      }
    }
  }

  const isOverdue = daysSinceAudit > cadenceDays;
  const isBlocked = isOverdue || unverifiedAccounts.length > 0;
  let reason = '';
  if (unverifiedAccounts.length > 0) {
    reason = `SPECID GATE FALSE ON [${unverifiedAccounts.join(', ')}]`;
  } else if (isOverdue) {
    reason = `SPECID AUDIT OVERDUE (${daysSinceAudit}d > ${cadenceDays}d)`;
  }

  return {
    lastAuditDate: lastAuditDate || 'NEVER',
    daysSinceAudit: daysSinceAudit,
    cadenceDays: cadenceDays,
    unverifiedAccounts: unverifiedAccounts,
    isOverdue: isOverdue,
    isBlocked: isBlocked,
    reason: reason
  };
}

/**
 * Records user confirmation of custodian Specific ID / Tax-Sensitive disposal settings,
 * sets SpecID_Active = TRUE on Taxable accounts, resets the 90-day clock, and logs to Tab 08.
 */
function confirmSpecIdAudit(signedBy) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tz = Session.getScriptTimeZone();
  const now = new Date();
  const auditDate = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  const nextDue = new Date(now.getTime() + (CONFIG.INGESTION.SPECID_AUDIT_CADENCE_DAYS || 90) * 86400000);
  const nextDueDate = Utilities.formatDate(nextDue, tz, 'yyyy-MM-dd');

  PropertiesService.getScriptProperties().setProperty(
    CONFIG.INGESTION.SCRIPT_PROPS.LAST_SPECID_AUDIT_DATE,
    auditDate
  );

  const accountsSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
  const roles = typeof resolveHouseholdAccountRoles === 'function'
    ? resolveHouseholdAccountRoles(typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(accountsSheet) : null)
    : { taxDcaFrac: 'ACCT-TAX-02', taxPrimaryP4: 'ACCT-TAX-01' };

  if (accountsSheet && accountsSheet.getLastRow() >= 4) {
    const data = accountsSheet.getDataRange().getValues();
    for (let r = 3; r < data.length; r++) {
      if (data[r][0] && normalizeTaxBucket(data[r][6]) === 'Taxable' && data[r][7] !== true) {
        accountsSheet.getRange(r + 1, 8).setValue(true);
      }
    }
  }

  const logSheet = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
  const dashSheet = ss.getSheetByName(CONFIG.TABS.DASHBOARD);
  const portfolioValue = dashSheet ? (parseFloat(dashSheet.getRange('F18').getValue()) || 0) : 0;
  let logId = 'LOG_SPECID';

  if (logSheet) {
    const nextRow = _getNextDecisionLogRow(logSheet);
    const logIndex = Math.max(1, nextRow - 3);
    logId = `LOG_${String(logIndex).padStart(3, '0')}`;
    logSheet.getRange(nextRow, 1, 1, 7).setValues([[
      logId,
      auditDate,
      'SPECID_AUDIT',
      `Verified custodian Specific ID / Tax-Sensitive disposal on ${roles.taxDcaFrac} & ${roles.taxPrimaryP4} (next 90d audit due ${nextDueDate}).`,
      portfolioValue,
      0,
      signedBy || 'Partners A & B'
    ]]);
    logSheet.getRange(nextRow, 2).setNumberFormat('yyyy-mm-dd');
    logSheet.getRange(nextRow, 5, 1, 2).setNumberFormat('$#,##0.00');
  }

  verifyTaxableShareTotals();
  return { auditDate, nextDueDate, logId };
}

/**
 * Path B Entry Point: Watches Google Drive /02_Custodian_Lot_Drops/ for Schwab & Fidelity CSVs
 */
function processCustodianLotDrops() {
  let scriptLock = null;
  if (typeof LockService !== 'undefined' && LockService.getScriptLock) {
    scriptLock = LockService.getScriptLock();
    if (!scriptLock.tryLock(25000)) {
      Logger.log('Skipped concurrent processCustodianLotDrops: ScriptLock busy.');
      return { processedCount: 0, fifoAnomalies: [], skippedLocked: true };
    }
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const holdingsSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
    const accountsSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
    const props = PropertiesService.getScriptProperties();

    const dropFolderId = props.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.DRIVE_LOT_DROP_FOLDER_ID);
    const archiveFolderId = props.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.DRIVE_ARCHIVE_FOLDER_ID);
    if (!dropFolderId || !archiveFolderId) {
      throw new Error('Missing DRIVE_LOT_DROP_FOLDER_ID or DRIVE_ARCHIVE_FOLDER_ID in ScriptProperties.');
    }

    const dropFolder = DriveApp.getFolderById(dropFolderId);
    const archiveFolder = DriveApp.getFolderById(archiveFolderId);
    const accountLookup = _buildAccountLookupMap(accountsSheet);
    const files = dropFolder.getFiles();
    let processedCount = 0;
    const fifoAnomalies = [];

    while (files.hasNext()) {
      const file = files.next();
      const fileName = file.getName();
      if (
        !fileName.toLowerCase().endsWith('.csv') ||
        fileName.toUpperCase().includes('TEMPLATE') ||
        fileName.toUpperCase().includes('_IMPORTED_')
      ) {
        continue;
      }

      const csvText = file.getBlob().getDataAsString();
      const accountsList = Object.values(accountLookup.byAccountId || {});
      const parsed = parseCustodianLotCsv(csvText, fileName, { accounts: accountsList });
      if (!parsed || parsed.lots.length === 0) continue;

      // Group lots by (Account_ID, Ticker) and perform scoped replace
      const grouped = {};
      for (const lot of parsed.lots) {
        const key = `${lot.accountId}__${lot.ticker}`;
        if (!grouped[key]) grouped[key] = { accountId: lot.accountId, ticker: lot.ticker, lots: [] };
        grouped[key].lots.push(lot);
      }

      for (const key of Object.keys(grouped)) {
        const group = grouped[key];
        const accountMeta = accountLookup.byAccountId[group.accountId] || {
          accountId: group.accountId,
          taxBucket: 'Taxable'
        };
        const reconRes = reconcileCustodianCsvLots(holdingsSheet, accountMeta, group.ticker, group.lots);
        if (reconRes && reconRes.anomalyDetected) {
          fifoAnomalies.push(reconRes);
        }
      }

      // Archive file with _IMPORTED_YYYYMMDD_HHMM.csv suffix
      const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmm');
      const archivedName = fileName.replace(/\.csv$/i, `_IMPORTED_${stamp}.csv`);
      file.setName(archivedName);
      file.moveTo(archiveFolder);
      processedCount++;
    }

    if (fifoAnomalies.length > 0) {
      const logSheet = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
      if (logSheet) {
        const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
        const nextRow = _getNextDecisionLogRow(logSheet);
        const summary = fifoAnomalies.map(a => `${a.accountId}:${a.ticker} (oldest ${a.oldestDate} sold before ${a.untouchedNewerDate})`).join('; ');
        logSheet.getRange(nextRow, 1, 1, 7).setValues([[
          `LOG_FIFO_WARN`, todayStr, 'FIFO_ANOMALY_WARNING',
          `Possible FIFO disposal detected on dropped CSV: ${summary}. Verify custodian SpecID setting.`,
          0, 0, 'System Watchdog'
        ]]);
      }
    }

    if (processedCount > 0 && typeof autoExportLatestHouseholdSnapshotToDrive === 'function') {
      try { autoExportLatestHouseholdSnapshotToDrive({ ss, folderId: archiveFolderId, driveFolder: archiveFolder }); } catch (e) { }
    }

    return { processedCount, fifoAnomalies };
  } finally {
    if (scriptLock) {
      try { scriptLock.releaseLock(); } catch (e) { }
    }
  }
}

/**
 * Parses Schwab or Fidelity Lot Details CSV/TSV (supports native multi-line Fidelity/Schwab preambles,
 * browser table tab-pasting, disclaimers/timestamps, and standard template exports).
 */
function parseCustodianLotCsv(csvText, fileName, options) {
  const opts = options || {};
  const cleanedText = String(csvText || '').replace(/^\uFEFF/, '');
  const lines = cleanedText.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return null;

  let headerIdx = -1;
  let format = '';

  for (let i = 0; i < Math.min(lines.length, 12); i++) {
    const cols = _parseCsvOrTsvLine(lines[i]).map(c => c.replace(/^\uFEFF/, '').trim());
    const joined = cols.join('|').toLowerCase();

    if (joined.includes('acquired') && joined.includes('quantity') && (joined.includes('cost basis total') || joined.includes('average cost basis'))) {
      headerIdx = i;
      format = 'FIDELITY';
      break;
    }
    if (joined.includes('open date') && joined.includes('cost basis') && joined.includes('quantity')) {
      headerIdx = i;
      format = 'SCHWAB';
      break;
    }
    if (joined.includes('acquisition date') && joined.includes('total cost basis') && joined.includes('quantity')) {
      headerIdx = i;
      format = 'SCHWAB_TEMPLATE';
      break;
    }
    if (joined.includes('date acquired') && joined.includes('quantity') && joined.includes('cost basis')) {
      headerIdx = i;
      format = 'GENERIC';
      break;
    }
  }

  if (headerIdx < 0) return null;

  const preambleMeta = _extractLotCsvPreambleMeta(lines.slice(0, headerIdx));
  const headers = _parseCsvOrTsvLine(lines[headerIdx]).map(h => h.replace(/^\uFEFF/, '').trim().toLowerCase());
  const fileMeta = _extractAccountAndTickerFromFilename(fileName);
  const hasAccountPool = Array.isArray(opts.accounts) && opts.accounts.length > 0;
  const lots = [];

  for (let r = headerIdx + 1; r < lines.length; r++) {
    const row = _parseCsvOrTsvLine(lines[r]);
    if (row.length < 3) continue;

    const getCol = (names) => {
      for (const n of names) {
        const idx = headers.indexOf(n);
        if (idx >= 0 && row[idx] !== undefined) return row[idx].toString().trim();
      }
      return '';
    };

    const rawAccount = getCol(['account', 'account number']);
    const ticker = String(opts.tickerOverride || getCol(['symbol', 'ticker']) || preambleMeta.ticker || fileMeta.ticker || '').trim().toUpperCase();
    const rawDate = getCol(['acquired', 'date acquired', 'open date', 'acquisition date']);
    const acqDate = _normalizeCsvDate(rawDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(acqDate)) continue;

    const rawShares = getCol(['quantity', 'shares']);
    const shares = _parseNumeric(rawShares);
    if (isNaN(shares) || shares <= 0) continue;

    if (!ticker || !isCorePolicyTicker(ticker)) continue;

    const accountId = hasAccountPool
      ? _resolveLotCsvTargetAccount(opts.accounts, {
        accountIdOverride: opts.accountIdOverride,
        rowAccount: rawAccount,
        preambleAccountToken: preambleMeta.rawAccountToken,
        fileAccountId: fileMeta.accountId,
        format,
        ticker,
        holdings: opts.holdings
      })
      : _normalizeAccountId(opts.accountIdOverride || rawAccount || fileMeta.accountId);
    if (!accountId) continue;

    const rawBasis = getCol(['cost basis total', 'total cost basis', 'cost basis']);
    const avgBasis = getCol(['average cost basis', 'cost/share', 'cost basis per share']);
    const costBasisTotal = rawBasis
      ? _parseNumeric(rawBasis)
      : (avgBasis ? fromCents(toCents(shares * _parseNumeric(avgBasis))) : 0);

    lots.push({
      accountId: accountId,
      ticker: ticker,
      acquisitionDate: acqDate,
      shares: shares,
      costBasisTotal: costBasisTotal
    });
  }

  return { format, preambleMeta, lots };
}

/**
 * Forensic Post-Sale FIFO Disposal Anomaly Detector:
 * Flags if total shares decreased and the oldest lower-basis lot shrank while a newer higher-basis lot stayed untouched.
 */
function detectFifoDisposalAnomaly(accountId, ticker, priorLots, parsedLots) {
  const tol = CONFIG.INGESTION.SHARE_MISMATCH_TOLERANCE || 0.001;
  const validPrior = (priorLots || []).filter(l => l.acquisitionDate && l.shares > 0 && l.costBasisPerShare > 0);
  if (validPrior.length < 2 || !Array.isArray(parsedLots) || parsedLots.length === 0) {
    return { anomalyDetected: false };
  }

  const priorTotal = validPrior.reduce((s, l) => s + l.shares, 0);
  const newTotal = parsedLots.reduce((s, l) => s + (l.shares || 0), 0);
  if (priorTotal - newTotal <= tol) {
    return { anomalyDetected: false };
  }

  const sortedPrior = validPrior.slice().sort((a, b) => a.acquisitionDate.localeCompare(b.acquisitionDate));
  const oldest = sortedPrior[0];
  const newerHigherBasis = sortedPrior.find(l =>
    l.acquisitionDate > oldest.acquisitionDate && l.costBasisPerShare > oldest.costBasisPerShare + 0.01
  );
  if (!newerHigherBasis) {
    return { anomalyDetected: false };
  }

  const sumByDate = (arr, dt) => arr
    .filter(l => l.acquisitionDate === dt)
    .reduce((s, l) => s + (l.shares || 0), 0);

  const priorOldestShares = sumByDate(validPrior, oldest.acquisitionDate);
  const newOldestShares = sumByDate(parsedLots, oldest.acquisitionDate);
  const priorNewerShares = sumByDate(validPrior, newerHigherBasis.acquisitionDate);
  const newNewerShares = sumByDate(parsedLots, newerHigherBasis.acquisitionDate);

  const oldestConsumed = (priorOldestShares - newOldestShares) > tol;
  const newerUntouched = Math.abs(priorNewerShares - newNewerShares) <= tol;

  if (oldestConsumed && newerUntouched) {
    return {
      anomalyDetected: true,
      accountId: accountId,
      ticker: ticker,
      oldestDate: oldest.acquisitionDate,
      oldestBasis: oldest.costBasisPerShare,
      untouchedNewerDate: newerHigherBasis.acquisitionDate,
      untouchedNewerBasis: newerHigherBasis.costBasisPerShare
    };
  }
  return { anomalyDetected: false };
}

/**
 * Scoped replace of (Account_ID, Ticker) in 03_Holdings_&_Lots with official CUSTODIAN_CSV lots
 */
function reconcileCustodianCsvLots(holdingsSheet, accountMeta, ticker, parsedLots) {
  const data = holdingsSheet.getDataRange().getValues();
  const rowsToDelete = [];
  const priorCsvLots = [];

  for (let r = 3; r < data.length; r++) {
    if (data[r][1] === accountMeta.accountId && data[r][3] === ticker) {
      rowsToDelete.push(r + 1);
      if (data[r][17] === CONFIG.INGESTION.LOT_SOURCES.CUSTODIAN_CSV) {
        const sh = parseFloat(data[r][5]) || 0;
        const basisTotal = parseFloat(data[r][8]) || 0;
        const tz = (!__POS_UNIT_TEST_ISOLATION__ && typeof Session !== 'undefined' && Session.getScriptTimeZone)
          ? Session.getScriptTimeZone()
          : 'America/New_York';
        const acqDate = data[r][10] instanceof Date
          ? ((typeof Utilities !== 'undefined' && Utilities.formatDate) ? Utilities.formatDate(data[r][10], tz, 'yyyy-MM-dd') : data[r][10].toISOString().slice(0, 10))
          : (data[r][10] || '').toString().trim();
        priorCsvLots.push({
          acquisitionDate: acqDate,
          shares: sh,
          costBasisPerShare: sh > 0 ? (basisTotal / sh) : 0
        });
      }
    }
  }

  const anomalyCheck = detectFifoDisposalAnomaly(accountMeta.accountId, ticker, priorCsvLots, parsedLots);

  // Delete bottom-up so row indices don't shift
  for (let i = rowsToDelete.length - 1; i >= 0; i--) {
    holdingsSheet.deleteRow(rowsToDelete[i]);
  }

  const slotId = resolveSlotIdForTicker(ticker);
  const nowIso = new Date().toISOString();
  let nextRow = Math.max(4, holdingsSheet.getLastRow() + 1);

  parsedLots.forEach((lot, idx) => {
    const dateCompact = (lot.acquisitionDate || '00000000').replace(/-/g, '');
    const lotId = `${accountMeta.accountId}_${ticker}_${dateCompact}_L${idx + 1}`;

    const fallbackPrice = CONFIG.REFERENCE_PRICES[ticker] || 0;
    const rowValues = [
      lotId,
      accountMeta.accountId,
      accountMeta.taxBucket,
      ticker,
      slotId,
      lot.shares,
      _buildLivePriceFormula(nextRow, fallbackPrice),
      `=F${nextRow}*G${nextRow}`,
      lot.costBasisTotal,
      `=IF(F${nextRow}>0,I${nextRow}/F${nextRow},0)`,
      lot.acquisitionDate,
      `=IF(ISBLANK(K${nextRow}),999,TODAY()-IF(ISBLANK(W${nextRow}),K${nextRow},MIN(K${nextRow},W${nextRow})))`,
      `=IFS(L${nextRow}>365,"Long-Term",L${nextRow}>=305,"ST_Within_60d",TRUE,"Short-Term")`,
      `=IF(C${nextRow}="Taxable",H${nextRow}-I${nextRow},0)`,
      `=IF(AND(C${nextRow}="Taxable",I${nextRow}>0),(H${nextRow}-I${nextRow})/I${nextRow},0)`,
      `=IF(AND(C${nextRow}="Taxable",O${nextRow}<=-0.05),TRUE,FALSE)`,
      'HOLD_POLICY',
      CONFIG.INGESTION.LOT_SOURCES.CUSTODIAN_CSV,
      CONFIG.INGESTION.RECON_STATUS.VERIFIED,
      nowIso
    ];

    holdingsSheet.getRange(nextRow, 1, 1, 20).setValues([rowValues]);
    _formatHoldingsRow(holdingsSheet, nextRow);
    nextRow++;
  });

  return anomalyCheck;
}

/**
 * Finds the next append row specifically within Columns A:G of 08_Governance_&_Decision_Log
 * so side-by-side Governance Scorecard tables in Columns I:N never shift log rows downward.
 */
function _getNextDecisionLogRow(logSheet) {
  const maxRows = Math.max(4, logSheet.getLastRow());
  const colA = logSheet.getRange(1, 1, maxRows, 1).getValues();
  let lastLogRow = 3;
  for (let r = 3; r < colA.length; r++) {
    if (colA[r][0] && colA[r][0].toString().trim() !== '') {
      lastLogRow = r + 1;
    }
  }
  return Math.max(4, lastLogRow + 1);
}

/**
 * Appends a Monthly Governance Snapshot to 08_Governance_&_Decision_Log (with live YTD Taxable Contrib sum)
 */
function appendMonthlyGovernanceSnapshot() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const logSheet = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
  const dashSheet = ss.getSheetByName(CONFIG.TABS.DASHBOARD);
  const txnsSheet = ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);

  const portfolioValue = dashSheet ? (parseFloat(dashSheet.getRange('F18').getValue()) || 0) : 0;
  const nextRow = _getNextDecisionLogRow(logSheet);
  const logIndex = Math.max(1, nextRow - 3);
  const logId = `LOG_${String(logIndex).padStart(3, '0')}`;
  const now = new Date();
  const currentYear = now.getFullYear();
  const todayStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd');

  let ytdTaxableContrib = 0;
  if (txnsSheet) {
    const txData = txnsSheet.getDataRange().getValues();
    for (let r = 3; r < txData.length; r++) {
      if (!txData[r][0]) continue;
      const dt = new Date(txData[r][1]);
      if (
        !isNaN(dt.getTime()) &&
        dt.getFullYear() === currentYear &&
        normalizeTaxBucket(txData[r][3]) === 'Taxable' &&
        txData[r][4] === 'DEP_CONTRIB'
      ) {
        ytdTaxableContrib += parseFloat(txData[r][7]) || 0;
      }
    }
  }

  const specId = getSpecIdAuditStatus();
  const specNote = specId.isBlocked ? ` [ALERT: ${specId.reason}]` : '';
  const stateHash = (typeof computeAuditSha256 === 'function')
    ? computeAuditSha256({
      date: todayStr,
      engineVersion: CONFIG.VERSION || '1.9.0',
      policyVersion: CONFIG.POLICY_VERSION || '1.4.8',
      portfolioValueCents: Math.round(portfolioValue * 100),
      ytdTaxableContribCents: Math.round(ytdTaxableContrib * 100),
      specIdOk: !specId.isBlocked
    }).slice(0, 12)
    : 'N/A';

  logSheet.getRange(nextRow, 1, 1, 7).setValues([[
    logId,
    todayStr,
    'MONTHLY_SNAPSHOT',
    `Automated monthly governance snapshot [Engine: v${CONFIG.VERSION || '1.9.0'} | Policy: v${CONFIG.POLICY_VERSION || '1.4.8'} | SHA-256: ${stateHash}].${specNote}`,
    portfolioValue,
    ytdTaxableContrib,
    'Partners A & B'
  ]]);
  logSheet.getRange(nextRow, 2).setNumberFormat('yyyy-mm-dd');
  logSheet.getRange(nextRow, 5, 1, 2).setNumberFormat('$#,##0.00');
}

/**
 * Installs daily 06:00 ET SimpleFIN trigger + 07:00 ET Staged Wave Email Reminder trigger +
 * 15-minute CSV Watchdog trigger + Sunday 05:00 ET Weekly JSON Backup trigger (idempotent)
 */
function installIngestionTriggers() {
  const triggers = ScriptApp.getProjectTriggers();
  for (const t of triggers) {
    const fn = t.getHandlerFunction();
    if (
      fn === 'runSimpleFinSync' ||
      fn === 'processCustodianLotDrops' ||
      fn === 'runDailyStagedDeploymentReminderCheck' ||
      fn === 'runWeeklyWorkbookBackup'
    ) {
      ScriptApp.deleteTrigger(t);
    }
  }

  ScriptApp.newTrigger('runSimpleFinSync')
    .timeBased()
    .everyDays(1)
    .atHour(6)
    .inTimezone('America/New_York')
    .create();

  ScriptApp.newTrigger('runDailyStagedDeploymentReminderCheck')
    .timeBased()
    .everyDays(1)
    .atHour(7)
    .inTimezone('America/New_York')
    .create();

  ScriptApp.newTrigger('processCustodianLotDrops')
    .timeBased()
    .everyMinutes(15)
    .create();

  ScriptApp.newTrigger('runWeeklyWorkbookBackup')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .atHour(5)
    .inTimezone('America/New_York')
    .create();
}

// --- Internal Helpers ---

function _isCashEquivalentTicker(rawTicker) {
  const t = (rawTicker || '').toString().trim().toUpperCase().replace(/\*+$/g, '');
  if (!t) return true;
  if (t.startsWith('CASH')) return true;
  const mmfTickers = ['SWVXX', 'SNVXX', 'SNOXX', 'SPAXX', 'FDRXX', 'FZFXX', 'FCASH', 'SPRXX', 'VMFXX', 'FDLXX', 'TTTXX', 'CORE', 'USD'];
  return mmfTickers.includes(t);
}

function _formatHoldingsRow(sheet, rowNum) {
  sheet.getRange(rowNum, 6).setNumberFormat('#,##0.0000');
  sheet.getRange(rowNum, 7, 1, 4).setNumberFormat('$#,##0.00');
  sheet.getRange(rowNum, 14).setNumberFormat('$#,##0.00');
  sheet.getRange(rowNum, 15).setNumberFormat('0.0%');
}

function _getPolicyParamBoolean(ss, paramName, defaultVal) {
  const policySheet = ss ? ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG) : null;
  if (!policySheet) return defaultVal;
  const data = policySheet.getDataRange().getValues();
  for (let r = 0; r < data.length; r++) {
    if (data[r][0] === paramName) return Boolean(data[r][1]);
  }
  return defaultVal;
}

function _getPolicyParamString(ss, paramName, defaultVal) {
  const policySheet = ss ? ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG) : null;
  if (!policySheet) return defaultVal;
  const data = policySheet.getDataRange().getValues();
  for (let r = 0; r < data.length; r++) {
    if (String(data[r][0] || '').trim() === paramName) {
      const v = data[r][1];
      if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString().slice(0, 10);
      return v !== undefined && v !== null ? String(v).trim() : defaultVal;
    }
  }
  return defaultVal;
}

function _updatePolicyParamValue(ss, paramName, newVal) {
  const policySheet = ss ? ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG) : null;
  if (!policySheet) return false;
  const data = policySheet.getDataRange().getValues();
  for (let r = 0; r < data.length; r++) {
    if (String(data[r][0] || '').trim() === paramName) {
      policySheet.getRange(r + 1, 2).setValue(newVal);
      return true;
    }
  }
  return false;
}

function _indexSfHoldings(sfHoldings) {
  const map = {};
  for (const h of sfHoldings) {
    const sym = (h.symbol || h.ticker || '').toString().trim().toUpperCase();
    if (sym) map[sym] = { shares: parseFloat(h.shares) || 0, marketValue: parseFloat(h.market_value) || 0 };
  }
  return map;
}

function _getLedgerShareTotalsByAccount(holdingsSheet, accountId) {
  const data = holdingsSheet.getDataRange().getValues();
  const totals = {};
  for (let r = 3; r < data.length; r++) {
    if (data[r][1] === accountId && data[r][3]) {
      const ticker = data[r][3].toString().trim().toUpperCase();
      totals[ticker] = (totals[ticker] || 0) + (parseFloat(data[r][5]) || 0);
    }
  }
  return totals;
}

function _parseCsvOrTsvLine(line) {
  const str = String(line || '');
  if (str.includes('\t') && !str.includes(',')) {
    return str.split('\t').map(v => v.trim());
  }
  return _parseCsvLine(str);
}

function _extractLotCsvPreambleMeta(preambleLines) {
  const res = { ticker: '', rawAccountToken: '', accountLabel: '', custodianHint: '' };
  if (!Array.isArray(preambleLines)) return res;
  for (const rawLine of preambleLines) {
    const clean = String(rawLine || '').replace(/^\uFEFF/, '').trim().replace(/^["']|["']$/g, '').trim();
    if (!clean) continue;
    const tkrMatch = clean.match(/^([A-Z]{2,6})\s*\(([^)]+)\)/);
    if (tkrMatch && typeof isCorePolicyTicker === 'function' && isCorePolicyTicker(tkrMatch[1])) {
      if (!res.ticker) res.ticker = tkrMatch[1].toUpperCase();
      continue;
    }
    const schwMatch = clean.match(/^([A-Z]{2,6})\s+Lot\s+Details(?:\s+for\s+([^\s,]+))?/i);
    if (schwMatch && typeof isCorePolicyTicker === 'function' && isCorePolicyTicker(schwMatch[1])) {
      if (!res.ticker) res.ticker = schwMatch[1].toUpperCase();
      if (schwMatch[2] && !res.rawAccountToken) res.rawAccountToken = schwMatch[2].trim();
      if (!res.custodianHint) res.custodianHint = 'Schwab';
      continue;
    }
    const fidAcctMatch = clean.match(/^([A-Za-z0-9*.-]{4,24})\s*\(([^)]+)\)/);
    if (fidAcctMatch && /\d{2,}/.test(fidAcctMatch[1])) {
      if (!res.rawAccountToken) res.rawAccountToken = fidAcctMatch[1].trim();
      if (!res.accountLabel) res.accountLabel = fidAcctMatch[2].trim();
      if (!res.custodianHint) res.custodianHint = 'Fidelity';
      continue;
    }
    const sfxMatch = clean.match(/(?:\.\.\.|…)(\d{4})\b/);
    if (sfxMatch && !res.rawAccountToken) {
      res.rawAccountToken = `...${sfxMatch[1]}`;
    }
  }
  return res;
}

function _resolveLotCsvTargetAccount(accounts, hints) {
  const h = hints || {};
  const list = Array.isArray(accounts) ? accounts.filter(Boolean) : [];
  if (h.accountIdOverride && String(h.accountIdOverride).trim() && String(h.accountIdOverride).trim().toUpperCase() !== 'AUTO') {
    return String(h.accountIdOverride).trim();
  }
  const directCandidate = _normalizeAccountId(h.rowAccount || h.fileAccountId || '');
  if (directCandidate) {
    const exact = list.find(a => a.accountId && a.accountId.toUpperCase() === directCandidate.toUpperCase());
    if (exact) return exact.accountId;
    if (!h.rowAccount && h.fileAccountId && list.length === 0) return directCandidate;
  }
  const expectedCustodian = h.format === 'FIDELITY' ? 'Fidelity' : (h.format === 'SCHWAB' || h.format === 'SCHWAB_TEMPLATE' ? 'Schwab' : '');
  const taxableList = list.filter(a => typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(a.taxBucket) === 'Taxable' : String(a.taxBucket || '').toLowerCase() === 'taxable');
  const pool = taxableList.length > 0 ? taxableList : list;

  const rawTok = String(h.rowAccount || h.preambleAccountToken || '').trim();
  const digits = rawTok.replace(/\D/g, '');
  if (digits.length >= 2) {
    const custFiltered = expectedCustodian ? pool.filter(a => String(a.custodian || '').toLowerCase() === expectedCustodian.toLowerCase()) : pool;
    const searchPool = custFiltered.length > 0 ? custFiltered : pool;
    if (digits.length >= 4) {
      const last4 = digits.slice(-4);
      const m4 = searchPool.filter(a => {
        const acctDigits = String(a.accountNumber || '').replace(/\D/g, '');
        return acctDigits.length >= 4 && acctDigits.slice(-4) === last4;
      });
      if (m4.length === 1) return m4[0].accountId;
    }
    const last2 = digits.slice(-2);
    const m2 = searchPool.filter(a => {
      const acctDigits = String(a.accountNumber || '').replace(/\D/g, '');
      const idUp = String(a.accountId || '').toUpperCase();
      return (acctDigits.length >= 2 && acctDigits.slice(-2) === last2) || idUp.endsWith(`-${last2}`) || idUp.endsWith(`_${last2}`);
    });
    if (m2.length === 1) return m2[0].accountId;
  }

  const targetTicker = String(h.ticker || '').trim().toUpperCase();
  if (targetTicker && Array.isArray(h.holdings) && h.holdings.length > 0) {
    const flaggedAcctIds = Array.from(new Set(
      h.holdings
        .filter(l => l && String(l.ticker || '').trim().toUpperCase() === targetTicker && l.reconciliationStatus === 'SHARE_MISMATCH_ALERT')
        .map(l => l.accountId)
        .filter(Boolean)
    ));
    const flaggedPool = expectedCustodian
      ? flaggedAcctIds.filter(id => {
        const meta = pool.find(a => a.accountId === id);
        return meta && String(meta.custodian || '').toLowerCase() === expectedCustodian.toLowerCase();
      })
      : flaggedAcctIds;
    if (flaggedPool.length === 1) return flaggedPool[0];
    if (flaggedAcctIds.length === 1 && flaggedPool.length === 0) return flaggedAcctIds[0];
  }

  if (expectedCustodian) {
    const custTax = pool.filter(a => String(a.custodian || '').toLowerCase() === expectedCustodian.toLowerCase());
    if (custTax.length === 1) return custTax[0].accountId;
  }

  if (directCandidate) return directCandidate;
  if (typeof resolveHouseholdAccountRoles === 'function' && list.length > 0) {
    const roles = resolveHouseholdAccountRoles(list);
    return expectedCustodian === 'Schwab' ? (roles.taxPrimaryP4 || 'ACCT-TAX-01') : (roles.taxDcaFrac || 'ACCT-TAX-02');
  }
  return expectedCustodian === 'Schwab' ? 'ACCT-TAX-01' : 'ACCT-TAX-02';
}

function _parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function _parseNumeric(str) {
  if (typeof str === 'number') return str;
  const cleaned = (str || '').toString().replace(/[$,%\s]/g, '');
  return parseFloat(cleaned) || 0;
}

/**
 * M4: Timezone-safe CSV Date Normalizer — parses ISO, US slash, and Mmm-DD-YYYY strings directly
 * with zero `new Date("YYYY-MM-DD")` UTC-midnight-to-Eastern -1 day shift!
 */
function _normalizeCsvDate(rawDate) {
  if (rawDate === null || rawDate === undefined || rawDate === '') return '';
  if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
    if (typeof Utilities !== 'undefined' && Utilities.formatDate && typeof Session !== 'undefined' && Session.getScriptTimeZone) {
      return Utilities.formatDate(rawDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    }
    return rawDate.toISOString().slice(0, 10);
  }
  const s = String(rawDate).trim().replace(/^["']|["']$/g, '');
  // 1. ISO YYYY-MM-DD (or YYYY/MM/DD)
  const isoM = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoM) {
    return `${isoM[1]}-${isoM[2].padStart(2, '0')}-${isoM[3].padStart(2, '0')}`;
  }
  // 2. US MM/DD/YYYY or M/D/YY
  const usM = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (usM) {
    const yr = usM[3].length === 2 ? ('20' + usM[3]) : usM[3];
    return `${yr}-${usM[1].padStart(2, '0')}-${usM[2].padStart(2, '0')}`;
  }
  // 3. Fidelity / Schwab Mmm-DD-YYYY or DD-Mmm-YYYY (e.g. "Jun-09-2026")
  const months = { JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06', JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12' };
  const monFirst = s.match(/^([A-Za-z]{3})[-/\s]+(\d{1,2}),?[-/\s]+(\d{4})$/);
  if (monFirst && months[monFirst[1].toUpperCase()]) {
    return `${monFirst[3]}-${months[monFirst[1].toUpperCase()]}-${monFirst[2].padStart(2, '0')}`;
  }
  const dayFirst = s.match(/^(\d{1,2})[-/\s]+([A-Za-z]{3})[-/\s]+(\d{4})$/);
  if (dayFirst && months[dayFirst[2].toUpperCase()]) {
    return `${dayFirst[3]}-${months[dayFirst[2].toUpperCase()]}-${dayFirst[1].padStart(2, '0')}`;
  }
  return s;
}

function _normalizeAccountId(rawAcct) {
  if (!rawAcct) return '';
  const cleaned = rawAcct.toString().trim().toUpperCase();
  // H7: Dynamically normalize underscore-delimited account prefixes (e.g. ACCT_TAX_01 -> ACCT-TAX-01, TAX_BRK_02 -> TAX-BRK-02)
  if (/^[A-Z0-9]+_[A-Z0-9]+_[A-Z0-9]+$/.test(cleaned)) {
    return cleaned.replace(/_/g, '-');
  }
  return rawAcct.toString().trim();
}

function _extractAccountAndTickerFromFilename(fileName) {
  const base = (fileName || '').replace(/\.csv$/i, '');
  let accountId = '';
  let ticker = '';

  // H7: Match any registered account ID or standard CUST_TYPE_SUFFIX prefix before "_Lots_" / "_Positions_"
  const prefixMatch = base.match(/^([A-Za-z0-9]+[_-][A-Za-z0-9]+[_-][A-Za-z0-9]+?)(?:[_-](?:Lots|Positions|TaxLots)|\b)/i);
  if (prefixMatch) {
    accountId = _normalizeAccountId(prefixMatch[1]);
  }

  const knownTickers = Array.from(new Set([
    ...Object.keys(CONFIG.IDENTITY_GROUPS || {}),
    ...Object.keys(CONFIG.INDEX_EQUIVALENCE_CLASSES || {}),
    'SGOV'
  ])).sort((a, b) => b.length - a.length);
  const upperBase = base.toUpperCase();
  for (const t of knownTickers) {
    if (new RegExp(`[_-]${t}(?:[_-]|$)`).test(upperBase)) {
      ticker = t;
      break;
    }
  }
  return { accountId, ticker };
}

// ============================================================================
// WAVE 2 (v2.0.0): OSS-02a CANONICAL SHA-256 TX_UID & ETF SPLIT LOT ADJUSTER
// ============================================================================

/**
 * OSS-02a: Deterministic Idempotency Key for Multi-Custodian CSV & SimpleFIN Deduplication
 * Preserves distinct same-day partial fills via rowOrdinalWithinDay while rejecting duplicate imports.
 */
function computeCanonicalTxUid(params) {
  const acct = (params.accountId || '').toString().trim().toUpperCase();
  const tradeDt = String(params.tradeDate || '').slice(0, 10);
  const settleDt = String(params.settleDate || tradeDt).slice(0, 10);
  const action = (params.canonicalAction || 'OTHER').toString().trim().toUpperCase();
  const ticker = (params.ticker || 'CASH').toString().trim().toUpperCase();
  const qty = (parseFloat(params.qty) || 0).toFixed(6);
  const netAmt = (parseFloat(params.netAmount) || 0).toFixed(2);
  const ordinal = parseInt(params.rowOrdinalWithinDay, 10) || 1;

  const rawKey = `${acct}|${tradeDt}|${settleDt}|${action}|${ticker}|${qty}|${netAmt}|${ordinal}`;
  return 'TX_' + computeAuditSha256({ canonicalTxKey: rawKey }).slice(0, 24);
}

/**
 * OSS-02a: Pure ETF Forward / Reverse Share-Split Historical Lot Adjuster
 * Adjusts historical lot quantities and per-share cost basis while keeping total cost basis invariant
 * and generating ZERO fake BUY wash-sale transactions!
 */
function applyEtfSplitAdjustment(lots, ticker, splitRatio, effectiveDate) {
  const ratio = parseFloat(splitRatio) || 1;
  if (ratio <= 0 || ratio === 1) return { adjustedCount: 0, lots: lots || [], washSaleTxCreated: 0 };
  const targetTicker = (ticker || '').toString().trim().toUpperCase();
  const effStr = effectiveDate ? String(effectiveDate).slice(0, 10) : '9999-12-31';

  let adjustedCount = 0;
  const updatedLots = (lots || []).map(lot => {
    const lotTicker = (lot.ticker || '').toString().trim().toUpperCase();
    const acqStr = lot.acquisitionDate ? String(lot.acquisitionDate).slice(0, 10) : '0000-01-01';
    if (lotTicker === targetTicker && acqStr < effStr && (lot.shares || 0) > 0) {
      adjustedCount++;
      const newShares = fromMicroShares(toMicroShares(lot.shares * ratio));
      const invCostBasisTotal = fromCents(toCents(lot.costBasis !== undefined ? lot.costBasis : lot.costBasisTotal));
      const newPrice = lot.price ? (lot.price / ratio) : 0;
      return {
        ...lot,
        shares: newShares,
        price: newPrice,
        costBasis: invCostBasisTotal,
        costBasisTotal: invCostBasisTotal,
        costBasisPerShare: newShares > 0 ? fromCents(toCents(invCostBasisTotal / newShares)) : 0
      };
    }
    return { ...lot };
  });

  return {
    adjustedCount,
    splitRatio: ratio,
    ticker: targetTicker,
    washSaleTxCreated: 0,
    lots: updatedLots
  };
}

// ============================================================================
// v2.9.0: FIX-09-7 INTERACTIVE & PERSISTENT SALE GAIN/LOSS RECONCILER
// ============================================================================

/**
 * UX-ITER-04: Self-heals any historical IRA, Roth, 401(k), or HSA sale rows on Tab 04
 * that were misclassified as SELL_UNRECONCILED / SELL_LOSS / SELL_GAIN by rewriting Type -> SELL_QUALIFIED.
 */
function healNonTaxableUnreconciledSales(txnsSheet, accounts) {
  if (!txnsSheet || typeof txnsSheet.getLastRow !== 'function' || txnsSheet.getLastRow() < 4) {
    return { healedCount: 0 };
  }
  const data = txnsSheet.getDataRange().getValues();
  let healedCount = 0;
  for (let r = 3; r < data.length; r++) {
    const txnId = String(data[r][0] || '').trim();
    const tType = String(data[r][4] || '').trim();
    if (!txnId) continue;
    if (tType !== 'SELL_UNRECONCILED' && tType !== 'SELL_LOSS' && tType !== 'SELL_GAIN') continue;
    if (!isTaxableSaleRow({ taxBucket: data[r][3], accountId: data[r][2] }, accounts)) {
      txnsSheet.getRange(r + 1, 5).setValue('SELL_QUALIFIED');
      healedCount++;
    }
  }
  return { healedCount };
}

/**
 * FIX-09-7: Lists Taxable SELL_UNRECONCILED rows from 04_Transactions_61d sheet or a normalized txn array.
 */
function getUnreconciledSales(txnsSheetOrList, maxDays, accounts) {
  const out = [];
  const capDays = (maxDays !== undefined && maxDays !== null) ? parseFloat(maxDays) : Infinity;

  if (Array.isArray(txnsSheetOrList)) {
    for (const t of txnsSheetOrList) {
      if (!t || t.type !== 'SELL_UNRECONCILED') continue;
      if (!isTaxableSaleRow(t, accounts)) continue;
      const dSince = t.daysSinceTrade !== undefined ? parseFloat(t.daysSinceTrade) : 0;
      if (Math.abs(dSince) > capDays) continue;
      const dtStr = t.tradeDate instanceof Date ? t.tradeDate.toISOString().slice(0, 10) : String(t.tradeDate || '').slice(0, 10);
      const rawId = String(t.txnId || `${t.accountId || ''}|${dtStr}|${t.ticker || ''}|${out.length}`);
      out.push({
        txnId: String(t.txnId || ''),
        saleKey: typeof encodeSafeSaleKey === 'function' ? encodeSafeSaleKey(rawId) : '',
        rowNum: 0,
        tradeDate: dtStr,
        accountId: String(t.accountId || ''),
        taxBucket: String(t.taxBucket || ''),
        ticker: String(t.ticker || ''),
        grossProceeds: Math.abs(parseFloat(t.amount) || 0),
        daysSinceTrade: dSince,
        shares: parseFloat(t.shares) || 0,
        realizedGL: t.realizedGL !== undefined ? t.realizedGL : '',
        acquisitionDate: String(t.acquisitionDate || '')
      });
    }
    return out;
  }

  const sheet = txnsSheetOrList;
  if (!sheet || sheet.getLastRow() < 4) return out;
  try { healNonTaxableUnreconciledSales(sheet, accounts); } catch (e) { }
  const data = sheet.getDataRange().getValues();
  const nowMs = Date.now();
  for (let r = 3; r < data.length; r++) {
    const txnId = String(data[r][0] || '').trim();
    const tType = String(data[r][4] || '').trim();
    if (!txnId || tType !== 'SELL_UNRECONCILED') continue;
    if (!isTaxableSaleRow({ taxBucket: data[r][3], accountId: data[r][2] }, accounts)) continue;
    const rawDt = data[r][1];
    const dtObj = rawDt instanceof Date ? rawDt : new Date(String(rawDt || '').slice(0, 10) + 'T12:00:00Z');
    const dtStr = (rawDt instanceof Date && !isNaN(rawDt.getTime())) ? rawDt.toISOString().slice(0, 10) : String(rawDt || '').slice(0, 10);
    const dSince = !isNaN(dtObj.getTime()) ? Math.floor((nowMs - dtObj.getTime()) / 86400000) : 0;
    if (Math.abs(dSince) > capDays) continue;
    out.push({
      txnId,
      saleKey: typeof encodeSafeSaleKey === 'function' ? encodeSafeSaleKey(txnId) : '',
      rowNum: r + 1,
      tradeDate: dtStr,
      accountId: String(data[r][2] || '').trim(),
      taxBucket: String(data[r][3] || '').trim(),
      ticker: String(data[r][5] || '').trim().toUpperCase(),
      grossProceeds: Math.abs(parseFloat(data[r][7]) || 0),
      daysSinceTrade: dSince,
      shares: parseFloat(data[r][11]) || 0,
      realizedGL: data[r][12] !== undefined ? data[r][12] : '',
      acquisitionDate: data[r][13] instanceof Date ? data[r][13].toISOString().slice(0, 10) : String(data[r][13] || '').trim().slice(0, 10)
    });
  }
  return out;
}

/**
 * FIX-09-7: Permanently reconciles a SELL_UNRECONCILED transaction on Tab 04 into SELL_GAIN or SELL_LOSS,
 * persists into ScriptProperties (RECONCILED_SALES_BY_TXN_JSON) so SimpleFIN re-syncs never clobber it,
 * updates YTD LTCG ledger (H6) when Taxable LT gain > 0, and appends SALE_RECONCILED to Tab 08.
 */
function reconcileTransactionSaleGainLoss(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const txnsSheet = p.txnsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null);
  const govSheet = p.govSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  const txnId = String(p.txnId || '').trim();
  if (!txnsSheet || !txnId) return { ok: false, reason: 'MISSING_SHEET_OR_TXN_ID' };

  const glNumRaw = parseFloat(p.realizedGL);
  if (isNaN(glNumRaw)) return { ok: false, reason: 'INVALID_REALIZED_GL' };
  const numGL = fromCents(toCents(glNumRaw));
  const newType = numGL < -0.005 ? 'SELL_LOSS' : 'SELL_GAIN';

  const data = txnsSheet.getDataRange().getValues();
  let matchIdx = -1;
  for (let r = 3; r < data.length; r++) {
    if (String(data[r][0] || '').trim() === txnId) {
      matchIdx = r;
      break;
    }
  }
  if (matchIdx < 0) return { ok: false, reason: `TXN_NOT_FOUND: ${txnId}` };

  const rowNum = matchIdx + 1;
  const row = data[matchIdx];
  const rawDt = row[1];
  const tradeDateStr = (rawDt instanceof Date && !isNaN(rawDt.getTime())) ? rawDt.toISOString().slice(0, 10) : String(rawDt || '').slice(0, 10);
  const accountId = String(row[2] || '').trim();
  const taxBucket = String(row[3] || '').trim();
  const prevType = String(row[4] || '').trim();
  const ticker = String(row[5] || '').trim().toUpperCase();
  const existingSh = parseFloat(row[11]) || 0;
  const updShares = (p.shares !== undefined && p.shares !== '' && parseFloat(p.shares) > 0) ? parseFloat(p.shares) : existingSh;
  const existingAcq = row[13] instanceof Date ? row[13].toISOString().slice(0, 10) : String(row[13] || '').trim().slice(0, 10);
  const updAcq = (p.acquisitionDate !== undefined && String(p.acquisitionDate).trim() !== '')
    ? _normalizeCsvDate(p.acquisitionDate)
    : existingAcq;

  let isLongTerm = true;
  if (p.isLongTerm !== undefined && p.isLongTerm !== null) {
    isLongTerm = Boolean(p.isLongTerm);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(updAcq) && /^\d{4}-\d{2}-\d{2}$/.test(tradeDateStr)) {
    const acqMs = new Date(updAcq + 'T12:00:00Z').getTime();
    const trMs = new Date(tradeDateStr + 'T12:00:00Z').getTime();
    if (!isNaN(acqMs) && !isNaN(trMs)) {
      isLongTerm = Math.floor((trMs - acqMs) / 86400000) > 365;
    }
  }

  txnsSheet.getRange(rowNum, 5, 1, 1).setValues([[newType]]);
  txnsSheet.getRange(rowNum, 12, 1, 3).setValues([[updShares > 0 ? updShares : '', numGL, updAcq || '']]);

  const useProps = !__POS_UNIT_TEST_ISOLATION__ && p.useScriptProps !== false &&
    typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties;
  if (useProps) {
    try {
      const props = PropertiesService.getScriptProperties();
      let map = {};
      const raw = props.getProperty('RECONCILED_SALES_BY_TXN_JSON');
      if (raw) map = JSON.parse(raw) || {};
      map[txnId] = {
        txnType: newType,
        realizedGL: numGL,
        shares: updShares > 0 ? updShares : 0,
        acquisitionDate: updAcq || '',
        isLongTerm,
        reconciledAt: new Date().toISOString()
      };
      props.setProperty('RECONCILED_SALES_BY_TXN_JSON', JSON.stringify(map));
    } catch (e) { }
  }

  if (normalizeTaxBucket(taxBucket) === 'Taxable' && newType === 'SELL_GAIN' && numGL > 0 && isLongTerm && useProps && typeof recordRealizedLtcgGain === 'function') {
    recordRealizedLtcgGain(numGL, tradeDateStr, txnId, ss);
  }

  if (govSheet) {
    const nextR = _getNextDecisionLogRow(govSheet);
    const todayStr = new Date().toISOString().slice(0, 10);
    const signedGL = `${numGL >= 0 ? '+' : '-'}$${Math.abs(numGL).toFixed(2)}`;
    govSheet.getRange(nextR, 1, 1, 7).setValues([[
      `LOG_RECON_${nextR}`,
      todayStr,
      'SALE_RECONCILED',
      `[SALE-RECON:${txnId}] Reconciled ${ticker} (${tradeDateStr}) from ${prevType} -> ${newType} (Realized G/L: ${signedGL}${updAcq ? ', Acq: ' + updAcq : ''})${p.notes ? ' — ' + p.notes : ''}`,
      '',
      '',
      "Sale Reconciler (Record a sale's gain/loss)"
    ]]);
  }

  return {
    ok: true,
    txnId,
    ticker,
    tradeDate: tradeDateStr,
    accountId,
    taxBucket,
    previousType: prevType,
    newType,
    realizedGL: numGL,
    shares: updShares > 0 ? updShares : 0,
    acquisitionDate: updAcq || '',
    isLongTerm
  };
}

/**
 * LLM-01 (P0): Deterministically computes realized G/L preview and resulting wash-sale lock state
 * for every pending Taxable SELL_UNRECONCILED row using lots and transactions in code.
 * Never accepts model-supplied GAIN/LOSS outcome or realizedGL.
 */
function computePendingSalesRealizedGlPreview(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const txnsSource = p.txnsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null) || (Array.isArray(p.txns) ? p.txns : []);
  let accounts = Array.isArray(p.accounts) ? p.accounts : [];
  if (!accounts.length && ss && typeof _getRegisteredAccounts === 'function') {
    try {
      const aSh = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
      if (aSh) accounts = _getRegisteredAccounts(aSh);
    } catch (e) { }
  }
  let holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const hSh = p.holdingsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null);
  if (!holdings.length && hSh && typeof _getLiveHoldings === 'function') {
    try { holdings = _getLiveHoldings(hSh); } catch (e) { }
  }
  const maxDays = p.maxDays !== undefined ? p.maxDays : 30;
  const pending = getUnreconciledSales(txnsSource, maxDays, accounts);
  const rawTxnsById = {};
  if (Array.isArray(p.txns)) {
    for (const t of p.txns) {
      if (t && t.txnId) rawTxnsById[String(t.txnId).trim()] = t;
    }
  }

  const items = pending.map((item) => {
    const acctU = String(item.accountId || '').trim().toUpperCase();
    const tkrU = String(item.ticker || '').trim().toUpperCase();
    const shares = parseFloat(item.shares) || 0;
    const grossProceeds = Math.abs(parseFloat(item.grossProceeds) || 0);
    const rawTxn = rawTxnsById[String(item.txnId || '').trim()] || null;
    const txnExplicitGl = (item.realizedGL !== '' && item.realizedGL !== null && item.realizedGL !== undefined && !isNaN(parseFloat(item.realizedGL)))
      ? parseFloat(item.realizedGL)
      : null;
    const txnExplicitCostBasis = (rawTxn && rawTxn.costBasis !== undefined && rawTxn.costBasis !== '' && !isNaN(parseFloat(rawTxn.costBasis)) && parseFloat(rawTxn.costBasis) > 0)
      ? parseFloat(rawTxn.costBasis)
      : null;

    let computedRealizedGL = null;
    let basisStatus = 'MISSING_BASIS';
    let basisNote = 'Lot cost basis missing or ambiguous — enter custodian Closed-Positions G/L ($).';

    if (txnExplicitGl !== null) {
      computedRealizedGL = fromCents(toCents(txnExplicitGl));
      basisStatus = 'COMPUTED_FROM_TXN';
      basisNote = 'Pre-recorded closed-lot realized G/L on transaction row.';
    } else if (txnExplicitCostBasis !== null && grossProceeds > 0) {
      computedRealizedGL = fromCents(toCents(grossProceeds - txnExplicitCostBasis));
      basisStatus = 'COMPUTED_EXACT';
      basisNote = 'Computed from recorded closed-lot cost basis.';
    } else if (shares > 0 && grossProceeds > 0) {
      const unitSalePrice = grossProceeds / shares;
      const matchingLots = (holdings || []).filter(h =>
        h &&
        String(h.accountId || '').trim().toUpperCase() === acctU &&
        String(h.ticker || '').trim().toUpperCase() === tkrU &&
        (parseFloat(h.shares) || 0) > 0 &&
        (parseFloat(h.costBasis) || 0) > 0
      );
      if (matchingLots.length > 0) {
        const unitCosts = matchingLots.map(h => parseFloat(h.costBasis) / parseFloat(h.shares)).filter(v => isFinite(v) && v > 0);
        if (unitCosts.length > 0) {
          const minUc = Math.min(...unitCosts);
          const maxUc = Math.max(...unitCosts);
          if (Math.abs(maxUc - minUc) <= 0.01) {
            computedRealizedGL = fromCents(toCents((unitSalePrice - minUc) * shares));
            basisStatus = 'COMPUTED_EXACT';
            basisNote = `Computed from uniform ${tkrU} lot basis ($${minUc.toFixed(2)}/sh vs $${unitSalePrice.toFixed(2)}/sh sale).`;
          } else if (unitSalePrice < minUc - 0.005) {
            computedRealizedGL = fromCents(toCents((unitSalePrice - minUc) * shares));
            basisStatus = 'COMPUTED_ALL_LOTS_LOSS';
            basisNote = `Every matching ${tkrU} lot has basis >= $${minUc.toFixed(2)}/sh > $${unitSalePrice.toFixed(2)}/sh sale (confirmed LOSS).`;
          } else if (unitSalePrice > maxUc + 0.005) {
            computedRealizedGL = fromCents(toCents((unitSalePrice - maxUc) * shares));
            basisStatus = 'COMPUTED_ALL_LOTS_GAIN';
            basisNote = `Every matching ${tkrU} lot has basis <= $${maxUc.toFixed(2)}/sh < $${unitSalePrice.toFixed(2)}/sh sale (confirmed GAIN).`;
          } else {
            basisStatus = 'MISSING_BASIS';
            basisNote = `Lots for ${tkrU} straddle $${unitSalePrice.toFixed(2)}/sh — enter exact SpecID closed-lot G/L from custodian.`;
          }
        }
      }
    }

    const resultingTxnType = computedRealizedGL === null
      ? 'REQUIRES_USER_GL_INPUT'
      : (computedRealizedGL < -0.005 ? 'SELL_LOSS' : 'SELL_GAIN');
    const resultingLock = computedRealizedGL === null
      ? 'PENDING_USER_GL_INPUT'
      : (resultingTxnType === 'SELL_LOSS' ? 'KEEP_30D_WASH_LOCK' : 'CLEAR_FALSE_WASH_LOCK');

    return Object.assign({}, item, {
      computedRealizedGL,
      basisStatus,
      basisNote,
      resultingTxnType,
      resultingLock
    });
  });

  return {
    items,
    validSaleKeys: items.map(x => x.saleKey),
    requiresUserGlInput: items.some(x => x.basisStatus === 'MISSING_BASIS')
  };
}

/**
 * LLM-01: Applies human-confirmed taxable sale resolutions where realized G/L comes strictly from
 * deterministic engine computation or explicit user-typed custodian G/L input (never model output).
 */
function executeResolvedTaxableSalesItems(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const txnsSheet = p.txnsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null);
  const holdingsSheet = p.holdingsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null);
  const govSheet = p.govSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  let accounts = Array.isArray(p.accounts) ? p.accounts : [];
  if (!accounts.length && ss && typeof _getRegisteredAccounts === 'function') {
    try {
      const aSh = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
      if (aSh) accounts = _getRegisteredAccounts(aSh);
    } catch (e) { }
  }
  if (!txnsSheet) {
    return { ok: false, resolvedCount: 0, healedCount: 0, error: '04_Transactions_61d sheet not found.' };
  }

  const healRes = healNonTaxableUnreconciledSales(txnsSheet, accounts);
  const requestedItems = Array.isArray(p.sales) ? p.sales : [];
  const requestedKeys = Array.from(new Set(requestedItems.map(x => String(x && x.saleKey ? x.saleKey : x || '').trim()).filter(Boolean)));
  if (!requestedKeys.length) {
    return { ok: false, resolvedCount: 0, healedCount: healRes.healedCount, error: 'No explicit saleKeys selected to resolve.' };
  }

  const preview = computePendingSalesRealizedGlPreview({
    ss,
    txnsSheet,
    holdingsSheet,
    holdings: p.holdings,
    accounts,
    maxDays: p.maxDays !== undefined ? p.maxDays : 30
  });
  const byKey = {};
  for (const item of preview.items) byKey[item.saleKey] = item;
  const userGlMap = p.userSuppliedGlBySaleKey && typeof p.userSuppliedGlBySaleKey === 'object' ? p.userSuppliedGlBySaleKey : {};

  // Pre-validate every requested item before writing any cell
  const resolvedPlan = [];
  const missingGlKeys = [];
  for (const sk of requestedKeys) {
    const liveItem = byKey[sk];
    if (!liveItem) continue;
    let glToWrite = liveItem.computedRealizedGL;
    if (glToWrite === null || glToWrite === undefined) {
      const rawUserGl = userGlMap[sk];
      const parsed = (rawUserGl !== undefined && rawUserGl !== null && String(rawUserGl).trim() !== '')
        ? parseFloat(String(rawUserGl).replace(/[$,\s]/g, ''))
        : NaN;
      if (isNaN(parsed)) {
        missingGlKeys.push(`${liveItem.ticker} (${liveItem.tradeDate}, ${sk})`);
        continue;
      }
      glToWrite = fromCents(toCents(parsed));
    }
    resolvedPlan.push({ liveItem, glToWrite });
  }

  if (missingGlKeys.length > 0) {
    return {
      ok: false,
      resolvedCount: 0,
      healedCount: healRes.healedCount,
      error: `Missing custodian realized G/L input for: ${missingGlKeys.join(', ')}. Enter the Closed-Positions G/L before confirming.`
    };
  }

  let resolvedCount = 0;
  const details = [];
  for (const entry of resolvedPlan) {
    const res = reconcileTransactionSaleGainLoss({
      ss,
      txnsSheet,
      govSheet,
      txnId: entry.liveItem.txnId,
      realizedGL: entry.glToWrite,
      notes: 'Confirmed via AI Copilot (Deterministic G/L)',
      useScriptProps: p.useScriptProps
    });
    if (res && res.ok) {
      resolvedCount++;
      details.push(`${res.ticker} ${res.tradeDate}: ${res.newType} ($${res.realizedGL.toFixed(2)})`);
    }
  }

  if (!__POS_UNIT_TEST_ISOLATION__ && ss && (resolvedCount > 0 || healRes.healedCount > 0) && typeof runWashSaleScan === 'function') {
    try { runWashSaleScan(); } catch (e) { }
  }

  const rawSummary = resolvedCount > 0
    ? `[RESOLVED] Reconciled ${resolvedCount} Taxable sale(s): ${details.join('; ')}${healRes.healedCount > 0 ? ` (auto-cleared ${healRes.healedCount} tax-exempt sale(s))` : ''}.`
    : (healRes.healedCount > 0
      ? `[RESOLVED] Auto-cleared ${healRes.healedCount} tax-exempt Qualified sale(s) (0 matching pending Taxable sales).`
      : 'No matching unreconciled Taxable sales found.');
  const summary = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(rawSummary) : rawSummary;

  return {
    ok: resolvedCount > 0 || healRes.healedCount > 0,
    resolvedCount,
    healedCount: healRes.healedCount,
    summary
  };
}

/**
 * UX-ITER-04: 1-Click single or bulk Taxable sale reconciler invoked from ⚡ Cockpit.
 */
function quickResolveUnreconciledSalesBatch(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const txnsSheet = p.txnsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null);
  const govSheet = p.govSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  let accounts = Array.isArray(p.accounts) ? p.accounts : [];
  if (!accounts.length && ss && typeof _getRegisteredAccounts === 'function') {
    try {
      const aSh = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
      if (aSh) accounts = _getRegisteredAccounts(aSh);
    } catch (e) { }
  }
  if (!txnsSheet) {
    return { ok: false, resolvedCount: 0, healedCount: 0, error: '04_Transactions_61d sheet not found.' };
  }

  const healRes = healNonTaxableUnreconciledSales(txnsSheet, accounts);
  const pending = getUnreconciledSales(txnsSheet, p.maxDays !== undefined ? p.maxDays : Infinity, accounts);
  const targets = p.resolveAll
    ? pending
    : pending.filter(item => (p.txnId && item.txnId === p.txnId) || (p.saleKey && item.saleKey === p.saleKey));

  let resolvedGL = String(p.outcome || 'GAIN').toUpperCase() === 'LOSS' ? -0.01 : 0;
  if (p.realizedGL !== undefined && p.realizedGL !== null && String(p.realizedGL).trim() !== '') {
    const parsedGl = parseFloat(String(p.realizedGL).replace(/[$,\s]/g, ''));
    if (!isNaN(parsedGl)) resolvedGL = parsedGl;
  }

  let resolvedCount = 0;
  const reconciledTickers = [];
  for (const item of targets) {
    const res = reconcileTransactionSaleGainLoss({
      ss,
      txnsSheet,
      govSheet,
      txnId: item.txnId,
      realizedGL: resolvedGL,
      notes: 'Confirmed via Today Quick-Fix',
      useScriptProps: p.useScriptProps
    });
    if (res && res.ok) {
      resolvedCount++;
      if (res.ticker) reconciledTickers.push(res.ticker);
    }
  }

  if (!__POS_UNIT_TEST_ISOLATION__ && ss && (resolvedCount > 0 || healRes.healedCount > 0) && typeof runWashSaleScan === 'function') {
    try { runWashSaleScan(); } catch (e) { }
  }

  const targetType = resolvedGL < -0.005 ? 'SELL_LOSS' : 'SELL_GAIN';
  const rawSummary = resolvedCount > 0
    ? `[RESOLVED] Updated ${resolvedCount} Taxable sale(s) (${reconciledTickers.join(', ')}) to ${targetType}${healRes.healedCount > 0 ? ` and auto-cleared ${healRes.healedCount} tax-exempt Qualified sale(s)` : ''}.`
    : (healRes.healedCount > 0
      ? `[RESOLVED] Auto-cleared ${healRes.healedCount} tax-exempt Qualified sale(s) (0 Taxable sales remaining).`
      : 'No matching unreconciled Taxable sales found.');
  const summary = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(rawSummary) : rawSummary;

  return {
    ok: resolvedCount > 0 || healRes.healedCount > 0,
    resolvedCount,
    healedCount: healRes.healedCount,
    summary
  };
}

/**
 * UX-ITER-05: Parks non-wave CASH_CONTRIB / CASH_SETTLE dollars on an account back into CASH_P4
 * (and flips recent DEP_CONTRIB rows -> ROLLOVER_XFER so future SimpleFIN syncs keep it reserved for upcoming waves).
 */
function parkAccountCashIntoPhase4Wave(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const holdingsSheet = p.holdingsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null);
  const txnsSheet = p.txnsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D) : null);
  const govSheet = p.govSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  const accountId = String(p.accountId || '').trim();
  if (!holdingsSheet || !accountId) {
    return { ok: false, accountId, movedUsd: 0, reclassifiedCount: 0, error: 'Missing 03_Holdings_&_Lots sheet or accountId.' };
  }

  let accounts = Array.isArray(p.accounts) ? p.accounts : [];
  if (!accounts.length && ss && typeof _getRegisteredAccounts === 'function') {
    try {
      const aSh = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
      if (aSh) accounts = _getRegisteredAccounts(aSh);
    } catch (e) { }
  }
  const accountMeta = accounts.find(a => a && String(a.accountId || '').trim() === accountId) || {
    accountId,
    taxBucket: /ROTH|HSA|R401K/i.test(accountId) ? 'Tax-Free' : (/TIRA|TRAD|T401K/i.test(accountId) ? 'Tax-Deferred' : 'Taxable')
  };

  let movedCents = 0;
  let cashP4RowNum = 0;
  let existingP4Cents = 0;
  const hData = holdingsSheet.getDataRange().getValues();
  for (let r = 3; r < hData.length; r++) {
    if (String(hData[r][1] || '').trim() !== accountId) continue;
    const tkr = String(hData[r][3] || '').trim().toUpperCase();
    const slotId = String(hData[r][4] || '').trim().toUpperCase();
    if (tkr === 'CASH_P4' || slotId === 'CASH_P4') {
      cashP4RowNum = r + 1;
      existingP4Cents = toCents(parseFloat(hData[r][6] && hData[r][8] !== undefined ? hData[r][8] : hData[r][5]) || parseFloat(hData[r][5]) || 0);
      continue;
    }
    if (tkr === 'CASH_CONTRIB' || slotId === 'CASH_CONTRIB' || tkr === 'CASH_SETTLE' || slotId === 'CASH_SETTLE') {
      const rowUsd = Math.max(0, parseFloat(hData[r][5]) || parseFloat(hData[r][8]) || 0);
      if (rowUsd > 0) {
        movedCents += toCents(rowUsd);
        holdingsSheet.getRange(r + 1, 6).setValue(0);
        holdingsSheet.getRange(r + 1, 9).setValue(0);
      }
    }
  }

  if (movedCents > 0) {
    const newP4TotalUsd = fromCents(existingP4Cents + movedCents);
    if (cashP4RowNum > 0) {
      holdingsSheet.getRange(cashP4RowNum, 6).setValue(newP4TotalUsd);
      holdingsSheet.getRange(cashP4RowNum, 9).setValue(newP4TotalUsd);
    } else if (typeof _upsertCashBucketRow === 'function') {
      _upsertCashBucketRow(holdingsSheet, accountMeta, 'CASH_P4', 'CASH_P4', newP4TotalUsd, 'PHASE4_TRANCHE');
    }
  }

  let reclassifiedCount = 0;
  const flippedIds = [];
  if (txnsSheet && typeof txnsSheet.getLastRow === 'function' && txnsSheet.getLastRow() >= 4) {
    const tData = txnsSheet.getDataRange().getValues();
    const nowMs = Date.now();
    for (let r = 3; r < tData.length; r++) {
      const txnId = String(tData[r][0] || '').trim();
      const rowAcct = String(tData[r][2] || '').trim();
      const rowType = String(tData[r][4] || '').trim();
      if (!txnId || rowAcct !== accountId || rowType !== 'DEP_CONTRIB') continue;
      const rawDt = tData[r][1];
      const dtObj = rawDt instanceof Date ? rawDt : new Date(String(rawDt || '').slice(0, 10) + 'T12:00:00Z');
      const dSince = !isNaN(dtObj.getTime()) ? Math.floor((nowMs - dtObj.getTime()) / 86400000) : 0;
      if (dSince <= 14) {
        txnsSheet.getRange(r + 1, 5, 1, 2).setValues([['ROLLOVER_XFER', 'CASH_P4']]);
        txnsSheet.getRange(r + 1, 11).setValue('');
        reclassifiedCount++;
        flippedIds.push(txnId);
      }
    }
  }

  const useProps = !__POS_UNIT_TEST_ISOLATION__ && p.useScriptProps !== false &&
    typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties && flippedIds.length > 0;
  if (useProps) {
    try {
      const props = PropertiesService.getScriptProperties();
      let map = {};
      const raw = props.getProperty('RECONCILED_SALES_BY_TXN_JSON');
      if (raw) map = JSON.parse(raw) || {};
      const nowIso = new Date().toISOString();
      for (const id of flippedIds) {
        map[id] = { txnType: 'ROLLOVER_XFER', ticker: 'CASH_P4', parkedAt: nowIso };
      }
      props.setProperty('RECONCILED_SALES_BY_TXN_JSON', JSON.stringify(map));
    } catch (e) { }
  }

  const movedUsd = fromCents(movedCents);
  if (govSheet && (movedUsd > 0 || reclassifiedCount > 0) && typeof _getNextDecisionLogRow === 'function') {
    try {
      const nextR = _getNextDecisionLogRow(govSheet);
      const todayStr = new Date().toISOString().slice(0, 10);
      govSheet.getRange(nextR, 1, 1, 7).setValues([[
        `LOG_PARK_${nextR}`,
        todayStr,
        'CASH_PARKED_FOR_WAVE',
        `Parked $${movedUsd.toFixed(2)} in ${accountId} into CASH_P4 Staged Wave reserve (reclassified ${reclassifiedCount} deposit clock row(s) -> ROLLOVER_XFER).`,
        '',
        '',
        'Today Panel (Park for Next Wave)'
      ]]);
    } catch (e) { }
  }

  const rawSummary = (movedUsd > 0 || reclassifiedCount > 0)
    ? `[PARKED] Moved $${movedUsd.toFixed(2)} in ${accountId} to Staged Wave Reserve (CASH_P4) and cleared ${reclassifiedCount} immediate buy prompt(s).`
    : `No non-wave CASH_CONTRIB / CASH_SETTLE balance found to park in ${accountId}.`;
  const summary = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(rawSummary) : rawSummary;

  return {
    ok: movedUsd > 0 || reclassifiedCount > 0,
    accountId,
    movedUsd,
    reclassifiedCount,
    summary
  };
}

// =========================================================================
// ENH-B4: SYSTEM HEALTH & DATA-FRESHNESS MONITOR
// ENH-B2: INDEPENDENT MONTHLY CASH & SHARE RECONCILIATION ENGINE
// ENH-B7: WEEKLY ZERO-PII WORKBOOK JSON BACKUP & RETENTION PRUNER
// =========================================================================

/**
 * Evaluates end-to-end operational health across SimpleFIN freshness, SpecID cadence,
 * reconciliation integrity, project triggers, and weekly backup freshness (ENH-B4).
 * Pure & testable: accepts overrides for props, now, accountsData, reconciliationResult, triggers.
 */
function evaluateSystemHealthStatus(params) {
  const p = params || {};
  const now = p.now ? new Date(p.now) : new Date();
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);

  let propsMap = {};
  if (p.props && typeof p.props === 'object' && typeof p.props.getProperty !== 'function') {
    propsMap = p.props;
  } else if (!__POS_UNIT_TEST_ISOLATION__) {
    try {
      const sp = (p.props && typeof p.props.getProperties === 'function')
        ? p.props
        : (typeof PropertiesService !== 'undefined' ? PropertiesService.getScriptProperties() : null);
      if (sp && typeof sp.getProperties === 'function') {
        propsMap = sp.getProperties() || {};
      } else if (sp && typeof sp.getProperty === 'function') {
        propsMap = {
          LAST_SYNC_TIMESTAMP: sp.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.LAST_SYNC_TIMESTAMP),
          LAST_SYNC_ERROR: sp.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.LAST_SYNC_ERROR),
          LAST_SPECID_AUDIT_DATE: sp.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.LAST_SPECID_AUDIT_DATE),
          LAST_BACKUP_TIMESTAMP: sp.getProperty('LAST_BACKUP_TIMESTAMP'),
          DRIVE_BACKUP_FOLDER_ID: sp.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.DRIVE_BACKUP_FOLDER_ID),
          RECON_BLOCK_ACTIVE: sp.getProperty('RECON_BLOCK_ACTIVE'),
          LAST_RECON_AUDIT_JSON: sp.getProperty('LAST_RECON_AUDIT_JSON')
        };
      }
    } catch (e) { }
  }

  let accountsData = p.accountsData || null;
  if (!accountsData && ss) {
    const acctSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
    if (acctSheet && acctSheet.getLastRow() >= 4) {
      // Include header rows 1..3 so getSpecIdAuditStatus r = 3..end indexing matches Tab 02 row 4+
      accountsData = acctSheet.getDataRange().getValues();
    }
  }

  let holdingsMismatchCount = typeof p.holdingsMismatchCount === 'number' ? p.holdingsMismatchCount : 0;
  const mismatchPosSet = new Set();
  if (typeof p.holdingsMismatchCount !== 'number' && ss) {
    const hSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
    if (hSheet && hSheet.getLastRow() >= 4) {
      const hRows = hSheet.getRange(4, 1, hSheet.getLastRow() - 3, 19).getValues();
      for (const r of hRows) {
        const tkr = String(r[3] || '').trim().toUpperCase();
        const acctId = String(r[1] || '').trim();
        if (
          String(r[18] || '').trim() === 'SHARE_MISMATCH_ALERT' &&
          normalizeTaxBucket(r[2]) === 'Taxable' &&
          (typeof isCorePolicyTicker !== 'function' || isCorePolicyTicker(tkr))
        ) {
          mismatchPosSet.add(`${acctId || 'TAXABLE'} ${tkr}`);
        }
      }
      holdingsMismatchCount = mismatchPosSet.size;
    }
  }

  const checks = [];

  // 1. SimpleFIN Sync Freshness & Last Sync Error
  const lastSyncIso = String(propsMap[CONFIG.INGESTION.SCRIPT_PROPS.LAST_SYNC_TIMESTAMP] || '').trim();
  const lastSyncErr = String(propsMap[CONFIG.INGESTION.SCRIPT_PROPS.LAST_SYNC_ERROR] || '').trim();
  let syncAgeHours = null;
  if (lastSyncIso) {
    const dtSync = new Date(lastSyncIso);
    if (!isNaN(dtSync.getTime())) {
      syncAgeHours = Math.max(0, (now.getTime() - dtSync.getTime()) / 3600000);
    }
  }
  let syncStatus = 'OK';
  let syncDetail = syncAgeHours !== null ? `${syncAgeHours.toFixed(1)}h ago (${lastSyncIso.slice(0, 16)})` : 'Never synced';
  if (lastSyncErr) {
    syncStatus = 'CRITICAL';
    syncDetail = `SYNC ERROR: ${scrubRawAccountNumbersInText(lastSyncErr).slice(0, 120)}`;
  } else if (syncAgeHours === null || syncAgeHours > 72) {
    syncStatus = 'CRITICAL';
    syncDetail = syncAgeHours === null ? 'No recorded SimpleFIN sync timestamp' : `Stale sync (${syncAgeHours.toFixed(1)}h > 72h limit)`;
  } else if (syncAgeHours > 36) {
    syncStatus = 'WARN';
    syncDetail = `Delayed sync (${syncAgeHours.toFixed(1)}h > 36h target)`;
  }
  checks.push({ id: 'HLTH-01', name: 'SimpleFIN Sync Freshness', status: syncStatus, metric: syncDetail, target: '<= 36h & 0 errors' });

  // 2. Taxable 90d SpecID Audit Cadence
  const specId = (typeof getSpecIdAuditStatus === 'function')
    ? getSpecIdAuditStatus(propsMap, now, accountsData)
    : { status: 'OK', isBlocked: false, daysSinceAudit: 0, daysRemaining: 90, reason: '' };
  let specStatus = 'OK';
  if (specId.isBlocked) specStatus = 'CRITICAL';
  else if (specId.daysSinceAudit >= 75) specStatus = 'WARN';
  const specLabel = specId.isBlocked ? 'BLOCKED' : (specId.daysSinceAudit >= 75 ? 'DUE_SOON' : 'VERIFIED');
  checks.push({
    id: 'HLTH-02',
    name: '90d SpecID Disposal Verification',
    status: specStatus,
    metric: `${specLabel} (${specId.daysSinceAudit !== null ? specId.daysSinceAudit + 'd elapsed; last ' + (specId.lastAuditDate || 'NEVER') : 'never audited'})`,
    target: '<= 90d (Confirm brokerage SpecID settings)'
  });

  // 3. Cash & Share Reconciliation Integrity (ENH-B2)
  let reconMeta = p.reconciliationResult || null;
  if (!reconMeta && propsMap.LAST_RECON_AUDIT_JSON) {
    try { reconMeta = JSON.parse(propsMap.LAST_RECON_AUDIT_JSON); } catch (e) { }
  }
  const reconBlocked = Boolean(
    (reconMeta && reconMeta.reconBlockActive) ||
    String(propsMap.RECON_BLOCK_ACTIVE || '').toLowerCase() === 'true' ||
    holdingsMismatchCount > 0
  );
  let reconAgeDays = null;
  if (reconMeta && reconMeta.checkedAt) {
    const dtR = new Date(reconMeta.checkedAt);
    if (!isNaN(dtR.getTime())) {
      reconAgeDays = Math.max(0, (now.getTime() - dtR.getTime()) / 86400000);
    }
  }
  let reconStatus = 'OK';
  let reconMetric = 'PASS (0 discrepancies)';
  if (reconBlocked) {
    reconStatus = 'CRITICAL';
    const dCount = (reconMeta && reconMeta.discrepancyCount) ? reconMeta.discrepancyCount : holdingsMismatchCount;
    const posList = (reconMeta && Array.isArray(reconMeta.affectedPositions) && reconMeta.affectedPositions.length > 0)
      ? reconMeta.affectedPositions
      : Array.from(mismatchPosSet);
    const posNote = posList.length > 0 ? `: ${posList.slice(0, 4).join(', ')}` : '';
    reconMetric = `DISCREPANCY BLOCK (${dCount} position(s)${posNote})`;
  } else if (reconAgeDays === null || reconAgeDays > 35) {
    reconStatus = 'WARN';
    reconMetric = reconAgeDays === null ? 'No audit logged (System health & backup)' : `Due (${reconAgeDays.toFixed(0)}d > 35d)`;
  } else {
    reconMetric = `PASS (${reconAgeDays.toFixed(1)}d ago)`;
  }
  checks.push({ id: 'HLTH-03', name: 'Cash & Share Reconciliation', status: reconStatus, metric: reconMetric, target: '0 mismatches / <= 35d' });

  // 4. Weekly Workbook Backup Snapshot (ENH-B7)
  const lastBackupIso = String(propsMap.LAST_BACKUP_TIMESTAMP || '').trim();
  const backupFolderId = String(propsMap[CONFIG.INGESTION.SCRIPT_PROPS.DRIVE_BACKUP_FOLDER_ID] || '').trim();
  let backupAgeDays = null;
  if (lastBackupIso) {
    const dtB = new Date(lastBackupIso);
    if (!isNaN(dtB.getTime())) {
      backupAgeDays = Math.max(0, (now.getTime() - dtB.getTime()) / 86400000);
    }
  }
  let backupStatus = 'OK';
  let backupMetric = backupAgeDays !== null ? `${backupAgeDays.toFixed(1)}d ago` : 'Not yet backed up';
  if (!backupFolderId && backupAgeDays === null) {
    backupStatus = 'WARN';
    backupMetric = 'Folder ID not set (DRIVE_BACKUP_FOLDER_ID)';
  } else if (backupAgeDays === null || backupAgeDays > 10) {
    backupStatus = 'WARN';
    backupMetric = backupAgeDays === null ? 'No backup recorded (System health & backup)' : `Overdue (${backupAgeDays.toFixed(1)}d > 10d)`;
  }
  checks.push({ id: 'HLTH-04', name: 'Weekly Zero-PII JSON Backup', status: backupStatus, metric: backupMetric, target: '<= 7d Sunday 05:00 ET' });

  // 5. Automation Triggers Installed
  let triggerNames = Array.isArray(p.installedTriggerHandlers) ? p.installedTriggerHandlers.slice() : null;
  if (!triggerNames && !__POS_UNIT_TEST_ISOLATION__ && typeof ScriptApp !== 'undefined' && ScriptApp.getProjectTriggers) {
    try {
      triggerNames = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction());
    } catch (e) { triggerNames = null; }
  }
  const requiredTriggers = ['runSimpleFinSync', 'runDailyStagedDeploymentReminderCheck', 'processCustodianLotDrops', 'runWeeklyWorkbookBackup'];
  let trigStatus = 'OK';
  let trigMetric = '4/4 Triggers Active';
  if (!triggerNames) {
    trigStatus = 'OK';
    trigMetric = 'Headless / Trigger check deferred';
  } else {
    const missing = requiredTriggers.filter(fn => !triggerNames.includes(fn));
    if (missing.length > 0) {
      trigStatus = 'WARN';
      trigMetric = `Missing ${missing.length}: ${missing.join(', ')}`;
    }
  }
  checks.push({ id: 'HLTH-05', name: 'Scheduled Trigger Watchdog', status: trigStatus, metric: trigMetric, target: '4/4 Installed (Settings -> Install triggers)' });

  let overallStatus = 'OK';
  if (checks.some(c => c.status === 'CRITICAL')) overallStatus = 'CRITICAL';
  else if (checks.some(c => c.status === 'WARN')) overallStatus = 'WARN';

  const bannerBadge = overallStatus === 'CRITICAL' ? 'RED' : (overallStatus === 'WARN' ? 'AMBER' : 'GREEN');
  return {
    status: overallStatus,
    bannerBadge,
    syncBlockedError: Boolean(lastSyncErr),
    reconBlocked,
    specIdBlocked: Boolean(specId.isBlocked),
    syncAgeHours,
    checkedAt: now.toISOString(),
    checks,
    summary: `System Health: ${overallStatus} [${bannerBadge}] — ` + checks.map(c => `${c.id}:${c.status}`).join(' | ')
  };
}

/**
 * Independent Cash & Share Reconciliation Engine (ENH-B2).
 * Cross-checks Tab 02 reported account balances and Tab 03 security/cash totals (and optional SimpleFIN account payloads).
 * When discrepancies exist, raises reconBlockActive so validateTradeTicketBundle blocks Taxable SELL orders until resolved.
 */
function runIndependentReconciliation(params) {
  const p = params || {};
  const now = p.now ? new Date(p.now) : new Date();
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const cashTol = typeof p.cashToleranceUsd === 'number' ? p.cashToleranceUsd : 5.0;
  const shareTol = typeof p.shareTolerance === 'number' ? p.shareTolerance : 0.0001;

  // Load Accounts
  let accountsRows = Array.isArray(p.accountsData) ? p.accountsData : [];
  if (!accountsRows.length && ss) {
    const acctSheet = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
    if (acctSheet && acctSheet.getLastRow() >= 4) {
      accountsRows = acctSheet.getRange(4, 1, acctSheet.getLastRow() - 3, 18).getValues();
    }
  }
  const activeAccounts = {};
  for (const r of accountsRows) {
    const id = String(r[0] || '').trim();
    if (!id) continue;
    const status = String(r[14] || 'Active').trim().toUpperCase();
    if (status === 'INACTIVE' || status === 'CLOSED') continue;
    const taxBucket = (r.length > 6 && typeof r[6] === 'string' && r[6].trim())
      ? r[6].trim()
      : String(r[2] || '').trim();
    activeAccounts[id] = {
      accountId: id,
      taxBucket,
      purpose: String(r[1] || '').trim(),
      reportedBalance: parseFloat(r[7]) || 0,
      reportedCash: r[17] !== undefined && r[17] !== '' && !isNaN(parseFloat(r[17])) ? parseFloat(r[17]) : null
    };
  }

  // Load Holdings & Lots
  let holdingsRows = Array.isArray(p.holdingsData) ? p.holdingsData : [];
  if (!holdingsRows.length && ss) {
    const hSheet = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
    if (hSheet && hSheet.getLastRow() >= 4) {
      holdingsRows = hSheet.getRange(4, 1, hSheet.getLastRow() - 3, 19).getValues();
    }
  }

  const sharesByAcctTicker = {};
  const lotCashByAcct = {};
  const lotTotalMvByAcct = {};
  const flaggedAcctTickers = new Map();

  for (const r of holdingsRows) {
    const acctId = String(r[1] || '').trim();
    const assetClass = String(r[2] || '').trim();
    const ticker = String(r[3] || '').trim().toUpperCase();
    const shares = parseFloat(r[5]) || 0;
    const mv = parseFloat(r[7]) || 0;
    const flagS = String(r[18] || '').trim();
    if (!acctId || !ticker) continue;

    const isCoreTaxable = normalizeTaxBucket(assetClass) === 'Taxable' &&
      (typeof isCorePolicyTicker !== 'function' || isCorePolicyTicker(ticker));
    if (flagS === 'SHARE_MISMATCH_ALERT' && isCoreTaxable) {
      const flagKey = `${acctId}::${ticker}`;
      const existing = flaggedAcctTickers.get(flagKey);
      flaggedAcctTickers.set(flagKey, {
        accountId: acctId,
        ticker,
        flaggedLotRows: existing ? (existing.flaggedLotRows + 1) : 1
      });
    }

    lotTotalMvByAcct[acctId] = (lotTotalMvByAcct[acctId] || 0) + mv;
    if (assetClass === 'Excluded_Satellite') continue;

    if (_isCashEquivalentTicker(ticker) || assetClass === 'Cash_Reserve') {
      lotCashByAcct[acctId] = (lotCashByAcct[acctId] || 0) + mv;
    } else if (shares > 0) {
      const k = `${acctId}::${ticker}`;
      sharesByAcctTicker[k] = (sharesByAcctTicker[k] || 0) + shares;
    }
  }

  const cashDiscrepancies = [];
  const shareDiscrepancies = [];
  const driftRecordedKeys = new Set();

  // Check explicit expectedCashByAccount or SimpleFIN payload cash/shares
  const expectedCashMap = p.expectedCashByAccount || {};
  const sfList = Array.isArray(p.simpleFinAccounts) ? p.simpleFinAccounts : [];

  // Map SimpleFIN accounts if supplied (supports raw SimpleFIN accounts or { accountMeta, sfAccount } wrappers)
  const sfMatchedAccts = {};
  for (const entry of sfList) {
    const sf = (entry && entry.sfAccount) ? entry.sfAccount : entry;
    if (!sf) continue;
    const acctId = (entry && entry.accountMeta && entry.accountMeta.accountId) || sf.matchedAccountId || sf.accountId || sf.id;
    if (!acctId || !activeAccounts[acctId]) continue;
    sfMatchedAccts[acctId] = sf;

    const acctIsTaxable = normalizeTaxBucket(activeAccounts[acctId].taxBucket) === 'Taxable';
    let sfSecCash = 0;
    let sfSecMv = 0;
    const sfHoldings = Array.isArray(sf.holdings) ? sf.holdings : [];
    for (const h of sfHoldings) {
      const tkr = String(h.symbol || h.ticker || '').trim().toUpperCase().replace(/\*+$/g, '');
      const sh = parseFloat(h.shares) || 0;
      const hMv = parseFloat(h.market_value) || 0;
      if (_isCashEquivalentTicker(tkr)) {
        sfSecCash += hMv;
      } else if (tkr && sh > 0) {
        sfSecMv += hMv;
        // Taxable satellite positions roll up into Excluded_Satellite (SATELLITE_SLEEVE) rather than individual tickers
        if (acctIsTaxable && typeof isCorePolicyTicker === 'function' && !isCorePolicyTicker(tkr)) {
          continue;
        }
        const driftKey = `${acctId}::${tkr}`;
        const ledgerSh = sharesByAcctTicker[driftKey] || 0;
        if (Math.abs(ledgerSh - sh) > shareTol && !driftRecordedKeys.has(driftKey)) {
          driftRecordedKeys.add(driftKey);
          const flaggedMeta = flaggedAcctTickers.get(driftKey);
          shareDiscrepancies.push({
            accountId: acctId,
            ticker: tkr,
            ledgerShares: Number(ledgerSh.toFixed(4)),
            externalShares: Number(sh.toFixed(4)),
            diffShares: Number((ledgerSh - sh).toFixed(4)),
            flaggedLotRows: flaggedMeta ? flaggedMeta.flaggedLotRows : 0,
            issue: 'SHARE_COUNT_DRIFT'
          });
        }
      }
    }
    const sfBal = sf.balance !== undefined && sf.balance !== '' ? parseFloat(sf.balance) : NaN;
    if (!isNaN(sfBal)) {
      const impliedCash = Math.max(0, sfBal - sfSecMv);
      const acctCash = expectedCashMap[acctId] !== undefined
        ? parseFloat(expectedCashMap[acctId])
        : (activeAccounts[acctId].reportedCash !== null ? activeAccounts[acctId].reportedCash : (lotCashByAcct[acctId] || 0));
      if (sfHoldings.length > 0 && Math.abs(acctCash - impliedCash) > cashTol && Math.abs((lotTotalMvByAcct[acctId] || 0) - sfBal) > cashTol) {
        cashDiscrepancies.push({
          accountId: acctId,
          ledgerCash: Number(acctCash.toFixed(2)),
          externalCash: Number(impliedCash.toFixed(2)),
          diffUsd: Number((acctCash - impliedCash).toFixed(2)),
          issue: 'SIMPLEFIN_CASH_DRIFT'
        });
      }
    }
  }

  // Also check explicit expectedCashByAccount & Tab 02 reportedCash vs Tab 03 CASH lots
  for (const acctId of Object.keys(activeAccounts)) {
    const acct = activeAccounts[acctId];
    const ledgerCash = lotCashByAcct[acctId] || 0;
    if (expectedCashMap[acctId] !== undefined) {
      const expCash = parseFloat(expectedCashMap[acctId]) || 0;
      if (Math.abs(ledgerCash - expCash) > cashTol) {
        cashDiscrepancies.push({
          accountId: acctId,
          ledgerCash: Number(ledgerCash.toFixed(2)),
          externalCash: Number(expCash.toFixed(2)),
          diffUsd: Number((ledgerCash - expCash).toFixed(2)),
          issue: 'CASH_RESERVE_DRIFT'
        });
      }
    } else if (acct.reportedCash !== null && Math.abs(ledgerCash - acct.reportedCash) > cashTol) {
      cashDiscrepancies.push({
        accountId: acctId,
        ledgerCash: Number(ledgerCash.toFixed(2)),
        externalCash: Number(acct.reportedCash.toFixed(2)),
        diffUsd: Number((ledgerCash - acct.reportedCash).toFixed(2)),
        issue: 'TAB02_VS_TAB03_CASH_DRIFT'
      });
    }
  }

  // Optional expectedSharesMap check (for explicit independent verification / tests)
  if (p.expectedSharesMap && typeof p.expectedSharesMap === 'object') {
    for (const key of Object.keys(p.expectedSharesMap)) {
      const expSh = parseFloat(p.expectedSharesMap[key]) || 0;
      const ledgerSh = sharesByAcctTicker[key] || 0;
      if (Math.abs(ledgerSh - expSh) > shareTol && !driftRecordedKeys.has(key)) {
        driftRecordedKeys.add(key);
        const parts = key.split('::');
        const flaggedMeta = flaggedAcctTickers.get(key);
        shareDiscrepancies.push({
          accountId: parts[0] || '',
          ticker: parts[1] || key,
          ledgerShares: Number(ledgerSh.toFixed(4)),
          externalShares: Number(expSh.toFixed(4)),
          diffShares: Number((ledgerSh - expSh).toFixed(4)),
          flaggedLotRows: flaggedMeta ? flaggedMeta.flaggedLotRows : 0,
          issue: 'INDEPENDENT_SHARE_DRIFT'
        });
      }
    }
  }

  // Include any remaining Tab 03 SHARE_MISMATCH_ALERT position once per account+ticker if SimpleFIN drift wasn't already logged
  for (const flagKey of flaggedAcctTickers.keys()) {
    if (driftRecordedKeys.has(flagKey)) continue;
    const item = flaggedAcctTickers.get(flagKey);
    shareDiscrepancies.push({
      accountId: item.accountId,
      ticker: item.ticker,
      ledgerShares: Number((sharesByAcctTicker[flagKey] || 0).toFixed(4)),
      flaggedLotRows: item.flaggedLotRows,
      issue: 'SHARE_MISMATCH_ALERT_IN_TAB_03'
    });
  }

  const detailLines = [];
  for (const d of shareDiscrepancies) {
    if (d.externalShares !== undefined) {
      const sign = d.diffShares > 0 ? '+' : '';
      const lotNote = d.flaggedLotRows > 1 ? ` [${d.flaggedLotRows} lot rows flagged]` : '';
      detailLines.push(`• [SHARE] ${d.accountId} | ${d.ticker}: Tab 03 = ${d.ledgerShares} sh vs SimpleFIN = ${d.externalShares} sh (Delta ${sign}${d.diffShares} sh)${lotNote}`);
    } else {
      detailLines.push(`• [SHARE] ${d.accountId} | ${d.ticker}: Tab 03 = ${d.ledgerShares} sh (${d.flaggedLotRows || 1} lot row(s) flagged — drop fresh Lot CSV)`);
    }
  }
  for (const c of cashDiscrepancies) {
    const sign = c.diffUsd > 0 ? '+' : '';
    detailLines.push(`• [CASH] ${c.accountId}: Tab 03 = $${c.ledgerCash.toFixed(2)} vs Expected = $${c.externalCash.toFixed(2)} (Delta ${sign}$${c.diffUsd.toFixed(2)})`);
  }

  const affectedPositions = shareDiscrepancies
    .map(d => `${d.accountId} ${d.ticker}`)
    .concat(cashDiscrepancies.map(c => `${c.accountId} CASH`));

  const discrepancyCount = cashDiscrepancies.length + shareDiscrepancies.length;
  const reconBlockActive = discrepancyCount > 0;
  const status = reconBlockActive ? 'DISCREPANCY' : 'PASS';
  const summary = reconBlockActive
    ? `DISCREPANCY (${cashDiscrepancies.length} cash, ${shareDiscrepancies.length} share position(s)${affectedPositions.length ? ': ' + affectedPositions.slice(0, 4).join(', ') : ''}) — Taxable SELL blocked pending review.`
    : `PASS — 0 cash & 0 share discrepancies across ${Object.keys(activeAccounts).length} active accounts.`;

  const result = {
    status,
    reconBlockActive,
    cashDiscrepancies,
    shareDiscrepancies,
    detailLines,
    affectedPositions,
    discrepancyCount,
    checkedAccountCount: Object.keys(activeAccounts).length,
    checkedAt: now.toISOString(),
    summary
  };

  if (p.persistProps !== false && !__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try {
      const props = PropertiesService.getScriptProperties();
      props.setProperty('RECON_BLOCK_ACTIVE', reconBlockActive ? 'true' : 'false');
      props.setProperty('LAST_RECON_AUDIT_JSON', JSON.stringify({
        status,
        reconBlockActive,
        discrepancyCount,
        affectedPositions,
        checkedAt: result.checkedAt,
        summary
      }));
    } catch (e) { }
  }

  if (ss && (reconBlockActive || p.logAlways === true)) {
    const govSheet = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
    if (govSheet && typeof _getNextDecisionLogRow === 'function') {
      const nextR = _getNextDecisionLogRow(govSheet);
      govSheet.getRange(nextR, 1, 1, 7).setValues([[
        `LOG_RECON_AUDIT_${nextR}`,
        now.toISOString().slice(0, 10),
        'RECONCILIATION_AUDIT',
        `[RECON:${status}] ${summary}`,
        '',
        '',
        'Reconciliation Engine (System health & backup)'
      ]]);
    }
  }

  return result;
}

/**
 * Builds a deterministic Zero-PII JSON snapshot of the Portfolio OS workbook (ENH-B7).
 * Strips/masks raw account numbers and never exports secret properties like SIMPLEFIN_ACCESS_URL.
 */
function buildWorkbookBackupPayload(params) {
  const p = params || {};
  const now = p.now ? new Date(p.now) : new Date();
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);

  const rawPolicy = p.policyParams || ((typeof loadPolicyParams === 'function') ? loadPolicyParams(ss) : {});
  const policyParams = Object.assign({}, rawPolicy);
  if (policyParams.NOTIFICATION_EMAIL) policyParams.NOTIFICATION_EMAIL = '[REDACTED_EMAIL]';

  const scrubCellText = (rawStr) => {
    let s = typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(rawStr) : rawStr;
    s = s.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]');
    s = s.replace(/\bACT-[0-9a-fA-F-]{8,}\b/g, 'REDACTED');
    s = s.replace(/\b\d{3}-\d{2}-\d{4}\b/g, 'XXX-XX-XXXX');
    s = s.replace(/\b[A-Z]?\d{8,12}\b/g, (m) => `****${m.slice(-4)}`);
    return s;
  };

  const sanitizeMatrix = (rows, accountColIdx, ownerColIdx, sfUuidColIdx) => {
    return (rows || []).map(r => r.map((cell, cIdx) => {
      if (cell instanceof Date) return cell.toISOString().slice(0, 10);
      const s = String(cell === null || cell === undefined ? '' : cell);
      if (accountColIdx !== undefined && cIdx === accountColIdx && s) {
        return typeof maskAccountSuffix === 'function' ? maskAccountSuffix(s, '') : '****';
      }
      if (ownerColIdx !== undefined && cIdx === ownerColIdx && s) {
        return /^(Joint|Partners.*)$/i.test(s.trim()) ? s.trim() : 'HOUSEHOLD_MEMBER';
      }
      if (sfUuidColIdx !== undefined && cIdx === sfUuidColIdx && s) {
        return 'REDACTED';
      }
      return scrubCellText(s);
    }));
  };

  let accounts = [];
  let holdingsLots = [];
  let transactions = [];
  let governanceLogs = [];
  let stagedPlanSnapshot = [];

  if (ss) {
    const readRange = (tabName, startRow, numCols) => {
      const sh = ss.getSheetByName(tabName);
      if (!sh || sh.getLastRow() < startRow) return [];
      return sh.getRange(startRow, 1, sh.getLastRow() - startRow + 1, numCols).getValues();
    };
    // 02_Accounts_Master: Col D (idx 3) = Account_Number, Col E (idx 4) = Owner, Col O (idx 14) = SimpleFIN_Account_ID
    accounts = sanitizeMatrix(readRange(CONFIG.TABS.ACCOUNTS_MASTER, 4, 18), 3, 4, 14);
    holdingsLots = sanitizeMatrix(readRange(CONFIG.TABS.HOLDINGS_LOTS, 4, 24));
    transactions = sanitizeMatrix(readRange(CONFIG.TABS.TRANSACTIONS_61D, 4, 14));
    governanceLogs = sanitizeMatrix(readRange(CONFIG.TABS.GOVERNANCE_DECISION_LOG, 4, 7));
    stagedPlanSnapshot = sanitizeMatrix(readRange(CONFIG.TABS.STAGED_DEPLOYMENT_PLAN, 1, 6));
  } else {
    accounts = sanitizeMatrix(p.accountsData || [], 3, 4, 14);
    holdingsLots = sanitizeMatrix(p.holdingsData || []);
    transactions = sanitizeMatrix(p.txnsData || []);
    governanceLogs = sanitizeMatrix(p.govData || []);
  }

  // Whitelist non-secret ScriptProperties metadata only (explicitly exclude SIMPLEFIN_ACCESS_URL, LOCAL_HOUSEHOLD_JSON, emails, UUIDs)
  const propsMeta = {};
  try {
    const rawProps = p.props && typeof p.props === 'object' && typeof p.props.getProperty !== 'function'
      ? p.props
      : (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined' ? PropertiesService.getScriptProperties().getProperties() : {});
    const blockedKeys = new Set([
      CONFIG.INGESTION.SCRIPT_PROPS.SIMPLEFIN_ACCESS_URL,
      'LOCAL_HOUSEHOLD_JSON',
      'BENEFICIARY_REGISTRY_JSON',
      'MOBILE_CHECKIN_TOKEN'
    ]);
    for (const k of Object.keys(rawProps || {})) {
      if (blockedKeys.has(k) || /ACCESS_URL|SECRET|TOKEN|PASSWORD|KEY|LOCAL_HOUSEHOLD|BENEFICIARY|AI_CHAT_HISTORY/i.test(k)) continue;
      propsMeta[k] = scrubCellText(String(rawProps[k] || ''));
    }
  } catch (e) { }

  const body = {
    schema: 'FinSME_Workbook_Snapshot_v1',
    engineVersion: CONFIG.VERSION,
    policyVersion: CONFIG.POLICY_VERSION,
    exportedAt: now.toISOString(),
    zeroPiiVerified: true,
    policyParams,
    accounts,
    holdingsLots,
    transactions,
    governanceLogs,
    stagedPlanSnapshot,
    scriptPropsMeta: propsMeta
  };

  const sha256 = typeof computeAuditSha256 === 'function' ? computeAuditSha256(body) : '';
  const serialized = JSON.stringify({ ...body, sha256 }, null, 2);
  const leakScan = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(serialized) : { clean: true, leakCount: 0, findings: [] };

  return {
    fileName: `Portfolio_OS_Backup_${now.toISOString().slice(0, 10)}_${now.toISOString().slice(11, 19).replace(/:/g, '')}.json`,
    sha256,
    zeroPiiClean: leakScan.clean,
    leakScan,
    payloadJson: serialized,
    snapshot: body
  };
}

/**
 * Pure retention-pruning selector (ENH-B7): keeps the newest `keepCount` backup JSON files
 * sorted descending by `createdAtIso` (tiebroken descending by `name`) and marks older ones to prune.
 */
function selectBackupsToPrune(files, keepCount) {
  const limit = Math.max(1, parseInt(keepCount, 10) || 12);
  const candidates = (files || [])
    .filter(f => f && /^Portfolio_OS_Backup_.*\.json$/i.test(String(f.name || '')))
    .slice()
    .sort((a, b) => {
      const ta = String(a.createdAtIso || a.modifiedTime || '');
      const tb = String(b.createdAtIso || b.modifiedTime || '');
      if (tb !== ta) return tb.localeCompare(ta);
      return String(b.name || '').localeCompare(String(a.name || ''));
    });

  return {
    keepCount: limit,
    totalCount: candidates.length,
    keep: candidates.slice(0, limit),
    prune: candidates.slice(limit)
  };
}

/**
 * Writes a Zero-PII JSON snapshot of the workbook to DRIVE_BACKUP_FOLDER_ID and prunes old snapshots > BACKUP_RETENTION_COUNT.
 */
function runWeeklyWorkbookBackup(options) {
  const opts = options || {};
  const now = opts.now ? new Date(opts.now) : new Date();
  const ss = opts.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const props = (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') ? PropertiesService.getScriptProperties() : null;
  const paramsMap = (typeof loadPolicyParams === 'function') ? loadPolicyParams(ss, opts.policyOverrides) : {};
  const keepCount = (typeof getPolicyParam === 'function')
    ? parseInt(getPolicyParam(paramsMap, 'BACKUP_RETENTION_COUNT', 12), 10) || 12
    : 12;

  const built = buildWorkbookBackupPayload({ ss, now, policyParams: paramsMap, props: opts.props });
  if (!built.zeroPiiClean) {
    throw new Error(`Weekly backup aborted: Zero-PII sanitizer detected ${built.leakScan.leakCount} leak(s).`);
  }

  let folderId = opts.folderId || '';
  if (!folderId && props) {
    folderId = String(props.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.DRIVE_BACKUP_FOLDER_ID) || '').trim();
  }
  if (!folderId && props) {
    folderId = String(props.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.DRIVE_ARCHIVE_FOLDER_ID) || '').trim();
  }

  let savedFileId = 'DRY_RUN';
  let prunedNames = [];

  if (!opts.dryRun && typeof DriveApp !== 'undefined') {
    if (!folderId) {
      return {
        ok: false,
        skippedReason: 'MISSING_DRIVE_BACKUP_FOLDER_ID',
        fileName: built.fileName,
        sha256: built.sha256,
        zeroPiiClean: built.zeroPiiClean,
        prunedCount: 0,
        prunedNames: []
      };
    }
    const folder = DriveApp.getFolderById(folderId);
    const created = folder.createFile(built.fileName, built.payloadJson, 'application/json');
    savedFileId = created.getId();

    const iter = folder.getFiles();
    const existing = [];
    while (iter.hasNext()) {
      const f = iter.next();
      existing.push({
        id: f.getId(),
        name: f.getName(),
        createdAtIso: f.getDateCreated ? f.getDateCreated().toISOString() : '',
        _fileRef: f
      });
    }
    const plan = selectBackupsToPrune(existing, keepCount);
    for (const pFile of plan.prune) {
      if (pFile._fileRef && pFile._fileRef.setTrashed) {
        pFile._fileRef.setTrashed(true);
        prunedNames.push(pFile.name);
      }
    }
  }

  if (!opts.dryRun && props) {
    props.setProperty('LAST_BACKUP_TIMESTAMP', now.toISOString());
  }

  if (!opts.dryRun && ss) {
    const govSheet = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
    if (govSheet && typeof _getNextDecisionLogRow === 'function') {
      const nextR = _getNextDecisionLogRow(govSheet);
      govSheet.getRange(nextR, 1, 1, 7).setValues([[
        `LOG_BACKUP_${nextR}`,
        now.toISOString().slice(0, 10),
        'WEEKLY_BACKUP_SNAPSHOT',
        `Saved Zero-PII snapshot ${built.fileName} (SHA-256 ${built.sha256.slice(0, 12)}..., retained <= ${keepCount}, pruned ${prunedNames.length}).`,
        '',
        '',
        'Weekly Backup Watchdog'
      ]]);
    }
  }

  return {
    ok: true,
    fileId: savedFileId,
    fileName: built.fileName,
    sha256: built.sha256,
    zeroPiiClean: built.zeroPiiClean,
    keepCount,
    prunedCount: prunedNames.length,
    prunedNames
  };
}

// =========================================================================
// ENH-C3: FIDELITY & SCHWAB 1099-B / REALIZED GAIN-LOSS CSV PARSER
// =========================================================================

/**
 * Parses Fidelity or Schwab 1099-B / Realized Gain-Loss CSV exports into normalized, Zero-PII rows (ENH-C3).
 */
function parseCustodian1099BCsv(csvText, fileName, opts) {
  const o = opts || {};
  const lines = String(csvText || '').split(/\r?\n/);
  const rows = [];
  let headerIdx = -1;
  let headers = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = _parseCsvLine(line);
    const low = cols.map(c => c.toLowerCase());
    if (
      (low.some(c => c.includes('symbol') || c.includes('cusip') || c.includes('security') || c.includes('description'))) &&
      (low.some(c => c.includes('proceeds')) || low.some(c => c.includes('date sold') || c.includes('disposed')))
    ) {
      headerIdx = i;
      headers = cols.map(c => c.trim());
      break;
    }
  }

  if (headerIdx === -1) {
    return {
      custodian: 'UNKNOWN',
      fileName: fileName || '',
      parsedCount: 0,
      rows: [],
      totals: { proceeds: 0, costBasis: 0, washSaleDisallowed: 0, netShortTermGL: 0, netLongTermGL: 0, netTotalGL: 0 }
    };
  }

  const hLower = headers.map(h => h.toLowerCase());
  const looksSchwab = /schwab/i.test(fileName || '') ||
    hLower.some(h => h.includes('opened date') || h.includes('closed date') || h.includes('wash sale loss adj') || h.includes('cost or other basis'));
  const looksFidelity = /fidelity/i.test(fileName || '');
  const custodian = o.custodian || (looksFidelity && !/schwab/i.test(fileName || '') ? 'Fidelity' : (looksSchwab ? 'Schwab' : 'Fidelity'));

  const findCol = (preds) => {
    for (const p of preds) {
      const idx = hLower.findIndex(p);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const cSym = findCol([h => h === 'symbol', h => h.includes('symbol'), h => h.includes('cusip'), h => h.includes('security'), h => h.includes('description')]);
  const cAcct = findCol([h => h.includes('account')]);
  const cAcq = findCol([h => h.includes('acquired') || h.includes('open date')]);
  const cSold = findCol([h => h.includes('date sold') || h.includes('disposed') || h.includes('closed date')]);
  const cQty = findCol([h => h.includes('quantity') || h.includes('shares')]);
  const cProc = findCol([h => h.includes('proceeds')]);
  const cCost = findCol([h => h.includes('cost') && h.includes('basis'), h => h === 'cost', h => h.includes('basis')]);
  const cWash = findCol([h => h.includes('wash')]);
  const cGl = findCol([h => h === 'gain/loss ($)' || h === 'gain/loss' || h.includes('total gain'), h => h.includes('gain')]);
  const cStGl = findCol([h => h.includes('short-term gain') || h.includes('short term gain')]);
  const cLtGl = findCol([h => h.includes('long-term gain') || h.includes('long term gain')]);
  const cTerm = findCol([h => h === 'term' || h.includes('holding period')]);
  const cBox = findCol([h => h.includes('box') || h.includes('8949') || h.includes('covered')]);

  let totProc = 0, totCost = 0, totWash = 0, netSt = 0, netLt = 0;

  for (let r = headerIdx + 1; r < lines.length; r++) {
    const raw = lines[r].trim();
    if (!raw || /^total/i.test(raw)) continue;
    const cols = _parseCsvLine(raw);
    if (cols.length < 4) continue;

    const rawSym = cSym !== -1 ? cols[cSym] : '';
    const ticker = String(rawSym || '').toUpperCase().replace(/[^A-Z0-9.]/g, '');
    if (!ticker || ticker === 'TOTAL' || ticker === 'SUBTOTAL') continue;

    const acqDate = cAcq !== -1 ? (_normalizeCsvDate(cols[cAcq]) || String(cols[cAcq] || '').trim()) : '';
    const soldDate = cSold !== -1 ? _normalizeCsvDate(cols[cSold]) : '';
    if (!soldDate) continue;

    const shares = cQty !== -1 ? Math.abs(_parseNumeric(cols[cQty])) : 0;
    const proceeds = cProc !== -1 ? fromCents(toCents(_parseNumeric(cols[cProc]))) : 0;
    const costBasis = cCost !== -1 ? fromCents(toCents(_parseNumeric(cols[cCost]))) : 0;
    const washSaleDisallowed = cWash !== -1 ? Math.max(0, fromCents(toCents(_parseNumeric(cols[cWash])))) : 0;

    let term = 'SHORT';
    const rawTerm = cTerm !== -1 ? String(cols[cTerm] || '').toUpperCase() : '';
    const stVal = cStGl !== -1 ? _parseNumeric(cols[cStGl]) : 0;
    const ltVal = cLtGl !== -1 ? _parseNumeric(cols[cLtGl]) : 0;
    if (rawTerm.includes('LONG') || (cLtGl !== -1 && ltVal !== 0 && stVal === 0)) {
      term = 'LONG';
    } else if (rawTerm.includes('SHORT')) {
      term = 'SHORT';
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(acqDate) && /^\d{4}-\d{2}-\d{2}$/.test(soldDate)) {
      const daysHeld = _diffCalendarDaysIso(acqDate, soldDate);
      term = daysHeld > 365 ? 'LONG' : 'SHORT';
    }

    let gainLoss = cGl !== -1 && cols[cGl] !== '' ? fromCents(toCents(_parseNumeric(cols[cGl])))
      : (term === 'SHORT' && cStGl !== -1 && cols[cStGl] !== '' ? fromCents(toCents(stVal))
        : (term === 'LONG' && cLtGl !== -1 && cols[cLtGl] !== '' ? fromCents(toCents(ltVal))
          : fromCents(toCents(proceeds - costBasis + washSaleDisallowed))));

    const rawBox = cBox !== -1 ? String(cols[cBox] || '').trim().toUpperCase() : '';
    let form8949Box = term === 'LONG' ? 'D' : 'A';
    if (/^[ABDE]$/.test(rawBox)) form8949Box = rawBox;
    else if (rawBox.includes('NONCOVERED') || rawBox === 'NO' || rawBox === 'FALSE') form8949Box = term === 'LONG' ? 'E' : 'B';

    const acctMask = cAcct !== -1 && cols[cAcct]
      ? (typeof maskAccountSuffix === 'function' ? maskAccountSuffix(cols[cAcct], '') : '****')
      : '';

    totProc = fromCents(toCents(totProc) + toCents(proceeds));
    totCost = fromCents(toCents(totCost) + toCents(costBasis));
    totWash = fromCents(toCents(totWash) + toCents(washSaleDisallowed));
    if (term === 'LONG') netLt = fromCents(toCents(netLt) + toCents(gainLoss));
    else netSt = fromCents(toCents(netSt) + toCents(gainLoss));

    rows.push({
      custodian,
      accountMask: acctMask,
      ticker,
      shares,
      acquisitionDate: acqDate,
      soldDate,
      proceeds,
      costBasis,
      washSaleDisallowed,
      term,
      gainLoss,
      form8949Box,
      codeW: washSaleDisallowed > 0
    });
  }

  return {
    custodian,
    fileName: fileName || '',
    parsedCount: rows.length,
    rows,
    totals: {
      proceeds: totProc,
      costBasis: totCost,
      washSaleDisallowed: totWash,
      netShortTermGL: netSt,
      netLongTermGL: netLt,
      netTotalGL: fromCents(toCents(netSt) + toCents(netLt))
    }
  };
}

// =========================================================================
// ENH-B9 (v2.11.0): T+1 PRE-SETTLEMENT WRONG-LOT / ACCIDENTAL FIFO DETECTOR
// ENH-B4+ (v2.11.0): SILENT-WHEN-GREEN, FAILURE-ONLY HEALTH ALERT DISPATCHER
// =========================================================================

/**
 * Logs an expected Specific-ID loss-sale intent prior to brokerage execution (Treas. Reg. § 1.1012-1(c)(1))
 * so T+1 sync can trigger an emergency T+1 reassignment alert if FIFO or a gain lot executed instead (ENH-B9).
 */
function recordExpectedSpecIdSaleIntent(intent, options) {
  const opts = options || {};
  const now = opts.now ? new Date(opts.now) : new Date();
  const propKey = CONFIG.INGESTION.SCRIPT_PROPS.EXPECTED_SALE_INTENTS_JSON;
  const s = intent || {};
  const rec = {
    intentId: s.intentId || `SALE_${now.getTime()}`,
    accountId: String(s.accountId || '').trim(),
    ticker: String(s.ticker || '').trim().toUpperCase(),
    shares: parseFloat(s.shares) || 0,
    targetLotAcqDate: String(s.targetLotAcqDate || '').trim().slice(0, 10),
    expectedLossUsd: parseFloat(s.expectedLossUsd) || 0,
    intendedMode: String(s.mode || 'TLH').trim().toUpperCase(),
    createdAtIso: now.toISOString(),
    createdDate: now.toISOString().slice(0, 10)
  };

  let existing = [];
  if (opts.propsStore && Array.isArray(opts.propsStore[propKey])) {
    existing = opts.propsStore[propKey].slice();
  } else if (opts.propsStore && typeof opts.propsStore[propKey] === 'string') {
    try { existing = JSON.parse(opts.propsStore[propKey]) || []; } catch (e) { existing = []; }
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try { existing = JSON.parse(PropertiesService.getScriptProperties().getProperty(propKey) || '[]') || []; } catch (e) { existing = []; }
  }

  existing = existing.filter(x => !(x.accountId === rec.accountId && x.ticker === rec.ticker));
  existing.push(rec);

  if (opts.propsStore && typeof opts.propsStore === 'object') {
    opts.propsStore[propKey] = JSON.stringify(existing);
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    PropertiesService.getScriptProperties().setProperty(propKey, JSON.stringify(existing));
  }
  return rec;
}

/**
 * Checks recent sale intents (< 5d) and FIFO anomaly results for pre-settlement wrong-lot executions.
 * Under IRS Treas. Reg. § 1.1012-1(c)(1), taxpayers have until T+1 settlement to correct accidental FIFO with broker.
 */
function detectPreSettlementWrongLotExecution(params) {
  const p = params || {};
  const now = p.now ? new Date(p.now) : new Date();
  const txns = Array.isArray(p.txns) ? p.txns : [];
  const fifoAnomalies = Array.isArray(p.fifoAnomalies) ? p.fifoAnomalies : [];
  const propKey = CONFIG.INGESTION.SCRIPT_PROPS.EXPECTED_SALE_INTENTS_JSON;

  let intents = Array.isArray(p.intents) ? p.intents.slice() : null;
  if (!intents) {
    if (p.propsStore && Array.isArray(p.propsStore[propKey])) {
      intents = p.propsStore[propKey];
    } else if (p.propsStore && typeof p.propsStore[propKey] === 'string') {
      try { intents = JSON.parse(p.propsStore[propKey]) || []; } catch (e) { intents = []; }
    } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
      try { intents = JSON.parse(PropertiesService.getScriptProperties().getProperty(propKey) || '[]') || []; } catch (e) { intents = []; }
    } else {
      intents = [];
    }
  }

  const alerts = [];
  const toIso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d || '').trim().slice(0, 10));

  for (const intent of intents) {
    const createdMs = new Date(intent.createdAtIso || `${intent.createdDate || '2026-01-01'}T12:00:00Z`).getTime();
    const ageDays = Math.floor((now.getTime() - createdMs) / 86400000);
    if (ageDays < 0 || ageDays > 5) continue;

    const matchingSale = txns.find(t =>
      t.accountId === intent.accountId &&
      String(t.ticker || '').toUpperCase() === intent.ticker &&
      String(t.type || t.txnType || '').toUpperCase().startsWith('SELL') &&
      (!intent.createdDate || toIso(t.tradeDate) >= intent.createdDate)
    );
    const matchingFifo = fifoAnomalies.find(f =>
      f.accountId === intent.accountId &&
      String(f.ticker || '').toUpperCase() === intent.ticker &&
      f.anomalyDetected
    );

    let mismatchReason = '';
    if (matchingFifo) {
      mismatchReason = `Accidental FIFO suspected (oldest lot ${matchingFifo.oldestDate} depleted while higher-basis ${matchingFifo.untouchedNewerDate} remained untouched)`;
    } else if (matchingSale) {
      const sType = String(matchingSale.type || matchingSale.txnType || '').toUpperCase();
      const sGl = parseFloat(matchingSale.realizedGL);
      if (intent.intendedMode === 'TLH' && (sType === 'SELL_GAIN' || (!isNaN(sGl) && sGl > 1))) {
        mismatchReason = `Intended TLH loss sell (${intent.ticker}) booked as GAIN ($${isNaN(sGl) ? '?' : sGl.toFixed(2)}) — wrong tax lot selected!`;
      } else if (intent.targetLotAcqDate && matchingSale.acquisitionDate && toIso(matchingSale.acquisitionDate) !== intent.targetLotAcqDate) {
        mismatchReason = `Sold lot acq date ${toIso(matchingSale.acquisitionDate)} != intended SpecID lot ${intent.targetLotAcqDate}`;
      }
    }

    if (mismatchReason) {
      alerts.push({
        code: 'PRE_SETTLEMENT_WRONG_LOT_ALERT',
        severity: 'CRITICAL',
        accountId: intent.accountId,
        ticker: intent.ticker,
        tradeDate: matchingSale ? toIso(matchingSale.tradeDate) : intent.createdDate,
        actionRequired: `CALL BROKER BEFORE T+1 SETTLEMENT (Treas. Reg. § 1.1012-1(c)(1)): Reassign disposal on ${intent.accountId} ${intent.ticker} from FIFO/wrong lot to target lot (${intent.targetLotAcqDate || 'Highest Cost'}). Detail: ${mismatchReason}`
      });
    }
  }

  for (const fa of fifoAnomalies) {
    if (fa && fa.anomalyDetected && !alerts.some(a => a.accountId === fa.accountId && a.ticker === fa.ticker)) {
      alerts.push({
        code: 'PRE_SETTLEMENT_WRONG_LOT_ALERT',
        severity: 'CRITICAL',
        accountId: fa.accountId,
        ticker: fa.ticker,
        tradeDate: now.toISOString().slice(0, 10),
        actionRequired: `CALL BROKER BEFORE T+1 SETTLEMENT (Treas. Reg. § 1.1012-1(c)(1)): Depleted oldest lot (${fa.oldestDate}) instead of higher-basis lot (${fa.untouchedNewerDate}) on ${fa.accountId} ${fa.ticker}.`
      });
    }
  }

  return {
    hasWrongLotAlert: alerts.length > 0,
    alertCount: alerts.length,
    alerts,
    summary: alerts.length > 0
      ? `CRITICAL: ${alerts.length} T+1 Wrong-Lot Reassignment Alert(s) — contact broker before settlement!`
      : 'OK — 0 pre-settlement SpecID wrong-lot mismatches'
  };
}

/**
 * Silent-When-Green, Loud-When-Broken Health Alert Dispatcher (ENH-B4+).
 * Returns { sent: false, reason: 'ALL_SYSTEMS_NOMINAL' } when healthy, or sends a Zero-PII alert email
 * (deduplicated per 24h signature) on CRITICAL health errors, T+1 wrong-lot alerts, or >48h expired orders.
 */
function evaluateAndDispatchHealthAlertEmail(params) {
  const p = params || {};
  const now = p.now ? new Date(p.now) : new Date();
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const alertsEnabled = Boolean(getPolicyParam(policyParams, 'HEALTH_ALERT_EMAILS_ENABLED', true));
  if (!alertsEnabled) {
    return { sent: false, shouldSend: false, reason: 'HEALTH_ALERT_EMAILS_DISABLED' };
  }

  const health = p.healthResult || evaluateSystemHealthStatus({
    ss,
    now,
    props: p.props,
    accountsData: p.accountsData,
    reconciliationResult: p.reconciliationResult,
    installedTriggerHandlers: p.installedTriggerHandlers
  });
  const wrongLot = p.wrongLotResult || detectPreSettlementWrongLotExecution({
    txns: p.txns || [],
    fifoAnomalies: p.fifoAnomalies || [],
    intents: p.intents,
    propsStore: p.propsStore || p.props,
    now
  });
  const pendingState = p.pendingOrdersResult || ((typeof getActivePendingOrders === 'function')
    ? getActivePendingOrders({ txns: p.txns || [], now, propsStore: p.propsStore || p.props })
    : { expiredUnfilledOrders: [] });
  const expiredOrders = pendingState.expiredUnfilledOrders || [];

  const reasons = [];
  if (health.status === 'CRITICAL') {
    for (const c of (health.checks || []).filter(x => x.status === 'CRITICAL')) {
      reasons.push(`[${c.id}] ${c.name}: ${c.metric}`);
    }
  }
  if (wrongLot.hasWrongLotAlert) {
    for (const wa of wrongLot.alerts) reasons.push(wa.actionRequired);
  }
  if (expiredOrders.length > 0) {
    for (const ex of expiredOrders) {
      reasons.push(`[EXPIRED_LIMIT_48H] Placed BUY ${ex.ticker} ($${(ex.estDollars || 0).toFixed(2)}) in ${ex.accountId} unfilled past 48h — check open orders!`);
    }
  }

  if (reasons.length === 0) {
    return { sent: false, shouldSend: false, reason: 'ALL_SYSTEMS_NOMINAL', healthStatus: health.status };
  }

  const dedupeKey = CONFIG.INGESTION.SCRIPT_PROPS.LAST_HEALTH_ALERT_SENT_JSON;
  const sig = typeof computeAuditSha256 === 'function' ? computeAuditSha256({ reasons }) : reasons.join('|');
  let lastMeta = null;
  try {
    const raw = (p.propsStore && p.propsStore[dedupeKey])
      || (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined' ? PropertiesService.getScriptProperties().getProperty(dedupeKey) : '');
    if (raw) lastMeta = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch (e) { lastMeta = null; }

  if (lastMeta && lastMeta.sig === sig && lastMeta.sentAtIso) {
    const hrsAgo = (now.getTime() - new Date(lastMeta.sentAtIso).getTime()) / 3600000;
    if (hrsAgo >= 0 && hrsAgo < 24) {
      return { sent: false, shouldSend: false, reason: 'DEDUPED_24H', signature: sig, reasons };
    }
  }

  const subject = `[Portfolio OS ALERT] ${reasons.length} Operational / Settlement Action(s) Needed`;
  const plainBody = scrubRawAccountNumbersInText([
    `Portfolio OS v${CONFIG.VERSION} — Failure-Only Operational Alert (${now.toISOString().slice(0, 16)} UTC)`,
    '',
    ...reasons.map((r, i) => `${i + 1}. ${r}`),
    '',
    'Open the Google Sheet -> Portfolio OS -> System Health / ⚡ Today to resolve.'
  ].join('\n'));

  const recipient = p.recipient
    || (!__POS_UNIT_TEST_ISOLATION__ && typeof _resolveNotificationRecipient === 'function' ? (_resolveNotificationRecipient(ss).recipient || '') : '');

  if (!p.dryRun && !__POS_UNIT_TEST_ISOLATION__ && typeof MailApp !== 'undefined' && recipient) {
    MailApp.sendEmail({ to: recipient, subject, body: plainBody });
  }

  const sentMeta = { sig, sentAtIso: now.toISOString(), count: reasons.length };
  if (p.propsStore && typeof p.propsStore === 'object') {
    p.propsStore[dedupeKey] = JSON.stringify(sentMeta);
  } else if (!p.dryRun && !__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    PropertiesService.getScriptProperties().setProperty(dedupeKey, JSON.stringify(sentMeta));
  }

  return {
    sent: Boolean(!p.dryRun && recipient) || Boolean(p.dryRun),
    shouldSend: true,
    dryRun: Boolean(p.dryRun),
    subject,
    plainBody,
    reasons,
    signature: sig
  };
}

// =========================================================================
// ENH-H6-02: IN-COCKPIT PASTE-CSV LOT RECONCILER (DRY-RUN DIFF + 1091(d) PRESERVE)
// =========================================================================

/**
 * Parses pasted Fidelity / Schwab / Vanguard lot CSV text directly in the browser,
 * auto-matches account & ticker from live holdings or overrides, computes a dry-run
 * share diff & FIFO anomaly check, and optionally reconciles 03_Holdings_&_Lots while
 * preserving IRC § 1091(d) / § 1223(3) adjustments (Cols U:W).
 */
function previewAndApplyPastedCustodianLotCsv(params) {
  const p = params || {};
  const csvText = String(p.csvText || '').replace(/^\uFEFF/, '').trim();
  const dryRun = p.dryRun !== false;
  if (!csvText) {
    return { ok: false, dryRun, error: 'Paste custodian Lot Details CSV content first.', groups: [] };
  }

  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const hSheet = p.holdingsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null);
  const aSheet = ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null;

  const accounts = Array.isArray(p.accounts) && p.accounts.length > 0
    ? p.accounts
    : (aSheet && typeof _getRegisteredAccounts === 'function'
      ? _getRegisteredAccounts(aSheet)
      : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : CONFIG.DEFAULT_ACCOUNTS));

  let holdings = Array.isArray(p.holdings) ? p.holdings : [];
  const adj1091dByLotKey = {};
  if (holdings.length === 0 && hSheet && typeof _getLiveHoldings === 'function') {
    holdings = _getLiveHoldings(hSheet);
  }

  for (const l of holdings) {
    if (!l || !l.accountId || !l.ticker) continue;
    const adjAmt = parseFloat(l.washSaleBasisAdj) || 0;
    const tackDt = String(l.tackedAcquisitionDate || '').trim();
    const unadj = parseFloat(l.unadjustedBasis) || 0;
    if (adjAmt > 0 || tackDt || unadj > 0) {
      const k = `${l.accountId}::${String(l.ticker).toUpperCase()}::${String(l.acquisitionDate || '').slice(0, 10)}::${Number(l.shares || 0).toFixed(4)}`;
      adj1091dByLotKey[k] = {
        unadjustedBasis: unadj > 0 ? unadj : (parseFloat(l.costBasis) || 0),
        washSaleBasisAdj: adjAmt,
        tackedAcquisitionDate: tackDt
      };
    }
  }

  // Also read live Cols U:W (cols 21..23) directly from hSheet when available
  if (hSheet && hSheet.getLastRow() >= 4 && hSheet.getMaxColumns() >= 23) {
    try {
      const tz = (!__POS_UNIT_TEST_ISOLATION__ && typeof Session !== 'undefined' && Session.getScriptTimeZone)
        ? Session.getScriptTimeZone()
        : 'America/New_York';
      const rowsUW = hSheet.getRange(4, 1, hSheet.getLastRow() - 3, 23).getValues();
      for (const r of rowsUW) {
        if (!r[1] || !r[3]) continue;
        const adjAmt = parseFloat(r[21]) || 0;
        const rawTack = r[22];
        const tackDt = rawTack instanceof Date
          ? ((typeof Utilities !== 'undefined' && Utilities.formatDate) ? Utilities.formatDate(rawTack, tz, 'yyyy-MM-dd') : rawTack.toISOString().slice(0, 10))
          : String(rawTack || '').trim().slice(0, 10);
        const unadj = parseFloat(r[20]) || 0;
        if (adjAmt > 0 || tackDt || unadj > 0) {
          const rawAcq = r[10];
          const acqStr = rawAcq instanceof Date
            ? ((typeof Utilities !== 'undefined' && Utilities.formatDate) ? Utilities.formatDate(rawAcq, tz, 'yyyy-MM-dd') : rawAcq.toISOString().slice(0, 10))
            : String(rawAcq || '').trim().slice(0, 10);
          const shStr = Number(parseFloat(r[5]) || 0).toFixed(4);
          const k = `${String(r[1]).trim()}::${String(r[3]).trim().toUpperCase()}::${acqStr}::${shStr}`;
          adj1091dByLotKey[k] = { unadjustedBasis: unadj, washSaleBasisAdj: adjAmt, tackedAcquisitionDate: tackDt };
        }
      }
    } catch (e) { }
  }

  const acctLookup = {};
  for (const a of accounts) {
    if (a && a.accountId) acctLookup[a.accountId] = a;
  }

  const parsed = parseCustodianLotCsv(csvText, p.fileName || '', {
    accounts,
    holdings,
    accountIdOverride: p.accountIdOverride,
    tickerOverride: p.tickerOverride
  });
  if (!parsed || !Array.isArray(parsed.lots) || parsed.lots.length === 0) {
    const errTxt = 'Could not find valid lot rows (paste your full Fidelity "Acquired + Quantity + Cost Basis Total" or Schwab "Open Date + Quantity + Cost Basis" export, including its header rows; if pasting rows only, choose the Account and Ticker above).';
    return {
      ok: false,
      dryRun,
      format: parsed ? parsed.format : 'UNRECOGNIZED',
      error: typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(errTxt) : errTxt,
      groups: []
    };
  }

  // Group resolved lots cleanly by (accountId, ticker)
  const grouped = {};
  for (const lot of parsed.lots) {
    const acctId = String(lot.accountId || '').trim();
    const tkr = String(lot.ticker || '').trim().toUpperCase();
    const normalizedLot = Object.assign({}, lot, { accountId: acctId, ticker: tkr });
    const gk = `${acctId}::${tkr}`;
    if (!grouped[gk]) grouped[gk] = { accountId: acctId, ticker: tkr, lots: [] };
    grouped[gk].lots.push(normalizedLot);
  }

  const groups = [];
  let totalCsvLots = 0;
  let totalPreserved1091d = 0;

  for (const gk of Object.keys(grouped)) {
    const grp = grouped[gk];
    const priorLots = holdings.filter(h =>
      h && h.accountId === grp.accountId && String(h.ticker || '').toUpperCase() === grp.ticker
    );
    const priorShares = Number(priorLots.reduce((s, l) => s + (parseFloat(l.shares) || 0), 0).toFixed(4));
    const csvShares = Number(grp.lots.reduce((s, l) => s + (parseFloat(l.shares) || 0), 0).toFixed(4));
    const shareDelta = Number((csvShares - priorShares).toFixed(4));

    const priorForAnomaly = priorLots.map(l => ({
      acquisitionDate: String(l.acquisitionDate || '').slice(0, 10),
      shares: parseFloat(l.shares) || 0,
      costBasisPerShare: (parseFloat(l.shares) || 0) > 0 ? ((parseFloat(l.costBasis) || 0) / (parseFloat(l.shares) || 1)) : 0
    }));
    const fifoCheck = detectFifoDisposalAnomaly(grp.accountId, grp.ticker, priorForAnomaly, grp.lots);

    const preservedMatches = [];
    for (let idx = 0; idx < grp.lots.length; idx++) {
      const nl = grp.lots[idx];
      const matchKey = `${grp.accountId}::${grp.ticker}::${String(nl.acquisitionDate || '').slice(0, 10)}::${Number(nl.shares || 0).toFixed(4)}`;
      if (adj1091dByLotKey[matchKey]) {
        preservedMatches.push({
          idx,
          acqDate: nl.acquisitionDate,
          shares: nl.shares,
          adj: adj1091dByLotKey[matchKey]
        });
      }
    }
    totalPreserved1091d += preservedMatches.length;
    totalCsvLots += grp.lots.length;

    let applied = false;
    if (!dryRun && hSheet) {
      const accountMeta = acctLookup[grp.accountId] || { accountId: grp.accountId, taxBucket: 'Taxable' };
      reconcileCustodianCsvLots(hSheet, accountMeta, grp.ticker, grp.lots);
      if (preservedMatches.length > 0 && hSheet.getDataRange) {
        const refreshed = hSheet.getDataRange().getValues();
        for (const pm of preservedMatches) {
          for (let r = 3; r < refreshed.length; r++) {
            const rowAcct = String(refreshed[r][1] || '').trim();
            const rowTkr = String(refreshed[r][3] || '').trim().toUpperCase();
            const rowSh = Number(parseFloat(refreshed[r][5]) || 0).toFixed(4);
            const rawDt = refreshed[r][10];
            const rowDt = rawDt instanceof Date ? rawDt.toISOString().slice(0, 10) : String(rawDt || '').slice(0, 10);
            if (rowAcct === grp.accountId && rowTkr === grp.ticker && rowDt === pm.acqDate && rowSh === Number(pm.shares).toFixed(4)) {
              hSheet.getRange(r + 1, 21, 1, 3).setValues([[
                pm.adj.unadjustedBasis || '',
                pm.adj.washSaleBasisAdj || '',
                pm.adj.tackedAcquisitionDate || ''
              ]]);
              break;
            }
          }
        }
      }
      applied = true;
    }

    groups.push({
      accountId: grp.accountId,
      ticker: grp.ticker,
      priorLotCount: priorLots.length,
      csvLotCount: grp.lots.length,
      priorShares,
      csvShares,
      shareDelta,
      fifoAnomaly: Boolean(fifoCheck && fifoCheck.anomalyDetected),
      fifoCheck,
      preserved1091dCount: preservedMatches.length,
      applied
    });
  }

  let reconPostApply = null;
  if (!dryRun && ss && !__POS_UNIT_TEST_ISOLATION__) {
    try {
      if (typeof verifyTaxableShareTotals === 'function') verifyTaxableShareTotals(hSheet, null, ss.getSheetByName(CONFIG.TABS.DASHBOARD));
      if (typeof runIndependentReconciliation === 'function') reconPostApply = runIndependentReconciliation({ ss, logAlways: false });
      if (typeof autoExportLatestHouseholdSnapshotToDrive === 'function') autoExportLatestHouseholdSnapshotToDrive({ ss });
    } catch (e) { }
  }

  const summaryRaw = groups.map(g =>
    `${g.accountId} ${g.ticker}: ${g.priorLotCount} lots (${g.priorShares} sh) -> ${g.csvLotCount} lots (${g.csvShares} sh, Delta ${g.shareDelta >= 0 ? '+' : ''}${g.shareDelta} sh)${g.preserved1091dCount > 0 ? ` [Preserved ${g.preserved1091dCount} §1091(d) lot(s)]` : ''}${g.fifoAnomaly ? ' [⚠️ FIFO ANOMALY DETECTED]' : ''}`
  ).join(' | ');
  const fullSummaryRaw = `[${dryRun ? 'DRY-RUN PREVIEW' : 'APPLIED'} | ${parsed.format}] ${summaryRaw}`;

  return {
    ok: groups.length > 0,
    dryRun,
    format: parsed.format,
    preambleMeta: parsed.preambleMeta || null,
    groups,
    totalCsvLots,
    preserved1091dCount: totalPreserved1091d,
    reconPostApply,
    summary: typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(fullSummaryRaw) : fullSummaryRaw
  };
}

// =========================================================================
// FEAT-18: TICKET-TO-FILL ATTRIBUTION, IMPLEMENTATION SHORTFALL & OFF-PLAN DETECTOR
// =========================================================================

/**
 * Closes the execution loop between engine-generated tickets and settled Tab 04 / brokerage fills:
 * - Classifies MATCHED, PARTIAL_OPEN (feeds remaining unfilled $), WRONG_LOT (escalates ENH-B9), UNFILLED_OPEN, and OFF_PLAN
 * - Computes implementation shortfall in bps & dollars (side * (fillPx - decisionPx) / decisionPx * 10000)
 * - Aggregates rolling 12-month execution cost vs 0.25% robo fee avoidance scoreboard (ENH-B5)
 */
function evaluateTicketToFillAttribution(params) {
  const p = params || {};
  const ss = p.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const policyParams = loadPolicyParams(ss, p.policyParams);
  const slippageAlertBps = Math.max(1, parseFloat(p.slippageAlertBps !== undefined ? p.slippageAlertBps : getPolicyParam(policyParams, 'SLIPPAGE_ALERT_BPS', 25)) || 25);
  const offPlanGraceDays = Math.max(0, parseInt(p.offPlanGraceDays !== undefined ? p.offPlanGraceDays : getPolicyParam(policyParams, 'OFF_PLAN_GRACE_DAYS', 2), 10) || 2);
  const matchTolerancePct = p.matchTolerancePct !== undefined ? Math.max(0.001, parseFloat(p.matchTolerancePct) || 0.02) : 0.02;
  const portfolioAumUsd = Math.max(0, parseFloat(p.portfolioAumUsd) || 0);
  const feeBps = Math.max(0, parseFloat(getPolicyParam(policyParams, 'ROBO_BENCHMARK_FEE_BPS', 25)) || 25);

  const toIso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d || '').trim().slice(0, 10));
  const diffDays = (aIso, bIso) => {
    const da = new Date(`${toIso(aIso)}T12:00:00Z`);
    const db = new Date(`${toIso(bIso)}T12:00:00Z`);
    if (isNaN(da.getTime()) || isNaN(db.getTime())) return 0;
    return Math.round((db.getTime() - da.getTime()) / 86400000);
  };

  const normSide = (raw) => {
    const s = String(raw || '').trim().toUpperCase();
    return s.startsWith('SELL') ? 'SELL' : 'BUY';
  };

  const tickets = (Array.isArray(p.tickets) ? p.tickets : []).map((t, idx) => {
    const decisionPx = parseFloat(t.decisionPrice !== undefined ? t.decisionPrice : (t.referencePrice !== undefined ? t.referencePrice : (t.limitPrice || t.price || 0))) || 0;
    const shares = Math.max(0, parseFloat(t.shares || t.qty || 0) || 0);
    return {
      ticketId: t.ticketId || `TKT_${idx + 1}`,
      accountId: String(t.accountId || '').trim(),
      ticker: String(t.ticker || '').trim().toUpperCase(),
      side: normSide(t.side || t.action || 'BUY'),
      shares,
      decisionPrice: decisionPx,
      limitPrice: parseFloat(t.limitPrice || decisionPx) || decisionPx,
      estDollars: parseFloat(t.estDollars || t.orderDollars || (shares * decisionPx)) || 0,
      tradeDate: toIso(t.tradeDate || t.ticketDate || p.asOfDate || '2026-12-17'),
      targetLotId: String(t.targetLotId || '').trim(),
      targetLotAcqDate: toIso(t.targetLotAcqDate || '')
    };
  }).filter(t => t.accountId && t.ticker);

  const rawFillsSource = Array.isArray(p.fills) && p.fills.length > 0 ? p.fills : (Array.isArray(p.txns) ? p.txns : []);
  const fills = rawFillsSource.map((f, idx) => {
    const tType = String(f.side || f.type || f.txnType || '').trim().toUpperCase();
    if (!tType || (!tType.startsWith('BUY') && !tType.startsWith('SELL'))) return null;
    const sh = Math.abs(parseFloat(f.shares !== undefined ? f.shares : (f.sharesTraded !== undefined ? f.sharesTraded : 0)) || 0);
    const amt = Math.abs(parseFloat(f.amount !== undefined ? f.amount : (f.dollarAmount !== undefined ? f.dollarAmount : 0)) || 0);
    const fillPx = parseFloat(f.fillPrice !== undefined ? f.fillPrice : (f.price !== undefined ? f.price : (sh > 0 && amt > 0 ? amt / sh : 0))) || 0;
    return {
      fillId: f.fillId || f.txnId || `FILL_${idx + 1}`,
      accountId: String(f.accountId || '').trim(),
      ticker: String(f.ticker || '').trim().toUpperCase(),
      side: normSide(tType),
      shares: sh,
      fillPrice: fillPx,
      amount: amt > 0 ? amt : fromCents(toCents(sh * fillPx)),
      tradeDate: toIso(f.tradeDate || f.fillDate || p.asOfDate || '2026-12-17'),
      soldLotId: String(f.soldLotId || f.lotId || '').trim(),
      acquisitionDate: toIso(f.acquisitionDate || f.soldLotAcqDate || ''),
      realizedGL: f.realizedGL
    };
  }).filter(f => f && f.accountId && f.ticker);

  const fifoAnomalies = Array.isArray(p.fifoAnomalies) ? p.fifoAnomalies : [];
  const usedFillIdx = new Set();
  const attributions = [];
  let matchedCount = 0;
  let partialOpenCount = 0;
  let wrongLotCount = 0;
  let unfilledOpenCount = 0;
  let totalRemainingOpenDollars = 0;
  let weightedNotionalUsd = 0;
  let totalShortfallUsd = 0;
  let highSlippageAlerts = [];

  for (const tkt of tickets) {
    const matchedFillIndices = [];
    fills.forEach((f, fIdx) => {
      if (usedFillIdx.has(fIdx)) return;
      if (f.accountId === tkt.accountId && f.ticker === tkt.ticker && f.side === tkt.side) {
        const dDiff = diffDays(tkt.tradeDate, f.tradeDate);
        if (dDiff >= 0 && dDiff <= offPlanGraceDays) {
          matchedFillIndices.push(fIdx);
        }
      }
    });

    if (matchedFillIndices.length === 0) {
      unfilledOpenCount++;
      totalRemainingOpenDollars = fromCents(toCents(totalRemainingOpenDollars + tkt.estDollars));
      attributions.push({
        ticketId: tkt.ticketId,
        accountId: tkt.accountId,
        ticker: tkt.ticker,
        side: tkt.side,
        status: 'UNFILLED_OPEN',
        ticketShares: tkt.shares,
        filledShares: 0,
        remainingShares: tkt.shares,
        remainingDollars: fromCents(toCents(tkt.estDollars)),
        decisionPrice: tkt.decisionPrice,
        fillPrice: 0,
        shortfallBps: 0,
        shortfallUsd: 0,
        wrongLotDetail: ''
      });
      continue;
    }

    let sumShares = 0;
    let sumDollars = 0;
    const matchedFills = [];
    for (const fIdx of matchedFillIndices) {
      usedFillIdx.add(fIdx);
      const fl = fills[fIdx];
      matchedFills.push(fl);
      sumShares += fl.shares;
      sumDollars += fl.shares * fl.fillPrice;
    }
    const avgFillPx = sumShares > 0 ? (sumDollars / sumShares) : 0;
    const sideSign = tkt.side === 'BUY' ? 1 : -1;
    const shortfallBps = (tkt.decisionPrice > 0 && avgFillPx > 0)
      ? Number((sideSign * ((avgFillPx - tkt.decisionPrice) / tkt.decisionPrice) * 10000).toFixed(1))
      : 0;
    const shortfallUsd = (tkt.decisionPrice > 0 && avgFillPx > 0 && sumShares > 0)
      ? fromCents(toCents(sideSign * (avgFillPx - tkt.decisionPrice) * sumShares))
      : 0;

    weightedNotionalUsd = fromCents(toCents(weightedNotionalUsd + (sumShares * tkt.decisionPrice)));
    totalShortfallUsd = fromCents(toCents(totalShortfallUsd + shortfallUsd));

    let wrongLotDetail = '';
    if (tkt.side === 'SELL') {
      const anom = fifoAnomalies.find(a => a && a.anomalyDetected && a.accountId === tkt.accountId && String(a.ticker || '').toUpperCase() === tkt.ticker);
      if (anom) {
        wrongLotDetail = `FIFO anomaly suspected (${anom.oldestDate} depleted vs ${anom.untouchedNewerDate})`;
      } else {
        for (const fl of matchedFills) {
          if (tkt.targetLotId && fl.soldLotId && fl.soldLotId !== tkt.targetLotId) {
            wrongLotDetail = `Sold lot ${fl.soldLotId} != intended SpecID lot ${tkt.targetLotId}`;
            break;
          }
          if (tkt.targetLotAcqDate && fl.acquisitionDate && fl.acquisitionDate !== tkt.targetLotAcqDate) {
            wrongLotDetail = `Sold lot acq ${fl.acquisitionDate} != intended SpecID lot ${tkt.targetLotAcqDate}`;
            break;
          }
        }
      }
    }

    let status = 'MATCHED';
    let remainingShares = 0;
    let remainingDollars = 0;
    if (wrongLotDetail) {
      status = 'WRONG_LOT';
      wrongLotCount++;
    } else if (tkt.shares > 0 && Math.abs(sumShares - tkt.shares) <= Math.max(0.0001, tkt.shares * matchTolerancePct)) {
      status = 'MATCHED';
      matchedCount++;
    } else if (sumShares > 0 && sumShares < tkt.shares * (1 - matchTolerancePct)) {
      status = 'PARTIAL_OPEN';
      partialOpenCount++;
      remainingShares = Number((tkt.shares - sumShares).toFixed(4));
      remainingDollars = fromCents(toCents(remainingShares * (tkt.decisionPrice || avgFillPx)));
      totalRemainingOpenDollars = fromCents(toCents(totalRemainingOpenDollars + remainingDollars));
    } else {
      matchedCount++;
    }

    if (Math.abs(shortfallBps) > slippageAlertBps) {
      highSlippageAlerts.push({
        ticketId: tkt.ticketId,
        accountId: tkt.accountId,
        ticker: tkt.ticker,
        shortfallBps,
        thresholdBps: slippageAlertBps
      });
    }

    attributions.push({
      ticketId: tkt.ticketId,
      accountId: tkt.accountId,
      ticker: tkt.ticker,
      side: tkt.side,
      status,
      ticketShares: tkt.shares,
      filledShares: Number(sumShares.toFixed(4)),
      remainingShares,
      remainingDollars,
      decisionPrice: tkt.decisionPrice,
      fillPrice: Number(avgFillPx.toFixed(4)),
      shortfallBps,
      shortfallUsd,
      wrongLotDetail
    });
  }

  const offPlanTrades = [];
  fills.forEach((f, idx) => {
    if (usedFillIdx.has(idx)) return;
    offPlanTrades.push({
      fillId: f.fillId,
      accountId: f.accountId,
      ticker: f.ticker,
      side: f.side,
      shares: f.shares,
      fillPrice: f.fillPrice,
      amount: f.amount,
      tradeDate: f.tradeDate,
      status: 'OFF_PLAN',
      requiresIpsExceptionLog: true,
      actionRequired: `${f.accountId} ${f.side} ${f.shares} ${f.ticker} (${f.tradeDate}) had no matching engine ticket — log IPS exception on Tab 08 or reverse.`
    });
  });

  if (p.logExceptionsToGov && ss && offPlanTrades.length > 0 && typeof _getNextDecisionLogRow === 'function') {
    try {
      const govSh = ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG);
      if (govSh) {
        const nr = _getNextDecisionLogRow(govSh);
        govSh.getRange(nr, 1, 1, 7).setValues([[
          `LOG_OFFPLAN_${nr}`,
          toIso(p.asOfDate || new Date()),
          'OFF_PLAN_TRADE_DETECTED',
          offPlanTrades.map(o => o.actionRequired).join(' | '),
          '',
          '',
          'Ticket-to-Fill Attribution Engine (FEAT-18)'
        ]]);
      }
    } catch (e) { }
  }

  const weightedShortfallBps = weightedNotionalUsd > 0
    ? Number(((totalShortfallUsd / weightedNotionalUsd) * 10000).toFixed(1))
    : 0;
  const rolling12mExecutionCostUsd = fromCents(toCents((parseFloat(p.prior12mShortfallUsd) || 0) + totalShortfallUsd));
  const shadowRoboFee025PctUsd = fromCents(toCents(portfolioAumUsd * (feeBps / 10000)));
  const netFeeAdvantageAfterSlippageUsd = fromCents(toCents(shadowRoboFee025PctUsd - rolling12mExecutionCostUsd));

  const summary = `FILL ATTRIBUTION: ${matchedCount}/${tickets.length} matched | Partial=${partialOpenCount} ($${Math.round(totalRemainingOpenDollars).toLocaleString()} open) | WrongLot=${wrongLotCount} | OffPlan=${offPlanTrades.length} | Shortfall ${weightedShortfallBps >= 0 ? '+' : ''}${weightedShortfallBps} bps ($${Math.round(totalShortfallUsd).toLocaleString()}) vs 0.25% Robo Fee ($${Math.round(shadowRoboFee025PctUsd).toLocaleString()}/yr)`;
  const scrub = (s) => (typeof scrubRawAccountNumbersInText === 'function' ? scrubRawAccountNumbersInText(s) : s);
  const safeSummary = scrub(summary);
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(safeSummary) : { clean: true };

  return {
    ticketCount: tickets.length,
    fillCount: fills.length,
    matchedCount,
    partialOpenCount,
    wrongLotCount,
    unfilledOpenCount,
    offPlanCount: offPlanTrades.length,
    totalRemainingOpenDollars,
    weightedShortfallBps,
    totalShortfallUsd,
    rolling12mExecutionCostUsd,
    shadowRoboFee025PctUsd,
    netFeeAdvantageAfterSlippageUsd,
    slippageAlertBps,
    highSlippageAlerts,
    attributions,
    offPlanTrades,
    summary: safeSummary,
    zeroPiiClean: Boolean(leakCheck.clean)
  };
}

/**
 * Renders Zero-PII HTML Modal for FEAT-18 Ticket-to-Fill Attribution & Off-Plan Trade Detector.
 */
function renderTicketToFillAttributionHtml(params) {
  const res = (params && Array.isArray(params.attributions)) ? params : evaluateTicketToFillAttribution(params || {});
  const esc = (v) => String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rows = (res.attributions || []).map(a => `
    <tr>
      <td style="padding:5px 8px; border:1px solid #d1d5db;">${esc(a.accountId)}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;"><strong>${esc(a.side)} ${esc(a.ticker)}</strong></td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">${a.filledShares} / ${a.ticketShares}</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db; text-align:right;">${a.shortfallBps >= 0 ? '+' : ''}${a.shortfallBps} bps ($${Math.round(a.shortfallUsd).toLocaleString()})</td>
      <td style="padding:5px 8px; border:1px solid #d1d5db;"><strong>${esc(a.status)}</strong>${a.wrongLotDetail ? ` — ${esc(a.wrongLotDetail)}` : ''}</td>
    </tr>
  `).join('') || '<tr><td colspan="5" style="padding:6px 8px; color:#6b7280;">No order tickets to attribute in this window.</td></tr>';

  const offRows = (res.offPlanTrades || []).map(o => `<li style="color:#991b1b;"><strong>OFF_PLAN:</strong> ${esc(o.actionRequired)}</li>`).join('');
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; padding:12px; color:#111827; max-width:860px;">
      <div style="background:#1b365d; color:#fff; padding:12px 16px; border-radius:6px 6px 0 0;">
        <h2 style="margin:0; font-size:16px;">Portfolio OS v${esc(CONFIG.VERSION)} &bull; Ticket-to-Fill Attribution &amp; Implementation Shortfall</h2>
        <div style="font-size:12px; opacity:0.9;">${esc(res.summary)}</div>
      </div>
      <div style="border:1px solid #d1d5db; border-top:none; padding:14px 16px; background:#f8fafc;">
        ${offRows ? `<ul style="background:#fef2f2; border-left:4px solid #dc2626; padding:8px 14px 8px 26px; font-size:12px; margin-top:0;">${offRows}</ul>` : ''}
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:#fff;">
          <thead><tr style="background:#334e68; color:#fff;"><th style="padding:5px 8px; text-align:left;">Account</th><th style="padding:5px 8px; text-align:left;">Order</th><th style="padding:5px 8px; text-align:right;">Filled / Ticket</th><th style="padding:5px 8px; text-align:right;">Shortfall</th><th style="padding:5px 8px; text-align:left;">Status</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
  const leakCheck = typeof scanForPiiLeaks === 'function' ? scanForPiiLeaks(html) : { clean: true };
  return { html, attribution: res, zeroPiiClean: Boolean(leakCheck.clean) };
}

// ============================================================================
// PHASE 1 (v3.15.0): INGESTIONSOURCE PORT & ADAPTERS (SimpleFIN + Custodian CSV)
// ============================================================================

const INGESTION_SOURCE_REQUIRED_METHODS = Object.freeze([
  'listAccounts',
  'getBalances',
  'getTransactions',
  'getLots'
]);

/**
 * Validates that an IngestionSource implementation conforms to the Phase 1 port contract:
 * `{ id, capabilities, listAccounts, getBalances, getTransactions, getLots }`.
 */
function validateIngestionSourcePort(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, id: '', errors: ['IngestionSource must be a non-null object.'] };
  }
  if (!source.id || typeof source.id !== 'string') {
    errors.push('IngestionSource.id must be a non-empty string.');
  }
  const caps = source.capabilities;
  if (!caps || typeof caps !== 'object') {
    errors.push('IngestionSource.capabilities object is required.');
  } else {
    for (const flag of ['accounts', 'balances', 'transactions', 'lots']) {
      if (typeof caps[flag] !== 'boolean') {
        errors.push(`IngestionSource.capabilities.${flag} must be a boolean.`);
      }
    }
  }
  for (const fn of INGESTION_SOURCE_REQUIRED_METHODS) {
    if (typeof source[fn] !== 'function') {
      errors.push(`IngestionSource.${fn} must be a function.`);
    }
  }
  return {
    valid: errors.length === 0,
    id: String(source.id || ''),
    errors
  };
}

function _toAccountContractRecord(acct, holdings) {
  const a = acct || {};
  const id = String(a.accountId || '').trim();
  const bucket = typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(a.taxBucket || a.accountType || 'Taxable') : String(a.taxBucket || 'Taxable');
  const acctLots = Array.isArray(holdings) ? holdings.filter(h => h && String(h.accountId || '').trim() === id) : [];
  const totalMv = acctLots.reduce((s, h) => s + (parseFloat(h.marketValue) || 0), 0);
  const deployCash = acctLots
    .filter(h => h && ['CASH_CONTRIB', 'CASH_SETTLE'].includes(String(h.ticker || '').toUpperCase()))
    .reduce((s, h) => s + (parseFloat(h.marketValue) || parseFloat(h.shares) || 0), 0);
  return {
    accountId: id,
    accountName: String(a.accountName || id),
    accountType: bucket,
    taxBucket: bucket,
    custodian: String(a.custodian || 'Generic'),
    owner: String(a.owner || 'Joint'),
    cash: a.cash !== undefined ? Number(a.cash) : Number(totalMv.toFixed(2)),
    deployableCash: a.deployableCash !== undefined ? Number(a.deployableCash) : Number(deployCash.toFixed(2)),
    taxable: bucket === 'Taxable'
  };
}

function _toLotContractRecord(lot) {
  const l = lot || {};
  const sh = parseFloat(l.shares) || 0;
  const cb = (l.costBasis !== undefined && l.costBasis !== 'N/A' && !isNaN(parseFloat(l.costBasis)))
    ? parseFloat(l.costBasis)
    : (!isNaN(parseFloat(l.costBasisTotal)) ? parseFloat(l.costBasisTotal) : 0);
  const costBasisPerShare = l.costBasisPerShare !== undefined && !isNaN(parseFloat(l.costBasisPerShare))
    ? parseFloat(l.costBasisPerShare)
    : (sh > 0 ? Number((cb / sh).toFixed(4)) : 0);
  const mv = parseFloat(l.marketValue) || (sh * (parseFloat(l.price) || 0));
  const days = parseInt(l.daysHeld !== undefined ? l.daysHeld : l.holdingPeriodDays, 10) || 0;
  return {
    lotId: String(l.lotId || `${l.accountId || 'ACCT'}_${l.ticker || 'UNK'}`),
    accountId: String(l.accountId || '').trim(),
    taxBucket: typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(l.taxBucket || 'Taxable') : String(l.taxBucket || 'Taxable'),
    ticker: String(l.ticker || '').trim().toUpperCase(),
    slotId: String(l.slotId || (typeof resolveSlotIdForTicker === 'function' ? resolveSlotIdForTicker(l.ticker) : '')),
    shares: sh,
    costBasis: cb,
    costBasisPerShare,
    marketValue: mv,
    acquiredDate: String(l.acquiredDate || l.acquisitionDate || '').slice(0, 10),
    holdingPeriodDays: Math.max(0, days),
    isLongTerm: l.isLongTerm !== undefined ? Boolean(l.isLongTerm) : (days > 365),
    unrealizedGainDollars: l.glDollar !== undefined ? parseFloat(l.glDollar) : Number((mv - cb).toFixed(2))
  };
}

function _toTxnContractRecord(tx) {
  const t = tx || {};
  const dt = t.date || t.tradeDate || '';
  const dtIso = dt instanceof Date && !isNaN(dt.getTime()) ? dt.toISOString().slice(0, 10) : String(dt).slice(0, 10);
  return {
    txnId: String(t.txnId || ''),
    date: dtIso,
    tradeDate: dtIso,
    accountId: String(t.accountId || '').trim(),
    taxBucket: typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(t.taxBucket || 'Taxable') : String(t.taxBucket || 'Taxable'),
    ticker: String(t.ticker || 'CASH').trim().toUpperCase(),
    action: String(t.action || t.txnType || t.type || 'UNKNOWN'),
    shares: parseFloat(t.shares) || 0,
    price: parseFloat(t.price) || 0,
    amount: parseFloat(t.amount !== undefined ? t.amount : t.dollarAmount) || 0
  };
}

/**
 * SimpleFIN Bridge adapter implementing the IngestionSource port without changing sync behavior.
 */
function createSimpleFinIngestionSource(options) {
  const opts = options || {};
  const source = {
    id: 'SIMPLEFIN_BRIDGE',
    capabilities: Object.freeze({
      accounts: true,
      balances: true,
      transactions: true,
      lots: false,
      closedLots: false,
      realTimeQuotes: false
    }),
    listAccounts(ctx) {
      const c = Object.assign({}, opts, ctx || {});
      if (c.rawPayload && typeof listSimpleFinAccounts === 'function') {
        const sfRes = listSimpleFinAccounts({ rawPayload: c.rawPayload, ss: c.ss, accountsSheet: c.accountsSheet });
        const sfRows = Array.isArray(sfRes.accounts) ? sfRes.accounts : [];
        return sfRows.map(r => _toAccountContractRecord({
          accountId: r.mappedAccountId || r.simpleFinId,
          accountName: r.name,
          custodian: r.orgName || 'Generic',
          taxBucket: 'Taxable',
          cash: r.balance,
          deployableCash: 0
        }, c.holdings));
      }
      const accts = Array.isArray(c.accounts) ? c.accounts : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
      return accts.map(a => _toAccountContractRecord(a, c.holdings));
    },
    getBalances(ctx) {
      const c = Object.assign({}, opts, ctx || {});
      const asOfDate = String(c.asOfDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
      if (c.rawPayload && Array.isArray(c.rawPayload.accounts)) {
        return c.rawPayload.accounts.map(sf => ({
          accountId: String(sf.id || ''),
          totalBalanceUsd: parseFloat(sf.balance) || 0,
          cashBalanceUsd: parseFloat(sf['available-balance'] !== undefined ? sf['available-balance'] : sf.balance) || 0,
          currency: String(sf.currency || 'USD'),
          asOfDate
        }));
      }
      const accts = Array.isArray(c.accounts) ? c.accounts : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
      const holdings = Array.isArray(c.holdings) ? c.holdings : [];
      return accts.map(a => {
        const matching = holdings.filter(h => h && String(h.accountId || '').trim() === String(a.accountId || '').trim());
        const tot = matching.reduce((s, h) => s + (parseFloat(h.marketValue) || 0), 0);
        const cash = matching.filter(h => h && String(h.ticker || '').toUpperCase().startsWith('CASH')).reduce((s, h) => s + (parseFloat(h.marketValue) || 0), 0);
        return {
          accountId: String(a.accountId || ''),
          totalBalanceUsd: Number(tot.toFixed(2)),
          cashBalanceUsd: Number(cash.toFixed(2)),
          currency: 'USD',
          asOfDate
        };
      });
    },
    getTransactions(since, ctx) {
      const c = Object.assign({}, opts, ctx || {});
      const sinceIso = since ? String(since).slice(0, 10) : '';
      let rows = Array.isArray(c.txns) ? c.txns.slice() : [];
      if (!rows.length && c.rawPayload && Array.isArray(c.rawPayload.accounts)) {
        for (const sfAcct of c.rawPayload.accounts) {
          for (const tx of (sfAcct.transactions || [])) {
            const tradeEpoch = tx.transacted_at || tx.posted || 0;
            const dtIso = tradeEpoch ? new Date(tradeEpoch * 1000).toISOString().slice(0, 10) : '';
            const cls = typeof classifySimpleFinTransaction === 'function'
              ? classifySimpleFinTransaction(tx.description, tx.amount, { taxBucket: 'Taxable' })
              : { txnType: 'UNKNOWN', ticker: 'CASH', shares: 0 };
            rows.push({
              txnId: String(tx.id || ''),
              tradeDate: dtIso,
              accountId: String(sfAcct.id || ''),
              taxBucket: 'Taxable',
              txnType: cls.txnType,
              ticker: cls.ticker,
              shares: cls.shares || 0,
              amount: parseFloat(tx.amount) || 0
            });
          }
        }
      }
      return rows
        .map(_toTxnContractRecord)
        .filter(t => !sinceIso || (t.date && t.date >= sinceIso));
    },
    getLots() {
      return [];
    }
  };
  return source;
}

/**
 * Custodian Lot CSV / Holdings ledger adapter implementing the IngestionSource port.
 */
function createCustodianCsvIngestionSource(options) {
  const opts = options || {};
  const source = {
    id: 'CUSTODIAN_CSV',
    capabilities: Object.freeze({
      accounts: true,
      balances: false,
      transactions: false,
      lots: true,
      closedLots: true,
      realTimeQuotes: false
    }),
    listAccounts(ctx) {
      const c = Object.assign({}, opts, ctx || {});
      const accts = Array.isArray(c.accounts) ? c.accounts : (typeof resolveActiveAccountsConfig === 'function' ? resolveActiveAccountsConfig() : (CONFIG.DEFAULT_ACCOUNTS || []));
      return accts.map(a => _toAccountContractRecord(a, c.holdings));
    },
    getBalances() {
      return [];
    },
    getTransactions() {
      return [];
    },
    getLots(accountId, ctx) {
      const c = Object.assign({}, opts, ctx || {});
      const targetAcct = String(accountId || '').trim().toUpperCase();
      let rawLots = [];
      if (c.csvText && typeof parseCustodianLotCsv === 'function') {
        const parsed = parseCustodianLotCsv(String(c.csvText), c.fileName || 'csv_upload.csv', {
          accountIdOverride: c.accountIdOverride || accountId || '',
          tickerOverride: c.tickerOverride || '',
          accounts: c.accounts,
          holdings: c.holdings
        });
        rawLots = Array.isArray(parsed && parsed.lots) ? parsed.lots : [];
      } else if (Array.isArray(c.holdings)) {
        rawLots = c.holdings;
      } else if (c.holdingsSheet && typeof _getLiveHoldings === 'function') {
        rawLots = _getLiveHoldings(c.holdingsSheet);
      }
      return rawLots
        .map(_toLotContractRecord)
        .filter(l => !targetAcct || l.accountId.toUpperCase() === targetAcct);
    }
  };
  return source;
}

function createIngestionSourceRegistry(options) {
  const sf = createSimpleFinIngestionSource(options);
  const csv = createCustodianCsvIngestionSource(options);
  return {
    SIMPLEFIN_BRIDGE: sf,
    CUSTODIAN_CSV: csv
  };
}

/**
 * Wave A (v3.17.0): Auto-exports `latest_household_snapshot.json` into Google Drive
 * (archive or backup folder) after SimpleFIN syncs or CSV imports so Google Drive for Desktop
 * keeps local `portfolio_os_mcp_server.js --snapshot` sessions fresh with zero manual copy steps.
 */
function autoExportLatestHouseholdSnapshotToDrive(options) {
  const opts = options || {};
  const ss = opts.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  let props = null;
  if (opts.propsStore && typeof opts.propsStore === 'object') {
    props = { getProperty: (k) => (opts.propsStore[k] !== undefined ? String(opts.propsStore[k]) : '') };
  } else if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties) {
    try { props = PropertiesService.getScriptProperties(); } catch (e) { props = null; }
  }

  let folderId = String(opts.folderId || '').trim();
  if (!folderId && props) {
    folderId = String(props.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.DRIVE_ARCHIVE_FOLDER_ID) || props.getProperty(CONFIG.INGESTION.SCRIPT_PROPS.DRIVE_BACKUP_FOLDER_ID) || '').trim();
  }

  const fileName = 'latest_household_snapshot.json';
  const privacyMode = opts.privacyMode || (typeof resolveAiCopilotSettings === 'function'
    ? resolveAiCopilotSettings({ propsStore: opts.propsStore }).privacyMode
    : 'FULL_HOUSEHOLD');

  let snap = null;
  if (typeof exportLiveHouseholdMcpSnapshot === 'function') {
    snap = exportLiveHouseholdMcpSnapshot({
      ss,
      privacyMode,
      accounts: opts.accounts,
      holdings: opts.holdings,
      txns: opts.txns,
      prices: opts.prices,
      policyParams: opts.policyParams,
      householdConfig: opts.householdConfig,
      asOfDate: opts.asOfDate,
      propsStore: opts.propsStore
    });
  } else if (typeof buildHouseholdSnapshot === 'function') {
    snap = buildHouseholdSnapshot({
      ss,
      privacyMode,
      accounts: opts.accounts,
      holdings: opts.holdings,
      txns: opts.txns,
      prices: opts.prices,
      policyParams: opts.policyParams,
      householdConfig: opts.householdConfig,
      asOfDate: opts.asOfDate
    });
  }
  if (!snap || typeof snap !== 'object') {
    return { ok: false, skippedReason: 'SNAPSHOT_BUILD_UNAVAILABLE', fileName };
  }

  const jsonText = JSON.stringify(snap, null, 2);
  let driveFolder = opts.driveFolder || null;
  if (!driveFolder && !opts.dryRun && folderId && typeof DriveApp !== 'undefined' && DriveApp.getFolderById) {
    driveFolder = DriveApp.getFolderById(folderId);
  }
  if (opts.dryRun || !driveFolder) {
    return {
      ok: Boolean(opts.dryRun),
      dryRun: Boolean(opts.dryRun),
      skippedReason: opts.dryRun ? '' : 'NO_DRIVE_FOLDER_CONFIGURED',
      fileName,
      privacyMode: snap.privacyMode || privacyMode,
      snapshotHash: snap.snapshotHash || '',
      byteLength: jsonText.length
    };
  }

  if (typeof driveFolder.getFilesByName === 'function') {
    const existing = driveFolder.getFilesByName(fileName);
    if (existing && existing.hasNext && existing.hasNext()) {
      const existingFile = existing.next();
      if (existingFile && typeof existingFile.setContent === 'function') {
        existingFile.setContent(jsonText);
        return {
          ok: true,
          mode: 'UPDATED_IN_PLACE',
          fileName,
          fileId: typeof existingFile.getId === 'function' ? existingFile.getId() : '',
          privacyMode: snap.privacyMode || privacyMode,
          snapshotHash: snap.snapshotHash || '',
          byteLength: jsonText.length
        };
      }
    }
  }

  const created = driveFolder.createFile(fileName, jsonText, 'application/json');
  return {
    ok: true,
    mode: 'CREATED',
    fileName,
    fileId: created && typeof created.getId === 'function' ? created.getId() : '',
    privacyMode: snap.privacyMode || privacyMode,
    snapshotHash: snap.snapshotHash || '',
    byteLength: jsonText.length
  };
}

/**
 * LLM-12 (Wave C): Validates and optionally applies a structured `NORMALIZED_LOTS` proposal
 * emitted by an external LLM (e.g., Vanguard, IBKR, E*Trade, Merrill, or PDF tax-lot table).
 * - Resolves pseudonymous `ACCT-*` IDs locally to registered real account IDs.
 * - Enforces share & basis statement checksums (±0.001 sh, ±$0.10 basis) and <= asOfDate dates.
 * - Preserves § 1091(d) Cols U:W basis/date adjustments, logs strictly to Tab 08 Cols A:G,
 *   and snapshots prior lots into AI_PROPOSAL_UNDO_HISTORY_JSON for rollback readiness.
 */
function validateAndApplyNormalizedLotProposal(proposalPayload, options) {
  const p = proposalPayload && typeof proposalPayload === 'object' ? proposalPayload : {};
  const opts = options || {};
  const dryRun = opts.dryRun !== false;
  const ss = opts.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const hSheet = opts.holdingsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null);
  const aSheet = opts.accountsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER) : null);
  const logSheet = opts.logSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  const asOfDate = String(opts.asOfDate || (typeof _resolveNextStepDateIso === 'function' ? _resolveNextStepDateIso() : new Date().toISOString().slice(0, 10))).slice(0, 10);

  let accounts = Array.isArray(opts.accounts) ? opts.accounts : (aSheet && typeof _getRegisteredAccounts === 'function' ? _getRegisteredAccounts(aSheet) : []);
  if ((!accounts || accounts.length === 0) && typeof resolveActiveAccountsConfig === 'function') {
    accounts = resolveActiveAccountsConfig(opts.propsStore ? { propsStore: opts.propsStore } : undefined);
  }
  const holdings = Array.isArray(opts.holdings) ? opts.holdings : (hSheet && typeof _getLiveHoldings === 'function' ? _getLiveHoldings(hSheet) : []);

  const acctLookup = {};
  for (const a of (accounts || [])) {
    if (a && a.accountId) acctLookup[String(a.accountId).trim()] = a;
  }

  const pseudoToRealMap = Object.assign({}, opts.pseudoToRealMap || {});
  if (typeof sanitizePortfolioSnapshot === 'function' && accounts && accounts.length > 0) {
    try {
      const san = sanitizePortfolioSnapshot({ accounts, lots: [], tx61d: [] });
      for (const [realId, pseudoId] of Object.entries(san.accountMap || {})) {
        if (pseudoId && realId && !pseudoToRealMap[pseudoId]) pseudoToRealMap[pseudoId] = realId;
      }
    } catch (e) { }
  }

  // Collect § 1091(d) adjustments from live holdings + Tab 03 Cols U:W before replacing any rows
  const adj1091dByLotKey = {};
  for (const l of (holdings || [])) {
    if (!l || !l.accountId || !l.ticker) continue;
    const adjAmt = parseFloat(l.washSaleBasisAdj) || 0;
    const tackDt = String(l.tackedAcquisitionDate || '').trim().slice(0, 10);
    const unadj = parseFloat(l.unadjustedBasis) || 0;
    if (adjAmt > 0 || tackDt || unadj > 0) {
      const k = `${String(l.accountId).trim()}::${String(l.ticker).trim().toUpperCase()}::${String(l.acquisitionDate || '').slice(0, 10)}::${Number(l.shares || 0).toFixed(4)}`;
      adj1091dByLotKey[k] = {
        unadjustedBasis: unadj > 0 ? unadj : (parseFloat(l.costBasis) || 0),
        washSaleBasisAdj: adjAmt,
        tackedAcquisitionDate: tackDt
      };
    }
  }
  if (hSheet && hSheet.getLastRow && hSheet.getLastRow() >= 4 && hSheet.getMaxColumns && hSheet.getMaxColumns() >= 23) {
    try {
      const rowsUW = hSheet.getRange(4, 1, hSheet.getLastRow() - 3, 23).getValues();
      for (const r of rowsUW) {
        if (!r[1] || !r[3]) continue;
        const adjAmt = parseFloat(r[21]) || 0;
        const rawTack = r[22];
        const tackDt = rawTack instanceof Date ? rawTack.toISOString().slice(0, 10) : String(rawTack || '').trim().slice(0, 10);
        const unadj = parseFloat(r[20]) || 0;
        if (adjAmt > 0 || tackDt || unadj > 0) {
          const rawAcq = r[10];
          const acqStr = rawAcq instanceof Date ? rawAcq.toISOString().slice(0, 10) : String(rawAcq || '').trim().slice(0, 10);
          const shStr = Number(parseFloat(r[5]) || 0).toFixed(4);
          const k = `${String(r[1]).trim()}::${String(r[3]).trim().toUpperCase()}::${acqStr}::${shStr}`;
          adj1091dByLotKey[k] = { unadjustedBasis: unadj, washSaleBasisAdj: adjAmt, tackedAcquisitionDate: tackDt };
        }
      }
    } catch (e) { }
  }

  const rawPositions = Array.isArray(p.positions) && p.positions.length > 0
    ? p.positions
    : (Array.isArray(p.lots) ? [{
      accountId: p.accountId,
      ticker: p.ticker,
      custodian: p.custodian,
      statementTotalShares: p.statementTotalShares,
      statementTotalCostBasisUsd: p.statementTotalCostBasisUsd,
      lots: p.lots
    }] : []);

  const errors = [];
  if (rawPositions.length === 0) {
    errors.push('NORMALIZED_LOTS payload must contain lots[] or positions[].');
  }

  const normalizedPositions = [];
  rawPositions.forEach((pos, pIdx) => {
    const posObj = pos && typeof pos === 'object' ? pos : {};
    const rawAcct = String(opts.accountIdOverride || posObj.accountId || p.accountId || '').trim();
    const resolvedAcct = pseudoToRealMap[rawAcct] || rawAcct;
    const acctMeta = acctLookup[resolvedAcct];
    if (!resolvedAcct || !acctMeta) {
      errors.push(`Position[${pIdx}]: Unknown or unregistered accountId "${rawAcct || '(blank)'}".`);
    }

    const ticker = String(opts.tickerOverride || posObj.ticker || p.ticker || '').trim().toUpperCase();
    if (!ticker || !/^[A-Z0-9._-]{1,12}$/.test(ticker) || ticker.startsWith('CASH_')) {
      errors.push(`Position[${pIdx}]: Invalid or missing security ticker "${ticker || '(blank)'}".`);
    }

    const rawLots = Array.isArray(posObj.lots) ? posObj.lots : [];
    if (rawLots.length === 0) {
      errors.push(`Position[${pIdx}] (${ticker || 'unknown'}): lots[] array is required and must be non-empty.`);
    }

    const isTaxable = !acctMeta || normalizeTaxBucket(acctMeta.taxBucket || 'Taxable') === 'Taxable';
    const cleanLots = [];
    rawLots.forEach((lot, lIdx) => {
      const l = lot && typeof lot === 'object' ? lot : {};
      const sh = Number(l.shares);
      if (!Number.isFinite(sh) || sh <= 0) {
        errors.push(`Position[${pIdx}] Lot[${lIdx}] (${ticker}): shares must be a finite number > 0.`);
        return;
      }
      const rawBasis = l.costBasisTotal !== undefined ? l.costBasisTotal
        : (l.costBasisUsd !== undefined ? l.costBasisUsd : l.costBasis);
      const basis = Number(rawBasis);
      if (!Number.isFinite(basis) || basis < 0) {
        errors.push(`Position[${pIdx}] Lot[${lIdx}] (${ticker}): costBasisUsd/costBasisTotal must be >= 0.`);
        return;
      }
      if (l.costBasisPerShare !== undefined && l.costBasisPerShare !== null && l.costBasisPerShare !== '') {
        const cps = Number(l.costBasisPerShare);
        if (!Number.isFinite(cps) || cps < 0 || Math.abs((sh * cps) - basis) > Math.max(0.25, sh * 0.02)) {
          errors.push(`Position[${pIdx}] Lot[${lIdx}] (${ticker}): costBasisPerShare (${cps}) disagrees with shares (${sh}) * basis (${basis}).`);
          return;
        }
      }
      const acqDate = String(l.acquisitionDate || '').trim().slice(0, 10);
      if (isTaxable && !/^\d{4}-\d{2}-\d{2}$/.test(acqDate)) {
        errors.push(`Position[${pIdx}] Lot[${lIdx}] (${ticker}): Taxable lot acquisitionDate "${acqDate}" must be YYYY-MM-DD.`);
        return;
      }
      if (acqDate && !/^\d{4}-\d{2}-\d{2}$/.test(acqDate)) {
        errors.push(`Position[${pIdx}] Lot[${lIdx}] (${ticker}): invalid acquisitionDate "${acqDate}".`);
        return;
      }
      if (acqDate && acqDate > asOfDate) {
        errors.push(`Position[${pIdx}] Lot[${lIdx}] (${ticker}): acquisitionDate (${acqDate}) cannot be in the future (> ${asOfDate}).`);
        return;
      }
      cleanLots.push({
        acquisitionDate: acqDate || '',
        shares: Number(sh.toFixed(6)),
        costBasisTotal: Number(basis.toFixed(2)),
        costBasisPerShare: Number((basis / sh).toFixed(4))
      });
    });

    if (cleanLots.length > 0) {
      const sumShares = Number(cleanLots.reduce((s, x) => s + x.shares, 0).toFixed(6));
      const sumBasisUsd = Number(cleanLots.reduce((s, x) => s + x.costBasisTotal, 0).toFixed(2));
      // R320-02: Statement totals are mandatory (finite) on every position — never optional.
      const isBlankVal = v => v === undefined || v === null || String(v).trim() === '';
      const stmtSh = isBlankVal(posObj.statementTotalShares) ? NaN : Number(posObj.statementTotalShares);
      const stmtCb = isBlankVal(posObj.statementTotalCostBasisUsd) ? NaN : Number(posObj.statementTotalCostBasisUsd);
      if (!Number.isFinite(stmtSh)) {
        errors.push(`Position[${pIdx}] (${ticker}): statementTotalShares is required and must be a finite number copied from the statement's position total.`);
      } else if (Math.abs(sumShares - stmtSh) > 0.001) {
        errors.push(`Position[${pIdx}] (${ticker}) Share Checksum Mismatch: sum(lots.shares)=${sumShares} vs statementTotalShares=${posObj.statementTotalShares}.`);
      }
      if (!Number.isFinite(stmtCb)) {
        errors.push(`Position[${pIdx}] (${ticker}): statementTotalCostBasisUsd is required and must be a finite number copied from the statement's position total.`);
      } else if (Math.abs(sumBasisUsd - stmtCb) > 0.10) {
        errors.push(`Position[${pIdx}] (${ticker}) Basis Checksum Mismatch: sum(lots.costBasis)=${sumBasisUsd.toFixed(2)} vs statementTotalCostBasisUsd=${posObj.statementTotalCostBasisUsd}.`);
      }

      // R320-02: Model-supplied totals are self-attested. Independent verification must come from the
      // user typing the statement totals into the drawer, or from live SimpleFIN aggregate rows in Tab 03.
      const confirmKey = `${resolvedAcct}::${ticker}`;
      const confMap = opts.userConfirmedStatementTotals && typeof opts.userConfirmedStatementTotals === 'object' ? opts.userConfirmedStatementTotals : {};
      const userConf = confMap[confirmKey] || confMap[`${rawAcct}::${ticker}`] || null;
      let sharesVerifiedBy = '';
      let basisVerifiedBy = '';
      let userConfirmedShares = '';
      let userConfirmedBasisUsd = '';
      if (userConf && typeof userConf === 'object') {
        if (!isBlankVal(userConf.shares)) {
          userConfirmedShares = String(userConf.shares).trim();
          const uSh = Number(String(userConf.shares).replace(/,/g, ''));
          if (!Number.isFinite(uSh) || Math.abs(uSh - sumShares) > 0.001) {
            errors.push(`Position[${pIdx}] (${ticker}) User-Confirmed Share Total Mismatch: you entered ${userConfirmedShares} but sum(lots.shares)=${sumShares}.`);
          } else {
            sharesVerifiedBy = 'USER_CONFIRMED';
          }
        }
        const rawUserBasis = !isBlankVal(userConf.costBasisUsd) ? userConf.costBasisUsd : userConf.basisUsd;
        if (!isBlankVal(rawUserBasis)) {
          userConfirmedBasisUsd = String(rawUserBasis).trim();
          const uCb = Number(String(rawUserBasis).replace(/[$,]/g, ''));
          if (!Number.isFinite(uCb) || Math.abs(uCb - sumBasisUsd) > 0.10) {
            errors.push(`Position[${pIdx}] (${ticker}) User-Confirmed Basis Total Mismatch: you entered ${userConfirmedBasisUsd} but sum(lots.costBasis)=${sumBasisUsd.toFixed(2)}.`);
          } else {
            basisVerifiedBy = 'USER_CONFIRMED';
          }
        }
      }
      const simpleFinSrc = CONFIG.INGESTION.LOT_SOURCES.SIMPLEFIN_AGG;
      const liveAgg = (holdings || []).filter(h => h &&
        String(h.accountId || '').trim() === resolvedAcct &&
        String(h.ticker || '').trim().toUpperCase() === ticker &&
        String(h.lotSource || '') === simpleFinSrc);
      if (liveAgg.length > 0) {
        const liveSh = Number(liveAgg.reduce((s, h) => s + (parseFloat(h.shares) || 0), 0).toFixed(6));
        const liveCb = Number(liveAgg.reduce((s, h) => s + (parseFloat(h.costBasis) || 0), 0).toFixed(2));
        if (!sharesVerifiedBy && Math.abs(liveSh - sumShares) <= 0.001) sharesVerifiedBy = 'SIMPLEFIN_LIVE';
        if (!basisVerifiedBy && liveCb > 0 && Math.abs(liveCb - sumBasisUsd) <= 0.10) basisVerifiedBy = 'SIMPLEFIN_LIVE';
      }

      if (acctMeta && ticker) {
        normalizedPositions.push({
          accountId: resolvedAcct,
          requestedAccountId: rawAcct,
          accountMeta: acctMeta,
          ticker,
          sumShares,
          sumBasisUsd,
          statementTotalShares: Number.isFinite(stmtSh) ? stmtSh : null,
          statementTotalCostBasisUsd: Number.isFinite(stmtCb) ? stmtCb : null,
          checksumKey: confirmKey,
          sharesVerifiedBy,
          basisVerifiedBy,
          userConfirmedShares,
          userConfirmedBasisUsd,
          lots: cleanLots
        });
      }
    }
  });

  if (errors.length > 0) {
    const cleanErrs = errors.map(e => (typeof maskUnredactedOperationalText === 'function' ? maskUnredactedOperationalText(e) : e));
    return {
      ok: false,
      valid: false,
      dryRun,
      custodian: String(p.custodian || 'EXT_STATEMENT'),
      errors: cleanErrs,
      groups: [],
      summary: `[VALIDATION FAILED] ${cleanErrs.join(' | ')}`
    };
  }

  // R320-02: Every position's share AND basis totals must be independently verified before any Tab 03 write.
  const unverifiedPositions = normalizedPositions.filter(pos => !pos.sharesVerifiedBy || !pos.basisVerifiedBy);
  const applyReady = unverifiedPositions.length === 0;
  if (!dryRun && !applyReady) {
    const blockErr = `Apply blocked (R320-02): ${unverifiedPositions.length} position(s) have Missing / Unconfirmed statement checksums (${unverifiedPositions.map(x => x.ticker).join(', ')}). Type the share and cost-basis totals exactly as printed on your statement, then Preview & Validate again.`;
    const cleanBlock = typeof maskUnredactedOperationalText === 'function' ? maskUnredactedOperationalText(blockErr) : blockErr;
    return {
      ok: false,
      valid: false,
      dryRun,
      applyReady: false,
      custodian: String(p.custodian || 'EXT_STATEMENT'),
      errors: [cleanBlock],
      groups: [],
      summary: `[VALIDATION FAILED] ${cleanBlock}`
    };
  }

  const custodianLabel = String(p.custodian || 'EXT_STATEMENT').trim();
  const groups = [];
  const undoPriorSnapshot = [];
  let totalProposedLots = 0;
  let totalProposedBasisUsd = 0;
  let totalProposedShares = 0;
  let totalPreserved1091d = 0;

  for (const pos of normalizedPositions) {
    const priorLots = (holdings || []).filter(h =>
      h && String(h.accountId || '').trim() === pos.accountId && String(h.ticker || '').trim().toUpperCase() === pos.ticker
    );
    const priorShares = Number(priorLots.reduce((s, l) => s + (parseFloat(l.shares) || 0), 0).toFixed(4));
    const priorBasisUsd = Number(priorLots.reduce((s, l) => s + (parseFloat(l.costBasis !== undefined ? l.costBasis : l.costBasisTotal) || 0), 0).toFixed(2));
    const shareDelta = Number((pos.sumShares - priorShares).toFixed(4));
    const basisDeltaUsd = Number((pos.sumBasisUsd - priorBasisUsd).toFixed(2));

    undoPriorSnapshot.push({
      accountId: pos.accountId,
      ticker: pos.ticker,
      // R320-03: full-fidelity snapshot incl. lotSource/reconStatus (Cols R:S) and § 1091(d)/§ 1223(3) Cols U:W
      priorLots: _snapshotPriorLotsForUndo(hSheet, priorLots, pos.accountId, pos.ticker)
    });

    const priorForAnomaly = priorLots.map(l => ({
      acquisitionDate: l.acquisitionDate instanceof Date ? l.acquisitionDate.toISOString().slice(0, 10) : String(l.acquisitionDate || '').slice(0, 10),
      shares: parseFloat(l.shares) || 0,
      costBasisPerShare: (parseFloat(l.shares) || 0) > 0 ? ((parseFloat(l.costBasis) || 0) / (parseFloat(l.shares) || 1)) : 0
    }));
    const fifoCheck = detectFifoDisposalAnomaly(pos.accountId, pos.ticker, priorForAnomaly, pos.lots);

    const preservedMatches = [];
    pos.lots.forEach((nl, idx) => {
      const matchKey = `${pos.accountId}::${pos.ticker}::${String(nl.acquisitionDate || '').slice(0, 10)}::${Number(nl.shares || 0).toFixed(4)}`;
      if (adj1091dByLotKey[matchKey]) {
        preservedMatches.push({
          idx,
          acqDate: nl.acquisitionDate,
          shares: nl.shares,
          adj: adj1091dByLotKey[matchKey]
        });
      }
    });
    totalPreserved1091d += preservedMatches.length;
    totalProposedLots += pos.lots.length;
    totalProposedBasisUsd = Number((totalProposedBasisUsd + pos.sumBasisUsd).toFixed(2));
    totalProposedShares = Number((totalProposedShares + pos.sumShares).toFixed(6));

    let applied = false;
    if (!dryRun && hSheet) {
      reconcileCustodianCsvLots(hSheet, pos.accountMeta, pos.ticker, pos.lots);
      if (preservedMatches.length > 0 && hSheet.getDataRange) {
        const refreshed = hSheet.getDataRange().getValues();
        for (const pm of preservedMatches) {
          for (let r = 3; r < refreshed.length; r++) {
            const rowAcct = String(refreshed[r][1] || '').trim();
            const rowTkr = String(refreshed[r][3] || '').trim().toUpperCase();
            const rowSh = Number(parseFloat(refreshed[r][5]) || 0).toFixed(4);
            const rawDt = refreshed[r][10];
            const rowDt = rawDt instanceof Date ? rawDt.toISOString().slice(0, 10) : String(rawDt || '').slice(0, 10);
            if (rowAcct === pos.accountId && rowTkr === pos.ticker && rowDt === pm.acqDate && rowSh === Number(pm.shares).toFixed(4)) {
              hSheet.getRange(r + 1, 21, 1, 3).setValues([[
                pm.adj.unadjustedBasis || '',
                pm.adj.washSaleBasisAdj || '',
                pm.adj.tackedAcquisitionDate || ''
              ]]);
              break;
            }
          }
        }
      }
      applied = true;
    } else if (!dryRun && Array.isArray(opts.holdings)) {
      applied = true;
    }

    groups.push({
      accountId: pos.accountId,
      requestedAccountId: pos.requestedAccountId,
      ticker: pos.ticker,
      priorLotCount: priorLots.length,
      proposedLotCount: pos.lots.length,
      priorShares,
      proposedShares: pos.sumShares,
      shareDelta,
      priorBasisUsd,
      proposedBasisUsd: pos.sumBasisUsd,
      basisDeltaUsd,
      checksumKey: pos.checksumKey,
      statementTotalShares: pos.statementTotalShares,
      statementTotalCostBasisUsd: pos.statementTotalCostBasisUsd,
      checksumSharesPassed: Boolean(pos.sharesVerifiedBy),
      checksumBasisPassed: Boolean(pos.basisVerifiedBy),
      checksumVerified: Boolean(pos.sharesVerifiedBy && pos.basisVerifiedBy),
      checksumSource: (pos.sharesVerifiedBy && pos.basisVerifiedBy)
        ? Array.from(new Set([pos.sharesVerifiedBy, pos.basisVerifiedBy])).join('+')
        : 'UNCONFIRMED',
      userConfirmedShares: pos.userConfirmedShares,
      userConfirmedBasisUsd: pos.userConfirmedBasisUsd,
      fifoAnomaly: Boolean(fifoCheck && fifoCheck.anomalyDetected),
      fifoCheck,
      preserved1091dCount: preservedMatches.length,
      applied
    });
  }

  let logId = '';
  let undoPersist = null;
  if (!dryRun) {
    const rawDetail = `[${custodianLabel}] ` + groups.map(g =>
      `${g.accountId} ${g.ticker}: ${g.priorShares} sh ($${g.priorBasisUsd.toFixed(2)}) -> ${g.proposedShares} sh ($${g.proposedBasisUsd.toFixed(2)}, ${g.proposedLotCount} lots)`
    ).join('; ');
    if (logSheet && typeof _getNextDecisionLogRow === 'function') {
      const nextRow = _getNextDecisionLogRow(logSheet);
      const logIdx = Math.max(1, nextRow - 3);
      logId = `LOG_${String(logIdx).padStart(3, '0')}`;
      logSheet.getRange(nextRow, 1, 1, 7).setValues([[
        logId,
        asOfDate,
        'AI_NORMALIZED_LOTS',
        typeof maskUnredactedOperationalText === 'function' ? maskUnredactedOperationalText(rawDetail) : rawDetail,
        totalProposedBasisUsd,
        totalProposedShares,
        'Human Confirmed AI Lot Proposal'
      ]]);
    } else {
      logId = 'LOG_AI_LOTS_' + asOfDate.replace(/-/g, '');
    }

    // R320-04: byte-budgeted undo persistence (no silent catch; overflow offloads or clears stale history + warns)
    undoPersist = typeof _persistAiProposalUndoEntry === 'function'
      ? _persistAiProposalUndoEntry({
        logId,
        asOfDate,
        timestampIso: new Date().toISOString(),
        proposalKind: 'NORMALIZED_LOTS',
        previousHoldings: undoPriorSnapshot
      }, { propsStore: opts.propsStore, ss })
      : { undoAvailable: false, storage: 'NONE', warning: 'Undo unavailable for this apply: undo persistence helper not loaded.' };

    if (ss && !__POS_UNIT_TEST_ISOLATION__) {
      try {
        if (hSheet && typeof verifyTaxableShareTotals === 'function') verifyTaxableShareTotals(hSheet, null, ss.getSheetByName(CONFIG.TABS.DASHBOARD));
        if (typeof runIndependentReconciliation === 'function') runIndependentReconciliation({ ss, logAlways: false });
        if (typeof autoExportLatestHouseholdSnapshotToDrive === 'function') autoExportLatestHouseholdSnapshotToDrive({ ss });
      } catch (e) { }
    }
  }

  const statusTag = dryRun ? (applyReady ? 'PREVIEW VALID' : 'PREVIEW — CHECKSUM UNCONFIRMED') : 'APPLIED';
  const rawSummary = `[${statusTag} | ${custodianLabel}] ` + groups.map(g =>
    `${g.accountId} ${g.ticker}: ${g.priorLotCount} lots (${g.priorShares} sh, $${g.priorBasisUsd.toFixed(2)}) -> ${g.proposedLotCount} lots (${g.proposedShares} sh, $${g.proposedBasisUsd.toFixed(2)})${g.checksumVerified ? '' : ' [❌ Missing / Unconfirmed Checksum]'}${g.preserved1091dCount > 0 ? ` [Preserved ${g.preserved1091dCount} §1091(d) lot(s)]` : ''}${g.fifoAnomaly ? ' [⚠️ FIFO ANOMALY]' : ''}`
  ).join(' | ') + (undoPersist && undoPersist.warning ? ` | ⚠️ ${undoPersist.warning}` : '');

  return {
    ok: groups.length > 0,
    valid: true,
    dryRun,
    applyReady,
    unconfirmedChecksumCount: unverifiedPositions.length,
    custodian: custodianLabel,
    errors: [],
    groups,
    totalProposedLots,
    totalProposedShares,
    totalProposedBasisUsd,
    preserved1091dCount: totalPreserved1091d,
    logId,
    undoAvailable: undoPersist ? Boolean(undoPersist.undoAvailable) : false,
    undoStorage: undoPersist ? String(undoPersist.storage || 'NONE') : 'NONE',
    undoWarning: undoPersist ? String(undoPersist.warning || '') : '',
    summary: typeof maskUnredactedOperationalText === 'function' ? maskUnredactedOperationalText(rawSummary) : rawSummary
  };
}

function _isoDateCellForUndo(v) {
  if (v instanceof Date && !isNaN(v.getTime())) {
    const tz = (!__POS_UNIT_TEST_ISOLATION__ && typeof Session !== 'undefined' && Session.getScriptTimeZone) ? Session.getScriptTimeZone() : '';
    return (tz && typeof Utilities !== 'undefined' && Utilities.formatDate) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v.toISOString().slice(0, 10);
  }
  return String(v === undefined || v === null ? '' : v).trim().slice(0, 10);
}

/**
 * R320-03: Full-fidelity prior-lot snapshot for AI proposal Undo. Reads Tab 03 rows directly (Cols A:W) so
 * lotSource / reconStatus (Cols R:S) and § 1091(d) Unadjusted_Cost_Basis / Wash_Sale_Basis_Adj_1091d and
 * § 1223(3) Tacked_Acquisition_Date_1223 (Cols U:W) survive a rollback. Falls back to holdings objects.
 * Empty optional fields are omitted to keep the undo entry inside the Script Properties byte budget.
 */
function _snapshotPriorLotsForUndo(hSheet, fallbackLots, accountId, ticker) {
  const compact = (lot) => {
    const out = { acquisitionDate: lot.acquisitionDate, shares: lot.shares, costBasisTotal: lot.costBasisTotal };
    for (const k of ['lotSource', 'reconStatus', 'unadjustedBasis', 'washSaleBasisAdj', 'tackedAcquisitionDate']) {
      const v = lot[k];
      if (v !== undefined && v !== null && v !== '' && !(typeof v === 'number' && (v === 0 || !Number.isFinite(v)))) out[k] = v;
    }
    return out;
  };
  if (hSheet && typeof hSheet.getLastRow === 'function' && typeof hSheet.getRange === 'function') {
    const out = [];
    const lastRow = hSheet.getLastRow();
    if (lastRow >= 4) {
      const rows = hSheet.getRange(4, 1, lastRow - 3, 23).getValues();
      for (const r of rows) {
        if (String(r[1] || '').trim() !== accountId || String(r[3] || '').trim().toUpperCase() !== ticker) continue;
        out.push(compact({
          acquisitionDate: _isoDateCellForUndo(r[10]),
          shares: parseFloat(r[5]) || 0,
          costBasisTotal: parseFloat(r[8]) || 0,
          lotSource: String(r[17] || '').trim(),
          reconStatus: String(r[18] || '').trim(),
          unadjustedBasis: parseFloat(r[20]),
          washSaleBasisAdj: parseFloat(r[21]),
          tackedAcquisitionDate: _isoDateCellForUndo(r[22])
        }));
      }
    }
    return out;
  }
  return (fallbackLots || []).map(l => compact({
    acquisitionDate: _isoDateCellForUndo(l.acquisitionDate),
    shares: parseFloat(l.shares) || 0,
    costBasisTotal: parseFloat(l.costBasis !== undefined ? l.costBasis : l.costBasisTotal) || 0,
    lotSource: String(l.lotSource || '').trim(),
    reconStatus: String(l.reconciliationStatus || l.reconStatus || '').trim(),
    unadjustedBasis: parseFloat(l.unadjustedBasis),
    washSaleBasisAdj: parseFloat(l.washSaleBasisAdj),
    tackedAcquisitionDate: _isoDateCellForUndo(l.tackedAcquisitionDate)
  }));
}

/**
 * R320-03: After `reconcileCustodianCsvLots` rewrites Cols A:T for an Undo, restore each prior lot's
 * lotSource / reconStatus (Cols R:S) and § 1091(d) / § 1223(3) Cols U:W onto its deterministic Lot_ID row.
 */
function _restorePriorLotMetadataAfterUndo(hSheet, accountId, ticker, priorLots) {
  if (!hSheet || typeof hSheet.getDataRange !== 'function' || !Array.isArray(priorLots) || priorLots.length === 0) return 0;
  const data = hSheet.getDataRange().getValues();
  const rowByLotId = {};
  for (let r = 3; r < data.length; r++) {
    if (data[r] && data[r][0]) rowByLotId[String(data[r][0])] = r;
  }
  let restored = 0;
  priorLots.forEach((lot, idx) => {
    const dateCompact = String(lot.acquisitionDate || '00000000').replace(/-/g, '');
    const lotId = `${accountId}_${ticker}_${dateCompact}_L${idx + 1}`;
    const r = rowByLotId[lotId];
    if (r === undefined) return;
    if (lot.lotSource || lot.reconStatus) {
      hSheet.getRange(r + 1, 18, 1, 2).setValues([[lot.lotSource || data[r][17], lot.reconStatus || data[r][18]]]);
    }
    const has = v => v !== undefined && v !== null && v !== '';
    if (has(lot.unadjustedBasis) || has(lot.washSaleBasisAdj) || has(lot.tackedAcquisitionDate)) {
      hSheet.getRange(r + 1, 21, 1, 3).setValues([[
        has(lot.unadjustedBasis) ? lot.unadjustedBasis : '',
        has(lot.washSaleBasisAdj) ? lot.washSaleBasisAdj : '',
        has(lot.tackedAcquisitionDate) ? lot.tackedAcquisitionDate : ''
      ]]);
    }
    restored++;
  });
  return restored;
}




