import type Decimal from 'decimal.js';
import type { CurrencyCode } from '../../types/domain.ts';

export type FormulaCategory =
  | 'REVENUE_SALES'
  | 'COST_PROFITABILITY'
  | 'BREAK_EVEN'
  | 'WORKING_CAPITAL'
  | 'COST_VARIANCE'
  | 'PRODUCTIVITY_OPERATIONS'
  | 'MULTI_CURRENCY'
  | 'COST_ALLOCATION';

export type CurrencyBehavior =
  | 'MONETARY'
  | 'RATIO_PCT'
  | 'UNIT_RATE'
  | 'COUNT'
  | 'DAYS'
  | 'NONE';

export interface FormulaDefinitionEntry {
  formulaCode: string;
  version: string;
  name: string;
  description: string;
  category: FormulaCategory;
  expression: string;
  inputParameters: string[];
  outputUnit: string;
  currencyBehavior: CurrencyBehavior;
  effectiveDate: string;
  status: 'DRAFT' | 'ACTIVE' | 'DEPRECATED';
}

export type VariancePolarity = 'FAVORABLE' | 'UNFAVORABLE' | 'NEUTRAL';

export interface VarianceResult {
  amount: string;
  polarity: VariancePolarity;
  currency: CurrencyCode;
}

export interface CostClassificationAttributes {
  costCategory: string;
  directness: 'DIRECT' | 'INDIRECT';
  costBehavior: 'FIXED' | 'VARIABLE' | 'SEMI_VARIABLE' | 'STEP';
  controllability: 'CONTROLLABLE' | 'UNCONTROLLABLE';
  productPeriodType: 'PRODUCT' | 'PERIOD';
  operatingScope: 'OPERATING' | 'NON_OPERATING';
  recurrence: 'RECURRING' | 'NON_RECURRING';
  cashNature: 'CASH' | 'NON_CASH';
  expenditureNature: 'CAPITAL' | 'REVENUE';
  functionalScope?: 'MANUFACTURING' | 'NON_MANUFACTURING';
  measurementBasis?: 'STANDARD' | 'ACTUAL';
  traceabilityType?: 'TRACEABLE' | 'ALLOCATED';
  decisionRelevance?: 'RELEVANT' | 'IRRELEVANT';
  costCenterCode: string;
  costObjectCode: string;
  industryClassification: string;
  fixedComponentRatio?: string;
}

export interface CostAggregationInput {
  currency: CurrencyCode;
  directMaterial: Decimal.Value;
  directLabor: Decimal.Value;
  directExpenses: Decimal.Value;
  indirectMaterial: Decimal.Value;
  indirectLabor: Decimal.Value;
  otherManufacturingOverhead: Decimal.Value;
  unitsProduced?: Decimal.Value;
}

export interface CostAggregationResult {
  currency: CurrencyCode;
  directCost: string;
  manufacturingOverhead: string;
  primeCost: string;
  conversionCost: string;
  totalManufacturingCost: string;
  totalCost: string;
  costPerUnit: string | null;
}

export interface AllocationReceiver {
  receiverId: string;
  driverQuantity: Decimal.Value;
}

export interface AllocationDetailLine {
  sourcePoolId: string;
  receiverId: string;
  driverQuantity: string;
  allocationRate: string;
  allocatedAmount: string;
  stepOrder: number;
}

export interface AllocationRunOutput {
  method: 'DIRECT' | 'STEP_DOWN' | 'RECIPROCAL' | 'ABC';
  currency: CurrencyCode;
  totalPoolAmount: string;
  totalAllocatedAmount: string;
  reconciliationVariance: string;
  details: AllocationDetailLine[];
  receiverTotals: Record<string, string>;
}

export interface StepDownServicePool {
  poolId: string;
  poolAmount: Decimal.Value;
  sequence: number;
  receivers: AllocationReceiver[];
}

export interface ReciprocalDepartmentPool {
  departmentId: string;
  directPoolAmount: Decimal.Value;
  /** Share percentages or driver weights allocated to other service departments and final receivers */
  allocations: AllocationReceiver[];
}

export interface ActivityPoolInput {
  activityId: string;
  poolAmount: Decimal.Value;
  driverName: string;
  consumptions: AllocationReceiver[];
}

export interface JobCostInput {
  jobId: string;
  currency: CurrencyCode;
  directMaterial: Decimal.Value;
  directLabor: Decimal.Value;
  allocatedOverhead: Decimal.Value;
  completedUnits: Decimal.Value;
}

export interface ProcessCostInput {
  currency: CurrencyCode;
  method: 'WEIGHTED_AVERAGE' | 'FIFO';
  beginningWipUnits: Decimal.Value;
  beginningWipMaterialCost: Decimal.Value;
  beginningWipConversionCost: Decimal.Value;
  beginningWipConversionPct: Decimal.Value; // 0..1
  startedUnits: Decimal.Value;
  currentMaterialCost: Decimal.Value;
  currentConversionCost: Decimal.Value;
  completedUnits: Decimal.Value;
  endingWipUnits: Decimal.Value;
  endingWipConversionPct: Decimal.Value; // 0..1
  normalLossUnits?: Decimal.Value;
  abnormalLossUnits?: Decimal.Value;
}

export interface ProcessCostResult {
  method: 'WEIGHTED_AVERAGE' | 'FIFO';
  currency: CurrencyCode;
  equivalentUnitsMaterial: string;
  equivalentUnitsConversion: string;
  costPerEquivalentUnitMaterial: string;
  costPerEquivalentUnitConversion: string;
  totalCostPerEquivalentUnit: string;
  completedCost: string;
  endingWipCost: string;
  abnormalLossCost: string;
  totalAccountedCost: string;
}

export interface ReconciliationCheckResult {
  checkCode: string;
  description: string;
  expectedValue: string;
  actualValue: string;
  varianceValue: string;
  passed: boolean;
}

export interface CalculationRunRecord<TOutput = Record<string, unknown>> {
  runId: string;
  organizationId: string;
  periodId: string;
  calculationType: string;
  formulaCode: string;
  formulaVersion: string;
  fxVersionRef: string;
  assumptionVersionRef: string;
  idempotencyKey: string;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  startedAt: string;
  completedAt: string;
  executedBy: string;
  inputSnapshot: Record<string, unknown>;
  outputSummary: TOutput;
  reconciliations: ReconciliationCheckResult[];
  reconciliationPassed: boolean;
}
