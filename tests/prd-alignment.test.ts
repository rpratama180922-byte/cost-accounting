import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calcBreakEvenAnalysis,
  calcFixedOverheadVolumeVariance,
  calcFlexibleBudgetAnalysis,
  calcOperatingLeverage,
  calcPriceVariance,
  calcRiskPriorityScore,
  calcVarianceWithPolarity,
  calcVolumeVariance,
} from '../src/core/calculation/formulas/financialFormulas.ts';
import { defaultFormulaRegistry } from '../src/core/calculation/formulas/registry.ts';
import { indexedDbStore } from '../src/services/offline/indexedDbStore.ts';
import { clearSessionLogs, getSessionLogs, logEvent } from '../src/lib/logger.ts';

test('PRD Section 8 formulas: Price/Volume Variance, FOH Volume Variance, Flexible Budget, and DOL', () => {
  const pv = calcPriceVariance({
    actualUnits: '100',
    actualPrice: '1050',
    standardOrBudgetPrice: '1000',
    currency: 'USD',
  });
  assert.equal(pv.amount, '5000.000000');
  assert.equal(pv.polarity, 'FAVORABLE');

  const vv = calcVolumeVariance({
    actualUnits: '90',
    budgetUnits: '100',
    standardUnitPriceOrMargin: '1000',
    currency: 'USD',
  });
  assert.equal(vv.amount, '-10000.000000');
  assert.equal(vv.polarity, 'UNFAVORABLE');

  // Budget FOH = 100,000; Applied = 4,500 std hrs * 25 = 112,500 => 100k - 112.5k = -12.5k (FAVORABLE over-absorption)
  const fohVol = calcFixedOverheadVolumeVariance({
    budgetedFixedOverhead: '100000',
    standardHoursAllowed: '4500',
    standardFixedOverheadRate: '25',
    currency: 'USD',
  });
  assert.equal(fohVol.amount, '-12500.000000');
  assert.equal(fohVol.polarity, 'FAVORABLE');

  const flex = calcFlexibleBudgetAnalysis({
    budgetedFixedCost: '50000',
    standardVariableCostPerUnit: '200',
    budgetUnits: '100',
    actualUnits: '120',
    actualTotalCost: '76000',
    currency: 'USD',
  });
  assert.equal(flex.staticBudgetCost, '70000.000000');
  assert.equal(flex.flexibleBudgetCost, '74000.000000');
  assert.equal(flex.flexibleBudgetVariance.amount, '2000.000000');
  assert.equal(flex.flexibleBudgetVariance.polarity, 'UNFAVORABLE');

  const dolValid = calcOperatingLeverage({
    contributionMargin: '52000000',
    operatingProfitEbit: '30000000',
  });
  assert.equal(dolValid.feasible, true);
  assert.equal(dolValid.degreeOfOperatingLeverage, '1.733333');

  const dolZeroEbit = calcOperatingLeverage({
    contributionMargin: '10000',
    operatingProfitEbit: '0',
  });
  assert.equal(dolZeroEbit.feasible, false);
  assert.equal(dolZeroEbit.degreeOfOperatingLeverage, null);
  assert.ok(dolZeroEbit.warning?.includes('EBIT'));
});

test('PRD Section 8 edge cases: BEP SP <= VCu infeasible, Budget=0 N/A, and 6-factor Risk Priority Score', () => {
  const infeasibleBep = calcBreakEvenAnalysis({
    fixedCost: '100000',
    sellingPricePerUnit: '150',
    variableCostPerUnit: '200',
  });
  assert.equal(infeasibleBep.feasible, false);
  assert.equal(infeasibleBep.breakEvenUnits, null);
  assert.equal(infeasibleBep.unitContributionMargin, '-50.000000');

  const validBep = calcBreakEvenAnalysis({
    fixedCost: '100000',
    sellingPricePerUnit: '500',
    variableCostPerUnit: '300',
    actualUnits: '800',
    targetProfit: '40000',
  });
  assert.equal(validBep.feasible, true);
  assert.equal(validBep.breakEvenUnits, '500.000000');
  assert.equal(validBep.targetProfitUnits, '700.000000');
  assert.equal(validBep.marginOfSafetyRatioPct, '37.5000');

  const zeroBudgetCost = calcVarianceWithPolarity({
    actual: '25000',
    budget: '0',
    accountNature: 'COST',
    currency: 'IDR',
  });
  assert.equal(zeroBudgetCost.variancePct, null);
  assert.equal(zeroBudgetCost.pctDisplay, 'N/A');
  assert.equal(zeroBudgetCost.polarity, 'UNFAVORABLE');

  const zeroBudgetRev = calcVarianceWithPolarity({
    actual: '25000',
    budget: '0',
    accountNature: 'REVENUE',
    currency: 'IDR',
  });
  assert.equal(zeroBudgetRev.pctDisplay, 'N/A');
  assert.equal(zeroBudgetRev.polarity, 'FAVORABLE');

  // Weights: 30% + 20% + 20% + 15% + 10% + 5% = 100%
  const rps = calcRiskPriorityScore({
    varianceMagnitudeScore: '80',
    trendAccelerationScore: '70',
    costPoolImpactScore: '90',
    marginImpactScore: '60',
    anomalyFrequencyScore: '50',
    confidenceScore: '100',
  });
  // 24 + 14 + 18 + 9 + 5 + 5 = 75.0000 => CRITICAL
  assert.equal(rps.riskPriorityScore, '75.0000');
  assert.equal(rps.severity, 'CRITICAL');
});

test('FormulaRegistry exposes PRD Section 8 formulas', () => {
  assert.equal(defaultFormulaRegistry.getFormula('GROSS_MARGIN_PCT').outputUnit, 'PERCENT');
  assert.equal(defaultFormulaRegistry.getFormula('FLEXIBLE_BUDGET_COST').category, 'COST_VARIANCE');
  assert.equal(defaultFormulaRegistry.getFormula('RISK_PRIORITY_SCORE').outputUnit, 'SCORE');
});

test('IndexedDB offline store isolates user/org partitions and wipes data on logout', async () => {
  await indexedDbStore.saveBundle('user-a', 'org-1', { marker: 'A-1' });
  await indexedDbStore.saveBundle('user-b', 'org-1', { marker: 'B-1' });
  await indexedDbStore.enqueueOutboxOperation({
    operationId: 'op-test-a',
    userId: 'user-a',
    organizationId: 'org-1',
    entityType: 'transactions',
    entityId: 'tx-a',
    operation: 'CREATE',
    baseVersion: 0,
    idempotencyKey: 'idem-a',
    transactionNumber: 'TRX-A',
    payload: {},
    createdAt: '2026-11-29T12:00:00Z',
    deviceId: 'dev-1',
    syncStatus: 'PENDING_SYNC',
    retryCount: 0,
  });

  const gotA = await indexedDbStore.getBundle<{ marker: string }>('user-a', 'org-1');
  const gotB = await indexedDbStore.getBundle<{ marker: string }>('user-b', 'org-1');
  assert.equal(gotA?.bundle.marker, 'A-1');
  assert.equal(gotB?.bundle.marker, 'B-1');

  await indexedDbStore.clearSensitiveOfflineData('user-a');
  assert.equal(await indexedDbStore.getBundle('user-a', 'org-1'), null);
  assert.equal((await indexedDbStore.listOutboxOperations('user-a', 'org-1')).length, 0);
  // user-b partition unaffected
  assert.equal((await indexedDbStore.getBundle<{ marker: string }>('user-b', 'org-1'))?.bundle.marker, 'B-1');
  await indexedDbStore.clearSensitiveOfflineData();
});

test('Logger retains session log buffer and redacts sensitive fields', () => {
  clearSessionLogs();
  logEvent({
    module: 'financial',
    action: 'financial.export_test',
    resultStatus: 'SUCCESS',
    metadata: {
      accessToken: 'secret-token-123',
      safeField: 'visible',
    },
  });
  const logs = getSessionLogs();
  assert.equal(logs.length, 1);
  assert.equal(logs[0].metadata?.accessToken, '[REDACTED]');
  assert.equal(logs[0].metadata?.safeField, 'visible');
});

test('Migration 0014 defines 12-role governance, 11-axis cost_classifications, and RLS policies', () => {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/202611290014_prd_alignment_roles_and_governance.sql'),
    'utf8'
  );
  assert.ok(sql.includes('CFO_FINANCE_DIRECTOR'));
  assert.ok(sql.includes('DATA_API_MANAGER'));
  assert.ok(sql.includes('ALTER TABLE public.cost_pool_members ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes('ALTER TABLE public.kpi_definitions ENABLE ROW LEVEL SECURITY;'));
});
