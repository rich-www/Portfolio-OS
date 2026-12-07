#!/usr/bin/env node
/**
 * Portfolio Operating System — Headless Core Runtime Loader (OSS-07)
 * Loads pure domain engine files into an isolated Node VM without any dependency
 * on Apps Script globals. Intended for Node CI, CLI, and MCP adapters.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readSandboxGlobal } = require('../mcp/vm_sandbox_helper');

function loadCore(options) {
  const opts = options || {};
  const rootDir = opts.rootDir || path.resolve(__dirname, '..');
  const srcDir = path.join(rootDir, 'src');
  if (!fs.existsSync(srcDir)) {
    throw new Error(`Missing src directory at: ${srcDir}`);
  }

  const srcFiles = fs.readdirSync(srcDir)
    .filter(f => f.endsWith('.js'))
    .sort();

  const registryPath = path.join(rootDir, 'core', 'engine_registry.js');
  const conceptLibPath = path.join(rootDir, 'core', 'concept_library.js');
  // Optional private household overlay (private repo only; never present in the public export).
  // Skipped when callers ask for a pure reference engine (ignoreLocalHouseholdConfig / ignorePrivateOverlay
  // or POS_IGNORE_LOCAL_HOUSEHOLD=1), so CI can exercise the public REFERENCE schedule too.
  const skipPrivateOverlay = Boolean(opts.ignorePrivateOverlay || opts.ignoreLocalHouseholdConfig || process.env.POS_IGNORE_LOCAL_HOUSEHOLD === '1');
  const privateDir = path.join(rootDir, 'private');
  const privateOverlayFiles = (!skipPrivateOverlay && fs.existsSync(privateDir))
    ? fs.readdirSync(privateDir).filter(f => f.endsWith('.js')).sort()
    : [];
  const orderedContents = [];
  for (const f of srcFiles) {
    orderedContents.push(fs.readFileSync(path.join(srcDir, f), 'utf8'));
    if (f === '00_Config.js') {
      if (fs.existsSync(registryPath)) {
        orderedContents.push(fs.readFileSync(registryPath, 'utf8'));
      }
      if (fs.existsSync(conceptLibPath)) {
        orderedContents.push(fs.readFileSync(conceptLibPath, 'utf8'));
      }
      for (const pf of privateOverlayFiles) {
        orderedContents.push(fs.readFileSync(path.join(privateDir, pf), 'utf8'));
      }
    }
  }
  const concatenated = orderedContents.join('\n\n');

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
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
    Intl,
    Buffer,
    setTimeout,
    clearTimeout
  };

  vm.createContext(sandbox);
  vm.runInContext(concatenated, sandbox);

  const ignoreLocalHousehold = Boolean(opts.ignoreLocalHouseholdConfig || process.env.POS_IGNORE_LOCAL_HOUSEHOLD === '1');
  const localCfgPath = opts.householdConfigPath
    ? path.resolve(String(opts.householdConfigPath))
    : path.join(rootDir, 'household.config.json');
  if (!ignoreLocalHousehold && fs.existsSync(localCfgPath)) {
    try {
      const parsedLocal = JSON.parse(fs.readFileSync(localCfgPath, 'utf8'));
      if (parsedLocal && typeof parsedLocal === 'object') {
        sandbox.LOCAL_HOUSEHOLD_OVERRIDE = parsedLocal;
      }
    } catch (err) {
      throw new Error(`Invalid local household config at ${localCfgPath}: ${err.message}`);
    }
  }

  const engineVersion = readSandboxGlobal(sandbox, 'CONFIG.VERSION');
  const schemaVersion = readSandboxGlobal(sandbox, 'CONFIG.SCHEMA_VERSION');
  const runtimeFactory = readSandboxGlobal(sandbox, 'createPortfolioOsCoreRuntime');
  const runtime = typeof runtimeFactory === 'function' ? runtimeFactory(opts.ports || {}) : null;

  return {
    sandbox,
    runtime,
    engineVersion,
    schemaVersion,
    loadedFiles: srcFiles,
    privateOverlayFiles,
    evaluate(expr) {
      return readSandboxGlobal(sandbox, expr);
    }
  };
}

module.exports = { loadCore };
