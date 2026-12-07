---
name: Statutory Tax Pack Annual Update
about: Propose an annual tax pack update (e.g. taxpacks/2027.json) with IRS Rev. Proc. citations.
title: "[TaxPack YYYY]: Annual IRS Threshold & Cap Update"
labels: tax-pack
---

## Tax Year
- **Target Year:** `YYYY` (e.g., `2027`)

## Required IRS / Official Citations (`validateTaxPackWithCitations`)
- **Standard Deduction & Ordinary/LTCG Brackets:** `IRS Rev. Proc. ...`
- **Retirement Caps (§ 402(g), § 415(c), HSA, QCD):** `IRS Notice ...`
- **ACA FPL / Medicare IRMAA Tiers:** `HHS / CMS Notice ...`

## Verification
- [ ] Passed `validateTaxPackWithCitations()` (`>= 4` cited authorities)
- [ ] Passed `node tests/run_headless_ci.js`
