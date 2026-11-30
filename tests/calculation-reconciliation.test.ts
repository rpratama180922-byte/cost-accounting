import test from 'node:test';
import assert from 'node:assert/strict';
import { FormulaRegistry } from '../src/core/calculation/formulas/registry.ts';
import { executeCalculationRun } from '../src/core/calculation/engine/calculationRunner.ts';
import {
  explainVarianceBetweenRuns,
  reconcileAllocationToPool,
  reconcileCostObjectsToAllocated,
  reconcileCurrencyConversion,
  reconcileDirectIndirectToTotal,
  reconcileLinesToTransaction,
} from '../src/core/calculation/reconciliation/reconciler.ts';
import type { CalculationRunRecord } from '../src/core/calculation/types.ts';

test('FormulaRegistry protects historical versions used in calculation runs', () => {
  const registry = new FormulaRegistry();
  const runs = new Map<string, CalculationRunRecord<Record<string, unknown>>>();

  const run1 = executeCalculationRun({
    organizationId: 'org-1',
    periodId: 'period-1',
    calculationType: 'GROSS_PROFIT_TEST',
    formulaCode: 'GROSS_PROFIT',
    formulaVersion: '1.0.0',
    fxVersionRef: 'FX-2026-11',
    assumptionVersionRef: 'ASM-V1',
    idempotencyKey: 'idem-001',
    executedBy: 'user-1',
    inputSnapshot: { netRevenue: '1000', cogs: '400' },
    registry,
    existingRuns: runs,
    compute: () => ({
      outputSummary: { grossProfit: '600.000000' },
      reconciliations: [reconcileDirectIndirectToTotal('400', '0', '400')],
    }),
  });

  assert.equal(run1.status, 'COMPLETED');
  assert.equal(run1.reconciliationPassed, true);

  // Idempotent replay returns exact same runId
  const replay = executeCalculationRun({
    organizationId: 'org-1',
    periodId: 'period-1',
    calculationType: 'GROSS_PROFIT_TEST',
    formulaCode: 'GROSS_PROFIT',
    formulaVersion: '1.0.0',
    fxVersionRef: 'FX-2026-11',
    assumptionVersionRef: 'ASM-V1',
    idempotencyKey: 'idem-001',
    executedBy: 'user-1',
    inputSnapshot: { netRevenue: '1000', cogs: '400' },
    registry,
    existingRuns: runs,
    compute: () => {
      throw new Error('Should not re-execute on duplicate idempotencyKey');
    },
  });
  assert.equal(replay.runId, run1.runId);

  // Attempting to overwrite used formula version 1.0.0 throws
  assert.throws(
    () =>
      registry.registerFormulaVersion({
        formulaCode: 'GROSS_PROFIT',
        version: '1.0.0',
        name: 'Tampered',
        description: 'Tampered',
        category: 'COST_PROFITABILITY',
        expression: '0',
        inputParameters: [],
        outputUnit: 'CURRENCY',
        currencyBehavior: 'MONETARY',
        effectiveDate: '2026-01-01',
        status: 'ACTIVE',
      }),
    /Immutable formula violation/
  );
});

test('All 6 reconciliation checks verify integrity and detect imbalances', () => {
  assert.equal(reconcileLinesToTransaction('1000', ['600', '400']).passed, true);
  assert.equal(reconcileLinesToTransaction('1000', ['600', '350']).passed, false);

  assert.equal(reconcileDirectIndirectToTotal('400', '100', '500').passed, true);
  assert.equal(reconcileAllocationToPool('1000', ['333.333333', '666.666667']).passed, true);
  assert.equal(reconcileCostObjectsToAllocated('1000', ['500', '500']).passed, true);
  assert.equal(reconcileCurrencyConversion('100', '16000', '1600000').passed, true);

  const delta = explainVarianceBetweenRuns({
    baselineRunTotal: '1000',
    currentRunTotal: '1250',
    attributedDrivers: { volume: '150', price: '100' },
  });
  assert.equal(delta.fullyExplained, true);
  assert.equal(delta.unexplainedResidual, '0.000000');
});
