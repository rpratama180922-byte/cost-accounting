import Decimal from 'decimal.js';
import type { CurrencyCode } from '../../../types/domain.ts';
import {
  assertNonNegative,
  assertPositive,
  d,
  roundAmount,
  roundRate,
  safeDivide,
  sumDecimals,
} from '../precision.ts';
import type {
  ActivityPoolInput,
  AllocationDetailLine,
  AllocationReceiver,
  AllocationRunOutput,
  CostAggregationInput,
  CostAggregationResult,
  CostClassificationAttributes,
  JobCostInput,
  ProcessCostInput,
  ProcessCostResult,
  ReciprocalDepartmentPool,
  StepDownServicePool,
} from '../types.ts';

// =============================================================================
// Section 7: 12-Dimension Cost Classification Validation & Rule Evaluation
// =============================================================================
export function validateCostClassification(attrs: CostClassificationAttributes): void {
  const requiredFields: (keyof CostClassificationAttributes)[] = [
    'costCategory',
    'directness',
    'costBehavior',
    'controllability',
    'productPeriodType',
    'operatingScope',
    'recurrence',
    'cashNature',
    'expenditureNature',
    'costCenterCode',
    'costObjectCode',
    'industryClassification',
  ];
  for (const field of requiredFields) {
    const value = attrs[field];
    if (!value || String(value).trim().length === 0) {
      throw new Error(`Cost classification requires attribute "${field}".`);
    }
  }
  if (attrs.costBehavior === 'SEMI_VARIABLE' && attrs.fixedComponentRatio !== undefined) {
    const ratio = d(attrs.fixedComponentRatio);
    if (ratio.lt(0) || ratio.gt(1)) {
      throw new Error('Semi-variable fixedComponentRatio must be between 0 and 1.');
    }
  }
}

// =============================================================================
// Section 8.1: Cost Aggregation
// =============================================================================
export function computeCostAggregation(input: CostAggregationInput): CostAggregationResult {
  const dm = assertNonNegative(input.directMaterial, 'Direct Material');
  const dl = assertNonNegative(input.directLabor, 'Direct Labor');
  const de = assertNonNegative(input.directExpenses, 'Direct Expenses');
  const im = assertNonNegative(input.indirectMaterial, 'Indirect Material');
  const il = assertNonNegative(input.indirectLabor, 'Indirect Labor');
  const omo = assertNonNegative(input.otherManufacturingOverhead, 'Other Manufacturing Overhead');

  const directCost = dm.plus(dl).plus(de);
  const manufacturingOverhead = im.plus(il).plus(omo);
  const primeCost = dm.plus(dl);
  const conversionCost = dl.plus(manufacturingOverhead);
  const totalManufacturingCost = dm.plus(dl).plus(manufacturingOverhead);
  const totalCost = directCost.plus(manufacturingOverhead);

  let costPerUnit: string | null = null;
  if (input.unitsProduced !== undefined) {
    assertPositive(input.unitsProduced, 'Total Units Produced');
    costPerUnit = roundAmount(totalCost.dividedBy(d(input.unitsProduced)));
  }

  return {
    currency: input.currency.toUpperCase(),
    directCost: roundAmount(directCost),
    manufacturingOverhead: roundAmount(manufacturingOverhead),
    primeCost: roundAmount(primeCost),
    conversionCost: roundAmount(conversionCost),
    totalManufacturingCost: roundAmount(totalManufacturingCost),
    totalCost: roundAmount(totalCost),
    costPerUnit,
  };
}

// =============================================================================
// Section 8.2: Fixed, Variable & Semi-Variable Cost Behavior
// =============================================================================
export function computeCostBehavior(params: {
  fixedCost: Decimal.Value;
  variableRatePerUnit: Decimal.Value;
  activityVolume: Decimal.Value;
}): { fixedComponent: string; variableComponent: string; totalCost: string } {
  const fixed = assertNonNegative(params.fixedCost, 'Fixed Cost');
  const rate = assertNonNegative(params.variableRatePerUnit, 'Variable Rate');
  const volume = assertNonNegative(params.activityVolume, 'Activity Volume');
  const variable = rate.times(volume);
  return {
    fixedComponent: roundAmount(fixed),
    variableComponent: roundAmount(variable),
    totalCost: roundAmount(fixed.plus(variable)),
  };
}

// =============================================================================
// Shared Allocation Helper (Preserves pool total via exact residual check)
// =============================================================================
function distributePoolExact(params: {
  sourcePoolId: string;
  poolAmount: Decimal;
  receivers: readonly AllocationReceiver[];
  stepOrder: number;
}): { details: AllocationDetailLine[]; receiverMap: Map<string, Decimal> } {
  if (params.receivers.length === 0) {
    throw new Error(`Allocation pool "${params.sourcePoolId}" has no target receivers.`);
  }

  let totalDriver = new Decimal(0);
  const parsedReceivers = params.receivers.map((r) => {
    const qty = assertNonNegative(r.driverQuantity, `Driver for ${r.receiverId}`);
    totalDriver = totalDriver.plus(qty);
    return { receiverId: r.receiverId, qty };
  });

  if (totalDriver.lte(0)) {
    throw new Error(`Allocation pool "${params.sourcePoolId}" has zero total driver quantity.`);
  }

  const rate = params.poolAmount.dividedBy(totalDriver);
  const details: AllocationDetailLine[] = [];
  const receiverMap = new Map<string, Decimal>();

  const nonZeroIndices = parsedReceivers
    .map((r, idx) => (r.qty.gt(0) ? idx : -1))
    .filter((idx) => idx >= 0);
  const lastNonZeroIdx = nonZeroIndices[nonZeroIndices.length - 1];

  let allocatedSoFar = new Decimal(0);
  const targetRoundedPool = d(roundAmount(params.poolAmount));

  parsedReceivers.forEach((r, idx) => {
    let allocatedDec: Decimal;
    if (r.qty.isZero()) {
      allocatedDec = new Decimal(0);
    } else if (idx === lastNonZeroIdx) {
      // Absorb sub-micro residual into last active receiver so sum matches pool exactly
      allocatedDec = targetRoundedPool.minus(allocatedSoFar);
    } else {
      allocatedDec = d(roundAmount(rate.times(r.qty)));
      allocatedSoFar = allocatedSoFar.plus(allocatedDec);
    }

    details.push({
      sourcePoolId: params.sourcePoolId,
      receiverId: r.receiverId,
      driverQuantity: roundAmount(r.qty),
      allocationRate: roundRate(rate),
      allocatedAmount: roundAmount(allocatedDec),
      stepOrder: params.stepOrder,
    });

    receiverMap.set(
      r.receiverId,
      (receiverMap.get(r.receiverId) ?? new Decimal(0)).plus(allocatedDec)
    );
  });

  return { details, receiverMap };
}

// =============================================================================
// Section 8.3a: Direct Allocation Method
// =============================================================================
export function allocateDirect(params: {
  poolId: string;
  poolAmount: Decimal.Value;
  currency: CurrencyCode;
  receivers: readonly AllocationReceiver[];
}): AllocationRunOutput {
  const pool = assertNonNegative(params.poolAmount, 'Cost Pool Amount');
  const { details, receiverMap } = distributePoolExact({
    sourcePoolId: params.poolId,
    poolAmount: pool,
    receivers: params.receivers,
    stepOrder: 1,
  });

  const totalAllocated = sumDecimals(details.map((x) => x.allocatedAmount));
  const variance = pool.minus(totalAllocated);

  const receiverTotals: Record<string, string> = {};
  for (const [k, v] of receiverMap.entries()) {
    receiverTotals[k] = roundAmount(v);
  }

  return {
    method: 'DIRECT',
    currency: params.currency.toUpperCase(),
    totalPoolAmount: roundAmount(pool),
    totalAllocatedAmount: roundAmount(totalAllocated),
    reconciliationVariance: roundAmount(variance),
    details,
    receiverTotals,
  };
}

// =============================================================================
// Section 8.3b: Step-Down Allocation Method
// =============================================================================
export function allocateStepDown(params: {
  currency: CurrencyCode;
  servicePools: readonly StepDownServicePool[];
}): AllocationRunOutput {
  if (params.servicePools.length === 0) {
    throw new Error('Step-down allocation requires at least one service pool.');
  }

  const ordered = [...params.servicePools].sort((a, b) => a.sequence - b.sequence);
  const serviceOrderMap = new Map<string, number>();
  ordered.forEach((p, idx) => serviceOrderMap.set(p.poolId, idx));

  const accumulatedPools = new Map<string, Decimal>();
  let initialTotalPool = new Decimal(0);
  for (const p of ordered) {
    const amt = assertNonNegative(p.poolAmount, `Pool ${p.poolId}`);
    accumulatedPools.set(p.poolId, amt);
    initialTotalPool = initialTotalPool.plus(amt);
  }

  const allDetails: AllocationDetailLine[] = [];
  const finalReceiverTotals = new Map<string, Decimal>();

  ordered.forEach((poolItem, stepIdx) => {
    const currentPoolAmt = accumulatedPools.get(poolItem.poolId) ?? new Decimal(0);

    // Filter out self and already-closed upstream service pools (no upstream back-allocation)
    const eligibleReceivers = poolItem.receivers.filter((r) => {
      const targetOrder = serviceOrderMap.get(r.receiverId);
      if (targetOrder === undefined) return true; // Final production/operating cost object
      return targetOrder > stepIdx;
    });

    const { details, receiverMap } = distributePoolExact({
      sourcePoolId: poolItem.poolId,
      poolAmount: currentPoolAmt,
      receivers: eligibleReceivers,
      stepOrder: stepIdx + 1,
    });

    allDetails.push(...details);

    for (const [recvId, amt] of receiverMap.entries()) {
      if (serviceOrderMap.has(recvId)) {
        accumulatedPools.set(recvId, (accumulatedPools.get(recvId) ?? new Decimal(0)).plus(amt));
      } else {
        finalReceiverTotals.set(recvId, (finalReceiverTotals.get(recvId) ?? new Decimal(0)).plus(amt));
      }
    }
  });

  const receiverTotals: Record<string, string> = {};
  let totalFinalAllocated = new Decimal(0);
  for (const [k, v] of finalReceiverTotals.entries()) {
    receiverTotals[k] = roundAmount(v);
    totalFinalAllocated = totalFinalAllocated.plus(v);
  }

  return {
    method: 'STEP_DOWN',
    currency: params.currency.toUpperCase(),
    totalPoolAmount: roundAmount(initialTotalPool),
    totalAllocatedAmount: roundAmount(totalFinalAllocated),
    reconciliationVariance: roundAmount(initialTotalPool.minus(totalFinalAllocated)),
    details: allDetails,
    receiverTotals,
  };
}

// =============================================================================
// Section 8.3c: Reciprocal Allocation Method (Gaussian Elimination in Decimal)
// =============================================================================
export function allocateReciprocal(params: {
  currency: CurrencyCode;
  serviceDepartments: readonly ReciprocalDepartmentPool[];
}): AllocationRunOutput {
  const n = params.serviceDepartments.length;
  if (n === 0) {
    throw new Error('Reciprocal allocation requires at least one service department.');
  }

  const deptIndex = new Map<string, number>();
  params.serviceDepartments.forEach((dept, idx) => deptIndex.set(dept.departmentId, idx));

  // Build matrix A = I - S (where S[i][j] is share of service dept j allocated to service dept i)
  const A: Decimal[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => (i === j ? new Decimal(1) : new Decimal(0)))
  );
  const b: Decimal[] = new Array(n);
  const shareRows: { deptId: string; totalDriver: Decimal; shares: Map<string, Decimal> }[] = [];

  let initialTotalPool = new Decimal(0);

  params.serviceDepartments.forEach((dept, j) => {
    const directAmt = assertNonNegative(dept.directPoolAmount, `Pool ${dept.departmentId}`);
    b[j] = directAmt;
    initialTotalPool = initialTotalPool.plus(directAmt);

    let totalDriver = new Decimal(0);
    const shares = new Map<string, Decimal>();

    for (const r of dept.allocations) {
      if (r.receiverId === dept.departmentId && d(r.driverQuantity).gt(0)) {
        throw new Error(`Circular self-allocation detected on service department "${dept.departmentId}".`);
      }
      const qty = assertNonNegative(r.driverQuantity, `Driver for ${r.receiverId}`);
      totalDriver = totalDriver.plus(qty);
      shares.set(r.receiverId, (shares.get(r.receiverId) ?? new Decimal(0)).plus(qty));
    }

    if (totalDriver.lte(0)) {
      throw new Error(`Service department "${dept.departmentId}" has zero total driver quantity.`);
    }

    for (const [recvId, qty] of shares.entries()) {
      const ratio = qty.dividedBy(totalDriver);
      shares.set(recvId, ratio);
      const i = deptIndex.get(recvId);
      if (i !== undefined) {
        A[i][j] = A[i][j].minus(ratio);
      }
    }

    shareRows.push({ deptId: dept.departmentId, totalDriver, shares });
  });

  // Gaussian elimination with partial pivoting using Decimal
  const M = A.map((row, idx) => [...row, b[idx]]);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (M[r][col].abs().gt(M[pivotRow][col].abs())) {
        pivotRow = r;
      }
    }
    if (M[pivotRow][col].abs().lt('1e-12')) {
      throw new Error('Reciprocal allocation system is singular (100% closed circular loop with no external receiver).');
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let c = col; c <= n; c++) {
      M[col][c] = M[col][c].dividedBy(pivot);
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c++) {
        M[r][c] = M[r][c].minus(factor.times(M[col][c]));
      }
    }
  }

  const solvedPools = M.map((row) => row[n]);
  const allDetails: AllocationDetailLine[] = [];
  const finalReceiverTotals = new Map<string, Decimal>();

  params.serviceDepartments.forEach((dept, j) => {
    const totalDeptCost = solvedPools[j];
    const row = shareRows[j];
    for (const [recvId, share] of row.shares.entries()) {
      const allocated = d(roundAmount(totalDeptCost.times(share)));
      allDetails.push({
        sourcePoolId: dept.departmentId,
        receiverId: recvId,
        driverQuantity: roundAmount(share.times(row.totalDriver)),
        allocationRate: roundRate(totalDeptCost.dividedBy(row.totalDriver)),
        allocatedAmount: roundAmount(allocated),
        stepOrder: j + 1,
      });

      if (!deptIndex.has(recvId)) {
        finalReceiverTotals.set(recvId, (finalReceiverTotals.get(recvId) ?? new Decimal(0)).plus(allocated));
      }
    }
  });

  const receiverTotals: Record<string, string> = {};
  let totalFinalAllocated = new Decimal(0);
  for (const [k, v] of finalReceiverTotals.entries()) {
    receiverTotals[k] = roundAmount(v);
    totalFinalAllocated = totalFinalAllocated.plus(v);
  }

  return {
    method: 'RECIPROCAL',
    currency: params.currency.toUpperCase(),
    totalPoolAmount: roundAmount(initialTotalPool),
    totalAllocatedAmount: roundAmount(totalFinalAllocated),
    reconciliationVariance: roundAmount(initialTotalPool.minus(totalFinalAllocated)),
    details: allDetails,
    receiverTotals,
  };
}

// =============================================================================
// Section 8.3d: Activity-Based Costing (ABC)
// =============================================================================
export function allocateActivityBased(params: {
  currency: CurrencyCode;
  activities: readonly ActivityPoolInput[];
}): AllocationRunOutput {
  if (params.activities.length === 0) {
    throw new Error('Activity-Based Costing requires at least one activity pool.');
  }

  const allDetails: AllocationDetailLine[] = [];
  const receiverTotalsMap = new Map<string, Decimal>();
  let totalPools = new Decimal(0);

  params.activities.forEach((act, idx) => {
    const pool = assertNonNegative(act.poolAmount, `Activity ${act.activityId}`);
    totalPools = totalPools.plus(pool);

    const { details, receiverMap } = distributePoolExact({
      sourcePoolId: act.activityId,
      poolAmount: pool,
      receivers: act.consumptions,
      stepOrder: idx + 1,
    });

    allDetails.push(...details);
    for (const [k, v] of receiverMap.entries()) {
      receiverTotalsMap.set(k, (receiverTotalsMap.get(k) ?? new Decimal(0)).plus(v));
    }
  });

  const receiverTotals: Record<string, string> = {};
  let totalAllocated = new Decimal(0);
  for (const [k, v] of receiverTotalsMap.entries()) {
    receiverTotals[k] = roundAmount(v);
    totalAllocated = totalAllocated.plus(v);
  }

  return {
    method: 'ABC',
    currency: params.currency.toUpperCase(),
    totalPoolAmount: roundAmount(totalPools),
    totalAllocatedAmount: roundAmount(totalAllocated),
    reconciliationVariance: roundAmount(totalPools.minus(totalAllocated)),
    details: allDetails,
    receiverTotals,
  };
}

// =============================================================================
// Section 8.4: Job Costing
// =============================================================================
export function computeJobCost(input: JobCostInput): {
  jobId: string;
  currency: CurrencyCode;
  totalJobCost: string;
  jobUnitCost: string;
} {
  const dm = assertNonNegative(input.directMaterial, 'Direct Material');
  const dl = assertNonNegative(input.directLabor, 'Direct Labor');
  const oh = assertNonNegative(input.allocatedOverhead, 'Allocated Overhead');
  const units = assertPositive(input.completedUnits, 'Completed Units');
  const total = dm.plus(dl).plus(oh);

  return {
    jobId: input.jobId,
    currency: input.currency.toUpperCase(),
    totalJobCost: roundAmount(total),
    jobUnitCost: roundAmount(total.dividedBy(units)),
  };
}

// =============================================================================
// Section 8.5: Process Costing (Weighted Average & FIFO)
// =============================================================================
export function computeProcessCost(input: ProcessCostInput): ProcessCostResult {
  const begUnits = assertNonNegative(input.beginningWipUnits, 'Beginning WIP Units');
  const begMat = assertNonNegative(input.beginningWipMaterialCost, 'Beginning WIP Material');
  const begConv = assertNonNegative(input.beginningWipConversionCost, 'Beginning WIP Conversion');
  const begPct = assertNonNegative(input.beginningWipConversionPct, 'Beginning WIP Conversion %');
  if (begPct.gt(1)) throw new Error('beginningWipConversionPct must be <= 1.');

  const curMat = assertNonNegative(input.currentMaterialCost, 'Current Material Cost');
  const curConv = assertNonNegative(input.currentConversionCost, 'Current Conversion Cost');
  const compUnits = assertNonNegative(input.completedUnits, 'Completed Units');
  const endUnits = assertNonNegative(input.endingWipUnits, 'Ending WIP Units');
  const endPct = assertNonNegative(input.endingWipConversionPct, 'Ending WIP Conversion %');
  if (endPct.gt(1)) throw new Error('endingWipConversionPct must be <= 1.');

  const abnormalLoss = assertNonNegative(input.abnormalLossUnits ?? 0, 'Abnormal Loss Units');

  // Materials assumed added at start (100% complete in WIP and abnormal loss)
  let eqMat: Decimal;
  let eqConv: Decimal;
  let costPerEqMat: Decimal;
  let costPerEqConv: Decimal;
  let completedCost: Decimal;

  if (input.method === 'WEIGHTED_AVERAGE') {
    eqMat = compUnits.plus(endUnits).plus(abnormalLoss);
    eqConv = compUnits.plus(endUnits.times(endPct)).plus(abnormalLoss);

    costPerEqMat = safeDivide(begMat.plus(curMat), eqMat, 'Equivalent Material Units');
    costPerEqConv = safeDivide(begConv.plus(curConv), eqConv, 'Equivalent Conversion Units');

    completedCost = compUnits.times(costPerEqMat.plus(costPerEqConv));
  } else {
    // FIFO: deduct beginning WIP equivalent work performed in prior period
    const startedAndCompleted = compUnits.minus(begUnits);
    if (startedAndCompleted.lt(0)) {
      throw new Error('Completed units cannot be less than Beginning WIP units in FIFO process costing.');
    }
    const begConvToComplete = begUnits.times(new Decimal(1).minus(begPct));

    eqMat = startedAndCompleted.plus(endUnits).plus(abnormalLoss);
    eqConv = begConvToComplete.plus(startedAndCompleted).plus(endUnits.times(endPct)).plus(abnormalLoss);

    costPerEqMat = safeDivide(curMat, eqMat, 'FIFO Equivalent Material Units');
    costPerEqConv = safeDivide(curConv, eqConv, 'FIFO Equivalent Conversion Units');

    completedCost = begMat
      .plus(begConv)
      .plus(begConvToComplete.times(costPerEqConv))
      .plus(startedAndCompleted.times(costPerEqMat.plus(costPerEqConv)));
  }

  const endingWipCost = endUnits.times(costPerEqMat).plus(endUnits.times(endPct).times(costPerEqConv));
  const abnormalLossCost = abnormalLoss.times(costPerEqMat.plus(costPerEqConv));
  const totalAccounted = completedCost.plus(endingWipCost).plus(abnormalLossCost);

  return {
    method: input.method,
    currency: input.currency.toUpperCase(),
    equivalentUnitsMaterial: roundAmount(eqMat),
    equivalentUnitsConversion: roundAmount(eqConv),
    costPerEquivalentUnitMaterial: roundAmount(costPerEqMat),
    costPerEquivalentUnitConversion: roundAmount(costPerEqConv),
    totalCostPerEquivalentUnit: roundAmount(costPerEqMat.plus(costPerEqConv)),
    completedCost: roundAmount(completedCost),
    endingWipCost: roundAmount(endingWipCost),
    abnormalLossCost: roundAmount(abnormalLossCost),
    totalAccountedCost: roundAmount(totalAccounted),
  };
}

// =============================================================================
// Section 8.6 & 8.7: Standard vs Actual Costing
// =============================================================================
export function computeStandardCost(params: {
  standardQuantity: Decimal.Value;
  standardPrice: Decimal.Value;
  currency: CurrencyCode;
}): { totalStandardCost: string; currency: CurrencyCode } {
  const q = assertNonNegative(params.standardQuantity, 'Standard Quantity');
  const p = assertNonNegative(params.standardPrice, 'Standard Price');
  return {
    totalStandardCost: roundAmount(q.times(p)),
    currency: params.currency.toUpperCase(),
  };
}

export function computeActualUnitCost(params: {
  actualDirectMaterial: Decimal.Value;
  actualDirectLabor: Decimal.Value;
  actualOverhead: Decimal.Value;
  actualOutput: Decimal.Value;
  currency: CurrencyCode;
}): { actualTotalCost: string; actualUnitCost: string; currency: CurrencyCode } {
  const total = assertNonNegative(params.actualDirectMaterial, 'Actual Material')
    .plus(assertNonNegative(params.actualDirectLabor, 'Actual Labor'))
    .plus(assertNonNegative(params.actualOverhead, 'Actual Overhead'));
  const output = assertPositive(params.actualOutput, 'Actual Output');
  return {
    actualTotalCost: roundAmount(total),
    actualUnitCost: roundAmount(total.dividedBy(output)),
    currency: params.currency.toUpperCase(),
  };
}
