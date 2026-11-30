#!/usr/bin/env node
/**
 * Portfolio Operating System (v3.10.0 | IPS v1.4.8)
 * Standalone Headless Node V8 CI Test, MCP Smoke Check & Zero-PII Source Gate Runner
 *
 * Usage: node tests/run_headless_ci.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const { readSandboxGlobal } = require('../mcp/vm_sandbox_helper');

// Keep headless CI / MCP / CLI deterministic & isolated from gitignored local household.config.json (R312-07)
process.env.POS_IGNORE_LOCAL_HOUSEHOLD = '1';
const updateGolden = process.argv.includes('--update-golden');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const srcFiles = fs.readdirSync(srcDir).filter(f => f.endsWith('.js')).sort();

const concatenated = srcFiles
  .map(f => fs.readFileSync(path.join(srcDir, f), 'utf8'))
  .join('\n\n');

const sandbox = {
  console,
  Math,
  Date,
  JSON,
  Object,
  Array,
  String,
  Number,
  Boolean,
  Set,
  Map,
  RegExp,
  Error,
  parseInt,
  parseFloat,
  isNaN,
  isFinite,
  encodeURIComponent,
  decodeURIComponent,
  Logger: { log: () => { } },
  Session: {
    getScriptTimeZone: () => 'America/New_York',
    getEffectiveUser: () => ({ getEmail: () => 'ci-runner@example.com' }),
    getActiveUser: () => ({ getEmail: () => 'ci-runner@example.com' })
  },
  SpreadsheetApp: {
    getUi: () => ({ ButtonSet: { OK: 'OK', YES_NO: 'YES_NO' }, Button: { OK: 'OK', YES: 'YES' }, alert: () => 'OK' })
  },
  Utilities: {
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    formatDate: (dateObj, tz, fmt) => {
      const dt = dateObj instanceof Date ? dateObj : new Date(dateObj);
      if (fmt === 'yyyy-MM-dd') {
        return dt.toLocaleDateString('en-CA', { timeZone: tz || 'America/New_York' });
      }
      if (fmt === 'u:HH:mm') {
        return '2:10:30';
      }
      return dt.toISOString();
    }
  }
};

let coreResults = [];
let ingestionResults = [];
let coreFailed = [];
let ingFailed = [];
let piiLeaks = 0;
let runtimeError = null;
let engineVersion = 'UNKNOWN';

try {
  vm.createContext(sandbox);
  vm.runInContext(concatenated, sandbox);
  engineVersion = readSandboxGlobal(sandbox, 'CONFIG.VERSION');

  const fuzzSeedIdx = process.argv.indexOf('--fuzz-seed');
  const fuzzCountIdx = process.argv.indexOf('--fuzz-seeds');
  const fuzzOnly = process.argv.includes('--fuzz-only');
  const replaySeed = fuzzSeedIdx >= 0 && process.argv[fuzzSeedIdx + 1] ? parseInt(process.argv[fuzzSeedIdx + 1], 10) : null;
  const requestedFuzzCount = fuzzCountIdx >= 0 && process.argv[fuzzCountIdx + 1] ? parseInt(process.argv[fuzzCountIdx + 1], 10) : 500;

  if (!fuzzOnly) {
    coreResults = sandbox.runAllAcceptanceTests(true) || [];
    ingestionResults = sandbox.runIngestionAcceptanceTests(true) || [];
  }

  if (typeof sandbox.runSeededPortfolioInvariantFuzzer === 'function') {
    const fuzzRes = sandbox.runSeededPortfolioInvariantFuzzer({
      replaySeed: replaySeed !== null && !isNaN(replaySeed) ? replaySeed : undefined,
      seedCount: requestedFuzzCount,
      startSeed: 1001
    });
    if (!fuzzRes.passed) {
      runtimeError = new Error(`OSS-06 Invariant Fuzzer failed: ${fuzzRes.summary} | Replay: ${fuzzRes.replayCommand}`);
    }
  }

  // OSS-06 / R312-06: Verify all 4 per-archetype golden scenario files under fixtures/golden/
  const goldenDir = path.join(rootDir, 'fixtures', 'golden');
  if (fs.existsSync(goldenDir) && typeof sandbox.evaluateArchetypeGoldenScenario === 'function') {
    for (const archDir of fs.readdirSync(goldenDir)) {
      const basePath = path.join(goldenDir, archDir, 'baseline.json');
      if (!fs.existsSync(basePath)) continue;
      const scenario = JSON.parse(fs.readFileSync(basePath, 'utf8'));
      const g1 = sandbox.evaluateArchetypeGoldenScenario(scenario);
      const g2 = sandbox.evaluateArchetypeGoldenScenario(scenario);
      if (g1.ticketSha256 !== g2.ticketSha256 || !g1.zeroPiiClean || g1.totalAllocated > (scenario.depositAmount || 0) + 0.05) {
        runtimeError = new Error(`OSS-06 Golden Scenario parity/invariant check failed for ${archDir}`);
      }
      if (archDir === 'BOGLEHEAD_3_FUND' && /\bAVDV\b/.test(g1.orderSummary || '')) {
        runtimeError = new Error(`R312-06 Archetype Slot Violation: BOGLEHEAD_3_FUND emitted AVDV (${g1.orderSummary})`);
      }
      if (updateGolden) {
        scenario.expectedOrderSummary = g1.orderSummary;
        scenario.expectedTicketSha256 = g1.ticketSha256;
        fs.writeFileSync(basePath, JSON.stringify(scenario, null, 2) + '\n', 'utf8');
      } else {
        if (typeof scenario.expectedOrderSummary !== 'string' || !scenario.expectedTicketSha256) {
          runtimeError = new Error(`R312-06 Golden baseline missing expectedOrderSummary/expectedTicketSha256 in ${archDir}/baseline.json (run with --update-golden)`);
        } else if (scenario.expectedOrderSummary !== g1.orderSummary || scenario.expectedTicketSha256 !== g1.ticketSha256) {
          runtimeError = new Error(`R312-06 Golden baseline mismatch for ${archDir}: expected ${scenario.expectedOrderSummary} [${scenario.expectedTicketSha256.slice(0, 12)}] got ${g1.orderSummary} [${g1.ticketSha256.slice(0, 12)}]`);
        }
      }
    }
  }
  // ENH-D2 / ENH-D5: Validate external declarative policy.json & cited 2026 statutory taxpack in CI
  const polPath = path.join(rootDir, 'config_templates', 'policy.ips-1.4.8.json');
  const taxPath = path.join(rootDir, 'taxpacks', '2026.json');
  if (fs.existsSync(polPath) && typeof sandbox.validatePolicyJsonSchema === 'function') {
    const polCheck = sandbox.validatePolicyJsonSchema(JSON.parse(fs.readFileSync(polPath, 'utf8')));
    if (!polCheck.valid) runtimeError = new Error('Invalid policy.ips-1.4.8.json: ' + polCheck.errors.join(', '));
  }
  if (fs.existsSync(taxPath) && typeof sandbox.validateTaxPackWithCitations === 'function') {
    const rawTaxPack = JSON.parse(fs.readFileSync(taxPath, 'utf8'));
    const taxCheck = sandbox.validateTaxPackWithCitations(rawTaxPack);
    if (!taxCheck.valid) runtimeError = new Error('Invalid taxpacks/2026.json: ' + taxCheck.errors.join(', '));
    const embeddedTaxPack = readSandboxGlobal(sandbox, 'CONFIG.STATUTORY_TAX_PACKS["2026"]');
    if (JSON.stringify(rawTaxPack) !== JSON.stringify(embeddedTaxPack)) {
      runtimeError = new Error('OSS-05 Tax pack parity mismatch: taxpacks/2026.json !== CONFIG.STATUTORY_TAX_PACKS["2026"]');
    }
  }
  // R39-01 & R39-02 Static Source Gates
  const vmTargetDirs = [path.join(rootDir, 'tests'), path.join(rootDir, 'mcp'), path.join(rootDir, 'core'), path.join(rootDir, 'bin')];
  for (const dirPath of vmTargetDirs) {
    if (!fs.existsSync(dirPath)) continue;
    for (const jf of fs.readdirSync(dirPath).filter(x => x.endsWith('.js'))) {
      const rawJs = fs.readFileSync(path.join(dirPath, jf), 'utf8');
      if (new RegExp('sandbox' + '\\.CONFIG\\b').test(rawJs)) {
        runtimeError = new Error(`R39-01 Static Gate failed: bare sandbox global lookup in ${path.relative(rootDir, path.join(dirPath, jf))}`);
      }
    }
  }
  for (const sf of srcFiles) {
    if (sf === '00_Config.js') continue;
    const rawSrc = fs.readFileSync(path.join(srcDir, sf), 'utf8');
    if (/STATUTORY_TAX_PACKS\[/.test(rawSrc)) {
      runtimeError = new Error(`R39-02 Static Gate failed: direct STATUTORY_TAX_PACKS lookup outside src/00_Config.js in src/${sf}`);
    }
    if (/(hh|HOUSEHOLD_CONFIG)\.taxYear\s*\|\|/.test(rawSrc)) {
      runtimeError = new Error(`R312-04 Static Gate failed: direct taxYear fallback outside src/00_Config.js in src/${sf}`);
    }
    if (!/TestHarness/i.test(sf) && rawSrc.includes('Generate Staged Wave Order Tickets')) {
      runtimeError = new Error(`CT-04 Static Gate failed: stale "Generate Staged Wave Order Tickets" found in src/${sf}`);
    }
  }

  // R312-09 CLI --cash validation check
  const cliPath = path.join(rootDir, 'bin', 'portfolio_os_cli.js');
  const boglePath = path.join(rootDir, 'fixtures', 'golden', 'BOGLEHEAD_3_FUND', 'baseline.json');
  if (fs.existsSync(cliPath) && fs.existsSync(boglePath)) {
    for (const badCashArgs of [['--cash', 'abc'], ['--cash', '-500'], ['--cash']]) {
      let exitedNonZero = false;
      try {
        execFileSync(process.execPath, [cliPath, 'tickets', '--household', boglePath, ...badCashArgs], { stdio: 'pipe' });
      } catch (e) {
        exitedNonZero = e && typeof e.status === 'number' && e.status !== 0;
      }
      if (!exitedNonZero) {
        runtimeError = new Error(`R312-09 CLI gate failed: expected non-zero exit for ${badCashArgs.join(' ')}`);
      }
    }
    const cliGoodOut = execFileSync(process.execPath, [cliPath, 'tickets', '--household', boglePath, '--cash', '3500'], { encoding: 'utf8' });
    const cliGoodJson = JSON.parse(cliGoodOut);
    if (!cliGoodJson || !cliGoodJson.orderSummary || /\bAVDV\b/.test(cliGoodJson.orderSummary)) {
      runtimeError = new Error(`R312-06/R312-09 CLI verification failed on BOGLEHEAD_3_FUND: ${cliGoodOut}`);
    }
  }

  // OSS-07 Pure Core Runtime & Schema Verification
  const { loadCore } = require('../core/load_core');
  const pureCore = loadCore({ rootDir });
  const schemaPath = path.join(rootDir, 'schemas', 'domain_contracts.schema.json');
  const schemaJson = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  const reqContracts = ['Household', 'Account', 'Lot', 'Txn', 'Price', 'PolicyParams', 'TaxPack', 'Ticket', 'TicketBundle', 'PlannerResult'];
  for (const cName of reqContracts) {
    if (!schemaJson.$defs || !schemaJson.$defs[cName] || !pureCore.runtime || !pureCore.runtime.contracts[cName]) {
      runtimeError = new Error(`OSS-07 Gate failed: missing domain contract ${cName}`);
    }
  }
  const bundleCheck = pureCore.runtime.generateTickets({ asOfDate: '2026-12-17', depositAmount: 3500 });
  if (!bundleCheck || !bundleCheck.ticketSha256 || !bundleCheck.contractValidation || !bundleCheck.contractValidation.valid) {
    runtimeError = new Error('OSS-07 pureCore.runtime.generateTickets contract validation failed');
  }

  coreFailed = coreResults.filter(r => !r.passed);
  ingFailed = ingestionResults.filter(r => !r.passed);

  // Verify local zero-dependency MCP Server JSON-RPC handler & deterministic tools
  const mcpPath = path.join(rootDir, 'mcp', 'portfolio_os_mcp_server.js');
  if (fs.existsSync(mcpPath)) {
    const { createPortfolioOsMcpHandler } = require(mcpPath);
    const mcp = createPortfolioOsMcpHandler({ rootDir });
    const initResp = mcp({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    const listResp = mcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const callResp = mcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'pos_get_next_steps', arguments: { asOfDate: '2026-11-27' } } });
    const inflowResp = mcp({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'pos_simulate_cash_inflow', arguments: { amountUsd: 3500 } } });
    const washResp = mcp({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'pos_check_wash_firewall', arguments: { employerTicker: 'FXAIX' } } });
    const lifecycleResp = mcp({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'pos_simulate_tax_lifecycle', arguments: { projectedOrdinaryAgi: 85000, proposedRothConversion: 10000, enrolledInAcaMarketplace: false, targetCharitableGiftUsd: 15000 } } });
    const stressResp = mcp({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'pos_run_stress_test', arguments: { annualSpendingNeedUsd: 100000 } } });
    const radarResp = mcp({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'pos_get_distribution_and_dust_radar', arguments: { asOfDate: '2026-12-16' } } });
    const glidepathResp = mcp({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'pos_simulate_multi_year_roth_glidepath', arguments: { startAge: 52, retirementAge: 62, annualSpendingNeedUsd: 90000, enrolledInAcaPre65: true } } });
    const archResp = mcp({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'pos_list_portfolio_archetypes', arguments: { archetypeId: 'BOGLEHEAD_3_FUND' } } });
    const taxGuardEmptyResp = mcp({ jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'pos_check_backdoor_roth_and_est_tax', arguments: {} } });
    const taxGuardResp = mcp({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'pos_check_backdoor_roth_and_est_tax', arguments: { priorYearAgiUsd: 460000, priorYearTotalTaxUsd: 110000, withholdingYtdUsd: 20000 } } });
    const eligResp = mcp({ jsonrpc: '2.0', id: 13, method: 'tools/call', params: { name: 'pos_check_contribution_eligibility', arguments: { hsaCoverageType: 'NOT_QUALIFIED', coveredByWorkplacePlan: true, projectedMagi: 180000, earnedIncomeUsd: 180000, filingStatus: 'single' } } });
    const routineResp = mcp({ jsonrpc: '2.0', id: 14, method: 'tools/call', params: { name: 'pos_get_guided_routine_and_glossary', arguments: { asOfDate: '2026-11-27', glossaryQuery: 'wash' } } });
    const fillRoboResp = mcp({ jsonrpc: '2.0', id: 15, method: 'tools/call', params: { name: 'pos_check_fill_attribution_and_robo_exit', arguments: { asOfDate: '2026-12-17' } } });
    const icsFuzzResp = mcp({ jsonrpc: '2.0', id: 16, method: 'tools/call', params: { name: 'pos_export_deadlines_ics_and_fuzz_check', arguments: { asOfDate: '2026-12-01', seedCount: 8 } } });
    const pkgD1Resp = mcp({ jsonrpc: '2.0', id: 17, method: 'tools/call', params: { name: 'pos_check_estate_hsa_and_survivor', arguments: { asOfDate: '2026-11-29' } } });
    const pkgD2Resp = mcp({ jsonrpc: '2.0', id: 18, method: 'tools/call', params: { name: 'pos_optimize_ss_taxable_rebal_and_unwind', arguments: { asOfDate: '2026-11-29', capGainsBudgetDollars: 5000 } } });
    const fullCtxResp = mcp({ jsonrpc: '2.0', id: 19, method: 'tools/call', params: { name: 'pos_get_full_household_context_and_lots', arguments: { asOfDate: '2026-11-29' } } });
    const namedCalls = [
      ['pos_get_next_steps', callResp, 'pos_get_next_steps'],
      ['pos_simulate_cash_inflow', inflowResp, 'pos_simulate_cash_inflow'],
      ['pos_check_wash_firewall', washResp, 'pos_check_wash_firewall'],
      ['pos_simulate_tax_lifecycle', lifecycleResp, 'pos_simulate_tax_lifecycle'],
      ['pos_run_stress_test', stressResp, 'pos_run_stress_test'],
      ['pos_get_distribution_and_dust_radar', radarResp, 'pos_get_distribution_and_dust_radar'],
      ['pos_simulate_multi_year_roth_glidepath', glidepathResp, 'pos_simulate_multi_year_roth_glidepath'],
      ['pos_list_portfolio_archetypes', archResp, 'pos_list_portfolio_archetypes'],
      ['pos_check_backdoor_roth_and_est_tax_empty', taxGuardEmptyResp, 'pos_check_backdoor_roth_and_est_tax'],
      ['pos_check_backdoor_roth_and_est_tax_full', taxGuardResp, 'pos_check_backdoor_roth_and_est_tax'],
      ['pos_check_contribution_eligibility', eligResp, 'pos_check_contribution_eligibility'],
      ['pos_get_guided_routine_and_glossary', routineResp, 'pos_get_guided_routine_and_glossary'],
      ['pos_check_fill_attribution_and_robo_exit', fillRoboResp, 'pos_check_fill_attribution_and_robo_exit'],
      ['pos_export_deadlines_ics_and_fuzz_check', icsFuzzResp, 'pos_export_deadlines_ics_and_fuzz_check'],
      ['pos_check_estate_hsa_and_survivor', pkgD1Resp, 'pos_check_estate_hsa_and_survivor'],
      ['pos_optimize_ss_taxable_rebal_and_unwind', pkgD2Resp, 'pos_optimize_ss_taxable_rebal_and_unwind'],
      ['pos_get_full_household_context_and_lots', fullCtxResp, 'pos_get_full_household_context_and_lots']
    ];
    const listedToolNames = ((listResp && listResp.result && listResp.result.tools) || []).map(t => t.name);
    const calledToolSet = new Set(namedCalls.map(([, , toolName]) => toolName));
    const missingToolCalls = listedToolNames.filter(n => !calledToolSet.has(n));
    const failedCalls = namedCalls.filter(([, resp]) => !resp || !resp.result || resp.error);
    if (!initResp || !initResp.result || !initResp.result.serverInfo || initResp.result.serverInfo.version !== engineVersion || !listResp || !listResp.result || listedToolNames.length !== 16 || missingToolCalls.length > 0 || failedCalls.length > 0) {
      const detail = [
        missingToolCalls.length > 0 ? `untested=[${missingToolCalls.join(',')}]` : '',
        failedCalls.map(([n, r]) => `${n}: ${r && r.error ? r.error.message : 'missing result'}`).join('; ')
      ].filter(Boolean).join(' | ');
      runtimeError = new Error(`MCP server smoke check failed${detail ? ' (' + detail + ')' : ''}`);
    } else {
      for (const [label, resp] of namedCalls) {
        const txt = resp.result && resp.result.content && resp.result.content[0] ? resp.result.content[0].text : '';
        if (!txt) throw new Error(`MCP empty payload for ${label}`);
        JSON.parse(txt);
      }
    }
    const emptyTaxParsed = JSON.parse(taxGuardEmptyResp.result.content[0].text);
    if (!emptyTaxParsed.quarterlyEstTaxSafeHarbor || emptyTaxParsed.quarterlyEstTaxSafeHarbor.status !== 'NEEDS_INPUT' || /\$\d/.test(emptyTaxParsed.quarterlyEstTaxSafeHarbor.summary || '')) {
      runtimeError = new Error('R39-03 MCP smoke check failed: blank est-tax inputs must return NEEDS_INPUT with zero dollar figures');
    }
    const callText = callResp && callResp.result && callResp.result.content && callResp.result.content[0] ? callResp.result.content[0].text : '';
    if (callText.includes('STAGED_WAVE')) {
      runtimeError = new Error('MCP default synthetic demo leaked a STAGED_WAVE item with PHASE4_ACTIVE=false');
    }

    // v3.14.0 FULL_HOUSEHOLD MCP test: real-format account IDs & masked suffixes succeed, while hard secrets are blocked
    const realFormatState = {
      source: 'LIVE_TEST_SNAPSHOT',
      householdConfig: { filingStatus: 'mfj', stateOfResidence: 'FL', projectedMagi: 320000 },
      accounts: [{ accountId: 'FID' + '-BRK-' + '42', accountName: 'Fidelity Joint Taxable', custodian: 'Fidelity', accountNumber: '...' + '4242', owner: 'Rich', ownerAge: 52, taxBucket: 'Taxable', phase0Cleared: true, fractionalSupported: true }],
      holdings: [{ lotId: 'L1', accountId: 'FID' + '-BRK-' + '42', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 100, price: 340.02, marketValue: 34002, costBasis: 30000, acquisitionDate: '2024-01-10', daysHeld: 900 }],
      txns: [],
      policyParams: { PHASE4_ACTIVE: false },
      prices: readSandboxGlobal(sandbox, 'CONFIG.REFERENCE_PRICES')
    };
    const mcpFull = createPortfolioOsMcpHandler({ rootDir, state: realFormatState });
    const fullRealResp = mcpFull({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'pos_get_full_household_context_and_lots', arguments: { asOfDate: '2026-11-29' } } });
    if (!fullRealResp || !fullRealResp.result || fullRealResp.error || !fullRealResp.result.content[0].text.includes('FID' + '-BRK-' + '42')) {
      runtimeError = new Error('v3.14.0 MCP FULL_HOUSEHOLD failed on real-format account IDs');
    }
    const secretState = Object.assign({}, realFormatState, {
      holdings: [{ lotId: 'L_SEC', accountId: 'FID' + '-BRK-' + '42', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 10, price: 340, marketValue: 3400, costBasis: 3000, notes: 'sk-' + 'ant-api03-TESTKEY1234567890' }]
    });
    const mcpSec = createPortfolioOsMcpHandler({ rootDir, state: secretState });
    const secResp = mcpSec({ jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'pos_get_full_household_context_and_lots', arguments: {} } });
    if (!secResp || !secResp.result || !secResp.result.content[0].text.includes('[REDACTED_API_KEY]')) {
      runtimeError = new Error('v3.14.0 MCP FULL_HOUSEHOLD failed to redact embedded API key secret');
    }
  }

  // Zero-PII Regex Gate across ALL src/*.js + mcp/*.js + tracked markdown docs (strict synthetic allowlist)
  const suffixDenyRe = /\b(?:SCHW|FID|CHS|VANG|IBKR)-[A-Z0-9]+-\d{2,4}\b|\b(?:SCHW|FID|CHS)_[A-Z0-9]+_\d{2,4}\b|(?:\.\.\.|…)(?!00\d\d\b|1234\b|5678\b|9999\b)\d{4}\b/g;
  const checkFiles = srcFiles.map(f => path.join(srcDir, f));
  if (fs.existsSync(mcpPath)) checkFiles.push(mcpPath);
  for (const rel of ['README.md', 'CHANGELOG.md', '00_Governance_Docs/Stage4_Live_Trade_Execution_Runbook_v1.4.8.md', '01_Operating_Workbook/README_Workbook_Setup.md', 'docs/01_Getting_Started_&_Setup_Guide.md', 'docs/02_Operator_Playbook_&_SOPs.md', 'docs/03_Open_Source_Release_&_Privacy_Guide.md', 'docs/04_AI_Copilot_&_MCP_Guide.md', 'docs/05_Switching_From_Betterment_or_Wealthfront.md', 'docs/OPEN_SOURCE_QUICKSTART_AND_UPGRADE_GUIDE.md']) {
    const abs = path.join(rootDir, rel);
    if (fs.existsSync(abs)) checkFiles.push(abs);
  }

  for (const filePath of checkFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const actMatches = (content.match(/ACT-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) || [])
      .filter(m => m.toUpperCase() !== 'ACT-00000000-1111-2222-3333-444444444444');
    const fullFidMatches = (content.match(/\b[XYZ]\d{8}\b/g) || [])
      .filter(m => m !== 'Z12345678' && !/^[XYZ]0{8}$/.test(m));
    const suffixMatches = content.match(suffixDenyRe) || [];
    const totalHere = actMatches.length + fullFidMatches.length + suffixMatches.length;
    if (totalHere > 0) {
      console.error(`[PII GATE FAIL] ${path.relative(rootDir, filePath)}: ACT=${actMatches.length}, FullBrokerageAcct=${fullFidMatches.length}, AcctSuffix=${suffixMatches.length}`);
      piiLeaks += totalHere;
    }
  }
} catch (err) {
  runtimeError = err;
} finally {
  console.log(`Portfolio OS v${engineVersion} Headless CI Report`);
  console.log(`Core Acceptance Suite: ${coreResults.length - coreFailed.length} / ${coreResults.length}`);
  console.log(`Ingestion Suite:       ${ingestionResults.length - ingFailed.length} / ${ingestionResults.length}`);
  console.log(`Zero-PII Gate:         ${piiLeaks === 0 ? 'PASS (0 leaks)' : 'FAIL (' + piiLeaks + ' leaks)'}`);
  if (runtimeError) {
    console.error(`RUNTIME ERROR: ${runtimeError && runtimeError.stack ? runtimeError.stack : runtimeError}`);
  }
  for (const f of coreFailed.concat(ingFailed)) {
    console.error(`FAIL [${f.id}] ${f.name}\n  Expected: ${f.expected}\n  Actual:   ${f.actual}`);
  }
}

if (runtimeError || coreFailed.length > 0 || ingFailed.length > 0 || piiLeaks > 0) {
  process.exit(1);
}
