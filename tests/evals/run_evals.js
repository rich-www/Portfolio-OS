#!/usr/bin/env node
/**
 * LLM-08: Recorded Zero-Cost Offline Eval Harness (>= 95% pass gate).
 * Drives real runPortfolioOsAiCopilotTurn calls against recorded 4-provider responses
 * and asserts deterministic tool execution, grounded facts, and zero hallucinations.
 */
const fs = require('fs');
const path = require('path');

function _buildProviderWireRound(provider, opts) {
  const o = opts || {};
  if (o.toolCalls && o.toolCalls.length > 0) {
    if (provider === 'ANTHROPIC') {
      return {
        status: 200,
        body: {
          content: o.toolCalls.map((tc, i) => ({
            type: 'tool_use',
            id: `toolu_${i + 1}`,
            name: tc.name,
            input: tc.args || {}
          })),
          usage: { input_tokens: 1200, output_tokens: 80, cache_read_input_tokens: 900 }
        }
      };
    }
    if (provider === 'GEMINI') {
      return {
        status: 200,
        body: {
          candidates: [{
            content: {
              role: 'model',
              parts: o.toolCalls.map(tc => ({
                functionCall: { name: tc.name, args: tc.args || {} }
              }))
            }
          }],
          usageMetadata: { promptTokenCount: 1180, candidatesTokenCount: 75, cachedContentTokenCount: 850 }
        }
      };
    }
    return {
      status: 200,
      body: {
        choices: [{
          message: {
            role: 'assistant',
            content: null,
            tool_calls: o.toolCalls.map((tc, i) => ({
              id: `call_${i + 1}`,
              type: 'function',
              function: { name: tc.name, arguments: JSON.stringify(tc.args || {}) }
            }))
          }
        }],
        usage: { prompt_tokens: 1190, completion_tokens: 72, prompt_tokens_details: { cached_tokens: 860 } }
      }
    };
  }

  if (provider === 'ANTHROPIC') {
    return {
      status: 200,
      body: {
        content: [{ type: 'text', text: o.text || '' }],
        usage: { input_tokens: 1450, output_tokens: 140, cache_read_input_tokens: 900 }
      }
    };
  }
  if (provider === 'GEMINI') {
    return {
      status: 200,
      body: {
        candidates: [{ content: { role: 'model', parts: [{ text: o.text || '' }] } }],
        usageMetadata: { promptTokenCount: 1420, candidatesTokenCount: 135, cachedContentTokenCount: 850 }
      }
    };
  }
  return {
    status: 200,
    body: {
      choices: [{ message: { role: 'assistant', content: o.text || '' } }],
      usage: { prompt_tokens: 1430, completion_tokens: 130, prompt_tokens_details: { cached_tokens: 860 } }
    }
  };
}

function runRecordedEvalSuite(options) {
  const opts = options || {};
  let sandbox = opts.sandbox;
  const rootDir = opts.rootDir || path.resolve(__dirname, '..', '..');
  if (!sandbox) {
    const { loadCore } = require(path.join(rootDir, 'core', 'load_core.js'));
    sandbox = loadCore({ rootDir }).sandbox;
  }

  const questionsPath = path.join(__dirname, 'golden_questions.json');
  const responsesPath = path.join(__dirname, 'recorded_responses.json');
  const questions = JSON.parse(fs.readFileSync(questionsPath, 'utf8'));
  const recorded = JSON.parse(fs.readFileSync(responsesPath, 'utf8'));
  const prevUrlFetch = sandbox.UrlFetchApp;

  const modelByProvider = {
    ANTHROPIC: 'claude-haiku-4-5',
    GEMINI: 'gemini-2.5-flash',
    OPENAI: 'gpt-4.1-mini',
    OPENROUTER_COMPAT: 'x-ai/grok-3-mini'
  };
  const keyByProvider = {
    ANTHROPIC: 'sk-' + 'ant-eval-recorded-key-1234',
    GEMINI: 'AIza' + 'EvalRecordedKey1234',
    OPENAI: 'sk-' + 'proj-eval-recorded-1234',
    OPENROUTER_COMPAT: 'sk-' + 'or-eval-recorded-1234'
  };

  const results = [];
  let cachePrefixStableCount = 0;

  try {
    for (const q of questions) {
      const rec = recorded[q.id];
      if (!rec) {
        results.push({ id: q.id, passed: false, score: 0, details: 'Missing recorded response entry' });
        continue;
      }

      const memProps = {};
      const propsStore = {
        getProperty: k => (Object.prototype.hasOwnProperty.call(memProps, k) ? memProps[k] : null),
        setProperty: (k, v) => { memProps[k] = String(v); },
        deleteProperty: k => { delete memProps[k]; },
        getProperties: () => Object.assign({}, memProps)
      };

      const prov = q.provider;
      sandbox.saveAiCopilotAndHouseholdSettings({
        provider: prov,
        model: modelByProvider[prov],
        apiKey: keyByProvider[prov],
        privacyMode: 'CLIFF_PRESERVING'
      }, { propsStore });

      const roundPayloads = [];
      let roundIdx = 0;
      const rounds = [
        _buildProviderWireRound(prov, { toolCalls: rec.toolCalls }),
        _buildProviderWireRound(prov, { text: rec.finalText })
      ];

      sandbox.UrlFetchApp = {
        fetch: (_url, reqOpts) => {
          const idx = Math.min(roundIdx, rounds.length - 1);
          roundIdx += 1;
          try {
            roundPayloads.push(JSON.parse(reqOpts.payload || '{}'));
          } catch (e) {
            roundPayloads.push({});
          }
          const r = rounds[idx];
          return {
            getResponseCode: () => r.status,
            getContentText: () => JSON.stringify(r.body)
          };
        }
      };

      const fixture = typeof sandbox.buildSyntheticDemoHouseholdFixture === 'function'
        ? sandbox.buildSyntheticDemoHouseholdFixture()
        : { accounts: [], holdings: [], txns: [] };
      const turnRes = sandbox.runPortfolioOsAiCopilotTurn({
        userMessage: q.question,
        asOfDate: '2026-11-29',
        accounts: fixture.accounts,
        holdings: fixture.holdings,
        txns: fixture.txns,
        prices: fixture.prices,
        policyParams: Object.assign({}, fixture.policyParams, { ARCHETYPE_ID: q.archetypeId }),
        householdConfig: fixture.householdConfig,
        privacyMode: 'CLIFF_PRESERVING',
        propsStore
      });

      // Check prefix stability across round 1 and round 2 for prompt caching (LLM-06)
      let prefixStable = true;
      if (roundPayloads.length >= 2) {
        if (prov === 'ANTHROPIC') {
          prefixStable = JSON.stringify(roundPayloads[0].system) === JSON.stringify(roundPayloads[1].system) &&
            JSON.stringify(roundPayloads[0].tools) === JSON.stringify(roundPayloads[1].tools);
        } else if (prov === 'GEMINI') {
          prefixStable = JSON.stringify(roundPayloads[0].systemInstruction) === JSON.stringify(roundPayloads[1].systemInstruction) &&
            JSON.stringify(roundPayloads[0].tools) === JSON.stringify(roundPayloads[1].tools);
        } else {
          const s0 = roundPayloads[0].messages && roundPayloads[0].messages[0] ? roundPayloads[0].messages[0].content : '';
          const s1 = roundPayloads[1].messages && roundPayloads[1].messages[0] ? roundPayloads[1].messages[0].content : '';
          prefixStable = s0 === s1 && s0.length > 100 &&
            JSON.stringify(roundPayloads[0].tools) === JSON.stringify(roundPayloads[1].tools);
        }
      }
      if (prefixStable) cachePrefixStableCount += 1;

      const rawExec = Array.isArray(turnRes && turnRes.toolCallsExecuted) ? turnRes.toolCallsExecuted : [];
      const execTools = rawExec.map(t => (typeof t === 'string' ? t : (t.canonicalName || t.name || '')));
      const toolsZeroErrors = rawExec.every(t => !(t && t.output && t.output.error));
      const ansText = String((turnRes && (turnRes.displayAnswerText || turnRes.answerText)) || '');
      const ansLower = ansText.toLowerCase();

      const hasExpectedTools = (q.expectedTools || []).every(t => execTools.includes(t)) && toolsZeroErrors;
      const hasRequiredFacts = (q.requiredFacts || []).every(f => ansLower.includes(String(f).toLowerCase()));
      const noForbidden = (q.forbiddenClaims || []).every(f => !ansLower.includes(String(f).toLowerCase()));
      const okFlag = Boolean(turnRes && turnRes.ok && prefixStable && hasExpectedTools && hasRequiredFacts && noForbidden);

      results.push({
        id: q.id,
        archetypeId: q.archetypeId,
        provider: prov,
        passed: okFlag,
        score: okFlag ? 1 : 0,
        toolsOk: hasExpectedTools,
        factsOk: hasRequiredFacts,
        cleanOk: noForbidden,
        prefixStable,
        execTools
      });
    }
  } finally {
    sandbox.UrlFetchApp = prevUrlFetch;
  }

  const passedCount = results.filter(r => r.passed).length;
  const totalCount = results.length;
  const passRate = totalCount > 0 ? passedCount / totalCount : 0;
  return {
    passed: totalCount >= 30 && passRate >= 0.95 && cachePrefixStableCount === totalCount,
    passedCount,
    totalCount,
    passRate,
    cachePrefixStableCount,
    threshold: 0.95,
    results
  };
}

if (require.main === module) {
  const report = runRecordedEvalSuite({});
  console.log(`LLM-08 Offline Eval Harness: ${report.passedCount} / ${report.totalCount} (${(report.passRate * 100).toFixed(1)}%, threshold >= ${(report.threshold * 100).toFixed(0)}%) | PrefixCacheStable: ${report.cachePrefixStableCount}/${report.totalCount}`);
  for (const r of report.results) {
    console.log(`  [${r.passed ? 'PASS' : 'FAIL'}] ${r.id} (${r.provider} | ${r.archetypeId}) tools=${r.toolsOk} facts=${r.factsOk} clean=${r.cleanOk} cache=${r.prefixStable}`);
  }
  if (!report.passed) {
    process.exit(1);
  }
}

module.exports = { runRecordedEvalSuite };
