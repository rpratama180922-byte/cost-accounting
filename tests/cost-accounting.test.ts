import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateActivityBased,
  allocateDirect,
  allocateReciprocal,
  allocateStepDown,
  computeActualUnitCost,
  computeCostAggregation,
  computeCostBehavior,
  computeJobCost,
  computeProcessCost,
  computeStandardCost,
  validateCostClassification,
} from '../src/core/calculation/costing/costEngine.ts';

test('Cost Aggregation computes Prime, Conversion, Manufacturing, and Unit Cost', () => {
  const res = computeCostAggregation({
    currency: 'IDR',
    directMaterial: '25000000',
    directLabor: '15000000',
    directExpenses: '0',
    indirectMaterial: '3000000',
    indirectLabor: '4000000',
    otherManufacturingOverhead: '3000000',
    unitsProduced: '1000',
  });

  assert.equal(res.directCost, '40000000.000000');
  assert.equal(res.manufacturingOverhead, '10000000.000000');
  assert.equal(res.primeCost, '40000000.000000');
  assert.equal(res.conversionCost, '25000000.000000');
  assert.equal(res.totalManufacturingCost, '50000000.000000');
  assert.equal(res.costPerUnit, '50000.000000');
});

test('Cost Behavior separates fixed and variable cost components', () => {
  const behavior = computeCostBehavior({
    fixedCost: '12000000',
    variableRatePerUnit: '15000',
    activityVolume: '400',
  });
  assert.equal(behavior.variableComponent, '6000000.000000');
  assert.equal(behavior.totalCost, '18000000.000000');
});

test('Direct Allocation reconciles exactly with zero residual drift even on repeating decimals', () => {
  const out = allocateDirect({
    poolId: 'POOL_IT',
    poolAmount: '100000',
    currency: 'IDR',
    receivers: [
      { receiverId: 'PROD_A', driverQuantity: '1' },
      { receiverId: 'PROD_B', driverQuantity: '1' },
      { receiverId: 'PROD_C', driverQuantity: '1' },
    ],
  });
  assert.equal(out.totalAllocatedAmount, '100000.000000');
  assert.equal(out.reconciliationVariance, '0.000000');
});

test('Step-Down Allocation cascades downstream without upstream back-allocation', () => {
  const out = allocateStepDown({
    currency: 'USD',
    servicePools: [
      {
        poolId: 'SVC_HR',
        poolAmount: '10000',
        sequence: 1,
        receivers: [
          { receiverId: 'SVC_IT', driverQuantity: '20' },
          { receiverId: 'PROD_1', driverQuantity: '50' },
          { receiverId: 'PROD_2', driverQuantity: '30' },
        ],
      },
      {
        poolId: 'SVC_IT',
        poolAmount: '8000',
        sequence: 2,
        receivers: [
          { receiverId: 'SVC_HR', driverQuantity: '10' }, // Ignored because HR is upstream!
          { receiverId: 'PROD_1', driverQuantity: '60' },
          { receiverId: 'PROD_2', driverQuantity: '40' },
        ],
      },
    ],
  });

  // HR sends 20% of 10,000 = 2,000 to IT -> IT pool becomes 10,000
  // PROD_1 gets 5,000 (from HR) + 6,000 (from IT) = 11,000
  // PROD_2 gets 3,000 (from HR) + 4,000 (from IT) = 7,000
  assert.equal(out.totalPoolAmount, '18000.000000');
  assert.equal(out.totalAllocatedAmount, '18000.000000');
  assert.equal(out.receiverTotals.PROD_1, '11000.000000');
  assert.equal(out.receiverTotals.PROD_2, '7000.000000');
  assert.equal(out.reconciliationVariance, '0.000000');
});

test('Reciprocal Allocation solves mutual service equations accurately and rejects circular self-loops', () => {
  // Classic reciprocal system:
  // S1 direct = 10000; gives 20% to S2, 50% to P1, 30% to P2
  // S2 direct = 8000; gives 10% to S1, 50% to P1, 40% to P2
  const out = allocateReciprocal({
    currency: 'USD',
    serviceDepartments: [
      {
        departmentId: 'S1',
        directPoolAmount: '10000',
        allocations: [
          { receiverId: 'S2', driverQuantity: '20' },
          { receiverId: 'P1', driverQuantity: '50' },
          { receiverId: 'P2', driverQuantity: '30' },
        ],
      },
      {
        departmentId: 'S2',
        directPoolAmount: '8000',
        allocations: [
          { receiverId: 'S1', driverQuantity: '10' },
          { receiverId: 'P1', driverQuantity: '50' },
          { receiverId: 'P2', driverQuantity: '40' },
        ],
      },
    ],
  });

  assert.equal(out.totalPoolAmount, '18000.000000');
  // S1 = 10000 + 0.1*S2; S2 = 8000 + 0.2*S1 => 0.98*S1 = 10800 => S1 = 11020.408163, S2 = 10204.081633
  assert.equal(out.totalAllocatedAmount, '18000.000000');

  assert.throws(
    () =>
      allocateReciprocal({
        currency: 'USD',
        serviceDepartments: [
          {
            departmentId: 'S1',
            directPoolAmount: '1000',
            allocations: [{ receiverId: 'S1', driverQuantity: '10' }],
          },
        ],
      }),
    /Circular self-allocation/
  );
});

test('Activity-Based Costing, Job Costing, Process Costing (WA & FIFO), and Standard Costing', () => {
  const abc = allocateActivityBased({
    currency: 'IDR',
    activities: [
      {
        activityId: 'ACT_SETUP',
        poolAmount: '6000000',
        driverName: 'Setups',
        consumptions: [
          { receiverId: 'SKU_A', driverQuantity: '2' },
          { receiverId: 'SKU_B', driverQuantity: '4' },
        ],
      },
      {
        activityId: 'ACT_INSPECT',
        poolAmount: '4000000',
        driverName: 'Inspections',
        consumptions: [
          { receiverId: 'SKU_A', driverQuantity: '3' },
          { receiverId: 'SKU_B', driverQuantity: '1' },
        ],
      },
    ],
  });
  assert.equal(abc.receiverTotals.SKU_A, '5000000.000000');
  assert.equal(abc.receiverTotals.SKU_B, '5000000.000000');

  const job = computeJobCost({
    jobId: 'JOB-001',
    currency: 'IDR',
    directMaterial: '5000000',
    directLabor: '3000000',
    allocatedOverhead: '2000000',
    completedUnits: '200',
  });
  assert.equal(job.totalJobCost, '10000000.000000');
  assert.equal(job.jobUnitCost, '50000.000000');

  const processWa = computeProcessCost({
    currency: 'USD',
    method: 'WEIGHTED_AVERAGE',
    beginningWipUnits: '100',
    beginningWipMaterialCost: '1000',
    beginningWipConversionCost: '500',
    beginningWipConversionPct: '0.5',
    startedUnits: '900',
    currentMaterialCost: '9000',
    currentConversionCost: '8500',
    completedUnits: '800',
    endingWipUnits: '200',
    endingWipConversionPct: '0.5',
  });
  assert.equal(processWa.equivalentUnitsMaterial, '1000.000000');
  assert.equal(processWa.equivalentUnitsConversion, '900.000000');
  assert.equal(processWa.totalCostPerEquivalentUnit, '20.000000');

  const processFifo = computeProcessCost({
    currency: 'USD',
    method: 'FIFO',
    beginningWipUnits: '100',
    beginningWipMaterialCost: '1000',
    beginningWipConversionCost: '500',
    beginningWipConversionPct: '0.5',
    startedUnits: '900',
    currentMaterialCost: '9000',
    currentConversionCost: '8500',
    completedUnits: '800',
    endingWipUnits: '200',
    endingWipConversionPct: '0.5',
  });
  assert.equal(processFifo.equivalentUnitsMaterial, '900.000000');
  assert.equal(processFifo.equivalentUnitsConversion, '850.000000');
  assert.equal(processFifo.totalAccountedCost, '19000.000000');

  const std = computeStandardCost({ standardQuantity: '10', standardPrice: '500', currency: 'IDR' });
  assert.equal(std.totalStandardCost, '5000.000000');

  const act = computeActualUnitCost({
    actualDirectMaterial: '2000',
    actualDirectLabor: '1500',
    actualOverhead: '1500',
    actualOutput: '100',
    currency: 'IDR',
  });
  assert.equal(act.actualUnitCost, '50.000000');

  assert.doesNotThrow(() =>
    validateCostClassification({
      costCategory: 'RAW_MATERIAL',
      directness: 'DIRECT',
      costBehavior: 'VARIABLE',
      controllability: 'CONTROLLABLE',
      productPeriodType: 'PRODUCT',
      operatingScope: 'OPERATING',
      recurrence: 'RECURRING',
      cashNature: 'CASH',
      expenditureNature: 'REVENUE',
      costCenterCode: 'CC-PROD-1',
      costObjectCode: 'SKU-01',
      industryClassification: 'MANUFACTURING',
    })
  );
});
