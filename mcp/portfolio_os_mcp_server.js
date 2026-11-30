#!/usr/bin/env node
/**
 * Portfolio Operating System (v3.14.0 | IPS v1.4.8)
 * Local Zero-Dependency Read-Only MCP Server (Model Context Protocol over stdio JSON-RPC 2.0)
 *
 * Connects Claude Desktop, Gemini CLI, or Cursor directly to Portfolio OS's deterministic
 * V8 engine using a Live Web App URL (`--live-url`), an exported Household Snapshot JSON
 * (`--snapshot`), or the built-in Synthetic Demo Household.
 *
 * Usage:
 *   node mcp/portfolio_os_mcp_server.js [--snapshot path/to/snapshot.json] [--live-url https://...] [--privacy zero-pii]
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const readline = require('readline');
const { readSandboxGlobal } = require('./vm_sandbox_helper');
const { loadCore } = require('../core/load_core');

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
  const rawTxns = Array.isArray(snap.transactions) ? snap.transactions : (Array.isArray(snap.tx61d) ? snap.tx61d : []);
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
  const cleanState = {
    source: sourceLabel,
    householdConfig: snap.householdConfig || null,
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
    householdConfig: demo.householdConfig || null,
    accounts: demo.accounts,
    holdings: demo.lots,
    txns: demo.txns,
    policyParams: demo.policyParams || { PHASE4_ACTIVE: false },
    prices: demo.prices
  };
}

function createPortfolioOsMcpHandler(opts) {
  const o = opts || {};
  const rootDir = o.rootDir || path.resolve(__dirname, '..');
  const sandbox = o.sandbox || loadPortfolioOsEngineContext(rootDir);
  const state = o.state || loadSnapshotState(sandbox, o.snapshotPath, o.preloadedSnap);
  const reqPriv = String(o.privacyMode || 'FULL_HOUSEHOLD').trim().toUpperCase();
  const privacyMode = reqPriv === 'CLIFF_PRESERVING' ? 'CLIFF_PRESERVING' : 'FULL_HOUSEHOLD';

  const tools = [
    {
      name: 'pos_get_next_steps',
      description: 'Run Portfolio OS single Start-Here Conductor (evaluateOperatorNextSteps) to see blockers, urgent trades, review windows, or ALL_CLEAR_IDLE status.',
      inputSchema: {
        type: 'object',
        properties: { asOfDate: { type: 'string', description: 'Optional ISO date YYYY-MM-DD' } }
      }
    },
    {
      name: 'pos_simulate_cash_inflow',
      description: 'Simulate monthly savings routing (5-Tier + § 199A + HSA) and whole-share / Fidelity Basket % order tickets for a deposit.',
      inputSchema: {
        type: 'object',
        properties: {
          amountUsd: { type: 'number', description: 'Deposit dollars (e.g. 3500)' },
          accountId: { type: 'string', description: 'Target account ID (default ACCT-TAX-02)' }
        },
        required: ['amountUsd']
      }
    },
    {
      name: 'pos_check_wash_firewall',
      description: 'Scan Portfolio OS 61-day Spousal/IRA Wash-Sale Firewall, IRC § 246(c) ex-dividend gate, and employer 401(k) ticker index conflicts.',
      inputSchema: {
        type: 'object',
        properties: { employerTicker: { type: 'string', description: 'Optional 401(k) fund ticker (e.g. FXAIX or VTSAX)' } }
      }
    },
    {
      name: 'pos_simulate_tax_lifecycle',
      description: 'Evaluate 0% LTCG/Roth room + ACA 400% FPL cliff, Charitable DAF lot gifting, or RMD/QCD waterfall.',
      inputSchema: {
        type: 'object',
        properties: {
          projectedOrdinaryAgi: { type: 'number' },
          proposedRothConversion: { type: 'number' },
          targetCharitableGiftUsd: { type: 'number' },
          enrolledInAcaMarketplace: { type: 'boolean' }
        }
      }
    },
    {
      name: 'pos_run_stress_test',
      description: 'Run all 5 historical crisis stress tests (2000/2008/2022/Factor-Lag/1973) and Guyton-Klinger spending guardrails.',
      inputSchema: {
        type: 'object',
        properties: { annualSpendingNeedUsd: { type: 'number', description: 'Modeled annual spending draw (e.g. 100000)' } }
      }
    },
    {
      name: 'pos_get_distribution_and_dust_radar',
      description: 'Forecast upcoming 35-day ESTIMATED_UPCOMING ETF dividends, clock-safe batching advisories, forward IRC § 246(c) holds, and household residual dust sweeps.',
      inputSchema: {
        type: 'object',
        properties: {
          asOfDate: { type: 'string', description: 'Optional ISO date YYYY-MM-DD' },
          horizonDays: { type: 'number', description: 'Forward days (default 35)' }
        }
      }
    },
    {
      name: 'pos_simulate_multi_year_roth_glidepath',
      description: 'Run deterministic multi-year (ages Current -> 85) Retirement Bridge, Pre-65 ACA 400% FPL cap, Roth Conversion & RMD/IRMAA Glidepath simulation.',
      inputSchema: {
        type: 'object',
        properties: {
          startAge: { type: 'number' },
          retirementAge: { type: 'number' },
          annualSpendingNeedUsd: { type: 'number' },
          enrolledInAcaPre65: { type: 'boolean' },
          conversionCeilingPolicy: { type: 'string' }
        }
      }
    },
    {
      name: 'pos_list_portfolio_archetypes',
      description: 'List turnkey open-source Portfolio OS archetypes (3-Fund Boglehead, 5-ETF Core+SCV, 8-ETF IPS v1.4.8, 55/45 Defensive) and preview a Zero-JSON starter config.',
      inputSchema: {
        type: 'object',
        properties: {
          archetypeId: { type: 'string' },
          targetEquityPct: { type: 'number' },
          stateOfResidence: { type: 'string' }
        }
      }
    },
    {
      name: 'pos_check_backdoor_roth_and_est_tax',
      description: 'Run FEAT-17 Backdoor Roth Pro-Rata (§ 408(d)(2)) & Solo 401(k) roll-in guard plus FEAT-16 IRC § 6654 quarterly estimated-tax safe-harbor & IRA withholding planner.',
      inputSchema: {
        type: 'object',
        properties: {
          priorYearTotalTaxUsd: { type: 'number' },
          priorYearAgiUsd: { type: 'number' },
          withholdingYtdUsd: { type: 'number' },
          rothConversionsYtdUsd: { type: 'number' },
          annualizeIncome: { type: 'boolean' }
        }
      }
    },
    {
      name: 'pos_check_contribution_eligibility',
      description: 'Check HSA (§ 223 HDHP/Medicare/FSA), Traditional/Roth IRA (§ 219(g) workplace 401k phaseout & § 408A) and Rebalance-Only status, plus optional Betterment/Wealthfront ACATS migration plan.',
      inputSchema: {
        type: 'object',
        properties: {
          hsaCoverageType: { type: 'string', description: 'FAMILY_HDHP, SELF_HDHP, or NONE_INELIGIBLE' },
          coveredByWorkplacePlan: { type: 'boolean' },
          projectedMagi: { type: 'number' },
          filingStatus: { type: 'string' },
          includeRoboMigration: { type: 'boolean' }
        }
      }
    },
    {
      name: 'pos_get_guided_routine_and_glossary',
      description: 'Run the step-by-step beginner Guided Routine checklist (evaluateGuidedRoutineSteps), lookup plain-English investing glossary terms, and optionally format a beginner brokerage click-by-click order card.',
      inputSchema: {
        type: 'object',
        properties: {
          asOfDate: { type: 'string', description: 'Optional ISO date YYYY-MM-DD' },
          glossaryQuery: { type: 'string', description: 'Optional keyword to search the plain-English glossary (e.g. limit, wash, specid, acats)' },
          accountId: { type: 'string', description: 'Optional accountId for beginner order card preview' },
          amountUsd: { type: 'number', description: 'Optional cash deposit amount ($) for beginner order card preview' }
        }
      }
    },
    {
      name: 'pos_check_fill_attribution_and_robo_exit',
      description: 'Run FEAT-18 Ticket-to-Fill Attribution & Off-Plan Trade Detector plus FEAT-26 Robo-Exit Tax-Cost, Cross-Ticker Wash-Sale & Multi-Year Consolidation Planner.',
      inputSchema: {
        type: 'object',
        properties: {
          asOfDate: { type: 'string', description: 'Optional ISO date YYYY-MM-DD' },
          roboLotsCsv: { type: 'string', description: 'Optional Betterment/Wealthfront CSV positions export' },
          consolidationHorizonYears: { type: 'number', description: 'Multi-year gain unwind horizon (default 3)' },
          portfolioAumUsd: { type: 'number', description: 'Optional AUM ($) for 0.25% robo fee vs slippage comparison' }
        }
      }
    },
    {
      name: 'pos_export_deadlines_ics_and_fuzz_check',
      description: 'Generate an RFC 5545 .ics Deadlines Calendar feed (UX-07) and run a quick multi-archetype seeded invariant check (OSS-06 I1-I7).',
      inputSchema: {
        type: 'object',
        properties: {
          asOfDate: { type: 'string', description: 'Optional ISO date YYYY-MM-DD' },
          seedCount: { type: 'number', description: 'Number of seeded fuzzer runs (default 8)' }
        }
      }
    },
    {
      name: 'pos_check_estate_hsa_and_survivor',
      description: 'Audit estate/beneficiary readiness (FEAT-20, redacted), HSA receipt reserve ledger (FEAT-21), and survivor transition widow penalty / § 1014 step-up (FEAT-19).',
      inputSchema: {
        type: 'object',
        properties: {
          asOfDate: { type: 'string', description: 'Optional ISO date YYYY-MM-DD' },
          hsaEstablishedDate: { type: 'string', description: 'Optional ISO date HSA established' },
          assumedFirstDeathAge: { type: 'number', description: 'Assumed first-death age for survivor stress test (default 78)' },
          survivorAgeAtFirstDeath: { type: 'number', description: 'Survivor age at first death (default 75)' },
          propertyRegime: { type: 'string', description: 'COMMON_LAW or COMMUNITY_PROPERTY' }
        }
      }
    },
    {
      name: 'pos_optimize_ss_taxable_rebal_and_unwind',
      description: 'Solve tax-budgeted Taxable rebalancing (FEAT-22), Social Security claiming + Sec. 86 torpedo optimizer (FEAT-24), and concentrated position unwind (FEAT-23).',
      inputSchema: {
        type: 'object',
        properties: {
          asOfDate: { type: 'string', description: 'Optional ISO date YYYY-MM-DD' },
          annualTaxBudget: { type: 'number', description: 'Optional LTCG tax/gain budget ($) for Taxable rebalance' },
          otherRetirementOrdIncomeUsd: { type: 'number', description: 'Other ordinary income ($) during SS window' },
          positionValueUsd: { type: 'number', description: 'Concentrated stock market value ($)' },
          horizonYears: { type: 'number', description: 'Unwind horizon years (default 5)' }
        }
      }
    },
    {
      name: 'pos_get_full_household_context_and_lots',
      description: 'Return full unredacted household profile, all accounts, precomputed deterministic order tickets & tax/rebalance digest, plus filterable tax lots & 61d transactions (credentials/SSNs stripped).',
      inputSchema: {
        type: 'object',
        properties: {
          asOfDate: { type: 'string', description: 'Optional ISO date YYYY-MM-DD' },
          accountId: { type: 'string', description: 'Optional accountId filter for detailed lots' },
          ticker: { type: 'string', description: 'Optional ticker filter for detailed lots' }
        }
      }
    }
  ];

  function executeTool(name, args) {
    const a = args || {};
    let result;
    if (name === 'pos_get_next_steps') {
      result = sandbox.evaluateOperatorNextSteps({
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        policyParams: state.policyParams,
        prices: state.prices,
        asOfDate: a.asOfDate,
        skipAutoRecon: true,
        skipSpecIdCheck: true
      });
    } else if (name === 'pos_simulate_cash_inflow') {
      const amt = parseFloat(a.amountUsd) || 3500;
      const routing = sandbox.routeNewMonthlySavingsPreTransfer({ amountUsd: amt, policyParams: state.policyParams });
      const ticket = sandbox.generateInlineCockpitOrderTicket({
        accountId: a.accountId || 'ACCT-TAX-02',
        deployableCash: amt,
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        prices: state.prices,
        policyParams: state.policyParams
      });
      result = { source: state.source, routing, ticket };
    } else if (name === 'pos_check_wash_firewall') {
      const tlh = sandbox.evaluateWashSaleAndTlh(state.holdings, state.txns, { policyParams: state.policyParams });
      const empConflict = a.employerTicker ? sandbox.checkEmployerFundIndexConflict(a.employerTicker) : null;
      result = { source: state.source, tlhRows: tlh, employerFundCheck: empConflict };
    } else if (name === 'pos_simulate_tax_lifecycle') {
      const ltcgRoth = sandbox.evaluateZeroPctLtcgAndRothOptimizer({
        projectedOrdinaryAgi: a.projectedOrdinaryAgi !== undefined ? parseFloat(a.projectedOrdinaryAgi) : 85000,
        proposedRothConversion: parseFloat(a.proposedRothConversion) || 0,
        enrolledInAcaMarketplace: Boolean(a.enrolledInAcaMarketplace),
        taxableHoldings: state.holdings
      });
      const daf = sandbox.evaluateCharitableDafLotOptimizer({
        taxableHoldings: state.holdings,
        holdings: state.holdings,
        targetGiftDollars: parseFloat(a.targetCharitableGiftUsd) || 15000
      });
      result = { source: state.source, ltcgAndRoth: ltcgRoth, charitableDaf: daf };
    } else if (name === 'pos_run_stress_test') {
      const spend = parseFloat(a.annualSpendingNeedUsd) || 100000;
      result = sandbox.evaluatePortfolioStressAndGuardrails({
        holdings: state.holdings,
        annualSpendingNeedUsd: spend,
        guytonKlingerInput: { currentWithdrawalDollars: spend }
      });
    } else if (name === 'pos_get_distribution_and_dust_radar') {
      const radar = sandbox.evaluateForwardDistributionAndBatchingRadar({
        asOfDate: a.asOfDate,
        horizonDays: a.horizonDays || 35,
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        policyParams: state.policyParams
      });
      const sweep = sandbox.evaluateHouseholdResidualCashSweep({
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        prices: state.prices,
        policyParams: state.policyParams
      });
      result = { source: state.source, distributionRadar35d: radar, residualCashSweep: sweep };
    } else if (name === 'pos_simulate_multi_year_roth_glidepath') {
      result = sandbox.evaluateMultiYearTaxAndRothGlidepath({
        holdings: state.holdings,
        startAge: a.startAge,
        retirementAge: a.retirementAge,
        annualSpendingNeedUsd: a.annualSpendingNeedUsd,
        enrolledInAcaPre65: a.enrolledInAcaPre65,
        conversionCeilingPolicy: a.conversionCeilingPolicy,
        policyParams: state.policyParams
      });
    } else if (name === 'pos_list_portfolio_archetypes') {
      const presets = sandbox.listPortfolioArchetypePresets();
      const previewPlan = a.archetypeId
        ? sandbox.buildArchetypeConfigurationPlan({
          archetypeId: a.archetypeId,
          targetEquityPct: a.targetEquityPct || 70,
          stateOfResidence: a.stateOfResidence || 'FL'
        })
        : null;
      result = { presets, previewPlan };
    } else if (name === 'pos_check_backdoor_roth_and_est_tax') {
      const backdoor = sandbox.evaluateBackdoorRothAndProRataGuard({
        accounts: state.accounts,
        holdings: state.holdings,
        policyParams: state.policyParams
      });
      const estTax = sandbox.evaluateQuarterlyEstimatedTaxSafeHarbor({
        priorYearTotalTaxUsd: a.priorYearTotalTaxUsd,
        priorYearAgiUsd: a.priorYearAgiUsd,
        withholdingYtdUsd: a.withholdingYtdUsd,
        rothConversionsYtdUsd: a.rothConversionsYtdUsd,
        annualizeIncome: Boolean(a.annualizeIncome),
        accounts: state.accounts,
        householdCfg: state.householdConfig,
        iraOwnerAge: a.iraOwnerAge,
        policyParams: state.policyParams
      });
      result = { source: state.source, backdoorRothProRata: backdoor, quarterlyEstTaxSafeHarbor: estTax };
    } else if (name === 'pos_check_contribution_eligibility') {
      const eligibility = sandbox.evaluateAccountContributionEligibility({
        accounts: state.accounts,
        holdings: state.holdings,
        policyParams: state.policyParams,
        hsaCoverageType: a.hsaCoverageType,
        coveredByWorkplacePlan: a.coveredByWorkplacePlan,
        projectedMagi: a.projectedMagi,
        filingStatus: a.filingStatus
      });
      const roboMigration = a.includeRoboMigration
        ? sandbox.evaluateRoboMigrationPortfolio({ holdings: state.holdings, accounts: state.accounts })
        : null;
      result = { source: state.source, eligibility, roboMigration };
    } else if (name === 'pos_get_guided_routine_and_glossary') {
      const routine = sandbox.evaluateGuidedRoutineSteps({
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        policyParams: state.policyParams,
        prices: state.prices,
        asOfDate: a.asOfDate,
        skipAutoRecon: true,
        skipSpecIdCheck: true
      });
      const glossary = sandbox.getPlainEnglishGlossary(a.glossaryQuery || '', '');
      let beginnerOrderCard = null;
      if (a.amountUsd !== undefined && parseFloat(a.amountUsd) > 0) {
        const ticketRes = sandbox.generateInlineCockpitOrderTicket({
          accountId: a.accountId || 'ACCT-TAX-02',
          deployableCash: parseFloat(a.amountUsd),
          accounts: state.accounts,
          holdings: state.holdings,
          txns: state.txns,
          prices: state.prices,
          policyParams: state.policyParams
        });
        beginnerOrderCard = ticketRes && ticketRes.beginnerCard ? ticketRes.beginnerCard : null;
      }
      result = { source: state.source, routine, glossary, beginnerOrderCard };
    } else if (name === 'pos_check_fill_attribution_and_robo_exit') {
      const fillAttribution = sandbox.evaluateTicketToFillAttribution({
        txns: state.txns,
        portfolioAumUsd: a.portfolioAumUsd || 500000,
        policyParams: state.policyParams,
        asOfDate: a.asOfDate
      });
      const roboExitPlan = sandbox.evaluateRoboExitConsolidationPlan({
        lots: a.roboLotsCsv ? undefined : state.holdings,
        roboLotsCsv: a.roboLotsCsv,
        txns: state.txns,
        consolidationHorizonYears: a.consolidationHorizonYears || 3,
        policyParams: state.policyParams,
        asOfDate: a.asOfDate
      });
      result = { source: state.source, fillAttribution, roboExitPlan };
    } else if (name === 'pos_export_deadlines_ics_and_fuzz_check') {
      const calendarFeed = sandbox.generatePortfolioDeadlinesIcsFeed({
        asOfDate: a.asOfDate,
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        policyParams: state.policyParams
      });
      const invariantFuzz = sandbox.runSeededPortfolioInvariantFuzzer({
        seedCount: Math.min(40, parseInt(a.seedCount, 10) || 8),
        startSeed: 2001
      });
      result = { source: state.source, calendarFeed, invariantFuzz };
    } else if (name === 'pos_check_estate_hsa_and_survivor') {
      let jointTaxable = 0;
      let jointBasis = 0;
      let combinedPreTax = 0;
      for (const h of (state.holdings || [])) {
        if (!h) continue;
        const mv = parseFloat(h.marketValue) || 0;
        const cb = parseFloat(h.costBasis) || (mv * 0.65);
        const b = sandbox.normalizeTaxBucket ? sandbox.normalizeTaxBucket(h.taxBucket || '') : String(h.taxBucket || '');
        if (b === 'Taxable') {
          jointTaxable += mv;
          jointBasis += cb;
        } else if (b === 'Tax-Deferred') {
          combinedPreTax += mv;
        }
      }
      const estateReadiness = sandbox.evaluateEstateAndBeneficiaryReadiness({
        asOfDate: a.asOfDate,
        accounts: state.accounts,
        holdings: state.holdings
      });
      const hsaReserve = sandbox.evaluateHsaReceiptReserveLedger({
        hsaEstablishedDate: a.hsaEstablishedDate,
        receipts: Array.isArray(a.receipts) ? a.receipts : []
      });
      const survivorPlan = sandbox.evaluateSurvivorTransitionPlan({
        assumedFirstDeathAge: a.assumedFirstDeathAge,
        survivorAgeAtFirstDeath: a.survivorAgeAtFirstDeath,
        propertyRegime: a.propertyRegime,
        jointTaxableValueUsd: jointTaxable,
        jointTaxableBasisUsd: jointBasis,
        combinedPreTaxBalanceUsd: combinedPreTax
      });
      result = { source: state.source, estateReadiness, hsaReserve, survivorPlan };
    } else if (name === 'pos_optimize_ss_taxable_rebal_and_unwind') {
      const taxableRebalance = sandbox.solveTaxBudgetedTaxableRebalance({
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        policyParams: state.policyParams,
        prices: state.prices,
        annualTaxBudget: a.annualTaxBudget
      });
      const ssOptimizer = sandbox.evaluateSocialSecurityAndTorpedoOptimizer({
        otherRetirementOrdIncomeUsd: a.otherRetirementOrdIncomeUsd
      });
      const concentratedUnwind = sandbox.evaluateConcentratedPositionUnwindPlan({
        positionValueUsd: a.positionValueUsd !== undefined ? a.positionValueUsd : 500000,
        horizonYears: a.horizonYears || 5,
        policyParams: state.policyParams
      });
      result = { source: state.source, taxableRebalance, ssOptimizer, concentratedUnwind };
    } else if (name === 'pos_get_full_household_context_and_lots') {
      const pack = sandbox.buildAiCopilotPromptPack({
        mode: 'NEXT_STEPS',
        privacyMode,
        asOfDate: a.asOfDate,
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        prices: state.prices,
        policyParams: state.policyParams,
        householdConfig: state.householdConfig || undefined,
        skipAutoRecon: true,
        skipSpecIdCheck: true
      });
      const acctF = a.accountId ? String(a.accountId).toUpperCase() : '';
      const tkrF = a.ticker ? String(a.ticker).toUpperCase() : '';
      const filteredLots = (state.holdings || []).filter(h => {
        if (!h) return false;
        if (acctF && String(h.accountId || '').toUpperCase() !== acctF) return false;
        if (tkrF && String(h.ticker || '').toUpperCase() !== tkrF) return false;
        return true;
      });
      result = {
        source: state.source,
        privacyMode,
        contextPayload: pack.contextPayload,
        filteredLotCount: filteredLots.length,
        filteredLots: (acctF || tkrF) ? filteredLots : undefined
      };
    } else {
      throw new Error(`Unknown MCP tool: ${name}`);
    }

    let cleanedResult;
    if (privacyMode === 'FULL_HOUSEHOLD') {
      cleanedResult = typeof sandbox.maskUnredactedOperationalDeep === 'function' ? sandbox.maskUnredactedOperationalDeep(result) : result;
      const txt = JSON.stringify(cleanedResult, null, 2);
      const sec = typeof sandbox.scanForHardSecrets === 'function' ? sandbox.scanForHardSecrets(txt) : { clean: true };
      if (!sec.clean) {
        throw new Error('Hard-secret gate blocked MCP tool response.');
      }
      return { content: [{ type: 'text', text: txt }] };
    }

    cleanedResult = typeof sandbox.scrubStringsDeep === 'function' ? sandbox.scrubStringsDeep(result) : result;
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
            serverInfo: { name: 'portfolio-os-mcp', version: readSandboxGlobal(sandbox, 'CONFIG.VERSION') }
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
    const privacyMode = (privIdx >= 0 && String(process.argv[privIdx + 1] || '').toLowerCase() === 'zero-pii') ? 'CLIFF_PRESERVING' : 'FULL_HOUSEHOLD';

    let preloadedSnap = null;
    if (rawLiveUrl) {
      const sep = rawLiveUrl.includes('?') ? '&' : '?';
      const tok = process.env.POS_MCP_TOKEN ? `&token=${encodeURIComponent(process.env.POS_MCP_TOKEN)}` : '';
      const privParam = privacyMode === 'CLIFF_PRESERVING' ? '&privacy=zero-pii' : '';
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
