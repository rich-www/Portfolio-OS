# 06 — AI Wealth Landscape & Architecture Brief (`v3.17.0` — Zero-PII Public Design Reference)

**Purpose:** Distill how Portfolio OS fits alongside the broader AI personal-finance & brokerage-MCP ecosystem, and codify the **"Portfolio OS Brain + Broker MCP Hands"** architectural contract for open-source contributors and agentic coding sessions.

---

## 1. Core Architectural Thesis

General-purpose LLMs (`Claude`, `ChatGPT`, `Gemini`) are weak at personal finance without live account context—and dangerous when asked to do arithmetic on capital-gains taxes, wash-sale windows, or limit-order rounding. Portfolio OS solves both halves by strictly separating responsibilities:

| Layer | Responsibility | Source of Truth |
| :--- | :--- | :--- |
| **Layer 1: Data & Normalization** | Read-only custody sync (SimpleFIN + native custodian CSVs + `latest_household_snapshot.json`), four-bucket cash segregation (`CASH_CONTRIB`, `CASH_SETTLE`, `CASH_P4`, `CASH_EMERG`), and outside net-worth metadata | Google Sheets (`02`–`04`) + private `ScriptProperties` (`LOCAL_HOUSEHOLD_JSON`) |
| **Layer 2: Deterministic "Brain"** | All numbers, dates, `SpecID` lot checks, `Rev. Rul. 2008-5` 61-day wash-sale firewalls, `IRC § 246(c)` holds, limit-collar share rounding, and cited `2026`/`2027` IRS tax packs (`taxpacks/*.json`) | Pure V8 engines (`src/` + `core/engine_registry.js` + `14` read-only MCP tools) |
| **Layer 3: Reasoning & UX** | Intent routing, plain-English explanations, scenario narration, and cash/wave reconciliation Q&A | External Paid Chat (`HouseholdSnapshot_v1`) + Live Local MCP Server (`resources`, `prompts`, `tools`, `mtime` hot-reload) |

---

## 2. Peer Landscape Takeaways (What to Borrow vs. Skip)

| Peer Category | Representative Tools | What Portfolio OS Borrows | Why Off-the-Shelf Peers Cannot Replace Portfolio OS |
| :--- | :--- | :--- | :--- |
| **MCP Data Bridges** | **Truthifi**, **Era**, **Kubera**, Monarch | Clean custodian normalization & diagnostic hygiene before the LLM sees data (`Truthifi`), total net-worth tracking of outside illiquid assets + surplus cashflow (`Kubera`/`Era`), and `resources` + `prompts` on top of read-only MCP | Generic aggregators do not encode cross-spouse/401(k)/IRA 61-day `Identity_Group` wash-sale firewalls, taxable capacity ceilings, or custodian-specific limit collars |
| **Flat-Fee AI Advisors** | **PortfolioPilot**, **Mezzi**, **Origin**, Walnut | Clear per-holding / tax-impact narration | Proprietary macro models conflict with locked user-written IPS weights and act as black boxes relative to auditable spreadsheets + V8 tests |
| **Execution Plumbers & Broker MCPs** | **Schwab Official MCP** *(pilot)*, **SnapTrade** | Strict two-phase human-in-the-loop `"Brain + Hands"` handoff: Portfolio OS produces deterministic tickets + `ticketSha256`; broker MCP verifies live quotes and stages human-confirmed `LIMIT` orders | Single-custodian blind spots (`Schwab` MCP cannot see `Fidelity` HSA/401(k) or spouse accounts), prohibited internal money movement, and asymmetric broker retail API availability |

---

## 3. Custodian Readiness & Practical Account Design (Late 2026 – 2027)

- **Charles Schwab:** Offers OAuth Trader APIs, expanded `7,000+` ETF/stock fractional share support, and an official MCP server pilot (`thinkorswim`-enabled accounts, human-confirmed order staging, zero cash transfers).
- **Fidelity:** No public retail trading API or first-party MCP server; third-party connectivity runs through Akoya/aggregators. SimpleFIN + dropped/pasted Lot CSVs remain essential for exact lot-level cost basis integrity.
- **Two Open-Source Best Practices Built Into Portfolio OS:**
  1. **Whole-Share Limit Orders Protect Large Core Trades:** Fractional ETF orders at many brokerages route as Market orders rather than Limit orders. Keeping `Fractional_ETF_Supported = FALSE` on large core limit-collar accounts preserves `+15/+20 bps` execution protection.
  2. **Standalone `$0`-Fee HSA Pattern:** Custodians with strong API/MCP automation may lack zero-fee standalone HSAs; keeping a low-touch standalone HSA alongside an automated taxable/IRA core gives clean execution without unnecessary wrapper fees or cash-minimum drag.

---

## 4. Dual-MCP `"Brain + Hands"` Execution Contract

When a user connects an MCP client (**Claude Desktop**, **Gemini CLI**, or **Cursor**) to **both** `portfolio-os` (`mcp/portfolio_os_mcp_server.js`) and a future brokerage MCP (`Schwab MCP` / `SnapTrade`):

1. **Pull Deterministic Tickets From Portfolio OS First:** Invoke `get_today` plus `preview_buy_tickets` / `preview_staged_waves`, or use the built-in MCP prompt `stage_with_broker_mcp`.
2. **Never Bypass Engine Locks:** If `conductor.state === 'RESOLVE_BLOCKER_FIRST'` or a ticker carries a `61d Wash Lock` / `PHASE4_BLACKOUT`, stop and direct the user back to Google Sheets `⚡ Today`.
3. **Never Recalculate Policy Math in the Broker MCP:** Only pass engine-produced symbol, quantity, `LIMIT` price, and `SPECIFIC_LOT` flags; verify live `Ask - Bid` spread against the collar before staging.
4. **Always Require Human Approval & Zero Autonomous Cash Sweeps:** Every staged order requires an explicit click in the broker confirmation UI; internal cash transfers and money-market redemptions remain deliberate manual prep steps.
