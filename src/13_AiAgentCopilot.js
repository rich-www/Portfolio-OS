/**
 * Portfolio Operating System (v3.14.0 | IPS v1.4.8)
 * Part 13: First-Class Multi-Provider AI Agent Copilot, 18-Tool Deterministic Registry,
 * Human-Confirmed Action Staging, Household Profile Backend & Live MCP Snapshot Exporter
 *
 * Supported Providers (First-Class Out of the Box):
 *  - ANTHROPIC (Claude Messages API)
 *  - GEMINI (Google Gemini generateContent API)
 *  - OPENAI (OpenAI Chat Completions API)
 *  - OPENROUTER_COMPAT (OpenRouter, xAI Grok, or Custom OpenAI-Compatible Endpoint)
 *
 * Fiduciary Safety Architecture:
 *  - Never computes order quantities, limit collars, wash windows, or tax brackets via LLM arithmetic:
 *    the agent invokes deterministic Portfolio OS tools directly.
 *  - Sheet mutations are strictly two-phase: `stage_*` tools validate inputs and return a human-confirmed
 *    Action Card ([Confirm & Apply]); `executeConfirmedCopilotAction()` runs ONLY after explicit click.
 *  - In FULL_HOUSEHOLD mode (UI default), hard secrets (API keys, SimpleFIN URLs, SSNs, raw 8-12d
 *    account numbers) are stripped by `maskUnredactedOperationalText` & verified by `scanForHardSecrets`.
 */

const AI_PROVIDER_CATALOG = {
  ANTHROPIC: {
    id: 'ANTHROPIC',
    label: 'Anthropic Claude',
    defaultModel: 'claude-sonnet-4-5',
    presetModels: ['claude-sonnet-4-5', 'claude-opus-4-5', 'claude-3-7-sonnet-latest'],
    defaultEndpoint: 'https://api.anthropic.com/v1/messages',
    keyProp: 'AI_API_KEY_ANTHROPIC',
    keyPlaceholder: 'sk-ant-...'
  },
  GEMINI: {
    id: 'GEMINI',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.5-pro',
    presetModels: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    defaultEndpoint: 'https://generativelanguage.googleapis.com/v1beta/models',
    keyProp: 'AI_API_KEY_GEMINI',
    keyPlaceholder: 'AIza...'
  },
  OPENAI: {
    id: 'OPENAI',
    label: 'OpenAI (ChatGPT API)',
    defaultModel: 'gpt-4.1',
    presetModels: ['gpt-4.1', 'gpt-4o', 'o4-mini'],
    defaultEndpoint: 'https://api.openai.com/v1/chat/completions',
    keyProp: 'AI_API_KEY_OPENAI',
    keyPlaceholder: 'sk-proj-... or sk-...'
  },
  OPENROUTER_COMPAT: {
    id: 'OPENROUTER_COMPAT',
    label: 'OpenRouter / xAI Grok / Custom Endpoint',
    defaultModel: 'x-ai/grok-3',
    presetModels: ['x-ai/grok-3', 'anthropic/claude-sonnet-4.5', 'google/gemini-2.5-pro', 'grok-3'],
    defaultEndpoint: 'https://openrouter.ai/api/v1/chat/completions',
    keyProp: 'AI_API_KEY_COMPAT',
    keyPlaceholder: 'sk-or-v1-... or xai-...'
  }
};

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

/**
 * Auto-detects provider & suggested endpoint/model from an API key prefix.
 */
function detectAiProviderFromKey(rawKey) {
  const k = String(rawKey || '').trim();
  if (!k) return null;
  if (/^sk-ant-/i.test(k)) {
    return { provider: 'ANTHROPIC', suggestedModel: 'claude-sonnet-4-5', suggestedBaseUrl: AI_PROVIDER_CATALOG.ANTHROPIC.defaultEndpoint };
  }
  if (/^AIza/.test(k)) {
    return { provider: 'GEMINI', suggestedModel: 'gemini-2.5-pro', suggestedBaseUrl: AI_PROVIDER_CATALOG.GEMINI.defaultEndpoint };
  }
  if (/^sk-or-/i.test(k)) {
    return { provider: 'OPENROUTER_COMPAT', suggestedModel: 'anthropic/claude-sonnet-4.5', suggestedBaseUrl: 'https://openrouter.ai/api/v1/chat/completions' };
  }
  if (/^xai-/i.test(k)) {
    return { provider: 'OPENROUTER_COMPAT', suggestedModel: 'grok-3', suggestedBaseUrl: 'https://api.x.ai/v1/chat/completions' };
  }
  if (/^sk-/i.test(k)) {
    return { provider: 'OPENAI', suggestedModel: 'gpt-4.1', suggestedBaseUrl: AI_PROVIDER_CATALOG.OPENAI.defaultEndpoint };
  }
  return null;
}

function _normalizeProviderId(rawProvider) {
  const up = String(rawProvider || '').trim().toUpperCase();
  if (AI_PROVIDER_CATALOG[up]) return up;
  if (up === 'CLAUDE') return 'ANTHROPIC';
  if (up === 'CHATGPT') return 'OPENAI';
  if (up === 'GROK' || up === 'XAI' || up === 'OPENROUTER' || up === 'CUSTOM') return 'OPENROUTER_COMPAT';
  return 'ANTHROPIC';
}

function _normalizeOpenAiCompatEndpoint(customUrl, apiKey) {
  const raw = String(customUrl || '').trim();
  if (raw) {
    if (/\/chat\/completions\/?$/i.test(raw)) return raw.replace(/\/+$/, '');
    if (/\/v1\/?$/i.test(raw)) return raw.replace(/\/+$/, '') + '/chat/completions';
    return raw;
  }
  if (/^xai-/i.test(String(apiKey || '').trim())) {
    return 'https://api.x.ai/v1/chat/completions';
  }
  return AI_PROVIDER_CATALOG.OPENROUTER_COMPAT.defaultEndpoint;
}

/**
 * Resolves active AI Copilot configuration (NEVER returns raw API keys).
 */
function resolveAiCopilotSettings(options) {
  const o = options || {};
  const sp = _readAiPropsStore(o);
  const rawProv = o.provider || sp.get('AI_PROVIDER');
  const provider = _normalizeProviderId(rawProv || 'ANTHROPIC');
  const meta = AI_PROVIDER_CATALOG[provider];
  const configuredProviders = {};
  const maskedKeysByProvider = {};

  for (const [pId, pMeta] of Object.entries(AI_PROVIDER_CATALOG)) {
    const val = String((o.apiKeys && o.apiKeys[pId]) || sp.get(pMeta.keyProp) || '').trim();
    configuredProviders[pId] = Boolean(val);
    maskedKeysByProvider[pId] = val ? ('Saved (*' + val.slice(-4) + ')') : '';
  }

  let effectiveProvider = provider;
  if (!rawProv && !configuredProviders[provider]) {
    const firstConfigured = Object.keys(AI_PROVIDER_CATALOG).find(id => configuredProviders[id]);
    if (firstConfigured) effectiveProvider = firstConfigured;
  }
  const activeMeta = AI_PROVIDER_CATALOG[effectiveProvider] || meta;
  const activeKey = String(o.apiKey || sp.get(activeMeta.keyProp) || '').trim();
  const model = String(o.model || sp.get('AI_MODEL') || activeMeta.defaultModel).trim() || activeMeta.defaultModel;
  const customBaseUrl = String(o.customBaseUrl !== undefined ? o.customBaseUrl : sp.get('AI_CUSTOM_BASE_URL') || '').trim();
  const privRaw = String(o.privacyMode || sp.get('AI_DEFAULT_PRIVACY_MODE') || 'FULL_HOUSEHOLD').trim().toUpperCase();
  const privacyMode = ['FULL_HOUSEHOLD', 'CLIFF_PRESERVING', 'HOMOMORPHIC_SCALED'].includes(privRaw) ? privRaw : 'FULL_HOUSEHOLD';

  let endpointPreview = activeMeta.defaultEndpoint;
  if (effectiveProvider === 'GEMINI') {
    const base = customBaseUrl || activeMeta.defaultEndpoint;
    endpointPreview = `${base.replace(/\/+$/, '')}/${encodeURIComponent(model)}:generateContent`;
  } else if (effectiveProvider === 'OPENROUTER_COMPAT') {
    endpointPreview = _normalizeOpenAiCompatEndpoint(customBaseUrl, activeKey);
  }

  return {
    provider: effectiveProvider,
    providerLabel: activeMeta.label,
    model,
    customBaseUrl,
    endpointPreview,
    privacyMode,
    hasActiveApiKey: Boolean(activeKey),
    configuredProviders,
    maskedKeysByProvider
  };
}

function _getRawApiKeyForProvider(provider, options) {
  const o = options || {};
  if (o.apiKey) return String(o.apiKey).trim();
  const prov = _normalizeProviderId(provider);
  const meta = AI_PROVIDER_CATALOG[prov] || AI_PROVIDER_CATALOG.ANTHROPIC;
  return String(_readAiPropsStore(o).get(meta.keyProp) || '').trim();
}

/**
 * 18-Tool Deterministic Registry:
 *  - 13 auto-executed Read/Simulation tools
 *  - 5 staged Human-Confirmed Action tools (`stage_*`)
 */
function getPortfolioOsCopilotToolSpecs() {
  return [
    {
      name: 'get_today_status_and_queue',
      description: 'Get authoritative today status banner (conductor), system health, cash-drag, and itemized cash/wave deploy queue.',
      parameters: {
        type: 'object',
        properties: {
          asOfDate: { type: 'string', description: 'Optional YYYY-MM-DD date override' }
        }
      }
    },
    {
      name: 'preview_buy_order_ticket',
      description: 'Compute exact ETF ticker, share count, marketable limit price collar, safety check, and brokerage click steps for a cash account.',
      parameters: {
        type: 'object',
        properties: {
          accountId: { type: 'string', description: 'Account ID from accounts list' },
          deployableCash: { type: 'number', description: 'Optional USD cash amount override' }
        },
        required: ['accountId']
      }
    },
    {
      name: 'preview_staged_wave_tickets',
      description: 'Read live status of all Staged Waves (W1-W8) and preview exact order tickets for a wave without writing Tab 09.',
      parameters: {
        type: 'object',
        properties: {
          waveNumber: { type: 'integer', description: 'Wave number 1..8 (defaults to next due wave)' },
          asOfDate: { type: 'string', description: 'Optional YYYY-MM-DD date override' }
        }
      }
    },
    {
      name: 'route_new_savings_or_lump_sum',
      description: 'Calculate where new monthly savings ($ ACH) should go first (Emergency -> HSA -> Qual -> Taxable) OR compare lump-sum invest today vs staged monthly tranches.',
      parameters: {
        type: 'object',
        properties: {
          amountUsd: { type: 'number', description: 'New savings or lump-sum cash amount in USD' },
          mode: { type: 'string', description: 'SAVINGS_ROUTER | LUMP_SUM_COMPARE | BOTH' },
          waveCount: { type: 'integer', description: 'Optional staged wave count (3, 4, or 6) for lump-sum comparison' }
        },
        required: ['amountUsd']
      }
    },
    {
      name: 'scan_wash_sales_tlh_and_401k',
      description: 'Scan 61-day IRS wash-sale locks, High-Conviction Tax-Loss Harvesting candidates, and Employer 401(k) counter-tilt exchange tickets.',
      parameters: {
        type: 'object',
        properties: {
          biweekly401kContributionUsd: { type: 'number', description: 'Optional biweekly payroll 401(k) contribution USD' },
          asOfDate: { type: 'string', description: 'Optional YYYY-MM-DD date override' }
        }
      }
    },
    {
      name: 'check_rebalance_and_taxable_solver',
      description: 'Check household 70/30 equity/bond band, slot drift, tax-free Qualified swaps, and optionally solve tax-budgeted Taxable rebalancing.',
      parameters: {
        type: 'object',
        properties: {
          annualTaxBudget: { type: 'number', description: 'Optional max federal/state tax budget ($) for Taxable rebalancing' }
        }
      }
    },
    {
      name: 'run_year_end_backdoor_and_est_tax',
      description: 'Run Dec 31 tax & Solo 401(k) checklist, Backdoor Roth pro-rata § 408(d)(2) guard, and Q4 Estimated-Tax Safe Harbor calculator.',
      parameters: {
        type: 'object',
        properties: {
          projectedMagi: { type: 'number', description: 'Optional projected MAGI override' },
          seNetEarningsUsd: { type: 'number', description: 'Optional self-employment net earnings override' },
          priorYearTotalTaxUsd: { type: 'number', description: 'Optional prior-year Form 1040 Line 24 tax' },
          withholdingYtdUsd: { type: 'number', description: 'Optional YTD federal withholding' },
          asOfDate: { type: 'string', description: 'Optional YYYY-MM-DD date override' }
        }
      }
    },
    {
      name: 'simulate_roth_aca_daf_and_withdrawal',
      description: 'Simulate 0% LTCG & Roth conversion headroom (ACA/IRMAA cliffs), Charitable DAF appreciated lot selection, RMD/QCD, or tax-smart retirement withdrawal order.',
      parameters: {
        type: 'object',
        properties: {
          projectedOrdinaryAgi: { type: 'number', description: 'Projected ordinary AGI USD' },
          proposedRothConversion: { type: 'number', description: 'Proposed Roth conversion USD' },
          enrolledInAcaMarketplace: { type: 'boolean', description: 'Whether covered on ACA marketplace pre-65' },
          targetCharitableGiftUsd: { type: 'number', description: 'Target charitable DAF gift USD' },
          targetWithdrawalUsd: { type: 'number', description: 'Annual retirement withdrawal need USD' }
        }
      }
    },
    {
      name: 'simulate_glidepath_stress_ss_and_survivor',
      description: 'Simulate multi-year Roth/RMD glidepath, historical crisis sequence-of-returns stress test (Guyton-Klinger), Social Security claiming/tax torpedo, Survivor § 1014 step-up, or concentrated position unwind.',
      parameters: {
        type: 'object',
        properties: {
          startAge: { type: 'integer', description: 'Starting age' },
          retirementAge: { type: 'integer', description: 'Planned retirement age' },
          annualSpendingNeedUsd: { type: 'number', description: 'Annual retirement spending goal USD' },
          otherRetirementOrdIncomeUsd: { type: 'number', description: 'Other ordinary income in retirement for Social Security torpedo check' },
          horizonYears: { type: 'integer', description: 'Multi-year horizon (for concentrated unwind)' }
        }
      }
    },
    {
      name: 'check_contribution_eligibility_and_robo_exit',
      description: 'Check HSA § 223, Traditional/Roth IRA § 219(g)/§ 408A eligibility, AND Betterment/Wealthfront ACATS look-through transfer plan.',
      parameters: {
        type: 'object',
        properties: {
          hsaCoverageType: { type: 'string', description: 'QUALIFIED_FAMILY | QUALIFIED_SELF | NOT_QUALIFIED | UNKNOWN' },
          projectedMagi: { type: 'number', description: 'Optional MAGI override' },
          earnedIncomeUsd: { type: 'number', description: 'Optional W-2 / SE earned income override' },
          consolidationHorizonYears: { type: 'integer', description: 'Years to consolidate legacy robo lots' }
        }
      }
    },
    {
      name: 'inspect_lots_transactions_dividends_and_fills',
      description: 'Inspect tax lots (filterable by accountId/ticker), 61d transactions, 35-day forward Dividend Radar + sub-1-share dust sweep, and Ticket-to-Fill slippage attribution.',
      parameters: {
        type: 'object',
        properties: {
          accountId: { type: 'string', description: 'Optional accountId filter' },
          ticker: { type: 'string', description: 'Optional ticker filter' },
          includeTransactions: { type: 'boolean', description: 'Include recent transactions (default true)' },
          asOfDate: { type: 'string', description: 'Optional YYYY-MM-DD date override' }
        }
      }
    },
    {
      name: 'preview_custodian_lot_csv_or_1099b',
      description: 'Dry-run parse & diff a pasted Fidelity/Schwab Lot Details CSV OR reconcile 1099-B rows against the transaction ledger without writing to sheets.',
      parameters: {
        type: 'object',
        properties: {
          csvText: { type: 'string', description: 'Raw Fidelity or Schwab Lot Details CSV text' },
          accountIdOverride: { type: 'string', description: 'Optional accountId override' },
          tickerOverride: { type: 'string', description: 'Optional ticker override' }
        }
      }
    },
    {
      name: 'lookup_policy_and_glossary',
      description: 'Look up Portfolio OS target ETF strategy matrix, current policy parameter settings, household profile config, or Plain-English Glossary terms.',
      parameters: {
        type: 'object',
        properties: {
          glossaryQuery: { type: 'string', description: 'Optional term to look up (e.g. SpecID, wash, § 1014, DRIP)' }
        }
      }
    },
    {
      name: 'stage_park_cash_for_wave',
      description: 'Stage a human-confirmed action button to park an account\'s CASH_CONTRIB / CASH_SETTLE into CASH_P4 Staged Wave reserve (does NOT modify sheet until user clicks Confirm).',
      parameters: {
        type: 'object',
        properties: {
          accountId: { type: 'string', description: 'Account ID containing deployable cash to park' },
          reason: { type: 'string', description: 'Short explanation shown on the confirmation card' }
        },
        required: ['accountId']
      }
    },
    {
      name: 'stage_mark_order_placed_48h',
      description: 'Stage a human-confirmed action button to mark a buy order as PLACED for 48 hours until T+1 SimpleFIN settlement.',
      parameters: {
        type: 'object',
        properties: {
          accountId: { type: 'string', description: 'Account ID where order was placed' },
          ticker: { type: 'string', description: 'ETF ticker purchased' },
          estDollars: { type: 'number', description: 'Estimated order dollar amount' }
        },
        required: ['accountId', 'ticker', 'estDollars']
      }
    },
    {
      name: 'stage_resolve_taxable_sales',
      description: 'Stage a human-confirmed action card for specific unreconciled Taxable saleKey(s) returned by getUnreconciledSales in this turn. The engine computes realized G/L from lots/transactions (never supplied by the AI) and locks or clears 30d wash rules accordingly.',
      parameters: {
        type: 'object',
        properties: {
          saleKeys: {
            type: 'array',
            items: { type: 'string' },
            description: 'Explicit list of pending SK_... saleKey values returned by getUnreconciledSales in this turn (no resolveAll wildcard)'
          },
          saleKey: {
            type: 'string',
            description: 'Optional single SK_... saleKey returned by getUnreconciledSales (use saleKeys for multiple sales)'
          }
        }
      }
    },
    {
      name: 'stage_apply_custodian_lot_csv',
      description: 'Preview a pasted Fidelity/Schwab Lot Details CSV and stage a human-confirmed action button to apply those lots cleanly into 03_Holdings_&_Lots.',
      parameters: {
        type: 'object',
        properties: {
          csvText: { type: 'string', description: 'Full pasted CSV content from user message' },
          accountIdOverride: { type: 'string', description: 'Optional accountId override' },
          tickerOverride: { type: 'string', description: 'Optional ticker override' }
        },
        required: ['csvText']
      }
    },
    {
      name: 'stage_update_household_or_policy',
      description: 'Stage a human-confirmed action button to update safe 01_Policy_Config parameters (e.g. HSA_COVERAGE_TYPE, PHASE4_ACTIVE, UI_MODE, INCOME_YEAR_TYPE, LTCG_ANNUAL_BUDGET, PRIOR_YEAR_TOTAL_TAX, PRIOR_YEAR_AGI, FED_WITHHOLDING_YTD, SE_NET_EARNINGS_YTD) or Household Profile fields (filingStatus, stateOfResidence, employmentRegime, projectedMagi, earnedIncomeUsd, annualSpendingNeedUsd).',
      parameters: {
        type: 'object',
        properties: {
          policyUpdatesJson: { type: 'string', description: 'JSON object string of allowed 01_Policy_Config key/value pairs' },
          householdUpdatesJson: { type: 'string', description: 'JSON object string of householdProfile fields to update' },
          summary: { type: 'string', description: 'Short plain-English summary of what will change' }
        }
      }
    }
  ];
}

const COPILOT_ALLOWED_STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC'
]);

/**
 * LLM-03: Strict type, enum, and range validation for every allowlisted 01_Policy_Config
 * and LOCAL_HOUSEHOLD_JSON.householdConfig key before staging or applying writes.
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
    EMERGENCY_RESERVE_FLOOR: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'EMERGENCY_RESERVE_FLOOR must be a finite number >= 0.' }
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
    annualSpendingNeedUsd: v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000000) ? { ok: true, value: v } : { ok: false, error: 'annualSpendingNeedUsd must be a finite number >= 0.' }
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

function _escCopilotHtml(v) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * LLM-01 & LLM-03: Renders deterministic confirm-card HTML directly from engine payloads.
 * Shows affected rows / old-to-new diffs first, and any model note below labelled "AI's note".
 */
function renderCopilotConfirmCardHtml(actionObj) {
  const act = actionObj && typeof actionObj === 'object' ? actionObj : {};
  const payload = act.payload && typeof act.payload === 'object' ? act.payload : {};
  const type = String(act.actionType || '').toUpperCase();
  const modelNote = String(act.modelNote || '').trim();
  const parts = [];

  if (type === 'RESOLVE_TAXABLE_SALES') {
    const sales = Array.isArray(payload.sales) ? payload.sales : [];
    parts.push('<div style="font-weight:bold; color:#0f172a; margin-bottom:4px;">Affected Taxable Sale(s) (Code-Computed):</div>');
    parts.push('<table style="width:100%; border-collapse:collapse; font-size:10px; background:#fff; margin-bottom:5px;">');
    parts.push('<thead><tr style="background:#f1f5f9; text-align:left;"><th style="padding:3px 4px;">Date</th><th style="padding:3px 4px;">Account</th><th style="padding:3px 4px;">Ticker</th><th style="padding:3px 4px;">Shares</th><th style="padding:3px 4px;">Computed G/L ($)</th><th style="padding:3px 4px;">Resulting Lock</th></tr></thead><tbody>');
    for (const s of sales) {
      const sk = _escCopilotHtml(s.saleKey || '');
      const glCell = (s.computedRealizedGL !== null && s.computedRealizedGL !== undefined && s.basisStatus !== 'MISSING_BASIS')
        ? `<strong>${s.computedRealizedGL >= 0 ? '+$' : '-$'}${Math.abs(Number(s.computedRealizedGL)).toFixed(2)}</strong>`
        : `<span style="color:#b91c1c; display:block; margin-bottom:2px;">Basis missing — enter custodian Closed-Positions G/L ($):</span><input type="number" step="0.01" class="pos-sale-gl-input" data-sale-key="${sk}" placeholder="e.g. -420.50 or 1250.00" style="width:120px; padding:2px 4px; font-size:10px; border:1px solid #cbd5e1; border-radius:3px;">`;
      const lockLabel = s.resultingTxnType === 'SELL_LOSS'
        ? 'KEEP 30d Wash Lock (SELL_LOSS)'
        : (s.resultingTxnType === 'SELL_GAIN' ? 'Clear False Lock (SELL_GAIN)' : 'Set from entered G/L');
      parts.push(
        `<tr style="border-top:1px solid #e2e8f0;">` +
        `<td style="padding:3px 4px;">${_escCopilotHtml(s.tradeDate || '')}</td>` +
        `<td style="padding:3px 4px;">${_escCopilotHtml(s.accountId || '')}</td>` +
        `<td style="padding:3px 4px;">${_escCopilotHtml(s.ticker || '')}</td>` +
        `<td style="padding:3px 4px;">${_escCopilotHtml(s.shares || 0)}</td>` +
        `<td style="padding:3px 4px;">${glCell}</td>` +
        `<td style="padding:3px 4px;">${_escCopilotHtml(lockLabel)}</td>` +
        `</tr>`
      );
    }
    parts.push('</tbody></table>');
  } else if (type === 'UPDATE_HOUSEHOLD_OR_POLICY') {
    const diffs = Array.isArray(payload.diffRows) ? payload.diffRows : [];
    parts.push('<div style="font-weight:bold; color:#0f172a; margin-bottom:4px;">Validated Setting Change(s) (Code-Rendered):</div>');
    parts.push('<table style="width:100%; border-collapse:collapse; font-size:10px; background:#fff; margin-bottom:5px;">');
    parts.push('<thead><tr style="background:#f1f5f9; text-align:left;"><th style="padding:3px 4px;">Scope</th><th style="padding:3px 4px;">Setting</th><th style="padding:3px 4px;">Old Value</th><th style="padding:3px 4px;">New Value</th></tr></thead><tbody>');
    for (const d of diffs) {
      parts.push(
        `<tr style="border-top:1px solid #e2e8f0;">` +
        `<td style="padding:3px 4px;">${_escCopilotHtml(d.scope || '')}</td>` +
        `<td style="padding:3px 4px;"><code>${_escCopilotHtml(d.key || '')}</code></td>` +
        `<td style="padding:3px 4px; color:#64748b;">${_escCopilotHtml(d.oldValue === undefined || d.oldValue === '' ? '(unset)' : String(d.oldValue))}</td>` +
        `<td style="padding:3px 4px; font-weight:bold; color:#0f172a;">${_escCopilotHtml(String(d.newValue))}</td>` +
        `</tr>`
      );
    }
    parts.push('</tbody></table>');
  } else {
    parts.push(`<div style="color:#92400e; margin-bottom:4px;">${_escCopilotHtml(act.summary || '')}</div>`);
  }

  if (modelNote) {
    parts.push(`<div style="font-size:10px; color:#475569; margin-top:4px; margin-bottom:4px;"><strong>AI's note:</strong> ${_escCopilotHtml(modelNote)}</div>`);
  }
  return parts.join('');
}

function _utf8ByteLength(str) {
  const s = String(str === undefined || str === null ? '' : str);
  if (typeof Buffer !== 'undefined' && typeof Buffer.byteLength === 'function') {
    return Buffer.byteLength(s, 'utf8');
  }
  if (typeof Utilities !== 'undefined' && typeof Utilities.newBlob === 'function') {
    try { return Utilities.newBlob(s).getBytes().length; } catch (e) { }
  }
  try { return encodeURIComponent(s).replace(/%[0-9A-F]{2}/gi, 'x').length; } catch (e) { return s.length * 3; }
}

/**
 * LLM-02 (P0): Enforces a strict < 8,000-byte UTF-8 cap on AI_CHAT_HISTORY_JSON before ScriptProperties write.
 * Drops oldest turns first, then truncates stored assistant text cleanly without affecting the live reply.
 */
function enforceChatHistoryByteBudget(turns, maxBytes) {
  const cap = (typeof maxBytes === 'number' && maxBytes > 256) ? maxBytes : 8000;
  const list = Array.isArray(turns) ? turns.slice(-10).map(t => Object.assign({}, t)) : [];
  if (!list.length) return [];

  while (list.length > 1 && _utf8ByteLength(JSON.stringify(list)) >= cap) {
    list.shift();
  }
  if (_utf8ByteLength(JSON.stringify(list)) < cap) {
    return list;
  }

  const latest = list[0];
  const suffix = '… [truncated]';
  let lo = 0;
  let hi = String(latest.assistant || '').length;
  const origAssistant = String(latest.assistant || '');
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    latest.assistant = mid >= origAssistant.length ? origAssistant : (origAssistant.slice(0, mid) + suffix);
    if (_utf8ByteLength(JSON.stringify(list)) < cap) lo = mid;
    else hi = mid - 1;
  }
  latest.assistant = lo >= origAssistant.length ? origAssistant : (origAssistant.slice(0, lo) + suffix);

  if (_utf8ByteLength(JSON.stringify(list)) >= cap && latest.user) {
    const origUser = String(latest.user || '');
    let uHi = Math.min(origUser.length, 400);
    while (uHi >= 0 && _utf8ByteLength(JSON.stringify(list)) >= cap) {
      latest.user = origUser.slice(0, uHi) + suffix;
      uHi = Math.floor(uHi / 2) - 1;
    }
    if (_utf8ByteLength(JSON.stringify(list)) >= cap) {
      latest.user = '';
      latest.assistant = suffix;
    }
  }
  return list;
}

function _buildCopilotRuntimeContext(ctx) {
  const c = ctx || {};
  const ss = c.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  const asOfDate = typeof _resolveNextStepDateIso === 'function' ? _resolveNextStepDateIso(c.asOfDate) : new Date().toISOString().slice(0, 10);
  let accounts = Array.isArray(c.accounts) && c.accounts.length > 0 ? c.accounts : [];
  let holdings = Array.isArray(c.holdings) ? c.holdings : [];
  let txns = Array.isArray(c.txns) ? c.txns : [];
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
 * Deterministically executes any of the 18 Portfolio OS Copilot tools.
 */
function executePortfolioOsCopilotTool(toolName, rawArgs, ctx) {
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
  const rc = _buildCopilotRuntimeContext(ctx);
  const asOfDate = args.asOfDate ? String(args.asOfDate).slice(0, 10) : rc.asOfDate;

  if (toolName === 'get_today_status_and_queue') {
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
    return { health, cashDrag, conductor, queue };
  }

  if (toolName === 'preview_buy_order_ticket') {
    const accountId = String(args.accountId || '').trim();
    if (!accountId) return { error: 'accountId is required' };
    return generateInlineCockpitOrderTicket({
      accountId,
      deployableCash: args.deployableCash !== undefined ? parseFloat(args.deployableCash) : undefined,
      accounts: rc.accounts,
      holdings: rc.holdings,
      txns: rc.txns,
      prices: rc.prices,
      policyParams: rc.policyParams,
      isPhase4Active: rc.isPhase4Active,
      ss: rc.ss
    });
  }

  if (toolName === 'preview_staged_wave_tickets') {
    const waveStatuses = typeof evaluateStagedWaveStatuses === 'function'
      ? evaluateStagedWaveStatuses(rc.holdings, rc.accounts, { asOfDate })
      : { waves: [] };
    let targetWaveNum = parseInt(args.waveNumber, 10) || 0;
    if (!targetWaveNum && Array.isArray(waveStatuses.waves)) {
      const nextDue = waveStatuses.waves.find(w => w && w.status === 'NEXT DUE') || waveStatuses.waves.find(w => w && w.status !== 'DONE');
      targetWaveNum = nextDue ? nextDue.wave : 1;
    }
    const wavePlan = typeof computeWaveTickets === 'function'
      ? computeWaveTickets(targetWaveNum || 1, {
        ss: rc.ss, accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns,
        prices: rc.prices, policyParams: rc.policyParams, asOfDate
      })
      : null;
    return { waveStatuses, selectedWaveNumber: targetWaveNum || 1, wavePlan };
  }

  if (toolName === 'route_new_savings_or_lump_sum') {
    const amountUsd = Math.max(0, parseFloat(args.amountUsd) || 0);
    const mode = String(args.mode || 'BOTH').toUpperCase();
    const out = {};
    if (mode === 'SAVINGS_ROUTER' || mode === 'BOTH') {
      out.savingsRouter = routeNewMonthlySavingsPreTransfer({
        amountUsd,
        accounts: rc.accounts,
        holdings: rc.holdings,
        txns: rc.txns,
        prices: rc.prices,
        householdCfg: rc.householdConfig,
        policyParams: rc.policyParams,
        ss: rc.ss
      });
    }
    if ((mode === 'LUMP_SUM_COMPARE' || mode === 'BOTH') && typeof buildLumpSumStagingComparison === 'function') {
      out.lumpSumComparison = buildLumpSumStagingComparison({
        amountUsd,
        waveCount: parseInt(args.waveCount, 10) || 4,
        accounts: rc.accounts,
        holdings: rc.holdings,
        prices: rc.prices,
        isPhase4Active: rc.isPhase4Active
      });
    }
    return out;
  }

  if (toolName === 'scan_wash_sales_tlh_and_401k') {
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
    const outsideAttestation = typeof getOutsideAccountWashAttestationStatus === 'function'
      ? getOutsideAccountWashAttestationStatus({ propsStore: rc.propsStore })
      : null;
    return { tlhSignals, employer401k, outsideAttestation };
  }

  if (toolName === 'check_rebalance_and_taxable_solver') {
    const rebalance = typeof evaluateQuarterlyRebalance === 'function'
      ? evaluateQuarterlyRebalance(rc.holdings, rc.accounts, { policyParams: rc.policyParams, isPhase4Active: rc.isPhase4Active, ss: rc.ss })
      : null;
    let taxableSolver = null;
    if (args.annualTaxBudget !== undefined && typeof solveTaxBudgetedTaxableRebalance === 'function') {
      taxableSolver = solveTaxBudgetedTaxableRebalance({
        accounts: rc.accounts,
        holdings: rc.holdings,
        txns: rc.txns,
        policyParams: rc.policyParams,
        prices: rc.prices,
        annualTaxBudget: parseFloat(args.annualTaxBudget) || 0,
        ss: rc.ss
      });
    }
    return { rebalance, taxableSolver };
  }

  if (toolName === 'run_year_end_backdoor_and_est_tax') {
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
        withholdingYtdUsd: args.withholdingYtdUsd
      })
      : null;
    return { decChecklist, backdoorRoth, estTaxSafeHarbor };
  }

  if (toolName === 'simulate_roth_aca_daf_and_withdrawal') {
    const taxYrInfo = typeof resolveActiveTaxYear === 'function' ? resolveActiveTaxYear({ asOfDate, householdConfig: rc.householdConfig }) : { activeTaxYear: '2026' };
    const rothAca = typeof evaluateZeroPctLtcgAndRothBracket === 'function'
      ? evaluateZeroPctLtcgAndRothBracket({
        taxYear: taxYrInfo.activeTaxYear,
        filingStatus: rc.householdConfig.filingStatus,
        stateOfResidence: rc.householdConfig.stateOfResidence,
        projectedOrdinaryAgi: args.projectedOrdinaryAgi !== undefined ? parseFloat(args.projectedOrdinaryAgi) : (parseFloat(rc.householdConfig.projectedMagi) || 120000),
        proposedRothConversion: parseFloat(args.proposedRothConversion) || 0,
        enrolledInAcaMarketplace: Boolean(args.enrolledInAcaMarketplace),
        holdings: rc.holdings
      })
      : null;
    const dafLots = args.targetCharitableGiftUsd && typeof evaluateCharitableDafLotSelector === 'function'
      ? evaluateCharitableDafLotSelector({ targetGiftUsd: parseFloat(args.targetCharitableGiftUsd) || 10000, holdings: rc.holdings })
      : null;
    const rmdQcd = typeof evaluateRmdAndQcdPlanner === 'function'
      ? evaluateRmdAndQcdPlanner({ holdings: rc.holdings, accounts: rc.accounts, householdConfig: rc.householdConfig })
      : null;
    const withdrawal = args.targetWithdrawalUsd && typeof planTaxSmartWithdrawal === 'function'
      ? planTaxSmartWithdrawal({ targetWithdrawalUsd: parseFloat(args.targetWithdrawalUsd) || 80000, holdings: rc.holdings, accounts: rc.accounts })
      : null;
    return { rothAca, dafLots, rmdQcd, withdrawal };
  }

  if (toolName === 'simulate_glidepath_stress_ss_and_survivor') {
    const glidepath = typeof simulateMultiYearRothAndRmdGlidepath === 'function'
      ? simulateMultiYearRothAndRmdGlidepath({
        startAge: parseInt(args.startAge, 10) || undefined,
        retirementAge: parseInt(args.retirementAge, 10) || undefined,
        annualSpendingNeedUsd: args.annualSpendingNeedUsd !== undefined ? parseFloat(args.annualSpendingNeedUsd) : rc.householdConfig.annualSpendingNeedUsd,
        holdings: rc.holdings,
        accounts: rc.accounts,
        householdConfig: rc.householdConfig
      })
      : null;
    const stressTest = typeof runHistoricalCrisisAndSequenceStress === 'function'
      ? runHistoricalCrisisAndSequenceStress({
        holdings: rc.holdings,
        annualSpendingNeedUsd: args.annualSpendingNeedUsd !== undefined ? parseFloat(args.annualSpendingNeedUsd) : (rc.householdConfig.annualSpendingNeedUsd || 100000),
        policyParams: rc.policyParams
      })
      : null;
    const ssTorpedo = typeof evaluateSocialSecurityAndTorpedoOptimizer === 'function'
      ? evaluateSocialSecurityAndTorpedoOptimizer({ otherRetirementOrdIncomeUsd: args.otherRetirementOrdIncomeUsd })
      : null;
    let jointTaxable = 0; let jointBasis = 0; let combinedPreTax = 0;
    for (const h of rc.holdings) {
      if (!h) continue;
      const mv = parseFloat(h.marketValue) || 0;
      const cb = parseFloat(h.costBasis) || (mv * 0.65);
      const b = typeof normalizeTaxBucket === 'function' ? normalizeTaxBucket(h.taxBucket || '') : String(h.taxBucket || '');
      if (b === 'Taxable') { jointTaxable += mv; jointBasis += cb; } else if (b === 'Tax-Deferred') { combinedPreTax += mv; }
    }
    const survivorPlan = typeof evaluateSurvivorTransitionPlan === 'function'
      ? evaluateSurvivorTransitionPlan({ jointTaxableValueUsd: jointTaxable, jointTaxableBasisUsd: jointBasis, combinedPreTaxBalanceUsd: combinedPreTax })
      : null;
    const concentratedUnwind = args.horizonYears && typeof evaluateConcentratedPositionUnwindPlan === 'function'
      ? evaluateConcentratedPositionUnwindPlan({ horizonYears: parseInt(args.horizonYears, 10) || 5, policyParams: rc.policyParams })
      : null;
    return { glidepath, stressTest, ssTorpedo, survivorPlan, concentratedUnwind };
  }

  if (toolName === 'check_contribution_eligibility_and_robo_exit') {
    const eligibility = typeof evaluateAccountContributionEligibility === 'function'
      ? evaluateAccountContributionEligibility({
        accounts: rc.accounts,
        holdings: rc.holdings,
        householdCfg: rc.householdConfig,
        policyParams: rc.policyParams,
        hsaCoverageType: args.hsaCoverageType,
        projectedMagi: args.projectedMagi,
        earnedIncomeUsd: args.earnedIncomeUsd,
        ss: rc.ss
      })
      : null;
    const roboExit = typeof evaluateRoboExitConsolidationPlan === 'function'
      ? evaluateRoboExitConsolidationPlan({
        lots: rc.holdings,
        txns: rc.txns,
        consolidationHorizonYears: parseInt(args.consolidationHorizonYears, 10) || 3,
        policyParams: rc.policyParams,
        asOfDate
      })
      : null;
    return { eligibility, roboExit };
  }

  if (toolName === 'inspect_lots_transactions_dividends_and_fills') {
    const acctFilter = String(args.accountId || '').trim().toUpperCase();
    const tkrFilter = String(args.ticker || '').trim().toUpperCase();
    const matchRow = (r) => {
      if (!r) return false;
      if (acctFilter && String(r.accountId || '').toUpperCase() !== acctFilter) return false;
      if (tkrFilter && String(r.ticker || '').toUpperCase() !== tkrFilter) return false;
      return true;
    };
    const lots = rc.holdings.filter(matchRow).slice(0, 150);
    const transactions = args.includeTransactions === false ? [] : rc.txns.filter(matchRow).slice(0, 60);
    const dividendRadar = typeof evaluateForwardDistributionAndBatchingRadar === 'function'
      ? evaluateForwardDistributionAndBatchingRadar({ asOfDate, horizonDays: 35, accounts: rc.accounts, holdings: rc.holdings, txns: rc.txns, policyParams: rc.policyParams })
      : null;
    const fillAttribution = typeof evaluateTicketToFillAttribution === 'function'
      ? evaluateTicketToFillAttribution({ accounts: rc.accounts, txns: rc.txns, policyParams: rc.policyParams, asOfDate })
      : null;
    const unreconciledSales = typeof computePendingSalesRealizedGlPreview === 'function'
      ? computePendingSalesRealizedGlPreview({ ss: rc.ss, holdings: rc.holdings, txns: rc.txns, accounts: rc.accounts, maxDays: 30 })
      : { items: [], validSaleKeys: [], requiresUserGlInput: false };
    return { lotCount: lots.length, lots, transactionCount: transactions.length, transactions, unreconciledSales, dividendRadar, fillAttribution };
  }

  if (toolName === 'preview_custodian_lot_csv_or_1099b') {
    if (!args.csvText) return { error: 'csvText is required' };
    return previewAndApplyPastedCustodianLotCsv({
      csvText: String(args.csvText),
      accountIdOverride: args.accountIdOverride || '',
      tickerOverride: args.tickerOverride || '',
      accounts: rc.accounts,
      holdings: rc.holdings,
      dryRun: true
    });
  }

  if (toolName === 'lookup_policy_and_glossary') {
    const glossary = typeof getPlainEnglishGlossary === 'function'
      ? getPlainEnglishGlossary(String(args.glossaryQuery || ''))
      : { items: [] };
    return {
      policyParams: rc.policyParams,
      householdConfig: typeof maskUnredactedOperationalDeep === 'function' ? maskUnredactedOperationalDeep(rc.householdConfig) : rc.householdConfig,
      strategyMatrix: CONFIG.STRATEGY_MATRIX,
      glossaryMatches: (glossary.items || []).slice(0, 12)
    };
  }

  // ---- Staged Human-Confirmed Action Tools (NEVER write directly to sheets) ----

  if (toolName === 'stage_park_cash_for_wave') {
    const accountId = String(args.accountId || '').trim();
    if (!accountId) return { staged: false, error: 'accountId is required' };
    const cashTotal = rc.holdings
      .filter(h => h && String(h.accountId || '').toUpperCase() === accountId.toUpperCase() && ['CASH_CONTRIB', 'CASH_SETTLE'].includes(String(h.ticker || '').toUpperCase()))
      .reduce((s, h) => s + (parseFloat(h.marketValue) || parseFloat(h.shares) || 0), 0);
    return {
      staged: true,
      requiresUserConfirmation: true,
      proposedAction: {
        actionId: 'ACT_PARK_' + accountId.replace(/[^A-Za-z0-9_-]/g, ''),
        actionType: 'PARK_CASH_FOR_WAVE',
        buttonLabel: `Confirm: Park $${Math.round(cashTotal).toLocaleString()} in ${accountId} for Next Wave`,
        summary: `Moves $${cashTotal.toFixed(2)} of CASH_CONTRIB / CASH_SETTLE in ${accountId} into CASH_P4 Staged Wave reserve.${args.reason ? ' ' + String(args.reason) : ''}`,
        payload: { accountId }
      }
    };
  }

  if (toolName === 'stage_mark_order_placed_48h') {
    const accountId = String(args.accountId || '').trim();
    const ticker = String(args.ticker || '').trim().toUpperCase();
    const estDollars = parseFloat(args.estDollars) || 0;
    if (!accountId || !ticker) return { staged: false, error: 'accountId and ticker are required' };
    return {
      staged: true,
      requiresUserConfirmation: true,
      proposedAction: {
        actionId: 'ACT_PLACED_' + accountId.replace(/[^A-Za-z0-9_-]/g, '') + '_' + ticker,
        actionType: 'MARK_ORDER_PLACED_48H',
        buttonLabel: `Confirm: Mark ${accountId} ${ticker} ($${Math.round(estDollars).toLocaleString()}) Placed (48h)`,
        summary: `Suppresses repeat buy alerts on ${accountId} for 48 hours until T+1 SimpleFIN settlement clears.`,
        payload: { accountId, ticker, estDollars }
      }
    };
  }

  if (toolName === 'stage_resolve_taxable_sales') {
    // Strictly ignore any model-supplied outcome, realizedGL, or resolveAll.
    const preview = typeof computePendingSalesRealizedGlPreview === 'function'
      ? computePendingSalesRealizedGlPreview({ ss: rc.ss, holdings: rc.holdings, txns: rc.txns, accounts: rc.accounts, maxDays: 30 })
      : { items: [], validSaleKeys: [], requiresUserGlInput: false };
    rc._turnUnreconciledPreview = preview;
    const validKeys = preview.validSaleKeys || [];
    const byKey = {};
    for (const item of (preview.items || [])) byKey[item.saleKey] = item;

    const requestedList = [];
    if (Array.isArray(args.saleKeys)) {
      for (const k of args.saleKeys) {
        const s = String(k || '').trim();
        if (s && !requestedList.includes(s)) requestedList.push(s);
      }
    }
    if (args.saleKey) {
      const s = String(args.saleKey || '').trim();
      if (s && !requestedList.includes(s)) requestedList.push(s);
    }

    if (!requestedList.length) {
      return {
        staged: false,
        error: `saleKeys (or saleKey) is required; resolveAll is disabled. Valid saleKey(s) from getUnreconciledSales: ${validKeys.length ? validKeys.join(', ') : '(none pending)'}`,
        validSaleKeys: validKeys
      };
    }

    const unknownKeys = requestedList.filter(k => !byKey[k]);
    if (unknownKeys.length > 0) {
      return {
        staged: false,
        error: `Invalid saleKey(s): ${unknownKeys.join(', ')}. Allowed saleKey(s) returned by getUnreconciledSales in this turn: ${validKeys.length ? validKeys.join(', ') : '(none pending)'}`,
        validSaleKeys: validKeys
      };
    }

    const sales = requestedList.map(k => {
      const item = byKey[k];
      return {
        saleKey: item.saleKey,
        txnId: item.txnId,
        tradeDate: item.tradeDate,
        accountId: item.accountId,
        ticker: item.ticker,
        shares: item.shares,
        grossProceeds: item.grossProceeds,
        basisStatus: item.basisStatus,
        basisNote: item.basisNote,
        computedRealizedGL: item.computedRealizedGL,
        resultingTxnType: item.resultingTxnType,
        resultingLock: item.resultingLock
      };
    });
    const requiresUserGlInput = sales.some(s => s.basisStatus === 'MISSING_BASIS');
    const summaryLine = sales.map(s =>
      `${s.tradeDate} ${s.accountId} ${s.ticker} (${s.shares} sh): ` +
      (s.computedRealizedGL !== null
        ? `${s.computedRealizedGL >= 0 ? '+$' : '-$'}${Math.abs(s.computedRealizedGL).toFixed(2)} -> ${s.resultingTxnType}`
        : 'Basis missing — user custodian G/L input required')
    ).join('; ');
    const act = {
      actionId: 'ACT_SALE_' + requestedList.join('_').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48),
      actionType: 'RESOLVE_TAXABLE_SALES',
      buttonLabel: `Confirm & Reconcile ${sales.length} Sale(s)`,
      summary: summaryLine,
      payload: { sales, requiresUserGlInput }
    };
    act.confirmCardHtml = renderCopilotConfirmCardHtml(act);
    return { staged: true, requiresUserConfirmation: true, proposedAction: act };
  }

  if (toolName === 'stage_apply_custodian_lot_csv') {
    const csvText = String(args.csvText || '');
    if (!csvText.trim()) return { staged: false, error: 'csvText is required' };
    const dry = previewAndApplyPastedCustodianLotCsv({
      csvText,
      accountIdOverride: args.accountIdOverride || '',
      tickerOverride: args.tickerOverride || '',
      accounts: rc.accounts,
      holdings: rc.holdings,
      dryRun: true
    });
    if (!dry || !dry.ok) {
      return { staged: false, dryRunPreview: dry, error: (dry && dry.error) || 'Could not parse Lot CSV.' };
    }
    return {
      staged: true,
      requiresUserConfirmation: true,
      dryRunPreview: dry,
      proposedAction: {
        actionId: 'ACT_CSV_' + String(Date.now()),
        actionType: 'APPLY_CUSTODIAN_LOT_CSV',
        buttonLabel: `Confirm: Apply ${dry.groups ? dry.groups.length : 1} Lot Group(s) from CSV`,
        summary: dry.summary,
        payload: {
          csvText,
          accountIdOverride: args.accountIdOverride || '',
          tickerOverride: args.tickerOverride || ''
        }
      }
    };
  }

  if (toolName === 'stage_update_household_or_policy') {
    let polUpdates = {};
    let hhUpdates = {};
    try {
      if (args.policyUpdatesJson) polUpdates = JSON.parse(String(args.policyUpdatesJson)) || {};
    } catch (e) {
      return { staged: false, error: 'Invalid policyUpdatesJson JSON.' };
    }
    try {
      if (args.householdUpdatesJson) hhUpdates = JSON.parse(String(args.householdUpdatesJson)) || {};
    } catch (e) {
      return { staged: false, error: 'Invalid householdUpdatesJson JSON.' };
    }
    const validation = validatePolicyAndHouseholdUpdates(polUpdates, hhUpdates);
    if (!validation.ok) {
      return { staged: false, error: validation.errors.join(' '), validationErrors: validation.errors };
    }
    const cleanPol = validation.policyUpdates;
    const cleanHh = validation.householdUpdates;
    const diffRows = [];
    for (const [k, v] of Object.entries(cleanPol)) {
      const oldVal = (rc.policyParams && rc.policyParams[k] !== undefined) ? rc.policyParams[k] : '';
      diffRows.push({ scope: 'Policy', key: k, oldValue: oldVal, newValue: v });
    }
    for (const [k, v] of Object.entries(cleanHh)) {
      const oldVal = (rc.householdConfig && rc.householdConfig[k] !== undefined) ? rc.householdConfig[k] : '';
      diffRows.push({ scope: 'Household', key: k, oldValue: oldVal, newValue: v });
    }
    const changeDesc = diffRows.map(d => `${d.scope === 'Household' ? 'profile.' + d.key : d.key}: ${d.oldValue === '' ? '(unset)' : d.oldValue} -> ${d.newValue}`).join(', ');
    const modelNote = args.summary ? String(args.summary).trim() : '';
    const act = {
      actionId: 'ACT_CFG_' + String(Date.now()),
      actionType: 'UPDATE_HOUSEHOLD_OR_POLICY',
      buttonLabel: `Confirm Update: ${diffRows.map(d => d.key).join(', ').slice(0, 44)}`,
      summary: changeDesc,
      modelNote,
      payload: { policyUpdates: cleanPol, householdUpdates: cleanHh, diffRows }
    };
    act.confirmCardHtml = renderCopilotConfirmCardHtml(act);
    return {
      staged: true,
      requiresUserConfirmation: true,
      proposedAction: act
    };
  }

  return { error: `Unknown tool: ${toolName}` };
}

function _appendCopilotGovernanceAuditRow(ss, govSheet, actionType, summary) {
  const gSh = govSheet || (ss ? ss.getSheetByName(CONFIG.TABS.GOVERNANCE_DECISION_LOG) : null);
  if (!gSh) return;
  try {
    const nextRow = Math.max(4, (gSh.getLastRow ? gSh.getLastRow() : 3) + 1);
    const id = 'COPILOT_' + new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
    gSh.getRange(nextRow, 1, 1, 7).setValues([[
      id,
      new Date().toISOString().slice(0, 10),
      'COPILOT_CONFIRMED_ACTION',
      `[${actionType}] ${String(summary || '')}`,
      0,
      0,
      'User-Confirmed AI Copilot Action'
    ]]);
  } catch (e) { }
}

/**
 * Executes a human-confirmed Copilot action ONLY after explicit user click on [Confirm & Apply].
 */
function executeConfirmedCopilotAction(actionSpec, ctx) {
  const spec = actionSpec && typeof actionSpec === 'object' ? actionSpec : {};
  const payload = spec.payload && typeof spec.payload === 'object' ? spec.payload : {};
  const actionType = String(spec.actionType || '').trim().toUpperCase();
  const c = ctx || {};
  const ss = c.ss || (!__POS_UNIT_TEST_ISOLATION__ && typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.getActiveSpreadsheet ? SpreadsheetApp.getActiveSpreadsheet() : null);
  let result = null;

  if (actionType === 'PARK_CASH_FOR_WAVE') {
    result = parkAccountCashIntoPhase4Wave({
      ss,
      holdingsSheet: c.holdingsSheet,
      txnsSheet: c.txnsSheet,
      govSheet: c.govSheet,
      accounts: c.accounts,
      accountId: String(payload.accountId || '').trim(),
      useScriptProps: c.useScriptProps !== undefined ? c.useScriptProps : !c.propsStore
    });
  } else if (actionType === 'MARK_ORDER_PLACED_48H') {
    const rec = recordPendingOrderPlacement({
      accountId: String(payload.accountId || ''),
      ticker: String(payload.ticker || ''),
      estDollars: parseFloat(payload.estDollars) || 0,
      propsStore: c.propsStore
    });
    result = { ok: true, summary: `Marked PLACED for 48h: ${rec.accountId} ${rec.ticker} ($${Number(rec.estDollars || 0).toFixed(2)}).`, record: rec };
  } else if (actionType === 'RESOLVE_TAXABLE_SALES') {
    result = typeof executeResolvedTaxableSalesItems === 'function'
      ? executeResolvedTaxableSalesItems({
        ss,
        txnsSheet: c.txnsSheet,
        holdingsSheet: c.holdingsSheet,
        govSheet: c.govSheet,
        accounts: c.accounts,
        holdings: c.holdings,
        sales: Array.isArray(payload.sales) ? payload.sales : (payload.saleKey ? [{ saleKey: payload.saleKey }] : []),
        userSuppliedGlBySaleKey: c.userSuppliedGlBySaleKey || payload.userSuppliedGlBySaleKey || {},
        maxDays: 30,
        useScriptProps: c.useScriptProps !== undefined ? c.useScriptProps : !c.propsStore
      })
      : { ok: false, error: 'executeResolvedTaxableSalesItems unavailable.' };
  } else if (actionType === 'APPLY_CUSTODIAN_LOT_CSV') {
    result = previewAndApplyPastedCustodianLotCsv({
      ss,
      holdingsSheet: c.holdingsSheet,
      govSheet: c.govSheet,
      accounts: c.accounts,
      csvText: String(payload.csvText || ''),
      accountIdOverride: payload.accountIdOverride || '',
      tickerOverride: payload.tickerOverride || '',
      dryRun: false
    });
  } else if (actionType === 'UPDATE_HOUSEHOLD_OR_POLICY') {
    const validation = validatePolicyAndHouseholdUpdates(payload.policyUpdates || {}, payload.householdUpdates || {});
    if (!validation.ok) {
      return { ok: false, actionType, error: validation.errors.join(' ') };
    }
    const polUpdates = validation.policyUpdates;
    const hhUpdates = validation.householdUpdates;
    const appliedKeys = [];

    if (ss && Object.keys(polUpdates).length > 0) {
      const pSh = c.policySheet || ss.getSheetByName(CONFIG.TABS.POLICY_CONFIG);
      if (pSh && pSh.getLastRow && pSh.getLastRow() >= 1) {
        const rows = pSh.getRange(1, 1, pSh.getLastRow(), 2).getValues();
        for (const [k, v] of Object.entries(polUpdates)) {
          const rIdx = rows.findIndex(r => r && String(r[0] || '').trim() === k);
          if (rIdx >= 0) {
            pSh.getRange(rIdx + 1, 2).setValue(v);
            appliedKeys.push(k);
          }
        }
      }
    } else if (c.policySheet && Object.keys(polUpdates).length > 0) {
      const rows = c.policySheet.getRange(1, 1, c.policySheet.getLastRow(), 2).getValues();
      for (const [k, v] of Object.entries(polUpdates)) {
        const rIdx = rows.findIndex(r => r && String(r[0] || '').trim() === k);
        if (rIdx >= 0) {
          c.policySheet.getRange(rIdx + 1, 2).setValue(v);
          appliedKeys.push(k);
        }
      }
    }

    if (Object.keys(hhUpdates).length > 0) {
      const saveRes = saveAiCopilotAndHouseholdSettings({ householdConfig: hhUpdates }, { ss, policySheet: c.policySheet, propsStore: c.propsStore, skipPolicySync: true });
      if (saveRes && saveRes.ok) appliedKeys.push(...Object.keys(hhUpdates).map(k => `profile.${k}`));
    }
    result = { ok: true, appliedKeys, summary: `[APPLIED] Updated ${appliedKeys.join(', ') || 'settings'}.` };
  } else {
    return { ok: false, actionType, error: `Unsupported actionType: ${actionType}` };
  }

  _appendCopilotGovernanceAuditRow(ss, c.govSheet, actionType, (result && result.summary) || spec.summary || actionType);
  return Object.assign({ ok: Boolean(result && result.ok !== false), actionType }, result || {});
}

// =========================================================================
// 4-PROVIDER HTTP REQUEST / RESPONSE ADAPTER
// =========================================================================

function buildProviderHttpRequest(params) {
  const p = params || {};
  const provider = _normalizeProviderId(p.provider);
  const meta = AI_PROVIDER_CATALOG[provider] || AI_PROVIDER_CATALOG.ANTHROPIC;
  const model = String(p.model || meta.defaultModel).trim();
  const apiKey = String(p.apiKey || '').trim();
  const systemPrompt = String(p.systemPrompt || '').trim();
  const messages = Array.isArray(p.messages) ? p.messages : [];
  const tools = Array.isArray(p.tools) ? p.tools : [];

  if (provider === 'ANTHROPIC') {
    return {
      url: String(p.customBaseUrl || meta.defaultEndpoint).trim(),
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: {
        model,
        max_tokens: 2048,
        temperature: 0.1,
        system: systemPrompt,
        tools: tools.map(t => ({
          name: t.name,
          description: t.description,
          input_schema: t.parameters || { type: 'object', properties: {} }
        })),
        messages
      }
    };
  }

  if (provider === 'GEMINI') {
    const base = String(p.customBaseUrl || meta.defaultEndpoint).replace(/\/+$/, '');
    return {
      url: `${base}/${encodeURIComponent(model)}:generateContent`,
      headers: {
        'x-goog-api-key': apiKey,
        'content-type': 'application/json'
      },
      body: {
        systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
        tools: tools.length > 0 ? [{
          functionDeclarations: tools.map(t => ({
            name: t.name,
            description: t.description,
            parameters: t.parameters || { type: 'object', properties: {} }
          }))
        }] : undefined,
        contents: messages,
        generationConfig: { temperature: 0.1, maxOutputTokens: 2048 }
      }
    };
  }

  // OPENAI or OPENROUTER_COMPAT
  const url = provider === 'OPENAI'
    ? String(p.customBaseUrl || meta.defaultEndpoint).trim()
    : _normalizeOpenAiCompatEndpoint(p.customBaseUrl, apiKey);
  const headers = {
    Authorization: 'Bearer ' + apiKey,
    'content-type': 'application/json'
  };
  if (url.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = 'https://github.com/rich-www/Portfolio-OS';
    headers['X-Title'] = 'Portfolio OS';
  }
  const body = {
    model,
    messages: systemPrompt ? [{ role: 'system', content: systemPrompt }, ...messages] : messages,
    tools: tools.length > 0 ? tools.map(t => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters || { type: 'object', properties: {} }
      }
    })) : undefined
  };
  if (!/^o[134](?:-|$)|^gpt-5/i.test(model)) {
    body.temperature = 0.1;
  }
  return { url, headers, body };
}

function formatAiHttpError(provider, statusCode, bodyText) {
  const code = parseInt(statusCode, 10) || 0;
  const provName = (AI_PROVIDER_CATALOG[_normalizeProviderId(provider)] || {}).label || provider;
  let apiMsg = '';
  try {
    const parsed = JSON.parse(String(bodyText || ''));
    apiMsg = (parsed.error && (parsed.error.message || parsed.error)) || parsed.message || '';
  } catch (e) { }
  const cleanDetail = typeof maskUnredactedOperationalText === 'function'
    ? maskUnredactedOperationalText(String(apiMsg || bodyText || '').slice(0, 180))
    : String(apiMsg || '').slice(0, 180);

  if (code === 401 || code === 403) {
    return `Authentication failed (${code}) for ${provName}. Open Settings -> AI Copilot, API keys & household profile to verify your API key.`;
  }
  if (code === 404) {
    return `Model or endpoint not found (${code}) for ${provName}${cleanDetail ? ': ' + cleanDetail : ''}.`;
  }
  if (code === 429) {
    return `Rate limit or quota reached (${code}) for ${provName}. Wait 30 seconds or check your API billing credits.`;
  }
  return `${provName} request failed (HTTP ${code})${cleanDetail ? ': ' + cleanDetail : ''}`;
}

function parseProviderHttpResponse(provider, statusCode, bodyText) {
  const prov = _normalizeProviderId(provider);
  const code = parseInt(statusCode, 10) || 0;
  if (code < 200 || code >= 300) {
    return { ok: false, statusCode: code, error: formatAiHttpError(prov, code, bodyText), text: '', toolCalls: [] };
  }
  let json;
  try {
    json = typeof bodyText === 'string' ? JSON.parse(bodyText) : bodyText;
  } catch (e) {
    return { ok: false, statusCode: code, error: `Invalid JSON response from ${prov}.`, text: '', toolCalls: [] };
  }

  if (prov === 'ANTHROPIC') {
    const content = Array.isArray(json.content) ? json.content : [];
    const text = content.filter(b => b && b.type === 'text').map(b => b.text || '').join('\n').trim();
    const toolCalls = content.filter(b => b && b.type === 'tool_use').map(b => ({
      id: b.id || ('ant_' + Math.random().toString(36).slice(2, 8)),
      name: b.name,
      args: b.input || {}
    }));
    return { ok: true, statusCode: code, text, toolCalls, assistantMessage: { role: 'assistant', content } };
  }

  if (prov === 'GEMINI') {
    const cand = Array.isArray(json.candidates) && json.candidates[0] ? json.candidates[0] : {};
    const parts = (cand.content && Array.isArray(cand.content.parts)) ? cand.content.parts : [];
    const text = parts.filter(pt => pt && typeof pt.text === 'string').map(pt => pt.text).join('\n').trim();
    const toolCalls = [];
    parts.forEach((pt, idx) => {
      if (pt && pt.functionCall && pt.functionCall.name) {
        toolCalls.push({
          id: 'gem_' + idx + '_' + pt.functionCall.name,
          name: pt.functionCall.name,
          args: pt.functionCall.args || {},
          thoughtSignature: pt.thoughtSignature
        });
      }
    });
    return { ok: true, statusCode: code, text, toolCalls, assistantMessage: { role: 'model', parts } };
  }

  // OPENAI & OPENROUTER_COMPAT
  const choice = Array.isArray(json.choices) && json.choices[0] ? json.choices[0] : {};
  const msg = choice.message || {};
  const text = String(msg.content || '').trim();
  const rawCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
  const toolCalls = rawCalls.map(tc => {
    let parsedArgs = {};
    try { parsedArgs = JSON.parse((tc.function && tc.function.arguments) || '{}'); } catch (e) { parsedArgs = {}; }
    return {
      id: tc.id || ('oai_' + Math.random().toString(36).slice(2, 8)),
      name: tc.function ? tc.function.name : '',
      args: parsedArgs
    };
  }).filter(tc => tc.name);
  return { ok: true, statusCode: code, text, toolCalls, assistantMessage: msg };
}

function buildCopilotSystemPrompt(pack, settings) {
  const ctx = (pack && pack.contextPayload) || {};
  const isFull = settings.privacyMode === 'FULL_HOUSEHOLD';
  const cond = ctx.conductor || {};
  const acctGuidance = isFull
    ? 'Cite real account names and masked last-4 suffixes (e.g. Fidelity Taxable ...1234) plus exact tax-lot dates, share counts, and basis from the context or tools.'
    : 'Respect the active anonymized ID privacy mode when referencing accounts or dollar figures.';
  return [
    `You are Portfolio OS v${CONFIG.VERSION}'s Fiduciary AI Copilot (Policy ${ctx.policyVersion || CONFIG.POLICY_VERSION}).`,
    `Today's authoritative status from ⚡ Today is: [${cond.state || 'UNKNOWN'}] ${cond.headline || ''}`,
    'Operating Rules:',
    '1. ALWAYS call deterministic Portfolio OS tools (`preview_buy_order_ticket`, `preview_staged_wave_tickets`, `route_new_savings_or_lump_sum`, `scan_wash_sales_tlh_and_401k`, `check_rebalance_and_taxable_solver`, `run_year_end_backdoor_and_est_tax`, `simulate_roth_aca_daf_and_withdrawal`, `simulate_glidepath_stress_ss_and_survivor`, `check_contribution_eligibility_and_robo_exit`, `inspect_lots_transactions_dividends_and_fills`) or read `precomputedDigest` instead of doing mental arithmetic.',
    `2. ${acctGuidance}`,
    '3. Distinguish **Wave plan (`CASH_P4`)** from **Other cash & dividends (`CASH_CONTRIB` / `CASH_SETTLE`)** clearly.',
    '4. Reinforce Specific Identification (`SpecID`), `DRIP = OFF`, and `10:00–11:30 AM ET` marketable limit orders (`DOLLAR_MARKET_SPREAD_GATED` on Fidelity waves).',
    '5. When a user asks to park cash for a wave, mark an order placed, resolve an unreconciled sale, apply a pasted lot CSV, or update tax/profile settings, ALWAYS call the corresponding `stage_*` tool so the sheet displays a 1-click [Confirm & Apply] button — never claim a change happened until the user clicks that button.',
    '6. Keep answers clear, calm, structured, and free of unexplained jargon.',
    '',
    'LIVE DETERMINISTIC HOUSEHOLD SNAPSHOT (JSON):',
    JSON.stringify(ctx)
  ].join('\n');
}

function _defaultUrlFetchAdapter(req) {
  if (typeof UrlFetchApp === 'undefined' || !UrlFetchApp.fetch) {
    throw new Error('UrlFetchApp is unavailable in headless mode without an injected httpFetcher.');
  }
  const resp = UrlFetchApp.fetch(req.url, {
    method: 'post',
    headers: req.headers,
    payload: JSON.stringify(req.body),
    muteHttpExceptions: true
  });
  return {
    statusCode: resp.getResponseCode(),
    bodyText: resp.getContentText()
  };
}

function getAiCopilotChatHistory(options) {
  const o = options || {};
  const key = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.AI_CHAT_HISTORY_JSON) || 'AI_CHAT_HISTORY_JSON';
  const raw = _readAiPropsStore(o).get(key);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(-10) : [];
  } catch (e) {
    return [];
  }
}

function clearAiCopilotChatHistory(options) {
  const o = options || {};
  const key = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.AI_CHAT_HISTORY_JSON) || 'AI_CHAT_HISTORY_JSON';
  _writeAiPropsStore({}, [key], o);
  return { ok: true, cleared: true };
}

function getContextAwareQuickPrompts(params) {
  const p = params || {};
  const cond = p.conductor || {};
  const queue = p.queue || { queueItems: [], totalDeployableUsd: 0 };
  const pendingSalesCount = parseInt(p.pendingSalesCount, 10) || 0;
  const prompts = [
    { label: "Explain today's step", question: "Explain what Portfolio OS is asking me to do today, why it appeared, and whether I actually need to place a trade or wait." }
  ];
  const hasDueCash = Array.isArray(queue.queueItems) && queue.queueItems.some(q => q && q.sourceType !== 'STAGED_WAVE' && (parseFloat(q.deployableCash) || 0) > 0);
  if (hasDueCash) {
    prompts.push({
      label: p.isPhase4Active ? 'Is this Wave 2 cash?' : 'Verify exact buy orders',
      question: p.isPhase4Active
        ? 'Check my cash queue: is this new deposit/dividend separate from my next Staged Wave, or should I park it for the wave?'
        : 'Walk me through the exact buy order ticket for my available cash and verify there are zero wash-sale conflicts.'
    });
  }
  if (pendingSalesCount > 0) {
    prompts.push({ label: 'Explain my unreconciled sales', question: 'Explain my unreconciled sales' });
  }
  prompts.push(
    { label: 'Route $3,500 savings', question: 'Where should $3,500 of new monthly savings go first across Emergency Reserve, HSA, Retirement, and Taxable?' },
    { label: 'Scan TLH & 35d dividends', question: 'Scan my portfolio for tax-loss harvesting opportunities, 61-day wash-sale windows, and upcoming 35-day dividends.' },
    { label: 'Year-end tax & Roth check', question: 'Check my December tax checklist, Backdoor Roth pro-rata status, HSA/IRA eligibility, and Q4 estimated tax safe harbor.' }
  );
  return prompts.slice(0, 5);
}

/**
 * Multi-turn tool-calling In-Sheet AI Copilot runner (works identically across Anthropic, Gemini, OpenAI & OpenRouter/xAI).
 */
function runPortfolioOsAiCopilotTurn(params) {
  const p = params || {};
  const userMessageRaw = String(p.userMessage || '').trim();
  const cleanUserMessage = typeof maskUnredactedOperationalText === 'function'
    ? maskUnredactedOperationalText(userMessageRaw)
    : userMessageRaw;
  if (!cleanUserMessage) {
    return { ok: false, error: 'Please enter a question for the AI Copilot.' };
  }

  const rc = _buildCopilotRuntimeContext(p);
  const settings = resolveAiCopilotSettings({
    propsStore: p.propsStore,
    provider: p.provider,
    model: p.model,
    customBaseUrl: p.customBaseUrl,
    apiKey: p.apiKey,
    privacyMode: p.privacyMode
  });
  const apiKey = _getRawApiKeyForProvider(settings.provider, { propsStore: p.propsStore, apiKey: p.apiKey });

  const pack = buildAiCopilotPromptPack({
    mode: 'AUTO_COACH',
    privacyMode: settings.privacyMode,
    userQuestion: cleanUserMessage,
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

  if (!apiKey) {
    return {
      ok: false,
      needsApiKey: true,
      provider: settings.provider,
      model: settings.model,
      privacyMode: settings.privacyMode,
      error: `No API key saved for ${settings.providerLabel}. Click ⚙️ Settings to connect Claude, Gemini, OpenAI, or Grok — OR copy the full prompt below into your paid Claude / ChatGPT / Gemini chat.`,
      fallbackPromptText: pack.promptText
    };
  }

  const fetcher = typeof p.httpFetcher === 'function' ? p.httpFetcher : _defaultUrlFetchAdapter;
  const tools = getPortfolioOsCopilotToolSpecs();
  const systemPrompt = buildCopilotSystemPrompt(pack, settings);
  const priorHistory = p.useHistory === false ? [] : getAiCopilotChatHistory({ propsStore: p.propsStore });

  // Build provider-native initial message array from rolling chat history + current user message
  let providerMessages = [];
  if (settings.provider === 'GEMINI') {
    for (const h of priorHistory.slice(-6)) {
      if (h && h.user) providerMessages.push({ role: 'user', parts: [{ text: h.user }] });
      if (h && h.assistant) providerMessages.push({ role: 'model', parts: [{ text: h.assistant }] });
    }
    providerMessages.push({ role: 'user', parts: [{ text: cleanUserMessage }] });
  } else {
    for (const h of priorHistory.slice(-6)) {
      if (h && h.user) providerMessages.push({ role: 'user', content: h.user });
      if (h && h.assistant) providerMessages.push({ role: 'assistant', content: h.assistant });
    }
    providerMessages.push({ role: 'user', content: cleanUserMessage });
  }

  const maxRounds = Math.min(6, parseInt(p.maxToolRounds, 10) || 4);
  const toolCallsExecuted = [];
  const proposedActions = [];
  let finalText = '';

  for (let round = 0; round < maxRounds; round++) {
    const req = buildProviderHttpRequest({
      provider: settings.provider,
      model: settings.model,
      customBaseUrl: settings.customBaseUrl,
      apiKey,
      systemPrompt,
      messages: providerMessages,
      tools
    });
    const httpResp = fetcher(req);
    const parsed = parseProviderHttpResponse(
      settings.provider,
      httpResp && httpResp.statusCode !== undefined ? httpResp.statusCode : (httpResp && httpResp.code) || 200,
      httpResp && httpResp.bodyText !== undefined ? httpResp.bodyText : (httpResp && httpResp.body) || ''
    );
    if (!parsed.ok) {
      return {
        ok: false,
        provider: settings.provider,
        model: settings.model,
        privacyMode: settings.privacyMode,
        error: parsed.error,
        toolCallsExecuted,
        proposedActions
      };
    }

    if (parsed.text) finalText = parsed.text;
    if (!parsed.toolCalls || parsed.toolCalls.length === 0) {
      break;
    }

    providerMessages.push(parsed.assistantMessage);
    const geminiResultParts = [];
    const anthropicResultBlocks = [];

    for (const tc of parsed.toolCalls) {
      let toolOut;
      try {
        toolOut = executePortfolioOsCopilotTool(tc.name, tc.args, rc);
      } catch (toolErr) {
        toolOut = { error: toolErr && toolErr.message ? toolErr.message : String(toolErr) };
      }
      if (typeof maskUnredactedOperationalDeep === 'function') {
        toolOut = maskUnredactedOperationalDeep(toolOut);
      }
      toolCallsExecuted.push({ round: round + 1, name: tc.name, args: tc.args || {} });
      if (toolOut && toolOut.staged && toolOut.proposedAction) {
        proposedActions.push(toolOut.proposedAction);
      }

      if (settings.provider === 'ANTHROPIC') {
        anthropicResultBlocks.push({
          type: 'tool_result',
          tool_use_id: tc.id,
          content: JSON.stringify(toolOut)
        });
      } else if (settings.provider === 'GEMINI') {
        geminiResultParts.push({
          functionResponse: {
            name: tc.name,
            response: { result: toolOut }
          }
        });
      } else {
        providerMessages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(toolOut)
        });
      }
    }

    if (settings.provider === 'ANTHROPIC') {
      providerMessages.push({ role: 'user', content: anthropicResultBlocks });
    } else if (settings.provider === 'GEMINI') {
      providerMessages.push({ role: 'user', parts: geminiResultParts });
    }
  }

  const cleanAnswer = typeof maskUnredactedOperationalText === 'function'
    ? maskUnredactedOperationalText(finalText || 'Completed deterministic checks above.')
    : (finalText || 'Completed deterministic checks above.');

  let nextHistory = enforceChatHistoryByteBudget(priorHistory, 8000);
  let historyPersistWarning = '';
  if (p.persistHistory !== false) {
    const candidateHistory = [
      ...priorHistory,
      {
        ts: new Date().toISOString(),
        provider: settings.provider,
        model: settings.model,
        user: cleanUserMessage,
        assistant: cleanAnswer,
        toolsUsed: toolCallsExecuted.map(t => t.name)
      }
    ].slice(-10);
    nextHistory = enforceChatHistoryByteBudget(candidateHistory, 8000);
    const histKey = (CONFIG.INGESTION && CONFIG.INGESTION.SCRIPT_PROPS && CONFIG.INGESTION.SCRIPT_PROPS.AI_CHAT_HISTORY_JSON) || 'AI_CHAT_HISTORY_JSON';
    try {
      _writeAiPropsStore({ [histKey]: JSON.stringify(nextHistory) }, [], { propsStore: p.propsStore });
    } catch (histErr) {
      historyPersistWarning = histErr && histErr.message ? histErr.message : String(histErr);
    }
  }

  const resOut = {
    ok: true,
    provider: settings.provider,
    providerLabel: settings.providerLabel,
    model: settings.model,
    privacyMode: settings.privacyMode,
    answerText: cleanAnswer,
    toolCallsExecuted,
    proposedActions,
    history: nextHistory
  };
  if (historyPersistWarning) resOut.historyPersistWarning = historyPersistWarning;
  return resOut;
}

/**
 * Unified backend saving AI provider/key settings AND LOCAL_HOUSEHOLD_JSON.householdConfig (UX-ITER-01 UI),
 * strictly preserving existing LOCAL_HOUSEHOLD_JSON.accounts, accountRoles & stagedDeploymentWaves.
 */
function saveAiCopilotAndHouseholdSettings(payload, options) {
  const pl = payload && typeof payload === 'object' ? payload : {};
  const o = options || {};
  const sp = _readAiPropsStore(o);
  const updates = {};
  const deletions = [];

  if (pl.provider) {
    updates.AI_PROVIDER = _normalizeProviderId(pl.provider);
  }
  if (pl.model !== undefined) {
    updates.AI_MODEL = String(pl.model || '').trim() || AI_PROVIDER_CATALOG[updates.AI_PROVIDER || 'ANTHROPIC'].defaultModel;
  }
  if (pl.customBaseUrl !== undefined) {
    updates.AI_CUSTOM_BASE_URL = String(pl.customBaseUrl || '').trim();
  }
  if (pl.privacyMode) {
    const pm = String(pl.privacyMode).trim().toUpperCase();
    if (['FULL_HOUSEHOLD', 'CLIFF_PRESERVING', 'HOMOMORPHIC_SCALED'].includes(pm)) {
      updates.AI_DEFAULT_PRIVACY_MODE = pm;
    }
  }

  const targetProv = _normalizeProviderId(pl.provider || sp.get('AI_PROVIDER') || 'ANTHROPIC');
  const targetMeta = AI_PROVIDER_CATALOG[targetProv] || AI_PROVIDER_CATALOG.ANTHROPIC;
  if (pl.clearKey === true) {
    deletions.push(targetMeta.keyProp);
  } else if (pl.apiKey && String(pl.apiKey).trim()) {
    updates[targetMeta.keyProp] = String(pl.apiKey).trim();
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

    // Optional sync of HSA_COVERAGE_TYPE to 01_Policy_Config when ss/policySheet provided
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
 * Tests the selected AI provider + key with a lightweight 1-turn ping without mutating chat history.
 */
function testAiProviderConnection(payload, options) {
  const pl = payload && typeof payload === 'object' ? payload : {};
  const o = options || {};
  const prov = _normalizeProviderId(pl.provider || resolveAiCopilotSettings(o).provider);
  const meta = AI_PROVIDER_CATALOG[prov] || AI_PROVIDER_CATALOG.ANTHROPIC;
  const model = String(pl.model || resolveAiCopilotSettings(Object.assign({}, o, { provider: prov })).model || meta.defaultModel).trim();
  const apiKey = String(pl.apiKey || _getRawApiKeyForProvider(prov, o) || '').trim();
  if (!apiKey) {
    return { ok: false, provider: prov, model, error: `Enter an API key for ${meta.label} first.` };
  }
  const req = buildProviderHttpRequest({
    provider: prov,
    model,
    customBaseUrl: pl.customBaseUrl,
    apiKey,
    systemPrompt: 'Respond with exactly OK.',
    messages: prov === 'GEMINI'
      ? [{ role: 'user', parts: [{ text: 'Ping: reply OK' }] }]
      : [{ role: 'user', content: 'Ping: reply OK' }],
    tools: []
  });
  const fetcher = typeof o.httpFetcher === 'function' ? o.httpFetcher : _defaultUrlFetchAdapter;
  const started = Date.now();
  const resp = fetcher(req);
  const elapsedMs = Date.now() - started;
  const parsed = parseProviderHttpResponse(prov, resp.statusCode || resp.code || 200, resp.bodyText || resp.body || '');
  if (!parsed.ok) {
    return { ok: false, provider: prov, model, elapsedMs, error: parsed.error };
  }
  return {
    ok: true,
    provider: prov,
    providerLabel: meta.label,
    model,
    elapsedMs,
    replyPreview: String(parsed.text || 'OK').slice(0, 80)
  };
}

/**
 * Exports a live Household MCP Snapshot JSON (FULL_HOUSEHOLD by default; strips all hard secrets)
 * for local `mcp/portfolio_os_mcp_server.js --snapshot` OR Web App `?format=mcp_json`.
 */
function exportLiveHouseholdMcpSnapshot(options) {
  const o = options || {};
  const rc = _buildCopilotRuntimeContext(o);
  const reqPriv = String(o.privacyMode || 'FULL_HOUSEHOLD').trim().toUpperCase();
  const privacyMode = reqPriv === 'CLIFF_PRESERVING' ? 'CLIFF_PRESERVING' : 'FULL_HOUSEHOLD';

  if (privacyMode === 'CLIFF_PRESERVING') {
    const pack = buildAiCopilotPromptPack({
      mode: 'NEXT_STEPS',
      privacyMode: 'CLIFF_PRESERVING',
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
    const ctx = pack.contextPayload || {};
    return {
      schema: 'PortfolioOS_MCP_Snapshot_v2',
      engineVersion: CONFIG.VERSION,
      policyVersion: ctx.policyVersion || CONFIG.POLICY_VERSION,
      exportedAt: new Date().toISOString(),
      privacyMode: 'CLIFF_PRESERVING',
      zeroPiiVerified: true,
      credentialsClean: true,
      householdConfig: ctx.householdProfile || {},
      policyParams: rc.policyParams,
      accounts: ctx.accounts || [],
      holdingsLots: ctx.lotsSummary || [],
      transactions: ctx.recentTransactions61d || [],
      prices: rc.prices
    };
  }

  const rawBody = {
    schema: 'PortfolioOS_MCP_Snapshot_v2',
    engineVersion: CONFIG.VERSION,
    policyVersion: CONFIG.POLICY_VERSION,
    exportedAt: new Date().toISOString(),
    privacyMode: 'FULL_HOUSEHOLD',
    zeroPiiVerified: false,
    credentialsClean: true,
    householdConfig: rc.householdConfig || {},
    policyParams: Object.assign({}, rc.policyParams, { NOTIFICATION_EMAIL: undefined }),
    accounts: rc.accounts.map(a => {
      const copy = Object.assign({}, a);
      delete copy.simpleFinAccountId;
      return copy;
    }),
    holdingsLots: rc.holdings,
    transactions: rc.txns,
    prices: rc.prices
  };
  const body = typeof maskUnredactedOperationalDeep === 'function' ? maskUnredactedOperationalDeep(rawBody) : rawBody;
  const jsonText = JSON.stringify(body, null, 2);
  if (typeof scanForHardSecrets === 'function') {
    const sec = scanForHardSecrets(jsonText);
    if (!sec.clean) {
      throw new Error(`MCP Snapshot Hard-Secret Gate blocked export (${sec.matchCount} match(es)).`);
    }
  }
  return body;
}
