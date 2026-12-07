#!/usr/bin/env node
/**
 * Portfolio Operating System (v3.16.0 | IPS v1.4.8)
 * Local Zero-Dependency Read-Only MCP Server (Model Context Protocol over stdio JSON-RPC 2.0)
 *
 * Connects Claude Desktop, Gemini CLI, or Cursor directly to Portfolio OS's deterministic
 * V8 engine using a Live Web App URL (`--live-url`), an exported Household Snapshot JSON
 * (`--snapshot`), or the built-in Synthetic Demo Household.
 *
 * Tool list and parameter schemas are generated strictly from `core/engine_registry.js`
 * (`kind === 'read'` — 14 single-purpose read engines). Default privacy mode is
 * `FULL_HOUSEHOLD` (real account names/IDs/lots; hard secrets/SSNs/SimpleFIN URLs stripped).
 * Pass `--privacy cliff-preserving` (or `zero-pii`) for pseudonymous `ACCT-*` / `OWNER-*` IDs with `1.0x` dollars.
 *
 * Usage:
 *   node mcp/portfolio_os_mcp_server.js [--snapshot path/to/snapshot.json] [--live-url https://...] [--privacy full-household|cliff-preserving]
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const readline = require('readline');
const { readSandboxGlobal } = require('./vm_sandbox_helper');
const { loadCore } = require('../core/load_core');
const {
  getPortfolioOsRegistryEntry,
  buildMcpToolSpecsFromRegistry
} = require('../core/engine_registry');

function loadPortfolioOsEngineContext(rootDir) {
  const core = loadCore({ rootDir });
  const sandbox = core.sandbox;
  sandbox.Logger = sandbox.Logger || { log: () => { } };
  sandbox.Session = sandbox.Session || {
    getScriptTimeZone: () => 'America/New_York',
    getEffectiveUser: () => ({ getEmail: () => 'mcp-local@example.com' }),
    getActiveUser: () => ({ getEmail: () => 'mcp-local@example.com' })
  };
  sandbox.SpreadsheetApp = sandbox.SpreadsheetApp || {
    getUi: () => ({ ButtonSet: { OK: 'OK', YES_NO: 'YES_NO' }, Button: { OK: 'OK', YES: 'YES' }, alert: () => 'OK' })
  };
  sandbox.Utilities = sandbox.Utilities || {
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    formatDate: (dateObj, tz, fmt) => {
      const dt = dateObj instanceof Date ? dateObj : new Date(dateObj);
      if (fmt === 'yyyy-MM-dd') return dt.toLocaleDateString('en-CA', { timeZone: tz || 'America/New_York' });
      return dt.toISOString();
    }
  };
  sandbox.__POS_UNIT_TEST_ISOLATION__ = true;
  return sandbox;
}

function _normalizeMcpPrivacyMode(rawPrivacy) {
  const up = String(rawPrivacy || 'FULL_HOUSEHOLD').trim().toUpperCase();
  if (up === 'CLIFF_PRESERVING' || up === 'CLIFF-PRESERVING' || up === 'ZERO_PII' || up === 'ZERO-PII' || up === 'RATIO_PRESERVING' || up === 'HOMOMORPHIC_SCALED') {
    return 'CLIFF_PRESERVING';
  }
  return 'FULL_HOUSEHOLD';
}

function _normalizeSnapshotObject(sandbox, raw, sourceLabel) {
  const engineCfg = readSandboxGlobal(sandbox, 'CONFIG');
  const snap = raw.snapshot || raw;
  const rawAccounts = Array.isArray(snap.accounts) ? snap.accounts : [];
  const accounts = rawAccounts.map(r => {
    const obj = Array.isArray(r) ? ({
      accountId: String(r[0] || ''),
      accountName: String(r[1] || ''),
      custodian: String(r[2] || ''),
      accountNumber: String(r[3] || ''),
      owner: String(r[4] || 'Joint'),
      ownerAge: parseInt(r[5], 10) || 50,
      taxBucket: String(r[6] || 'Taxable'),
      specIdActive: Boolean(r[7]),
      dripDisabled: Boolean(r[8]),
      autoEtfBuysDisabled: Boolean(r[9]),
      planMenuCleared: Boolean(r[10]),
      history30dLogged: Boolean(r[11]),
      fractionalSupported: Boolean(r[12]),
      phase0Cleared: Boolean(r[7]) && Boolean(r[8]) && Boolean(r[9]) && Boolean(r[10]) && Boolean(r[11])
    }) : Object.assign({}, r);
    delete obj.simpleFinAccountId;
    return obj;
  });
  const rawLots = Array.isArray(snap.holdingsLots) ? snap.holdingsLots : (Array.isArray(snap.lots) ? snap.lots : []);
  const lots = rawLots.map(r => Array.isArray(r) ? ({
    lotId: String(r[0] || ''),
    accountId: String(r[1] || ''),
    taxBucket: String(r[2] || 'Taxable'),
    ticker: String(r[3] || ''),
    slotId: String(r[4] || ''),
    shares: parseFloat(r[5]) || 0,
    price: parseFloat(r[6]) || 0,
    marketValue: parseFloat(r[7]) || 0,
    costBasis: parseFloat(r[8]) || 0,
    costBasisPerShare: parseFloat(r[9]) || ((parseFloat(r[5]) || 0) > 0 ? (parseFloat(r[8]) || 0) / parseFloat(r[5]) : 0),
    acquisitionDate: String(r[10] || '').slice(0, 10),
    daysHeld: parseFloat(r[11]) || 400,
    holdingPeriod: String(r[12] || ((parseFloat(r[11]) || 400) >= 366 ? 'Long-Term' : 'Short-Term')),
    glDollar: parseFloat(r[13]) || 0,
    unrealizedPct: parseFloat(r[14]) || 0,
    reconciliationStatus: String(r[18] || 'VERIFIED')
  }) : r);
  const rawTxns = Array.isArray(snap.transactions) ? snap.transactions
    : (Array.isArray(snap.transactions61d) ? snap.transactions61d
      : (Array.isArray(snap.tx61d) ? snap.tx61d : []));
  const txns = rawTxns.map(r => Array.isArray(r) ? ({
    txnId: String(r[0] || ''),
    tradeDate: String(r[1] || '').slice(0, 10),
    accountId: String(r[2] || ''),
    taxBucket: String(r[3] || ''),
    type: String(r[4] || ''),
    ticker: String(r[5] || ''),
    amount: parseFloat(r[7]) || 0,
    daysSinceTrade: parseFloat(r[8]) || 0,
    shares: parseFloat(r[11]) || 0,
    realizedGL: r[12] !== undefined && r[12] !== '' ? parseFloat(r[12]) : undefined
  }) : r);

  const asOfRaw = String(snap.asOf || snap.asOfDate || (snap.exportedAt ? String(snap.exportedAt).slice(0, 10) : '') || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const cleanState = {
    source: sourceLabel,
    snapshotAsOf: asOfRaw,
    snapshotHash: String(snap.snapshotHash || ''),
    householdConfig: snap.household || snap.householdConfig || null,
    accounts,
    holdings: lots,
    txns,
    policyParams: snap.policyParams || {},
    prices: snap.prices || engineCfg.REFERENCE_PRICES
  };
  return typeof sandbox.maskUnredactedOperationalDeep === 'function'
    ? sandbox.maskUnredactedOperationalDeep(cleanState)
    : cleanState;
}

function loadSnapshotState(sandbox, snapshotPath, preloadedSnap) {
  if (preloadedSnap && typeof preloadedSnap === 'object') {
    return _normalizeSnapshotObject(sandbox, preloadedSnap, 'LIVE_WEB_APP');
  }
  if (snapshotPath && fs.existsSync(snapshotPath)) {
    const raw = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
    return _normalizeSnapshotObject(sandbox, raw, path.basename(snapshotPath));
  }
  const demo = sandbox.buildSyntheticDemoHouseholdFixture();
  return {
    source: 'SYNTHETIC_DEMO_HOUSEHOLD_V1',
    snapshotAsOf: String(demo.asOfDate || '2026-11-27').slice(0, 10),
    snapshotHash: '',
    householdConfig: demo.householdConfig || null,
    accounts: demo.accounts,
    holdings: demo.lots,
    txns: demo.txns,
    policyParams: demo.policyParams || { PHASE4_ACTIVE: false },
    prices: demo.prices
  };
}

function _computeSnapshotAgeInfo(snapshotAsOf, referenceDateIso) {
  const refIso = (referenceDateIso && /^\d{4}-\d{2}-\d{2}/.test(String(referenceDateIso)))
    ? String(referenceDateIso).slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const snapIso = (snapshotAsOf && /^\d{4}-\d{2}-\d{2}/.test(String(snapshotAsOf)))
    ? String(snapshotAsOf).slice(0, 10)
    : refIso;
  const refMs = new Date(refIso + 'T12:00:00Z').getTime();
  const snapMs = new Date(snapIso + 'T12:00:00Z').getTime();
  const ageDays = Math.max(0, Math.floor((refMs - snapMs) / 86400000));
  const staleWarning = ageDays > 3
    ? `Snapshot is ${ageDays} days old (as of ${snapIso}); export or sync a fresh snapshot before placing trades.`
    : '';
  return { snapshotAsOf: snapIso, referenceDate: refIso, ageDays, staleWarning };
}

function createPortfolioOsMcpHandler(opts) {
  const o = opts || {};
  const rootDir = o.rootDir || path.resolve(__dirname, '..');
  const sandbox = o.sandbox || loadPortfolioOsEngineContext(rootDir);
  const privacyMode = _normalizeMcpPrivacyMode(o.privacyMode);

  let state = null;
  let builtSnapshotInfo = null;
  let snapshotAsOf = '';
  let snapshotHash = '';
  let pseudoToRealMap = {};
  let realToPseudoMap = {};
  let lastMtimeMs = null;

  function _rebuildSnapshotState(nextState) {
    state = nextState;
    builtSnapshotInfo = null;
    if (typeof sandbox.buildHouseholdSnapshotWithLocalMap === 'function') {
      builtSnapshotInfo = sandbox.buildHouseholdSnapshotWithLocalMap({
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        prices: state.prices,
        policyParams: state.policyParams,
        householdConfig: state.householdConfig || undefined,
        asOfDate: state.snapshotAsOf,
        privacyMode
      });
    }
    snapshotAsOf = state.snapshotAsOf || (builtSnapshotInfo && builtSnapshotInfo.snapshot && builtSnapshotInfo.snapshot.asOf) || new Date().toISOString().slice(0, 10);
    snapshotHash = state.snapshotHash || (builtSnapshotInfo && builtSnapshotInfo.snapshot && builtSnapshotInfo.snapshot.snapshotHash) || '';
    pseudoToRealMap = (builtSnapshotInfo && builtSnapshotInfo.pseudoToRealMap) || {};
    realToPseudoMap = (builtSnapshotInfo && builtSnapshotInfo.realToPseudoMap) || {};
  }

  function refreshStateIfNeeded() {
    if (o.state) {
      if (!state) _rebuildSnapshotState(o.state);
      return;
    }
    if (o.snapshotPath && fs.existsSync(o.snapshotPath)) {
      const st = fs.statSync(o.snapshotPath);
      if (lastMtimeMs === null || st.mtimeMs !== lastMtimeMs) {
        lastMtimeMs = st.mtimeMs;
        _rebuildSnapshotState(loadSnapshotState(sandbox, o.snapshotPath, null));
      }
      return;
    }
    if (!state) {
      _rebuildSnapshotState(loadSnapshotState(sandbox, o.snapshotPath, o.preloadedSnap));
    }
  }

  refreshStateIfNeeded();

  // Generate MCP tools strictly from the canonical core/engine_registry.js read tools
  const tools = buildMcpToolSpecsFromRegistry();

  function _mapAccountIdsToPseudo(val) {
    if (privacyMode === 'FULL_HOUSEHOLD') return val;
    const entries = Object.entries(realToPseudoMap);
    if (!entries.length) return val;
    if (typeof val === 'string') {
      let s = val;
      for (const [realId, pseudoId] of entries) s = s.split(realId).join(pseudoId);
      return s;
    }
    if (Array.isArray(val)) return val.map(_mapAccountIdsToPseudo);
    if (val && typeof val === 'object') {
      const out = {};
      for (const k of Object.keys(val)) out[k] = _mapAccountIdsToPseudo(val[k]);
      return out;
    }
    return val;
  }

  function _sanitizeMcpTextPayload(objOrVal) {
    if (privacyMode === 'FULL_HOUSEHOLD') {
      const masked = typeof sandbox.maskUnredactedOperationalDeep === 'function' ? sandbox.maskUnredactedOperationalDeep(objOrVal) : objOrVal;
      const txt = JSON.stringify(masked, null, 2);
      const sec = typeof sandbox.scanForHardSecrets === 'function' ? sandbox.scanForHardSecrets(txt) : { clean: true };
      if (!sec.clean) {
        throw new Error('Hard-secret gate blocked MCP response.');
      }
      return txt;
    }
    const pseudoMapped = _mapAccountIdsToPseudo(objOrVal);
    const cleaned = typeof sandbox.scrubStringsDeep === 'function' ? sandbox.scrubStringsDeep(pseudoMapped) : pseudoMapped;
    const txt = JSON.stringify(cleaned, null, 2);
    const pii = sandbox.scanForPiiLeaks(txt);
    const sfx = sandbox.scanForNonSyntheticAccountSuffixes(txt);
    if (!pii.clean || !sfx.clean) {
      throw new Error('Zero-PII gate blocked MCP response.');
    }
    return txt;
  }

  const MCP_RESOURCES = [
    {
      uri: 'portfolio-os://household/snapshot',
      name: 'Live HouseholdSnapshot v1',
      description: 'Deterministic PortfolioOS_HouseholdSnapshot_v1 JSON with per-account cash reconciliation, precomputed digest, FI targets, accounts, and tax lots.',
      mimeType: 'application/json'
    },
    {
      uri: 'portfolio-os://policy/ips-config',
      name: 'Active IPS Policy & Statutory Tax Pack',
      description: 'Active Policy_Config parameters, Household Profile, FI targets / outside net-worth metadata, and active cited IRS tax pack summary.',
      mimeType: 'application/json'
    },
    {
      uri: 'portfolio-os://reference/glossary',
      name: 'Plain-English Investing & Tax Glossary',
      description: 'Beginner-friendly definitions of Portfolio OS guardrails, wash-sale rules, SpecID, limit collars, and tax terms.',
      mimeType: 'application/json'
    },
    {
      uri: 'portfolio-os://reference/concepts',
      name: 'Concept Library v1 (40+ Reviewed Cards)',
      description: 'Structured 3-depth investing, tax-cliff, wash-sale, and Dual-MCP concept cards with IRS & IPS citations.',
      mimeType: 'application/json'
    }
  ];

  const MCP_PROMPTS = [
    {
      name: 'monthly_10min_session',
      description: 'Run a calm 10-minute monthly check-in grounded in ⚡ Today, wash-sale firewalls, and cash reconciliation.',
      arguments: [{ name: 'depositUsd', description: 'Optional new cash deposit amount ($)', required: false }]
    },
    {
      name: 'explain_cash_and_trade',
      description: 'Explain how deployable cash vs CASH_P4 wave reserve was determined for an account and walk through exact buy orders.',
      arguments: [{ name: 'accountId', description: 'Optional Account ID (e.g. ACCT-TAX-01 or real ID)', required: false }]
    },
    {
      name: 'year_end_tax_and_roth_review',
      description: 'Run December checklist, Backdoor Roth pro-rata check, Q4 safe harbor, and 0% LTCG / ACA / IRMAA headroom review.',
      arguments: [{ name: 'proposedRothConversionUsd', description: 'Optional Roth conversion amount ($)', required: false }]
    },
    {
      name: 'stage_with_broker_mcp',
      description: 'Dual-MCP Brain + Hands workflow: pull deterministic Portfolio OS tickets and stage human-approved Limit orders on a connected broker MCP.',
      arguments: [{ name: 'waveNumber', description: 'Optional staged wave number (defaults to next due wave)', required: false }]
    },
    {
      name: 'normalize_custodian_statement',
      description: 'Convert any Vanguard, IBKR, E*Trade, Merrill, or PDF tax-lot statement into a checksum-verified PortfolioOS_AiProposal_v1 (NORMALIZED_LOTS) JSON block.',
      arguments: [
        { name: 'custodian', description: 'Optional custodian name (e.g. Vanguard, IBKR)', required: false },
        { name: 'accountId', description: 'Optional registered Account ID (or ACCT-* alias)', required: false },
        { name: 'ticker', description: 'Optional primary ETF/stock ticker symbol', required: false }
      ]
    },
    {
      name: 'guided_ips_setup_interview',
      description: 'Conduct a plain-English IPS & Household setup interview and emit a PortfolioOS_AiProposal_v1 (POLICY_OR_PROFILE_UPDATE) JSON diff for Google Sheets confirmation.',
      arguments: [{ name: 'goalSummary', description: 'Optional summary of household goals or upcoming life changes', required: false }]
    },
    {
      name: 'annual_value_and_tax_alpha_report',
      description: 'Generate a quantified annual value & tax-alpha summary covering advisory fee savings (10y compounded), TLH savings, asset-location shield, and hygiene audit.',
      arguments: [{ name: 'taxYear', description: 'Optional tax year (e.g. 2026 or 2027)', required: false }]
    }
  ];

  function readResource(uri) {
    refreshStateIfNeeded();
    const ageInfo = _computeSnapshotAgeInfo(snapshotAsOf, o.referenceDate);
    if (uri === 'portfolio-os://household/snapshot') {
      const snapObj = Object.assign({}, (builtSnapshotInfo && builtSnapshotInfo.snapshot) || { schema: 'PortfolioOS_HouseholdSnapshot_v1', accounts: state.accounts }, {
        source: state.source,
        privacyMode,
        snapshotAsOf: ageInfo.snapshotAsOf,
        snapshotHash
      });
      if (ageInfo.staleWarning) snapObj.snapshotStaleWarning = ageInfo.staleWarning;
      return {
        contents: [{ uri, mimeType: 'application/json', text: _sanitizeMcpTextPayload(snapObj) }]
      };
    }
    if (uri === 'portfolio-os://policy/ips-config') {
      const resolvedTp = typeof sandbox.resolveStatutoryTaxPack === 'function'
        ? sandbox.resolveStatutoryTaxPack(undefined, { householdConfig: state.householdConfig, policyParams: state.policyParams, asOfDate: snapshotAsOf })
        : null;
      const fiContext = typeof sandbox.resolveHouseholdFiAndOutsideContext === 'function'
        ? sandbox.resolveHouseholdFiAndOutsideContext({ householdConfig: state.householdConfig, policyParams: state.policyParams })
        : null;
      const cfgPayload = {
        engineVersion: readSandboxGlobal(sandbox, 'CONFIG.VERSION'),
        policyVersion: readSandboxGlobal(sandbox, 'CONFIG.POLICY_VERSION'),
        privacyMode,
        snapshotAsOf: ageInfo.snapshotAsOf,
        policyParams: state.policyParams || {},
        householdProfile: state.householdConfig || {},
        fiAndOutsideContext: fiContext,
        activeTaxPack: resolvedTp ? {
          status: resolvedTp.status,
          requestedYear: resolvedTp.requestedYear,
          resolvedYear: resolvedTp.resolvedYear,
          packId: resolvedTp.pack && resolvedTp.pack.packId,
          citations: resolvedTp.pack && resolvedTp.pack.citations
        } : null
      };
      return {
        contents: [{ uri, mimeType: 'application/json', text: _sanitizeMcpTextPayload(cfgPayload) }]
      };
    }
    if (uri === 'portfolio-os://reference/glossary') {
      const glossary = typeof sandbox.getPlainEnglishGlossary === 'function'
        ? sandbox.getPlainEnglishGlossary('')
        : { items: [] };
      return {
        contents: [{ uri, mimeType: 'application/json', text: _sanitizeMcpTextPayload(glossary) }]
      };
    }
    if (uri === 'portfolio-os://reference/concepts') {
      const lib = typeof sandbox.getConceptLibrary === 'function'
        ? sandbox.getConceptLibrary()
        : { version: 'CONCEPT-LIB-2026-11.v1', count: 0, cards: [] };
      return {
        contents: [{ uri, mimeType: 'application/json', text: _sanitizeMcpTextPayload(lib) }]
      };
    }
    throw new Error(`Unknown MCP resource URI: ${uri}`);
  }

  function getPrompt(name, args) {
    refreshStateIfNeeded();
    const a = args || {};
    const def = MCP_PROMPTS.find(p => p.name === name);
    if (!def) throw new Error(`Unknown MCP prompt: ${name}`);
    let text = '';
    if (name === 'monthly_10min_session') {
      const depClause = a.depositUsd ? ` Also route $${Number(a.depositUsd) || 0} of new cash using \`preview_buy_tickets\`.` : '';
      text = `Run my calm 10-minute Portfolio OS session as of ${snapshotAsOf}. Call \`get_today\` first, inspect any blockers (\`RESOLVE_BLOCKER_FIRST\`) or unreconciled Taxable sales (\`check_unreconciled_sales\`), check wash-sale locks (\`scan_wash_sales\`), and tell me clearly whether I need to place any order in Google Sheets ⚡ Today or can safely close the workbook.${depClause}`;
    } else if (name === 'explain_cash_and_trade') {
      const acctTarget = privacyMode === 'FULL_HOUSEHOLD'
        ? String(a.accountId || 'my target Taxable account')
        : String(realToPseudoMap[String(a.accountId || '').trim()] || a.accountId || 'my target Taxable account');
      text = `Call \`get_today\` and \`inspect_lots\` for ${acctTarget}. Explain step-by-step how deployable cash vs \`CASH_SETTLE\` (30d dividend clock), \`CASH_CONTRIB\` (5d deposit clock), and \`CASH_P4\` reserve was computed, verify zero wash-sale locks via \`scan_wash_sales\`, and walk through the exact \`preview_buy_tickets\` order.`;
    } else if (name === 'year_end_tax_and_roth_review') {
      const convAmt = parseFloat(a.proposedRothConversionUsd) || 25000;
      text = `Run my year-end tax and retirement review as of ${snapshotAsOf}. Call \`scan_tax_harvest_and_q4\`, \`check_contribution_eligibility\`, \`plan_roth_and_aca_cliffs\` (testing $${convAmt.toFixed(0)} Roth conversion), and \`plan_tax_cliff_tradeoff_grid\`, flag any MISSING_INPUT fields strictly as \`NEEDS_INPUT\`, and check 0% LTCG, ACA 400% FPL, and IRMAA cliffs.`;
    } else if (name === 'stage_with_broker_mcp') {
      const waveNote = a.waveNumber ? ` (Wave ${parseInt(a.waveNumber, 10)})` : '';
      text = `Dual-MCP Brain + Hands workflow${waveNote}: Portfolio OS MCP is the deterministic household brain; any connected Brokerage MCP (e.g., Schwab MCP / SnapTrade) is strictly the execution hands.\n1) Call \`get_today\` and \`preview_staged_waves\` / \`preview_buy_tickets\` on \`portfolio-os\` first and inspect \`brokerExecutionSpec[]\`. NEVER recalculate IPS weights or override \`RESOLVE_BLOCKER_FIRST\`, \`CRITICAL_WASH_BLOCK\`, or \`PHASE4_BLACKOUT\`.\n2) Only for approved specs with a valid \`ticketSha256\` and \`humanApprovalRequired: true\`, query live Bid/Ask quotes on the Brokerage MCP to verify the spread fits Portfolio OS's \`maxBidAskSpreadUsd\` collar.\n3) Stage \`LIMIT\` orders (\`DAY\`, \`SPECIFIC_LOT\` on sells; NEVER automate cash transfers) requiring explicit human confirmation inside the broker UI before submission.`;
    } else if (name === 'normalize_custodian_statement') {
      const custHint = a.custodian ? ` from ${String(a.custodian).trim()}` : '';
      const tkrHint = a.ticker ? ` for ticker ${String(a.ticker).trim().toUpperCase()}` : '';
      const acctTarget = a.accountId
        ? (privacyMode === 'FULL_HOUSEHOLD'
          ? String(a.accountId).trim()
          : String(realToPseudoMap[String(a.accountId).trim()] || a.accountId).trim())
        : 'my matching registered accountId';
      text = `Read \`portfolio-os://household/snapshot\` first to inspect registered accounts and any existing \`§ 1091(d)\` tax lots. Then normalize the custodian lot table I provide${custHint}${tkrHint} (${acctTarget}) into ONE fenced \`json\` block conforming strictly to \`PortfolioOS_AiProposal_v1\` (\`proposalKind: "NORMALIZED_LOTS"\`) with \`statementTotalShares\`, \`statementTotalCostBasisUsd\`, and \`lots: [{ acquisitionDate, shares, costBasisUsd }]\` so Google Sheets \`⚡ Today -> Apply Validated AI Proposal\` can verify exact checksums before updating \`03_Holdings_&_Lots\`.`;
    } else if (name === 'guided_ips_setup_interview') {
      const goalClause = a.goalSummary ? ` Starting context: "${String(a.goalSummary).trim()}".` : '';
      text = `Read \`portfolio-os://policy/ips-config\` and call \`check_contribution_eligibility\`. Interview me in plain, friendly English across 4 steps (filing status & state, target archetype preset, annual spending / FI target / outside net worth, and HSA coverage / \`FRACTIONAL_MAX_ORDER_USD\` cap).${goalClause} Then emit ONE fenced \`json\` block conforming strictly to \`PortfolioOS_AiProposal_v1\` (\`proposalKind: "POLICY_OR_PROFILE_UPDATE"\`, \`payload: { policyUpdates, householdUpdates }\`) so I can preview the exact Old -> New diff table and confirm in Google Sheets.`;
    } else if (name === 'annual_value_and_tax_alpha_report') {
      const yrClause = a.taxYear ? ` for tax year ${parseInt(a.taxYear, 10) || 2026}` : '';
      text = `Call \`run_stress_and_estate_audit\` and \`check_rebalance\` to inspect \`annualValueReport\` and \`hygieneAudit\`${yrClause}. Summarize my quantified Annual Value & Tax-Alpha Report (advisory fee savings vs 25 bps robo + 10-year compounded impact at 6%, harvested TLH tax savings, bidirectional asset-location alpha across IRA bond shields and Taxable § 901 foreign tax credits, and any remaining hygiene drag) using exact deterministic dollars only.`;
    }
    const cleanText = privacyMode === 'CLIFF_PRESERVING' && typeof sandbox.scrubRawAccountNumbersInText === 'function'
      ? sandbox.scrubRawAccountNumbersInText(text)
      : (typeof sandbox.maskUnredactedOperationalText === 'function' ? sandbox.maskUnredactedOperationalText(text) : text);
    return {
      description: def.description,
      messages: [{ role: 'user', content: { type: 'text', text: cleanText } }]
    };
  }

  function executeTool(name, args) {
    refreshStateIfNeeded();
    const a = Object.assign({}, args || {});
    const resolved = getPortfolioOsRegistryEntry(name);
    if (!resolved || !resolved.entry) {
      throw new Error(`Unknown MCP tool: ${name}`);
    }
    if (resolved.entry.kind === 'stage') {
      throw new Error(`MCP server is strictly read-only; stage tool "${resolved.canonicalName}" is only available inside Google Sheets.`);
    }

    // Translate inbound pseudonymous ACCT-* argument -> real accountId for engine execution
    if (a.accountId && pseudoToRealMap[String(a.accountId).trim()]) {
      a.accountId = pseudoToRealMap[String(a.accountId).trim()];
    }

    let rawResult;
    if (typeof sandbox.executePortfolioOsCopilotTool === 'function') {
      rawResult = sandbox.executePortfolioOsCopilotTool(resolved.canonicalName, a, {
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        prices: state.prices,
        policyParams: state.policyParams,
        householdConfig: state.householdConfig || undefined,
        asOfDate: a.asOfDate || snapshotAsOf
      });
    } else {
      throw new Error('Core executePortfolioOsCopilotTool unavailable in sandbox.');
    }

    const ageInfo = _computeSnapshotAgeInfo(snapshotAsOf, o.referenceDate || a.referenceDate);
    const enriched = Object.assign({}, (rawResult && typeof rawResult === 'object') ? rawResult : { value: rawResult }, {
      source: state.source,
      privacyMode,
      snapshotAsOf: ageInfo.snapshotAsOf,
      snapshotHash
    });
    if (ageInfo.staleWarning) {
      enriched.snapshotStaleWarning = ageInfo.staleWarning;
    }
    if (privacyMode === 'FULL_HOUSEHOLD') {
      enriched.privacyNote = 'FULL_HOUSEHOLD default active: real account names and lot details are included (hard secrets/SSNs stripped). Pass --privacy cliff-preserving for ACCT-* pseudonyms.';
    }

    return { content: [{ type: 'text', text: _sanitizeMcpTextPayload(enriched) }] };
  }

  return function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return null;
    const id = msg.id !== undefined ? msg.id : null;
    try {
      refreshStateIfNeeded();
      if (msg.method === 'initialize') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {}, resources: {}, prompts: {} },
            serverInfo: {
              name: 'portfolio-os-mcp',
              version: readSandboxGlobal(sandbox, 'CONFIG.VERSION'),
              privacyMode,
              snapshotAsOf
            }
          }
        };
      }
      if (msg.method === 'notifications/initialized') return null;
      if (msg.method === 'ping') return { jsonrpc: '2.0', id, result: {} };
      if (msg.method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools } };
      if (msg.method === 'tools/call') {
        const res = executeTool(msg.params && msg.params.name, msg.params && msg.params.arguments);
        return { jsonrpc: '2.0', id, result: res };
      }
      if (msg.method === 'resources/list') return { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } };
      if (msg.method === 'resources/read') {
        const res = readResource(msg.params && msg.params.uri);
        return { jsonrpc: '2.0', id, result: res };
      }
      if (msg.method === 'prompts/list') return { jsonrpc: '2.0', id, result: { prompts: MCP_PROMPTS } };
      if (msg.method === 'prompts/get') {
        const res = getPrompt(msg.params && msg.params.name, msg.params && msg.params.arguments);
        return { jsonrpc: '2.0', id, result: res };
      }
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${msg.method}` } };
    } catch (err) {
      return { jsonrpc: '2.0', id, error: { code: -32000, message: err && err.message ? err.message : String(err) } };
    }
  };
}

function fetchLiveSnapshotJson(urlStr, hopsLeft) {
  const maxHops = hopsLeft === undefined ? 5 : hopsLeft;
  return new Promise((resolve, reject) => {
    const client = urlStr.startsWith('http://') ? http : https;
    client.get(urlStr, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxHops > 0) {
        res.resume();
        resolve(fetchLiveSnapshotJson(res.headers.location, maxHops - 1));
        return;
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(raw));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

if (require.main === module) {
  (async () => {
    const snapIdx = process.argv.indexOf('--snapshot');
    const snapshotPath = snapIdx >= 0 && process.argv[snapIdx + 1] ? path.resolve(process.argv[snapIdx + 1]) : '';
    const liveIdx = process.argv.indexOf('--live-url');
    const rawLiveUrl = (liveIdx >= 0 && process.argv[liveIdx + 1]) ? process.argv[liveIdx + 1] : (process.env.POS_MCP_LIVE_URL || '');
    const privIdx = process.argv.indexOf('--privacy');
    const privacyMode = _normalizeMcpPrivacyMode(privIdx >= 0 ? process.argv[privIdx + 1] : 'FULL_HOUSEHOLD');
    if (privacyMode === 'CLIFF_PRESERVING') {
      process.stderr.write('[portfolio-os-mcp] CLIFF_PRESERVING Zero-PII mode active: ACCT-*/OWNER-* pseudonyms with exact 1.0x dollars.\n');
    }

    let preloadedSnap = null;
    if (rawLiveUrl) {
      const sep = rawLiveUrl.includes('?') ? '&' : '?';
      const tok = process.env.POS_MCP_TOKEN ? `&token=${encodeURIComponent(process.env.POS_MCP_TOKEN)}` : '';
      const privParam = privacyMode === 'CLIFF_PRESERVING' ? '&privacy=cliff-preserving' : '&privacy=full-household';
      try {
        preloadedSnap = await fetchLiveSnapshotJson(`${rawLiveUrl}${sep}format=mcp_json${tok}${privParam}`);
      } catch (e) {
        preloadedSnap = null;
      }
    }

    const handleMessage = createPortfolioOsMcpHandler({ snapshotPath, preloadedSnap, privacyMode });
    const rl = readline.createInterface({ input: process.stdin, terminal: false });
    rl.on('line', (line) => {
      const trimmed = String(line || '').trim();
      if (!trimmed) return;
      let resp = null;
      try {
        resp = handleMessage(JSON.parse(trimmed));
      } catch (e) {
        resp = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } };
      }
      if (resp) process.stdout.write(JSON.stringify(resp) + '\n');
    });
  })();
}

module.exports = { createPortfolioOsMcpHandler, loadPortfolioOsEngineContext, loadSnapshotState };
