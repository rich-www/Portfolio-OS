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
  const state = o.state || loadSnapshotState(sandbox, o.snapshotPath, o.preloadedSnap);
  const privacyMode = _normalizeMcpPrivacyMode(o.privacyMode);

  // Build bidirectional pseudonymous account map via canonical HouseholdSnapshot builder (LLM-04 / LLM-07)
  let builtSnapshotInfo = null;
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
  const snapshotAsOf = state.snapshotAsOf || (builtSnapshotInfo && builtSnapshotInfo.snapshot && builtSnapshotInfo.snapshot.asOf) || new Date().toISOString().slice(0, 10);
  const snapshotHash = state.snapshotHash || (builtSnapshotInfo && builtSnapshotInfo.snapshot && builtSnapshotInfo.snapshot.snapshotHash) || '';
  const pseudoToRealMap = (builtSnapshotInfo && builtSnapshotInfo.pseudoToRealMap) || {};
  const realToPseudoMap = (builtSnapshotInfo && builtSnapshotInfo.realToPseudoMap) || {};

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

  function executeTool(name, args) {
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

    let cleanedResult;
    if (privacyMode === 'FULL_HOUSEHOLD') {
      cleanedResult = typeof sandbox.maskUnredactedOperationalDeep === 'function' ? sandbox.maskUnredactedOperationalDeep(enriched) : enriched;
      const txt = JSON.stringify(cleanedResult, null, 2);
      const sec = typeof sandbox.scanForHardSecrets === 'function' ? sandbox.scanForHardSecrets(txt) : { clean: true };
      if (!sec.clean) {
        throw new Error('Hard-secret gate blocked MCP tool response.');
      }
      return { content: [{ type: 'text', text: txt }] };
    }

    const pseudoMapped = _mapAccountIdsToPseudo(enriched);
    cleanedResult = typeof sandbox.scrubStringsDeep === 'function' ? sandbox.scrubStringsDeep(pseudoMapped) : pseudoMapped;
    const txt = JSON.stringify(cleanedResult, null, 2);
    const pii = sandbox.scanForPiiLeaks(txt);
    const sfx = sandbox.scanForNonSyntheticAccountSuffixes(txt);
    if (!pii.clean || !sfx.clean) {
      throw new Error('Zero-PII gate blocked MCP tool response.');
    }
    return { content: [{ type: 'text', text: txt }] };
  }

  return function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return null;
    const id = msg.id !== undefined ? msg.id : null;
    try {
      if (msg.method === 'initialize') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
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
