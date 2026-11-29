#!/usr/bin/env node
/**
 * Portfolio Operating System — Shared Node VM Sandbox Helper (R39-01)
 * Safely evaluates lexical const/let bindings inside a Node vm context without
 * relying on properties attached to the global sandbox object.
 */

const vm = require('vm');

function readSandboxGlobal(sandbox, expression) {
  if (!sandbox || typeof expression !== 'string' || !expression.trim()) {
    throw new Error('readSandboxGlobal requires a valid vm sandbox and expression string.');
  }
  return vm.runInContext(expression, sandbox);
}

module.exports = { readSandboxGlobal };
