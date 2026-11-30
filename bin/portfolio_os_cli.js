#!/usr/bin/env node
/**
 * Portfolio Operating System — Headless CLI Entrypoint (OSS-07)
 * Generates deterministic limit-order TicketBundles from pure JSON household fixtures.
 *
 * Usage:
 *   node bin/portfolio_os_cli.js tickets --household fixtures/golden/BOGLEHEAD_3_FUND/baseline.json --asof 2026-12-17
 */

const fs = require('fs');
const path = require('path');
const { loadCore } = require('../core/load_core');

function parseArgs(argv) {
  const args = argv.slice(2);
  const cmd = args[0] && !args[0].startsWith('--') ? args[0] : 'tickets';
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }
  return { cmd, flags };
}

function parseCashFlag(rawValue, fallbackValue) {
  if (rawValue === undefined) {
    return fallbackValue !== undefined ? fallbackValue : 3500;
  }
  if (typeof rawValue === 'boolean' || String(rawValue).trim() === '') {
    throw new Error('Invalid --cash value: expected a non-negative finite number (e.g. --cash 3500).');
  }
  const s = String(rawValue).trim();
  const parsed = Number(s);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Invalid --cash value "${s}": must be a non-negative finite number.`);
  }
  return parsed;
}

function runCliValidationCommand(cmd, flags, rootDir) {
  const f = flags || {};
  const core = loadCore({ rootDir, ignoreLocalHouseholdConfig: true });

  if (cmd === 'validate-taxpack') {
    const taxpackDir = path.join(rootDir, 'taxpacks');
    const targetFiles = f.file
      ? [path.resolve(process.cwd(), String(f.file))]
      : fs.readdirSync(taxpackDir).filter(n => n.endsWith('.json')).sort().map(n => path.join(taxpackDir, n));
    const validator = core.evaluate('validateTaxPackWithCitations');
    const checked = [];
    const errors = [];
    for (const filePath of targetFiles) {
      const packObj = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const res = typeof validator === 'function' ? validator(packObj) : { valid: false, errors: ['Validator unavailable'] };
      const dc = core.runtime && core.runtime.validateContract ? core.runtime.validateContract('TaxPack', packObj) : { valid: true, errors: [] };
      const stateCount = Object.keys(packObj.states || {}).length;
      if (!res.valid || !dc.valid || stateCount !== 51) {
        errors.push(`${path.basename(filePath)}: ${(res.errors || []).concat(dc.errors || []).join('; ')} (states=${stateCount})`);
      } else {
        checked.push({ file: path.basename(filePath), packId: packObj.packId, taxYear: packObj.taxYear, stateCount });
      }
    }
    return { ok: errors.length === 0 && checked.length > 0, command: cmd, checked, errors };
  }

  if (cmd === 'validate-concepts') {
    const getLib = core.evaluate('getConceptLibrary');
    const valCard = core.evaluate('validateConceptLibraryCard');
    const getReg = core.evaluate('getPortfolioOsEngineRegistry');
    const lib = typeof getLib === 'function' ? getLib() : { count: 0, cards: [] };
    const reg = typeof getReg === 'function' ? getReg() : [];
    const cardErrors = [];
    for (const c of (lib.cards || [])) {
      const cid = c.id || c.conceptId;
      const v = typeof valCard === 'function' ? valCard(c) : { valid: true, errors: [] };
      if (!v.valid) cardErrors.push(`${cid}: ${v.errors.join(', ')}`);
    }
    const cardSet = new Set((lib.cards || []).map(c => c.id || c.conceptId));
    const missingFromReg = [];
    for (const r of reg) {
      for (const cid of (r.conceptIds || [])) {
        if (!cardSet.has(cid)) missingFromReg.push(`${r.name}->${cid}`);
      }
    }
    return {
      ok: (lib.count || 0) >= 40 && cardErrors.length === 0 && missingFromReg.length === 0,
      command: cmd,
      conceptCount: lib.count || 0,
      registryTools: reg.length,
      errors: cardErrors.concat(missingFromReg.map(m => `Missing registry conceptId: ${m}`))
    };
  }

  if (cmd === 'validate-evals') {
    const { runRecordedEvalSuite } = require(path.join(rootDir, 'tests', 'evals', 'run_evals.js'));
    const report = runRecordedEvalSuite({ sandbox: core.sandbox, rootDir });
    return {
      ok: Boolean(report && report.passed && report.zeroPiiCleanCount === report.totalCount),
      command: cmd,
      passedCount: report ? report.passedCount : 0,
      totalCount: report ? report.totalCount : 0,
      passRate: report ? report.passRate : 0,
      zeroPiiCleanCount: report ? report.zeroPiiCleanCount : 0,
      errors: report && !report.passed ? ['Eval suite below pass threshold'] : []
    };
  }

  if (cmd === 'validate-all') {
    const tp = runCliValidationCommand('validate-taxpack', f, rootDir);
    const cl = runCliValidationCommand('validate-concepts', f, rootDir);
    const ev = runCliValidationCommand('validate-evals', f, rootDir);
    const schemaPath = path.join(rootDir, 'schemas', 'domain_contracts.schema.json');
    const schemaJson = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    const defKeys = Object.keys(schemaJson.$defs || {});
    const rtKeys = Object.keys((core.runtime && core.runtime.contracts) || {});
    const missingContracts = defKeys.filter(k => !rtKeys.includes(k));
    const ok = Boolean(tp.ok && cl.ok && ev.ok && defKeys.length >= 14 && missingContracts.length === 0);
    return {
      ok,
      command: cmd,
      engineVersion: core.engineVersion,
      contractsCount: defKeys.length,
      missingContracts,
      taxpacks: tp,
      concepts: cl,
      evals: ev,
      errors: [].concat(tp.errors || [], cl.errors || [], ev.errors || [], missingContracts.map(k => `Missing runtime contract: ${k}`))
    };
  }

  return { ok: false, command: cmd, errors: [`Unknown validation command: ${cmd}`] };
}

function main() {
  const { cmd, flags } = parseArgs(process.argv);
  if (flags.help || flags.h) {
    process.stdout.write(
      'Portfolio OS Headless CLI (OSS-07 / LLM-18)\n' +
      'Commands:\n' +
      '  tickets --household <file.json> [--asof YYYY-MM-DD] [--cash <amount>]\n' +
      '  validate-taxpack [--file <taxpacks/YYYY.json>]\n' +
      '  validate-concepts\n' +
      '  validate-evals\n' +
      '  validate-all\n'
    );
    return;
  }

  const rootDir = path.resolve(__dirname, '..');
  if (['validate-taxpack', 'validate-concepts', 'validate-evals', 'validate-all'].includes(cmd)) {
    const out = runCliValidationCommand(cmd, flags, rootDir);
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
    if (!out.ok) process.exit(1);
    return;
  }

  if (cmd !== 'tickets') {
    process.stderr.write(`Unknown command: ${cmd}. Use --help for usage.\n`);
    process.exit(1);
  }

  let deployableCash;
  try {
    deployableCash = parseCashFlag(flags.cash, undefined);
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
    return;
  }

  const core = loadCore({ rootDir });
  let fixture = {};
  if (flags.household) {
    const absPath = path.resolve(process.cwd(), String(flags.household));
    fixture = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  }

  const asOfDate = flags.asof ? String(flags.asof) : (fixture.asOfDate || '2026-12-17');
  if (flags.cash === undefined) {
    deployableCash = fixture.depositAmount !== undefined ? Number(fixture.depositAmount) : 3500;
  }
  const bundle = core.runtime.generateTickets(Object.assign({}, fixture, {
    asOfDate,
    deployableCash
  }));

  process.stdout.write(JSON.stringify({
    engineVersion: core.engineVersion,
    asOfDate: bundle.asOfDate,
    targetAccount: bundle.targetAccount,
    orderCount: bundle.orderCount,
    orderSummary: bundle.orderSummary,
    totalAllocated: bundle.totalAllocated,
    residualCash: bundle.residualCash,
    ticketSha256: bundle.ticketSha256,
    contractValidation: bundle.contractValidation
  }, null, 2) + '\n');
}

if (require.main === module) {
  main();
}

module.exports = { parseArgs, parseCashFlag, runCliValidationCommand, main };
