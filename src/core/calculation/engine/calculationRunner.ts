import { generateRequestId, logEvent } from '../../../lib/logger.ts';
import { defaultFormulaRegistry, type FormulaRegistry } from '../formulas/registry.ts';
import type { CalculationRunRecord, ReconciliationCheckResult } from '../types.ts';

export interface ExecuteCalculationRunParams<TInput extends Record<string, unknown>, TOutput extends Record<string, unknown>> {
  organizationId: string;
  periodId: string;
  calculationType: string;
  formulaCode: string;
  formulaVersion?: string;
  fxVersionRef: string;
  assumptionVersionRef: string;
  idempotencyKey: string;
  executedBy: string;
  inputSnapshot: TInput;
  compute: (input: TInput) => {
    outputSummary: TOutput;
    reconciliations: ReconciliationCheckResult[];
  };
  registry?: FormulaRegistry;
  existingRuns?: Map<string, CalculationRunRecord<TOutput>>;
}

/**
 * Deterministic, idempotent calculation run executor.
 * Historical calculation runs are never overwritten; duplicate idempotencyKey returns cached run.
 */
export function executeCalculationRun<
  TInput extends Record<string, unknown>,
  TOutput extends Record<string, unknown>
>(params: ExecuteCalculationRunParams<TInput, TOutput>): CalculationRunRecord<TOutput> {
  const cacheKey = `${params.organizationId}:${params.idempotencyKey}`;
  if (params.existingRuns?.has(cacheKey)) {
    return params.existingRuns.get(cacheKey)!;
  }

  const registry = params.registry ?? defaultFormulaRegistry;
  const version = params.formulaVersion ?? '1.0.0';
  const formula = registry.getFormula(params.formulaCode, version);
  const startedAt = new Date().toISOString();
  const runId = generateRequestId();

  try {
    registry.markVersionUsedInRun(formula.formulaCode, formula.version);
    const { outputSummary, reconciliations } = params.compute(params.inputSnapshot);
    const reconciliationPassed = reconciliations.every((r) => r.passed);

    const record: CalculationRunRecord<TOutput> = {
      runId,
      organizationId: params.organizationId,
      periodId: params.periodId,
      calculationType: params.calculationType,
      formulaCode: formula.formulaCode,
      formulaVersion: formula.version,
      fxVersionRef: params.fxVersionRef,
      assumptionVersionRef: params.assumptionVersionRef,
      idempotencyKey: params.idempotencyKey,
      status: reconciliationPassed ? 'COMPLETED' : 'FAILED',
      startedAt,
      completedAt: new Date().toISOString(),
      executedBy: params.executedBy,
      inputSnapshot: structuredClone(params.inputSnapshot),
      outputSummary,
      reconciliations,
      reconciliationPassed,
    };

    params.existingRuns?.set(cacheKey, record);

    logEvent({
      userId: params.executedBy,
      organizationId: params.organizationId,
      module: 'calculation',
      action: `calculation.run.${params.calculationType}`,
      requestId: runId,
      resultStatus: reconciliationPassed ? 'SUCCESS' : 'FAILED',
      metadata: {
        formulaCode: formula.formulaCode,
        formulaVersion: formula.version,
        reconciliationPassed,
      },
    });

    return record;
  } catch (err) {
    logEvent({
      userId: params.executedBy,
      organizationId: params.organizationId,
      module: 'calculation',
      action: `calculation.run.${params.calculationType}`,
      requestId: runId,
      errorCode: 'CALC_RUN_FAILED',
      resultStatus: 'FAILED',
      metadata: {
        reason: err instanceof Error ? err.message : String(err),
      },
    });
    throw err;
  }
}
