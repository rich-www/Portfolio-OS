## Summary
- Describe the enhancement, bug fix, tax-pack update, or custodian adapter added.

## Verification Checklist
- [ ] Rebuilt single-file bundle: `pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/build_bundle.ps1` (`0` duplicate functions, brace balance = `0`)
- [ ] Headless V8 Suite & Zero-PII Gate passed: `node tests/run_headless_ci.js` (`100` Core + `12` Ingestion tests)
- [ ] Repo-Wide Zero-PII Audit passed: `pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/audit_zero_pii_repo.ps1`
- [ ] Pure functions preserve `!__POS_UNIT_TEST_ISOLATION__` guards and integer cent arithmetic (`toCents` / `fromCents`)
- [ ] Zero real SimpleFIN `ACT-...` UUIDs, unmasked account numbers, credentials, or private Sheet/Drive IDs committed
