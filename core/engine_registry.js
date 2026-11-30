/**
 * Portfolio Operating System (v3.15.0 | IPS v1.4.8) — Canonical Engine & Tool Registry (LLM-05)
 *
 * Dual-host pure ES6 module included directly in BOTH:
 *   1) Google Apps Script single-file bundle (`Portfolio_OS_AppsScript_Bundle.js` via `build_bundle.ps1`)
 *   2) Node headless core & stdio MCP server (`core/load_core.js`, `mcp/portfolio_os_mcp_server.js`)
 *
 * Zero Google host globals and zero `require()` calls.
 * Every parameter schema strictly obeys the Gemini functionDeclarations JSON Schema subset:
 *   - Tool names match /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/
 *   - Schema keys restricted to: type, properties, required, enum, description, items
 *   - No oneOf, anyOf, allOf, $ref, additionalProperties, format, or pattern
 */

const _ENGINE_REGISTRY_ENTRIES = Object.freeze([
  // =========================================================================
  // 14 SINGLE-PURPOSE READ / SIMULATION ENGINES (In-Sheet Copilot + MCP)
  // =========================================================================
  {
    name: 'get_today',
    kind: 'read',
    conceptIds: ['conductor_gates', 'cash_drag', 'phase0_specid'],
    aliases: ['get_today_status_and_queue', 'pos_get_next_steps', 'pos_get_guided_routine_and_glossary'],
    description: 'Get the authoritative ⚡ Today status banner (conductor), system health, cash-drag monitor, guided routine steps, and itemized cash/wave deploy queue.',
    parameters: {
      type: 'object',
      properties: {
        asOfDate: { type: 'string', description: 'Optional ISO evaluation date YYYY-MM-DD' }
      }
    }
  },
  {
    name: 'inspect_lots',
    kind: 'read',
    conceptIds: ['tax_lots', 'specid_before_t1', 'forward_dividends', 'fill_attribution'],
    aliases: [
      'inspect_lots_transactions_dividends_and_fills',
      'pos_get_full_household_context_and_lots',
      'pos_get_distribution_and_dust_radar',
      'pos_check_fill_attribution_and_robo_exit'
    ],
    description: 'Inspect tax lots (filtered by accountId, ticker, taxBucket, or unrealized loss), recent 61-day transactions, 35-day upcoming dividends, and ticket-to-fill attribution.',
    parameters: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: 'Filter lots/transactions by account ID' },
        ticker: { type: 'string', description: 'Filter by ETF ticker (e.g. VTI, VXUS)' },
        taxBucket: { type: 'string', description: 'Optional filter: Taxable, Tax-Deferred, or Tax-Free', enum: ['Taxable', 'Tax-Deferred', 'Tax-Free', 'Emergency_Reserve'] },
        onlyLosses: { type: 'boolean', description: 'When true, return only lots with unrealized losses' },
        includeTransactions61d: { type: 'boolean', description: 'When true, include filtered 61-day transactions' },
        horizonDays: { type: 'integer', description: 'Dividend radar horizon days (default 35)' },
        limit: { type: 'integer', description: 'Maximum lot rows to return (default 50, max 150)' }
      }
    }
  },
  {
    name: 'check_unreconciled_sales',
    kind: 'read',
    conceptIds: ['wash_sale', 'cost_basis_reconciliation'],
    aliases: ['preview_custodian_lot_csv_or_1099b'],
    description: 'List pending unreconciled Taxable sales (with valid SK_... saleKeys and engine-computed G/L from lots) OR dry-run validate a pasted custodian Lot CSV.',
    parameters: {
      type: 'object',
      properties: {
        maxDays: { type: 'integer', description: 'Lookback days for pending sales (default 30)' },
        csvText: { type: 'string', description: 'Optional pasted custodian Lot Details CSV to dry-run validate' },
        accountIdOverride: { type: 'string', description: 'Optional account ID override for CSV dry-run' },
        tickerOverride: { type: 'string', description: 'Optional ticker override for CSV dry-run' }
      }
    }
  },
  {
    name: 'preview_buy_tickets',
    kind: 'read',
    conceptIds: ['limit_collar', 'whole_share_floor', 'five_tier_waterfall'],
    aliases: ['preview_buy_order_ticket', 'route_new_savings_or_lump_sum', 'pos_simulate_cash_inflow'],
    description: 'Compute deterministic ETF ticker, share count, marketable limit price collar, or pre-transfer new-savings routing & lump-sum timing comparison.',
    parameters: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: 'Target account ID for buy ticket generation' },
        deployableCash: { type: 'number', description: 'Optional cash dollar amount to deploy' },
        amountUsd: { type: 'number', description: 'New savings or lump-sum deposit dollars to route' },
        waveCount: { type: 'integer', description: 'Optional wave count for lump-sum staging comparison (default 4)' },
        mode: { type: 'string', description: 'Optional simulation mode', enum: ['TICKET', 'SAVINGS_ROUTER', 'LUMP_SUM_COMPARE', 'BOTH'] }
      }
    }
  },
  {
    name: 'scan_wash_sales',
    kind: 'read',
    conceptIds: ['wash_sale', 'substantially_identical', 'irc_246c'],
    aliases: ['scan_wash_sales_tlh_and_401k', 'pos_check_wash_firewall'],
    description: 'Scan the 61-day household Spousal/IRA/401(k) Wash-Sale Firewall, tax-loss harvesting partner candidates, IRC Sec 246(c) ex-div holds, and 401(k) fund index conflicts.',
    parameters: {
      type: 'object',
      properties: {
        employerTicker: { type: 'string', description: 'Optional employer 401(k) fund ticker to check for index conflict' },
        biweekly401kContributionUsd: { type: 'number', description: 'Optional biweekly 401(k) contribution dollars (default 942)' },
        asOfDate: { type: 'string', description: 'Optional evaluation date YYYY-MM-DD' }
      }
    }
  },
  {
    name: 'check_rebalance',
    kind: 'read',
    conceptIds: ['asset_location', 'rebalance_bands', 'taxable_capacity'],
    aliases: ['check_rebalance_and_taxable_solver'],
    description: 'Evaluate portfolio equity/FI drift vs bands, Sec 8 bidirectional asset-location swaps, and optional tax-budgeted taxable rebalance trades.',
    parameters: {
      type: 'object',
      properties: {
        annualTaxBudget: { type: 'number', description: 'Optional annual capital-gains tax budget ($) for taxable rebalance solver' },
        capGainsBudgetDollars: { type: 'number', description: 'Alias for annualTaxBudget ($)' },
        asOfDate: { type: 'string', description: 'Optional evaluation date YYYY-MM-DD' }
      }
    }
  },
  {
    name: 'preview_staged_waves',
    kind: 'read',
    conceptIds: ['staged_deployment', 'wave_blackout'],
    aliases: ['preview_staged_wave_tickets'],
    description: 'Read live status of all Staged Waves (W1-W8) and preview exact order tickets for a selected wave without modifying Tab 09.',
    parameters: {
      type: 'object',
      properties: {
        waveNumber: { type: 'integer', description: 'Wave number 1..8 (defaults to next due wave)' },
        asOfDate: { type: 'string', description: 'Optional evaluation date YYYY-MM-DD' }
      }
    }
  },
  {
    name: 'scan_tax_harvest_and_q4',
    kind: 'read',
    conceptIds: ['backdoor_roth_prorata', 'q4_safe_harbor', 'solo_401k'],
    aliases: ['run_year_end_backdoor_and_est_tax', 'pos_check_backdoor_roth_and_est_tax'],
    description: 'Run year-end December tax checklist, Solo 401(k) ceiling, Backdoor Roth pro-rata (Sec 408(d)(2)) guard, and IRC Sec 6654 Q4 estimated-tax safe-harbor planner.',
    parameters: {
      type: 'object',
      properties: {
        priorYearAgiUsd: { type: 'number', description: 'Prior-year AGI ($)' },
        priorYearTotalTaxUsd: { type: 'number', description: 'Prior-year total tax ($)' },
        withholdingYtdUsd: { type: 'number', description: 'Federal withholding YTD ($)' },
        rothConversionsYtdUsd: { type: 'number', description: 'Roth conversions YTD ($)' },
        annualizeIncome: { type: 'boolean', description: 'Use annualized income installment method' }
      }
    }
  },
  {
    name: 'check_contribution_eligibility',
    kind: 'read',
    conceptIds: ['hsa_eligibility', 'ira_phaseout', 'rebalance_only', 'acats_migration'],
    aliases: ['check_contribution_eligibility_and_robo_exit', 'pos_check_contribution_eligibility', 'pos_list_portfolio_archetypes'],
    description: 'Check HSA (Sec 223), Traditional/Roth IRA (Sec 219(g)/408A) and Rebalance-Only limits, portfolio archetypes, or robo-advisor in-kind ACATS consolidation.',
    parameters: {
      type: 'object',
      properties: {
        hsaCoverageType: { type: 'string', description: 'Optional HSA plan status override', enum: ['QUALIFIED_SELF', 'QUALIFIED_FAMILY', 'NOT_ELIGIBLE', 'NOT_QUALIFIED', 'UNKNOWN'] },
        coveredByWorkplacePlan: { type: 'boolean', description: 'Whether covered by a workplace retirement plan' },
        projectedMagi: { type: 'number', description: 'Optional projected MAGI ($)' },
        earnedIncomeUsd: { type: 'number', description: 'Optional earned income ($)' },
        filingStatus: { type: 'string', description: 'Filing status', enum: ['mfj', 'single', 'mfs', 'hoh'] },
        archetypeId: { type: 'string', description: 'Optional archetype ID for starter preview' },
        consolidationHorizonYears: { type: 'integer', description: 'Optional robo-exit horizon years (default 3)' }
      }
    }
  },
  {
    name: 'plan_roth_and_aca_cliffs',
    kind: 'read',
    conceptIds: ['zero_ltcg_room', 'aca_cliff', 'irmaa_lookback', 'roth_glidepath'],
    aliases: ['simulate_roth_aca_daf_and_withdrawal', 'pos_simulate_tax_lifecycle', 'pos_simulate_multi_year_roth_glidepath'],
    description: 'Simulate single-year or multi-year (ages Current -> 85) Roth conversion headroom, 0% LTCG bracket fill, Pre-65 ACA 400% FPL cliff, and IRMAA tiers.',
    parameters: {
      type: 'object',
      properties: {
        projectedOrdinaryAgi: { type: 'number', description: 'Projected ordinary AGI ($)' },
        proposedRothConversion: { type: 'number', description: 'Proposed current-year Roth conversion ($)' },
        enrolledInAcaMarketplace: { type: 'boolean', description: 'Whether enrolled in ACA Marketplace' },
        startAge: { type: 'integer', description: 'Starting age for multi-year glidepath' },
        retirementAge: { type: 'integer', description: 'Planned retirement age' },
        annualSpendingNeedUsd: { type: 'number', description: 'Annual retirement spending need ($)' },
        enrolledInAcaPre65: { type: 'boolean', description: 'Whether using Pre-65 ACA coverage' },
        conversionCeilingPolicy: { type: 'string', description: 'Roth conversion ceiling policy (e.g. ACA_400_FPL)' }
      }
    }
  },
  {
    name: 'plan_retirement_drawdown',
    kind: 'read',
    conceptIds: ['withdrawal_order', 'rmd_qcd', 'pre_595_liquidity'],
    aliases: [],
    description: 'Compute deterministic account withdrawal sequencing, pre-59.5 bridge liquidity, and IRS RMD / QCD schedules.',
    parameters: {
      type: 'object',
      properties: {
        annualSpendingNeedUsd: { type: 'number', description: 'Annual retirement withdrawal need ($)' },
        taxableCashTarget: { type: 'number', description: 'Minimum taxable cash reserve ($)' }
      }
    }
  },
  {
    name: 'plan_charitable_and_unwind',
    kind: 'read',
    conceptIds: ['daf_bunching', 'concentrated_unwind'],
    aliases: ['pos_optimize_ss_taxable_rebal_and_unwind'],
    description: 'Select optimal high-gain long-term lots for Charitable DAF bunching and schedule multi-year concentrated-position unwinds.',
    parameters: {
      type: 'object',
      properties: {
        targetCharitableGiftUsd: { type: 'number', description: 'Target charitable DAF gift dollars' },
        horizonYears: { type: 'integer', description: 'Multi-year unwind horizon years (default 5)' },
        capGainsBudgetDollars: { type: 'number', description: 'Optional annual capital-gains tax budget ($)' }
      }
    }
  },
  {
    name: 'plan_social_security',
    kind: 'read',
    conceptIds: ['social_security_bridge', 'irc_86_torpedo'],
    aliases: [],
    description: 'Evaluate Social Security claiming age comparisons, spousal bridge strategy, and IRC Sec 86 provisional-income torpedo avoidance.',
    parameters: {
      type: 'object',
      properties: {
        otherRetirementOrdIncomeUsd: { type: 'number', description: 'Other ordinary retirement income ($)' }
      }
    }
  },
  {
    name: 'run_stress_and_estate_audit',
    kind: 'read',
    conceptIds: ['crisis_stress_test', 'guyton_klinger', 'estate_stepup_1014', 'glossary'],
    aliases: [
      'simulate_glidepath_stress_ss_and_survivor',
      'pos_run_stress_test',
      'pos_check_estate_hsa_and_survivor',
      'lookup_policy_and_glossary',
      'pos_export_deadlines_ics_and_fuzz_check'
    ],
    description: 'Run 5 historical crisis stress tests & Guyton-Klinger guardrails, Estate/Beneficiary & Survivor (Sec 1014) audit, Deadlines .ics preview, or policy/glossary lookup.',
    parameters: {
      type: 'object',
      properties: {
        annualSpendingNeedUsd: { type: 'number', description: 'Annual spending draw for stress/guardrail modeling' },
        glossaryQuery: { type: 'string', description: 'Optional investing term to look up in the plain-English glossary' },
        seedCount: { type: 'integer', description: 'Optional invariant fuzzer seed count' },
        asOfDate: { type: 'string', description: 'Optional evaluation date YYYY-MM-DD' }
      }
    }
  },

  // =========================================================================
  // 4 HUMAN-CONFIRMED STAGE TOOLS (In-Sheet [✓ Confirm & Apply] Cards ONLY)
  // =========================================================================
  {
    name: 'stage_park_cash_for_wave',
    kind: 'stage',
    conceptIds: ['staged_deployment', 'cash_reserve_p4'],
    aliases: [],
    description: 'Stage a human-confirmed action card to park non-wave settled cash (CASH_CONTRIB / CASH_SETTLE) into the upcoming Staged Wave reserve (CASH_P4).',
    parameters: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: 'Account ID holding the unsettled/new cash' },
        reason: { type: 'string', description: 'Short explanation shown on the confirmation card' }
      },
      required: ['accountId']
    }
  },
  {
    name: 'stage_mark_order_placed',
    kind: 'stage',
    conceptIds: ['settlement_t1', 'pending_order_guard'],
    aliases: ['stage_mark_order_placed_48h'],
    description: 'Stage a human-confirmed action card to mark a buy order as PLACED for 48 hours until T+1 SimpleFIN settlement.',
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
    kind: 'stage',
    conceptIds: ['wash_sale', 'cost_basis_reconciliation'],
    aliases: [],
    description: 'Stage a human-confirmed action card for specific unreconciled Taxable saleKey(s) returned by getUnreconciledSales in this turn. Realized G/L is computed deterministically by code (never supplied by AI).',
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
    name: 'stage_update_household_or_policy',
    kind: 'stage',
    conceptIds: ['policy_config', 'household_profile'],
    aliases: ['stage_apply_custodian_lot_csv'],
    description: 'Stage a human-confirmed action card (with validated code diff) to update allowlisted 01_Policy_Config parameters or Household Profile fields.',
    parameters: {
      type: 'object',
      properties: {
        policyUpdatesJson: { type: 'string', description: 'JSON object string of allowlisted 01_Policy_Config key/value pairs' },
        householdUpdatesJson: { type: 'string', description: 'JSON object string of allowlisted Household Profile fields' },
        summary: { type: 'string', description: 'Short plain-English note shown below the code diff as AI note' },
        csvText: { type: 'string', description: 'Legacy alias field when invoked via stage_apply_custodian_lot_csv' },
        accountIdOverride: { type: 'string', description: 'Optional account ID override for legacy CSV stage alias' },
        tickerOverride: { type: 'string', description: 'Optional ticker override for legacy CSV stage alias' }
      }
    }
  }
]);

const _GEMINI_ALLOWED_SCHEMA_KEYS = {
  type: true,
  properties: true,
  required: true,
  enum: true,
  description: true,
  items: true
};

const _GEMINI_FORBIDDEN_SCHEMA_KEYS = {
  oneOf: true,
  anyOf: true,
  allOf: true,
  $ref: true,
  additionalProperties: true,
  format: true,
  pattern: true,
  not: true
};

function _validateGeminiSchemaNode(node, pathLabel, errors) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    errors.push(`${pathLabel}: schema node must be a plain object`);
    return;
  }
  for (const k of Object.keys(node)) {
    if (_GEMINI_FORBIDDEN_SCHEMA_KEYS[k] || !_GEMINI_ALLOWED_SCHEMA_KEYS[k]) {
      errors.push(`${pathLabel}.${k}: forbidden/unsupported schema key for Gemini functionDeclarations`);
    }
  }
  if (!node.type || typeof node.type !== 'string') {
    errors.push(`${pathLabel}.type: required string`);
  }
  if (node.properties !== undefined) {
    if (!node.properties || typeof node.properties !== 'object' || Array.isArray(node.properties)) {
      errors.push(`${pathLabel}.properties: must be an object`);
    } else {
      for (const propName of Object.keys(node.properties)) {
        _validateGeminiSchemaNode(node.properties[propName], `${pathLabel}.properties.${propName}`, errors);
      }
    }
  }
  if (node.items !== undefined) {
    _validateGeminiSchemaNode(node.items, `${pathLabel}.items`, errors);
  }
  if (node.required !== undefined && !Array.isArray(node.required)) {
    errors.push(`${pathLabel}.required: must be an array`);
  }
  if (node.enum !== undefined && !Array.isArray(node.enum)) {
    errors.push(`${pathLabel}.enum: must be an array`);
  }
}

/**
 * Validates a registry tool name and parameter JSON Schema against the strict 4-provider Gemini-safe subset.
 */
function validateGeminiSafeToolSchema(toolName, schema) {
  const errors = [];
  if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/.test(String(toolName || ''))) {
    errors.push(`Tool name "${toolName}" must match ^[a-zA-Z_][a-zA-Z0-9_]{0,63}$`);
  }
  _validateGeminiSchemaNode(schema || { type: 'object', properties: {} }, toolName || 'root', errors);
  return { valid: errors.length === 0, toolName: String(toolName || ''), errors };
}

function getPortfolioOsEngineRegistry() {
  return _ENGINE_REGISTRY_ENTRIES;
}

function resolveCopilotToolAliasMap() {
  const map = {};
  for (const entry of _ENGINE_REGISTRY_ENTRIES) {
    map[entry.name] = entry.name;
    for (const alias of (entry.aliases || [])) {
      map[alias] = entry.name;
    }
  }
  return map;
}

function getPortfolioOsRegistryEntry(nameOrAlias) {
  const raw = String(nameOrAlias || '').trim();
  const aliasMap = resolveCopilotToolAliasMap();
  const canonicalName = aliasMap[raw] || raw;
  const entry = _ENGINE_REGISTRY_ENTRIES.find(e => e.name === canonicalName) || null;
  return {
    entry,
    requestedName: raw,
    canonicalName: entry ? entry.name : '',
    resolvedViaAlias: Boolean(entry && raw !== entry.name)
  };
}

function buildCopilotToolSpecsFromRegistry() {
  return _ENGINE_REGISTRY_ENTRIES.map(e => ({
    name: e.name,
    kind: e.kind,
    description: e.description,
    parameters: e.parameters,
    conceptIds: (e.conceptIds || []).slice()
  }));
}

function buildMcpToolSpecsFromRegistry() {
  return _ENGINE_REGISTRY_ENTRIES
    .filter(e => e.kind === 'read')
    .map(e => ({
      name: e.name,
      description: e.description,
      inputSchema: e.parameters,
      conceptIds: (e.conceptIds || []).slice()
    }));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    getPortfolioOsEngineRegistry,
    getPortfolioOsRegistryEntry,
    resolveCopilotToolAliasMap,
    buildCopilotToolSpecsFromRegistry,
    buildMcpToolSpecsFromRegistry,
    validateGeminiSafeToolSchema
  };
}
