import { d, roundAmount, roundPercentage, sumDecimals } from '../../core/calculation/precision.ts';
import {
  calcCashConversionCycle,
  calcContributionMarginRatioPct,
  calcCostRatioPct,
  calcDio,
  calcDpo,
  calcDso,
  calcGrossMarginPct,
  calcNetProfitMarginPct,
} from '../../core/calculation/formulas/financialFormulas.ts';
import {
  CENTRAL_KPI_DICTIONARY,
  DEFAULT_ECONOMIC_RPS_WEIGHTS,
  calcEconomicImpactAndRps,
  calcStrategicPriorityScore,
  compareCompanyVsBenchmark,
  detectStatisticalCostOutliers,
  runDeterministicScenario,
  runMonteCarloSimulation,
  type BenchmarkComparisonResult,
  type CentralKpiDefinition,
  type IndustryBenchmarkEntry,
  type MonteCarloResult,
  type RpsWeights,
  type ScenarioDriverInputs,
  type ScenarioProjectionResult,
  type ScenarioType,
} from '../../core/calculation/intelligence/biIntelligenceEngine.ts';
import { AppError } from '../../lib/errors.ts';
import { getCurrentSession, isSupabaseConfigured } from '../supabase/client.ts';
import { assertAuthorized, type ServiceContext } from './schemas.ts';
import type { DomainTransactionRecord } from './transactionService.ts';
import type { LedgerMasterCatalog } from './transactionLedgerStore.ts';
import { serializeToSafeCsv, type PlanningBundle } from './planningForecastService.ts';
import type { CurrencyCode } from '../../types/domain.ts';

export interface ScenarioRecord {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  scenarioType: ScenarioType;
  status: 'DRAFT' | 'ACTIVE' | 'APPROVED' | 'ARCHIVED';
  description: string;
  inputs: ScenarioDriverInputs;
  projection: ScenarioProjectionResult;
  monteCarlo: MonteCarloResult | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type EconomicCategory =
  | 'INFLATION'
  | 'INTEREST_RATE'
  | 'EXCHANGE_RATE'
  | 'GDP_GROWTH'
  | 'CONSUMER_SPENDING'
  | 'COMMODITY_PRICE'
  | 'ENERGY_PRICE'
  | 'MINIMUM_WAGE'
  | 'UNEMPLOYMENT'
  | 'FREIGHT_COST'
  | 'INDUSTRIAL_PRODUCTION'
  | 'TRADE_EXPORT'
  | 'IMPORT_DATA'
  | 'GOVERNMENT_POLICY'
  | 'TAX_REGULATION'
  | 'INDUSTRY_DEMAND';

export interface EconomicIndicatorRecord {
  id: string;
  category: EconomicCategory;
  indicatorCode: string;
  indicatorName: string;
  region: string;
  periodLabel: string;
  currentValue: string;
  previousValue: string;
  changeRatePct: string;
  unit: string;
  sourceName: string;
  sourceUrl?: string;
  publishedAt: string;
  limitations: string;
  ingestionMode: 'API' | 'MANUAL' | 'CSV';
}

export interface CompanyExposureRecord {
  id: string;
  indicatorCategory: EconomicCategory;
  businessExposure: string;
  impactTarget:
    | 'REVENUE'
    | 'MATERIAL_COST'
    | 'LABOR_COST'
    | 'ENERGY_COST'
    | 'LOGISTICS_COST'
    | 'OPEX'
    | 'FINANCE_COST'
    | 'COGS';
  exposureAmount: string;
  currencyCode: CurrencyCode;
  sensitivityFactor: string;
  scores1to5: {
    financialExposure: number;
    operationalDependency: number;
    businessSensitivity: number;
    probability: number;
    duration: number;
    lackOfControllability: number;
  };
}

export interface EconomicAssessmentRow {
  id: string;
  indicator: EconomicIndicatorRecord;
  exposure: CompanyExposureRecord;
  estimatedCostImpact: string;
  estimatedRevenueImpact: string;
  netFinancialImpact: string;
  rpsNormalized100: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  impactHorizon: 'FUTURE_ESTIMATE';
}

export interface EconomicAlertRecord {
  id: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  summary: string;
  sourceAttribution: string;
  isAcknowledged: boolean;
  createdAt: string;
}

export interface CostDetectionRecord {
  id: string;
  detectionCategory: 'COST_ANOMALY' | 'COST_INEFFICIENCY' | 'COST_LEAKAGE' | 'PROFITABILITY_LEAKAGE';
  detectionType: string;
  affectedAccountCode: string;
  costCenterCode: string;
  departmentName: string;
  vendorOrProduct: string;
  periodLabel: string;
  actualValue: string;
  referenceValue: string;
  varianceValue: string;
  estimatedFinancialImpact: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
  detectionMethod:
    | 'THRESHOLD'
    | 'PERIOD_OVER_PERIOD'
    | 'BUDGET_VARIANCE'
    | 'Z_SCORE'
    | 'IQR'
    | 'DUPLICATE_RULE'
    | 'UNIT_ECONOMICS';
  evidenceSummary: string;
  possibleRootCause: string;
  recommendation: string;
  status: 'OPEN' | 'INVESTIGATING' | 'ACTION_ASSIGNED' | 'RESOLVED' | 'DISMISSED';
  assignedOwner: string;
  resolutionNotes: string;
  createdAt: string;
}

export interface CostSavingsRecord {
  id: string;
  detectionId: string;
  savingsStage: 'POTENTIAL' | 'APPROVED' | 'IMPLEMENTED' | 'REALIZED';
  amount: string;
  currencyCode: CurrencyCode;
  baselineReference: string;
  comparisonPeriod: string;
  measurementMethodology: string;
  verificationEvidence: string;
  verifiedBy: string | null;
  updatedAt: string;
}

export interface StrategicInsightRecord {
  id: string;
  title: string;
  category: string;
  framework: 'SWOT' | 'PESTEL' | 'FIVE_FORCES' | 'VALUE_CHAIN' | 'UNIT_ECONOMICS';
  businessContext: string;
  observedIssue: string;
  supportingEvidence: string;
  rootCause: string;
  financialImpact: string;
  strategicImplication: string;
  recommendedStrategy: string;
  priorityScore: string;
  priorityNormalized100: string;
  horizon: 'IMMEDIATE' | 'SHORT_TERM' | 'MEDIUM_TERM' | 'LONG_TERM';
  complexity: 'LOW' | 'MEDIUM' | 'HIGH';
  expectedBenefit: string;
  riskSummary: string;
  kpiTarget: string;
  responsibleOwner: string;
  reviewDate: string;
  createdAt: string;
}

export interface StrategicActionRecord {
  id: string;
  insightId: string;
  actionTitle: string;
  ownerName: string;
  dueDate: string;
  status: 'PROPOSED' | 'UNDER_REVIEW' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED' | 'ON_HOLD';
  progressPct: number;
  approvedBy: string | null;
  updatedAt: string;
}

export interface AiStructuredResponse {
  summary: string;
  findings: Array<{ title: string; detail: string; evidenceType: string }>;
  evidence: string[];
  financial_impact: string;
  root_causes: string[];
  risks: string[];
  recommendations: string[];
  action_plan: Array<{ action: string; ownerRole: string; priority: string }>;
  confidence: string;
  limitations: string[];
  data_period: string;
  generated_at: string;
  model_name?: string;
}

export interface AiAnalysisRunRecord {
  id: string;
  module: 'BUDGET_ASSISTANT' | 'AI_ANALYST' | 'COST_DETECTIVE' | 'STRATEGIC_INSIGHT';
  question: string;
  dataPeriod: string;
  modelName: string;
  response: AiStructuredResponse;
  createdBy: string;
  createdAt: string;
}

export interface ComputedKpiCard {
  definition: CentralKpiDefinition;
  numericValue: string | null;
  displayValue: string;
  statusFlag: 'FAVORABLE' | 'NORMAL' | 'WARNING' | 'CRITICAL' | 'UNAVAILABLE';
  dataBasisNote: string;
}

export interface WorkingCapitalInputs {
  averageAccountsReceivable: string;
  averageInventory: string;
  averageAccountsPayable: string;
  periodDays: string;
}

export interface BiIntelligenceBundle {
  scenarios: ScenarioRecord[];
  benchmarks: IndustryBenchmarkEntry[];
  indicators: EconomicIndicatorRecord[];
  exposures: CompanyExposureRecord[];
  rpsWeights: RpsWeights;
  alerts: EconomicAlertRecord[];
  detections: CostDetectionRecord[];
  savings: CostSavingsRecord[];
  insights: StrategicInsightRecord[];
  actions: StrategicActionRecord[];
  aiRuns: AiAnalysisRunRecord[];
  workingCapital: WorkingCapitalInputs;
}

const memoryBiStore = new Map<string, BiIntelligenceBundle>();

function biStorageKey(_userId: string, orgId: string): string {
  return `cost_os_bi_v1::${orgId}`;
}

function readBiBundle(userId: string, catalog: LedgerMasterCatalog, transactions: DomainTransactionRecord[]): BiIntelligenceBundle {
  const key = biStorageKey(userId, catalog.organizationId);
  if (typeof window !== 'undefined' && window.localStorage) {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      try {
        return JSON.parse(raw) as BiIntelligenceBundle;
      } catch {
        // ignore parse failure
      }
    }
  }
  const existing = memoryBiStore.get(key);
  if (existing) return existing;
  const init = createStarterBiBundle(userId, catalog, transactions);
  writeBiBundle(userId, catalog.organizationId, init);
  return init;
}

function writeBiBundle(userId: string, orgId: string, bundle: BiIntelligenceBundle): void {
  const key = biStorageKey(userId, orgId);
  memoryBiStore.set(key, bundle);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(key, JSON.stringify(bundle));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function clearBiMemoryStore(): void {
  memoryBiStore.clear();
}

function createStarterBiBundle(
  userId: string,
  catalog: LedgerMasterCatalog,
  _transactions: DomainTransactionRecord[]
): BiIntelligenceBundle {
  const currency = catalog.functionalCurrency || 'IDR';
  const baseInputs: ScenarioDriverInputs = {
    baselineVolume: '1500',
    baselinePrice: '300000',
    baselineVariableCostPerUnit: '148462.50',
    baselineFixedCost: '64200000',
    baselineOpex: '35940000',
    baselineDepreciationAmortization: '12000000',
    baselineInterestExpense: '3500000',
    taxRatePct: '22',
    openingCash: '350000000',
    capex: '25000000',
    workingCapitalDelta: '15000000',
    volumeChangePct: '0',
    priceChangePct: '0',
    materialCostChangePct: '0',
    opexChangePct: '0',
    fxShockPct: '0',
    currency,
  };

  const optInputs: ScenarioDriverInputs = {
    ...baseInputs,
    volumeChangePct: '12',
    priceChangePct: '3',
    materialCostChangePct: '-4',
    opexChangePct: '2',
  };

  const stressInputs: ScenarioDriverInputs = {
    ...baseInputs,
    volumeChangePct: '-18',
    priceChangePct: '-2',
    materialCostChangePct: '15',
    opexChangePct: '8',
    fxShockPct: '10',
  };

  const now = '2026-11-15T09:00:00.000Z';

  // NOTE: External benchmarks strictly start EMPTY so unbacked benchmark views display
  // "Benchmark Data Unavailable" until user imports or registers verified external/internal data.
  // Economic indicators also require explicit source/date/limitations; we seed structure of
  // user-defined company exposures + initial user-recorded reference indicators with full disclosure.
  const indicators: EconomicIndicatorRecord[] = [
    {
      id: 'ind-fx-usd',
      category: 'EXCHANGE_RATE',
      indicatorCode: 'USD_IDR_REF',
      indicatorName: 'Kurs Referensi USD/IDR',
      region: 'Indonesia',
      periodLabel: '2026-11',
      currentValue: '16050',
      previousValue: '15650',
      changeRatePct: '2.56',
      unit: 'IDR/USD',
      sourceName: 'Ledger FX Table Reference (User-Recorded)',
      publishedAt: '2026-11-15',
      limitations: 'Kurs referensi internal untuk simulasi eksposur impor; perbarui via CSV atau manual sesuai kurs BI JISDOR aktual.',
      ingestionMode: 'MANUAL',
    },
    {
      id: 'ind-energy-kwh',
      category: 'ENERGY_PRICE',
      indicatorCode: 'IND_POWER_TARIFF',
      indicatorName: 'Tarif Listrik Industri Golongan I-3',
      region: 'Jawa Timur',
      periodLabel: '2026-11',
      currentValue: '1528.57',
      previousValue: '1444.72',
      changeRatePct: '5.80',
      unit: 'IDR/kWh',
      sourceName: 'User Plant Utility Invoice Benchmark',
      publishedAt: '2026-11-14',
      limitations: 'Dihitung dari tagihan utilitas pabrik Surabaya; belum mencerminkan skema subsidi/kapasitas jam puncak.',
      ingestionMode: 'MANUAL',
    },
  ];

  const exposures: CompanyExposureRecord[] = [
    {
      id: 'exp-fx-01',
      indicatorCategory: 'EXCHANGE_RATE',
      businessExposure: 'Impor Bahan Baku Alloy Steel Coil (USD)',
      impactTarget: 'MATERIAL_COST',
      exposureAmount: '222693750',
      currencyCode: currency,
      sensitivityFactor: '1.00',
      scores1to5: {
        financialExposure: 5,
        operationalDependency: 4,
        businessSensitivity: 4,
        probability: 4,
        duration: 4,
        lackOfControllability: 5,
      },
    },
    {
      id: 'exp-energy-01',
      indicatorCategory: 'ENERGY_PRICE',
      businessExposure: 'Konsumsi Listrik Lini Assembly Surabaya',
      impactTarget: 'ENERGY_COST',
      exposureAmount: '64200000',
      currencyCode: currency,
      sensitivityFactor: '0.85',
      scores1to5: {
        financialExposure: 3,
        operationalDependency: 4,
        businessSensitivity: 3,
        probability: 4,
        duration: 4,
        lackOfControllability: 4,
      },
    },
  ];

  return {
    scenarios: [
      {
        id: 'sc-base',
        organizationId: catalog.organizationId,
        code: 'SCN-BASE-2026',
        name: 'Base Operating Baseline',
        scenarioType: 'BASE',
        status: 'APPROVED',
        description: 'Baseline projection calibrated from active November ledger run-rate.',
        inputs: baseInputs,
        projection: runDeterministicScenario(baseInputs),
        monteCarlo: null,
        createdBy: userId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'sc-opt',
        organizationId: catalog.organizationId,
        code: 'SCN-OPT-2026',
        name: 'Optimistic Volume & Procurement Savings',
        scenarioType: 'OPTIMISTIC',
        status: 'ACTIVE',
        description: '+12% demand expansion and -4% alloy feedstock cost via long-term contract.',
        inputs: optInputs,
        projection: runDeterministicScenario(optInputs),
        monteCarlo: null,
        createdBy: userId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'sc-stress',
        organizationId: catalog.organizationId,
        code: 'SCN-STRESS-FX',
        name: 'Stress Test: +15% Material & +10% FX Shock',
        scenarioType: 'STRESS_TEST',
        status: 'ACTIVE',
        description: 'Simultaneous demand contraction (-18%), material inflation (+15%), and USD appreciation (+10%).',
        inputs: stressInputs,
        projection: runDeterministicScenario(stressInputs),
        monteCarlo: null,
        createdBy: userId,
        createdAt: now,
        updatedAt: now,
      },
    ],
    benchmarks: [],
    indicators,
    exposures,
    rpsWeights: { ...DEFAULT_ECONOMIC_RPS_WEIGHTS },
    alerts: [],
    detections: [],
    savings: [],
    insights: [],
    actions: [],
    aiRuns: [],
    workingCapital: {
      averageAccountsReceivable: '185000000',
      averageInventory: '140000000',
      averageAccountsPayable: '110000000',
      periodDays: '30',
    },
  };
}

export const biIntelligenceService = {
  async loadBundle(
    ctx: ServiceContext,
    catalog: LedgerMasterCatalog,
    transactions: DomainTransactionRecord[]
  ): Promise<BiIntelligenceBundle> {
    assertAuthorized(ctx, 'intelligence:read');
    return readBiBundle(ctx.userId, catalog, transactions);
  },

  computeCentralKpis(params: {
    transactions: DomainTransactionRecord[];
    workingCapital: WorkingCapitalInputs;
    catalog: LedgerMasterCatalog;
  }): ComputedKpiCard[] {
    const activeTx = params.transactions.filter(
      (t) => t.status === 'POSTED' || t.status === 'APPROVED' || t.status === 'SUBMITTED'
    );

    let netRevenue = d(0);
    let grossRevenue = d(0);
    let cogs = d(0);
    let opex = d(0);
    let variableCost = d(0);
    let totalCost = d(0);
    let maxRevenueTx = d(0);
    let postedCount = 0;

    for (const tx of activeTx) {
      if (tx.status === 'POSTED') postedCount++;
      const amt = d(tx.functionalAmount);
      const isRev = tx.transactionType === 'REVENUE' || tx.classificationCode === 'REVENUE';
      if (isRev) {
        netRevenue = netRevenue.plus(amt);
        grossRevenue = grossRevenue.plus(d(tx.grossAmount).times(d(tx.exchangeRate)));
        if (amt.gt(maxRevenueTx)) maxRevenueTx = amt;
      } else if (tx.status !== 'REVERSED') {
        totalCost = totalCost.plus(amt);
        const isOpex =
          tx.classificationCode === 'OPERATING_EXPENSE' ||
          tx.classificationCode === 'ADMINISTRATIVE_EXPENSE' ||
          tx.classificationCode === 'SELLING_EXPENSE' ||
          tx.transactionType === 'EXPENSE';
        if (isOpex) opex = opex.plus(amt);
        else cogs = cogs.plus(amt);

        const isVar = (tx.lines ?? []).some((l) => l.costBehaviorOverride === 'VARIABLE');
        if (isVar) variableCost = variableCost.plus(amt);
      }
    }

    const grossProfit = netRevenue.minus(cogs);
    const ebit = grossProfit.minus(opex);
    const netProfit = ebit; // before external tax/interest entries if none posted

    const valuesMap: Record<string, { val: string | null; note: string }> = {
      GROSS_MARGIN_PCT: netRevenue.gt(0)
        ? { val: calcGrossMarginPct(grossProfit, netRevenue), note: `Dari ${activeTx.length} transaksi aktif` }
        : { val: null, note: 'Menunggu transaksi revenue aktif' },
      CONTRIBUTION_MARGIN_PCT: netRevenue.gt(0)
        ? {
            val: calcContributionMarginRatioPct(netRevenue.minus(variableCost), netRevenue),
            note: 'Berdasarkan baris bertanda VARIABLE',
          }
        : { val: null, note: 'Menunggu transaksi revenue aktif' },
      OPERATING_MARGIN_PCT: netRevenue.gt(0)
        ? { val: roundPercentage(ebit.dividedBy(netRevenue).times(100)), note: 'EBIT / Net Revenue' }
        : { val: null, note: 'Menunggu transaksi revenue aktif' },
      COGS_RATIO_PCT: netRevenue.gt(0)
        ? { val: calcCostRatioPct(cogs, netRevenue), note: 'COGS / Net Revenue' }
        : { val: null, note: 'Menunggu transaksi revenue aktif' },
      OPEX_RATIO_PCT: netRevenue.gt(0)
        ? { val: calcCostRatioPct(opex, netRevenue), note: 'OPEX / Net Revenue' }
        : { val: null, note: 'Menunggu transaksi revenue aktif' },
      NET_PROFIT_MARGIN_PCT: netRevenue.gt(0)
        ? { val: calcNetProfitMarginPct(netProfit, netRevenue), note: 'Net Earnings / Net Revenue' }
        : { val: null, note: 'Menunggu transaksi revenue aktif' },
      VARIABLE_COST_SHARE_PCT: totalCost.gt(0)
        ? { val: roundPercentage(variableCost.dividedBy(totalCost).times(100)), note: 'Variable Cost / Total Cost' }
        : { val: null, note: 'Menunggu transaksi biaya aktif' },
      REVENUE_CONCENTRATION_TOP_PCT: netRevenue.gt(0)
        ? { val: roundPercentage(maxRevenueTx.dividedBy(netRevenue).times(100)), note: 'Single-contract top share' }
        : { val: null, note: 'Menunggu transaksi revenue aktif' },
      POSTED_LEDGER_COMPLIANCE_PCT:
        params.transactions.length > 0
          ? {
              val: roundPercentage(d(postedCount).dividedBy(params.transactions.length).times(100)),
              note: `${postedCount} dari ${params.transactions.length} transaksi berstatus POSTED`,
            }
          : { val: null, note: 'Belum ada transaksi di ledger' },
    };

    // Working Capital CCC
    if (netRevenue.gt(0) && cogs.gt(0) && Number(params.workingCapital.periodDays) > 0) {
      try {
        const dso = calcDso({
          averageAccountsReceivable: params.workingCapital.averageAccountsReceivable || '0',
          netCreditSales: netRevenue,
          periodDays: params.workingCapital.periodDays,
        });
        const dio = calcDio({
          averageInventory: params.workingCapital.averageInventory || '0',
          cogs,
          periodDays: params.workingCapital.periodDays,
        });
        const dpo = calcDpo({
          averageAccountsPayable: params.workingCapital.averageAccountsPayable || '0',
          creditPurchases: cogs,
          periodDays: params.workingCapital.periodDays,
        });
        valuesMap.CASH_CONVERSION_CYCLE_DAYS = {
          val: calcCashConversionCycle(dso, dio, dpo),
          note: `DSO ${dso}d + DIO ${dio}d - DPO ${dpo}d`,
        };
      } catch {
        valuesMap.CASH_CONVERSION_CYCLE_DAYS = { val: null, note: 'Input working capital tidak lengkap' };
      }
    } else {
      valuesMap.CASH_CONVERSION_CYCLE_DAYS = {
        val: null,
        note: 'Membutuhkan Revenue > 0 & COGS > 0 di ledger',
      };
    }

    return CENTRAL_KPI_DICTIONARY.map((def) => {
      const entry = valuesMap[def.kpiCode] ?? { val: null, note: 'Unavailable' };
      const numVal = entry.val !== null ? Number(entry.val) : null;
      let statusFlag: ComputedKpiCard['statusFlag'] = 'UNAVAILABLE';
      if (numVal !== null) {
        const warn = Number(def.warningThreshold);
        const crit = Number(def.criticalThreshold);
        if (def.directionality === 'HIGHER_IS_BETTER') {
          statusFlag = numVal < crit ? 'CRITICAL' : numVal < warn ? 'WARNING' : 'FAVORABLE';
        } else if (def.directionality === 'LOWER_IS_BETTER') {
          statusFlag = numVal > crit ? 'CRITICAL' : numVal > warn ? 'WARNING' : 'FAVORABLE';
        } else {
          statusFlag = numVal > crit ? 'WARNING' : 'NORMAL';
        }
      }
      const suffix = def.unit === 'PERCENT' ? '%' : def.unit === 'DAYS' ? ' hari' : '';
      return {
        definition: def,
        numericValue: entry.val,
        displayValue: entry.val !== null ? `${entry.val}${suffix}` : 'N/A',
        statusFlag,
        dataBasisNote: entry.note,
      };
    });
  },

  async saveScenario(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    code: string;
    name: string;
    scenarioType: ScenarioType;
    description: string;
    inputs: ScenarioDriverInputs;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const projection = runDeterministicScenario(params.inputs);
    const now = new Date().toISOString();
    const record: ScenarioRecord = {
      id: crypto.randomUUID(),
      organizationId: params.catalog.organizationId,
      code: params.code.trim().toUpperCase(),
      name: params.name.trim(),
      scenarioType: params.scenarioType,
      status: 'DRAFT',
      description: params.description.trim(),
      inputs: params.inputs,
      projection,
      monteCarlo: null,
      createdBy: params.ctx.userId,
      createdAt: now,
      updatedAt: now,
    };
    const next = { ...bundle, scenarios: [record, ...bundle.scenarios] };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async updateScenarioStatus(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    scenarioId: string;
    action: 'DUPLICATE' | 'APPROVE' | 'ARCHIVE';
  }): Promise<BiIntelligenceBundle> {
    if (params.action === 'APPROVE') {
      assertAuthorized(params.ctx, 'financial:approve');
    } else {
      assertAuthorized(params.ctx, 'planning:write');
    }
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const target = bundle.scenarios.find((s) => s.id === params.scenarioId);
    if (!target) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_SCENARIO_NOT_FOUND',
        userMessage: 'Skenario tidak ditemukan.',
        technicalDetail: params.scenarioId,
      });
    }
    const now = new Date().toISOString();
    let updatedScenarios = bundle.scenarios;
    if (params.action === 'DUPLICATE') {
      const copy: ScenarioRecord = {
        ...target,
        id: crypto.randomUUID(),
        code: `${target.code}-COPY`,
        name: `${target.name} (Copy)`,
        status: 'DRAFT',
        createdBy: params.ctx.userId,
        createdAt: now,
        updatedAt: now,
      };
      updatedScenarios = [copy, ...bundle.scenarios];
    } else {
      const nextStatus = params.action === 'APPROVE' ? 'APPROVED' : 'ARCHIVED';
      updatedScenarios = bundle.scenarios.map((s) =>
        s.id === target.id ? { ...s, status: nextStatus, updatedAt: now } : s
      );
    }
    const next = { ...bundle, scenarios: updatedScenarios };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async runAndStoreMonteCarlo(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    scenarioId: string;
    seed: number;
    iterations: number;
    demandGrowthTriangular: { minPct: number; modePct: number; maxPct: number };
    materialCostNormal: { meanPct: number; stdDevPct: number };
    fxShockNormal: { meanPct: number; stdDevPct: number };
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const target = bundle.scenarios.find((s) => s.id === params.scenarioId);
    if (!target) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_SCENARIO_NOT_FOUND',
        userMessage: 'Skenario tidak ditemukan.',
        technicalDetail: params.scenarioId,
      });
    }
    const mc = runMonteCarloSimulation({
      baseInput: target.inputs,
      seed: params.seed,
      iterations: params.iterations,
      demandGrowthTriangular: params.demandGrowthTriangular,
      materialCostNormal: params.materialCostNormal,
      fxShockNormal: params.fxShockNormal,
    });
    const next = {
      ...bundle,
      scenarios: bundle.scenarios.map((s) =>
        s.id === target.id ? { ...s, monteCarlo: mc, updatedAt: new Date().toISOString() } : s
      ),
    };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async addIndustryBenchmark(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    entry: Omit<IndustryBenchmarkEntry, 'id'>;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'master_data:write');
    if (!params.entry.sourceName.trim() || !params.entry.publicationDate.trim()) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_BENCHMARK_SOURCE_REQUIRED',
        userMessage: 'Source Name dan Publication Date wajib diisi untuk menjaga integritas benchmark.',
        technicalDetail: 'Missing benchmark metadata',
      });
    }
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const record: IndustryBenchmarkEntry = {
      ...params.entry,
      id: crypto.randomUUID(),
    };
    const next = { ...bundle, benchmarks: [record, ...bundle.benchmarks] };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  compareBenchmarksForIndustry(params: {
    industry: string;
    benchmarks: IndustryBenchmarkEntry[];
    kpis: ComputedKpiCard[];
  }): BenchmarkComparisonResult[] {
    const sectorEntries = params.benchmarks.filter(
      (b) => b.industry.toLowerCase() === params.industry.toLowerCase()
    );
    if (sectorEntries.length === 0) {
      return [];
    }
    return sectorEntries.map((bench) => {
      const kpi = params.kpis.find((k) => k.definition.kpiCode === bench.metricCode);
      return compareCompanyVsBenchmark({
        companyKpiValue: kpi?.numericValue ?? null,
        benchmark: bench,
      });
    });
  },

  async addEconomicIndicator(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    indicator: Omit<EconomicIndicatorRecord, 'id' | 'changeRatePct'>;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'master_data:write');
    if (!params.indicator.sourceName.trim() || !params.indicator.publishedAt.trim()) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_INDICATOR_SOURCE_REQUIRED',
        userMessage: 'Source Name dan Published Date wajib dicantumkan untuk setiap indikator ekonomi.',
        technicalDetail: 'Missing indicator attribution',
      });
    }
    const curr = d(params.indicator.currentValue);
    const prev = d(params.indicator.previousValue);
    const changePct = prev.abs().gt(0)
      ? roundPercentage(curr.minus(prev).dividedBy(prev.abs()).times(100))
      : '0.00';

    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const record: EconomicIndicatorRecord = {
      ...params.indicator,
      id: crypto.randomUUID(),
      changeRatePct: changePct,
    };
    const next = { ...bundle, indicators: [record, ...bundle.indicators] };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async addCompanyExposure(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    exposure: Omit<CompanyExposureRecord, 'id'>;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const rec: CompanyExposureRecord = {
      ...params.exposure,
      id: crypto.randomUUID(),
    };
    const next = { ...bundle, exposures: [rec, ...bundle.exposures] };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async updateRpsWeights(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    weights: RpsWeights;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const sum =
      params.weights.financialExposure +
      params.weights.operationalDependency +
      params.weights.businessSensitivity +
      params.weights.probability +
      params.weights.duration +
      params.weights.lackOfControllability;
    if (Math.abs(sum - 100) > 0.001) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_RPS_WEIGHTS_100',
        userMessage: `Total bobot RPS harus tepat 100% (saat ini ${sum}%).`,
        technicalDetail: 'Invalid RPS weight sum',
      });
    }
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const next = { ...bundle, rpsWeights: params.weights };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  computeEconomicAssessments(bundle: BiIntelligenceBundle): {
    assessments: EconomicAssessmentRow[];
    alerts: EconomicAlertRecord[];
  } {
    const assessments: EconomicAssessmentRow[] = [];
    const alerts: EconomicAlertRecord[] = [...bundle.alerts];

    for (const exp of bundle.exposures) {
      const ind = bundle.indicators.find((i) => i.category === exp.indicatorCategory);
      if (!ind) continue;
      const isRev = exp.impactTarget === 'REVENUE';
      const calc = calcEconomicImpactAndRps({
        costExposureAmount: isRev ? '0' : exp.exposureAmount,
        revenueExposureAmount: isRev ? exp.exposureAmount : '0',
        indicatorChangeRatePct: ind.changeRatePct,
        costSensitivityFactor: isRev ? '0' : exp.sensitivityFactor,
        revenueSensitivityFactor: isRev ? exp.sensitivityFactor : '0',
        scores1to5: exp.scores1to5,
        weights: bundle.rpsWeights,
      });

      assessments.push({
        id: `${ind.id}-${exp.id}`,
        indicator: ind,
        exposure: exp,
        ...calc,
        impactHorizon: 'FUTURE_ESTIMATE',
      });

      if ((calc.severity === 'CRITICAL' || calc.severity === 'HIGH') && !alerts.some((a) => a.id === `alert-${ind.id}-${exp.id}`)) {
        alerts.unshift({
          id: `alert-${ind.id}-${exp.id}`,
          severity: calc.severity,
          title: `${ind.indicatorName} (${ind.changeRatePct}%) berdampak pada ${exp.businessExposure}`,
          summary: `Estimasi dampak bersih masa depan: ${calc.netFinancialImpact} ${exp.currencyCode} · RPS ${calc.rpsNormalized100}/100.`,
          sourceAttribution: `${ind.sourceName} (${ind.publishedAt})`,
          isAcknowledged: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    return { assessments, alerts };
  },

  async acknowledgeAlert(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    alert: EconomicAlertRecord;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'intelligence:read');
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const exists = bundle.alerts.some((a) => a.id === params.alert.id);
    const nextAlerts = exists
      ? bundle.alerts.map((a) => (a.id === params.alert.id ? { ...a, isAcknowledged: true } : a))
      : [{ ...params.alert, isAcknowledged: true }, ...bundle.alerts];
    const next = { ...bundle, alerts: nextAlerts };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async runCostDetectiveScan(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    planning: PlanningBundle;
    costThresholdPct?: number;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'ai:query');
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const now = new Date().toISOString();
    const detected: CostDetectionRecord[] = [];
    const threshold = params.costThresholdPct ?? 5;

    const costTxs = params.transactions.filter(
      (t) =>
        t.transactionType !== 'REVENUE' &&
        t.status !== 'REVERSED' &&
        t.status !== 'VOIDED' &&
        t.status !== 'CANCELLED'
    );

    // 1. Statistical Z-Score & IQR Outliers (safe sample >= 4 guard inside engine)
    const outlierAnalysis = detectStatisticalCostOutliers(
      costTxs.map((t) => ({
        id: t.id,
        label: `${t.transactionNumber} · ${t.description}`,
        value: t.functionalAmount,
      }))
    );

    for (const o of outlierAnalysis.outliers) {
      const tx = costTxs.find((t) => t.id === o.id);
      if (!tx) continue;
      detected.push({
        id: `det-stat-${tx.id}`,
        detectionCategory: 'COST_ANOMALY',
        detectionType: o.isZScoreOutlier ? 'Statistical Cost Spike (Z-Score)' : 'IQR Upper Outlier Cost',
        affectedAccountCode: tx.lines?.[0]?.accountLabel ?? tx.classificationCode,
        costCenterCode: tx.costCenterId ?? 'UNASSIGNED',
        departmentName: tx.departmentId ?? 'Unmapped Dept',
        vendorOrProduct: tx.description,
        periodLabel: tx.transactionDate.slice(0, 7),
        actualValue: o.value,
        referenceValue: outlierAnalysis.mean,
        varianceValue: roundAmount(d(o.value).minus(d(outlierAnalysis.mean))),
        estimatedFinancialImpact: roundAmount(d(o.value).minus(d(outlierAnalysis.mean)).abs()),
        severity: o.isZScoreOutlier ? 'HIGH' : 'MEDIUM',
        detectionMethod: o.isZScoreOutlier ? 'Z_SCORE' : 'IQR',
        evidenceSummary: `Nilai ${o.value} menyimpang dari rata-rata historis ${outlierAnalysis.mean} (Z=${o.zScore ?? 'N/A'}, IQR [${o.iqrBounds?.lower ?? '-'}..${o.iqrBounds?.upper ?? '-'}]).`,
        possibleRootCause: 'Lonjakan tarif bahan baku, pembelian mendesak non-kontrak, atau kesalahan kuantitas.',
        recommendation: 'Audit invoice sumber transaksi dan bandingkan dengan kontrak vendor baku.',
        status: 'OPEN',
        assignedOwner: 'Cost Accountant',
        resolutionNotes: '',
        createdAt: now,
      });
    }

    // 2. Budget Variance Breach Check across latest version of every active budget
    const latestVersionIds = new Set(
      params.planning.budgets
        .filter((b) => b.status !== 'REJECTED')
        .map((b) => params.planning.versions.find((v) => v.budgetId === b.id)?.id)
        .filter((id): id is string => Boolean(id))
    );
    if (latestVersionIds.size > 0) {
      const activeBudgetLines = params.planning.lines.filter((l) => latestVersionIds.has(l.budgetVersionId));
      for (const line of activeBudgetLines) {
        if (line.accountNature !== 'COST') continue;
        const actual = sumDecimals(
          costTxs
            .filter((t) => t.accountingPeriodId === line.accountingPeriodId)
            .flatMap((t) => (t.lines ?? []).filter((tl) => tl.accountId === line.accountId).map((tl) => tl.functionalLineAmount))
        );
        if (d(line.budgetAmount).gt(0)) {
          const variance = actual.minus(d(line.budgetAmount));
          const varPct = variance.dividedBy(d(line.budgetAmount)).times(100);
          if (varPct.gt(threshold)) {
            detected.push({
              id: `det-bva-${line.id}`,
              detectionCategory: 'COST_INEFFICIENCY',
              detectionType: 'Over-Budget Cost Threshold Breach',
              affectedAccountCode: line.accountLabel,
              costCenterCode: line.costCenterId ?? 'SHARED',
              departmentName: line.departmentId ?? 'Operations',
              vendorOrProduct: line.notes || line.accountLabel,
              periodLabel: line.periodLabel,
              actualValue: roundAmount(actual),
              referenceValue: roundAmount(line.budgetAmount),
              varianceValue: roundAmount(variance),
              estimatedFinancialImpact: roundAmount(variance),
              severity: varPct.gte(15) ? 'CRITICAL' : 'HIGH',
              detectionMethod: 'BUDGET_VARIANCE',
              evidenceSummary: `Aktual ${roundAmount(actual)} melebihi anggaran ${roundAmount(line.budgetAmount)} sebesar +${roundPercentage(varPct)}%.`,
              possibleRootCause: 'Harga bahan baku atau tarif utilitas melebihi asumsi standar anggaran.',
              recommendation: 'Terapkan kontrol pembelian tambahan dan negosiasi ulang batas harga dengan pemasok.',
              status: 'OPEN',
              assignedOwner: 'Finance Manager',
              resolutionNotes: '',
              createdAt: now,
            });
          }
        }
      }
    }

    // 3. Duplicate Spend / Unposted Leakage Rules
    const seenKeys = new Map<string, DomainTransactionRecord>();
    for (const tx of costTxs) {
      const sig = `${tx.classificationCode}|${roundAmount(tx.functionalAmount)}|${tx.transactionDate}`;
      const prior = seenKeys.get(sig);
      if (prior && prior.id !== tx.id) {
        detected.push({
          id: `det-dup-${tx.id}`,
          detectionCategory: 'COST_LEAKAGE',
          detectionType: 'Potential Duplicate Expense Pattern',
          affectedAccountCode: tx.classificationCode,
          costCenterCode: tx.costCenterId ?? 'UNASSIGNED',
          departmentName: tx.departmentId ?? 'Finance',
          vendorOrProduct: tx.description,
          periodLabel: tx.transactionDate.slice(0, 7),
          actualValue: roundAmount(tx.functionalAmount),
          referenceValue: '0',
          varianceValue: roundAmount(tx.functionalAmount),
          estimatedFinancialImpact: roundAmount(tx.functionalAmount),
          severity: 'CRITICAL',
          detectionMethod: 'DUPLICATE_RULE',
          evidenceSummary: `${tx.transactionNumber} identik nominal & tanggal dengan ${prior.transactionNumber} (${roundAmount(tx.functionalAmount)}).`,
          possibleRootCause: 'Double posting atau tagihan ganda pada tanggal yang sama.',
          recommendation: 'Verifikasi bukti bayar dan lakukan Void/Reversal jika terbukti duplikat.',
          status: 'OPEN',
          assignedOwner: 'Internal Auditor',
          resolutionNotes: '',
          createdAt: now,
        });
      } else {
        seenKeys.set(sig, tx);
      }

      if (!tx.costCenterId) {
        detected.push({
          id: `det-unalloc-${tx.id}`,
          detectionCategory: 'COST_LEAKAGE',
          detectionType: 'Unassigned Cost Center Leakage',
          affectedAccountCode: tx.classificationCode,
          costCenterCode: 'MISSING',
          departmentName: 'Unmapped',
          vendorOrProduct: tx.description,
          periodLabel: tx.transactionDate.slice(0, 7),
          actualValue: roundAmount(tx.functionalAmount),
          referenceValue: roundAmount(tx.functionalAmount),
          varianceValue: '0',
          estimatedFinancialImpact: roundAmount(tx.functionalAmount),
          severity: 'MEDIUM',
          detectionMethod: 'THRESHOLD',
          evidenceSummary: `Transaksi ${tx.transactionNumber} belum ditautkan ke Cost Center sehingga unit cost berisiko terdistorsi.`,
          possibleRootCause: 'Kurangnya validasi dimensi saat input atau import CSV.',
          recommendation: 'Tetapkan Cost Center pemilik biaya untuk menjaga akurasi alokasi overhead.',
          status: 'OPEN',
          assignedOwner: 'Cost Accountant',
          resolutionNotes: '',
          createdAt: now,
        });
      }
    }

    // Preserve investigation state for matching detection IDs
    const existingById = new Map(bundle.detections.map((dItem) => [dItem.id, dItem]));
    const merged = detected.map((dItem) => {
      const prev = existingById.get(dItem.id);
      return prev
        ? { ...dItem, status: prev.status, assignedOwner: prev.assignedOwner, resolutionNotes: prev.resolutionNotes }
        : dItem;
    });

    const next = { ...bundle, detections: merged };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async updateDetectionStatus(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    detectionId: string;
    status: CostDetectionRecord['status'];
    assignedOwner: string;
    resolutionNotes: string;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const next = {
      ...bundle,
      detections: bundle.detections.map((dItem) =>
        dItem.id === params.detectionId
          ? {
              ...dItem,
              status: params.status,
              assignedOwner: params.assignedOwner.trim() || dItem.assignedOwner,
              resolutionNotes: params.resolutionNotes.trim(),
            }
          : dItem
      ),
    };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async recordVerifiedSavings(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    detectionId: string;
    savingsStage: CostSavingsRecord['savingsStage'];
    amount: string;
    baselineReference: string;
    comparisonPeriod: string;
    measurementMethodology: string;
    verificationEvidence: string;
  }): Promise<BiIntelligenceBundle> {
    if (params.savingsStage === 'APPROVED' || params.savingsStage === 'REALIZED') {
      assertAuthorized(params.ctx, 'financial:approve');
    } else {
      assertAuthorized(params.ctx, 'planning:write');
    }

    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const rec: CostSavingsRecord = {
      id: crypto.randomUUID(),
      detectionId: params.detectionId,
      savingsStage: params.savingsStage,
      amount: roundAmount(d(params.amount)),
      currencyCode: params.catalog.functionalCurrency,
      baselineReference: params.baselineReference.trim(),
      comparisonPeriod: params.comparisonPeriod.trim(),
      measurementMethodology: params.measurementMethodology.trim(),
      verificationEvidence: params.verificationEvidence.trim(),
      verifiedBy: params.savingsStage === 'REALIZED' || params.savingsStage === 'APPROVED' ? params.ctx.userId : null,
      updatedAt: new Date().toISOString(),
    };
    const next = { ...bundle, savings: [rec, ...bundle.savings] };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async synthesizeStrategicInsights(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    kpis: ComputedKpiCard[];
    planning: PlanningBundle;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'ai:query');
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const econ = this.computeEconomicAssessments(bundle);
    const insights: StrategicInsightRecord[] = [...bundle.insights];
    const actions: StrategicActionRecord[] = [...bundle.actions];
    const now = new Date().toISOString();

    const addIfMissing = (
      id: string,
      payload: Omit<StrategicInsightRecord, 'id' | 'priorityScore' | 'priorityNormalized100' | 'horizon' | 'createdAt'>,
      scores: { financialImpact1to5: number; urgency1to5: number; strategicAlignment1to5: number; feasibility1to5: number },
      defaultActionTitle: string
    ) => {
      if (insights.some((i) => i.id === id)) return;
      const scored = calcStrategicPriorityScore(scores);
      insights.unshift({
        ...payload,
        id,
        priorityScore: scored.priorityScore,
        priorityNormalized100: scored.normalized100,
        horizon: scored.horizon,
        createdAt: now,
      });
      actions.unshift({
        id: `act-${id}`,
        insightId: id,
        actionTitle: defaultActionTitle,
        ownerName: payload.responsibleOwner,
        dueDate: '2026-12-15',
        status: 'PROPOSED',
        progressPct: 0,
        approvedBy: null,
        updatedAt: now,
      });
    };

    // Signal 1: Cost Detections
    const highDetections = bundle.detections.filter((dItem) => dItem.severity === 'CRITICAL' || dItem.severity === 'HIGH');
    if (highDetections.length > 0) {
      const impact = roundAmount(sumDecimals(highDetections.map((dItem) => dItem.estimatedFinancialImpact)));
      addIfMissing(
        'strat-cost-variance',
        {
          title: 'Mitigasi Pembengkakan Biaya Produksi & Varians Anggaran',
          category: 'Cost Efficiency',
          framework: 'VALUE_CHAIN',
          businessContext: 'Ditemukan anomali biaya/varians material di atas ambang batas pengendalian.',
          observedIssue: `${highDetections.length} temuan Cost Detective berstatus ${highDetections[0].severity}.`,
          supportingEvidence: highDetections[0].evidenceSummary,
          rootCause: highDetections[0].possibleRootCause,
          financialImpact: `${impact} ${params.catalog.functionalCurrency}`,
          strategicImplication: 'Menggerus Gross Margin dan meningkatkan titik impas (BEP) produksi.',
          recommendedStrategy: 'Kunci kontrak harga pemasok kuartalan dan aktifkan otorisasi purchase order di atas anggaran.',
          complexity: 'MEDIUM',
          expectedBenefit: `Potensi pemulihan efisiensi hingga ${impact} ${params.catalog.functionalCurrency}`,
          riskSummary: 'Risiko keterlambatan pasokan bila pergantian vendor terlalu mendadak.',
          kpiTarget: 'COGS Ratio <= 65% & Over-Budget Breach = 0',
          responsibleOwner: 'Finance Manager & Procurement Lead',
          reviewDate: '2026-12-01',
        },
        { financialImpact1to5: 5, urgency1to5: 4, strategicAlignment1to5: 5, feasibility1to5: 4 },
        'Audit kontrak pemasok utama dan tetapkan tolerance guard PO'
      );
    }

    // Signal 2: Economic Exposure
    const topEcon = econ.assessments[0];
    if (topEcon) {
      addIfMissing(
        'strat-econ-fx',
        {
          title: `Lindung Nilai Eksposur Makro: ${topEcon.exposure.businessExposure}`,
          category: 'Macro Risk Management',
          framework: 'PESTEL',
          businessContext: 'Ketergantungan input impor/energi membuat margin sensitif terhadap perubahan kurs & tarif.',
          observedIssue: `Indikator ${topEcon.indicator.indicatorName} berubah ${topEcon.indicator.changeRatePct}% (RPS ${topEcon.rpsNormalized100}/100).`,
          supportingEvidence: `Basis paparan ${topEcon.exposure.exposureAmount} ${topEcon.exposure.currencyCode}; Sumber: ${topEcon.indicator.sourceName}.`,
          rootCause: 'Eksposur mata uang asing / tarif utilitas belum memiliki buffer penetapan harga.',
          financialImpact: `${topEcon.netFinancialImpact} ${topEcon.exposure.currencyCode} (Estimasi Masa Depan)`,
          strategicImplication: 'Volatilitas biaya bahan baku dapat membalikkan proyeksi kas bersih.',
          recommendedStrategy: 'Terapkan klausul eskalasi harga selektif & alokasi sumber pasokan lokal alternatif.',
          complexity: 'HIGH',
          expectedBenefit: 'Menstabilkan kontribusi margin di bawah skenario stres FX +10%.',
          riskSummary: 'Resistensi pelanggan bila penyesuaian harga jual tidak bertahap.',
          kpiTarget: 'Margin Stability Index >= 95% terhadap kurs referensi',
          responsibleOwner: 'CFO / Finance Director',
          reviewDate: '2026-12-10',
        },
        { financialImpact1to5: 4, urgency1to5: 4, strategicAlignment1to5: 4, feasibility1to5: 3 },
        'Simulasikan skenario passthrough harga dan opsi vendor lokal'
      );
    }

    // Signal 3: Revenue Concentration or Draft Posting Compliance
    const complianceKpi = params.kpis.find((k) => k.definition.kpiCode === 'POSTED_LEDGER_COMPLIANCE_PCT');
    if (complianceKpi && complianceKpi.numericValue !== null && Number(complianceKpi.numericValue) < 100) {
      addIfMissing(
        'strat-governance-close',
        {
          title: 'Percepatan Close Period & Penyelesaian Draft/Pending Transaksi',
          category: 'Financial Governance',
          framework: 'SWOT',
          businessContext: 'Masih terdapat transaksi berstatus DRAFT/SUBMITTED di periode berjalan.',
          observedIssue: `Kepatuhan posting ledger saat ini ${complianceKpi.displayValue} (${complianceKpi.dataBasisNote}).`,
          supportingEvidence: complianceKpi.dataBasisNote,
          rootCause: 'Penundaan persetujuan berjenjang dan entri offline yang belum tersinkron.',
          financialImpact: 'Memastikan akurasi 100% Management P&L sebelum penutupan buku.',
          strategicImplication: 'Transaksi tertunda memperlambat pengambilan keputusan manajemen.',
          recommendedStrategy: 'Tetapkan batas SLA approval maksimal T+2 hari kerja sebelum soft close.',
          complexity: 'LOW',
          expectedBenefit: '100% ledger completeness & zero late accrual surprises.',
          riskSummary: 'Beban kerja pemeriksa meningkat di akhir bulan jika tidak diratakan.',
          kpiTarget: 'Posted Ledger Compliance = 100%',
          responsibleOwner: 'Finance Controller',
          reviewDate: '2026-11-28',
        },
        { financialImpact1to5: 3, urgency1to5: 5, strategicAlignment1to5: 4, feasibility1to5: 5 },
        'Review & selesaikan seluruh transaksi DRAFT/SUBMITTED sebelum closing'
      );
    }

    const next = { ...bundle, insights, actions };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async createCustomInsightAndAction(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    insight: Omit<StrategicInsightRecord, 'id' | 'priorityScore' | 'priorityNormalized100' | 'horizon' | 'createdAt'>;
    scores: { financialImpact1to5: number; urgency1to5: number; strategicAlignment1to5: number; feasibility1to5: number };
    initialActionTitle: string;
  }): Promise<BiIntelligenceBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const scored = calcStrategicPriorityScore(params.scores);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const record: StrategicInsightRecord = {
      ...params.insight,
      id,
      priorityScore: scored.priorityScore,
      priorityNormalized100: scored.normalized100,
      horizon: scored.horizon,
      createdAt: now,
    };
    const action: StrategicActionRecord = {
      id: crypto.randomUUID(),
      insightId: id,
      actionTitle: params.initialActionTitle.trim() || `Eksekusi ${params.insight.title}`,
      ownerName: params.insight.responsibleOwner,
      dueDate: params.insight.reviewDate,
      status: 'PROPOSED',
      progressPct: 0,
      approvedBy: null,
      updatedAt: now,
    };
    const next = {
      ...bundle,
      insights: [record, ...bundle.insights],
      actions: [action, ...bundle.actions],
    };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async updateStrategicAction(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    actionId: string;
    status: StrategicActionRecord['status'];
    progressPct: number;
  }): Promise<BiIntelligenceBundle> {
    if (params.status === 'APPROVED') {
      assertAuthorized(params.ctx, 'financial:approve');
    } else {
      assertAuthorized(params.ctx, 'planning:write');
    }
    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const next = {
      ...bundle,
      actions: bundle.actions.map((a) =>
        a.id === params.actionId
          ? {
              ...a,
              status: params.status,
              progressPct: Math.min(100, Math.max(0, Math.round(params.progressPct))),
              approvedBy: params.status === 'APPROVED' ? params.ctx.userId : a.approvedBy,
              updatedAt: new Date().toISOString(),
            }
          : a
      ),
    };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async requestAiAnalysis(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    module: AiAnalysisRunRecord['module'];
    question: string;
    dataPeriod: string;
    contextPayload: Record<string, unknown>;
  }): Promise<{ bundle: BiIntelligenceBundle; run: AiAnalysisRunRecord }> {
    assertAuthorized(params.ctx, 'ai:query');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (isSupabaseConfigured()) {
      const session = await getCurrentSession().catch(() => null);
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
    }
    const resp = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        module: params.module,
        question: params.question,
        roleCode: params.ctx.roleCode,
        organizationId: params.catalog.organizationId,
        dataPeriod: params.dataPeriod,
        contextPayload: params.contextPayload,
      }),
    });

    const json = (await resp.json().catch(() => null)) as
      | { ok?: boolean; result?: AiStructuredResponse; code?: string; message?: string }
      | null;

    if (!resp.ok || !json?.ok || !json.result) {
      throw new AppError({
        category: 'API',
        code: json?.code ?? `AI_HTTP_${resp.status}`,
        userMessage: json?.message ?? 'Permintaan ke Server-Side AI Analyst gagal diproses.',
        technicalDetail: `HTTP ${resp.status}`,
      });
    }

    const bundle = readBiBundle(params.ctx.userId, params.catalog, params.transactions);
    const run: AiAnalysisRunRecord = {
      id: crypto.randomUUID(),
      module: params.module,
      question: params.question,
      dataPeriod: params.dataPeriod,
      modelName: json.result.model_name ?? 'gemini-4-hydrogen',
      response: json.result,
      createdBy: params.ctx.userId,
      createdAt: new Date().toISOString(),
    };

    const next = { ...bundle, aiRuns: [run, ...bundle.aiRuns] };
    writeBiBundle(params.ctx.userId, params.catalog.organizationId, next);
    return { bundle: next, run };
  },

  exportDetectionsCsv(detections: CostDetectionRecord[]): string {
    return serializeToSafeCsv(
      ['Category', 'Type', 'Method', 'Account', 'Period', 'Actual', 'Reference', 'Variance', 'Est Impact', 'Severity', 'Status', 'Evidence'],
      detections.map((dItem) => [
        dItem.detectionCategory,
        dItem.detectionType,
        dItem.detectionMethod,
        dItem.affectedAccountCode,
        dItem.periodLabel,
        dItem.actualValue,
        dItem.referenceValue,
        dItem.varianceValue,
        dItem.estimatedFinancialImpact,
        dItem.severity,
        dItem.status,
        dItem.evidenceSummary,
      ])
    );
  },
};
