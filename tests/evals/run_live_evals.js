#!/usr/bin/env node
/**
 * LLM-08: Manual Live-Provider Eval Script (NEVER run in CI).
 * Usage: node tests/evals/run_live_evals.js --provider gemini --model gemini-2.5-flash --limit 5
 */
const fs = require('fs');
const path = require('path');

async function main() {
  const args = process.argv.slice(2);
  const getArg = (flag, fallback) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
  };
  const providerRaw = String(getArg('--provider', 'GEMINI')).trim().toUpperCase();
  const providerMap = { CLAUDE: 'ANTHROPIC', ANTHROPIC: 'ANTHROPIC', GEMINI: 'GEMINI', OPENAI: 'OPENAI', CHATGPT: 'OPENAI', OPENROUTER: 'OPENROUTER_COMPAT', OPENROUTER_COMPAT: 'OPENROUTER_COMPAT', XAI: 'OPENROUTER_COMPAT' };
  const provider = providerMap[providerRaw] || 'GEMINI';
  const model = getArg('--model', '');
  const limit = Math.max(1, parseInt(getArg('--limit', '5'), 10) || 5);
  const envKeyMap = {
    ANTHROPIC: process.env.ANTHROPIC_API_KEY,
    GEMINI: process.env.GEMINI_API_KEY,
    OPENAI: process.env.OPENAI_API_KEY,
    OPENROUTER_COMPAT: process.env.OPENROUTER_API_KEY || process.env.XAI_API_KEY
  };
  const apiKey = getArg('--api-key', envKeyMap[provider] || '');
  if (!apiKey) {
    console.error(`Missing API key for ${provider}. Pass --api-key or set the corresponding environment variable.`);
    process.exit(1);
  }

  const rootDir = path.resolve(__dirname, '..', '..');
  const { loadCore } = require(path.join(rootDir, 'core', 'load_core.js'));
  const { sandbox } = loadCore({ rootDir });
  const questions = JSON.parse(fs.readFileSync(path.join(__dirname, 'golden_questions.json'), 'utf8')).slice(0, limit);

  const memProps = {};
  const propsStore = {
    getProperty: k => (Object.prototype.hasOwnProperty.call(memProps, k) ? memProps[k] : null),
    setProperty: (k, v) => { memProps[k] = String(v); },
    deleteProperty: k => { delete memProps[k]; },
    getProperties: () => Object.assign({}, memProps)
  };
  sandbox.saveAiCopilotAndHouseholdSettings({ provider, model, apiKey, privacyMode: 'CLIFF_PRESERVING' }, { propsStore });

  // Note: Apps Script UrlFetchApp.fetch is synchronous; manual live script pre-notes sync bridge limit under pure Node fetch
  if (typeof sandbox.UrlFetchApp === 'undefined') {
    console.error('Live runner requires Apps Script sync UrlFetchApp bridge or local HTTP sync wrapper.');
    process.exit(1);
  }

  const fixture = sandbox.buildSyntheticDemoHouseholdFixture();
  let passed = 0;
  for (const q of questions) {
    const res = sandbox.runPortfolioOsAiCopilotTurn({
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
    const txt = String((res && (res.displayAnswerText || res.answerText)) || '').toLowerCase();
    const ok = Boolean(res && res.ok && (q.requiredFacts || []).every(f => txt.includes(String(f).toLowerCase())) && (q.forbiddenClaims || []).every(f => !txt.includes(String(f).toLowerCase())));
    if (ok) passed += 1;
    console.log(`[${ok ? 'PASS' : 'FAIL'}] ${q.id}: ${res && res.error ? res.error : txt.slice(0, 80)}`);
  }
  console.log(`Live Eval Summary (${provider}): ${passed} / ${questions.length}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
