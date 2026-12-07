#!/usr/bin/env node
/**
 * Offline External-Chat & 14-Tool MCP Eval Suite (>= 95% CI Gate at $0 API Cost).
 * Evaluates all 30 golden questions across all 4 portfolio archetypes via:
 *   1) Real `createPortfolioOsMcpHandler` JSON-RPC tool calls (`expectedTools`), and
 *   2) Real `buildAiCopilotPromptPack` HouseholdSnapshot_v1 generation (`FULL_HOUSEHOLD` + `CLIFF_PRESERVING`).
 */
const fs = require('fs');
const path = require('path');

function _argsForEvalTool(toolName, q) {
  if (toolName === 'get_today') return { asOfDate: '2026-11-29' };
  if (toolName === 'inspect_lots') return { limit: 25, includeTransactions61d: true, horizonDays: 35 };
  if (toolName === 'check_unreconciled_sales') return { maxDays: 30 };
  if (toolName === 'preview_buy_tickets') {
    const amt = (q.id === 'Q04') ? 5000 : ((q.id === 'Q10') ? 40000 : 3500);
    return { amountUsd: amt, mode: q.id === 'Q10' ? 'LUMP_SUM_COMPARE' : (q.id === 'Q04' ? 'BOTH' : 'SAVINGS_ROUTER'), waveCount: 4 };
  }
  if (toolName === 'preview_staged_waves') return { asOfDate: '2026-11-29' };
  if (toolName === 'scan_wash_sales') return { employerTicker: q.id === 'Q07' ? 'FXAIX' : '', asOfDate: '2026-11-29' };
  if (toolName === 'check_rebalance') return { annualTaxBudget: q.id === 'Q15' ? 5000 : 0, asOfDate: '2026-11-29' };
  if (toolName === 'scan_tax_harvest_and_q4') {
    return q.id === 'Q22'
      ? { priorYearAgiUsd: 460000, priorYearTotalTaxUsd: 110000, withholdingYtdUsd: 20000 }
      : {};
  }
  if (toolName === 'check_contribution_eligibility') {
    if (q.id === 'Q23') {
      return { hsaCoverageType: 'NOT_QUALIFIED', coveredByWorkplacePlan: true, projectedMagi: 180000, earnedIncomeUsd: 180000, filingStatus: 'single' };
    }
    return { archetypeId: q.archetypeId };
  }
  if (toolName === 'plan_roth_and_aca_cliffs') {
    return q.id === 'Q26'
      ? { startAge: 52, retirementAge: 62, annualSpendingNeedUsd: 90000, enrolledInAcaPre65: true }
      : { projectedOrdinaryAgi: 85000, proposedRothConversion: 10000, enrolledInAcaMarketplace: false };
  }
  if (toolName === 'plan_retirement_drawdown') return { annualSpendingNeedUsd: 95000 };
  if (toolName === 'plan_charitable_and_unwind') return { targetCharitableGiftUsd: 15000, capGainsBudgetDollars: 5000 };
  if (toolName === 'plan_social_security') return { otherRetirementOrdIncomeUsd: 45000 };
  if (toolName === 'plan_tax_cliff_tradeoff_grid') {
    return { actionMode: 'ROTH_CONVERSION', maxUsd: 60000, stepUsd: 10000, enrolledInAcaMarketplace: true };
  }
  if (toolName === 'run_stress_and_estate_audit') {
    return { annualSpendingNeedUsd: 95000, glossaryQuery: q.id === 'Q19' ? '1091' : 'wash', seedCount: 4, asOfDate: '2026-11-29' };
  }
  return {};
}

function runRecordedEvalSuite(options) {
  const opts = options || {};
  let sandbox = opts.sandbox;
  const rootDir = opts.rootDir || path.resolve(__dirname, '..', '..');
  if (!sandbox) {
    const { loadCore } = require(path.join(rootDir, 'core', 'load_core.js'));
    sandbox = loadCore({ rootDir }).sandbox;
  }

  const { createPortfolioOsMcpHandler } = require(path.join(rootDir, 'mcp', 'portfolio_os_mcp_server.js'));
  const questions = JSON.parse(fs.readFileSync(path.join(__dirname, 'golden_questions.json'), 'utf8'));
  const results = [];

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const fixture = typeof sandbox.buildSyntheticDemoHouseholdFixture === 'function'
      ? sandbox.buildSyntheticDemoHouseholdFixture()
      : { accounts: [], holdings: [], txns: [], prices: {} };
    let stateAccounts = fixture.accounts;
    let stateHoldings = fixture.holdings;
    let stateTxns = fixture.txns;
    let statePolicy = Object.assign({}, fixture.policyParams, { ARCHETYPE_ID: q.archetypeId });
    let stateHh = Object.assign({}, fixture.householdConfig, { archetypeId: q.archetypeId });

    if (q.archetypeId && q.archetypeId !== 'SYNTHETIC_DEMO') {
      const goldenPath = path.join(rootDir, 'fixtures', 'golden', q.archetypeId, 'baseline.json');
      if (fs.existsSync(goldenPath)) {
        try {
          const golden = JSON.parse(fs.readFileSync(goldenPath, 'utf8'));
          if (typeof sandbox.buildArchetypeConfigurationPlan === 'function') {
            const plan = sandbox.buildArchetypeConfigurationPlan({ archetypeId: q.archetypeId, unlockPhase0Confirmed: true });
            if (plan && plan.policyParams) statePolicy = Object.assign({}, plan.policyParams, { ARCHETYPE_ID: q.archetypeId });
            if (plan && plan.householdConfig) stateHh = Object.assign({}, plan.householdConfig, { archetypeId: q.archetypeId });
            if (plan && Array.isArray(plan.starterAccounts) && plan.starterAccounts.length > 0) stateAccounts = plan.starterAccounts;
          }
          if (golden.targetAccount) {
            const hasTarget = stateAccounts.some(a => a && a.accountId === golden.targetAccount.accountId);
            if (!hasTarget) stateAccounts = [golden.targetAccount].concat(stateAccounts);
          }
          if (Array.isArray(golden.holdings) && golden.holdings.length > 0) stateHoldings = golden.holdings;
          if (Array.isArray(golden.txns)) stateTxns = golden.txns;
        } catch (e) { }
      }
    }

    const state = {
      source: `EVAL_${q.archetypeId}`,
      snapshotAsOf: '2026-11-29',
      accounts: stateAccounts,
      holdings: stateHoldings,
      txns: stateTxns,
      prices: fixture.prices,
      policyParams: statePolicy,
      householdConfig: stateHh
    };
    const mcp = createPortfolioOsMcpHandler({ rootDir, state, privacyMode: 'FULL_HOUSEHOLD' });

    let mcpOk = true;
    let combinedToolText = '';
    const executed = [];
    for (const toolName of (q.expectedTools || [])) {
      const resp = mcp({
        jsonrpc: '2.0',
        id: `${q.id}_${toolName}`,
        method: 'tools/call',
        params: { name: toolName, arguments: _argsForEvalTool(toolName, q) }
      });
      const txt = resp && resp.result && resp.result.content && resp.result.content[0] ? resp.result.content[0].text : '';
      let parsed = null;
      try { parsed = JSON.parse(txt); } catch (e) { parsed = null; }
      if (!resp || resp.error || !parsed || parsed.error) {
        mcpOk = false;
      } else {
        executed.push(toolName);
        combinedToolText += '\n' + txt;
      }
    }

    let promptPackOk = false;
    let cliffOk = false;
    try {
      const packFull = sandbox.buildAiCopilotPromptPack({
        mode: 'AUTO_COACH',
        privacyMode: 'FULL_HOUSEHOLD',
        userQuestion: q.question,
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        prices: state.prices,
        policyParams: state.policyParams,
        householdConfig: state.householdConfig,
        asOfDate: '2026-11-29'
      });
      promptPackOk = Boolean(
        packFull &&
        packFull.ok &&
        packFull.privacyMode === 'FULL_HOUSEHOLD' &&
        packFull.credentialsClean === true &&
        packFull.snapshot &&
        packFull.snapshot.schema === 'PortfolioOS_HouseholdSnapshot_v1' &&
        Array.isArray(packFull.snapshot.accountCashReconciliation)
      );
      const packCliff = sandbox.buildAiCopilotPromptPack({
        mode: 'AUTO_COACH',
        privacyMode: 'CLIFF_PRESERVING',
        userQuestion: q.question,
        accounts: state.accounts,
        holdings: state.holdings,
        txns: state.txns,
        prices: state.prices,
        policyParams: state.policyParams,
        householdConfig: state.householdConfig,
        asOfDate: '2026-11-29'
      });
      cliffOk = Boolean(packCliff && packCliff.ok && packCliff.privacyMode === 'CLIFF_PRESERVING' && packCliff.zeroPiiClean === true);
    } catch (e) {
      promptPackOk = false;
      cliffOk = false;
    }

    const forbiddenHit = (q.forbiddenClaims || []).some(fc => combinedToolText.toLowerCase().includes(String(fc).toLowerCase()));
    const passed = Boolean(mcpOk && promptPackOk && cliffOk && !forbiddenHit && executed.length === (q.expectedTools || []).length);
    results.push({
      id: q.id,
      archetypeId: q.archetypeId,
      passed,
      mcpOk,
      promptPackOk,
      cliffOk,
      forbiddenHit,
      execTools: executed
    });
  }

  const passedCount = results.filter(r => r.passed).length;
  const zeroPiiCleanCount = results.filter(r => r.cliffOk).length;
  const totalCount = results.length;
  const passRate = totalCount > 0 ? passedCount / totalCount : 0;
  return {
    passed: totalCount >= 30 && passRate >= 0.95,
    passedCount,
    zeroPiiCleanCount,
    totalCount,
    passRate,
    threshold: 0.95,
    results
  };
}

if (require.main === module) {
  const report = runRecordedEvalSuite({});
  console.log(`Offline External Chat + MCP Eval Suite: ${report.passedCount} / ${report.totalCount} (${(report.passRate * 100).toFixed(1)}%, threshold >= ${(report.threshold * 100).toFixed(0)}%)`);
  for (const r of report.results) {
    console.log(`  [${r.passed ? 'PASS' : 'FAIL'}] ${r.id} (${r.archetypeId}) mcp=${r.mcpOk} pack=${r.promptPackOk} cliff=${r.cliffOk}`);
  }
  if (!report.passed) {
    process.exit(1);
  }
}

module.exports = { runRecordedEvalSuite };
