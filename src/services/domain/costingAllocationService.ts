import { z } from 'zod';
import {
  allocateActivityBased,
  allocateDirect,
  allocateReciprocal,
  allocateStepDown,
  computeCostAggregation,
  computeJobCost,
  computeProcessCost,
  validateCostClassification,
} from '../../core/calculation/costing/costEngine.ts';
import { executeCalculationRun } from '../../core/calculation/engine/calculationRunner.ts';
import { reconcileAllocationToPool, reconcileDirectIndirectToTotal } from '../../core/calculation/reconciliation/reconciler.ts';
import type {
  ActivityPoolInput,
  AllocationReceiver,
  AllocationRunOutput,
  CalculationRunRecord,
  CostAggregationInput,
  CostClassificationAttributes,
  JobCostInput,
  ProcessCostInput,
  ReciprocalDepartmentPool,
  StepDownServicePool,
} from '../../core/calculation/types.ts';
import type { CurrencyCode } from '../../types/domain.ts';
import { assertAuthorized, NonNegativeDecimalStringSchema, validateInput, type ServiceContext } from './schemas.ts';

export const costingService = {
  validateClassification(ctx: ServiceContext, attrs: CostClassificationAttributes): CostClassificationAttributes {
    assertAuthorized(ctx, 'costing:read');
    validateCostClassification(attrs);
    return attrs;
  },

  aggregateCosts(ctx: ServiceContext, input: CostAggregationInput) {
    assertAuthorized(ctx, 'costing:read');
    const summary = computeCostAggregation(input);
    const recon = reconcileDirectIndirectToTotal(
      summary.directCost,
      summary.manufacturingOverhead,
      summary.totalCost
    );
    return { summary, reconciliation: recon };
  },

  calculateJobCost(ctx: ServiceContext, input: JobCostInput) {
    assertAuthorized(ctx, 'costing:calculate');
    return computeJobCost(input);
  },

  calculateProcessCost(ctx: ServiceContext, input: ProcessCostInput) {
    assertAuthorized(ctx, 'costing:calculate');
    return computeProcessCost(input);
  },
};

export const allocationService = {
  runDirectAllocation(
    ctx: ServiceContext,
    params: {
      periodId: string;
      poolId: string;
      poolAmount: string;
      currency: CurrencyCode;
      receivers: AllocationReceiver[];
      idempotencyKey: string;
      existingRuns?: Map<string, CalculationRunRecord<Record<string, unknown>>>;
    }
  ): CalculationRunRecord<Record<string, unknown>> {
    assertAuthorized(ctx, 'costing:calculate');
    return executeCalculationRun({
      organizationId: ctx.organizationId,
      periodId: params.periodId,
      calculationType: 'DIRECT_ALLOCATION',
      formulaCode: 'COST_ALLOCATION_DIRECT',
      formulaVersion: '1.0.0',
      fxVersionRef: 'FUNCTIONAL_BASE',
      assumptionVersionRef: 'DRIVER_ACTUAL',
      idempotencyKey: params.idempotencyKey,
      executedBy: ctx.userId,
      inputSnapshot: { ...params },
      existingRuns: params.existingRuns,
      compute: () => {
        const result: AllocationRunOutput = allocateDirect({
          poolId: params.poolId,
          poolAmount: params.poolAmount,
          currency: params.currency,
          receivers: params.receivers,
        });
        const poolRecon = reconcileAllocationToPool(
          result.totalPoolAmount,
          result.details.map((d) => d.allocatedAmount)
        );
        return {
          outputSummary: result as unknown as Record<string, unknown>,
          reconciliations: [poolRecon],
        };
      },
    });
  },

  runStepDownAllocation(
    ctx: ServiceContext,
    params: { currency: CurrencyCode; servicePools: StepDownServicePool[] }
  ) {
    assertAuthorized(ctx, 'costing:calculate');
    return allocateStepDown(params);
  },

  runReciprocalAllocation(
    ctx: ServiceContext,
    params: { currency: CurrencyCode; serviceDepartments: ReciprocalDepartmentPool[] }
  ) {
    assertAuthorized(ctx, 'costing:calculate');
    return allocateReciprocal(params);
  },

  runActivityBasedCosting(
    ctx: ServiceContext,
    params: { currency: CurrencyCode; activities: ActivityPoolInput[] }
  ) {
    assertAuthorized(ctx, 'costing:calculate');
    return allocateActivityBased(params);
  },
};

export const calculationService = {
  executeVersionedRun: executeCalculationRun,
};

export const budgetService = {
  prepareBudgetLine(
    ctx: ServiceContext,
    rawInput: {
      budgetVersionId: string;
      accountingPeriodId: string;
      accountId: string;
      costCenterId?: string | null;
      budgetAmount: string;
      currencyCode: string;
    }
  ) {
    assertAuthorized(ctx, 'planning:write');
    const validated = validateInput(
      z.object({
        budgetVersionId: z.string().uuid(),
        accountingPeriodId: z.string().uuid(),
        accountId: z.string().uuid(),
        costCenterId: z.string().uuid().nullable().optional(),
        budgetAmount: NonNegativeDecimalStringSchema,
        currencyCode: z.string().trim().length(3).transform((s) => s.toUpperCase()),
      }),
      rawInput
    );
    return {
      organization_id: ctx.organizationId,
      ...validated,
    };
  },
};
