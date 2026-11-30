import type { FormulaDefinitionEntry } from '../types.ts';

const SYSTEM_FORMULAS: readonly FormulaDefinitionEntry[] = [
  {
    formulaCode: 'NET_REVENUE',
    version: '1.0.0',
    name: 'Net Revenue',
    description: 'Gross Revenue minus Discounts, Returns, and Sales Allowances',
    category: 'REVENUE_SALES',
    expression: 'grossRevenue - discounts - returns - allowances',
    inputParameters: ['grossRevenue', 'discounts', 'returns', 'allowances'],
    outputUnit: 'CURRENCY',
    currencyBehavior: 'MONETARY',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'GROSS_PROFIT',
    version: '1.0.0',
    name: 'Gross Profit',
    description: 'Net Revenue minus Cost of Goods Sold',
    category: 'COST_PROFITABILITY',
    expression: 'netRevenue - cogs',
    inputParameters: ['netRevenue', 'cogs'],
    outputUnit: 'CURRENCY',
    currencyBehavior: 'MONETARY',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'CONTRIBUTION_MARGIN',
    version: '1.0.0',
    name: 'Contribution Margin',
    description: 'Revenue minus Total Variable Costs',
    category: 'COST_PROFITABILITY',
    expression: 'revenue - variableCost',
    inputParameters: ['revenue', 'variableCost'],
    outputUnit: 'CURRENCY',
    currencyBehavior: 'MONETARY',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'BEP_UNITS',
    version: '1.0.0',
    name: 'Break-Even Point (Units)',
    description: 'Fixed Cost divided by Unit Contribution Margin',
    category: 'BREAK_EVEN',
    expression: 'fixedCost / (sellingPricePerUnit - variableCostPerUnit)',
    inputParameters: ['fixedCost', 'sellingPricePerUnit', 'variableCostPerUnit'],
    outputUnit: 'UNITS',
    currencyBehavior: 'COUNT',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'CASH_CONVERSION_CYCLE',
    version: '1.0.0',
    name: 'Cash Conversion Cycle',
    description: 'DSO + DIO - DPO using explicit period days',
    category: 'WORKING_CAPITAL',
    expression: 'dso + dio - dpo',
    inputParameters: ['dso', 'dio', 'dpo'],
    outputUnit: 'DAYS',
    currencyBehavior: 'DAYS',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'COST_ALLOCATION_DIRECT',
    version: '1.0.0',
    name: 'Direct Cost Allocation',
    description: 'Allocates cost pool directly to cost objects using driver share',
    category: 'COST_ALLOCATION',
    expression: '(poolAmount / totalDriver) * objectDriver',
    inputParameters: ['poolAmount', 'receivers'],
    outputUnit: 'CURRENCY',
    currencyBehavior: 'MONETARY',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'COST_ALLOCATION_RECIPROCAL',
    version: '1.0.0',
    name: 'Reciprocal Cost Allocation',
    description: 'Solves simultaneous linear service equations for mutual cost pools',
    category: 'COST_ALLOCATION',
    expression: 'solve(I - S) * directPools',
    inputParameters: ['departments'],
    outputUnit: 'CURRENCY',
    currencyBehavior: 'MONETARY',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'OEE_PCT',
    version: '1.0.0',
    name: 'Overall Equipment Effectiveness',
    description: 'Availability * Performance * Quality',
    category: 'PRODUCTIVITY_OPERATIONS',
    expression: 'availability * performance * quality * 100',
    inputParameters: ['availability', 'performance', 'quality'],
    outputUnit: 'PERCENT',
    currencyBehavior: 'RATIO_PCT',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'GROSS_MARGIN_PCT',
    version: '1.0.0',
    name: 'Gross Margin Percentage',
    description: '(Gross Profit / Net Revenue) * 100',
    category: 'COST_PROFITABILITY',
    expression: '(grossProfit / netRevenue) * 100',
    inputParameters: ['grossProfit', 'netRevenue'],
    outputUnit: 'PERCENT',
    currencyBehavior: 'RATIO_PCT',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'OPERATING_PROFIT',
    version: '1.0.0',
    name: 'Operating Profit (EBIT)',
    description: 'Gross Profit minus Operating Expenses',
    category: 'COST_PROFITABILITY',
    expression: 'grossProfit - operatingExpenses',
    inputParameters: ['grossProfit', 'operatingExpenses'],
    outputUnit: 'CURRENCY',
    currencyBehavior: 'MONETARY',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'OPERATING_LEVERAGE',
    version: '1.0.0',
    name: 'Degree of Operating Leverage',
    description: 'Contribution Margin divided by EBIT (undefined when EBIT <= 0)',
    category: 'COST_PROFITABILITY',
    expression: 'contributionMargin / operatingProfitEbit',
    inputParameters: ['contributionMargin', 'operatingProfitEbit'],
    outputUnit: 'RATIO',
    currencyBehavior: 'UNIT_RATE',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'COST_RATIO_PCT',
    version: '1.0.0',
    name: 'Cost Ratio Percentage',
    description: '(Total Cost / Net Revenue) * 100',
    category: 'COST_PROFITABILITY',
    expression: '(totalCost / netRevenue) * 100',
    inputParameters: ['totalCost', 'netRevenue'],
    outputUnit: 'PERCENT',
    currencyBehavior: 'RATIO_PCT',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'FLEXIBLE_BUDGET_COST',
    version: '1.0.0',
    name: 'Flexible Budget Cost Allowance',
    description: 'Budgeted Fixed Cost + (Standard Variable Cost per Unit * Actual Output Units)',
    category: 'COST_VARIANCE',
    expression: 'budgetedFixedCost + (standardVariableCostPerUnit * actualUnits)',
    inputParameters: ['budgetedFixedCost', 'standardVariableCostPerUnit', 'actualUnits'],
    outputUnit: 'CURRENCY',
    currencyBehavior: 'MONETARY',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'FOH_VOLUME_VARIANCE',
    version: '1.0.0',
    name: 'Fixed Overhead Volume Variance',
    description: 'Budgeted Fixed Overhead minus Applied Fixed Overhead at Standard Hours',
    category: 'COST_VARIANCE',
    expression: 'budgetedFixedOverhead - (standardHoursAllowed * standardFixedOverheadRate)',
    inputParameters: ['budgetedFixedOverhead', 'standardHoursAllowed', 'standardFixedOverheadRate'],
    outputUnit: 'CURRENCY',
    currencyBehavior: 'MONETARY',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
  {
    formulaCode: 'RISK_PRIORITY_SCORE',
    version: '1.0.0',
    name: 'Risk Priority Score (RPS)',
    description: 'Weighted 6-factor anomaly and financial risk index (30/20/20/15/10/5)',
    category: 'COST_PROFITABILITY',
    expression: 'variance*0.30 + trend*0.20 + poolImpact*0.20 + marginImpact*0.15 + anomalyFreq*0.10 + confidence*0.05',
    inputParameters: [
      'varianceMagnitudeScore',
      'trendAccelerationScore',
      'costPoolImpactScore',
      'marginImpactScore',
      'anomalyFrequencyScore',
      'confidenceScore',
    ],
    outputUnit: 'SCORE',
    currencyBehavior: 'RATIO_PCT',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
  },
];

export class FormulaRegistry {
  private readonly store = new Map<string, FormulaDefinitionEntry>();
  private readonly lockedVersions = new Set<string>();

  constructor(initial: readonly FormulaDefinitionEntry[] = SYSTEM_FORMULAS) {
    for (const entry of initial) {
      this.store.set(this.key(entry.formulaCode, entry.version), { ...entry });
    }
  }

  private key(code: string, version: string): string {
    return `${code.toUpperCase()}@${version}`;
  }

  public getFormula(formulaCode: string, version: string = '1.0.0'): FormulaDefinitionEntry {
    const found = this.store.get(this.key(formulaCode, version));
    if (!found) {
      throw new Error(`Formula ${formulaCode}@${version} is not registered.`);
    }
    return { ...found };
  }

  public listFormulas(): FormulaDefinitionEntry[] {
    return Array.from(this.store.values()).map((f) => ({ ...f }));
  }

  public markVersionUsedInRun(formulaCode: string, version: string): void {
    this.getFormula(formulaCode, version);
    this.lockedVersions.add(this.key(formulaCode, version));
  }

  public registerFormulaVersion(entry: FormulaDefinitionEntry): FormulaDefinitionEntry {
    const k = this.key(entry.formulaCode, entry.version);
    if (this.store.has(k)) {
      if (this.lockedVersions.has(k)) {
        throw new Error(
          `Immutable formula violation: ${k} has already been used in historical calculation runs. Publish a new version instead.`
        );
      }
      throw new Error(`Formula version ${k} already exists. Create a new version tag.`);
    }
    const copy: FormulaDefinitionEntry = {
      ...entry,
      formulaCode: entry.formulaCode.toUpperCase(),
    };
    this.store.set(k, copy);
    return { ...copy };
  }
}

export const defaultFormulaRegistry = new FormulaRegistry();
