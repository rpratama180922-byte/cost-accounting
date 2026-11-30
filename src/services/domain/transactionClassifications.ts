export type BaseTransactionType =
  | 'REVENUE'
  | 'PURCHASE'
  | 'EXPENSE'
  | 'PAYROLL'
  | 'INVENTORY'
  | 'PRODUCTION'
  | 'ASSET_ACQUISITION'
  | 'COST_ADJUSTMENT'
  | 'JOURNAL_IMPORT'
  | 'MANUAL_ADJUSTMENT';

export type ClassificationImpactDirection = 'INFLOW' | 'OUTFLOW' | 'ADJUSTMENT';
export type DefaultCostBehavior = 'FIXED' | 'VARIABLE' | 'SEMI_VARIABLE' | 'STEP';
export type DefaultDirectness = 'DIRECT' | 'INDIRECT';

export interface TransactionClassification {
  code: string;
  name: string;
  baseTransactionType: BaseTransactionType;
  impactDirection: ClassificationImpactDirection;
  defaultCostBehavior: DefaultCostBehavior;
  defaultDirectness: DefaultDirectness;
  recommendedDimensions: readonly string[];
  description: string;
  isSystem: boolean;
  isActive: boolean;
}

export const STANDARD_TRANSACTION_CLASSIFICATIONS: readonly TransactionClassification[] = [
  {
    code: 'REVENUE',
    name: 'Revenue',
    baseTransactionType: 'REVENUE',
    impactDirection: 'INFLOW',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'DIRECT',
    recommendedDimensions: ['customerId', 'productOrService', 'branchId'],
    description: 'Primary operating revenue from goods or services delivered.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'SALES_RETURN',
    name: 'Sales Return',
    baseTransactionType: 'REVENUE',
    impactDirection: 'ADJUSTMENT',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'DIRECT',
    recommendedDimensions: ['customerId', 'productOrService'],
    description: 'Customer returns and credit memo revenue reductions.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'DISCOUNT',
    name: 'Discount',
    baseTransactionType: 'REVENUE',
    impactDirection: 'ADJUSTMENT',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'DIRECT',
    recommendedDimensions: ['customerId'],
    description: 'Commercial trade, volume, and early-settlement discounts.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'DIRECT_MATERIAL_COST',
    name: 'Direct Material Cost',
    baseTransactionType: 'PURCHASE',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'DIRECT',
    recommendedDimensions: ['costCenterId', 'vendorId', 'productOrService'],
    description: 'Raw materials and components directly traceable to output.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'DIRECT_LABOR_COST',
    name: 'Direct Labor Cost',
    baseTransactionType: 'PAYROLL',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'DIRECT',
    recommendedDimensions: ['costCenterId', 'departmentId'],
    description: 'Direct production wages and billable service labor.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'MANUFACTURING_OVERHEAD',
    name: 'Manufacturing Overhead',
    baseTransactionType: 'PRODUCTION',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'SEMI_VARIABLE',
    defaultDirectness: 'INDIRECT',
    recommendedDimensions: ['costCenterId', 'branchId'],
    description: 'Plant utilities, supervision, depreciation, and indirect factory costs.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'OPERATING_EXPENSE',
    name: 'Operating Expense',
    baseTransactionType: 'EXPENSE',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'FIXED',
    defaultDirectness: 'INDIRECT',
    recommendedDimensions: ['costCenterId', 'departmentId'],
    description: 'Core operating expenses supporting daily business activities.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'ADMINISTRATIVE_EXPENSE',
    name: 'Administrative Expense',
    baseTransactionType: 'EXPENSE',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'FIXED',
    defaultDirectness: 'INDIRECT',
    recommendedDimensions: ['costCenterId', 'departmentId'],
    description: 'Corporate governance, finance, HR, legal, and back-office spend.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'MARKETING_EXPENSE',
    name: 'Marketing Expense',
    baseTransactionType: 'EXPENSE',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'INDIRECT',
    recommendedDimensions: ['costCenterId', 'projectId'],
    description: 'Demand generation, digital campaigns, and brand spend.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'SELLING_EXPENSE',
    name: 'Selling Expense',
    baseTransactionType: 'EXPENSE',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'DIRECT',
    recommendedDimensions: ['costCenterId', 'branchId'],
    description: 'Sales commissions, outbound freight, and order fulfillment.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'GENERAL_EXPENSE',
    name: 'General Expense',
    baseTransactionType: 'EXPENSE',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'FIXED',
    defaultDirectness: 'INDIRECT',
    recommendedDimensions: ['costCenterId'],
    description: 'Shared facility, office supplies, and general corporate costs.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'FINANCIAL_EXPENSE',
    name: 'Financial Expense',
    baseTransactionType: 'EXPENSE',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'FIXED',
    defaultDirectness: 'INDIRECT',
    recommendedDimensions: ['branchId'],
    description: 'Debt interest, bank fees, and treasury financing costs.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'TAX',
    name: 'Tax',
    baseTransactionType: 'EXPENSE',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'INDIRECT',
    recommendedDimensions: [],
    description: 'VAT, withholding obligations, and corporate tax assessments.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'CAPITAL_EXPENDITURE',
    name: 'Capital Expenditure',
    baseTransactionType: 'ASSET_ACQUISITION',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'FIXED',
    defaultDirectness: 'DIRECT',
    recommendedDimensions: ['costCenterId', 'projectId'],
    description: 'Long-lived fixed asset acquisitions and capital projects.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'INVENTORY_PURCHASE',
    name: 'Inventory Purchase',
    baseTransactionType: 'INVENTORY',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'DIRECT',
    recommendedDimensions: ['vendorId', 'costCenterId'],
    description: 'Merchandise and raw stock replenishment purchases.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'INVENTORY_ADJUSTMENT',
    name: 'Inventory Adjustment',
    baseTransactionType: 'INVENTORY',
    impactDirection: 'ADJUSTMENT',
    defaultCostBehavior: 'VARIABLE',
    defaultDirectness: 'DIRECT',
    recommendedDimensions: ['costCenterId'],
    description: 'Shrinkage, stock count variances, and valuation adjustments.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'OTHER_INCOME',
    name: 'Other Income',
    baseTransactionType: 'REVENUE',
    impactDirection: 'INFLOW',
    defaultCostBehavior: 'FIXED',
    defaultDirectness: 'INDIRECT',
    recommendedDimensions: [],
    description: 'Non-operating income, rebates, and ancillary receipts.',
    isSystem: true,
    isActive: true,
  },
  {
    code: 'OTHER_EXPENSE',
    name: 'Other Expense',
    baseTransactionType: 'EXPENSE',
    impactDirection: 'OUTFLOW',
    defaultCostBehavior: 'FIXED',
    defaultDirectness: 'INDIRECT',
    recommendedDimensions: [],
    description: 'Non-operating charges and miscellaneous losses.',
    isSystem: true,
    isActive: true,
  },
];

export function findTransactionClassification(
  code: string,
  customClassifications: readonly TransactionClassification[] = []
): TransactionClassification | undefined {
  const normalized = code.trim().toUpperCase();
  return (
    customClassifications.find((c) => c.code.toUpperCase() === normalized && c.isActive) ??
    STANDARD_TRANSACTION_CLASSIFICATIONS.find((c) => c.code === normalized)
  );
}

export function inferClassificationFromBaseType(baseType: BaseTransactionType): string {
  switch (baseType) {
    case 'REVENUE':
      return 'REVENUE';
    case 'PURCHASE':
      return 'DIRECT_MATERIAL_COST';
    case 'PAYROLL':
      return 'DIRECT_LABOR_COST';
    case 'PRODUCTION':
      return 'MANUFACTURING_OVERHEAD';
    case 'ASSET_ACQUISITION':
      return 'CAPITAL_EXPENDITURE';
    case 'INVENTORY':
      return 'INVENTORY_PURCHASE';
    case 'COST_ADJUSTMENT':
    case 'MANUAL_ADJUSTMENT':
      return 'INVENTORY_ADJUSTMENT';
    case 'JOURNAL_IMPORT':
    case 'EXPENSE':
    default:
      return 'OPERATING_EXPENSE';
  }
}
