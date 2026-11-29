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

function main() {
  const { cmd, flags } = parseArgs(process.argv);
  if (flags.help || flags.h) {
    process.stdout.write(
      'Portfolio OS Headless CLI (OSS-07)\n' +
      'Commands:\n' +
      '  tickets --household <file.json> [--asof YYYY-MM-DD] [--cash <amount>]\n'
    );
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

  const rootDir = path.resolve(__dirname, '..');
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

module.exports = { parseArgs, parseCashFlag, main };
