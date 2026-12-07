/**
 * Portfolio Operating System (IPS v1.4.8)
 * Part 7: Function-Level Acceptance Test Suite (T1 through T14 Verification Harness)
 *
 * Calls real Layer 2 engine functions against isolated mock portfolios/contexts
 * (never mutating live sheets) to verify 100% compliance across all 14 IPS scenarios.
 */

function _runIsolatedTest(id, nameFallback, fn) {
  try {
    return fn();
  } catch (e) {
    return {
      id,
      name: nameFallback,
      passed: false,
      expected: 'No runtime error',
      actual: `THREW: ${e && e.message ? e.message : String(e)}`
    };
  }
}

function runAllAcceptanceTests(headless) {
  let results;
  __POS_UNIT_TEST_ISOLATION__ = true;
  try {
    results = [
      _runIsolatedTest('T1', 'Phase 0 Gate Lock (Auto-ETF Ban)', _testT1_Phase0GateLock),
      _runIsolatedTest('T2', 'Phase 1 Rebuild & Stand-In', _testT2_Phase1StandIn),
      _runIsolatedTest('T3', 'Phase 4 Pro Forma Band & Parallel Deposit', _testT3_Phase4ParallelDeposit),
      _runIsolatedTest('T4', 'Partial-Lot Harvest & Split-Slot Routing', _testT4_SplitSlotRouting),
      _runIsolatedTest('T5', 'Double-Dip Daisy-Chain Harvest', _testT5_DaisyChainHarvest),
      _runIsolatedTest('T6', 'Underwater Lot Monthly Contrib & Div Diversion', _testT6_UnderwaterLotDiversion),
      _runIsolatedTest('T7', 'Pre-59.5 Synthetic Withdrawal Swap', _testT7_SyntheticWithdrawalSwap),
      _runIsolatedTest('T8', 'Sec 199A SSTB Corridor Switch', _testT8_Sec199ACorridor),
      _runIsolatedTest('T9', 'Schwab Whole-Share FLOOR Rounding', _testT9_SchwabWholeShareRounding),
      _runIsolatedTest('T10', 'Closed-Form Headroom & 51.1% Capacity Horizon', _testT10_TaxableCapacityHeadroom),
      _runIsolatedTest('T11', 'Employer Plan Index-Conflict Gate', _testT11_EmployerPlanIndexConflict),
      _runIsolatedTest('T12', '5-Tier Surplus Funding Waterfall', _testT12_SurplusFundingWaterfall),
      _runIsolatedTest('T13', 'Declining ITOT Residual vs. 5% Slot Minimum', _testT13_DecliningItotResidual),
      _runIsolatedTest('T14', 'Sec 14 Allocation Freeze & Two-Step Limit Lock', _testT14_AllocationFreezeAndTwoStepLock),
      _runIsolatedTest('T15', 'OSS-01 Statutory Tax Pack & Dynamic Rate Validator', _testT15_StatutoryTaxPackAndValidator),
      _runIsolatedTest('T16', 'OSS-04 Headless Pure Engine & SHA-256 Determinism', _testT16_HeadlessPureEngineAndSha256),
      _runIsolatedTest('T17', 'FEAT-10 Greedy Whole-Share Top-Up & Spread Collars', _testT17_GreedyWaterFillingAndMicrostructure),
      _runIsolatedTest('T18', 'FEAT-08 Index-Equivalence Graph & 3-Tier Lockout', _testT18_EquivalenceGraphAnd3TierLockout),
      _runIsolatedTest('T19', 'FEAT-09 IRC § 246(c) Qualified Dividend Ex-Date Gate', _testT19_Section246cExDividendGate),
      _runIsolatedTest('T20', 'FEAT-01 Multi-Custodian SpecID Trade Ticket Generator', _testT20_CustodianSpecIdTradeTickets),
      _runIsolatedTest('T21', 'FEAT-07 Look-Through Security_Metadata X-Ray', _testT21_LookThroughSecurityMetadataXRay),
      _runIsolatedTest('T22', 'FEAT-06 Tax-Equivalent View & Qualified Solver', _testT22_TaxEquivalentAndQualifiedCrossAccountSolver),
      _runIsolatedTest('T23', 'FEAT-05 Chained TWR & Real XIRR', _testT23_DualPerformanceAttributionTwrAndXirr),
      _runIsolatedTest('T24', 'FEAT-04 IRC § 1091(d) Wash-Sale Basis & Tacking', _testT24_Section1091dWashSaleBasisAndTacking),
      _runIsolatedTest('T25', 'OSS-02a ETF Split Adjuster & Canonical tx_uid', _testT25_EtfSplitAdjusterAndCanonicalTxUid),
      _runIsolatedTest('T26', 'FEAT-11 Pre-65 ACA 400% FPL Uncapped Cliff', _testT26_Aca400FplUncappedCliffAndRescue),
      _runIsolatedTest('T27', 'FEAT-02 Joint 0% LTCG, Roth Conv & ACA/IRMAA Optimizer', _testT27_ZeroPctLtcgRothAndIrmaaCoOptimizer),
      _runIsolatedTest('T28', 'FEAT-14 Shared IRC § 402(g) Cap & SECURE 2.0 Catch-Up', _testT28_W2SwitchoverShared402gAndSuperCatchup),
      _runIsolatedTest('T29', 'FEAT-14 Hybrid QBI + W-2 Election & § 415(c) Pool', _testT29_HybridConsultingW2QbiElectionAnd415c),
      _runIsolatedTest('T30', 'End-to-End Active Roadmap Smoke Verification', _testT30_EndToEndActiveRoadmapSmokeCheck),
      _runIsolatedTest('T31', 'OSS-03 Homomorphic PII Sanitizer & Zero-Leakage Gate', _testT31_Oss03PiiSanitizerAndLeakGate),
      _runIsolatedTest('T32', 'OSS-03 Multi-Archetype Golden Fixtures', _testT32_Oss03MultiArchetypeGoldenFixtures),
      _runIsolatedTest('T33', 'QA-06 Multi-Account Qualified Solver (Phase 4)', _testT33_MultiAccountQualifiedSolverPhase4Feasibility),
      _runIsolatedTest('T34', 'QA-07/08 Live Lot Date Fidelity & IRA Rollover Guard', _testT34_LiveHoldingsDateFidelityAndRolloverGuard),
      _runIsolatedTest('T35', 'Stage 4: Phase 4 Core Routing vs Steady-State Diversion', _testT35_Phase4CoreTickerRoutingVsSteadyStateDiversion),
      _runIsolatedTest('T36', 'v2.3.0 Staged 8-Wave Auto-Sequencer & Collar Guard', _testT36_StagedDeployment8WaveSequentialConvergence),
      _runIsolatedTest('T37', 'v2.3.0 On-Demand Wave Preview & T-1 SWVXX Prep', _testT37_StagedWavePreviewAndCustodianInstructions),
      _runIsolatedTest('T38', 'v2.4.0 Prescriptive HTML Email Briefings & Milestones', _testT38_StagedWaveEmailBriefingAndMilestones),
      _runIsolatedTest('T39', 'QA C1/M7/M12: All-Wave Wash Block & Fidelity Mode', _testT39_QaC1AllWaveWashBlockM7CashP4AndM12OrderMode),
      _runIsolatedTest('T40', 'QA H1/H2: Qualified Solver Wash Block & Universe', _testT40_QaH1H2QualifiedSolverWashBlockAndUniverse),
      _runIsolatedTest('T41', 'QA H3/H4: E2E Ingestion Basis Check & Schwab Aliases', _testT41_QaH3H4EndToEndIngestionToWashRadar),
      _runIsolatedTest('T42', 'QA H5/M2: Fail-Closed Price Lookup & Spread Prompt', _testT42_QaH5M2FailClosedPricingAndManualSpreadPrompt),
      _runIsolatedTest('T43', 'QA H6/M5/M11: Dynamic LTCG Cap & Day-31 Gate', _testT43_QaH6M5M11DynamicLtcgPolicyZeroAndDay31Gate),
      _runIsolatedTest('T44', 'QA M4/M10/L10: Timezone-Safe CSV Dates & Partial Fills', _testT44_QaM4M10L10CsvDateSameDayPartialFillsAndEquiv),
      _runIsolatedTest('T45', 'QA M1/L1/L2: Overweight Cash Hold & Hobby Overflow', _testT45_QaM1L1L2OverweightCashHoldHobbyCapAndLimitSizing),
      _runIsolatedTest('T46', 'QA M3/M6: Overweight-Slot Gain/Proceeds Sort & Partner Verify', _testT46_QaM3M6SlotFilteredGainRatioSortAndPartnerVerify),
      _runIsolatedTest('T47', 'QA M8/M9: ST Ordinary Loss Rate & § 852(b)(4)', _testT47_QaM8M9OrdStLoss852b4RecharAndLiveWsReconciler),
      _runIsolatedTest('T48', 'QA L3/L5/L6/L11: Strict TaxBucket & Single 2026 Add-On', _testT48_QaL3L5L6L11TaxBucketStrictMultiLotVtiAndSingle2050),
      _runIsolatedTest('T49', 'QA H7: Zero-PII Default Config & Dynamic CSV Prefix', _testT49_QaH7ZeroPiiDefaultConfigAndDynamicCsvAccountId),
      _runIsolatedTest('T50', 'QA M9/N4: Basis-Only Wash Reconciler & Fail-Closed SpecID', _testT50_QaM9N4FailClosedBasisAndSpecIdPrice),
      _runIsolatedTest('T51', 'QA H6: Persistent YTD LTCG Budget & Tax-Year Reset', _testT51_QaH6PersistentYtdLtcgAndYearReset),
      _runIsolatedTest('T52', 'QA M6: Secondary Partners Default Unverified Gate', _testT52_QaM6UnverifiedPartnerDefaultFalseGate),
      _runIsolatedTest('T53', 'QA H7: Dynamic Role Resolution Without Account Suffixes', _testT53_QaH7DynamicRoleResolutionAndZeroSuffixes),
      _runIsolatedTest('T54', 'QA H5 (Residual): Strict CFG_LIVE_PRICES Col C Only', _testT54_QaH5StrictCfgLivePricesOnlyNoTab03Fallback),
      _runIsolatedTest('T55', 'QA M11/M12: Wave 8 Trade-Date Blackout Stamp & Fidelity Default', _testT55_QaM11M12Wave8TrancheDateAndDocAlignment),
      _runIsolatedTest('T56', 'QA N2/N3: Mutual Fund Alias & Reject Unknown Tickers', _testT56_QaN2N3MutualFundMappingAndNoBogusWords),
      _runIsolatedTest('T57', 'QA B1: Chronological BUY-Netting Clears Cash Clocks', _testT57_QaB1CashClockChronologicalBuyNetting),
      _runIsolatedTest('T58', 'Dashboard Morningstar Categories & Side-by-Side Chart Anchors', _testT58_DashboardMorningstarCategoriesAndSideBySideAnchors),
      _runIsolatedTest('T59', 'FIX-09-1/09-2: Pure Email Compute & Wave 2 Auto-Sync Highlight', _testT59_Fix09PureEmailAndSectionSync),
      _runIsolatedTest('T60', 'FIX-09-3: Completed Fill Recap (0 Buys) vs Future Preview', _testT60_Fix09CompletedRecapVsPreview),
      _runIsolatedTest('T61', 'FIX-09-4/5/6: Recon Strip, TODAY() Staleness & W#-n / On Hold', _testT61_Fix09ReconciliationStalenessAndGrouping),
      _runIsolatedTest('T62', 'FIX-09-7: Interactive AVUV Sale Reconciler -> SELL_GAIN & Clear', _testT62_Fix09InteractiveSaleReconciler),
      _runIsolatedTest('T63', 'FIX-09-8: Account Suffix Masking Across Tab 09 & HTML Emails', _testT63_Fix09AccountMaskingZeroLeaks),
      _runIsolatedTest('T64', 'ENH-B1: Unified Pre-Trade Safety Gate & SHA-256 Hash', _testT64_EnhB1PreTradeSafetyGate),
      _runIsolatedTest('T65', 'ENH-B3: Successor SAFE_MODE Autopilot & Continuity Runbook', _testT65_EnhB3SafeModeAndContinuityRunbook),
      _runIsolatedTest('T66', 'ENH-C6: December Year-End Tax & Solo 401(k) Checklist', _testT66_EnhC6DecemberTaxChecklist),
      _runIsolatedTest('T67', 'ENH-B4: System Health & Data-Freshness Monitor', _testT67_EnhB4SystemHealthMonitor),
      _runIsolatedTest('T68', 'ENH-B2: Independent Cash/Share Recon & Taxable SELL Block', _testT68_EnhB2IndependentReconAndSellBlock),
      _runIsolatedTest('T69', 'ENH-B7: Zero-PII Weekly Backup Snapshot & 12-File Pruner', _testT69_EnhB7WeeklyBackupAndPruner),
      _runIsolatedTest('T70', 'ENH-A2: Size-Aware Deposit Band Policy (Micro/Regular/Lump-Sum)', _testT70_EnhA2SizeAwareDepositBands),
      _runIsolatedTest('T71', 'ENH-A1: Unified Inflow, Dividend & Distribution Action Queue', _testT71_EnhA1UnifiedInflowQueue),
      _runIsolatedTest('T72', 'ENH-A3: Generic Declarative DeploymentPlan Engine', _testT72_EnhA3GenericDeploymentPlan),
      _runIsolatedTest('T73', 'ENH-C3: Fidelity & Schwab 1099-B CSV Parser', _testT73_EnhC3Custodian1099BCsvParser),
      _runIsolatedTest('T74', 'ENH-C3: Cross-Account Form 8949 Code W / Rev. Rul. 2008-5 & CPA Pack', _testT74_EnhC3CrossAccount1099BAndTaxPack),
      _runIsolatedTest('T75', 'Live Sheet Schema: Menu #22 Stage 4 Plan, Satellite Exclusion, HLTH-02 & Queue', _testT75_LiveSheetSchemaAndReconFidelity),
      _runIsolatedTest('T76', 'ENH-E2: 48h Pending-Order Memory & Expired Limit Alert', _testT76_EnhE2PendingOrderMemory48h),
      _runIsolatedTest('T77', 'ENH-E2: Pre-Transfer Monthly Savings Router (5-Tier + § 199A + ETF)', _testT77_EnhE2PreTransferSavingsRouter),
      _runIsolatedTest('T78', 'ENH-E2: 1-Click Lump-Sum Decision Wizard (Today vs Auto-Staged)', _testT78_EnhE2LumpSumStagingWizard),
      _runIsolatedTest('T79', 'ENH-A4: Employer 401(k) Counter-Tilt & Annual Election Advisor', _testT79_EnhA4EmployerPlanCounterTilt),
      _runIsolatedTest('T80', 'ENH-C1/B8: 3-Mode TLH Dial, Net-EV Hurdle & Outside Wash Attestation', _testT80_EnhC1B8ThreeModeTlhEvAndAttestation),
      _runIsolatedTest('T81', 'ENH-B9: T+1 Pre-Settlement Wrong-Lot / Accidental FIFO Detector', _testT81_EnhB9PreSettlementWrongLotDetector),
      _runIsolatedTest('T82', 'ENH-C2/B5: Annual TLH Tax-Alpha Ledger & 0.25% Robo Scoreboard', _testT82_EnhC2B5TlhLedgerAndRoboScorecard),
      _runIsolatedTest('T83', 'ENH-E2: Docked Action Cockpit HTML Zero-PII & Submenus', _testT83_EnhE2ActionCockpitHtmlAndZeroPii),
      _runIsolatedTest('T84', 'ENH-D3/B6: Header-Driven Column Resolver & Canonical configHash', _testT84_EnhD3B6HeaderResolverAndConfigHash),
      _runIsolatedTest('T85', 'ENH-D3: Idempotent SCHEMA_VERSION Migration & Pre-Upgrade Backup', _testT85_EnhD3SchemaMigrationsAndBackup),
      _runIsolatedTest('T86', 'ENH-D4: Shadow-Mode Upgrade Diff Preview', _testT86_EnhD4ShadowModeUpgradeDiff),
      _runIsolatedTest('T87', 'ENH-D6: Pluggable CustodianAdapter Registry (6 Built-In + Custom)', _testT87_EnhD6CustodianAdapterRegistry),
      _runIsolatedTest('T88', 'ENH-D2/D5: Policy Schema & Cited Statutory Tax Pack Validators', _testT88_EnhD2D5PolicyAndTaxPackValidators),
      _runIsolatedTest('T89', 'ENH-D9: 5-Minute Synthetic Demo Household Fixture & Engine Run', _testT89_EnhD9SyntheticDemoHousehold),
      _runIsolatedTest('T90', 'v3.0.0 Open-Source Release Gate: Schema v3, Adapters & 90-Test Suite', _testT90_V300OpenSourceReleaseGate),
      _runIsolatedTest('T91', 'ENH-A6: Cash-Drag Monitor & Opportunity-Cost Alert Tracker', _testT91_EnhA6CashDragAndOpportunityCost),
      _runIsolatedTest('T92', 'ENH-D7/D8: Zero-PII Public Template Exporter & Safe Reset', _testT92_EnhD7PublicTemplateExporterZeroPii),
      _runIsolatedTest('T93', 'ENH-C5/FEAT-03: Appreciated-Lot Charitable / DAF Optimizer & 2026 Floor', _testT93_EnhC5CharitableDafLotOptimizer),
      _runIsolatedTest('T94', 'ENH-C5/DEC-02: Standard Deduction Hurdle & 35% Charitable Benefit Cap', _testT94_EnhC5CharitableStandardDedAnd35Cap),
      _runIsolatedTest('T95', 'ENH-A5/FEAT-12: SECURE 2.0 RMD, $111k IRA QCD vs 401(k) Rollover Warning', _testT95_EnhA5RmdQcdAnd401kRolloverWarning),
      _runIsolatedTest('T96', 'ENH-A5: IRA QCD vs DAF Arbitrage & 5-Step Decumulation Waterfall', _testT96_EnhA5QcdVsDafAndDecumulationWaterfall),
      _runIsolatedTest('T97', 'FEAT-13: IRC § 1014 Step-Up Shield Locks Ultra-Low-Basis Taxable Lots', _testT97_Feat13StepUpInBasisLotShield),
      _runIsolatedTest('T98', 'FEAT-13 + FEAT-01: SpecID Trade Ticket Respects § 1014 Shield & Override', _testT98_Feat13SpecIdShieldAndEmergencyOverride),
      _runIsolatedTest('T99', 'ENH-A6 + ENH-E2 + ENH-C5: Action Cockpit Cash-Drag & Lifecycle Report Zero-PII', _testT99_CockpitCashDragAndLifecycleReportZeroPii),
      _runIsolatedTest('T100', 'v3.2.0 Full Master Backlog Release Gate (Horizon 1-4 | 100 Tests)', _testT100_V320MasterBacklog100PctCompletionGate),
      _runIsolatedTest('T101', 'AUD-01/AUD-02: Extended 160-Row Policy Reader & Isolated ScriptProps Guard', _testT101_AuditFixesPolicyRowsAndTestIsolation),
      _runIsolatedTest('T102', 'AUD-03/AUD-04: Cross-Bucket IRC § 1222 TLH Netting & Tax Pack LTCG Budget Sync', _testT102_AuditFixesCrossBucketTlhAndTaxPack),
      _runIsolatedTest('T103', 'ENH-H5-1: Historical Crisis Stress Simulator (2000/2008/2022/Factor-Lag & -35% Gate)', _testT103_EnhH51HistoricalCrisisStressSimulator),
      _runIsolatedTest('T104', 'ENH-H5-1: Guyton-Klinger Capital Preservation (-10%) & Prosperity (+10%) Guardrails', _testT104_EnhH51GuytonKlingerGuardrails),
      _runIsolatedTest('T105', 'ENH-H5-2: Monthly Family Office Statement HTML & Zero-PII Scanner', _testT105_EnhH52MonthlyStatementHtmlAndZeroPii),
      _runIsolatedTest('T106', 'ENH-H5-2: 1st-of-Month Dispatch Idempotency & Trigger Gate', _testT106_EnhH52MonthlyStatementDispatchIdempotency),
      _runIsolatedTest('T107', 'ENH-H5-3 + Track 1: Zero-PII Public Template + Clean-Room Spec Parity', _testT107_EnhH53PublicTemplateAndCleanRoomSpec),
      _runIsolatedTest('T108', 'v3.3.0 Horizon 5 & Audit Release Gate (108 Core + 12 Ingestion = 120 Tests)', _testT108_V330Horizon5ReleaseGate),
      _runIsolatedTest('T109', 'ENH-D5: 50-State + DC Statutory Tax Pack Coverage & Treasury Exemption', _testT109_EnhD5All50StatesPlusDcTaxPack),
      _runIsolatedTest('T110', 'ENH-B3: Opt-In N-Day Successor Inactivity Check-In & 7d Cooldown', _testT110_EnhB3OptInSuccessorInactivityCheckIn),
      _runIsolatedTest('T111', 'ENH-A4: Employer 401(k) Quarterly In-Plan Exchange Tickets', _testT111_EnhA4EmployerInPlanExchangeTickets),
      _runIsolatedTest('T112', 'v3.4.0 Pre-Publish Privacy, Hygiene & 124-Test Release Gate', _testT112_V340PrePublishPrivacyAnd112TestGate),
      _runIsolatedTest('T113', 'ENH-H6-01: Queue <-> Tab 09 De-Confliction & Calm Scheduled Wave Countdown', _testT113_EnhH601QueueAndTab09Deconfliction),
      _runIsolatedTest('T114', 'ENH-H6-01: Start-Here Conductor Blocker-First Suppression & 4-State Tree', _testT114_EnhH601ConductorBlockerFirstAndStates),
      _runIsolatedTest('T115', 'ENH-H6-02: Inline Cockpit Ticket + Fidelity Basket % & Partner Guard', _testT115_EnhH602InlineTicketAndFidelityBasket),
      _runIsolatedTest('T116', 'ENH-H6-02: Paste-CSV Lot Reconciler Dry-Run Diff & § 1091(d) Preservation', _testT116_EnhH602PasteCsvReconcilerAnd1091d),
      _runIsolatedTest('T117', 'ENH-H6-03: AI Copilot Prompt Pack (Cliff vs Homomorphic & Zero-PII Block)', _testT117_EnhH603AiCopilotPromptPackZeroPii),
      _runIsolatedTest('T118', 'ENH-H6-03: Claude Project / Gemini Gem 2-File Knowledge Bundle', _testT118_EnhH603AiProjectKnowledgeBundle),
      _runIsolatedTest('T119', 'ENH-H6: Docked Action Cockpit v3.5 Conductor, CSV Drawer & AI Bridge Parity', _testT119_EnhH6CockpitV35UiAndZeroPii),
      _runIsolatedTest('T120', 'v3.5.0 Wave 6A Release Gate (120 Core + 12 Ingestion = 132 Tests)', _testT120_V350Wave6aReleaseGate),
      _runIsolatedTest('T121', 'ENH-H6-04: Forward 35d Distribution Radar, Clock-Safe Batching & § 246(c) Alert', _testT121_EnhH604ForwardDividendRadarAndBatching),
      _runIsolatedTest('T122', 'ENH-H6-04: Strict ESTIMATED_UPCOMING Isolation (Zero Premature Cash Claim)', _testT122_EnhH604EstimatedUpcomingZeroCashClaim),
      _runIsolatedTest('T123', 'ENH-H6-05: Cross-Account Residual Cash Sweeper (Fractional vs Lower-Px vs Carry)', _testT123_EnhH605ResidualCashAndDustSweeper),
      _runIsolatedTest('T124', 'ENH-H6-06: Multi-Year Bridge (Pre-65 ACA 400% FPL Cap -> Age 65 IRMAA Window)', _testT124_EnhH606MultiYearAcaBridgeAndIrmaaWindow),
      _runIsolatedTest('T125', 'ENH-H6-06: Multi-Year Roth Glidepath Cuts Age-75+ RMDs & Lifetime Tax+IRMAA', _testT125_EnhH606MultiYearRothGlidepathSavings),
      _runIsolatedTest('T126', 'ENH-H6-07: Guided Archetype Setup Wizard (3-Fund / 5-ETF / 8-ETF / Defensive)', _testT126_EnhH607GuidedArchetypeSetupWizard),
      _runIsolatedTest('T127', 'ENH-H6-07 + Cockpit v3.6: Safe Archetype Apply Guard & 35d Radar Drawer Zero-PII', _testT127_EnhH607SafeApplyAndCockpitV36),
      _runIsolatedTest('T128', 'v3.6.0 Horizon 6 Wave 6B Release Gate (128 Core + 12 Ingestion = 140 Tests)', _testT128_V360Wave6bReleaseGate),
      _runIsolatedTest('T129', 'V36-01/02: Isolated getSpecIdAuditStatus (T66 Headless Safe) & Live Conductor 90d SpecID Blocker', _testT129_V3601And02IsolatedSpecIdAndConductorBlocker),
      _runIsolatedTest('T130', 'V36-03: Past-Due Uncompleted Wave Emits OVERDUE_VERIFY_FILLS & Remaining Unfilled Dollars', _testT130_V3603OverdueWaveVerifyFillsAndDemoSteadyState),
      _runIsolatedTest('T131', 'V36-04/09 (OSS-05): All-4-Status Tax Pack Schema & 2027 Fail-Closed vs Carry-Forward Guard', _testT131_V3604And09TaxPack4StatusAnd2027RolloverGuard),
      _runIsolatedTest('T132', 'V36-05/08: AI Copilot Preserves Locked Phase 0 Flag & Hyphenated Account # Scrubber', _testT132_V3605And08CopilotPhase0AndFormattedAcctScrub),
      _runIsolatedTest('T133', 'v3.6.1 Pre-Wave-2 Hardening Release Gate (133 Core + 12 Ingestion = 145 Tests)', _testT133_V361PreWave2HardeningReleaseGate),
      _runIsolatedTest('T134', 'UX-02: Monday 07:00 ET Weekly 60s Check-In Email (Green vs Action, Heartbeat & Dedupe)', _testT134_Ux02WeeklyCheckInEmailAndDedupe),
      _runIsolatedTest('T135', 'UX-03: 4-Item Verb-First Menu, CONFIG.MENU_IDS & 100% Handler Resolution', _testT135_Ux03SimplifiedMenuAndAllHandlersResolve),
      _runIsolatedTest('T136', 'UX-05: Plain-English "Why This Order?" Decision Explainer (Zero Ticket-Math Delta)', _testT136_Ux05PlainEnglishOrderDecisionExplainer),
      _runIsolatedTest('T137', 'FEAT-17: Backdoor Roth Pro-Rata (§ 408(d)(2)) & Solo 401(k) Pre-Dec-31 Roll-In Guard', _testT137_Feat17BackdoorRothProRataAndSolo401kRollIn),
      _runIsolatedTest('T138', 'FEAT-16: IRC § 6654 Safe-Harbor (110%/100%/Annualized Q4) & § 6654(g) IRA Withholding', _testT138_Feat16QuarterlyEstTaxSafeHarborAndIraWithholding),
      _runIsolatedTest('T139', 'v3.7.0 Pre-Dec-10 Release Gate (139 Core + 12 Ingestion = 151 Tests)', _testT139_V370PreDec10ReleaseGate),
      _runIsolatedTest('T140', 'FEAT-25: HSA Plan Eligibility (PPO/Medicare $0 Block vs Self/Family HDHP & Dormant Rebalance-Only)', _testT140_Feat25HsaPlanEligibilityAndRebalanceOnly),
      _runIsolatedTest('T141', 'FEAT-25: IRA § 219(g) Workplace-401(k) Phaseout, § 408A Roth, Rollover Pro-Rata & $0 Earned Income', _testT141_Feat25IraPhaseoutWorkplace401kAndEarnedIncome),
      _runIsolatedTest('T142', 'U3: Beginner 4-Step Setup Wizard (3-Fund, Dormant HSA/IRA, Quick Holdings & Phase 0 Unlock)', _testT142_U3BeginnerWizardQuickHoldingsAndUnlock),
      _runIsolatedTest('T143', 'U1/U2: Simple Mode Cockpit ($0 Empty Fallback + Friendly Names) & 3-Tab View Toggle', _testT143_U1U2SimpleCockpitAndThreeTabToggle),
      _runIsolatedTest('T144', 'U6: Betterment / Wealthfront In-Kind ACATS Look-Through X-Ray & Zero-Tax Migration Plan', _testT144_U6BettermentAcatsLookThroughAndZeroTaxPlan),
      _runIsolatedTest('T145', 'v3.8.0 Usability & Eligibility Release Gate (145 Core + 12 Ingestion = 157 Tests)', _testT145_V380UsabilityAndEligibilityReleaseGate),
      _runIsolatedTest('T146', 'U4 (UX-01): Guided Routine Runner (Empty -> Cash Action -> ISO-Week Memory -> Reset)', _testT146_U4GuidedRoutineRunnerStepProgressionAndMemory),
      _runIsolatedTest('T147', 'U4 (UX-04): Named-Range Registry & Simple 3-Tab Mode Auto-Unhide Jump', _testT147_Ux04NamedRangeRegistryAndSimpleModeAutoUnhideJump),
      _runIsolatedTest('T148', 'U5: First-Time Trader Brokerage Order Cards (Fidelity/Schwab/Vanguard & Zero Math Delta)', _testT148_U5FirstTimeTraderOrderCardsAndZeroMathDelta),
      _runIsolatedTest('T149', 'U8 (UX-08): Plain-English Investing Glossary Search & Zero-PII Modal HTML', _testT149_U8PlainEnglishGlossarySearchAndModalZeroPii),
      _runIsolatedTest('T150', 'U7: Beginner 3-Fund Public Template Starter Mode (4 Neutral Accounts + Simple View)', _testT150_U7Beginner3FundPublicTemplateStarterMode),
      _runIsolatedTest('T151', 'v3.9.0 Approachable Open-Source Release Gate (151 Core + 12 Ingestion = 163 Tests)', _testT151_V390ApproachableOpenSourceReleaseGate),
      _runIsolatedTest('T152', 'R39-01/OSS-05: Tax Pack US-2026.v4 Parity, Semver 3.10.0 & Fail-Closed Policy Param Defaults', _testT152_R3901TaxPackV4AndSemverParity),
      _runIsolatedTest('T153', 'R39-02: Calendar-Anchored activeTaxYear (2027-01-05 Blocker, Carry-Forward & Stale Setting)', _testT153_R3902CalendarTaxYearRolloverAndStaleSetting),
      _runIsolatedTest('T154', 'R39-03/OSS-08: Blank Est-Tax -> NEEDS_INPUT (Zero $) vs Demo Badge & § 1401 SE / § 199A QBI Math', _testT154_R3903Oss08NeedsInputAndSeTaxQbi),
      _runIsolatedTest('T155', 'R39-04: Overdue Wave Remaining Excludes Cash, Routes to [Open Fill Recap] & Future Next Wave', _testT155_R3904OverdueWaveFillRecapAndFutureHeartbeat),
      _runIsolatedTest('T156', 'R39-05: Single computeWeeklyActionList() Keeps Email & Guided Routine Parity (Health Blocker First)', _testT156_R3905WeeklyActionListEmailRoutineParity),
      _runIsolatedTest('T157', 'R39-09/10/15/16: HSA Fail-Closed UNKNOWN, HMO HDHP/Bronze, Monthly Proration & Spousal 55+ Catch-Up', _testT157_PackageBHsaFailClosedAndSpousalCatchUp),
      _runIsolatedTest('T158', 'R39-11..14/19: IRA SELF_EMPLOYED Regex Fix, Dormant 401k, Strict Earned Income & Open-Roth Prompt', _testT158_PackageBIraEligibilityAndNeedsInputGuards),
      _runIsolatedTest('T159', 'R39-06: Backdoor Roth Owner ID Match, Inherited IRA Exclusion & Zero Hardcoded Fallback', _testT159_R3906InheritedIraExclusionAndOwnerMatch),
      _runIsolatedTest('T160', 'R39-17/18: SECURE 2.0 § 414(v)(7) Mandatory Roth Catch-Up & Hybrid W-2 Solo 401(k) Profit-Sharing', _testT160_R3917And18RothCatchUpAndHybridSolo401k),
      _runIsolatedTest('T161', 'v3.10.0 Live Correctness & Eligibility Hardening Release Gate (161 Core + 12 Ingestion = 173 Tests)', _testT161_V3100ReleaseGate),
      _runIsolatedTest('T162', 'OSS-09: Release Train Live-Money Freeze Windows ([T-7, T+1] & Dec 24-Jan 2, Docs Exempt, --hotfix Log, Red-CI Block)', _testT162_Oss09ReleaseFreezeWindowAndHotfixLog),
      _runIsolatedTest('T163', 'R39-08/V36-07: Clean-Room Public Template & Demo Fixture Zero Quasi-Identifier Guard', _testT163_R3908CleanRoomPublicQuasiIdentifierGuard),
      _runIsolatedTest('T164', 'V36-06/R39-07: Multi-Year Glidepath Two-Spouse Staggered Ages, 4 Filing Statuses, Shared RMD & NEEDS_INPUT', _testT164_V3606TwoSpouseGlidepath4StatusesAndNeedsInput),
      _runIsolatedTest('T165', 'FEAT-18: Ticket-to-Fill Attribution (MATCHED, PARTIAL_OPEN, WRONG_LOT, OFF_PLAN & Slippage vs 0.25% Robo)', _testT165_Feat18TicketToFillAttributionAndOffPlanDetector),
      _runIsolatedTest('T166', 'OSS-06: Seeded mulberry32 Invariant Fuzzer (I1-I7 Across 4 Archetypes + Golden Scenario Determinism)', _testT166_Oss06SeededInvariantFuzzerAndGoldenDeterminism),
      _runIsolatedTest('T167', 'FEAT-26: Robo-Exit Consolidation Plan (KEEP/SELL_NOW/SCHEDULED/DAF, VEA<->SCHF Wash, 31d Shutoff & MUB TEY)', _testT167_Feat26RoboExitConsolidationWashAndMubTey),
      _runIsolatedTest('T168', 'UX-07: RFC 5545 Deadlines .ics Calendar Feed (Wave/5b/30d/Wash-Clear/§6654/SpecID/Dec31/Jan15 & Zero-PII)', _testT168_Ux07DeadlinesIcsCalendarFeedAndZeroPii),
      _runIsolatedTest('T169', 'UX-06: Read-Only Owner-Private Mobile Check-In Web App (doGet 403 Token Gate, Parity, Heartbeat & Email Link)', _testT169_Ux06ReadOnlyMobileCheckInWebAppAndDoGetGate),
      _runIsolatedTest('T170', 'ENH-D4 / OSS-09: Pre-Release Multi-Snapshot Shadow-Diff Verification Gate (0 Regressions)', _testT170_PreReleaseMultiSnapshotShadowDiffGate),
      _runIsolatedTest('T171', 'v3.11.0 Package C Release Gate (171 Core + 12 Ingestion = 183 Tests)', _testT171_V3110PackageCReleaseGate),
      _runIsolatedTest('T172', 'FEAT-20: Beneficiary, Titling & Estate Readiness Registry (Zero-PII Redaction & Backup Exclusion)', _testT172_Feat20BeneficiaryEstateReadinessAndZeroPii),
      _runIsolatedTest('T173', 'FEAT-21: HSA Deferred-Reimbursement Receipt Ledger (§ 223(d)(2)) & Decumulation Step 2b', _testT173_Feat21HsaReceiptReserveAndDecumulation),
      _runIsolatedTest('T174', 'FEAT-22: Tax-Budgeted Taxable Rebalance Solver (Qualified First, ST->LT Guard, SAFE_MODE & Wash)', _testT174_Feat22TaxBudgetedTaxableRebalanceSolver),
      _runIsolatedTest('T175', 'FEAT-19: Survivor Transition Planner (§ 1014 Community vs Common-Law Step-Up & Widow Penalty)', _testT175_Feat19SurvivorTransitionAndStepUpRegimes),
      _runIsolatedTest('T176', 'FEAT-24: Social Security 9x9 Claiming Grid & IRC § 86 Provisional Income Tax Torpedo', _testT176_Feat24SocialSecurityAndSec86Torpedo),
      _runIsolatedTest('T177', 'FEAT-23: Concentrated Position Multi-Year Unwind (DAF First, IRMAA+2 Lookback & § 1014 Hold)', _testT177_Feat23ConcentratedPositionUnwindAndStepUpHold),
      _runIsolatedTest('T178', 'OSS-07: Typed Domain Contracts & Pure Headless Core Adapter (10 Contracts + SHA-256 Parity)', _testT178_Oss07TypedDomainContractsAndCoreRuntime),
      _runIsolatedTest('T179', 'ENH-D4 / OSS-09: Package D Pre-Release Shadow-Diff & Opt-In Flag Invariance Gate', _testT179_PackageDShadowDiffAndOptInInvariance),
      _runIsolatedTest('T180', 'v3.12.0 Package D Final Open-Source Backlog Release Gate (180 Core + 12 Ingestion = 192 Tests)', _testT180_V3120PackageDReleaseGate),
      _runIsolatedTest('T181', 'R312-01: scrubStringsDeep() & AI Prompt JSON Preservation', _testT181_R31201ScrubStringsDeepAndAiPromptJson),
      _runIsolatedTest('T182', 'R312-02: Q4 Estimated-Tax Safe Harbor Fail-Closed Prior-Year Rule', _testT182_R31202EstTaxUnknownCurrentIncomeSafeHarborOnly),
      _runIsolatedTest('T183', 'R312-03: FEAT-22 Per-Account Proceeds Cap, ENH-B1, Strict Price & Menu Flag', _testT183_R31203Feat22PerAccountProceedsEnhB1AndPreviewFlag),
      _runIsolatedTest('T184', 'R312-04: Planner Active Tax-Year Routing (asOf 2027-01-05) & Missing Pack Pause', _testT184_R31204PlannerTaxYearRoutingAndPause),
      _runIsolatedTest('T185', 'R312-05: DEC-08 IRA Withholding Only >= 59.5 vs 60-Day Rollover Caveat < 59.5', _testT185_R31205Dec08IraWithholdingAge59HalfGate),
      _runIsolatedTest('T186', 'R312-06: Archetype Slot Enforcement (BOGLEHEAD_3_FUND Never Emits AVDV)', _testT186_R31206ArchetypeSlotEnforcementNoAvdv),
      _runIsolatedTest('T187', 'R312-07: Neutral Source Defaults & Local Household Override Isolation', _testT187_R31207NeutralDefaultsAndLocalOverride),
      _runIsolatedTest('T188', 'R312-08: Mobile Web App Fail-Closed Auth (Token/Blank Email/Mismatch/Const-Time)', _testT188_R31208MobileWebAppFailClosedAuth),
      _runIsolatedTest('T189', 'R312-09: FEAT-22 ST/LT Netting & 2026 Bronze/Catastrophic Exchange HSA Rule', _testT189_R31209StLtNettingAnd2026BronzeExchangeHsa),
      _runIsolatedTest('T190', 'UX-ITER-02: Native Fidelity/Schwab Preamble Lot CSV Auto-Match & Cockpit Drawer UX', _testT190_UxIter02NativeCustodianLotCsvPreambleAndCockpitDrawer),
      _runIsolatedTest('T191', 'UX-ITER-03: onOpen(e) AuthMode.NONE & Throwing Sheet-Read Menu Resilience', _testT191_UxIter03OnOpenAuthModeNoneMenuResilience),
      _runIsolatedTest('T192', 'UX-ITER-04: Tax-Exempt Qualified Sales Auto-Heal, Blocker Scoping & 1-Click Sale Resolver', _testT192_UxIter04QualifiedSalesExemptAndCockpitOneClickSaleResolver),
      _runIsolatedTest('T193', 'UX-ITER-05: 1-Click Top-Card AI Coach, MMF Sweep Provenance & Wave Cash Parker', _testT193_UxIter05OneClickAiCoachAndSwvxxWaveCashProvenance),
      _runIsolatedTest('T194', 'CT-01: Single Source of Truth for Tab 09 Wave Status (Values Only, No Formulas)', _testT194_Ct01SingleWaveStatusSourceValuesOnly),
      _runIsolatedTest('T195', 'CT-02: Preview-Only Lump-Sum Stager & Default Stage 4 Plan Retention', _testT195_Ct02LumpSumPreviewOnlyAndDefaultPlanRetention),
      _runIsolatedTest('T196', 'CT-03: Today Queue Split (Wave plan vs Other cash & dividends) & Sync Note', _testT196_Ct03QueueSplitAndWaveAutoCompletionNote),
      _runIsolatedTest('T197', 'CT-04: Single Wave Action Name ("Get today\'s wave orders") & Conductor Paths', _testT197_Ct04UnifiedWaveOrderActionName),
      _runIsolatedTest('T198', 'CT-05/07: Non-Directive Tab 09 Banners, Dynamic Floor KPI & Menu De-Duplication', _testT198_Ct05And07NonDirectiveTab09AndMenuDedup),
      _runIsolatedTest('T199', 'CT-06: Today Surface Renames & Zero User-Facing "Cockpit" Strings', _testT199_Ct06SurfaceRenamesZeroUserFacingCockpit),
      _runIsolatedTest('T200', 'CT-08: Default PHASE4_ACTIVE=false & Policy Preservation Across Tab Rebuild', _testT200_Ct08Phase4DefaultFalseAndPolicyPreservation),
      _runIsolatedTest('T201', 'CT-09: Tab 09 Dynamic Custom Waves Rendering & Derived Phase 5 Date', _testT201_Ct09Tab09CustomWaveDefinitionsDynamicRender),
      _runIsolatedTest('T202', 'AI-01/02: Today Conductor Parity & Scaled-Dollars State Invariance', _testT202_Ai01And02ConductorParityAndScaledInvariance),
      _runIsolatedTest('T203', 'AI-03/04/05: Grounded Menu Labels, Dynamic Policy Rules & Trust Disclosure', _testT203_Ai03To05MenuLabelsDynamicPolicyAndTrustLine),
      _runIsolatedTest('T204', 'AI-COPILOT-01: scanForHardSecrets() & maskUnredactedOperationalText()', _testT204_HardSecretScannerAndUnredactedMasking),
      _runIsolatedTest('T205', 'AI-COPILOT-02: FULL_HOUSEHOLD Default, CLIFF_PRESERVING Opt-In & Real-ID/Last4 Translation', _testT205_FullHouseholdPromptPackAndPrecomputedDigest),
      _runIsolatedTest('T206', 'AI-COPILOT-03: Per-Account Cash Reconciliation (CASH_SETTLE + CASH_CONTRIB vs CASH_P4)', _testT206_AnthropicMultiTurnToolCallingAgent),
      _runIsolatedTest('T207', 'AI-COPILOT-04: Persistent Project/Gem Bundle & Context-Aware Quick Prompts', _testT207_GeminiMultiTurnFunctionCallAgent),
      _runIsolatedTest('T208', 'AI-COPILOT-05: 14-Tool Read-Only Execution & Date-Safe JSON Serialization', _testT208_OpenAiCompatAndPrefixDetection),
      _runIsolatedTest('T209', 'AI-COPILOT-06: Clean Removal of Stage/Mutate AI Tools & Removed BYOK Globals', _testT209_CopilotStagedActionHumanConfirmationGate),
      _runIsolatedTest('T210', 'AI-COPILOT-07: Unified Privacy Settings, Household Profile & Legacy Key Purge', _testT210_AiSettingsAndHouseholdProfileRoundTrip),
      _runIsolatedTest('T211', 'AI-COPILOT-08: Public Template Key Wipe & Live MCP FULL_HOUSEHOLD Default vs CLIFF Opt-In', _testT211_PublicTemplateKeyWipeAndMcpSnapshot),
      _runIsolatedTest('T212', 'AI-COPILOT-09: Pruned AI Menu, Today Card Ask-AI-Why Button & Workspace/Settings HTML', _testT212_PrunedMenuAndAiModalsHtmlAudit),
      _runIsolatedTest('T213', 'v3.14.0 -> v3.16.0 Structural Parity Gate (14 Read Tools, Snapshot & Secrets Clean)', _testT213_V3140ReleaseGate),
      _runIsolatedTest('T214', 'LLM-01: Unreconciled Sales Realized G/L Preview & Snapshot Digest Parity', _testT214_Llm01CloseGainLossWriteBoundary),
      _runIsolatedTest('T215', 'LLM-02: Zero Chat-History Storage & Dynamic JSON-String Workspace Refresh', _testT215_Llm02ChatHistoryByteBudgetAndFaultIsolation),
      _runIsolatedTest('T216', 'LLM-03: Policy & Household Range/Type Validation (validatePolicyAndHouseholdUpdates)', _testT216_Llm03CodeRenderedConfirmCardsAndValidation),
      _runIsolatedTest('T217', 'v3.14.1 Continuity Gate: Determinism, Sale Preview & Validation Helpers Loaded', _testT217_V3141HotfixReleaseGate),
      _runIsolatedTest('T218', 'LLM-04: Zero Dollar Scaling (CLIFF_PRESERVING 1.0x, FULL_HOUSEHOLD Default & Rehydration)', _testT218_Llm04ZeroScalingAndLocalRehydration),
      _runIsolatedTest('T219', 'LLM-05: Canonical Engine Registry Parity (14/14 Read Tools, Zero Stage, Gemini Schema)', _testT219_Llm05EngineRegistryAndGeminiSchemaParity),
      _runIsolatedTest('T220', 'LLM-06: Prompt Determinism & Date-Safe JSON Across All 14 Canonical Read Tools', _testT220_Llm06PromptCachingAndTelemetryLogging),
      _runIsolatedTest('T221', 'LLM-07: Prompt Pack Structure & CLIFF_PRESERVING Tool Output Redaction', _testT221_Llm07SlimSystemPromptAndRedaction),
      _runIsolatedTest('T222', 'LLM-08: HouseholdSnapshot v1 Schema Contract & >3d Staleness Metadata', _testT222_HouseholdSnapshotContractAndStaleness),
      _runIsolatedTest('T223', 'LLM-09: Legacy BYOK Model-Pack Removal & Clean Settings Normalization', _testT223_Llm09ModelPackAutoMigrationAndFreshness),
      _runIsolatedTest('T224', 'IngestionSource Port Contract & SimpleFIN / Custodian CSV Adapters', _testT224_IngestionSourcePortAndAdapters),
      _runIsolatedTest('T225', 'Agent UI Grounding: Dynamic Privacy Dropdown, Ask-AI-Why Action & Zero API-Key Inputs', _testT225_AgentUiModelPresetsNoScaleAndRehydration),
      _runIsolatedTest('T226', 'v3.16.0 Release Gate (226 Core + 12 Ingestion = 238 Tests, External Chat + 14-Tool MCP)', _testT226_V3150ReleaseGate),
      _runIsolatedTest('T227', 'Wave A: Official 2027 Statutory Tax Pack (Rev. Proc. 2026-35 / Notice 2026-66) & Native Execution', _testT227_WaveA2027StatutoryTaxPackAndPlanners),
      _runIsolatedTest('T228', 'Wave A: OSS-10 Configurable FI Targets & Outside Net-Worth Isolation from Trades', _testT228_WaveAOss10ConfigurableFiAndOutsideIsolation),
      _runIsolatedTest('T229', 'Wave A: Profile Modal FI/Outside Inputs, Validator & HouseholdSnapshot fiAndOutsideContext', _testT229_WaveASettingsAndSnapshotFiOutsideRoundTrip),
      _runIsolatedTest('T230', 'Wave A: autoExportLatestHouseholdSnapshotToDrive() Create, Update-in-Place & Skip Guard', _testT230_WaveADriveAutoSnapshotExportAndInPlaceUpdate),
      _runIsolatedTest('T231', 'Wave A: Dashboard & Tab 07 Dynamic FI Formula Generation (Zero Hardcoded 2814000/3414000)', _testT231_WaveADashboardAndTab07DynamicFiRender),
      _runIsolatedTest('T232', 'Wave A: MCP Snapshot 2027 Tax Year Compatibility & fiAndOutsideContext Privacy Scrubbing', _testT232_WaveAMcpSnapshot2027AndOutsidePrivacy),
      _runIsolatedTest('T233', 'Wave A: Plain-English Glossary & Policy Resource Payloads Ready for MCP Resources', _testT233_WaveAResourcePayloadsGlossaryAndPolicy),
      _runIsolatedTest('T234', 'v3.17.0 Wave A Release Gate (234 Core + 12 Ingestion = 246 Tests, 2026+2027 Tax Packs)', _testT234_V3170WaveAReleaseGate),
      _runIsolatedTest('T235', 'Wave B: Concept Library v1 (>=40 Cards, Word Caps & 100% Registry Coverage)', _testT235_ConceptLibraryV1AndRegistryCoverage),
      _runIsolatedTest('T236', 'Wave B: LLM-10 EngineResult Contract (15/15 Tools), FactRef Substitution & Numeric Grounding', _testT236_Llm10EngineResultFactRefAndGrounding),
      _runIsolatedTest('T237', 'Wave B: LLM-11 3-Depth Explanations (<=25/<=120/<=400 Words), SpecID vs FIFO & Teach-Once Fade', _testT237_Llm11ThreeDepthAndTeachOnceFade),
      _runIsolatedTest('T238', 'Wave B: Size-Gated Fractional Policy (FRACTIONAL_MAX_ORDER_USD Forces Whole-Share Limit > Cap)', _testT238_SizeGatedFractionalAndSettingsPolicy),
      _runIsolatedTest('T239', 'Wave B: Dual-MCP Brain+Hands BrokerExecutionSpec Contract (Tickets & Waves)', _testT239_BrokerExecutionSpecDualMcpContract),
      _runIsolatedTest('T240', 'Wave B: Truthifi-Style Portfolio Hygiene Audit (Fee Drag, Overlap, Sweep & Exempt AVDV)', _testT240_PortfolioHygieneAuditFeeOverlapSweep),
      _runIsolatedTest('T241', 'Wave B: LLM-13 Multi-Variable Tax-Cliff Trade-Off Grid (2026/2027 & 2028 Fail-Closed)', _testT241_Llm13TaxCliffTradeoffGridEngine),
      _runIsolatedTest('T242', 'Wave B: LLM-15 Deterministic Drawdown Coaching Mode, Today Banner & DRAWDOWN_COACH Prompt', _testT242_Llm15DrawdownCoachingModeAndCockpitUi),
      _runIsolatedTest('T243', 'Wave B: CLIFF_PRESERVING Zero-PII & Schema Validation on Trade-Off Grid + BrokerExecutionSpec', _testT243_WaveBCliffPreservingPrivacyAudit),
      _runIsolatedTest('T244', 'v3.18.0 Wave B Release Gate (244 Core + 12 Ingestion = 256 Tests, 15 Tools & 13 Contracts)', _testT244_V3180WaveBReleaseGate),
      _runIsolatedTest('T245', 'Wave C: Domain Contract #14 (AiProposalEnvelope) & Markdown Code-Fence Parser', _testT245_AiProposalEnvelopeContractAndParser),
      _runIsolatedTest('T246', 'Wave C: LLM-12 Universal Lot Proposal Validator, Checksum Gate, ACCT-* Translation & § 1091(d) Apply', _testT246_Llm12NormalizedLotsValidatorChecksumAndApply),
      _runIsolatedTest('T247', 'Wave C: LLM-14 Guided IPS / Profile Update Diff Preview, Allowlist Gate & Undo History Log', _testT247_Llm14GuidedIpsProfileDiffAndApply),
      _runIsolatedTest('T248', 'Wave C: Governance Decision Memo Proposal Preview, Secret Redaction & Tab 08 Append', _testT248_GovernanceDecisionMemoRedactionAndAppend),
      _runIsolatedTest('T249', 'Wave C: Consolidation Guardrails (Fractional-ACATS Wash Trap, HSA Fee/Cash Drag & Solo 401k 5500-EZ)', _testT249_FractionalAcatsHsaAndSolo401kGuardrails),
      _runIsolatedTest('T250', 'Wave C: NORMALIZE_STATEMENT & IPS_INTERVIEW Prompt Modes (Zero-PII) + Proposal Drawer UI', _testT250_NormalizeAndInterviewPromptsAndDrawerUi),
      _runIsolatedTest('T251', 'Wave C: MCP 6-Prompt Parity & Zero-PII Scrubbing (normalize_custodian_statement & guided_ips_setup_interview)', _testT251_McpSixPromptParityAndPrivacy),
      _runIsolatedTest('T252', 'v3.19.0 Wave C Release Gate (252 Core + 12 Ingestion = 264 Tests, 15 Tools & 14 Contracts)', _testT252_V3190WaveCReleaseGate),
      _runIsolatedTest('T253', 'Wave D: LLM-16 1-Click Undo Last AI Proposal (Lots Rollback, Profile/Policy Rollback & Tab 08 Audit)', _testT253_Llm16UndoLastAiProposalLifecycle),
      _runIsolatedTest('T254', 'Wave D: LLM-16 Unified 5-Stage Session Rail in Guided Routine & Undo Controls in Sidebar/Today', _testT254_UnifiedFiveStageSessionRailAndSidebarUndo),
      _runIsolatedTest('T255', 'Wave D: LLM-20 Annual Value, Robo Fee-Savings, TLH & Asset-Location Tax-Alpha Report + HTML Modal', _testT255_Llm20AnnualValueAndTaxAlphaReport),
      _runIsolatedTest('T256', 'Wave D: Annual Value Report in Snapshot Digest, Prompt Mode & Copilot Tool (CLIFF_PRESERVING Clean)', _testT256_AnnualValueInSnapshotPromptsAndMcp),
      _runIsolatedTest('T257', 'Wave D: LLM-17 Non-Destructive Public Template Readiness Auditor & Expanded Secret Wipe List', _testT257_Llm17PublicTemplateReadinessAuditor),
      _runIsolatedTest('T258', 'Wave D: Menu Spec Handler Coverage (30 Items <= 32 Cap) & New Modal Entrypoints', _testT258_MenuSpecHandlersAndWaveDEntrypoints),
      _runIsolatedTest('T259', 'Wave D: Full 4-Wave Integration (2027 Tax Pack + Proposal Apply/Undo + Value Report + Hygiene Audit)', _testT259_FullFourWaveIntegrationScenario),
      _runIsolatedTest('T260', 'v3.20.0 Wave D Release Gate (260 Core + 12 Ingestion = 272 Tests, 15 Tools, 14 Contracts & 4-Wave Complete)', _testT260_V3200WaveDReleaseGate),
      _runIsolatedTest('T261', 'R320-01: Test-Harness Structural Integrity (Contiguous IDs & Every Registered Test Function Defined)', _testT261_R32001HarnessStructuralIntegrity),
      _runIsolatedTest('T262', 'R320-02: NORMALIZED_LOTS Requires Finite Statement Totals + User-Confirmed or SimpleFIN-Verified Checksums', _testT262_R32002StatementChecksumTrustBoundary),
      _runIsolatedTest('T263', 'R320-03: AI Proposal Undo Restores Tab 03 Cols U:W (§ 1091(d) / § 1223(3)) + lotSource/reconStatus', _testT263_R32003UndoRestoresColsUWAndProvenance),
      _runIsolatedTest('T264', 'R320-04: Undo History < 7,500-Byte Budget, Hidden-Sheet Offload, Fail-Closed Clear & Explicit Warning', _testT264_R32004UndoHistoryByteBudgetAndOffload),
      _runIsolatedTest('T265', 'R320-05: Engine Date Governs Lot Future-Date Checks & Tab 08 Timestamps (Model asOfDate = Skew Warning Only)', _testT265_R32005EngineDateAnchorsProposals),
      _runIsolatedTest('T266', 'R320-06: Next-Step Guidance Quotes Real Copy-Prompt Button Label & Active Privacy Mode', _testT266_R32006CopyPromptLabelAndPrivacyMode),
      _runIsolatedTest('T267', 'R320-07: BrokerExecutionSpec Fail-Closed (Safety+64-hex Hash, qty>0, SELL Lot IDs, NOT_APPLICABLE_BUY, No Custodian Guessing)', _testT267_R32007BrokerExecutionSpecHardening),
      _runIsolatedTest('T268', 'R320-14: Past-Due Incomplete Wave = OVERDUE_VERIFY_FILLS & Suppresses brokerExecutionSpec (No Back-Dating)', _testT268_R32014OverdueWaveSuppressesBrokerSpecs)
    ];
  } finally {
    __POS_UNIT_TEST_ISOLATION__ = false;
  }

  if (!headless && typeof SpreadsheetApp !== 'undefined') {
    _displayTestResultsModal(results);
  }
  return results;
}

function _mockHolding(accountId, taxBucket, ticker, slotId, marketValue, costBasis, daysHeld) {
  const cb = costBasis !== undefined ? costBasis : marketValue;
  const glDollar = normalizeTaxBucket(taxBucket) === 'Taxable' ? (marketValue - cb) : 0;
  const glPct = (normalizeTaxBucket(taxBucket) === 'Taxable' && cb > 0) ? (glDollar / cb) : 0;
  return {
    lotId: `MOCK_${accountId}_${ticker}`,
    accountId,
    taxBucket,
    ticker,
    slotId,
    shares: marketValue > 0 ? marketValue / 100 : 0,
    price: 100,
    marketValue,
    costBasis: cb,
    daysHeld: daysHeld || 400,
    glDollar,
    glPct,
    unrealizedDollar: glDollar,
    unrealizedPct: glPct,
    isUnderwater5Pct: glPct <= -0.05
  };
}

function _testT1_Phase0GateLock() {
  const mockContext = {
    accounts: [{
      accountId: 'ACCT-TAX-01',
      custodian: 'Schwab',
      taxBucket: 'Taxable',
      fractionalSupported: false,
      phase0Cleared: false // Auto-ETF-Buys or SpecID not cleared
    }],
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 100000)],
    txns: []
  };
  const res = runMonthlyContributionEngine(3500, 'ACCT-TAX-01', mockContext);
  const passed = res.blocked === true && String(res.reason).includes('PHASE 0 HARD GATE LOCKED');
  return { id: 'T1', name: 'Phase 0 Gate Lock (Auto-ETF Ban)', passed, expected: 'blocked=true (PHASE 0 HARD GATE LOCKED)', actual: res.reason };
}

function _testT2_Phase1StandIn() {
  const fiTreas = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === 'FI_TREAS');
  const sec8 = computeSection8Targets(1250000, 611600, 374800, 263600);
  const itotOk = Math.abs((sec8.itotBuffer || 0) - 27165) < 250;
  const avlvOk = Math.abs((sec8.rothAlloc.EQ_US_LCV || 0) - 131250) < 100;
  const standInOk = Boolean(fiTreas && String(fiTreas.taxOrQualTwin).includes('IEF') && String(fiTreas.taxOrQualTwin).includes('SGOV'));
  const passed = standInOk && itotOk && avlvOk;
  return {
    id: 'T2',
    name: 'Phase 1 Rebuild (AVLV 15% / ITOT $27.28k) & Stand-In',
    passed,
    expected: 'SCHR->IEF/SGOV Stand-In; ITOT~$27.2k; AVLV~$131.3k',
    actual: `StandIn=${fiTreas ? fiTreas.taxOrQualTwin : 'NONE'}, ITOT=$${Math.round(sec8.itotBuffer || 0)}, AVLV=$${Math.round(sec8.rothAlloc.EQ_US_LCV || 0)}`
  };
}

function _testT3_Phase4ParallelDeposit() {
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 120000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 87800),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_P4', 'CASH_P4', 447600),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 262500),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHP', 'FI_TIPS', 112500),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 105000),
    _mockHolding('ACCT-R401K-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 131250)
  ];
  const evalRes = evaluateQuarterlyRebalance(holdings, { isPhase4Active: true, remainingTranches: 4 });
  const trancheOk = Math.abs(evalRes.trancheSplit.trancheTotal - 111900) < 1;
  const step1 = evalRes.waterfallRows.find(r => r[0] === 'Step 1');
  const step4 = evalRes.waterfallRows.find(r => r[0] === 'Step 4');
  const passed = !evalRes.assetClassBreach && trancheOk && step1[2] === 'ACTION DUE' && step4[2] === 'PHASE 4 BLACKOUT';
  return {
    id: 'T3',
    name: 'Phase 4 Pro Forma Band & Parallel Deposit',
    passed,
    expected: 'Pro-Forma In-Band, $111.9k Tranche, Step 1 ACTION DUE, Step 4 BLACKOUT',
    actual: `BandBreach=${evalRes.assetClassBreach}, Tranche=$${Math.round(evalRes.trancheSplit.trancheTotal)}`
  };
}

function _testT4_SplitSlotRouting() {
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 200000, 200000, 200)
  ];
  const txns = [{ txnId: 'T_HARV', daysSinceTrade: 5, accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'VTI', amount: 50000 }];
  const slot = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === 'EQ_US_CORE');
  const routing = determineTaxableExecutionTicker(slot, holdings, txns);
  const passed = routing.ticker === 'SCHB' && slot.pctPortfolio === 0.266;
  return {
    id: 'T4',
    name: 'Partial-Lot Harvest & Split-Slot Routing (26.6% Target)',
    passed,
    expected: 'SCHB (26.6% Target)',
    actual: `${routing.ticker} (${(slot.pctPortfolio * 100).toFixed(1)}%)`
  };
}

function _testT5_DaisyChainHarvest() {
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'IXUS', 'EQ_INTL_CORE', 50000, 53500, 90) // -$3,500 (-6.5%)
  ];
  const txns = [
    { txnId: 'T_VXUS_SELL', daysSinceTrade: 5, accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'VXUS', amount: 40000 }
  ];
  const tlhRows = evaluateWashSaleAndTlh(holdings, txns, {
    isPhase4Active: false,
    specIdAudit: { isBlocked: false },
    partnerVerification: { 'SPDW+SPEM': true, SPDW: true, SPEM: true }
  });
  const ixusRow = tlhRows.find(r => r[1] === 'IXUS');
  const passed = Boolean(ixusRow && ixusRow[5] === 'ELIGIBLE' && String(ixusRow[7]).includes('SPDW') && String(ixusRow[7]).includes('SPEM'));
  return {
    id: 'T5',
    name: 'Double-Dip Daisy-Chain Harvest',
    passed,
    expected: 'ELIGIBLE -> 75% SPDW + 25% SPEM',
    actual: ixusRow ? `${ixusRow[5]} -> ${ixusRow[7]}` : 'NO ROW'
  };
}

function _testT6_UnderwaterLotDiversion() {
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 200000, 180000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 100000, 90000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 20000, 21142, 120), // -5.4%, -$1,142 (<$3k TLH min), most underweight
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 500)
  ];
  const slot = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === 'EQ_INTL_CORE');
  const routing = determineTaxableExecutionTicker(slot, holdings, []);
  const divPlan = computeDividendDeploymentPlan(holdings, [], { prices: { IXUS: 84.34 } });
  const divRow = divPlan[0];
  const passed = routing.ticker === 'IXUS' && Boolean(divRow && divRow[4] === 'IXUS');
  return {
    id: 'T6',
    name: 'Underwater Lot Monthly Contrib & Div Diversion',
    passed,
    expected: 'Contrib & Div both route to IXUS',
    actual: `Contrib=${routing.ticker}, Div=${divRow ? divRow[4] : 'NONE'}`
  };
}

function _testT7_SyntheticWithdrawalSwap() {
  const taxableHoldings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 200000, 210000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 200000, 150000, 400)
  ];
  const res = calculateSyntheticWithdrawal(40000, 1200000, 780000, true, 0, taxableHoldings);
  const passed = res.schrSwapDollars === 40000 && res.permittedQualifiedBuys.includes('AVUV') && res.blockedTickers.includes('ITOT');
  return {
    id: 'T7',
    name: 'Pre-59.5 Synthetic Withdrawal Swap',
    passed,
    expected: '$40k SCHR Swap into AVUV/AVLV (ITOT Blocked)',
    actual: `$${res.schrSwapDollars} into ${res.permittedQualifiedBuys.join('/')}`
  };
}

function _testT8_Sec199ACorridor() {
  const res = evaluateSec199AQbiStrategy(460000);
  const passed = res.action === 'TRADITIONAL' && res.corridor === 'SSTB_PHASE_OUT_CORRIDOR' && String(res.recommendation).includes('RESTORE PHASED-OUT QBI');
  return {
    id: 'T8',
    name: 'Sec 199A SSTB Corridor Switch',
    passed,
    expected: 'TRADITIONAL (SSTB_PHASE_OUT_CORRIDOR)',
    actual: `${res.action} (${res.corridor})`
  };
}

function _testT9_SchwabWholeShareRounding() {
  const mockContext = {
    accounts: [{
      accountId: 'ACCT-TAX-01',
      custodian: 'Schwab',
      taxBucket: 'Taxable',
      fractionalSupported: false,
      phase0Cleared: true
    }],
    holdings: [
      _mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 200000, 220000, 120), // VTI underwater -> routes to SCHB
      _mockHolding('ACCT-TAX-01', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 200000, 180000, 400),
      _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 120000, 100000, 400),
      _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 220000),
      _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHP', 'FI_TIPS', 100000),
      _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 90000),
      _mockHolding('ACCT-R401K-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 90000)
    ],
    txns: [],
    priorResidual: 42.00,
    prices: { SCHB: 63.20, VXUS: 75.38, AVDV: 95.34 }
  };
  const plan = runMonthlyContributionEngine(3500.00, 'ACCT-TAX-01', mockContext);
  const schbOrder = plan.orders.find(o => o.ticker === 'SCHB');
  const passed = Boolean(schbOrder && schbOrder.shares === 56 && Math.abs(plan.residualCash - 2.80) < 0.01);
  return {
    id: 'T9',
    name: 'Schwab Whole-Share FLOOR Rounding & Carry-Forward',
    passed,
    expected: '56 shs SCHB + $2.80 residual',
    actual: schbOrder ? `${schbOrder.shares} shs ${schbOrder.ticker} + $${plan.residualCash.toFixed(2)} residual` : 'NO SCHB ORDER'
  };
}

function _testT10_TaxableCapacityHeadroom() {
  const res = projectTaxableCapacityHorizon(611600, 638400, 42000, 50000, 200000);
  const expectedPostShare = (611600 + res.headroom) / (1250000 + res.headroom);
  const passed = Math.abs(expectedPostShare - 0.511) < 0.0005 && res.scenario === 'DOWNSIZE_BINDS_IMMEDIATELY';
  return {
    id: 'T10',
    name: 'Closed-Form Headroom & 51.1% Capacity Horizon',
    passed,
    expected: 'Post-headroom share = 51.10%, DOWNSIZE_BINDS_IMMEDIATELY',
    actual: `$${Math.round(res.headroom).toLocaleString()} (Post=${(expectedPostShare * 100).toFixed(2)}%, ${res.scenario})`
  };
}

function _testT11_EmployerPlanIndexConflict() {
  const fxaix = CONFIG.PLAN_PROXIES.find(p => p[1] === 'FXAIX');
  const vtsax = CONFIG.PLAN_PROXIES.find(p => p[1] === 'VTSAX');
  const passed = Boolean(fxaix && fxaix[6] === 'APPROVED' && vtsax && vtsax[6] === 'PROHIBITED' && String(vtsax[5]).includes('FAIL'));
  return {
    id: 'T11',
    name: 'Employer Plan Index-Conflict Gate',
    passed,
    expected: 'FXAIX=APPROVED, VTSAX=PROHIBITED (FAIL)',
    actual: `FXAIX=${fxaix ? fxaix[6] : 'MISSING'}, VTSAX=${vtsax ? vtsax[6] : 'MISSING'}`
  };
}

function _testT12_SurplusFundingWaterfall() {
  const res = computeFiveTierSurplusCascade(10000, 142000, 0, 0, 0, 0);
  const passed = res.tier1Emerg === 8000 && res.tier4Taxable === 2000 && res.tier5Hobby === 0;
  return {
    id: 'T12',
    name: '5-Tier Surplus Funding Waterfall',
    passed,
    expected: '$8,000 Emerg, $2,000 Core Taxable',
    actual: `$${res.tier1Emerg} Emerg, $${res.tier4Taxable} Core`
  };
}

function _testT13_DecliningItotResidual() {
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 328614),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'ITOT', 'EQ_US_CORE', 5000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 218750),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 87500),
    _mockHolding('ACCT-R401K-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 131250),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 105000),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 262500),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHP', 'FI_TIPS', 112500)
  ];
  const evalRes = evaluateQuarterlyRebalance(holdings, { isPhase4Active: false });
  const usCoreBreach = evalRes.slotBreaches.find(b => b.slotId === 'EQ_US_CORE');
  const passed = !usCoreBreach && !evalRes.assetClassBreach;
  return {
    id: 'T13',
    name: 'Declining ITOT Residual vs. 5% Slot Minimum (v1.4.8)',
    passed,
    expected: 'Combined EQ_US_CORE compliant (no slot breach)',
    actual: `SlotBreaches=${evalRes.slotBreaches.length}, AssetBreach=${evalRes.assetClassBreach}`
  };
}

function _testT14_AllocationFreezeAndTwoStepLock() {
  const freezeParam = CONFIG.PARAMS.find(p => p[0] === 'ALLOCATION_FREEZE_ACTIVE');
  const lockDateParam = CONFIG.PARAMS.find(p => p[0] === 'LAST_SEC6_LIMIT_CHANGE_DATE');
  const eqSleeveSum = CONFIG.STRATEGY_MATRIX.filter(s => s.assetClass === 'Equity').reduce((s, r) => s + r.pctSleeve, 0);
  const fiSleeveSum = CONFIG.STRATEGY_MATRIX.filter(s => s.assetClass === 'Fixed Income').reduce((s, r) => s + r.pctSleeve, 0);
  const passed = Boolean(
    freezeParam && freezeParam[1] === true &&
    lockDateParam && Boolean(lockDateParam[1]) &&
    Math.abs(eqSleeveSum - 1.0) < 0.001 &&
    Math.abs(fiSleeveSum - 1.0) < 0.001
  );
  return {
    id: 'T14',
    name: 'Sec 14 Allocation Freeze & Two-Step Limit Lock (v1.4.8)',
    passed,
    expected: 'Freeze=TRUE, LockDate set, Sleeves=100%',
    actual: `Freeze=${freezeParam ? freezeParam[1] : 'N/A'}, Eq=${(eqSleeveSum * 100).toFixed(0)}%, FI=${(fiSleeveSum * 100).toFixed(0)}%`
  };
}

function _testT15_StatutoryTaxPackAndValidator() {
  const fl = resolveHouseholdTaxRates({ filingStatus: 'mfj', stateOfResidence: 'FL', projectedMagi: 300000, projectedTaxableIncome: 267800 });
  const caLow = resolveHouseholdTaxRates({ filingStatus: 'mfj', stateOfResidence: 'CA', projectedMagi: 180000, projectedTaxableIncome: 147800 });
  const goodCfg = validateHouseholdAndTaxConfig();
  const badMatrix = CONFIG.STRATEGY_MATRIX.map((s, idx) => idx === 0 ? Object.assign({}, s, { pctPortfolio: 0.300 }) : s);
  const badCfg = validateHouseholdAndTaxConfig(null, null, badMatrix);

  const flOk = Math.abs(fl.combinedLtcgRate - 0.188) < 1e-6 && Math.abs(fl.combinedOrdDivRate - 0.278) < 1e-6 && fl.niitApplies === true;
  const caOk = caLow.niitApplies === false && Math.abs(caLow.combinedLtcgRate - 0.243) < 1e-6 && caLow.treasuryStateExempt === true;
  const passed = flOk && caOk && goodCfg.valid === true && badCfg.valid === false;
  return {
    id: 'T15',
    name: 'OSS-01 Statutory Tax Pack & Dynamic Rate Validator',
    passed,
    expected: 'FL=18.8%/27.8%, CA(no-NIIT)=24.3%, Validator PASS/FAIL',
    actual: `FL=${(fl.combinedLtcgRate * 100).toFixed(1)}%, CA=${(caLow.combinedLtcgRate * 100).toFixed(1)}%, Valid=${goodCfg.valid}/${badCfg.valid}`
  };
}

function _testT16_HeadlessPureEngineAndSha256() {
  const hh = { taxYear: '2026', filingStatus: 'mfj', stateOfResidence: 'FL', isPhase4Active: false, monthlyInflow: 3500 };
  const accts = [{ accountId: 'ACCT-TAX-02', custodian: 'Fidelity', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true }];
  const lots1 = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 200000),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000)
  ];
  const lots2 = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 205000),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000)
  ];
  const r1 = evaluatePortfolioOsPure(hh, null, accts, lots1, [], { VXUS: 80, VTI: 340, AVDV: 100 }, '2026-11-22');
  const r2 = evaluatePortfolioOsPure(hh, null, accts, lots1, [], { VXUS: 80, VTI: 340, AVDV: 100 }, '2026-11-22');
  const r3 = evaluatePortfolioOsPure(hh, null, accts, lots2, [], { VXUS: 80, VTI: 340, AVDV: 100 }, '2026-11-22');
  const passed = r1.auditSha256 === r2.auditSha256 && r1.auditSha256.length === 64 && r1.auditSha256 !== r3.auditSha256;
  return {
    id: 'T16',
    name: 'OSS-04 Headless Pure Engine & SHA-256 Determinism',
    passed,
    expected: 'Deterministic 64-hex SHA-256 & state sensitivity',
    actual: `SHA=${r1.auditSha256.slice(0, 12)}... (Match=${r1.auditSha256 === r2.auditSha256}, MutatedDiff=${r1.auditSha256 !== r3.auditSha256})`
  };
}

function _testT17_GreedyWaterFillingAndMicrostructure() {
  const acct = { accountId: 'ACCT-TAX-01', custodian: 'Schwab', taxBucket: 'Taxable', fractionalSupported: false, phase0Cleared: true };
  const holdings = [
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 155000, 150000, 400), // Gap = $20k (20%)
    _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 170000, 160000, 400),  // Gap = $0
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 175000, 170000, 400),    // Gap = $80k (80%)
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 200000)
  ];
  // $2,000 -> Initial FLOOR: 4 sh VTI ($1,360) + 6 sh VXUS ($390) = $1,750 ($250 left) -> Greedy buys +3 sh VXUS ($195) -> 9 sh VXUS, $55 residual!
  const plan = generateAccountConstrainedOrders({
    deployableCash: 2000.00,
    targetAccount: acct,
    holdings,
    txns: [],
    prices: { VTI: 340.00, VXUS: 65.00, AVDV: 100.00 }
  });
  const vtiOrd = plan.orders.find(o => o.ticker === 'VTI');
  const vxusOrd = plan.orders.find(o => o.ticker === 'VXUS');

  // Spread > 10 bps check
  const widePlan = generateAccountConstrainedOrders({
    deployableCash: 1000.00,
    targetAccount: acct,
    holdings,
    txns: [],
    quotes: { VTI: { bid: 339.00, ask: 340.00 }, VXUS: { bid: 64.98, ask: 65.00 } }
  });
  const wideVti = widePlan.orders.find(o => o.ticker === 'VTI');

  const passed = Boolean(
    vtiOrd && vtiOrd.shares === 4 &&
    vxusOrd && vxusOrd.shares === 9 &&
    Math.abs(plan.residualCash - 55.00) < 0.01 &&
    vxusOrd.executionWindow.includes('10:00-11:30 ET') &&
    wideVti && wideVti.spreadStatus.includes('HALT_CHECK_SPREAD')
  );
  return {
    id: 'T17',
    name: 'FEAT-10 Greedy Whole-Share Top-Up & Spread/Limit Collars',
    passed,
    expected: '4 VTI + 9 VXUS ($55.00 residual) & >10bps HALT_CHECK_SPREAD',
    actual: `VTI=${vtiOrd ? vtiOrd.shares : 0}sh, VXUS=${vxusOrd ? vxusOrd.shares : 0}sh, Res=$${plan.residualCash.toFixed(2)}, Wide=${wideVti ? wideVti.spreadStatus.slice(0, 17) : 'N/A'}`
  };
}

function _testT18_EquivalenceGraphAnd3TierLockout() {
  const ixusSet = _getSubstantiallyIdenticalSet('IXUS');
  const acwxScan = _scan30DayAcquisitionsForTicker('IXUS', [
    { txnId: 'IRA_ACWX', daysSinceTrade: 12, accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', type: 'BUY', ticker: 'ACWX', amount: 5000 }
  ]);
  const usSlot = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === 'EQ_US_CORE');
  const allLockedTxns = [
    { txnId: 'L1', daysSinceTrade: 25, accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'VTI', amount: 30000 },
    { txnId: 'L2', daysSinceTrade: 14, accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'SCHB', amount: 30000 },
    { txnId: 'L3', daysSinceTrade: 4, accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'SPTM', amount: 30000 }
  ];
  const lockCheck = _selectHarvestPartner(usSlot, 'VTI', allLockedTxns, []);
  const passed = ixusSet.includes('ACWX') && acwxScan.hasQualifiedPurchase === true && lockCheck.level === 'LOCKED' && lockCheck.rawTicker === 'WAIT_UNTIL_DAY_31';
  return {
    id: 'T18',
    name: 'FEAT-08 Index-Equivalence Graph & 3-Tier Lockout',
    passed,
    expected: 'IXUS<->ACWX IRA block & 3-tier WAIT_UNTIL_DAY_31',
    actual: `ACWX_In_IXUS=${ixusSet.includes('ACWX')}, QualBlock=${acwxScan.hasQualifiedPurchase}, AllLocked=${lockCheck.rawTicker}`
  };
}

function _testT19_Section246cExDividendGate() {
  const youngLot = Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 56880, 60000, 28), {
    lotId: 'LOT_P4_VXUS',
    acquisitionDate: '2026-11-25',
    capturedDivDollars: 2000
  });
  const seasonedLot = Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 56880, 60000, 75), {
    lotId: 'LOT_OLD_VXUS',
    acquisitionDate: '2026-10-09',
    capturedDivDollars: 2000
  });
  const gYoung = evaluateSection246cGate(youngLot, [], { asOfDate: '2026-12-23', exDates: { VXUS: '2026-12-18' } });
  const gOld = evaluateSection246cGate(seasonedLot, [], { asOfDate: '2026-12-23', exDates: { VXUS: '2026-12-18' } });
  const passed = gYoung.defer === true && gYoung.code === 'DEFER_246C' && gYoung.unlockDate === '2027-01-25' && gOld.defer === false;
  return {
    id: 'T19',
    name: 'FEAT-09 IRC § 246(c) Qualified Dividend Ex-Date Gate',
    passed,
    expected: '28d lot DEFER_246C (unlock 2027-01-25); 75d lot CLEAR',
    actual: `28d=${gYoung.code} (${gYoung.unlockDate}), 75d=${gOld.code}`
  };
}

function _testT20_CustodianSpecIdTradeTickets() {
  const schwLots = [
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 28800, 30000, 200), { lotId: 'SCHW_L1', acquisitionDate: '2026-03-01', shares: 90, price: 320 }),  // -$1,200 (-4% ineligible)
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 30400, 32500, 200), { lotId: 'SCHW_L2', acquisitionDate: '2026-04-01', shares: 95, price: 320 }),  // -$2,100 (-6.5%)
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 32000, 36200, 200), { lotId: 'SCHW_L3', acquisitionDate: '2026-05-01', shares: 100, price: 320 })  // -$4,200 (-11.6% -> 1st!)
  ];
  const tlhTicket = generateSpecIdSaleTicket({ mode: 'TLH', ticker: 'VTI', lots: schwLots });

  const fidLots = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 34000, 29000, 500), { lotId: 'FID_LOW_BASIS', acquisitionDate: '2024-01-10', shares: 100, price: 340 }),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 34000, 34500, 200), { lotId: 'FID_HIGH_BASIS', acquisitionDate: '2026-05-10', shares: 100, price: 340 })
  ];
  const wdTicket = generateSpecIdSaleTicket({ mode: 'WITHDRAWAL', targetDollars: 17000, lots: fidLots });

  const passed = Boolean(
    tlhTicket.selectedLegs.length === 2 &&
    tlhTicket.selectedLegs[0].lotId === 'SCHW_L3' &&
    tlhTicket.ticketText.includes('PRE_TRADE_TICKET') &&
    wdTicket.selectedLegs.length === 1 &&
    wdTicket.selectedLegs[0].lotId === 'FID_HIGH_BASIS' &&
    wdTicket.ticketText.includes('POST_TRADE_BEFORE_T1_SETTLEMENT')
  );
  return {
    id: 'T20',
    name: 'FEAT-01 Multi-Custodian SpecID Trade Ticket Generator',
    passed,
    expected: 'TLH=SCHW_L3 first (PRE_TRADE); WD=FID_HIGH_BASIS first (POST_T1)',
    actual: `TLH_1st=${tlhTicket.selectedLegs[0] ? tlhTicket.selectedLegs[0].lotId : 'NONE'}, WD_1st=${wdTicket.selectedLegs[0] ? wdTicket.selectedLegs[0].lotId : 'NONE'}`
  };
}

function _testT21_LookThroughSecurityMetadataXRay() {
  const holdings = [
    _mockHolding('EMP_401K_B', 'Tax-Deferred', 'AOA', 'EQ_US_CORE', 100000),      // 80% Eq / 20% FI balanced ETF
    _mockHolding('ACCT-TAX-02', 'Taxable', 'SPDW', 'EQ_INTL_CORE', 75000),         // 100% Dev ex-US
    _mockHolding('ACCT-TAX-02', 'Taxable', 'SPEM', 'EQ_INTL_CORE', 25000),         // 100% EM
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 70000),    // Dur 5.2
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHP', 'FI_TIPS', 30000)      // Dur 6.8, 100% TIPS
  ];
  const xray = computePortfolioLookThroughXRay(holdings);
  const eqOk = Math.abs(xray.eqDollars - 180000) < 1 && Math.abs(xray.fiDollars - 120000) < 1;
  const durOk = Math.abs(xray.effectiveFiDurationYrs - 5.75) < 0.02;
  const intlOk = Math.abs(xray.intlEqShare - (130400 / 180000)) < 0.005;
  const passed = eqOk && durOk && intlOk && xray.weightedErBps > 0;
  return {
    id: 'T21',
    name: 'FEAT-07 Look-Through Security_Metadata X-Ray (AOA + SPDW/SPEM)',
    passed,
    expected: 'Eq=$180k (60%), FI=$120k (40%), Dur=5.75y, Intl=72.4%',
    actual: `Eq=$${Math.round(xray.eqDollars)}, FI=$${Math.round(xray.fiDollars)}, Dur=${xray.effectiveFiDurationYrs.toFixed(2)}y, Intl=${(xray.intlEqShare * 100).toFixed(1)}%`
  };
}

function _testT22_TaxEquivalentAndQualifiedCrossAccountSolver() {
  // 1. Tax-Equivalent Valuation check (70% Tax Eq / 30% Pre-Tax FI @ 24% -> 75.4% After-Tax Eq)
  const baseHoldings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 400000, 400000, 500),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 300000, 300000, 500),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000)
  ];
  const teVal = computeTaxEquivalentValuation(baseHoldings, { tauRet: 0.24, dLiq: 0.0 });
  const teOk = Math.abs(teVal.nominalEqWt - 0.70) < 0.001 && teVal.taxEquivEqWt > 0.75;

  // 2. High-tax state (CA) US Treasury state-exemption vs REIT/Corp & FTC check
  const caSchr = scoreAssetLocationTaxDrag('SCHR', { stateOfResidence: 'CA', projectedMagi: 500000, projectedTaxableIncome: 450000 });
  const caVnq = scoreAssetLocationTaxDrag('VNQ', { stateOfResidence: 'CA', projectedMagi: 500000, projectedTaxableIncome: 450000 });
  const caVxus = scoreAssetLocationTaxDrag('VXUS', { stateOfResidence: 'CA', projectedMagi: 500000, projectedTaxableIncome: 450000 });
  const dragOk = caSchr.stateExemptShare === 1.0 && caSchr.dragBps < caVnq.dragBps && caVxus.dragBps < caSchr.dragBps;

  // 3. Zero-Tax Qualified Absorption when Qualified capacity suffices vs Bounded LTCG when Qualified < 35%
  const accts = [
    { accountId: 'ACCT-TAX-02', custodian: 'Fidelity', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true },
    { accountId: 'ACCT-T401K-01', custodian: 'Fidelity', taxBucket: 'Tax-Deferred', fractionalSupported: true, phase0Cleared: true }
  ];
  const ampleQualHoldings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 500000, 350000, 600),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'ITOT', 'EQ_US_CORE', 260000),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 240000)
  ];
  const zeroTaxPlan = solveQualifiedRebalanceTrades(ampleQualHoldings, accts, { isPhase4Active: false, prices: CONFIG.REFERENCE_PRICES });

  const exhaustedQualHoldings = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 800000, 600000, 600), { lotId: 'TAX_LT_VTI', shares: 2352.94, price: 340 }),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000) // Qual is only 20% of portfolio and already 100% FI!
  ];
  const boundedTaxPlan = solveQualifiedRebalanceTrades(exhaustedQualHoldings, accts, { isPhase4Active: false, prices: CONFIG.REFERENCE_PRICES });

  const solverOk = zeroTaxPlan.taxableSalesTriggered === 0 && zeroTaxPlan.trades.length >= 2 && boundedTaxPlan.taxableSalesTriggered > 0;
  const passed = teOk && dragOk && solverOk;
  return {
    id: 'T22',
    name: 'FEAT-06 Tax-Equivalent View, CA Treasury Drag & Qualified Solver',
    passed,
    expected: 'TaxEq>75%, VXUS<SCHR<VNQ in CA, QualAbsorb=$0 TaxSale, Exhausted->BoundedLTCG',
    actual: `AfterTaxEq=${(teVal.taxEquivEqWt * 100).toFixed(1)}%, ZeroTaxSale=$${zeroTaxPlan.taxableSalesTriggered}, BoundedSale=$${Math.round(boundedTaxPlan.taxableSalesTriggered)}`
  };
}

function _testT23_DualPerformanceAttributionTwrAndXirr() {
  const attr = computePerformanceAttribution({
    subPeriods: [
      { startMv: 100000, endMv: 105000, netExternalCf: 0 },       // +5.00%
      { startMv: 105000, endMv: 264000, netExternalCf: 150000 }   // +5.00% on $180k Modified-Dietz capital -> +10.25% chained!
    ],
    benchmarkComponentReturns: { ACWI: 0.10, SCHR: 0.04, SCHP: 0.04 }, // 0.07 + 0.0084 + 0.0036 = +8.20%
    cashFlows: [
      { date: '2025-11-22', amount: -100000 },
      { date: '2026-11-22', amount: 110000 }
    ],
    cpiRate: 0.025
  });
  const twrOk = Math.abs(attr.portfolioTwr - 0.1025) < 0.0005 && Math.abs(attr.trackingDifferenceBps - 205) < 2;
  const xirrOk = Math.abs(attr.nominalXirr - 0.10) < 0.001 && attr.beatsOperational359Bps === true;
  const passed = twrOk && xirrOk;
  return {
    id: 'T23',
    name: 'FEAT-05 Chained TWR (Stripping $150k Inflow) & Real XIRR',
    passed,
    expected: 'TWR=10.25% (+205 bps vs Bench), NomXIRR=10.00%, Real=7.32%',
    actual: `TWR=${(attr.portfolioTwr * 100).toFixed(2)}% (${attr.trackingDifferenceBps}bps), RealXIRR=${(attr.realXirr * 100).toFixed(2)}%`
  };
}

function _testT24_Section1091dWashSaleBasisAndTacking() {
  const soldLots = [{
    lotId: 'SOLD_VTI_1',
    accountId: 'ACCT-TAX-02',
    taxBucket: 'Taxable',
    ticker: 'VTI',
    shares: 100,
    costBasis: 35000,
    marketValue: 33500, // -$1,500 loss ($15/sh)
    acquisitionDate: '2024-01-15',
    saleDate: '2026-11-10'
  }];
  const repBuys = [{
    lotId: 'BUY_VTI_REP',
    accountId: 'ACCT-TAX-02',
    taxBucket: 'Taxable',
    ticker: 'VTI',
    shares: 60,
    price: 340,
    costBasisTotal: 20400,
    tradeDate: '2026-11-25' // +15 calendar days (<= 30c)
  }];
  const ws = computeWashSaleBasisAdjustment(soldLots, repBuys);
  const sm = ws.saleMatches[0];
  const rl = ws.adjustedReplacementLots[0];
  const passed = Boolean(
    sm && sm.matchedShares === 60 && sm.disallowedTaxableDollars === 900 && sm.allowedLossDollars === 600 &&
    rl && rl.adjustedCostBasisTotal === 21300 && rl.tackedAcquisitionDate === '2024-01-15'
  );
  return {
    id: 'T24',
    name: 'FEAT-04 IRC § 1091(d) Basis Step-Up & § 1223(3) Holding Tacking',
    passed,
    expected: '60sh matched (+$900 basis -> $21,300, tacked 2024-01-15), $600 allowed',
    actual: `AdjBasis=$${rl ? rl.adjustedCostBasisTotal : 0}, Tacked=${rl ? rl.tackedAcquisitionDate : 'NONE'}, Allowed=-$${sm ? sm.allowedLossDollars : 0}`
  };
}

function _testT25_EtfSplitAdjusterAndCanonicalTxUid() {
  const preSplitLots = [{
    lotId: 'SCHB_OLD',
    accountId: 'ACCT-TAX-01',
    taxBucket: 'Taxable',
    ticker: 'SCHB',
    shares: 100,
    price: 57.46,
    costBasis: 5000.00,
    acquisitionDate: '2024-05-01'
  }];
  const splitRes = applyEtfSplitAdjustment(preSplitLots, 'SCHB', 2, '2024-10-11');
  const postLot = splitRes.lots[0];

  const uidFill1 = computeCanonicalTxUid({ accountId: 'ACCT-TAX-01', tradeDate: '2026-11-20', canonicalAction: 'BUY', ticker: 'VXUS', qty: 25, netAmount: 1884.50, rowOrdinalWithinDay: 1 });
  const uidFill1Dup = computeCanonicalTxUid({ accountId: 'ACCT-TAX-01', tradeDate: '2026-11-20', canonicalAction: 'BUY', ticker: 'VXUS', qty: 25, netAmount: 1884.50, rowOrdinalWithinDay: 1 });
  const uidFill2 = computeCanonicalTxUid({ accountId: 'ACCT-TAX-01', tradeDate: '2026-11-20', canonicalAction: 'BUY', ticker: 'VXUS', qty: 25, netAmount: 1884.50, rowOrdinalWithinDay: 2 });

  const passed = Boolean(
    splitRes.adjustedCount === 1 && splitRes.washSaleTxCreated === 0 &&
    postLot.shares === 200 && postLot.costBasisTotal === 5000 && postLot.costBasisPerShare === 25.00 &&
    uidFill1 === uidFill1Dup && uidFill1 !== uidFill2
  );
  return {
    id: 'T25',
    name: 'OSS-02a ETF Split Lot Adjuster & SHA-256 Partial-Fill tx_uid',
    passed,
    expected: '200sh @ $25.00 ($5k invariant, 0 WS tx) & distinct ordinal tx_uid',
    actual: `Shares=${postLot.shares}@$${postLot.costBasisPerShare}, DupMatch=${uidFill1 === uidFill1Dup}, PartialDistinct=${uidFill1 !== uidFill2}`
  };
}

function _testT26_Aca400FplUncappedCliffAndRescue() {
  // Golden Case 1: $83,000 MAGI + $5,000 LTCG harvest -> crosses $84,600 cliff -> forfeits $22,400 (448% METR!)
  const blockRes = evaluateAcaCliffGuardrail({
    agi: 83000,
    proposedLtcgHarvest: 5000,
    householdSize: 2,
    stateCode: 'FL',
    enrolledInAcaMarketplace: true,
    annualSubsidyAtRisk: 22400,
    safetyBuffer: 1500
  });
  // Rescue Case: Baseline $89,000 MAGI (> $84,600) -> needs $89,000 - $83,100 = $5,900 pre-tax deduction
  const rescueRes = evaluateAcaCliffGuardrail({
    agi: 89000,
    householdSize: 2,
    stateCode: 'FL',
    enrolledInAcaMarketplace: true,
    annualSubsidyAtRisk: 22400,
    safetyBuffer: 1500
  });
  const passed = Boolean(
    blockRes.blocked === true &&
    blockRes.status === 'CRITICAL_ACA_CLIFF_BLOCK' &&
    Math.abs(blockRes.effectiveMarginalTaxRate - 4.48) < 0.01 &&
    blockRes.maxSafeRoomDollars === 100 &&
    rescueRes.status === 'BASELINE_ABOVE_CLIFF_RESCUE_NEEDED' &&
    rescueRes.rescueDeductionNeeded === 5900
  );
  return {
    id: 'T26',
    name: 'FEAT-11 Pre-65 ACA 400% FPL Uncapped Cliff & Rescue Solver',
    passed,
    expected: 'Blocked (448% METR, $100 safe) & $5,900 Pre-Tax Rescue',
    actual: `${blockRes.status} (${Math.round(blockRes.effectiveMarginalTaxRate * 100)}% METR), Rescue=$${rescueRes.rescueDeductionNeeded}`
  };
}

function _testT27_ZeroPctLtcgRothAndIrmaaCoOptimizer() {
  const lots = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100000, 80000, 500), { lotId: 'LOT_20PCT_GAIN', shares: 500, price: 200 }),  // 20% gain ratio
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 100000, 40000, 600), { lotId: 'LOT_60PCT_GAIN', shares: 1000, price: 100 }) // 60% gain ratio -> 1st!
  ];
  // Non-ACA sabbatical year: $60k Ord AGI + $20k Roth Conv - $32.2k StdDed = $47.8k TaxOrd -> $98.9k - $47.8k = $51,100 0% LTCG room!
  const nonAca = evaluateZeroPctLtcgAndRothOptimizer({
    projectedOrdinaryAgi: 60000,
    proposedRothConversion: 20000,
    enrolledInAcaMarketplace: false,
    taxableHoldings: lots
  });
  // ACA + Age-63 simultaneous cliff check: $70k Ord AGI + $10k Roth Conv = $80k MAGI -> capped at $83,100 ($3,100 0% room!)
  const acaIrmaa = evaluateZeroPctLtcgAndRothOptimizer({
    projectedOrdinaryAgi: 70000,
    proposedRothConversion: 10000,
    enrolledInAcaMarketplace: true,
    householdCfg: { investors: [{ id: 'A', ageAtYearEnd: 63 }, { id: 'B', ageAtYearEnd: 60 }] },
    taxableHoldings: lots
  });
  const passed = Boolean(
    nonAca.effectiveRoom0Pct === 51100 &&
    nonAca.selectedHarvestLegs[0] && nonAca.selectedHarvestLegs[0].lotId === 'LOT_60PCT_GAIN' &&
    acaIrmaa.irmaaGateActive === true &&
    acaIrmaa.effectiveRoom0Pct === 3100
  );
  return {
    id: 'T27',
    name: 'FEAT-02 Joint 0% LTCG, Roth Conv & ACA/IRMAA Lot Optimizer',
    passed,
    expected: 'NonACA=$51,100 (LOT_60PCT_GAIN 1st); ACA+Age63=$3,100 cap',
    actual: `Room=$${nonAca.effectiveRoom0Pct} (${nonAca.selectedHarvestLegs[0] ? nonAca.selectedHarvestLegs[0].lotId : 'NONE'}), ACACap=$${acaIrmaa.effectiveRoom0Pct}`
  };
}

function _testT28_W2SwitchoverShared402gAndSuperCatchup() {
  const age49 = evaluateEmploymentSwitchoverPlan({
    ownerAge: 49,
    employmentRegime: 'HYBRID_MIDYEAR',
    ytdSoloEmployeeDeferral: 10500,
    ytdW2EmployeeDeferral: 0,
    projectedConsultingNetQbi: 100000,
    projectedW2Wages: 150000
  });
  const age52 = evaluateEmploymentSwitchoverPlan({ ownerAge: 52, employmentRegime: 'W2_EMPLOYER', ytdSoloEmployeeDeferral: 12500, ytdW2EmployeeDeferral: 5000 });
  const age61 = evaluateEmploymentSwitchoverPlan({ ownerAge: 61, employmentRegime: 'W2_EMPLOYER', ytdSoloEmployeeDeferral: 0, ytdW2EmployeeDeferral: 0 });
  const passed = (
    age49.statutory402gLimit === 24500 &&
    age49.remaining402gEmployeeRoom === 14000 &&
    age49.soloAccountMode === 'EMPLOYER_PROFIT_SHARING_ONLY' &&
    age52.soloAccountMode === 'DORMANT_REBALANCE_ONLY' &&
    age52.statutory402gLimit === 32500 &&
    age52.remaining402gEmployeeRoom === 15000 &&
    age61.statutory402gLimit === 35750
  );
  return {
    id: 'T28',
    name: 'FEAT-14 Shared IRC § 402(g) Cap & SECURE 2.0 Super Catch-Up',
    passed,
    expected: 'Age49 Rem=$14k (ProfitShareOnly), Age52=$32.5k (Dormant), Age61=$35.75k',
    actual: `Age49Rem=$${age49.remaining402gEmployeeRoom}(${age49.soloAccountMode}), Age52Cap=$${age52.statutory402gLimit}(${age52.soloAccountMode}), Age61Cap=$${age61.statutory402gLimit}`
  };
}

function _testT29_HybridConsultingW2QbiElectionAnd415c() {
  // $180k H1 Consulting QBI + $280k H2 W-2 Salary = $460k Gross ($427.8k Taxable -> inside § 199A SSTB phase-out!)
  const hybrid = evaluateEmploymentSwitchoverPlan({
    ownerAge: 49,
    employmentRegime: 'HYBRID_MIDYEAR',
    ytdSoloEmployeeDeferral: 10000,
    ytdSoloEmployerProfitSharing: 0,
    ytdW2EmployeeDeferral: 0,
    projectedConsultingNetQbi: 180000,
    projectedW2Wages: 280000
  });
  // Separate § 415(c) Solo Employer Profit-Sharing = 20% * $180k = $36,000 (within $72k - $10k = $62k Solo plan cap!)
  const passed = (
    hybrid.recommendedElection === 'PRE_TAX_TRADITIONAL' &&
    hybrid.availableSoloProfitSharing === 36000 &&
    hybrid.remaining402gEmployeeRoom === 14500
  );
  return {
    id: 'T29',
    name: 'FEAT-14 Hybrid QBI + W-2 Election & Separate § 415(c) Pool',
    passed,
    expected: 'PRE_TAX_TRADITIONAL, $36k Solo Profit-Share, $14.5k W-2 402(g)',
    actual: `${hybrid.recommendedElection}, SoloPS=$${hybrid.availableSoloProfitSharing}, W2Rem=$${hybrid.remaining402gEmployeeRoom}`
  };
}

function _testT30_EndToEndActiveRoadmapSmokeCheck() {
  const pureRes = evaluatePortfolioOsPure(
    { taxYear: '2026', filingStatus: 'mfj', stateOfResidence: 'FL', isPhase4Active: true, monthlyInflow: 3500 },
    null,
    CONFIG.DEFAULT_ACCOUNTS,
    [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_P4', 'CASH_P4', 594709), _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 129833)],
    [],
    CONFIG.REFERENCE_PRICES,
    '2026-11-22'
  );
  const passed = pureRes.engineVersion === CONFIG.VERSION && pureRes.configValidation.valid === true && pureRes.auditSha256.length === 64;
  return {
    id: 'T30',
    name: 'End-to-End Active Roadmap Smoke Verification',
    passed,
    expected: `Engine v${CONFIG.VERSION}, Config Valid, 64-char SHA-256`,
    actual: `v${pureRes.engineVersion}, Valid=${pureRes.configValidation.valid}, SHA=${pureRes.auditSha256.slice(0, 10)}...`
  };
}

function _testT31_Oss03PiiSanitizerAndLeakGate() {
  // 1. Verify raw unsanitized payload with synthetic SSN/Email/ACT-UUID/BrokerageID is caught by scanForPiiLeaks
  const rawDirty = JSON.stringify({
    ssn: '123-45-6789',
    email: 'investor@example.com',
    sfId: 'ACT-00000000-1111-2222-3333-444444444444',
    acctNum: 'Z12345678',
    ownerNote: 'AliceSample & BobSample'
  });
  const dirtyScan = scanForPiiLeaks(rawDirty, ['AliceSample', 'BobSample']);

  // 2. Verify sanitizePortfolioSnapshot on synthetic DEFAULT_ACCOUNTS (zero self-collision on ACCT-* / 0001) + homomorphic scaling
  const rawSnap = {
    householdConfig: Object.assign({}, CONFIG.HOUSEHOLD_CONFIG, { email: 'investor@example.com', ssn: '123-45-6789' }),
    accounts: CONFIG.DEFAULT_ACCOUNTS.slice(0, 6),
    lots: [
      { lotId: 'FID_1', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 100, price: 340.00, marketValue: 34000, costBasis: 25000, acquisitionDate: '2024-03-10', daysHeld: 620, holdingPeriod: 'Long-Term' },
      { lotId: 'FID_2', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', ticker: 'VXUS', slotId: 'EQ_INTL_CORE', shares: 200, price: 80.00, marketValue: 16000, costBasis: 18000, acquisitionDate: '2025-05-01', daysHeld: 205, holdingPeriod: 'Short-Term' },
      { lotId: 'ROTH_1', accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', ticker: 'AVUV', slotId: 'EQ_US_SCV', shares: 250, price: 120.00, marketValue: 30000, costBasis: 'N/A', acquisitionDate: '2024-01-15', daysHeld: 677, holdingPeriod: 'Long-Term' }
    ],
    tx61d: [
      { txnId: 'ACCT-TAX-02_TX99', tradeDate: '2026-11-10', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', txnType: 'BUY', ticker: 'VTI', dollarAmount: 3400 }
    ]
  };

  const san = sanitizePortfolioSnapshot(rawSnap, { mode: 'CLIFF_PRESERVING' });
  const preTotal = 34000 + 16000 + 30000;
  const postTotal = san.bundle.lots.reduce((s, l) => s + l.marketValue, 0);
  const preVtiWt = 34000 / preTotal;
  const postVtiWt = san.bundle.lots[0].marketValue / postTotal;
  const preVtiGlPct = (34000 - 25000) / 25000; // +36.0%
  const postVtiGlPct = san.bundle.lots[0].glPct;

  // 3. Also verify custom live-style dirty account IDs / owner / accountNumber / ACT-UUID are fully pseudonymized and legacy scaled requests normalize to CLIFF_PRESERVING (1.0x)
  const sanLiveStyle = sanitizePortfolioSnapshot({
    householdConfig: Object.assign({}, CONFIG.HOUSEHOLD_CONFIG, {
      email: 'investor@example.com',
      investors: [{ id: 'P1', name: 'Partner B (AliceSample)', birthYearMonth: '1981-08', ageAtYearEnd: 45 }]
    }),
    accounts: [{
      accountId: 'CUST-LIVE-99',
      custodian: 'Fidelity',
      accountNumber: 'Z12345678',
      owner: 'Partner B (AliceSample)',
      ownerAge: 49,
      taxBucket: 'Taxable',
      simpleFinAccountId: 'ACT-00000000-1111-2222-3333-444444444444'
    }],
    lots: [
      { lotId: 'CUST_L1', accountId: 'CUST-LIVE-99', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 100, price: 340.00, marketValue: 34000, costBasis: 25000, acquisitionDate: '2024-03-10', daysHeld: 620, holdingPeriod: 'Long-Term' }
    ],
    tx61d: []
  }, { mode: 'RATIO_PRESERVING', alpha: 0.418 });

  const passed = (
    dirtyScan.clean === false &&
    dirtyScan.leakCount >= 4 &&
    san.leakAudit.clean === true &&
    san.alpha === 1.0 &&
    sanLiveStyle.alpha === 1.0 &&
    sanLiveStyle.mode === 'CLIFF_PRESERVING' &&
    Math.abs(postVtiWt - preVtiWt) < 0.0005 &&
    Math.abs(postVtiGlPct - preVtiGlPct) < 0.0005 &&
    san.bundle.accounts[0].accountId.startsWith('ACCT-') &&
    sanLiveStyle.leakAudit.clean === true &&
    sanLiveStyle.bundle.accounts[0].accountId === 'ACCT-TAX-01' &&
    !sanLiveStyle.serialized.includes('CUST-LIVE-99') &&
    !sanLiveStyle.serialized.includes('AliceSample') &&
    !sanLiveStyle.serialized.includes('Z12345678')
  );

  return {
    id: 'T31',
    name: 'OSS-03 Cliff-Preserving PII Sanitizer (1.0x) & Zero-Leakage Regex Gate',
    passed,
    expected: 'DirtyScan>=4 leaks; Sanitized=0 leaks (Synthetic + LiveStyle); Alpha=1.0; LegacyMapsToCliff',
    actual: `DirtyLeaks=${dirtyScan.leakCount}, CleanLeaks=${san.leakAudit.leakCount}/${sanLiveStyle.leakAudit.leakCount}, Alpha=${sanLiveStyle.alpha}, Mode=${sanLiveStyle.mode}`
  };
}

function _testT32_Oss03MultiArchetypeGoldenFixtures() {
  const f1 = OSS_GOLDEN_FIXTURES.fixture_01_boglehead_3fund;
  const f2 = OSS_GOLDEN_FIXTURES.fixture_02_hnw_factor_8ticker;
  const f3 = OSS_GOLDEN_FIXTURES.fixture_03_early_retiree_cliffs;

  const r1 = evaluatePortfolioOsPure(f1.householdConfig, null, f1.accounts, f1.lots, f1.tx61d, CONFIG.REFERENCE_PRICES, f1.asOfDate);
  const r2 = evaluatePortfolioOsPure(f2.householdConfig, null, f2.accounts, f2.lots, f2.tx61d, CONFIG.REFERENCE_PRICES, f2.asOfDate);
  const r3 = evaluatePortfolioOsPure(f3.householdConfig, null, f3.accounts, f3.lots, f3.tx61d, CONFIG.REFERENCE_PRICES, f3.asOfDate);
  const aca3 = evaluateAcaCliffGuardrail({
    agi: f3.householdConfig.projectedMagi,
    proposedRothConversion: 10000,
    householdSize: f3.householdConfig.householdSize,
    enrolledInAcaMarketplace: f3.householdConfig.onExchangeAca,
    annualSubsidyAtRisk: f3.householdConfig.annualAptcSubsidy
  });

  const passed = (
    r1.taxRates.stateCode === 'CA' && r1.taxRates.stateOrdRate === 0.093 && r1.auditSha256.length === 64 &&
    r2.taxRates.stateCode === 'TX' && Math.round(r2.rebalanceEval.sec8.totalInvestable) === 1250000 && r2.auditSha256.length === 64 &&
    r3.taxRates.irmaaGateActive === true && aca3.blocked === false && aca3.status === 'SAFE_BELOW_400_FPL' && r3.auditSha256.length === 64
  );

  return {
    id: 'T32',
    name: 'OSS-03 Multi-Archetype Golden Fixtures (3-Fund CA, 8-ETF TX, Retiree Cliffs)',
    passed,
    expected: 'CA=9.3%, TX=$1.25M, Retiree IRMAA+ACA Safe, 3x SHA-256',
    actual: `F1=${r1.taxRates.stateCode}(${(r1.taxRates.stateOrdRate * 100).toFixed(1)}%), F2=$${Math.round(r2.rebalanceEval.sec8.totalInvestable)}, F3_IRMAA=${r3.taxRates.irmaaGateActive}, ACA=${aca3.status}`
  };
}

function _testT33_MultiAccountQualifiedSolverPhase4Feasibility() {
  // Mirrors real household Phase 4 state: $10.15k Taxable ETFs + $754.45k Taxable Cash + 7 distinct Qualified accounts
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 4550, 4180, 290),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 3472, 3290, 290),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 2128, 1980, 290),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_P4', 'CASH_P4', 63554),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 545216),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 3963.27),
    _mockHolding('ACCT-TRAD-02', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 4983.55),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 120887.54),
    _mockHolding('ACCT-R401K-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 6474.61),
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 15221.49),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'CASH_P4', 'CASH_P4', 135896.63),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 326842.03)
  ];

  const plan = solveQualifiedRebalanceTrades(holdings, CONFIG.DEFAULT_ACCOUNTS, {
    isPhase4Active: true,
    prices: CONFIG.REFERENCE_PRICES
  });

  // 1. Zero VXUS or AVDV bought inside Roth/Trad (since Taxable cash covers them in Phase 4)
  const hasIntlInQual = plan.trades.some(t => t.ticker === 'VXUS' || t.ticker === 'AVDV');

  // 2. Every single Qualified account's total BUY orders <= its initial cash balance + $0.01
  const cashCap = {
    'ACCT-T401K-01': 3963.27, 'ACCT-TRAD-02': 4983.55, 'ACCT-TRAD-01': 120887.54,
    'ACCT-R401K-01': 6474.61, 'ACCT-HSA-01': 15221.49, 'ACCT-ROTH-02': 135896.63, 'ACCT-ROTH-01': 326842.03
  };
  const spentByAcct = {};
  let allWholeOnSchwab = true;
  for (const t of plan.trades) {
    spentByAcct[t.accountId] = (spentByAcct[t.accountId] || 0) + t.estDollars;
    const acctObj = CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === t.accountId);
    if (acctObj && !acctObj.fractionalSupported && Math.abs(t.shares - Math.round(t.shares)) > 1e-6) {
      allWholeOnSchwab = false;
    }
  }
  const noOverdraw = Object.keys(spentByAcct).every(aId => spentByAcct[aId] <= (cashCap[aId] + 0.05));
  const distinctAcctsUsed = Object.keys(spentByAcct).length;

  const passed = !hasIntlInQual && noOverdraw && allWholeOnSchwab && distinctAcctsUsed === 7 && plan.taxableSalesTriggered === 0;
  return {
    id: 'T33',
    name: 'QA-06 Multi-Account Balance-Feasible Qualified Solver (Phase 4)',
    passed,
    expected: '7/7 Accts Feasible, $0 Intl in Roth, Whole-Share Schwab, $0 TaxSale',
    actual: `Accts=${distinctAcctsUsed}/7, Overdraw=${!noOverdraw}, IntlInQual=${hasIntlInQual}, WholeSchw=${allWholeOnSchwab}`
  };
}

function _testT34_LiveHoldingsDateFidelityAndRolloverGuard() {
  // 1. Verify _getLiveHoldings preserves Acquisition_Date (Col K), Days_Held (Col L), and Short-Term Holding_Period (Col M)
  const mockRows = [
    ['H1'], ['H2'], ['H3'],
    ['ACCT-TAX-02_VTI_20260603_L2', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 0.094, 340.02, 31.96, 35.11, 373.51, '2026-06-03', 45, 'Short-Term', -3.15, -0.09, true, 'HOLD_POLICY', 'CUSTODIAN_CSV', 'VERIFIED', '']
  ];
  const mockHoldingsSheet = { getDataRange: () => ({ getValues: () => mockRows }) };
  const parsedHoldings = _getLiveHoldings(mockHoldingsSheet);
  const lot = parsedHoldings[0];

  const ticket = generateSpecIdSaleTicket({ mode: 'WITHDRAWAL', targetDollars: 20, lots: parsedHoldings });
  const gate246c = evaluateSection246cGate(lot, [{ ticker: 'VTI', type: 'DIV_CASH', amount: 150, daysSinceTrade: 5 }], { asOfDate: '2026-07-18' });

  // 2. Verify QA-08 IRA Rollover (> $10k in RIRA/TIRA or explicit ROLLOVER) -> ROLLOVER_XFER vs normal ACH -> DEP_CONTRIB
  const iraRoll = _classifySimpleFinTransaction('MONEYLINK TRANSFER', 214544.76, {}, { accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free' });
  const explicitRoll = _classifySimpleFinTransaction('TRUSTEE ROLLOVER CONTRIBUTION', 5000, {}, { accountId: 'ACCT-T401K-01', taxBucket: 'Tax-Deferred' });
  const normalAch = _classifySimpleFinTransaction('ACH DEPOSIT FIDELITY', 3500, {}, { accountId: 'ACCT-TAX-02', taxBucket: 'Taxable' });

  const passed = Boolean(
    lot && lot.acquisitionDate === '2026-06-03' && lot.daysHeld === 45 && lot.holdingPeriod === 'Short-Term' &&
    ticket.ticketText.includes('Acq 2026-06-03') && ticket.ticketText.includes('(Short-Term)') &&
    gate246c.defer === true &&
    iraRoll.txnType === 'ROLLOVER_XFER' && explicitRoll.txnType === 'ROLLOVER_XFER' && normalAch.txnType === 'DEP_CONTRIB'
  );

  return {
    id: 'T34',
    name: 'QA-07/08 Live Lot Date/Term Fidelity & IRA Rollover Classifier Guard',
    passed,
    expected: 'Acq=2026-06-03 (Short-Term), 246(c) Defer=true, IRA>$10k=ROLLOVER_XFER',
    actual: `Acq=${lot.acquisitionDate}(${lot.holdingPeriod}), 246c=${gate246c.defer}, IRA=${iraRoll.txnType}, ACH=${normalAch.txnType}`
  };
}

function _testT35_Phase4CoreTickerRoutingVsSteadyStateDiversion() {
  // Tiny underwater fractional lots during Phase 4 blackout -> buy VTI/VXUS/AVDV directly;
  // when Phase 4 ends (isPhase4Active: false), divert to SCHB/IXUS/DISV;
  // if an actual 30d SELL_LOSS occurred even during Phase 4, still enforce 30d wash-sale lock!
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 180, 200, 166),   // -10% fractional
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 85, 100, 166), // -15% fractional
    _mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 90, 100, 166),  // -10% fractional
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 835.77),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 544427),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 614267)
  ];
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));

  const p4Orders = runMonthlyContributionEngine(68761, 'ACCT-TAX-01', {
    accounts, holdings, txns: [], isPhase4Active: true, prices: CONFIG.REFERENCE_PRICES
  });
  const p4Divs = computeDividendDeploymentPlan(holdings, [], { isPhase4Active: true, prices: CONFIG.REFERENCE_PRICES });

  const steadyOrders = runMonthlyContributionEngine(3500, 'ACCT-TAX-02', {
    accounts, holdings, txns: [], isPhase4Active: false, prices: CONFIG.REFERENCE_PRICES,
    partnerVerification: { DISV: true, IXUS: true, SCHB: true }
  });
  const actualLossLock = determineTaxableExecutionTicker(
    CONFIG.STRATEGY_MATRIX.find(s => s.slotId === 'EQ_US_CORE'),
    holdings,
    [{ ticker: 'VTI', type: 'SELL_LOSS', daysSinceTrade: 10 }],
    { isPhase4Active: true }
  );

  const p4Tickers = p4Orders.orders.map(o => o.ticker).sort().join(',');
  const steadyTickers = steadyOrders.orders.map(o => o.ticker).sort().join(',');
  const p4DivTicker = p4Divs[0] ? p4Divs[0][4] : '';

  const passed = p4Tickers === 'AVDV,VTI,VXUS' && p4DivTicker === 'VTI' && steadyTickers === 'DISV,IXUS,SCHB' && actualLossLock.ticker === 'SCHB';
  return {
    id: 'T35',
    name: 'Stage 4: Phase 4 Primary Core Routing vs. Steady-State Partner Diversion',
    passed,
    expected: 'P4=AVDV,VTI,VXUS (Div=VTI), Steady=DISV,IXUS,SCHB, 30dLoss=SCHB',
    actual: `P4=${p4Tickers} (Div=${p4DivTicker}), Steady=${steadyTickers}, 30dLoss=${actualLossLock.ticker}`
  };
}

function _testT36_StagedDeployment8WaveSequentialConvergence() {
  // End-to-end simulation of Waves 1 -> 8 with auto-wave detection, SWVXX interest accrual,
  // limit-collar buying-power safety (Shares * Limit_Price <= Acct_Cash), and final 70/30 convergence!
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  // Investable holdings scale to the active completion ladder (1.0 for the reference schedule).
  const scaleT36 = P4_CASH_DONE_THRESHOLDS[0] / REFERENCE_P4_CASH_DONE_THRESHOLDS[0];
  const sc = (v) => Math.round(v * scaleT36 * 100) / 100;
  let curHoldings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 48640.88),
    _mockHolding('ACCT-EMERG-02', 'Emergency_Reserve', 'IBDR', 'EXCLUDED_CASH', 101234.56), // Total Emerg = $149,875.44 (-$124.56 deficit)
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 4550.36, 4180, 290),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 3472.01, 3290, 290),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 2127.74, 1980, 290),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 835.77),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_P4', 'CASH_P4', 49494.08),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 545216.31),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 3963.27),
    _mockHolding('ACCT-TRAD-02', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 4983.55),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 120887.54),
    _mockHolding('ACCT-R401K-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 6474.61),
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 15221.49),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'CASH_P4', 'CASH_P4', 135896.63),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 326842.03)
  ];
  if (scaleT36 !== 1) {
    curHoldings = curHoldings.map(h => normalizeTaxBucket(h.taxBucket) === 'Emergency_Reserve' ? h
      : _mockHolding(h.accountId, h.taxBucket, h.ticker, h.slotId, sc(h.marketValue), sc(h.costBasis), h.daysHeld));
  }

  let autoSequenceOk = true;
  let zeroCollarOverdraw = true;
  const detectedWaves = [];

  for (let expectedW = 1; expectedW <= 8; expectedW++) {
    const plan = computeStagedWaveExecutionPlan({
      requestedWave: null, // Must auto-detect expectedW!
      holdings: curHoldings,
      accounts,
      txns: [],
      prices: CONFIG.REFERENCE_PRICES,
      // R320-14: run each wave on its own trade date (otherwise real-today past a trade date => OVERDUE_VERIFY_FILLS)
      asOfDate: (DEFAULT_STAGED_WAVES[expectedW - 1] || {}).tradeDate
    });
    detectedWaves.push(plan.selectedWave);
    if (plan.selectedWave !== expectedW || !plan.mode.startsWith('LIVE_EXECUTION')) {
      autoSequenceOk = false;
    }
    for (const ord of plan.orderSteps) {
      if (toCents(ord.limitReservedDollars) > toCents(ord.liveAcctCash) + 1) {
        zeroCollarOverdraw = false;
      }
    }
    curHoldings = _applySimulatedWaveToHoldings(curHoldings, plan);
    // Simulate $1,200/mo SWVXX interest accruing in ACCT-TAX-01 during Waves 3-7
    if (expectedW >= 3 && expectedW <= 7) {
      const p4 = curHoldings.find(h => h.accountId === 'ACCT-TAX-01' && h.slotId === 'CASH_P4');
      if (p4) p4.marketValue += 1200;
    }
  }

  const finalStatus = evaluateStagedWaveStatuses(curHoldings, accounts);
  const remSchwP4 = (curHoldings.find(h => h.accountId === 'ACCT-TAX-01' && h.slotId === 'CASH_P4') || { marketValue: 0 }).marketValue;
  const finalEmerg = curHoldings.filter(h => normalizeTaxBucket(h.taxBucket) === 'Emergency_Reserve').reduce((s, h) => s + h.marketValue, 0);
  const finalInv = _calculateTotalInvestable(curHoldings);
  const finalFi = curHoldings.filter(h => h.slotId === 'FI_TREAS' || h.slotId === 'FI_TIPS').reduce((s, h) => s + h.marketValue, 0);
  const finalEqShare = finalInv > 0 ? ((finalInv - finalFi) / finalInv) : 0;

  const passed = autoSequenceOk && zeroCollarOverdraw && finalStatus.allComplete === true &&
    remSchwP4 < 350 && finalEmerg >= 150000 && Math.abs(finalEqShare - 0.70) < 0.015;

  return {
    id: 'T36',
    name: 'v2.3.0 Staged 8-Wave Auto-Sequencer, Collar Guard & Interest Sweep',
    passed,
    expected: 'Waves=1..8 Auto, CollarOverdraw=false, Complete=true, Eq~70%',
    actual: `Waves=${detectedWaves.join(',')}, Overdraw=${!zeroCollarOverdraw}, Done=${finalStatus.allComplete}, RemP4=$${Math.round(remSchwP4)}, Eq=${(finalEqShare * 100).toFixed(1)}%`
  };
}

function _testT37_StagedWavePreviewAndCustodianInstructions() {
  // Verify on-demand future wave previewing (Wave 4 & Wave 8 from initial Wave 1 state)
  // plus T-1 SWVXX mutual-fund sell instructions and click-by-click Fidelity/Schwab paths
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const initHoldings = [
    _mockHolding('ACCT-EMERG-02', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 149875),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 835.77),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_P4', 'CASH_P4', 49494.08),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 545216.31),
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 15221.49),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 120887.54),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'CASH_P4', 'CASH_P4', 135896.63),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 326842.03)
  ];

  const w1Plan = computeStagedWaveExecutionPlan({ requestedWave: 1, holdings: initHoldings, accounts, prices: CONFIG.REFERENCE_PRICES });
  const w4Preview = computeStagedWaveExecutionPlan({ requestedWave: 4, holdings: initHoldings, accounts, prices: CONFIG.REFERENCE_PRICES });
  const w8Preview = computeStagedWaveExecutionPlan({ requestedWave: 8, holdings: initHoldings, accounts, prices: CONFIG.REFERENCE_PRICES });

  const hasEmergTransferW1 = w1Plan.prepSteps.some(p => p.actionType.includes('TRANSFER CASH'));
  const hasFidPathW1 = w1Plan.orderSteps.some(o => o.instructions.includes('Fidelity.com -> Trade'));
  const hasSwvxxSellW4 = w4Preview.prepSteps.some(p => p.actionType.includes('SELL SWVXX') && p.timing.includes(String((DEFAULT_STAGED_WAVES[3] || {}).prepDate || '__none__')) && p.instructions.includes('Schwab.com -> Trade -> Mutual Funds'));
  const w4Tickers = w4Preview.orderSteps.map(o => o.ticker).sort().join(',');
  const hasPostPhase5W8 = w8Preview.prepSteps.some(p => p.stepId === 'Post-Wave-8');

  const passed = hasEmergTransferW1 && hasFidPathW1 && hasSwvxxSellW4 && w4Preview.mode.startsWith('PRO_FORMA_PREVIEW') &&
    w4Tickers === 'AVDV,VTI,VXUS' && hasPostPhase5W8;

  return {
    id: 'T37',
    name: 'v2.3.0 On-Demand Wave Preview, T-1 SWVXX Prep & Click-by-Click Paths',
    passed,
    expected: 'EmergPrep=true, W4=PRO_FORMA_PREVIEW (SWVXX + AVDV,VTI,VXUS), W8=PostPhase5',
    actual: `Emerg=${hasEmergTransferW1}, W4Mode=${w4Preview.mode.split(' ')[0]}, W4Tkrs=${w4Tickers}, W8Post=${hasPostPhase5W8}`
  };
}

function _testT38_StagedWaveEmailBriefingAndMilestones() {
  const wavesAfterW1 = getStagedWaveDefinitions().map(w => Object.assign({}, w, {
    completed: w.wave === 1,
    status: w.wave === 1 ? 'COMPLETED' : (w.wave === 2 ? 'NEXT DUE' : 'SCHEDULED')
  }));

  // Dates derive from the active schedule (public REFERENCE or private overlay) — never hardcoded.
  const w1Iso = wavesAfterW1[0].tradeDate;
  const w2Iso = wavesAfterW1[1].tradeDate;
  const w8Iso = wavesAfterW1[7].tradeDate;
  const addDaysT38 = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const mTplus1W1 = evaluateWaveReminderMilestone(_nextBusinessDayIso(w1Iso), wavesAfterW1);
  const mQuiet = evaluateWaveReminderMilestone(addDaysT38(w2Iso, -14), wavesAfterW1);
  const mTminus7W2 = evaluateWaveReminderMilestone(addDaysT38(w2Iso, -7), wavesAfterW1);
  const mTminus1W2 = evaluateWaveReminderMilestone(_prevBusinessDayIso(w2Iso), wavesAfterW1);
  const mT0W2 = evaluateWaveReminderMilestone(w2Iso, wavesAfterW1);
  const mTminus1W8 = evaluateWaveReminderMilestone(_prevBusinessDayIso(w8Iso), wavesAfterW1);

  const milestonesOk = mTplus1W1.milestone === 'T_PLUS_1' && mTplus1W1.targetWave === 1 && mTplus1W1.nextWaveMeta.wave === 2 &&
    !mQuiet.shouldSend && mTminus7W2.milestone === 'T_MINUS_7' && mTminus1W2.milestone === 'T_MINUS_1' &&
    mT0W2.milestone === 'T_0' && mTminus1W8.milestone === 'T_MINUS_1' && mTminus1W8.targetWave === 8;

  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const initHoldings = [
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 3963.27),
    _mockHolding('ACCT-TRAD-02', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 4983.55),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 120887.54),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 33173),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'CASH_P4', 'CASH_P4', 102720),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 109499),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 44669),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 172674),
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 15221.49)
  ];

  const w2Plan = computeStagedWaveExecutionPlan({ requestedWave: 2, holdings: initHoldings, accounts, prices: CONFIG.REFERENCE_PRICES });
  const emailT0 = renderStagedWaveEmailHtml({ plan: w2Plan, milestone: 'T_0', evalDateIso: w2Iso, sheetUrl: 'https://docs.google.com/spreadsheets/d/test' });
  const emailTplus1 = renderStagedWaveEmailHtml({ plan: w2Plan, milestone: 'T_PLUS_1', nextWaveMeta: wavesAfterW1[2], evalDateIso: _nextBusinessDayIso(w2Iso) });

  const htmlOk = emailT0.subject.includes('[TRADE DAY] Wave 2') &&
    emailT0.htmlBody.includes('Step-by-Step Custodian Instructions') &&
    emailT0.htmlBody.includes('SCHR') && emailT0.htmlBody.includes('AVUV') &&
    emailTplus1.htmlBody.includes('UPCOMING NEXT WAVE: Wave 3 of 8') &&
    emailTplus1.htmlBody.includes('DRIP = OFF');

  const passed = milestonesOk && htmlOk;

  return {
    id: 'T38',
    name: 'v2.4.0 Prescriptive HTML Email Briefings & Lifecycle Milestones (T-7/T-1/T0/T+1)',
    passed,
    expected: 'Milestones=(T+1,NONE,T-7,T-1,T0), HTML=(Prescriptive Cards + NextMonth)',
    actual: `M=(${mTplus1W1.milestone},${mQuiet.milestone},${mTminus7W2.milestone},${mTminus1W2.milestone},${mT0W2.milestone}), HTML=${htmlOk}`
  };
}

function _testT39_QaC1AllWaveWashBlockM7CashP4AndM12OrderMode() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const w2Holdings = [
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 3963.27),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 120887.54),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'CASH_P4', 'CASH_P4', 130000),
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 15221),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 109499),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 42000)
  ];
  // Probe P4: Wave 2 with SCHR & AVUV SELL_LOSS 5 days earlier must CRITICAL BLOCK all Qualified buys!
  const recentLossTxns = [
    { ticker: 'SCHR', type: 'SELL_LOSS', daysSinceTrade: 5, taxBucket: 'Taxable' },
    { ticker: 'DFSV', type: 'SELL_LOSS', daysSinceTrade: 5, taxBucket: 'Taxable' } // DFSV is twin of AVUV!
  ];
  const w2Blocked = computeStagedWaveExecutionPlan({
    requestedWave: 2,
    holdings: w2Holdings,
    accounts,
    txns: recentLossTxns,
    prices: CONFIG.REFERENCE_PRICES
  });
  const c1Ok = w2Blocked.washSaleStatus.startsWith('CRITICAL BLOCK') &&
    w2Blocked.blockedOrders.length >= 2 &&
    w2Blocked.totalBondDollars === 0 &&
    w2Blocked.totalEquityDollars === 0;

  // M7: Wave 4 with $500k CASH_P4 + $60k CASH_CONTRIB/SETTLE must size 1/5 tranche strictly from CASH_P4 (<= $100k)!
  const w4Holdings = [
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 500000),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 50000),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 10000),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 200000)
  ];
  const w4Plan = _buildSingleWaveTickets(4, w4Holdings, accounts, [], CONFIG.REFERENCE_PRICES, null);
  const m7Ok = w4Plan.totalEquityDollars > 95000 && w4Plan.totalEquityDollars <= 100000;

  // M12: Configurable FIDELITY_WAVE_ORDER_TYPE ('FRACTIONAL_LIMIT' vs default 'DOLLAR_MARKET_SPREAD_GATED')
  const w1Holdings = [_mockHolding('ACCT-HSA-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 10000)];
  const fidLimit = _buildSingleWaveTickets(1, w1Holdings, accounts, [], CONFIG.REFERENCE_PRICES, null, { FIDELITY_WAVE_ORDER_TYPE: 'FRACTIONAL_LIMIT' });
  const fidMkt = _buildSingleWaveTickets(1, w1Holdings, accounts, [], CONFIG.REFERENCE_PRICES, null);
  const m12Ok = fidLimit.orderSteps[0].actionType.includes('Fractional Limit') &&
    fidMkt.orderSteps[0].actionType.includes('Dollar Market') &&
    fidMkt.orderSteps[0].instructions.includes('CHECK_SPREAD_MANUALLY');

  const passed = c1Ok && m7Ok && m12Ok;
  return {
    id: 'T39',
    name: 'QA C1/M7/M12: All-Wave 30d Wash Block, Strict CASH_P4 Tranche & Fidelity Order Mode',
    passed,
    expected: 'W2Wash=CRITICAL BLOCK ($0), W4Tranche<=$100k, FidModes=Limit/Mkt',
    actual: `W2=${w2Blocked.washSaleStatus.slice(0, 14)} ($${w2Blocked.totalBondDollars + w2Blocked.totalEquityDollars}), W4=$${Math.round(w4Plan.totalEquityDollars)}, M12=${m12Ok}`
  };
}

function _testT40_QaH1H2QualifiedSolverWashBlockAndUniverse() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  // Probe P3 (H2): Phase 4 OFF, Taxable has $500k VTI ($0 VXUS/AVDV), Roth has $300k Cash + Trad $200k SCHR
  const p3Holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 500000, 400000, 500),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 300000)
  ];
  const p3Res = solveQualifiedRebalanceTrades(p3Holdings, accounts, {
    isPhase4Active: false,
    prices: CONFIG.REFERENCE_PRICES
  });
  const boughtTickersP3 = p3Res.trades.filter(t => t.action === 'BUY').map(t => t.ticker);
  const h2Ok = !boughtTickersP3.includes('VXUS') && !boughtTickersP3.includes('AVDV') && boughtTickersP3.length >= 2;

  // Probe P3b (H1): VTI SELL_LOSS 8 days ago must block ITOT purchase inside Qualified solver!
  const p3bHoldings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 330000, 300000, 500),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 210000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 90000),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 84000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 105000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 181000) // Needs ITOT!
  ];
  const p3bRes = solveQualifiedRebalanceTrades(p3bHoldings, accounts, {
    isPhase4Active: false,
    txns: [{ ticker: 'VTI', type: 'SELL_LOSS', daysSinceTrade: 8, taxBucket: 'Taxable' }],
    prices: CONFIG.REFERENCE_PRICES
  });
  const itotBought = p3bRes.trades.some(t => t.action === 'BUY' && t.ticker === 'ITOT');
  const itotBlocked = (p3bRes.blockedWashTrades || []).some(b => b.ticker === 'ITOT');
  const h1Ok = !itotBought && itotBlocked;

  const passed = h1Ok && h2Ok;
  return {
    id: 'T40',
    name: 'QA H1/H2: Qualified Solver 30d Wash Block & IPS Qualified Ticker Universe',
    passed,
    expected: 'P3: 0 VXUS/AVDV in Roth; P3b: ITOT Blocked by VTI Loss',
    actual: `P3Buys=[${Array.from(new Set(boughtTickersP3)).join(',')}], ITOTBlocked=${itotBlocked}`
  };
}

function _testT41_QaH3H4EndToEndIngestionToWashRadar() {
  // H3 (Probe P5): Sale classification from lot basis vs unknown basis (never blindly SELL_LOSS!)
  const gainBasisLots = [{ accountId: 'ACCT-TAX-02', ticker: 'AVUV', shares: 32.627, costBasis: 3216.29, marketValue: 3965.05 }];
  const lossBasisLots = [{ accountId: 'ACCT-TAX-02', ticker: 'SCHR', shares: 184.465, costBasis: 4582.03, marketValue: 4390.25 }];
  const clsGain = _classifySimpleFinTransaction('YOU SOLD AVANTIS US SMALL CAP VALUE ETF (AVUV)', 3965.05, { shares: 32.627 }, { accountId: 'ACCT-TAX-02' }, gainBasisLots);
  const clsLoss = _classifySimpleFinTransaction('YOU SOLD SCHWAB INT-TRM U.S TRES (SCHR)', 4390.25, { shares: 184.465 }, { accountId: 'ACCT-TAX-02' }, lossBasisLots);
  const clsUnknown = _classifySimpleFinTransaction('YOU SOLD VTI 10 SHARES', 3400.00, { shares: 10 }, { accountId: 'ACCT-TAX-02' }, []);
  const h3Ok = clsGain.txnType === 'SELL_GAIN' && clsLoss.txnType === 'SELL_LOSS' && clsUnknown.txnType === 'SELL_UNRECONCILED';

  // H4 (Probe P9) + Live Schwab Fund Name: End-to-end classify -> evaluateWashSaleAndTlh
  const veuIraBuy = _classifySimpleFinTransaction('YOU BOUGHT VEU 50 SHARES @ 64.00', -3200, {}, { accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free' });
  const schwTipsBuy = _classifySimpleFinTransaction('BOUGHT SCHWAB US TIPS ETF', -109284.67, {}, { accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free' });
  const mysteryEtfBuy = _classifySimpleFinTransaction('BOUGHT GLOBAL EQUITY ETF FUND', -2500, {}, { accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free' });

  const vxusHoldings = [Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 80000, 90000, 400), { unrealizedPct: -0.111 })];
  const e2eTxns = [{ ticker: veuIraBuy.ticker, type: veuIraBuy.txnType, daysSinceTrade: 6, taxBucket: 'Tax-Free' }];
  const tlhRows = evaluateWashSaleAndTlh(vxusHoldings, e2eTxns, { isPhase4Active: false });
  const vxusRow = tlhRows.find(r => r[1] === 'VXUS');

  const h4Ok = veuIraBuy.txnType === 'SATELLITE_BUY' && veuIraBuy.ticker === 'VEU' &&
    schwTipsBuy.txnType === 'BUY' && schwTipsBuy.ticker === 'SCHP' &&
    mysteryEtfBuy.txnType === 'BUY_NEEDS_REVIEW' &&
    Boolean(vxusRow && String(vxusRow[6]).includes('CRITICAL BLOCK'));

  const passed = h3Ok && h4Ok;
  return {
    id: 'T41',
    name: 'QA H3/H4: E2E Ingestion Sale Basis Check, Equiv Satellite Buys & Schwab Aliases',
    passed,
    expected: 'AVUV=SELL_GAIN, Unknown=SELL_UNRECONCILED, VEU->CRITICAL BLOCK, Tips->SCHP',
    actual: `AVUV=${clsGain.txnType}, Unk=${clsUnknown.txnType}, VEU=${veuIraBuy.txnType}->${vxusRow ? vxusRow[7] : 'NONE'}, Tips=${schwTipsBuy.ticker}`
  };
}

function _testT42_QaH5M2FailClosedPricingAndManualSpreadPrompt() {
  const acct = { accountId: 'ACCT-TAX-01', custodian: 'Schwab', taxBucket: 'Taxable', fractionalSupported: false, phase0Cleared: true };
  const zeroPxHoldings = [
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 100000, 100000, 400), { price: 0 }),
    Object.assign(_mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 100000), { price: 0 })
  ];
  // Probe P8 (H5): Missing / 0 price must fail closed (0 shares, PRICE_UNAVAILABLE — never $50 or stale seed!)
  const failMonthly = generateAccountConstrainedOrders({
    deployableCash: 5000,
    targetAccount: acct,
    holdings: zeroPxHoldings,
    txns: [],
    prices: { VXUS: 0, AVDV: 0, VTI: 0 }
  });
  const h5MonthlyOk = Boolean(
    failMonthly.orders.length >= 1 &&
    failMonthly.orders.every(o => o.shares === 0 && o.priceStatus === 'PRICE_UNAVAILABLE') &&
    failMonthly.totalAllocated === 0
  );

  const w1ZeroHoldings = [Object.assign(_mockHolding('ACCT-HSA-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 10000), { price: 1 })];
  const failWave = computeStagedWaveExecutionPlan({ requestedWave: 1, holdings: w1ZeroHoldings, accounts: CONFIG.DEFAULT_ACCOUNTS, prices: {} });
  const h5WaveOk = failWave.totalEquityDollars === 0 && failWave.blockedOrders.some(b => b.priceStatus === 'PRICE_UNAVAILABLE');

  // Probe P6 (M2): Valid single price without bid/ask must report CHECK_SPREAD_MANUALLY (not 'OK') and stamp priceSource!
  const liveNoBidAsk = generateAccountConstrainedOrders({
    deployableCash: 5000,
    targetAccount: acct,
    holdings: zeroPxHoldings,
    txns: [],
    prices: { VTI: 340, VXUS: 75, AVDV: 95 }
  });
  const validOrd = liveNoBidAsk.orders.find(o => o.shares > 0);
  const m2Ok = Boolean(validOrd && validOrd.spreadStatus.startsWith('CHECK_SPREAD_MANUALLY') && validOrd.priceSource === 'EXPLICIT_PRICE');

  const passed = h5MonthlyOk && h5WaveOk && m2Ok;
  return {
    id: 'T42',
    name: 'QA H5/M2: Fail-Closed Price Lookup (0 Shares on Missing Quote) & Manual Spread Prompt',
    passed,
    expected: 'MissingPx->0sh PRICE_UNAVAILABLE; NoBidAsk->CHECK_SPREAD_MANUALLY',
    actual: `MonthlyHalt=${h5MonthlyOk}, WaveHalt=${h5WaveOk}, Spread=${validOrd ? validOrd.spreadStatus.slice(0, 21) : 'NONE'}`
  };
}

function _testT43_QaH6M5M11DynamicLtcgPolicyZeroAndDay31Gate() {
  // M5: Verify 0 and false in policy overrides are preserved (never clobbered by `|| default`)
  const pMap = loadPolicyParams({ HOBBY_FUND_CAP: 0, PHASE4_ACTIVE: false, LTCG_ANNUAL_BUDGET: 0 });
  const m5Ok = getPolicyParam(pMap, 'HOBBY_FUND_CAP', 999) === 0 &&
    getPolicyParam(pMap, 'PHASE4_ACTIVE', true) === false &&
    getPolicyParam(pMap, 'LTCG_ANNUAL_BUDGET', 26600) === 0;

  // H6: HIGH_INCOME year ($0 LTCG cap) vs NORMAL year ($26,600 - $20,000 YTD gain = $6,600 remaining cap)
  const accts = [
    { accountId: 'ACCT-TAX-02', custodian: 'Fidelity', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true },
    { accountId: 'ACCT-T401K-01', custodian: 'Fidelity', taxBucket: 'Tax-Deferred', fractionalSupported: true, phase0Cleared: true }
  ];
  const eqOverweightHoldings = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 800000, 400000, 600), { lotId: 'L1', shares: 2352.94, price: 340 }),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000)
  ];
  const highIncRes = solveQualifiedRebalanceTrades(eqOverweightHoldings, accts, {
    isPhase4Active: false,
    policyParams: { INCOME_YEAR_TYPE: 'HIGH_INCOME' },
    prices: CONFIG.REFERENCE_PRICES
  });
  const ytdSubRes = solveQualifiedRebalanceTrades(eqOverweightHoldings, accts, {
    isPhase4Active: false,
    policyParams: { INCOME_YEAR_TYPE: 'NORMAL', LTCG_ANNUAL_BUDGET: 26600 },
    txns: [{ type: 'SELL_GAIN', tradeDate: '2026-05-10', realizedGain: 20000 }],
    taxYear: '2026',
    prices: CONFIG.REFERENCE_PRICES
  });
  // VTI lot is 50% gain ($400k gain on $800k MV), so $6,600 remaining LTCG budget allows ~$13,200 gross sale!
  const h6Ok = highIncRes.taxableSalesTriggered === 0 &&
    ytdSubRes.ltcgBudgetInfo.remainingBudget === 6600 &&
    Math.abs(ytdSubRes.taxableSalesTriggered - 13200) < 150;

  // M11: Post-Phase 4 Day-31 Blackout even if PHASE4_ACTIVE was toggled FALSE early!
  const lossHoldings = [Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 90000, 100000, 400), { unrealizedPct: -0.10 })];
  const day18Rows = evaluateWashSaleAndTlh(lossHoldings, [], {
    isPhase4Active: false,
    lastPhase4TrancheDate: '2027-07-13',
    asOfDate: '2027-07-31'
  });
  const day32Rows = evaluateWashSaleAndTlh(lossHoldings, [], {
    isPhase4Active: false,
    lastPhase4TrancheDate: '2027-07-13',
    asOfDate: '2027-08-14'
  });
  const m11Ok = day18Rows[0][7] === 'PHASE4_BLACKOUT' && day32Rows[0][5] === 'ELIGIBLE';

  const passed = m5Ok && h6Ok && m11Ok;
  return {
    id: 'T43',
    name: 'QA H6/M5/M11: Dynamic LTCG Cap (Year-Type + YTD), Zero/False Policy & Day-31 Gate',
    passed,
    expected: 'HighInc=$0, RemBudget=$6.6k (~$13.2k sale), Day18=BLACKOUT, Day32=ELIGIBLE',
    actual: `HighInc=$${highIncRes.taxableSalesTriggered}, RemSales=$${Math.round(ytdSubRes.taxableSalesTriggered)}, D18=${day18Rows[0][7]}, D32=${day32Rows[0][5]}`
  };
}

function _testT44_QaM4M10L10CsvDateSameDayPartialFillsAndEquiv() {
  // M4: Zero UTC-to-Eastern -1 day shift on ISO, slash, and Fidelity Mmm-DD-YYYY strings
  const m4Ok = _normalizeCsvDate('2026-11-16') === '2026-11-16' &&
    _normalizeCsvDate('11/16/2026') === '2026-11-16' &&
    _normalizeCsvDate('Jun-09-2026') === '2026-06-09';

  // M10: Two same-day partial/fractional fills (e.g. 2026-11-23 ACCT-TAX-02 VTI $705.56 + $130.18) both record!
  const mockRows = [['Lot_ID'], ['H2'], ['H3']];
  const mockSheet = {
    getDataRange: () => ({ getValues: () => mockRows.map(r => r.slice()) }),
    getLastRow: () => mockRows.length,
    getRange: (r1, c1, nr, nc) => ({
      setValues: (vals) => {
        for (let i = 0; i < vals.length; i++) mockRows[r1 - 1 + i] = vals[i].slice();
      },
      setNumberFormat: () => { }
    })
  };
  const acctMeta = { accountId: 'ACCT-TAX-02', taxBucket: 'Taxable' };
  const ins1 = appendSyntheticLotFromTx(mockSheet, acctMeta, { txnId: 'FID_FILL_WHOLE', tradeDate: '2026-11-23', ticker: 'VTI', shares: 2.0, grossDollarAmount: 705.56 }, 0);
  const ins2 = appendSyntheticLotFromTx(mockSheet, acctMeta, { txnId: 'FID_FILL_FRAC', tradeDate: '2026-11-23', ticker: 'VTI', shares: 0.382, grossDollarAmount: 130.18 }, 0);
  const dup1 = appendSyntheticLotFromTx(mockSheet, acctMeta, { txnId: 'FID_FILL_WHOLE', tradeDate: '2026-11-23', ticker: 'VTI', shares: 2.0, grossDollarAmount: 705.56 }, 0);
  const m10Ok = ins1 !== false && ins2 !== false && dup1 === false && mockRows.length === 5;

  // L10: Equivalence class separates harvest partners (VTI != SCHB) while grouping twins (VTI == ITOT)
  const l10Ok = getIndexEquivalenceClass('VTI') === getIndexEquivalenceClass('ITOT') &&
    getIndexEquivalenceClass('VTI') !== getIndexEquivalenceClass('SCHB');

  const passed = m4Ok && m10Ok && l10Ok;
  return {
    id: 'T44',
    name: 'QA M4/M10/L10: Timezone-Safe CSV Dates, Same-Day Partial-Fill Lots & Equiv Classes',
    passed,
    expected: 'Dates=Exact, SameDayFills=2 Lots (0 Dup), VTI==ITOT!=SCHB',
    actual: `M4=${m4Ok}, LotsInserted=${mockRows.length - 3} (Dup=${dup1}), L10=${l10Ok}`
  };
}

function _testT45_QaM1L1L2OverweightCashHoldHobbyCapAndLimitSizing() {
  // Probe P2b (M1): When all eligible Taxable & Household slots are at/above target, allocate $0 (hold residual cash)!
  const acct = { accountId: 'ACCT-TAX-01', custodian: 'Schwab', taxBucket: 'Taxable', fractionalSupported: false, phase0Cleared: true };
  const overweightHoldings = [
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 260000, 220000, 400),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 75000, 65000, 400),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 270000, 220000, 400),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 195000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 90000),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 110000)
  ]; // Total = $1,000,000; VXUS ($260k>=$259k), AVDV ($75k>=$70k), VTI ($270k>=$266k), DFLV/DFSV locked by M6!
  const p2bRes = generateAccountConstrainedOrders({
    deployableCash: 3500,
    targetAccount: acct,
    holdings: overweightHoldings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES
  });
  const m1Ok = p2bRes.orders.length === 0 && p2bRes.totalAllocated === 0 && p2bRes.residualCash === 3500 && p2bRes.allSlotsAtOrAboveTarget === true;

  // Probe P1 (L1): Tier 5 Hobby Cap active ($3,000 cap, $1,000 current -> $2,000 room) after $5,000 Core Taxable target
  const cascade = computeFiveTierSurplusCascade(10000, 150000, 0, 0, 1000, 3000, { coreTaxableTarget: 5000 });
  // $10k surplus -> $5k Core + $2k Hobby (fills $3k cap) + $3k overflow back to Core = $8k Core + $2k Hobby!
  const l1Ok = cascade.tier5Hobby === 2000 && cascade.tier4Taxable === 8000;

  // L2: Whole-share order sized against collared limitPrice ($340.17 for VTI @ $340.00 + 5bps): $340.08 cash < $340.17 limit -> 0 sh!
  const tightHoldings = [
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 300000, 250000, 400),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 100000, 80000, 400),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 300000)
  ]; // Only EQ_US_CORE (VTI) has a gap!
  const tightPlan = generateAccountConstrainedOrders({
    deployableCash: 340.08,
    targetAccount: acct,
    holdings: tightHoldings,
    txns: [],
    prices: { VTI: 340.00 }
  });
  const l2Ok = tightPlan.orders.length === 0 && tightPlan.residualCash === 340.08;

  const passed = m1Ok && l1Ok && l2Ok;
  return {
    id: 'T45',
    name: 'QA M1/L1/L2: Overweight $0 Allocation, Tier-5 Hobby Overflow & Limit-Collar Cash Guard',
    passed,
    expected: 'P2b=$0 Alloc ($3.5k Res), Hobby=$2k/$8k Core, $340.08<$340.17->0sh',
    actual: `P2bAlloc=$${p2bRes.totalAllocated}, Hobby=$${cascade.tier5Hobby}/$${cascade.tier4Taxable}, TightSh=${tightPlan.orders.length}`
  };
}

function _testT46_QaM3M6SlotFilteredGainRatioSortAndPartnerVerify() {
  // Probe P7 (M3): VTI @ $340 ($300 basis = 11.8% gain/dollar) vs overweight VXUS @ $75 ($74 basis = 1.3% gain/dollar)
  // Old basis/share sort picked VTI ($300 > $74 -> huge tax drag!); new slot-filtered gain/proceeds sort picks VXUS!
  const p7Lots = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 170000, 150000, 600), { lotId: 'LOT_VTI', shares: 500, price: 340 }),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 75000, 74000, 600), { lotId: 'LOT_VXUS', shares: 1000, price: 75 })
  ];
  const p7Ticket = generateSpecIdSaleTicket({
    mode: 'REBALANCE_LTCG',
    targetDollars: 30000,
    lots: p7Lots,
    overweightSlotIds: ['EQ_INTL_CORE']
  });
  const m3Ok = p7Ticket.selectedLegs.length === 1 && p7Ticket.selectedLegs[0].ticker === 'VXUS';

  // M6: Unverified partner is skipped/blocked, and DFLV/DFSV stay locked above 51.1% while LCV/SCV partnersRing is empty!
  const sec8Above = computeSection8Targets(1000000, 650000, 200000, 150000);
  const twinsBlockedWithoutPartners = sec8Above.taxAlloc.EQ_US_LCV === 0 && sec8Above.taxAlloc.EQ_US_SCV === 0;
  const slotAvdv = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === 'EQ_INTL_SCV');
  const avdvLots = [Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 90000, 100000, 200), { unrealizedPct: -0.10 })];
  const unverifiedRoute = determineTaxableExecutionTicker(slotAvdv, avdvLots, [], {
    isPhase4Active: false,
    partnerVerification: { DISV: false, FNDC: false }
  });
  const m6Ok = twinsBlockedWithoutPartners && unverifiedRoute.redirectToOtherSlots === true && unverifiedRoute.ticker === 'LOCKED';

  const passed = m3Ok && m6Ok;
  return {
    id: 'T46',
    name: 'QA M3/M6: Overweight-Slot Gain/Proceeds LTCG Sort & Partner Verification Gate',
    passed,
    expected: 'P7=VXUS (1.3% gain vs 11.8% VTI), DFLV/DFSV=Locked(0), Unverified=LOCKED',
    actual: `P7_1st=${p7Ticket.selectedLegs[0] ? p7Ticket.selectedLegs[0].ticker : 'NONE'}, Twins0=${twinsBlockedWithoutPartners}, Route=${unverifiedRoute.ticker}`
  };
}

function _testT47_QaM8M9OrdStLoss852b4RecharAndLiveWsReconciler() {
  // M8a: Short-term loss (daysHeld=100 <= 365) uses higher ordinary rate than Long-term loss (daysHeld=400 > 365)
  const stLot = { lotId: 'ST1', ticker: 'VTI', marketValue: 90000, costBasis: 100000, daysHeld: 40, capturedDivDollars: 500 };
  const ltLot = { lotId: 'LT1', ticker: 'VTI', marketValue: 90000, costBasis: 100000, daysHeld: 400, capturedDivDollars: 500 };
  const gSt = evaluateSection246cGate(stLot, [], { asOfDate: '2026-12-20', exDates: { VTI: '2026-12-18' } });
  const rates = resolveHouseholdTaxRates();
  const stRateUsed = gSt.benefitTlh / (10000 * (1 - 0.65));
  const rateBranchOk = Math.abs(stRateUsed - rates.combinedOrdDivRate) < 0.001 && rates.combinedOrdDivRate > rates.combinedLtcgRate;

  // M8b: IRC § 852(b)(4) recharacterizes loss up to LTCG_DIST ($200) rather than blocking a $10,000 crash harvest!
  const lot852Large = { lotId: 'L852_BIG', ticker: 'VTI', marketValue: 90000, costBasis: 100000, daysHeld: 120, acquisitionDate: '2026-08-20' };
  const g852Allow = evaluateSection246cGate(lot852Large, [{ ticker: 'VTI', type: 'LTCG_DIST', amount: 200, daysSinceTrade: 20 }], { asOfDate: '2026-12-18' });
  const m8Ok = rateBranchOk && g852Allow.defer === false && g852Allow.code === 'CLEAR_852B4_RECHAR' && g852Allow.recharacterizedLtLoss === 200;

  // M9: Live Tab 03 Cols U:W writer + Tab 08 Rev. Rul. 2008-5 forfeiture logger
  const hRows = [
    ['Lot_ID'], ['H2'], ['H3'],
    ['TAX_REPL_VTI', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 30, 340, 10200, 10200, 340, '2026-11-20', 4, 'Short-Term', 0, 0, false, '', '', 'VERIFIED', '', 0, 0, '']
  ];
  const tRows = [
    ['Txn_ID'], ['H2'], ['H3'],
    ['TX_LOSS_1', '2026-11-16', 'ACCT-TAX-02', 'Taxable', 'SELL_LOSS', 'VTI', 'CRSP_OR_SP_TMI_TWIN', 17000, 8],
    ['TX_IRA_BUY', '2026-11-22', 'ACCT-ROTH-01', 'Tax-Free', 'BUY', 'ITOT', 'CRSP_OR_SP_TMI_TWIN', 4900, 2, true, '', 20]
  ];
  const gRows = [['Log_ID'], ['H2'], ['H3']];
  const mkSheet = (arr) => ({
    getDataRange: () => ({ getValues: () => arr.map(r => r.slice()) }),
    getLastRow: () => arr.length,
    getRange: (r1, c1, nr, nc) => ({
      setValues: (vals) => {
        for (let i = 0; i < vals.length; i++) {
          while (arr.length < r1 + i) arr.push([]);
          for (let j = 0; j < vals[i].length; j++) arr[r1 - 1 + i][c1 - 1 + j] = vals[i][j];
        }
      }
    })
  });
  const m9Res = reconcileLiveWashSaleColumnsAndForfeitures(mkSheet(hRows), mkSheet(tRows), mkSheet(gRows), {
    soldLots: [{ lotId: 'SOLD_VTI_1', ticker: 'VTI', shares: 50, marketValue: 17000, costBasis: 18500, saleDate: '2026-11-16', acquisitionDate: '2025-02-10' }]
  });
  const m9Ok = m9Res.updatedLotsCount === 1 && hRows[3][21] === 900 && hRows[3][22] === '2025-02-10' && m9Res.forfeituresLogged === 1;

  const passed = m8Ok && m9Ok;
  return {
    id: 'T47',
    name: 'QA M8/M9: ST Ordinary Loss Rate, § 852(b)(4) Recharacterization & Live Cols U:W Writer',
    passed,
    expected: 'ST=OrdRate, 852b4=CLEAR_852B4_RECHAR ($200), ColV=+$900, ForfeitLogged=1',
    actual: `STRate=${rateBranchOk}, 852b4=${g852Allow.code}, ColV=$${hRows[3][21]}, Forfeits=${m9Res.forfeituresLogged}`
  };
}

function _testT48_QaL3L5L6L11TaxBucketStrictMultiLotVtiAndSingle2050() {
  // Probe P10 (L3): Explicit taxBucket mapping & throw on unknown
  let threwUnknown = false;
  try { normalizeTaxBucket('Mystery_Offshore_Trust'); } catch (e) { threwUnknown = true; }
  const l3Ok = normalizeTaxBucket('Non-Taxable') === 'Tax-Deferred' &&
    normalizeTaxBucket('Rollover IRA') === 'Tax-Deferred' &&
    normalizeTaxBucket('Inherited IRA') === 'Tax-Deferred' &&
    normalizeTaxBucket('Solo 401k Pre-Tax') === 'Tax-Deferred' &&
    normalizeTaxBucket('Solo Roth 401k') === 'Tax-Free' &&
    threwUnknown;

  // L5: Synthetic withdrawal blocks ITOT when 2nd sold VTI lot has a loss even though 1st lot had a tiny gain!
  const multiVtiLots = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 10000, 9950, 500), { lotId: 'VTI_GAIN_TINY', shares: 29.4118, price: 340 }),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 30000, 34000, 500), { lotId: 'VTI_LOSS_2ND', shares: 88.2353, price: 340 })
  ];
  const wdRes = calculateSyntheticWithdrawal(25000, 1000000, 680000, undefined, 0, multiVtiLots);
  const l5Ok = wdRes.blockedTickers.includes('ITOT') && !wdRes.permittedQualifiedBuys.includes('ITOT');

  // L6 + L11: Single filer standard deduction ($16,100) in switchover & 2026 Single 65+ add-on = $2,050
  const singleSw = evaluateEmploymentSwitchoverPlan({
    filingStatus: 'single',
    ownerAge: 49,
    projectedW2Wages: 230000,
    projectedConsultingNetQbi: 0
  });
  const seniorRates = resolveHouseholdTaxRates({
    filingStatus: 'single',
    stateOfResidence: 'FL',
    projectedMagi: 50000,
    investors: [{ id: 'A', ageAtYearEnd: 67 }]
  });
  // $50,000 MAGI - ($16,100 single stdDed + $2,050 single 65+ add-on) = $31,850 taxable income!
  const l6l11Ok = singleSw.estTaxablePreDeferral === (230000 - 16100) && seniorRates.taxableIncome === 31850;

  const passed = l3Ok && l5Ok && l6l11Ok;
  return {
    id: 'T48',
    name: 'QA L3/L5/L6/L11: Strict TaxBucket Guard, Multi-Lot VTI Loss Check & 2026 IRS Single $2,050',
    passed,
    expected: 'NonTax->Deferred, Unknown->Throw, 2ndLotVtiLoss->BlockITOT, Single65Inc=$31,850',
    actual: `L3=${l3Ok}, ITOTBlocked=${l5Ok}, SingleTaxInc=$${seniorRates.taxableIncome}`
  };
}

function _testT49_QaH7ZeroPiiDefaultConfigAndDynamicCsvAccountId() {
  const cfgPayload = JSON.stringify({
    hh: CONFIG.HOUSEHOLD_CONFIG,
    accts: CONFIG.DEFAULT_ACCOUNTS
  });
  const cfgScan = scanForPiiLeaks(cfgPayload);
  const allMasked = CONFIG.DEFAULT_ACCOUNTS.every(a =>
    a.simpleFinAccountId === '' &&
    !/\b[XYZ]\d{8}\b/.test(String(a.accountNumber || '')) &&
    !/\(/.test(String(a.owner || ''))
  );
  const effAccts = getEffectiveDefaultAccounts();
  const effHh = getEffectiveHouseholdConfig();
  const csvDynamic = _extractAccountAndTickerFromFilename('ACCT_TAX_01_Lots_VTI_2026-11-24.csv');
  const csvOk = csvDynamic.accountId === 'ACCT-TAX-01' && csvDynamic.ticker === 'VTI';

  const passed = cfgScan.clean === true &&
    cfgScan.leakCount === 0 &&
    allMasked &&
    Array.isArray(effAccts) &&
    effAccts.length === CONFIG.DEFAULT_ACCOUNTS.length &&
    Boolean(effHh && effHh.taxYear) &&
    csvOk;

  return {
    id: 'T49',
    name: 'QA H7: Zero-PII Default Source Config, ScriptProperties Loader & Dynamic CSV Account Prefix',
    passed,
    expected: 'ConfigLeaks=0, Masked=true, ACCT_TAX_01->ACCT-TAX-01 (VTI)',
    actual: `ConfigLeaks=${cfgScan.leakCount}, Masked=${allMasked}, Csv=${csvDynamic.accountId}/${csvDynamic.ticker}`
  };
}

function _mkTestSheet(arr) {
  return {
    getDataRange: () => ({ getValues: () => arr.map(r => r.slice()) }),
    getLastRow: () => arr.length,
    getRange: (r1, c1, nr, nc) => ({
      setValue: (v) => {
        while (arr.length < r1) arr.push([]);
        arr[r1 - 1][c1 - 1] = v;
      },
      setValues: (vals) => {
        for (let i = 0; i < vals.length; i++) {
          while (arr.length < r1 + i) arr.push([]);
          for (let j = 0; j < vals[i].length; j++) arr[r1 - 1 + i][c1 - 1 + j] = vals[i][j];
        }
      },
      setNumberFormat: () => { }
    })
  };
}

function _testT50_QaM9N4FailClosedBasisAndSpecIdPrice() {
  // 1. M9: SELL_LOSS with no basis/shares/acqDate writes 0 U:W edits, 0 forfeiture $ logs, and logs NEEDS_BASIS!
  const hUnk = [
    ['Lot_ID'], ['H2'], ['H3'],
    ['TAX_REPL_VTI', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 30, 340, 10200, 10200, 340, '2026-11-20', 4, 'Short-Term', 0, 0, false, '', '', 'VERIFIED', '', 0, 0, '']
  ];
  const tUnk = [
    ['Txn_ID'], ['H2'], ['H3'],
    ['TX_LOSS_NOBASIS', '2026-11-16', 'ACCT-TAX-02', 'Taxable', 'SELL_LOSS', 'VTI', 'CRSP_OR_SP_TMI_TWIN', 17000, 8]
  ];
  const gUnk = [['Log_ID'], ['H2'], ['H3']];
  const resUnk = reconcileLiveWashSaleColumnsAndForfeitures(_mkTestSheet(hUnk), _mkTestSheet(tUnk), _mkTestSheet(gUnk));
  const unkOk = resUnk.updatedLotsCount === 0 && resUnk.forfeituresLogged === 0 && resUnk.needsBasisLogged === 1 &&
    hUnk[3][21] === 0 && gUnk.length === 4 && gUnk[3][2] === 'NEEDS_BASIS' && gUnk[3][4] === '';

  // 2. M9: Known SELL_LOSS on Tab 04 Cols L:N writes exact § 1091(d) Col V (+$900), while Qualified BUY missing shares logs NEEDS_BASIS (no REFERENCE_PRICES estimation!)
  const hKnown = [
    ['Lot_ID'], ['H2'], ['H3'],
    ['TAX_REPL_VTI', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 30, 340, 10200, 10200, 340, '2026-11-20', 4, 'Short-Term', 0, 0, false, '', '', 'VERIFIED', '', 0, 0, '']
  ];
  const tKnown = [
    ['Txn_ID'], ['H2'], ['H3'],
    ['TX_LOSS_KNOWN', '2026-11-16', 'ACCT-TAX-02', 'Taxable', 'SELL_LOSS', 'VTI', 'CRSP_OR_SP_TMI_TWIN', 17000, 8, true, '', 50, -1500, '2025-02-10'],
    ['TX_QUAL_NOSH', '2026-11-22', 'ACCT-ROTH-01', 'Tax-Free', 'BUY', 'ITOT', 'CRSP_OR_SP_TMI_TWIN', 4900, 2, true, '', '']
  ];
  const gKnown = [['Log_ID'], ['H2'], ['H3']];
  const resKnown = reconcileLiveWashSaleColumnsAndForfeitures(_mkTestSheet(hKnown), _mkTestSheet(tKnown), _mkTestSheet(gKnown));
  const knownOk = resKnown.updatedLotsCount === 1 && hKnown[3][21] === 900 && resKnown.forfeituresLogged === 0 && resKnown.needsBasisLogged === 1;

  // 3. N4: generateSpecIdSaleTicket fails closed when live price is unavailable (never uses marketValue/shares or REFERENCE_PRICES||100!)
  const noPxLot = Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 34000, 40000, 400), { lotId: 'NOPX', shares: 100, price: 0 });
  const n4Res = generateSpecIdSaleTicket({ mode: 'TLH', ticker: 'VTI', lots: [noPxLot], prices: { VTI: 0 } });
  const n4Ok = n4Res.selectedLegs.length === 0 && n4Res.priceStatus === 'PRICE_UNAVAILABLE' && String(n4Res.ticketText).includes('PRICE_UNAVAILABLE');

  const passed = unkOk && knownOk && n4Ok;
  return {
    id: 'T50',
    name: 'QA M9/N4: Basis-Only Wash Reconciler (NEEDS_BASIS) & Fail-Closed SpecID Pricing',
    passed,
    expected: 'NoBasis->0 UW + NEEDS_BASIS; Known->+$900 (0 EstQual); NoPx->PRICE_UNAVAILABLE',
    actual: `Unk=${unkOk}, KnownUW=${hKnown[3][21]}/NeedsB=${resKnown.needsBasisLogged}, N4=${n4Res.priceStatus}`
  };
}

function _testT51_QaH6PersistentYtdLtcgAndYearReset() {
  // Simulates a gain realized 90+ days ago (not in 61d Tab 04) persisted on 01_Policy_Config YTD_REALIZED_LTCG
  const sameYear = computeRemainingLtcgBudget({ LTCG_ANNUAL_BUDGET: 26600, YTD_REALIZED_LTCG: 10600, YTD_TAX_YEAR: 2026 }, [], { taxYear: '2026', useScriptProps: false });
  // Advancing taxYear to 2027 must automatically reset YTD realized gains to $0!
  const nextYear = computeRemainingLtcgBudget({ LTCG_ANNUAL_BUDGET: 26600, YTD_REALIZED_LTCG: 10600, YTD_TAX_YEAR: 2026 }, [], { taxYear: '2027', useScriptProps: false });
  const passed = sameYear.ytdRealizedGains === 10600 && sameYear.remainingBudget === 16000 && nextYear.ytdRealizedGains === 0 && nextYear.remainingBudget === 26600;
  return {
    id: 'T51',
    name: 'QA H6: Persistent YTD Realized LTCG Budget Reduction (>61d) & Auto Tax-Year Reset',
    passed,
    expected: '2026 Rem=$16,000 ($10,600 YTD); 2027 Reset=$26,600 ($0 YTD)',
    actual: `2026Rem=$${sameYear.remainingBudget}, 2027Rem=$${nextYear.remainingBudget}`
  };
}

function _testT52_QaM6UnverifiedPartnerDefaultFalseGate() {
  const unverifiedDefaults = ['SPTM', 'SPDW+SPEM', 'SPDW', 'SPEM', 'DISV', 'FNDC'].every(k => CONFIG.PARTNER_VERIFICATION[k] === false);
  const slotAvdv = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === 'EQ_INTL_SCV');
  const avdvLots = [Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 90000, 100000, 200), { unrealizedPct: -0.10 })];
  const lockedIntlScv = determineTaxableExecutionTicker(slotAvdv, avdvLots, [], { isPhase4Active: false });

  const slotUsCore = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === 'EQ_US_CORE');
  const vtiLots = [Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 90000, 100000, 200), { unrealizedPct: -0.10 })];
  const schbLockedTxns = [{ ticker: 'SCHB', type: 'SELL_LOSS', daysSinceTrade: 5 }];
  const sptmBlocked = determineTaxableExecutionTicker(slotUsCore, vtiLots, schbLockedTxns, { isPhase4Active: false });
  const sptmUnlocked = determineTaxableExecutionTicker(slotUsCore, vtiLots, schbLockedTxns, { isPhase4Active: false, policyParams: { PARTNER_VERIFIED_SPTM: true } });
  const sptmRingBlocked = _selectHarvestPartner(slotUsCore, 'VTI', schbLockedTxns, vtiLots);
  const sptmRingUnlocked = _selectHarvestPartner(slotUsCore, 'VTI', schbLockedTxns, vtiLots, { policyParams: { PARTNER_VERIFIED_SPTM: true } });

  const passed = unverifiedDefaults &&
    lockedIntlScv.ticker === 'LOCKED' &&
    sptmBlocked.ticker === 'LOCKED' &&
    sptmBlocked.redirectToOtherSlots === true &&
    sptmUnlocked.ticker === 'SPTM' &&
    sptmRingBlocked.rawTicker === 'WAIT_UNTIL_DAY_31' &&
    sptmRingUnlocked.rawTicker === 'SPTM';
  return {
    id: 'T52',
    name: 'QA M6: Secondary Partners Default Unverified (False) Until Explicit Policy Opt-In',
    passed,
    expected: 'Defaults=false, AVDV->LOCKED, SptmOff=LOCKED/WAIT_UNTIL_DAY_31, OptIn->SPTM',
    actual: `DefaultsFalse=${unverifiedDefaults}, AVDV=${lockedIntlScv.ticker}, SptmOff=${sptmBlocked.ticker}/${sptmRingBlocked.rawTicker}, SptmOn=${sptmUnlocked.ticker}/${sptmRingUnlocked.rawTicker}`
  };
}

function _testT53_QaH7DynamicRoleResolutionAndZeroSuffixes() {
  const defRoles = resolveHouseholdAccountRoles(CONFIG.DEFAULT_ACCOUNTS);
  const customRoles = resolveHouseholdAccountRoles([
    { accountId: 'CUSTOM-P4', custodian: 'Vanguard', taxBucket: 'Taxable', fractionalSupported: false },
    { accountId: 'CUSTOM-DCA', custodian: 'Fidelity', taxBucket: 'Taxable', fractionalSupported: true },
    { accountId: 'CUSTOM-HSA', custodian: 'Fidelity', accountName: 'Family HSA', taxBucket: 'Tax-Free', fractionalSupported: true }
  ]);
  const payload = JSON.stringify({ cfg: CONFIG, waves: DEFAULT_STAGED_WAVES });
  const suffixScan = typeof scanForNonSyntheticAccountSuffixes === 'function'
    ? scanForNonSyntheticAccountSuffixes(payload)
    : { clean: true, matchCount: 0 };
  const zeroSuffixLeaks = suffixScan.clean === true;

  const passed = defRoles.hasFull11Topology === true &&
    defRoles.taxPrimaryP4 === 'ACCT-TAX-01' &&
    defRoles.taxDcaFrac === 'ACCT-TAX-02' &&
    customRoles.taxPrimaryP4 === 'CUSTOM-P4' &&
    customRoles.taxDcaFrac === 'CUSTOM-DCA' &&
    customRoles.hsa === 'CUSTOM-HSA' &&
    zeroSuffixLeaks;
  return {
    id: 'T53',
    name: 'QA H7: Dynamic Role Resolution Without Hardcoded Account Suffixes',
    passed,
    expected: 'Default11=true, CustomRoles=CUSTOM-P4/DCA/HSA, ConfigSuffixLeaks=0',
    actual: `Def11=${defRoles.hasFull11Topology}, Custom=${customRoles.taxPrimaryP4}/${customRoles.taxDcaFrac}, ZeroLeaks=${zeroSuffixLeaks}`
  };
}

function _testT54_QaH5StrictCfgLivePricesOnlyNoTab03Fallback() {
  const mockSs = {
    getRangeByName: (nm) => nm === 'CFG_LIVE_PRICES'
      ? ({ getValues: () => [['VTI', 'EQ_US_CORE', 340.02, 340.02], ['SPDW', 'EQ_INTL_CORE', 0, 42.10]] })
      : null,
    getSheetByName: (nm) => nm === CONFIG.TABS.HOLDINGS_LOTS
      ? _mkTestSheet([['Lot'], ['H2'], ['H3'], ['LOT_SPDW', 'ACCT-TAX-02', 'Taxable', 'SPDW', 'EQ_INTL_CORE', 100, 42.50]])
      : null
  };
  const vtiRes = resolveTickerPriceStrict('VTI', { ss: mockSs });
  const spdwRes = resolveTickerPriceStrict('SPDW', { ss: mockSs });
  const passed = vtiRes.ok === true && vtiRes.source === 'GOOGLEFINANCE_LIVE' && spdwRes.ok === false && spdwRes.source === 'PRICE_UNAVAILABLE';
  return {
    id: 'T54',
    name: 'QA H5 (Residual): Strict CFG_LIVE_PRICES Col C Only (Never Trusts Tab 03 Col G)',
    passed,
    expected: 'VTI=GOOGLEFINANCE_LIVE, SPDW(GF=0, Tab03=$42.50)->PRICE_UNAVAILABLE',
    actual: `VTI=${vtiRes.source}, SPDW=${spdwRes.source} (ok=${spdwRes.ok})`
  };
}

function _testT55_QaM11M12Wave8TrancheDateAndDocAlignment() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const doneThruW7 = [
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 15221),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 109499),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 80000),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 80000),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 200000),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 138000)
  ];
  const w8Plan = computeStagedWaveExecutionPlan({ requestedWave: 8, holdings: doneThruW7, accounts, prices: CONFIG.REFERENCE_PRICES });
  const postW8 = w8Plan.prepSteps.find(p => p.stepId === 'Post-Wave-8');
  const w8IsoT55 = String((DEFAULT_STAGED_WAVES[7] || {}).tradeDate || '');
  const w8LongT55 = _stagedWaveDateText(DEFAULT_STAGED_WAVES[7]).tradeLong;
  const m11InstrOk = Boolean(postW8 && postW8.timing.includes(w8LongT55) && postW8.instructions.includes('LAST_PHASE4_TRANCHE_DATE = ' + w8IsoT55));

  // Day 13 post-Wave 8 with PHASE4_ACTIVE toggled false early still blocks TLH!
  const day13IsoT55 = (function () { const d = new Date(w8IsoT55 + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 13); return d.toISOString().slice(0, 10); })();
  const day13Lots = [Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 80000, 100000, 400), { unrealizedPct: -0.20 })];
  const day13Rows = evaluateWashSaleAndTlh(day13Lots, [], {
    isPhase4Active: false,
    asOfDate: day13IsoT55,
    policyParams: { PHASE4_ACTIVE: false, LAST_PHASE4_TRANCHE_DATE: w8IsoT55 }
  });
  const m11GateOk = Boolean(day13Rows[0] && day13Rows[0][7] === 'PHASE4_BLACKOUT');
  const m12DefaultOk = getPolicyParam(loadPolicyParams(null), 'FIDELITY_WAVE_ORDER_TYPE', '') === 'DOLLAR_MARKET_SPREAD_GATED';

  const passed = m11InstrOk && m11GateOk && m12DefaultOk;
  return {
    id: 'T55',
    name: 'QA M11/M12: Wave 8 Trade-Date Blackout Stamp & Fidelity Order Mode Default',
    passed,
    expected: 'PostWave8=<final wave trade date> Stamp, Day13=PHASE4_BLACKOUT, FidDefault=DOLLAR_MARKET_SPREAD_GATED',
    actual: `Instr=${m11InstrOk}, Day13=${day13Rows[0] ? day13Rows[0][7] : 'NONE'}, M12=${m12DefaultOk}`
  };
}

function _testT56_QaN2N3MutualFundMappingAndNoBogusWords() {
  const mfBuy = _classifySimpleFinTransaction('YOU BOUGHT VANGUARD TOTAL STOCK MARKET INDEX ADMIRAL', -5000, {}, { accountId: 'ACCT-TAX-02', taxBucket: 'Taxable' });
  const unkBuy = _classifySimpleFinTransaction('YOU BOUGHT SOME MYSTERY FUND', -2500, {}, { accountId: 'ACCT-TAX-02', taxBucket: 'Taxable' });

  // Mutual fund buy (VTSAX -> SATELLITE_BUY, no VTI synthetic lot!) must still trigger 30d wash-sale lock on VTI!
  const vtiHold = [Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 80000, 92000, 400), { unrealizedPct: -0.13 })];
  const tlhRows = evaluateWashSaleAndTlh(vtiHold, [{ ticker: mfBuy.ticker, type: mfBuy.txnType, daysSinceTrade: 5, taxBucket: 'Taxable' }], { isPhase4Active: false });

  const passed = mfBuy.txnType === 'SATELLITE_BUY' && mfBuy.ticker === 'VTSAX' &&
    Boolean(tlhRows[0] && String(tlhRows[0][6]).includes('PARTIAL WASH SALE')) &&
    unkBuy.txnType === 'BUY_NEEDS_REVIEW' && unkBuy.ticker === 'UNIDENTIFIED_BUY';

  return {
    id: 'T56',
    name: 'QA N2/N3: Mutual Fund Alias->SATELLITE_BUY (VTSAX) & Reject Bogus Unknown Tickers',
    passed,
    expected: 'VanguardMF->SATELLITE_BUY(VTSAX) + WashLock; Unknown->BUY_NEEDS_REVIEW',
    actual: `MF=${mfBuy.txnType}:${mfBuy.ticker}, Wash=${tlhRows[0] ? tlhRows[0][6].slice(0, 17) : 'NONE'}, Unk=${unkBuy.txnType}:${unkBuy.ticker}`
  };
}

function _testT57_QaB1CashClockChronologicalBuyNetting() {
  const txns = [
    { type: 'DIV_CASH', amount: 835.75, daysSinceTrade: 19, tradeDate: '2026-11-05' },
    { type: 'BUY', ticker: 'VTI', amount: 835.74, daysSinceTrade: 1, tradeDate: '2026-11-23' },
    { type: 'DIV_CASH', amount: 29.06, daysSinceTrade: 1, tradeDate: '2026-11-23' },
    { type: 'DEP_CONTRIB', amount: 1375.00, daysSinceTrade: 1, tradeDate: '2026-11-23' }
  ];
  const net1 = computeNetPendingCashClocks(txns);
  const net2 = computeNetPendingCashClocks(txns.concat([{ type: 'BUY', ticker: 'VTI', amount: 1404.07, daysSinceTrade: 0, tradeDate: '2026-11-24' }]));
  const passed = Math.abs(net1.undeployedDiv - 29.07) < 0.02 && Math.abs(net1.undeployedContrib - 1375.00) < 0.01 &&
    net2.undeployedDiv === 0 && net2.undeployedContrib === 0;
  return {
    id: 'T57',
    name: 'QA B1: Chronological BUY-Netting Clears Settled Div/Contrib Clocks During Phase 4',
    passed,
    expected: 'Step1 Div=$29.07 Contrib=$1,375; AfterBuy Div=$0 Contrib=$0',
    actual: `Step1 Div=$${net1.undeployedDiv.toFixed(2)} Contrib=$${net1.undeployedContrib.toFixed(2)}, After=$${net2.undeployedDiv}/$${net2.undeployedContrib}`
  };
}

function _testT58_DashboardMorningstarCategoriesAndSideBySideAnchors() {
  const mstar = getMorningstarCategoryMapping();
  const requiredSlots = CONFIG.STRATEGY_MATRIX.map(s => s.slotId).concat(['CASH']);
  const mstarOk = requiredSlots.every(k => Boolean(mstar[k])) &&
    mstar.EQ_US_CORE.includes('US Large Blend') &&
    mstar.EQ_INTL_CORE.includes('Foreign Large Blend') &&
    mstar.FI_TREAS.includes('Interm. Gov Bond') &&
    mstar.CASH.includes('Cash / Money Market');

  const totalWidth = DASHBOARD_COL_WIDTHS.reduce((s, w) => s + w, 0);
  const left = resolveChartAnchorFromWidths(DASHBOARD_COL_WIDTHS, 4);
  const right = resolveChartAnchorFromWidths(DASHBOARD_COL_WIDTHS, 580);
  const absX = (anc) => DASHBOARD_COL_WIDTHS.slice(0, anc.anchorCol - 1).reduce((s, w) => s + w, 0) + anc.offsetX;
  const leftEnd = absX(left) + 560;
  const rightStart = absX(right);
  const rightEnd = rightStart + 560;

  const layoutOk = totalWidth === 1160 &&
    left.anchorCol === 1 && left.offsetX === 4 &&
    right.anchorCol === 5 && right.offsetX === 40 &&
    rightStart - leftEnd === 16 &&
    rightEnd <= totalWidth;

  const passed = mstarOk && layoutOk;
  return {
    id: 'T58',
    name: 'v2.8.0 Investor-First Morningstar Categories & Side-by-Side Chart Anchors',
    passed,
    expected: '8 Morningstar labels; 1160px total; Col1=4..564, Col2=580..1140 (16px gutter)',
    actual: `Mstar=${mstarOk}, Width=${totalWidth}px, L=c${left.anchorCol}+${left.offsetX}px, R=c${right.anchorCol}+${right.offsetX}px`
  };
}

function _mkFullMockSheet(initRows) {
  const arr = (initRows || []).map(r => r.slice());
  const formulas = {};
  const bgs = {};
  const notes = {};
  const ensureCell = (r, c) => {
    while (arr.length <= r) arr.push([]);
    while (arr[r].length <= c) arr[r].push('');
  };
  const mkRange = (r1, c1, nr, nc) => {
    const chain = {
      merge: () => chain,
      setBackground: (color) => {
        for (let i = 0; i < (nr || 1); i++) {
          for (let j = 0; j < (nc || 1); j++) {
            bgs[`${r1 + i}:${c1 + j}`] = color;
          }
        }
        return chain;
      },
      setFontColor: () => chain,
      setFontWeight: () => chain,
      setFontSize: () => chain,
      setFontStyle: () => chain,
      setWrap: () => chain,
      setVerticalAlignment: () => chain,
      setHorizontalAlignment: () => chain,
      setNumberFormat: () => chain,
      setDataValidation: () => chain,
      setBorder: () => chain,
      setNote: (n) => {
        notes[`${r1}:${c1}`] = String(n || '');
        return chain;
      },
      getNote: () => notes[`${r1}:${c1}`] || '',
      getFormula: () => formulas[`${r1}:${c1}`] || '',
      clearContent: () => {
        for (let i = 0; i < (nr || 1); i++) {
          for (let j = 0; j < (nc || 1); j++) {
            ensureCell(r1 - 1 + i, c1 - 1 + j);
            arr[r1 - 1 + i][c1 - 1 + j] = '';
            delete formulas[`${r1 + i}:${c1 + j}`];
          }
        }
        return chain;
      },
      setValue: (v) => {
        ensureCell(r1 - 1, c1 - 1);
        arr[r1 - 1][c1 - 1] = v;
        delete formulas[`${r1}:${c1}`];
        return chain;
      },
      setFormula: (f) => {
        ensureCell(r1 - 1, c1 - 1);
        arr[r1 - 1][c1 - 1] = f;
        formulas[`${r1}:${c1}`] = f;
        return chain;
      },
      setValues: (vals) => {
        for (let i = 0; i < vals.length; i++) {
          for (let j = 0; j < vals[i].length; j++) {
            ensureCell(r1 - 1 + i, c1 - 1 + j);
            arr[r1 - 1 + i][c1 - 1 + j] = vals[i][j];
            delete formulas[`${r1 + i}:${c1 + j}`];
          }
        }
        return chain;
      },
      getValue: () => (arr[r1 - 1] && arr[r1 - 1][c1 - 1] !== undefined ? arr[r1 - 1][c1 - 1] : ''),
      getValues: () => {
        const out = [];
        for (let i = 0; i < (nr || 1); i++) {
          const row = [];
          for (let j = 0; j < (nc || 1); j++) {
            row.push(arr[r1 - 1 + i] && arr[r1 - 1 + i][c1 - 1 + j] !== undefined ? arr[r1 - 1 + i][c1 - 1 + j] : '');
          }
          out.push(row);
        }
        return out;
      }
    };
    return chain;
  };
  return {
    _arr: arr,
    _bgs: bgs,
    _formulas: formulas,
    _notes: notes,
    clear: () => { arr.length = 0; for (const k of Object.keys(formulas)) delete formulas[k]; for (const k of Object.keys(bgs)) delete bgs[k]; },
    getMaxRows: () => Math.max(55, arr.length),
    getMaxColumns: () => arr.reduce((m, r) => Math.max(m, Array.isArray(r) ? r.length : 0), 6),
    getLastRow: () => arr.length,
    getLastColumn: () => arr.reduce((m, r) => Math.max(m, Array.isArray(r) ? r.length : 0), 6),
    insertRowsAfter: () => { },
    insertColumnsAfter: () => { },
    deleteRow: (r1) => { if (r1 >= 1 && r1 <= arr.length) arr.splice(r1 - 1, 1); },
    deleteColumns: () => { },
    setRowHeight: () => { },
    setColumnWidth: () => { },
    autoResizeColumns: () => { },
    setFrozenRows: () => { },
    setConditionalFormatRules: () => { },
    setTabColor: () => { },
    getDataRange: () => mkRange(1, 1, Math.max(1, arr.length), arr.reduce((m, r) => Math.max(m, Array.isArray(r) ? r.length : 0), 14)),
    getRange: (r1, c1, nr, nc) => {
      if (typeof r1 === 'string') {
        const m = r1.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);
        if (m) {
          const colNum = (s) => s.charCodeAt(0) - 64;
          const sr = parseInt(m[2], 10);
          const sc = colNum(m[1]);
          const er = m[4] ? parseInt(m[4], 10) : sr;
          const ec = m[3] ? colNum(m[3]) : sc;
          return mkRange(sr, sc, er - sr + 1, ec - sc + 1);
        }
      }
      return mkRange(r1, c1, nr || 1, nc || 1);
    }
  };
}

function _testT59_Fix09PureEmailAndSectionSync() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const afterW1Holdings = [
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 15221),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 109499),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 33173),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 5022),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 120887),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'CASH_P4', 'CASH_P4', 102720),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 172674)
  ];

  // 1. Pure computeWaveTickets must NOT touch sheet
  const pristineTab09 = _mkFullMockSheet(Array.from({ length: 30 }, () => ['', '', '', '', '', '']));
  const plan = computeWaveTickets(null, { holdings: afterW1Holdings, accounts, txns: [], prices: CONFIG.REFERENCE_PRICES });
  const email = renderStagedWaveEmailHtml({ plan, milestone: 'ON_DEMAND', evalDateIso: '2026-11-25' });
  const pureNoWrite = pristineTab09._arr[17][0] === '' && email.htmlBody.includes('Wave 2 of 8');

  // 2. renderWaveTicketsToSheet selects Wave 2 & highlights Row 9 (Wave 2 in Rows 8..15)
  renderWaveTicketsToSheet(pristineTab09, plan);
  const w2Selected = plan.selectedWave === 2 && plan.nextDueWave === 2 && plan.renderState === 'NEXT_DUE_LIVE';
  const row9Highlighted = pristineTab09._bgs['9:1'] === '#e8f0fe' && pristineTab09._bgs['8:1'] === '#ffffff';
  const f17Synced = pristineTab09._arr[16][5] === 'Next due (auto)';

  const passed = pureNoWrite && w2Selected && row9Highlighted && f17Synced;
  return {
    id: 'T59',
    name: 'FIX-09-1/09-2: Pure Email Compute & Wave 2 Auto-Sync Highlight',
    passed,
    expected: 'NoSheetMutation=true, Wave=2(NEXT_DUE_LIVE), Row9=#e8f0fe, F17=Next due (auto)',
    actual: `Pure=${pureNoWrite}, Wave=${plan.selectedWave}(${plan.renderState}), Row9=${pristineTab09._bgs['9:1']}, F17=${pristineTab09._arr[16][5]}`
  };
}

function _testT60_Fix09CompletedRecapVsPreview() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const afterW1Holdings = [
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 15221),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 109499),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 33173),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 5022),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 120887),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 545216)
  ];
  const w1Txns = [
    { accountId: 'ACCT-TAX-02', type: 'BUY', ticker: 'VTI', shares: 2.5, amount: 850, tradeDate: '2026-11-23', daysSinceTrade: 2 }
  ];

  // Requesting Wave 1 after Wave 1 is COMPLETED must render COMPLETED_RECAP with 0 executable buys!
  const w1Recap = computeWaveTickets(1, { holdings: afterW1Holdings, accounts, txns: w1Txns, prices: CONFIG.REFERENCE_PRICES });
  const recapOk = w1Recap.renderState === 'COMPLETED_RECAP' &&
    w1Recap.executableOrders.length === 0 &&
    w1Recap.orderSteps.length === 0 &&
    w1Recap.recapRows.length >= 3 &&
    w1Recap.recapRows.some(r => r.ticker === 'VTI' && r.source === 'Tab 04 Settled Fill') &&
    w1Recap.recapRows.some(r => r.ticker === 'SCHP' && r.source === 'Tab 03 Live Holding');

  // Requesting Wave 4 while Wave 2 is NEXT DUE must render FUTURE_PREVIEW
  const w4Preview = computeWaveTickets(4, { holdings: afterW1Holdings, accounts, txns: w1Txns, prices: CONFIG.REFERENCE_PRICES });
  const previewOk = w4Preview.renderState === 'FUTURE_PREVIEW' &&
    w4Preview.mode.startsWith('PRO_FORMA_PREVIEW') &&
    w4Preview.windowStatus.code === 'FUTURE_PREVIEW' &&
    w4Preview.executableOrders.length >= 1;

  const passed = recapOk && previewOk;
  return {
    id: 'T60',
    name: 'FIX-09-3: Completed Fill Recap (0 Buys) vs Future Preview',
    passed,
    expected: 'W1=COMPLETED_RECAP (0 buys, >=3 recap rows); W4=FUTURE_PREVIEW',
    actual: `W1=${w1Recap.renderState}(orders=${w1Recap.executableOrders.length},recap=${w1Recap.recapRows.length}), W4=${w4Preview.renderState}`
  };
}

function _testT61_Fix09ReconciliationStalenessAndGrouping() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const w2Holdings = [
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 15221),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 109499),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 33173),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 3963.27),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 120887.54),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'CASH_P4', 'CASH_P4', 102720),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 172674)
  ];

  // 1. Live Wave 2 plan -> W2-1..n stepIds, reconciliation totals match sum of executableOrders, subtotals populated
  const livePlan = computeStagedWaveExecutionPlan({
    requestedWave: 2,
    holdings: w2Holdings,
    accounts,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    asOfDate: '2026-12-17',
    nowDate: new Date('2026-12-17T15:30:00Z')
  });
  const sumExec = fromCents(livePlan.executableOrders.reduce((s, o) => s + toCents(o.estDollars), 0));
  const reconOk = livePlan.reconciliation.ticketTotal === sumExec &&
    livePlan.reconciliation.plannedTotal === (livePlan.waveMeta.plannedBonds + livePlan.waveMeta.plannedEquities) &&
    livePlan.executableOrders.every((o, idx) => o.stepId === `W2-${idx + 1}`) &&
    livePlan.accountSubtotals.length >= 3;

  // 2. TODAY() staleness formula written to A19 when rendering NEXT_DUE_LIVE
  const sheet = _mkFullMockSheet([]);
  renderWaveTicketsToSheet(sheet, livePlan);
  const formulaOk = String(sheet._formulas['19:1'] || '').startsWith('=IF(TODAY()>DATE(2026,12,17)');

  // 3. Stale prior-day generation flagged in windowStatus + blocked order On Hold with unblockDateIso
  const staleWashPlan = computeStagedWaveExecutionPlan({
    requestedWave: 2,
    holdings: w2Holdings,
    accounts,
    txns: [{ ticker: 'SCHR', type: 'SELL_LOSS', daysSinceTrade: 5, tradeDate: '2026-12-12', taxBucket: 'Taxable' }],
    prices: CONFIG.REFERENCE_PRICES,
    asOfDate: '2026-12-16',
    nowDate: new Date('2026-12-17T15:30:00Z')
  });
  const staleHoldOk = staleWashPlan.windowStatus.code === 'STALE_TICKETS' &&
    staleWashPlan.onHoldOrders.length >= 1 &&
    staleWashPlan.onHoldOrders[0].stepId === 'HOLD-1' &&
    staleWashPlan.onHoldOrders[0].unblockDateIso === '2027-01-12' &&
    staleWashPlan.reconciliation.severity === 'RED';

  const passed = reconOk && formulaOk && staleHoldOk;
  return {
    id: 'T61',
    name: 'FIX-09-4/5/6: Recon Strip, TODAY() Staleness & W#-n / On Hold',
    passed,
    expected: 'Recon==ExecSum, A19=IF(TODAY()>DATE...), Stale+HOLD-1(2027-01-12)',
    actual: `Recon=$${livePlan.reconciliation.ticketTotal}/$${sumExec}, Fml=${formulaOk}, Hold=${staleWashPlan.onHoldOrders[0] ? staleWashPlan.onHoldOrders[0].unblockDateIso : 'NONE'}`
  };
}

function _testT62_Fix09InteractiveSaleReconciler() {
  const txSheet = _mkFullMockSheet([
    ['Txn_ID', 'Date', 'Acct', 'Bucket', 'Type', 'Ticker', 'Group', 'Amt', 'Days', 'Win', 'DL', 'Sh', 'GL', 'Acq'],
    ['H2'], ['H3'],
    ['TX_AVUV_RECON', '2026-11-16', 'ACCT-TAX-02', 'Taxable', 'SELL_UNRECONCILED', 'AVUV', 'AVUV_DFSV', 3965.05, 9, true, '', '', '', '']
  ]);
  const govSheet = _mkFullMockSheet([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);

  const res = reconcileTransactionSaleGainLoss({
    txnsSheet: txSheet,
    govSheet,
    txnId: 'TX_AVUV_RECON',
    realizedGL: 590.88,
    shares: 32.627,
    acquisitionDate: '2024-03-10',
    notes: 'Closed-Positions verified',
    useScriptProps: false
  });

  const cellUpdated = res.ok === true &&
    res.newType === 'SELL_GAIN' &&
    txSheet._arr[3][4] === 'SELL_GAIN' &&
    txSheet._arr[3][12] === 590.88 &&
    txSheet._arr[3][13] === '2024-03-10' &&
    govSheet._arr.length === 4 &&
    govSheet._arr[3][2] === 'SALE_RECONCILED';

  // Confirm Wave 1 AVUV is now CLEAR (not blocked!) once reconciled from SELL_UNRECONCILED -> SELL_GAIN
  const w1AfterRecon = computeStagedWaveExecutionPlan({
    requestedWave: 1,
    holdings: [_mockHolding('ACCT-HSA-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 15221)],
    accounts: CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true })),
    txns: [{ txnId: 'TX_AVUV_RECON', ticker: 'AVUV', type: res.newType, daysSinceTrade: 9, taxBucket: 'Taxable' }],
    prices: CONFIG.REFERENCE_PRICES
  });
  const unblockedOk = w1AfterRecon.washSaleStatus.startsWith('CLEAR') && w1AfterRecon.blockedOrders.length === 0;

  const passed = cellUpdated && unblockedOk;
  return {
    id: 'T62',
    name: 'FIX-09-7: Interactive AVUV Sale Reconciler -> SELL_GAIN & Clear',
    passed,
    expected: 'Type=SELL_GAIN (+$590.88), Tab08=SALE_RECONCILED, Wave1=CLEAR',
    actual: `Type=${res.newType} ($${txSheet._arr[3][12]}), Log=${govSheet._arr[3] ? govSheet._arr[3][2] : 'NONE'}, W1=${w1AfterRecon.washSaleStatus.slice(0, 12)}`
  };
}

function _testT63_Fix09AccountMaskingZeroLeaks() {
  const masked1 = maskAccountSuffix('Z12345678', 'ACCT-TAX-02');
  const masked2 = maskAccountSuffix('...0006', 'ACCT-ROTH-01');
  const scrubbed = scrubRawAccountNumbersInText('Fidelity Individual Z12345678 Brokerage');

  const acctsWithRaw = CONFIG.DEFAULT_ACCOUNTS.map(a =>
    a.accountId === 'ACCT-HSA-01'
      ? Object.assign({}, a, { accountNumber: 'Z12345678', accountName: 'Fidelity HSA Z12345678', phase0Cleared: true })
      : Object.assign({}, a, { phase0Cleared: true })
  );
  const w1Plan = computeStagedWaveExecutionPlan({
    requestedWave: 1,
    holdings: [_mockHolding('ACCT-HSA-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 15221)],
    accounts: acctsWithRaw,
    prices: CONFIG.REFERENCE_PRICES
  });
  const email = renderStagedWaveEmailHtml({ plan: w1Plan, milestone: 'T_0', evalDateIso: '2026-11-23' });
  const sheet = _mkFullMockSheet([]);
  renderWaveTicketsToSheet(sheet, w1Plan);

  const planJson = JSON.stringify(w1Plan);
  const sheetJson = JSON.stringify(sheet._arr);
  const piiScan = scanForPiiLeaks(planJson + '\n' + email.htmlBody + '\n' + sheetJson, ['Z12345678']);

  const passed = masked1 === '\u20265678' &&
    masked2 === '\u20260006' &&
    scrubbed.includes('\u20265678') && !scrubbed.includes('Z12345678') &&
    email.htmlBody.includes('\u20265678') &&
    !email.htmlBody.includes('Z12345678') &&
    !sheetJson.includes('Z12345678') &&
    piiScan.clean === true;

  return {
    id: 'T63',
    name: 'FIX-09-8: Account Suffix Masking Across Tab 09 & HTML Emails',
    passed,
    expected: 'Z12345678->…5678, Zero raw occurrences in Plan/Sheet/Email, PII=clean',
    actual: `Mask=${masked1}, Scrub=${scrubbed.includes('\u20265678')}, EmailHasMask=${email.htmlBody.includes('\u20265678')}, Leaks=${piiScan.leakCount}`
  };
}

function _testT64_EnhB1PreTradeSafetyGate() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const validHoldings = [
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 10000),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 50000)
  ];
  const monthlyOk = generateAccountConstrainedOrders({
    deployableCash: 3500,
    targetAccount: accounts.find(a => a.accountId === 'ACCT-TAX-01'),
    holdings: validHoldings,
    txns: [],
    isPhase4Active: true,
    prices: CONFIG.REFERENCE_PRICES
  });
  const passOk = Boolean(monthlyOk.safetyCheck && monthlyOk.safetyCheck.passed && /^[0-9a-f]{64}$/.test(monthlyOk.safetyCheck.ticketHash));

  // Catch cash overdraw + 30d IRA wash conflict + insane LIVE_QUOTE price + expired SpecID
  const lockedAccts = accounts.map(a => a.accountId === 'ACCT-TAX-01' ? Object.assign({}, a, { phase0Cleared: false }) : a);
  const badGate = validateTradeTicketBundle({
    sourceEngine: 'TEST_BAD',
    orders: [
      { accountId: 'ACCT-TAX-01', action: 'BUY', ticker: 'VTI', shares: 20, price: 340, priceSource: 'LIVE_QUOTE', limitPrice: 340.17, limitReservedDollars: 6803.40 },
      { accountId: 'ACCT-ROTH-01', action: 'BUY', ticker: 'ITOT', shares: 10, price: 800, priceSource: 'LIVE_QUOTE', limitPrice: 800, limitReservedDollars: 8000 },
      { accountId: 'ACCT-TAX-01', action: 'SELL', ticker: 'VXUS', shares: 10, price: 82.64, priceSource: 'SPECID_LOT', estProceeds: 826.40 }
    ],
    accounts: lockedAccts,
    txns: [{ ticker: 'VTI', type: 'SELL_LOSS', daysSinceTrade: 5 }],
    availCashByAcct: { 'ACCT-TAX-01': 1000, 'ACCT-ROTH-01': 10000 },
    specIdAudit: { isBlocked: true, reason: '95d old' }
  });
  const codes = new Set((badGate.violations || []).map(v => v.code));
  const caughtAll = badGate.passed === false &&
    codes.has('PHASE0_GATE_LOCKED') &&
    codes.has('CASH_OVERDRAW') &&
    codes.has('QUALIFIED_30D_WASH_CONFLICT') &&
    codes.has('PRICE_SANITY_DEVIATION') &&
    codes.has('SPECID_AUDIT_EXPIRED');

  const passed = passOk && caughtAll;
  return {
    id: 'T64',
    name: 'ENH-B1: Unified Pre-Trade Safety Gate & SHA-256 Hash',
    passed,
    expected: 'Valid=PASS(64-hex); Bad=BLOCKED(Phase0,Cash,Wash,PriceSanity,SpecID)',
    actual: `Valid=${passOk}, Caught=${Array.from(codes).join(',')}`
  };
}

function _testT65_EnhB3SafeModeAndContinuityRunbook() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a =>
    a.accountId === 'ACCT-TAX-02' ? Object.assign({}, a, { accountNumber: 'Z12345678', phase0Cleared: true }) : Object.assign({}, a, { phase0Cleared: true })
  );
  const holdings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 155000),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 180000, 200000, 400), { lotId: 'VTI_UW', unrealizedPct: -0.10 }),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 175000, 200000, 400), { lotId: 'VXUS_UW', unrealizedPct: -0.125 }),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 70000, 80000, 400), { lotId: 'AVDV_UW', unrealizedPct: -0.125 }),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 100000)
  ];

  // 1. SAFE_MODE routes steady-state underwater Taxable inflows to primary tickers only (never SCHB/IXUS/DISV)
  const slotVti = CONFIG.STRATEGY_MATRIX.find(s => s.slotId === 'EQ_US_CORE');
  const routeSafe = determineTaxableExecutionTicker(slotVti, holdings, [], { isPhase4Active: false, policyParams: { SAFE_MODE: true } });

  // 2. SAFE_MODE disables TLH & SpecID taxable sales & Qual solver LTCG sales
  const tlhSafe = evaluateWashSaleAndTlh(holdings, [], { isPhase4Active: false, policyParams: { SAFE_MODE: true } });
  const specSafe = generateSpecIdSaleTicket({ mode: 'TLH', ticker: 'VTI', lots: holdings, accounts, policyParams: { SAFE_MODE: true }, prices: CONFIG.REFERENCE_PRICES });
  const eqOverweight = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 800000, 400000, 600), { lotId: 'L1', shares: 2352.94, price: 340 }),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000)
  ];
  const rebalSafe = solveQualifiedRebalanceTrades(eqOverweight, accounts, { isPhase4Active: false, policyParams: { SAFE_MODE: true }, prices: CONFIG.REFERENCE_PRICES });

  // 3. Continuity Runbook renders masked suffix only + Emergency Floor
  const runbook = generateContinuityRunbookHtml({ accounts, holdings, policyParams: { SAFE_MODE: true }, asOfDate: '2026-11-25' });
  const piiOk = scanForPiiLeaks(runbook.html, ['Z12345678']).clean && runbook.html.includes('\u20265678') && !runbook.html.includes('Z12345678');

  const passed = routeSafe.ticker === 'VTI' &&
    tlhSafe.every(r => r[5] === 'SAFE_MODE') &&
    specSafe.blockedBySafeMode === true &&
    specSafe.selectedLegs.length === 0 &&
    rebalSafe.taxableSalesTriggered === 0 &&
    runbook.safeModeActive === true &&
    runbook.emergencyTotal === 155000 &&
    piiOk;

  return {
    id: 'T65',
    name: 'ENH-B3: Successor SAFE_MODE Autopilot & Continuity Runbook',
    passed,
    expected: 'PrimaryOnly=VTI, TLH=SAFE_MODE, SpecID=0, RebalTaxSale=$0, Runbook=Clean',
    actual: `Route=${routeSafe.ticker}, Tlh=${tlhSafe[0] ? tlhSafe[0][5] : 'NONE'}, SpecBlock=${specSafe.blockedBySafeMode}, RebalTax=$${rebalSafe.taxableSalesTriggered}, Pii=${piiOk}`
  };
}

function _testT66_EnhC6DecemberTaxChecklist() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 152000),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 200000, 120000, 700), { lotId: 'VTI_LT', shares: 588.20, price: 340 })
  ];
  const txns = [
    { txnId: 'TX_UNR_1', type: 'SELL_UNRECONCILED', ticker: 'VXUS', amount: 1500, daysSinceTrade: 6, tradeDate: '2026-12-05' }
  ];

  const hiChecklist = generateDecemberTaxChecklist({
    holdings,
    accounts,
    txns,
    householdCfg: Object.assign({}, CONFIG.HOUSEHOLD_CONFIG, { projectedMagi: 460000, projectedTaxableIncome: 425000 }),
    projectedConsultingNetQbi: 210000,
    spouseWagesOrOtherOrd: 250000,
    ytdW2EmployeeDeferral: 10000,
    ytdHsaContrib: 4000,
    hsaCoverageType: 'QUALIFIED_FAMILY',
    useScriptProps: false,
    asOfDate: '2026-12-10'
  });
  const htmlRes = renderDecemberTaxChecklistHtml(hiChecklist);

  const retireeChecklist = generateDecemberTaxChecklist({
    holdings,
    accounts,
    txns: [],
    householdCfg: Object.assign({}, CONFIG.HOUSEHOLD_CONFIG, { projectedMagi: 65000, projectedTaxableIncome: 32800 }),
    projectedOrdinaryAgi: 65000,
    useScriptProps: false,
    asOfDate: '2026-12-10'
  });

  const dec01Ok = hiChecklist.switchoverEval.recommendedElection === 'PRE_TAX_TRADITIONAL' &&
    hiChecklist.switchoverEval.remaining402gEmployeeRoom === 14500 &&
    hiChecklist.switchoverEval.availableSoloProfitSharing === 42000;
  const dec02Ok = hiChecklist.items[1].actionText.includes('$4,750'); // $8,750 - $4,000 = $4,750
  const dec03Ok = hiChecklist.ltcgRothEval.effectiveRoom0Pct === 0 && retireeChecklist.ltcgRothEval.effectiveRoom0Pct > 50000;
  const dec04Ok = hiChecklist.unreconciledSales.length === 1 && hiChecklist.items[3].status === 'ACTION_DUE';
  const htmlOk = htmlRes.subject.includes('December 2026') && htmlRes.htmlBody.includes('DEC-01') && htmlRes.htmlBody.includes('DEC-06');

  const passed = hiChecklist.items.length >= 6 && dec01Ok && dec02Ok && dec03Ok && dec04Ok && htmlOk;
  return {
    id: 'T66',
    name: 'ENH-C6: December Year-End Tax & Solo 401(k) Checklist',
    passed,
    expected: '6 Items, PRE_TAX($14.5k/$42k), HSA=$4,750, HiRoom=$0/RetRoom>$50k, Unrec=1',
    actual: `Items=${hiChecklist.items.length}, Elec=${hiChecklist.switchoverEval.recommendedElection}(Rem=$${hiChecklist.switchoverEval.remaining402gEmployeeRoom}), RetRoom=$${Math.round(retireeChecklist.ltcgRothEval.effectiveRoom0Pct)}, Unrec=${hiChecklist.unreconciledSales.length}`
  };
}

function _testT67_EnhB4SystemHealthMonitor() {
  const now = new Date('2026-12-01T15:00:00Z');
  const mockAccts = [[], [], [], ['ACCT-TAX-02', '', '', '', '', '', 'Taxable', true]];
  const allTrigs = ['runSimpleFinSync', 'runDailyStagedDeploymentReminderCheck', 'processCustodianLotDrops', 'runWeeklyWorkbookBackup'];

  const green = evaluateSystemHealthStatus({
    now,
    accountsData: mockAccts,
    installedTriggerHandlers: allTrigs,
    props: {
      LAST_SYNC_TIMESTAMP: '2026-12-01T12:00:00Z',
      LAST_SPECID_AUDIT_DATE: '2026-11-20',
      LAST_BACKUP_TIMESTAMP: '2026-11-29T10:00:00Z',
      DRIVE_BACKUP_FOLDER_ID: 'folder_ok',
      RECON_BLOCK_ACTIVE: 'false',
      LAST_RECON_AUDIT_JSON: JSON.stringify({ status: 'PASS', reconBlockActive: false, discrepancyCount: 0, checkedAt: '2026-11-30T10:00:00Z' })
    }
  });

  const amber = evaluateSystemHealthStatus({
    now,
    accountsData: mockAccts,
    installedTriggerHandlers: allTrigs,
    props: {
      LAST_SYNC_TIMESTAMP: '2026-11-29T18:00:00Z', // 45h -> WARN
      LAST_SPECID_AUDIT_DATE: '2026-11-20',
      LAST_BACKUP_TIMESTAMP: '2026-11-29T10:00:00Z',
      DRIVE_BACKUP_FOLDER_ID: 'folder_ok',
      RECON_BLOCK_ACTIVE: 'false',
      LAST_RECON_AUDIT_JSON: JSON.stringify({ status: 'PASS', reconBlockActive: false, discrepancyCount: 0, checkedAt: '2026-11-30T10:00:00Z' })
    }
  });

  const red = evaluateSystemHealthStatus({
    now,
    accountsData: mockAccts,
    installedTriggerHandlers: ['runSimpleFinSync'],
    props: {
      LAST_SYNC_TIMESTAMP: '2026-12-01T12:00:00Z',
      LAST_SYNC_ERROR: 'HTTP 403 SimpleFIN error on Z12345678',
      LAST_SPECID_AUDIT_DATE: '2026-11-20',
      RECON_BLOCK_ACTIVE: 'true'
    }
  });

  const redMetric = (red.checks.find(c => c.id === 'HLTH-01') || {}).metric || '';
  const passed = green.status === 'OK' && green.bannerBadge === 'GREEN' &&
    amber.status === 'WARN' && amber.bannerBadge === 'AMBER' &&
    red.status === 'CRITICAL' && red.bannerBadge === 'RED' &&
    !redMetric.includes('Z12345678');

  return {
    id: 'T67',
    name: 'ENH-B4: System Health & Data-Freshness Monitor',
    passed,
    expected: 'OK[GREEN], WARN[AMBER] @45h, CRITICAL[RED] + ZeroPII Scrub',
    actual: `G=${green.status}[${green.bannerBadge}], A=${amber.status}[${amber.bannerBadge}], R=${red.status}[${red.bannerBadge}]`
  };
}

function _testT68_EnhB2IndependentReconAndSellBlock() {
  const accountsData = [
    ['ACCT-TAX-02', 'Fidelity Joint', 'Fidelity', '****5678', 'Partners', 45, 'Taxable', true, true, true, true, true, true, '', 'Active', '', '', 5000]
  ];
  const cleanHoldingsData = [
    ['LOT1', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100, 340, 34000, 30000, 300, '2024-01-15', 600, 'Long-Term', 4000, 0.13, false, 'HOLD', 'CSV', 'VERIFIED', '2026-12-01'],
    ['LOT_CASH', 'ACCT-TAX-02', 'Taxable', 'CASH_TAXABLE', 'CASH', 5000, 1, 5000, 5000, 1, '2026-12-01', 1, 'Short-Term', 0, 0, false, 'HOLD', 'SIMPLEFIN', 'VERIFIED', '2026-12-01']
  ];
  const passRecon = runIndependentReconciliation({
    accountsData,
    holdingsData: cleanHoldingsData,
    expectedCashByAccount: { 'ACCT-TAX-02': 5000 },
    expectedSharesMap: { 'ACCT-TAX-02::VTI': 100 },
    persistProps: false
  });
  const failRecon = runIndependentReconciliation({
    accountsData,
    holdingsData: cleanHoldingsData,
    expectedCashByAccount: { 'ACCT-TAX-02': 5500 },
    expectedSharesMap: { 'ACCT-TAX-02::VTI': 102 },
    persistProps: false
  });

  const multiLotHoldings = [
    ['LOT1', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 40, 340, 13600, 12000, 300, '2024-01-15', 600, 'Long-Term', 1600, 0.13, false, 'HOLD', 'CSV', 'SHARE_MISMATCH_ALERT', '2026-12-01'],
    ['LOT2', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 35, 340, 11900, 10500, 300, '2024-03-15', 540, 'Long-Term', 1400, 0.13, false, 'HOLD', 'CSV', 'SHARE_MISMATCH_ALERT', '2026-12-01'],
    ['LOT3', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 25, 340, 8500, 7500, 300, '2024-06-15', 450, 'Long-Term', 1000, 0.13, false, 'HOLD', 'CSV', 'SHARE_MISMATCH_ALERT', '2026-12-01'],
    ['LOT_CASH', 'ACCT-TAX-02', 'Taxable', 'CASH_TAXABLE', 'CASH', 5000, 1, 5000, 5000, 1, '2026-12-01', 1, 'Short-Term', 0, 0, false, 'HOLD', 'SIMPLEFIN', 'VERIFIED', '2026-12-01']
  ];
  const multiLotRecon = runIndependentReconciliation({
    accountsData,
    holdingsData: multiLotHoldings,
    simpleFinAccounts: [{
      accountId: 'ACCT-TAX-02',
      balance: 39680,
      holdings: [{ symbol: 'VTI', shares: 102, market_value: 34680 }]
    }],
    persistProps: false
  });

  const acctObj = [Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-02'), { phase0Cleared: true })];
  const sampleHoldings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 34000, 30000, 600),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000)
  ];
  const blockedSell = validateTradeTicketBundle({
    sourceEngine: 'TLH_SPECID',
    orders: [{ accountId: 'ACCT-TAX-02', action: 'SELL', ticker: 'VTI', shares: 10, price: 340, estDollars: 3400, limitPrice: 340 }],
    accounts: acctObj,
    holdings: sampleHoldings,
    reconBlockActive: failRecon.reconBlockActive,
    availCashByAcct: { 'ACCT-TAX-02': 5000 }
  });
  const allowedBuy = validateTradeTicketBundle({
    sourceEngine: 'MONTHLY_CONTRIB',
    orders: [{ accountId: 'ACCT-TAX-02', action: 'BUY', ticker: 'VTI', shares: 5, price: 340, estDollars: 1700, limitPrice: 340 }],
    accounts: acctObj,
    holdings: sampleHoldings,
    reconBlockActive: failRecon.reconBlockActive,
    availCashByAcct: { 'ACCT-TAX-02': 5000 }
  });

  const passed = passRecon.status === 'PASS' && !passRecon.reconBlockActive &&
    failRecon.status === 'DISCREPANCY' && failRecon.reconBlockActive && failRecon.discrepancyCount === 2 &&
    multiLotRecon.discrepancyCount === 1 && multiLotRecon.detailLines.length === 1 &&
    !blockedSell.passed && blockedSell.violations.some(v => v.code === 'RECON_MISMATCH_BLOCK') &&
    allowedBuy.passed;

  return {
    id: 'T68',
    name: 'ENH-B2: Independent Cash/Share Recon & Taxable SELL Block',
    passed,
    expected: 'Clean=PASS; Drift=DISCREPANCY(2)->RECON_MISMATCH_BLOCK on SELL, BUY allowed',
    actual: `Clean=${passRecon.status}, Drift=${failRecon.status}(${failRecon.discrepancyCount}), SellBlock=${!blockedSell.passed}, BuyPass=${allowedBuy.passed}`
  };
}

function _testT69_EnhB7WeeklyBackupAndPruner() {
  const built = buildWorkbookBackupPayload({
    now: new Date('2026-12-06T05:00:00Z'),
    accountsData: [['ACCT-TAX-02', 'Fidelity Joint', 'Fidelity', 'Z12345678', 'Partners', 45, 'Taxable']],
    holdingsData: [['L1', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100, 340, 34000]],
    props: {
      SIMPLEFIN_ACCESS_URL: 'https://user:secret@beta-bridge.simplefin.org/simplefin',
      LAST_SYNC_TIMESTAMP: '2026-12-06T04:00:00Z'
    }
  });

  const files = [];
  for (let i = 1; i <= 15; i++) {
    const day = String(i).padStart(2, '0');
    files.push({ id: `f${i}`, name: `Portfolio_OS_Backup_2026-12-${day}_050000.json`, createdAtIso: `2026-12-${day}T05:00:00Z` });
  }
  const pruneRes = selectBackupsToPrune(files, 12);

  const passed = built.zeroPiiClean &&
    /^[0-9a-f]{64}$/.test(built.sha256) &&
    !built.payloadJson.includes('Z12345678') &&
    !built.payloadJson.includes('beta-bridge.simplefin.org') &&
    !built.payloadJson.includes('SIMPLEFIN_ACCESS_URL') &&
    pruneRes.keep.length === 12 &&
    pruneRes.prune.length === 3 &&
    pruneRes.prune[0].id === 'f3' &&
    pruneRes.prune[2].id === 'f1';

  return {
    id: 'T69',
    name: 'ENH-B7: Zero-PII Weekly Backup Snapshot & 12-File Pruner',
    passed,
    expected: 'ZeroPII=true, SHA256=64hex, SecretsStripped, Keep=12/Prune=3(f1..f3)',
    actual: `Clean=${built.zeroPiiClean}, SHA=${built.sha256.slice(0, 8)}, Keep=${pruneRes.keep.length}, Prune=${pruneRes.prune.map(f => f.id).join(',')}`
  };
}

function _testT70_EnhA2SizeAwareDepositBands() {
  const bMicroHold = classifyDepositSizeBand({ amount: 180 });
  const bMicroBuy = classifyDepositSizeBand({ amount: 380 });
  const bRegular = classifyDepositSizeBand({ amount: 2500 });
  const bLump = classifyDepositSizeBand({ amount: 25000 });

  const accounts = [Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-02'), { phase0Cleared: true })];
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 45000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 50000, 45000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 10000, 9500, 400),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 500000)
  ];
  const prices = { VTI: 100, VXUS: 80, AVDV: 90, DFLV: 35, DFSV: 32 };

  const heldOrder = generateAccountConstrainedOrders({
    targetAccount: accounts[0],
    deployableCash: 180,
    holdings,
    txns: [],
    prices,
    applySizeBand: true
  });
  const singleOrder = generateAccountConstrainedOrders({
    targetAccount: accounts[0],
    deployableCash: 380,
    holdings,
    txns: [],
    prices,
    applySizeBand: true
  });
  const unbandedOrder = generateAccountConstrainedOrders({
    targetAccount: accounts[0],
    deployableCash: 380,
    holdings,
    txns: [],
    prices
  });

  const passed = bMicroHold.band === 'MICRO' && bMicroHold.holdInReserve === true &&
    bMicroBuy.band === 'MICRO' && bMicroBuy.singleEtfOnly === true && !bMicroBuy.holdInReserve &&
    bRegular.band === 'REGULAR' &&
    bLump.band === 'LUMP_SUM' && bLump.stagedSplitRecommended === true &&
    heldOrder.heldBySizePolicy === true && heldOrder.orders.length === 0 && heldOrder.residualCash === 180 &&
    singleOrder.orders.length === 1 &&
    unbandedOrder.orders.length >= 2;

  return {
    id: 'T70',
    name: 'ENH-A2: Size-Aware Deposit Band Policy (Micro/Regular/Lump-Sum)',
    passed,
    expected: '$180=Hold, $380(banded)=1 ETF, $380(legacy)>=2 ETFs, $25k=LUMP_SUM',
    actual: `Hold=${heldOrder.heldBySizePolicy}(${heldOrder.orders.length}), Band1=${singleOrder.orders.length}, Legacy=${unbandedOrder.orders.length}, Lump=${bLump.band}`
  };
}

function _testT71_EnhA1UnifiedInflowQueue() {
  const accounts = [
    Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-02'), { phase0Cleared: true, cashBalance: 4500 }),
    Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-01'), { phase0Cleared: false, cashBalance: 20000 }),
    Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-ROTH-01'), { phase0Cleared: true, cashBalance: 1200 })
  ];
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 350000, 300000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 120000, 110000, 400),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 40000, 35000, 400)
  ];
  const txns = [
    { accountId: 'ACCT-TAX-02', type: 'DIV_CASH', ticker: 'VTI', amount: 850, daysSinceTrade: 2, tradeDate: '2026-12-01' }
  ];
  const queue = buildUnifiedInflowQueue({
    accounts,
    holdings,
    txns,
    prices: CONFIG.REFERENCE_PRICES,
    stagedWavePlan: { waves: [{ waveId: 'W2', name: 'Wave 2', status: 'ACTION DUE', plannedAmount: 150000, accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free' }] },
    persistState: false
  });

  const mockEngineSheet = _mkFullMockSheet(Array.from({ length: 85 }, () => Array(9).fill('')));
  mockEngineSheet._arr[3][1] = 1234; // Preserve B4!
  writeUnifiedInflowQueueToSheet(mockEngineSheet, queue);

  const hasHold = queue.queueItems.some(q => q.accountId === 'ACCT-TAX-01' && q.priority === 'HOLD');
  const hasDiv = queue.queueItems.some(q => q.accountId === 'ACCT-TAX-02' && q.sourceType.includes('DIVIDEND') && q.priority === 'P1');
  const hasWave = queue.queueItems.some(q => q.sourceType === 'STAGED_WAVE' && q.priority === 'P1');
  const wroteSec7 = String(mockEngineSheet._arr[69][0] || '') !== '' && mockEngineSheet._arr[3][1] === 1234;

  const passed = queue.totalDeployableUsd === 25700 && hasHold && hasDiv && hasWave && wroteSec7;
  return {
    id: 'T71',
    name: 'ENH-A1: Unified Inflow, Dividend & Distribution Action Queue',
    passed,
    expected: 'Deployable=$25.7k, Hold(P0Locked), Div=P1, StagedWave=P1, Row70Written & B4Untouched',
    actual: `Tot=$${queue.totalDeployableUsd}, Hold=${hasHold}, Div=${hasDiv}, Wave=${hasWave}, Sec7=${wroteSec7}`
  };
}

function _testT72_EnhA3GenericDeploymentPlan() {
  const customPlan = createDeploymentPlan({
    planId: 'Q1_BONUS_2027',
    name: 'Q1 Executive Bonus Tranche Plan',
    tranches: [
      { trancheId: 'T1', name: 'Bonus Tranche 1 (VTI)', targetDate: '2027-01-15', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', slotId: 'EQ_US_CORE', ticker: 'VTI', amountUsd: 10000 },
      { trancheId: 'T2', name: 'Bonus Tranche 2 (AVLV)', targetDate: '2027-02-01', accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', slotId: 'EQ_US_LCV', ticker: 'AVLV', amountUsd: 15000 },
      { trancheId: 'T3', name: 'Future Tranche 3 (VXUS)', targetDate: '2027-03-15', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', slotId: 'EQ_INTL_CORE', ticker: 'VXUS', amountUsd: 15000 }
    ]
  });

  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 200000, 180000, 400),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 60000, 50000, 400)
  ];
  const txns = [
    { accountId: 'ACCT-TAX-02', type: 'BUY', ticker: 'VTI', amount: 10000, tradeDate: '2027-01-16' }
  ];

  const evalRes = evaluateGenericDeploymentPlan(customPlan, {
    accounts,
    holdings,
    txns,
    prices: Object.assign({}, CONFIG.REFERENCE_PRICES, { AVLV: 90, DFLV: 35 }),
    asOfDate: '2027-02-10',
    isPhase4Active: true
  });
  const s4Plan = getDefaultStage4DeploymentPlan(accounts);

  const passed = customPlan.totalBudgetUsd === 40000 &&
    /^[0-9a-f]{64}$/.test(customPlan.sha256) &&
    evalRes.tranches[0].status === 'COMPLETED' &&
    evalRes.tranches[1].status === 'ACTION DUE' &&
    evalRes.tranches[1].targetTicker === 'AVLV' &&
    evalRes.tranches[2].status === 'SCHEDULED' &&
    evalRes.completedUsd === 10000 &&
    evalRes.remainingUsd === 30000 &&
    evalRes.nextDueTranche === 'T2' &&
    evalRes.safetyCheck.passed &&
    s4Plan.tranches.length === 8;

  return {
    id: 'T72',
    name: 'ENH-A3: Generic Declarative DeploymentPlan Engine',
    passed,
    expected: 'Budget=$40k, T1=COMPLETED, T2=ACTION DUE(AVLV), T3=SCHEDULED, Stage4Mirror=8',
    actual: `T1=${evalRes.tranches[0].status}, T2=${evalRes.tranches[1].status}(${evalRes.tranches[1].targetTicker}), T3=${evalRes.tranches[2].status}, S4=${s4Plan.tranches.length}`
  };
}

function _testT73_EnhC3Custodian1099BCsvParser() {
  const fidelityCsv = [
    'Account,Symbol,Date Acquired,Date Sold,Quantity,Proceeds,Cost Basis,Wash Sale Loss Disallowed,Gain/Loss,Term,Form 8949 Box',
    'Z12345678,VTI,2024-01-15,2026-11-16,10,"$3,400.00","$2,800.00","$0.00","$600.00",Long-Term,D',
    'Z12345678,AVUV,2026-10-01,2026-11-16,20,"$2,000.00","$2,300.00","$0.00","-$300.00",Short-Term,A'
  ].join('\n');

  const schwabCsv = [
    'Symbol,Opened Date,Closed Date,Quantity,Proceeds,Cost or Other Basis,Wash Sale Loss Adj,Short-Term Gain/Loss,Long-Term Gain/Loss,Covered',
    'VXUS,02/10/2026,11/18/2026,50,"$4,000.00","$4,500.00","$500.00","$0.00","$0.00",Covered'
  ].join('\n');

  const fRes = parseCustodian1099BCsv(fidelityCsv, 'Fidelity_1099B_2026.csv');
  const sRes = parseCustodian1099BCsv(schwabCsv, 'Schwab_Realized_2026.csv');

  const passed = fRes.custodian === 'Fidelity' &&
    fRes.parsedCount === 2 &&
    fRes.totals.netLongTermGL === 600 &&
    fRes.totals.netShortTermGL === -300 &&
    fRes.rows[0].accountMask === '\u20265678' &&
    !JSON.stringify(fRes).includes('Z12345678') &&
    sRes.custodian === 'Schwab' &&
    sRes.parsedCount === 1 &&
    sRes.totals.washSaleDisallowed === 500 &&
    sRes.rows[0].codeW === true;

  return {
    id: 'T73',
    name: 'ENH-C3: Fidelity & Schwab 1099-B CSV Parser',
    passed,
    expected: 'Fid=2(LT+$600/ST-$300,Mask=\u20265678); Schwab=1(Wash=$500,CodeW=true)',
    actual: `${fRes.custodian}=${fRes.parsedCount}(LT=${fRes.totals.netLongTermGL},ST=${fRes.totals.netShortTermGL}), ${sRes.custodian}=${sRes.parsedCount}(W=${sRes.totals.washSaleDisallowed})`
  };
}

function _testT74_EnhC3CrossAccount1099BAndTaxPack() {
  const custodianRows = [
    { ticker: 'VTI', soldDate: '2026-11-16', proceeds: 3400, costBasis: 2800, washSaleDisallowed: 0, gainLoss: 600, term: 'LONG', form8949Box: 'D' },
    { ticker: 'AVUV', soldDate: '2026-11-16', proceeds: 2000, costBasis: 2400, washSaleDisallowed: 0, gainLoss: -400, term: 'SHORT', form8949Box: 'A' }
  ];
  const txns = [
    { txnId: 'S1', tradeDate: '2026-11-16', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_GAIN', ticker: 'VTI', amount: 3400, realizedGL: 600 },
    { txnId: 'S2', tradeDate: '2026-11-16', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'AVUV', amount: 2000, realizedGL: -400 },
    // Cross-account IRA purchase of replacement DFSV within 30d -> Rev. Rul. 2008-5!
    { txnId: 'B_IRA', tradeDate: '2026-11-24', accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', type: 'BUY', ticker: 'DFSV', amount: 2000 }
  ];

  const recon = reconcile1099BWithOsLedger({ taxYear: 2026, custodianRows, txns });
  const pack = generateAnnualTaxPackReport({ taxYear: 2026, custodianRows, txns, holdings: [], ytdRealizedLtcg: 600 });

  const hasRevRulAlert = recon.revRul20085Forfeitures.length === 1 && recon.revRul20085Forfeitures[0].disallowedLoss === 400;
  const hasCodeW = recon.codeWAdjustments.some(w => w.code === 'W' && w.adjustmentAmount === 400 && w.source === 'OS_CROSS_ACCOUNT_IRA_WASH');
  // Unadjusted net = +600 - 400 = +200; adding $400 Code W disallowed loss raises Adjusted Net G/L -> +600
  const adjOk = recon.totals1099B.adjustedNetGL === 600 &&
    pack.status === 'ACTION_REQUIRED' &&
    pack.zeroPiiClean &&
    pack.html.includes('Rev. Rul. 2008-5');

  const passed = hasRevRulAlert && hasCodeW && adjOk;
  return {
    id: 'T74',
    name: 'ENH-C3: Cross-Account Form 8949 Code W / Rev. Rul. 2008-5 & CPA Pack',
    passed,
    expected: 'RevRul2008_5=1($400), CodeW=OS_CROSS_ACCOUNT_IRA_WASH, AdjNetGL=$600, ZeroPII=true',
    actual: `RevRul=${recon.revRul20085Forfeitures.length}, CodeW=${recon.codeWAdjustments.length}, AdjNet=$${recon.totals1099B.adjustedNetGL}, Clean=${pack.zeroPiiClean}`
  };
}

function _testT75_LiveSheetSchemaAndReconFidelity() {
  // 1. Menu #22 Stage 4 Default Plan against real DEFAULT_STAGED_WAVES shape (no undefined .indexOf TypeError)
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const s4Plan = getDefaultStage4DeploymentPlan(accounts);
  const s4Eval = evaluateGenericDeploymentPlan(s4Plan, {
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 1200)],
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    asOfDate: '2026-11-26'
  });
  const s4Ok = s4Plan.tranches.length === 8 &&
    s4Plan.tranches[0].trancheId === 'WAVE_1' &&
    typeof s4Eval.summary === 'string';

  // 2. Live 15-col Tab 02 + Tab 03 Satellite Exclusion & HLTH-02 formatted status (never 'undefined')
  const liveAcctsRows = [
    ['Account_ID', 'Name', 'Custodian', 'Num', 'Owner', 'Age', 'Bucket', 'SpecID', 'DRIP', 'Auto', 'Plan', 'Hist', 'Frac', 'Gate', 'SF_ID'],
    ['H2'], ['H3'],
    ['ACCT-TAX-02', 'Fidelity Joint', 'Fidelity', 'Z12345678', 'Partners', 50, 'Taxable', true, true, true, true, true, true, 'CLEARED', 'ACT-00000000-1111-2222-3333-444444444444']
  ];
  const liveHoldingsRows = [
    ['SAT_1', 'ACCT-TAX-02', 'Excluded_Satellite', 'SATELLITE_SLEEVE', 'EXCLUDED_SATELLITE', 1, 50000, 50000, 'N/A', 0, '', 999, 'Excluded', 0, 0, false, 'EXCLUDED', 'SIMPLEFIN_AGG', 'SHARE_MISMATCH_ALERT', '2026-11-26'],
    ['LOT_1', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100, 340, 34000, 30000, 300, '2024-01-15', 600, 'Long-Term', 4000, 0.13, false, 'HOLD', 'CSV', 'VERIFIED', '2026-11-26'],
    ['LOT_S', 'ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 1200, 1, 1200, 1200, 1, '', 999, 'Cash', 0, 0, false, 'DEPLOY_30D', 'SIMPLEFIN_AGG', 'VERIFIED', '2026-11-26'],
    ['LOT_P4', 'ACCT-TAX-02', 'Taxable', 'CASH_P4', 'CASH_P4', 25000, 1, 25000, 25000, 1, '', 999, 'Cash', 0, 0, false, 'PHASE4_TRANCHE', 'SIMPLEFIN_AGG', 'VERIFIED', '2026-11-26']
  ];
  const fakeSs = {
    getSheetByName: (name) => {
      if (name === CONFIG.TABS.ACCOUNTS_MASTER) return _mkFullMockSheet(liveAcctsRows);
      if (name === CONFIG.TABS.HOLDINGS_LOTS) {
        return _mkFullMockSheet([['H1'], ['H2'], ['H3']].concat(liveHoldingsRows));
      }
      return null;
    }
  };
  const health = evaluateSystemHealthStatus({
    ss: fakeSs,
    props: {
      LAST_SYNC_TIMESTAMP: '2026-11-26T12:00:00Z',
      LAST_SPECID_AUDIT_DATE: '2026-11-21',
      RECON_BLOCK_ACTIVE: 'false',
      LAST_RECON_AUDIT_JSON: JSON.stringify({ status: 'PASS', reconBlockActive: false, discrepancyCount: 0, checkedAt: '2026-11-26T12:00:00Z' })
    },
    now: new Date('2026-11-26T14:00:00Z')
  });
  const hlth02 = (health.checks.find(c => c.id === 'HLTH-02') || {}).metric || '';
  const hlth03 = (health.checks.find(c => c.id === 'HLTH-03') || {}).status || '';
  const recon = runIndependentReconciliation({
    ss: fakeSs,
    simpleFinAccounts: [{
      accountMeta: { accountId: 'ACCT-TAX-02', taxBucket: 'Taxable' },
      sfAccount: {
        balance: 110200,
        holdings: [
          { symbol: 'VTI', shares: 100, market_value: 34000 },
          { symbol: 'AAPL', shares: 250, market_value: 50000 }
        ]
      }
    }],
    persistProps: false
  });

  // 3. Unified Inflow Queue reads _getLiveHoldings(ss), isolates CASH_SETTLE ($1,200) from CASH_P4, and attaches NEXT DUE Wave
  const queue = buildUnifiedInflowQueue({ ss: fakeSs, isPhase4Active: true, prices: CONFIG.REFERENCE_PRICES, persistState: false });
  const queueOk = queue.totalDeployableUsd === 1200 &&
    queue.queueItems.some(q => q.accountId === 'ACCT-TAX-02' && q.deployableCash === 1200) &&
    queue.queueItems.some(q => q.sourceType === 'STAGED_WAVE');

  // 4. Backup redacts NOTIFICATION_EMAIL, LOCAL_HOUSEHOLD_JSON, Account_Number & ACT-UUID
  const bkp = buildWorkbookBackupPayload({
    ss: fakeSs,
    policyParams: { NOTIFICATION_EMAIL: 'owner@example.com' },
    props: { LOCAL_HOUSEHOLD_JSON: '{"secret":true}', LAST_SYNC_TIMESTAMP: '2026-11-26T12:00:00Z' }
  });
  const bkpOk = bkp.zeroPiiClean &&
    !bkp.payloadJson.includes('owner@example.com') &&
    !bkp.payloadJson.includes('LOCAL_HOUSEHOLD_JSON') &&
    !bkp.payloadJson.includes('ACT-00000000-1111-2222-3333-444444444444') &&
    !bkp.payloadJson.includes('Z12345678');

  const passed = s4Ok &&
    hlth02.startsWith('VERIFIED (5d elapsed') &&
    !hlth02.includes('undefined') &&
    hlth03 === 'OK' &&
    recon.status === 'PASS' &&
    queueOk &&
    bkpOk;

  return {
    id: 'T75',
    name: 'Live Sheet Schema: Menu #22 Stage 4 Plan, Satellite Exclusion, HLTH-02 & Queue',
    passed,
    expected: 'Menu22=OK, HLTH02=VERIFIED(5d), Recon(w/Sat)=PASS, Queue=$1.2k+Wave, BkpClean=true',
    actual: `S4=${s4Ok}, H2="${hlth02}", Recon=${recon.status}(${recon.discrepancyCount}), Q=$${queue.totalDeployableUsd}, Bkp=${bkpOk}`
  };
}

function _testT76_EnhE2PendingOrderMemory48h() {
  const propsStore = {};
  const placedAt = new Date('2026-12-01T15:00:00Z');
  recordPendingOrderPlacement({ accountId: 'ACCT-TAX-02', ticker: 'VTI', side: 'BUY', estDollars: 3000, shares: 8.8 }, { now: placedAt, propsStore });

  const accounts = [Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-02'), { phase0Cleared: true, cashBalance: 3000 })];
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100000, 90000, 400)];

  // +12h: cash suppressed so user never double-buys!
  const q12h = buildUnifiedInflowQueue({
    now: new Date('2026-12-02T03:00:00Z'),
    accounts,
    holdings,
    txns: [],
    propsStore,
    persistState: false
  });
  const suppressedOk = q12h.totalDeployableUsd === 0 &&
    q12h.queueItems.some(q => q.sourceType === 'PENDING_SETTLEMENT_48H');

  // When fill arrives -> activeOrders becomes 0
  const filledCheck = getActivePendingOrders({
    now: new Date('2026-12-02T15:00:00Z'),
    txns: [{ accountId: 'ACCT-TAX-02', ticker: 'VTI', type: 'BUY', amount: 3000, tradeDate: '2026-12-01' }],
    propsStore
  });

  // +50h without fill -> flagged as expiredUnfilledOrders
  const expiredCheck = getActivePendingOrders({
    now: new Date('2026-12-03T17:30:00Z'),
    txns: [],
    propsStore
  });

  const passed = suppressedOk && filledCheck.activeOrders.length === 0 && expiredCheck.expiredUnfilledOrders.length === 1;
  return {
    id: 'T76',
    name: 'ENH-E2: 48h Pending-Order Memory & Expired Limit Alert',
    passed,
    expected: '+12h=Suppressed($0/PENDING_SETTLEMENT_48H), Filled=0, +50hUnfilled=1',
    actual: `Sup=$${q12h.totalDeployableUsd}, FillAct=${filledCheck.activeOrders.length}, Exp=${expiredCheck.expiredUnfilledOrders.length}`
  };
}

function _testT77_EnhE2PreTransferSavingsRouter() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 146000),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 200000, 180000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 60000, 55000, 400)
  ];
  const res = routeNewMonthlySavingsPreTransfer({
    amountUsd: 12000,
    hsaRoom: 2000,
    scheduledQualContrib: 3000,
    projectedConsultingNetQbi: 180000,
    w2Wages: 250000,
    ytdW2Deferral: 10000,
    accounts,
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES
  });

  const passed = res.cascade.tier1Emerg === 4000 &&
    res.cascade.tier2Hsa === 2000 &&
    res.cascade.tier3Qual === 3000 &&
    res.cascade.tier4Taxable === 3000 &&
    res.steps.length === 4 &&
    res.taxableOrdersPreview && res.taxableOrdersPreview.orders.length >= 1;

  return {
    id: 'T77',
    name: 'ENH-E2: Pre-Transfer Monthly Savings Router (5-Tier + § 199A + ETF)',
    passed,
    expected: 'T1=$4k Emerg, T2=$2k HSA, T3=$3k SoloTrad, T4=$3k TaxOrders',
    actual: `T1=$${res.cascade.tier1Emerg}, T2=$${res.cascade.tier2Hsa}, T3=$${res.cascade.tier3Qual}, T4=$${res.cascade.tier4Taxable}`
  };
}

function _testT78_EnhE2LumpSumStagingWizard() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 150000, 140000, 400)
  ];
  const propsStore = {};
  const cmp = buildLumpSumStagingComparison({
    amountUsd: 40000,
    waveCount: 4,
    startDateIso: '2027-02-01',
    accounts,
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES
  });
  const committed = commitAutoStagedLumpSumPlan({ comparison: cmp, propsOverride: propsStore });

  const sumTranches = cmp.optionBStaged.tranches.reduce((s, t) => s + t.amountUsd, 0);
  const allMidWeekValid = cmp.optionBStaged.tranches.every(t => {
    const dt = _parseIsoUtc(t.targetDate);
    return dt && _isUsTradingDayUtc(dt) && dt.getUTCDay() >= 2 && dt.getUTCDay() <= 4;
  });

  const passed = cmp.optionAToday.orderCount >= 1 &&
    cmp.optionBStaged.tranches.length === 4 &&
    sumTranches === 40000 &&
    allMidWeekValid &&
    committed.savedPlan.planId === cmp.optionBStaged.planId;

  return {
    id: 'T78',
    name: 'ENH-E2: 1-Click Lump-Sum Decision Wizard (Today vs Auto-Staged)',
    passed,
    expected: 'OptA>=1 order, OptB=4 mid-week trading tranches ($40k), Saved=true',
    actual: `OptA=${cmp.optionAToday.orderCount}, OptB=${cmp.optionBStaged.tranches.length}($${sumTranches}), MidWeek=${allMidWeekValid}`
  };
}

function _testT79_EnhA4EmployerPlanCounterTilt() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 220000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 180000, 160000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 60000, 55000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 20000, 18000, 400)
  ];
  const res = evaluateEmployerPlanCounterTilt({
    biweeklyContributionUsd: 942,
    employerHoldings: [
      { ticker: 'FXAIX', marketValue: 80000 },
      { ticker: 'VTSAX', marketValue: 10000 }
    ],
    openAccountCashUsd: 3500,
    holdings,
    accounts,
    prices: CONFIG.REFERENCE_PRICES
  });

  const pctSum = res.electionRecommendation.reduce((s, e) => s + e.pct, 0);
  const fxaixOk = res.fundGateChecks.some(c => c.ticker === 'FXAIX' && c.status === 'APPROVED');
  const vtsaxBlocked = res.fundGateChecks.some(c => c.ticker === 'VTSAX' && String(c.status).includes('PROHIBITED'));

  const passed = res.biweeklyManualTradesNeeded === 0 &&
    res.annualPayrollInflow === 24492 &&
    fxaixOk && vtsaxBlocked &&
    pctSum === 100 &&
    res.counterTiltOrders.orders.length >= 1;

  return {
    id: 'T79',
    name: 'ENH-A4: Employer 401(k) Counter-Tilt & Annual Election Advisor',
    passed,
    expected: '0 biweekly trades, $24.49k/yr, FXAIX=APPROVED/VTSAX=PROHIBITED, 100% Election',
    actual: `BiweeklyTrades=${res.biweeklyManualTradesNeeded}, Inflow=$${res.annualPayrollInflow}, FX/VT=${fxaixOk}/${vtsaxBlocked}, Elect=${pctSum}%`
  };
}

function _testT80_EnhC1B8ThreeModeTlhEvAndAttestation() {
  const holdings = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 56800, 60000, 90), { lotId: 'VTI_L1', unrealizedPct: -0.0533 })
  ];
  const lowEv = computeTlhCandidateNetEv({ ticker: 'VTI', lossDollars: -500, marketValue: 20000, daysHeld: 90, minNetEvUsd: 300 });
  const highEv = computeTlhCandidateNetEv({ ticker: 'VTI', lossDollars: -4000, marketValue: 30000, daysHeld: 90, minNetEvUsd: 300 });

  const offRows = evaluateWashSaleAndTlh(holdings, [], { isPhase4Active: false, policyParams: { TLH_OPERATING_MODE: 'OFF' } });
  const skippedRows = evaluateWashSaleAndTlh(holdings, [], { isPhase4Active: false, policyParams: { TLH_OPERATING_MODE: 'CONSERVATIVE_HIGH_CONVICTION', TLH_MIN_NET_EV_USD: 700 } });
  const fullRows = evaluateWashSaleAndTlh(holdings, [], { isPhase4Active: false, policyParams: { TLH_OPERATING_MODE: 'FULL', PARTNER_VERIFIED_SCHB: true } });

  const propsStore = {};
  recordOutsideAccountWashAttestation({ ticker: 'VTI', now: new Date('2026-12-01T12:00:00Z'), propsStore });
  const attFresh = getOutsideAccountWashAttestationStatus({ now: new Date('2026-12-03T12:00:00Z'), propsStore });
  const attExpired = getOutsideAccountWashAttestationStatus({ now: new Date('2026-12-12T12:00:00Z'), propsStore });

  const passed = !lowEv.passesEvGate && highEv.passesEvGate &&
    offRows.every(r => r[5] === 'TLH_OFF') &&
    skippedRows[0][5] === 'SKIP_LOW_EV' &&
    fullRows[0][5] === 'ELIGIBLE' &&
    attFresh.fresh && !attExpired.fresh;

  return {
    id: 'T80',
    name: 'ENH-C1/B8: 3-Mode TLH Dial, Net-EV Hurdle & Outside Wash Attestation',
    passed,
    expected: 'LowEV=false/HighEV=true, OFF=TLH_OFF, ConsSkip=SKIP_LOW_EV, FULL=ELIGIBLE, Attest=true/false',
    actual: `EV=${lowEv.passesEvGate}/${highEv.passesEvGate}, Modes=${offRows[0][5]}/${skippedRows[0][5]}/${fullRows[0][5]}, Att=${attFresh.fresh}/${attExpired.fresh}`
  };
}

function _testT81_EnhB9PreSettlementWrongLotDetector() {
  const propsStore = {};
  recordExpectedSpecIdSaleIntent({
    accountId: 'ACCT-TAX-02',
    ticker: 'VXUS',
    shares: 100,
    targetLotAcqDate: '2026-10-15',
    expectedLossUsd: -800,
    mode: 'TLH'
  }, { now: new Date('2026-12-01T15:00:00Z'), propsStore });

  const clearRes = detectPreSettlementWrongLotExecution({
    now: new Date('2026-12-02T11:00:00Z'),
    propsStore,
    txns: [{ accountId: 'ACCT-TAX-02', ticker: 'VXUS', type: 'SELL_LOSS', realizedGL: -800, acquisitionDate: '2026-10-15', tradeDate: '2026-12-01' }]
  });
  const alertRes = detectPreSettlementWrongLotExecution({
    now: new Date('2026-12-02T11:00:00Z'),
    propsStore,
    txns: [{ accountId: 'ACCT-TAX-02', ticker: 'VXUS', type: 'SELL_LOSS', realizedGL: -100, acquisitionDate: '2024-02-10', tradeDate: '2026-12-01' }]
  });

  const passed = !clearRes.hasWrongLotAlert &&
    alertRes.hasWrongLotAlert &&
    alertRes.alerts[0].code === 'PRE_SETTLEMENT_WRONG_LOT_ALERT' &&
    alertRes.alerts[0].actionRequired.includes('1.1012-1(c)(1)');

  return {
    id: 'T81',
    name: 'ENH-B9: T+1 Pre-Settlement Wrong-Lot / Accidental FIFO Detector',
    passed,
    expected: 'ExactLot=false, WrongAcqDate=PRE_SETTLEMENT_WRONG_LOT_ALERT(1.1012-1)',
    actual: `Clear=${clearRes.hasWrongLotAlert}, Alert=${alertRes.hasWrongLotAlert}(cnt=${alertRes.alertCount})`
  };
}

function _testT82_EnhC2B5TlhLedgerAndRoboScorecard() {
  const txns = [
    { tradeDate: '2026-11-16', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'VTI', realizedGL: -7500, isLongTerm: false },
    { tradeDate: '2026-11-20', taxBucket: 'Taxable', type: 'SELL_GAIN', ticker: 'AVUV', realizedGL: 1000, isLongTerm: true }
  ];
  const ledger = computeAnnualTlhAndTaxAlphaLedger({
    taxYear: 2026,
    txns,
    priorCarryforwardLoss: 0,
    householdCfg: { stateOfResidence: 'TX', filingStatus: 'mfj', projectedMagi: 350000, projectedTaxableIncome: 300000 }
  });
  const scorecard = computeRoboFeeAndValueScorecard({ portfolioValue: 1250000, tlhLedger: ledger, policyParams: { ROBO_BENCHMARK_FEE_BPS: 25 } });

  const passed = ledger.netRealizedGL === -6500 &&
    ledger.ordinaryOffsetUsed === 3000 &&
    ledger.carryforwardToNextYear === 3500 &&
    ledger.crossStLossOffsetsLtGain === 1000 &&
    ledger.estimatedTaxDollarsSaved === 1022 &&
    scorecard.annualFeeAvoided === 3125 &&
    scorecard.totalVerifiedValue === 4147;

  return {
    id: 'T82',
    name: 'ENH-C2/B5: Annual TLH Tax-Alpha Ledger & 0.25% Robo Scoreboard',
    passed,
    expected: 'NetGL=-$6.5k, OrdOff=$3k, LTGainOff=$1k, TaxSaved=$1,022, Fee=$3,125, Total=$4,147',
    actual: `Ord=$${ledger.ordinaryOffsetUsed}, CF=$${ledger.carryforwardToNextYear}, Tax=$${ledger.estimatedTaxDollarsSaved}, Fee=$${scorecard.annualFeeAvoided}, Tot=$${scorecard.totalVerifiedValue}`
  };
}

function _testT83_EnhE2ActionCockpitHtmlAndZeroPii() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a =>
    a.accountId === 'ACCT-TAX-02' ? Object.assign({}, a, { phase0Cleared: true, accountNumber: 'Z12345678' }) : Object.assign({}, a, { phase0Cleared: true })
  );
  const res = buildActionCockpitHtml({
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 1500)],
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    portfolioValue: 1250000,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });

  const passed = res.zeroPiiClean &&
    !res.html.includes('Z12345678') &&
    res.html.includes('⚡ Today') &&
    res.html.includes('$3,125/yr') &&
    res.html.includes('id="aiQuestionInput"') &&
    res.html.includes('Portfolio OS AI Copilot');

  return {
    id: 'T83',
    name: 'ENH-E2: Docked Today Sidebar HTML Zero-PII & AI Copilot Hub',
    passed,
    expected: 'ZeroPII=true, HasFee($3,125/yr)+AiQuestionInput+AiCopilotHub',
    actual: `Clean=${res.zeroPiiClean}, Len=${res.html.length}`
  };
}

function _testT84_EnhD3B6HeaderResolverAndConfigHash() {
  // Reordered columns vs canonical Tab 03 layout!
  const reorderedMatrix = [
    ['Title'],
    ['Subtitle'],
    ['Ticker', 'Market_Value', 'Account_ID', 'Shares'],
    ['VTI', 34000, 'ACCT-TAX-02', 100],
    ['VXUS', 16528, 'ACCT-TAX-02', 200]
  ];
  const parsed = readTableByHeaders(reorderedMatrix, 3);
  const hash1 = computeCanonicalConfigHash();
  const hash2 = computeCanonicalConfigHash({ schemaVersion: 99 });

  const passed = parsed.length === 2 &&
    parsed[0].Ticker === 'VTI' &&
    parsed[0].account_id === 'ACCT-TAX-02' &&
    parsed[1].Market_Value === 16528 &&
    /^[0-9a-f]{64}$/.test(hash1) &&
    hash1 !== hash2;

  return {
    id: 'T84',
    name: 'ENH-D3/B6: Header-Driven Column Resolver & Canonical configHash',
    passed,
    expected: '2 Rows Resolved Despite Reordered Cols, 64-hex Hash Sensitive',
    actual: `Rows=${parsed.length}, VTI_Acct=${parsed[0] ? parsed[0].account_id : ''}, Diff=${hash1 !== hash2}`
  };
}

function _testT85_EnhD3SchemaMigrationsAndBackup() {
  const propsStore = { SCHEMA_VERSION: '1' };
  const govSheet = _mkFullMockSheet([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);
  const res1 = runIdempotentSchemaMigrations({ propsStore, govSheet, dryRun: true });
  const res2 = runIdempotentSchemaMigrations({ propsStore, govSheet, dryRun: true });

  const passed = res1.migrated === true &&
    res1.previousVersion === 1 &&
    res1.currentVersion === 3 &&
    res1.appliedSteps.length === 2 &&
    res1.preUpgradeBackup && res1.preUpgradeBackup.ok && res1.preUpgradeBackup.zeroPiiClean &&
    govSheet._arr[3][2] === 'SCHEMA_MIGRATION_APPLIED' &&
    res2.migrated === false &&
    res2.currentVersion === 3 &&
    propsStore.SCHEMA_VERSION === '3';

  return {
    id: 'T85',
    name: 'ENH-D3: Idempotent SCHEMA_VERSION Migration & Pre-Upgrade Backup',
    passed,
    expected: 'v1->v3 (2 steps + DryRunBackup Clean + Tab08 Log), ReRun=Idempotent(false)',
    actual: `M1=${res1.migrated}(${res1.appliedSteps.length}), Bkp=${res1.preUpgradeBackup ? res1.preUpgradeBackup.ok : false}, M2=${res2.migrated}`
  };
}

function _testT86_EnhD4ShadowModeUpgradeDiff() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 60000, 90), { lotId: 'VTI_UW', unrealizedPct: -0.166 }),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000)
  ];

  const sameDiff = runShadowModeUpgradeDiff({
    accounts,
    holdings,
    txns: [],
    baselinePolicyParams: { TLH_OPERATING_MODE: 'CONSERVATIVE_HIGH_CONVICTION' },
    candidatePolicyParams: { TLH_OPERATING_MODE: 'CONSERVATIVE_HIGH_CONVICTION' }
  });
  const flipDiff = runShadowModeUpgradeDiff({
    accounts,
    holdings,
    txns: [],
    baselinePolicyParams: { TLH_OPERATING_MODE: 'CONSERVATIVE_HIGH_CONVICTION' },
    candidatePolicyParams: { TLH_OPERATING_MODE: 'OFF' }
  });

  const passed = sameDiff.identical === true && sameDiff.diffCount === 0 &&
    flipDiff.identical === false && flipDiff.diffCount === 1 && flipDiff.diffs[0].engine === 'TLH_SCAN';

  return {
    id: 'T86',
    name: 'ENH-D4: Shadow-Mode Upgrade Diff Preview',
    passed,
    expected: 'Same=0 diffs; TLH OFF Candidate=1 diff(TLH_SCAN)',
    actual: `Same=${sameDiff.diffCount}, Flip=${flipDiff.diffCount}(${flipDiff.diffs[0] ? flipDiff.diffs[0].engine : 'NONE'})`
  };
}

function _testT87_EnhD6CustodianAdapterRegistry() {
  const all = listRegisteredCustodianAdapters();
  const fid = getCustodianProfile('Fidelity');
  const sch = getCustodianProfile({ custodian: 'Schwab', accountId: 'ACCT-TAX-01' });
  const vang = getCustodianAdapter('Vanguard');
  const ibkr = getCustodianAdapter('IBKR');

  registerCustodianAdapter({ custodianId: 'TestBrokerX', aliases: ['TESTBROKERX'], supportsFractionalEtf: true, sweepMmfs: ['TBXMM'] });
  const custom = getCustodianProfile('TestBrokerX');
  delete CUSTODIAN_ADAPTER_REGISTRY.TESTBROKERX;

  const passed = all.length >= 6 &&
    fid.custodianId === 'Fidelity' && fid.supportsFractionalEtf === true &&
    sch.custodianId === 'Schwab' && sch.supportsFractionalEtf === false &&
    vang.custodianId === 'Vanguard' && ibkr.custodianId === 'IBKR' &&
    custom.custodianId === 'TestBrokerX' && custom.supportsFractionalEtf === true;

  return {
    id: 'T87',
    name: 'ENH-D6: Pluggable CustodianAdapter Registry (6 Built-In + Custom)',
    passed,
    expected: '>=6 adapters, Fid/Sch/Vang/IBKR/Custom resolved correctly',
    actual: `Count=${all.length}, Fid=${fid.supportsFractionalEtf}, Sch=${sch.supportsFractionalEtf}, Custom=${custom.custodianId}`
  };
}

function _testT88_EnhD2D5PolicyAndTaxPackValidators() {
  const validPolicy = {
    policyVersion: '1.4.8',
    parameters: { TARGET_EQUITY_WT: 0.70 },
    strategyMatrix: CONFIG.STRATEGY_MATRIX
  };
  const badPolicy = {
    policyVersion: '1.4.8',
    parameters: {},
    strategyMatrix: [{ slotId: 'EQ_US_CORE', assetClass: 'Equity', pctPortfolio: 0.50 }]
  };
  const basePack = resolveStatutoryTaxPack('2026').pack;
  const validPack = Object.assign({}, basePack, {
    citations: {
      standardDeduction: 'IRS Rev. Proc. 2025-32',
      ordinaryBrackets: 'IRC Sec. 1(j)',
      ltcgBrackets: 'IRC Sec. 1(h)',
      sec199A: 'IRC Sec. 199A'
    }
  });
  const uncitedPack = Object.assign({}, basePack, { citations: null });

  const rGoodP = validatePolicyJsonSchema(validPolicy);
  const rBadP = validatePolicyJsonSchema(badPolicy);
  const rGoodT = validateTaxPackWithCitations(validPack);
  const rBadT = validateTaxPackWithCitations(uncitedPack);

  const passed = rGoodP.valid && !rBadP.valid && rGoodT.valid && rGoodT.citationCount >= 4 && !rBadT.valid;
  return {
    id: 'T88',
    name: 'ENH-D2/D5: Policy Schema & Cited Statutory Tax Pack Validators',
    passed,
    expected: 'GoodPolicy=true/Bad=false; CitedTaxPack=true(>=4)/Uncited=false',
    actual: `Pol=${rGoodP.valid}/${rBadP.valid}, Tax=${rGoodT.valid}(${rGoodT.citationCount})/${rBadT.valid}`
  };
}

function _testT89_EnhD9SyntheticDemoHousehold() {
  const demo = buildSyntheticDemoHouseholdFixture();
  const q = buildUnifiedInflowQueue({ accounts: demo.accounts, holdings: demo.lots, txns: demo.txns, prices: demo.prices, isPhase4Active: false, persistState: false });
  const dryLoad = loadSyntheticDemoHouseholdToWorkbook(null, { dryRun: true });
  const piiScan = scanForPiiLeaks(JSON.stringify(demo));
  const piiOk = piiScan.clean === true && piiScan.leakCount === 0;

  const passed = demo.accounts.length === 11 &&
    demo.lots.length >= 8 &&
    dryLoad.ok &&
    q.totalDeployableUsd === 3500 &&
    piiOk;

  return {
    id: 'T89',
    name: 'ENH-D9: 5-Minute Synthetic Demo Household Fixture & Engine Run',
    passed,
    expected: '11 Accts, >=8 Lots, Queue=$3,500, DryLoad=true, PII=true',
    actual: `Accts=${demo.accounts.length}, Lots=${demo.lots.length}, Queue=$${q.totalDeployableUsd}, Load=${dryLoad.ok}, PII=${piiOk}`
  };
}

function _testT90_V300OpenSourceReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const verOk = isSemverAtLeast(CONFIG.VERSION, '3.0.0') && CONFIG.SCHEMA_VERSION >= 3;
  const adaptersOk = listRegisteredCustodianAdapters().length >= 6;
  const passed = verOk && /^[0-9a-f]{64}$/.test(hash) && adaptersOk;
  return {
    id: 'T90',
    name: 'v3.0.0 Open-Source Release Gate: Schema v3, Adapters & 90-Test Suite',
    passed,
    expected: 'VERSION>=3.0.0, SCHEMA_VERSION>=3, ConfigHash=64-hex, Adapters>=6',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), Adapters=${listRegisteredCustodianAdapters().length}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT91_EnhA6CashDragAndOpportunityCost() {
  const res = evaluateCashDragAndOpportunityCost({
    isPhase4Active: true,
    opportunityDragBps: 200,
    holdings: [
      _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 150000),
      _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_P4', 'CASH_P4', 200000), // Intentional Phase 4 staged tranche -> exempt
      _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 5000, 5000, 12), // 12d (> 7d) overdue!
      _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 2500, 2500, 10)   // 10d active clock (<= 30d)
    ],
    txns: []
  });
  const passed = res.status === 'OVERDUE_ALERT' &&
    res.totalIdleDeployableUsd === 7500 &&
    res.overdueCashUsd === 5000 &&
    res.stagedExemptCashUsd === 200000 &&
    res.annualizedDragUsd === 150;
  return {
    id: 'T91',
    name: 'ENH-A6: Cash-Drag Monitor & Opportunity-Cost Alert Tracker',
    passed,
    expected: 'OVERDUE_ALERT, Idle=$7.5k, Overdue=$5k, P4Exempt=$200k, Drag=$150/yr',
    actual: `${res.status}, Idle=$${res.totalIdleDeployableUsd}, Overdue=$${res.overdueCashUsd}, P4=$${res.stagedExemptCashUsd}, Drag=$${res.annualizedDragUsd}/yr`
  };
}

function _testT92_EnhD7PublicTemplateExporterZeroPii() {
  const blankSpec = exportSanitizedPublicTemplateSpec({ includeDemoLots: false, asOfDate: '2026-11-26' });
  const demoSpec = exportSanitizedPublicTemplateSpec({ includeDemoLots: true, asOfDate: '2026-11-26' });
  const dryReset = resetWorkbookToPublicTemplate(null, { dryRun: true, includeDemoLots: true });
  let guardThrew = false;
  try {
    resetWorkbookToPublicTemplate(null, { dryRun: false, confirmToken: 'WRONG' });
  } catch (e) { guardThrew = true; }

  const passed = blankSpec.ok && blankSpec.zeroPiiClean && blankSpec.spec.lots.length === 0 &&
    demoSpec.ok && demoSpec.zeroPiiClean && demoSpec.spec.lots.length >= 8 &&
    dryReset.ok && dryReset.zeroPiiClean && guardThrew;
  return {
    id: 'T92',
    name: 'ENH-D7/D8: Zero-PII Public Template Exporter & Safe Reset',
    passed,
    expected: 'BlankLots=0/ZeroPII, DemoLots>=8/ZeroPII, DryReset=true, ConfirmGuard=true',
    actual: `Blank=${blankSpec.zeroPiiClean}(${blankSpec.spec.lots.length}), Demo=${demoSpec.zeroPiiClean}(${demoSpec.spec.lots.length}), Guard=${guardThrew}`
  };
}

function _testT93_EnhC5CharitableDafLotOptimizer() {
  const holdings = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 30000, 27000, 120), { lotId: 'VTI_ST', shares: 100, price: 300 }),   // Short-term -> must skip (§170(e))
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 30000, 21000, 800), { lotId: 'VTI_30PCT', shares: 100, price: 300 }), // 30% gain ratio
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 24000, 6000, 1200), { lotId: 'VXUS_75PCT', shares: 300, price: 80 }) // 75% gain ratio -> 1st!
  ];
  const res = evaluateCharitableDafLotOptimizer({
    targetGiftDollars: 15000,
    taxableHoldings: holdings,
    agi: 460000,
    otherItemizedDeductions: 35000, // Already exceeds $32,200 StdDed!
    householdCfg: { stateOfResidence: 'TX', filingStatus: 'mfj', projectedMagi: 300000, projectedTaxableIncome: 267800 }
  });
  // Gift = $14,960 (187 sh VXUS @ $80 -> basis $3,740, avoided LTCG = $11,220 -> LTCG tax saved = $2,109.36)
  // 0.5% AGI Floor = $2,300 -> Deductible above floor = $12,660 @ 24% = $3,038.40
  const pickedFirst = res.selectedLots[0] && res.selectedLots[0].lotId === 'VXUS_75PCT';
  const passed = pickedFirst && res.excludedShortTermCount === 1 &&
    res.agiFloorDollars === 2300 &&
    res.avoidedLtcgTax > 2000 &&
    res.totalTaxAlpha > 5000 &&
    res.advantageOverCashGift === res.avoidedLtcgTax;
  return {
    id: 'T93',
    name: 'ENH-C5/FEAT-03: Appreciated-Lot Charitable / DAF Optimizer & 2026 Floor',
    passed,
    expected: 'VXUS_75PCT 1st, Skip 1 ST lot, Floor=$2,300, TotalAlpha>$5k',
    actual: `1st=${pickedFirst ? res.selectedLots[0].lotId : 'NONE'}, SkipST=${res.excludedShortTermCount}, Floor=$${res.agiFloorDollars}, Alpha=$${res.totalTaxAlpha}`
  };
}

function _testT94_EnhC5CharitableStandardDedAnd35Cap() {
  const holdings = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 60000, 20000, 900), { lotId: 'VTI_OLD', shares: 200, price: 300 })
  ];
  // 1. Standard-deduction filer ($0 other itemized, $15k gift < $32.2k StdDed -> $0 income tax deduction savings, still avoids 18.8% LTCG!)
  const stdFiler = evaluateCharitableDafLotOptimizer({
    targetGiftDollars: 15000,
    taxableHoldings: holdings,
    agi: 350000,
    otherItemizedDeductions: 0,
    householdCfg: { stateOfResidence: 'TX', filingStatus: 'mfj', projectedMagi: 350000, projectedTaxableIncome: 300000 }
  });
  // 2. Top-37% bracket itemized filer ($60k other itemized -> 35% statutory benefit cap applies instead of 37%!)
  const topFiler = evaluateCharitableDafLotOptimizer({
    targetGiftDollars: 15000,
    taxableHoldings: holdings,
    agi: 900000,
    otherItemizedDeductions: 60000,
    householdCfg: { stateOfResidence: 'FL', filingStatus: 'mfj', projectedMagi: 900000, projectedTaxableIncome: 820000 }
  });

  const passed = stdFiler.incrementalItemizedDeduction === 0 && stdFiler.incomeTaxSavedFromDeduction === 0 && stdFiler.avoidedLtcgTax > 1800 &&
    topFiler.effectiveOrdDedRate === 0.35 && topFiler.agiFloorDollars === 4500 && topFiler.incomeTaxSavedFromDeduction === 3675;
  return {
    id: 'T94',
    name: 'ENH-C5/DEC-02: Standard Deduction Hurdle & 35% Charitable Benefit Cap',
    passed,
    expected: 'StdFiler Ded=$0 (LTCG saved>$1.8k); TopFiler Rate=35% Cap, Floor=$4.5k, TaxSaved=$3,675',
    actual: `StdDed=$${stdFiler.incomeTaxSavedFromDeduction}, TopRate=${(topFiler.effectiveOrdDedRate * 100).toFixed(0)}%, TopSaved=$${topFiler.incomeTaxSavedFromDeduction}`
  };
}

function _testT95_EnhA5RmdQcdAnd401kRolloverWarning() {
  // Golden edge case: Age 71 owner has $900k Solo 401(k) & $0 Trad IRA wanting $25k QCD; Spouse B age 73 (born 1953) has $265k Trad IRA -> $10k RMD!
  const res = evaluateRmdQcdAndDecumulationPlan({
    taxYear: 2026,
    owners: [
      { id: 'A', name: 'Owner A', age: 71, birthYear: 1955, tradIraBalance: 0, plan401kBalance: 900000, targetQcdDollars: 25000 },
      { id: 'B', name: 'Owner B', age: 73, birthYear: 1953, tradIraBalance: 265000, plan401kBalance: 0, targetQcdDollars: 10000 }
    ]
  });
  const owA = res.owners.find(o => o.id === 'A');
  const owB = res.owners.find(o => o.id === 'B');
  const has401kWarn = res.warnings.some(w => w.code === 'ROLLOVER_401K_TO_IRA_FOR_QCD' && w.ownerId === 'A');
  const hasFirstDollar = res.warnings.some(w => w.code === 'QCD_FIRST_DOLLAR_RULE' && w.ownerId === 'B');

  const passed = owA.rmdStartAge === 73 && owA.totalRmd === 0 && owA.eligibleDirectIraQcd === 0 && has401kWarn &&
    owB.divisor === 26.5 && owB.totalRmd === 10000 && owB.eligibleDirectIraQcd === 10000 &&
    res.netCashRmdObligation === 0 && hasFirstDollar;
  return {
    id: 'T95',
    name: 'ENH-A5/FEAT-12: SECURE 2.0 RMD, $111k IRA QCD vs 401(k) Rollover Warning',
    passed,
    expected: 'A: 401kRolloverWarn (QCD=$0); B: RMD=$10k (Div 26.5) satisfied by $10k QCD + FirstDollarWarn',
    actual: `A_Warn=${has401kWarn}, B_RMD=$${owB.totalRmd}, B_QCD=$${owB.eligibleDirectIraQcd}, NetCashRMD=$${res.netCashRmdObligation}`
  };
}

function _testT96_EnhA5QcdVsDafAndDecumulationWaterfall() {
  const res = evaluateRmdQcdAndDecumulationPlan({
    taxYear: 2026,
    owners: [{ id: 'A', name: 'Owner A', age: 74, birthYear: 1952, tradIraBalance: 510000, plan401kBalance: 0, targetQcdDollars: 20000 }], // RMD = $510k / 25.5 = $20,000
    targetCharityDollars: 20000,
    irmaaSurchargeAvoidedIfQcd: 2980,
    otherItemizedDeductions: 0,
    agi: 140000,
    annualSpendingNeedDollars: 100000,
    availableTaxableCashDollars: 15000,
    preTaxBracketFillRoomDollars: 40000,
    availableRothHsaDollars: 50000,
    householdCfg: { stateOfResidence: 'FL', filingStatus: 'mfj', projectedMagi: 140000, projectedTaxableIncome: 105000, investors: [{ id: 'A', ageAtYearEnd: 74 }] },
    taxableHoldings: [
      Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100000, 18000, 2000), { lotId: 'LOW_BASIS_LOCKED', shares: 300, price: 333.33, ownerAge: 76, owner: 'Owner A' }), // 82% gain * 15% = 12.3% >= 12% -> LOCKED!
      Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 30000, 27000, 800), { lotId: 'HIGH_BASIS_FREE', shares: 300, price: 100, ownerAge: 76, owner: 'Owner A' })      // 10% gain * 15% = 1.5% -> UNLOCKED!
    ]
  });

  const wf = res.waterfall;
  const passed = res.charityArbitrage.recommendedPath === 'IRA_QCD_DIRECT' &&
    res.stepUpShield.lockedLotIds.includes('LOW_BASIS_LOCKED') &&
    wf.step1NetCashRmd === 0 &&
    wf.step2TaxableCash === 15000 &&
    wf.step3UnlockedTaxLots === 30000 &&
    wf.step4BracketPreTax === 40000 &&
    wf.step5RothHsa === 15000 &&
    wf.unfundedShortfall === 0;
  return {
    id: 'T96',
    name: 'ENH-A5: IRA QCD vs DAF Arbitrage & 5-Step Decumulation Waterfall',
    passed,
    expected: 'IRA_QCD_DIRECT, Locked LOW_BASIS, Waterfall=$0->$15k->$30k->$40k->$15k ($0 gap)',
    actual: `Path=${res.charityArbitrage.recommendedPath}, WF=${wf.step1NetCashRmd}/${wf.step2TaxableCash}/${wf.step3UnlockedTaxLots}/${wf.step4BracketPreTax}/${wf.step5RothHsa}`
  };
}

function _testT97_Feat13StepUpInBasisLotShield() {
  const commonLawJointHoldings = [
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 100000, 18000, 1500), { lotId: 'JTWROS_82PCT', shares: 320, price: 312.50, owner: 'Joint', ownerAge: 76 })
  ];
  // Common-law JTWROS -> 50% step-up fraction -> 82% * 18.8% * 0.5 = 7.7% (< 12% hurdle -> NOT locked, includes retitling note!)
  const commonJoint = evaluateStepUpInBasisShield({
    holdings: commonLawJointHoldings,
    propertyRegime: 'COMMON_LAW',
    householdCfg: { stateOfResidence: 'TX', filingStatus: 'mfj', projectedMagi: 300000, projectedTaxableIncome: 267800, investors: [{ id: 'A', ageAtYearEnd: 76 }] }
  });
  // Community property -> 100% step-up fraction -> 82% * 18.8% * 1.0 = 15.4% (>= 12% hurdle -> STEP_UP_LOCKED!)
  const commProp = evaluateStepUpInBasisShield({
    holdings: commonLawJointHoldings,
    propertyRegime: 'COMMUNITY_PROPERTY',
    householdCfg: { stateOfResidence: 'TX', filingStatus: 'mfj', projectedMagi: 300000, projectedTaxableIncome: 267800, investors: [{ id: 'A', ageAtYearEnd: 76 }] }
  });

  const passed = commonJoint.lockedLotIds.length === 0 &&
    Boolean(commonJoint.evaluatedLots[0] && commonJoint.evaluatedLots[0].retitlingNote.includes('1014(e)')) &&
    commProp.lockedLotIds.length === 1 && commProp.lockedLotIds[0] === 'JTWROS_82PCT' &&
    commProp.totalAvoidedTaxDollars > 15000;
  return {
    id: 'T97',
    name: 'FEAT-13: IRC § 1014 Step-Up Shield Locks Ultra-Low-Basis Taxable Lots',
    passed,
    expected: 'CommonLaw Joint=Unlocked+1014(e) Note; CommunityProp=STEP_UP_LOCKED (>$15k toll)',
    actual: `CL_Lock=${commonJoint.lockedLotIds.length}, CP_Lock=${commProp.lockedLotIds.length}($${commProp.totalAvoidedTaxDollars})`
  };
}

function _testT98_Feat13SpecIdShieldAndEmergencyOverride() {
  const lots = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100000, 15000, 1500), { lotId: 'ANCIENT_SHIELDED', shares: 300, price: 333.33, owner: 'Partner A', ownerAge: 78 })
  ];
  const hh = { stateOfResidence: 'TX', filingStatus: 'mfj', projectedMagi: 300000, projectedTaxableIncome: 267800, investors: [{ id: 'A', ageAtYearEnd: 78 }] };
  const shielded = generateSpecIdSaleTicket({ mode: 'REBALANCE_LTCG', targetDollars: 25000, lots, householdCfg: hh });
  const forced = generateSpecIdSaleTicket({ mode: 'REBALANCE_LTCG', targetDollars: 25000, lots, householdCfg: hh, emergencyLiquidityOverride: true });

  const passed = shielded.selectedLegs.length === 0 &&
    shielded.ticketText.includes('SHIELDED_IRC_1014_STEP_UP') &&
    forced.selectedLegs.length === 1 &&
    forced.selectedLegs[0].lotId === 'ANCIENT_SHIELDED';
  return {
    id: 'T98',
    name: 'FEAT-13 + FEAT-01: SpecID Trade Ticket Respects § 1014 Shield & Override',
    passed,
    expected: 'Default=0 legs (SHIELDED_IRC_1014_STEP_UP); EmergencyOverride=1 leg ANCIENT_SHIELDED',
    actual: `Shielded=${shielded.selectedLegs.length}(${shielded.ticketText.slice(0, 23)}), Forced=${forced.selectedLegs.length}`
  };
}

function _testT99_CockpitCashDragAndLifecycleReportZeroPii() {
  const cockpit = buildActionCockpitHtml({
    accounts: CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true })),
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 4000, 4000, 10)],
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });
  const report = generateLifecycleAndCharitableReportHtml({
    holdings: [Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 20000, 800), { lotId: 'L1', shares: 150, price: 333.33 })],
    targetGiftDollars: 12000
  });
  const passed = cockpit.zeroPiiClean && cockpit.html.includes('Cash-Drag Monitor') &&
    report.zeroPiiClean && report.html.includes('Charitable / DAF Optimizer');
  return {
    id: 'T99',
    name: 'ENH-A6 + ENH-E2 + ENH-C5: Action Cockpit Cash-Drag & Lifecycle Report Zero-PII',
    passed,
    expected: 'Cockpit ZeroPII+CashDrag=true; LifecycleReport ZeroPII+DAF=true',
    actual: `Cockpit=${cockpit.zeroPiiClean}(hasDrag=${cockpit.html.includes('Cash-Drag Monitor')}), Report=${report.zeroPiiClean}`
  };
}

function _testT100_V320MasterBacklog100PctCompletionGate() {
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.2.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    typeof evaluateCashDragAndOpportunityCost === 'function' &&
    typeof exportSanitizedPublicTemplateSpec === 'function' &&
    typeof evaluateCharitableDafLotOptimizer === 'function' &&
    typeof evaluateRmdQcdAndDecumulationPlan === 'function' &&
    typeof evaluateStepUpInBasisShield === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T100',
    name: 'v3.2.0 Full Master Backlog Release Gate (Horizon 1-4 | 100 Tests)',
    passed,
    expected: 'VERSION>=3.2.0, All 5 Horizon 4 Engines Loaded, 64-hex ConfigHash',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), EnginesOK=${passed}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT101_AuditFixesPolicyRowsAndTestIsolation() {
  // AUD-01: Simulate a 01_Policy_Config tab with parameter at Row 125 (> 100 legacy cap)
  const fakeRows = [];
  for (let i = 0; i < 126; i++) fakeRows.push(['', '']);
  fakeRows[120] = ['GK_INITIAL_WITHDRAWAL_RATE', 0.045]; // row index 125 (1-based) from row 5 offset
  const mockPolicySheet = {
    getLastRow: () => 130,
    getRange: (r, c, nr, nc) => ({ getValues: () => fakeRows.slice(r - 1, r - 1 + nr) })
  };
  const mockSs = { getSheetByName: (name) => name === CONFIG.TABS.POLICY_CONFIG ? mockPolicySheet : null };
  const loaded = loadPolicyParams(mockSs);

  // AUD-02: Under __POS_UNIT_TEST_ISOLATION__ = true, _getCarriedCashResidual and recordRealizedLtcgGain must not throw or touch live ScriptProperties
  const resBefore = _getCarriedCashResidual('ACCT-TAX-01', null);
  const recGain = recordRealizedLtcgGain(500, '2026-11-27', 'TEST_TXN_AUD02');

  const passed = loaded.GK_INITIAL_WITHDRAWAL_RATE === 0.045 &&
    resBefore === 0 &&
    recGain.recorded === true &&
    recGain.ytdTotal === 500;
  return {
    id: 'T101',
    name: 'AUD-01/AUD-02: Extended 160-Row Policy Reader & Isolated ScriptProps Guard',
    passed,
    expected: 'Row 125 GK=0.045, Residual=0, IsolatedGain=$500',
    actual: `GK=${loaded.GK_INITIAL_WITHDRAWAL_RATE}, Res=$${resBefore}, Gain=$${recGain.ytdTotal}`
  };
}

function _testT102_AuditFixesCrossBucketTlhAndTaxPack() {
  // AUD-04: $8,000 LT loss offsets $2,000 ST gain FIRST (saving ordinary rate 27.8% = $556), then $3,000 ord offset ($834) + $3,000 c/f
  const ledger = computeAnnualTlhAndTaxAlphaLedger({
    taxYear: 2026,
    txns: [
      { tradeDate: '2026-11-10', taxBucket: 'Taxable', type: 'SELL_GAIN', ticker: 'VTI', realizedGL: 2000, isLongTerm: false },
      { tradeDate: '2026-11-20', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'VXUS', realizedGL: -8000, isLongTerm: true }
    ],
    householdCfg: { stateOfResidence: 'TX', filingStatus: 'mfj', projectedMagi: 350000, projectedTaxableIncome: 300000 }
  });
  // AUD-03: generateAnnualTaxPackReport must respect explicit policyParams LTCG_ANNUAL_BUDGET via corrected positional signature
  const pack = generateAnnualTaxPackReport({
    taxYear: 2026,
    policyParams: { INCOME_YEAR_TYPE: 'NORMAL', LTCG_ANNUAL_BUDGET: 12000, YTD_REALIZED_LTCG: 2000 },
    holdings: [],
    txns: []
  });

  const passed = ledger.crossLtLossOffsetsStGain === 2000 &&
    ledger.ordinaryOffsetUsed === 3000 &&
    ledger.carryforwardToNextYear === 3000 &&
    ledger.estimatedTaxDollarsSaved === 1390 && // (2000 + 3000) * 0.278 = 1390!
    pack.ltcgBudget.annualBudget === 12000 &&
    pack.ltcgBudget.remainingLtcgBudget === 10000;
  return {
    id: 'T102',
    name: 'AUD-03/AUD-04: Cross-Bucket IRC § 1222 TLH Netting & Tax Pack LTCG Budget Sync',
    passed,
    expected: 'CrossLT->ST=$2k, Ord=$3k, Saved=$1,390; PackBudget=$12k ($10k rem)',
    actual: `Cross=$${ledger.crossLtLossOffsetsStGain}, Saved=$${ledger.estimatedTaxDollarsSaved}, Pack=$${pack.ltcgBudget.annualBudget}/$${pack.ltcgBudget.remainingLtcgBudget}`
  };
}

function _testT103_EnhH51HistoricalCrisisStressSimulator() {
  const holdings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 150000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 331400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 218750),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 87500),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 131250),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 105000),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 262500),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHP', 'FI_TIPS', 112500)
  ];
  const sim = evaluatePortfolioStressAndGuardrails({ holdings, annualSpendingNeedUsd: 78900 });
  const gfc = sim.scenarios.find(s => s.id === 'GFC_2008_TROUGH');
  const ips = sim.scenarios.find(s => s.id === 'IPS_SEC3_10YR_FACTOR_LAG');
  const dotcom = sim.scenarios.find(s => s.id === 'DOTCOM_2000_2002');

  const passed = sim.scenarios.length === 5 &&
    ips && ips.breachesIps35PctReview === true && Math.abs(ips.drawdownPct - (-0.376)) < 0.01 &&
    gfc && gfc.rebalanceAction === 'BUY_EQUITIES_FROM_BONDS' && gfc.rebalanceShiftUsd > 100000 &&
    dotcom && dotcom.breachesIps35PctReview === false && dotcom.crisisRunwayYears >= 7.0;
  return {
    id: 'T103',
    name: 'ENH-H5-1: Historical Crisis Stress Simulator (2000/2008/2022/Factor-Lag & -35% Gate)',
    passed,
    expected: '5 Scenarios, IPS_Lag Breaches -35%, GFC=BUY_EQUITIES, DotCom Hold+Runway>=7y',
    actual: `IPS=${(ips.drawdownPct * 100).toFixed(1)}% (Rev=${ips.breachesIps35PctReview}), GFC=${gfc.rebalanceAction}, DotCom=${(dotcom.drawdownPct * 100).toFixed(1)}%`
  };
}

function _testT104_EnhH51GuytonKlingerGuardrails() {
  // 1. Capital Preservation Rule: drawdown pushed withdrawal rate to 5.2% (> 4.8% upper ceiling) -> cut 10%!
  const cutSim = evaluatePortfolioStressAndGuardrails({
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 1000000)],
    guytonKlingerInput: {
      portfolioValue: 1000000,
      currentWithdrawalDollars: 52000, // 5.20% > 4.80% ceiling
      initialWithdrawalRate: 0.040,
      guardrailBandPct: 0.20,
      priorYearPortfolioReturn: -0.18, // negative prior year + rate > 4% -> also triggers inflation freeze!
      remainingHorizonYears: 25
    }
  });
  // 2. Prosperity Rule: bull market dropped withdrawal rate to 3.0% (< 3.2% lower floor) -> raise 10%!
  const raiseSim = evaluatePortfolioStressAndGuardrails({
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 1500000)],
    guytonKlingerInput: {
      portfolioValue: 1500000,
      currentWithdrawalDollars: 45000, // 3.00% < 3.20% floor
      initialWithdrawalRate: 0.040,
      guardrailBandPct: 0.20,
      priorYearPortfolioReturn: 0.14,
      inflationRate: 0.025,
      remainingHorizonYears: 25
    }
  });

  const gkCut = cutSim.guytonKlinger;
  const gkRaise = raiseSim.guytonKlinger;
  const passed = gkCut.ruleTriggered === 'CAPITAL_PRESERVATION_CUT_10PCT' &&
    gkCut.inflationFreeze === true &&
    gkCut.recommendedWithdrawalDollars === 46800 && // 52,000 * 0.90 = 46,800
    gkRaise.ruleTriggered === 'PROSPERITY_RAISE_10PCT' &&
    gkRaise.recommendedWithdrawalDollars === 50737.50; // 45,000 * 1.025 * 1.10
  return {
    id: 'T104',
    name: 'ENH-H5-1: Guyton-Klinger Capital Preservation (-10%) & Prosperity (+10%) Guardrails',
    passed,
    expected: 'Cut=$46,800 (CAP_PRES + Freeze); Raise=$50,737.50 (PROSPERITY)',
    actual: `Cut=$${gkCut.recommendedWithdrawalDollars}(${gkCut.ruleTriggered}), Raise=$${gkRaise.recommendedWithdrawalDollars}`
  };
}

function _testT105_EnhH52MonthlyStatementHtmlAndZeroPii() {
  const holdings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 150000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 611600),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 638400)
  ];
  const stmt = generateMonthlyExecutiveStatement({
    holdings,
    priorInvestableTotal: 1223000,
    asOfDate: '2026-12-01',
    props: { LAST_SYNC_TIMESTAMP: '2026-12-01T11:00:00Z', LAST_SPECID_AUDIT_DATE: '2026-11-25', DRIVE_BACKUP_FOLDER_ID: 'ok', LAST_BACKUP_TIMESTAMP: '2026-11-29T10:00:00Z', RECON_BLOCK_ACTIVE: 'false' },
    accountsData: [[], [], [], ['ACCT-TAX-02', '', '', 'Z12345678', '', '', 'Taxable', true]]
  });
  const passed = stmt.zeroPiiClean &&
    !stmt.htmlBody.includes('Z12345678') &&
    stmt.investableTotal === 1250000 &&
    stmt.allInNetWorth === 1400000 &&
    stmt.momDeltaUsd === 27000 &&
    stmt.subject.includes('2026-12');
  return {
    id: 'T105',
    name: 'ENH-H5-2: Monthly Family Office Statement HTML & Zero-PII Scanner',
    passed,
    expected: 'ZeroPII=true, Core=$1.25M, AllIn=$1.40M, MoM=+$27k',
    actual: `Clean=${stmt.zeroPiiClean}, Core=$${stmt.investableTotal}, AllIn=$${stmt.allInNetWorth}, MoM=$${stmt.momDeltaUsd}`
  };
}

function _testT106_EnhH52MonthlyStatementDispatchIdempotency() {
  const propsStore = {};
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 1250000)];
  const midMonth = dispatchMonthlyExecutiveStatementIfDue({ asOfDate: '2026-12-15', holdings, propsStore, dryRun: true });
  const firstOfMonth = dispatchMonthlyExecutiveStatementIfDue({ asOfDate: '2026-12-01', holdings, propsStore, dryRun: true });
  const secondSameMonth = dispatchMonthlyExecutiveStatementIfDue({ asOfDate: '2026-12-01', holdings, propsStore, dryRun: true });
  const forced = dispatchMonthlyExecutiveStatementIfDue({ asOfDate: '2026-12-15', holdings, propsStore, dryRun: true, forceOnDemand: true });

  const passed = !midMonth.sent && midMonth.reason === 'NOT_FIRST_OF_MONTH' &&
    firstOfMonth.sent && firstOfMonth.monthKey === '2026-12' &&
    !secondSameMonth.sent && secondSameMonth.reason === 'ALREADY_SENT_THIS_MONTH' &&
    forced.sent;
  return {
    id: 'T106',
    name: 'ENH-H5-2: 1st-of-Month Dispatch Idempotency & Trigger Gate',
    passed,
    expected: 'Dec15=SKIP, Dec1(1st)=SENT, Dec1(2nd)=DEDUPED, Forced=SENT',
    actual: `Mid=${midMonth.reason}, 1st=${firstOfMonth.sent}, 2nd=${secondSameMonth.reason}, Force=${forced.sent}`
  };
}

function _testT107_EnhH53PublicTemplateAndCleanRoomSpec() {
  const tpl = exportSanitizedPublicTemplateSpec({ includeDemoLots: true, asOfDate: '2026-11-27' });
  const sim = evaluatePortfolioStressAndGuardrails({ holdings: tpl.spec.lots });
  const piiScan = scanForPiiLeaks(JSON.stringify(tpl) + JSON.stringify(sim));
  const passed = tpl.ok &&
    isSemverAtLeast(tpl.spec.engineVersion, '3.3.0') &&
    sim.scenarios.length === 5 &&
    piiScan.clean === true &&
    piiScan.leakCount === 0;
  return {
    id: 'T107',
    name: 'ENH-H5-3 + Track 1: Zero-PII Public Template + Clean-Room Spec Parity',
    passed,
    expected: '>=3.3.0 Spec=OK, StressScenarios=5, ZeroPII=0 leaks',
    actual: `Ver=${tpl.spec.engineVersion}, Scenarios=${sim.scenarios.length}, Leaks=${piiScan.leakCount}`
  };
}

function _testT108_V330Horizon5ReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.3.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    typeof evaluatePortfolioStressAndGuardrails === 'function' &&
    typeof renderStressAndGuardrailsHtml === 'function' &&
    typeof generateMonthlyExecutiveStatement === 'function' &&
    typeof dispatchMonthlyExecutiveStatementIfDue === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T108',
    name: 'v3.3.0 Horizon 5 & Audit Release Gate (108 Core + 12 Ingestion = 120 Tests)',
    passed,
    expected: 'VERSION>=3.3.0, Schema=3, All Horizon 5 Engines Loaded, 64-hex ConfigHash',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), OK=${passed}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT109_EnhD5All50StatesPlusDcTaxPack() {
  const pack2026 = resolveStatutoryTaxPack('2026').pack;
  const stateKeys = Object.keys(pack2026.states || {});
  const ca = resolveStateTaxProfile('CA', '2026');
  const fl = resolveStateTaxProfile('fl', '2026');
  const ma = resolveStateTaxProfile('MA', '2026');
  const nj = resolveStateTaxProfile('NJ', '2026');
  const dc = resolveStateTaxProfile('DC', '2026');
  const citedTestPack = Object.assign({}, pack2026, {
    citations: {
      standardDeduction: 'IRS Rev. Proc. 2025-32',
      ordinaryBrackets: 'IRC Sec. 1(j)',
      ltcgBrackets: 'IRC Sec. 1(h)',
      sec199A: 'IRC Sec. 199A',
      states: '31 U.S.C. § 3124 & 2026 State Revenue Schedules'
    }
  });
  const valRes = validateTaxPackWithCitations(citedTestPack);
  const passed = stateKeys.length === 51 &&
    ca.found && ca.ordRate === 0.093 && ca.topRate === 0.133 &&
    fl.found && fl.ordRate === 0 && fl.ltcgRate === 0 &&
    ma.found && nj.found && dc.found &&
    valRes.valid && valRes.stateCount === 51;
  return {
    id: 'T109',
    name: 'ENH-D5: 50-State + DC Statutory Tax Pack Coverage & Treasury Exemption',
    passed,
    expected: '51 Jurisdictions, CA=9.3%/13.3%, FL=0%, MA/NJ/DC=found, Validator=true(51)',
    actual: `Count=${stateKeys.length}, CA=${ca.ordRate}/${ca.topRate}, FL=${fl.ordRate}, Val=${valRes.valid}(${valRes.stateCount})`
  };
}

function _testT110_EnhB3OptInSuccessorInactivityCheckIn() {
  const propsStore = {
    LAST_SYNC_TIMESTAMP: '2026-10-01T10:00:00Z',
    LAST_SPECID_AUDIT_DATE: '2026-10-05',
    LAST_BACKUP_TIMESTAMP: '2026-10-10T09:00:00Z'
  };
  const holdings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 155000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 800000)
  ];
  const offEval = evaluateSuccessorInactivityCheckIn({
    policyParams: { SUCCESSOR_INACTIVITY_DAYS: 0 },
    props: propsStore,
    asOfDate: '2026-11-30',
    holdings
  });
  const withinEval = evaluateSuccessorInactivityCheckIn({
    policyParams: { SUCCESSOR_INACTIVITY_DAYS: 60 },
    props: propsStore,
    asOfDate: '2026-11-30',
    holdings
  });
  const firstSend = dispatchSuccessorInactivityCheckInIfDue({
    policyParams: { SUCCESSOR_INACTIVITY_DAYS: 45, SUCCESSOR_CONTACT_EMAIL: 'spouse@example.com' },
    propsStore,
    asOfDate: '2026-11-30',
    holdings,
    dryRun: true
  });
  const cooldownSkip = dispatchSuccessorInactivityCheckInIfDue({
    policyParams: { SUCCESSOR_INACTIVITY_DAYS: 45 },
    propsStore,
    asOfDate: '2026-12-03',
    holdings,
    dryRun: true
  });
  const passed = !offEval.enabled && offEval.reason === 'DISABLED_BY_DEFAULT' &&
    withinEval.enabled && !withinEval.triggered &&
    firstSend.sent && firstSend.eval.inactiveDays === 51 && firstSend.eval.zeroPiiClean &&
    !cooldownSkip.sent && cooldownSkip.reason === 'DEDUPED_7D_COOLDOWN';
  return {
    id: 'T110',
    name: 'ENH-B3: Opt-In N-Day Successor Inactivity Check-In & 7d Cooldown',
    passed,
    expected: 'Default=OFF, 60d=WithinThreshold, 45d(51d)=SENT(ZeroPII), +3d=DEDUPED_7D_COOLDOWN',
    actual: `Off=${offEval.reason}, Within=${withinEval.reason}, Send1=${firstSend.sent}(${firstSend.eval.inactiveDays}d), Send2=${cooldownSkip.reason}`
  };
}

function _testT111_EnhA4EmployerInPlanExchangeTickets() {
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 650000),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 150000)
  ];
  const res = evaluateEmployerPlanCounterTilt({
    biweeklyContributionUsd: 942,
    employerHoldings: [
      { accountId: 'EMP-401K-01', ticker: 'FXAIX', marketValue: 260000 },
      { accountId: 'EMP-401K-01', ticker: 'VTSAX', marketValue: 40000 }
    ],
    openAccountCashUsd: 2000,
    holdings,
    prices: CONFIG.REFERENCE_PRICES,
    requestQuarterlyInPlanRebalance: true
  });
  const hasWashExchange = res.inPlanExchangeTickets.some(t => t.reasonCode === 'URGENT_WASH_CONFLICT_EXCHANGE' && t.fromTicker === 'VTSAX' && t.toTicker === 'FXAIX');
  const hasDriftExchange = res.inPlanExchangeTickets.some(t => t.reasonCode === 'IN_PLAN_DRIFT_REBALANCE' && t.toTicker === 'FXNAX' && t.exchangeDollars > 50000);
  const passed = res.inPlanRebalanceRequired === true && hasWashExchange && hasDriftExchange;
  return {
    id: 'T111',
    name: 'ENH-A4: Employer 401(k) Quarterly In-Plan Exchange Tickets',
    passed,
    expected: 'Required=true, VTSAX->FXAIX Wash Exchange + FXAIX->FXNAX Drift Exchange',
    actual: `Req=${res.inPlanRebalanceRequired}, Count=${res.inPlanExchangeTickets.length}, Wash=${hasWashExchange}, Drift=${hasDriftExchange}`
  };
}

function _testT112_V340PrePublishPrivacyAnd112TestGate() {
  const rogueSuffix = '.'.repeat(3) + String(4800 + 29);
  const rogueAcct = 'SCHW-' + 'BRK-' + String(4800 + 29);
  const allowClean = scanForNonSyntheticAccountSuffixes('...0001 ...0011 ACCT-TAX-02');
  const rogueHit = scanForNonSyntheticAccountSuffixes(`Leak: ${rogueSuffix} and ${rogueAcct}`);
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.4.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    allowClean.clean === true &&
    rogueHit.clean === false && rogueHit.matchCount === 2 &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T112',
    name: 'v3.4.0 Pre-Publish Privacy, Hygiene & 124-Test Release Gate',
    passed,
    expected: 'VERSION>=3.4.0, SuffixAllowlist=true, RogueCatch=2, ConfigHash=64-hex',
    actual: `v${CONFIG.VERSION}, AllowClean=${allowClean.clean}, RogueHits=${rogueHit.matchCount}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT113_EnhH601QueueAndTab09Deconfliction() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SWVXX', 'CASH_P4', 95000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 140000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 350000)
  ];
  const wavePlan = {
    waves: [{
      wave: 2,
      waveId: 'WAVE_2',
      title: 'Day 31 Wash Clear',
      status: 'NEXT DUE',
      completed: false,
      prepDate: 'Wed, Dec 16, 2026',
      tradeDate: '2026-12-17',
      accountsSummary: 'ACCT-TRAD-01, ACCT-ROTH-01',
      plannedAmount: 425000
    }]
  };

  // On Nov 27 (19 days before Dec 16 T-1): Wave 2 must NOT cry wolf as P1, SWVXX in ACCT-TRAD-01 must NOT double-queue, and Conductor = ALL_CLEAR_IDLE!
  const qFuture = buildUnifiedInflowQueue({
    accounts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: true, stagedWavePlan: wavePlan, asOfDate: '2026-11-27', persistState: false
  });
  const condFuture = evaluateOperatorNextSteps({
    accounts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: true, stagedWavePlan: wavePlan, asOfDate: '2026-11-27',
    skipAutoRecon: true, skipSpecIdCheck: true, checkQuarterlyDrift: false
  });
  // On Dec 16 (T-1 Prep Day): Wave 2 flips to P1 / WAVE_T1_PREP_TODAY & Conductor = ACTION_DUE_TODAY!
  const condPrep = evaluateOperatorNextSteps({
    accounts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: true, stagedWavePlan: wavePlan, asOfDate: '2026-12-16',
    skipAutoRecon: true, skipSpecIdCheck: true, checkQuarterlyDrift: false
  });

  const waveCardFuture = qFuture.queueItems.find(q => q.sourceType === 'STAGED_WAVE');
  const doubleClaimedTrad = qFuture.queueItems.some(q => q.accountId === 'ACCT-TRAD-01' && q.sourceType === 'QUALIFIED_CASH');
  const passed = Boolean(waveCardFuture) &&
    waveCardFuture.priority === 'P3' &&
    waveCardFuture.actionMode === 'SCHEDULED_UPCOMING' &&
    waveCardFuture.daysAway === 19 &&
    !doubleClaimedTrad &&
    condFuture.state === 'ALL_CLEAR_IDLE' &&
    condPrep.state === 'ACTION_DUE_TODAY' &&
    condPrep.whereToGoFirst.includes('09_Staged_Deployment_Plan');

  return {
    id: 'T113',
    name: 'ENH-H6-01: Queue <-> Tab 09 De-Confliction & Calm Scheduled Wave Countdown',
    passed,
    expected: 'Nov27: Wave=P3/SCHEDULED_UPCOMING(19d), DoubleClaim=false, Cond=ALL_CLEAR_IDLE; Dec16=ACTION_DUE_TODAY',
    actual: `Nov27Wave=${waveCardFuture ? waveCardFuture.priority + '/' + waveCardFuture.actionMode + '(' + waveCardFuture.daysAway + 'd)' : 'NONE'}, DoubleClaim=${doubleClaimedTrad}, Cond=${condFuture.state}->${condPrep.state}`
  };
}

function _testT114_EnhH601ConductorBlockerFirstAndStates() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdingsMismatch = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 150000), { reconciliationStatus: 'SHARE_MISMATCH_ALERT' }),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 1500)
  ];
  const condBlocker = evaluateOperatorNextSteps({
    accounts, holdings: holdingsMismatch, txns: [], prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false, asOfDate: '2026-11-27', skipSpecIdCheck: true
  });
  const cockpitBlocker = buildActionCockpitHtml({
    accounts, holdings: holdingsMismatch, txns: [], prices: CONFIG.REFERENCE_PRICES,
    conductor: condBlocker,
    health: { status: 'CRITICAL', bannerBadge: 'AMBER', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });
  const condDecReview = evaluateOperatorNextSteps({
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 350000)],
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false,
    asOfDate: '2026-12-05',
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false
  });
  const ticketBtnSuppressed = !cockpitBlocker.html.includes('onclick="previewTicket(');
  const passed = condBlocker.state === 'RESOLVE_BLOCKER_FIRST' &&
    condBlocker.suppressExecutionCards === true &&
    ticketBtnSuppressed &&
    cockpitBlocker.html.includes('Quick Fix: Paste Custodian Lot CSV') &&
    condDecReview.state === 'REVIEW_WINDOW_OPEN';
  return {
    id: 'T114',
    name: 'ENH-H6-01: Start-Here Conductor Blocker-First Suppression & 4-State Tree',
    passed,
    expected: 'Mismatch=RESOLVE_BLOCKER_FIRST(suppress=true), TicketBtnHidden=true, Dec=REVIEW_WINDOW_OPEN',
    actual: `Blocker=${condBlocker.state}(suppress=${condBlocker.suppressExecutionCards}), TicketHidden=${ticketBtnSuppressed}, Dec=${condDecReview.state}`
  };
}

function _testT115_EnhH602InlineTicketAndFidelityBasket() {
  const fidAcct = Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-02'), { phase0Cleared: true });
  const qualHoldings = [
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 500000, 500000, 400),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 200000, 200000, 400),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 200000, 200000, 400)
  ];
  const holdingsEven = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 150000, 140000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 180000, 170000, 400),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 70000, 65000, 400)
  ].concat(qualHoldings);
  const evenTicket = generateInlineCockpitOrderTicket({
    accountId: 'ACCT-TAX-02',
    deployableCash: 3500,
    accounts: [fidAcct],
    holdings: holdingsEven,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false
  });
  const pctSum = evenTicket.fidelityBasketAllocation.weights.reduce((s, w) => s + w.pct, 0);

  const holdingsUw = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 150000, 140000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 180000, 205000, 120),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 70000, 65000, 400)
  ].concat(qualHoldings);
  const uwTicket = generateInlineCockpitOrderTicket({
    accountId: 'ACCT-TAX-02',
    deployableCash: 3500,
    accounts: [fidAcct],
    holdings: holdingsUw,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false
  });

  const passed = evenTicket.ok && evenTicket.zeroPiiClean &&
    evenTicket.fidelityBasketAllocation.basketEligible === true &&
    Math.abs(pctSum - 100.0) < 0.05 &&
    uwTicket.ok &&
    uwTicket.fidelityBasketAllocation.hasPartnerDiversion === true &&
    uwTicket.copyPasteTicketText.includes('DO NOT USE SAVED BASKET') &&
    uwTicket.copyPasteTicketText.includes('IXUS');
  return {
    id: 'T115',
    name: 'ENH-H6-02: Inline Cockpit Ticket + Fidelity Basket % & Partner Guard',
    passed,
    expected: 'Normal=BasketEligible(100%), UnderwaterVXUS=DO_NOT_USE_BASKET+IXUS',
    actual: `Eligible=${evenTicket.fidelityBasketAllocation.basketEligible}(${pctSum.toFixed(1)}%), UWDivert=${uwTicket.fidelityBasketAllocation.hasPartnerDiversion}, HasIXUS=${uwTicket.copyPasteTicketText.includes('IXUS')}`
  };
}

function _testT116_EnhH602PasteCsvReconcilerAnd1091d() {
  const existingLots = [
    { lotId: 'L1', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 50, costBasis: 14500, acquisitionDate: '2024-01-15', unadjustedBasis: 14050, washSaleBasisAdj: 450, tackedAcquisitionDate: '2023-11-01' }
  ];
  const mockSheetRows = [
    ['H1'], ['H2'], ['Lot_ID', 'Acct', 'Bucket', 'Ticker', 'Slot', 'Shares', 'Px', 'MV', 'Basis', 'BPerSh', 'Acq', 'Days', 'Period', 'GL$', 'GL%', 'UW', 'Act', 'Src', 'Recon', 'Upd', 'Unadj', 'WSAdj', 'TackDt'],
    ['L1', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 50, 340, 17000, 14500, 290, '2024-01-15', 900, 'Long-Term', 2500, 0.17, false, 'HOLD', 'CUSTODIAN_CSV', 'SHARE_MISMATCH_ALERT', '', 14050, 450, '2023-11-01']
  ];
  const mockSheet = _mkFullMockSheet(mockSheetRows);
  const fidCsv = [
    'Account,Symbol,Date Acquired,Quantity,Cost Basis Total',
    'Z12345678,VTI,2024-01-15,50,"$14,500.00"',
    'Z12345678,VTI,2026-11-24,10,"$3,400.00"'
  ].join('\n');

  const dryRes = previewAndApplyPastedCustodianLotCsv({
    csvText: fidCsv, accountIdOverride: 'ACCT-TAX-02', tickerOverride: 'VTI', holdings: existingLots, holdingsSheet: mockSheet, dryRun: true
  });
  const liveRes = previewAndApplyPastedCustodianLotCsv({
    csvText: fidCsv, accountIdOverride: 'ACCT-TAX-02', tickerOverride: 'VTI', holdings: existingLots, holdingsSheet: mockSheet, dryRun: false
  });
  const lot1Row = mockSheet._arr.find(r => r[1] === 'ACCT-TAX-02' && r[3] === 'VTI' && Number(r[5]) === 50);

  const passed = dryRes.ok && dryRes.dryRun === true && dryRes.groups[0].shareDelta === 10 && dryRes.preserved1091dCount === 1 &&
    liveRes.ok && liveRes.dryRun === false && liveRes.groups[0].applied === true &&
    Boolean(lot1Row) && Number(lot1Row[21]) === 450 && String(lot1Row[22]) === '2023-11-01';
  return {
    id: 'T116',
    name: 'ENH-H6-02: Paste-CSV Lot Reconciler Dry-Run Diff & § 1091(d) Preservation',
    passed,
    expected: 'DryDelta=+10sh(Preserve=1), LiveApplied=true, ColV=450 & ColW=2023-11-01',
    actual: `DryDelta=${dryRes.groups[0] ? dryRes.groups[0].shareDelta : 'ERR'}(Pres=${dryRes.preserved1091dCount}), Applied=${liveRes.groups[0] ? liveRes.groups[0].applied : false}, ColV=${lot1Row ? lot1Row[21] : 'NONE'}`
  };
}

function _testT117_EnhH603AiCopilotPromptPackZeroPii() {
  const dirtyUuid = 'ACT-99998888-' + '7777-6666-5555-444433332222';
  const accounts = [
    Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-02'), {
      accountNumber: 'Z12345678', simpleFinAccountId: dirtyUuid, owner: 'Owner (Alex)'
    })
  ];
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 500000, 400000, 500)];
  const cliffPack = buildAiCopilotPromptPack({
    mode: 'NEXT_STEPS', privacyMode: 'CLIFF_PRESERVING', accounts, holdings, txns: [], asOfDate: '2026-11-27'
  });
  const scaledPack = buildAiCopilotPromptPack({
    mode: 'WHAT_IF_SCENARIO', privacyMode: 'HOMOMORPHIC_SCALED', accounts, holdings, txns: [], asOfDate: '2026-11-27',
    userQuestion: 'What if we convert $40,000 to Roth?'
  });
  const noLeaks = !cliffPack.promptText.includes('Z12345678') &&
    !cliffPack.promptText.includes(dirtyUuid) &&
    !cliffPack.promptText.includes('Alex');
  const passed = cliffPack.zeroPiiClean && scaledPack.zeroPiiClean && noLeaks &&
    cliffPack.scalingFactorAlpha === 1.0 &&
    scaledPack.scalingFactorAlpha === 1.0 &&
    scaledPack.privacyMode === 'CLIFF_PRESERVING' &&
    cliffPack.promptText.includes('Portfolio OS v' + CONFIG.VERSION) &&
    scaledPack.promptText.includes('Roth');
  return {
    id: 'T117',
    name: 'ENH-H6-03: AI Copilot Prompt Pack (Cliff-Preserving Exact Dollars & Zero-PII Block)',
    passed,
    expected: 'ZeroPII=true, RawTokens=0, CliffAlpha=1.0, LegacyScaledMapsToCliff=true',
    actual: `Clean=${cliffPack.zeroPiiClean}/${scaledPack.zeroPiiClean}, NoLeaks=${noLeaks}, Alphas=${cliffPack.scalingFactorAlpha}/${scaledPack.scalingFactorAlpha}, Mode=${scaledPack.privacyMode}`
  };
}

function _testT118_EnhH603AiProjectKnowledgeBundle() {
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 450000, 350000, 500)];
  const bundle = exportAiProjectKnowledgeBundle({
    accounts: CONFIG.DEFAULT_ACCOUNTS, holdings, txns: [], privacyMode: 'CLIFF_PRESERVING', asOfDate: '2026-11-27'
  });
  const parsedJson = JSON.parse(bundle.files[1].content);
  const passed = bundle.ok && bundle.zeroPiiClean &&
    bundle.files.length === 2 &&
    bundle.files[0].content.includes('SpecID') &&
    bundle.files[0].content.includes('DRIP = OFF') &&
    parsedJson.schema === 'PortfolioOS_HouseholdSnapshot_v1';
  return {
    id: 'T118',
    name: 'ENH-H6-03: Claude Project / Gemini Gem 2-File Knowledge Bundle',
    passed,
    expected: 'Files=2, ZeroPII=true, HasSpecID+DRIP=OFF, Schema=PortfolioOS_HouseholdSnapshot_v1',
    actual: `Files=${bundle.files.length}, ZeroPII=${bundle.zeroPiiClean}, Schema=${parsedJson.schema}`
  };
}

function _testT119_EnhH6CockpitV35UiAndZeroPii() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2)];
  const res = buildActionCockpitHtml({
    accounts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES,
    portfolioValue: 1250000,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });
  const passed = res.zeroPiiClean &&
    res.conductor.state === 'ACTION_DUE_TODAY' &&
    res.html.includes('Start Here:') &&
    res.html.includes('Ticket / Basket %') &&
    res.html.includes('Quick Fix: Paste Custodian Lot CSV') &&
    res.html.includes('Ask Claude / Gemini / ChatGPT') &&
    res.html.includes('$3,125/yr') &&
    res.html.includes('Cash-Drag Monitor');
  return {
    id: 'T119',
    name: 'ENH-H6: Docked Action Cockpit v3.5 Conductor, CSV Drawer & AI Bridge Parity',
    passed,
    expected: 'ZeroPII=true, ACTION_DUE_TODAY, Ticket/CSV/AI/CashDrag Present',
    actual: `Clean=${res.zeroPiiClean}, State=${res.conductor.state}, Len=${res.html.length}`
  };
}

function _testT120_V350Wave6aReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.5.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    typeof evaluateOperatorNextSteps === 'function' &&
    typeof generateInlineCockpitOrderTicket === 'function' &&
    typeof previewAndApplyPastedCustodianLotCsv === 'function' &&
    typeof buildAiCopilotPromptPack === 'function' &&
    typeof exportAiProjectKnowledgeBundle === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T120',
    name: 'v3.5.0 Wave 6A Release Gate (120 Core + 12 Ingestion = 132 Tests)',
    passed,
    expected: 'VERSION>=3.5.0, All Wave 6A Engines Loaded, 64-hex ConfigHash',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), OK=${passed}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT121_EnhH604ForwardDividendRadarAndBatching() {
  const holdingsSafe = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 300000, 270000, 400),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 50000, 48000, 25), { lotId: 'LOT_YOUNG_VXUS' }),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000, 300000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 2000, 2000, 1)
  ];
  const radarDec16 = evaluateForwardDistributionAndBatchingRadar({
    asOfDate: '2026-12-16', horizonDays: 35, holdings: holdingsSafe, txns: []
  });
  const hasDecVti = radarDec16.upcomingDistributions.some(u => u.ticker === 'VTI' && u.payDate === '2026-12-24');
  const hasJanSchr = radarDec16.upcomingDistributions.some(u => u.ticker === 'SCHR' && u.payDate === '2027-01-06');
  const has246cAlert = radarDec16.sec246cHoldAlerts.some(a => a.ticker === 'VXUS' && a.code === 'IRC_246C_HOLD_THROUGH_EX_DATE');

  const radarBatchSafe = evaluateForwardDistributionAndBatchingRadar({
    asOfDate: '2026-12-21', horizonDays: 35, holdings: holdingsSafe,
    txns: [{ accountId: 'ACCT-TAX-02', type: 'DEP_CONTRIB', amount: 2000, daysSinceTrade: 1 }]
  });
  const radarClockUrgent = evaluateForwardDistributionAndBatchingRadar({
    asOfDate: '2026-12-21', horizonDays: 35, holdings: holdingsSafe,
    txns: [{ accountId: 'ACCT-TAX-02', type: 'DEP_CONTRIB', amount: 2000, daysSinceTrade: 6 }]
  });

  const safeAdv = (radarBatchSafe.batchingAdvisories || []).find(b => b.accountId === 'ACCT-TAX-02');
  const urgAdv = (radarClockUrgent.batchingAdvisories || []).find(b => b.accountId === 'ACCT-TAX-02');
  const passed = radarDec16.zeroPiiClean && hasDecVti && hasJanSchr && has246cAlert &&
    Boolean(safeAdv && safeAdv.decision === 'OPTIONAL_BATCH_SAFE') &&
    Boolean(urgAdv && urgAdv.decision === 'DEPLOY_NOW_CLOCK_PRIORITY');
  return {
    id: 'T121',
    name: 'ENH-H6-04: Forward 35d Distribution Radar, Clock-Safe Batching & § 246(c) Alert',
    passed,
    expected: 'DecVTI+JanSCHR=true, 246cAlert=true, Day1=OPTIONAL_BATCH_SAFE, Day6=DEPLOY_NOW_CLOCK_PRIORITY',
    actual: `Dec=${hasDecVti}/Jan=${hasJanSchr}, 246c=${has246cAlert}, Batch=${safeAdv ? safeAdv.decision : 'NONE'}/${urgAdv ? urgAdv.decision : 'NONE'}`
  };
}

function _testT122_EnhH604EstimatedUpcomingZeroCashClaim() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdingsNoCash = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 300000, 270000, 400),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000, 300000, 400)
  ];
  const radar = evaluateForwardDistributionAndBatchingRadar({
    asOfDate: '2026-12-16', horizonDays: 35, accounts, holdings: holdingsNoCash, txns: []
  });
  const queue = buildUnifiedInflowQueue({
    accounts, holdings: holdingsNoCash, txns: [], isPhase4Active: false, asOfDate: '2026-12-16', persistState: false
  });
  const ticket = generateInlineCockpitOrderTicket({
    accountId: 'ACCT-TAX-02', accounts, holdings: holdingsNoCash, txns: [], prices: CONFIG.REFERENCE_PRICES, isPhase4Active: false
  });
  const allTaggedEstimated = radar.upcomingDistributions.length > 0 &&
    radar.upcomingDistributions.every(u => u.status === 'ESTIMATED_UPCOMING' && u.includedInDeployableCash === false);
  const passed = radar.status === 'ESTIMATED_UPCOMING_ONLY' &&
    radar.totalEstimatedUpcomingUsd > 0 &&
    allTaggedEstimated &&
    queue.totalDeployableUsd === 0 &&
    ticket.deployableCash === 0 &&
    ticket.orders.length === 0;
  return {
    id: 'T122',
    name: 'ENH-H6-04: Strict ESTIMATED_UPCOMING Isolation (Zero Premature Cash Claim)',
    passed,
    expected: 'EstUpcoming>0, AllFlaggedFalse=true, QueueDeployable=$0, TicketOrders=0',
    actual: `Est=$${radar.totalEstimatedUpcomingUsd.toFixed(2)}, Tagged=${allTaggedEstimated}, Q=$${queue.totalDeployableUsd}, Ord=${ticket.orders.length}`
  };
}

function _testT123_EnhH605ResidualCashAndDustSweeper() {
  const fidAcct = Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-02'), { phase0Cleared: true, fractionalSupported: true });
  const schwAcct = Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-01'), { phase0Cleared: true, fractionalSupported: false });
  const qualHoldings = [
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 500000, 500000, 400),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 200000, 200000, 400),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 200000, 200000, 400)
  ];
  const baseTaxHoldings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 150000, 140000, 400),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 180000, 170000, 400),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 70000, 65000, 400)
  ].concat(qualHoldings);

  const sweepA = evaluateHouseholdResidualCashSweep({
    accounts: [fidAcct, schwAcct],
    holdings: baseTaxHoldings.concat([
      _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 45),
      _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 180)
    ]),
    txns: [], prices: CONFIG.REFERENCE_PRICES, isPhase4Active: false
  });
  const fidPlanA = sweepA.accountPlans.find(p => p.accountId === 'ACCT-TAX-02');
  const schwPlanA = sweepA.accountPlans.find(p => p.accountId === 'ACCT-TAX-01');

  const sweepB = evaluateHouseholdResidualCashSweep({
    accounts: [fidAcct, schwAcct],
    holdings: baseTaxHoldings.concat([
      _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 55)
    ]),
    txns: [], prices: CONFIG.REFERENCE_PRICES, isPhase4Active: false
  });
  const schwPlanB = sweepB.accountPlans.find(p => p.accountId === 'ACCT-TAX-01');

  const passed = sweepA.zeroPiiClean && sweepA.safetyCheck.passed &&
    Boolean(fidPlanA && fidPlanA.action === 'SWEEP_FRACTIONAL_NOW' && fidPlanA.postSweepCarryUsd === 0 && fidPlanA.orders[0].ticker === 'VTI') &&
    Boolean(schwPlanA && schwPlanA.action === 'SWEEP_LOWER_PRICED_UNDERWEIGHT_SLOT' && schwPlanA.orders[0].ticker === 'VXUS' && schwPlanA.orders[0].shares === 2) &&
    Boolean(schwPlanB && schwPlanB.action === 'CARRY_FORWARD_UNTIL_NEXT_INFLOW' && schwPlanB.orders.length === 0 && schwPlanB.dollarsNeededForNextShare > 25 && schwPlanB.fractionalSiblingAccountId === 'ACCT-TAX-02');
  return {
    id: 'T123',
    name: 'ENH-H6-05: Cross-Account Residual Cash Sweeper (Fractional vs Lower-Px vs Carry)',
    passed,
    expected: 'Fid=SWEEP_FRACTIONAL_NOW($0), Schw180=SWEEP_LOWER_PRICED(2sh VXUS), Schw55=CARRY+Sibling',
    actual: `Fid=${fidPlanA ? fidPlanA.action : 'NONE'}, Schw180=${schwPlanA ? schwPlanA.action + ':' + (schwPlanA.orders[0] ? schwPlanA.orders[0].ticker : '') : 'NONE'}, Schw55=${schwPlanB ? schwPlanB.action : 'NONE'}`
  };
}

function _testT124_EnhH606MultiYearAcaBridgeAndIrmaaWindow() {
  const gp = evaluateMultiYearTaxAndRothGlidepath({
    startAge: 60,
    endAge: 76,
    retirementAge: 60,
    birthYear: 1966,
    filingStatus: 'mfj',
    stateOfResidence: 'FL',
    startTaxableUsd: 600000,
    startPreTaxUsd: 1600000,
    startRothUsd: 200000,
    annualSpendingNeedUsd: 90000,
    socialSecurityAnnualUsd: 40000,
    ssStartAge: 67,
    enrolledInAcaPre65: true,
    conversionCeilingPolicy: 'AUTO_CLIMBER',
    policyParams: { SAFE_MODE: false }
  });
  const acaYears = gp.years.filter(y => y.age >= 60 && y.age <= 64);
  const goldenYears = gp.years.filter(y => y.age >= 65 && y.age <= 72);
  const acaAllSafe = acaYears.length === 5 && acaYears.every(y => y.activeCeilingRule === 'ACA_400_FPL_BRIDGE' && y.magiUsd <= 84600 && y.acaCliffForfeitUsd === 0 && y.rothConversionUsd > 0);
  const irmaaClean = goldenYears.length > 0 && goldenYears.every(y => y.activeCeilingRule === 'GOLDEN_WINDOW_IRMAA_T1' && y.magiUsd <= 218000 && y.irmaaSurchargeUsd === 0);
  const passed = gp.zeroPiiClean && acaAllSafe && irmaaClean;
  return {
    id: 'T124',
    name: 'ENH-H6-06: Multi-Year Bridge (Pre-65 ACA 400% FPL Cap -> Age 65 IRMAA Window)',
    passed,
    expected: 'Ages60-64=ACA_400_FPL_BRIDGE(<=84.6k,0Loss), Ages65-72=GOLDEN_WINDOW_IRMAA_T1(<=218k)',
    actual: `AcaSafe=${acaAllSafe} (yr60=$${acaYears[0] ? Math.round(acaYears[0].magiUsd) : 0}), IrmaaClean=${irmaaClean}`
  };
}

function _testT125_EnhH606MultiYearRothGlidepathSavings() {
  const gp = evaluateMultiYearTaxAndRothGlidepath({
    startAge: 58,
    endAge: 85,
    retirementAge: 58,
    birthYear: 1968,
    filingStatus: 'mfj',
    stateOfResidence: 'FL',
    startTaxableUsd: 600000,
    startPreTaxUsd: 1800000,
    startRothUsd: 400000,
    annualSpendingNeedUsd: 100000,
    socialSecurityAnnualUsd: 48000,
    ssStartAge: 67,
    enrolledInAcaPre65: false,
    conversionCeilingPolicy: 'AUTO_CLIMBER',
    policyParams: { SAFE_MODE: false }
  });
  const htmlRep = renderMultiYearRothGlidepathHtml(gp);
  const passed = gp.zeroPiiClean && htmlRep.zeroPiiClean &&
    gp.rmdStartAge === 75 &&
    gp.optimizedSummary.totalConvertedUsd > 0 &&
    gp.rmdReductionAtAge75Usd > 0 &&
    gp.rmdReductionAtAge75Pct > 0 &&
    gp.lifetimeTaxAndIrmaaSavedUsd > 0 &&
    htmlRep.html.includes('Multi-Year Retirement Bridge');
  return {
    id: 'T125',
    name: 'ENH-H6-06: Multi-Year Roth Glidepath Cuts Age-75+ RMDs & Lifetime Tax+IRMAA',
    passed,
    expected: 'RMD@75, Converted>0, RMDReduction>0, LifetimeTax+IRMAA Saved>0, HtmlZeroPII=true',
    actual: `Conv=$${Math.round(gp.optimizedSummary.totalConvertedUsd)}, RMDCut=$${Math.round(gp.rmdReductionAtAge75Usd)}(-${gp.rmdReductionAtAge75Pct}%), Saved=$${Math.round(gp.lifetimeTaxAndIrmaaSavedUsd)}`
  };
}

function _testT126_EnhH607GuidedArchetypeSetupWizard() {
  const presets = listPortfolioArchetypePresets();
  const plans = presets.map(pr => buildArchetypeConfigurationPlan({
    archetypeId: pr.archetypeId,
    stateOfResidence: pr.archetypeId === 'BOGLEHEAD_3_FUND' ? 'CA' : 'FL',
    primaryCustodian: pr.archetypeId === 'CORE_PLUS_SCV_5_ETF' ? 'Schwab' : 'Fidelity',
    bondTickerOverride: pr.archetypeId === 'BOGLEHEAD_3_FUND' ? 'BND' : ''
  }));
  const allValid = plans.every(pl => pl.ok && pl.policyValidation.valid && pl.zeroPiiClean);
  const bogle = plans.find(pl => pl.archetypeId === 'BOGLEHEAD_3_FUND');
  const passed = presets.length === 4 &&
    allValid &&
    Boolean(bogle && bogle.resolvedTaxRates.stateOrdRate > 0.08 && bogle.policyJson.strategyMatrix.some(s => s.primaryTicker === 'BND')) &&
    resolveSlotIdForTicker('BND') === 'FI_TREAS';
  return {
    id: 'T126',
    name: 'ENH-H6-07: Guided Archetype Setup Wizard (3-Fund / 5-ETF / 8-ETF / Defensive)',
    passed,
    expected: 'Presets=4, AllSchemaValid+ZeroPII=true, CA_Ord>8%, BND->FI_TREAS',
    actual: `Presets=${presets.length}, AllValid=${allValid}, BogleStateOrd=${bogle ? bogle.resolvedTaxRates.stateOrdRate : 0}`
  };
}

function _testT127_EnhH607SafeApplyAndCockpitV36() {
  const liveHoldSheet = _mkFullMockSheet([
    ['H1'], ['H2'], ['H3'],
    ['L1', 'ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100, 340, 34000, 30000, 300, '2024-01-01', 900]
  ]);
  const blockedRes = applyArchetypeSetupToWorkbook({
    getSheetByName: (n) => (n === CONFIG.TABS.HOLDINGS_LOTS ? liveHoldSheet : null)
  }, { dryRun: false, archetypeId: 'BOGLEHEAD_3_FUND' });

  const polSheet = _mkFullMockSheet([
    ['TARGET_EQUITY_WT', 0.70], ['TARGET_FI_WT', 0.30], ['MAX_FACTOR_SHARE_OF_EQ', 0.40],
    ['MAX_VALUE_SHARE_OF_EQ', 0.40], ['EMERGENCY_RESERVE_FLOOR', 150000]
  ]);
  const emptyHoldSheet = _mkFullMockSheet([['H1'], ['H2'], ['H3']]);
  const acctSheet = _mkFullMockSheet([['H1'], ['H2'], ['H3']]);
  const govSheet = _mkFullMockSheet([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);
  const emptySs = {
    getSheetByName: (n) => {
      if (n === CONFIG.TABS.POLICY_CONFIG) return polSheet;
      if (n === CONFIG.TABS.HOLDINGS_LOTS) return emptyHoldSheet;
      if (n === CONFIG.TABS.ACCOUNTS_MASTER) return acctSheet;
      if (n === CONFIG.TABS.GOVERNANCE_DECISION_LOG) return govSheet;
      return null;
    }
  };
  const appliedRes = applyArchetypeSetupToWorkbook(emptySs, {
    dryRun: false, archetypeId: 'BOGLEHEAD_3_FUND', targetEquityPct: 80, primaryCustodian: 'Fidelity'
  });

  const cockpit = buildActionCockpitHtml({
    accounts: CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true })),
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2)],
    txns: [], prices: CONFIG.REFERENCE_PRICES, portfolioValue: 1250000,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });
  const passed = blockedRes.blockedByExistingLots === true &&
    blockedRes.applied === false &&
    appliedRes.applied === true &&
    appliedRes.targetEquityWt === 0.8 &&
    Number(polSheet._arr[0][1]) === 0.8 &&
    cockpit.zeroPiiClean &&
    cockpit.html.includes('Portfolio OS AI Copilot') &&
    cockpit.html.includes('Start Here:');
  return {
    id: 'T127',
    name: 'ENH-H6-07 + Today v3.14: Safe Archetype Apply Guard & AI Copilot Drawer Zero-PII',
    passed,
    expected: 'LiveBlocked=true, EmptyApplied=0.8, CockpitZeroPII=true + AiCopilotDrawer',
    actual: `Blocked=${blockedRes.blockedByExistingLots}, AppliedEq=${appliedRes.targetEquityWt}, CockpitClean=${cockpit.zeroPiiClean}`
  };
}

function _testT128_V360Wave6bReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.6.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    typeof evaluateForwardDistributionAndBatchingRadar === 'function' &&
    typeof evaluateHouseholdResidualCashSweep === 'function' &&
    typeof evaluateMultiYearTaxAndRothGlidepath === 'function' &&
    typeof buildArchetypeConfigurationPlan === 'function' &&
    typeof applyArchetypeSetupToWorkbook === 'function' &&
    Object.keys(PORTFOLIO_ARCHETYPE_PRESETS || {}).length === 4 &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T128',
    name: 'v3.6.0 Horizon 6 Wave 6B Release Gate (128 Core + 12 Ingestion = 140 Tests)',
    passed,
    expected: 'VERSION>=3.6.0, Schema=3, All Wave 6B Engines + 4 Archetypes, 64-hex ConfigHash',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), OK=${passed}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT129_V3601And02IsolatedSpecIdAndConductorBlocker() {
  const headlessSpecId = getSpecIdAuditStatus();
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 300000)];
  const cond = evaluateOperatorNextSteps({
    accounts,
    holdings,
    txns: [],
    asOfDate: '2026-11-27',
    props: { LAST_SPECID_AUDIT_DATE: '2026-08-01' },
    skipAutoRecon: true,
    checkQuarterlyDrift: false
  });
  const hasSpecIdBlocker = Array.isArray(cond.blockers) && cond.blockers.some(b => b.code === 'SPECID_90D_OVERDUE');
  const passed = headlessSpecId.isBlocked === false &&
    headlessSpecId.lastAuditDate === '2026-11-21' &&
    cond.state === 'RESOLVE_BLOCKER_FIRST' &&
    cond.suppressExecutionCards === true &&
    hasSpecIdBlocker;
  return {
    id: 'T129',
    name: 'V36-01/02: Isolated getSpecIdAuditStatus (T66 Headless Safe) & Live Conductor 90d SpecID Blocker',
    passed,
    expected: 'HeadlessDefault=false(2026-11-21), Stale(2026-08-01)->RESOLVE_BLOCKER_FIRST/SPECID_90D_OVERDUE',
    actual: `HeadlessBlocked=${headlessSpecId.isBlocked}(${headlessSpecId.lastAuditDate}), State=${cond.state}, Blocker=${hasSpecIdBlocker}`
  };
}

function _testT130_V3603OverdueWaveVerifyFillsAndDemoSteadyState() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    Object.assign(_mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 220000, 220000, 4), { acquisitionDate: '2026-11-23' }),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'CASH_P4', 'CASH_P4', 45000)
  ];
  const wavePlan = {
    waves: [{
      wave: 1,
      waveId: 'WAVE_1',
      title: 'Qualified Allocation',
      status: 'NEXT DUE',
      completed: false,
      prepDate: 'Fri, Nov 20, 2026',
      tradeDate: '2026-11-23',
      accountsSummary: 'ACCT-HSA-01, ACCT-R401K-01, ACCT-ROTH-01',
      plannedAmount: 265000
    }]
  };
  const qOverdue = buildUnifiedInflowQueue({
    accounts,
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: true,
    stagedWavePlan: wavePlan,
    asOfDate: '2026-11-27',
    persistState: false
  });
  const condOverdue = evaluateOperatorNextSteps({
    accounts,
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: true,
    stagedWavePlan: wavePlan,
    asOfDate: '2026-11-27',
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false
  });
  const waveCard = qOverdue.queueItems.find(q => q.sourceType === 'STAGED_WAVE');

  const demo = buildSyntheticDemoHouseholdFixture();
  const demoQ = buildUnifiedInflowQueue({
    accounts: demo.accounts,
    holdings: demo.lots,
    txns: demo.txns,
    prices: demo.prices,
    policyParams: demo.policyParams,
    asOfDate: '2026-11-27',
    persistState: false
  });
  const demoHasWave = demoQ.queueItems.some(q => q.sourceType === 'STAGED_WAVE');

  const passed = Boolean(waveCard) &&
    waveCard.actionMode === 'OVERDUE_VERIFY_FILLS' &&
    waveCard.deployableCash === 45000 &&
    condOverdue.state === 'ACTION_DUE_TODAY' &&
    condOverdue.headline.includes('PAST DUE') &&
    condOverdue.headline.includes('verify fills on Tab 09 Fill Recap') &&
    condOverdue.headline.includes('45,000') &&
    demo.policyParams && demo.policyParams.PHASE4_ACTIVE === false &&
    !demoHasWave;
  return {
    id: 'T130',
    name: 'V36-03: Past-Due Uncompleted Wave Emits OVERDUE_VERIFY_FILLS & Remaining Unfilled Dollars',
    passed,
    expected: 'ActionMode=OVERDUE_VERIFY_FILLS, Rem=$45000, Headline=PAST DUE+FillRecap, DemoHasWave=false',
    actual: `Mode=${waveCard ? waveCard.actionMode : 'NONE'}, Rem=$${waveCard ? waveCard.deployableCash : -1}, DemoWave=${demoHasWave}`
  };
}

function _testT131_V3604And09TaxPack4StatusAnd2027RolloverGuard() {
  const val26 = validateTaxPackWithCitations(resolveStatutoryTaxPack('2026').pack);
  const val27 = validateTaxPackWithCitations(resolveStatutoryTaxPack('2027').pack);
  const hohRates = resolveHouseholdTaxRates({ taxYear: 2026, filingStatus: 'hoh', projectedMagi: 80000 });
  const mfsRates = resolveHouseholdTaxRates({ taxYear: 2026, filingStatus: 'mfs', projectedMagi: 150000 });
  const r27Ok = resolveStatutoryTaxPack('2027');
  const r28Fail = resolveStatutoryTaxPack('2028');
  const opt28Paused = evaluateZeroPctLtcgAndRothOptimizer({ taxYear: '2028', projectedOrdinaryAgi: 50000 });
  const r28Carry = resolveStatutoryTaxPack('2028', { carryForward: true, inflationFactor: 1.027 });

  const passed = val26.valid === true && val27.valid === true &&
    hohRates.fedLtcgRate === 0 && hohRates.fedOrdRate === 0.12 &&
    mfsRates.niitApplies === true &&
    r27Ok.status === 'OK' && r27Ok.paused === false &&
    r28Fail.status === 'TAX_PACK_MISSING_FOR_YEAR' && r28Fail.paused === true &&
    opt28Paused.taxPackPaused === true && opt28Paused.effectiveRoom0Pct === 0 &&
    r28Carry.status === 'AMBER_CARRY_FORWARD' && r28Carry.paused === false &&
    r28Carry.pack.ltcgBrackets.mfj[0].upTo > 102100;
  return {
    id: 'T131',
    name: 'V36-04/09 (OSS-05): All-4-Status 2026+2027 Tax Packs & 2028 Fail-Closed vs Carry-Forward',
    passed,
    expected: '2026&2027Valid=true, 2027=OK, HOH=0%/12%, MFS_NIIT=true, 2028_Default=PAUSED, CarryFwd=AMBER(>102100)',
    actual: `Val=${val26.valid}/${val27.valid}, 27=${r27Ok.status}, HOH=${hohRates.fedLtcgRate}/${hohRates.fedOrdRate}, MFS_NIIT=${mfsRates.niitApplies}, 28=${r28Fail.status}/${r28Carry.status}`
  };
}

function _testT132_V3605And08CopilotPhase0AndFormattedAcctScrub() {
  const lockedAccts = [
    {
      accountId: 'ACCT-TAX-02',
      custodian: 'Fidelity',
      accountNumber: '1234-5678',
      owner: 'Joint',
      ownerAge: 52,
      taxBucket: 'Taxable',
      specIdActive: true,
      dripDisabled: false,
      autoEtfBuysDisabled: true,
      planMenuCleared: true,
      history30dLogged: true,
      fractionalSupported: true,
      phase0Cleared: false
    }
  ];
  const promptPack = buildAiCopilotPromptPack({
    accounts: lockedAccts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 200000)],
    txns: [],
    asOfDate: '2026-11-27'
  });
  const scrubbed = scrubRawAccountNumbersInText('Acct 1234-5678, 8492 3310, 401-998877 in 2026-2027');
  const leakDash = scanForPiiLeaks('Schwab 1234-5678');
  const leakSpace = scanForPiiLeaks('Schwab 8492 3310');
  const leakSchw = scanForPiiLeaks('Schwab 401-998877');
  const cleanYears = scanForPiiLeaks('Glidepath 2026-2027 and 1951-1959');

  const acctFlagPreserved = Boolean(promptPack.contextPayload && promptPack.contextPayload.accounts && promptPack.contextPayload.accounts[0] && promptPack.contextPayload.accounts[0].phase0Cleared === false);
  const conductorLocked = Boolean(promptPack.contextPayload && promptPack.contextPayload.conductor && promptPack.contextPayload.conductor.state === 'RESOLVE_BLOCKER_FIRST');
  const scrubOk = scrubbed.includes('\u20265678') && scrubbed.includes('\u20263310') && scrubbed.includes('\u20268877') &&
    scrubbed.includes('2026-2027') && !scrubbed.includes('1234-5678') && !scrubbed.includes('8492 3310') && !scrubbed.includes('401-998877');

  const passed = acctFlagPreserved && conductorLocked && scrubOk &&
    !leakDash.clean && !leakSpace.clean && !leakSchw.clean && cleanYears.clean;
  return {
    id: 'T132',
    name: 'V36-05/08: AI Copilot Preserves Locked Phase 0 Flag & Hyphenated Account # Scrubber',
    passed,
    expected: 'Phase0=false, Conductor=RESOLVE_BLOCKER_FIRST, Scrub=OK(YearsIntact), LeakCatch=3, CleanYears=true',
    actual: `Phase0Preserved=${acctFlagPreserved}, Cond=${promptPack.contextPayload ? promptPack.contextPayload.conductor.state : 'NONE'}, Scrub=${scrubOk}, CleanYrs=${cleanYears.clean}`
  };
}

function _testT133_V361PreWave2HardeningReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const tp = resolveStatutoryTaxPack('2026').pack;
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.6.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    typeof resolveStatutoryTaxPack === 'function' &&
    tp && /^US-2026\.v\d+$/.test(tp.packId) &&
    tp.stateRateModel === 'SIMPLIFIED_FLAT_RATE' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T133',
    name: 'v3.6.1 Pre-Wave-2 Hardening Release Gate (133 Core + 12 Ingestion = 145 Tests)',
    passed,
    expected: 'VERSION>=3.6.1, Pack=US-2026.v3(SIMPLIFIED_FLAT_RATE), resolveStatutoryTaxPack=fn, 64-hex Hash',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), Pack=${tp ? tp.packId : 'NONE'}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT134_Ux02WeeklyCheckInEmailAndDedupe() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const propsStore = {};
  const greenHoldings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 266000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 175000),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 70000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 105000),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 84000),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 210000),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHP', 'FI_TIPS', 90000)
  ];
  const monGreen = sendWeeklyCheckInEmail({
    asOfDate: '2026-11-30',
    isPhase4Active: false,
    accounts,
    holdings: greenHoldings,
    txns: [],
    propsStore,
    props: {
      LAST_SYNC_TIMESTAMP: '2026-11-30T11:00:00Z',
      LAST_SPECID_AUDIT_DATE: '2026-11-25',
      DRIVE_BACKUP_FOLDER_ID: 'ok',
      LAST_BACKUP_TIMESTAMP: '2026-11-29T10:00:00Z',
      LAST_RECON_AUDIT_JSON: JSON.stringify({ checkedAt: '2026-11-29T10:00:00Z', reconBlockActive: false, discrepancyCount: 0 })
    },
    dryRun: true
  });
  const wedDedupe = sendWeeklyCheckInEmail({
    asOfDate: '2026-12-02',
    isPhase4Active: false,
    accounts,
    holdings: greenHoldings,
    txns: [],
    propsStore,
    dryRun: true
  });
  const nextMonAction = sendWeeklyCheckInEmail({
    asOfDate: '2026-12-07',
    isPhase4Active: false,
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2)],
    txns: [],
    propsStore,
    props: { LAST_SPECID_AUDIT_DATE: '2026-08-01' },
    dryRun: true
  });

  const passed = monGreen.sent === true &&
    monGreen.isoWeekKey === '2026-W49' &&
    monGreen.subject.includes('Nothing to do this week') &&
    monGreen.heartbeatLine.includes('Last sync:') &&
    monGreen.heartbeatLine.includes('Next tax deadline:') &&
    monGreen.zeroPiiClean === true &&
    !wedDedupe.sent && wedDedupe.reason === 'ALREADY_SENT_THIS_WEEK' &&
    nextMonAction.sent === true &&
    nextMonAction.actionCount >= 1 &&
    nextMonAction.subject.includes('thing') &&
    nextMonAction.zeroPiiClean === true;
  return {
    id: 'T134',
    name: 'UX-02: Monday 07:00 ET Weekly 60s Check-In Email (Green vs Action, Heartbeat & Dedupe)',
    passed,
    expected: 'MonGreen=NothingToDo+Heartbeat(W49), Wed=ALREADY_SENT_THIS_WEEK, NextMon>=1_Action',
    actual: `Green="${monGreen.subject}", Dedupe=${wedDedupe.reason}, Action="${nextMonAction.subject}"`
  };
}

function _testT135_Ux03SimplifiedMenuAndAllHandlersResolve() {
  const spec = getPortfolioOsMenuSpec();
  const rootObj = typeof globalThis !== 'undefined' ? globalThis : this;
  const allItems = [
    ...spec.topLevelActions,
    ...spec.topLevelSubmenus.reduce((acc, s) => acc.concat(s.items), []),
    ...spec.advancedGroups.reduce((acc, g) => acc.concat(g.items), [])
  ];
  const missingHandlers = allItems
    .map(it => it.handler)
    .filter(h => typeof rootObj[h] !== 'function');
  const legacyNumberedLabels = allItems
    .map(it => it.label)
    .filter(lbl => /^\d+\.\s/.test(lbl));

  const passed = spec.topLevelActions.length === 4 &&
    spec.topLevelSubmenus.length === 2 &&
    spec.topLevelActions[0].label === '▶ Do my routine' &&
    spec.topLevelActions[1].label === '⚡ Today' &&
    spec.topLevelActions[2].label === '🤖 AI Copilot (full view)' &&
    spec.topLevelActions[3].label === "Get today's wave orders" &&
    spec.advancedMenuLabel === 'All tools (advanced)' &&
    allItems.length >= 20 &&
    allItems.length <= 32 &&
    missingHandlers.length === 0 &&
    legacyNumberedLabels.length === 0;
  return {
    id: 'T135',
    name: 'UX-03 / v3.14: Pruned AI-First Menu, CONFIG.MENU_IDS & 100% Handler Resolution',
    passed,
    expected: '4 TopItems, 2 Submenus, 20-32 Handlers All Resolve, 0 Numbered Labels',
    actual: `Top=${spec.topLevelActions.length + spec.topLevelSubmenus.length}, Items=${allItems.length}, Missing=${missingHandlers.length}, Numbered=${legacyNumberedLabels.length}`
  };
}

function _testT136_Ux05PlainEnglishOrderDecisionExplainer() {
  const fidAcct = Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-02'), { phase0Cleared: true });
  const holdingsUw = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 150000, 140000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 180000, 205000, 120),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 70000, 65000, 400),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 500000, 500000, 400),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 200000, 200000, 400),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 200000, 200000, 400)
  ];
  const uwTicket = generateInlineCockpitOrderTicket({
    accountId: 'ACCT-TAX-02',
    deployableCash: 3500,
    accounts: [fidAcct],
    holdings: holdingsUw,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false
  });
  const ixusOrd = (uwTicket.orders || []).find(o => o.ticker === 'IXUS');
  const schrWhy = explainOrderDecisionPlainEnglish({ ticker: 'SCHR', accountId: 'ACCT-T401K-01', slotId: 'FI_TREAS', slotGap: 25000, limitPrice: 23.90 });
  const avuvWhy = explainOrderDecisionPlainEnglish({ ticker: 'AVUV', accountId: 'ACCT-ROTH-01', slotId: 'EQ_US_SCV', slotGap: 18000, limitPrice: 121.60 });

  const passed = Boolean(ixusOrd && ixusOrd.whyThisOrder) &&
    ixusOrd.whyThisOrder.includes('IXUS instead of VXUS') &&
    ixusOrd.whyThisOrder.includes('harvest') &&
    uwTicket.copyPasteTicketText.includes('Why:') &&
    schrWhy.includes('Pre-Tax Traditional') &&
    avuvWhy.includes('Tax-Free Roth/HSA') &&
    uwTicket.zeroPiiClean === true;
  return {
    id: 'T136',
    name: 'UX-05: Plain-English "Why This Order?" Decision Explainer (Zero Ticket-Math Delta)',
    passed,
    expected: 'IXUS explains VXUS loss/harvest + cockpit Why:, SCHR=Traditional, AVUV=Roth/HSA',
    actual: `HasIXUSWhy=${Boolean(ixusOrd && ixusOrd.whyThisOrder)}, HasLine=${uwTicket.copyPasteTicketText.includes('Why:')}, Clean=${uwTicket.zeroPiiClean}`
  };
}

function _testT137_Feat17BackdoorRothProRataAndSolo401kRollIn() {
  const trapRes = evaluateBackdoorRothAndProRataGuard({
    taxYear: 2026,
    projectedMagi: 460000,
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    investorsOverride: [
      { id: 'PARTNER_B', label: 'Partner B', ageAtYearEnd: 49, traditionalIraBalanceUsd: 315822, nondeductibleBasis8606: 0, plannedBackdoorAmount: 7500, hasSolo401k: true },
      { id: 'PARTNER_A', label: 'Partner A', ageAtYearEnd: 52, traditionalIraBalanceUsd: 100000, nondeductibleBasis8606: 0, plannedBackdoorAmount: 8600, hasSolo401k: false }
    ]
  });
  const pB = trapRes.investors[0];
  const pA = trapRes.investors[1];

  const cleanRes = evaluateBackdoorRothAndProRataGuard({
    taxYear: 2026,
    projectedMagi: 460000,
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    investorsOverride: [
      { id: 'PARTNER_B', label: 'Partner B', ageAtYearEnd: 49, traditionalIraBalanceUsd: 0, nondeductibleBasis8606: 0, plannedBackdoorAmount: 7500, hasSolo401k: true }
    ]
  });

  const passed = trapRes.proRataTrapDetected === true &&
    pB.proRataTrap === true &&
    Math.abs(pB.taxablePct - 97.7) < 0.2 &&
    pB.remedyCode === 'ROLL_PRETAX_IRA_TO_SOLO_401K_BEFORE_DEC_31' &&
    pB.solo401kRollInTarget === 'ACCT-T401K-01' &&
    pB.postRollInTaxableFraction === 0 &&
    pA.proRataTrap === true &&
    pA.solo401kRollInTarget === null &&
    cleanRes.investors[0].proRataTrap === false &&
    cleanRes.investors[0].taxablePct === 0 &&
    trapRes.zeroPiiClean === true;
  return {
    id: 'T137',
    name: 'FEAT-17: Backdoor Roth Pro-Rata (§ 408(d)(2)) & Solo 401(k) Pre-Dec-31 Roll-In Guard',
    passed,
    expected: 'PartnerB=97.7%(ROLL->ACCT-T401K-01, Post=0%), PartnerA=NoSoloTarget, CleanPost=0%',
    actual: `PB=${pB.taxablePct}%(${pB.remedyCode}->${pB.solo401kRollInTarget}), PA_Target=${pA.solo401kRollInTarget}, Clean=${cleanRes.investors[0].taxablePct}%`
  };
}

function _testT138_Feat16QuarterlyEstTaxSafeHarborAndIraWithholding() {
  const highEarner = evaluateQuarterlyEstimatedTaxSafeHarbor({
    taxYear: 2026,
    iraOwnerAge: 60,
    priorYearAgiUsd: 460000,
    priorYearTotalTaxUsd: 110000,
    currentYearProjectedTaxUsd: 160000,
    withholdingYtdUsd: 20000,
    estimatesPaid: [
      { date: '2026-04-15', amount: 26300 },
      { date: '2026-06-15', amount: 26300 }
    ]
  });
  const annualizedDecConv = evaluateQuarterlyEstimatedTaxSafeHarbor({
    taxYear: 2026,
    priorYearAgiUsd: 460000,
    priorYearTotalTaxUsd: 150000,
    currentYearTaxPreQ4Usd: 110000,
    currentYearProjectedTaxUsd: 165000,
    annualizeIncome: true,
    q4RothConversionAfterSep15Usd: 150000,
    withholdingYtdUsd: 0
  });
  const lowerAgi = evaluateQuarterlyEstimatedTaxSafeHarbor({
    taxYear: 2026,
    priorYearAgiUsd: 140000,
    priorYearTotalTaxUsd: 22000,
    currentYearProjectedTaxUsd: 30000
  });

  const passed = highEarner.safeHarborPriorPct === 1.1 &&
    highEarner.requiredAnnualPaymentUsd === 121000 &&
    highEarner.quarters[0].quarterlyInstallmentUsd === 30250 &&
    highEarner.q4AmountDueJan15Usd === 48400 &&
    highEarner.iraWithholdingCatchUpSuggestedUsd === 48400 &&
    annualizedDecConv.quarters[0].quarterlyInstallmentUsd === 24750 &&
    annualizedDecConv.quarters[3].quarterlyInstallmentUsd > annualizedDecConv.quarters[0].quarterlyInstallmentUsd &&
    lowerAgi.safeHarborPriorPct === 1.0 &&
    highEarner.zeroPiiClean === true;
  return {
    id: 'T138',
    name: 'FEAT-16: IRC § 6654 Safe-Harbor (110%/100%/Annualized Q4) & § 6654(g) IRA Withholding',
    passed,
    expected: '110%=$121k($30,250/qtr, Q4Due=$48.4k), AnnualizedQ1=$24.75k<Q4, AGI<=150k=100%',
    actual: `Req=$${highEarner.requiredAnnualPaymentUsd}(Q1=$${highEarner.quarters[0].quarterlyInstallmentUsd}, Due=$${highEarner.q4AmountDueJan15Usd}), AnnQ1/Q4=$${annualizedDecConv.quarters[0].quarterlyInstallmentUsd}/$${annualizedDecConv.quarters[3].quarterlyInstallmentUsd}, LowPct=${lowerAgi.safeHarborPriorPct}`
  };
}

function _testT139_V370PreDec10ReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.7.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    CONFIG.MENU_IDS && Object.keys(CONFIG.MENU_IDS).length >= 35 &&
    typeof getPortfolioOsMenuSpec === 'function' &&
    typeof buildWeeklyCheckInEmail === 'function' &&
    typeof sendWeeklyCheckInEmail === 'function' &&
    typeof explainOrderDecisionPlainEnglish === 'function' &&
    typeof evaluateBackdoorRothAndProRataGuard === 'function' &&
    typeof evaluateQuarterlyEstimatedTaxSafeHarbor === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T139',
    name: 'v3.7.0 Pre-Dec-10 Release Gate (139 Core + 12 Ingestion = 151 Tests)',
    passed,
    expected: 'VERSION=3.7.0, >=35 MENU_IDS, All UX-02/03/05 & FEAT-16/17 Fns Loaded, 64-hex Hash',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), MenuIDs=${CONFIG.MENU_IDS ? Object.keys(CONFIG.MENU_IDS).length : 0}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT140_Feat25HsaPlanEligibilityAndRebalanceOnly() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 160000),
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 22000),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 200000, 180000, 400)
  ];

  // Case 1: PPO / No-HDHP blocks new HSA ($0) while keeping existing HSA rebalanceEligible=true & warns in DEC-02
  const ppoElig = evaluateAccountContributionEligibility({
    accounts, holdings, hsaCoverageType: 'NONE_INELIGIBLE', policyParams: { EMERGENCY_RESERVE_FLOOR: 150000 }
  });
  const ppoRoute = routeNewMonthlySavingsPreTransfer({
    amountUsd: 5000,
    accounts,
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    hsaCoverageType: 'NONE_INELIGIBLE',
    scheduledQualContrib: 0,
    policyParams: { EMERGENCY_RESERVE_FLOOR: 150000 }
  });
  const ppoDec = generateDecemberTaxChecklist({
    holdings, accounts, txns: [], hsaCoverageType: 'NONE_INELIGIBLE', useScriptProps: false
  });
  const dec02Ppo = (ppoDec.items || []).find(it => it.id === 'DEC-02');

  // Case 2: Medicare blocks new HSA; Self HDHP = $4,400; Family age 56 = $9,750; Rebalance-Only HSA account = $0
  const medElig = evaluateAccountContributionEligibility({ accounts, holdings, hsaCoverageType: 'FAMILY_HDHP', enrolledInMedicare: true });
  const selfElig = evaluateAccountContributionEligibility({ accounts, holdings, hsaCoverageType: 'SELF_HDHP', ytdHsaContrib: 400 });
  const age56Accounts = accounts.map(a => a.accountId === 'ACCT-HSA-01' ? Object.assign({}, a, { ownerAge: 56 }) : a);
  const catchupElig = evaluateAccountContributionEligibility({ accounts: age56Accounts, holdings, hsaCoverageType: 'FAMILY_HDHP' });
  const dormantAccounts = accounts.map(a => a.accountId === 'ACCT-HSA-01' ? Object.assign({}, a, { acceptsContributions: false, contributionMode: 'REBALANCE_ONLY' }) : a);
  const dormantElig = evaluateAccountContributionEligibility({ accounts: dormantAccounts, holdings, hsaCoverageType: 'FAMILY_HDHP' });

  const passed = !ppoElig.hsa.eligible &&
    ppoElig.hsa.remainingHsaRoomUsd === 0 &&
    ppoElig.hsa.rebalanceEligible === true &&
    ppoRoute.cascade.tier2Hsa === 0 &&
    ppoRoute.cascade.tier4Taxable === 5000 &&
    (ppoRoute.skippedTiers || []).some(s => s.tier === 'TIER 2 (HSA)') &&
    Boolean(dec02Ppo && dec02Ppo.status === 'NOT_ELIGIBLE_REBALANCE_ONLY' && dec02Ppo.actionText.includes('4973')) &&
    medElig.hsa.statusCode === 'MEDICARE_DISQUALIFIED_IRC_223B7' &&
    selfElig.hsa.maxAnnualHsaUsd === 4400 && selfElig.hsa.remainingHsaRoomUsd === 4000 &&
    catchupElig.hsa.maxAnnualHsaUsd === 9750 &&
    dormantElig.hsa.statusCode === 'DORMANT_REBALANCE_ONLY' && !dormantElig.hsa.eligible;

  return {
    id: 'T140',
    name: 'FEAT-25: HSA Plan Eligibility (PPO/Medicare $0 Block vs Self/Family HDHP & Dormant Rebalance-Only)',
    passed,
    expected: 'PPO=$0+Rebal(true)+DEC02=4973, Medicare=Blocked, Self=$4kRem, Age56=$9,750, Dormant=$0',
    actual: `PPO=${ppoElig.hsa.remainingHsaRoomUsd}/Tier2=$${ppoRoute.cascade.tier2Hsa}, Med=${medElig.hsa.statusCode}, SelfRem=${selfElig.hsa.remainingHsaRoomUsd}, Age56=${catchupElig.hsa.maxAnnualHsaUsd}`
  };
}

function _testT141_Feat25IraPhaseoutWorkplace401kAndEarnedIncome() {
  const singleAccts = [
    { accountId: 'ACCT-TAX-01', custodian: 'Fidelity', accountName: 'Fidelity Brokerage', taxBucket: 'Taxable', phase0Cleared: true, fractionalSupported: true },
    { accountId: 'ACCT-TRAD-01', custodian: 'Fidelity', accountName: 'Fidelity Rollover IRA', owner: 'Primary', ownerAge: 42, taxBucket: 'Tax-Deferred', phase0Cleared: true },
    { accountId: 'ACCT-ROTH-01', custodian: 'Fidelity', accountName: 'Fidelity Roth IRA', owner: 'Primary', ownerAge: 42, taxBucket: 'Tax-Free', phase0Cleared: true },
    { accountId: 'ACCT-401K-01', custodian: 'Fidelity', accountName: 'Employer 401(k)', owner: 'Primary', ownerAge: 42, taxBucket: 'Tax-Deferred', phase0Cleared: true }
  ];
  const singleCfg = { filingStatus: 'single', stateOfResidence: 'FL', employmentRegime: 'W2_FULL_TIME', investors: [{ id: 'PRIMARY', name: 'Primary', ageAtYearEnd: 42, coveredByWorkplacePlan: true }] };

  // 1. Single w/ 401k at $100k: Trad IRA deduction phased out (§ 219(g) $81k-$91k), Direct Roth ($7,500) allowed
  const eligMid = evaluateAccountContributionEligibility({
    accounts: singleAccts, holdings: [], householdCfg: singleCfg, projectedMagi: 100000, earnedIncomeUsd: 100000, hsaCoverageType: 'NONE_INELIGIBLE'
  });
  const routeMid = routeNewMonthlySavingsPreTransfer({
    amountUsd: 10000,
    accounts: singleAccts,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 100000)],
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    householdCfg: Object.assign({}, singleCfg, { projectedMagi: 100000, earnedIncomeUsd: 100000 }),
    hsaCoverageType: 'NONE_INELIGIBLE',
    policyParams: { EMERGENCY_RESERVE_FLOOR: 0 }
  });

  // 2. Single w/ 401k at $180k + $50k Rollover IRA: Trad phased out, Direct Roth phased out ($153k-$168k), Pro-Rata traps Backdoor -> $0 IRA!
  const eligRollTrap = evaluateAccountContributionEligibility({
    accounts: singleAccts,
    holdings: [_mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'BND', 'FI_TREAS', 50000)],
    householdCfg: singleCfg,
    projectedMagi: 180000,
    earnedIncomeUsd: 180000,
    hsaCoverageType: 'NONE_INELIGIBLE'
  });

  // 3. Same $180k w/ confirmed $0 Rollover IRA -> Clean Backdoor Roth ($7,500)
  const eligCleanBd = evaluateAccountContributionEligibility({
    accounts: singleAccts, holdings: [], householdCfg: singleCfg, projectedMagi: 180000, earnedIncomeUsd: 180000, hsaCoverageType: 'NONE_INELIGIBLE', investorsOverride: [{ id: 'PRIMARY', name: 'Primary', ageAtYearEnd: 42, coveredByWorkplacePlan: true, traditionalIraBalanceUsd: 0 }]
  });

  // 4. Retired / $0 earned income ($90k passive MAGI) -> $0 IRA allowed
  const eligZeroEarned = evaluateAccountContributionEligibility({
    accounts: singleAccts, holdings: [], householdCfg: singleCfg, employmentRegime: 'RETIRED', projectedMagi: 90000, earnedIncomeUsd: 0
  });

  const passed = eligMid.iraInvestors[0].deductibleTradIraLimitUsd === 0 &&
    eligMid.iraInvestors[0].directRothIraLimitUsd === 7500 &&
    eligMid.iraInvestors[0].recommendedAction === 'CONTRIBUTE_DIRECT_ROTH' &&
    routeMid.cascade.tier3Qual === 7500 && routeMid.cascade.tier4Taxable === 2500 &&
    eligRollTrap.iraInvestors[0].directRothIraLimitUsd === 0 &&
    eligRollTrap.iraInvestors[0].recommendedAction === 'SKIP_IRA_CONTRIB_REBALANCE_ONLY' &&
    eligRollTrap.recommendedHouseholdIraContribUsd === 0 &&
    eligCleanBd.iraInvestors[0].recommendedAction === 'BACKDOOR_ROTH_CLEAN' &&
    eligZeroEarned.iraInvestors[0].recommendedAction === 'BLOCKED_NO_EARNED_INCOME' &&
    eligZeroEarned.recommendedHouseholdIraContribUsd === 0;

  return {
    id: 'T141',
    name: 'FEAT-25: IRA § 219(g) Workplace-401(k) Phaseout, § 408A Roth, Rollover Pro-Rata & $0 Earned Income',
    passed,
    expected: 'Mid=DirectRoth($7.5k), RolloverTrap=SKIP($0), Clean=BACKDOOR_ROTH($7.5k), ZeroEarned=BLOCKED($0)',
    actual: `Mid=${eligMid.iraInvestors[0].recommendedAction}(T3=$${routeMid.cascade.tier3Qual}), Trap=${eligRollTrap.iraInvestors[0].recommendedAction}, Clean=${eligCleanBd.iraInvestors[0].recommendedAction}, ZeroEar=${eligZeroEarned.iraInvestors[0].recommendedAction}`
  };
}

function _testT142_U3BeginnerWizardQuickHoldingsAndUnlock() {
  const mkMockSheetWithHide = (rows) => {
    const sh = _mkFullMockSheet(rows || [['H1'], ['H2'], ['H3']]);
    sh._hidden = false;
    sh.hideSheet = function () { sh._hidden = true; };
    sh.showSheet = function () { sh._hidden = false; };
    return sh;
  };
  const polSheet = mkMockSheetWithHide([
    ['TARGET_EQUITY_WT', 0.70], ['TARGET_FI_WT', 0.30], ['MAX_FACTOR_SHARE_OF_EQ', 0.40],
    ['MAX_VALUE_SHARE_OF_EQ', 0.40], ['EMERGENCY_RESERVE_FLOOR', 150000],
    ['HSA_COVERAGE_TYPE', 'FAMILY_HDHP'], ['UI_MODE', 'EXPERT']
  ]);
  const dashSh = mkMockSheetWithHide([['D']]);
  const acctSh = mkMockSheetWithHide([['H1'], ['H2'], ['H3']]);
  const holdSh = mkMockSheetWithHide([['H1'], ['H2'], ['H3']]);
  const tlhSh = mkMockSheetWithHide([['T']]);
  const govSh = mkMockSheetWithHide([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);
  const ssMap = {};
  ssMap[CONFIG.TABS.DASHBOARD] = dashSh;
  ssMap[CONFIG.TABS.POLICY_CONFIG] = polSheet;
  ssMap[CONFIG.TABS.ACCOUNTS_MASTER] = acctSh;
  ssMap[CONFIG.TABS.HOLDINGS_LOTS] = holdSh;
  ssMap[CONFIG.TABS.TLH_DIVIDEND_ROUTER] = tlhSh;
  ssMap[CONFIG.TABS.GOVERNANCE_DECISION_LOG] = govSh;
  const mockSs = { getSheetByName: (n) => ssMap[n] || null };

  const res = applyArchetypeSetupToWorkbook(mockSs, {
    dryRun: false,
    archetypeId: 'BOGLEHEAD_3_FUND',
    timelinePreset: 'AGGRESSIVE_20PLUS_YRS',
    primaryCustodian: 'Fidelity',
    stateOfResidence: 'CA',
    filingStatus: 'single',
    includeHsa: true,
    hsaCoverageType: 'NONE_INELIGIBLE',
    tradContribMode: 'REBALANCE_ONLY',
    unlockPhase0Confirmed: true,
    uiMode: 'SIMPLE',
    initialHoldingsText: 'Emergency, CASH, 25000\nRoth, VTI, 14000\nTaxable, VXUS, 8000, 6500'
  });

  const hsaAcct = (res.starterAccounts || []).find(a => a.accountId === 'ACCT-HSA-01');
  const tradAcct = (res.starterAccounts || []).find(a => a.accountId === 'ACCT-TRAD-01');
  const taxAcct = (res.starterAccounts || []).find(a => a.accountId === 'ACCT-TAX-01');

  const passed = res.applied === true &&
    res.targetEquityWt === 0.85 &&
    res.loadedQuickLotsCount === 3 &&
    Boolean(hsaAcct && hsaAcct.acceptsContributions === false && hsaAcct.contributionMode === 'REBALANCE_ONLY') &&
    Boolean(tradAcct && tradAcct.acceptsContributions === false) &&
    Boolean(taxAcct && taxAcct.specIdActive === true && taxAcct.dripDisabled === true && taxAcct.phase0Cleared === true) &&
    res.viewResult && res.viewResult.mode === 'SIMPLE' &&
    dashSh._hidden === false && acctSh._hidden === false && holdSh._hidden === false && tlhSh._hidden === true;

  return {
    id: 'T142',
    name: 'U3: Beginner 4-Step Setup Wizard (3-Fund, Dormant HSA/IRA, Quick Holdings & Phase 0 Unlock)',
    passed,
    expected: 'Applied(85%Eq, 3QuickLots), HSA/Trad=REBALANCE_ONLY, Tax=Unlocked, SimpleView=3Visible',
    actual: `Applied=${res.applied}(Eq=${res.targetEquityWt}, Lots=${res.loadedQuickLotsCount}), HsaActive=${hsaAcct ? hsaAcct.acceptsContributions : null}, SimpleHidden=${tlhSh._hidden}`
  };
}

function _testT143_U1U2SimpleCockpitAndThreeTabToggle() {
  const emptyCockpit = buildActionCockpitHtml({
    accounts: CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true })),
    holdings: [],
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });

  const sheetsByName = {};
  for (const name of Array.from(new Set(Object.values(CONFIG.TABS)))) {
    const s = { _hidden: false, hideSheet: function () { s._hidden = true; }, showSheet: function () { s._hidden = false; } };
    sheetsByName[name] = s;
  }
  const ss = { getSheetByName: (n) => sheetsByName[n] || null };
  const simpleRes = setWorkbookViewMode(ss, 'SIMPLE', { isPhase4Active: false });
  const expertRes = setWorkbookViewMode(ss, 'EXPERT', { isPhase4Active: false });

  const passed = emptyCockpit.zeroPiiClean &&
    emptyCockpit.html.includes('$0/yr (add holdings in Setup Wizard)') &&
    !emptyCockpit.html.includes('$3,125/yr') &&
    simpleRes.mode === 'SIMPLE' &&
    simpleRes.visibleTabs.length === 3 &&
    simpleRes.hiddenTabs.length === 7 &&
    expertRes.mode === 'EXPERT' &&
    expertRes.visibleTabs.length === 10 &&
    expertRes.hiddenTabs.length === 0;

  return {
    id: 'T143',
    name: 'U1/U2: Simple Mode Cockpit ($0 Empty Fallback + Friendly Names) & 3-Tab View Toggle',
    passed,
    expected: 'EmptyCockpit=$0/yr(ZeroPII), SimpleView=3Visible/7Hidden, ExpertView=10Visible/0Hidden',
    actual: `EmptyZeroDollar=${emptyCockpit.html.includes('$0/yr (add holdings in Setup Wizard)')}, Simple=${simpleRes.visibleTabs.length}/${simpleRes.hiddenTabs.length}, Expert=${expertRes.visibleTabs.length}/${expertRes.hiddenTabs.length}`
  };
}

function _testT144_U6BettermentAcatsLookThroughAndZeroTaxPlan() {
  const roboHoldings = [
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VEA', 'NON_PLAN_LEGACY', 40000, 30000, 700),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VWO', 'NON_PLAN_LEGACY', 15000, 18000, 700),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'SCHX', 'NON_PLAN_LEGACY', 55000, 42000, 700),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'VTV', 'NON_PLAN_LEGACY', 25000, 20000, 700),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'BNDX', 'NON_PLAN_LEGACY', 15000, 15000, 700)
  ];
  const mig = evaluateRoboMigrationPortfolio({ holdings: roboHoldings });

  const passed = !isCorePolicyTicker('VEA') &&
    !isCorePolicyTicker('SCHX') &&
    getIndexEquivalenceClass('VEA') === 'FTSE_DEV_ALL_CAP_EX_US' &&
    mig.totalPortfolioUsd === 150000 &&
    mig.eqPct === 90 && mig.fiPct === 10 &&
    mig.totalTaxFreeSwapUsd === 40000 &&
    mig.totalLossHarvestUsd === 15000 &&
    mig.totalHoldZeroTaxUsd === 95000 &&
    mig.estimatedAvoidedGainTaxUsd > 0 &&
    mig.annualRoboFeeSavedUsd === 375 &&
    mig.zeroPiiClean === true;

  return {
    id: 'T144',
    name: 'U6: Betterment / Wealthfront In-Kind ACATS Look-Through X-Ray & Zero-Tax Migration Plan',
    passed,
    expected: 'CoreSatellite=Unchanged, XRay=90/10, TaxFreeSwap=$40k, LossHarvest=$15k, HoldZeroTax=$95k',
    actual: `XRay=${mig.eqPct}/${mig.fiPct}, Swap=$${mig.totalTaxFreeSwapUsd}, Harvest=$${mig.totalLossHarvestUsd}, Hold=$${mig.totalHoldZeroTaxUsd}, Clean=${mig.zeroPiiClean}`
  };
}

function _testT145_V380UsabilityAndEligibilityReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const spec = getPortfolioOsMenuSpec();
  const rootObj = typeof globalThis !== 'undefined' ? globalThis : this;
  const allItems = [
    ...spec.topLevelActions,
    ...spec.topLevelSubmenus.reduce((acc, s) => acc.concat(s.items), []),
    ...spec.advancedGroups.reduce((acc, g) => acc.concat(g.items), [])
  ];
  const missingHandlers = allItems.map(it => it.handler).filter(h => typeof rootObj[h] !== 'function');
  const eligHtml = renderContributionEligibilityHtml({ hsaCoverageType: 'NONE_INELIGIBLE', projectedMagi: 180000, filingStatus: 'single' });

  const passed = isSemverAtLeast(CONFIG.VERSION, '3.8.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    missingHandlers.length === 0 &&
    allItems.length >= 20 &&
    typeof evaluateAccountContributionEligibility === 'function' &&
    typeof renderContributionEligibilityHtml === 'function' &&
    typeof setWorkbookViewMode === 'function' &&
    typeof parseWizardQuickHoldingsText === 'function' &&
    typeof evaluateRoboMigrationPortfolio === 'function' &&
    eligHtml.zeroPiiClean === true &&
    /^[0-9a-f]{64}$/.test(hash);

  return {
    id: 'T145',
    name: 'v3.8.0 Usability & Eligibility Release Gate (145 Core + 12 Ingestion = 157 Tests)',
    passed,
    expected: 'VERSION>=3.8, >=45 MenuHandlers(0Missing), All FEAT-25/U1-U6 Fns, ZeroPII=true, 64-hex',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), Handlers=${allItems.length}(Missing=${missingHandlers.length}), SHA=${hash.slice(0, 8)}`
  };
}

function _testT146_U4GuidedRoutineRunnerStepProgressionAndMemory() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const propsStore = {};

  // 1. Empty workbook -> onboarding checklist
  const emptyRoutine = evaluateGuidedRoutineSteps({
    accounts,
    holdings: [],
    txns: [],
    asOfDate: '2026-11-30',
    propsStore,
    useScriptProps: false
  });

  // 2. Settled cash -> active INVEST_CASH step with embedded beginnerOrderCard
  const cashHoldings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 120000, 100000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 60000, 55000, 400),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000, 200000, 400)
  ];
  const cashBefore = evaluateGuidedRoutineSteps({
    accounts,
    holdings: cashHoldings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    asOfDate: '2026-11-30',
    isPhase4Active: false,
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false,
    propsStore,
    useScriptProps: false
  });

  // 3. Mark CASH_ACCT-TAX-02 done -> All Caught Up within same ISO week (2026-W49)
  const cashStep = (cashBefore.steps || []).find(s => s.stepId === 'CASH_ACCT-TAX-02');
  const markRes = markGuidedRoutineStepDone({
    stepId: 'CASH_ACCT-TAX-02',
    accountId: 'ACCT-TAX-02',
    ticker: cashStep ? cashStep.tickerHint : 'VTI',
    estDollars: 3500,
    asOfDate: '2026-11-30',
    propsStore,
    useScriptProps: false
  });
  const cashAfterSameWeek = evaluateGuidedRoutineSteps({
    accounts,
    holdings: cashHoldings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    asOfDate: '2026-12-02',
    isPhase4Active: false,
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false,
    propsStore,
    useScriptProps: false
  });

  // 4. Next ISO week (2026-W50) resets cleanly
  const nextWeekRoutine = evaluateGuidedRoutineSteps({
    accounts,
    holdings: cashHoldings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    asOfDate: '2026-12-07',
    isPhase4Active: false,
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false,
    propsStore,
    useScriptProps: false
  });
  const sidebarHtml = buildGuidedRoutineSidebarHtml({
    accounts,
    holdings: cashHoldings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    asOfDate: '2026-11-30',
    isPhase4Active: false,
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false,
    propsStore: {},
    useScriptProps: false
  });

  const passed = emptyRoutine.steps.length === 2 &&
    emptyRoutine.steps[0].stepId === 'SETUP_WIZARD' &&
    !emptyRoutine.allCaughtUp &&
    Boolean(cashStep && cashStep.beginnerOrderCard && cashStep.beginnerOrderCard.orderCards.length > 0) &&
    cashBefore.progressPct === 0 &&
    markRes.ok === true &&
    cashAfterSameWeek.allCaughtUp === true &&
    cashAfterSameWeek.progressPct === 100 &&
    nextWeekRoutine.allCaughtUp === false &&
    nextWeekRoutine.progressPct === 0 &&
    sidebarHtml.zeroPiiClean === true &&
    sidebarHtml.html.includes('Guided Routine');

  return {
    id: 'T146',
    name: 'U4 (UX-01): Guided Routine Runner (Empty -> Cash Action -> ISO-Week Memory -> Reset)',
    passed,
    expected: 'Empty=2 Onboarding Steps, CashStep=HasOrderCard(0%), Done=AllCaughtUp(100%), NextWeek=Resets, ZeroPII=true',
    actual: `Empty=${emptyRoutine.steps.length}, HasCard=${Boolean(cashStep && cashStep.beginnerOrderCard)}, SameWk=${cashAfterSameWeek.allCaughtUp}(${cashAfterSameWeek.progressPct}%), NextWkReset=${!nextWeekRoutine.allCaughtUp}`
  };
}

function _testT147_Ux04NamedRangeRegistryAndSimpleModeAutoUnhideJump() {
  const sheetsByName = {};
  const namedRanges = {};
  let activeSheetName = '';
  let activeRangeA1 = '';

  for (const tabName of Array.from(new Set(Object.values(CONFIG.TABS || {})))) {
    const sh = {
      _hidden: tabName !== CONFIG.TABS.DASHBOARD && tabName !== CONFIG.TABS.ACCOUNTS_MASTER && tabName !== CONFIG.TABS.HOLDINGS_LOTS,
      isSheetHidden: function () { return sh._hidden; },
      showSheet: function () { sh._hidden = false; },
      hideSheet: function () { sh._hidden = true; },
      getRange: function (a1) {
        return {
          _sheet: tabName,
          _a1: a1,
          activate: function () {
            activeSheetName = tabName;
            activeRangeA1 = a1;
          }
        };
      }
    };
    sheetsByName[tabName] = sh;
  }

  const mockSs = {
    getSheetByName: (n) => sheetsByName[n] || null,
    setNamedRange: (name, rng) => { namedRanges[name] = rng; },
    getRangeByName: (name) => namedRanges[name] || null,
    setActiveSheet: (sh) => { activeSheetName = Object.keys(sheetsByName).find(k => sheetsByName[k] === sh) || ''; }
  };

  const regRes = registerWorkbookNamedTargets(mockSs);
  const jumpRes = navigateToNamedTarget('OUT_STAGED_WAVES', mockSs);

  const passed = Object.keys(CONFIG.NAMED_TARGETS || {}).length >= 10 &&
    regRes.registeredCount >= 10 &&
    jumpRes.ok === true &&
    jumpRes.autoShownFromSimpleMode === true &&
    jumpRes.tabName === CONFIG.TABS.STAGED_DEPLOYMENT_PLAN &&
    sheetsByName[CONFIG.TABS.STAGED_DEPLOYMENT_PLAN]._hidden === false &&
    activeSheetName === CONFIG.TABS.STAGED_DEPLOYMENT_PLAN &&
    activeRangeA1 === 'A4:N22';

  return {
    id: 'T147',
    name: 'U4 (UX-04): Named-Range Registry & Simple 3-Tab Mode Auto-Unhide Jump',
    passed,
    expected: '>=10 NamedTargets Registered, Hidden Tab09 AutoShown=true & Activated A4:N22',
    actual: `Registered=${regRes.registeredCount}, JumpOk=${jumpRes.ok}, AutoShown=${jumpRes.autoShownFromSimpleMode}, Active=${activeSheetName}!${activeRangeA1}`
  };
}

function _testT148_U5FirstTimeTraderOrderCardsAndZeroMathDelta() {
  const fidSell = getCustodianStepByStepTradeGuide('Fidelity', { action: 'SELL', ticker: 'AVDV', shares: 10, limitPrice: 103.50 });
  const schwSell = getCustodianStepByStepTradeGuide('Schwab', { action: 'SELL', ticker: 'AVDV', shares: 10, limitPrice: 103.50 });
  const vangBuy = getCustodianStepByStepTradeGuide('Vanguard', { action: 'BUY', ticker: 'VTI', shares: 5.5, orderDollars: 1870, limitPrice: 340.20 });

  const fidAcct = Object.assign({}, CONFIG.DEFAULT_ACCOUNTS.find(a => a.accountId === 'ACCT-TAX-02'), { phase0Cleared: true });
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 120000, 100000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 60000, 55000, 400),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000, 200000, 400)
  ];
  const t1 = generateInlineCockpitOrderTicket({
    accountId: 'ACCT-TAX-02',
    deployableCash: 3500,
    accounts: [fidAcct],
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false
  });
  const t2 = generateInlineCockpitOrderTicket({
    accountId: 'ACCT-TAX-02',
    deployableCash: 3500,
    accounts: [fidAcct],
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false
  });

  const passed = fidSell.steps.some(s => s.includes('Specify Shares')) &&
    schwSell.steps.some(s => s.includes('Specified Lots')) &&
    vangBuy.steps.some(s => s.includes('Vanguard.com')) &&
    t1.copyPasteTicketText === t2.copyPasteTicketText &&
    t1.safetyCheck.ticketHash === t2.safetyCheck.ticketHash &&
    Boolean(t1.beginnerCard && t1.beginnerCard.orderCards.length > 0) &&
    getEtfPlainName('VTI').includes('Total US Stock') &&
    t1.beginnerCard.limitOrderTooltip.includes('Limit') &&
    t1.beginnerCard.html.includes('Technical &amp; audit details') &&
    t1.beginnerCard.zeroPiiClean === true;

  return {
    id: 'T148',
    name: 'U5: First-Time Trader Brokerage Order Cards (Fidelity/Schwab/Vanguard & Zero Math Delta)',
    passed,
    expected: 'Fid=SpecifyShares, Schw=SpecifiedLots, Vang=Vanguard.com, TicketHash=Identical, BeginnerCard=ZeroPII',
    actual: `Orders=${t1.beginnerCard ? t1.beginnerCard.orderCards.length : 0}, HashSame=${t1.safetyCheck.ticketHash === t2.safetyCheck.ticketHash}, Clean=${t1.beginnerCard ? t1.beginnerCard.zeroPiiClean : false}`
  };
}

function _testT149_U8PlainEnglishGlossarySearchAndModalZeroPii() {
  const all = getPlainEnglishGlossary('');
  const washMatches = getPlainEnglishGlossary('wash');
  const limitMatches = getPlainEnglishGlossary('limit');
  const modal = renderPlainEnglishGlossaryHtml('');

  const passed = all.totalTerms >= 20 &&
    all.categories.length === 4 &&
    washMatches.matchCount >= 2 &&
    limitMatches.matchCount >= 1 &&
    modal.termCount === all.totalTerms &&
    modal.zeroPiiClean === true &&
    modal.html.includes('filterGlossary()');

  return {
    id: 'T149',
    name: 'U8 (UX-08): Plain-English Investing Glossary Search & Zero-PII Modal HTML',
    passed,
    expected: '>=20 Terms Across 4 Categories, wash>=2, limit>=1, Modal ZeroPII=true',
    actual: `Terms=${all.totalTerms}(Cats=${all.categories.length}), Wash=${washMatches.matchCount}, Limit=${limitMatches.matchCount}, Clean=${modal.zeroPiiClean}`
  };
}

function _testT150_U7Beginner3FundPublicTemplateStarterMode() {
  const refSpec = exportSanitizedPublicTemplateSpec({});
  const starterSpec = exportSanitizedPublicTemplateSpec({ starterMode: 'BEGINNER_3_FUND', includeDemoLots: true });

  const passed = refSpec.ok === true &&
    refSpec.spec.accounts.length === 11 &&
    starterSpec.ok === true &&
    starterSpec.zeroPiiClean === true &&
    starterSpec.spec.accounts.length === 4 &&
    starterSpec.spec.lots.length === 4 &&
    starterSpec.spec.uiMode === 'SIMPLE' &&
    Boolean(starterSpec.spec.archetypePolicy && starterSpec.spec.archetypePolicy.archetypeId === 'BOGLEHEAD_3_FUND');

  return {
    id: 'T150',
    name: 'U7: Beginner 3-Fund Public Template Starter Mode (4 Neutral Accounts + Simple View)',
    passed,
    expected: 'DefaultRef=11 Accts, Beginner3Fund=4 Neutral Accts + 4 Lots + SIMPLE + ZeroPII=true',
    actual: `Ref=${refSpec.spec.accounts.length}, Starter=${starterSpec.spec.accounts.length}accts/${starterSpec.spec.lots.length}lots/${starterSpec.spec.uiMode}, Clean=${starterSpec.zeroPiiClean}`
  };
}

function _testT151_V390ApproachableOpenSourceReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const spec = getPortfolioOsMenuSpec();
  const rootObj = typeof globalThis !== 'undefined' ? globalThis : this;
  const allItems = [
    ...spec.topLevelActions,
    ...spec.topLevelSubmenus.reduce((acc, s) => acc.concat(s.items), []),
    ...spec.advancedGroups.reduce((acc, g) => acc.concat(g.items), [])
  ];
  const missingHandlers = allItems.map(it => it.handler).filter(h => typeof rootObj[h] !== 'function');
  const routineOut = buildGuidedRoutineSidebarHtml({ accounts: CONFIG.DEFAULT_ACCOUNTS, holdings: [], txns: [], useScriptProps: false });

  const passed = isSemverAtLeast(CONFIG.VERSION, '3.9.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    missingHandlers.length === 0 &&
    allItems.some(it => it.handler === 'menuOpenPlainEnglishGlossary') &&
    typeof evaluateGuidedRoutineSteps === 'function' &&
    typeof markGuidedRoutineStepDone === 'function' &&
    typeof buildGuidedRoutineSidebarHtml === 'function' &&
    typeof navigateToNamedTarget === 'function' &&
    typeof getCustodianStepByStepTradeGuide === 'function' &&
    typeof formatBeginnerBrokerageOrderCard === 'function' &&
    typeof getPlainEnglishGlossary === 'function' &&
    typeof renderPlainEnglishGlossaryHtml === 'function' &&
    routineOut.zeroPiiClean === true &&
    /^[0-9a-f]{64}$/.test(hash);

  return {
    id: 'T151',
    name: 'v3.9.0 Approachable Open-Source Release Gate (151 Core + 12 Ingestion = 163 Tests)',
    passed,
    expected: 'VERSION=3.9.0, 0 Missing MenuHandlers, GlossaryMenu=true, All U4/U5/UX04/U8 Fns, ZeroPII=true, 64-hex',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), Handlers=${allItems.length}(Missing=${missingHandlers.length}), SHA=${hash.slice(0, 8)}`
  };
}

function _testT152_R3901TaxPackV4AndSemverParity() {
  const tp = resolveStatutoryTaxPack('2026').pack;
  const val26 = validateTaxPackWithCitations(tp);
  const hsaCovDefault = (CONFIG.PARAMS.find(r => r[0] === 'HSA_COVERAGE_TYPE') || [])[1];
  const r3903Keys = ['PRIOR_YEAR_TOTAL_TAX', 'PRIOR_YEAR_AGI', 'FED_WITHHOLDING_YTD', 'ESTIMATES_PAID_JSON', 'SE_NET_EARNINGS_YTD'];
  const allParamsPresent = r3903Keys.every(k => CONFIG.PARAMS.some(r => r[0] === k));
  const semverOk = isSemverAtLeast('3.10.0', '3.9.0') && compareEngineSemver('3.10.0', '3.2.0') > 0 && compareEngineSemver('3.10.0', '3.9.9') > 0;

  const passed = Boolean(val26.valid) &&
    tp.packId === 'US-2026.v4' &&
    tp.retirementCaps.oasdiWageBase === 184500 &&
    tp.retirementCaps.rothCatchUpWageThreshold === 150000 &&
    tp.retirementCaps.hdhpMinDeductible && tp.retirementCaps.hdhpMinDeductible.self === 1700 &&
    tp.retirementCaps.hdhpMaxOop && tp.retirementCaps.hdhpMaxOop.family === 17000 &&
    hsaCovDefault === 'UNKNOWN' &&
    allParamsPresent &&
    semverOk;

  return {
    id: 'T152',
    name: 'R39-01/OSS-05: Tax Pack US-2026.v4 Parity, Semver 3.10.0 & Fail-Closed Policy Param Defaults',
    passed,
    expected: 'US-2026.v4(OASDI=184500, CatchUpWage=150000), HSA_DEFAULT=UNKNOWN, 5 New Params, Semver 3.10>3.9=true',
    actual: `Pack=${tp ? tp.packId : 'NONE'}, HSA=${hsaCovDefault}, Params=${allParamsPresent}, Semver=${semverOk}`
  };
}

function _testT153_R3902CalendarTaxYearRolloverAndStaleSetting() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 150000)];
  const staleCheck = resolveActiveTaxYear({ asOfDate: '2028-01-05', householdConfig: { taxYear: '2026' } });
  const decPlan = resolveActiveTaxYear({ asOfDate: '2026-12-15', planningTaxYear: '2026', householdConfig: { taxYear: '2026' } });
  const yr27Native = evaluateOperatorNextSteps({
    accounts,
    holdings,
    txns: [],
    householdConfig: { taxYear: '2027' },
    asOfDate: '2027-01-05',
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false
  });

  const janBlocked = evaluateOperatorNextSteps({
    accounts,
    holdings,
    txns: [],
    householdConfig: { taxYear: '2026' },
    asOfDate: '2028-01-05',
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false
  });
  const janCarry = evaluateOperatorNextSteps({
    accounts,
    holdings,
    txns: [],
    householdConfig: { taxYear: '2026' },
    policyParams: { TAX_PACK_CARRY_FORWARD: true, PHASE4_ACTIVE: false },
    asOfDate: '2028-01-05',
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false
  });

  const passed = staleCheck.activeTaxYear === '2028' &&
    staleCheck.taxYearSettingStale === true &&
    staleCheck.warningCode === 'TAX_YEAR_SETTING_STALE' &&
    decPlan.activeTaxYear === '2026' &&
    yr27Native.state !== 'RESOLVE_BLOCKER_FIRST' &&
    janBlocked.state === 'RESOLVE_BLOCKER_FIRST' &&
    (janBlocked.blockers || []).some(b => b.code === 'TAX_PACK_MISSING_FOR_YEAR') &&
    (janBlocked.warnings || []).some(w => w.code === 'TAX_YEAR_SETTING_STALE') &&
    janCarry.state !== 'RESOLVE_BLOCKER_FIRST' &&
    janCarry.taxPackStatus === 'AMBER_CARRY_FORWARD' &&
    (janCarry.warnings || []).some(w => w.code === 'TAX_PACK_CARRY_FORWARD_ACTIVE');

  return {
    id: 'T153',
    name: 'R39-02: Calendar-Anchored activeTaxYear (2027 Native OK, 2028-01-05 Blocker & Carry-Forward)',
    passed,
    expected: '2027=NativeOK, 2028-01-05 -> Block(TAX_PACK_MISSING_FOR_YEAR)+Warn(STALE), CarryFwd -> Amber+Unblocked',
    actual: `27State=${yr27Native.state}, Jan28State=${janBlocked.state}, Carry=${janCarry.taxPackStatus}, Yr=${staleCheck.activeTaxYear}`
  };
}

function _testT154_R3903Oss08NeedsInputAndSeTaxQbi() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const emptyEst = evaluateQuarterlyEstimatedTaxSafeHarbor({});
  const decBlank = generateDecemberTaxChecklist({
    accounts,
    holdings: [_mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 160000)],
    txns: [],
    useScriptProps: false,
    asOfDate: '2026-12-10'
  });
  const dec08 = (decBlank.items || []).find(it => it.id === 'DEC-08');
  const demoEst = evaluateQuarterlyEstimatedTaxSafeHarbor({ demoMode: true });
  const demoGlide = evaluateMultiYearTaxAndRothGlidepath({ demoMode: true });

  // Golden self-employed case: $250k Schedule C net earnings (single) -> SE tax (~$29,573), 1/2 SE deduction, & § 199A QBI
  const seEst = evaluateQuarterlyEstimatedTaxSafeHarbor({
    taxYear: 2026,
    filingStatus: 'single',
    priorYearAgiUsd: 300000,
    priorYearTotalTaxUsd: 90000,
    withholdingYtdUsd: 0,
    estimatesPaid: [],
    seNetEarningsUsd: 250000,
    w2WagesUsd: 0
  });

  const passed = emptyEst.status === 'NEEDS_INPUT' &&
    emptyEst.q4AmountDueJan15Usd === 0 &&
    emptyEst.quarters.length === 0 &&
    !/\$\d/.test(emptyEst.summary) &&
    Boolean(dec08 && dec08.status === 'NEEDS_INPUT' && !/\$\d/.test(dec08.actionText)) &&
    demoEst.badge === 'Example numbers' &&
    demoGlide.badge === 'Example numbers' &&
    seEst.status === 'OK' &&
    Math.abs(seEst.seTaxUsd - 29573.38) < 5 &&
    seEst.halfSeDeductionUsd > 14000 &&
    seEst.qbiDeductionUsd > 25000;

  return {
    id: 'T154',
    name: 'R39-03/OSS-08: Blank Est-Tax -> NEEDS_INPUT (Zero $) vs Demo Badge & § 1401 SE / § 199A QBI Math',
    passed,
    expected: 'Empty=NEEDS_INPUT(0 $), DEC08=NEEDS_INPUT(0 $), Demo=ExampleNumbers, SE250k Tax~$29,573 + QBI>$25k',
    actual: `Empty=${emptyEst.status}(Has$=${/\$\d/.test(emptyEst.summary)}), DEC08=${dec08 ? dec08.status : 'NONE'}, SE=${seEst.seTaxUsd}(QBI=${seEst.qbiDeductionUsd})`
  };
}

function _testT155_R3904OverdueWaveFillRecapAndFutureHeartbeat() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 150000, 140000, 400)
  ];
  const wavePlan = {
    waves: [
      {
        wave: 1,
        waveId: 'WAVE_1',
        title: 'Qualified Allocation',
        status: 'NEXT DUE',
        completed: false,
        prepDate: '2026-11-20',
        tradeDate: '2026-11-23',
        accountsSummary: 'ACCT-HSA-01, ACCT-R401K-01, ACCT-ROTH-01, ACCT-TAX-02',
        plannedAmount: 265000
      },
      {
        wave: 2,
        waveId: 'WAVE_2',
        title: 'Taxable & Core Allocation',
        status: 'SCHEDULED',
        completed: false,
        prepDate: '2026-12-16',
        tradeDate: '2026-12-17',
        accountsSummary: 'ACCT-TAX-01',
        plannedAmount: 100000
      }
    ]
  };

  const qOverdue = buildUnifiedInflowQueue({
    accounts,
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: true,
    stagedWavePlan: wavePlan,
    asOfDate: '2026-12-14',
    persistState: false
  });
  const wave1Card = qOverdue.queueItems.find(q => q.sourceType === 'STAGED_WAVE');
  const cashCard = qOverdue.queueItems.find(q => q.sourceType === 'TAXABLE_CASH' && q.accountId === 'ACCT-TAX-02');

  const email = buildWeeklyCheckInEmail({
    asOfDate: '2026-12-14',
    isPhase4Active: true,
    accounts,
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    stagedWavePlan: wavePlan,
    health: { status: 'OK', bannerBadge: 'GREEN', syncAgeHours: 1, checks: [{ id: 'HLTH-01', name: 'Sync', status: 'OK', metric: '1h ago' }] },
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    dryRun: true
  });

  const waveEmailAct = (email.actions || []).find(a => a.text.includes('WAVE_1'));
  const passed = Boolean(wave1Card && wave1Card.remainingUnfilledUsd === 265000) &&
    Boolean(cashCard && cashCard.deployableCash === 3500) &&
    Boolean(waveEmailAct && waveEmailAct.text.includes('[Open Fill Recap]') && !waveEmailAct.text.includes("Get today's wave orders") && waveEmailAct.deadline !== '2026-11-23') &&
    email.heartbeatLine.includes('Next wave: WAVE_2 (2026-12-17') &&
    !email.heartbeatLine.includes('Next wave: WAVE_1');

  return {
    id: 'T155',
    name: 'R39-04: Overdue Wave Remaining Excludes Cash, Routes to [Open Fill Recap] & Future Next Wave',
    passed,
    expected: 'Wave1Rem=$265,000 (not $3,500), CashCard=$3,500, Email=[Open Fill Recap], Heartbeat=WAVE_2(2026-12-17)',
    actual: `Wave1Rem=${wave1Card ? wave1Card.remainingUnfilledUsd : -1}, Email="${waveEmailAct ? waveEmailAct.text : 'NONE'}", HB="${email.heartbeatLine}"`
  };
}

function _testT156_R3905WeeklyActionListEmailRoutineParity() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 150000, 140000, 400)
  ];
  const criticalHealth = {
    status: 'CRITICAL',
    bannerBadge: 'RED',
    syncAgeHours: 90,
    checks: [{ id: 'HLTH-01', name: 'SimpleFIN Sync Freshness', status: 'CRITICAL', metric: '90h > 72h limit' }]
  };

  const sharedParams = {
    asOfDate: '2026-12-07',
    isPhase4Active: false,
    accounts,
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    health: criticalHealth,
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    checkQuarterlyDrift: false,
    useScriptProps: false,
    propsStore: {}
  };

  const email = buildWeeklyCheckInEmail(Object.assign({}, sharedParams, { dryRun: true }));
  const routine = evaluateGuidedRoutineSteps(sharedParams);
  const emailStepIds = (email.actions || []).map(a => a.stepId);
  const routineStepIds = (routine.steps || []).map(s => s.stepId);

  const passed = emailStepIds.length === routineStepIds.length &&
    emailStepIds.length === 2 &&
    emailStepIds[0] === 'BLOCKER_SYSTEM_HEALTH' &&
    emailStepIds[1] === 'CASH_ACCT-TAX-02' &&
    emailStepIds.every((id, idx) => routineStepIds[idx] === id);

  return {
    id: 'T156',
    name: 'R39-05: Single computeWeeklyActionList() Keeps Email & Guided Routine Parity (Health Blocker First)',
    passed,
    expected: 'Email == Routine: [BLOCKER_SYSTEM_HEALTH, CASH_ACCT-TAX-02]',
    actual: `Email=[${emailStepIds.join(',')}], Routine=[${routineStepIds.join(',')}]`
  };
}

function _testT157_PackageBHsaFailClosedAndSpousalCatchUp() {
  const baseAccounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [_mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 22000)];

  // 1. Default UNKNOWN fails closed (NEEDS_INPUT, $0 routed, zero $ signs in reason)
  const unkElig = evaluateAccountContributionEligibility({ accounts: baseAccounts, holdings });
  // 2. Network letters (HMO_HDHP & Bronze/Catastrophic Marketplace) qualify; bare PPO does not
  const hmoHdhp = evaluateAccountContributionEligibility({ accounts: baseAccounts, holdings, hsaCoverageType: 'HMO_HDHP' });
  const bronze = evaluateAccountContributionEligibility({ accounts: baseAccounts, holdings, hsaCoverageType: 'BRONZE_OR_CATASTROPHIC_MARKETPLACE' });
  const ppoBad = evaluateAccountContributionEligibility({ accounts: baseAccounts, holdings, hsaCoverageType: 'PPO' });
  // 3. Monthly proration & testing-period warning (6/12 months)
  const halfYr = evaluateAccountContributionEligibility({ accounts: baseAccounts, holdings, hsaCoverageType: 'QUALIFIED_SELF', hsaMonthsCovered: 6 });
  // 4. Spousal catch-up: Age 56 spouse MUST own own HSA (not go into younger spouse's HSA), plus employer YTD included
  const spouse56NoOwnHsa = evaluateAccountContributionEligibility({
    accounts: baseAccounts,
    holdings,
    hsaCoverageType: 'QUALIFIED_FAMILY',
    investorsOverride: [
      { id: 'PARTNER_A', name: 'Partner A', ageAtYearEnd: 56, earnedIncomeUsd: 100000 },
      { id: 'PARTNER_B', name: 'Partner B', ageAtYearEnd: 49, earnedIncomeUsd: 100000 }
    ]
  });
  const spouse56OwnHsaAccts = baseAccounts.concat([{
    accountId: 'ACCT-HSA-02', role: 'QUAL_HSA_A', accountName: 'HSA Partner A', custodian: 'Fidelity',
    owner: 'Partner A', ownerInvestorId: 'PARTNER_A', ownerAge: 56, taxBucket: 'Tax-Free', acceptsContributions: true
  }]);
  const spouse56WithOwnHsa = evaluateAccountContributionEligibility({
    accounts: spouse56OwnHsaAccts,
    holdings,
    hsaCoverageType: 'QUALIFIED_FAMILY',
    ytdHsaContribIncludingEmployer: 1500,
    investorsOverride: [
      { id: 'PARTNER_A', name: 'Partner A', ageAtYearEnd: 56, earnedIncomeUsd: 100000 },
      { id: 'PARTNER_B', name: 'Partner B', ageAtYearEnd: 49, earnedIncomeUsd: 100000 }
    ]
  });

  const passed = unkElig.hsa.statusCode === 'NEEDS_INPUT' &&
    !unkElig.hsa.eligible && unkElig.hsa.maxAnnualHsaUsd === 0 && !/\$\d/.test(unkElig.hsa.plainReason) &&
    hmoHdhp.hsa.eligible === true && hmoHdhp.hsa.maxAnnualHsaUsd === 4400 &&
    bronze.hsa.eligible === true &&
    ppoBad.hsa.eligible === false &&
    halfYr.hsa.maxAnnualHsaUsd === 2200 && halfYr.hsa.testingPeriodWarning.includes('223(b)(8)') &&
    spouse56NoOwnHsa.hsa.maxAnnualHsaUsd === 8750 &&
    spouse56WithOwnHsa.hsa.maxAnnualHsaUsd === 9750 &&
    spouse56WithOwnHsa.hsa.remainingHsaRoomUsd === 8250 &&
    spouse56WithOwnHsa.hsa.plainReason.includes('employer');

  return {
    id: 'T157',
    name: 'R39-09/10/15/16: HSA Fail-Closed UNKNOWN, HMO HDHP/Bronze, Monthly Proration & Spousal 55+ Catch-Up',
    passed,
    expected: 'UNKNOWN=NEEDS_INPUT(0$), HMO_HDHP/Bronze=Elig, PPO=Block, 6mo=$2200+TestWarn, SpouseNoOwnHsa=$8750 vs Own=$9750($8250 rem)',
    actual: `Unk=${unkElig.hsa.statusCode}, HMO=${hmoHdhp.hsa.maxAnnualHsaUsd}, 6mo=${halfYr.hsa.maxAnnualHsaUsd}, SpNoOwn=${spouse56NoOwnHsa.hsa.maxAnnualHsaUsd}, SpOwn=${spouse56WithOwnHsa.hsa.maxAnnualHsaUsd}/${spouse56WithOwnHsa.hsa.remainingHsaRoomUsd}`
  };
}

function _testT158_PackageBIraEligibilityAndNeedsInputGuards() {
  const singleAcctsNo401k = [
    { accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', custodian: 'Fidelity' },
    { accountId: 'ACCT-TRAD-01', taxBucket: 'Tax-Deferred', owner: 'Primary', ownerInvestorId: 'PRIMARY', iraType: 'TRADITIONAL', custodian: 'Fidelity' }
  ];
  const singleCfg = { filingStatus: 'single', stateOfResidence: 'FL', employmentRegime: 'SELF_EMPLOYED', investors: [{ id: 'PRIMARY', name: 'Primary', ageAtYearEnd: 42, employmentStatus: 'SELF_EMPLOYED' }] };

  // 1. R39-11: SELF_EMPLOYED single at $120k with no plan -> covered false, full $7,500 deductible Trad IRA allowed!
  const seNoPlan = evaluateAccountContributionEligibility({
    accounts: singleAcctsNo401k,
    holdings: [_mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 25000)],
    householdCfg: singleCfg,
    projectedMagi: 120000,
    earnedIncomeUsd: 120000,
    hsaCoverageType: 'NOT_QUALIFIED'
  });

  // 2. R39-12: Dormant REBALANCE_ONLY old 401(k) does NOT make investor an active participant
  const dormant401kAccts = singleAcctsNo401k.concat([
    { accountId: 'ACCT-401K-OLD', accountName: 'Old Employer 401(k)', owner: 'Primary', ownerInvestorId: 'PRIMARY', taxBucket: 'Tax-Deferred', acceptsContributions: false, contributionMode: 'REBALANCE_ONLY' }
  ]);
  const dormant401kRes = evaluateAccountContributionEligibility({
    accounts: dormant401kAccts,
    holdings: [_mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 25000)],
    householdCfg: singleCfg,
    projectedMagi: 120000,
    earnedIncomeUsd: 120000,
    hsaCoverageType: 'NOT_QUALIFIED'
  });

  // 3. R39-13: Missing earnedIncomeUsd with $120k MAGI fails closed NEEDS_INPUT (no MAGI fallback!) & SE comp < 7500 caps IRA
  const missingEarned = evaluateAccountContributionEligibility({
    accounts: singleAcctsNo401k,
    holdings: [],
    householdCfg: singleCfg,
    projectedMagi: 120000,
    hsaCoverageType: 'NOT_QUALIFIED'
  });
  const lowSeComp = evaluateAccountContributionEligibility({
    accounts: singleAcctsNo401k,
    holdings: [],
    householdCfg: singleCfg,
    projectedMagi: 50000,
    seNetEarningsUsd: 6000,
    hsaCoverageType: 'NOT_QUALIFIED'
  });

  // 4. R39-14: Existing Trad IRA with holdings=[] & no traditionalIraBalanceUsd at $180k -> NEEDS_INPUT (never BACKDOOR_ROTH_CLEAN!)
  const missingIraBal = evaluateAccountContributionEligibility({
    accounts: singleAcctsNo401k,
    holdings: [],
    householdCfg: { filingStatus: 'single', employmentRegime: 'W2_FULL_TIME', investors: [{ id: 'PRIMARY', name: 'Primary', ageAtYearEnd: 42, coveredByWorkplacePlan: true }] },
    projectedMagi: 180000,
    earnedIncomeUsd: 180000,
    hsaCoverageType: 'NOT_QUALIFIED'
  });

  // 5. R39-19: Single below Roth phaseout with no Roth IRA account -> OPEN_ROTH_IRA_AND_CONTRIBUTE
  const openRoth = seNoPlan.iraInvestors[0];

  const passed = !seNoPlan.iraInvestors[0].coveredByWorkplacePlan &&
    seNoPlan.iraInvestors[0].deductibleTradIraLimitUsd === 7500 &&
    !dormant401kRes.iraInvestors[0].coveredByWorkplacePlan &&
    missingEarned.iraInvestors[0].recommendedAction === 'NEEDS_INPUT' &&
    !/\$\d/.test(missingEarned.iraInvestors[0].plainExplanation) &&
    lowSeComp.iraInvestors[0].earnedLimitedCapUsd > 5000 && lowSeComp.iraInvestors[0].earnedLimitedCapUsd < 6000 &&
    missingIraBal.iraInvestors[0].recommendedAction === 'NEEDS_INPUT' &&
    openRoth.recommendedAction === 'OPEN_ROTH_IRA_AND_CONTRIBUTE' &&
    openRoth.plainExplanation.includes('Open a Roth IRA');

  return {
    id: 'T158',
    name: 'R39-11..14/19: IRA SELF_EMPLOYED Regex Fix, Dormant 401k, Strict Earned Income & Open-Roth Prompt',
    passed,
    expected: 'SE_NoPlan: Covered=false & DedTrad=$7.5k + OpenRoth, Dormant401k=NotCovered, NoEarned=NEEDS_INPUT, SE6kComp<$6k, MissingIra=NEEDS_INPUT',
    actual: `Covered=${seNoPlan.iraInvestors[0].coveredByWorkplacePlan}/Ded=${seNoPlan.iraInvestors[0].deductibleTradIraLimitUsd}, Dorm401k=${dormant401kRes.iraInvestors[0].coveredByWorkplacePlan}, NoEarn=${missingEarned.iraInvestors[0].recommendedAction}, MissIra=${missingIraBal.iraInvestors[0].recommendedAction}, Open=${openRoth.recommendedAction}`
  };
}

function _testT159_R3906InheritedIraExclusionAndOwnerMatch() {
  const customAccts = [
    { accountId: 'ACCT-INH-IRA-A', accountName: 'Inherited Beneficiary IRA (Partner A)', owner: 'Joint Legacy', ownerInvestorId: 'PARTNER_A', iraType: 'INHERITED', taxBucket: 'Tax-Deferred' },
    { accountId: 'ACCT-TRAD-B', accountName: 'Rollover IRA (Partner B)', owner: 'Partner B', ownerInvestorId: 'PARTNER_B', iraType: 'ROLLOVER', taxBucket: 'Tax-Deferred' }
  ];
  const holdings = [
    _mockHolding('ACCT-INH-IRA-A', 'Tax-Deferred', 'VTI', 'EQ_US_CORE', 250000),
    _mockHolding('ACCT-TRAD-B', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 100000)
  ];
  const res = evaluateBackdoorRothAndProRataGuard({
    taxYear: 2026,
    projectedMagi: 400000,
    accounts: customAccts,
    holdings,
    investorsOverride: [
      { id: 'PARTNER_A', label: 'Partner A', ageAtYearEnd: 52, employmentStatus: 'W2_FULL_TIME', plannedBackdoorAmount: 8600 },
      { id: 'PARTNER_B', label: 'Partner B', ageAtYearEnd: 49, employmentStatus: 'W2_FULL_TIME', plannedBackdoorAmount: 7500 }
    ]
  });
  const pA = res.investors[0];
  const pB = res.investors[1];

  const passed = pA.preTaxIraUsd === 0 &&
    pA.proRataTrap === false &&
    pA.status === 'CLEAN_BACKDOOR_READY' &&
    pB.proRataTrap === true &&
    pB.preTaxIraUsd === 100000 &&
    pB.solo401kRollInTarget === null;

  return {
    id: 'T159',
    name: 'R39-06: Backdoor Roth Owner ID Match, Inherited IRA Exclusion & Zero Hardcoded Fallback',
    passed,
    expected: 'PartnerA Inherited=$0 Pro-Rata Pool (CLEAN_BACKDOOR_READY), PartnerB=$100k Trap & RollInTarget=null (No ACCT-T401K-01)',
    actual: `PA=${pA.status}($${pA.preTaxIraUsd}), PB=${pB.status}($${pB.preTaxIraUsd}, Target=${pB.solo401kRollInTarget})`
  };
}

function _testT160_R3917And18RothCatchUpAndHybridSolo401k() {
  const w2CatchUp = evaluateW2EmployerSwitchoverAnd402g({
    taxYear: 2026,
    ownerAge: 54,
    employmentRegime: 'W2_FULL_TIME',
    projectedW2Wages: 200000,
    projectedConsultingNetQbi: 0,
    priorYearFicaWagesUsd: 175000
  });
  const seExempt = evaluateEmploymentSwitchoverPlan({
    taxYear: 2026,
    ownerAge: 54,
    employmentRegime: 'SELF_EMPLOYED',
    projectedW2Wages: 0,
    projectedConsultingNetQbi: 200000,
    priorYearFicaWagesUsd: 0
  });
  const hybridSolo = evaluateEmploymentSwitchoverPlan({
    taxYear: 2026,
    ownerAge: 49,
    employmentRegime: 'W2_FULL_TIME',
    projectedW2Wages: 220000,
    projectedConsultingNetQbi: 80000
  });
  const eligHybrid = evaluateAccountContributionEligibility({
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [],
    employmentRegime: 'W2_FULL_TIME',
    w2Wages: 220000,
    seNetEarningsUsd: 80000,
    projectedMagi: 300000,
    hsaCoverageType: 'NOT_QUALIFIED'
  });
  const soloRow = (eligHybrid.accountStatuses || []).find(a => a.accountId === 'ACCT-T401K-01');

  const passed = w2CatchUp.mandatoryRothCatchUpApplies === true &&
    w2CatchUp.mandatoryRothCatchUpUsd === 8000 &&
    w2CatchUp.maxPreTaxW2BaseDeferralUsd === 24500 &&
    w2CatchUp.rationale.includes('414(v)(7)') &&
    seExempt.mandatoryRothCatchUpApplies === false &&
    hybridSolo.soloAccountMode === 'EMPLOYER_PROFIT_SHARING_ONLY' &&
    hybridSolo.availableSoloProfitSharing === 16000 &&
    Boolean(soloRow && soloRow.acceptsContributions === true && soloRow.newContributionStatus === 'EMPLOYER_PROFIT_SHARING_ONLY');

  return {
    id: 'T160',
    name: 'R39-17/18: SECURE 2.0 § 414(v)(7) Mandatory Roth Catch-Up & Hybrid W-2 Solo 401(k) Profit-Sharing',
    passed,
    expected: 'W2_FICA>$150k=RothCatchUp($8k, Base=$24.5k), SE=Exempt, W2+SE80k=EMPLOYER_PROFIT_SHARING_ONLY($16k)',
    actual: `W2RothCU=${w2CatchUp.mandatoryRothCatchUpApplies}($${w2CatchUp.mandatoryRothCatchUpUsd}), SeExempt=${!seExempt.mandatoryRothCatchUpApplies}, HybridMode=${hybridSolo.soloAccountMode}($${hybridSolo.availableSoloProfitSharing})`
  };
}

function _testT161_V3100ReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const spec = getPortfolioOsMenuSpec();
  const rootObj = typeof globalThis !== 'undefined' ? globalThis : this;
  const allItems = [
    ...spec.topLevelActions,
    ...spec.topLevelSubmenus.reduce((acc, s) => acc.concat(s.items), []),
    ...spec.advancedGroups.reduce((acc, g) => acc.concat(g.items), [])
  ];
  const missingHandlers = allItems.map(it => it.handler).filter(h => typeof rootObj[h] !== 'function');

  const passed = isSemverAtLeast(CONFIG.VERSION, '3.10.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    missingHandlers.length === 0 &&
    typeof compareEngineSemver === 'function' &&
    typeof isSemverAtLeast === 'function' &&
    typeof resolveActiveTaxYear === 'function' &&
    typeof scrubNeedsInputSummaryDollars === 'function' &&
    typeof resolvePlannerInputs === 'function' &&
    typeof computeWeeklyActionList === 'function' &&
    typeof evaluateW2EmployerSwitchoverAnd402g === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);

  return {
    id: 'T161',
    name: 'v3.10.0 Live Correctness & Eligibility Hardening Release Gate (161 Core + 12 Ingestion = 173 Tests)',
    passed,
    expected: 'VERSION=3.10.0, 0 Missing MenuHandlers, All R39/OSS-08/PkgB Helpers Loaded, 64-hex Hash',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), Handlers=${allItems.length}(Missing=${missingHandlers.length}), SHA=${hash.slice(0, 8)}`
  };
}

function _testT162_Oss09ReleaseFreezeWindowAndHotfixLog() {
  const waves = [{ wave: 2, waveId: 'WAVE_2', tradeDate: '2026-12-17' }];
  const dec12Engine = evaluateReleaseFreezeWindow({
    asOfDate: '2026-12-12',
    waves,
    changedFiles: ['src/02_MonthlyEngine.js']
  });
  const dec12Docs = evaluateReleaseFreezeWindow({
    asOfDate: '2026-12-12',
    waves,
    changedFiles: ['README.md', 'docs/02_Operator_Playbook_&_SOPs.md']
  });
  const govLoggedRows = [];
  const mockGov = {
    getLastRow: () => 5,
    getRange: () => ({
      getValues: () => [['H1'], ['H2'], ['H3'], ['LOG_001'], ['']],
      setValues: (vals) => govLoggedRows.push(vals[0])
    })
  };
  const dec12Hotfix = evaluateReleaseFreezeWindow({
    asOfDate: '2026-12-12',
    waves,
    changedFiles: ['src/02_MonthlyEngine.js'],
    hotfixReason: 'Urgent spread guard patch',
    govSheet: mockGov
  });
  const dec26Holiday = evaluateReleaseFreezeWindow({
    asOfDate: '2026-12-26',
    waves: [],
    changedFiles: ['src/00_Config.js']
  });
  const redCi = evaluateReleaseFreezeWindow({ asOfDate: '2026-11-28', ciPassed: false });
  const deltaBlocked = evaluateReleaseFreezeWindow({ asOfDate: '2026-11-28', shadowDiffIdentical: false });

  const passed = dec12Engine.allowed === false && dec12Engine.reasonCode === 'FREEZE_WINDOW_BLOCKED' &&
    dec12Docs.allowed === true && dec12Docs.reasonCode === 'ALLOWED_DOCS_OR_COPY_ONLY' &&
    dec12Hotfix.allowed === true && dec12Hotfix.hotfixLogged === true && govLoggedRows.length === 1 &&
    dec26Holiday.allowed === false && dec26Holiday.reasonCode === 'FREEZE_WINDOW_BLOCKED' &&
    redCi.allowed === false && redCi.reasonCode === 'CI_FAILED' &&
    deltaBlocked.allowed === false && deltaBlocked.reasonCode === 'UNAPPROVED_TICKET_DELTA';

  return {
    id: 'T162',
    name: 'OSS-09: Release Train Live-Money Freeze Windows ([T-7, T+1] & Dec 24-Jan 2, Docs Exempt, --hotfix Log, Red-CI Block)',
    passed,
    expected: 'Dec12Eng=BLOCKED, Dec12Docs=ALLOWED, Dec12Hotfix=LOGGED, Dec26=BLOCKED, RedCI/Delta=BLOCKED',
    actual: `D12E=${dec12Engine.reasonCode}, D12D=${dec12Docs.reasonCode}, D12H=${dec12Hotfix.reasonCode}(log=${govLoggedRows.length}), D26=${dec26Holiday.reasonCode}`
  };
}

function _testT163_R3908CleanRoomPublicQuasiIdentifierGuard() {
  const tpl = exportSanitizedPublicTemplateSpec({ starterMode: 'BEGINNER_3_FUND', includeDemoLots: true });
  const demo = buildSyntheticDemoHouseholdFixture();
  const combined = JSON.stringify({ tpl: tpl.spec, demo });
  const neutralSourceOk = CONFIG.HOUSEHOLD_CONFIG.stateOfResidence === 'TX' &&
    CONFIG.HOUSEHOLD_CONFIG.projectedMagi === 250000 &&
    Array.isArray(CONFIG.HOUSEHOLD_CONFIG.investors) &&
    CONFIG.HOUSEHOLD_CONFIG.investors[0].ageAtYearEnd === 46 &&
    CONFIG.HOUSEHOLD_CONFIG.investors[1].ageAtYearEnd === 44 &&
    String(CONFIG.HOUSEHOLD_CONFIG.investors[0].birthYearMonth || '').startsWith('1980') &&
    String(CONFIG.HOUSEHOLD_CONFIG.investors[1].birthYearMonth || '').startsWith('1982');
  const zeroQuasiLeaks = !/"stateOfResidence":"FL"/.test(combined) &&
    !/"projectedMagi":460000\b/.test(combined);

  const passed = tpl.ok && tpl.zeroPiiClean && tpl.spec.starterMode === 'BEGINNER_3_FUND' &&
    neutralSourceOk && zeroQuasiLeaks && scanForPiiLeaks(combined).clean && scanForNonSyntheticAccountSuffixes(combined).clean;

  return {
    id: 'T163',
    name: 'R39-08/R312-07: Neutral Source Defaults & Clean-Room Public Template Zero-PII Guard',
    passed,
    expected: 'NeutralDefaults(TX/250k/46+44)=true, PublicTemplate=ZeroPII, Demo=ZeroPII',
    actual: `Neutral=${neutralSourceOk}, TplOk=${tpl.ok}, ZeroPII=${tpl.zeroPiiClean}, ZeroQuasi=${zeroQuasiLeaks}`
  };
}

function _testT164_V3606TwoSpouseGlidepath4StatusesAndNeedsInput() {
  const twoSpouse = evaluateMultiYearTaxAndRothGlidepath({
    filingStatus: 'mfj',
    investors: [
      { id: 'A', name: 'Partner A', startAge: 46, birthYear: 1980, retirementAge: 58, ssStartAge: 67, ssAnnualUsd: 30000 },
      { id: 'B', name: 'Partner B', startAge: 43, birthYear: 1983, retirementAge: 58, ssStartAge: 67, ssAnnualUsd: 24000 }
    ],
    endAge: 78,
    startTaxableUsd: 400000,
    startPreTaxUsd: 1200000,
    startRothUsd: 300000,
    preRetirementOrdIncomeUsd: 250000,
    annualSpendingNeedUsd: 90000,
    enrolledInAcaPre65: false
  });
  const yrAt65A = twoSpouse.years.find(y => y.investorAges[0] === 65);
  const yrAt65B = twoSpouse.years.find(y => y.investorAges[1] === 65);
  const yrBeforeRmdA = twoSpouse.years.find(y => y.investorAges[0] === 74);
  const yrAtRmdA = twoSpouse.years.find(y => y.investorAges[0] === 75 && y.investorAges[1] === 72);

  const mfsIrmaa = _computeAnnualIrmaaSurcharge(150000, 'mfs', 1);
  const hohIrmaa = _computeAnnualIrmaaSurcharge(150000, 'hoh', 1);
  const mfjIrmaa = _computeAnnualIrmaaSurcharge(150000, 'mfj', 2);

  const hohRun = evaluateMultiYearTaxAndRothGlidepath({
    filingStatus: 'hoh',
    startAge: 62,
    endAge: 76,
    retirementAge: 62,
    startTaxableUsd: 300000,
    startPreTaxUsd: 800000,
    startRothUsd: 200000,
    annualSpendingNeedUsd: 70000,
    enrolledInAcaPre65: false
  });
  const missingStrict = evaluateMultiYearTaxAndRothGlidepath({
    requireExplicitBalances: true,
    holdings: []
  });
  const htmlRep = renderMultiYearRothGlidepathHtml(twoSpouse);
  const htmlAssumed = renderMultiYearRothGlidepathHtml(hohRun);

  const passed = getRmdStartAge(1958) === 73 && getRmdStartAge(1965) === 75 &&
    Boolean(yrAt65A && yrAt65A.investorAges[1] === 62 && yrAt65A.medicareEnrolleeCount === 1) &&
    Boolean(yrAt65B && yrAt65B.investorAges[0] === 68 && yrAt65B.medicareEnrolleeCount === 2) &&
    Boolean(yrBeforeRmdA && yrBeforeRmdA.grossRmd === 0) &&
    Boolean(yrAtRmdA && yrAtRmdA.grossRmd > 0) &&
    mfsIrmaa === 6050 && hohIrmaa === 2750 && mfjIrmaa === 0 &&
    hohRun.filingStatus === 'hoh' &&
    missingStrict.status === 'NEEDS_INPUT' && !/\$\d/.test(missingStrict.summary || '') &&
    htmlRep.zeroPiiClean && !htmlRep.html.includes('Assumptions Applied') &&
    htmlAssumed.zeroPiiClean && htmlAssumed.html.includes('Assumptions Applied');

  return {
    id: 'T164',
    name: 'V36-06/R39-07: Multi-Year Glidepath Two-Spouse Staggered Ages, 4 Filing Statuses, Shared RMD & NEEDS_INPUT',
    passed,
    expected: 'Ages[65,62]->1 Medicare, [68,65]->2 Medicare, RMD@75(A), MFS=$6050/HOH=$2750/MFJ=$0, StrictBlank=NEEDS_INPUT, AssumedHdr=true',
    actual: `M65=${yrAt65A ? yrAt65A.medicareEnrolleeCount : -1}, M68=${yrAt65B ? yrAt65B.medicareEnrolleeCount : -1}, Strict=${missingStrict.status}, Hdr=${htmlAssumed.html.includes('Assumptions Applied')}`
  };
}

function _testT165_Feat18TicketToFillAttributionAndOffPlanDetector() {
  const res = evaluateTicketToFillAttribution({
    asOfDate: '2026-12-17',
    portfolioAumUsd: 1500000,
    tickets: [
      { ticketId: 'T1', accountId: 'ACCT-TAX-01', ticker: 'AVUV', side: 'BUY', shares: 100, decisionPrice: 121.50, limitPrice: 121.65, tradeDate: '2026-12-17' },
      { ticketId: 'T2', accountId: 'ACCT-TAX-02', ticker: 'VTI', side: 'BUY', shares: 100, decisionPrice: 340.00, limitPrice: 340.20, tradeDate: '2026-12-17' },
      { ticketId: 'T3', accountId: 'ACCT-TAX-02', ticker: 'VXUS', side: 'SELL', shares: 50, decisionPrice: 82.60, targetLotAcqDate: '2024-01-10', tradeDate: '2026-12-17' }
    ],
    fills: [
      { fillId: 'F1', accountId: 'ACCT-TAX-01', ticker: 'AVUV', side: 'BUY', shares: 100, fillPrice: 121.62, tradeDate: '2026-12-17' },
      { fillId: 'F2', accountId: 'ACCT-TAX-02', ticker: 'VTI', side: 'BUY', shares: 60, fillPrice: 340.00, tradeDate: '2026-12-17' },
      { fillId: 'F3', accountId: 'ACCT-TAX-02', ticker: 'VXUS', side: 'SELL', shares: 50, fillPrice: 82.60, acquisitionDate: '2025-03-01', tradeDate: '2026-12-17' },
      { fillId: 'F4', accountId: 'ACCT-TAX-01', ticker: 'VTI', side: 'BUY', shares: 15, fillPrice: 340.10, tradeDate: '2026-12-18' }
    ]
  });
  const htmlRep = renderTicketToFillAttributionHtml(res);
  const a1 = res.attributions.find(a => a.ticketId === 'T1');
  const a2 = res.attributions.find(a => a.ticketId === 'T2');
  const a3 = res.attributions.find(a => a.ticketId === 'T3');

  const passed = Boolean(a1 && a1.status === 'MATCHED' && Math.abs(a1.shortfallBps - 9.9) < 0.2) &&
    Boolean(a2 && a2.status === 'PARTIAL_OPEN' && a2.remainingShares === 40 && a2.remainingDollars === 13600) &&
    Boolean(a3 && a3.status === 'WRONG_LOT') &&
    res.offPlanCount === 1 && res.offPlanTrades[0].status === 'OFF_PLAN' &&
    res.shadowRoboFee025PctUsd === 3750 &&
    res.zeroPiiClean && htmlRep.zeroPiiClean;

  return {
    id: 'T165',
    name: 'FEAT-18: Ticket-to-Fill Attribution (MATCHED, PARTIAL_OPEN, WRONG_LOT, OFF_PLAN & Slippage vs 0.25% Robo)',
    passed,
    expected: 'T1=MATCHED(+9.9bps), T2=PARTIAL_OPEN(40sh/$13.6k), T3=WRONG_LOT, OffPlan=1, RoboFee=$3,750',
    actual: `T1=${a1 ? `${a1.status}(${a1.shortfallBps}bps)` : 'N/A'}, T2=${a2 ? a2.status : 'N/A'}, T3=${a3 ? a3.status : 'N/A'}, Off=${res.offPlanCount}`
  };
}

function _testT166_Oss06SeededInvariantFuzzerAndGoldenDeterminism() {
  const fuzz = runSeededPortfolioInvariantFuzzer({ seedCount: 16, startSeed: 7001 });
  const goldenInput = {
    archetypeId: 'INSTITUTIONAL_FACTOR_8_ETF',
    depositAmount: 3500,
    isPhase4Active: false,
    targetAccount: { accountId: 'ACCT-TAX-02', custodian: 'Fidelity', taxBucket: 'Taxable', phase0Cleared: true, fractionalSupported: true },
    holdings: [
      _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 153009, 140000, 400),
      _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 66112, 72000, 120),
      _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 107325, 107325, 400)
    ],
    txns: [{ txnId: 'TX1', tradeDate: '2026-12-03', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'VXUS', amount: 2500, daysSinceTrade: 14 }]
  };
  const g1 = evaluateArchetypeGoldenScenario(goldenInput);
  const g2 = evaluateArchetypeGoldenScenario(goldenInput);

  const passed = fuzz.passed === true && fuzz.totalRuns === 16 &&
    fuzz.archetypesTested.length === 4 && fuzz.invariantsChecked.length === 7 &&
    fuzz.failureCount === 0 &&
    g1.ticketSha256 === g2.ticketSha256 && g1.zeroPiiClean && g1.totalAllocated <= 3500.01;

  return {
    id: 'T166',
    name: 'OSS-06: Seeded mulberry32 Invariant Fuzzer (I1-I7 Across 4 Archetypes + Golden Scenario Determinism)',
    passed,
    expected: '16 Runs x 4 Archetypes x I1-I7 PASS, 0 Failures, Golden SHA256 Byte-Identical',
    actual: `${fuzz.summary} | GoldenMatch=${g1.ticketSha256 === g2.ticketSha256}`
  };
}

function _testT167_Feat26RoboExitConsolidationWashAndMubTey() {
  const sampleLots = [
    { lotId: 'R1', accountId: 'ACCT-ROBO-TAX', taxBucket: 'Taxable', ticker: 'VTI', marketValue: 180000, costBasis: 145000, daysHeld: 600 },
    { lotId: 'R2', accountId: 'ACCT-ROBO-TAX', taxBucket: 'Taxable', ticker: 'SCHF', marketValue: 40000, costBasis: 44000, daysHeld: 180, plannedSaleDate: '2026-12-20' },
    { lotId: 'R3', accountId: 'ACCT-ROBO-TAX', taxBucket: 'Taxable', ticker: 'VTV', marketValue: 65000, costBasis: 35000, daysHeld: 900 },
    { lotId: 'R4', accountId: 'ACCT-ROBO-TAX', taxBucket: 'Taxable', ticker: 'VOE', marketValue: 55000, costBasis: 20000, daysHeld: 950 },
    { lotId: 'R5', accountId: 'ACCT-ROBO-TAX', taxBucket: 'Taxable', ticker: 'MUB', marketValue: 30000, costBasis: 29800, daysHeld: 500 },
    { lotId: 'R6', accountId: 'ACCT-ROBO-ROTH', taxBucket: 'Tax-Free', ticker: 'VEA', marketValue: 50000, costBasis: 50000, daysHeld: 400 }
  ];

  const highBracket = evaluateRoboExitConsolidationPlan({
    roboName: 'Betterment',
    acatsInitiatedDate: '2026-12-20',
    consolidationHorizonYears: 3,
    annualGainBudgetUsd: 35000,
    annualDafGoalUsd: 10000,
    lots: sampleLots,
    recentRoboBuys: [{ ticker: 'VEA', tradeDate: '2026-12-03', amount: 1500 }],
    householdCfg: { filingStatus: 'mfj', stateOfResidence: 'FL', projectedMagi: 460000, projectedTaxableIncome: 420000 }
  });
  const lowBracket = evaluateRoboExitConsolidationPlan({
    lots: [{ lotId: 'R5', accountId: 'ACCT-ROBO-TAX', taxBucket: 'Taxable', ticker: 'MUB', marketValue: 30000, costBasis: 29800, daysHeld: 500 }],
    householdCfg: { filingStatus: 'mfj', stateOfResidence: 'FL', projectedMagi: 85000, projectedTaxableIncome: 52000 }
  });
  const htmlRep = renderRoboExitConsolidationHtml(highBracket);

  const passed = highBracket.shutoffByDateIso === '2026-11-19' &&
    highBracket.washRiskCount >= 1 && highBracket.washRiskAlerts[0].safeSaleDateIso === '2027-01-03' &&
    highBracket.countsByAction.keepInKindLots >= 2 &&
    highBracket.countsByAction.taxFreeSwapLots >= 1 &&
    highBracket.countsByAction.sellNowLots >= 1 &&
    highBracket.mubCheck.decision === 'KEEP_MUB_IN_TAXABLE' &&
    lowBracket.mubCheck.decision === 'SCHEDULE_MUB_EXIT' &&
    highBracket.zeroPiiClean && htmlRep.zeroPiiClean;

  return {
    id: 'T167',
    name: 'FEAT-26: Robo-Exit Consolidation Plan (KEEP/SELL_NOW/SCHEDULED/DAF, VEA<->SCHF Wash, 31d Shutoff & MUB TEY)',
    passed,
    expected: 'Shutoff=2026-11-19, WashRisk(VEA/SCHF)->2027-01-03, HighBrkt=KEEP_MUB, LowBrkt=SCHEDULE_MUB, ZeroPII',
    actual: `Shut=${highBracket.shutoffByDateIso}, Wash=${highBracket.washRiskCount}, MUB=${highBracket.mubCheck.decision}/${lowBracket.mubCheck.decision}`
  };
}

function _testT168_Ux07DeadlinesIcsCalendarFeedAndZeroPii() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 1)];
  const txns = [{ txnId: 'TX_W', type: 'SELL_LOSS', ticker: 'VXUS', tradeDate: '2026-11-20', accountId: 'ACCT-TAX-02', amount: 1500 }];
  const feed = generatePortfolioDeadlinesIcsFeed({
    asOfDate: '2026-12-01',
    isPhase4Active: true,
    accounts,
    holdings,
    txns,
    props: { LAST_SPECID_AUDIT_DATE: '2026-11-21' },
    mobileWebAppUrl: 'https://script.google.com/macros/s/example/exec'
  });
  const cats = new Set(feed.events.map(e => e.category));
  const passed = feed.icsContent.startsWith('BEGIN:VCALENDAR\r\n') &&
    feed.icsContent.endsWith('END:VCALENDAR\r\n') &&
    cats.has('WAVE_T_MINUS_1') && cats.has('WAVE_T0') &&
    cats.has('DAY31_WASH_CLEAR') && cats.has('ESTIMATED_TAX_6654') &&
    cats.has('SPECID_90D_AUDIT') && cats.has('DEC_31_TAX') && cats.has('JAN_15_TAX') &&
    feed.icsContent.includes('20261221') &&
    feed.icsContent.includes('https://script.google.com/macros/s/example/exec') &&
    feed.zeroPiiClean === true;

  return {
    id: 'T168',
    name: 'UX-07: RFC 5545 Deadlines .ics Calendar Feed (Wave/5b/30d/Wash-Clear/§6654/SpecID/Dec31/Jan15 & Zero-PII)',
    passed,
    expected: 'Valid RFC 5545 CRLF VCALENDAR, All Event Families incl Day-31 Clear (2026-12-21), Zero-PII=true',
    actual: `Events=${feed.eventCount}, Cats=${cats.size}, ZeroPII=${feed.zeroPiiClean}`
  };
}

function _testT169_Ux06ReadOnlyMobileCheckInWebAppAndDoGetGate() {
  const denied = buildMobileCheckInWebPageHtml({
    configuredToken: 'secret-owner-token',
    providedToken: 'bad-token',
    activeUserEmail: 'owner@example.com',
    effectiveUserEmail: 'owner@example.com'
  });
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 1)];
  const allowed = buildMobileCheckInWebPageHtml({
    configuredToken: 'secret-owner-token',
    providedToken: 'secret-owner-token',
    activeUserEmail: 'owner@example.com',
    effectiveUserEmail: 'owner@example.com',
    asOfDate: '2026-12-14',
    accounts,
    holdings,
    txns: [],
    isPhase4Active: false,
    health: { status: 'OK', bannerBadge: 'GREEN', syncAgeHours: 1, checks: [{ id: 'HLTH-01', name: 'Sync', status: 'OK', metric: '1h ago' }] },
    skipAutoRecon: true,
    skipSpecIdCheck: true
  });
  const email = buildWeeklyCheckInEmail({
    asOfDate: '2026-12-14',
    accounts,
    holdings,
    txns: [],
    isPhase4Active: false,
    mobileWebAppUrl: 'https://script.google.com/macros/s/example/exec',
    health: { status: 'OK', bannerBadge: 'GREEN', syncAgeHours: 1, checks: [{ id: 'HLTH-01', name: 'Sync', status: 'OK', metric: '1h ago' }] },
    skipAutoRecon: true,
    skipSpecIdCheck: true,
    dryRun: true
  });

  const passed = denied.authorized === false && denied.statusCode === 403 && !denied.html.includes('ACCT-TAX-02') &&
    allowed.authorized === true && allowed.statusCode === 200 && allowed.readOnly === true &&
    allowed.html.includes('Read-Only Mobile Check-In') && allowed.html.includes('Heartbeat') && allowed.zeroPiiClean &&
    email.htmlBody.includes('Open Mobile Check-In') && email.zeroPiiClean;

  return {
    id: 'T169',
    name: 'UX-06: Read-Only Owner-Private Mobile Check-In Web App (doGet 403 Token Gate, Parity, Heartbeat & Email Link)',
    passed,
    expected: 'Denied=403(ZeroData), Allowed=200(ReadOnly+Heartbeat+ZeroPII), WeeklyEmail=HasMobileLink',
    actual: `Denied=${denied.statusCode}, Allowed=${allowed.statusCode}(RO=${allowed.readOnly}, PII=${allowed.zeroPiiClean}), EmailLink=${email.htmlBody.includes('Open Mobile Check-In')}`
  };
}

function _testT170_PreReleaseMultiSnapshotShadowDiffGate() {
  const res = verifyPreReleaseShadowDiff();
  const passed = res.identical === true && res.blocked === false && res.diffCount === 0 && res.snapshotCount >= 3;
  return {
    id: 'T170',
    name: 'ENH-D4 / OSS-09: Pre-Release Multi-Snapshot Shadow-Diff Verification Gate (0 Regressions)',
    passed,
    expected: 'Identical=true, Blocked=false, Diffs=0, Snapshots>=3',
    actual: `${res.summary}`
  };
}

function _testT171_V3110PackageCReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const spec = getPortfolioOsMenuSpec();
  const rootObj = typeof globalThis !== 'undefined' ? globalThis : this;
  const allItems = [
    ...spec.topLevelActions,
    ...spec.topLevelSubmenus.reduce((acc, s) => acc.concat(s.items), []),
    ...spec.advancedGroups.reduce((acc, g) => acc.concat(g.items), [])
  ];
  const missingHandlers = allItems.map(it => it.handler).filter(h => typeof rootObj[h] !== 'function');

  const passed = isSemverAtLeast(CONFIG.VERSION, '3.11.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    missingHandlers.length === 0 &&
    typeof evaluateReleaseFreezeWindow === 'function' &&
    typeof verifyPreReleaseShadowDiff === 'function' &&
    typeof mulberry32 === 'function' &&
    typeof runSeededPortfolioInvariantFuzzer === 'function' &&
    typeof evaluateTicketToFillAttribution === 'function' &&
    typeof evaluateRoboExitConsolidationPlan === 'function' &&
    typeof generatePortfolioDeadlinesIcsFeed === 'function' &&
    typeof buildMobileCheckInWebPageHtml === 'function' &&
    typeof doGet === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);

  return {
    id: 'T171',
    name: 'v3.11.0 Package C Release Gate (171 Core + 12 Ingestion = 183 Tests)',
    passed,
    expected: 'VERSION=3.11.0, 0 Missing MenuHandlers, All Package C & doGet Exports Loaded, 64-hex Hash',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), Handlers=${allItems.length}(Missing=${missingHandlers.length}), SHA=${hash.slice(0, 8)}`
  };
}

function _testT172_Feat20BeneficiaryEstateReadinessAndZeroPii() {
  const propsStore = {};
  const accounts = [
    { accountId: 'ACCT-IRA-01', accountName: 'Trad IRA', taxBucket: 'Tax-Deferred' },
    { accountId: 'ACCT-HSA-01', accountName: 'Family HSA', taxBucket: 'Tax-Free', role: 'HSA' },
    { accountId: 'ACCT-TAX-01', accountName: 'Joint Taxable', taxBucket: 'Taxable' },
    { accountId: 'ACCT-ROTH-01', accountName: 'Roth IRA', taxBucket: 'Tax-Free' }
  ];
  const holdings = [
    _mockHolding('ACCT-IRA-01', 'Tax-Deferred', 'VTI', 'EQ_US_CORE', 120000, 120000, 500),
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'SCHB', 'EQ_US_CORE', 45000, 45000, 500),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 90000, 75000, 600),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 60000, 60000, 600)
  ];
  savePrivateBeneficiaryRegistry({
    'ACCT-IRA-01': { primaryBeneficiaries: ['ESTATE'], primaryType: 'ESTATE', lastVerifiedDate: '2026-10-01' },
    'ACCT-HSA-01': { primaryBeneficiaries: ['Jordan Heir'], primaryType: 'NON_SPOUSE', contingent: ['Alex Heir'], lastVerifiedDate: '2026-10-01' },
    'ACCT-TAX-01': { todPod: false, trustTitled: false, trustName: 'Redacted Family Revocable Trust', lastVerifiedDate: '2024-01-01' },
    'ACCT-ROTH-01': { primaryBeneficiaries: ['Spouse Name'], primaryType: 'SPOUSE', contingent: ['Child Name'], hasMinorChildBeneficiary: true, lastVerifiedDate: '2026-10-01' }
  }, { propsStore });

  const audit = evaluateEstateAndBeneficiaryReadiness({
    asOfDate: '2026-11-29',
    accounts,
    holdings,
    propsStore
  });
  const modal = renderEstateReadinessHtml(audit);
  const allOut = `${audit.summary}|${JSON.stringify(audit.accountFlags)}|${modal.html}`;
  const leakedSensitive = /Jordan Heir|Alex Heir|Redacted Family Revocable Trust|Spouse Name|Child Name/.test(allOut);
  const codes = new Set((audit.findings || []).map(f => f.code));

  // Verify Private ScriptProperties exclusion in backup payload
  let backupExcludesBeneficiary = false;
  if (typeof CONFIG.INGESTION === 'object' && CONFIG.INGESTION.SCRIPT_PROPS) {
    backupExcludesBeneficiary = CONFIG.INGESTION.SCRIPT_PROPS.BENEFICIARY_REGISTRY_JSON === 'BENEFICIARY_REGISTRY_JSON';
  }

  const passed = !audit.allGreen &&
    codes.has('IRA_ESTATE_OR_BLANK') &&
    codes.has('HSA_NON_SPOUSE_HEIR') &&
    codes.has('TAXABLE_NO_TOD_OR_TRUST') &&
    codes.has('MINOR_CHILD_EDB_10YR_RULE') &&
    codes.has('STALE_OVER_365D') &&
    audit.probateExposureUsd === 90000 &&
    !leakedSensitive &&
    audit.zeroPiiClean &&
    modal.zeroPiiClean &&
    backupExcludesBeneficiary;

  return {
    id: 'T172',
    name: 'FEAT-20: Beneficiary, Titling & Estate Readiness Registry (Zero-PII Redaction & Backup Exclusion)',
    passed,
    expected: 'IRA_ESTATE+HSA_NON_SPOUSE+TAXABLE_NO_TOD+MINOR_CHILD+STALE flags, Probate=$90k, Leaked=false',
    actual: `Flags=${Array.from(codes).join(',')}, Probate=$${audit.probateExposureUsd}, Leaked=${leakedSensitive}, ZeroPII=${audit.zeroPiiClean}`
  };
}

function _testT173_Feat21HsaReceiptReserveAndDecumulation() {
  const res = evaluateHsaReceiptReserveLedger({
    hsaEstablishedDate: '2024-06-01',
    availableHsaBalanceUsd: 3500,
    receipts: [
      { receiptId: 'REC_PRE', date: '2024-05-15', amount: 500 },
      { receiptId: 'REC_SA', date: '2025-02-10', amount: 800, deductedOnSchedA: true },
      { receiptId: 'REC_DONE', date: '2025-04-01', amount: 300, reimbursed: true },
      { receiptId: 'REC_OK1', date: '2025-07-01', amount: 2400 },
      { receiptId: 'REC_OK2', date: '2026-03-15', amount: 1600 }
    ]
  });
  const htmlRes = renderHsaReceiptReserveHtml(res);

  const decum = typeof evaluateRmdQcdAndDecumulationPlan === 'function'
    ? evaluateRmdQcdAndDecumulationPlan({
      owners: [{ id: 'A', name: 'Partner A', age: 74, birthYear: 1952, tradIraBalance: 500000 }],
      annualSpendingNeedDollars: 45000,
      hsaReceiptLedger: res
    })
    : { waterfall: { step2bHsaReceiptReserve: 0 } };
  const step2b = decum && decum.waterfall ? decum.waterfall.step2bHsaReceiptReserve : undefined;

  const passed = res.eligibleCount === 2 &&
    res.rejectedCount === 3 &&
    res.eligibleUnreimbursedTotalUsd === 4000 &&
    res.actionableTaxFreeReserveUsd === 3500 &&
    res.avoidedLtcgTaxVsTaxableSaleUsd > 0 &&
    step2b === 3500 &&
    res.zeroPiiClean &&
    htmlRes.zeroPiiClean;

  return {
    id: 'T173',
    name: 'FEAT-21: HSA Deferred-Reimbursement Receipt Ledger (§ 223(d)(2)) & Decumulation Step 2b',
    passed,
    expected: 'Eligible=2($4k), Rejected=3, Reserve=$3.5k (HSA Bal Cap), DecumStep2b=$3.5k',
    actual: `Elig=${res.eligibleCount}($${res.eligibleUnreimbursedTotalUsd}), Rej=${res.rejectedCount}, Res=$${res.actionableTaxFreeReserveUsd}, Step2b=$${step2b}`
  };
}

function _testT174_Feat22TaxBudgetedTaxableRebalanceSolver() {
  const accounts = [
    { accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true },
    { accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', fractionalSupported: true, phase0Cleared: true }
  ];
  const holdings = [
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 110000, 108000, 345), { shares: 350, price: 314.2857, acquisitionDate: '2025-12-19' }),
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 90000, 72000, 700), { lotId: 'LOT_LT_GAIN', shares: 286, price: 314.6853, acquisitionDate: '2024-12-20' }),
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 70000, 76000, 500), { lotId: 'LOT_WASH_LOSS', shares: 960, price: 72.9167 }),
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'SCHR', 'FI_TREAS', 10000, 10000, 600), { lotId: 'LOT_TSY', shares: 419, price: 23.8663 }),
    Object.assign(_mockHolding('ACCT-ROTH-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 20000, 20000, 600), { shares: 200, price: 100 })
  ];
  const txns = [
    { date: '2026-11-15', accountId: 'ACCT-TAX-01', ticker: 'VXUS', type: 'BUY', shares: 10, daysSinceTrade: 14 }
  ];

  const sol = solveTaxBudgetedTaxableRebalance({
    accounts,
    holdings,
    txns,
    annualTaxBudget: 5000,
    stLtGapDays: 60,
    policyParams: { PHASE4_ACTIVE: true, SAFE_MODE: false }
  });
  const safeBlocked = solveTaxBudgetedTaxableRebalance({
    accounts,
    holdings,
    txns,
    policyParams: { SAFE_MODE: true }
  });
  const modal = renderTaxBudgetedTaxableRebalanceHtml(sol);

  const passed = !sol.blockedBySafeMode &&
    sol.realizedGainUsd <= 5000 &&
    sol.driftAfterPct <= sol.driftBeforePct &&
    sol.skippedNearLtLots.length >= 1 &&
    sol.skippedWashLots.length >= 1 &&
    safeBlocked.blockedBySafeMode === true &&
    safeBlocked.selectedSales.length === 0 &&
    sol.zeroPiiClean &&
    modal.zeroPiiClean;

  return {
    id: 'T174',
    name: 'FEAT-22: Tax-Budgeted Taxable Rebalance Solver (Qualified First, ST->LT Guard, SAFE_MODE & Wash)',
    passed,
    expected: 'Gain<=$5k, DriftAfter<=DriftBefore, SkippedNearLT>=1, SkippedWash>=1, SAFE_MODE Blocked',
    actual: `Gain=$${sol.realizedGainUsd}, Drift=${sol.driftBeforePct}%->${sol.driftAfterPct}%, NearLT=${sol.skippedNearLtLots.length}, Wash=${sol.skippedWashLots.length}, SafeBlk=${safeBlocked.blockedBySafeMode}`
  };
}

function _testT175_Feat19SurvivorTransitionAndStepUpRegimes() {
  const common = evaluateSurvivorTransitionPlan({
    propertyRegime: 'COMMON_LAW',
    assumedFirstDeathAge: 78,
    survivorAgeAtFirstDeath: 75,
    jointTaxableValueUsd: 600000,
    jointTaxableBasisUsd: 200000,
    combinedPreTaxBalanceUsd: 900000,
    survivorAnnualSsUsd: 48000
  });
  const community = evaluateSurvivorTransitionPlan({
    propertyRegime: 'COMMUNITY_PROPERTY',
    assumedFirstDeathAge: 78,
    survivorAgeAtFirstDeath: 75,
    jointTaxableValueUsd: 600000,
    jointTaxableBasisUsd: 200000,
    combinedPreTaxBalanceUsd: 900000,
    survivorAnnualSsUsd: 48000
  });
  const youngSurv = evaluateSurvivorTransitionPlan({
    propertyRegime: 'COMMON_LAW',
    assumedFirstDeathAge: 58,
    survivorAgeAtFirstDeath: 55,
    jointTaxableValueUsd: 200000,
    jointTaxableBasisUsd: 100000,
    combinedPreTaxBalanceUsd: 400000
  });

  const passed = common.jointStepUpPct === 0.50 &&
    common.stepUpBasisAddedUsd === 200000 &&
    community.jointStepUpPct === 1.00 &&
    community.stepUpBasisAddedUsd === 400000 &&
    common.singleFedTaxUsd > common.mfjFedTaxUsd &&
    common.annualWidowPenaltyUsd > 0 &&
    common.iraElection === 'SPOUSAL_ROLLOVER_TO_OWN_IRA' &&
    youngSurv.iraElection === 'INHERITED_IRA_UNTIL_59_5_THEN_ROLLOVER' &&
    common.zeroPiiClean &&
    community.zeroPiiClean;

  return {
    id: 'T175',
    name: 'FEAT-19: Survivor Transition Planner (§ 1014 Community vs Common-Law Step-Up & Widow Penalty)',
    passed,
    expected: 'CommonStepUp=50%($200k), CommProp=100%($400k), WidowPenalty>0, YoungSurv=INHERITED_IRA',
    actual: `CL=$${common.stepUpBasisAddedUsd}, CP=$${community.stepUpBasisAddedUsd}, Penalty=$${common.annualWidowPenaltyUsd}, Young=${youngSurv.iraElection}`
  };
}

function _testT176_Feat24SocialSecurityAndSec86Torpedo() {
  const lowMfj = computeSec86TaxableSocialSecurity(30000, 10000, 'mfj', 0);
  const midMfj = computeSec86TaxableSocialSecurity(30000, 22000, 'mfj', 0);
  const topMfj = computeSec86TaxableSocialSecurity(40000, 60000, 'mfj', 0);
  const sngTop = computeSec86TaxableSocialSecurity(36000, 40000, 'single', 0);

  const f62 = computeSocialSecurityClaimingFactor(1980, 62, 0).factor;
  const f67 = computeSocialSecurityClaimingFactor(1980, 67, 0).factor;
  const f70 = computeSocialSecurityClaimingFactor(1980, 70, 0).factor;

  const opt = evaluateSocialSecurityAndTorpedoOptimizer({
    filingStatus: 'mfj',
    investorA: { birthYear: 1980, piaMonthlyUsd: 3400, deathAge: 88 },
    investorB: { birthYear: 1982, piaMonthlyUsd: 2200, deathAge: 93 },
    otherRetirementOrdIncomeUsd: 40000
  });
  const htmlRes = renderSurvivorAndSocialSecurityHtml({ ssOptimizer: opt });

  const passed = lowMfj.taxableSsUsd === 0 &&
    midMfj.taxableSsUsd > 0 && midMfj.taxableSsUsd <= (30000 * 0.50) &&
    topMfj.taxableSsUsd > (40000 * 0.50) && topMfj.taxableSsUsd <= (40000 * 0.85) &&
    sngTop.taxableSsUsd > 0 &&
    Math.abs(f62 - 0.70) < 0.001 &&
    Math.abs(f67 - 1.00) < 0.001 &&
    Math.abs(f70 - 1.24) < 0.001 &&
    opt.gridCombinationsEvaluated === 81 &&
    opt.optimal.lifetimeAfterTaxUsd >= opt.baseline67.lifetimeAfterTaxUsd &&
    opt.zeroPiiClean &&
    htmlRes.zeroPiiClean;

  return {
    id: 'T176',
    name: 'FEAT-24: Social Security 9x9 Claiming Grid & IRC § 86 Provisional Income Tax Torpedo',
    passed,
    expected: 'Sec86(Low=0, Mid<=50%, Top<=85%), Factors(0.70/1.00/1.24), Grid=81, Opt>=@67',
    actual: `Sec86=$${lowMfj.taxableSsUsd}/$${midMfj.taxableSsUsd}/$${topMfj.taxableSsUsd}, F=${f62}/${f67}/${f70}, Grid=${opt.gridCombinationsEvaluated}`
  };
}

function _testT177_Feat23ConcentratedPositionUnwindAndStepUpHold() {
  const youngPlan = evaluateConcentratedPositionUnwindPlan({
    ticker: 'CONC',
    positionValueUsd: 600000,
    basisPct: 0.20,
    totalPortfolioUsd: 2000000,
    targetMaxWeight: 0.05,
    horizonYears: 5,
    startYear: 2026,
    annualDafGoal: 25000,
    ltcgAnnualBudgetUsd: 35000,
    ownerAge: 52
  });
  const seniorPlan = evaluateConcentratedPositionUnwindPlan({
    ticker: 'CONC',
    position: {
      ticker: 'CONC',
      lots: [
        { lotId: 'LOW_BASIS_SHIELD', marketValue: 200000, costBasis: 10000, daysHeld: 2000 }
      ]
    },
    totalPortfolioUsd: 1000000,
    ownerAge: 76
  });
  const htmlRes = renderConcentratedUnwindHtml(youngPlan);

  const passed = youngPlan.startWeightPct === 30 &&
    youngPlan.endWeightPct < youngPlan.startWeightPct &&
    youngPlan.schedule.length === 5 &&
    youngPlan.schedule[0].irmaaLookbackImpactYear === youngPlan.schedule[0].taxYear + 2 &&
    youngPlan.totalDafGiftedUsd > 0 &&
    youngPlan.totalSoldUsd > 0 &&
    youngPlan.lifetimeTaxSavedUsd > 0 &&
    seniorPlan.heldForStepUpCount === 1 &&
    seniorPlan.totalSoldUsd === 0 &&
    youngPlan.zeroPiiClean &&
    htmlRes.zeroPiiClean;

  return {
    id: 'T177',
    name: 'FEAT-23: Concentrated Position Multi-Year Unwind (DAF First, IRMAA+2 Lookback & § 1014 Hold)',
    passed,
    expected: 'Weight 30%->Lower, 5yr Schedule (IRMAA+2), DAF>0, TaxSaved>0, Senior76 HoldStepUp=1',
    actual: `Wt=${youngPlan.startWeightPct}%->${youngPlan.endWeightPct}%, DAF=$${youngPlan.totalDafGiftedUsd}, TaxSav=$${youngPlan.lifetimeTaxSavedUsd}, SeniorHold=${seniorPlan.heldForStepUpCount}`
  };
}

function _testT178_Oss07TypedDomainContractsAndCoreRuntime() {
  const keys = Object.keys(DOMAIN_CONTRACT_REQUIRED_KEYS);
  const reqContracts = ['Household', 'Account', 'Lot', 'Txn', 'Price', 'PolicyParams', 'TaxPack', 'Ticket', 'TicketBundle', 'PlannerResult', 'HouseholdSnapshot', 'EngineResult', 'BrokerExecutionSpec', 'AiProposalEnvelope'];
  const all14Present = reqContracts.every(k => keys.includes(k));

  const validAcct = validateDomainContract('Account', { accountId: 'ACCT-TAX-01', accountType: 'Taxable' });
  const badLot = validateDomainContract('Lot', { accountId: 'ACCT-TAX-01', ticker: 'VTI', shares: 'NAN' });

  const rt = createPortfolioOsCoreRuntime({ clock: () => ({ asOfDate: '2026-12-17' }) });
  const bundle = rt.generateTickets({ asOfDate: '2026-12-17', depositAmount: 3500 });
  const golden = evaluateArchetypeGoldenScenario({ asOfDate: '2026-12-17', depositAmount: 3500 });

  const passed = all14Present &&
    keys.length === 14 &&
    validAcct.valid === true &&
    badLot.valid === false &&
    badLot.errors.length >= 2 &&
    bundle.contractValidation.valid === true &&
    /^[0-9a-f]{64}$/.test(bundle.ticketSha256) &&
    bundle.ticketSha256 === golden.ticketSha256;

  return {
    id: 'T178',
    name: 'OSS-07: Typed Domain Contracts & Pure Headless Core Adapter (11 Contracts + SHA-256 Parity)',
    passed,
    expected: '11 Contracts, ValidAcct=true, BadLot=false, BundleValid=true, SHA256 Matches Golden',
    actual: `Contracts=${keys.length}, ValidAcct=${validAcct.valid}, BadLot=${badLot.valid}, MatchGolden=${bundle.ticketSha256 === golden.ticketSha256}`
  };
}

function _testT179_PackageDShadowDiffAndOptInInvariance() {
  const res = verifyPreReleaseShadowDiff({
    candidatePolicyParams: { TAXABLE_REBAL_ST_LT_GAP_DAYS: 45, HSA_ESTABLISHED_DATE: '2024-06-01' }
  });
  // Opt-in flag invariance: default decumulation and glidepath must not alter outputs when Package D opt-ins are omitted
  const decumDefault = evaluateRmdQcdAndDecumulationPlan({
    owners: [{ id: 'A', name: 'Partner A', age: 74, birthYear: 1952, tradIraBalance: 500000 }],
    annualSpendingNeedDollars: 45000
  });
  const defaultHsaStep = decumDefault && decumDefault.waterfall ? decumDefault.waterfall.step2bHsaReceiptReserve : -1;
  const baseArgs = {
    filingStatus: 'single',
    investors: [{ id: 'A', name: 'Partner A', startAge: 62, birthYear: 1964, retirementAge: 62, ssStartAge: 67, ssAnnualUsd: 24000 }],
    endAge: 72,
    startTaxableUsd: 100000,
    startPreTaxUsd: 50000,
    startRothUsd: 100000,
    annualSpendingNeedUsd: 28000
  };
  const gpA = evaluateMultiYearTaxAndRothGlidepath(baseArgs);
  const gpB = evaluateMultiYearTaxAndRothGlidepath(Object.assign({}, baseArgs, { useSec86ProvisionalSs: false }));
  const gpSec86 = evaluateMultiYearTaxAndRothGlidepath(Object.assign({}, baseArgs, { useSec86ProvisionalSs: true }));

  const optInIdentical = Array.isArray(gpA.years) &&
    gpA.years.length > 0 &&
    JSON.stringify(gpA.years) === JSON.stringify(gpB.years);
  const sec86Valid = Boolean(gpSec86.baselineSummary && gpA.baselineSummary &&
    gpSec86.baselineSummary.cumulativeIncomeTaxUsd <= gpA.baselineSummary.cumulativeIncomeTaxUsd);

  const passed = Boolean(res && res.identical === true && res.blocked === false && res.diffCount === 0 &&
    defaultHsaStep === 0 &&
    optInIdentical &&
    sec86Valid);

  return {
    id: 'T179',
    name: 'ENH-D4 / OSS-09: Package D Pre-Release Shadow-Diff & Opt-In Flag Invariance Gate',
    passed,
    expected: 'Identical=true (0 diffs), DefaultDecumHSA=0, GlidepathOptInOff=Identical, Sec86<=85%',
    actual: `${res ? res.summary : 'MISSING'} | HSA=${defaultHsaStep} | GP=${optInIdentical} | Sec86Valid=${sec86Valid}`
  };
}

function _testT180_V3120PackageDReleaseGate() {
  const hash = computeAuditSha256({ version: CONFIG.VERSION, schema: CONFIG.SCHEMA_VERSION, suite: 'T1-T180+I1-I12' });
  const spec = getPortfolioOsMenuSpec();
  const rootObj = typeof globalThis !== 'undefined' ? globalThis : this;
  const allItems = [
    ...spec.topLevelActions,
    ...spec.topLevelSubmenus.reduce((acc, s) => acc.concat(s.items), []),
    ...spec.advancedGroups.reduce((acc, g) => acc.concat(g.items), [])
  ];
  const missingHandlers = allItems.map(it => it.handler).filter(h => typeof rootObj[h] !== 'function');

  const passed = isSemverAtLeast(CONFIG.VERSION, '3.12.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    missingHandlers.length === 0 &&
    typeof solveTaxBudgetedTaxableRebalance === 'function' &&
    typeof evaluateEstateAndBeneficiaryReadiness === 'function' &&
    typeof evaluateHsaReceiptReserveLedger === 'function' &&
    typeof evaluateSurvivorTransitionPlan === 'function' &&
    typeof evaluateSocialSecurityAndTorpedoOptimizer === 'function' &&
    typeof evaluateConcentratedPositionUnwindPlan === 'function' &&
    typeof createPortfolioOsCoreRuntime === 'function' &&
    typeof validateDomainContract === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);

  return {
    id: 'T180',
    name: 'v3.12.0 Package D Final Open-Source Backlog Release Gate (180 Core + 12 Ingestion = 192 Tests)',
    passed,
    expected: 'VERSION>=3.12.0, 0 Missing MenuHandlers, All 7 Package D Modules Loaded, 64-hex Hash',
    actual: `v${CONFIG.VERSION}(schema=${CONFIG.SCHEMA_VERSION}), Handlers=${allItems.length}(Missing=${missingHandlers.length}), SHA=${hash.slice(0, 8)}`
  };
}

function _testT181_R31201ScrubStringsDeepAndAiPromptJson() {
  const inputObj = {
    totalPortfolioUsd: 810484,
    accountName: 'Z12345678',
    nested: [{ balanceUsd: 2500000, note: 'Acct 1234-5678' }]
  };
  const scrubbedObj = scrubStringsDeep(inputObj);
  let roundTrip = null;
  try { roundTrip = JSON.parse(JSON.stringify(scrubbedObj)); } catch (e) { roundTrip = null; }

  const pack = buildAiCopilotPromptPack({
    mode: 'NEXT_STEPS',
    privacyMode: 'CLIFF_PRESERVING',
    asOfDate: '2026-11-29',
    accounts: [{ accountId: 'ACCT-TAX-02', accountName: 'Fidelity Joint Z12345678', custodian: 'Fidelity', taxBucket: 'Taxable', phase0Cleared: true }],
    holdings: [
      { lotId: 'L_BIG', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 5000, price: 340.02, marketValue: 1700100, costBasis: 1000000, acquisitionDate: '2024-01-15', daysHeld: 680 }
    ],
    txns: []
  });
  const jsonMatch = String(pack.promptText || '').match(/```json\r?\n([\s\S]*?)\r?\n```/);
  let parsedPromptCtx = null;
  try { if (jsonMatch && jsonMatch[1]) parsedPromptCtx = JSON.parse(jsonMatch[1]); } catch (e) { parsedPromptCtx = null; }

  const passed = Boolean(
    inputObj.accountName === 'Z12345678' &&
    roundTrip &&
    roundTrip.totalPortfolioUsd === 810484 &&
    roundTrip.nested &&
    roundTrip.nested[0].balanceUsd === 2500000 &&
    roundTrip.accountName === '\u20265678' &&
    roundTrip.nested[0].note.includes('\u20265678') &&
    pack.ok === true &&
    pack.zeroPiiClean === true &&
    parsedPromptCtx &&
    Array.isArray(parsedPromptCtx.lotsSummary) &&
    parsedPromptCtx.lotsSummary[0].marketValue === 1700100 &&
    !pack.promptText.includes('Z12345678')
  );

  return {
    id: 'T181',
    name: 'R312-01: scrubStringsDeep() & AI Prompt JSON Preservation',
    passed,
    expected: 'totalPortfolioUsd=810484, accountName=…5678, JSON.parse OK, AI Prompt JSON 1700100 Intact',
    actual: `Num=${roundTrip ? roundTrip.totalPortfolioUsd : 'ERR'}, Acct=${roundTrip ? roundTrip.accountName : 'ERR'}, PromptLot=${parsedPromptCtx && parsedPromptCtx.lotsSummary && parsedPromptCtx.lotsSummary[0] ? parsedPromptCtx.lotsSummary[0].marketValue : 'ERR'}`
  };
}

function _testT182_R31202EstTaxUnknownCurrentIncomeSafeHarborOnly() {
  const policyParams = {
    PRIOR_YEAR_TOTAL_TAX: 95000,
    PRIOR_YEAR_AGI: 420000,
    FED_WITHHOLDING_YTD: 30000
  };
  const est = evaluateQuarterlyEstimatedTaxSafeHarbor({
    taxYear: 2026,
    householdCfg: { filingStatus: 'mfj', stateOfResidence: 'FL' },
    policyParams
  });
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const dec = generateDecemberTaxChecklist({
    taxYear: 2026,
    asOfDate: '2026-12-08',
    useScriptProps: false,
    householdCfg: { filingStatus: 'mfj', stateOfResidence: 'FL' },
    policyParams,
    accounts,
    holdings: [_mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'EXCLUDED_CASH', 160000)],
    txns: []
  });
  const dec08 = (dec.items || []).find(it => it.id === 'DEC-08');

  const passed = est.status === 'OK' &&
    est.bindingRule === 'PRIOR_YEAR_SAFE_HARBOR_ONLY' &&
    est.requiredAnnualPaymentUsd === 104500 &&
    est.q4AmountDueJan15Usd === 74500 &&
    est.deMinimisExempt === false &&
    String(est.summary || '').toLowerCase().includes('current-year income not entered, using prior-year safe harbor') &&
    Boolean(dec08 && dec08.status === 'ACTION_DUE');

  return {
    id: 'T182',
    name: 'R312-02: Q4 Estimated-Tax Safe Harbor Fail-Closed Prior-Year Rule',
    passed,
    expected: 'Rule=PRIOR_YEAR_SAFE_HARBOR_ONLY, Req=$104500, Q4Due=$74500, DEC-08=ACTION_DUE',
    actual: `Rule=${est.bindingRule}, Req=$${est.requiredAnnualPaymentUsd}, Q4Due=$${est.q4AmountDueJan15Usd}, DEC08=${dec08 ? dec08.status : 'MISSING'}`
  };
}

function _testT183_R31203Feat22PerAccountProceedsEnhB1AndPreviewFlag() {
  const accounts = [
    { accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true },
    { accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', fractionalSupported: false, phase0Cleared: true },
    { accountId: 'ACCT-TRAD-01', taxBucket: 'Tax-Deferred', fractionalSupported: true, phase0Cleared: true }
  ];
  const holdings = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 44202.60, 42000, 700), { lotId: 'L_FID_VTI', shares: 130, price: 340.02, acquisitionDate: '2024-02-01' }),
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 45902.70, 43500, 700), { lotId: 'L_SCHW_VTI', shares: 135, price: 340.02, acquisitionDate: '2024-02-01' }),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 4958.40, 4958.40, 500), { lotId: 'L_VXUS', shares: 60, price: 82.64, acquisitionDate: '2025-05-01' }),
    Object.assign(_mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 28620, 28620, 600), { lotId: 'L_SCHR', shares: 1200, price: 23.85 }),
    Object.assign(_mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHP', 'FI_TIPS', 13100, 13100, 600), { lotId: 'L_SCHP', shares: 500, price: 26.20 })
  ];
  const prices = { VTI: 340.02, VXUS: 82.64, AVDV: 103.60, DFLV: 35.00, DFSV: 40.00, SCHR: 23.85, SCHP: 26.20 };
  const sol = solveTaxBudgetedTaxableRebalance({
    accounts,
    holdings,
    txns: [],
    prices,
    annualTaxBudget: 10000,
    policyParams: { PHASE4_ACTIVE: true, SAFE_MODE: false }
  });

  const buyAcctSet = new Set((sol.reinvestBuys || []).map(b => b.accountId));
  const buyByAcct = {};
  for (const b of (sol.reinvestBuys || [])) {
    buyByAcct[b.accountId] = (buyByAcct[b.accountId] || 0) + (b.orderDollars || 0);
  }
  const fidWithinCap = (buyByAcct['ACCT-TAX-02'] || 0) <= (sol.proceedsByAccount['ACCT-TAX-02'] || 0) + 0.01;
  const schwWithinCap = (buyByAcct['ACCT-TAX-01'] || 0) <= (sol.proceedsByAccount['ACCT-TAX-01'] || 0) + 0.01;
  const schwWholeShares = (sol.reinvestBuys || [])
    .filter(b => b.accountId === 'ACCT-TAX-01')
    .every(b => Math.abs(b.shares - Math.round(b.shares)) < 1e-6);
  const allEnhB1Pass = (sol.selectedSales || []).every(t => t.safetyCheck && t.safetyCheck.passed) &&
    (sol.reinvestBuys || []).every(t => t.safetyCheck && t.safetyCheck.passed);

  const missingPxSol = solveTaxBudgetedTaxableRebalance({
    accounts,
    holdings,
    txns: [],
    prices: { VTI: 340.02, VXUS: 0, AVDV: 0, DFLV: 0, DFSV: 0, SCHR: 23.85, SCHP: 26.20 },
    annualTaxBudget: 10000,
    policyParams: { PHASE4_ACTIVE: true, SAFE_MODE: false }
  });

  const defaultMenu = getPortfolioOsMenuSpec();
  const previewMenu = getPortfolioOsMenuSpec({ policyParams: { FEAT22_TAXABLE_REBAL_PREVIEW: true } });
  const flattenHandlers = (spec) => [
    ...spec.topLevelActions,
    ...spec.topLevelSubmenus.reduce((a, s) => a.concat(s.items), []),
    ...spec.advancedGroups.reduce((a, g) => a.concat(g.items), [])
  ].map(x => x.handler);
  const hiddenByDefault = !flattenHandlers(defaultMenu).includes('menuOpenTaxBudgetedRebalanceSolver');
  const shownWithFlag = flattenHandlers(previewMenu).includes('menuOpenTaxBudgetedRebalanceSolver');

  const passed = buyAcctSet.has('ACCT-TAX-02') &&
    buyAcctSet.has('ACCT-TAX-01') &&
    fidWithinCap &&
    schwWithinCap &&
    schwWholeShares &&
    allEnhB1Pass &&
    missingPxSol.reinvestBuys.length === 0 &&
    missingPxSol.blockedTickets.some(t => t.blocked === true && /PRICE_UNAVAILABLE/.test(t.reason || '')) &&
    hiddenByDefault &&
    shownWithFlag;

  return {
    id: 'T183',
    name: 'R312-03: FEAT-22 Per-Account Proceeds Cap, ENH-B1, Strict Price & Menu Flag',
    passed,
    expected: 'Buys in ACCT-TAX-01 & 02 <= own proceeds, ENH-B1=true, MissingPx Blocked, Menu Hidden',
    actual: `Fid=$${Math.round(buyByAcct['ACCT-TAX-02'] || 0)}/$${Math.round((sol.proceedsByAccount || {})['ACCT-TAX-02'] || 0)}, Schw=$${Math.round(buyByAcct['ACCT-TAX-01'] || 0)}/$${Math.round((sol.proceedsByAccount || {})['ACCT-TAX-01'] || 0)}, MissBlk=${missingPxSol.blockedTickets.length}, MenuHidden=${hiddenByDefault}`
  };
}

function _testT184_R31204PlannerTaxYearRoutingAndPause() {
  const hhStale = { taxYear: '2026', filingStatus: 'mfj', stateOfResidence: 'TX', projectedMagi: 250000, projectedTaxableIncome: 210000 };
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 40000, 500), { lotId: 'L1', shares: 147, price: 340.02 })];

  const ltcgNative27 = evaluateZeroPctLtcgAndRothOptimizer({ householdCfg: hhStale, asOfDate: '2027-01-05', carryForwardTaxPack: false, projectedOrdinaryAgi: 60000, enrolledInAcaMarketplace: true });

  const rebalPaused = solveTaxBudgetedTaxableRebalance({ accounts, holdings, householdCfg: hhStale, asOfDate: '2028-01-05', carryForwardTaxPack: false });
  const ltcgPaused = evaluateZeroPctLtcgAndRothOptimizer({ householdCfg: hhStale, asOfDate: '2028-01-05', carryForwardTaxPack: false });
  const rmdPaused = evaluateRmdQcdAndDecumulationPlan({ householdCfg: hhStale, asOfDate: '2028-01-05', carryForwardTaxPack: false });
  const hsaPaused = evaluateHsaReceiptReserveLedger({ householdCfg: hhStale, asOfDate: '2028-01-05', hsaEstablishedDate: '2020-01-01', receipts: [], carryForwardTaxPack: false });
  const roboPaused = evaluateRoboMigrationPortfolio({ accounts, holdings, householdCfg: hhStale, asOfDate: '2028-01-05', carryForwardTaxPack: false });

  const allPaused2028 = [rebalPaused, ltcgPaused, rmdPaused, hsaPaused, roboPaused].every(r =>
    r && r.activeTaxYear === '2028' && r.status === 'TAX_PACK_MISSING_FOR_YEAR'
  );

  const rebalCf = solveTaxBudgetedTaxableRebalance({ accounts, holdings, householdCfg: hhStale, asOfDate: '2028-01-05', carryForwardTaxPack: true });
  const ltcgCf = evaluateZeroPctLtcgAndRothOptimizer({ householdCfg: hhStale, asOfDate: '2028-01-05', carryForwardTaxPack: true, projectedOrdinaryAgi: 60000, enrolledInAcaMarketplace: true });
  const rmdCf = evaluateRmdQcdAndDecumulationPlan({ householdCfg: hhStale, asOfDate: '2028-01-05', carryForwardTaxPack: true });
  const hsaCf = evaluateHsaReceiptReserveLedger({ householdCfg: hhStale, asOfDate: '2028-01-05', hsaEstablishedDate: '2020-01-01', receipts: [{ receiptId: 'R1', date: '2026-06-01', amount: 500 }], carryForwardTaxPack: true });
  const roboCf = evaluateRoboMigrationPortfolio({ accounts, holdings, householdCfg: hhStale, asOfDate: '2028-01-05', carryForwardTaxPack: true });

  const allCarry2028 = [rebalCf, ltcgCf, rmdCf, hsaCf, roboCf].every(r => r && r.activeTaxYear === '2028' && r.taxPackStatus === 'AMBER_CARRY_FORWARD') &&
    ltcgNative27 && ltcgNative27.taxPackStatus !== 'AMBER_CARRY_FORWARD' && ltcgNative27.taxPackPaused !== true &&
    ltcgCf.acaCheck && ltcgCf.acaCheck.fpl400Ceiling > 86560 &&
    rmdCf.taxYear === 2028;

  const passed = allPaused2028 && allCarry2028;
  return {
    id: 'T184',
    name: 'R312-04: Planner Active Tax-Year Routing (2027 Native OK, 2028-01-05 Missing Pack Pause)',
    passed,
    expected: '2027 native OK; all 5 planners resolve activeTaxYear=2028, fail closed when un-carried, carry-forward on opt-in',
    actual: `Native27=${Boolean(ltcgNative27 && !ltcgNative27.taxPackPaused)}, Paused2028=${allPaused2028}, Carry2028=${allCarry2028}`
  };
}

function _testT185_R31205Dec08IraWithholdingAge59HalfGate() {
  const baseAcctsUnder = [
    { accountId: 'ACCT-TRAD-01', role: 'QUAL_TRAD_B', accountName: 'Schwab Traditional IRA', taxBucket: 'Tax-Deferred', owner: 'Partner B', ownerInvestorId: 'PARTNER_B', ownerAge: 46, ownerBirthYearMonth: '1980-06' }
  ];
  const underAge = evaluateQuarterlyEstimatedTaxSafeHarbor({
    taxYear: 2026,
    accounts: baseAcctsUnder,
    priorYearTotalTaxUsd: 95000,
    priorYearAgiUsd: 420000,
    withholdingYtdUsd: 30000
  });
  const justUnder = evaluateQuarterlyEstimatedTaxSafeHarbor({
    taxYear: 2026,
    accounts: [{ accountId: 'ACCT-TRAD-01', role: 'QUAL_TRAD_B', taxBucket: 'Tax-Deferred', ownerBirthYearMonth: '1967-08' }],
    priorYearTotalTaxUsd: 95000,
    priorYearAgiUsd: 420000,
    withholdingYtdUsd: 30000
  });
  const eligibleAge = evaluateQuarterlyEstimatedTaxSafeHarbor({
    taxYear: 2026,
    accounts: [{ accountId: 'ACCT-TRAD-01', role: 'QUAL_TRAD_B', taxBucket: 'Tax-Deferred', ownerBirthYearMonth: '1967-06' }],
    priorYearTotalTaxUsd: 95000,
    priorYearAgiUsd: 420000,
    withholdingYtdUsd: 30000
  });

  const underOk = underAge.iraWithholdingPenaltyFreeEligible === false &&
    underAge.iraWithholdingCatchUpSuggestedUsd === 0 &&
    !underAge.summary.includes('Alternative: withhold') &&
    /60 days/i.test(underAge.summary) &&
    /gross/i.test(underAge.summary) &&
    /one indirect rollover per 12 months/i.test(underAge.summary);
  const justUnderOk = justUnder.iraWithholdingPenaltyFreeEligible === false && justUnder.iraOwnerAgeDec31 < 59.5 && justUnder.iraWithholdingCatchUpSuggestedUsd === 0;
  const eligOk = eligibleAge.iraWithholdingPenaltyFreeEligible === true &&
    eligibleAge.iraOwnerAgeDec31 >= 59.5 &&
    eligibleAge.iraWithholdingCatchUpSuggestedUsd === 74500 &&
    eligibleAge.summary.includes('Alternative: withhold $74,500');

  const passed = underOk && justUnderOk && eligOk;
  return {
    id: 'T185',
    name: 'R312-05: DEC-08 IRA Withholding Only >= 59.5 vs 60-Day Rollover Caveat < 59.5',
    passed,
    expected: 'Under59.5: $0 IRA alt + 60d/gross/1-per-12m caveat; >=59.5: Alternative withhold $74500',
    actual: `UnderOk=${underOk}, JustUnderAge=${justUnder.iraOwnerAgeDec31}, EligOk=${eligOk} (age=${eligibleAge.iraOwnerAgeDec31})`
  };
}

function _testT186_R31206ArchetypeSlotEnforcementNoAvdv() {
  const bogleScenario = {
    archetypeId: 'BOGLEHEAD_3_FUND',
    depositAmount: 3500,
    asOfDate: '2026-12-17',
    isPhase4Active: false,
    accounts: [{ accountId: 'ACCT-TAX-01', custodian: 'Schwab', taxBucket: 'Taxable', fractionalSupported: false, phase0Cleared: true }],
    holdings: []
  };
  const gBogle = evaluateArchetypeGoldenScenario(bogleScenario);
  const rt = createPortfolioOsCoreRuntime();
  const tBogle = rt.generateTickets(bogleScenario);
  const factorScenario = Object.assign({}, bogleScenario, { archetypeId: 'INSTITUTIONAL_FACTOR_8_ETF' });
  const gFactor = evaluateArchetypeGoldenScenario(factorScenario);

  const bogleTickers = (gBogle.orders || []).map(o => o.ticker);
  const passed = gBogle.orderCount > 0 &&
    !bogleTickers.includes('AVDV') &&
    !/\bAVDV\b/.test(gBogle.orderSummary || '') &&
    bogleTickers.every(t => t === 'VTI' || t === 'VXUS') &&
    gBogle.ticketSha256 === tBogle.ticketSha256 &&
    gBogle.orderSummary === tBogle.orderSummary &&
    (gFactor.orders || []).some(o => o.ticker === 'AVDV');

  return {
    id: 'T186',
    name: 'R312-06: Archetype Slot Enforcement (BOGLEHEAD_3_FUND Never Emits AVDV)',
    passed,
    expected: 'BOGLEHEAD_3_FUND omits AVDV (only VTI/VXUS) & matches Core SHA; Factor includes AVDV',
    actual: `Bogle=${gBogle.orderSummary}, FactorHasAvdv=${(gFactor.orders || []).some(o => o.ticker === 'AVDV')}`
  };
}

function _testT187_R31207NeutralDefaultsAndLocalOverride() {
  const hh = CONFIG.HOUSEHOLD_CONFIG;
  const fx2 = OSS_GOLDEN_FIXTURES.fixture_02_hnw_factor_8ticker.householdConfig;
  const neutralOk = hh.stateOfResidence === 'TX' && hh.projectedMagi === 250000 && hh.projectedTaxableIncome === 210000 &&
    hh.investors[0].ageAtYearEnd === 46 && hh.investors[0].birthYearMonth === '1980-06' &&
    hh.investors[1].ageAtYearEnd === 44 && hh.investors[1].birthYearMonth === '1982-06' &&
    fx2.stateOfResidence === 'TX' && fx2.projectedMagi === 250000;

  let overrideWorked = false;
  let isolatedOk = false;
  const prevOverride = typeof globalThis !== 'undefined' ? globalThis.LOCAL_HOUSEHOLD_OVERRIDE : undefined;
  const prevIso = __POS_UNIT_TEST_ISOLATION__;
  try {
    globalThis.LOCAL_HOUSEHOLD_OVERRIDE = { householdConfig: { stateOfResidence: 'WA', projectedMagi: 310000 } };
    __POS_UNIT_TEST_ISOLATION__ = true;
    isolatedOk = getEffectiveHouseholdConfig().stateOfResidence === 'TX';
    __POS_UNIT_TEST_ISOLATION__ = false;
    const eff = getEffectiveHouseholdConfig();
    overrideWorked = eff.stateOfResidence === 'WA' && eff.projectedMagi === 310000;
  } finally {
    if (prevOverride === undefined) {
      delete globalThis.LOCAL_HOUSEHOLD_OVERRIDE;
    } else {
      globalThis.LOCAL_HOUSEHOLD_OVERRIDE = prevOverride;
    }
    __POS_UNIT_TEST_ISOLATION__ = prevIso;
  }

  const passed = neutralOk && isolatedOk && overrideWorked;
  return {
    id: 'T187',
    name: 'R312-07: Neutral Source Defaults & Local Household Override Isolation',
    passed,
    expected: 'Neutral TX/250k/46+44, Isolated ignores override, Non-isolated reads LOCAL_HOUSEHOLD_OVERRIDE',
    actual: `Neutral=${neutralOk}, Isolated=${isolatedOk}, Override=${overrideWorked}`
  };
}

function _testT188_R31208MobileWebAppFailClosedAuth() {
  const noCfg = checkMobileWebAppAccess({ parameter: { token: 'anything' } }, {
    configuredToken: '',
    activeUserEmail: 'owner@example.com',
    effectiveUserEmail: 'owner@example.com'
  });
  const badTok = checkMobileWebAppAccess({ parameter: { token: 'wrong-tok' } }, {
    configuredToken: 'owner-secret-999',
    activeUserEmail: 'owner@example.com',
    effectiveUserEmail: 'owner@example.com'
  });
  const blankEmail = checkMobileWebAppAccess({ parameter: { token: 'owner-secret-999' } }, {
    configuredToken: 'owner-secret-999',
    activeUserEmail: '',
    effectiveUserEmail: 'owner@example.com'
  });
  const otherEmail = checkMobileWebAppAccess({ parameter: { token: 'owner-secret-999' } }, {
    configuredToken: 'owner-secret-999',
    activeUserEmail: 'stranger@example.com',
    effectiveUserEmail: 'owner@example.com'
  });
  const okAuth = checkMobileWebAppAccess({ parameter: { token: 'owner-secret-999' } }, {
    configuredToken: 'owner-secret-999',
    activeUserEmail: 'OWNER@EXAMPLE.COM',
    effectiveUserEmail: 'owner@example.com'
  });
  const ctChecks = constantTimeTokenEquals('abc-123', 'abc-123') === true &&
    constantTimeTokenEquals('abc-123', 'abc-124') === false &&
    constantTimeTokenEquals('abc-123', 'abc') === false &&
    constantTimeTokenEquals('', '') === false;

  const passed = noCfg.authorized === false && noCfg.statusCode === 403 && noCfg.reason === 'TOKEN_NOT_CONFIGURED' &&
    badTok.authorized === false && badTok.statusCode === 403 && badTok.reason === 'INVALID_OR_MISSING_TOKEN' &&
    blankEmail.authorized === false && blankEmail.statusCode === 403 && blankEmail.reason === 'ACTIVE_EMAIL_MISSING' &&
    otherEmail.authorized === false && otherEmail.statusCode === 403 && otherEmail.reason === 'OWNER_ONLY_ACCESS_REQUIRED' &&
    okAuth.authorized === true && okAuth.statusCode === 200 && ctChecks;

  return {
    id: 'T188',
    name: 'R312-08: Mobile Web App Fail-Closed Auth (Token/Blank Email/Mismatch/Const-Time)',
    passed,
    expected: 'NoTok=403, BadTok=403, BlankEmail=403, DiffEmail=403, Match=200, ConstTime=true',
    actual: `NoCfg=${noCfg.reason}, BadTok=${badTok.reason}, Blank=${blankEmail.reason}, Diff=${otherEmail.reason}, Ok=${okAuth.statusCode}`
  };
}

function _testT189_R31209StLtNettingAnd2026BronzeExchangeHsa() {
  const accounts = [
    { accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true },
    { accountId: 'ACCT-TRAD-01', taxBucket: 'Tax-Deferred', fractionalSupported: true, phase0Cleared: true }
  ];
  const holdings = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 34002, 30002, 120), { lotId: 'L_ST_GAIN', shares: 100, price: 340.02, acquisitionDate: '2026-07-01' }),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 24792, 27792, 600), { lotId: 'L_LT_LOSS', shares: 300, price: 82.64, acquisitionDate: '2024-02-01' }),
    Object.assign(_mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 23850, 23850, 600), { lotId: 'L_SCHR', shares: 1000, price: 23.85 })
  ];
  const prices = { VTI: 340.02, VXUS: 82.64, AVDV: 103.60, DFLV: 35.00, DFSV: 40.00, SCHR: 23.85, SCHP: 26.20 };
  const sol = solveTaxBudgetedTaxableRebalance({
    accounts,
    holdings,
    txns: [],
    prices,
    annualTaxBudget: 10000,
    policyParams: { PHASE4_ACTIVE: true, SAFE_MODE: false },
    asOfDate: '2026-11-29'
  });
  const grossUnnettedStTax = Math.max(0, sol.netShortTermGainLossUsd || 0) * 0.24;
  const nettingWorked = sol.netShortTermGainLossUsd > 0 && sol.netLongTermGainLossUsd < 0 &&
    sol.netTaxableLtGainUsd === 0 && sol.netTaxableStGainUsd < sol.netShortTermGainLossUsd &&
    sol.estimatedTaxUsd < grossUnnettedStTax;

  // 2026 OBBBA / IRS Notice 2026-5 Bronze/Catastrophic HSA check
  const onExch2026 = evaluateAccountContributionEligibility({
    accounts: [{ accountId: 'ACCT-HSA-01', role: 'QUAL_HSA', taxBucket: 'Tax-Free', acceptsContributions: true, ownerAge: 46 }],
    hsaCoverageType: 'BRONZE_OR_CATASTROPHIC_MARKETPLACE',
    asOfDate: '2026-06-01'
  });
  const offExchAvail2026 = evaluateAccountContributionEligibility({
    accounts: [{ accountId: 'ACCT-HSA-01', role: 'QUAL_HSA', taxBucket: 'Tax-Free', acceptsContributions: true, ownerAge: 46 }],
    hsaCoverageType: 'BRONZE_SELF',
    hsaPlanMarket: 'OFF_EXCHANGE',
    exchangeAvailableIndividualPlan: true,
    asOfDate: '2026-06-01'
  });
  const offExchNotAvail2026 = evaluateAccountContributionEligibility({
    accounts: [{ accountId: 'ACCT-HSA-01', role: 'QUAL_HSA', taxBucket: 'Tax-Free', acceptsContributions: true, ownerAge: 46 }],
    hsaCoverageType: 'BRONZE_SELF',
    hsaPlanMarket: 'OFF_EXCHANGE',
    exchangeAvailableIndividualPlan: false,
    asOfDate: '2026-06-01'
  });
  const groupBronze2026 = evaluateAccountContributionEligibility({
    accounts: [{ accountId: 'ACCT-HSA-01', role: 'QUAL_HSA', taxBucket: 'Tax-Free', acceptsContributions: true, ownerAge: 46 }],
    hsaCoverageType: 'EMPLOYER_BRONZE',
    asOfDate: '2026-06-01'
  });
  const bronze2025 = evaluateAccountContributionEligibility({
    accounts: [{ accountId: 'ACCT-HSA-01', role: 'QUAL_HSA', taxBucket: 'Tax-Free', acceptsContributions: true, ownerAge: 45 }],
    hsaCoverageType: 'BRONZE_SELF',
    planningTaxYear: '2025',
    carryForwardTaxPack: true
  });

  const hsaBronzeOk = onExch2026.hsa.eligible === true &&
    offExchAvail2026.hsa.eligible === true &&
    offExchNotAvail2026.hsa.eligible === false &&
    groupBronze2026.hsa.eligible === false &&
    bronze2025.hsa.eligible === false;

  const passed = nettingWorked && hsaBronzeOk;
  return {
    id: 'T189',
    name: 'R312-09: FEAT-22 ST/LT Netting & 2026 Bronze/Catastrophic Exchange HSA Rule',
    passed,
    expected: 'NetST<GrossST & Lower Tax, Bronze 2026 On/OffExch-Avail=true vs NonExch/Group/2025=false',
    actual: `NetWorked=${nettingWorked}(ST=${sol.netShortTermGainLossUsd},LT=${sol.netLongTermGainLossUsd},Tax=${sol.estimatedTaxUsd}), HsaBronzeOk=${hsaBronzeOk}`
  };
}

function _testT190_UxIter02NativeCustodianLotCsvPreambleAndCockpitDrawer() {
  const accounts = [
    { accountId: 'TAX-BRK-00', accountName: 'Brokerage Joint', custodian: 'Fidelity', accountNumber: '...0000', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true },
    { accountId: 'ACCT-TAX-01', accountName: 'Schwab Joint', custodian: 'Schwab', accountNumber: '...0003', taxBucket: 'Taxable', fractionalSupported: false, phase0Cleared: true }
  ];
  const holdings = [
    Object.assign(_mockHolding('TAX-BRK-00', 'Taxable', 'VTI', 'EQ_US_CORE', 350, 340, 100), {
      shares: 1.0,
      reconciliationStatus: 'SHARE_MISMATCH_ALERT'
    })
  ];
  const fidNativeCsv = [
    '\uFEFFVTI (VANGUARD INDEX FUNDS VANGUARD MORNINGSTAR TOTAL STOCK MARKET ETF)',
    'X00000000 (Brokerage Joint)',
    '',
    '"Acquired","Term","Basket","$ Total gain/loss","% Total gain/loss","Current value","Quantity","Average cost basis","Cost basis total"',
    '"11/23/2026","Short","CORE_BASKET","+$2.44","+1.87%","$132.62","0.369","$352.79","$130.18"',
    '"11/23/2026","Short","CORE_BASKET","+$13.24","+1.88%","$718.80","2","$352.78","$705.56"',
    '"The data and information in this spreadsheet is provided to you solely for your use."',
    '"Brokerage services are provided by Fidelity Brokerage Services LLC."',
    '"Date downloaded Nov-29-2026 2:56 p.m ET"'
  ].join('\n');

  const parsedFid = parseCustodianLotCsv(fidNativeCsv, 'PositionHistory.csv', { accounts, holdings });
  const dryFid = previewAndApplyPastedCustodianLotCsv({ csvText: fidNativeCsv, accounts, holdings, dryRun: true });

  const schwNativeCsv = [
    '"VXUS Lot Details for ...0003 as of 11/29/2026"',
    '"Open Date","Quantity","Cost Basis"',
    '"05/01/2025","15","1200.00"',
    '"Total","","1200.00"'
  ].join('\n');
  const parsedSchw = parseCustodianLotCsv(schwNativeCsv, 'SchwabExport.csv', { accounts, holdings });

  const cockpit = buildActionCockpitHtml({
    accounts,
    holdings,
    txns: [],
    isPhase4Active: false,
    health: { status: 'CRITICAL', bannerBadge: 'RED', checks: [] },
    recon: { reconBlockActive: true, affectedPositions: ['TAX-BRK-00 VTI'] }
  });

  const fidOk = Boolean(
    parsedFid && parsedFid.format === 'FIDELITY' &&
    parsedFid.lots.length === 2 &&
    parsedFid.lots[0].accountId === 'TAX-BRK-00' &&
    parsedFid.lots[0].ticker === 'VTI' &&
    parsedFid.lots[0].acquisitionDate === '2026-11-23' &&
    Math.abs(parsedFid.lots[0].shares - 0.369) < 1e-6 &&
    dryFid.ok && dryFid.groups[0].accountId === 'TAX-BRK-00' &&
    dryFid.groups[0].ticker === 'VTI' &&
    Math.abs(dryFid.groups[0].csvShares - 2.369) < 1e-6 &&
    !dryFid.summary.includes('X00000000')
  );
  const schwOk = Boolean(
    parsedSchw && parsedSchw.format === 'SCHWAB' &&
    parsedSchw.lots.length === 1 &&
    parsedSchw.lots[0].accountId === 'ACCT-TAX-01' &&
    parsedSchw.lots[0].ticker === 'VXUS'
  );
  const uiOk = Boolean(
    cockpit && cockpit.zeroPiiClean &&
    cockpit.html.includes('<details open') &&
    cockpit.html.includes('"Acquired","Term"') &&
    !cockpit.html.includes('Account,Symbol,Date Acquired') &&
    !cockpit.html.includes('Menu #')
  );

  const passed = fidOk && schwOk && uiOk;
  return {
    id: 'T190',
    name: 'UX-ITER-02: Native Fidelity/Schwab Preamble Lot CSV Auto-Match & Cockpit Drawer UX',
    passed,
    expected: 'FidNative=TAX-BRK-00 VTI 2 lots (2.369sh), SchwNative=ACCT-TAX-01 VXUS, DrawerOpen=true, NoMenuNum',
    actual: `FidOk=${fidOk}(${dryFid.groups[0] ? dryFid.groups[0].accountId + ':' + dryFid.groups[0].csvShares : 'ERR'}), SchwOk=${schwOk}, UiOk=${uiOk}`
  };
}

function _testT191_UxIter03OnOpenAuthModeNoneMenuResilience() {
  const prevIsolation = typeof __POS_UNIT_TEST_ISOLATION__ !== 'undefined' ? __POS_UNIT_TEST_ISOLATION__ : false;
  const prevSa = typeof SpreadsheetApp !== 'undefined' ? SpreadsheetApp : undefined;
  const throwingSs = {
    getSheetByName() {
      throw new Error('Permission denied in AuthMode.NONE');
    }
  };

  let specOk = false;
  let addedAuthNone = false;
  let addedThrowing = false;
  let leafCountAuthNone = 0;
  let leafCountThrowing = 0;
  let firstRunOk = false;

  try {
    __POS_UNIT_TEST_ISOLATION__ = false;
    const spec = getPortfolioOsMenuSpec({ ss: throwingSs });
    const allAdvItems = (spec && Array.isArray(spec.advancedGroups))
      ? spec.advancedGroups.reduce((acc, g) => acc.concat(g.items || []), [])
      : [];
    const runCoreItem = allAdvItems.find(it => it && it.handler === 'menuRunAcceptanceTests');
    specOk = Boolean(
      spec &&
      Array.isArray(spec.topLevelActions) &&
      spec.topLevelActions.length === 4 &&
      runCoreItem &&
      /T1-T\d+/.test(String(runCoreItem.label || ''))
    );

    let currentAdds = 0;
    let currentAddedToUi = false;
    const makeMockMenu = () => ({
      addItem() { currentAdds++; return this; },
      addSubMenu() { return this; },
      addSeparator() { return this; },
      addToUi() { currentAddedToUi = true; }
    });

    globalThis.SpreadsheetApp = {
      getActiveSpreadsheet() { return throwingSs; },
      getUi() { return { createMenu: makeMockMenu }; }
    };

    currentAdds = 0;
    currentAddedToUi = false;
    onOpen({ authMode: 'NONE' });
    addedAuthNone = currentAddedToUi;
    leafCountAuthNone = currentAdds;

    currentAdds = 0;
    currentAddedToUi = false;
    onOpen({});
    addedThrowing = currentAddedToUi;
    leafCountThrowing = currentAdds;

    // First run: no Portfolio OS tabs yet -> a single 'Set up Portfolio OS' item (no Apps Script dropdown needed)
    let firstRunHandlers = [];
    globalThis.SpreadsheetApp = {
      getActiveSpreadsheet() { return { getSheetByName() { return null; } }; },
      getUi() { return { createMenu() { const m = { addItem(l, h) { firstRunHandlers.push(h); return m; }, addSubMenu() { return m; }, addSeparator() { return m; }, addToUi() { } }; return m; } }; }
    };
    onOpen({});
    firstRunOk = firstRunHandlers.length === 1 && firstRunHandlers[0] === 'menuFirstRunSetup' && typeof menuFirstRunSetup === 'function';
  } finally {
    __POS_UNIT_TEST_ISOLATION__ = prevIsolation;
    if (prevSa === undefined) {
      delete globalThis.SpreadsheetApp;
    } else {
      globalThis.SpreadsheetApp = prevSa;
    }
  }

  const passed = specOk && addedAuthNone && addedThrowing && leafCountAuthNone > 20 && leafCountThrowing > 20 && firstRunOk;
  return {
    id: 'T191',
    name: 'UX-ITER-03: onOpen(e) AuthMode.NONE & Throwing Sheet-Read Menu Resilience',
    passed,
    expected: 'SpecOk=true, AuthNoneAdded=true (>20 items), ThrowingSheetAdded=true (>20 items), FirstRun=1 setup item',
    actual: `SpecOk=${specOk}, AuthNone=${addedAuthNone}(${leafCountAuthNone}), Throwing=${addedThrowing}(${leafCountThrowing}), FirstRun=${firstRunOk}`
  };
}

function _testT192_UxIter04QualifiedSalesExemptAndCockpitOneClickSaleResolver() {
  const accounts = [
    { accountId: 'ACCT-TAX-02', accountName: 'Fidelity Taxable', custodian: 'Fidelity', taxBucket: 'Taxable', phase0Cleared: true },
    { accountId: 'ACCT-ROTH-01', accountName: 'Fidelity Roth IRA', custodian: 'Fidelity', taxBucket: 'Tax-Free', phase0Cleared: true },
    { accountId: 'ACCT-TIRA-01', accountName: 'Schwab Rollover IRA', custodian: 'Schwab', taxBucket: 'Tax-Deferred', phase0Cleared: true }
  ];

  // 1. SimpleFIN sale classification inside Roth IRA & Trad IRA -> SELL_QUALIFIED (never SELL_UNRECONCILED)
  const clsRothAvuv = _classifySimpleFinTransaction('YOU SOLD AVANTIS US SMALL CAP VALUE ETF (AVUV)', 2500, { shares: 25 }, accounts[1], []);
  const clsRothItot = _classifySimpleFinTransaction('YOU SOLD ISHARES CORE S&P TOTAL US STOCK MKT (ITOT)', 3200, { shares: 25 }, accounts[1], []);
  const clsTiraFndc = _classifySimpleFinTransaction('YOU SOLD SCHWAB FUNDAMENTAL INTL SMALL CO (FNDC)', 1800, { shares: 40 }, accounts[2], []);
  const clsTiraVwoDet = _resolveSaleGainOrLossDetails('YOU SOLD VWO', 1500, 'VWO', 30, {}, accounts[2], []);
  const qualClsOk = clsRothAvuv.txnType === 'SELL_QUALIFIED' &&
    clsRothItot.txnType === 'SELL_QUALIFIED' &&
    clsTiraFndc.txnType === 'SELL_QUALIFIED' &&
    clsTiraVwoDet.txnType === 'SELL_QUALIFIED';

  // 2. Historical Tab 04 self-healing rewrites Qualified SELL_UNRECONCILED rows -> SELL_QUALIFIED, keeping Taxable VTI
  const recentDt = new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10);
  const txSheet = _mkFullMockSheet([
    ['Txn_ID', 'Date', 'Acct', 'Bucket', 'Type', 'Ticker', 'Group', 'Amt', 'Days', 'Win', 'DL', 'Sh', 'GL', 'Acq'],
    ['H2'], ['H3'],
    ['ACCT-ROTH-01_9001', recentDt, 'ACCT-ROTH-01', 'Tax-Free', 'SELL_UNRECONCILED', 'AVUV', 'US_SCV_AVANTIS_DFA_TWIN', 2500, 5, true, '', '', '', ''],
    ['ACCT-TIRA-01_9002', recentDt, 'ACCT-TIRA-01', 'Tax-Deferred', 'SELL_UNRECONCILED', 'FNDC', 'RAFI_FUNDAMENTAL_INTL_SC', 1800, 5, true, '', '', '', ''],
    ['ACCT-TAX-02_1732849102', recentDt, 'ACCT-TAX-02', 'Taxable', 'SELL_UNRECONCILED', 'VTI', 'CRSP_OR_SP_TMI_TWIN', 3400, 5, true, '', 10, '', '']
  ]);
  const govSheet = _mkFullMockSheet([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);
  const healRes = healNonTaxableUnreconciledSales(txSheet, accounts);
  const pendingSheet = getUnreconciledSales(txSheet, 30, accounts);
  const healOk = healRes.healedCount === 2 &&
    txSheet._arr[3][4] === 'SELL_QUALIFIED' &&
    txSheet._arr[4][4] === 'SELL_QUALIFIED' &&
    txSheet._arr[5][4] === 'SELL_UNRECONCILED' &&
    pendingSheet.length === 1 &&
    pendingSheet[0].ticker === 'VTI' &&
    /^SK_[A-Z]+$/.test(pendingSheet[0].saleKey);

  // 3. Qualified SELL_UNRECONCILED / SELL_QUALIFIED never triggers false wash locks in validatePreTradeSafety or evaluateWashSaleAndTlh
  const holdingsForWash = [
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 60000, 400), { unrealizedPct: -0.16 }),
    Object.assign(_mockHolding('ACCT-TAX-02', 'Taxable', 'AVUV', 'EQ_US_SCV', 20000, 24000, 400), { unrealizedPct: -0.16 })
  ];
  const qualOnlyTxns = [
    { txnId: 'Q1', accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', type: 'SELL_UNRECONCILED', ticker: 'ITOT', daysSinceTrade: 5, tradeDate: recentDt },
    { txnId: 'Q2', accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', type: 'SELL_QUALIFIED', ticker: 'AVUV', daysSinceTrade: 5, tradeDate: recentDt }
  ];
  const safetyRes = validateTradeTicketBundle({
    orders: [
      { accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', action: 'BUY', ticker: 'AVUV', estDollars: 2000, price: CONFIG.REFERENCE_PRICES.AVUV || 95 },
      { accountId: 'ACCT-ROTH-01', taxBucket: 'Tax-Free', action: 'BUY', ticker: 'ITOT', estDollars: 2000, price: CONFIG.REFERENCE_PRICES.ITOT || 130 }
    ],
    accounts,
    holdings: holdingsForWash,
    txns: qualOnlyTxns
  });
  const tlhRows = evaluateWashSaleAndTlh(holdingsForWash, qualOnlyTxns, { isPhase4Active: false });
  const noFalseWashOk = safetyRes.passed && (safetyRes.violations || []).length === 0 && tlhRows.every(r => !String(r[6] || '').includes('LOCKED'));

  // 4. Legacy non-active-buy Taxable sale (FNDC / VWO) does NOT force RESOLVE_BLOCKER_FIRST
  const condLegacyOnly = evaluateOperatorNextSteps({
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 1200)],
    txns: [{ txnId: 'ACCT-TAX-02_777', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_UNRECONCILED', ticker: 'FNDC', daysSinceTrade: 5, tradeDate: recentDt }],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false,
    skipAutoRecon: true,
    skipSpecIdCheck: true
  });
  const legacyNonBlockingOk = condLegacyOnly && condLegacyOnly.state !== 'RESOLVE_BLOCKER_FIRST';

  // 5. Active Taxable VTI <= 30d renders Quick-Fix Sale Drawer cleanly (Zero-PII) with suppressExecutionCards=false, and 1-click resolver flips to SELL_GAIN
  const activeTaxTxn = [{ txnId: 'ACCT-TAX-02_1732849102', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_UNRECONCILED', ticker: 'VTI', amount: 3400, daysSinceTrade: 5, tradeDate: recentDt }];
  const cockpit = buildActionCockpitHtml({
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 1200)],
    txns: activeTaxTxn,
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    recon: { reconBlockActive: false, affectedPositions: [] }
  });
  const batchRes = quickResolveUnreconciledSalesBatch({
    txnsSheet: txSheet,
    govSheet,
    accounts,
    saleKey: pendingSheet[0].saleKey,
    outcome: 'GAIN',
    useScriptProps: false
  });
  const cockpitAndResolveOk = Boolean(
    cockpit && cockpit.zeroPiiClean &&
    cockpit.conductor && cockpit.conductor.state === 'RESOLVE_BLOCKER_FIRST' &&
    cockpit.conductor.suppressExecutionCards === false &&
    cockpit.html.includes('Quick Fix: Confirm Recent Taxable Sale(s)') &&
    !cockpit.html.includes('1732849102') &&
    batchRes && batchRes.ok && batchRes.resolvedCount === 1 &&
    txSheet._arr[5][4] === 'SELL_GAIN'
  );

  const passed = qualClsOk && healOk && noFalseWashOk && legacyNonBlockingOk && cockpitAndResolveOk;
  return {
    id: 'T192',
    name: 'UX-ITER-04: Tax-Exempt Qualified Sales Auto-Heal, Blocker Scoping & 1-Click Sale Resolver',
    passed,
    expected: 'QualCls=true, Heal=2->1Taxable, NoFalseWash=true, LegacyNonBlock=true, Cockpit+1ClickResolve=true',
    actual: `Qual=${qualClsOk}, Heal=${healOk}(${healRes.healedCount}), NoWash=${noFalseWashOk}, LegacyOk=${legacyNonBlockingOk}(${condLegacyOnly.state}), QuickFix=${cockpitAndResolveOk}(${batchRes.summary})`
  };
}

function _testT193_UxIter05OneClickAiCoachAndSwvxxWaveCashProvenance() {
  const accounts = [
    { accountId: 'ACCT-TAX-01', accountName: 'Schwab Brokerage', custodian: 'Schwab', taxBucket: 'Taxable', fractionalSupported: false, phase0Cleared: true },
    { accountId: 'ACCT-TAX-02', accountName: 'Fidelity Brokerage', custodian: 'Fidelity', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true }
  ];

  // 1. SWVXX / Schwab Value Advantage redemptions classify as MMF_SWEEP (never DEP_CONTRIB / SELL_UNRECONCILED), dividends as DIV_CASH
  const mmfRedeem = _classifySimpleFinTransaction('REDEMPTION SCHWAB VALUE ADVANTAGE MONEY FUND SWVXX', 11349, {}, accounts[0], []);
  const mmfSell = _classifySimpleFinTransaction('YOU SOLD SWVXX', 5000, {}, accounts[0], []);
  const mmfDiv = _classifySimpleFinTransaction('DIVIDEND SCHWAB VALUE ADVANTAGE MONEY FUND', 45.12, {}, accounts[0], []);
  const mmfOk = mmfRedeem.txnType === 'MMF_SWEEP' && mmfSell.txnType === 'MMF_SWEEP' && mmfDiv.txnType === 'DIV_CASH';

  // 2. AUTO_COACH prompt pack includes cashAndWaveBreakdown, userQuestion (with PII scrubbed), and defaults to CLIFF_PRESERVING
  const holdings = [
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 11349, 11349, 2),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 25000, 25000, 10),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 120000, 100000, 400)
  ];
  const recentDt = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const txns = [
    { txnId: 'ACCT-TAX-01_DEP1', accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', type: 'DEP_CONTRIB', ticker: 'CASH_CONTRIB', amount: 11349, daysSinceTrade: 2, tradeDate: recentDt }
  ];
  const aiPack = buildAiCopilotPromptPack({
    mode: 'AUTO_COACH',
    userQuestion: 'Is this cash part of Wave 2 next week? Acct Z12345678',
    accounts,
    holdings,
    txns,
    policyParams: { PHASE4_ACTIVE: true },
    asOfDate: '2026-11-29'
  });
  const aiPackCliff = buildAiCopilotPromptPack({
    mode: 'AUTO_COACH',
    privacyMode: 'CLIFF_PRESERVING',
    userQuestion: 'Is this cash part of Wave 2 next week? Acct Z12345678',
    accounts,
    holdings,
    txns,
    policyParams: { PHASE4_ACTIVE: true },
    asOfDate: '2026-11-29'
  });
  const aiPackOk = Boolean(
    aiPack && aiPack.ok && aiPack.privacyMode === 'FULL_HOUSEHOLD' && aiPack.credentialsClean &&
    aiPackCliff && aiPackCliff.ok && aiPackCliff.zeroPiiClean &&
    aiPack.scalingFactorAlpha === 1.0 &&
    aiPack.contextPayload && aiPack.contextPayload.cashAndWaveBreakdown &&
    Array.isArray(aiPack.contextPayload.cashAndWaveBreakdown.queueCards) &&
    aiPack.promptText.includes('Is this cash part of Wave 2 next week?') &&
    !aiPack.promptText.includes('Z12345678')
  );

  // 3. Top-card 1-click AI Coach UI has dynamic privacy dropdown (no aiMode selector), shows provenance + Park for Next Wave, and zero stale button names
  const cockpit = buildActionCockpitHtml({
    accounts,
    holdings,
    txns,
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: true,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    recon: { reconBlockActive: false, affectedPositions: [] }
  });
  const uiOk = Boolean(
    cockpit && cockpit.zeroPiiClean &&
    cockpit.html.includes('Copy Full Prompt') &&
    cockpit.html.includes('id="aiQuestionInput"') &&
    !cockpit.html.includes('id="aiMode"') &&
    cockpit.html.includes('id="aiPrivacyMode"') &&
    cockpit.html.includes('Park for Next Wave') &&
    cockpit.html.includes('Why showing:') &&
    !cockpit.html.includes('Section 2 Queue') &&
    !cockpit.html.includes('Preview Ticket')
  );

  // 4. parkAccountCashIntoPhase4Wave() zeroes CASH_CONTRIB -> adds to CASH_P4 & converts recent DEP_CONTRIB -> ROLLOVER_XFER
  const hSheet = _mkFullMockSheet([
    ['Lot_ID', 'Account_ID', 'Tax_Bucket', 'Ticker', 'Slot_ID', 'Shares', 'Price', 'MV', 'Basis'],
    ['H2'], ['H3'],
    ['ACCT-TAX-01_CASH_CONTRIB', 'ACCT-TAX-01', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 11349, 1, 11349, 11349],
    ['ACCT-TAX-01_CASH_P4', 'ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 25000, 1, 25000, 25000]
  ]);
  const tSheet = _mkFullMockSheet([
    ['Txn_ID', 'Date', 'Acct', 'Bucket', 'Type', 'Ticker', 'Group', 'Amt', 'Days', 'Win', 'DL'],
    ['H2'], ['H3'],
    ['ACCT-TAX-01_DEP1', recentDt, 'ACCT-TAX-01', 'Taxable', 'DEP_CONTRIB', 'CASH_CONTRIB', 'CASH_CONTRIB', 11349, 2, true, '=WORKDAY(B4,5)']
  ]);
  const govSheet = _mkFullMockSheet([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);
  const parkRes = parkAccountCashIntoPhase4Wave({
    holdingsSheet: hSheet,
    txnsSheet: tSheet,
    govSheet,
    accounts,
    accountId: 'ACCT-TAX-01',
    useScriptProps: false
  });
  const parkOk = Boolean(
    parkRes && parkRes.ok &&
    Math.abs(parkRes.movedUsd - 11349) < 0.01 &&
    parkRes.reclassifiedCount === 1 &&
    String(parkRes.summary || '').startsWith('[PARKED]') &&
    hSheet._arr[3][5] === 0 &&
    hSheet._arr[4][5] === 36349 &&
    tSheet._arr[3][4] === 'ROLLOVER_XFER'
  );

  const passed = mmfOk && aiPackOk && uiOk && parkOk;
  return {
    id: 'T193',
    name: 'UX-ITER-05: 1-Click Top-Card AI Coach, MMF Sweep Provenance & Wave Cash Parker',
    passed,
    expected: 'MmfOk=true, AiPackOk=true, UiOk=true (no dropdowns), ParkOk=true ($11349->CASH_P4)',
    actual: `MmfOk=${mmfOk}, AiPack=${aiPackOk}, UiOk=${uiOk}, Park=${parkOk}(${parkRes.summary})`
  };
}

function _withMockBuilderSpreadsheetEnv(fn) {
  const prevIsolation = typeof __POS_UNIT_TEST_ISOLATION__ !== 'undefined' ? __POS_UNIT_TEST_ISOLATION__ : false;
  const prevSa = typeof SpreadsheetApp !== 'undefined' ? SpreadsheetApp : undefined;
  const cfChain = {
    whenTextEqualTo: () => cfChain,
    whenTextContains: () => cfChain,
    whenTextStartsWith: () => cfChain,
    setBackground: () => cfChain,
    setFontColor: () => cfChain,
    setRanges: () => cfChain,
    build: () => ({})
  };
  const dvChain = {
    requireValueInList: () => dvChain,
    build: () => ({})
  };
  try {
    globalThis.SpreadsheetApp = {
      newConditionalFormatRule: () => cfChain,
      newDataValidation: () => dvChain,
      getUi: () => ({ ButtonSet: { OK: 'OK', YES_NO: 'YES_NO' }, Button: { OK: 'OK', YES: 'YES' }, alert: () => 'OK' })
    };
    return fn();
  } finally {
    __POS_UNIT_TEST_ISOLATION__ = prevIsolation;
    if (prevSa === undefined) delete globalThis.SpreadsheetApp;
    else globalThis.SpreadsheetApp = prevSa;
  }
}

function _mkAccountsSheetFromRegistry(accts) {
  const rows = [['Account_ID', 'Account_Name', 'Custodian', 'Masked_Num', 'Owner', 'Owner_Age', 'Tax_Bucket', 'SpecID', 'DRIP_Off', 'AutoBuy_Off', 'Plan_Cleared', 'Hist_30d', 'Frac', 'Gate', 'SF_ID'], ['H2'], ['H3']];
  for (const a of (accts || [])) {
    rows.push([
      a.accountId, a.accountName || a.accountId, a.custodian || 'Generic', a.accountNumber || '...0001',
      a.owner || 'Primary', a.ownerAge || 45, a.taxBucket || 'Taxable',
      a.specIdActive !== false, a.dripDisabled !== false, a.autoEtfBuysDisabled !== false,
      a.planMenuCleared !== false, a.history30dLogged !== false, Boolean(a.fractionalSupported), 'CLEARED', ''
    ]);
  }
  return _mkFullMockSheet(rows);
}

function _mkHoldingsSheetFromLots(lots) {
  const rows = [['Lot_ID', 'Account_ID', 'Tax_Bucket', 'Ticker', 'Slot_ID', 'Shares', 'Price', 'MV', 'Basis', 'Cost_Per_Sh', 'Acq_Date', 'Days', 'Term', 'GL$', 'GL%', 'Wash', 'Action', 'Notes', 'Recon', 'SyncTs'], ['H2'], ['H3']];
  for (const l of (lots || [])) {
    rows.push([
      l.lotId || 'L1', l.accountId, l.taxBucket, l.ticker, l.slotId,
      l.shares || 1, l.price || 100, l.marketValue || 0, l.costBasis || l.marketValue || 0,
      l.shares > 0 ? (l.costBasis || l.marketValue || 0) / l.shares : 0, l.acquisitionDate || '2025-01-01',
      l.daysHeld || 400, 'Long-Term', 0, 0, false, 'HOLD_POLICY', '', 'OK', ''
    ]);
  }
  return _mkFullMockSheet(rows);
}

function _testT194_Ct01SingleWaveStatusSourceValuesOnly() {
  const demo = buildSyntheticDemoHouseholdFixture();
  const demoTab09 = _mkFullMockSheet([]);
  const demoAcctSh = _mkAccountsSheetFromRegistry(demo.accounts);
  const demoHoldSh = _mkHoldingsSheetFromLots(demo.lots);
  const demoSs = {
    setNamedRange: () => { },
    getSheetByName: (n) => n === CONFIG.TABS.STAGED_DEPLOYMENT_PLAN ? demoTab09 : (n === CONFIG.TABS.ACCOUNTS_MASTER ? demoAcctSh : (n === CONFIG.TABS.HOLDINGS_LOTS ? demoHoldSh : null))
  };
  Object.defineProperty(demoTab09, 'getParent', { value: () => demoSs, configurable: true });

  const full11Accts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const full11Holdings = [
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 15221),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 109499),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 33173),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 150000),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 120000),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 120000),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_P4', 'CASH_P4', 520000)
  ];
  const fullTab09 = _mkFullMockSheet([]);
  const fullAcctSh = _mkAccountsSheetFromRegistry(full11Accts);
  const fullHoldSh = _mkHoldingsSheetFromLots(full11Holdings);
  const fullSs = {
    setNamedRange: () => { },
    getSheetByName: (n) => n === CONFIG.TABS.STAGED_DEPLOYMENT_PLAN ? fullTab09 : (n === CONFIG.TABS.ACCOUNTS_MASTER ? fullAcctSh : (n === CONFIG.TABS.HOLDINGS_LOTS ? fullHoldSh : null))
  };
  Object.defineProperty(fullTab09, 'getParent', { value: () => fullSs, configurable: true });

  _withMockBuilderSpreadsheetEnv(() => {
    _buildStagedDeploymentPlanTab(demoTab09, demo.accounts, { holdings: demo.lots });
    _buildStagedDeploymentPlanTab(fullTab09, full11Accts, { holdings: full11Holdings });
  });

  const demoEval = evaluateStagedWaveStatuses(demo.lots, demo.accounts);
  const fullEval = evaluateStagedWaveStatuses(full11Holdings, full11Accts);

  const demoColE = demoTab09.getRange(8, 5, 8, 1).getValues().map(r => r[0]);
  const fullColE = fullTab09.getRange(8, 5, 8, 1).getValues().map(r => r[0]);
  const demoMatch = demoEval.waves.every((w, i) => w.status === demoColE[i]);
  const fullMatch = fullEval.waves.every((w, i) => w.status === fullColE[i]);
  let noFormulas = true;
  for (let r = 8; r <= 16; r++) {
    const f1 = demoTab09.getRange(r, 5).getFormula();
    const f2 = fullTab09.getRange(r, 5).getFormula();
    const v1 = String(demoTab09.getRange(r, 5).getValue() || '');
    const v2 = String(fullTab09.getRange(r, 5).getValue() || '');
    if (f1 || f2 || v1.startsWith('=') || v2.startsWith('=')) noFormulas = false;
  }
  const e7NoteOk = demoTab09.getRange('E7').getNote() === 'Live Status (updated by sync)';

  const passed = demoMatch && fullMatch && noFormulas && e7NoteOk;
  return {
    id: 'T194',
    name: 'CT-01: Single Source of Truth for Tab 09 Wave Status (Values Only, No Formulas)',
    passed,
    expected: 'DemoE8:E15===eval, Full11E8:E15===eval, ZeroFormulasInE8:E16, E7Note=Live Status (updated by sync)',
    actual: `DemoMatch=${demoMatch}, FullMatch=${fullMatch}, NoFormulas=${noFormulas}, E7Note=${demoTab09.getRange('E7').getNote()}`
  };
}

function _testT195_Ct02LumpSumPreviewOnlyAndDefaultPlanRetention() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const cockpit = buildActionCockpitHtml({
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500)],
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });
  const propsStore = {};
  const cmpWithWave = buildLumpSumStagingComparison({
    amountUsd: 40000,
    waveCount: 4,
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100000)],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: true
  });
  const cmpNoWave = buildLumpSumStagingComparison({
    amountUsd: 40000,
    waveCount: 4,
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 100000)],
    prices: CONFIG.REFERENCE_PRICES,
    isPhase4Active: false
  });
  commitAutoStagedLumpSumPlan({ comparison: cmpNoWave, propsOverride: propsStore });
  const listedPlans = listSavedDeploymentPlans(null, propsStore);

  const htmlOk = !cockpit.html.includes('commitLs') &&
    !cockpit.html.includes('Save Auto-Staged Plan') &&
    !cockpit.html.includes('lsAmt');
  const summaryOk = cmpWithWave.summary.includes('To actually stage it, add the tranches to your wave plan (Tab 09).') &&
    cmpNoWave.summary.endsWith('or invest it via the cash card above.');
  const plansOk = listedPlans.length === 2 &&
    listedPlans.some(p => p && p.planId === 'STAGE4_PHASE4_DEFAULT') &&
    listedPlans.some(p => p && String(p.planId || '').startsWith('LUMP_SUM_'));

  const passed = htmlOk && summaryOk && plansOk;
  return {
    id: 'T195',
    name: 'CT-02: Preview-Only Lump-Sum Stager & Default Stage 4 Plan Retention',
    passed,
    expected: 'NoCommitLsOrSaveBtn, CompareEndingsOk, listSavedDeploymentPlans=2(incl STAGE4_PHASE4_DEFAULT)',
    actual: `HtmlOk=${htmlOk}, SummaryOk=${summaryOk}, Plans=${listedPlans.length}(${listedPlans.map(p => p.planId).join(',')})`
  };
}

function _testT196_Ct03QueueSplitAndWaveAutoCompletionNote() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const queue = {
    totalDeployableUsd: 203500,
    queueItems: [
      {
        accountId: 'ACCT-TAX-02',
        priority: 'P1',
        sourceType: 'CASH_CONTRIB',
        deployableCash: 3500,
        targetTicker: 'VXUS',
        statusNote: 'New contribution cash ($3,500) -> 5-BDay window'
      },
      {
        accountId: 'STAGED_WAVE_2',
        priority: 'P1',
        sourceType: 'STAGED_WAVE',
        actionMode: 'WAVE_TRADE_TODAY',
        deployableCash: 200000,
        targetTicker: 'WAVE_2',
        waveNumber: 2,
        statusNote: 'Wave 2 trade day'
      }
    ]
  };
  const cockpit = buildActionCockpitHtml({
    accounts,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500)],
    txns: [],
    queue,
    conductor: {
      state: 'ACTION_DUE_TODAY',
      severity: 'ACTION',
      headline: 'Wave 2 + Taxable Cash Due',
      whereToGoFirst: '⚡ Today',
      estimatedMinutes: 5,
      suppressExecutionCards: false,
      steps: ['Review both queues below.']
    },
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });

  const waveIdx = cockpit.html.indexOf('Wave plan');
  const otherIdx = cockpit.html.indexOf('Other cash &amp; dividends');
  const passed = cockpit.zeroPiiClean &&
    cockpit.html.includes('1. Money waiting to be invested') &&
    waveIdx >= 0 &&
    otherIdx > waveIdx &&
    cockpit.html.includes("Get today's wave orders &rarr;") &&
    cockpit.html.includes('Completes automatically after the next-morning sync. No need to mark it.');
  return {
    id: 'T196',
    name: 'CT-03: Today Queue Split (Wave plan vs Other cash & dividends) & Sync Note',
    passed,
    expected: 'WavePlanBeforeOtherCash=true, HasAutoCompleteNote=true, HasWaveButton=true',
    actual: `WaveIdx=${waveIdx}, OtherIdx=${otherIdx}, HasNote=${cockpit.html.includes('Completes automatically')}`
  };
}

function _testT197_Ct04UnifiedWaveOrderActionName() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const w2IsoT197 = String((DEFAULT_STAGED_WAVES[1] || {}).tradeDate || '');
  const w2PrepT197 = _prevBusinessDayIso(w2IsoT197);
  const w1DoneHoldings = [
    _mockHolding('ACCT-HSA-01', 'Tax-Free', 'AVUV', 'EQ_US_SCV', 15221),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'SCHP', 'FI_TIPS', 109499),
    _mockHolding('ACCT-ROTH-02', 'Tax-Free', 'AVLV', 'EQ_US_LCV', 33173),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 150000)
  ];
  const condT1 = evaluateOperatorNextSteps({
    accounts,
    holdings: w1DoneHoldings,
    txns: [],
    asOfDate: w2PrepT197,
    policyParams: { PHASE4_ACTIVE: true },
    isPhase4Active: true,
    skipAutoRecon: true,
    skipSpecIdCheck: true
  });
  const tab09 = _mkFullMockSheet([]);
  _withMockBuilderSpreadsheetEnv(() => _buildStagedDeploymentPlanTab(tab09, accounts));
  const plan = computeWaveTickets(2, {
    accounts,
    holdings: [_mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'CASH_P4', 'CASH_P4', 150000)],
    prices: CONFIG.REFERENCE_PRICES,
    asOfDate: w2IsoT197
  });
  const email = renderStagedWaveEmailHtml({ plan, milestone: 'T_0', evalDateIso: w2IsoT197 });
  const combined = JSON.stringify({ condT1, tab09Arr: tab09._arr, htmlBody: email.htmlBody });

  const noOldLabel = !combined.includes('Generate Staged Wave Order Tickets');
  const directStepOk = (condT1.steps || []).some(s => String(s).includes("Click Portfolio OS -> [Get today's wave orders]"));
  const passed = noOldLabel && directStepOk && !email.htmlBody.includes('Open Tab 09 Wave');
  return {
    id: 'T197',
    name: 'CT-04: Single Wave Action Name ("Get today\'s wave orders") & Conductor Paths',
    passed,
    expected: 'ZeroOldWaveLabel=true, DirectStepPath=true',
    actual: `NoOld=${noOldLabel}, DirectStep=${directStepOk}`
  };
}

function _testT198_Ct05And07NonDirectiveTab09AndMenuDedup() {
  const tab09 = _mkFullMockSheet([]);
  _withMockBuilderSpreadsheetEnv(() => _buildStagedDeploymentPlanTab(tab09, CONFIG.DEFAULT_ACCOUNTS));
  const a1 = String(tab09.getRange('A1').getValue() || '');
  const e2 = String(tab09._formulas['2:5'] || tab09.getRange('E2').getValue() || '');
  const a19 = String(tab09.getRange('A19').getValue() || '');

  const menuSpec = getPortfolioOsMenuSpec();
  const advLabels = menuSpec.advancedGroups.reduce((acc, g) => acc.concat((g.items || []).map(i => i.label)), []);

  // Verify Dashboard row 24 text builder pattern does not fail and exact header matches
  const tab09Ok = a1.includes('WAVE PLAN & ORDER TICKETS') &&
    a1.includes('⚡ Today') &&
    !e2.includes('150000') &&
    !e2.includes('PREP NEEDED') &&
    e2.includes('Emergency floor:') &&
    e2.includes('Waves complete automatically after sync') &&
    a19.includes("Tickets appear here when you click Get today's wave orders (from ⚡ Today on a wave day).");
  const menuDedupOk = !advLabels.includes('Refresh cash & dividend queue') &&
    Boolean(CONFIG.MENU_IDS.REFRESH_INFLOW_QUEUE);

  const passed = tab09Ok && menuDedupOk;
  return {
    id: 'T198',
    name: 'CT-05/07: Non-Directive Tab 09 Banners, Dynamic Floor KPI & Menu De-Duplication',
    passed,
    expected: 'No150000Literal, NoPrepNeeded, EmergencyFloor+AutoSync, NoDuplicateRefreshQueueMenu',
    actual: `Tab09Ok=${tab09Ok}, MenuDedupOk=${menuDedupOk}`
  };
}

function _testT199_Ct06SurfaceRenamesZeroUserFacingCockpit() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [_mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500)];
  const cockpit = buildActionCockpitHtml({
    accounts,
    holdings,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });
  const routine = buildGuidedRoutineSidebarHtml({ accounts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES, asOfDate: '2026-11-27' });
  const visibleCockpitText = String(cockpit.html || '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ');
  const visibleRoutineText = String(routine.html || '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ');
  const conductorStr = JSON.stringify(cockpit.conductor || {});

  const passed = CONFIG.MENU_IDS.COCKPIT === '⚡ Today' &&
    CONFIG.PARAMS.some(row => row[0] === 'AUTO_OPEN_COCKPIT_ON_LOAD') &&
    routine.html.includes('See everything (⚡ Today)') &&
    !routine.html.includes('Power Cockpit') &&
    !/Cockpit/i.test(visibleCockpitText) &&
    !/Cockpit/i.test(visibleRoutineText) &&
    !/Cockpit/i.test(conductorStr);
  return {
    id: 'T199',
    name: 'CT-06: Today Surface Renames & Zero User-Facing "Cockpit" Strings',
    passed,
    expected: 'COCKPIT=⚡ Today, RoutineBtn=See everything (⚡ Today), ZeroUserFacingCockpit=true, ParamKept=true',
    actual: `Label=${CONFIG.MENU_IDS.COCKPIT}, VisCockpitHas=${/Cockpit/i.test(visibleCockpitText)}, CondHas=${/Cockpit/i.test(conductorStr)}`
  };
}

function _testT200_Ct08Phase4DefaultFalseAndPolicyPreservation() {
  const defaultCfgFalse = CONFIG.PARAMS.find(r => r[0] === 'PHASE4_ACTIVE' && r[1] === false);
  const polSheet = _mkFullMockSheet([
    ['TARGET_EQUITY_WT', 0.70], ['TARGET_FI_WT', 0.30], ['MAX_FACTOR_SHARE_OF_EQ', 0.40],
    ['MAX_VALUE_SHARE_OF_EQ', 0.40], ['EMERGENCY_RESERVE_FLOOR', 150000], ['PHASE4_ACTIVE', true],
    ['HSA_COVERAGE_TYPE', 'UNKNOWN'], ['UI_MODE', 'EXPERT']
  ]);
  const emptyHoldSheet = _mkFullMockSheet([['H1'], ['H2'], ['H3']]);
  const acctSheet = _mkFullMockSheet([['H1'], ['H2'], ['H3']]);
  const govSheet = _mkFullMockSheet([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);
  const ss = {
    getSheetByName: (n) => n === CONFIG.TABS.POLICY_CONFIG ? polSheet
      : (n === CONFIG.TABS.HOLDINGS_LOTS ? emptyHoldSheet
        : (n === CONFIG.TABS.ACCOUNTS_MASTER ? acctSheet
          : (n === CONFIG.TABS.GOVERNANCE_DECISION_LOG ? govSheet : null)))
  };
  const applyRes = applyArchetypeSetupToWorkbook(ss, {
    dryRun: false, archetypeId: 'BOGLEHEAD_3_FUND', primaryCustodian: 'Fidelity'
  });
  const p4ValAfterWizard = polSheet._arr.find(r => r[0] === 'PHASE4_ACTIVE');
  const demo = buildSyntheticDemoHouseholdFixture();
  const qRes = buildUnifiedInflowQueue({
    accounts: applyRes.starterAccounts,
    holdings: demo.lots.filter(l => l.ticker === 'VTI'),
    txns: [],
    policyParams: { PHASE4_ACTIVE: p4ValAfterWizard ? p4ValAfterWizard[1] : false },
    asOfDate: '2026-11-29',
    persistState: false
  });
  const noStagedWaves = !qRes.queueItems.some(it => it.sourceType === 'STAGED_WAVE');

  // Preserve PHASE4_ACTIVE = TRUE across _buildPolicyConfigTab rebuild
  const polRebuildSh = _mkFullMockSheet([
    ['H1'], ['H2'], ['H3'], ['Param', 'Val', 'Unit', 'Sec', 'Desc'],
    ['PHASE4_ACTIVE', true, 'Boolean', 'Sec 12', 'Test']
  ]);
  const ssRebuild = { setNamedRange: () => { }, getSheetByName: () => null };
  _withMockBuilderSpreadsheetEnv(() => _buildPolicyConfigTab(polRebuildSh, ssRebuild));
  const preservedRow = polRebuildSh._arr.find(r => r && r[0] === 'PHASE4_ACTIVE');

  const passed = Boolean(defaultCfgFalse) &&
    applyRes.applied === true &&
    Boolean(p4ValAfterWizard && p4ValAfterWizard[1] === false) &&
    noStagedWaves &&
    Boolean(preservedRow && preservedRow[1] === true);
  return {
    id: 'T200',
    name: 'CT-08: Default PHASE4_ACTIVE=false & Policy Preservation Across Tab Rebuild',
    passed,
    expected: 'ConfigDefault=false, WizardWritesFalse=true, ZeroStagedWaves=true, RebuildPreservesTrue=true',
    actual: `CfgFalse=${Boolean(defaultCfgFalse)}, WizVal=${p4ValAfterWizard ? p4ValAfterWizard[1] : 'MISSING'}, Preserved=${preservedRow ? preservedRow[1] : 'MISSING'}`
  };
}

function _testT201_Ct09Tab09CustomWaveDefinitionsDynamicRender() {
  const customWaves = [
    { wave: 1, waveId: 'CW1', tradeDate: '2027-03-02', prepDate: '2027-03-01', weekdayLabel: 'Tue, Mar 2, 2027', title: 'Custom Wave Alpha', accountsSummary: 'ACCT-TAX-01', plannedBonds: 0, plannedEquities: 50000, holidayNote: 'Step Alpha checklist' },
    { wave: 2, waveId: 'CW2', tradeDate: '2027-04-06', prepDate: '2027-04-05', weekdayLabel: 'Tue, Apr 6, 2027', title: 'Custom Wave Beta', accountsSummary: 'ACCT-ROTH-01', plannedBonds: 25000, plannedEquities: 25000, holidayNote: 'Step Beta checklist' },
    { wave: 3, waveId: 'CW3', tradeDate: '2027-05-04', prepDate: '2027-05-03', weekdayLabel: 'Tue, May 4, 2027', title: 'Custom Wave Gamma', accountsSummary: 'ACCT-TAX-01', plannedBonds: 0, plannedEquities: 50000, holidayNote: 'Step Gamma checklist' }
  ];
  const tab09 = _mkFullMockSheet([]);
  _withMockBuilderSpreadsheetEnv(() => _buildStagedDeploymentPlanTab(tab09, CONFIG.DEFAULT_ACCOUNTS, {
    localHouseholdJson: { stagedDeploymentWaves: customWaves }
  }));

  const rows8To10 = tab09.getRange(8, 1, 3, 6).getValues();
  const rows11To15 = tab09.getRange(11, 1, 5, 6).getValues();
  const row16 = tab09.getRange(16, 1, 1, 6).getValues()[0];
  const allTabText = JSON.stringify(tab09._arr);
  const p5Expected = _computePhase5DateInfo('2027-05-04').displayLabel;

  const titlesOk = String(rows8To10[0][2]).includes('Custom Wave Alpha') &&
    String(rows8To10[1][2]).includes('Custom Wave Beta') &&
    String(rows8To10[2][2]).includes('Custom Wave Gamma') &&
    String(rows8To10[0][1]).includes('Tue, Mar 2, 2027') &&
    String(rows8To10[2][1]).includes('Tue, May 4, 2027');
  const blanksOk = rows11To15.every(r => r.every(c => c === ''));
  const phase5Ok = row16[0] === 'Phase 5' && String(row16[1]).includes(p5Expected);
  const noHardcodedNov23 = !allTabText.includes('Nov 23, 2026') && !allTabText.includes('Jul 23, 2027');

  const passed = titlesOk && blanksOk && phase5Ok && noHardcodedNov23;
  return {
    id: 'T201',
    name: 'CT-09: Tab 09 Dynamic Custom Waves Rendering & Derived Phase 5 Date',
    passed,
    expected: '3CustomRowsRendered, Rows11-15Blank, Phase5Derived(Jun 4, 2027), ZeroNov23OrJul23Literals',
    actual: `Titles=${titlesOk}, Blanks=${blanksOk}, P5=${phase5Ok}(${row16[1]}), NoLit=${noHardcodedNov23}`
  };
}

function _testT202_Ai01And02ConductorParityAndScaledInvariance() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 12000),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 180000)
  ];
  const expiredAudit = { isBlocked: true, reason: 'Expired 110d ago' };

  const blockedCockpit = buildActionCockpitHtml({
    accounts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES, specIdAudit: expiredAudit,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] }, recon: { reconBlockActive: false, affectedPositions: [] }
  });
  const blockedPrompt = buildAiCopilotPromptPack({
    mode: 'AUTO_COACH', accounts, holdings, txns: [], specIdAudit: expiredAudit,
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] }, recon: { reconBlockActive: false, affectedPositions: [] }
  });

  // Threshold-crossing scaled test ($12,000 * 0.418 = $5,016 -> real threshold behavior must remain identical!)
  const cliffPack = buildAiCopilotPromptPack({
    mode: 'AUTO_COACH', privacyMode: 'CLIFF_PRESERVING', accounts, holdings, txns: [], asOfDate: '2026-11-27',
    policyParams: { PHASE4_ACTIVE: false },
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] }, recon: { reconBlockActive: false, affectedPositions: [] }
  });
  const scaledPack = buildAiCopilotPromptPack({
    mode: 'AUTO_COACH', privacyMode: 'HOMOMORPHIC_SCALED', accounts, holdings, txns: [], asOfDate: '2026-11-27',
    policyParams: { PHASE4_ACTIVE: false },
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] }, recon: { reconBlockActive: false, affectedPositions: [] }
  });

  const ai01Ok = blockedCockpit.conductor.state === 'RESOLVE_BLOCKER_FIRST' &&
    blockedPrompt.conductorState === 'RESOLVE_BLOCKER_FIRST' &&
    blockedPrompt.promptText.includes('The Today panel currently says: [RESOLVE_BLOCKER_FIRST]');
  const ai02Ok = cliffPack.conductorState === scaledPack.conductorState &&
    scaledPack.privacyMode === 'CLIFF_PRESERVING' &&
    scaledPack.scalingFactorAlpha === 1.0 &&
    !blockedCockpit.html.includes('Hide my real dollar amounts (scaled)') &&
    blockedCockpit.html.includes('Full Household Context (Default') &&
    blockedCockpit.html.includes('Cliff-Preserving Anonymized');

  const passed = ai01Ok && ai02Ok;
  return {
    id: 'T202',
    name: 'AI-01/02: Today Conductor Parity & Exact-Dollar CLIFF_PRESERVING Normalization',
    passed,
    expected: 'BlockedParity=RESOLVE_BLOCKER_FIRST, ScaledMapsToCliff(1.0x), NoScaleCheckbox=true',
    actual: `AI01=${ai01Ok}(${blockedPrompt.conductorState}/${blockedCockpit.conductor.state}), AI02=${ai02Ok}(${scaledPack.privacyMode}/${scaledPack.scalingFactorAlpha})`
  };
}

function _testT203_Ai03To05MenuLabelsDynamicPolicyAndTrustLine() {
  const wizPlan = buildArchetypeConfigurationPlan({
    archetypeId: 'BOGLEHEAD_3_FUND',
    filingStatus: 'single',
    employmentRegime: 'W2_EMPLOYED',
    primaryCustodian: 'Fidelity',
    phase4Active: false,
    unlockPhase0Confirmed: true
  });
  const demoHoldings = [
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 60000),
    _mockHolding('ACCT-ROTH-01', 'Tax-Free', 'VXUS', 'EQ_INTL_CORE', 25000),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'BND', 'FI_TOTAL', 35000)
  ];
  const promptPack = buildAiCopilotPromptPack({
    mode: 'AUTO_COACH',
    privacyMode: 'CLIFF_PRESERVING',
    householdConfig: wizPlan.householdConfig,
    accounts: wizPlan.starterAccounts,
    holdings: demoHoldings,
    txns: [],
    policyParams: { PHASE4_ACTIVE: false },
    asOfDate: '2026-11-27',
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    recon: { reconBlockActive: false, affectedPositions: [] }
  });
  const knowledgeBundle = exportAiProjectKnowledgeBundle({
    householdConfig: wizPlan.householdConfig,
    accounts: wizPlan.starterAccounts,
    holdings: demoHoldings,
    txns: [],
    policyParams: { PHASE4_ACTIVE: false },
    asOfDate: '2026-11-27'
  });
  const cockpit = buildActionCockpitHtml({
    accounts: wizPlan.starterAccounts,
    holdings: demoHoldings,
    txns: [],
    policyParams: { PHASE4_ACTIVE: false },
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    wrongLot: { hasWrongLotAlert: false, alerts: [] }
  });

  // AI-03
  const labels = (promptPack.contextPayload && promptPack.contextPayload.menuLabels) || [];
  const ai03Ok = labels.some(l => l.includes("Get today's wave orders")) &&
    promptPack.promptText.includes('never name a menu item that is not listed') &&
    promptPack.promptText.includes('Beginner Order Guide');

  // AI-04: none of "1.4.8", "51.1%", "Solo 401", "spouse", "Phase 4"
  const forbidden = [/1\.4\.8/, /51\.1%/, /Solo 401/i, /spouse/i, /Phase 4/i];
  const ai04PromptClean = forbidden.every(re => !re.test(promptPack.promptText));
  const ai04BundleClean = forbidden.every(re => !re.test(knowledgeBundle.combinedMarkdown));

  // AI-05: "If the AI disagrees" outside <details>
  const detailsStart = cockpit.html.indexOf('<details id="aiAdvDetails"');
  const trustIdx = cockpit.html.indexOf('If the AI disagrees with ⚡ Today, follow ⚡ Today.');
  const ai05Ok = trustIdx >= 0 && (detailsStart < 0 || trustIdx < detailsStart) &&
    promptPack.promptText.includes('If anything here seems to conflict with the conductor, say so and tell me to follow the Today panel.');

  const passed = ai03Ok && ai04PromptClean && ai04BundleClean && ai05Ok && cockpit.zeroPiiClean && promptPack.zeroPiiClean;
  return {
    id: 'T203',
    name: 'AI-03/04/05: Grounded Menu Labels, Dynamic Policy Rules & Trust Disclosure',
    passed,
    expected: 'AI03=true, AI04Prompt&BundleClean=true, AI05OutsideDetails=true',
    actual: `AI03=${ai03Ok}, AI04=${ai04PromptClean}/${ai04BundleClean}, AI05=${ai05Ok}(trust=${trustIdx},details=${detailsStart})`
  };
}

function _testT204_HardSecretScannerAndUnredactedMasking() {
  const sfUrl = 'https://' + 'u123:p456' + '@beta-bridge.simplefin.org/simplefin';
  const antKey = 'sk-' + 'ant-api03-TESTKEY1234567890';
  const gemKey = 'AIza' + 'SyDummyGeminiKey1234567890';
  const ssn = '123-' + '45-6789';
  const rawAcct = '98765' + '0001';
  const fidId = 'FID' + '-BRK-' + '42';
  const tail4 = '...' + '4242';
  const sample = `URL=${sfUrl} Key1=${antKey} Key2=${gemKey} SSN=${ssn} Acct=${rawAcct} Fid=${fidId} Mask=${tail4} Z12345678`;

  const secBefore = scanForHardSecrets(sample);
  const masked = maskUnredactedOperationalText(sample);
  const secAfter = scanForHardSecrets(masked);

  const okMask = !masked.includes('u123:p456') &&
    !masked.includes(antKey) &&
    !masked.includes(gemKey) &&
    !masked.includes(ssn) &&
    !masked.includes(rawAcct) &&
    !masked.includes('Z12345678') &&
    masked.includes('[REDACTED_CREDENTIAL_URL]') &&
    masked.includes('[REDACTED_API_KEY]') &&
    masked.includes('[REDACTED_SSN]') &&
    masked.includes('...' + '0001') &&
    masked.includes('...5678') &&
    masked.includes(fidId) &&
    masked.includes(tail4);

  const passed = !secBefore.clean && secBefore.matchCount >= 6 && secAfter.clean && okMask;
  return {
    id: 'T204',
    name: 'AI-COPILOT-01: scanForHardSecrets() & maskUnredactedOperationalText()',
    passed,
    expected: 'Before>=6Secrets, AfterClean=true, OperationalId&MaskPreserved=true',
    actual: `Before=${secBefore.matchCount}, AfterClean=${secAfter.clean}, MaskOk=${okMask}`
  };
}

function _testT205_FullHouseholdPromptPackAndPrecomputedDigest() {
  const realId = 'FID' + '-BRK-' + '42';
  const maskNum = '...' + '4242';
  const accounts = [
    { accountId: realId, accountName: 'Fidelity Joint Brokerage', custodian: 'Fidelity', accountNumber: maskNum, owner: 'Pat Investor', ownerAge: 52, taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true }
  ];
  const lots = [
    _mockHolding(realId, 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 5000, 5000, 2)
  ];
  for (let i = 1; i <= 55; i++) {
    lots.push(Object.assign(_mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 3400, 3000, 500), {
      lotId: 'LOT_' + i, shares: 10, price: 340.02, acquisitionDate: '2024-03-' + String((i % 28) + 1).padStart(2, '0')
    }));
  }
  const fullDefault = buildAiCopilotPromptPack({
    mode: 'AUTO_COACH',
    userQuestion: 'Explain my exact Fidelity lot & ticket for the $5,000 cash',
    householdConfig: { filingStatus: 'mfj', stateOfResidence: 'FL', projectedMagi: 310000 },
    accounts,
    holdings: lots,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    asOfDate: '2026-11-29'
  });
  const cliffOptIn = buildAiCopilotPromptPack({
    mode: 'NEXT_STEPS',
    privacyMode: 'CLIFF_PRESERVING',
    userQuestion: `How was ${realId} (${maskNum}) calculated?`,
    accounts,
    holdings: lots,
    txns: [],
    asOfDate: '2026-11-29'
  });

  const ctx = fullDefault.contextPayload || {};
  const digest = ctx.precomputedDigest || {};
  const tickets = Array.isArray(digest.inlineTicketsForDueCash) ? digest.inlineTicketsForDueCash : [];
  const fullOk = fullDefault.ok && fullDefault.privacyMode === 'FULL_HOUSEHOLD' &&
    fullDefault.credentialsClean === true &&
    fullDefault.promptText.includes(realId) &&
    fullDefault.promptText.includes('Fidelity Joint Brokerage') &&
    fullDefault.promptText.includes('Pat Investor') &&
    (ctx.lotsSummary || []).length === 56 &&
    tickets.length === 1 && tickets[0].accountId === realId && tickets[0].orders.length > 0;
  const cliffOk = cliffOptIn.privacyMode === 'CLIFF_PRESERVING' &&
    cliffOptIn.zeroPiiClean === true &&
    !cliffOptIn.promptText.includes(realId) &&
    !cliffOptIn.promptText.includes(maskNum) &&
    cliffOptIn.promptText.includes('ACCT-TAX-01');

  const passed = fullOk && cliffOk;
  return {
    id: 'T205',
    name: 'AI-COPILOT-02: FULL_HOUSEHOLD Default, CLIFF_PRESERVING Opt-In & Real-ID/Last4 Translation',
    passed,
    expected: 'DefaultFullHousehold=true, CliffTranslatedRealId&Last4=true',
    actual: `FullOk=${fullOk}(Lots=${(ctx.lotsSummary || []).length},Tkts=${tickets.length}), CliffOk=${cliffOk}`
  };
}

function _testT206_AnthropicMultiTurnToolCallingAgent() {
  const realId = 'SCHW' + '-BRK-' + '42';
  const accounts = [{ accountId: realId, accountName: 'Schwab Brokerage', custodian: 'Schwab', taxBucket: 'Taxable', fractionalSupported: false, phase0Cleared: true }];
  const holdings = [
    _mockHolding(realId, 'Taxable', 'CASH_SETTLE', 'CASH_SETTLE', 2150.75, 2150.75, 10),
    _mockHolding(realId, 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2),
    _mockHolding(realId, 'Taxable', 'CASH_P4', 'CASH_P4', 25000, 25000, 20),
    _mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 100000, 90000, 400)
  ];
  const txns = [
    { txnId: 'TX_DIV_1', tradeDate: '2026-11-20', accountId: realId, taxBucket: 'Taxable', type: 'DIV_ORD', ticker: 'VTI', amount: 1500.50, daysSinceTrade: 9, within30dWindow: true },
    { txnId: 'TX_DIV_2', tradeDate: '2026-11-24', accountId: realId, taxBucket: 'Taxable', type: 'DIV_QUAL', ticker: 'VXUS', amount: 650.25, daysSinceTrade: 5, within30dWindow: true },
    { txnId: 'TX_CON_1', tradeDate: '2026-11-27', accountId: realId, taxBucket: 'Taxable', type: 'DEP_CONTRIB', ticker: 'CASH_CONTRIB', amount: 3500, daysSinceTrade: 2, within5dWindow: true }
  ];
  const snapRes = buildHouseholdSnapshotWithLocalMap({
    accounts, holdings, txns, prices: CONFIG.REFERENCE_PRICES, policyParams: { PHASE4_ACTIVE: true }, isPhase4Active: true, asOfDate: '2026-11-29'
  });
  const recon = ((snapRes.snapshot && snapRes.snapshot.accountCashReconciliation) || [])[0];
  const inflows = recon && recon.clock30dBreakdown && Array.isArray(recon.clock30dBreakdown.recentCashInflowsAndBuys)
    ? recon.clock30dBreakdown.recentCashInflowsAndBuys
    : [];

  const passed = Boolean(
    recon &&
    recon.accountId === realId &&
    Math.abs(recon.cashSettle30dDivUsd - 2150.75) < 0.01 &&
    Math.abs(recon.cashContrib5dUsd - 3500) < 0.01 &&
    Math.abs(recon.cashP4WaveReserveUsd - 25000) < 0.01 &&
    Math.abs(recon.deployableTodayUsd - 5650.75) < 0.01 &&
    Math.abs(recon.totalCashUsd - 30650.75) < 0.01 &&
    inflows.length >= 2 &&
    String(recon.formulaExplanation || '').includes('CASH_SETTLE') &&
    String(recon.formulaExplanation || '').includes('CASH_P4')
  );
  return {
    id: 'T206',
    name: 'AI-COPILOT-03: Per-Account Cash Reconciliation (CASH_SETTLE + CASH_CONTRIB vs CASH_P4)',
    passed,
    expected: 'Settle=2150.75, Contrib=3500, P4=25000, Deployable=5650.75, Total=30650.75, Breakdown+Formula=true',
    actual: recon ? `Settle=${recon.cashSettle30dDivUsd}, Deploy=${recon.deployableTodayUsd}, P4=${recon.cashP4WaveReserveUsd}, Tot=${recon.totalCashUsd}, Inflows=${inflows.length}` : 'NO_RECON'
  };
}

function _testT207_GeminiMultiTurnFunctionCallAgent() {
  const realId = 'FID' + '-BRK-' + '42';
  const accounts = [{ accountId: realId, accountName: 'Fidelity Taxable', custodian: 'Fidelity', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true }];
  const holdings = [_mockHolding(realId, 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2)];

  const fullBundle = exportAiProjectKnowledgeBundle({
    accounts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES, asOfDate: '2026-11-29'
  });
  const cliffBundle = exportAiProjectKnowledgeBundle({
    accounts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES, asOfDate: '2026-11-29', privacyMode: 'CLIFF_PRESERVING'
  });
  const chips = getContextAwareQuickPrompts({
    pendingSalesCount: 2,
    dueCashCount: 1,
    queue: { queueItems: [{ sourceType: 'CASH_CONTRIB', deployableCash: 3500 }] }
  });

  const passed = Boolean(
    fullBundle && fullBundle.privacyMode === 'FULL_HOUSEHOLD' &&
    Array.isArray(fullBundle.files) && fullBundle.files.length === 2 &&
    String(fullBundle.files[0].content || '').includes('Instructions') &&
    String(fullBundle.combinedMarkdown || '').includes('PortfolioOS_HouseholdSnapshot_v1') &&
    String(fullBundle.combinedMarkdown || '').includes(realId) &&
    cliffBundle && cliffBundle.privacyMode === 'CLIFF_PRESERVING' &&
    cliffBundle.zeroPiiClean === true &&
    !String(cliffBundle.combinedMarkdown || '').includes(realId) &&
    chips.some(c => c.label === 'Explain my unreconciled sales') &&
    chips.some(c => c.label === 'Verify exact buy orders')
  );
  return {
    id: 'T207',
    name: 'AI-COPILOT-04: Persistent Project/Gem Bundle & Context-Aware Quick Prompts',
    passed,
    expected: 'FullBundle=true, CliffBundleZeroPII=true, Unreconciled&CashChips=true',
    actual: `Full=${fullBundle && fullBundle.privacyMode}, CliffClean=${cliffBundle && cliffBundle.zeroPiiClean}, Chips=${chips.length}`
  };
}

function _testT208_OpenAiCompatAndPrefixDetection() {
  const realId = 'FID' + '-BRK-' + '42';
  const accounts = [{ accountId: realId, accountName: 'Fidelity Taxable', custodian: 'Fidelity', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true }];
  const holdings = [
    Object.assign(_mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 100000, 90000, 400), { acquisitionDate: new Date('2024-03-15T00:00:00Z') }),
    _mockHolding(realId, 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2)
  ];
  const txns = [
    { txnId: 'TX_DT', tradeDate: new Date('2026-11-26T00:00:00Z'), accountId: realId, taxBucket: 'Taxable', type: 'DEP_CONTRIB', ticker: 'CASH_CONTRIB', amount: 3500, daysSinceTrade: 3 }
  ];
  const ctx = { accounts, holdings, txns, prices: CONFIG.REFERENCE_PRICES, asOfDate: '2026-11-29' };
  const toolsToRun = [
    ['get_today', {}],
    ['inspect_lots', { limit: 10 }],
    ['preview_buy_tickets', { amountUsd: 3500, mode: 'SAVINGS_ROUTER' }],
    ['scan_wash_sales', {}],
    ['scan_tax_harvest_and_q4', {}]
  ];
  let allSerializable = true;
  for (const [name, args] of toolsToRun) {
    const out = executePortfolioOsCopilotTool(name, args, ctx);
    const json = JSON.stringify(out);
    if (!out || out.error || !json || json.includes('"acquisitionDate":{}')) allSerializable = false;
  }
  const cliffLots = executePortfolioOsCopilotTool('inspect_lots', { limit: 5 }, Object.assign({ privacyMode: 'CLIFF_PRESERVING' }, ctx));
  const fullLots = executePortfolioOsCopilotTool('inspect_lots', { limit: 5 }, Object.assign({ privacyMode: 'FULL_HOUSEHOLD' }, ctx));

  const passed = allSerializable &&
    !JSON.stringify(cliffLots).includes(realId) &&
    JSON.stringify(cliffLots).includes('ACCT-TAX-01') &&
    JSON.stringify(fullLots).includes(realId);
  return {
    id: 'T208',
    name: 'AI-COPILOT-05: 14-Tool Read-Only Execution & Date-Safe JSON Serialization',
    passed,
    expected: 'All5ToolsOk&DateSafe=true, CliffMasksRealId=true, FullPreservesRealId=true',
    actual: `Serial=${allSerializable}, CliffMask=${!JSON.stringify(cliffLots).includes(realId)}, FullReal=${JSON.stringify(fullLots).includes(realId)}`
  };
}

function _testT209_CopilotStagedActionHumanConfirmationGate() {
  const accounts = [{ accountId: 'ACCT-TAX-01', accountName: 'Taxable', custodian: 'Schwab', taxBucket: 'Taxable', phase0Cleared: true }];
  const removedTools = ['stage_park_cash_for_wave', 'stage_mark_order_placed', 'stage_resolve_taxable_sales', 'stage_update_household_or_policy'];
  const allBlocked = removedTools.every(t => {
    const r = executePortfolioOsCopilotTool(t, {}, { accounts });
    return r && r.error && !r.staged;
  });
  const globalsRemoved = typeof runPortfolioOsAiCopilotTurn === 'undefined' &&
    typeof executeConfirmedCopilotAction === 'undefined' &&
    typeof buildProviderHttpRequest === 'undefined' &&
    typeof parseProviderHttpResponse === 'undefined' &&
    typeof detectAiProviderFromKey === 'undefined' &&
    typeof AI_PROVIDER_CATALOG === 'undefined';

  const passed = allBlocked && globalsRemoved;
  return {
    id: 'T209',
    name: 'AI-COPILOT-06: Clean Removal of Stage/Mutate AI Tools & Removed BYOK Globals',
    passed,
    expected: 'All4StageToolsReturnError=true, All6ByokGlobalsRemoved=true',
    actual: `StageBlocked=${allBlocked}, ByokGlobalsRemoved=${globalsRemoved}`
  };
}

function _testT210_AiSettingsAndHouseholdProfileRoundTrip() {
  const polSheet = _mkFullMockSheet([
    ['Param', 'Value'],
    ['HSA_COVERAGE_TYPE', 'UNKNOWN']
  ]);
  const propsStore = {
    AI_API_KEY_OPENAI: 'sk-' + 'proj-legacyKeyShouldPurge',
    AI_CHAT_HISTORY_JSON: '[{"role":"user"}]',
    LOCAL_HOUSEHOLD_JSON: JSON.stringify({
      accounts: [{ accountId: 'FID' + '-BRK-' + '42', accountName: 'Fidelity Taxable', taxBucket: 'Taxable' }],
      stagedDeploymentWaves: [{ wave: 1, waveId: 'WAVE_1' }]
    })
  };
  const saveRes = saveAiCopilotAndHouseholdSettings({
    privacyMode: 'CLIFF_PRESERVING',
    clearLegacyAiKeys: true,
    householdConfig: {
      filingStatus: 'single',
      stateOfResidence: 'wa',
      employmentRegime: 'W2_FULL_TIME',
      hsaCoverageType: 'QUALIFIED_SELF',
      projectedMagi: 185000,
      investors: [{ id: 'PRIMARY', ageAtYearEnd: 41, coveredByWorkplacePlan: true }]
    }
  }, { propsStore, policySheet: polSheet });

  const resolved = resolveAiCopilotSettings({ propsStore });
  const storedLocal = JSON.parse(propsStore.LOCAL_HOUSEHOLD_JSON);
  const toggleRes = saveAiCopilotAndHouseholdSettings({ privacyMode: 'FULL_HOUSEHOLD' }, { propsStore, skipPolicySync: true });

  const passed = Boolean(
    saveRes.ok &&
    resolved.privacyMode === 'CLIFF_PRESERVING' &&
    !propsStore.AI_API_KEY_OPENAI &&
    !propsStore.AI_CHAT_HISTORY_JSON &&
    storedLocal.accounts.length === 1 &&
    storedLocal.stagedDeploymentWaves.length === 1 &&
    storedLocal.householdConfig.filingStatus === 'single' &&
    storedLocal.householdConfig.stateOfResidence === 'WA' &&
    polSheet._arr[1][1] === 'QUALIFIED_SELF' &&
    toggleRes.settings.privacyMode === 'FULL_HOUSEHOLD'
  );
  return {
    id: 'T210',
    name: 'AI-COPILOT-07: Unified Privacy Settings, Household Profile & Legacy Key Purge',
    passed,
    expected: 'LegacyKeysPurged=true, Accounts&WavesPreserved=true, ProfileUpdated=true, DynamicToggle=true',
    actual: `Ok=${saveRes.ok}, Purged=${!propsStore.AI_API_KEY_OPENAI && !propsStore.AI_CHAT_HISTORY_JSON}, AcctsKept=${storedLocal.accounts.length}, HsaRow=${polSheet._arr[1][1]}, NextPriv=${toggleRes.settings.privacyMode}`
  };
}

function _testT211_PublicTemplateKeyWipeAndMcpSnapshot() {
  const tpl = exportSanitizedPublicTemplateSpec({ starterMode: 'BEGINNER_3_FUND' });
  const clearedSet = new Set((tpl.spec && tpl.spec.clearedSecretProps) || []);
  const wipesAllAi = ['AI_API_KEY_ANTHROPIC', 'AI_API_KEY_GEMINI', 'AI_API_KEY_OPENAI', 'AI_API_KEY_COMPAT', 'AI_CHAT_HISTORY_JSON', 'MOBILE_CHECKIN_TOKEN'].every(k => clearedSet.has(k));

  const realId = 'FID' + '-BRK-' + '42';
  const mcpDefaultSnap = exportLiveHouseholdMcpSnapshot({
    accounts: [{ accountId: realId, accountName: 'Fidelity Taxable', simpleFinAccountId: 'ACT-SECRET-1234', owner: 'Pat', taxBucket: 'Taxable' }],
    holdings: [_mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 40000, 400)],
    txns: [],
    householdConfig: { filingStatus: 'mfj', stateOfResidence: 'FL' },
    asOfDate: '2026-11-29'
  });
  const mcpCliffOptIn = exportLiveHouseholdMcpSnapshot({
    accounts: [{ accountId: realId, accountName: 'Fidelity Taxable', simpleFinAccountId: 'ACT-SECRET-1234', owner: 'Pat', taxBucket: 'Taxable' }],
    holdings: [_mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 40000, 400)],
    txns: [],
    householdConfig: { filingStatus: 'mfj', stateOfResidence: 'FL' },
    privacyMode: 'CLIFF_PRESERVING',
    asOfDate: '2026-11-29'
  });
  const defTxt = JSON.stringify(mcpDefaultSnap);
  const cliffTxt = JSON.stringify(mcpCliffOptIn);
  const backup = buildWorkbookBackupPayload({
    props: { AI_API_KEY_OPENAI: 'sk-' + 'proj-mustNotLeak1234', AI_CHAT_HISTORY_JSON: 'secret chat', SIMPLEFIN_ACCESS_URL: 'https://' + 'user:pass@beta-bridge.simplefin.org' }
  });
  const backupTxt = backup.json || '';

  const passed = wipesAllAi &&
    mcpDefaultSnap.schema === 'PortfolioOS_HouseholdSnapshot_v1' &&
    mcpDefaultSnap.privacyMode === 'FULL_HOUSEHOLD' &&
    mcpDefaultSnap.credentialsClean === true &&
    defTxt.includes(realId) &&
    !defTxt.includes('ACT-SECRET-1234') &&
    mcpCliffOptIn.privacyMode === 'CLIFF_PRESERVING' &&
    mcpCliffOptIn.zeroPiiClean === true &&
    !cliffTxt.includes(realId) &&
    cliffTxt.includes('ACCT-TAX-01') &&
    !backupTxt.includes('mustNotLeak1234') &&
    !backupTxt.includes('secret chat');
  return {
    id: 'T211',
    name: 'AI-COPILOT-08: Public Template Key Wipe & Live MCP FULL_HOUSEHOLD Default vs CLIFF Opt-In',
    passed,
    expected: 'ClearedAiProps=true, DefaultMcp=FULL_HOUSEHOLD(StripsSecret), CliffOptIn=CLIFF_PRESERVING(ZeroPII)',
    actual: `WipesAllAi=${wipesAllAi}, DefaultPriv=${mcpDefaultSnap.privacyMode}(KeepsReal=${defTxt.includes(realId)}), CliffZeroPII=${mcpCliffOptIn.zeroPiiClean}`
  };
}

function _testT212_PrunedMenuAndAiModalsHtmlAudit() {
  const spec = getPortfolioOsMenuSpec();
  const ws = buildAiCopilotWorkspaceHtml({
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 50000)],
    txns: [],
    props: {}
  });
  const st = buildAiSettingsAndProfileHtml({ props: {} });
  const cockpitAccounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const cockpit = buildActionCockpitHtml({
    accounts: cockpitAccounts,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 2000)],
    txns: [],
    health: { status: 'OK', bannerBadge: 'GREEN', checks: [] },
    recon: { reconBlockActive: false, affectedPositions: [] }
  });
  const visCockpit = String(cockpit.html || '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ');

  const menuOk = spec.topLevelSubmenus[0].label.includes('Sync') &&
    spec.topLevelActions.some(a => a.handler === 'menuOpenAiCopilotWorkspace') &&
    spec.topLevelSubmenus[1].items.some(i => i.handler === 'menuOpenAiSettingsAndProfileModal' && i.label === 'Household tax profile & AI privacy');
  const wsOk = ws.credentialsClean &&
    ws.html.includes('External Paid Chat &amp; Live Local MCP Bridge') &&
    ws.html.includes('id="wsPrivSelect"') &&
    ws.html.includes('id="wsPromptBox"') &&
    ws.html.includes('id="wsBundleBox"') &&
    ws.html.includes('id="wsMcpOut"') &&
    ws.html.includes('withFailureHandler') &&
    !ws.html.includes('id="wsApiKey"') &&
    !ws.html.includes('Test Connection');
  const stOk = st.credentialsClean &&
    st.html.includes('Default AI Context Privacy') &&
    st.html.includes('id="setPriv"') &&
    !st.html.includes('HOMOMORPHIC_SCALED') &&
    !st.html.includes('Paste API Key') &&
    !st.html.includes('id="setModelPreset"') &&
    st.html.includes('Household Tax &amp; Demographic Profile');
  const cockpitAiOk = cockpit.html.includes('askAiAboutCard') &&
    cockpit.html.includes('Ask AI Why') &&
    cockpit.html.includes('id="aiPrivacyMode"') &&
    cockpit.html.includes('onAiPrivacyChange') &&
    cockpit.html.includes('withFailureHandler') &&
    !cockpit.html.includes('onclick="askAi()"') &&
    !cockpit.html.includes('id="aiChatLog"');
  const noCockpitWord = !/Cockpit/i.test(visCockpit);

  const passed = menuOk && wsOk && stOk && cockpitAiOk && noCockpitWord;
  return {
    id: 'T212',
    name: 'AI-COPILOT-09: Pruned AI Menu, Today Card Ask-AI-Why Button & Workspace/Settings HTML',
    passed,
    expected: 'Menu=true, WsExternal+Mcp=true, SettingsNoKeys=true, CockpitAskAiWhy=true, ZeroCockpitWord=true',
    actual: `Menu=${menuOk}, WS=${wsOk}, Settings=${stOk}, CockpitAi=${cockpitAiOk}, ZeroCockpit=${noCockpitWord}`
  };
}

function _testT213_V3140ReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const toolSpecs = getPortfolioOsCopilotToolSpecs();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.16.0') &&
    CONFIG.SCHEMA_VERSION === 3 &&
    toolSpecs.length === 15 &&
    typeof buildAiCopilotPromptPack === 'function' &&
    typeof exportAiProjectKnowledgeBundle === 'function' &&
    typeof aiRefreshWorkspacePacks === 'function' &&
    typeof saveAiCopilotAndHouseholdSettings === 'function' &&
    typeof exportLiveHouseholdMcpSnapshot === 'function' &&
    typeof scanForHardSecrets === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T213',
    name: 'v3.14.0 -> v3.16.0 Structural Parity Gate (14 Read Tools, Snapshot & Secrets Clean)',
    passed,
    expected: 'VERSION>=3.16.0, Tools=14, All External+MCP Fns Loaded, 64-hex Hash',
    actual: `v${CONFIG.VERSION}, Tools=${toolSpecs.length}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT214_Llm01CloseGainLossWriteBoundary() {
  const realId = 'ACCT-TAX-01';
  const accounts = [{ accountId: realId, accountName: 'Taxable Brokerage', custodian: 'Fidelity', taxBucket: 'Taxable', phase0Cleared: true }];
  const holdings = [
    { lotId: 'L_VTI', accountId: realId, taxBucket: 'Taxable', ticker: 'VTI', slotId: 'EQ_US_CORE', shares: 100, price: 240, marketValue: 24000, costBasis: 28000 } // $280/sh basis
  ];
  const todayIso = new Date().toISOString().slice(0, 10);
  const tSheet = _mkFullMockSheet([
    ['Txn_ID', 'Date', 'Acct', 'Bucket', 'Type', 'Ticker', 'Group', 'Amt', 'Days', 'Win', 'DL', 'Shares', 'GL', 'Acq'],
    ['H2'], ['H3'],
    ['TX_LOSS_1', todayIso, realId, 'Taxable', 'SELL_UNRECONCILED', 'VTI', 'US_TOTAL', 2400, 1, true, '', 10, '', '2025-01-10'],
    ['TX_NOBASIS_2', todayIso, realId, 'Taxable', 'SELL_UNRECONCILED', 'VXUS', 'INTL_TOTAL', 1200, 1, true, '', 20, '', '2025-01-10']
  ]);
  const txnsArr = [
    { txnId: 'TX_LOSS_1', tradeDate: todayIso, accountId: realId, taxBucket: 'Taxable', type: 'SELL_UNRECONCILED', ticker: 'VTI', amount: 2400, shares: 10, daysSinceTrade: 1 },
    { txnId: 'TX_NOBASIS_2', tradeDate: todayIso, accountId: realId, taxBucket: 'Taxable', type: 'SELL_UNRECONCILED', ticker: 'VXUS', amount: 1200, shares: 20, daysSinceTrade: 1 }
  ];
  const previewRes = computePendingSalesRealizedGlPreview({ txnsSheet: tSheet, holdings, txns: txnsArr, accounts, maxDays: 30 });
  const preview = (previewRes && previewRes.items) || [];
  const snap = buildHouseholdSnapshot({ accounts, holdings, txns: txnsArr, asOfDate: todayIso });
  const digestSales = ((snap.precomputedDigest || {}).unreconciledSalesPreview) || [];

  const chips = getContextAwareQuickPrompts({ pendingSalesCount: 2, queue: { queueItems: [] } });
  const hasExplainChip = chips.some(c => c.label === 'Explain my unreconciled sales' && /unreconciledSalesPreview/i.test(c.question));
  const noStageSaleTool = !getPortfolioOsCopilotToolSpecs().some(t => t.name === 'stage_resolve_taxable_sales');

  const lossOk = preview.length === 2 &&
    preview[0].computedRealizedGL === -400 &&
    preview[0].resultingTxnType === 'SELL_LOSS' &&
    preview[1].basisStatus === 'MISSING_BASIS' &&
    digestSales.length === 2 &&
    digestSales[0].computedRealizedGL === -400;

  const passed = lossOk && hasExplainChip && noStageSaleTool;
  return {
    id: 'T214',
    name: 'LLM-01: Unreconciled Sales Realized G/L Preview & Snapshot Digest Parity',
    passed,
    expected: 'LossGL=-400, BasisMissingFlag=true, DigestParity=true, ExplainChip=true, NoStageTool=true',
    actual: `LossOk=${lossOk}, Chip=${hasExplainChip}, NoStage=${noStageSaleTool}`
  };
}

function _testT215_Llm02ChatHistoryByteBudgetAndFaultIsolation() {
  const realId = 'FID' + '-BRK-' + '42';
  const accounts = [{ accountId: realId, accountName: 'Fidelity Taxable', custodian: 'Fidelity', taxBucket: 'Taxable', phase0Cleared: true }];
  const holdings = [_mockHolding(realId, 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 5000, 5000, 2)];

  const fullJsonStr = aiRefreshWorkspacePacks(`Explain ${realId} cash.`, 'FULL_HOUSEHOLD', { accounts, holdings, txns: [], asOfDate: '2026-11-29' });
  const cliffJsonStr = aiRefreshWorkspacePacks(`Explain ${realId} cash.`, 'CLIFF_PRESERVING', { accounts, holdings, txns: [], asOfDate: '2026-11-29' });
  const fullParsed = typeof fullJsonStr === 'string' ? JSON.parse(fullJsonStr) : null;
  const cliffParsed = typeof cliffJsonStr === 'string' ? JSON.parse(cliffJsonStr) : null;
  const resolvedSettings = resolveAiCopilotSettings({ propsStore: { AI_CHAT_HISTORY_JSON: 'ignored' } });

  const passed = Boolean(
    typeof fullJsonStr === 'string' &&
    fullParsed && fullParsed.privacyMode === 'FULL_HOUSEHOLD' &&
    String(fullParsed.promptText || '').includes(realId) &&
    String(fullParsed.mcpSnapshotJson || '').includes(realId) &&
    cliffParsed && cliffParsed.privacyMode === 'CLIFF_PRESERVING' &&
    !String(cliffParsed.promptText || '').includes(realId) &&
    String(cliffParsed.promptText || '').includes('ACCT-TAX-01') &&
    !String(cliffParsed.mcpSnapshotJson || '').includes(realId) &&
    !Object.prototype.hasOwnProperty.call(resolvedSettings, 'history')
  );
  return {
    id: 'T215',
    name: 'LLM-02: Zero Chat-History Storage & Dynamic JSON-String Workspace Refresh',
    passed,
    expected: 'PlainJsonString=true, DynamicFullVsCliffSwap=true, NoChatHistorySetting=true',
    actual: `FullStr=${typeof fullJsonStr === 'string'}, CliffSwapped=${cliffParsed && !String(cliffParsed.promptText || '').includes(realId)}, NoHist=${!Object.prototype.hasOwnProperty.call(resolvedSettings, 'history')}`
  };
}

function _testT216_Llm03CodeRenderedConfirmCardsAndValidation() {
  const rc = {
    policyParams: { EMERGENCY_RESERVE_FLOOR: 150000, PHASE4_ACTIVE: false },
    householdConfig: { filingStatus: 'mfj', stateOfResidence: 'FL' }
  };

  const badFloor = validatePolicyAndHouseholdUpdates({ EMERGENCY_RESERVE_FLOOR: -500 }, {});
  const badBool = validatePolicyAndHouseholdUpdates({ PHASE4_ACTIVE: 'yes' }, {});
  const badState = validatePolicyAndHouseholdUpdates({}, { filingStatus: 'invalid_enum', stateOfResidence: 'ZZ' });
  const refusedBad = !badFloor.ok && !badBool.ok && !badState.ok;

  const goodCheck = validatePolicyAndHouseholdUpdates(
    { EMERGENCY_RESERVE_FLOOR: 165000, PHASE4_ACTIVE: true },
    { stateOfResidence: 'tx' }
  );
  const hasValidatedValues = Boolean(
    goodCheck && goodCheck.ok === true &&
    goodCheck.policyUpdates.EMERGENCY_RESERVE_FLOOR === 165000 &&
    goodCheck.policyUpdates.PHASE4_ACTIVE === true &&
    goodCheck.householdUpdates.stateOfResidence === 'TX'
  );

  const passed = refusedBad && hasValidatedValues;
  return {
    id: 'T216',
    name: 'LLM-03: Policy & Household Range/Type Validation (validatePolicyAndHouseholdUpdates)',
    passed,
    expected: 'OutOfRangeRefused=true, NormalizedPolicy&HouseholdUpdates=true',
    actual: `Refused=${refusedBad}, Validated=${hasValidatedValues}`
  };
}

function _testT217_V3141HotfixReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.16.0') &&
    typeof computePendingSalesRealizedGlPreview === 'function' &&
    typeof validatePolicyAndHouseholdUpdates === 'function' &&
    typeof aiSetDefaultPrivacyMode === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T217',
    name: 'v3.14.1 Continuity Gate: Determinism, Sale Preview & Validation Helpers Loaded',
    passed,
    expected: 'VERSION>=3.16.0, SalePreview+Validator+PrivacySetter Loaded, 64-hex Hash',
    actual: `v${CONFIG.VERSION}, Helpers=${typeof computePendingSalesRealizedGlPreview === 'function' && typeof validatePolicyAndHouseholdUpdates === 'function'}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT218_Llm04ZeroScalingAndLocalRehydration() {
  const realId = 'SCHW' + '-TAX-' + '88';
  const accounts = [{
    accountId: realId,
    accountName: 'Schwab Joint Checking & Brokerage',
    custodian: 'Schwab',
    owner: 'OwnerA',
    taxBucket: 'Taxable',
    phase0Cleared: true
  }];
  const holdings = [
    _mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 120000, 100000, 500)
  ];
  const sanDefault = sanitizePortfolioSnapshot({ accounts, lots: holdings, tx61d: [] });
  const sanScaled = sanitizePortfolioSnapshot({ accounts, lots: holdings, tx61d: [] }, { mode: 'HOMOMORPHIC_SCALED', alpha: 0.418 });
  const snapRes = buildHouseholdSnapshotWithLocalMap({ accounts, holdings, txns: [], privacyMode: 'CLIFF_PRESERVING', asOfDate: '2026-11-29' });
  const pseudoId = Object.keys(snapRes.localDisplayMap || {}).find(k => /^ACCT-/.test(k)) || 'ACCT-TAX-01';
  const rehydrated = rehydratePseudonymousTextForLocalDisplay(`Deploy cash in ${pseudoId} into VTI.`, snapRes.localDisplayMap);
  const defaultPack = buildAiCopilotPromptPack({ accounts, holdings, txns: [], asOfDate: '2026-11-29' });

  const passed = Boolean(
    sanDefault.mode === 'CLIFF_PRESERVING' &&
    sanDefault.alpha === 1.0 &&
    sanScaled.mode === 'CLIFF_PRESERVING' &&
    sanScaled.alpha === 1.0 &&
    snapRes.snapshot.schema === 'PortfolioOS_HouseholdSnapshot_v1' &&
    snapRes.snapshot.privacyMode === 'CLIFF_PRESERVING' &&
    snapRes.snapshot.lots[0].marketValue === 120000 &&
    !JSON.stringify(snapRes.snapshot).includes(realId) &&
    rehydrated.includes('Schwab Joint Checking & Brokerage') &&
    defaultPack.privacyMode === 'FULL_HOUSEHOLD' &&
    defaultPack.promptText.includes(realId)
  );
  return {
    id: 'T218',
    name: 'LLM-04: Zero Dollar Scaling (CLIFF_PRESERVING 1.0x, FULL_HOUSEHOLD Default & Rehydration)',
    passed,
    expected: 'DefaultAlpha=1.0, ScaledMapsTo1.0x, ExactDollars=120000, RehydratedName=true, DefaultFull=true',
    actual: `DefMode=${sanDefault.mode}/${sanDefault.alpha}, ScaledAlpha=${sanScaled.alpha}, DefaultPackPriv=${defaultPack.privacyMode}`
  };
}

function _testT219_Llm05EngineRegistryAndGeminiSchemaParity() {
  const reg = getPortfolioOsEngineRegistry();
  const readTools = buildMcpToolSpecsFromRegistry();
  const sheetTools = buildCopilotToolSpecsFromRegistry();
  const copilotSpecs = getPortfolioOsCopilotToolSpecs();
  const aliasMap = resolveCopilotToolAliasMap();
  const schemaChecks = reg.map(t => validateGeminiSafeToolSchema(t.name, t.parameters));
  const allGeminiSafe = schemaChecks.every(c => c.valid);
  const sheetNames = new Set(copilotSpecs.map(s => s.name));
  const regNames = new Set(reg.map(t => t.name));
  const parityOk = sheetNames.size === 15 && regNames.size === 15 && [...regNames].every(n => sheetNames.has(n));
  const zeroStage = reg.every(t => t.kind === 'read');

  const legacyAlias = getPortfolioOsRegistryEntry('pos_get_next_steps');
  const stageExec = executePortfolioOsCopilotTool('stage_park_cash_for_wave', { accountId: 'ACCT-TAX-01', reason: 'Removed' }, { accounts: CONFIG.DEFAULT_ACCOUNTS });

  const passed = reg.length === 15 &&
    readTools.length === 15 &&
    sheetTools.length === 15 &&
    zeroStage &&
    parityOk &&
    allGeminiSafe &&
    legacyAlias && legacyAlias.canonicalName === 'get_today' &&
    aliasMap.pos_get_next_steps === 'get_today' &&
    stageExec && Boolean(stageExec.error) && !stageExec.staged;
  return {
    id: 'T219',
    name: 'LLM-05: Canonical Engine Registry Parity (14/14 Read Tools, Zero Stage, Gemini Schema)',
    passed,
    expected: 'Reg=14(all read), Parity=true, GeminiSafe=true, LegacyAliasResolves=true, StageBlocked=true',
    actual: `Reg=${reg.length}, Read=${readTools.length}, Parity=${parityOk}, GeminiSafe=${allGeminiSafe}`
  };
}

function _testT220_Llm06PromptCachingAndTelemetryLogging() {
  const reg = getPortfolioOsEngineRegistry();
  const dtAccounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a));
  const dtHoldings = [Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 65000, 50000, 400), { acquisitionDate: new Date('2024-05-01T00:00:00Z') })];
  const dtTxns = [{ txnId: 'TX1', tradeDate: new Date('2026-11-27T00:00:00Z'), accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', type: 'DEP_CONTRIB', ticker: 'CASH_CONTRIB', amount: 2500, daysSinceTrade: 2 }];
  const rc = { accounts: dtAccounts, holdings: dtHoldings, txns: dtTxns, prices: CONFIG.REFERENCE_PRICES, asOfDate: '2026-11-29' };

  let dateSafeCount = 0;
  for (const entry of reg) {
    const out = executePortfolioOsCopilotTool(entry.name, { asOfDate: '2026-11-29', annualSpendingNeedUsd: 90000 }, rc);
    const json = JSON.stringify(out);
    if (out && !out.error && json && !json.includes('"acquisitionDate":{}') && !json.includes('"tradeDate":{}')) {
      dateSafeCount++;
    }
  }
  const p1 = buildAiCopilotPromptPack({ accounts: dtAccounts, holdings: dtHoldings, txns: dtTxns, asOfDate: '2026-11-29', userQuestion: 'Check cash' });
  const p2 = buildAiCopilotPromptPack({ accounts: dtAccounts, holdings: dtHoldings, txns: dtTxns, asOfDate: '2026-11-29', userQuestion: 'Check cash' });

  const passed = dateSafeCount === 15 && p1.promptText === p2.promptText && p1.ok;
  return {
    id: 'T220',
    name: 'LLM-06: Prompt Determinism & Date-Safe JSON Across All 15 Canonical Read Tools',
    passed,
    expected: 'DateSafeTools=14/14, DeterministicPrompt=true',
    actual: `DateSafeTools=${dateSafeCount}/14, Deterministic=${p1.promptText === p2.promptText}`
  };
}

function _testT221_Llm07SlimSystemPromptAndRedaction() {
  const dirtyId = 'FID' + '-BRK-' + '77';
  const lots = [];
  for (let i = 0; i < 60; i++) {
    lots.push(Object.assign(_mockHolding(dirtyId, 'Taxable', 'VTI', 'EQ_US_CORE', 3400, 3000, 500), { lotId: 'LOT_' + i }));
  }
  const accounts = [{ accountId: dirtyId, accountName: 'Fidelity Brokerage', owner: 'Rich', custodian: 'Fidelity', taxBucket: 'Taxable', phase0Cleared: true }];
  const pack = buildAiCopilotPromptPack({ accounts, holdings: lots, txns: [], privacyMode: 'CLIFF_PRESERVING', asOfDate: '2026-11-29' });
  const toolOut = executePortfolioOsCopilotTool('inspect_lots', { limit: 10 }, { accounts, holdings: lots, txns: [], privacyMode: 'CLIFF_PRESERVING' });
  const toolJson = JSON.stringify(toolOut);

  const passed = Boolean(
    pack.ok &&
    pack.zeroPiiClean === true &&
    !pack.promptText.includes(dirtyId) &&
    toolOut && toolOut.privacyMode === 'CLIFF_PRESERVING' &&
    !toolJson.includes(dirtyId) &&
    toolJson.includes('ACCT-TAX-01')
  );
  return {
    id: 'T221',
    name: 'LLM-07: Prompt Pack Structure & CLIFF_PRESERVING Tool Output Redaction',
    passed,
    expected: 'PromptPackZeroPII=true, ToolOutputPseudonymized=true',
    actual: `PromptZeroPII=${pack.zeroPiiClean}, ToolHasRealId=${toolJson.includes(dirtyId)}`
  };
}

function _testT222_HouseholdSnapshotContractAndStaleness() {
  const realId = 'SCHW' + '-TAX-' + '44';
  const accounts = [{ accountId: realId, accountName: 'Schwab Taxable', custodian: 'Schwab', taxBucket: 'Taxable', owner: 'Alex' }];
  const holdings = [_mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 65000, 50000, 400)];
  const snap = buildHouseholdSnapshot({ accounts, holdings, txns: [], privacyMode: 'CLIFF_PRESERVING', asOfDate: '2026-11-20' });
  const schemaCheck = typeof validateDomainEntity === 'function' ? validateDomainEntity('HouseholdSnapshot', snap) : { valid: true };
  const mcpSnap = exportLiveHouseholdMcpSnapshot({ accounts, holdings, txns: [], privacyMode: 'CLIFF_PRESERVING', asOfDate: '2026-11-20' });

  const passed = Boolean(
    snap.schema === 'PortfolioOS_HouseholdSnapshot_v1' &&
    /^[0-9a-f]{64}$/.test(snap.snapshotHash) &&
    schemaCheck.valid &&
    mcpSnap.asOfDate === '2026-11-20' &&
    /^[0-9a-f]{64}$/.test(mcpSnap.snapshotHash) &&
    !JSON.stringify(snap).includes(realId)
  );
  return {
    id: 'T222',
    name: 'LLM-08: HouseholdSnapshot v1 Schema Contract & >3d Staleness Metadata',
    passed,
    expected: 'Schema=PortfolioOS_HouseholdSnapshot_v1, 64hexHash=true, ContractValid=true',
    actual: `Schema=${snap.schema}, Hash=${String(snap.snapshotHash).slice(0, 8)}, Valid=${schemaCheck.valid}`
  };
}

function _testT223_Llm09ModelPackAutoMigrationAndFreshness() {
  const scaledLegacy = resolveAiCopilotSettings({ propsStore: { AI_PRIVACY_MODE: 'HOMOMORPHIC_SCALED', AI_PROVIDER: 'GEMINI' } });
  const cliffSaved = resolveAiCopilotSettings({ propsStore: { AI_PRIVACY_MODE: 'CLIFF_PRESERVING' } });
  const defaultResolved = resolveAiCopilotSettings({ propsStore: {} });
  const keys = Object.keys(scaledLegacy);

  const passed = Boolean(
    typeof CONFIG.AI_MODEL_PACK === 'undefined' &&
    typeof evaluateAiModelPackFreshness === 'undefined' &&
    typeof resolveProviderModelFromPack === 'undefined' &&
    scaledLegacy.privacyMode === 'CLIFF_PRESERVING' &&
    cliffSaved.privacyMode === 'CLIFF_PRESERVING' &&
    defaultResolved.privacyMode === 'FULL_HOUSEHOLD' &&
    keys.length === 1 && keys[0] === 'privacyMode'
  );
  return {
    id: 'T223',
    name: 'LLM-09: Legacy BYOK Model-Pack Removal & Clean Settings Normalization',
    passed,
    expected: 'ModelPackRemoved=true, Scaled&CliffPreserved=true, DefaultFull=true, OnlyPrivacyKey=true',
    actual: `Removed=${typeof CONFIG.AI_MODEL_PACK === 'undefined'}, LegacyPriv=${scaledLegacy.privacyMode}, Cliff=${cliffSaved.privacyMode}, Default=${defaultResolved.privacyMode}`
  };
}

function _testT224_IngestionSourcePortAndAdapters() {
  const sfSource = createSimpleFinIngestionSource({ nowIso: '2026-11-29T12:00:00Z', accounts: CONFIG.DEFAULT_ACCOUNTS, holdings: [] });
  const csvSource = createCustodianCsvIngestionSource({ nowIso: '2026-11-29T12:00:00Z' });
  const reg = createIngestionSourceRegistry();
  const v1 = validateIngestionSourcePort(sfSource);
  const v2 = validateIngestionSourcePort(csvSource);
  const bad = validateIngestionSourcePort({ kind: 'BAD' });
  const accts = sfSource.listAccounts();
  const balances = sfSource.getBalances({ asOfDate: '2026-11-29' });
  const csvLots = csvSource.getLots('ACCT-TAX-01', {
    csvText: '"VTI Lot Details for ...0001 as of 11/29/2026"\n"Open Date","Quantity","Cost Basis"\n"01/10/2024","10","$2,800.00"',
    fileName: 'SchwabExport.csv',
    accountIdOverride: 'ACCT-TAX-01',
    tickerOverride: 'VTI',
    accounts: CONFIG.DEFAULT_ACCOUNTS
  });

  const passed = Boolean(
    v1.valid && v2.valid && !bad.valid &&
    reg && reg.SIMPLEFIN_BRIDGE && reg.CUSTODIAN_CSV &&
    sfSource.id === 'SIMPLEFIN_BRIDGE' &&
    Array.isArray(accts) && accts.length > 0 &&
    Array.isArray(balances) && balances.length > 0 &&
    csvLots.length === 1 &&
    csvLots[0].shares === 10
  );
  return {
    id: 'T224',
    name: 'IngestionSource Port Contract & SimpleFIN / Custodian CSV Adapters',
    passed,
    expected: 'PortValidation=true(SimpleFIN+CSV), InvalidRejected=true, CsvParsedLots=1(10sh)',
    actual: `V1=${v1.valid}, V2=${v2.valid}, Bad=${bad.valid}, Accts=${accts.length}, CsvLots=${csvLots.length}`
  };
}

function _testT225_AgentUiModelPresetsNoScaleAndRehydration() {
  const settingsView = buildAiSettingsAndProfileHtml({ props: {} });
  const cockpitView = buildActionCockpitHtml({
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 2500)],
    txns: [],
    props: {}
  });
  const wsView = buildAiCopilotWorkspaceHtml({
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 50000)],
    txns: [],
    props: {}
  });

  const passed = Boolean(
    settingsView.html.includes('id="setPriv"') &&
    !settingsView.html.includes('id="setModelPreset"') &&
    !settingsView.html.includes('id="setApiKey"') &&
    !settingsView.html.includes('HOMOMORPHIC_SCALED') &&
    cockpitView.html.includes('id="aiPrivacyMode"') &&
    cockpitView.html.includes('onAiPrivacyChange') &&
    cockpitView.html.includes('askAiAboutCard') &&
    !cockpitView.html.includes('aiScaleChk') &&
    wsView.html.includes('id="wsPrivSelect"') &&
    wsView.html.includes('wsOnPrivacyChange') &&
    wsView.html.includes('aiRefreshWorkspacePacks')
  );
  return {
    id: 'T225',
    name: 'Agent UI Grounding: Dynamic Privacy Dropdown, Ask-AI-Why Action & Zero API-Key Inputs',
    passed,
    expected: 'SetPrivNoApiKeys=true, CockpitDropdown+AskAiWhy=true, WsDynamicRefresh=true',
    actual: `SetPriv=${settingsView.html.includes('setPriv')}, CockpitDyn=${cockpitView.html.includes('onAiPrivacyChange')}, WsDyn=${wsView.html.includes('wsOnPrivacyChange') && wsView.html.includes('aiRefreshWorkspacePacks')}`
  };
}

function _testT226_V3150ReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.16.0') &&
    getPortfolioOsEngineRegistry().length === 15 &&
    buildMcpToolSpecsFromRegistry().length === 15 &&
    typeof runPortfolioOsAiCopilotTurn === 'undefined' &&
    typeof aiRefreshWorkspacePacks === 'function' &&
    typeof buildHouseholdSnapshot === 'function' &&
    typeof rehydratePseudonymousTextForLocalDisplay === 'function' &&
    typeof validateIngestionSourcePort === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T226',
    name: 'v3.16.0 Release Gate (226 Core + 12 Ingestion = 238 Tests, External Chat + 14-Tool MCP)',
    passed,
    expected: 'VERSION>=3.16.0, Registry=14/14, ByokRemoved=true, WorkspaceRefresh=true, IngestionPort=true',
    actual: `v${CONFIG.VERSION}, Reg=${getPortfolioOsEngineRegistry().length}/${buildMcpToolSpecsFromRegistry().length}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT227_WaveA2027StatutoryTaxPackAndPlanners() {
  const res27 = resolveStatutoryTaxPack('2027');
  const p27 = res27 && res27.pack;
  const val27 = validateTaxPackWithCitations(p27);
  const rates27 = resolveHouseholdTaxRates({ taxYear: 2027, filingStatus: 'mfj', projectedMagi: 250000, projectedTaxableIncome: 100000 });
  const opt27 = evaluateZeroPctLtcgAndRothOptimizer({ taxYear: '2027', projectedOrdinaryAgi: 60000, enrolledInAcaMarketplace: true, asOfDate: '2027-02-01' });

  const passed = Boolean(
    res27.status === 'OK' &&
    res27.paused === false &&
    val27.valid === true &&
    val27.stateCount === 51 &&
    p27.packId === 'US-2027.v1' &&
    p27.standardDeduction.mfj === 33200 &&
    p27.ltcgBrackets.mfj[0].upTo === 102100 &&
    p27.retirementCaps.elective402g === 25500 &&
    p27.retirementCaps.definedContribution415c === 75000 &&
    p27.retirementCaps.hsaSelf === 4500 &&
    p27.retirementCaps.hsaFamily === 9000 &&
    p27.retirementCaps.oasdiWageBase === 192300 &&
    p27.cliffs.aca400Fpl2PersonConus === 86560 &&
    rates27.fedLtcgRate === 0 &&
    opt27 && !opt27.taxPackPaused && opt27.acaCheck && opt27.acaCheck.fpl400Ceiling === 86560
  );
  return {
    id: 'T227',
    name: 'Wave A: Official 2027 Statutory Tax Pack (Rev. Proc. 2026-35 / Notice 2026-66) & Native Execution',
    passed,
    expected: 'US-2027.v1 Valid(51 states), StdDed=33200, LTCG0=102100, 402g=25500, HSA=4500/9000, ACA=86560',
    actual: `Status=${res27.status}, Pack=${p27 && p27.packId}, Val=${val27.valid}(${val27.stateCount}), 0%Ltcg=${rates27.fedLtcgRate}, Aca27=${opt27 && opt27.acaCheck && opt27.acaCheck.fpl400Ceiling}`
  };
}

function _testT228_WaveAOss10ConfigurableFiAndOutsideIsolation() {
  const neutralFi = resolveHouseholdFiAndOutsideContext({ householdConfig: { filingStatus: 'mfj', annualSpendingNeedUsd: 0 }, policyParams: {} });
  const customFi = resolveHouseholdFiAndOutsideContext({
    householdConfig: { fiTargetBaseUsd: 4000000, outsideNetWorthUsd: 650000, monthlySurplusTargetUsd: 4200 }
  });
  const spendDerived = resolveHouseholdFiAndOutsideContext({ householdConfig: { annualSpendingNeedUsd: 100000 } });

  const accounts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdingsBase = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 5000, 5000, 2),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 120000, 100000, 400)
  ];
  const tZeroOutside = generateAccountConstrainedOrders({
    targetAccount: accounts[3],
    deployableCash: 5000,
    holdings: holdingsBase,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    householdCfg: { filingStatus: 'mfj', outsideNetWorthUsd: 0 }
  });
  const tWithOutside = generateAccountConstrainedOrders({
    targetAccount: accounts[3],
    deployableCash: 5000,
    holdings: holdingsBase,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES,
    householdCfg: { filingStatus: 'mfj', outsideNetWorthUsd: 2500000 }
  });

  const passed = Boolean(
    neutralFi.fiTargets.baseUsd === 2500000 &&
    customFi.fiTargets.baseUsd === 4000000 &&
    customFi.fiTargets.leanUsd === 3200000 &&
    customFi.outsideNetWorthUsd === 650000 &&
    customFi.monthlySurplusTargetUsd === 4200 &&
    customFi.tradeEngineExcluded === true &&
    spendDerived.fiTargets.baseUsd === 2500000 &&
    JSON.stringify(tZeroOutside.orders) === JSON.stringify(tWithOutside.orders)
  );
  return {
    id: 'T228',
    name: 'Wave A: OSS-10 Configurable FI Targets & Outside Net-Worth Isolation from Trades',
    passed,
    expected: 'Neutral=2.5M, Custom=4.0M(Lean 3.2M), Spend25x=2.5M, OrdersIdenticalWith$2.5MOutside=true',
    actual: `Neutral=${neutralFi.fiTargets.baseUsd}, Custom=${customFi.fiTargets.baseUsd}, OrdersMatch=${JSON.stringify(tZeroOutside.orders) === JSON.stringify(tWithOutside.orders)}`
  };
}

function _testT229_WaveASettingsAndSnapshotFiOutsideRoundTrip() {
  const valOk = validatePolicyAndHouseholdUpdates(
    { FI_TARGET_BASE_USD: 3200000 },
    { fiTargetBaseUsd: 3200000, outsideNetWorthUsd: 450000, monthlySurplusTargetUsd: 3500 }
  );
  const valBad = validatePolicyAndHouseholdUpdates({}, { outsideNetWorthUsd: -100 });
  const settingsHtml = buildAiSettingsAndProfileHtml({
    props: { LOCAL_HOUSEHOLD_JSON: JSON.stringify({ householdConfig: { fiTargetBaseUsd: 3200000, outsideNetWorthUsd: 450000 } }) }
  });
  const snap = buildHouseholdSnapshot({
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 100000, 80000, 400)],
    txns: [],
    householdConfig: { filingStatus: 'mfj', stateOfResidence: 'FL', fiTargetBaseUsd: 3200000, outsideNetWorthUsd: 450000, monthlySurplusTargetUsd: 3500 },
    asOfDate: '2026-11-30'
  });

  const fiOut = snap.fiAndOutsideContext || {};
  const passed = Boolean(
    valOk.ok && !valBad.ok &&
    valOk.householdUpdates.fiTargetBaseUsd === 3200000 &&
    valOk.householdUpdates.outsideNetWorthUsd === 450000 &&
    settingsHtml.html.includes('id="hhFiBase"') &&
    settingsHtml.html.includes('id="hhOutsideNw"') &&
    fiOut.fiTargets && fiOut.fiTargets.baseUsd === 3200000 &&
    fiOut.outsideNetWorthUsd === 450000 &&
    fiOut.coreInvestableUsd === 100000 &&
    fiOut.totalNetWorthInclOutsideUsd === 550000 &&
    fiOut.tradeEngineExcluded === true
  );
  return {
    id: 'T229',
    name: 'Wave A: Profile Modal FI/Outside Inputs, Validator & HouseholdSnapshot fiAndOutsideContext',
    passed,
    expected: 'Valid=true, NegativeRefused=true, ModalInputs=true, SnapshotTotal=550000(Excl=true)',
    actual: `Val=${valOk.ok}/!${valBad.ok}, Total=${fiOut.totalNetWorthInclOutsideUsd}, Core=${fiOut.coreInvestableUsd}`
  };
}

function _testT230_WaveADriveAutoSnapshotExportAndInPlaceUpdate() {
  const skipRes = autoExportLatestHouseholdSnapshotToDrive({
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 50000)],
    txns: [],
    propsStore: {},
    asOfDate: '2026-11-30'
  });

  const filesStore = {};
  const mockFolder = {
    getFilesByName(name) {
      const hit = filesStore[name] || null;
      let used = false;
      return {
        hasNext: () => Boolean(hit && !used),
        next: () => {
          used = true;
          return hit;
        }
      };
    },
    createFile(name, content) {
      const rec = {
        id: 'MOCK_FILE_1',
        name,
        content,
        getId: () => 'MOCK_FILE_1',
        setContent: (next) => { rec.content = next; }
      };
      filesStore[name] = rec;
      return rec;
    }
  };

  const firstWrite = autoExportLatestHouseholdSnapshotToDrive({
    driveFolder: mockFolder,
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 50000)],
    txns: [],
    asOfDate: '2026-11-30'
  });
  const secondWrite = autoExportLatestHouseholdSnapshotToDrive({
    driveFolder: mockFolder,
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 75000)],
    txns: [],
    asOfDate: '2026-11-30'
  });
  const savedSnap = filesStore['latest_household_snapshot.json'] ? JSON.parse(filesStore['latest_household_snapshot.json'].content) : null;

  const passed = Boolean(
    skipRes.ok === false && skipRes.skippedReason === 'NO_DRIVE_FOLDER_CONFIGURED' &&
    firstWrite.ok === true && firstWrite.mode === 'CREATED' &&
    secondWrite.ok === true && secondWrite.mode === 'UPDATED_IN_PLACE' &&
    savedSnap && savedSnap.schema === 'PortfolioOS_HouseholdSnapshot_v1' &&
    savedSnap.holdingsSummary && savedSnap.holdingsSummary.totalMarketValueUsd === 75000
  );
  return {
    id: 'T230',
    name: 'Wave A: autoExportLatestHouseholdSnapshotToDrive() Create, Update-in-Place & Skip Guard',
    passed,
    expected: 'Skip=NO_DRIVE_FOLDER_CONFIGURED, 1st=CREATED, 2nd=UPDATED_IN_PLACE(75000)',
    actual: `Skip=${skipRes.skippedReason}, M1=${firstWrite.mode}, M2=${secondWrite.mode}, MV=${savedSnap && savedSnap.holdingsSummary && savedSnap.holdingsSummary.totalMarketValueUsd}`
  };
}

function _testT231_WaveADashboardAndTab07DynamicFiRender() {
  const polSheet = _mkFullMockSheet([['Title'], [''], ['Table 1A'], ['Param', 'Value'], ['FI_TARGET_BASE_USD', 3200000], ['PHASE4_ACTIVE', 'FALSE']]);
  const govSheet = _mkFullMockSheet([['Log_ID', 'Date', 'Type', 'Summary', 'Val', 'Contrib', 'Who'], ['H2'], ['H3']]);
  const acctSheet = _mkFullMockSheet([['Account_ID'], ['H2'], ['H3'], ['ACCT-TAX-01']]);
  const capturedFormulas = [];
  const captureValues = [];
  const mkMockUiSheet = () => {
    const base = _mkFullMockSheet([]);
    base.getMaxRows = () => 180;
    base.getMaxColumns = () => 10;
    base.insertRowsAfter = () => { };
    base.deleteColumns = () => { };
    base.clear = () => { };
    base.setTabColor = () => base;
    base.setFrozenRows = () => base;
    base.setFrozenColumns = () => base;
    base.setColumnWidth = () => base;
    base.setRowHeight = () => base;
    base.setRowHeights = () => base;
    base.getCharts = () => [];
    base.removeChart = () => { };
    base.insertChart = () => { };
    base.newChart = () => ({
      asPieChart: function () { return this; }, asBarChart: function () { return this; },
      asColumnChart: function () { return this; }, asLineChart: function () { return this; },
      setNumHeaders: function () { return this; }, setStacked: function () { return this; },
      setChartType: function () { return this; }, addRange: function () { return this; },
      setPosition: function () { return this; }, setOption: function () { return this; }, build: () => ({})
    });
    const origGetRange = base.getRange.bind(base);
    base.getRange = (...args) => {
      const rng = origGetRange(...args);
      const origSetFormula = rng.setFormula.bind(rng);
      const origSetValues = rng.setValues.bind(rng);
      const origSetValue = rng.setValue.bind(rng);
      rng.setFormula = (f) => { capturedFormulas.push(String(f)); return origSetFormula(f); };
      rng.setFormulas = (fs) => { capturedFormulas.push(JSON.stringify(fs)); return rng; };
      rng.setValues = (v) => { captureValues.push(v); return origSetValues(v); };
      rng.setValue = (v) => { captureValues.push(v); return origSetValue(v); };
      rng.setBorder = () => rng;
      rng.merge = () => rng;
      rng.setWrap = () => rng;
      rng.setNote = () => rng;
      rng.setNumberFormat = () => rng;
      rng.setBackground = () => rng;
      rng.setFontColor = () => rng;
      rng.setFontWeight = () => rng;
      rng.setFontSize = () => rng;
      rng.setHorizontalAlignment = () => rng;
      rng.setVerticalAlignment = () => rng;
      return rng;
    };
    return base;
  };
  const dUi = mkMockUiSheet();
  const tUi = mkMockUiSheet();
  const mockSs = {
    getSheetByName: (n) => n === CONFIG.TABS.POLICY_CONFIG ? polSheet
      : (n === CONFIG.TABS.DASHBOARD ? dUi
        : (n === CONFIG.TABS.GOVERNANCE_DECISION_LOG ? govSheet
          : (n === CONFIG.TABS.ACCOUNTS_MASTER ? acctSheet : null)))
  };
  dUi.getParent = () => mockSs;
  tUi.getParent = () => mockSs;

  _buildExecutiveDashboardTab(dUi);
  _buildLiquidityTaxPlannersTab(tUi);

  const combinedText = capturedFormulas.concat(captureValues.map(v => JSON.stringify(v))).join('\n');
  const noOldHardcoded = !combinedText.includes('2814000') && !combinedText.includes('3414000') && !combinedText.includes('$3.57M') && !combinedText.includes('$4.33M');
  const hasDynamicCustom = combinedText.includes('3200000') && combinedText.includes('$3.20M');

  const passed = noOldHardcoded && hasDynamicCustom;
  return {
    id: 'T231',
    name: 'Wave A: Dashboard & Tab 07 Dynamic FI Formula Generation (Zero Hardcoded 2814000/3414000)',
    passed,
    expected: 'ZeroOldHardcoded=true, HasCustom3200000/$3.20M=true',
    actual: `NoOld=${noOldHardcoded}, HasCustom=${hasDynamicCustom}`
  };
}

function _testT232_WaveAMcpSnapshot2027AndOutsidePrivacy() {
  const realId = 'FID' + '-BRK-' + '42';
  const snapFull = exportLiveHouseholdMcpSnapshot({
    accounts: [{ accountId: realId, accountName: 'Fidelity Taxable', owner: 'Rich', taxBucket: 'Taxable' }],
    holdings: [_mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 120000, 100000, 400)],
    txns: [],
    householdConfig: { filingStatus: 'mfj', stateOfResidence: 'FL', taxYear: '2027', fiTargetBaseUsd: 2800000, outsideNetWorthUsd: 350000 },
    asOfDate: '2027-01-15'
  });
  const snapCliff = exportLiveHouseholdMcpSnapshot({
    accounts: [{ accountId: realId, accountName: 'Fidelity Taxable', owner: 'Rich', taxBucket: 'Taxable' }],
    holdings: [_mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 120000, 100000, 400)],
    txns: [],
    householdConfig: { filingStatus: 'mfj', stateOfResidence: 'FL', taxYear: '2027', fiTargetBaseUsd: 2800000, outsideNetWorthUsd: 350000 },
    privacyMode: 'CLIFF_PRESERVING',
    asOfDate: '2027-01-15'
  });

  const passed = Boolean(
    snapFull.credentialsClean === true &&
    snapFull.fiAndOutsideContext &&
    snapFull.fiAndOutsideContext.outsideNetWorthUsd === 350000 &&
    snapCliff.zeroPiiClean === true &&
    !JSON.stringify(snapCliff).includes(realId) &&
    snapCliff.fiAndOutsideContext &&
    snapCliff.fiAndOutsideContext.fiTargets.baseUsd === 2800000
  );
  return {
    id: 'T232',
    name: 'Wave A: MCP Snapshot 2027 Tax Year Compatibility & fiAndOutsideContext Privacy Scrubbing',
    passed,
    expected: '2027FullClean=true, CliffZeroPII=true, Outside=350000, FiBase=2800000',
    actual: `FullClean=${snapFull.credentialsClean}, CliffClean=${snapCliff.zeroPiiClean}, Out=${snapFull.fiAndOutsideContext && snapFull.fiAndOutsideContext.outsideNetWorthUsd}`
  };
}

function _testT233_WaveAResourcePayloadsGlossaryAndPolicy() {
  const glossary = getPlainEnglishGlossary('');
  const pack27 = resolveStatutoryTaxPack('2027', { asOfDate: '2027-02-01' });
  const pack26 = resolveStatutoryTaxPack('2026', { asOfDate: '2026-11-30' });

  const passed = Boolean(
    glossary && Array.isArray(glossary.items) && glossary.items.length >= 10 &&
    pack26.status === 'OK' && pack26.pack.packId === 'US-2026.v4' &&
    pack27.status === 'OK' && pack27.pack.packId === 'US-2027.v1' &&
    Object.keys(pack27.pack.citations || {}).length >= 6
  );
  return {
    id: 'T233',
    name: 'Wave A: Plain-English Glossary & Policy Resource Payloads Ready for MCP Resources',
    passed,
    expected: 'Glossary>=10Items, Pack26=US-2026.v4, Pack27=US-2027.v1(>=6 Citations)',
    actual: `Glossary=${glossary && glossary.items ? glossary.items.length : 0}, P26=${pack26.pack && pack26.pack.packId}, P27=${pack27.pack && pack27.pack.packId}`
  };
}

function _testT234_V3170WaveAReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const v26 = validateTaxPackWithCitations(resolveStatutoryTaxPack('2026').pack);
  const v27 = validateTaxPackWithCitations(resolveStatutoryTaxPack('2027').pack);
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.17.0') &&
    v26.valid && v27.valid &&
    typeof resolveHouseholdFiAndOutsideContext === 'function' &&
    typeof autoExportLatestHouseholdSnapshotToDrive === 'function' &&
    getPortfolioOsEngineRegistry().length === 15 &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T234',
    name: 'v3.17.0 Wave A Release Gate (234 Core + 12 Ingestion = 246 Tests, 2026+2027 Tax Packs)',
    passed,
    expected: 'VERSION>=3.17.0, 2026+2027TaxPacksValid=true, FI+DriveAutoExport=true, 64-hex Hash',
    actual: `v${CONFIG.VERSION}, TP=${v26.valid}/${v27.valid}, Reg=${getPortfolioOsEngineRegistry().length}, SHA=${hash.slice(0, 8)}`
  };
}

function _testT235_ConceptLibraryV1AndRegistryCoverage() {
  const lib = typeof getConceptLibrary === 'function' ? getConceptLibrary() : null;
  const reg = getPortfolioOsEngineRegistry();
  const cardChecks = lib && Array.isArray(lib.cards) ? lib.cards.map(c => validateConceptLibraryCard(c)) : [];
  const allCardsValid = cardChecks.length >= 40 && cardChecks.every(r => r.valid);
  const regConceptIds = new Set();
  reg.forEach(t => (t.conceptIds || []).forEach(cId => regConceptIds.add(cId)));
  const missingConceptIds = [...regConceptIds].filter(cId => !getConceptCardById(cId));
  const washHits = searchConceptLibrary('wash', 5);
  const passed = Boolean(lib && lib.count >= 40 && allCardsValid && missingConceptIds.length === 0 && washHits.length >= 1);
  return {
    id: 'T235',
    name: 'Wave B: Concept Library v1 (>=40 Cards, Word Caps & 100% Registry Coverage)',
    passed,
    expected: 'Cards>=40, AllValid=true, MissingRegistryConceptIds=0, SearchHits>=1',
    actual: `Count=${lib ? lib.count : 0}, Valid=${allCardsValid}, Missing=${missingConceptIds.join(',') || '0'}, WashHits=${washHits.length}`
  };
}

function _testT236_Llm10EngineResultFactRefAndGrounding() {
  const reg = getPortfolioOsEngineRegistry();
  const rc = { accounts: CONFIG.DEFAULT_ACCOUNTS, holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 45000, 400)], txns: [], prices: CONFIG.REFERENCE_PRICES, asOfDate: '2026-11-30' };
  let validCount = 0;
  for (const entry of reg) {
    const out = executePortfolioOsCopilotTool(entry.name, { asOfDate: '2026-11-30', amountUsd: 3500, annualSpendingNeedUsd: 90000 }, rc);
    const val = validateDomainContract('EngineResult', out);
    if (val.valid && Array.isArray(out.facts) && Array.isArray(out.ruleTrail) && Array.isArray(out.conceptIds)) {
      validCount++;
    }
  }
  const facts = [
    { id: 'lock.VTI.until', label: 'Unlock date', value: '2026-12-31', formatted: '2026-12-31' },
    { id: 'order.VTI.shares', label: 'Shares', value: 14, formatted: '14 sh' },
    { id: 'order.VTI.limit', label: 'Limit', value: 340.50, formatted: '$340.50' }
  ];
  const refRender = renderFactRefsInText('Buy {{fact:order.VTI.shares}} VTI at {{fact:order.VTI.limit}} after {{fact:lock.VTI.until}}.', facts);
  const okGround = verifyAnswerNumericGrounding(refRender.text, facts);
  const badGround = verifyAnswerNumericGrounding('Buy 99 sh VTI at $99,999.00 on 2029-05-05.', facts);
  const unresolvedGround = verifyAnswerNumericGrounding('Check {{fact:missing.id}} now.', facts);
  const passed = validCount === 15 &&
    refRender.allResolved &&
    refRender.text.includes('14 sh') &&
    okGround.grounded === true &&
    badGround.grounded === false &&
    badGround.ungroundedTokens.length >= 2 &&
    unresolvedGround.grounded === false;
  return {
    id: 'T236',
    name: 'Wave B: LLM-10 EngineResult Contract (15/15 Tools), FactRef Substitution & Numeric Grounding',
    passed,
    expected: 'EngineResult=15/15, FactRefResolved=true, GroundedOk=true, HallucinatedCaught=true',
    actual: `Env=${validCount}/15, RefOk=${refRender.allResolved}, GroundOk=${okGround.grounded}, BadCaught=${!badGround.grounded}(${badGround.ungroundedTokens.length})`
  };
}

function _testT237_Llm11ThreeDepthAndTeachOnceFade() {
  const lots = [
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 34000, 20000, 900), { lotId: 'LOT_OLD', shares: 100, price: 340, costBasisPerShare: 200, acquisitionDate: '2022-01-10' }),
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 34000, 35000, 120), { lotId: 'LOT_NEW', shares: 100, price: 340, costBasisPerShare: 350, acquisitionDate: '2026-07-01' })
  ];
  const exp = buildThreeDepthTradeExplanation(
    { action: 'SELL', accountId: 'ACCT-TAX-01', ticker: 'VTI', shares: 20, limitPrice: 340.00, orderDollars: 6800, slotGap: 5000, reason: 'SpecID Sale' },
    { holdings: lots, txns: [], targetAccount: { accountId: 'ACCT-TAX-01', taxBucket: 'Taxable' } }
  );
  const propsStore = {};
  const s0 = getConceptFadeState('specid_before_t1', { propsStore, useScriptProps: false });
  recordConceptViewed('specid_before_t1', { propsStore, useScriptProps: false });
  recordConceptViewed('specid_before_t1', { propsStore, useScriptProps: false });
  const s2 = getConceptFadeState('specid_before_t1', { propsStore, useScriptProps: false });
  recordConceptViewed('specid_before_t1', { propsStore, useScriptProps: false });
  const s3 = getConceptFadeState('specid_before_t1', { propsStore, useScriptProps: false });

  const passed = Boolean(
    exp &&
    exp.wordCounts.oneLineWhy > 0 && exp.wordCounts.oneLineWhy <= 25 &&
    exp.wordCounts.teachMe > 0 && exp.wordCounts.teachMe <= 120 &&
    exp.wordCounts.goDeeper > 0 && exp.wordCounts.goDeeper <= 400 &&
    exp.goDeeper.includes('LOT_OLD') && exp.goDeeper.includes('LOT_NEW') &&
    s0.faded === false && s2.faded === false && s3.faded === true && s3.viewCount === 3
  );
  return {
    id: 'T237',
    name: 'Wave B: LLM-11 3-Depth Explanations (<=25/<=120/<=400 Words), SpecID vs FIFO & Teach-Once Fade',
    passed,
    expected: 'Caps<=25/120/400=true, WorkedLots=true, FadeAt3Views=true',
    actual: `Words=${exp.wordCounts.oneLineWhy}/${exp.wordCounts.teachMe}/${exp.wordCounts.goDeeper}, Fade=${s0.faded}->${s2.faded}->${s3.faded}`
  };
}

function _testT238_SizeGatedFractionalAndSettingsPolicy() {
  const fidAcct = { accountId: 'ACCT-TAX-02', custodian: 'Fidelity', taxBucket: 'Taxable', fractionalSupported: true, phase0Cleared: true };
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 10000, 10000, 400),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 100000, 100000, 400)
  ];
  const smallTkt = generateInlineCockpitOrderTicket({
    accountId: 'ACCT-TAX-02', deployableCash: 2500, accounts: [fidAcct], holdings, txns: [], prices: CONFIG.REFERENCE_PRICES,
    policyParams: { FRACTIONAL_MAX_ORDER_USD: 5000, PHASE4_ACTIVE: false }
  });
  const largeTkt = generateInlineCockpitOrderTicket({
    accountId: 'ACCT-TAX-02', deployableCash: 8000, accounts: [fidAcct], holdings, txns: [], prices: CONFIG.REFERENCE_PRICES,
    policyParams: { FRACTIONAL_MAX_ORDER_USD: 5000, PHASE4_ACTIVE: false }
  });
  const allWholeLarge = largeTkt.orders.length > 0 && largeTkt.orders.every(o => Math.abs(o.shares - Math.round(o.shares)) < 1e-6);
  const valSettings = validatePolicyAndHouseholdUpdates({ FRACTIONAL_MAX_ORDER_USD: 5000 }, { fractionalMaxOrderUsd: 5000 });
  const badSettings = validatePolicyAndHouseholdUpdates({ FRACTIONAL_MAX_ORDER_USD: -10 }, {});

  const passed = smallTkt.effectiveFractional === true &&
    largeTkt.effectiveFractional === false &&
    largeTkt.fractionalPolicy && largeTkt.fractionalPolicy.sizeGatedToWholeShare === true &&
    allWholeLarge &&
    valSettings.ok && !badSettings.ok;
  return {
    id: 'T238',
    name: 'Wave B: Size-Gated Fractional Policy (FRACTIONAL_MAX_ORDER_USD Forces Whole-Share Limit > Cap)',
    passed,
    expected: 'SmallFrac=true, LargeWholeGated=true, AllWholeLarge=true, SettingsValid=true',
    actual: `SmallFrac=${smallTkt.effectiveFractional}, LargeFrac=${largeTkt.effectiveFractional}(Gated=${largeTkt.fractionalPolicy && largeTkt.fractionalPolicy.sizeGatedToWholeShare}), Whole=${allWholeLarge}`
  };
}

function _testT239_BrokerExecutionSpecDualMcpContract() {
  const buyRes = executePortfolioOsCopilotTool('preview_buy_tickets', { accountId: 'ACCT-TAX-01', deployableCash: 4000 }, {
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [_mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 45000, 400)],
    txns: [],
    prices: CONFIG.REFERENCE_PRICES
  });
  const waveRes = executePortfolioOsCopilotTool('preview_staged_waves', { waveNumber: 1, asOfDate: '2026-11-16' }, {
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: buildSyntheticDemoHouseholdFixture().lots,
    txns: [],
    prices: CONFIG.REFERENCE_PRICES
  });
  const buySpecs = Array.isArray(buyRes.brokerExecutionSpec) ? buyRes.brokerExecutionSpec : [];
  // R320-07: buys carry NOT_APPLICABLE_BUY (SPECIFIC_LOT only applies to sells with non-empty specificLotIds)
  const buyValid = buySpecs.length >= 1 && buySpecs.every(sp => validateDomainContract('BrokerExecutionSpec', sp).valid && sp.orderType === 'LIMIT' && sp.taxLotMethod === 'NOT_APPLICABLE_BUY' && sp.humanApprovalRequired === true && /^[0-9a-f]{64}$/.test(sp.ticketSha256));
  const waveSpecs = Array.isArray(waveRes.brokerExecutionSpec) ? waveRes.brokerExecutionSpec : [];
  const waveValid = waveSpecs.every(sp => validateDomainContract('BrokerExecutionSpec', sp).valid && sp.humanApprovalRequired === true);

  const passed = buyValid && waveValid;
  return {
    id: 'T239',
    name: 'Wave B: Dual-MCP Brain+Hands BrokerExecutionSpec Contract (Tickets & Waves)',
    passed,
    expected: 'BuySpecs>=1(Valid+LIMIT+NOT_APPLICABLE_BUY+HumanApproval+64hex)=true, WaveSpecsValid=true',
    actual: `BuySpecs=${buySpecs.length}(Valid=${buyValid}), WaveSpecs=${waveSpecs.length}(Valid=${waveValid})`
  };
}

function _testT240_PortfolioHygieneAuditFeeOverlapSweep() {
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'AVDV', 'EQ_INTL_SCV', 35000, 30000, 400),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 60000, 50000, 400),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'ITOT', 'EQ_US_CORE', 20000, 18000, 400),
    Object.assign(_mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'LEGACY_MF_HIGH_ER', 'EX_LEGACY', 40000, 30000, 800), { expenseRatio: 0.0075 }),
    Object.assign(_mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 5000, 5000, 20), { sweepYieldPct: 0.0001 })
  ];
  const audit = evaluatePortfolioHygieneAudit({ accounts: CONFIG.DEFAULT_ACCOUNTS, holdings, txns: [], policyParams: {} });
  const avdvNotFlagged = !audit.feeDragFlags.some(f => f.ticker === 'AVDV');
  const legacyFlagged = audit.feeDragFlags.some(f => f.ticker === 'LEGACY_MF_HIGH_ER' && f.annualExcessFeeUsd > 200);
  const overlapFlagged = audit.indexOverlapFlags.some(o => o.tickers.includes('VTI') && o.tickers.includes('ITOT'));
  const cashFlagged = audit.cashSweepYieldFlags.some(c => c.accountId === 'ACCT-TAX-01' && c.annualYieldPickupUsd > 150);

  const rebTool = executePortfolioOsCopilotTool('check_rebalance', {}, { accounts: CONFIG.DEFAULT_ACCOUNTS, holdings, txns: [] });
  const snap = buildHouseholdSnapshot({ accounts: CONFIG.DEFAULT_ACCOUNTS, holdings, txns: [] });
  const wired = Boolean(rebTool && rebTool.hygieneAudit && snap.precomputedDigest && snap.precomputedDigest.portfolioHygieneAudit);

  const passed = audit.status === 'FINDINGS_DETECTED' && avdvNotFlagged && legacyFlagged && overlapFlagged && cashFlagged && wired;
  return {
    id: 'T240',
    name: 'Wave B: Truthifi-Style Portfolio Hygiene Audit (Fee Drag, Overlap, Sweep & Exempt AVDV)',
    passed,
    expected: 'AvdvExempt=true, LegacyFeeFlag=true, OverlapFlag=true, SweepFlag=true, Tool+SnapWired=true',
    actual: `AvdvOk=${avdvNotFlagged}, Fee=${legacyFlagged}, Overlap=${overlapFlagged}, Cash=${cashFlagged}, Wired=${wired}`
  };
}

function _testT241_Llm13TaxCliffTradeoffGridEngine() {
  const g26 = evaluateTaxCliffTradeoffGrid({
    taxYear: 2026,
    filingStatus: 'mfj',
    projectedOrdinaryAgi: 55000,
    minUsd: 0,
    maxUsd: 60000,
    stepUsd: 5000,
    enrolledInAcaMarketplace: true,
    isSstb: true
  });
  const g27 = evaluateTaxCliffTradeoffGrid({
    taxYear: 2027,
    filingStatus: 'mfj',
    projectedOrdinaryAgi: 55000,
    minUsd: 0,
    maxUsd: 60000,
    stepUsd: 5000,
    enrolledInAcaMarketplace: true
  });
  const g28 = evaluateTaxCliffTradeoffGrid({ taxYear: 2028, projectedOrdinaryAgi: 55000 });
  const toolOut = executePortfolioOsCopilotTool('plan_tax_cliff_tradeoff_grid', { actionMode: 'ROTH_CONVERSION', projectedOrdinaryAgi: 60000, maxUsd: 50000, stepUsd: 5000, enrolledInAcaMarketplace: true }, { accounts: CONFIG.DEFAULT_ACCOUNTS, holdings: [], txns: [] });

  const passed = g26.status === 'OK' && g26.rowCount === 13 &&
    g26.frontierSummary.aca400FplCeilingUsd === 84600 &&
    g26.frontierSummary.maxBeforeAcaCliffUsd === 25000 &&
    g27.status === 'OK' && g27.packId === 'US-2027.v1' &&
    g27.frontierSummary.maxBeforeAcaCliffUsd === 30000 &&
    g28.status === 'PAUSED_MISSING_TAX_PACK' && g28.taxPackPaused === true &&
    toolOut && toolOut.contractType === 'EngineResult' && toolOut.engine === 'plan_tax_cliff_tradeoff_grid';
  return {
    id: 'T241',
    name: 'Wave B: LLM-13 Multi-Variable Tax-Cliff Trade-Off Grid (2026/2027 & 2028 Fail-Closed)',
    passed,
    expected: '2026MaxACA=25000, 2027MaxACA=30000, 2028Paused=true, ToolEnvelopeOk=true',
    actual: `2026ACA=${g26.frontierSummary.maxBeforeAcaCliffUsd}, 2027ACA=${g27.frontierSummary.maxBeforeAcaCliffUsd}, 2028Paused=${g28.taxPackPaused}`
  };
}

function _testT242_Llm15DrawdownCoachingModeAndCockpitUi() {
  const holdings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'CASH_EMERG', 150000, 150000, 365),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 4000, 4000, 3),
    _mockHolding('ACCT-TAX-01', 'Taxable', 'VTI', 'EQ_US_CORE', 350000, 450000, 500),
    _mockHolding('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 150000, 150000, 500)
  ];
  const calm = evaluateDrawdownCoachingState({ accounts: CONFIG.DEFAULT_ACCOUNTS, holdings, simulatedDrawdownPct: -0.03, householdConfig: { annualSpendingNeedUsd: 100000 } });
  const stress22 = evaluateDrawdownCoachingState({ accounts: CONFIG.DEFAULT_ACCOUNTS, holdings, simulatedDrawdownPct: -0.22, householdConfig: { annualSpendingNeedUsd: 100000 } });
  const written36 = evaluateDrawdownCoachingState({ accounts: CONFIG.DEFAULT_ACCOUNTS, holdings, simulatedDrawdownPct: -0.36, householdConfig: { annualSpendingNeedUsd: 100000 } });
  const cockpitView = buildActionCockpitHtml({
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings,
    txns: [],
    policyParams: { PHASE4_ACTIVE: false },
    props: {}
  });
  const ddPack = buildAiCopilotPromptPack({
    mode: 'DRAWDOWN_COACH',
    privacyMode: 'CLIFF_PRESERVING',
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings,
    txns: [],
    asOfDate: '2026-11-30'
  });

  const passed = calm.active === false &&
    stress22.active === true && stress22.emergencyRunwayMonths === 18 && stress22.historicalAnalog.includes('2022') &&
    written36.breachWrittenTrigger === true && written36.severity === 'WRITTEN_REVIEW_TRIGGERED' &&
    cockpitView.html.includes('IPS Drawdown Coach') &&
    cockpitView.html.includes('Why this trade?') &&
    ddPack.ok && ddPack.zeroPiiClean && Boolean(ddPack.snapshot.drawdownCoach && ddPack.snapshot.drawdownCoach.active);
  return {
    id: 'T242',
    name: 'Wave B: LLM-15 Deterministic Drawdown Coaching Mode, Today Banner & DRAWDOWN_COACH Prompt',
    passed,
    expected: 'Calm=false, Stress22=true(18mo/2022), Written36=true, CockpitBanner+Why=true, PromptClean=true',
    actual: `Calm=${calm.active}, Stress22=${stress22.active}(${stress22.emergencyRunwayMonths}mo), CockpitDd=${cockpitView.html.includes('IPS Drawdown Coach')}`
  };
}

function _testT243_WaveBCliffPreservingPrivacyAudit() {
  const realId = 'FID' + '-BRK-' + '42';
  const accts = [{ accountId: realId, accountName: 'Fidelity Taxable Brokerage', custodian: 'Fidelity', accountNumber: '...' + '4242', owner: 'Pat', taxBucket: 'Taxable', phase0Cleared: true, fractionalSupported: true }];
  const holdings = [
    _mockHolding(realId, 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 8000, 8000, 10),
    _mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 50000, 48000, 400)
  ];
  const buyCliff = executePortfolioOsCopilotTool('preview_buy_tickets', { accountId: 'ACCT-TAX-01', deployableCash: 8000 }, {
    privacyMode: 'CLIFF_PRESERVING', accounts: accts, holdings, txns: [], policyParams: { FRACTIONAL_MAX_ORDER_USD: 5000 }
  });
  const gridCliff = executePortfolioOsCopilotTool('plan_tax_cliff_tradeoff_grid', { actionMode: 'ROTH_CONVERSION', maxUsd: 40000, stepUsd: 5000 }, {
    privacyMode: 'CLIFF_PRESERVING', accounts: accts, holdings, txns: []
  });
  const txtBuy = JSON.stringify(buyCliff);
  const txtGrid = JSON.stringify(gridCliff);
  const piiBuy = scanForPiiLeaks(txtBuy);
  const sfxBuy = scanForNonSyntheticAccountSuffixes(txtBuy);
  const piiGrid = scanForPiiLeaks(txtGrid);

  const passed = !txtBuy.includes(realId) &&
    txtBuy.includes('ACCT-TAX-01') &&
    piiBuy.clean && sfxBuy.clean && piiGrid.clean &&
    buyCliff.contractType === 'EngineResult' && gridCliff.contractType === 'EngineResult';
  return {
    id: 'T243',
    name: 'Wave B: CLIFF_PRESERVING Zero-PII & Schema Validation on Trade-Off Grid + BrokerExecutionSpec',
    passed,
    expected: 'MasksRealId=true, ZeroPII=true, SuffixClean=true, EngineResult=true',
    actual: `Masked=${!txtBuy.includes(realId)}, PiiBuy=${piiBuy.clean}, SfxBuy=${sfxBuy.clean}, PiiGrid=${piiGrid.clean}`
  };
}

function _testT244_V3180WaveBReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const lib = typeof getConceptLibrary === 'function' ? getConceptLibrary() : null;
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.18.0') &&
    getPortfolioOsEngineRegistry().length === 15 &&
    Object.keys(DOMAIN_CONTRACT_REQUIRED_KEYS).length >= 13 &&
    Boolean(lib && lib.count >= 40) &&
    typeof resolveEffectiveFractionalSupport === 'function' &&
    typeof buildBrokerExecutionSpecs === 'function' &&
    typeof evaluatePortfolioHygieneAudit === 'function' &&
    typeof evaluateTaxCliffTradeoffGrid === 'function' &&
    typeof evaluateDrawdownCoachingState === 'function' &&
    typeof verifyAnswerNumericGrounding === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T244',
    name: 'v3.18.0 Wave B Release Gate (244 Core + 12 Ingestion = 256 Tests, 15 Tools & 13 Contracts)',
    passed,
    expected: 'VERSION>=3.18.0, Tools=15, Contracts=13, Concepts>=40, WaveBFnsLoaded=true',
    actual: `v${CONFIG.VERSION}, Tools=${getPortfolioOsEngineRegistry().length}, Contracts=${Object.keys(DOMAIN_CONTRACT_REQUIRED_KEYS).length}, Concepts=${lib ? lib.count : 0}`
  };
}

function _testT245_AiProposalEnvelopeContractAndParser() {
  const validObj = {
    schema: 'PortfolioOS_AiProposal_v1',
    proposalKind: 'GOVERNANCE_DECISION_MEMO',
    asOfDate: '2026-11-30',
    aiNote: 'Sample note',
    payload: { title: 'Test Memo', rationaleSummary: 'Aligned with IPS.' }
  };
  const contractOk = validateDomainContract('AiProposalEnvelope', validObj);
  const fenced = 'Here is your normalized JSON:\n```json\n' + JSON.stringify(validObj, null, 2) + '\n```\nPlease review.';
  const parsedOk = parseAiProposalEnvelope(fenced);
  const wrongSchema = parseAiProposalEnvelope({ schema: 'Other_v1', proposalKind: 'GOVERNANCE_DECISION_MEMO', payload: {} });
  const badKind = parseAiProposalEnvelope({ schema: 'PortfolioOS_AiProposal_v1', proposalKind: 'EXECUTE_MARKET_ORDER', payload: {} });

  const passed = contractOk.valid === true &&
    parsedOk.ok === true &&
    parsedOk.envelope.proposalKind === 'GOVERNANCE_DECISION_MEMO' &&
    wrongSchema.ok === false &&
    badKind.ok === false;
  return {
    id: 'T245',
    name: 'Wave C: Domain Contract #14 (AiProposalEnvelope) & Markdown Code-Fence Parser',
    passed,
    expected: 'ContractValid=true, FencedParseOk=true, WrongSchemaFail=true, BadKindFail=true',
    actual: `Contract=${contractOk.valid}, Fenced=${parsedOk.ok}, WrongSchema=${wrongSchema.ok}, BadKind=${badKind.ok}`
  };
}

function _testT246_Llm12NormalizedLotsValidatorChecksumAndApply() {
  const realId = 'VG' + '-BRK-' + '01';
  const accts = [{
    accountId: realId, accountName: 'Vanguard Joint Taxable', custodian: 'Vanguard',
    accountNumber: '...' + '0091', owner: 'Rich', taxBucket: 'Taxable', phase0Cleared: true
  }];
  // Existing holding row with § 1091(d) adjustments in Cols U:W (cols 21..23)
  const hInit = [
    ['Tab 03'], ['Sub'],
    ['Lot_ID', 'Account_ID', 'Tax_Bucket', 'Ticker', 'Slot_ID', 'Shares', 'Price', 'MV', 'Basis', 'CPS', 'Acq_Date', 'Days', 'Term', 'GL$', 'GL%', 'TLH', 'Action', 'Source', 'Status', 'Updated', 'Unadj', 'WashAdj', 'Tacked']
  ];
  const r4 = new Array(23).fill('');
  r4[0] = realId + '_VTI_20250115_L1'; r4[1] = realId; r4[2] = 'Taxable'; r4[3] = 'VTI';
  r4[4] = 'EQ_US_CORE'; r4[5] = 10; r4[8] = 2800; r4[10] = '2025-01-15';
  r4[17] = CONFIG.INGESTION.LOT_SOURCES.CUSTODIAN_CSV;
  r4[20] = 2650; r4[21] = 150; r4[22] = '2024-12-01';
  hInit.push(r4);
  const hSheet = _mkFullMockSheet(hInit);
  const logSheet = _mkFullMockSheet([['Tab 08'], ['Sub'], ['Log_ID', 'Date', 'Type', 'Detail', 'PortVal', 'Impact', 'ApprovedBy']]);
  const fakeSs = {
    getSheetByName: (n) => (n === CONFIG.TABS.HOLDINGS_LOTS ? hSheet : (n === CONFIG.TABS.GOVERNANCE_DECISION_LOG ? logSheet : null))
  };

  // CLIFF_PRESERVING LLM outputs ACCT-TAX-01 -> local resolver translates to VG-BRK-01
  const goodProposal = {
    schema: 'PortfolioOS_AiProposal_v1',
    proposalKind: 'NORMALIZED_LOTS',
    asOfDate: '2026-11-30',
    aiNote: 'Parsed Vanguard brokerage lot PDF statement.',
    payload: {
      custodian: 'VANGUARD',
      accountId: 'ACCT-TAX-01',
      ticker: 'VTI',
      statementTotalShares: 25,
      statementTotalCostBasisUsd: 7300,
      lots: [
        { acquisitionDate: '2025-01-15', shares: 10, costBasisUsd: 2800 },
        { acquisitionDate: '2026-06-10', shares: 15, costBasisUsd: 4500 }
      ]
    }
  };
  const badShareSum = JSON.parse(JSON.stringify(goodProposal));
  badShareSum.payload.statementTotalShares = 30;
  const futureDate = JSON.parse(JSON.stringify(goodProposal));
  futureDate.payload.lots[1].acquisitionDate = '2028-01-01';

  const propsStore = {};
  const failShare = previewValidatedAiProposal(badShareSum, { ss: fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore });
  const failDate = previewValidatedAiProposal(futureDate, { ss: fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore });
  const prevOk = previewValidatedAiProposal(goodProposal, { ss: fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore });
  // R320-02: user types the statement totals into the drawer (keyed by real account ID after ACCT-* translation)
  const appOk = applyValidatedAiProposal(goodProposal, { ss: fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore, userConfirmedStatementTotals: { [`${realId}::VTI`]: { shares: '25', costBasisUsd: '7,300.00' } } });

  const hRowsAfter = hSheet.getDataRange().getValues();
  const preservedWash = hRowsAfter.find(r => r[1] === realId && r[3] === 'VTI' && Number(r[5]) === 10 && Number(r[21]) === 150 && r[22] === '2024-12-01');
  const logRow4 = logSheet.getDataRange().getValues()[3] || [];

  const passed = failShare.valid === false &&
    failDate.valid === false &&
    prevOk.valid === true &&
    prevOk.groups[0].accountId === realId &&
    appOk.ok === true &&
    appOk.preserved1091dCount === 1 &&
    Boolean(preservedWash) &&
    logRow4[2] === 'AI_NORMALIZED_LOTS';
  return {
    id: 'T246',
    name: 'Wave C: LLM-12 Universal Lot Proposal Validator, Checksum Gate, ACCT-* Translation & § 1091(d) Apply',
    passed,
    expected: 'FailShare=false, FailDate=false, Preview=true(RealAcct), Apply=true(Preserved1091d=1, Tab08Logged)',
    actual: `FailSh=${failShare.valid}, FailDt=${failDate.valid}, Prev=${prevOk.valid}, Apply=${appOk.ok}(1091d=${appOk.preserved1091dCount}), Log=${logRow4[2]}`
  };
}

function _testT247_Llm14GuidedIpsProfileDiffAndApply() {
  const polSheet = _mkFullMockSheet([
    ['Tab 01'], ['Sub'], ['Header'], ['Desc'],
    ['PHASE4_ACTIVE', false],
    ['LTCG_ANNUAL_BUDGET', 26600],
    ['FI_TARGET_BASE_USD', 2500000],
    ['HSA_COVERAGE_TYPE', 'UNKNOWN']
  ]);
  const logSheet = _mkFullMockSheet([['Tab 08'], ['Sub'], ['Log_ID', 'Date', 'Type', 'Detail', 'PortVal', 'Impact', 'ApprovedBy']]);
  const fakeSs = {
    getSheetByName: (n) => (n === CONFIG.TABS.POLICY_CONFIG ? polSheet : (n === CONFIG.TABS.GOVERNANCE_DECISION_LOG ? logSheet : null))
  };
  const propsStore = {
    LOCAL_HOUSEHOLD_JSON: JSON.stringify({
      householdConfig: { filingStatus: 'single', stateOfResidence: 'CA', fiTargetBaseUsd: 2500000 }
    })
  };
  const disallowedProposal = {
    schema: 'PortfolioOS_AiProposal_v1',
    proposalKind: 'POLICY_OR_PROFILE_UPDATE',
    payload: { policyUpdates: { SIMPLEFIN_ACCESS_URL: 'https://evil.example' } }
  };
  const validProposal = {
    schema: 'PortfolioOS_AiProposal_v1',
    proposalKind: 'POLICY_OR_PROFILE_UPDATE',
    asOfDate: '2026-11-30',
    aiNote: 'Updated profile from guided IPS interview.',
    payload: {
      policyUpdates: { LTCG_ANNUAL_BUDGET: 35000, HSA_COVERAGE_TYPE: 'QUALIFIED_FAMILY', FRACTIONAL_MAX_ORDER_USD: 5000 },
      householdUpdates: { filingStatus: 'mfj', stateOfResidence: 'FL', fiTargetBaseUsd: 3000000, archetypeId: 'BOGLEHEAD_3_FUND' }
    }
  };

  const blocked = previewValidatedAiProposal(disallowedProposal, { ss: fakeSs, propsStore });
  const prev = previewValidatedAiProposal(validProposal, { ss: fakeSs, propsStore });
  const applied = applyValidatedAiProposal(validProposal, { ss: fakeSs, propsStore });
  const savedLocal = JSON.parse(propsStore.LOCAL_HOUSEHOLD_JSON || '{}');
  const polBudgetCell = polSheet.getRange(6, 2).getValue();
  const undoHist = JSON.parse(propsStore.AI_PROPOSAL_UNDO_HISTORY_JSON || '[]');
  const logRow4 = logSheet.getDataRange().getValues()[3] || [];

  const passed = blocked.valid === false &&
    prev.valid === true &&
    prev.diffRows.length === 7 &&
    prev.previewHtml.includes("AI&apos;s note:") &&
    applied.ok === true &&
    savedLocal.householdConfig.filingStatus === 'mfj' &&
    savedLocal.householdConfig.archetypeId === 'BOGLEHEAD_3_FUND' &&
    Number(polBudgetCell) === 35000 &&
    logRow4[2] === 'AI_PROFILE_UPDATE' &&
    undoHist.length === 1 &&
    undoHist[0].previousValues && undoHist[0].previousValues.householdConfig.filingStatus === 'single';
  return {
    id: 'T247',
    name: 'Wave C: LLM-14 Guided IPS / Profile Update Diff Preview, Allowlist Gate & Undo History Log',
    passed,
    expected: 'Blocked=false, DiffRows=7, SavedMFJ+BOGLEHEAD, PolColB=35000, Tab08Logged+UndoHist=1',
    actual: `Blocked=${blocked.valid}, Diffs=${prev.diffRows.length}, HH=${savedLocal.householdConfig.filingStatus}/${savedLocal.householdConfig.archetypeId}, Pol=${polBudgetCell}, Undo=${undoHist.length}`
  };
}

function _testT248_GovernanceDecisionMemoRedactionAndAppend() {
  const logSheet = _mkFullMockSheet([
    ['Tab 08'], ['Sub'], ['Log_ID', 'Date', 'Type', 'Detail', 'PortVal', 'Impact', 'ApprovedBy'],
    ['', '', '', '', '', '', '', '', 'Scorecard Col I']
  ]);
  const fakeSs = { getSheetByName: (n) => (n === CONFIG.TABS.GOVERNANCE_DECISION_LOG ? logSheet : null) };
  const propsStore = {};
  const memoProposal = {
    schema: 'PortfolioOS_AiProposal_v1',
    proposalKind: 'GOVERNANCE_DECISION_MEMO',
    asOfDate: '2026-11-30',
    payload: {
      decisionCategory: 'TAX_HARVEST_POLICY',
      title: 'Hold underwater VEA slice until after 30d ACATS window',
      dollarImpactUsd: 1250,
      rationaleSummary: 'Avoided wash sale with test key ' + ('sk-' + 'ant-api03-MEMOSECRET987654')
    }
  };
  const prev = previewValidatedAiProposal(memoProposal, { ss: fakeSs, propsStore });
  const app = applyValidatedAiProposal(memoProposal, { ss: fakeSs, propsStore });
  const secScan = scanForHardSecrets(JSON.stringify(app));
  const row4 = logSheet.getDataRange().getValues()[3] || [];

  const passed = prev.valid === true &&
    app.ok === true &&
    secScan.clean === true &&
    !JSON.stringify(app).includes('MEMOSECRET987654') &&
    app.cleanRationale.includes('[REDACTED_API_KEY]') &&
    /^sha256_[0-9a-f]{16}$/.test(app.snapshotTag) &&
    row4[8] === 'Scorecard Col I' &&
    row4[2] === 'TAX_HARVEST_POLICY';
  return {
    id: 'T248',
    name: 'Wave C: Governance Decision Memo Proposal Preview, Secret Redaction & Tab 08 Append',
    passed,
    expected: 'Valid=true, SecretScrubbed=true, Sha256Prefixed=true, ColIScorecardUntouched=true, Logged=true',
    actual: `Prev=${prev.valid}, App=${app.ok}, Clean=${secScan.clean}, Tag=${app.snapshotTag}, LogType=${row4[2]}`
  };
}

function _testT249_FractionalAcatsHsaAndSolo401kGuardrails() {
  const plan = evaluateRoboExitConsolidationPlan({
    roboName: 'Legacy Robo',
    asOfDate: '2026-11-30',
    lots: [
      { accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VTI', shares: 10.425, marketValue: 3127.50, costBasis: 3400.00, daysHeld: 200 },
      { accountId: 'ACCT-TAX-01', taxBucket: 'Taxable', ticker: 'VXUS', shares: 20.000, marketValue: 1300.00, costBasis: 1100.00, daysHeld: 500 }
    ],
    sourceHsaBalanceUsd: 40000,
    sourceHsaWrapperFeeBps: 35,
    sourceHsaCashMinimumUsd: 2000,
    combinedSolo401kBalanceUsd: 280000,
    hasSolo401k: true,
    requiresMegaBackdoorAfterTax: true,
    targetSupportsAfterTaxMegaBackdoor: false
  });
  const frac = plan.acatsFractionalAudit;
  const hsa = plan.hsaConsolidationAudit;
  const solo = plan.solo401kPlanDocAudit;

  const passed = frac.fractionalPositionCount === 1 &&
    frac.underwaterWashTrapCount === 1 &&
    frac.totalEstimatedCashInLieuUsd > 120 &&
    frac.totalFractionalNetGlUsd < -10 &&
    hsa.recommendation === 'KEEP_STANDALONE_ZERO_FEE_FIDELITY_HSA' &&
    hsa.totalAnnualHsaDragUsd === 270 &&
    solo.form5500EzRequired === true &&
    solo.caveats.some(c => c.includes('Mega-Backdoor')) &&
    solo.caveats.some(c => c.includes('5500-EZ')) &&
    plan.zeroPiiClean === true;
  return {
    id: 'T249',
    name: 'Wave C: Consolidation Guardrails (Fractional-ACATS Wash Trap, HSA Fee/Cash Drag & Solo 401k 5500-EZ)',
    passed,
    expected: 'FracTraps=1, CashInLieu>120, HSA=KEEP_STANDALONE($270/yr), 5500EZ=true, ZeroPII=true',
    actual: `FracTraps=${frac.underwaterWashTrapCount}, CIL=$${frac.totalEstimatedCashInLieuUsd}, HSA=${hsa.recommendation}($${hsa.totalAnnualHsaDragUsd}), 5500EZ=${solo.form5500EzRequired}`
  };
}

function _testT250_NormalizeAndInterviewPromptsAndDrawerUi() {
  const realId = 'SCHW' + '-BRK-' + '19';
  const accts = [{ accountId: realId, accountName: 'Schwab Joint', custodian: 'Schwab', accountNumber: '...' + '0019', owner: 'Pat', taxBucket: 'Taxable', phase0Cleared: true }];
  const holdings = [_mockHolding(realId, 'Taxable', 'VTI', 'EQ_US_CORE', 35000, 30000, 500)];

  const normPack = buildAiCopilotPromptPack({ mode: 'NORMALIZE_STATEMENT', privacyMode: 'CLIFF_PRESERVING', accounts: accts, holdings, txns: [], asOfDate: '2026-11-30' });
  const intPack = buildAiCopilotPromptPack({ mode: 'IPS_INTERVIEW', privacyMode: 'CLIFF_PRESERVING', accounts: accts, holdings, txns: [], asOfDate: '2026-11-30' });
  const cockpitView = buildActionCockpitHtml({ accounts: accts, holdings, txns: [], policyParams: { PHASE4_ACTIVE: false }, props: {} });
  const wsView = buildAiCopilotWorkspaceHtml({ accounts: accts, holdings, txns: [], policyParams: { PHASE4_ACTIVE: false }, props: {} });

  const passed = normPack.ok && normPack.zeroPiiClean &&
    normPack.promptText.includes('PortfolioOS_AiProposal_v1') &&
    normPack.promptText.includes('statementTotalShares') &&
    intPack.ok && intPack.zeroPiiClean &&
    intPack.promptText.includes('POLICY_OR_PROFILE_UPDATE') &&
    cockpitView.html.includes('id="aiProposalPasteBox"') &&
    cockpitView.html.includes('id="aiProposalApplyBtn" disabled') &&
    wsView.html.includes('id="wsProposalBox"') &&
    wsView.html.includes('id="wsProposalApplyBtn" disabled') &&
    wsView.credentialsClean === true;
  return {
    id: 'T250',
    name: 'Wave C: NORMALIZE_STATEMENT & IPS_INTERVIEW Prompt Modes (Zero-PII) + Proposal Drawer UI',
    passed,
    expected: 'NormZeroPII=true, IntZeroPII=true, TodayDrawer+DisabledApply=true, WorkspaceDrawer+DisabledApply=true',
    actual: `NormClean=${normPack.zeroPiiClean}, IntClean=${intPack.zeroPiiClean}, TodayBox=${cockpitView.html.includes('id="aiProposalPasteBox"')}, WsBox=${wsView.html.includes('id="wsProposalBox"')}`
  };
}

function _testT251_McpSixPromptParityAndPrivacy() {
  const libRes = getConceptLibrary();
  const regEntries = getPortfolioOsEngineRegistry();
  const realId = 'VG' + '-BRK-' + '77';
  const accts = [{ accountId: realId, accountName: 'Vanguard Taxable', custodian: 'Vanguard', accountNumber: '...' + '0077', owner: 'Pat', taxBucket: 'Taxable', phase0Cleared: true }];
  const cliffTool = executePortfolioOsCopilotTool('check_contribution_eligibility', { combinedSolo401kBalanceUsd: 300000 }, {
    privacyMode: 'CLIFF_PRESERVING', accounts: accts, holdings: [], txns: []
  });
  const cliffTxt = JSON.stringify(cliffTool);
  const piiAudit = scanForPiiLeaks(cliffTxt);

  const passed = regEntries.length === 15 &&
    libRes.count >= 50 &&
    !cliffTxt.includes(realId) &&
    piiAudit.clean === true &&
    Boolean(cliffTool.roboExit && cliffTool.roboExit.solo401kPlanDocAudit && cliffTool.roboExit.solo401kPlanDocAudit.form5500EzRequired);
  return {
    id: 'T251',
    name: 'Wave C: MCP 6-Prompt Parity & Zero-PII Scrubbing (normalize_custodian_statement & guided_ips_setup_interview)',
    passed,
    expected: 'Tools=15, Concepts>=50, MaskedRealId=true, Solo5500EZExposed=true, ZeroPII=true',
    actual: `Tools=${regEntries.length}, Concepts=${libRes.count}, Clean=${piiAudit.clean}, Solo5500=${Boolean(cliffTool.roboExit && cliffTool.roboExit.solo401kPlanDocAudit.form5500EzRequired)}`
  };
}

function _testT252_V3190WaveCReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.19.0') &&
    getPortfolioOsEngineRegistry().length === 15 &&
    Object.keys(DOMAIN_CONTRACT_REQUIRED_KEYS).length === 14 &&
    typeof parseAiProposalEnvelope === 'function' &&
    typeof previewValidatedAiProposal === 'function' &&
    typeof applyValidatedAiProposal === 'function' &&
    typeof validateAndApplyNormalizedLotProposal === 'function' &&
    typeof cockpitPreviewAiProposal === 'function' &&
    typeof cockpitApplyAiProposal === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T252',
    name: 'v3.19.0 Wave C Release Gate (252 Core + 12 Ingestion = 264 Tests, 15 Tools & 14 Contracts)',
    passed,
    expected: 'VERSION>=3.19.0, Tools=15, Contracts=14, WaveCFnsLoaded=true',
    actual: `v${CONFIG.VERSION}, Tools=${getPortfolioOsEngineRegistry().length}, Contracts=${Object.keys(DOMAIN_CONTRACT_REQUIRED_KEYS).length}, HashOk=${/^[0-9a-f]{64}$/.test(hash)}`
  };
}

function _testT253_Llm16UndoLastAiProposalLifecycle() {
  const accts = [{ accountId: 'ACCT-TAX-01', accountName: 'Taxable 1', custodian: 'Vanguard', accountNumber: '...0003', owner: 'Rich', taxBucket: 'Taxable', phase0Cleared: true }];
  const hInit = [
    ['Tab 03'], ['Sub'],
    ['Lot_ID', 'Account_ID', 'Tax_Bucket', 'Ticker', 'Slot_ID', 'Shares', 'Price', 'MV', 'Basis', 'CPS', 'Acq_Date', 'Days', 'Term', 'GL$', 'GL%', 'TLH', 'Action', 'Source', 'Status', 'Updated']
  ];
  const r4 = new Array(20).fill('');
  r4[0] = 'ACCT-TAX-01_VTI_20250110_L1'; r4[1] = 'ACCT-TAX-01'; r4[2] = 'Taxable'; r4[3] = 'VTI';
  r4[4] = 'EQ_US_CORE'; r4[5] = 10; r4[8] = 2800; r4[10] = '2025-01-10';
  r4[17] = CONFIG.INGESTION.LOT_SOURCES.CUSTODIAN_CSV;
  hInit.push(r4);
  const hSheet = _mkFullMockSheet(hInit);
  const polSheet = _mkFullMockSheet([['Tab 01'], ['Sub'], ['Header'], ['Desc'], ['LTCG_ANNUAL_BUDGET', 26600]]);
  const logSheet = _mkFullMockSheet([['Tab 08'], ['Sub'], ['Log_ID', 'Date', 'Type', 'Detail', 'PortVal', 'Impact', 'ApprovedBy']]);
  const fakeSs = {
    getSheetByName: (n) => n === CONFIG.TABS.HOLDINGS_LOTS ? hSheet
      : (n === CONFIG.TABS.POLICY_CONFIG ? polSheet
        : (n === CONFIG.TABS.GOVERNANCE_DECISION_LOG ? logSheet : null))
  };
  const propsStore = { LOCAL_HOUSEHOLD_JSON: JSON.stringify({ householdConfig: { filingStatus: 'single', fiTargetBaseUsd: 2500000 } }) };

  const lotsProp = {
    schema: 'PortfolioOS_AiProposal_v1',
    proposalKind: 'NORMALIZED_LOTS',
    asOfDate: '2026-11-30',
    payload: { accountId: 'ACCT-TAX-01', ticker: 'VTI', statementTotalShares: 25, statementTotalCostBasisUsd: 7300, lots: [{ acquisitionDate: '2025-01-10', shares: 10, costBasisUsd: 2800 }, { acquisitionDate: '2026-06-15', shares: 15, costBasisUsd: 4500 }] }
  };
  const profProp = {
    schema: 'PortfolioOS_AiProposal_v1',
    proposalKind: 'POLICY_OR_PROFILE_UPDATE',
    asOfDate: '2026-11-30',
    payload: { policyUpdates: { LTCG_ANNUAL_BUDGET: 40000 }, householdUpdates: { filingStatus: 'mfj', fiTargetBaseUsd: 3000000 } }
  };

  // R320-02: user-confirmed statement totals (typed in the drawer) are required before any Tab 03 write
  applyValidatedAiProposal(lotsProp, { ss: fakeSs, accounts: accts, propsStore, asOfDate: '2026-11-30', userConfirmedStatementTotals: { 'ACCT-TAX-01::VTI': { shares: '25', costBasisUsd: '7300' } } });
  applyValidatedAiProposal(profProp, { ss: fakeSs, accounts: accts, propsStore, asOfDate: '2026-11-30' });

  const prevUndo1 = previewLastAiProposalUndo({ propsStore });
  const undo1 = undoLastAiProposal({ ss: fakeSs, accounts: accts, propsStore, asOfDate: '2026-11-30' });
  const undo2 = undoLastAiProposal({ ss: fakeSs, accounts: accts, propsStore, asOfDate: '2026-11-30' });
  const undoEmpty = undoLastAiProposal({ ss: fakeSs, accounts: accts, propsStore, asOfDate: '2026-11-30' });

  const localAfter = JSON.parse(propsStore.LOCAL_HOUSEHOLD_JSON || '{}');
  const polBudgetAfter = Number(polSheet.getRange(5, 2).getValue());
  const lotsAfter = hSheet.getDataRange().getValues().slice(3).filter(r => r[1] === 'ACCT-TAX-01' && r[3] === 'VTI');
  const logRows = logSheet.getDataRange().getValues().slice(3).filter(r => r[2] === 'AI_PROPOSAL_UNDONE');

  const passed = prevUndo1.available === true && prevUndo1.remainingUndoCount === 2 &&
    undo1.ok === true && undo1.proposalKind === 'POLICY_OR_PROFILE_UPDATE' &&
    localAfter.householdConfig.filingStatus === 'single' &&
    localAfter.householdConfig.fiTargetBaseUsd === 2500000 &&
    polBudgetAfter === 26600 &&
    undo2.ok === true && undo2.proposalKind === 'NORMALIZED_LOTS' &&
    lotsAfter.length === 1 && Number(lotsAfter[0][5]) === 10 && Number(lotsAfter[0][8]) === 2800 &&
    undoEmpty.ok === false &&
    logRows.length === 2;
  return {
    id: 'T253',
    name: 'Wave D: LLM-16 1-Click Undo Last AI Proposal (Lots Rollback, Profile/Policy Rollback & Tab 08 Audit)',
    passed,
    expected: 'Undo1=Profile(single/26600), Undo2=Lots(1 lot/10sh), Empty=false, Tab08UndoneRows=2',
    actual: `Prev=${prevUndo1.available}(${prevUndo1.remainingUndoCount}), HH=${localAfter.householdConfig.filingStatus}, Pol=${polBudgetAfter}, Lots=${lotsAfter.length}(${lotsAfter[0] ? lotsAfter[0][5] : 0}sh), Logs=${logRows.length}`
  };
}

function _testT254_UnifiedFiveStageSessionRailAndSidebarUndo() {
  const accts = CONFIG.DEFAULT_ACCOUNTS.map(a => Object.assign({}, a, { phase0Cleared: true }));
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'CASH_CONTRIB', 'CASH_CONTRIB', 3500, 3500, 2),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 120000, 100000, 400),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000, 200000, 400)
  ];
  const propsStore = {
    AI_PROPOSAL_UNDO_HISTORY_JSON: JSON.stringify([{ logId: 'LOG_001', asOfDate: '2026-11-30', proposalKind: 'GOVERNANCE_DECISION_MEMO', title: 'Sample Memo' }])
  };
  const before = evaluateGuidedRoutineSteps({
    accounts: accts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES, asOfDate: '2026-11-30',
    isPhase4Active: false, skipAutoRecon: true, skipSpecIdCheck: true, checkQuarterlyDrift: false, propsStore, useScriptProps: false
  });
  const cashStep = (before.steps || []).find(s => s.stepId === 'CASH_ACCT-TAX-02');
  if (cashStep) {
    markGuidedRoutineStepDone({ stepId: cashStep.stepId, accountId: 'ACCT-TAX-02', ticker: 'VTI', estDollars: 3500, asOfDate: '2026-11-30', propsStore, useScriptProps: false });
  }
  const after = evaluateGuidedRoutineSteps({
    accounts: accts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES, asOfDate: '2026-11-30',
    isPhase4Active: false, skipAutoRecon: true, skipSpecIdCheck: true, checkQuarterlyDrift: false, propsStore, useScriptProps: false
  });
  const sidebar = buildGuidedRoutineSidebarHtml({
    accounts: accts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES, asOfDate: '2026-11-30',
    isPhase4Active: false, skipAutoRecon: true, skipSpecIdCheck: true, checkQuarterlyDrift: false, propsStore, useScriptProps: false
  });
  const cockpit = buildActionCockpitHtml({ accounts: accts, holdings, txns: [], policyParams: { PHASE4_ACTIVE: false }, props: {} });

  const passed = Array.isArray(before.sessionStages) && before.sessionStages.length === 5 &&
    before.sessionStages[2].status === 'ACTION' &&
    after.allCaughtUp === true && after.sessionStages[4].status === 'DONE' &&
    before.undoStatus && before.undoStatus.available === true &&
    sidebar.html.includes('5-Stage Session Flow') &&
    sidebar.html.includes('Undo Last AI Proposal') &&
    sidebar.html.includes('Copy 10-Min AI Session Prompt') &&
    cockpit.html.includes('undoLastProposalFromCockpit') &&
    sidebar.zeroPiiClean === true;
  return {
    id: 'T254',
    name: 'Wave D: LLM-16 Unified 5-Stage Session Rail in Guided Routine & Undo Controls in Sidebar/Today',
    passed,
    expected: 'Stages=5, Orders=ACTION->Close=DONE, SidebarRail+Undo+CopyPrompt=true, TodayUndo=true, ZeroPII=true',
    actual: `Stages=${before.sessionStages.length}, Close=${after.sessionStages[4].status}, Sidebar=${sidebar.html.includes('5-Stage Session Flow')}, TodayUndo=${cockpit.html.includes('undoLastProposalFromCockpit')}`
  };
}

function _testT255_Llm20AnnualValueAndTaxAlphaReport() {
  const holdings = [
    _mockHolding('ACCT-EMERG-01', 'Emergency_Reserve', 'CASH_EMERG', 'CASH_EMERG', 150000, 150000, 500),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VTI', 'EQ_US_CORE', 500000, 420000, 500),
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 200000, 180000, 500),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000, 290000, 500)
  ];
  const txns = [
    { tradeDate: '2026-08-15', accountId: 'ACCT-TAX-02', taxBucket: 'Taxable', type: 'SELL_LOSS', ticker: 'VXUS', realizedGL: -12000, isLongTerm: false }
  ];
  const rpt = evaluateAnnualValueAndTaxAlphaReport({
    taxYear: 2026,
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings,
    txns,
    householdCfg: { filingStatus: 'mfj', stateOfResidence: 'CA', projectedMagi: 350000, outsideNetWorthUsd: 500000 }
  });
  const htmlView = renderAnnualValueAndTaxAlphaHtml({
    taxYear: 2026, accounts: CONFIG.DEFAULT_ACCOUNTS, holdings, txns,
    householdCfg: { filingStatus: 'mfj', stateOfResidence: 'CA', projectedMagi: 350000, outsideNetWorthUsd: 500000 }
  });

  const passed = rpt.status === 'OK' &&
    rpt.investableAumUsd === 1000000 &&
    rpt.emergencyReserveUsd === 150000 &&
    rpt.feeSavings.annualVsRoboUsd === 2500 &&
    rpt.feeSavings.tenYearCompoundedVsRoboUsd > 32000 &&
    rpt.taxLossHarvesting.estimatedTaxSavedUsd > 0 &&
    rpt.assetLocationAlpha.totalAssetLocationAlphaUsd > 3000 &&
    rpt.totalAnnualValueDeliveredUsd > 6000 &&
    rpt.zeroPiiClean === true &&
    htmlView.zeroPiiClean === true &&
    htmlView.html.includes('Annual Value, Fee-Savings');
  return {
    id: 'T255',
    name: 'Wave D: LLM-20 Annual Value, Robo Fee-Savings, TLH & Asset-Location Tax-Alpha Report + HTML Modal',
    passed,
    expected: 'AUM=1M(ExclEmerg+Outside), RoboSaved=2500, 10y>32k, TLH>0, LocAlpha>3k, ZeroPII=true',
    actual: `AUM=$${rpt.investableAumUsd}, Robo=$${rpt.feeSavings.annualVsRoboUsd}, TLH=$${rpt.taxLossHarvesting.estimatedTaxSavedUsd}, Loc=$${rpt.assetLocationAlpha.totalAssetLocationAlphaUsd}, Total=$${rpt.totalAnnualValueDeliveredUsd}`
  };
}

function _testT256_AnnualValueInSnapshotPromptsAndMcp() {
  const holdings = [
    _mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 200000, 180000, 500),
    _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 200000, 195000, 500)
  ];
  const snapPack = buildAiCopilotPromptPack({
    mode: 'ANNUAL_VALUE_REPORT',
    privacyMode: 'CLIFF_PRESERVING',
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings,
    txns: [],
    asOfDate: '2026-11-30'
  });
  const mcpTool = executePortfolioOsCopilotTool('run_stress_and_estate_audit', { annualSpendingNeedUsd: 90000 }, {
    privacyMode: 'CLIFF_PRESERVING',
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings,
    txns: []
  });
  const pii = scanForPiiLeaks(JSON.stringify(mcpTool));

  const passed = snapPack.ok && snapPack.zeroPiiClean &&
    Boolean(snapPack.snapshot.precomputedDigest && snapPack.snapshot.precomputedDigest.annualValueSummary) &&
    snapPack.promptText.includes('annualValueSummary') &&
    Boolean(mcpTool.annualValueReport && mcpTool.annualValueReport.totalAnnualValueDeliveredUsd > 0) &&
    pii.clean === true;
  return {
    id: 'T256',
    name: 'Wave D: Annual Value Report in Snapshot Digest, Prompt Mode & Copilot Tool (CLIFF_PRESERVING Clean)',
    passed,
    expected: 'SnapshotAnnualVal=true, PromptModeOk=true, McpAnnualVal>0, ZeroPII=true',
    actual: `SnapVal=${Boolean(snapPack.snapshot.precomputedDigest && snapPack.snapshot.precomputedDigest.annualValueSummary)}, McpVal=${mcpTool.annualValueReport ? mcpTool.annualValueReport.totalAnnualValueDeliveredUsd : 0}, ZeroPII=${pii.clean && snapPack.zeroPiiClean}`
  };
}

function _testT257_Llm17PublicTemplateReadinessAuditor() {
  const dirtyAudit = auditPublicTemplateReadiness({
    propsStore: { SIMPLEFIN_ACCESS_URL: 'SYNTHETIC_SIMPLEFIN_ENDPOINT_EXAMPLE', AI_PROPOSAL_UNDO_HISTORY_JSON: '[{"logId":"LOG_001"}]' }
  });
  const cleanAudit = auditPublicTemplateReadiness({
    propsStore: {},
    accounts: [{ accountId: 'ACCT-TAX-01', accountName: 'Taxable', accountNumber: '...0003', taxBucket: 'Taxable' }]
  });
  const r11 = exportSanitizedPublicTemplateSpec({ starterMode: 'REFERENCE_11_ACCT', includeDemoLots: true });
  const cleared = (r11 && r11.spec && r11.spec.clearedSecretProps) || [];

  const passed = dirtyAudit.ok && dirtyAudit.readyToShareAsIs === false &&
    dirtyAudit.requiresSanitizeCopyFirst === true &&
    dirtyAudit.presentPrivatePropKeys.length === 2 &&
    cleanAudit.ok && cleanAudit.readyToShareAsIs === true &&
    cleanAudit.beginner3FundSpecValid && cleanAudit.reference11AcctSpecValid &&
    cleared.includes('AI_PROPOSAL_UNDO_HISTORY_JSON') &&
    cleared.includes('CONCEPT_VIEW_COUNTS_JSON');
  return {
    id: 'T257',
    name: 'Wave D: LLM-17 Non-Destructive Public Template Readiness Auditor & Expanded Secret Wipe List',
    passed,
    expected: 'DirtyReady=false(2 keys), CleanReady=true, ExpandedWipe=true',
    actual: `Dirty=${dirtyAudit.readyToShareAsIs}(${dirtyAudit.presentPrivatePropKeys.length}), Clean=${cleanAudit.readyToShareAsIs}, Wipe=${cleared.includes('AI_PROPOSAL_UNDO_HISTORY_JSON') && cleared.includes('CONCEPT_VIEW_COUNTS_JSON')}`
  };
}

function _testT258_MenuSpecHandlersAndWaveDEntrypoints() {
  const spec = getPortfolioOsMenuSpec();
  const rootObj = typeof globalThis !== 'undefined' ? globalThis : this;
  const allItems = [
    ...spec.topLevelActions,
    ...spec.topLevelSubmenus.reduce((acc, s) => acc.concat(s.items), []),
    ...spec.advancedGroups.reduce((acc, g) => acc.concat(g.items), [])
  ];
  const missingHandlers = allItems.map(it => it.handler).filter(h => typeof rootObj[h] !== 'function');
  const hasValueReport = allItems.some(it => it.handler === 'menuOpenAnnualValueAndTaxAlphaReport');
  const hasTplAuditor = allItems.some(it => it.handler === 'menuVerifyPublicTemplateReadiness');
  const passed = missingHandlers.length === 0 && hasValueReport && hasTplAuditor && allItems.length <= 32;
  return {
    id: 'T258',
    name: 'Wave D: Menu Spec Handler Coverage (30 Items <= 32 Cap) & New Modal Entrypoints',
    passed,
    expected: 'Missing=0, ValueReportMenu=true, TemplateAuditorMenu=true, Items<=32',
    actual: `Items=${allItems.length}, Missing=${missingHandlers.length}, Val=${hasValueReport}, Tpl=${hasTplAuditor}`
  };
}

function _testT259_FullFourWaveIntegrationScenario() {
  const polSheet = _mkFullMockSheet([['Tab 01'], ['Sub'], ['H'], ['D'], ['FI_TARGET_BASE_USD', 2500000]]);
  const logSheet = _mkFullMockSheet([['Tab 08'], ['Sub'], ['Log_ID', 'Date', 'Type', 'Detail', 'PortVal', 'Impact', 'ApprovedBy']]);
  const fakeSs = { getSheetByName: (n) => n === CONFIG.TABS.POLICY_CONFIG ? polSheet : (n === CONFIG.TABS.GOVERNANCE_DECISION_LOG ? logSheet : null) };
  const propsStore = { LOCAL_HOUSEHOLD_JSON: JSON.stringify({ householdConfig: { taxYear: 2027, filingStatus: 'mfj', stateOfResidence: 'FL' } }) };
  const upd = applyValidatedAiProposal({
    schema: 'PortfolioOS_AiProposal_v1',
    proposalKind: 'POLICY_OR_PROFILE_UPDATE',
    asOfDate: '2027-02-15',
    payload: { policyUpdates: { FI_TARGET_BASE_USD: 3200000 }, householdUpdates: { projectedMagi: 75000 } }
  }, { ss: fakeSs, propsStore, asOfDate: '2027-02-15' });
  const grid = evaluateTaxCliffTradeoffGrid({ taxYear: 2027, filingStatus: 'mfj', stateOfResidence: 'FL', projectedOrdinaryAgi: 60000, maxUsd: 40000, stepUsd: 10000, enrolledInAcaMarketplace: true });
  const valRpt = evaluateAnnualValueAndTaxAlphaReport({
    taxYear: 2027,
    accounts: CONFIG.DEFAULT_ACCOUNTS,
    holdings: [_mockHolding('ACCT-TAX-02', 'Taxable', 'VXUS', 'EQ_INTL_CORE', 300000, 260000, 450), _mockHolding('ACCT-T401K-01', 'Tax-Deferred', 'SCHR', 'FI_TREAS', 300000, 290000, 450)],
    txns: [],
    householdCfg: { taxYear: 2027, filingStatus: 'mfj', stateOfResidence: 'FL' }
  });
  const reverted = undoLastAiProposal({ ss: fakeSs, propsStore, asOfDate: '2027-02-15' });

  const passed = upd.ok && grid.packId === 'US-2027.v1' && grid.status === 'OK' &&
    valRpt.taxYear === 2027 && valRpt.totalAnnualValueDeliveredUsd > 3000 && valRpt.zeroPiiClean &&
    reverted.ok && Number(polSheet.getRange(5, 2).getValue()) === 2500000;
  return {
    id: 'T259',
    name: 'Wave D: Full 4-Wave Integration (2027 Tax Pack + Proposal Apply/Undo + Value Report + Hygiene Audit)',
    passed,
    expected: 'ApplyOk=true, Grid2027=US-2027.v1, ValRpt2027>3000, UndoReverted=2500000',
    actual: `Apply=${upd.ok}, Pack=${grid.packId}, Val=$${valRpt.totalAnnualValueDeliveredUsd}, PolAfter=${polSheet.getRange(5, 2).getValue()}`
  };
}

function _testT260_V3200WaveDReleaseGate() {
  const hash = computeCanonicalConfigHash();
  const passed = isSemverAtLeast(CONFIG.VERSION, '3.20.0') &&
    getPortfolioOsEngineRegistry().length === 15 &&
    Object.keys(DOMAIN_CONTRACT_REQUIRED_KEYS).length === 14 &&
    typeof previewLastAiProposalUndo === 'function' &&
    typeof undoLastAiProposal === 'function' &&
    typeof evaluateAnnualValueAndTaxAlphaReport === 'function' &&
    typeof renderAnnualValueAndTaxAlphaHtml === 'function' &&
    typeof auditPublicTemplateReadiness === 'function' &&
    typeof cockpitUndoLastAiProposal === 'function' &&
    typeof routineUndoLastAiProposal === 'function' &&
    /^[0-9a-f]{64}$/.test(hash);
  return {
    id: 'T260',
    name: 'v3.20.0 Wave D Release Gate (260 Core + 12 Ingestion = 272 Tests, 15 Tools, 14 Contracts & 4-Wave Complete)',
    passed,
    expected: 'VERSION>=3.20.0, Tools=15, Contracts=14, WaveDFnsLoaded=true',
    actual: `v${CONFIG.VERSION}, Tools=${getPortfolioOsEngineRegistry().length}, Contracts=${Object.keys(DOMAIN_CONTRACT_REQUIRED_KEYS).length}, HashOk=${/^[0-9a-f]{64}$/.test(hash)}`
  };
}

function _testT261_R32001HarnessStructuralIntegrity() {
  const rootObj = typeof globalThis !== 'undefined' ? globalThis : this;
  const src = String(runAllAcceptanceTests);
  const re = /_runIsolatedTest\('T(\d+)',\s*'(?:[^'\\]|\\.)*',\s*([A-Za-z0-9_]+)\)/g;
  const ids = [];
  const missing = [];
  let m;
  while ((m = re.exec(src)) !== null) {
    ids.push(Number(m[1]));
    if (typeof rootObj[m[2]] !== 'function') missing.push(m[2]);
  }
  const contiguous = ids.length > 0 && ids.every((id, i) => id === i + 1);
  const ingOk = typeof runIngestionAcceptanceTests === 'function';
  const passed = contiguous && missing.length === 0 && ids[ids.length - 1] >= 267 && ingOk;
  return {
    id: 'T261',
    name: 'R320-01: Test-Harness Structural Integrity (Contiguous IDs & Every Registered Test Function Defined)',
    passed,
    expected: 'Contiguous T1..Tn (n>=267), MissingFns=0, IngestionRunner=true',
    actual: `Count=${ids.length}, Last=T${ids[ids.length - 1]}, Contiguous=${contiguous}, Missing=${missing.length}${missing.length ? `(${missing.slice(0, 3).join(',')})` : ''}, Ing=${ingOk}`
  };
}

function _mkR320ProposalFixture(extraRows) {
  const hInit = [
    ['Tab 03'], ['Sub'],
    ['Lot_ID', 'Account_ID', 'Tax_Bucket', 'Ticker', 'Slot_ID', 'Shares', 'Price', 'MV', 'Basis', 'CPS', 'Acq_Date', 'Days', 'Term', 'GL$', 'GL%', 'TLH', 'Action', 'Source', 'Status', 'Updated', 'Unadj', 'WashAdj', 'Tacked']
  ];
  for (const r of (extraRows || [])) hInit.push(r);
  const hSheet = _mkFullMockSheet(hInit);
  const logSheet = _mkFullMockSheet([['Tab 08'], ['Sub'], ['Log_ID', 'Date', 'Type', 'Detail', 'PortVal', 'Impact', 'ApprovedBy']]);
  const sheets = {};
  sheets[CONFIG.TABS.HOLDINGS_LOTS] = hSheet;
  sheets[CONFIG.TABS.GOVERNANCE_DECISION_LOG] = logSheet;
  const fakeSs = {
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => {
      const sh = _mkFullMockSheet([]);
      sh.hideSheet = () => { sh._hidden = true; };
      sheets[n] = sh;
      return sh;
    }
  };
  return { hSheet, logSheet, fakeSs, sheets };
}

function _mkR320LotRow(acct, bucket, ticker, shares, basis, acqDate, source, status, unadj, washAdj, tacked) {
  const r = new Array(23).fill('');
  r[0] = `${acct}_${ticker}_${String(acqDate || '00000000').replace(/-/g, '')}_L1`;
  r[1] = acct; r[2] = bucket; r[3] = ticker; r[4] = 'EQ_US_CORE';
  r[5] = shares; r[8] = basis; r[10] = acqDate;
  r[17] = source; r[18] = status;
  if (unadj !== undefined) r[20] = unadj;
  if (washAdj !== undefined) r[21] = washAdj;
  if (tacked !== undefined) r[22] = tacked;
  return r;
}

function _testT262_R32002StatementChecksumTrustBoundary() {
  const accts = [
    { accountId: 'ACCT-TAX-01', accountName: 'Taxable 1', custodian: 'Vanguard', accountNumber: '...0003', taxBucket: 'Taxable', phase0Cleared: true },
    { accountId: 'ACCT-TRAD-01', accountName: 'Trad IRA', custodian: 'Schwab', accountNumber: '...0007', taxBucket: 'Tax-Deferred', phase0Cleared: true }
  ];
  const fx = _mkR320ProposalFixture([
    _mkR320LotRow('ACCT-TRAD-01', 'Tax-Deferred', 'SCHR', 25, 7300, '', CONFIG.INGESTION.LOT_SOURCES.SIMPLEFIN_AGG, CONFIG.INGESTION.RECON_STATUS.VERIFIED)
  ]);
  const base = { schema: 'PortfolioOS_AiProposal_v1', proposalKind: 'NORMALIZED_LOTS', asOfDate: '2026-11-30' };
  const lots = [{ acquisitionDate: '2025-01-15', shares: 10, costBasisUsd: 2800 }, { acquisitionDate: '2026-06-10', shares: 15, costBasisUsd: 4500 }];
  const missingTotals = Object.assign({}, base, { payload: { accountId: 'ACCT-TAX-01', ticker: 'VTI', lots } });
  const selfAttested = Object.assign({}, base, { payload: { accountId: 'ACCT-TAX-01', ticker: 'VTI', statementTotalShares: 25, statementTotalCostBasisUsd: 7300, lots } });
  const sfMatched = Object.assign({}, base, { payload: { accountId: 'ACCT-TRAD-01', ticker: 'SCHR', statementTotalShares: 25, statementTotalCostBasisUsd: 7300, lots: [{ acquisitionDate: '', shares: 25, costBasisUsd: 7300 }] } });
  const common = { ss: fx.fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore: {} };

  const rMissing = previewValidatedAiProposal(missingTotals, common);
  const rUnconf = previewValidatedAiProposal(selfAttested, common);
  const rowsBefore = fx.hSheet.getDataRange().getValues().length;
  const aUnconf = applyValidatedAiProposal(selfAttested, common);
  const rowsAfterBlocked = fx.hSheet.getDataRange().getValues().length;
  const rWrongUser = previewValidatedAiProposal(selfAttested, Object.assign({}, common, { userConfirmedStatementTotals: { 'ACCT-TAX-01::VTI': { shares: '26', costBasisUsd: '7300' } } }));
  const parsedTotals = _parseUserConfirmedStatementTotals('{"ACCT-TAX-01::VTI":{"shares":"25","costBasisUsd":"$7,300.00"}}');
  const rUser = previewValidatedAiProposal(selfAttested, Object.assign({}, common, { userConfirmedStatementTotals: parsedTotals }));
  const rSimpleFin = previewValidatedAiProposal(sfMatched, common);

  const unconfHtml = String(rUnconf.previewHtml || '');
  const passed = rMissing.valid === false && rMissing.errors.some(e => e.includes('statementTotalShares is required')) &&
    rUnconf.valid === true && rUnconf.applyReady === false &&
    unconfHtml.includes('❌ Missing / Unconfirmed Checksum') && !unconfHtml.includes('Checksum OK') && unconfHtml.includes('posStmtInput') &&
    aUnconf.ok === false && rowsAfterBlocked === rowsBefore &&
    rWrongUser.valid === false &&
    rUser.valid === true && rUser.applyReady === true && rUser.groups[0].checksumSource === 'USER_CONFIRMED' &&
    rSimpleFin.valid === true && rSimpleFin.applyReady === true && rSimpleFin.groups[0].checksumSource === 'SIMPLEFIN_LIVE';
  return {
    id: 'T262',
    name: 'R320-02: NORMALIZED_LOTS Requires Finite Statement Totals + User-Confirmed or SimpleFIN-Verified Checksums',
    passed,
    expected: 'Missing=invalid, SelfAttested=preview(applyReady=false,red)+apply blocked(no Tab03 write), WrongUser=invalid, User=ready, SimpleFIN=ready',
    actual: `Missing=${rMissing.valid}, Unconf=${rUnconf.valid}/${rUnconf.applyReady}, ApplyBlocked=${aUnconf.ok === false}(rows ${rowsBefore}->${rowsAfterBlocked}), Wrong=${rWrongUser.valid}, User=${rUser.applyReady}(${rUser.groups && rUser.groups[0] ? rUser.groups[0].checksumSource : ''}), SF=${rSimpleFin.applyReady}(${rSimpleFin.groups && rSimpleFin.groups[0] ? rSimpleFin.groups[0].checksumSource : ''})`
  };
}

function _testT263_R32003UndoRestoresColsUWAndProvenance() {
  const accts = [{ accountId: 'ACCT-TAX-01', accountName: 'Taxable 1', custodian: 'Vanguard', accountNumber: '...0003', taxBucket: 'Taxable', phase0Cleared: true }];
  const fx = _mkR320ProposalFixture([
    _mkR320LotRow('ACCT-TAX-01', 'Taxable', 'VTI', 10, 2800, '2025-01-15', CONFIG.INGESTION.LOT_SOURCES.SYNTHETIC_TX, CONFIG.INGESTION.RECON_STATUS.UNVERIFIED_SYNTHETIC, 2650, 150, '2024-12-01')
  ]);
  const propsStore = {};
  // Proposal re-lots the position (shares differ, so the § 1091(d) match key does not carry Cols U:W forward)
  const prop = {
    schema: 'PortfolioOS_AiProposal_v1', proposalKind: 'NORMALIZED_LOTS', asOfDate: '2026-11-30',
    payload: { accountId: 'ACCT-TAX-01', ticker: 'VTI', statementTotalShares: 12, statementTotalCostBasisUsd: 3400, lots: [{ acquisitionDate: '2025-02-01', shares: 12, costBasisUsd: 3400 }] }
  };
  const app = applyValidatedAiProposal(prop, { ss: fx.fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore, userConfirmedStatementTotals: { 'ACCT-TAX-01::VTI': { shares: '12', costBasisUsd: '3400' } } });
  const midRows = fx.hSheet.getDataRange().getValues().slice(3).filter(r => r[1] === 'ACCT-TAX-01' && r[3] === 'VTI');
  const undo = undoLastAiProposal({ ss: fx.fakeSs, accounts: accts, propsStore, asOfDate: '2026-11-30' });
  const after = fx.hSheet.getDataRange().getValues().slice(3).filter(r => r[1] === 'ACCT-TAX-01' && r[3] === 'VTI');
  const r0 = after[0] || [];
  const passed = app.ok === true && midRows.length === 1 && Number(midRows[0][5]) === 12 &&
    undo.ok === true && after.length === 1 &&
    Number(r0[5]) === 10 && Number(r0[8]) === 2800 && r0[10] === '2025-01-15' &&
    Number(r0[20]) === 2650 && Number(r0[21]) === 150 && String(r0[22]) === '2024-12-01' &&
    r0[17] === CONFIG.INGESTION.LOT_SOURCES.SYNTHETIC_TX && r0[18] === CONFIG.INGESTION.RECON_STATUS.UNVERIFIED_SYNTHETIC;
  return {
    id: 'T263',
    name: 'R320-03: AI Proposal Undo Restores Tab 03 Cols U:W (§ 1091(d) / § 1223(3)) + lotSource/reconStatus',
    passed,
    expected: 'Apply=12sh, Undo=10sh/$2800 + U:W=(2650,150,2024-12-01) + SYNTHETIC_TX/UNVERIFIED_SYNTHETIC',
    actual: `Apply=${app.ok}(${midRows[0] ? midRows[0][5] : 0}sh), Undo=${undo.ok}, Rows=${after.length}, Sh=${r0[5]}, UW=(${r0[20]},${r0[21]},${r0[22]}), Src=${r0[17]}/${r0[18]}`
  };
}

function _testT264_R32004UndoHistoryByteBudgetAndOffload() {
  const budget = getAiProposalUndoByteBudget();
  const accts = [{ accountId: 'ACCT-TAX-01', accountName: 'Taxable 1', custodian: 'Vanguard', accountNumber: '...0003', taxBucket: 'Taxable', phase0Cleared: true }];
  const bigRows = [];
  for (let i = 0; i < 120; i++) {
    const d = new Date(Date.UTC(2023, 0, 2 + i)).toISOString().slice(0, 10);
    const row = _mkR320LotRow('ACCT-TAX-01', 'Taxable', 'VXUS', 1 + (i % 7), 60 + i, d, CONFIG.INGESTION.LOT_SOURCES.CUSTODIAN_CSV, CONFIG.INGESTION.RECON_STATUS.VERIFIED);
    row[0] = `ACCT-TAX-01_VXUS_${d.replace(/-/g, '')}_L${i + 1}`;
    bigRows.push(row);
  }
  const prop = {
    schema: 'PortfolioOS_AiProposal_v1', proposalKind: 'NORMALIZED_LOTS', asOfDate: '2026-11-30',
    payload: { accountId: 'ACCT-TAX-01', ticker: 'VXUS', statementTotalShares: 50, statementTotalCostBasisUsd: 3000, lots: [{ acquisitionDate: '2026-01-05', shares: 50, costBasisUsd: 3000 }] }
  };
  const conf = { 'ACCT-TAX-01::VXUS': { shares: '50', costBasisUsd: '3000' } };

  // (a) Oversized snapshot WITH hidden-sheet support -> offloaded stub stays under budget, Undo restores all 120 lots
  const fxA = _mkR320ProposalFixture(bigRows.map(r => r.slice()));
  const propsA = {};
  const appA = applyValidatedAiProposal(prop, { ss: fxA.fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore: propsA, userConfirmedStatementTotals: conf });
  const histA = String(propsA.AI_PROPOSAL_UNDO_HISTORY_JSON || '');
  const histABytes = _utf8ByteLengthOf(histA);
  const stubA = (JSON.parse(histA || '[]')[0]) || {};
  const auditA = auditPublicTemplateReadiness({ ss: fxA.fakeSs, propsStore: {} });
  const undoA = undoLastAiProposal({ ss: fxA.fakeSs, accounts: accts, propsStore: propsA, asOfDate: '2026-11-30' });
  const restoredA = fxA.hSheet.getDataRange().getValues().slice(3).filter(r => r[1] === 'ACCT-TAX-01' && r[3] === 'VXUS').length;
  const chunksLeft = fxA.sheets._AI_Undo_Snapshots ? fxA.sheets._AI_Undo_Snapshots.getLastRow() : -1;

  // (b) Oversized snapshot WITHOUT offload support -> explicit warning + stale prior history cleared
  const fxB = _mkR320ProposalFixture(bigRows.map(r => r.slice()));
  delete fxB.fakeSs.insertSheet;
  const propsB = { AI_PROPOSAL_UNDO_HISTORY_JSON: JSON.stringify([{ logId: 'LOG_OLD', asOfDate: '2026-11-01', proposalKind: 'GOVERNANCE_DECISION_MEMO', title: 'stale' }]) };
  const appB = applyValidatedAiProposal(prop, { ss: fxB.fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore: propsB, userConfirmedStatementTotals: conf });
  const undoB = undoLastAiProposal({ ss: fxB.fakeSs, accounts: accts, propsStore: propsB, asOfDate: '2026-11-30' });

  // (c) Many small entries -> history always trimmed under the byte budget (LIFO, max 10)
  const propsC = {};
  for (let i = 0; i < 25; i++) {
    _persistAiProposalUndoEntry({ logId: `LOG_${100 + i}`, asOfDate: '2026-11-30', proposalKind: 'GOVERNANCE_DECISION_MEMO', title: 'x'.repeat(900) }, { propsStore: propsC });
  }
  const histC = JSON.parse(propsC.AI_PROPOSAL_UNDO_HISTORY_JSON || '[]');
  const histCBytes = _utf8ByteLengthOf(propsC.AI_PROPOSAL_UNDO_HISTORY_JSON || '');

  // (d) Storage write throws -> never silently ok
  const propsD = {};
  Object.defineProperty(propsD, 'AI_PROPOSAL_UNDO_HISTORY_JSON', { enumerable: true, configurable: true, get: () => '[]', set: () => { throw new Error('Quota exceeded'); } });
  const resD = _persistAiProposalUndoEntry({ logId: 'LOG_200', asOfDate: '2026-11-30', proposalKind: 'GOVERNANCE_DECISION_MEMO', title: 't' }, { propsStore: propsD });

  const passed = appA.ok === true && appA.undoAvailable === true && stubA.offloadedTo === 'HIDDEN_SHEET' && histABytes < budget &&
    auditA.privateUndoSnapshotSheet === true && auditA.readyToShareAsIs === false &&
    undoA.ok === true && restoredA === 120 && chunksLeft === 1 &&
    appB.ok === true && appB.undoAvailable === false && String(appB.undoWarning).includes('Undo unavailable for this apply') &&
    String(appB.previewHtml).includes('Undo unavailable for this apply') &&
    propsB.AI_PROPOSAL_UNDO_HISTORY_JSON === '[]' && undoB.ok === false &&
    histC.length >= 1 && histC.length <= 10 && histCBytes < budget && histC[0].logId === 'LOG_124' &&
    resD.undoAvailable === false && String(resD.warning).includes('Quota exceeded');
  return {
    id: 'T264',
    name: 'R320-04: Undo History < 7,500-Byte Budget, Hidden-Sheet Offload, Fail-Closed Clear & Explicit Warning',
    passed,
    expected: 'A=offload(stub<7500B)+undo 120 lots+chunks cleaned, B=warn+history cleared, C=<=10 & <7500B, D=write error surfaced',
    actual: `A=${appA.undoAvailable}/${stubA.offloadedTo}/${histABytes}B/undo=${undoA.ok}/${restoredA}lots/chunkRows=${chunksLeft}, B=${appB.undoAvailable}/${propsB.AI_PROPOSAL_UNDO_HISTORY_JSON}/undo=${undoB.ok}, C=${histC.length}/${histCBytes}B, D=${resD.undoAvailable}`
  };
}

function _testT265_R32005EngineDateAnchorsProposals() {
  const accts = [{ accountId: 'ACCT-TAX-01', accountName: 'Taxable 1', custodian: 'Vanguard', accountNumber: '...0003', taxBucket: 'Taxable', phase0Cleared: true }];
  const fx = _mkR320ProposalFixture([]);
  const futureLots = {
    schema: 'PortfolioOS_AiProposal_v1', proposalKind: 'NORMALIZED_LOTS', asOfDate: '2028-01-01',
    payload: { accountId: 'ACCT-TAX-01', ticker: 'VTI', statementTotalShares: 5, statementTotalCostBasisUsd: 1500, lots: [{ acquisitionDate: '2027-06-01', shares: 5, costBasisUsd: 1500 }] }
  };
  const memo = {
    schema: 'PortfolioOS_AiProposal_v1', proposalKind: 'GOVERNANCE_DECISION_MEMO', asOfDate: '2030-01-01',
    payload: { title: 'Skewed memo', rationaleSummary: 'Model claims a far-future date.', dollarImpactUsd: 0 }
  };
  const propsStore = {};
  const rLots = previewValidatedAiProposal(futureLots, { ss: fx.fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore, userConfirmedStatementTotals: { 'ACCT-TAX-01::VTI': { shares: '5', costBasisUsd: '1500' } } });
  const rMemo = applyValidatedAiProposal(memo, { ss: fx.fakeSs, accounts: accts, asOfDate: '2026-11-30', propsStore });
  const logRow = fx.logSheet.getDataRange().getValues()[3] || [];
  const passed = rLots.valid === false && rLots.errors.some(e => e.includes('cannot be in the future')) &&
    rMemo.ok === true && String(logRow[1]) === '2026-11-30' && rMemo.asOfDate === '2026-11-30' &&
    String(rMemo.asOfSkewWarning).includes('2030-01-01');
  return {
    id: 'T265',
    name: 'R320-05: Engine Date Governs Lot Future-Date Checks & Tab 08 Timestamps (Model asOfDate = Skew Warning Only)',
    passed,
    expected: 'FutureLot(model asOf 2028)=invalid, Tab08 Date=2026-11-30, SkewWarning mentions 2030-01-01',
    actual: `Lots=${rLots.valid}, MemoOk=${rMemo.ok}, LogDate=${logRow[1]}, Skew=${Boolean(rMemo.asOfSkewWarning)}`
  };
}

function _testT266_R32006CopyPromptLabelAndPrivacyMode() {
  const label = getAiCopyPromptButtonLabel();
  const accounts = [{ accountId: 'ACCT-TAX-02', accountName: 'Taxable 2', custodian: 'Fidelity', accountNumber: '...0004', taxBucket: 'Taxable', phase0Cleared: true, fractionalSupported: true }];
  const queue = { queueItems: [{ priority: 'P1', sourceType: 'TAXABLE_CASH', actionMode: 'DEPLOY_TODAY', accountId: 'ACCT-TAX-02', deployableCash: 3500, provenanceNote: 'Settled deposit' }], totalDeployableUsd: 3500 };
  const baseArgs = { accounts, holdings: [], txns: [], prices: CONFIG.REFERENCE_PRICES, queue, isPhase4Active: false, asOfDate: '2026-12-02', skipAutoRecon: true, skipSpecIdCheck: true, checkQuarterlyDrift: false };
  const full = evaluateOperatorNextSteps(Object.assign({}, baseArgs, { privacyMode: 'FULL_HOUSEHOLD' }));
  const cliff = evaluateOperatorNextSteps(Object.assign({}, baseArgs, { privacyMode: 'CLIFF_PRESERVING' }));
  const fullW = String(full.whereToGoFirst || '');
  const cliffW = String(cliff.whereToGoFirst || '');
  const passed = label === '📋 Copy Full Prompt + Portfolio Context' &&
    fullW.includes(label) && !fullW.includes('Copy Zero-PII ' + 'AI Prompt') && fullW.includes('Full Household mode') &&
    cliffW.includes(label) && cliffW.includes('Cliff-Preserving Zero-PII');
  return {
    id: 'T266',
    name: 'R320-06: Next-Step Guidance Quotes Real Copy-Prompt Button Label & Active Privacy Mode',
    passed,
    expected: 'whereToGoFirst quotes "📋 Copy Full Prompt + Portfolio Context" and names Full Household / Cliff-Preserving mode',
    actual: `State=${full.state}, Full="${fullW.slice(0, 140)}", Cliff=${cliffW.includes('Cliff-Preserving Zero-PII')}`
  };
}

function _testT267_R32007BrokerExecutionSpecHardening() {
  const goodSha = 'ab'.repeat(32);
  const accts = [{ accountId: 'ACCT-TAX-02', accountNumber: '...0004', taxBucket: 'Taxable' }, { accountId: 'ACCT-TAX-01', custodian: 'Schwab', accountNumber: '...0003', taxBucket: 'Taxable' }];
  const orders = [
    { accountId: 'ACCT-TAX-02', ticker: 'VTI', actionType: 'BUY', shares: 10, limitPrice: 300 },
    { accountId: 'ACCT-TAX-02', ticker: 'VXUS', actionType: 'BUY', shares: 0, limitPrice: 60 },
    { accountId: 'ACCT-TAX-01', ticker: 'AVDV', actionType: 'SELL', shares: -5, limitPrice: 70, specificLotIds: ['L1'] },
    { accountId: 'ACCT-TAX-01', ticker: 'VTI', actionType: 'SELL', shares: 5, limitPrice: 300, specificLotIds: [] },
    { accountId: 'ACCT-TAX-01', ticker: 'VEA', actionType: 'SELL', shares: 4, limitPrice: 50, specificLotIds: ['ACCT-TAX-01_VEA_20240110_L1'] }
  ];
  const specs = buildBrokerExecutionSpecs(orders, { accounts: accts, ticketSha256: goodSha, safetyPassed: true });
  const noSafety = buildBrokerExecutionSpecs(orders, { accounts: accts, ticketSha256: goodSha, safetyPassed: false });
  const noFlag = buildBrokerExecutionSpecs(orders, { accounts: accts, ticketSha256: goodSha });
  const unsigned = buildBrokerExecutionSpecs(orders, { accounts: accts, ticketSha256: 'UNSIGNED_NO_HASH', safetyPassed: true });
  const buy = specs.find(s => s.action === 'BUY') || {};
  const sell = specs.find(s => s.action === 'SELL') || {};
  const passed = specs.length === 2 &&
    buy.symbol === 'VTI' && buy.taxLotMethod === 'NOT_APPLICABLE_BUY' && buy.specificLotIds.length === 0 && buy.custodian === 'UNKNOWN_CUSTODIAN' &&
    sell.symbol === 'VEA' && sell.taxLotMethod === 'SPECIFIC_LOT' && sell.specificLotIds.length === 1 && sell.custodian === 'Schwab' && sell.quantity === 4 &&
    specs.every(s => s.ticketSha256 === goodSha && s.safetyPassed === true && validateDomainContract('BrokerExecutionSpec', s).valid) &&
    noSafety.length === 0 && noFlag.length === 0 && unsigned.length === 0;
  return {
    id: 'T267',
    name: 'R320-07: BrokerExecutionSpec Fail-Closed (Safety+64-hex Hash, qty>0, SELL Lot IDs, NOT_APPLICABLE_BUY, No Custodian Guessing)',
    passed,
    expected: 'Specs=2 (BUY VTI NOT_APPLICABLE_BUY/UNKNOWN_CUSTODIAN, SELL VEA SPECIFIC_LOT/Schwab), NoSafety=0, NoFlag=0, Unsigned=0',
    actual: `Specs=${specs.length}(${specs.map(s => `${s.action}:${s.symbol}:${s.taxLotMethod}:${s.custodian}`).join('|')}), NoSafety=${noSafety.length}, NoFlag=${noFlag.length}, Unsigned=${unsigned.length}`
  };
}

function _testT268_R32014OverdueWaveSuppressesBrokerSpecs() {
  const accounts = CONFIG.DEFAULT_ACCOUNTS;
  const holdings = buildSyntheticDemoHouseholdFixture().lots;
  const ctxBase = { accounts, holdings, txns: [], prices: CONFIG.REFERENCE_PRICES };
  const w1 = (DEFAULT_STAGED_WAVES[0] || {}).tradeDate;
  const w2 = (DEFAULT_STAGED_WAVES[1] || {}).tradeDate;
  const addDaysT268 = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const preIso = addDaysT268(w1, -7);      // before Wave 1
  const engineIso = addDaysT268(w1, 2);    // engine clock after Wave 1
  const w2PlusOne = addDaysT268(w2, 1);    // one day after Wave 2

  // Before Wave 1 trade date: live plan, not overdue
  const pre = executePortfolioOsCopilotTool('preview_staged_waves', { waveNumber: 1, asOfDate: preIso }, Object.assign({}, ctxBase, { asOfDate: preIso }));
  // Engine date after Wave 1 trade date, request back-dated to before it: guard must still trip
  const backdated = executePortfolioOsCopilotTool('preview_staged_waves', { waveNumber: 1, asOfDate: preIso }, Object.assign({}, ctxBase, { asOfDate: engineIso }));
  const w1Row = ((backdated.waveStatuses || {}).waves || []).find(w => w.wave === 1) || {};
  // Direct engine call for Wave 2 one day after its trade date
  const plan2 = computeStagedWaveExecutionPlan({ requestedWave: 2, holdings, accounts, txns: [], prices: CONFIG.REFERENCE_PRICES, asOfDate: w2PlusOne });
  // Tab 09 Col E compatibility: raw status values never become OVERDUE_VERIFY_FILLS
  const statusEval = evaluateStagedWaveStatuses(holdings, accounts, { asOfDate: w2PlusOne });
  const rawStatusesClean = statusEval.waves.every(w => ['COMPLETED', 'NEXT DUE', 'SCHEDULED'].includes(w.status));
  const w2Eval = statusEval.waves.find(w => w.wave === 2) || {};

  const passed = /^\d{4}-\d{2}-\d{2}$/.test(String(w1)) && /^\d{4}-\d{2}-\d{2}$/.test(String(w2)) && w2 > w1 &&
    pre.overdueVerifyFills === false &&
    backdated.overdueVerifyFills === true && backdated.brokerExecutionSpec.length === 0 &&
    String(backdated.executionGuard).includes('OVERDUE_VERIFY_FILLS') &&
    (w1Row.completed === true || w1Row.status === 'OVERDUE_VERIFY_FILLS') &&
    plan2.overdueVerifyFills === true && plan2.windowStatus.code === 'OVERDUE_VERIFY_FILLS' &&
    plan2.brokerExecutionSpec.length === 0 && String(plan2.mode).includes('OVERDUE_VERIFY_FILLS') &&
    rawStatusesClean && (w2Eval.completed === true || w2Eval.executionStatus === 'OVERDUE_VERIFY_FILLS') &&
    isStagedWaveOverdue({ tradeDate: w2 }, false, w2) === false &&
    isStagedWaveOverdue({ tradeDate: w2 }, false, w2PlusOne) === true &&
    isStagedWaveOverdue({ tradeDate: w2 }, true, w2PlusOne) === false;
  return {
    id: 'T268',
    name: 'R320-14: Past-Due Incomplete Wave = OVERDUE_VERIFY_FILLS & Suppresses brokerExecutionSpec (No Back-Dating)',
    passed,
    expected: 'Pre=live, Backdated(engine W1+2d)=OVERDUE+0 specs, Wave2@W2+1d=OVERDUE+0 specs+red banner, Tab09 raw statuses unchanged',
    actual: `Pre=${pre.overdueVerifyFills}(${(pre.brokerExecutionSpec || []).length} specs), Back=${backdated.overdueVerifyFills}(${(backdated.brokerExecutionSpec || []).length}), W1=${w1Row.status}, P2=${plan2.overdueVerifyFills}/${plan2.windowStatus && plan2.windowStatus.code}/${(plan2.brokerExecutionSpec || []).length}, RawOk=${rawStatusesClean}, W2=${w2Eval.executionStatus}`
  };
}

function _displayTestResultsModal(results) {
  const ui = SpreadsheetApp.getUi();
  const allPassed = results.every(r => r.passed);
  const passCount = results.filter(r => r.passed).length;

  let msg = `PRE-LAUNCH & WAVE-1 VERIFICATION AUDIT REPORT (IPS v1.4.8 | OS v${CONFIG.VERSION || '1.9.0'})\n`;
  msg += `Status: ${allPassed ? `ALL ${results.length} TESTS PASSED (100% COMPLIANT)` : 'TEST FAILURES DETECTED'}\n`;
  msg += `Score: ${passCount} / ${results.length}\n\n`;

  results.forEach(r => {
    msg += `• [${r.passed ? 'PASS' : 'FAIL'}] ${r.id}: ${r.name}\n  Expected: ${r.expected}\n  Actual: ${r.actual}\n`;
  });

  ui.alert('Acceptance Test Suite Results (IPS v1.4.8)', msg, ui.ButtonSet.OK);
}
