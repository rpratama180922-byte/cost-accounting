import Decimal from 'decimal.js';
import {
  assertNonNegative,
  d,
  roundAmount,
  roundPercentage,
  sumDecimals,
} from '../precision.ts';
import {
  calcBreakEvenAnalysis,
  calcGrossMarginPct,
  calcNetProfitMarginPct,
} from '../formulas/financialFormulas.ts';
import type { CurrencyCode } from '../../../types/domain.ts';

// =============================================================================
// Phase 3 Calculation Engine — Scenario & Monte Carlo, Central KPI Dictionary,
// Industry Benchmark Analyzer, Economic Exposure & RPS, Cost Detective,
// and Strategic Priority Scoring
// =============================================================================

export type ScenarioType =
  | 'BASE'
  | 'OPTIMISTIC'
  | 'PESSIMISTIC'
  | 'CUSTOM'
  | 'STRESS_TEST'
  | 'BREAK_EVEN'
  | 'MANAGEMENT_INTERVENTION';

export interface ScenarioDriverInputs {
  baselineVolume: Decimal.Value;
  baselinePrice: Decimal.Value;
  baselineVariableCostPerUnit: Decimal.Value;
  baselineFixedCost: Decimal.Value;
  baselineOpex: Decimal.Value;
  baselineDepreciationAmortization: Decimal.Value;
  baselineInterestExpense: Decimal.Value;
  taxRatePct: Decimal.Value;
  openingCash: Decimal.Value;
  capex: Decimal.Value;
  workingCapitalDelta: Decimal.Value;
  // Driver Shock Modifiers (% delta)
  volumeChangePct: Decimal.Value;
  priceChangePct: Decimal.Value;
  materialCostChangePct: Decimal.Value;
  opexChangePct: Decimal.Value;
  fxShockPct?: Decimal.Value;
  currency: CurrencyCode;
}

export interface ScenarioProjectionResult {
  revenue: string;
  cogs: string;
  grossProfit: string;
  grossMarginPct: string | null;
  contributionMargin: string;
  opex: string;
  ebitda: string;
  ebit: string;
  ebt: string;
  netProfit: string;
  netMarginPct: string | null;
  operatingCashFlow: string;
  closingCash: string;
  bepUnits: string | null;
  marginOfSafetyUnits: string | null;
  unitCost: string | null;
  currency: CurrencyCode;
}

export function runDeterministicScenario(
  input: ScenarioDriverInputs
): ScenarioProjectionResult {
  const vol = assertNonNegative(input.baselineVolume, 'Baseline Volume').times(
    d(1).plus(d(input.volumeChangePct).dividedBy(100))
  );
  const price = assertNonNegative(input.baselinePrice, 'Baseline Price').times(
    d(1).plus(d(input.priceChangePct).dividedBy(100))
  );
  const fxFactor = d(1).plus(d(input.fxShockPct ?? 0).dividedBy(100));
  const vcu = assertNonNegative(input.baselineVariableCostPerUnit, 'Variable Cost/Unit')
    .times(d(1).plus(d(input.materialCostChangePct).dividedBy(100)))
    .times(fxFactor);
  const fixedCogs = assertNonNegative(input.baselineFixedCost, 'Fixed Cost');
  const opex = assertNonNegative(input.baselineOpex, 'OPEX').times(
    d(1).plus(d(input.opexChangePct).dividedBy(100))
  );
  const da = assertNonNegative(input.baselineDepreciationAmortization, 'D&A');
  const interest = assertNonNegative(input.baselineInterestExpense, 'Interest Expense');
  const taxRate = assertNonNegative(input.taxRatePct, 'Tax Rate %').dividedBy(100);
  const openingCash = d(input.openingCash);
  const capex = assertNonNegative(input.capex, 'CAPEX');
  const wcDelta = d(input.workingCapitalDelta);

  const revenue = vol.times(price);
  const variableCostTotal = vol.times(vcu);
  const cogs = variableCostTotal.plus(fixedCogs);
  const grossProfit = revenue.minus(cogs);
  const contributionMargin = revenue.minus(variableCostTotal);
  const ebit = grossProfit.minus(opex);
  const ebitda = ebit.plus(da);
  const ebt = ebit.minus(interest);
  const tax = ebt.gt(0) ? ebt.times(taxRate) : d(0);
  const netProfit = ebt.minus(tax);

  const operatingCashFlow = netProfit.plus(da).minus(wcDelta);
  const closingCash = openingCash.plus(operatingCashFlow).minus(capex);

  const bep = calcBreakEvenAnalysis({
    fixedCost: fixedCogs.plus(opex),
    sellingPricePerUnit: price,
    variableCostPerUnit: vcu,
    actualUnits: vol,
  });

  const grossMarginPct = revenue.gt(0) ? calcGrossMarginPct(grossProfit, revenue) : null;
  const netMarginPct = revenue.gt(0) ? calcNetProfitMarginPct(netProfit, revenue) : null;
  const unitCost = vol.gt(0) ? roundAmount(cogs.plus(opex).dividedBy(vol)) : null;

  return {
    revenue: roundAmount(revenue),
    cogs: roundAmount(cogs),
    grossProfit: roundAmount(grossProfit),
    grossMarginPct,
    contributionMargin: roundAmount(contributionMargin),
    opex: roundAmount(opex),
    ebitda: roundAmount(ebitda),
    ebit: roundAmount(ebit),
    ebt: roundAmount(ebt),
    netProfit: roundAmount(netProfit),
    netMarginPct,
    operatingCashFlow: roundAmount(operatingCashFlow),
    closingCash: roundAmount(closingCash),
    bepUnits: bep.breakEvenUnits,
    marginOfSafetyUnits: bep.marginOfSafetyUnits,
    unitCost,
    currency: input.currency,
  };
}

/**
 * Mulberry32 deterministic PRNG so Monte Carlo simulation runs are 100%
 * reproducible from explicit seed + parameter bounds.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rng: () => number, mean: number, stdDev: number): number {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z * stdDev;
}

function sampleTriangular(rng: () => number, min: number, mode: number, max: number): number {
  if (max <= min) return mode;
  const u = rng();
  const fc = (mode - min) / (max - min);
  if (u < fc) {
    return min + Math.sqrt(u * (max - min) * (mode - min));
  }
  return max - Math.sqrt((1 - u) * (max - min) * (max - mode));
}

function percentileSorted(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export interface MonteCarloResult {
  seed: number;
  iterations: number;
  modelVersion: string;
  ebitdaP10: string;
  ebitdaP50: string;
  ebitdaP90: string;
  ebitdaExpected: string;
  cashP10: string;
  cashP50: string;
  cashP90: string;
  probabilityNegativeProfitPct: string;
  probabilityCashShortfallPct: string;
  disclaimer: string;
}

export function runMonteCarloSimulation(params: {
  baseInput: ScenarioDriverInputs;
  seed: number;
  iterations: number;
  demandGrowthTriangular: { minPct: number; modePct: number; maxPct: number };
  materialCostNormal: { meanPct: number; stdDevPct: number };
  fxShockNormal: { meanPct: number; stdDevPct: number };
}): MonteCarloResult {
  if (params.iterations < 100 || params.iterations > 10000) {
    throw new Error('Monte Carlo iterations must be between 100 and 10,000.');
  }

  const rng = createSeededRng(params.seed);
  const ebitdaSamples: number[] = [];
  const cashSamples: number[] = [];
  let negativeProfitCount = 0;
  let cashShortfallCount = 0;

  const baseVol = Number(params.baseInput.baselineVolume);
  const basePrice = Number(params.baseInput.baselinePrice) * (1 + Number(params.baseInput.priceChangePct) / 100);
  const baseVcu = Number(params.baseInput.baselineVariableCostPerUnit);
  const fixedCost = Number(params.baseInput.baselineFixedCost);
  const opex = Number(params.baseInput.baselineOpex) * (1 + Number(params.baseInput.opexChangePct) / 100);
  const da = Number(params.baseInput.baselineDepreciationAmortization);
  const interest = Number(params.baseInput.baselineInterestExpense);
  const taxRate = Number(params.baseInput.taxRatePct) / 100;
  const openingCash = Number(params.baseInput.openingCash);
  const capex = Number(params.baseInput.capex);
  const wcDelta = Number(params.baseInput.workingCapitalDelta);

  for (let i = 0; i < params.iterations; i++) {
    const volShock = sampleTriangular(
      rng,
      params.demandGrowthTriangular.minPct,
      params.demandGrowthTriangular.modePct,
      params.demandGrowthTriangular.maxPct
    );
    const matShock = sampleNormal(rng, params.materialCostNormal.meanPct, params.materialCostNormal.stdDevPct);
    const fxShock = sampleNormal(rng, params.fxShockNormal.meanPct, params.fxShockNormal.stdDevPct);

    const vol = Math.max(0, baseVol * (1 + volShock / 100));
    const vcu = Math.max(0, baseVcu * (1 + matShock / 100) * (1 + fxShock / 100));

    const revenue = vol * basePrice;
    const cogs = vol * vcu + fixedCost;
    const ebit = revenue - cogs - opex;
    const ebitda = ebit + da;
    const ebt = ebit - interest;
    const tax = ebt > 0 ? ebt * taxRate : 0;
    const netProfit = ebt - tax;
    const closingCash = openingCash + (netProfit + da - wcDelta) - capex;

    ebitdaSamples.push(ebitda);
    cashSamples.push(closingCash);
    if (netProfit < 0) negativeProfitCount++;
    if (closingCash < 0) cashShortfallCount++;
  }

  ebitdaSamples.sort((a, b) => a - b);
  cashSamples.sort((a, b) => a - b);
  const ebitdaMean = ebitdaSamples.reduce((acc, v) => acc + v, 0) / params.iterations;

  return {
    seed: params.seed,
    iterations: params.iterations,
    modelVersion: 'MC-1.0.0',
    ebitdaP10: roundAmount(percentileSorted(ebitdaSamples, 0.1)),
    ebitdaP50: roundAmount(percentileSorted(ebitdaSamples, 0.5)),
    ebitdaP90: roundAmount(percentileSorted(ebitdaSamples, 0.9)),
    ebitdaExpected: roundAmount(ebitdaMean),
    cashP10: roundAmount(percentileSorted(cashSamples, 0.1)),
    cashP50: roundAmount(percentileSorted(cashSamples, 0.5)),
    cashP90: roundAmount(percentileSorted(cashSamples, 0.9)),
    probabilityNegativeProfitPct: roundPercentage((negativeProfitCount / params.iterations) * 100),
    probabilityCashShortfallPct: roundPercentage((cashShortfallCount / params.iterations) * 100),
    disclaimer:
      'Hasil Monte Carlo bersifat probabilistik berdasarkan asumsi distribusi yang dinyatakan, bukan kepastian masa depan.',
  };
}

// =============================================================================
// Central KPI Dictionary (Prevents formula drift across dashboards)
// =============================================================================
export interface CentralKpiDefinition {
  kpiCode: string;
  kpiName: string;
  domainGroup: 'REVENUE' | 'COST' | 'PROFITABILITY' | 'OPERATIONAL' | 'WORKING_CAPITAL' | 'FINANCIAL_PERFORMANCE';
  businessDefinition: string;
  formulaExpression: string;
  dataSource: string;
  calculationFrequency: 'REALTIME' | 'DAILY' | 'MONTHLY' | 'QUARTERLY';
  unit: 'PERCENT' | 'CURRENCY' | 'RATIO' | 'DAYS' | 'UNITS';
  directionality: 'HIGHER_IS_BETTER' | 'LOWER_IS_BETTER' | 'TARGET_BAND';
  warningThreshold: string;
  criticalThreshold: string;
  ownerRole: string;
  drilldownRoute: string;
}

export const CENTRAL_KPI_DICTIONARY: readonly CentralKpiDefinition[] = [
  {
    kpiCode: 'GROSS_MARGIN_PCT',
    kpiName: 'Gross Margin %',
    domainGroup: 'PROFITABILITY',
    businessDefinition: 'Share of net revenue retained after direct production / COGS.',
    formulaExpression: '(Net Revenue - COGS) / Net Revenue × 100',
    dataSource: 'transactions + chart_of_accounts',
    calculationFrequency: 'MONTHLY',
    unit: 'PERCENT',
    directionality: 'HIGHER_IS_BETTER',
    warningThreshold: '30.00',
    criticalThreshold: '20.00',
    ownerRole: 'FINANCE_MANAGER',
    drilldownRoute: 'financial-reports',
  },
  {
    kpiCode: 'CONTRIBUTION_MARGIN_PCT',
    kpiName: 'Contribution Margin %',
    domainGroup: 'PROFITABILITY',
    businessDefinition: 'Margin available to cover fixed costs and generate operating profit.',
    formulaExpression: '(Net Revenue - Variable Costs) / Net Revenue × 100',
    dataSource: 'transactions + cost_classifications',
    calculationFrequency: 'MONTHLY',
    unit: 'PERCENT',
    directionality: 'HIGHER_IS_BETTER',
    warningThreshold: '35.00',
    criticalThreshold: '22.00',
    ownerRole: 'COST_ACCOUNTANT',
    drilldownRoute: 'cost-structure',
  },
  {
    kpiCode: 'OPERATING_MARGIN_PCT',
    kpiName: 'Operating Margin (EBIT %)',
    domainGroup: 'FINANCIAL_PERFORMANCE',
    businessDefinition: 'Core operating profitability before financing and taxes.',
    formulaExpression: 'EBIT / Net Revenue × 100',
    dataSource: 'transactions + cost_allocations',
    calculationFrequency: 'MONTHLY',
    unit: 'PERCENT',
    directionality: 'HIGHER_IS_BETTER',
    warningThreshold: '12.00',
    criticalThreshold: '5.00',
    ownerRole: 'CFO_FINANCE_DIRECTOR',
    drilldownRoute: 'financial-reports',
  },
  {
    kpiCode: 'COGS_RATIO_PCT',
    kpiName: 'COGS Ratio %',
    domainGroup: 'COST',
    businessDefinition: 'Proportion of net revenue consumed by direct materials, labor, and overhead.',
    formulaExpression: 'COGS / Net Revenue × 100',
    dataSource: 'transactions + production_orders',
    calculationFrequency: 'MONTHLY',
    unit: 'PERCENT',
    directionality: 'LOWER_IS_BETTER',
    warningThreshold: '68.00',
    criticalThreshold: '78.00',
    ownerRole: 'COST_ACCOUNTANT',
    drilldownRoute: 'cost-allocation',
  },
  {
    kpiCode: 'OPEX_RATIO_PCT',
    kpiName: 'OPEX Ratio %',
    domainGroup: 'COST',
    businessDefinition: 'Operating expense burden relative to net revenue.',
    formulaExpression: 'Operating Expenses / Net Revenue × 100',
    dataSource: 'transactions',
    calculationFrequency: 'MONTHLY',
    unit: 'PERCENT',
    directionality: 'LOWER_IS_BETTER',
    warningThreshold: '25.00',
    criticalThreshold: '35.00',
    ownerRole: 'FINANCE_MANAGER',
    drilldownRoute: 'expenses',
  },
  {
    kpiCode: 'NET_PROFIT_MARGIN_PCT',
    kpiName: 'Net Profit Margin %',
    domainGroup: 'FINANCIAL_PERFORMANCE',
    businessDefinition: 'Bottom-line net earnings percentage of net revenue.',
    formulaExpression: 'Net Profit / Net Revenue × 100',
    dataSource: 'transactions',
    calculationFrequency: 'MONTHLY',
    unit: 'PERCENT',
    directionality: 'HIGHER_IS_BETTER',
    warningThreshold: '8.00',
    criticalThreshold: '2.00',
    ownerRole: 'CFO_FINANCE_DIRECTOR',
    drilldownRoute: 'financial-reports',
  },
  {
    kpiCode: 'VARIABLE_COST_SHARE_PCT',
    kpiName: 'Variable Cost Share %',
    domainGroup: 'COST',
    businessDefinition: 'Share of total cost exhibiting variable behavior with output volume.',
    formulaExpression: 'Variable Cost / Total Cost × 100',
    dataSource: 'cost_classifications + transaction_lines',
    calculationFrequency: 'MONTHLY',
    unit: 'PERCENT',
    directionality: 'TARGET_BAND',
    warningThreshold: '70.00',
    criticalThreshold: '85.00',
    ownerRole: 'COST_ACCOUNTANT',
    drilldownRoute: 'cost-structure',
  },
  {
    kpiCode: 'CASH_CONVERSION_CYCLE_DAYS',
    kpiName: 'Cash Conversion Cycle (Days)',
    domainGroup: 'WORKING_CAPITAL',
    businessDefinition: 'Net days cash is tied up in inventory and receivables net of payables.',
    formulaExpression: 'DSO + DIO - DPO',
    dataSource: 'working_capital_inputs',
    calculationFrequency: 'MONTHLY',
    unit: 'DAYS',
    directionality: 'LOWER_IS_BETTER',
    warningThreshold: '60.00',
    criticalThreshold: '90.00',
    ownerRole: 'FINANCE_MANAGER',
    drilldownRoute: 'analytics',
  },
  {
    kpiCode: 'REVENUE_CONCENTRATION_TOP_PCT',
    kpiName: 'Top Transaction / Customer Concentration %',
    domainGroup: 'REVENUE',
    businessDefinition: 'Share of gross revenue driven by the largest single inflow/customer.',
    formulaExpression: 'Max Segment Revenue / Total Gross Revenue × 100',
    dataSource: 'transactions',
    calculationFrequency: 'MONTHLY',
    unit: 'PERCENT',
    directionality: 'LOWER_IS_BETTER',
    warningThreshold: '40.00',
    criticalThreshold: '60.00',
    ownerRole: 'FINANCIAL_ANALYST',
    drilldownRoute: 'revenue',
  },
  {
    kpiCode: 'POSTED_LEDGER_COMPLIANCE_PCT',
    kpiName: 'Ledger Posting Completeness %',
    domainGroup: 'OPERATIONAL',
    businessDefinition: 'Percentage of active transactions verified and immutably posted.',
    formulaExpression: 'Posted Count / Active Transaction Count × 100',
    dataSource: 'transactions',
    calculationFrequency: 'DAILY',
    unit: 'PERCENT',
    directionality: 'HIGHER_IS_BETTER',
    warningThreshold: '75.00',
    criticalThreshold: '50.00',
    ownerRole: 'FINANCE_MANAGER',
    drilldownRoute: 'transactions',
  },
];

// =============================================================================
// Industry Benchmark Analyzer (Strict source metadata, never fabricates data)
// =============================================================================
export const SUPPORTED_INDUSTRIES = [
  'Manufacturing',
  'Food & Beverage',
  'Retail',
  'Wholesale & Distribution',
  'Construction',
  'Property',
  'Logistics',
  'Freight Forwarding',
  'Automotive',
  'Healthcare',
  'Hospitality',
  'Agriculture',
  'Mining',
  'Energy',
  'Telecommunications',
  'Software & SaaS',
  'Education',
  'Professional Services',
  'Financial Services',
  'Other Industries',
] as const;

export interface IndustryBenchmarkEntry {
  id: string;
  industry: string;
  subIndustry?: string;
  geography: string;
  companySize: string;
  reportingPeriod: string;
  currency: string;
  metricCode: string;
  metricName: string;
  benchmarkValue: string;
  unit: 'PERCENT' | 'DAYS' | 'RATIO' | 'CURRENCY';
  directionality: 'HIGHER_IS_BETTER' | 'LOWER_IS_BETTER';
  sourceName: string;
  sourceUrl?: string;
  publicationDate: string;
  dataQuality: 'OFFICIAL' | 'AUDITED_FILING' | 'ASSOCIATION' | 'RESEARCH' | 'INTERNAL_ANONYMIZED';
  methodology: string;
  sampleSize?: number;
  limitations: string;
  isInternal: boolean;
}

export interface BenchmarkComparisonResult {
  metricCode: string;
  metricName: string;
  companyValue: string | null;
  benchmarkValue: string | null;
  gap: string | null;
  relativePerformancePct: string | null;
  standing: 'ABOVE_INDUSTRY' | 'AT_INDUSTRY' | 'BELOW_INDUSTRY' | 'DATA_INSUFFICIENT';
  sourceAttribution: string;
}

export function compareCompanyVsBenchmark(params: {
  companyKpiValue: Decimal.Value | null | undefined;
  benchmark: IndustryBenchmarkEntry | null;
}): BenchmarkComparisonResult {
  if (!params.benchmark) {
    return {
      metricCode: 'UNKNOWN',
      metricName: 'Unmapped Metric',
      companyValue: params.companyKpiValue !== null && params.companyKpiValue !== undefined
        ? roundAmount(params.companyKpiValue)
        : null,
      benchmarkValue: null,
      gap: null,
      relativePerformancePct: null,
      standing: 'DATA_INSUFFICIENT',
      sourceAttribution: 'Benchmark Data Unavailable',
    };
  }

  const b = params.benchmark;
  if (params.companyKpiValue === null || params.companyKpiValue === undefined) {
    return {
      metricCode: b.metricCode,
      metricName: b.metricName,
      companyValue: null,
      benchmarkValue: roundAmount(b.benchmarkValue),
      gap: null,
      relativePerformancePct: null,
      standing: 'DATA_INSUFFICIENT',
      sourceAttribution: `${b.sourceName} (${b.reportingPeriod}, ${b.publicationDate})`,
    };
  }

  const comp = d(params.companyKpiValue);
  const bench = d(b.benchmarkValue);
  const gap = comp.minus(bench);
  const rel = bench.abs().gt(0) ? comp.dividedBy(bench).times(100) : null;

  const tolerance = d('0.5');
  let standing: BenchmarkComparisonResult['standing'] = 'AT_INDUSTRY';
  if (gap.abs().gt(tolerance)) {
    if (b.directionality === 'HIGHER_IS_BETTER') {
      standing = gap.gt(0) ? 'ABOVE_INDUSTRY' : 'BELOW_INDUSTRY';
    } else {
      standing = gap.lt(0) ? 'ABOVE_INDUSTRY' : 'BELOW_INDUSTRY';
    }
  }

  return {
    metricCode: b.metricCode,
    metricName: b.metricName,
    companyValue: roundAmount(comp),
    benchmarkValue: roundAmount(bench),
    gap: roundAmount(gap),
    relativePerformancePct: rel ? roundPercentage(rel) : null,
    standing,
    sourceAttribution: `${b.isInternal ? '[Internal] ' : ''}${b.sourceName} (${b.reportingPeriod} · Dipublikasikan ${b.publicationDate})`,
  };
}

// =============================================================================
// Economic Intelligence Impact & Configurable 6-Factor RPS
// =============================================================================
export interface RpsWeights {
  financialExposure: number; // default 30
  operationalDependency: number; // default 20
  businessSensitivity: number; // default 20
  probability: number; // default 15
  duration: number; // default 10
  lackOfControllability: number; // default 5
}

export const DEFAULT_ECONOMIC_RPS_WEIGHTS: RpsWeights = {
  financialExposure: 30,
  operationalDependency: 20,
  businessSensitivity: 20,
  probability: 15,
  duration: 10,
  lackOfControllability: 5,
};

export function calcEconomicImpactAndRps(params: {
  costExposureAmount: Decimal.Value;
  revenueExposureAmount: Decimal.Value;
  indicatorChangeRatePct: Decimal.Value;
  costSensitivityFactor: Decimal.Value;
  revenueSensitivityFactor: Decimal.Value;
  scores1to5: {
    financialExposure: number;
    operationalDependency: number;
    businessSensitivity: number;
    probability: number;
    duration: number;
    lackOfControllability: number;
  };
  weights?: RpsWeights;
}): {
  estimatedCostImpact: string;
  estimatedRevenueImpact: string;
  netFinancialImpact: string;
  rpsNormalized100: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
} {
  const w = params.weights ?? DEFAULT_ECONOMIC_RPS_WEIGHTS;
  const weightSum =
    w.financialExposure +
    w.operationalDependency +
    w.businessSensitivity +
    w.probability +
    w.duration +
    w.lackOfControllability;
  if (Math.abs(weightSum - 100) > 0.001) {
    throw new Error(`Total bobot Economic Risk Priority Score wajib tepat 100% (saat ini ${weightSum}%).`);
  }

  const changeDec = d(params.indicatorChangeRatePct).dividedBy(100);
  const costImpact = assertNonNegative(params.costExposureAmount, 'Cost Exposure')
    .times(changeDec)
    .times(d(params.costSensitivityFactor));
  const revImpact = assertNonNegative(params.revenueExposureAmount, 'Revenue Exposure')
    .times(changeDec)
    .times(d(params.revenueSensitivityFactor));
  const netImpact = revImpact.minus(costImpact);

  const clamp1to5 = (v: number, label: string) => {
    if (v < 1 || v > 5) throw new Error(`${label} score must be between 1 and 5.`);
    return d(v);
  };

  // Weighted average on 1..5 scale, normalized to 0..100
  const weighted1to5 = clamp1to5(params.scores1to5.financialExposure, 'Financial Exposure')
    .times(w.financialExposure / 100)
    .plus(clamp1to5(params.scores1to5.operationalDependency, 'Operational Dependency').times(w.operationalDependency / 100))
    .plus(clamp1to5(params.scores1to5.businessSensitivity, 'Business Sensitivity').times(w.businessSensitivity / 100))
    .plus(clamp1to5(params.scores1to5.probability, 'Probability').times(w.probability / 100))
    .plus(clamp1to5(params.scores1to5.duration, 'Duration').times(w.duration / 100))
    .plus(clamp1to5(params.scores1to5.lackOfControllability, 'Lack of Controllability').times(w.lackOfControllability / 100));

  const rps100 = weighted1to5.dividedBy(5).times(100);
  const severity = rps100.gte(80)
    ? 'CRITICAL'
    : rps100.gte(60)
      ? 'HIGH'
      : rps100.gte(40)
        ? 'MEDIUM'
        : 'LOW';

  return {
    estimatedCostImpact: roundAmount(costImpact),
    estimatedRevenueImpact: roundAmount(revImpact),
    netFinancialImpact: roundAmount(netImpact),
    rpsNormalized100: roundPercentage(rps100),
    severity,
  };
}

// =============================================================================
// Cost Detective — Statistical Outlier (Z-Score, IQR), Duplicate & Leakage
// =============================================================================
export interface OutlierDetectionItem {
  id: string;
  label: string;
  value: string;
  zScore: string | null;
  isZScoreOutlier: boolean;
  isIqrOutlier: boolean;
  iqrBounds: { lower: string; upper: string } | null;
}

/**
 * Evaluates Z-Score and IQR outliers safely. Requires minimum sample size >= 4
 * and protects against zero standard deviation so small datasets never produce false alerts.
 */
export function detectStatisticalCostOutliers(
  samples: readonly { id: string; label: string; value: Decimal.Value }[],
  zThreshold = 2.0
): {
  sufficientSample: boolean;
  mean: string;
  stdDev: string;
  q1: string | null;
  q3: string | null;
  iqr: string | null;
  outliers: OutlierDetectionItem[];
} {
  if (samples.length < 4) {
    const mean = samples.length > 0 ? sumDecimals(samples.map((s) => s.value)).dividedBy(samples.length) : d(0);
    return {
      sufficientSample: false,
      mean: roundAmount(mean),
      stdDev: '0',
      q1: null,
      q3: null,
      iqr: null,
      outliers: [],
    };
  }

  const values = samples.map((s) => d(s.value));
  const mean = sumDecimals(values).dividedBy(values.length);
  const variance = sumDecimals(values.map((v) => v.minus(mean).pow(2))).dividedBy(values.length);
  const stdDev = variance.sqrt();

  const sortedNums = values.map((v) => v.toNumber()).sort((a, b) => a - b);
  const q1Num = percentileSorted(sortedNums, 0.25);
  const q3Num = percentileSorted(sortedNums, 0.75);
  const iqrNum = q3Num - q1Num;
  const lowerBound = q1Num - 1.5 * iqrNum;
  const upperBound = q3Num + 1.5 * iqrNum;

  const outliers: OutlierDetectionItem[] = [];
  for (const s of samples) {
    const val = d(s.value);
    const z = stdDev.gt(d('0.0001')) ? val.minus(mean).dividedBy(stdDev) : null;
    const isZ = z !== null && z.abs().gte(zThreshold);
    const isIqr = iqrNum > 0 && (val.toNumber() < lowerBound || val.toNumber() > upperBound);

    if (isZ || isIqr) {
      outliers.push({
        id: s.id,
        label: s.label,
        value: roundAmount(val),
        zScore: z ? roundPercentage(z) : null,
        isZScoreOutlier: isZ,
        isIqrOutlier: isIqr,
        iqrBounds: {
          lower: roundAmount(lowerBound),
          upper: roundAmount(upperBound),
        },
      });
    }
  }

  return {
    sufficientSample: true,
    mean: roundAmount(mean),
    stdDev: roundAmount(stdDev),
    q1: roundAmount(q1Num),
    q3: roundAmount(q3Num),
    iqr: roundAmount(iqrNum),
    outliers,
  };
}

// =============================================================================
// Strategic Insight Priority Scoring (35% Impact + 25% Urgency + 20% Align + 20% Feasibility)
// =============================================================================
export function calcStrategicPriorityScore(params: {
  financialImpact1to5: number;
  urgency1to5: number;
  strategicAlignment1to5: number;
  feasibility1to5: number;
}): {
  priorityScore: string;
  normalized100: string;
  horizon: 'IMMEDIATE' | 'SHORT_TERM' | 'MEDIUM_TERM' | 'LONG_TERM';
} {
  const check = (v: number, name: string) => {
    if (v < 1 || v > 5) throw new Error(`${name} must be on a 1–5 scale.`);
    return d(v);
  };

  const score = check(params.financialImpact1to5, 'Financial Impact')
    .times('0.35')
    .plus(check(params.urgency1to5, 'Urgency').times('0.25'))
    .plus(check(params.strategicAlignment1to5, 'Strategic Alignment').times('0.20'))
    .plus(check(params.feasibility1to5, 'Feasibility').times('0.20'));

  const norm100 = score.dividedBy(5).times(100);
  const horizon: 'IMMEDIATE' | 'SHORT_TERM' | 'MEDIUM_TERM' | 'LONG_TERM' = score.gte('4.2')
    ? 'IMMEDIATE'
    : score.gte('3.3')
      ? 'SHORT_TERM'
      : score.gte('2.4')
        ? 'MEDIUM_TERM'
        : 'LONG_TERM';

  return {
    priorityScore: roundPercentage(score),
    normalized100: roundPercentage(norm100),
    horizon,
  };
}
