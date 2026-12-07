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
const registryPath = path.join(rootDir, 'core', 'engine_registry.js');
const conceptLibPathCi = path.join(rootDir, 'core', 'concept_library.js');

// Default CI exercises the public REFERENCE schedule. In the private repo, `--with-private-overlay`
// additionally loads private/*.js (same order as the Apps Script bundle) to mirror the live workbook.
const withPrivateOverlay = process.argv.includes('--with-private-overlay');
const privateDirCi = path.join(rootDir, 'private');
const privateOverlayCi = (withPrivateOverlay && fs.existsSync(privateDirCi))
  ? fs.readdirSync(privateDirCi).filter(f => f.endsWith('.js')).sort()
  : [];
if (withPrivateOverlay) {
  console.log(`Private overlay mode: ${privateOverlayCi.length ? privateOverlayCi.join(', ') : '(none found — reference schedule)'}`);
}

const concatenatedParts = [];
for (const f of srcFiles) {
  concatenatedParts.push(fs.readFileSync(path.join(srcDir, f), 'utf8'));
  if (f === '00_Config.js') {
    if (fs.existsSync(registryPath)) concatenatedParts.push(fs.readFileSync(registryPath, 'utf8'));
    if (fs.existsSync(conceptLibPathCi)) concatenatedParts.push(fs.readFileSync(conceptLibPathCi, 'utf8'));
    for (const pf of privateOverlayCi) concatenatedParts.push(fs.readFileSync(path.join(privateDirCi, pf), 'utf8'));
  }
}
const concatenated = concatenatedParts.join('\n\n');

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
let evalSummaryText = 'NOT RUN';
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
  // ENH-D2 / ENH-D5: Validate external declarative policy.json & cited 2026/2027 statutory taxpacks in CI
  const polPath = path.join(rootDir, 'config_templates', 'policy.ips-1.4.8.json');
  if (fs.existsSync(polPath) && typeof sandbox.validatePolicyJsonSchema === 'function') {
    const polCheck = sandbox.validatePolicyJsonSchema(JSON.parse(fs.readFileSync(polPath, 'utf8')));
    if (!polCheck.valid) runtimeError = new Error('Invalid policy.ips-1.4.8.json: ' + polCheck.errors.join(', '));
  }
  for (const yr of ['2026', '2027']) {
    const taxPath = path.join(rootDir, 'taxpacks', `${yr}.json`);
    if (!fs.existsSync(taxPath)) {
      runtimeError = new Error(`OSS-05 Missing taxpacks/${yr}.json`);
      continue;
    }
    if (typeof sandbox.validateTaxPackWithCitations === 'function') {
      const rawTaxPack = JSON.parse(fs.readFileSync(taxPath, 'utf8'));
      const taxCheck = sandbox.validateTaxPackWithCitations(rawTaxPack);
      if (!taxCheck.valid) runtimeError = new Error(`Invalid taxpacks/${yr}.json: ` + taxCheck.errors.join(', '));
      const embeddedTaxPack = readSandboxGlobal(sandbox, `CONFIG.STATUTORY_TAX_PACKS["${yr}"]`);
      if (JSON.stringify(rawTaxPack) !== JSON.stringify(embeddedTaxPack)) {
        runtimeError = new Error(`OSS-05 Tax pack parity mismatch: taxpacks/${yr}.json !== CONFIG.STATUTORY_TAX_PACKS["${yr}"]`);
      }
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

  // OSS-07 & LLM-08 Pure Core Runtime & Schema Verification
  const { loadCore } = require('../core/load_core');
  const pureCore = loadCore({ rootDir });
  const schemaPath = path.join(rootDir, 'schemas', 'domain_contracts.schema.json');
  const schemaJson = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  const reqContracts = ['Household', 'Account', 'Lot', 'Txn', 'Price', 'PolicyParams', 'TaxPack', 'Ticket', 'TicketBundle', 'PlannerResult', 'HouseholdSnapshot', 'EngineResult', 'BrokerExecutionSpec', 'AiProposalEnvelope'];
  for (const cName of reqContracts) {
    if (!schemaJson.$defs || !schemaJson.$defs[cName] || !pureCore.runtime || !pureCore.runtime.contracts[cName]) {
      runtimeError = new Error(`OSS-07 Gate failed: missing domain contract ${cName}`);
    }
  }
  const bundleCheck = pureCore.runtime.generateTickets({ asOfDate: '2026-12-17', depositAmount: 3500 });
  if (!bundleCheck || !bundleCheck.ticketSha256 || !bundleCheck.contractValidation || !bundleCheck.contractValidation.valid) {
    runtimeError = new Error('OSS-07 pureCore.runtime.generateTickets contract validation failed');
  }
  // LLM-05 Registry Parity + Gemini Schema Subset Check (v3.18.0: 15 canonical read tools across registry, UI & MCP)
  const registryEntries = typeof sandbox.getPortfolioOsEngineRegistry === 'function' ? sandbox.getPortfolioOsEngineRegistry() : [];
  const sheetToolSpecs = typeof sandbox.getPortfolioOsCopilotToolSpecs === 'function' ? sandbox.getPortfolioOsCopilotToolSpecs() : [];
  const mcpRegistryTools = typeof sandbox.buildMcpToolSpecsFromRegistry === 'function' ? sandbox.buildMcpToolSpecsFromRegistry() : [];
  if (registryEntries.length !== 15 || sheetToolSpecs.length !== 15 || mcpRegistryTools.length !== 15) {
    runtimeError = new Error(`LLM-05 Registry parity check failed: reg=${registryEntries.length}, sheet=${sheetToolSpecs.length}, mcpRead=${mcpRegistryTools.length}`);
  } else {
    for (const regItem of registryEntries) {
      const gemCheck = sandbox.validateGeminiSafeToolSchema(regItem.name, regItem.parameters);
      if (!gemCheck.valid) {
        runtimeError = new Error(`LLM-05 Gemini schema subset check failed for ${regItem.name}: ${gemCheck.errors.join(', ')}`);
      }
    }
  }

  // LLM-08 Offline Eval Harness (>= 95% threshold on 30 recorded golden questions)
  const { runRecordedEvalSuite } = require('./evals/run_evals');
  const evalReport = runRecordedEvalSuite({ sandbox, rootDir });
  evalSummaryText = `${evalReport.passedCount} / ${evalReport.totalCount} (${(evalReport.passRate * 100).toFixed(1)}%, ZeroPII=${evalReport.zeroPiiCleanCount}/${evalReport.totalCount})`;
  if (!evalReport || !evalReport.passed) {
    runtimeError = new Error(`LLM-08 Offline Eval Harness failed: ${evalReport ? `${evalReport.passedCount}/${evalReport.totalCount}` : 'missing report'}`);
  }

  coreFailed = coreResults.filter(r => !r.passed);
  ingFailed = ingestionResults.filter(r => !r.passed);

  // Verify local zero-dependency MCP Server JSON-RPC handler & deterministic 14 read tools + legacy alias
  const mcpPath = path.join(rootDir, 'mcp', 'portfolio_os_mcp_server.js');
  if (fs.existsSync(mcpPath)) {
    const { createPortfolioOsMcpHandler } = require(mcpPath);
    const mcp = createPortfolioOsMcpHandler({ rootDir });
    const initResp = mcp({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    const listResp = mcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const namedCalls = [
      ['get_today', mcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_today', arguments: { asOfDate: '2026-11-27' } } }), 'get_today'],
      ['inspect_lots', mcp({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'inspect_lots', arguments: { horizonDays: 35, includeTransactions61d: true, limit: 20 } } }), 'inspect_lots'],
      ['check_unreconciled_sales', mcp({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'check_unreconciled_sales', arguments: { maxDays: 30 } } }), 'check_unreconciled_sales'],
      ['preview_buy_tickets', mcp({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'preview_buy_tickets', arguments: { amountUsd: 3500, mode: 'BOTH' } } }), 'preview_buy_tickets'],
      ['scan_wash_sales', mcp({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'scan_wash_sales', arguments: { employerTicker: 'FXAIX' } } }), 'scan_wash_sales'],
      ['check_rebalance', mcp({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'check_rebalance', arguments: { asOfDate: '2026-11-29' } } }), 'check_rebalance'],
      ['preview_staged_waves', mcp({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'preview_staged_waves', arguments: { asOfDate: '2026-11-29' } } }), 'preview_staged_waves'],
      ['scan_tax_harvest_and_q4_empty', mcp({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'scan_tax_harvest_and_q4', arguments: {} } }), 'scan_tax_harvest_and_q4'],
      ['scan_tax_harvest_and_q4_full', mcp({ jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'scan_tax_harvest_and_q4', arguments: { priorYearAgiUsd: 460000, priorYearTotalTaxUsd: 110000, withholdingYtdUsd: 20000 } } }), 'scan_tax_harvest_and_q4'],
      ['check_contribution_eligibility', mcp({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'check_contribution_eligibility', arguments: { hsaCoverageType: 'NOT_QUALIFIED', coveredByWorkplacePlan: true, projectedMagi: 180000, earnedIncomeUsd: 180000, filingStatus: 'single', archetypeId: 'BOGLEHEAD_3_FUND' } } }), 'check_contribution_eligibility'],
      ['plan_roth_and_aca_cliffs', mcp({ jsonrpc: '2.0', id: 13, method: 'tools/call', params: { name: 'plan_roth_and_aca_cliffs', arguments: { projectedOrdinaryAgi: 85000, proposedRothConversion: 10000, enrolledInAcaMarketplace: false, startAge: 52, retirementAge: 62, annualSpendingNeedUsd: 90000, enrolledInAcaPre65: true } } }), 'plan_roth_and_aca_cliffs'],
      ['plan_retirement_drawdown', mcp({ jsonrpc: '2.0', id: 14, method: 'tools/call', params: { name: 'plan_retirement_drawdown', arguments: { annualSpendingNeedUsd: 95000 } } }), 'plan_retirement_drawdown'],
      ['plan_charitable_and_unwind', mcp({ jsonrpc: '2.0', id: 15, method: 'tools/call', params: { name: 'plan_charitable_and_unwind', arguments: { targetCharitableGiftUsd: 15000, capGainsBudgetDollars: 5000 } } }), 'plan_charitable_and_unwind'],
      ['plan_social_security', mcp({ jsonrpc: '2.0', id: 16, method: 'tools/call', params: { name: 'plan_social_security', arguments: { otherRetirementOrdIncomeUsd: 45000 } } }), 'plan_social_security'],
      ['plan_tax_cliff_tradeoff_grid', mcp({ jsonrpc: '2.0', id: 161, method: 'tools/call', params: { name: 'plan_tax_cliff_tradeoff_grid', arguments: { actionMode: 'ROTH_CONVERSION', maxUsd: 60000, stepUsd: 5000, enrolledInAcaMarketplace: true } } }), 'plan_tax_cliff_tradeoff_grid'],
      ['run_stress_and_estate_audit', mcp({ jsonrpc: '2.0', id: 17, method: 'tools/call', params: { name: 'run_stress_and_estate_audit', arguments: { annualSpendingNeedUsd: 100000, glossaryQuery: 'wash', seedCount: 8, asOfDate: '2026-12-01' } } }), 'run_stress_and_estate_audit'],
      ['legacy_alias_pos_get_next_steps', mcp({ jsonrpc: '2.0', id: 18, method: 'tools/call', params: { name: 'pos_get_next_steps', arguments: { asOfDate: '2026-11-27' } } }), 'pos_get_next_steps']
    ];
    const callResp = namedCalls[0][1];
    const taxGuardEmptyResp = namedCalls[7][1];
    const listedToolNames = ((listResp && listResp.result && listResp.result.tools) || []).map(t => t.name);
    const calledToolSet = new Set(namedCalls.map(([, , toolName]) => toolName));
    const mcpReadSet = new Set(mcpRegistryTools.map(t => t.name));
    const missingToolCalls = listedToolNames.filter(n => !calledToolSet.has(n) || !mcpReadSet.has(n));
    const failedCalls = namedCalls.filter(([, resp]) => !resp || !resp.result || resp.error);
    const stageBlocked = mcp({ jsonrpc: '2.0', id: 19, method: 'tools/call', params: { name: 'stage_park_cash_for_wave', arguments: { accountId: 'ACCT-TAX-01' } } });
    if (!initResp || !initResp.result || !initResp.result.serverInfo || initResp.result.serverInfo.version !== engineVersion || !listResp || !listResp.result || listedToolNames.length !== 15 || missingToolCalls.length > 0 || failedCalls.length > 0 || !stageBlocked || !stageBlocked.error) {
      const detail = [
        `listed=${listedToolNames.length}`,
        missingToolCalls.length > 0 ? `untested=[${missingToolCalls.join(',')}]` : '',
        failedCalls.map(([n, r]) => `${n}: ${r && r.error ? r.error.message : 'missing result'}`).join('; '),
        (!stageBlocked || !stageBlocked.error) ? 'stage tool not blocked' : ''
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
    const q4Safe = emptyTaxParsed.estTaxSafeHarbor || emptyTaxParsed.quarterlyEstTaxSafeHarbor;
    if (!q4Safe || q4Safe.status !== 'NEEDS_INPUT' || /\$\d/.test(q4Safe.summary || '')) {
      runtimeError = new Error('R39-03 MCP smoke check failed: blank est-tax inputs must return NEEDS_INPUT with zero dollar figures');
    }
    const callText = callResp && callResp.result && callResp.result.content && callResp.result.content[0] ? callResp.result.content[0].text : '';
    if (callText.includes('STAGED_WAVE')) {
      runtimeError = new Error('MCP default synthetic demo leaked a STAGED_WAVE item with PHASE4_ACTIVE=false');
    }

    // v3.16.0 MCP tests: FULL_HOUSEHOLD default retains real IDs + blocks hard secrets & checks >3d staleness; CLIFF_PRESERVING opt-in masks real IDs
    const realFormatState = {
      schema: 'PortfolioOS_HouseholdSnapshot_v1',
      asOfDate: '2026-11-20',
      snapshotAsOf: '2026-11-20',
      source: 'LIVE_TEST_SNAPSHOT',
      householdConfig: { filingStatus: 'mfj', stateOfResidence: 'FL', projectedMagi: 320000 },
      accounts: [{ accountId: 'FID' + '-BRK-' + '42', accountName: 'Fidelity Joint Taxable', custodian: 'Fidelity', accountNumber: '...' + '4242', owner: 'Rich', ownerAge: 52, taxBucket: 'Taxable', phase0Cleared: true, fractionalSupported: true }],
      holdings: [{ lotId: 'L1', accountId: 'FID' + '-BRK-' + '42', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 100, price: 340.02, marketValue: 34002, costBasis: 30000, acquisitionDate: '2024-01-10', daysHeld: 900 }],
      txns: [],
      policyParams: { PHASE4_ACTIVE: false },
      prices: readSandboxGlobal(sandbox, 'CONFIG.REFERENCE_PRICES')
    };
    const mcpDefaultPriv = createPortfolioOsMcpHandler({ rootDir, state: realFormatState });
    const defaultPrivResp = mcpDefaultPriv({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'inspect_lots', arguments: { asOfDate: '2026-11-29' } } });
    const defTxt = defaultPrivResp && defaultPrivResp.result ? defaultPrivResp.result.content[0].text : '';
    const defParsed = defTxt ? JSON.parse(defTxt) : {};
    if (!defaultPrivResp || !defaultPrivResp.result || defaultPrivResp.error || !defTxt.includes('FID' + '-BRK-' + '42') || !defParsed.snapshotStaleWarning) {
      runtimeError = new Error('v3.16.0 MCP default FULL_HOUSEHOLD or >3d snapshotStaleWarning check failed');
    }

    const mcpCliff = createPortfolioOsMcpHandler({ rootDir, state: realFormatState, privacyMode: 'CLIFF_PRESERVING' });
    const cliffResp = mcpCliff({ jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'inspect_lots', arguments: { asOfDate: '2026-11-29' } } });
    const cliffTxt = cliffResp && cliffResp.result ? cliffResp.result.content[0].text : '';
    if (cliffTxt.includes('FID' + '-BRK-' + '42') || !cliffTxt.includes('ACCT-TAX-01')) {
      runtimeError = new Error('v3.16.0 MCP CLIFF_PRESERVING opt-in failed to mask real-format account IDs');
    }
    const secretState = Object.assign({}, realFormatState, {
      holdings: [{ lotId: 'L_SEC', accountId: 'FID' + '-BRK-' + '42', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 10, price: 340, marketValue: 3400, costBasis: 3000, notes: 'sk-' + 'ant-api03-TESTKEY1234567890' }]
    });
    const mcpSec = createPortfolioOsMcpHandler({ rootDir, state: secretState, privacyMode: 'FULL_HOUSEHOLD' });
    const secResp = mcpSec({ jsonrpc: '2.0', id: 22, method: 'tools/call', params: { name: 'inspect_lots', arguments: {} } });
    if (!secResp || !secResp.result || !secResp.result.content[0].text.includes('[REDACTED_API_KEY]')) {
      runtimeError = new Error('v3.16.0 MCP FULL_HOUSEHOLD failed to redact embedded API key secret');
    }

    // Wave A (v3.17.0): Verify MCP capabilities (tools+resources+prompts), resources/read, prompts/get & mtime hot-reload
    const caps = (initResp && initResp.result && initResp.result.capabilities) || {};
    const resListResp = mcp({ jsonrpc: '2.0', id: 23, method: 'resources/list' });
    const resUris = ((resListResp && resListResp.result && resListResp.result.resources) || []).map(r => r.uri);
    const snapResRead = mcp({ jsonrpc: '2.0', id: 24, method: 'resources/read', params: { uri: 'portfolio-os://household/snapshot' } });
    const ipsResRead = mcp({ jsonrpc: '2.0', id: 25, method: 'resources/read', params: { uri: 'portfolio-os://policy/ips-config' } });
    const glosResRead = mcp({ jsonrpc: '2.0', id: 26, method: 'resources/read', params: { uri: 'portfolio-os://reference/glossary' } });
    const conceptsResRead = mcp({ jsonrpc: '2.0', id: 261, method: 'resources/read', params: { uri: 'portfolio-os://reference/concepts' } });
    const promListResp = mcp({ jsonrpc: '2.0', id: 27, method: 'prompts/list' });
    const promNames = ((promListResp && promListResp.result && promListResp.result.prompts) || []).map(p => p.name);
    const brokerProm = mcp({ jsonrpc: '2.0', id: 28, method: 'prompts/get', params: { name: 'stage_with_broker_mcp', arguments: { waveNumber: 2 } } });
    const sessionProm = mcp({ jsonrpc: '2.0', id: 29, method: 'prompts/get', params: { name: 'monthly_10min_session', arguments: { depositUsd: 3500 } } });
    const normProm = mcp({ jsonrpc: '2.0', id: 291, method: 'prompts/get', params: { name: 'normalize_custodian_statement', arguments: { custodian: 'Vanguard', ticker: 'VTI' } } });
    const ipsProm = mcp({ jsonrpc: '2.0', id: 292, method: 'prompts/get', params: { name: 'guided_ips_setup_interview', arguments: { goalSummary: 'Retire at 60' } } });
    const valProm = mcp({ jsonrpc: '2.0', id: 293, method: 'prompts/get', params: { name: 'annual_value_and_tax_alpha_report', arguments: { taxYear: 2027 } } });
    const ipsParsed = ipsResRead && ipsResRead.result ? JSON.parse(ipsResRead.result.contents[0].text) : null;
    const conceptsParsed = conceptsResRead && conceptsResRead.result ? JSON.parse(conceptsResRead.result.contents[0].text) : null;
    if (!caps.resources || !caps.prompts || resUris.length !== 4 || promNames.length !== 7 ||
        !snapResRead.result || !ipsParsed || !ipsParsed.fiAndOutsideContext || !glosResRead.result ||
        !conceptsParsed || conceptsParsed.count < 40 ||
        !brokerProm.result || !brokerProm.result.messages[0].content.text.includes('ticketSha256') ||
        !sessionProm.result || !sessionProm.result.messages[0].content.text.includes('3500') ||
        !normProm.result || !normProm.result.messages[0].content.text.includes('PortfolioOS_AiProposal_v1') ||
        !ipsProm.result || !ipsProm.result.messages[0].content.text.includes('POLICY_OR_PROFILE_UPDATE') ||
        !valProm.result || !valProm.result.messages[0].content.text.includes('annualValueReport')) {
      runtimeError = new Error('Wave A/B/C/D MCP resources/* or prompts/* verification failed');
    }

    const { runCliValidationCommand } = require(path.join(rootDir, 'bin', 'portfolio_os_cli.js'));
    const cliVal = runCliValidationCommand('validate-all', {}, rootDir);
    if (!cliVal || !cliVal.ok) {
      runtimeError = new Error(`LLM-18 CLI validate-all failed: ${(cliVal && cliVal.errors || []).join('; ')}`);
    }

    const os = require('os');
    const tmpSnapPath = path.join(os.tmpdir(), `pos_wavea_hotreload_${process.pid}_${Date.now()}.json`);
    try {
      const baseSnap = sandbox.exportLiveHouseholdMcpSnapshot({
        accounts: [{ accountId: 'ACCT-TAX-01', accountName: 'Taxable 1', taxBucket: 'Taxable', phase0Cleared: true }],
        holdings: [{ lotId: 'L1', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 100, price: 340, marketValue: 34000, costBasis: 30000 }],
        txns: [],
        asOfDate: '2027-01-10'
      });
      fs.writeFileSync(tmpSnapPath, JSON.stringify(baseSnap), 'utf8');
      const hotMcp = createPortfolioOsMcpHandler({ rootDir, snapshotPath: tmpSnapPath });
      const rBefore = JSON.parse(hotMcp({ jsonrpc: '2.0', id: 30, method: 'resources/read', params: { uri: 'portfolio-os://household/snapshot' } }).result.contents[0].text);
      const nextSnap = sandbox.exportLiveHouseholdMcpSnapshot({
        accounts: [
          { accountId: 'ACCT-TAX-01', accountName: 'Taxable 1', taxBucket: 'Taxable', phase0Cleared: true },
          { accountId: 'ACCT-ROTH-01', accountName: 'Roth 1', taxBucket: 'Tax-Free', phase0Cleared: true }
        ],
        holdings: [{ lotId: 'L1', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 100, price: 340, marketValue: 34000, costBasis: 30000 }],
        txns: [],
        asOfDate: '2027-01-11'
      });
      fs.writeFileSync(tmpSnapPath, JSON.stringify(nextSnap), 'utf8');
      const futureTime = new Date(Date.now() + 5000);
      fs.utimesSync(tmpSnapPath, futureTime, futureTime);
      const rAfter = JSON.parse(hotMcp({ jsonrpc: '2.0', id: 31, method: 'resources/read', params: { uri: 'portfolio-os://household/snapshot' } }).result.contents[0].text);
      if ((rBefore.accounts || []).length !== 1 || (rAfter.accounts || []).length !== 2 || rAfter.snapshotAsOf !== '2027-01-11') {
        runtimeError = new Error(`Wave A MCP mtime hot-reload failed: before=${(rBefore.accounts || []).length}, after=${(rAfter.accounts || []).length}, asOf=${rAfter.snapshotAsOf}`);
      }
    } finally {
      if (fs.existsSync(tmpSnapPath)) fs.unlinkSync(tmpSnapPath);
    }
  }

  // Zero-PII Regex Gate across ALL src/*.js + core/engine_registry.js + mcp/*.js + evals + tracked markdown docs (strict synthetic allowlist)
  const suffixDenyRe = /\b(?:SCHW|FID|CHS|VANG|IBKR)-[A-Z0-9]+-\d{2,4}\b|\b(?:SCHW|FID|CHS)_[A-Z0-9]+_\d{2,4}\b|(?:\.\.\.|…)(?!00\d\d\b|1234\b|5678\b|9999\b)\d{4}\b/g;
  const checkFiles = srcFiles.map(f => path.join(srcDir, f));
  if (fs.existsSync(registryPath)) checkFiles.push(registryPath);
  const conceptLibPath = path.join(rootDir, 'core', 'concept_library.js');
  if (fs.existsSync(conceptLibPath)) checkFiles.push(conceptLibPath);
  if (fs.existsSync(mcpPath)) checkFiles.push(mcpPath);
  const evalsDir = path.join(__dirname, 'evals');
  if (fs.existsSync(evalsDir)) {
    for (const ef of fs.readdirSync(evalsDir)) {
      if (ef.endsWith('.js') || ef.endsWith('.json')) checkFiles.push(path.join(evalsDir, ef));
    }
  }
  for (const rel of ['README.md', 'CHANGELOG.md', '00_Governance_Docs/Stage4_Live_Trade_Execution_Runbook_v1.4.8.md', '01_Operating_Workbook/README_Workbook_Setup.md', 'docs/01_Getting_Started_&_Setup_Guide.md', 'docs/02_Operator_Playbook_&_SOPs.md', 'docs/03_Open_Source_Release_&_Privacy_Guide.md', 'docs/04_AI_Copilot_&_MCP_Guide.md', 'docs/05_Switching_From_Betterment_or_Wealthfront.md', 'docs/06_AI_Wealth_Landscape_&_Architecture_Brief.md', 'docs/OPEN_SOURCE_QUICKSTART_AND_UPGRADE_GUIDE.md']) {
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

  // R320-06 UI Label Lint: guidance text must quote the real External Paid Chat button label (single source of truth).
  if (!runtimeError) {
    const canonicalLabel = typeof sandbox.getAiCopyPromptButtonLabel === 'function' ? sandbox.getAiCopyPromptButtonLabel() : '';
    const staleLabelRe = /Copy Zero-PII AI Prompt|Copy Zero-PII Prompt/;
    // CHANGELOG.md is historical record and may legitimately quote retired labels.
    const staleHits = checkFiles
      .filter(fp => path.basename(fp) !== 'CHANGELOG.md')
      .filter(fp => staleLabelRe.test(fs.readFileSync(fp, 'utf8')))
      .map(fp => path.relative(rootDir, fp));
    const menuSrc = fs.readFileSync(path.join(srcDir, '06_CustomMenu.js'), 'utf8');
    const docsWithLabel = ['README.md', 'docs/04_AI_Copilot_&_MCP_Guide.md']
      .map(rel => path.join(rootDir, rel))
      .filter(abs => fs.existsSync(abs))
      .filter(abs => !fs.readFileSync(abs, 'utf8').includes(canonicalLabel));
    if (!canonicalLabel || staleHits.length > 0 || !menuSrc.includes('${getAiCopyPromptButtonLabel()}') || docsWithLabel.length > 0) {
      runtimeError = new Error(`R320-06 UI label lint failed: label="${canonicalLabel}", stale=[${staleHits.join(', ')}], buttonUsesLabelFn=${menuSrc.includes('${getAiCopyPromptButtonLabel()}')}, docsMissingLabel=[${docsWithLabel.map(a => path.relative(rootDir, a)).join(', ')}]`);
    }
  }
} catch (err) {
  runtimeError = err;
} finally {
  console.log(`Portfolio OS v${engineVersion} Headless CI Report`);
  console.log(`Core Acceptance Suite: ${coreResults.length - coreFailed.length} / ${coreResults.length}`);
  console.log(`Ingestion Suite:       ${ingestionResults.length - ingFailed.length} / ${ingestionResults.length}`);
  console.log(`LLM-08 Offline Evals:  ${evalSummaryText}`);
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
