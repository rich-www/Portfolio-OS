/**
 * Portfolio Operating System (v3.16.0 | IPS v1.4.8)
 * Part 13: External Paid Chat Snapshot Adapter & Deterministic 14-Engine MCP Tool Dispatcher
 *
 * Architecture:
 *  - Zero in-sheet API keys or HTTP LLM calls; users copy full pre-computed HouseholdSnapshot_v1
 *    context into Claude Pro/Max, ChatGPT Plus/Pro, or Gemini Advanced, OR connect Claude Desktop /
 *    Gemini CLI / Cursor to the local `mcp/portfolio_os_mcp_server.js` stdio server.
 *  - Tool specs generated strictly from `core/engine_registry.js` (`14` read/simulation engines).
 *  - Defaults to `FULL_HOUSEHOLD` (real account names/IDs/lots with hard secrets stripped); supports
 *    instant dynamic switching to `CLIFF_PRESERVING` (`ACCT-*` / `OWNER-*`, `1.0x` exact dollars).
 */

function _readAiPropsStore(options) {
  const o = options || {};
  if (o.propsStore && typeof o.propsStore === 'object') {
    return {
      get: (k) => (o.propsStore[k] !== undefined ? String(o.propsStore[k]) : ''),
      all: () => Object.assign({}, o.propsStore)
    };
  }
  if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    try {
      const sp = PropertiesService.getScriptProperties();
      return {
        get: (k) => String(sp.getProperty(k) || ''),
        all: () => sp.getProperties()
      };
    } catch (e) { }
  }
  return { get: () => '', all: () => ({}) };
}

function _writeAiPropsStore(updates, deletions, options) {
  const o = options || {};
  if (o.propsStore && typeof o.propsStore === 'object') {
    for (const [k, v] of Object.entries(updates || {})) {
      o.propsStore[k] = String(v);
    }
    for (const k of (deletions || [])) {
      delete o.propsStore[k];
    }
    return true;
  }
  if (!__POS_UNIT_TEST_ISOLATION__ && typeof PropertiesService !== 'undefined') {
    const sp = PropertiesService.getScriptProperties();
    for (const [k, v] of Object.entries(updates || {})) {
      sp.setProperty(k, String(v));
    }
    for (const k of (deletions || [])) {
      sp.deleteProperty(k);
    }
    return true;
  }
  return false;
}

/** R320-04: Strict UTF-8 byte budget for AI_PROPOSAL_UNDO_HISTORY_JSON (Google limit ~9 KB per property value). */
function getAiProposalUndoByteBudget() {
  return 7500;
}

function _utf8ByteLengthOf(str) {
  const s = String(str === undefined || str === null ? '' : str);
  try {
    return unescape(encodeURIComponent(s)).length;
  } catch (e) {
    return s.length * 3;
  }
}

function _getAiUndoSnapshotSheet(ss, create) {
  if (!ss || typeof ss.getSheetByName !== 'function') return null;
  const name = '_AI_Undo_Snapshots';
  let sh = ss.getSheetByName(name);
  if (!sh && create && typeof ss.insertSheet === 'function') {
    sh = ss.insertSheet(name);
    if (sh && typeof sh.hideSheet === 'function') sh.hideSheet();
    if (sh) sh.getRange(1, 1, 1, 4).setValues([['Log_ID', 'As_Of_Date', 'Chunk', 'Payload_JSON']]);
  }
  return sh || null;
}

/** R320-04: Offloads an oversized undo payload to a hidden sheet in <=40,000-char chunks keyed by logId. */
function _writeAiUndoSnapshotChunks(ss, logId, asOfDate, payloadJson) {
  const sh = _getAiUndoSnapshotSheet(ss, true);
  if (!sh || !logId) return false;
  const text = String(payloadJson || '');
  const CHUNK = 40000;
  const rows = [];
  for (let i = 0, n = 0; i < text.length || n === 0; i += CHUNK, n++) {
    // 'J' prefix keeps Sheets from coercing a chunk into a number, date, or formula.
    rows.push([String(logId), String(asOfDate || ''), n, 'J' + text.slice(i, i + CHUNK)]);
    if (text.length === 0) break;
  }
  const start = Math.max(2, sh.getLastRow() + 1);
  sh.getRange(start, 1, rows.length, 4).setValues(rows);
  return true;
}

function _readAiUndoSnapshotChunks(ss, logId) {
  const sh = _getAiUndoSnapshotSheet(ss, false);
  if (!sh || !logId || sh.getLastRow() < 2) return null;
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
  const parts = vals
    .filter(r => String(r[0]) === String(logId))
    .sort((a, b) => Number(a[2]) - Number(b[2]))
    .map(r => String(r[3] || '').replace(/^J/, ''));
  if (parts.length === 0) return null;
  try {
    return JSON.parse(parts.join(''));
  } catch (e) {
    return null;
  }
}

function _deleteAiUndoSnapshotChunks(ss, logId) {
  const sh = _getAiUndoSnapshotSheet(ss, false);
  if (!sh || !logId || sh.getLastRow() < 2 || typeof sh.deleteRow !== 'function') return 0;
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  let deleted = 0;
  for (let i = vals.length - 1; i >= 0; i--) {
    if (String(vals[i][0]) === String(logId)) {
      sh.deleteRow(i + 2);
      deleted++;
    }
  }
  return deleted;
}

/**
 * R320-04: Persists one AI proposal undo entry (LIFO, max 10) under a strict UTF-8 byte budget.
 * - Oversized single entries offload their heavy payload to the hidden `_AI_Undo_Snapshots` sheet.
 * - If offload is impossible or a write fails, ALL undo history is cleared (so Undo can never revert an
 *   older proposal while this one stays applied) and an explicit "Undo unavailable" warning is returned.
 * Never swallows storage failures silently.
 */
function _persistAiProposalUndoEntry(entry, options) {
  const o = options || {};
  const budget = getAiProposalUndoByteBudget();
  const result = { undoAvailable: false, storage: 'NONE', warning: '', retainedUndoCount: 0, droppedOlderCount: 0 };
  const clearAll = () => {
    try { _writeAiPropsStore({ AI_PROPOSAL_UNDO_HISTORY_JSON: '[]' }, [], { propsStore: o.propsStore }); } catch (e) { }
  };
  let hist = [];
  try {
    const parsed = JSON.parse(_readAiPropsStore({ propsStore: o.propsStore }).get('AI_PROPOSAL_UNDO_HISTORY_JSON') || '[]');
    if (Array.isArray(parsed)) hist = parsed;
  } catch (e) { hist = []; }

  let stored = Object.assign({}, entry || {});
  const singleBytes = _utf8ByteLengthOf(JSON.stringify([stored]));
  if (singleBytes >= budget) {
    const heavyKey = stored.previousHoldings ? 'previousHoldings' : (stored.previousValues ? 'previousValues' : '');
    let offloaded = false;
    let offloadErr = '';
    if (heavyKey && o.ss) {
      try {
        offloaded = _writeAiUndoSnapshotChunks(o.ss, String(stored.logId || ''), String(stored.asOfDate || ''), JSON.stringify(stored[heavyKey]));
      } catch (e) {
        offloaded = false;
        offloadErr = e && e.message ? e.message : String(e);
      }
    }
    if (offloaded) {
      const stub = Object.assign({}, stored, { offloadedTo: 'HIDDEN_SHEET', offloadedPayloadKey: heavyKey, offloadedLogId: String(stored.logId || '') });
      delete stub[heavyKey];
      stored = stub;
      result.storage = 'HIDDEN_SHEET';
    }
    if (!offloaded || _utf8ByteLengthOf(JSON.stringify([stored])) >= budget) {
      clearAll();
      result.warning = `Undo unavailable for this apply: rollback snapshot is ${singleBytes} bytes (> ${budget}-byte Script Properties budget) and could not be saved to the hidden _AI_Undo_Snapshots sheet${offloadErr ? ` (${offloadErr})` : ''}. Prior undo history was cleared to prevent out-of-order rollback.`;
      return result;
    }
  } else {
    result.storage = 'SCRIPT_PROPERTIES';
  }

  let next = [stored].concat(hist).slice(0, 10);
  const dropped = hist.slice(9);
  while (next.length > 1 && _utf8ByteLengthOf(JSON.stringify(next)) >= budget) {
    dropped.unshift(next.pop());
  }
  try {
    const wrote = _writeAiPropsStore({ AI_PROPOSAL_UNDO_HISTORY_JSON: JSON.stringify(next) }, [], { propsStore: o.propsStore });
    if (!wrote) {
      result.storage = 'NONE';
      result.warning = 'Undo unavailable for this apply: Script Properties store is not reachable in this context.';
      return result;
    }
  } catch (e) {
    clearAll();
    result.storage = 'NONE';
    result.warning = `Undo unavailable for this apply: saving the rollback snapshot failed (${e && e.message ? e.message : String(e)}). Prior undo history was cleared to prevent out-of-order rollback.`;
    return result;
  }
  for (const d of dropped) {
    if (d && d.offloadedTo === 'HIDDEN_SHEET' && o.ss) {
      try { _deleteAiUndoSnapshotChunks(o.ss, d.offloadedLogId); } catch (e) { }
    }
  }
  result.undoAvailable = true;
  result.retainedUndoCount = next.length;
  result.droppedOlderCount = dropped.length;
  return result;
}

/** R320-04: Rehydrates an undo entry whose heavy payload was offloaded to the hidden sheet (null if missing). */
function _hydrateAiProposalUndoEntry(entry, ss) {
  if (!entry || entry.offloadedTo !== 'HIDDEN_SHEET') return entry;
  const payload = _readAiUndoSnapshotChunks(ss, entry.offloadedLogId);
  if (payload === null || payload === undefined) return null;
  return Object.assign({}, entry, { [entry.offloadedPayloadKey]: payload });
}

function _normalizePrivacyModeSetting(rawMode) {
  const up = String(rawMode || 'FULL_HOUSEHOLD').trim().toUpperCase();
  if (up === 'CLIFF_PRESERVING' || up === 'RATIO_PRESERVING' || up === 'HOMOMORPHIC_SCALED' || up === 'ZERO_PII' || up === 'ZERO-PII') {
    return 'CLIFF_PRESERVING';
  }
  return 'FULL_HOUSEHOLD';
}

/**
 * Locally swaps pseudonymous ACCT-* / OWNER-* IDs back to friendly real names for in-sheet UI rendering.
 */
function rehydratePseudonymousTextForLocalDisplay(text, localDisplayMap) {
  let out = String(text === undefined || text === null ? '' : text);
  if (!out || !localDisplayMap || typeof localDisplayMap !== 'object') return out;
  const keys = Object.keys(localDisplayMap).sort((a, b) => b.length - a.length);
  for (const pseudoId of keys) {
    const label = localDisplayMap[pseudoId];
    if (!pseudoId || !label || pseudoId === label) continue;
    const escaped = pseudoId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp('\\b' + escaped + '\\b', 'g'), label);
  }
  return out;
}

/**
 * Resolves saved AI privacy preference (defaults to FULL_HOUSEHOLD for external paid chat & local MCP).
 */
function resolveAiCopilotSettings(options) {
  const o = options || {};
  const sp = _readAiPropsStore(o);
  const privRaw = String(o.privacyMode || sp.get('AI_DEFAULT_PRIVACY_MODE') || sp.get('AI_PRIVACY_MODE') || 'FULL_HOUSEHOLD').trim().toUpperCase();
  return {
    privacyMode: _normalizePrivacyModeSetting(privRaw)
  };
}

/**
 * LLM-05: Generates read/simulation tool definitions strictly from `core/engine_registry.js` (`14` read tools).
 */
function getPortfolioOsCopilotToolSpecs() {
  if (typeof buildMcpToolSpecsFromRegistry === 'function') {
    return buildMcpToolSpecsFromRegistry();
  }
  return [];
}

const COPILOT_ALLOWED_STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC'
]);

/**
 * LLM-03: Strict type, enum, and range validation for allowlisted 01_Policy_Config
 * and LOCAL_HOUSEHOLD_JSON.householdConfig keys.
 */
function validatePolicyAndHouseholdUpdates(polUpdates, hhUpdates) {
  const pol = polUpdates && typeof polUpdates === 'object' ? polUpdates : {};
  const hh = hhUpdates && typeof hhUpdates === 'object' ? hhUpdates : {};
  const cleanPol = {};
  const cleanHh = {};
  const errors = [];

  const POLICY_RULES = {
    HSA_COVERAGE_TYPE: v => {
      const s = String(v || '').trim().toUpperCase();
      return ['QUALIFIED_SELF', 'QUALIFIED_FAMILY', 'NOT_ELIGIBLE', 'UNKNOWN'].includes(s)
        ? { ok: true, value: s }
        : { ok: false, error: 'HSA_COVERAGE_TYPE must be QUALIFIED_SELF, QUALIFIED_FAMILY, NOT_ELIGIBLE, or UNKNOWN.' };
    },
    HSA_ESTABLISHED_DATE: v => {
      const s = String(v === undefined || v === null ? '' : v).trim();
      return (s === '' || /^\d{4}-\d{2}-\d{2}$/.test(s))
        ? { ok: true, value: s }
        : { ok: false, error: 'HSA_ESTABLISHED_DATE must be YYYY-MM-DD or empty string.' };
    },
    PHASE4_ACTIVE: v => typeof v === 'boolean' ? { ok: true, value: v } : { ok: false, error: 'PHASE4_ACTIVE must be a strict boolean.' },
    WEEKLY_CHECKIN_EMAIL_ENABLED: v => typeof v === 'boolean' ? { ok: true, value: v } : { ok: false, error: 'WEEKLY_CHECKIN_EMAIL_ENABLED must be a strict boolean.' },
    WAVE_EMAIL_REMINDERS: v => typeof v === 'boolean' ? { ok: true, value: v } : { ok: false, error: 'WAVE_EMAIL_REMINDERS must be a strict boolean.' },
    AUTO_OPEN_COCKPIT_ON_LOAD: v => typeof v === 'boolean' ? { ok: true, value: v } : { ok: false, error: 'AUTO_OPEN_COCKPIT_ON_LOAD must be a strict boolean.' },
    UI_MODE: v => {
      const s = String(v || '').trim().toUpperCase();
      return ['SIMPLE', 'EXPERT'].includes(s) ? { ok: true, value: s } : { ok: false, error: 'UI_MODE must be SIMPLE or EXPERT.' };
    },
    INCOME_YEAR_TYPE: v => {
      const s = String(v || '').trim().toUpperCase();
      return ['HIGH_INCOME', 'NORMAL', 'LOW_RETIREMENT'].includes(s)
        ? { ok: true, value: s }
        : { ok: false, error: 'INCOME_YEAR_TYPE must be HIGH_INCOME, NORMAL, or LOW_RETIREMENT.' };
    },
    LTCG_ANNUAL_BUDGET: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'LTCG_ANNUAL_BUDGET must be a finite number >= 0.' },
    PRIOR_YEAR_TOTAL_TAX: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'PRIOR_YEAR_TOTAL_TAX must be a finite number >= 0.' },
    PRIOR_YEAR_AGI: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'PRIOR_YEAR_AGI must be a finite number >= 0.' },
    FED_WITHHOLDING_YTD: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'FED_WITHHOLDING_YTD must be a finite number >= 0.' },
    SE_NET_EARNINGS_YTD: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'SE_NET_EARNINGS_YTD must be a finite number >= 0.' },
    EMERGENCY_RESERVE_FLOOR: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'EMERGENCY_RESERVE_FLOOR must be a finite number >= 0.' },
    FI_TARGET_LEAN_USD: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 500000000) ? { ok: true, value: v } : { ok: false, error: 'FI_TARGET_LEAN_USD must be a finite number >= 0.' },
    FI_TARGET_BASE_USD: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 500000000) ? { ok: true, value: v } : { ok: false, error: 'FI_TARGET_BASE_USD must be a finite number >= 0.' },
    FI_TARGET_BENCHMARK_USD: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 500000000) ? { ok: true, value: v } : { ok: false, error: 'FI_TARGET_BENCHMARK_USD must be a finite number >= 0.' },
    FRACTIONAL_MAX_ORDER_USD: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 10000000) ? { ok: true, value: v } : { ok: false, error: 'FRACTIONAL_MAX_ORDER_USD must be a finite number >= 0.' }
  };

  const HH_RULES = {
    filingStatus: v => {
      const s = String(v || '').trim().toLowerCase();
      return ['mfj', 'single', 'mfs', 'hoh'].includes(s)
        ? { ok: true, value: s }
        : { ok: false, error: 'filingStatus must be mfj, single, mfs, or hoh.' };
    },
    stateOfResidence: v => {
      const s = String(v || '').trim().toUpperCase();
      return COPILOT_ALLOWED_STATE_CODES.has(s)
        ? { ok: true, value: s }
        : { ok: false, error: 'stateOfResidence must be a valid 2-letter US state or DC code.' };
    },
    taxYear: v => (typeof v === 'number' && Number.isInteger(v) && v >= 2024 && v <= 2035)
      ? { ok: true, value: v }
      : { ok: false, error: 'taxYear must be an integer between 2024 and 2035.' },
    employmentRegime: v => {
      const s = String(v || '').trim().toUpperCase();
      return ['W2_FULL_TIME', 'SELF_EMPLOYED', 'MIXED_W2_SE', 'RETIRED'].includes(s)
        ? { ok: true, value: s }
        : { ok: false, error: 'employmentRegime must be W2_FULL_TIME, SELF_EMPLOYED, MIXED_W2_SE, or RETIRED.' };
    },
    hsaCoverageType: v => {
      const s = String(v || '').trim().toUpperCase();
      return ['QUALIFIED_SELF', 'QUALIFIED_FAMILY', 'NOT_ELIGIBLE', 'UNKNOWN'].includes(s)
        ? { ok: true, value: s }
        : { ok: false, error: 'hsaCoverageType must be QUALIFIED_SELF, QUALIFIED_FAMILY, NOT_ELIGIBLE, or UNKNOWN.' };
    },
    projectedMagi: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'projectedMagi must be a finite number >= 0.' },
    projectedTaxableIncome: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'projectedTaxableIncome must be a finite number >= 0.' },
    earnedIncomeUsd: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'earnedIncomeUsd must be a finite number >= 0.' },
    annualSpendingNeedUsd: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'annualSpendingNeedUsd must be a finite number >= 0.' },
    fiTargetBaseUsd: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 500000000) ? { ok: true, value: v } : { ok: false, error: 'fiTargetBaseUsd must be a finite number >= 0.' },
    outsideNetWorthUsd: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 500000000) ? { ok: true, value: v } : { ok: false, error: 'outsideNetWorthUsd must be a finite number >= 0.' },
    monthlySurplusTargetUsd: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 10000000) ? { ok: true, value: v } : { ok: false, error: 'monthlySurplusTargetUsd must be a finite number >= 0.' },
    fractionalMaxOrderUsd: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 10000000) ? { ok: true, value: v } : { ok: false, error: 'fractionalMaxOrderUsd must be a finite number >= 0.' },
    archetypeId: v => {
      const s = String(v || '').trim().toUpperCase();
      const presets = typeof listPortfolioArchetypePresets === 'function' ? listPortfolioArchetypePresets() : [];
      const allowed = presets.map(p => p && p.archetypeId).filter(Boolean);
      if (allowed.length > 0 && allowed.includes(s)) return { ok: true, value: s };
      return { ok: false, error: `archetypeId must match a registered Portfolio OS archetype preset (${allowed.join(', ')}).` };
    }
  };

  for (const [k, rawVal] of Object.entries(pol)) {
    if (!POLICY_RULES[k]) {
      errors.push(`Policy key "${k}" is not allowlisted.`);
      continue;
    }
    const r = POLICY_RULES[k](rawVal);
    if (!r.ok) errors.push(r.error);
    else cleanPol[k] = r.value;
  }

  for (const [k, rawVal] of Object.entries(hh)) {
    if (!HH_RULES[k]) {
      errors.push(`Household key "${k}" is not allowlisted.`);
      continue;
    }
    const r = HH_RULES[k](rawVal);
    if (!r.ok) errors.push(r.error);
    else cleanHh[k] = r.value;
  }

  if (errors.length > 0) {
    return { ok: false, errors, policyUpdates: {}, householdUpdates: {} };
  }
  if (Object.keys(cleanPol).length === 0 && Object.keys(cleanHh).length === 0) {
    return { ok: false, errors: ['No allowlisted policy or household updates supplied.'], policyUpdates: {}, householdUpdates: {} };
  }
  return { ok: true, errors: [], policyUpdates: cleanPol, householdUpdates: cleanHh };
}

function _buildCopilotRuntimeContext(ctx) {
  const c = ctx || {};
  const ss = c.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const asOfDate = typeof _resolveNextStepDateIso === 'function' ? _resolveNextStepDateIso(c.asOfDate) : new Date().toISOString().slice(0, 10);
  const toIso = d => (d instanceof Date && !isNaN(d.getTime())) ? d.toISOString().slice(0, 10) : d;
  let accounts = Array.isArray(c.accounts) && c.accounts.length > 0 ? c.accounts : [];
  let holdings = Array.isArray(c.holdings) ? c.holdings.map(h => (h && h.acquisitionDate instanceof Date) ? Object.assign({}, h, { acquisitionDate: toIso(h.acquisitionDate) }) : h) : [];
  let txns = Array.isArray(c.txns) ? c.txns.map(t => (t && t.tradeDate instanceof Date) ? Object.assign({}, t, { tradeDate: toIso(t.tradeDate) }) : t) : [];
  if (ss) {
    if (!accounts.length && typeof _getRegisteredAccounts === 'function') {
      const aSh = ss.getSheetByName(CONFIG.TABS.ACCOUNTS_MASTER);
      if (aSh) accounts = _getRegisteredAccounts(aSh);
    }
    if (!holdings.length && typeof _getLiveHoldings === 'function') {
      const hSh = ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS);
      if (hSh) holdings = _getLiveHoldings(hSh).map(h => (h && h.acquisitionDate instanceof Date) ? Object.assign({}, h, { acquisitionDate: toIso(h.acquisitionDate) }) : h);
    }
    if (!txns.length && typeof _getRecentTransactions === 'function') {
      const tSh = ss.getSheetByName(CONFIG.TABS.TRANSACTIONS_61D);
      if (tSh) txns = _getRecentTransactions(tSh).map(t => (t && t.tradeDate instanceof Date) ? Object.assign({}, t, { tradeDate: toIso(t.tradeDate) }) : t);
    }
  }
  if (!accounts.length && typeof resolveActiveAccountsConfig === 'function') {
    accounts = resolveActiveAccountsConfig(c.propsStore ? { propsStore: c.propsStore } : undefined);
  }
  const policyParams = c.policyParams || (typeof loadPolicyParams === 'function' ? loadPolicyParams(ss) : {});
  const isPhase4Active = c.isPhase4Active !== undefined
    ? Boolean(c.isPhase4Active)
    : Boolean(typeof getPolicyParam === 'function' ? getPolicyParam(policyParams, 'PHASE4_ACTIVE', false) : false);
  let householdConfig = c.householdConfig;
  if (!householdConfig && c.propsStore && c.propsStore.LOCAL_HOUSEHOLD_JSON) {
    try {
      const parsedLh = JSON.parse(String(c.propsStore.LOCAL_HOUSEHOLD_JSON || '{}'));
      if (parsedLh && parsedLh.householdConfig && typeof parsedLh.householdConfig === 'object') {
        householdConfig = Object.assign({}, CONFIG.HOUSEHOLD_CONFIG, parsedLh.householdConfig);
      }
    } catch (e) { }
  }
  if (!householdConfig) {
    householdConfig = typeof getEffectiveHouseholdConfig === 'function'
      ? getEffectiveHouseholdConfig()
      : CONFIG.HOUSEHOLD_CONFIG;
  }
  const prices = c.prices || CONFIG.REFERENCE_PRICES || {};
  return { ss, asOfDate, accounts, holdings, txns, policyParams, isPhase4Active, householdConfig, prices, propsStore: c.propsStore };
}

/**
 * Deterministically executes any Portfolio OS read tool from `core/engine_registry.js` (14 engines),
 * resolving 1-release legacy compound aliases and pseudonymous ACCT-* inputs transparently.
 */
function executePortfolioOsCopilotTool(rawToolName, rawArgs, ctx) {
  const c = ctx || {};
  const privUpper = String(c.privacyMode || '').trim().toUpperCase();
  const isCliff = privUpper === 'CLIFF_PRESERVING';
  const reg = typeof getPortfolioOsRegistryEntry === 'function'
    ? getPortfolioOsRegistryEntry(rawToolName)
    : { canonicalName: rawToolName, entry: null };
  if (reg && reg.entry && reg.entry.kind === 'stage') {
    return { error: `Read-only engine registry: ${rawToolName} is not supported.` };
  }
  const result = attachEngineResultEnvelope(
    reg && reg.canonicalName ? reg.canonicalName : rawToolName,
    _executePortfolioOsCopilotToolCore(rawToolName, rawArgs, c),
    _buildCopilotRuntimeContext(c)
  );
  if (!result || typeof result !== 'object' || !isCliff) {
    return result;
  }
  const rc = _buildCopilotRuntimeContext(c);
  let accountMap = {};
  let ownerMap = {};
  if (typeof sanitizePortfolioSnapshot === 'function' && Array.isArray(rc.accounts) && rc.accounts.length > 0) {
    try {
      const san = sanitizePortfolioSnapshot({ accounts: rc.accounts, lots: [], tx61d: [] });
      accountMap = san.accountMap || {};
      ownerMap = san.ownerMap || {};
    } catch (e) { }
  }
  const tokenPairs = [];
  for (const [realId, pseudoId] of Object.entries(accountMap)) {
    if (realId && pseudoId && realId !== pseudoId) tokenPairs.push([realId, pseudoId]);
  }
  for (const [realOwner, pseudoOwner] of Object.entries(ownerMap)) {
    if (realOwner && pseudoOwner && realOwner !== pseudoOwner) tokenPairs.push([realOwner, pseudoOwner]);
  }
  for (const a of (rc.accounts || [])) {
    const pseudo = accountMap[String(a && a.accountId || '').trim()];
    if (a && a.accountName && pseudo && a.accountName !== pseudo) tokenPairs.push([String(a.accountName), `${a.custodian || 'Custodian'} Account (${pseudo})`]);
    if (a && a.simpleFinAccountId) tokenPairs.push([String(a.simpleFinAccountId), 'REDACTED']);
  }
  tokenPairs.sort((a, b) => b[0].length - a[0].length);
  let txt = JSON.stringify(result);
  for (const [rawTok, repTok] of tokenPairs) {
    const escTok = rawTok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    txt = txt.replace(new RegExp(escTok, 'g'), repTok);
  }
  if (typeof scrubRawAccountNumbersInText === 'function') {
    txt = scrubRawAccountNumbersInText(txt);
  }
  const scrubbed = JSON.parse(txt);
  if (scrubbed && typeof scrubbed === 'object' && !Array.isArray(scrubbed)) {
    scrubbed.privacyMode = 'CLIFF_PRESERVING';
  }
  return scrubbed;
}

function _executePortfolioOsCopilotToolCore(rawToolName, rawArgs, ctx) {
  const argsIn = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
  const rc = _buildCopilotRuntimeContext(ctx);
  if (ctx && ctx.pseudoToRealMap && !rc.pseudoToRealMap) rc.pseudoToRealMap = ctx.pseudoToRealMap;
  if (ctx && ctx.localDisplayMap && !rc.localDisplayMap) rc.localDisplayMap = ctx.localDisplayMap;
  const resolvedAcctId = (argsIn.accountId && rc.pseudoToRealMap && rc.pseudoToRealMap[String(argsIn.accountId).trim()])
    ? rc.pseudoToRealMap[String(argsIn.accountId).trim()]
    : (argsIn.accountId || '');
  const args = Object.assign({}, argsIn, resolvedAcctId ? { accountId: resolvedAcctId } : {});
  const reg = typeof getPortfolioOsRegistryEntry === 'function'
    ? getPortfolioOsRegistryEntry(rawToolName)
    : { canonicalName: rawToolName, requestedName: rawToolName };
  const requestedName = String(rawToolName || '').trim();
  const toolName = reg.canonicalName || requestedName;
  const asOfDate = args.asOfDate ? String(args.asOfDate).slice(0, 10) : rc.asOfDate;

  if (toolName === 'get_today') {
    const health = typeof evaluateSystemHealthStatus === 'function'
      ? evaluateSystemHealthStatus({ ss: rc.ss, props: rc.propsStore })
      : { status: 'OK', bannerBadge: 'GREEN' };
    const queue = typeof buildUnifiedInflowQueue === 'function'
      ? buildUnifiedInflowQueue({
        ss: rc.ss, accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns,
        prices: rc.prices, policyParams: rc.policyParams, isPhase4Active: rc.isPhase4Active,
        asOfDate, persistState: false
      })
      : { queueItems: [], totalDeployableUsd: 0 };
    const conductor = typeof evaluateOperatorNextSteps === 'function'
      ? evaluateOperatorNextSteps({
        ss: rc.ss, asOfDate, accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns,
        prices: rc.prices, health, queue, props: rc.propsStore,
        householdConfig: rc.householdConfig, policyParams: rc.policyParams,
        isPhase4Active: rc.isPhase4Active,
        skipAutoRecon: Boolean(!rc.ss && !rc.holdings.length),
        skipSpecIdCheck: Boolean(!rc.ss && !rc.propsStore)
      })
      : {};
    const cashDrag = typeof evaluateCashDragAndOpportunityCost === 'function'
      ? evaluateCashDragAndOpportunityCost({ ss: rc.ss, holdings: rc.holdings, txns: rc.txns, policyParams: rc.policyParams, isPhase4Active: rc.isPhase4Active })
      : {};
    const routine = typeof evaluateGuidedRoutineSteps === 'function'
      ? evaluateGuidedRoutineSteps({ accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns, policyParams: rc.policyParams, prices: rc.prices, asOfDate, skipAutoRecon: true, skipSpecIdCheck: true })
      : null;
    return { health, cashDrag, conductor, queue, routine };
  }

  if (toolName === 'inspect_lots') {
    const acctFilter = String(args.accountId || '').trim().toUpperCase();
    const tkrFilter = String(args.ticker || '').trim().toUpperCase();
    const bucketFilter = args.taxBucket ? String(args.taxBucket).trim().toLowerCase() : '';
    const onlyLosses = Boolean(args.onlyLosses);
    const maxLots = Math.min(150, Math.max(1, parseInt(args.limit, 10) || 50));
    const matchRow = (r) => {
      if (!r) return false;
      if (acctFilter && String(r.accountId || '').toUpperCase() !== acctFilter) return false;
      if (tkrFilter && String(r.ticker || '').toUpperCase() !== tkrFilter) return false;
      if (bucketFilter && String(r.taxBucket || '').toLowerCase() !== bucketFilter) return false;
      if (onlyLosses && !((parseFloat(r.glDollar) || ((parseFloat(r.marketValue) || 0) - (parseFloat(r.costBasis) || 0))) < -0.01)) return false;
      return true;
    };
    const allMatchedLots = rc.holdings.filter(matchRow);
    const lots = allMatchedLots.slice(0, maxLots);
    const includeTx = args.includeTransactions61d !== undefined ? Boolean(args.includeTransactions61d) : (args.includeTransactions !== false);
    const transactions = includeTx ? rc.txns.filter(r => (!acctFilter || String(r.accountId || '').toUpperCase() === acctFilter) && (!tkrFilter || String(r.ticker || '').toUpperCase() === tkrFilter)).slice(0, 60) : [];
    const dividendRadar = typeof evaluateForwardDistributionAndBatchingRadar === 'function'
      ? evaluateForwardDistributionAndBatchingRadar({ asOfDate, horizonDays: parseInt(args.horizonDays, 10) || 35, accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns, policyParams: rc.policyParams })
      : null;
    const residualCashSweep = typeof evaluateHouseholdResidualCashSweep === 'function'
      ? evaluateHouseholdResidualCashSweep({ accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns, prices: rc.prices, policyParams: rc.policyParams })
      : null;
    const fillAttribution = typeof evaluateTicketToFillAttribution === 'function'
      ? evaluateTicketToFillAttribution({ accounts: rc.accounts, txns: rc.txns, policyParams: rc.policyParams, asOfDate })
      : null;
    return { totalMatchedLots: allMatchedLots.length, lotCount: lots.length, lots, transactionCount: transactions.length, transactions, dividendRadar, residualCashSweep, fillAttribution };
  }

  if (toolName === 'check_unreconciled_sales') {
    if (args.csvText) {
      return previewAndApplyPastedCustodianLotCsv({
        csvText: String(args.csvText),
        accountIdOverride: args.accountIdOverride || '',
        tickerOverride: args.tickerOverride || '',
        accounts: rc.accounts,
        holdings: rc.holdings,
        dryRun: true
      });
    }
    const maxDays = parseInt(args.maxDays, 10) || 30;
    const preview = typeof computePendingSalesRealizedGlPreview === 'function'
      ? computePendingSalesRealizedGlPreview({ ss: rc.ss, holdings: rc.holdings, txns: rc.txns, accounts: rc.accounts, maxDays })
      : { items: [], validSaleKeys: [], requiresUserGlInput: false };
    return Object.assign({ pendingCount: preview.items.length }, preview);
  }

  if (toolName === 'preview_buy_tickets') {
    const mode = String(args.mode || '').toUpperCase();
    if (mode === 'SAVINGS_ROUTER' || mode === 'LUMP_SUM_COMPARE' || mode === 'BOTH' || (args.amountUsd !== undefined && !args.accountId)) {
      const amt = Math.max(0, parseFloat(args.amountUsd !== undefined ? args.amountUsd : args.deployableCash) || 3500);
      const savingsRouter = (mode !== 'LUMP_SUM_COMPARE' && typeof routeNewMonthlySavingsPreTransfer === 'function')
        ? routeNewMonthlySavingsPreTransfer({ amountUsd: amt, accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns, prices: rc.prices, householdCfg: rc.householdConfig, policyParams: rc.policyParams, ss: rc.ss })
        : null;
      const lumpSumComparison = (mode === 'LUMP_SUM_COMPARE' || mode === 'BOTH') && typeof buildLumpSumStagingComparison === 'function'
        ? buildLumpSumStagingComparison({ amountUsd: amt, waveCount: parseInt(args.waveCount, 10) || 4, accounts: rc.accounts, holdings: rc.holdings, prices: rc.prices, policyParams: rc.policyParams, isPhase4Active: rc.isPhase4Active })
        : null;
      const targetAcct = String(args.accountId || '').trim() || (rc.accounts.find(a => a && a.taxBucket === 'Taxable') || {}).accountId || 'ACCT-TAX-02';
      const ticket = typeof generateInlineCockpitOrderTicket === 'function'
        ? generateInlineCockpitOrderTicket({ accountId: targetAcct, deployableCash: amt, accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns, prices: rc.prices, policyParams: rc.policyParams, householdCfg: rc.householdConfig, archetypeId: (rc.householdConfig && rc.householdConfig.archetypeId) || (rc.policyParams && (rc.policyParams.PORTFOLIO_ARCHETYPE || rc.policyParams.ARCHETYPE_ID)) || undefined, isPhase4Active: rc.isPhase4Active, ss: rc.ss })
        : null;
      return Object.assign({ savingsRouter, lumpSumComparison, ticket }, ticket && Array.isArray(ticket.orders) ? { orders: ticket.orders } : {}, ticket && Array.isArray(ticket.brokerExecutionSpec) ? { brokerExecutionSpec: ticket.brokerExecutionSpec } : {});
    }
    const accountId = String(args.accountId || '').trim() || (rc.accounts.find(a => a && a.taxBucket === 'Taxable') || {}).accountId || 'ACCT-TAX-02';
    return generateInlineCockpitOrderTicket({
      accountId,
      deployableCash: args.deployableCash !== undefined ? parseFloat(args.deployableCash) : (args.amountUsd !== undefined ? parseFloat(args.amountUsd) : undefined),
      accounts: rc.accounts,
      holdings: rc.holdings,
      txns: rc.txns,
      prices: rc.prices,
      policyParams: rc.policyParams,
      householdCfg: rc.householdConfig,
      archetypeId: (rc.householdConfig && rc.householdConfig.archetypeId) || (rc.policyParams && (rc.policyParams.PORTFOLIO_ARCHETYPE || rc.policyParams.ARCHETYPE_ID)) || undefined,
      isPhase4Active: rc.isPhase4Active,
      ss: rc.ss
    });
  }

  if (toolName === 'preview_staged_waves') {
    // R320-14: overdue evaluation uses the LATER of the requested date and the engine date (no back-dating)
    const guardDate = [String(asOfDate || '').slice(0, 10), String(rc.asOfDate || '').slice(0, 10)]
      .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop() || asOfDate;
    const rawStatuses = typeof evaluateStagedWaveStatuses === 'function'
      ? evaluateStagedWaveStatuses(rc.holdings, rc.accounts, { asOfDate: guardDate })
      : { waves: [] };
    let targetWaveNum = parseInt(args.waveNumber, 10) || 0;
    if (!targetWaveNum && Array.isArray(rawStatuses.waves)) {
      const nextDue = rawStatuses.waves.find(w => w && w.status === 'NEXT DUE') || rawStatuses.waves.find(w => w && w.status !== 'COMPLETED');
      targetWaveNum = nextDue ? nextDue.wave : 1;
    }
    const waveStatuses = Object.assign({}, rawStatuses, {
      waves: (rawStatuses.waves || []).map(w => (w && w.overdue ? Object.assign({}, w, { status: 'OVERDUE_VERIFY_FILLS', scheduleStatus: w.status }) : w))
    });
    const wavePlan = typeof computeWaveTickets === 'function'
      ? computeWaveTickets(targetWaveNum || 1, {
        ss: rc.ss, accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns,
        prices: rc.prices, policyParams: rc.policyParams, asOfDate, executionGuardDate: guardDate
      })
      : null;
    const overdueVerifyFills = Boolean(wavePlan && wavePlan.overdueVerifyFills);
    return {
      waveStatuses,
      selectedWaveNumber: targetWaveNum || 1,
      wavePlan,
      overdueVerifyFills,
      executionGuard: overdueVerifyFills
        ? `OVERDUE_VERIFY_FILLS: Wave ${targetWaveNum || 1} trade date has passed without detected completion. Verify fills on Tab 09 Fill Recap / Tab 03 first — no brokerExecutionSpec is emitted until fills are reconciled.`
        : '',
      brokerExecutionSpec: (!overdueVerifyFills && wavePlan && Array.isArray(wavePlan.brokerExecutionSpec)) ? wavePlan.brokerExecutionSpec : []
    };
  }

  if (toolName === 'scan_wash_sales') {
    const tlhSignals = typeof evaluateWashSaleAndTlh === 'function'
      ? evaluateWashSaleAndTlh(rc.holdings, rc.txns, { policyParams: rc.policyParams, isPhase4Active: rc.isPhase4Active, asOfDate })
      : [];
    const employer401k = typeof evaluateEmployerPlanCounterTilt === 'function'
      ? evaluateEmployerPlanCounterTilt({
        biweeklyContributionUsd: parseFloat(args.biweekly401kContributionUsd) || 942,
        holdings: rc.holdings,
        accounts: rc.accounts,
        ss: rc.ss
      })
      : null;
    const employerFundCheck = args.employerTicker && typeof checkEmployerFundIndexConflict === 'function'
      ? checkEmployerFundIndexConflict(args.employerTicker)
      : null;
    const outsideAttestation = typeof getOutsideAccountWashAttestationStatus === 'function'
      ? getOutsideAccountWashAttestationStatus({ propsStore: rc.propsStore })
      : null;
    return { tlhSignals, employer401k, employerFundCheck, outsideAttestation };
  }

  if (toolName === 'check_rebalance') {
    const rebalance = typeof evaluateQuarterlyRebalance === 'function'
      ? evaluateQuarterlyRebalance(rc.holdings, rc.accounts, { policyParams: rc.policyParams, isPhase4Active: rc.isPhase4Active, ss: rc.ss })
      : null;
    const hygieneAudit = typeof evaluatePortfolioHygieneAudit === 'function'
      ? evaluatePortfolioHygieneAudit({ accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns, policyParams: rc.policyParams, archetypeId: (rc.householdConfig && rc.householdConfig.archetypeId) || '' })
      : null;
    const budget = args.annualTaxBudget !== undefined ? parseFloat(args.annualTaxBudget)
      : (args.capGainsBudgetDollars !== undefined ? parseFloat(args.capGainsBudgetDollars) : undefined);
    let taxableSolver = null;
    if (budget !== undefined && typeof solveTaxBudgetedTaxableRebalance === 'function') {
      taxableSolver = solveTaxBudgetedTaxableRebalance({
        accounts: rc.accounts,
        holdings: rc.holdings,
        txns: rc.txns,
        policyParams: rc.policyParams,
        prices: rc.prices,
        annualTaxBudget: budget || 0,
        ss: rc.ss
      });
    }
    return { rebalance, hygieneAudit, taxableSolver };
  }

  if (toolName === 'scan_tax_harvest_and_q4') {
    const mergedPol = Object.assign({}, rc.policyParams);
    if (args.priorYearTotalTaxUsd !== undefined) mergedPol.PRIOR_YEAR_TOTAL_TAX = args.priorYearTotalTaxUsd;
    if (args.withholdingYtdUsd !== undefined) mergedPol.FED_WITHHOLDING_YTD = args.withholdingYtdUsd;
    if (args.seNetEarningsUsd !== undefined) mergedPol.SE_NET_EARNINGS_YTD = args.seNetEarningsUsd;
    const taxYrInfo = typeof resolveActiveTaxYear === 'function' ? resolveActiveTaxYear({ asOfDate, householdConfig: rc.householdConfig }) : { activeTaxYear: '2026' };
    const decChecklist = typeof generateDecemberTaxChecklist === 'function'
      ? generateDecemberTaxChecklist({
        taxYear: parseInt(taxYrInfo.activeTaxYear, 10) || 2026,
        asOfDate,
        accounts: rc.accounts,
        holdings: rc.holdings,
        txns: rc.txns,
        householdCfg: rc.householdConfig,
        policyParams: mergedPol,
        projectedMagi: args.projectedMagi,
        seNetEarningsUsd: args.seNetEarningsUsd,
        propsStore: rc.propsStore,
        useScriptProps: false
      })
      : null;
    const backdoorRoth = typeof evaluateBackdoorRothAndProRataGuard === 'function'
      ? evaluateBackdoorRothAndProRataGuard({
        taxYear: parseInt(taxYrInfo.activeTaxYear, 10) || 2026,
        projectedMagi: args.projectedMagi || rc.householdConfig.projectedMagi,
        accounts: rc.accounts,
        holdings: rc.holdings,
        householdCfg: rc.householdConfig
      })
      : null;
    const estTaxSafeHarbor = typeof evaluateQuarterlyEstimatedTaxSafeHarbor === 'function'
      ? evaluateQuarterlyEstimatedTaxSafeHarbor({
        taxYear: parseInt(taxYrInfo.activeTaxYear, 10) || 2026,
        householdCfg: rc.householdConfig,
        policyParams: mergedPol,
        priorYearTotalTaxUsd: args.priorYearTotalTaxUsd,
        priorYearAgiUsd: args.priorYearAgiUsd,
        withholdingYtdUsd: args.withholdingYtdUsd,
        rothConversionsYtdUsd: args.rothConversionsYtdUsd,
        annualizeIncome: Boolean(args.annualizeIncome)
      })
      : null;
    return { decChecklist, backdoorRoth, estTaxSafeHarbor };
  }

  if (toolName === 'check_contribution_eligibility') {
    const eligibility = typeof evaluateAccountContributionEligibility === 'function'
      ? evaluateAccountContributionEligibility({
        accounts: rc.accounts,
        holdings: rc.holdings,
        householdCfg: rc.householdConfig,
        policyParams: rc.policyParams,
        hsaCoverageType: args.hsaCoverageType,
        coveredByWorkplacePlan: args.coveredByWorkplacePlan,
        projectedMagi: args.projectedMagi,
        earnedIncomeUsd: args.earnedIncomeUsd,
        filingStatus: args.filingStatus,
        ss: rc.ss
      })
      : null;
    const presets = typeof listPortfolioArchetypePresets === 'function' ? listPortfolioArchetypePresets() : null;
    const archetypePreview = args.archetypeId && typeof buildArchetypeConfigurationPlan === 'function'
      ? buildArchetypeConfigurationPlan({ archetypeId: args.archetypeId })
      : null;
    const roboExit = typeof evaluateRoboExitConsolidationPlan === 'function'
      ? evaluateRoboExitConsolidationPlan({
        accounts: rc.accounts,
        lots: rc.holdings,
        txns: rc.txns,
        consolidationHorizonYears: parseInt(args.consolidationHorizonYears, 10) || 3,
        sourceHsaBalanceUsd: args.sourceHsaBalanceUsd,
        sourceHsaWrapperFeeBps: args.sourceHsaWrapperFeeBps,
        sourceHsaCashMinimumUsd: args.sourceHsaCashMinimumUsd,
        combinedSolo401kBalanceUsd: args.combinedSolo401kBalanceUsd,
        requiresMegaBackdoorAfterTax: args.requiresMegaBackdoorAfterTax,
        policyParams: rc.policyParams,
        householdCfg: rc.householdConfig,
        asOfDate
      })
      : null;
    return { eligibility, roboExit, archetypes: presets, archetypePreview };
  }

  if (toolName === 'plan_roth_and_aca_cliffs') {
    const taxYrInfo = typeof resolveActiveTaxYear === 'function' ? resolveActiveTaxYear({ asOfDate, householdConfig: rc.householdConfig }) : { activeTaxYear: '2026' };
    const rothAca = typeof evaluateZeroPctLtcgAndRothBracket === 'function'
      ? evaluateZeroPctLtcgAndRothBracket({
        taxYear: taxYrInfo.activeTaxYear,
        filingStatus: rc.householdConfig.filingStatus,
        stateOfResidence: rc.householdConfig.stateOfResidence,
        projectedOrdinaryAgi: args.projectedOrdinaryAgi !== undefined ? parseFloat(args.projectedOrdinaryAgi) : (parseFloat(rc.householdConfig.projectedMagi) || 120000),
        proposedRothConversion: parseFloat(args.proposedRothConversion) || 0,
        enrolledInAcaMarketplace: Boolean(args.enrolledInAcaMarketplace || args.enrolledInAcaPre65),
        holdings: rc.holdings
      })
      : null;
    const glidepath = typeof simulateMultiYearRothAndRmdGlidepath === 'function'
      ? simulateMultiYearRothAndRmdGlidepath({
        startAge: parseInt(args.startAge, 10) || undefined,
        retirementAge: parseInt(args.retirementAge, 10) || undefined,
        annualSpendingNeedUsd: args.annualSpendingNeedUsd !== undefined ? parseFloat(args.annualSpendingNeedUsd) : rc.householdConfig.annualSpendingNeedUsd,
        enrolledInAcaPre65: args.enrolledInAcaPre65,
        conversionCeilingPolicy: args.conversionCeilingPolicy,
        holdings: rc.holdings,
        accounts: rc.accounts,
        householdConfig: rc.householdConfig
      })
      : null;
    return { rothAca, glidepath };
  }

  if (toolName === 'plan_retirement_drawdown') {
    const rmdQcd = typeof evaluateRmdAndQcdPlanner === 'function'
      ? evaluateRmdAndQcdPlanner({ holdings: rc.holdings, accounts: rc.accounts, householdConfig: rc.householdConfig })
      : null;
    const spend = args.annualSpendingNeedUsd !== undefined ? parseFloat(args.annualSpendingNeedUsd)
      : (parseFloat(rc.householdConfig.annualSpendingNeedUsd) || 80000);
    const withdrawal = typeof planTaxSmartWithdrawal === 'function'
      ? planTaxSmartWithdrawal({
        targetWithdrawalUsd: spend,
        annualSpendingNeedUsd: spend,
        taxableCashTarget: args.taxableCashTarget !== undefined ? parseFloat(args.taxableCashTarget) : undefined,
        holdings: rc.holdings,
        accounts: rc.accounts
      })
      : null;
    return { withdrawal, rmdQcd };
  }

  if (toolName === 'plan_charitable_and_unwind') {
    const dafLots = typeof evaluateCharitableDafLotSelector === 'function'
      ? evaluateCharitableDafLotSelector({
        targetGiftUsd: parseFloat(args.targetCharitableGiftUsd) || 15000,
        holdings: rc.holdings
      })
      : null;
    const concentratedUnwind = typeof evaluateConcentratedPositionUnwindPlan === 'function'
      ? evaluateConcentratedPositionUnwindPlan({
        horizonYears: parseInt(args.horizonYears, 10) || 5,
        policyParams: rc.policyParams
      })
      : null;
    const taxableSolver = args.capGainsBudgetDollars !== undefined && typeof solveTaxBudgetedTaxableRebalance === 'function'
      ? solveTaxBudgetedTaxableRebalance({
        accounts: rc.accounts,
        holdings: rc.holdings,
        txns: rc.txns,
        policyParams: rc.policyParams,
        prices: rc.prices,
        annualTaxBudget: parseFloat(args.capGainsBudgetDollars) || 0,
        ss: rc.ss
      })
      : null;
    return { dafLots, concentratedUnwind, taxableSolver };
  }

  if (toolName === 'plan_social_security') {
    const ssTorpedo = typeof evaluateSocialSecurityAndTorpedoOptimizer === 'function'
      ? evaluateSocialSecurityAndTorpedoOptimizer({ otherRetirementOrdIncomeUsd: args.otherRetirementOrdIncomeUsd })
      : null;
    return { ssTorpedo };
  }

  if (toolName === 'plan_tax_cliff_tradeoff_grid') {
    const taxYrInfo = typeof resolveActiveTaxYear === 'function' ? resolveActiveTaxYear({ asOfDate, householdConfig: rc.householdConfig }) : { activeTaxYear: '2026' };
    return evaluateTaxCliffTradeoffGrid({
      taxYear: args.taxYear !== undefined ? parseInt(args.taxYear, 10) : parseInt(taxYrInfo.activeTaxYear, 10),
      asOfDate,
      actionMode: args.actionMode || 'ROTH_CONVERSION',
      minUsd: args.minUsd !== undefined ? parseFloat(args.minUsd) : 0,
      maxUsd: args.maxUsd !== undefined ? parseFloat(args.maxUsd) : 100000,
      stepUsd: args.stepUsd !== undefined ? parseFloat(args.stepUsd) : 5000,
      projectedOrdinaryAgi: args.projectedOrdinaryAgi !== undefined ? parseFloat(args.projectedOrdinaryAgi) : (rc.householdConfig.projectedMagi || 80000),
      enrolledInAcaMarketplace: args.enrolledInAcaMarketplace,
      ssGrossAnnualBenefitUsd: args.ssGrossAnnualBenefitUsd,
      isSstb: args.isSstb,
      householdConfig: rc.householdConfig
    });
  }

  if (toolName === 'run_stress_and_estate_audit') {
    const stressTest = typeof runHistoricalCrisisAndSequenceStress === 'function'
      ? runHistoricalCrisisAndSequenceStress({
        holdings: rc.holdings,
        annualSpendingNeedUsd: args.annualSpendingNeedUsd !== undefined ? parseFloat(args.annualSpendingNeedUsd) : (rc.householdConfig.annualSpendingNeedUsd || 100000),
        policyParams: rc.policyParams
      })
      : null;
    let jointTaxable = 0; let jointBasis = 0; let combinedPreTax = 0;
    for (const h of rc.holdings) {
      if (!h) continue;
      const mv = parseFloat(h.marketValue) || 0;
      const cb = parseFloat(h.costBasis) || (mv * 0.65);
      const b = typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(h.taxBucket || '') : String(h.taxBucket || '');
      if (b === 'Taxable') { jointTaxable += mv; jointBasis += cb; } else if (b === 'Tax-Deferred') { combinedPreTax += mv; }
    }
    const estateReadiness = typeof evaluateEstateAndBeneficiaryReadiness === 'function'
      ? evaluateEstateAndBeneficiaryReadiness({ asOfDate, accounts: rc.accounts, holdings: rc.holdings })
      : null;
    const survivorPlan = typeof evaluateSurvivorTransitionPlan === 'function'
      ? evaluateSurvivorTransitionPlan({ jointTaxableValueUsd: jointTaxable, jointTaxableBasisUsd: jointBasis, combinedPreTaxBalanceUsd: combinedPreTax })
      : null;
    const glossary = (args.glossaryQuery && typeof getPlainEnglishGlossary === 'function')
      ? getPlainEnglishGlossary(String(args.glossaryQuery || ''))
      : null;
    const calendarFeed = (requestedName === 'pos_export_deadlines_ics_and_fuzz_check' && typeof generatePortfolioDeadlinesIcsFeed === 'function')
      ? generatePortfolioDeadlinesIcsFeed({ asOfDate, accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns, policyParams: rc.policyParams })
      : null;
    const annualValueReport = typeof evaluateAnnualValueAndTaxAlphaReport === 'function'
      ? evaluateAnnualValueAndTaxAlphaReport({ accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns, policyParams: rc.policyParams, householdCfg: rc.householdConfig, asOfDate })
      : null;
    return { stressTest, estateReadiness, survivorPlan, annualValueReport, glossaryMatches: glossary ? (glossary.items || []).slice(0, 12) : undefined, calendarFeed };
  }

  return { error: `Unknown tool: ${rawToolName}` };
}

function getContextAwareQuickPrompts(params) {
  const p = params || {};
  const queue = p.queue || { queueItems: [], totalDeployableUsd: 0 };
  const pendingSalesCount = parseInt(p.pendingSalesCount, 10) || 0;
  const prompts = [
    { label: "Explain today's step", question: "Explain what Portfolio OS is asking me to do today, how accountCashReconciliation splits CASH_SETTLE/CASH_CONTRIB vs CASH_P4, and whether I should trade or wait." }
  ];
  const hasDueCash = Array.isArray(queue.queueItems) && queue.queueItems.some(q => q && q.sourceType !== 'STAGED_WAVE' && (parseFloat(q.deployableCash) || 0) > 0);
  if (hasDueCash) {
    prompts.push({
      label: p.isPhase4Active ? 'Is this Wave 2 cash?' : 'Verify exact buy orders',
      question: p.isPhase4Active
        ? 'Inspect accountCashReconciliation: how was this deployable cash determined relative to total cash and CASH_P4, and should I place it today or click Park for Next Wave?'
        : 'Walk me through the exact buy order ticket and cash reconciliation for my available cash, and verify zero wash-sale conflicts.'
    });
  }
  if (pendingSalesCount > 0) {
    prompts.push({ label: 'Explain my unreconciled sales', question: 'Explain my unreconciled sales from precomputedDigest.unreconciledSalesPreview and whether each row has closed-lot cost basis or needs Custodian Closed-Positions G/L.' });
  }
  prompts.push(
    { label: 'Route $3,500 savings', question: 'Where should $3,500 of new monthly savings go first across Emergency Reserve, HSA, Retirement, and Taxable?' },
    { label: 'Scan TLH & 35d dividends', question: 'Scan my portfolio for tax-loss harvesting opportunities, 61-day wash-sale windows, and upcoming 35-day dividends.' },
    { label: 'Year-end tax & Roth check', question: 'Check my December tax checklist, Backdoor Roth pro-rata status, HSA/IRA eligibility, and Q4 estimated tax safe harbor.' }
  );
  return prompts.slice(0, 5);
}

/**
 * Saves AI privacy preference & LOCAL_HOUSEHOLD_JSON.householdConfig while strictly
 * preserving existing LOCAL_HOUSEHOLD_JSON.accounts, accountRoles & stagedDeploymentWaves.
 */
function saveAiCopilotAndHouseholdSettings(payload, options) {
  const pl = payload && typeof payload === 'object' ? payload : {};
  const o = options || {};
  const sp = _readAiPropsStore(o);
  const updates = {};
  const deletions = [];

  if (pl.privacyMode) {
    updates.AI_DEFAULT_PRIVACY_MODE = _normalizePrivacyModeSetting(pl.privacyMode);
    deletions.push('AI_PRIVACY_MODE');
  }
  if (pl.clearLegacyAiKeys === true) {
    deletions.push('AI_PROVIDER', 'AI_MODEL', 'AI_CUSTOM_BASE_URL', 'AI_API_KEY_ANTHROPIC', 'AI_API_KEY_GEMINI', 'AI_API_KEY_OPENAI', 'AI_API_KEY_COMPAT', 'AI_CHAT_HISTORY_JSON', 'AI_PRIVACY_MODE');
  }

  if (pl.householdConfig && typeof pl.householdConfig === 'object') {
    let existingLocal = {};
    const rawLocal = sp.get('LOCAL_HOUSEHOLD_JSON');
    if (rawLocal) {
      try {
        const parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) {
          existingLocal = { accounts: parsed };
        } else if (parsed && typeof parsed === 'object') {
          existingLocal = Object.assign({}, parsed);
        }
      } catch (e) { existingLocal = {}; }
    }
    const baseHh = existingLocal.householdConfig && typeof existingLocal.householdConfig === 'object'
      ? existingLocal.householdConfig
      : (CONFIG.HOUSEHOLD_CONFIG || {});
    const mergedHh = Object.assign({}, baseHh, pl.householdConfig);
    if (mergedHh.filingStatus) mergedHh.filingStatus = String(mergedHh.filingStatus).toLowerCase();
    if (mergedHh.stateOfResidence) mergedHh.stateOfResidence = String(mergedHh.stateOfResidence).toUpperCase().slice(0, 2);
    existingLocal.householdConfig = mergedHh;
    updates.LOCAL_HOUSEHOLD_JSON = JSON.stringify(existingLocal);

    if (!o.skipPolicySync && mergedHh.hsaCoverageType) {
      const ss = o.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
      const pSh = o.policySheet || (ss ? ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG) : null);
      if (pSh && pSh.getLastRow && pSh.getLastRow() >= 1) {
        try {
          const rows = pSh.getRange(1, 1, pSh.getLastRow(), 2).getValues();
          const idx = rows.findIndex(r => r && String(r[0] || '').trim() === 'HSA_COVERAGE_TYPE');
          if (idx >= 0) pSh.getRange(idx + 1, 2).setValue(mergedHh.hsaCoverageType);
        } catch (e) { }
      }
    }
  }

  _writeAiPropsStore(updates, deletions, o);
  return {
    ok: true,
    settings: resolveAiCopilotSettings(o),
    savedHouseholdConfig: pl.householdConfig ? true : false
  };
}

/**
 * Exports a live HouseholdSnapshot v1 JSON (FULL_HOUSEHOLD default; CLIFF_PRESERVING option)
 * for local `mcp/portfolio_os_mcp_server.js --snapshot` OR Web App `?format=mcp_json`.
 */
function exportLiveHouseholdMcpSnapshot(options) {
  const o = options || {};
  const rc = _buildCopilotRuntimeContext(o);
  const privacyMode = _normalizePrivacyModeSetting(o.privacyMode);
  if (typeof buildHouseholdSnapshot === 'function') {
    return buildHouseholdSnapshot({
      privacyMode,
      ss: rc.ss,
      accounts: rc.accounts,
      holdings: rc.holdings,
      txns: rc.txns,
      prices: rc.prices,
      policyParams: rc.policyParams,
      householdConfig: rc.householdConfig,
      isPhase4Active: rc.isPhase4Active,
      asOfDate: rc.asOfDate,
      props: rc.propsStore
    });
  }
  return {};
}

/**
 * LLM-10: Attaches deterministic `EngineResult` contract envelope (facts[], ruleTrail[], conceptIds[])
 * across all 15 canonical read engines while preserving every existing response property.
 */
function attachEngineResultEnvelope(toolName, rawObj, rc) {
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return rawObj;
  const regEntry = typeof getPortfolioOsRegistryEntry === 'function' ? getPortfolioOsRegistryEntry(toolName) : null;
  const canonical = (regEntry && regEntry.canonicalName) || String(toolName || 'unknown');
  const asOf = (rc && rc.asOfDate) ? String(rc.asOfDate).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const conceptIds = (regEntry && regEntry.entry && Array.isArray(regEntry.entry.conceptIds))
    ? regEntry.entry.conceptIds.slice()
    : ['conductor_gates'];
  const ruleTrail = ['IPS-V1.4.8', canonical.toUpperCase()];
  const facts = [];
  const pushFact = (id, label, value, formatted) => {
    if (value === undefined || value === null) return;
    facts.push({
      id: String(id),
      label: String(label),
      value,
      formatted: formatted !== undefined ? String(formatted) : String(value)
    });
  };

  if (canonical === 'get_today') {
    if (rawObj.conductor) {
      pushFact('today.conductor.state', 'Today Conductor State', rawObj.conductor.state);
      if (rawObj.conductor.state === 'RESOLVE_BLOCKER_FIRST') ruleTrail.push('RESOLVE-BLOCKER-FIRST');
    }
    if (rawObj.queue) pushFact('today.queue.deployableUsd', 'Total Deployable Cash', rawObj.queue.totalDeployableUsd || 0, '$' + Number(rawObj.queue.totalDeployableUsd || 0).toFixed(2));
    if (rawObj.cashDrag) pushFact('today.cashDrag.annualizedUsd', 'Annualized Cash Drag', rawObj.cashDrag.annualizedDragUsd || 0, '$' + Number(rawObj.cashDrag.annualizedDragUsd || 0).toFixed(0));
  } else if (canonical === 'inspect_lots') {
    pushFact('lots.matchedCount', 'Matched Tax Lots', rawObj.totalMatchedLots || 0);
    pushFact('lots.transactionsCount', 'Recent Transactions Count', rawObj.transactionCount || 0);
  } else if (canonical === 'check_unreconciled_sales') {
    pushFact('sales.pendingCount', 'Unreconciled Taxable Sales', rawObj.pendingCount || 0);
  } else if (canonical === 'preview_buy_tickets') {
    const ords = Array.isArray(rawObj.orders) ? rawObj.orders : [];
    const totAlloc = rawObj.totalAllocated !== undefined ? rawObj.totalAllocated : ords.reduce((s, o) => s + (parseFloat(o.orderDollars) || 0), 0);
    pushFact('tickets.orderCount', 'Generated Buy Orders', ords.length);
    pushFact('tickets.totalAllocatedUsd', 'Total Allocated Dollars', Number(totAlloc || 0), '$' + Number(totAlloc || 0).toFixed(2));
    ords.slice(0, 4).forEach((o, i) => {
      pushFact(`tickets.order_${i}.${o.ticker}.shares`, `${o.ticker} Shares`, o.shares || 0, `${o.shares || 0} sh`);
      pushFact(`tickets.order_${i}.${o.ticker}.limitPrice`, `${o.ticker} Limit Price`, o.limitPrice || 0, '$' + Number(o.limitPrice || 0).toFixed(2));
    });
    if (rawObj.fractionalPolicy && rawObj.fractionalPolicy.sizeGatedToWholeShare) ruleTrail.push('FRAC-SIZE-GATE');
  } else if (canonical === 'scan_wash_sales') {
    const tlhArr = Array.isArray(rawObj.tlhSignals) ? rawObj.tlhSignals : [];
    pushFact('wash.signalCount', 'TLH & Wash-Sale Signals', tlhArr.length);
    ruleTrail.push('WASH-61D-REV-RUL-2008-5');
  } else if (canonical === 'check_rebalance') {
    if (rawObj.rebalance) pushFact('rebalance.bandStatus', 'Band Status', rawObj.rebalance.bandStatus || rawObj.rebalance.status || 'IN_BAND');
    if (rawObj.hygieneAudit) pushFact('hygiene.totalAnnualizedDragUsd', 'Avoidable Hygiene Drag', rawObj.hygieneAudit.totalAnnualizedDragUsd || 0, '$' + Number(rawObj.hygieneAudit.totalAnnualizedDragUsd || 0).toFixed(0));
  } else if (canonical === 'preview_staged_waves') {
    pushFact('waves.selectedWaveNumber', 'Selected Wave', rawObj.selectedWaveNumber || 1);
    if (rawObj.wavePlan) pushFact('waves.washSaleStatus', 'Wave Wash-Sale Gate', rawObj.wavePlan.washSaleStatus || 'CLEAR');
  } else if (canonical === 'plan_tax_cliff_tradeoff_grid') {
    pushFact('grid.rowCount', 'Trade-Off Grid Steps', rawObj.rowCount || 0);
    if (rawObj.frontierSummary) {
      pushFact('grid.maxBeforeAcaCliffUsd', 'Max Step <= ACA 400% FPL', rawObj.frontierSummary.maxBeforeAcaCliffUsd || 0, '$' + Number(rawObj.frontierSummary.maxBeforeAcaCliffUsd || 0).toLocaleString());
      pushFact('grid.maxBeforeIrmaaTier1Usd', 'Max Step <= IRMAA Tier 1', rawObj.frontierSummary.maxBeforeIrmaaTier1Usd || 0, '$' + Number(rawObj.frontierSummary.maxBeforeIrmaaTier1Usd || 0).toLocaleString());
      pushFact('grid.maxZeroPctLtcgStepUsd', 'Max 0% LTCG Step', rawObj.frontierSummary.maxZeroPctLtcgStepUsd || 0, '$' + Number(rawObj.frontierSummary.maxZeroPctLtcgStepUsd || 0).toLocaleString());
    }
    ruleTrail.push('TAX-CLIFF-GRID');
  } else {
    pushFact(`engine.${canonical}.asOf`, 'Evaluation Date', asOf);
  }

  let status = rawObj.status;
  if (!status) {
    status = rawObj.error ? 'BLOCKED' : (rawObj.blocked ? 'BLOCKED' : 'OK');
  }
  return Object.assign({}, rawObj, {
    contractType: 'EngineResult',
    engine: canonical,
    engineVersion: CONFIG.VERSION,
    asOf,
    status,
    facts,
    ruleTrail,
    conceptIds
  });
}

function _escProposalHtml(v) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Extracts and validates a `PortfolioOS_AiProposal_v1` JSON envelope from raw LLM text
 * (handling markdown code fences or surrounding explanation prose) or a plain JS object.
 */
function parseAiProposalEnvelope(rawInput) {
  let obj = null;
  if (rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput)) {
    obj = rawInput;
  } else {
    const rawStr = String(rawInput === undefined || rawInput === null ? '' : rawInput).trim();
    if (!rawStr) {
      return { ok: false, envelope: null, errors: ['Proposal input is empty. Paste a PortfolioOS_AiProposal_v1 JSON block first.'] };
    }
    const candidates = [];
    const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
    let m;
    while ((m = fenceRegex.exec(rawStr)) !== null) {
      if (m[1]) candidates.push(m[1].trim());
    }
    candidates.push(rawStr);
    const firstBrace = rawStr.indexOf('{');
    const lastBrace = rawStr.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      candidates.push(rawStr.slice(firstBrace, lastBrace + 1));
    }
    let lastParseErr = '';
    for (const cand of candidates) {
      try {
        const parsed = JSON.parse(cand);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          obj = parsed;
          if (parsed.schema === 'PortfolioOS_AiProposal_v1') break;
        }
      } catch (e) {
        lastParseErr = e && e.message ? e.message : String(e);
      }
    }
    if (!obj) {
      return {
        ok: false,
        envelope: null,
        errors: [`Could not parse valid JSON object from input${lastParseErr ? ` (${lastParseErr})` : ''}.`]
      };
    }
  }

  const contractCheck = typeof validateDomainContract === 'function'
    ? validateDomainContract('AiProposalEnvelope', obj)
    : {
      valid: obj.schema === 'PortfolioOS_AiProposal_v1' &&
        ['NORMALIZED_LOTS', 'POLICY_OR_PROFILE_UPDATE', 'GOVERNANCE_DECISION_MEMO'].includes(String(obj.proposalKind || '')) &&
        Boolean(obj.payload && typeof obj.payload === 'object' && !Array.isArray(obj.payload)),
      errors: []
    };
  if (!contractCheck.valid) {
    return {
      ok: false,
      envelope: obj,
      errors: Array.isArray(contractCheck.errors) && contractCheck.errors.length > 0
        ? contractCheck.errors
        : ['Proposal object failed AiProposalEnvelope contract validation.']
    };
  }
  return { ok: true, envelope: obj, errors: [] };
}

function _appendGovernanceProposalAuditRow(params) {
  const p = params || {};
  const rc = p.rc || {};
  const ss = p.ss || rc.ss || null;
  const logSheet = p.logSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  const asOfDate = String(p.asOfDate || rc.asOfDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const cleanMsg = typeof maskUnredactedOperationalText === 'function'
    ? maskUnredactedOperationalText(String(p.detailText || ''))
    : String(p.detailText || '');
  let logId = '';
  if (logSheet && typeof _getNextDecisionLogRow === 'function') {
    const nextRow = _getNextDecisionLogRow(logSheet);
    const logIdx = Math.max(1, nextRow - 3);
    logId = `LOG_${String(logIdx).padStart(3, '0')}`;
    logSheet.getRange(nextRow, 1, 1, 7).setValues([[
      logId,
      asOfDate,
      String(p.decisionType || 'AI_PROPOSAL_APPLIED'),
      cleanMsg,
      Number(p.portfolioValueUsd || 0),
      Number(p.dollarImpactUsd || 0),
      String(p.approvedBy || 'Human Confirmed AI Proposal')
    ]]);
  } else {
    logId = `LOG_${String(p.decisionType || 'AI').replace(/[^A-Z0-9_]/gi, '')}_${asOfDate.replace(/-/g, '')}`;
  }

  if (p.undoEntry) {
    // R320-04: byte-budgeted persistence; result is surfaced through p.undoStatus (never silently swallowed)
    const persistRes = _persistAiProposalUndoEntry(
      Object.assign({ logId, asOfDate, timestampIso: new Date().toISOString() }, p.undoEntry),
      { propsStore: p.propsStore, ss }
    );
    if (p.undoStatus && typeof p.undoStatus === 'object') Object.assign(p.undoStatus, persistRes);
  }
  return logId;
}

function _evaluateOrApplyAiProposal(rawInput, options, dryRun) {
  const opts = options || {};
  const parsed = parseAiProposalEnvelope(rawInput);
  if (!parsed.ok) {
    const errListHtml = parsed.errors.map(e => `<li>${_escProposalHtml(e)}</li>`).join('');
    return {
      ok: false,
      valid: false,
      dryRun,
      proposalKind: parsed.envelope && parsed.envelope.proposalKind ? String(parsed.envelope.proposalKind) : '',
      diffRows: [],
      groups: [],
      errors: parsed.errors,
      logId: '',
      summary: `[VALIDATION FAILED] ${parsed.errors.join(' | ')}`,
      previewHtml: `<div style="background:#fef2f2;border:1px solid #fca5a5;border-radius:4px;padding:7px;color:#991b1b;font-size:11px;"><strong>Validation Blocked Apply:</strong><ul style="margin:4px 0 0 16px;padding:0;">${errListHtml}</ul></div>`
    };
  }

  const env = parsed.envelope;
  const kind = String(env.proposalKind || '');
  const rc = _buildCopilotRuntimeContext(opts);
  // R320-05: The deterministic engine date (opts.asOfDate -> _resolveNextStepDateIso) is the ONLY authority for
  // lot future-date checks and Tab 08 timestamps. A model-supplied env.asOfDate is metadata: skew is only warned.
  const asOfDate = String(rc.asOfDate || opts.asOfDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const modelAsOf = String(env.asOfDate || '').trim().slice(0, 10);
  const asOfSkewWarning = modelAsOf && modelAsOf !== asOfDate
    ? `AI proposal asOfDate (${modelAsOf}) differs from engine date (${asOfDate}); engine date was used for all checks and log timestamps.`
    : '';
  const skewHtml = asOfSkewWarning
    ? `<div style="margin-top:5px;padding:4px 7px;background:#fffbeb;border-left:3px solid #f59e0b;font-size:10.5px;color:#78350f;">⚠️ ${_escProposalHtml(asOfSkewWarning)}</div>`
    : '';
  const undoStatus = {};
  const undoWarnHtml = (w) => w
    ? `<div style="margin-top:5px;padding:4px 7px;background:#fef2f2;border-left:3px solid #dc2626;font-size:10.5px;color:#991b1b;font-weight:bold;">⚠️ ${_escProposalHtml(w)}</div>`
    : '';
  const rawNote = String(env.aiNote || (env.payload && env.payload.aiNote) || '').trim().slice(0, 500);
  const safeAiNote = rawNote
    ? (typeof maskUnredactedOperationalText === 'function' ? maskUnredactedOperationalText(rawNote) : rawNote)
    : '';
  const aiNoteHtml = safeAiNote
    ? `<div style="margin-top:6px;padding:5px 7px;background:#f1f5f9;border-left:3px solid #64748b;font-size:10.5px;color:#334155;"><strong>AI&apos;s note:</strong> ${_escProposalHtml(safeAiNote)}</div>`
    : '';

  if (kind === 'NORMALIZED_LOTS') {
    const lotRes = validateAndApplyNormalizedLotProposal(env.payload, Object.assign({}, opts, {
      dryRun,
      asOfDate,
      ss: rc.ss,
      accounts: opts.accounts || rc.accounts,
      holdings: opts.holdings || rc.holdings
    }));
    if (!lotRes.ok || !lotRes.valid) {
      const errs = Array.isArray(lotRes.errors) && lotRes.errors.length ? lotRes.errors : ['Lot proposal validation failed.'];
      return {
        ok: false,
        valid: false,
        dryRun,
        proposalKind: kind,
        diffRows: [],
        groups: [],
        errors: errs,
        logId: '',
        summary: lotRes.summary || `[VALIDATION FAILED] ${errs.join(' | ')}`,
        previewHtml: `<div style="background:#fef2f2;border:1px solid #fca5a5;border-radius:4px;padding:7px;color:#991b1b;font-size:11px;"><strong>Lot Normalization Check Blocked:</strong><ul style="margin:4px 0 0 16px;padding:0;">${errs.map(e => `<li>${_escProposalHtml(e)}</li>`).join('')}</ul></div>`
      };
    }
    const applyReady = lotRes.applyReady !== false;
    // R320-02: Never display 'Checksum OK' unless shares AND basis were independently verified.
    const checkCell = g => {
      const extras = `${g.preserved1091dCount > 0 ? ` &bull; &sect;1091(d): ${g.preserved1091dCount}` : ''}${g.fifoAnomaly ? ' ⚠️ FIFO' : ''}`;
      if (g.checksumVerified) {
        return `<span style="color:#15803d;font-weight:bold;">✓ Checksum Verified (${_escProposalHtml(g.checksumSource)})</span>${extras}`;
      }
      const inStyle = 'width:88px;font-size:10px;padding:2px 3px;border:1px solid #fca5a5;border-radius:3px;';
      return `<span style="color:#b91c1c;font-weight:bold;">❌ Missing / Unconfirmed Checksum</span>${extras}` +
        `<div style="margin-top:3px;color:#7f1d1d;">Statement total shares: <input class="posStmtInput" data-key="${_escProposalHtml(g.checksumKey)}" data-field="shares" value="${_escProposalHtml(g.userConfirmedShares || '')}" placeholder="from statement" style="${inStyle}" /> ` +
        `cost basis $: <input class="posStmtInput" data-key="${_escProposalHtml(g.checksumKey)}" data-field="costBasisUsd" value="${_escProposalHtml(g.userConfirmedBasisUsd || '')}" placeholder="from statement" style="${inStyle}" /></div>`;
    };
    const rowsHtml = lotRes.groups.map(g => `<tr>
      <td style="padding:3px 5px;border-bottom:1px solid #e2e8f0;">${_escProposalHtml(g.accountId)}</td>
      <td style="padding:3px 5px;border-bottom:1px solid #e2e8f0;font-weight:bold;">${_escProposalHtml(g.ticker)}</td>
      <td style="padding:3px 5px;border-bottom:1px solid #e2e8f0;">${g.priorLotCount} lots (${g.priorShares} sh / $${Number(g.priorBasisUsd || 0).toFixed(2)})</td>
      <td style="padding:3px 5px;border-bottom:1px solid #e2e8f0;color:#15803d;font-weight:bold;">${g.proposedLotCount} lots (${g.proposedShares} sh / $${Number(g.proposedBasisUsd || 0).toFixed(2)})</td>
      <td style="padding:3px 5px;border-bottom:1px solid #e2e8f0;">${checkCell(g)}</td>
    </tr>`).join('');
    const bannerColor = dryRun ? (applyReady ? '#1d4ed8' : '#b91c1c') : '#15803d';
    const bannerBg = dryRun ? (applyReady ? '#eff6ff' : '#fef2f2') : '#f0fdf4';
    const bannerTitle = dryRun
      ? (applyReady
        ? '✓ Validated Normalized Lots Preview (Confirm to Write Tab 03)'
        : '❌ Statement Checksums Unconfirmed — type the totals from your statement below, then Preview & Validate again (Confirm stays disabled)')
      : `✓ Applied Normalized Lots to Tab 03 (Log ${lotRes.logId || 'recorded'})`;
    const lotUndoWarn = lotRes.undoWarning || '';
    return {
      ok: true,
      valid: true,
      applyReady,
      dryRun,
      proposalKind: kind,
      diffRows: lotRes.groups,
      groups: lotRes.groups,
      totalProposedLots: lotRes.totalProposedLots,
      preserved1091dCount: lotRes.preserved1091dCount,
      unconfirmedChecksumCount: lotRes.unconfirmedChecksumCount || 0,
      errors: [],
      logId: lotRes.logId || '',
      asOfDate,
      asOfSkewWarning,
      undoAvailable: dryRun ? null : Boolean(lotRes.undoAvailable),
      undoWarning: lotUndoWarn,
      summary: lotRes.summary + (asOfSkewWarning ? ` | ⚠️ ${asOfSkewWarning}` : ''),
      previewHtml: `<div style="background:${bannerBg};border:1px solid ${bannerColor};border-radius:4px;padding:7px;font-size:10.5px;color:#0f172a;"><div style="font-weight:bold;color:${bannerColor};margin-bottom:4px;">${_escProposalHtml(bannerTitle)}</div><table style="width:100%;border-collapse:collapse;font-size:10px;background:#fff;"><thead><tr style="background:#f8fafc;text-align:left;"><th style="padding:3px 5px;">Account</th><th style="padding:3px 5px;">Ticker</th><th style="padding:3px 5px;">Current</th><th style="padding:3px 5px;">Proposed</th><th style="padding:3px 5px;">Checks</th></tr></thead><tbody>${rowsHtml}</tbody></table>${skewHtml}${undoWarnHtml(lotUndoWarn)}${aiNoteHtml}</div>`
    };
  }

  if (kind === 'POLICY_OR_PROFILE_UPDATE') {
    const payload = env.payload || {};
    const polIn = Object.assign({}, payload.policyUpdates && typeof payload.policyUpdates === 'object' ? payload.policyUpdates : {});
    const hhIn = Object.assign({}, payload.householdUpdates && typeof payload.householdUpdates === 'object' ? payload.householdUpdates : {});
    if (payload.archetypeId && hhIn.archetypeId === undefined) hhIn.archetypeId = payload.archetypeId;

    const valRes = validatePolicyAndHouseholdUpdates(polIn, hhIn);
    if (!valRes.ok) {
      return {
        ok: false,
        valid: false,
        dryRun,
        proposalKind: kind,
        diffRows: [],
        groups: [],
        errors: valRes.errors,
        logId: '',
        summary: `[VALIDATION FAILED] ${valRes.errors.join(' | ')}`,
        previewHtml: `<div style="background:#fef2f2;border:1px solid #fca5a5;border-radius:4px;padding:7px;color:#991b1b;font-size:11px;"><strong>Policy / Profile Check Blocked:</strong><ul style="margin:4px 0 0 16px;padding:0;">${valRes.errors.map(e => `<li>${_escProposalHtml(e)}</li>`).join('')}</ul></div>`
      };
    }

    const diffRows = [];
    const prevPolicy = {};
    const prevHousehold = {};
    for (const [k, newVal] of Object.entries(valRes.policyUpdates)) {
      const oldVal = rc.policyParams[k];
      prevPolicy[k] = oldVal;
      diffRows.push({ scope: 'Policy', key: k, oldValue: oldVal !== undefined ? oldVal : '(unset)', newValue: newVal });
    }
    for (const [k, newVal] of Object.entries(valRes.householdUpdates)) {
      const oldVal = rc.householdConfig[k];
      prevHousehold[k] = oldVal;
      diffRows.push({ scope: 'Household', key: k, oldValue: oldVal !== undefined ? oldVal : '(unset)', newValue: newVal });
    }

    let logId = '';
    if (!dryRun) {
      const hhSave = Object.assign({}, valRes.householdUpdates);
      if (valRes.policyUpdates.HSA_COVERAGE_TYPE && hhSave.hsaCoverageType === undefined) {
        hhSave.hsaCoverageType = valRes.policyUpdates.HSA_COVERAGE_TYPE;
      }
      if (valRes.policyUpdates.FI_TARGET_BASE_USD !== undefined && hhSave.fiTargetBaseUsd === undefined) {
        hhSave.fiTargetBaseUsd = valRes.policyUpdates.FI_TARGET_BASE_USD;
      }
      if (valRes.policyUpdates.FRACTIONAL_MAX_ORDER_USD !== undefined && hhSave.fractionalMaxOrderUsd === undefined) {
        hhSave.fractionalMaxOrderUsd = valRes.policyUpdates.FRACTIONAL_MAX_ORDER_USD;
      }
      if (Object.keys(hhSave).length > 0) {
        saveAiCopilotAndHouseholdSettings({ householdConfig: hhSave }, { propsStore: opts.propsStore, ss: rc.ss, skipPolicySync: false });
      }
      if (Object.keys(valRes.policyUpdates).length > 0 && rc.ss) {
        const pSh = rc.ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG);
        if (pSh && pSh.getLastRow && pSh.getLastRow() >= 1) {
          const lastR = pSh.getLastRow();
          const pRows = pSh.getRange(1, 1, lastR, 2).getValues();
          for (const [pKey, pVal] of Object.entries(valRes.policyUpdates)) {
            const idx = pRows.findIndex(r => r && String(r[0] || '').trim() === pKey);
            if (idx >= 0) pSh.getRange(idx + 1, 2).setValue(pVal);
          }
        }
      }
      const diffText = diffRows.map(d => `${d.scope}.${d.key}: ${d.oldValue} -> ${d.newValue}`).join('; ');
      logId = _appendGovernanceProposalAuditRow({
        rc,
        ss: rc.ss,
        logSheet: opts.logSheet,
        propsStore: opts.propsStore,
        asOfDate,
        decisionType: 'AI_PROFILE_UPDATE',
        detailText: `[IPS Interview Applied] ${diffText}${safeAiNote ? ` | Note: ${safeAiNote}` : ''}`,
        approvedBy: 'Human Confirmed AI Setup',
        undoStatus,
        undoEntry: {
          proposalKind: kind,
          previousValues: { policyParams: prevPolicy, householdConfig: prevHousehold }
        }
      });
      if (rc.ss && !__POS_UNIT_TEST_ISOLATION__ && typeof autoExportLatestHouseholdSnapshotToDrive === 'function') {
        try { autoExportLatestHouseholdSnapshotToDrive({ ss: rc.ss }); } catch (e) { }
      }
    }

    const diffTableRows = diffRows.map(d => `<tr>
      <td style="padding:3px 5px;border-bottom:1px solid #e2e8f0;">${_escProposalHtml(d.scope)}</td>
      <td style="padding:3px 5px;border-bottom:1px solid #e2e8f0;font-weight:bold;">${_escProposalHtml(d.key)}</td>
      <td style="padding:3px 5px;border-bottom:1px solid #e2e8f0;color:#64748b;">${_escProposalHtml(d.oldValue)}</td>
      <td style="padding:3px 5px;border-bottom:1px solid #e2e8f0;color:#15803d;font-weight:bold;">${_escProposalHtml(d.newValue)}</td>
    </tr>`).join('');
    const bannerColor = dryRun ? '#1d4ed8' : '#15803d';
    const bannerBg = dryRun ? '#eff6ff' : '#f0fdf4';
    const bannerTitle = dryRun ? '✓ Validated IPS / Household Setup Diff (Confirm to Apply)' : `✓ Applied Policy & Household Updates (${logId || 'logged'})`;
    const summaryText = `[${dryRun ? 'PREVIEW VALID' : 'APPLIED'} | POLICY_OR_PROFILE_UPDATE] ` + diffRows.map(d => `${d.key}: ${d.oldValue} -> ${d.newValue}`).join(' | ');
    return {
      ok: true,
      valid: true,
      applyReady: true,
      dryRun,
      proposalKind: kind,
      policyUpdates: valRes.policyUpdates,
      householdUpdates: valRes.householdUpdates,
      diffRows,
      groups: [],
      errors: [],
      logId,
      asOfDate,
      asOfSkewWarning,
      undoAvailable: dryRun ? null : Boolean(undoStatus.undoAvailable),
      undoWarning: String(undoStatus.warning || ''),
      summary: summaryText + (undoStatus.warning ? ` | ⚠️ ${undoStatus.warning}` : '') + (asOfSkewWarning ? ` | ⚠️ ${asOfSkewWarning}` : ''),
      previewHtml: `<div style="background:${bannerBg};border:1px solid ${bannerColor};border-radius:4px;padding:7px;font-size:10.5px;color:#0f172a;"><div style="font-weight:bold;color:${bannerColor};margin-bottom:4px;">${_escProposalHtml(bannerTitle)}</div><table style="width:100%;border-collapse:collapse;font-size:10px;background:#fff;"><thead><tr style="background:#f8fafc;text-align:left;"><th style="padding:3px 5px;">Scope</th><th style="padding:3px 5px;">Setting</th><th style="padding:3px 5px;">Current</th><th style="padding:3px 5px;">Proposed</th></tr></thead><tbody>${diffTableRows}</tbody></table>${skewHtml}${undoWarnHtml(undoStatus.warning)}${aiNoteHtml}</div>`
    };
  }

  if (kind === 'GOVERNANCE_DECISION_MEMO') {
    const payload = env.payload || {};
    const scrubText = s => (typeof maskUnredactedOperationalText === 'function' ? maskUnredactedOperationalText(String(s || '')) : String(s || '')).trim();
    const cleanTitle = scrubText(payload.title || '').slice(0, 140);
    const cleanRationale = scrubText(payload.rationaleSummary || payload.rationale || '').slice(0, 600);
    const category = String(payload.decisionCategory || 'AI_GOVERNANCE_MEMO').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_') || 'AI_GOVERNANCE_MEMO';
    const impactUsd = payload.dollarImpactUsd !== undefined && payload.dollarImpactUsd !== '' ? Number(payload.dollarImpactUsd) : 0;
    const errs = [];
    if (!cleanTitle) errs.push('GOVERNANCE_DECISION_MEMO.payload.title is required.');
    if (!cleanRationale) errs.push('GOVERNANCE_DECISION_MEMO.payload.rationaleSummary is required.');
    if (!Number.isFinite(impactUsd) || impactUsd < 0) errs.push('GOVERNANCE_DECISION_MEMO.payload.dollarImpactUsd must be a finite number >= 0.');
    if (errs.length > 0) {
      return {
        ok: false,
        valid: false,
        dryRun,
        proposalKind: kind,
        diffRows: [],
        groups: [],
        errors: errs,
        logId: '',
        summary: `[VALIDATION FAILED] ${errs.join(' | ')}`,
        previewHtml: `<div style="background:#fef2f2;border:1px solid #fca5a5;border-radius:4px;padding:7px;color:#991b1b;font-size:11px;"><strong>Governance Memo Check Blocked:</strong><ul style="margin:4px 0 0 16px;padding:0;">${errs.map(e => `<li>${_escProposalHtml(e)}</li>`).join('')}</ul></div>`
      };
    }

    const rawHash = String(env.snapshotHash || payload.snapshotHash || (typeof computeAuditSha256 === 'function' ? computeAuditSha256({ asOfDate, category, cleanTitle }) : '0000000000000000')).replace(/^sha256_/i, '');
    const snapTag = 'sha256_' + rawHash.slice(0, 16);
    const portfolioMv = Number((rc.holdings || []).reduce((s, h) => s + (parseFloat(h && h.marketValue) || 0), 0).toFixed(2));
    const memoDetail = `[${cleanTitle}] ${cleanRationale} [Snap: ${snapTag}]`;
    let logId = '';
    if (!dryRun) {
      logId = _appendGovernanceProposalAuditRow({
        rc,
        ss: rc.ss,
        logSheet: opts.logSheet,
        propsStore: opts.propsStore,
        asOfDate,
        decisionType: category,
        detailText: memoDetail,
        portfolioValueUsd: portfolioMv,
        dollarImpactUsd: Number(impactUsd.toFixed(2)),
        approvedBy: 'Human Confirmed AI Memo',
        undoStatus,
        undoEntry: { proposalKind: kind, title: cleanTitle }
      });
    }
    const diffRows = [
      { scope: 'Tab 08', key: 'Category', oldValue: '(new log row)', newValue: category },
      { scope: 'Tab 08', key: 'Title', oldValue: '', newValue: cleanTitle },
      { scope: 'Tab 08', key: 'Impact_USD', oldValue: '', newValue: `$${Number(impactUsd).toFixed(2)}` },
      { scope: 'Tab 08', key: 'Snapshot', oldValue: '', newValue: snapTag }
    ];
    const bannerColor = dryRun ? '#1d4ed8' : '#15803d';
    const bannerBg = dryRun ? '#eff6ff' : '#f0fdf4';
    const bannerTitle = dryRun ? '✓ Validated Decision Memo Preview (Confirm to Log in Tab 08)' : `✓ Logged Decision Memo to Tab 08 (${logId || 'recorded'})`;
    return {
      ok: true,
      valid: true,
      applyReady: true,
      dryRun,
      proposalKind: kind,
      snapshotTag: snapTag,
      cleanTitle,
      cleanRationale,
      dollarImpactUsd: Number(impactUsd.toFixed(2)),
      diffRows,
      groups: [],
      errors: [],
      logId,
      asOfDate,
      asOfSkewWarning,
      undoAvailable: dryRun ? null : Boolean(undoStatus.undoAvailable),
      undoWarning: String(undoStatus.warning || ''),
      summary: `[${dryRun ? 'PREVIEW VALID' : 'APPLIED'} | ${category}] ${cleanTitle} (${snapTag}) — ${cleanRationale}` + (undoStatus.warning ? ` | ⚠️ ${undoStatus.warning}` : '') + (asOfSkewWarning ? ` | ⚠️ ${asOfSkewWarning}` : ''),
      previewHtml: `<div style="background:${bannerBg};border:1px solid ${bannerColor};border-radius:4px;padding:7px;font-size:10.5px;color:#0f172a;"><div style="font-weight:bold;color:${bannerColor};margin-bottom:4px;">${_escProposalHtml(bannerTitle)}</div><div><strong>${_escProposalHtml(category)}:</strong> ${_escProposalHtml(cleanTitle)} &bull; Impact: $${Number(impactUsd).toFixed(2)} &bull; <code>${_escProposalHtml(snapTag)}</code></div><div style="margin-top:4px;background:#fff;padding:5px;border:1px solid #e2e8f0;border-radius:3px;">${_escProposalHtml(cleanRationale)}</div>${skewHtml}${undoWarnHtml(undoStatus.warning)}${aiNoteHtml}</div>`
    };
  }

  return {
    ok: false,
    valid: false,
    dryRun,
    proposalKind: kind,
    diffRows: [],
    groups: [],
    errors: [`Unsupported proposalKind: ${kind}`],
    logId: '',
    summary: `[VALIDATION FAILED] Unsupported proposalKind: ${kind}`,
    previewHtml: ''
  };
}

/**
 * Dry-run parses, validates, and renders a deterministic Old -> New diff preview for any
 * `PortfolioOS_AiProposal_v1` payload (NORMALIZED_LOTS, POLICY_OR_PROFILE_UPDATE, GOVERNANCE_DECISION_MEMO).
 */
function previewValidatedAiProposal(rawInput, options) {
  return _evaluateOrApplyAiProposal(rawInput, options, true);
}

/**
 * Applies a human-confirmed `PortfolioOS_AiProposal_v1` payload after re-running every
 * deterministic gate and logging to `08_Governance_&_Decision_Log` (Cols A:G).
 */
function applyValidatedAiProposal(rawInput, options) {
  return _evaluateOrApplyAiProposal(rawInput, options, false);
}

/**
 * LLM-16 (Wave D): Non-destructive preview of the most recent applied AI proposal in undo history.
 */
function previewLastAiProposalUndo(options) {
  const opts = options || {};
  const sp = typeof _readAiPropsStore === 'function' ? _readAiPropsStore({ propsStore: opts.propsStore }) : { get: () => '' };
  let hist = [];
  try {
    const parsed = JSON.parse(sp.get('AI_PROPOSAL_UNDO_HISTORY_JSON') || '[]');
    if (Array.isArray(parsed)) hist = parsed;
  } catch (e) { hist = []; }
  if (hist.length === 0) {
    return {
      ok: false,
      available: false,
      logId: '',
      asOfDate: '',
      proposalKind: '',
      remainingUndoCount: 0,
      summary: 'No applied AI proposal in undo history.',
      previewHtml: ''
    };
  }
  const rawLatest = hist[0] || {};
  const previewSs = opts.ss || (rawLatest.offloadedTo === 'HIDDEN_SHEET' ? _buildCopilotRuntimeContext(opts).ss : null);
  const latest = _hydrateAiProposalUndoEntry(rawLatest, previewSs) || rawLatest;
  const kind = String(latest.proposalKind || '');
  const logId = String(latest.logId || '');
  const asOfDate = String(latest.asOfDate || '');
  let detail = '';
  if (kind === 'NORMALIZED_LOTS' && Array.isArray(latest.previousHoldings)) {
    detail = latest.previousHoldings.map(h => `${h.accountId} ${h.ticker} (restore ${(h.priorLots || []).length} prior lot(s))`).join(', ');
  } else if (kind === 'POLICY_OR_PROFILE_UPDATE' && latest.previousValues) {
    const hhKeys = Object.keys(latest.previousValues.householdConfig || {});
    const polKeys = Object.keys(latest.previousValues.policyParams || {});
    detail = `Revert ${polKeys.length} policy + ${hhKeys.length} household setting(s)`;
  } else {
    detail = `Log superseding reversal note for ${latest.title || logId}`;
  }
  const summary = `Ready to undo ${kind} (${logId || asOfDate}): ${detail}`;
  return {
    ok: true,
    available: true,
    logId,
    asOfDate,
    proposalKind: kind,
    remainingUndoCount: hist.length,
    summary,
    previewHtml: `<div style="background:#fffbeb;border:1px solid #f59e0b;border-radius:4px;padding:6px;font-size:10.5px;color:#78350f;"><strong>&#8617; Ready to Undo:</strong> ${_escProposalHtml(summary)}</div>`
  };
}

/**
 * LLM-16 (Wave D): 1-Click LIFO rollback of the most recently applied AI proposal
 * (`NORMALIZED_LOTS`, `POLICY_OR_PROFILE_UPDATE`, or `GOVERNANCE_DECISION_MEMO`), appending
 * an immutable `AI_PROPOSAL_UNDONE` audit row to Tab 08 Cols A:G without deleting history.
 */
function undoLastAiProposal(options) {
  const opts = options || {};
  const sp = typeof _readAiPropsStore === 'function' ? _readAiPropsStore({ propsStore: opts.propsStore }) : { get: () => '' };
  let hist = [];
  try {
    const parsed = JSON.parse(sp.get('AI_PROPOSAL_UNDO_HISTORY_JSON') || '[]');
    if (Array.isArray(parsed)) hist = parsed;
  } catch (e) { hist = []; }
  if (hist.length === 0) {
    return {
      ok: false,
      available: false,
      undoneLogId: '',
      newLogId: '',
      proposalKind: '',
      remainingUndoCount: 0,
      summary: 'No applied AI proposal to undo.',
      previewHtml: '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:4px;padding:6px;font-size:10.5px;color:#475569;">No applied AI proposal found in undo history.</div>'
    };
  }

  const rc = _buildCopilotRuntimeContext(opts);
  const ss = opts.ss || rc.ss || null;
  const rawLatest = hist[0] || {};
  // R320-04: Rehydrate a hidden-sheet offloaded snapshot; refuse (non-destructively) if it is missing.
  const latest = _hydrateAiProposalUndoEntry(rawLatest, ss);
  if (!latest) {
    const missMsg = `Undo unavailable: rollback snapshot for ${rawLatest.logId || 'the latest AI proposal'} is missing from the hidden _AI_Undo_Snapshots sheet. No changes were made.`;
    return {
      ok: false,
      available: false,
      undoneLogId: String(rawLatest.logId || ''),
      newLogId: '',
      proposalKind: String(rawLatest.proposalKind || ''),
      remainingUndoCount: hist.length,
      summary: missMsg,
      previewHtml: `<div style="background:#fef2f2;border:1px solid #fca5a5;border-radius:4px;padding:6px;font-size:10.5px;color:#991b1b;">${_escProposalHtml(missMsg)}</div>`
    };
  }
  const kind = String(latest.proposalKind || '');
  const undoneLogId = String(latest.logId || '');
  const asOfDate = String(opts.asOfDate || rc.asOfDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const accounts = Array.isArray(opts.accounts) && opts.accounts.length > 0 ? opts.accounts : rc.accounts;
  const acctLookup = {};
  for (const a of (accounts || [])) {
    if (a && a.accountId) acctLookup[String(a.accountId).trim()] = a;
  }

  let revertDesc = '';
  if (kind === 'NORMALIZED_LOTS' && Array.isArray(latest.previousHoldings)) {
    const hSheet = opts.holdingsSheet || (ss ? ss.getSheetByName(CONFIG.TABS.HOLDINGS_LOTS) : null);
    const restoredGroups = [];
    for (const grp of latest.previousHoldings) {
      if (!grp || !grp.accountId || !grp.ticker) continue;
      const priorLots = Array.isArray(grp.priorLots) ? grp.priorLots : [];
      const acctMeta = acctLookup[grp.accountId] || { accountId: grp.accountId, taxBucket: 'Taxable' };
      let metaRestored = 0;
      if (hSheet && typeof reconcileCustodianCsvLots === 'function') {
        reconcileCustodianCsvLots(hSheet, acctMeta, grp.ticker, priorLots);
        // R320-03: put back lotSource/reconStatus (Cols R:S) and § 1091(d) / § 1223(3) Cols U:W
        if (typeof _restorePriorLotMetadataAfterUndo === 'function') {
          metaRestored = _restorePriorLotMetadataAfterUndo(hSheet, grp.accountId, grp.ticker, priorLots);
        }
      }
      restoredGroups.push(`${grp.accountId} ${grp.ticker} (${priorLots.length} lots${metaRestored > 0 ? `, ${metaRestored} w/ provenance & U:W` : ''})`);
    }
    revertDesc = `Restored prior Tab 03 holdings for ${restoredGroups.join(', ') || '0 positions'}`;
  } else if (kind === 'POLICY_OR_PROFILE_UPDATE' && latest.previousValues) {
    const prevHh = latest.previousValues.householdConfig || {};
    const prevPol = latest.previousValues.policyParams || {};
    let existingLocal = {};
    const rawLocal = sp.get('LOCAL_HOUSEHOLD_JSON');
    if (rawLocal) {
      try {
        const pLocal = JSON.parse(rawLocal);
        existingLocal = Array.isArray(pLocal) ? { accounts: pLocal } : Object.assign({}, pLocal || {});
      } catch (e) { existingLocal = {}; }
    }
    const hhObj = existingLocal.householdConfig && typeof existingLocal.householdConfig === 'object'
      ? Object.assign({}, existingLocal.householdConfig)
      : {};
    for (const [k, prevVal] of Object.entries(prevHh)) {
      if (prevVal === undefined || prevVal === null || prevVal === '') {
        delete hhObj[k];
      } else {
        hhObj[k] = prevVal;
      }
    }
    existingLocal.householdConfig = hhObj;
    if (typeof _writeAiPropsStore === 'function') {
      _writeAiPropsStore({ LOCAL_HOUSEHOLD_JSON: JSON.stringify(existingLocal) }, [], { propsStore: opts.propsStore });
    }
    if (ss && Object.keys(prevPol).length > 0) {
      const pSh = opts.policySheet || ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG);
      if (pSh && pSh.getLastRow && pSh.getLastRow() >= 1) {
        const lastR = pSh.getLastRow();
        const pRows = pSh.getRange(1, 1, lastR, 2).getValues();
        for (const [pKey, prevVal] of Object.entries(prevPol)) {
          const idx = pRows.findIndex(r => r && String(r[0] || '').trim() === pKey);
          if (idx >= 0) pSh.getRange(idx + 1, 2).setValue(prevVal !== undefined ? prevVal : '');
        }
      }
    }
    revertDesc = `Reverted ${Object.keys(prevPol).length} policy + ${Object.keys(prevHh).length} household setting(s)`;
  } else {
    revertDesc = `Recorded superseding reversal for ${kind || 'AI_PROPOSAL'} (${undoneLogId})`;
  }

  const nextHist = hist.slice(1);
  if (typeof _writeAiPropsStore === 'function') {
    _writeAiPropsStore({ AI_PROPOSAL_UNDO_HISTORY_JSON: JSON.stringify(nextHist) }, [], { propsStore: opts.propsStore });
  }
  if (rawLatest.offloadedTo === 'HIDDEN_SHEET' && ss) {
    try { _deleteAiUndoSnapshotChunks(ss, rawLatest.offloadedLogId); } catch (e) { }
  }

  const newLogId = _appendGovernanceProposalAuditRow({
    rc,
    ss,
    logSheet: opts.logSheet,
    propsStore: opts.propsStore,
    asOfDate,
    decisionType: 'AI_PROPOSAL_UNDONE',
    detailText: `Reverted ${kind} (${undoneLogId || latest.asOfDate}): ${revertDesc}`,
    approvedBy: 'Human 1-Click Undo',
    undoEntry: null
  });

  if (ss && !__POS_UNIT_TEST_ISOLATION__ && typeof autoExportLatestHouseholdSnapshotToDrive === 'function') {
    try { autoExportLatestHouseholdSnapshotToDrive({ ss }); } catch (e) { }
  }

  const summary = `[UNDONE] ${kind} (${undoneLogId || latest.asOfDate}): ${revertDesc} | Logged ${newLogId}`;
  return {
    ok: true,
    available: nextHist.length > 0,
    undoneLogId,
    newLogId,
    proposalKind: kind,
    remainingUndoCount: nextHist.length,
    summary,
    previewHtml: `<div style="background:#f0fdf4;border:1px solid #15803d;border-radius:4px;padding:6px;font-size:10.5px;color:#14532d;"><strong>&#10003; Undone Safely:</strong> ${_escProposalHtml(summary)}</div>`
  };
}


