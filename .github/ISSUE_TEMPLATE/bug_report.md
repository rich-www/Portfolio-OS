---
name: Bug Report (Zero-PII Debug Bundle Required)
about: Report a calculation mismatch, UI bug, or CSV parser issue using a sanitized Menu #16 debug export.
title: "[Bug]: "
labels: bug
---

## ⚠️ Privacy Checklist (Required Before Submitting)
- [ ] I did **NOT** paste any raw brokerage account numbers, SimpleFIN `ACT-...` UUIDs, emails, SSNs, or private Google Sheet URLs.
- [ ] Any attached snapshot came from **Portfolio OS -> ⚙️ Setup, Continuity & QA -> `16. Export Sanitized Debug Bundle (Zero-PII OSS-03)`** (or synthetic demo mode).

## Environment
- **Portfolio OS Version (`CONFIG.VERSION`):** e.g., `v3.2.0`
- **Custodian(s) Involved:** e.g., Fidelity / Schwab / Vanguard / IBKR
- **Policy Archetype:** Reference 8-ETF Factor / 3-Fund Boglehead / Custom

## What Happened?
Describe the unexpected calculation, banner, or menu error.

## Expected Behavior
Describe what IPS policy or statutory rule expected instead.

## Sanitized Debug JSON / Test Output
Paste sanitized JSON from `Menu #16` or Acceptance Test output (`T1-T100` / `I-1 to I-12`) here.
