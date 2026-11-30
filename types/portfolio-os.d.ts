/**
 * Portfolio Operating System — Headless Typed Domain Contracts (OSS-07)
 * Zero Google Apps Script globals; mirrors schemas/domain_contracts.schema.json.
 */

export type FilingStatus = 'MFJ' | 'SINGLE' | 'MFS' | 'HOH';

export interface Account {
  accountId: string;
  accountType: string;
  owner?: string;
  cash?: number;
  deployableCash?: number;
  taxable?: boolean;
}

export interface Household {
  asOfDate: string;
  filingStatus: FilingStatus;
  accounts: Account[];
  primaryAge?: number;
  spouseAge?: number;
}

export interface Lot {
  lotId?: string;
  accountId: string;
  ticker: string;
  shares: number;
  costBasisPerShare: number;
  acquiredDate?: string;
  holdingPeriodDays?: number;
  isLongTerm?: boolean;
  unrealizedGainDollars?: number;
}

export interface Txn {
  date: string;
  accountId: string;
  ticker: string;
  action: string;
  shares: number;
  price?: number;
}

export interface Price {
  ticker: string;
  price: number;
  asOfDate?: string;
}

export interface PolicyParams {
  PHASE4_ACTIVE: boolean;
  LIMIT_BUFFER_PCT?: number;
  MAX_EXPOSURE_CAP_PCT?: number;
  REBAL_BAND_PCT?: number;
  TAXABLE_REBAL_ST_LT_GAP_DAYS?: number;
}

export interface TaxPack {
  packId: string;
  taxYear: number;
  jurisdiction?: string;
  citation?: string;
}

export interface Ticket {
  accountId: string;
  ticker: string;
  action?: string;
  shares: number;
  limitPrice: number;
  notionalDollars?: number;
}

export interface TicketBundle {
  contractType?: 'TicketBundle';
  asOfDate: string;
  targetAccount?: string;
  orders: Ticket[];
  orderCount?: number;
  orderSummary?: string;
  totalAllocated: number;
  residualCash: number;
  limitReserveDollars?: number;
  ticketSha256: string;
  contractValidation?: {
    valid: boolean;
    bundleErrors: string[];
    ticketErrors: string[];
  };
}

export interface PlannerResult {
  status: string;
  summary: string;
  warnings?: string[];
  [key: string]: unknown;
}

export interface HouseholdSnapshot {
  contractVersion: string;
  schema: string;
  asOf: string;
  exportedAt: string;
  snapshotHash: string;
  privacyMode: 'CLIFF_PRESERVING' | 'FULL_HOUSEHOLD';
  zeroPiiClean?: boolean;
  credentialsClean?: boolean;
  engineVersion?: string;
  policyVersion?: string;
  household: Record<string, unknown>;
  accounts: Record<string, unknown>[];
  conductor: Record<string, unknown>;
  holdingsSummary: Record<string, unknown>;
  cashAndWaveBreakdown?: Record<string, unknown>;
  precomputedDigest?: Record<string, unknown>;
  lots?: Record<string, unknown>[];
  transactions61d?: Record<string, unknown>[];
  tlhSignals?: Record<string, unknown>[];
  menuLabels?: string[];
}

export interface EngineFact {
  id: string;
  label: string;
  value: unknown;
  formatted?: string;
}

export interface EngineResult {
  contractType: 'EngineResult';
  engine: string;
  engineVersion: string;
  asOf: string;
  status: string;
  facts: EngineFact[];
  ruleTrail: string[];
  conceptIds: string[];
  [key: string]: unknown;
}

export interface BrokerExecutionSpec {
  specVersion: string;
  custodian: string;
  accountId: string;
  accountMask?: string;
  symbol: string;
  action: 'BUY' | 'SELL';
  quantity: number;
  isFractional?: boolean;
  orderType: 'LIMIT' | 'DOLLAR_MARKET_SPREAD_GATED';
  limitPrice: number;
  maxBidAskSpreadUsd?: number;
  maxSpreadBps?: number;
  timeInForce?: string;
  executionWindowEt?: string;
  taxLotMethod?: string;
  specificLotIds?: string[];
  ruleTrail?: string[];
  ticketSha256: string;
  safetyPassed?: boolean;
  humanApprovalRequired: boolean;
}

export interface AiProposalEnvelope {
  schema: 'PortfolioOS_AiProposal_v1';
  proposalKind: 'NORMALIZED_LOTS' | 'POLICY_OR_PROFILE_UPDATE' | 'GOVERNANCE_DECISION_MEMO';
  asOfDate?: string;
  snapshotHash?: string;
  aiNote?: string;
  payload: Record<string, unknown>;
}

export type DomainEntityType =
  | 'Household'
  | 'Account'
  | 'Lot'
  | 'Txn'
  | 'Price'
  | 'PolicyParams'
  | 'TaxPack'
  | 'Ticket'
  | 'TicketBundle'
  | 'PlannerResult'
  | 'HouseholdSnapshot'
  | 'EngineResult'
  | 'BrokerExecutionSpec'
  | 'AiProposalEnvelope';

export interface DomainContractValidationResult {
  valid: boolean;
  entityType: string;
  errors: string[];
  requiredKeys: string[];
}

export interface PortfolioOsPorts {
  clock?: () => { asOfDate: string } | string;
  log?: (message: string) => void;
}

export interface PortfolioOsCoreRuntime {
  version: string;
  schemaVersion: number;
  contracts: Record<DomainEntityType, string[]>;
  validateContract(entityType: DomainEntityType, value: unknown): DomainContractValidationResult;
  generateTickets(input: Record<string, unknown>): TicketBundle;
  evaluateGoldenScenario: ((scenarioObj: Record<string, unknown>) => Record<string, unknown>) | null;
  evaluateTaxableRebalance: ((params: Record<string, unknown>) => Record<string, unknown>) | null;
  runFuzz: ((opts?: Record<string, unknown>) => Record<string, unknown>) | null;
  checkShadowDiff: ((params?: Record<string, unknown>) => Record<string, unknown>) | null;
  buildHouseholdSnapshot?: ((params?: Record<string, unknown>) => HouseholdSnapshot) | null;
  getEngineRegistry?: (() => Record<string, unknown>[]) | null;
}

export interface LoadedPortfolioOsCore {
  runtime: PortfolioOsCoreRuntime;
  engineVersion: string;
  schemaVersion: number;
  loadedFiles: string[];
  evaluate<T = unknown>(expression: string): T;
}

export function loadCore(options?: { rootDir?: string; ports?: PortfolioOsPorts }): LoadedPortfolioOsCore;
