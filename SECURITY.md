# Security & Privacy Policy

## Security Architecture

**Portfolio OS** is designed with a **zero-trust, client-owned perimeter**:

1. **Zero Brokerage Trade Credentials:** Portfolio OS never stores or requests write-capable brokerage API keys, passwords, or OAuth execution tokens. All trade recommendations are human-reviewed and placed manually inside your brokerage portal.
2. **Credential & Household Isolation:**
   - Read-only SimpleFIN Bridge tokens (`SIMPLEFIN_ACCESS_URL`), Google Drive folder IDs, and optional private household mappings (`LOCAL_HOUSEHOLD_JSON`) live strictly in Google Apps Script **`ScriptProperties`** or private **git-ignored** files (`local/`).
   - No secrets are ever written to worksheet cells, logs, backups (`ENH-B7`), debug exports (`Menu #16`), or HTML email notifications.
3. **Zero-PII Outbound Reporting:**
   - All emails, Tab 09 instructions, CPA tax packs (`Menu #23`), Continuity Runbooks (`Menu #19`), Action Cockpit sidebars (`ENH-E2`), and weekly JSON Drive snapshots mask account numbers (`...XXXX` / `****XXXX`) and strip raw identifiers verified by `scanForPiiLeaks()`.

---

## Reporting a Vulnerability or PII Exposure

If you discover a security issue, credential handling flaw, or Zero-PII sanitizer bypass:
1. **Do NOT post real account numbers, SimpleFIN URLs, or tax lots in a public GitHub issue.**
2. Open a private [GitHub Security Advisory](https://github.com/rich-www/Portfolio-OS/security/advisories/new) (or strip all personal values using `Menu #16` before submitting a report).
3. Include engine version (`CONFIG.VERSION`), anonymized steps to reproduce, and sanitized output where `scanForPiiLeaks()` flagged a failure.
