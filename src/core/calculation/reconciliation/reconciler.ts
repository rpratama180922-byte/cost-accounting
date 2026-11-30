import type Decimal from 'decimal.js';
import { d, roundAmount, sumDecimals } from '../precision.ts';
import type { ReconciliationCheckResult } from '../types.ts';

const DEFAULT_TOLERANCE = d('0.01');

function evaluateCheck(
  checkCode: string,
  description: string,
  expected: Decimal.Value,
  actual: Decimal.Value,
  tolerance: Decimal = DEFAULT_TOLERANCE
): ReconciliationCheckResult {
  const exp = d(expected);
  const act = d(actual);
  const variance = act.minus(exp);
  return {
    checkCode,
    description,
    expectedValue: roundAmount(exp),
    actualValue: roundAmount(act),
    varianceValue: roundAmount(variance),
    passed: variance.abs().lte(tolerance),
  };
}

/** Check 1: Total transaction lines must equal transaction header total */
export function reconcileLinesToTransaction(
  transactionHeaderTotal: Decimal.Value,
  lineTotals: readonly Decimal.Value[]
): ReconciliationCheckResult {
  return evaluateCheck(
    'RECON_TX_LINES',
    'Sum of transaction lines equals transaction header amount',
    transactionHeaderTotal,
    sumDecimals(lineTotals)
  );
}

/** Check 2: Direct Cost + Indirect Cost must equal Total Cost */
export function reconcileDirectIndirectToTotal(
  directCost: Decimal.Value,
  indirectCost: Decimal.Value,
  totalCost: Decimal.Value
): ReconciliationCheckResult {
  return evaluateCheck(
    'RECON_DIRECT_INDIRECT',
    'Direct cost plus indirect cost equals total cost',
    totalCost,
    d(directCost).plus(d(indirectCost))
  );
}

/** Check 3: Total allocation detail lines must equal allocated cost pool */
export function reconcileAllocationToPool(
  totalPoolAmount: Decimal.Value,
  allocatedAmounts: readonly Decimal.Value[]
): ReconciliationCheckResult {
  return evaluateCheck(
    'RECON_ALLOCATION_POOL',
    'Allocated detail lines reconcile to source cost pool total',
    totalPoolAmount,
    sumDecimals(allocatedAmounts)
  );
}

/** Check 4: Cost object totals must reconcile to allocated costs */
export function reconcileCostObjectsToAllocated(
  totalAllocatedAmount: Decimal.Value,
  costObjectTotals: readonly Decimal.Value[]
): ReconciliationCheckResult {
  return evaluateCheck(
    'RECON_COST_OBJECTS',
    'Sum of cost object totals reconciles to total allocated cost',
    totalAllocatedAmount,
    sumDecimals(costObjectTotals)
  );
}

/** Check 5: Currency conversion traceability (original * fxRate === functional) */
export function reconcileCurrencyConversion(
  originalAmount: Decimal.Value,
  fxRate: Decimal.Value,
  recordedFunctionalAmount: Decimal.Value
): ReconciliationCheckResult {
  return evaluateCheck(
    'RECON_FX_TRACEABILITY',
    'Original currency amount multiplied by FX rate matches functional amount',
    d(originalAmount).times(d(fxRate)),
    recordedFunctionalAmount
  );
}

/** Check 6: Explain delta between two calculation runs */
export function explainVarianceBetweenRuns(params: {
  baselineRunTotal: Decimal.Value;
  currentRunTotal: Decimal.Value;
  attributedDrivers: Record<string, Decimal.Value>;
}): {
  totalDelta: string;
  explainedDelta: string;
  unexplainedResidual: string;
  fullyExplained: boolean;
} {
  const totalDelta = d(params.currentRunTotal).minus(d(params.baselineRunTotal));
  const explainedDelta = sumDecimals(Object.values(params.attributedDrivers));
  const unexplained = totalDelta.minus(explainedDelta);
  return {
    totalDelta: roundAmount(totalDelta),
    explainedDelta: roundAmount(explainedDelta),
    unexplainedResidual: roundAmount(unexplained),
    fullyExplained: unexplained.abs().lte(DEFAULT_TOLERANCE),
  };
}
