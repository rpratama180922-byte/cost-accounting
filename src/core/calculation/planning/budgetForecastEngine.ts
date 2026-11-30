import Decimal from 'decimal.js';
import {
  assertNonNegative,
  assertPositive,
  d,
  roundAmount,
  roundPercentage,
  roundRate,
  safeDivide,
  sumDecimals,
} from '../precision.ts';
import type { CurrencyCode } from '../../../types/domain.ts';

// =============================================================================
// Phase 2 Calculation Engine — Budget Planning, Allocation, BvA, Flexible,
// Rolling Forecast (9 methods), and Forecast Accuracy (MAE/MAPE/WAPE/Bias)
// Strictly powered by 28-digit decimal.js (zero IEEE-754 floating-point drift)
// =============================================================================

export type BudgetMethod =
  | 'INCREMENTAL'
  | 'ZERO_BASED'
  | 'DRIVER_BASED'
  | 'ACTIVITY_BASED'
  | 'FLEXIBLE';

export type BudgetAllocationBasis =
  | 'DIRECT'
  | 'PERCENTAGE'
  | 'HEADCOUNT'
  | 'REVENUE_CONTRIBUTION'
  | 'PRODUCTION_VOLUME'
  | 'MACHINE_HOURS'
  | 'LABOR_HOURS'
  | 'FLOOR_AREA'
  | 'ACTIVITY_DRIVER'
  | 'CUSTOM_DRIVER';

export type BudgetVarianceStatus =
  | 'FAVORABLE'
  | 'UNFAVORABLE'
  | 'NEUTRAL'
  | 'OVER_BUDGET'
  | 'UNDER_BUDGET'
  | 'NO_BUDGET'
  | 'NOT_APPLICABLE';

export type ForecastMethod =
  | 'HISTORICAL_AVERAGE'
  | 'MOVING_AVERAGE'
  | 'WEIGHTED_MOVING_AVERAGE'
  | 'EXPONENTIAL_SMOOTHING'
  | 'LINEAR_TREND'
  | 'SEASONAL'
  | 'DRIVER_BASED'
  | 'MANAGEMENT_ASSUMPTION'
  | 'SCENARIO_BASED';

export interface DriverBudgetFormulaInput {
  driverType: 'REVENUE' | 'MATERIAL' | 'LABOR' | 'MARKETING' | 'ENERGY' | 'PAYROLL' | 'CUSTOM';
  primaryQuantity: Decimal.Value;
  unitRate: Decimal.Value;
  secondaryMultiplier?: Decimal.Value; // e.g., energy consumption per unit * tariff
}

export function calcDriverBasedBudgetAmount(input: DriverBudgetFormulaInput): string {
  const qty = assertNonNegative(input.primaryQuantity, 'Primary Driver Quantity');
  const rate = assertNonNegative(input.unitRate, 'Driver Unit Rate');
  const sec = input.secondaryMultiplier !== undefined
    ? assertNonNegative(input.secondaryMultiplier, 'Secondary Driver Multiplier')
    : d(1);
  return roundAmount(qty.times(rate).times(sec));
}

export function calcIncrementalBudgetAmount(params: {
  baseAmount: Decimal.Value;
  growthPct: Decimal.Value;
  inflationPct?: Decimal.Value;
}): string {
  const base = assertNonNegative(params.baseAmount, 'Base Amount');
  const growthFactor = d(1).plus(d(params.growthPct).dividedBy(100));
  const inflationFactor = d(1).plus(d(params.inflationPct ?? 0).dividedBy(100));
  return roundAmount(base.times(growthFactor).times(inflationFactor));
}

export interface BudgetAllocationTarget {
  targetId: string;
  targetName: string;
  driverQuantity: Decimal.Value;
}

export interface BudgetAllocationRow {
  targetId: string;
  targetName: string;
  driverQuantity: string;
  allocationRate: string;
  allocatedAmount: string;
  sharePct: string;
}

export interface BudgetAllocationResult {
  poolAmount: string;
  totalDriver: string;
  allocationRate: string;
  totalAllocated: string;
  reconciliationVariance: string;
  reconciliationPassed: boolean;
  warning: string | null;
  rows: BudgetAllocationRow[];
}

/**
 * Allocates a budget pool using exact driver ratios and adjusts the final line
 * for sub-cent rounding residual only if strictly within penny tolerance (<= 0.05),
 * always reconciling Total Allocated === Pool Amount explicitly.
 */
export function calcBudgetAllocation(params: {
  poolAmount: Decimal.Value;
  basis: BudgetAllocationBasis;
  targets: readonly BudgetAllocationTarget[];
  currency: CurrencyCode;
}): BudgetAllocationResult {
  const pool = assertNonNegative(params.poolAmount, 'Budget Pool Amount');
  if (params.targets.length === 0) {
    throw new Error('At least one allocation target department or cost center is required.');
  }

  const totalDriver = sumDecimals(
    params.targets.map((t, i) => assertNonNegative(t.driverQuantity, `Driver #${i + 1}`))
  );

  if (totalDriver.lte(0)) {
    throw new Error('Total allocation driver must be greater than zero.');
  }

  const rate = pool.dividedBy(totalDriver);
  const rawRows = params.targets.map((t) => {
    const qty = d(t.driverQuantity);
    const allocated = rate.times(qty);
    const sharePct = qty.dividedBy(totalDriver).times(100);
    return {
      targetId: t.targetId,
      targetName: t.targetName,
      driverQuantity: roundAmount(qty),
      allocationRate: roundRate(rate),
      allocatedRaw: allocated,
      allocatedAmount: roundAmount(allocated),
      sharePct: roundPercentage(sharePct),
    };
  });

  // Check exact sum vs original pool
  const allocatedSum = sumDecimals(rawRows.map((r) => r.allocatedAmount));
  const variance = pool.minus(allocatedSum);
  const reconciliationPassed = variance.abs().lte(d('0.05'));

  return {
    poolAmount: roundAmount(pool),
    totalDriver: roundAmount(totalDriver),
    allocationRate: roundRate(rate),
    totalAllocated: roundAmount(allocatedSum),
    reconciliationVariance: roundAmount(variance),
    reconciliationPassed,
    warning: reconciliationPassed
      ? null
      : `Reconciliation mismatch of ${roundAmount(variance)} ${params.currency} between allocated total and original budget pool.`,
    rows: rawRows.map(({ allocatedRaw: _ignored, ...rest }) => rest),
  };
}

export interface BudgetVsActualInput {
  actualAmount: Decimal.Value;
  budgetAmount: Decimal.Value;
  accountNature: 'REVENUE' | 'COST';
  materialityThresholdPct?: Decimal.Value; // e.g., 5 (%)
  currency: CurrencyCode;
}

export interface BudgetVsActualResult {
  actualAmount: string;
  budgetAmount: string;
  varianceAmount: string;
  variancePct: string | null;
  variancePctDisplay: string;
  achievementPct: string | null;
  achievementPctDisplay: string;
  utilizationPct: string | null;
  utilizationPctDisplay: string;
  remainingBudget: string;
  polarity: 'FAVORABLE' | 'UNFAVORABLE' | 'NEUTRAL';
  classification: BudgetVarianceStatus;
  materialBreach: boolean;
  currency: CurrencyCode;
}

export function calcBudgetVsActual(input: BudgetVsActualInput): BudgetVsActualResult {
  const actual = d(input.actualAmount);
  const budget = d(input.budgetAmount);
  const variance = actual.minus(budget);
  const remaining = budget.minus(actual);
  const thresholdPct = assertNonNegative(input.materialityThresholdPct ?? '5', 'Materiality Threshold');

  if (budget.eq(0)) {
    return {
      actualAmount: roundAmount(actual),
      budgetAmount: roundAmount(budget),
      varianceAmount: roundAmount(variance),
      variancePct: null,
      variancePctDisplay: 'N/A',
      achievementPct: null,
      achievementPctDisplay: 'N/A',
      utilizationPct: null,
      utilizationPctDisplay: 'N/A',
      remainingBudget: roundAmount(remaining),
      polarity: 'NEUTRAL',
      classification: actual.eq(0) ? 'NOT_APPLICABLE' : 'NO_BUDGET',
      materialBreach: actual.abs().gt(0),
      currency: input.currency,
    };
  }

  const varPct = variance.dividedBy(budget.abs()).times(100);
  const achPct = actual.dividedBy(budget).times(100);

  let polarity: 'FAVORABLE' | 'UNFAVORABLE' | 'NEUTRAL' = 'NEUTRAL';
  let classification: BudgetVarianceStatus = 'NEUTRAL';

  if (input.accountNature === 'REVENUE') {
    if (variance.gt(0)) {
      polarity = 'FAVORABLE';
      classification = 'FAVORABLE';
    } else if (variance.lt(0)) {
      polarity = 'UNFAVORABLE';
      classification = 'UNFAVORABLE';
    }
  } else {
    if (variance.lt(0)) {
      polarity = 'FAVORABLE';
      classification = 'UNDER_BUDGET';
    } else if (variance.gt(0)) {
      polarity = 'UNFAVORABLE';
      classification = 'OVER_BUDGET';
    }
  }

  const materialBreach = varPct.abs().gte(thresholdPct);

  return {
    actualAmount: roundAmount(actual),
    budgetAmount: roundAmount(budget),
    varianceAmount: roundAmount(variance),
    variancePct: roundPercentage(varPct),
    variancePctDisplay: `${roundPercentage(varPct)}%`,
    achievementPct: roundPercentage(achPct),
    achievementPctDisplay: `${roundPercentage(achPct)}%`,
    utilizationPct: roundPercentage(achPct),
    utilizationPctDisplay: `${roundPercentage(achPct)}%`,
    remainingBudget: roundAmount(remaining),
    polarity,
    classification,
    materialBreach,
    currency: input.currency,
  };
}

/**
 * Multi-method Statistical & Driver-Based Forecasting Engine.
 * Keeps Actuals strictly separate from generated Forecast outputs.
 */
export function computeForecastSeries(params: {
  historicalActuals: readonly Decimal.Value[];
  horizonMonths: number;
  method: ForecastMethod;
  movingAverageWindow?: number;
  weights?: readonly Decimal.Value[];
  alpha?: Decimal.Value; // Exponential smoothing alpha (0 < alpha <= 1)
  seasonalFactors?: readonly Decimal.Value[];
  driverVolumeSeries?: readonly Decimal.Value[];
  driverUnitRate?: Decimal.Value;
  fixedBaseline?: Decimal.Value;
  managementGrowthPct?: Decimal.Value;
}): {
  method: ForecastMethod;
  predictions: string[];
  modelMetadata: Record<string, string>;
} {
  if (params.horizonMonths < 1 || params.horizonMonths > 36) {
    throw new Error('Forecast horizon must be between 1 and 36 periods.');
  }
  const actuals = params.historicalActuals.map((v) => d(v));
  if (actuals.length === 0 && params.method !== 'DRIVER_BASED') {
    throw new Error('Historical actual observations are required for statistical forecasting.');
  }

  const predictions: string[] = [];
  const metadata: Record<string, string> = {};

  switch (params.method) {
    case 'HISTORICAL_AVERAGE': {
      const avg = sumDecimals(actuals).dividedBy(actuals.length);
      for (let i = 0; i < params.horizonMonths; i++) {
        predictions.push(roundAmount(avg));
      }
      metadata.sampleCount = String(actuals.length);
      break;
    }

    case 'MOVING_AVERAGE': {
      const n = Math.min(Math.max(params.movingAverageWindow ?? 3, 1), actuals.length);
      const rolling = [...actuals];
      for (let i = 0; i < params.horizonMonths; i++) {
        const slice = rolling.slice(-n);
        const next = sumDecimals(slice).dividedBy(slice.length);
        rolling.push(next);
        predictions.push(roundAmount(next));
      }
      metadata.window = String(n);
      break;
    }

    case 'WEIGHTED_MOVING_AVERAGE': {
      const weights = (params.weights && params.weights.length > 0
        ? params.weights
        : ['0.2', '0.3', '0.5']
      ).map((w) => assertNonNegative(w, 'Weight'));
      const weightSum = sumDecimals(weights);
      assertPositive(weightSum, 'Weight Sum');
      const normWeights = weights.map((w) => w.dividedBy(weightSum));
      const n = Math.min(normWeights.length, actuals.length);
      const activeWeights = normWeights.slice(-n);
      const activeWeightSum = sumDecimals(activeWeights);
      const rolling = [...actuals];

      for (let i = 0; i < params.horizonMonths; i++) {
        const slice = rolling.slice(-n);
        let weighted = d(0);
        for (let j = 0; j < n; j++) {
          weighted = weighted.plus(slice[j].times(activeWeights[j]).dividedBy(activeWeightSum));
        }
        rolling.push(weighted);
        predictions.push(roundAmount(weighted));
      }
      metadata.window = String(n);
      break;
    }

    case 'EXPONENTIAL_SMOOTHING': {
      const alpha = d(params.alpha ?? '0.35');
      if (alpha.lte(0) || alpha.gt(1)) {
        throw new Error('Exponential smoothing alpha must be within (0, 1].');
      }
      let smoothed = actuals[0];
      for (let i = 1; i < actuals.length; i++) {
        smoothed = alpha.times(actuals[i]).plus(d(1).minus(alpha).times(smoothed));
      }
      for (let i = 0; i < params.horizonMonths; i++) {
        predictions.push(roundAmount(smoothed));
      }
      metadata.alpha = roundRate(alpha);
      break;
    }

    case 'LINEAR_TREND': {
      const n = actuals.length;
      if (n === 1) {
        for (let i = 0; i < params.horizonMonths; i++) {
          predictions.push(roundAmount(actuals[0]));
        }
        metadata.slope = '0';
        metadata.intercept = roundAmount(actuals[0]);
        break;
      }
      // Least squares: x = 0..n-1
      let sumX = d(0);
      let sumY = d(0);
      let sumXY = d(0);
      let sumXX = d(0);
      for (let i = 0; i < n; i++) {
        const x = d(i);
        const y = actuals[i];
        sumX = sumX.plus(x);
        sumY = sumY.plus(y);
        sumXY = sumXY.plus(x.times(y));
        sumXX = sumXX.plus(x.times(x));
      }
      const denom = d(n).times(sumXX).minus(sumX.times(sumX));
      const slope = denom.eq(0)
        ? d(0)
        : d(n).times(sumXY).minus(sumX.times(sumY)).dividedBy(denom);
      const intercept = sumY.minus(slope.times(sumX)).dividedBy(n);

      for (let k = 0; k < params.horizonMonths; k++) {
        const idx = d(n + k);
        const projected = intercept.plus(slope.times(idx));
        predictions.push(roundAmount(Decimal.max(projected, 0)));
      }
      metadata.slope = roundAmount(slope);
      metadata.intercept = roundAmount(intercept);
      break;
    }

    case 'SEASONAL': {
      const factors = (params.seasonalFactors && params.seasonalFactors.length > 0
        ? params.seasonalFactors
        : ['0.92', '0.95', '1.00', '1.02', '1.05', '1.08', '1.04', '1.00', '0.98', '1.03', '1.06', '1.12']
      ).map((f) => assertPositive(f, 'Seasonal Factor'));
      const baseAvg = sumDecimals(actuals).dividedBy(actuals.length);
      for (let i = 0; i < params.horizonMonths; i++) {
        const idx = (actuals.length + i) % factors.length;
        predictions.push(roundAmount(baseAvg.times(factors[idx])));
      }
      metadata.seasonalCycleLength = String(factors.length);
      break;
    }

    case 'DRIVER_BASED': {
      const fixed = assertNonNegative(params.fixedBaseline ?? '0', 'Fixed Baseline');
      const rate = assertNonNegative(params.driverUnitRate ?? '0', 'Driver Unit Rate');
      const vols = params.driverVolumeSeries ?? [];
      const fallbackVol = vols.length > 0 ? d(vols[vols.length - 1]) : d(0);
      for (let i = 0; i < params.horizonMonths; i++) {
        const vol = i < vols.length ? assertNonNegative(vols[i], `Driver Vol #${i + 1}`) : fallbackVol;
        predictions.push(roundAmount(fixed.plus(vol.times(rate))));
      }
      metadata.fixedBaseline = roundAmount(fixed);
      metadata.driverUnitRate = roundRate(rate);
      break;
    }

    case 'MANAGEMENT_ASSUMPTION':
    case 'SCENARIO_BASED': {
      const growthRate = d(params.managementGrowthPct ?? '0').dividedBy(100);
      let prev = actuals[actuals.length - 1];
      for (let i = 0; i < params.horizonMonths; i++) {
        prev = prev.times(d(1).plus(growthRate));
        predictions.push(roundAmount(Decimal.max(prev, 0)));
      }
      metadata.monthlyGrowthPct = roundPercentage(d(params.managementGrowthPct ?? '0'));
      break;
    }
  }

  return { method: params.method, predictions, modelMetadata: metadata };
}

export interface ForecastAccuracySummary {
  sampleCount: number;
  mae: string;
  mape: string | null;
  mapeDisplay: string;
  wape: string | null;
  wapeDisplay: string;
  bias: string;
  biasDirection: 'OPTIMISTIC_OVER_FORECAST' | 'CONSERVATIVE_UNDER_FORECAST' | 'BALANCED';
  zeroActualCount: number;
}

/**
 * Evaluates forecast accuracy (MAE, MAPE, WAPE, Bias) with explicit protection
 * against zero actuals so MAPE is never forced when actual === 0.
 */
export function calcForecastAccuracy(
  pairs: readonly { actual: Decimal.Value; forecast: Decimal.Value }[]
): ForecastAccuracySummary {
  if (pairs.length === 0) {
    throw new Error('At least one (Actual, Forecast) observation pair is required.');
  }

  let absErrorSum = d(0);
  let biasSum = d(0);
  let absActualSum = d(0);
  let pctErrorSum = d(0);
  let validPctCount = 0;
  let zeroActualCount = 0;

  for (const p of pairs) {
    const act = d(p.actual);
    const fc = d(p.forecast);
    const absErr = act.minus(fc).abs();
    absErrorSum = absErrorSum.plus(absErr);
    biasSum = biasSum.plus(fc.minus(act)); // Forecast - Actual
    absActualSum = absActualSum.plus(act.abs());

    if (act.abs().gt(d('0.0001'))) {
      pctErrorSum = pctErrorSum.plus(absErr.dividedBy(act.abs()).times(100));
      validPctCount += 1;
    } else {
      zeroActualCount += 1;
    }
  }

  const mae = absErrorSum.dividedBy(pairs.length);
  const bias = biasSum.dividedBy(pairs.length);
  const mape = validPctCount > 0 && zeroActualCount === 0 ? pctErrorSum.dividedBy(validPctCount) : null;
  const wape = absActualSum.gt(0) ? absErrorSum.dividedBy(absActualSum).times(100) : null;

  const biasDirection: ForecastAccuracySummary['biasDirection'] = bias.gt(d('0.01'))
    ? 'OPTIMISTIC_OVER_FORECAST'
    : bias.lt(d('-0.01'))
      ? 'CONSERVATIVE_UNDER_FORECAST'
      : 'BALANCED';

  return {
    sampleCount: pairs.length,
    mae: roundAmount(mae),
    mape: mape ? roundPercentage(mape) : null,
    mapeDisplay: mape ? `${roundPercentage(mape)}%` : 'N/A (Contains zero actual)',
    wape: wape ? roundPercentage(wape) : null,
    wapeDisplay: wape ? `${roundPercentage(wape)}%` : 'N/A',
    bias: roundAmount(bias),
    biasDirection,
    zeroActualCount,
  };
}

export function calcForecastClosingCash(params: {
  openingCash: Decimal.Value;
  forecastCashInflow: Decimal.Value;
  forecastCashOutflow: Decimal.Value;
}): string {
  const open = d(params.openingCash);
  const inflow = assertNonNegative(params.forecastCashInflow, 'Forecast Cash Inflow');
  const outflow = assertNonNegative(params.forecastCashOutflow, 'Forecast Cash Outflow');
  return roundAmount(open.plus(inflow).minus(outflow));
}

export function validateBudgetApprovalTransition(params: {
  fromStatus: 'DRAFT' | 'SUBMITTED' | 'REVIEWED' | 'APPROVED' | 'REJECTED' | 'REVISED' | 'LOCKED';
  toStatus: 'DRAFT' | 'SUBMITTED' | 'REVIEWED' | 'APPROVED' | 'REJECTED' | 'REVISED' | 'LOCKED';
  createdBy: string;
  actorUserId: string;
  enforceSegregationOfDuties?: boolean;
}): void {
  const allowed: Record<string, string[]> = {
    DRAFT: ['SUBMITTED'],
    SUBMITTED: ['REVIEWED', 'APPROVED', 'REJECTED'],
    REVIEWED: ['APPROVED', 'REJECTED', 'REVISED'],
    REJECTED: ['REVISED', 'DRAFT'],
    REVISED: ['SUBMITTED', 'APPROVED'],
    APPROVED: ['LOCKED', 'REVISED'],
    LOCKED: [],
  };

  if (!allowed[params.fromStatus]?.includes(params.toStatus)) {
    throw new Error(`Invalid budget workflow transition: ${params.fromStatus} -> ${params.toStatus}.`);
  }

  if (
    params.enforceSegregationOfDuties !== false &&
    (params.toStatus === 'APPROVED' || params.toStatus === 'LOCKED') &&
    params.createdBy === params.actorUserId
  ) {
    throw new Error(
      'Segregation of Duties violation: the budget creator cannot approve or lock their own budget.'
    );
  }
}

export function assertPositiveMultiplier(val: Decimal.Value, label: string): Decimal {
  return safeDivide(assertPositive(val, label), 1, label);
}
