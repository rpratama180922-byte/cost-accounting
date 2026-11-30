import Decimal from 'decimal.js';
import type { CurrencyCode } from '../../../types/domain.ts';
import {
  assertNonNegative,
  assertPositive,
  d,
  roundAmount,
  roundForCurrencyDisplay,
  roundPercentage,
  roundRate,
  safeDivide,
  sumDecimals,
} from '../precision.ts';
import type { VariancePolarity, VarianceResult } from '../types.ts';

function pct(numerator: Decimal.Value, denominator: Decimal.Value, label: string): string {
  const ratio = safeDivide(numerator, denominator, label).times(100);
  return roundPercentage(ratio);
}

// =============================================================================
// A. Revenue & Sales
// =============================================================================
export function calcGrossRevenue(salesAmounts: readonly Decimal.Value[]): string {
  salesAmounts.forEach((v, idx) => assertNonNegative(v, `Sale line #${idx + 1}`));
  return roundAmount(sumDecimals(salesAmounts));
}

export function calcNetRevenue(params: {
  grossRevenue: Decimal.Value;
  discounts?: Decimal.Value;
  returns?: Decimal.Value;
  allowances?: Decimal.Value;
}): string {
  const gross = assertNonNegative(params.grossRevenue, 'Gross Revenue');
  const disc = assertNonNegative(params.discounts ?? 0, 'Discounts');
  const ret = assertNonNegative(params.returns ?? 0, 'Returns');
  const allow = assertNonNegative(params.allowances ?? 0, 'Sales Allowances');
  return roundAmount(gross.minus(disc).minus(ret).minus(allow));
}

export function calcRevenueGrowthPct(currentRevenue: Decimal.Value, previousRevenue: Decimal.Value): string {
  const curr = d(currentRevenue);
  const prev = assertPositive(previousRevenue, 'Previous Revenue');
  return pct(curr.minus(prev), prev, 'Previous Revenue');
}

export function calcAverageSellingPrice(netRevenue: Decimal.Value, unitsSold: Decimal.Value): string {
  assertPositive(unitsSold, 'Units Sold');
  return roundAmount(safeDivide(netRevenue, unitsSold, 'Units Sold'));
}

export function calcRevenuePerCustomer(netRevenue: Decimal.Value, customerCount: Decimal.Value): string {
  assertPositive(customerCount, 'Number of Customers');
  return roundAmount(safeDivide(netRevenue, customerCount, 'Number of Customers'));
}

export function calcSalesMixPct(segmentRevenue: Decimal.Value, totalRevenue: Decimal.Value): string {
  assertPositive(totalRevenue, 'Total Revenue');
  return pct(assertNonNegative(segmentRevenue, 'Segment Revenue'), totalRevenue, 'Total Revenue');
}

export function calcBudgetAchievementPct(actualValue: Decimal.Value, budgetValue: Decimal.Value): string {
  assertPositive(budgetValue, 'Budget Value');
  return pct(actualValue, budgetValue, 'Budget Value');
}

// =============================================================================
// B. Cost & Profitability
// =============================================================================
export function calcTotalCost(directCost: Decimal.Value, indirectCost: Decimal.Value): string {
  return roundAmount(
    assertNonNegative(directCost, 'Direct Cost').plus(assertNonNegative(indirectCost, 'Indirect Cost'))
  );
}

export function calcCostRatioPct(totalCost: Decimal.Value, netRevenue: Decimal.Value): string {
  assertPositive(netRevenue, 'Net Revenue');
  return pct(totalCost, netRevenue, 'Net Revenue');
}

export function calcGrossProfit(netRevenue: Decimal.Value, cogs: Decimal.Value): string {
  return roundAmount(d(netRevenue).minus(assertNonNegative(cogs, 'Cost of Goods Sold')));
}

export function calcGrossMarginPct(grossProfit: Decimal.Value, netRevenue: Decimal.Value): string {
  assertPositive(netRevenue, 'Net Revenue');
  return pct(grossProfit, netRevenue, 'Net Revenue');
}

export function calcContributionMargin(revenue: Decimal.Value, variableCost: Decimal.Value): string {
  return roundAmount(d(revenue).minus(assertNonNegative(variableCost, 'Variable Cost')));
}

export function calcContributionMarginRatioPct(
  contributionMargin: Decimal.Value,
  revenue: Decimal.Value
): string {
  assertPositive(revenue, 'Revenue');
  return pct(contributionMargin, revenue, 'Revenue');
}

export function calcEbitda(params: {
  ebit: Decimal.Value;
  depreciation: Decimal.Value;
  amortization: Decimal.Value;
}): string {
  return roundAmount(
    d(params.ebit)
      .plus(assertNonNegative(params.depreciation, 'Depreciation'))
      .plus(assertNonNegative(params.amortization, 'Amortization'))
  );
}

export function calcOperatingProfit(grossProfit: Decimal.Value, operatingExpenses: Decimal.Value): string {
  return roundAmount(d(grossProfit).minus(assertNonNegative(operatingExpenses, 'Operating Expenses')));
}

export function calcNetProfit(totalIncome: Decimal.Value, totalExpenses: Decimal.Value): string {
  return roundAmount(d(totalIncome).minus(assertNonNegative(totalExpenses, 'Total Expenses')));
}

export function calcNetProfitMarginPct(netProfit: Decimal.Value, netRevenue: Decimal.Value): string {
  assertPositive(netRevenue, 'Net Revenue');
  return pct(netProfit, netRevenue, 'Net Revenue');
}

export function calcCostPerUnit(totalCost: Decimal.Value, unitsProduced: Decimal.Value): string {
  assertPositive(unitsProduced, 'Units Produced');
  return roundAmount(safeDivide(totalCost, unitsProduced, 'Units Produced'));
}

export function calcCostPerOrder(totalCost: Decimal.Value, orderCount: Decimal.Value): string {
  assertPositive(orderCount, 'Number of Orders');
  return roundAmount(safeDivide(totalCost, orderCount, 'Number of Orders'));
}

export function calcCostPerCustomer(totalCost: Decimal.Value, customerCount: Decimal.Value): string {
  assertPositive(customerCount, 'Number of Customers');
  return roundAmount(safeDivide(totalCost, customerCount, 'Number of Customers'));
}

// =============================================================================
// C. Break-Even Analysis
// =============================================================================
export function calcBepUnits(params: {
  fixedCost: Decimal.Value;
  sellingPricePerUnit: Decimal.Value;
  variableCostPerUnit: Decimal.Value;
}): string {
  const fixed = assertNonNegative(params.fixedCost, 'Fixed Cost');
  const unitCm = d(params.sellingPricePerUnit).minus(d(params.variableCostPerUnit));
  if (unitCm.lte(0)) {
    throw new Error('Unit contribution margin must be strictly positive for normal break-even analysis.');
  }
  return roundAmount(fixed.dividedBy(unitCm));
}

export function calcBepRevenue(params: {
  fixedCost: Decimal.Value;
  contributionMarginRatioDecimal: Decimal.Value; // e.g., 0.40 for 40%
}): string {
  const fixed = assertNonNegative(params.fixedCost, 'Fixed Cost');
  const cmRatio = assertPositive(params.contributionMarginRatioDecimal, 'Contribution Margin Ratio');
  return roundAmount(fixed.dividedBy(cmRatio));
}

export function calcTargetProfitUnits(params: {
  fixedCost: Decimal.Value;
  targetProfit: Decimal.Value;
  sellingPricePerUnit: Decimal.Value;
  variableCostPerUnit: Decimal.Value;
}): string {
  const fixed = assertNonNegative(params.fixedCost, 'Fixed Cost');
  const target = assertNonNegative(params.targetProfit, 'Target Profit');
  const unitCm = d(params.sellingPricePerUnit).minus(d(params.variableCostPerUnit));
  if (unitCm.lte(0)) {
    throw new Error('Unit contribution margin must be strictly positive for target profit volume.');
  }
  return roundAmount(fixed.plus(target).dividedBy(unitCm));
}

export function calcMarginOfSafety(actualSales: Decimal.Value, bepSales: Decimal.Value): string {
  return roundAmount(d(actualSales).minus(assertNonNegative(bepSales, 'BEP Sales')));
}

export function calcMarginOfSafetyRatioPct(actualSales: Decimal.Value, bepSales: Decimal.Value): string {
  const actual = assertPositive(actualSales, 'Actual Sales');
  const mos = actual.minus(assertNonNegative(bepSales, 'BEP Sales'));
  return pct(mos, actual, 'Actual Sales');
}

// =============================================================================
// D. Working Capital (Explicit configurable period days)
// =============================================================================
export function calcCurrentRatio(currentAssets: Decimal.Value, currentLiabilities: Decimal.Value): string {
  assertPositive(currentLiabilities, 'Current Liabilities');
  return roundAmount(safeDivide(currentAssets, currentLiabilities, 'Current Liabilities'));
}

export function calcQuickRatio(params: {
  currentAssets: Decimal.Value;
  inventory: Decimal.Value;
  prepaidExpenses: Decimal.Value;
  currentLiabilities: Decimal.Value;
}): string {
  assertPositive(params.currentLiabilities, 'Current Liabilities');
  const quickAssets = d(params.currentAssets)
    .minus(assertNonNegative(params.inventory, 'Inventory'))
    .minus(assertNonNegative(params.prepaidExpenses, 'Prepaid Expenses'));
  return roundAmount(safeDivide(quickAssets, params.currentLiabilities, 'Current Liabilities'));
}

export function calcNetWorkingCapital(currentAssets: Decimal.Value, currentLiabilities: Decimal.Value): string {
  return roundAmount(d(currentAssets).minus(d(currentLiabilities)));
}

export function calcDso(params: {
  averageAccountsReceivable: Decimal.Value;
  netCreditSales: Decimal.Value;
  periodDays: Decimal.Value;
}): string {
  const days = assertPositive(params.periodDays, 'Period Days');
  assertPositive(params.netCreditSales, 'Net Credit Sales');
  return roundAmount(safeDivide(params.averageAccountsReceivable, params.netCreditSales, 'Net Credit Sales').times(days));
}

export function calcDio(params: {
  averageInventory: Decimal.Value;
  cogs: Decimal.Value;
  periodDays: Decimal.Value;
}): string {
  const days = assertPositive(params.periodDays, 'Period Days');
  assertPositive(params.cogs, 'Cost of Goods Sold');
  return roundAmount(safeDivide(params.averageInventory, params.cogs, 'Cost of Goods Sold').times(days));
}

export function calcDpo(params: {
  averageAccountsPayable: Decimal.Value;
  creditPurchases: Decimal.Value;
  periodDays: Decimal.Value;
}): string {
  const days = assertPositive(params.periodDays, 'Period Days');
  assertPositive(params.creditPurchases, 'Credit Purchases');
  return roundAmount(safeDivide(params.averageAccountsPayable, params.creditPurchases, 'Credit Purchases').times(days));
}

export function calcCashConversionCycle(dso: Decimal.Value, dio: Decimal.Value, dpo: Decimal.Value): string {
  return roundAmount(d(dso).plus(d(dio)).minus(d(dpo)));
}

// =============================================================================
// E. Cost Variances
// Sign Convention (Consistent across all cost variances):
//   Variance = Actual Cost - Standard Cost
//   Negative (< 0) => FAVORABLE (Actual cost < Standard cost)
//   Positive (> 0) => UNFAVORABLE (Actual cost > Standard cost)
// =============================================================================
function buildCostVariance(variance: Decimal, currency: CurrencyCode): VarianceResult {
  let polarity: VariancePolarity = 'NEUTRAL';
  if (variance.lt(0)) polarity = 'FAVORABLE';
  else if (variance.gt(0)) polarity = 'UNFAVORABLE';

  return {
    amount: roundAmount(variance),
    polarity,
    currency,
  };
}

export function calcMaterialPriceVariance(params: {
  actualQuantity: Decimal.Value;
  actualPrice: Decimal.Value;
  standardPrice: Decimal.Value;
  currency: CurrencyCode;
}): VarianceResult {
  const aq = assertNonNegative(params.actualQuantity, 'Actual Quantity');
  const diff = d(params.actualPrice).minus(d(params.standardPrice));
  return buildCostVariance(aq.times(diff), params.currency);
}

export function calcMaterialUsageVariance(params: {
  standardPrice: Decimal.Value;
  actualQuantity: Decimal.Value;
  standardQuantity: Decimal.Value;
  currency: CurrencyCode;
}): VarianceResult {
  const sp = assertNonNegative(params.standardPrice, 'Standard Price');
  const diff = d(params.actualQuantity).minus(d(params.standardQuantity));
  return buildCostVariance(sp.times(diff), params.currency);
}

export function calcLaborRateVariance(params: {
  actualHours: Decimal.Value;
  actualRate: Decimal.Value;
  standardRate: Decimal.Value;
  currency: CurrencyCode;
}): VarianceResult {
  const ah = assertNonNegative(params.actualHours, 'Actual Hours');
  const diff = d(params.actualRate).minus(d(params.standardRate));
  return buildCostVariance(ah.times(diff), params.currency);
}

export function calcLaborEfficiencyVariance(params: {
  standardRate: Decimal.Value;
  actualHours: Decimal.Value;
  standardHours: Decimal.Value;
  currency: CurrencyCode;
}): VarianceResult {
  const sr = assertNonNegative(params.standardRate, 'Standard Rate');
  const diff = d(params.actualHours).minus(d(params.standardHours));
  return buildCostVariance(sr.times(diff), params.currency);
}

export function calcVariableOverheadSpendingVariance(params: {
  actualVariableOverhead: Decimal.Value;
  actualHours: Decimal.Value;
  standardVariableOverheadRate: Decimal.Value;
  currency: CurrencyCode;
}): VarianceResult {
  const actual = assertNonNegative(params.actualVariableOverhead, 'Actual Variable Overhead');
  const applied = assertNonNegative(params.actualHours, 'Actual Hours').times(
    assertNonNegative(params.standardVariableOverheadRate, 'Standard Variable Overhead Rate')
  );
  return buildCostVariance(actual.minus(applied), params.currency);
}

export function calcFixedOverheadSpendingVariance(params: {
  actualFixedOverhead: Decimal.Value;
  budgetedFixedOverhead: Decimal.Value;
  currency: CurrencyCode;
}): VarianceResult {
  const actual = assertNonNegative(params.actualFixedOverhead, 'Actual Fixed Overhead');
  const budgeted = assertNonNegative(params.budgetedFixedOverhead, 'Budgeted Fixed Overhead');
  return buildCostVariance(actual.minus(budgeted), params.currency);
}

// =============================================================================
// F. Productivity & Operations
// =============================================================================
export function calcLaborProductivity(outputUnits: Decimal.Value, laborHours: Decimal.Value): string {
  assertPositive(laborHours, 'Labor Hours');
  return roundAmount(safeDivide(assertNonNegative(outputUnits, 'Output'), laborHours, 'Labor Hours'));
}

export function calcMachineProductivity(outputUnits: Decimal.Value, machineHours: Decimal.Value): string {
  assertPositive(machineHours, 'Machine Hours');
  return roundAmount(safeDivide(assertNonNegative(outputUnits, 'Output'), machineHours, 'Machine Hours'));
}

export function calcCapacityUtilizationPct(actualOutput: Decimal.Value, availableCapacity: Decimal.Value): string {
  assertPositive(availableCapacity, 'Available Capacity');
  return pct(assertNonNegative(actualOutput, 'Actual Output'), availableCapacity, 'Available Capacity');
}

export function calcYieldPct(goodOutput: Decimal.Value, totalInput: Decimal.Value): string {
  assertPositive(totalInput, 'Total Input');
  return pct(assertNonNegative(goodOutput, 'Good Output'), totalInput, 'Total Input');
}

export function calcScrapRatePct(scrapQuantity: Decimal.Value, totalInput: Decimal.Value): string {
  assertPositive(totalInput, 'Total Input');
  return pct(assertNonNegative(scrapQuantity, 'Scrap Quantity'), totalInput, 'Total Input');
}

export function calcDefectRatePct(defectiveUnits: Decimal.Value, totalUnits: Decimal.Value): string {
  assertPositive(totalUnits, 'Total Units');
  return pct(assertNonNegative(defectiveUnits, 'Defective Units'), totalUnits, 'Total Units');
}

export function calcWasteRatePct(wasteQuantity: Decimal.Value, totalInput: Decimal.Value): string {
  assertPositive(totalInput, 'Total Input');
  return pct(assertNonNegative(wasteQuantity, 'Waste Quantity'), totalInput, 'Total Input');
}

export function calcOeePct(params: {
  availabilityRatio: Decimal.Value; // 0..1
  performanceRatio: Decimal.Value;  // 0..1
  qualityRatio: Decimal.Value;      // 0..1
}): string {
  const a = assertNonNegative(params.availabilityRatio, 'Availability');
  const p = assertNonNegative(params.performanceRatio, 'Performance');
  const q = assertNonNegative(params.qualityRatio, 'Quality');
  if (a.gt(1) || p.gt(1) || q.gt(1)) {
    throw new Error('OEE component ratios (availability, performance, quality) must be <= 1.0.');
  }
  return roundPercentage(a.times(p).times(q).times(100));
}

// =============================================================================
// G. Multi-Currency & FX Gain/Loss
// =============================================================================
export function calcFunctionalCurrencyAmount(params: {
  originalAmount: Decimal.Value;
  originalCurrency: CurrencyCode;
  fxRate: Decimal.Value;
  functionalCurrency: CurrencyCode;
}): {
  originalAmount: string;
  originalCurrency: CurrencyCode;
  fxRate: string;
  functionalAmount: string;
  functionalDisplayAmount: string;
  functionalCurrency: CurrencyCode;
} {
  const orig = assertNonNegative(params.originalAmount, 'Original Amount');
  const rate = assertPositive(params.fxRate, 'FX Rate');
  const functional = orig.times(rate);
  return {
    originalAmount: roundAmount(orig),
    originalCurrency: params.originalCurrency.toUpperCase(),
    fxRate: roundRate(rate),
    functionalAmount: roundAmount(functional),
    functionalDisplayAmount: roundForCurrencyDisplay(functional, params.functionalCurrency),
    functionalCurrency: params.functionalCurrency.toUpperCase(),
  };
}

export function calcRealizedFxGainLoss(params: {
  settlementFunctionalAmount: Decimal.Value;
  initialRecognitionFunctionalAmount: Decimal.Value;
  functionalCurrency: CurrencyCode;
}): { gainLossAmount: string; currency: CurrencyCode; isGain: boolean } {
  const diff = d(params.settlementFunctionalAmount).minus(d(params.initialRecognitionFunctionalAmount));
  return {
    gainLossAmount: roundAmount(diff),
    currency: params.functionalCurrency.toUpperCase(),
    isGain: diff.gt(0),
  };
}

export function calcUnrealizedFxGainLoss(params: {
  closingFunctionalAmount: Decimal.Value;
  carryingFunctionalAmount: Decimal.Value;
  functionalCurrency: CurrencyCode;
}): { gainLossAmount: string; currency: CurrencyCode; isGain: boolean } {
  const diff = d(params.closingFunctionalAmount).minus(d(params.carryingFunctionalAmount));
  return {
    gainLossAmount: roundAmount(diff),
    currency: params.functionalCurrency.toUpperCase(),
    isGain: diff.gt(0),
  };
}

// =============================================================================
// H. PRD Section 8 Extensions (Flexible Budget, Revenue/FOH Variances, DOL, Safe BEP, RPS)
// =============================================================================
export function calcPriceVariance(params: {
  actualUnits: Decimal.Value;
  actualPrice: Decimal.Value;
  standardOrBudgetPrice: Decimal.Value;
  currency: CurrencyCode;
}): VarianceResult {
  const units = assertNonNegative(params.actualUnits, 'Actual Units');
  const diff = d(params.actualPrice).minus(d(params.standardOrBudgetPrice));
  const variance = units.times(diff);
  const polarity: VariancePolarity = variance.gt(0)
    ? 'FAVORABLE'
    : variance.lt(0)
      ? 'UNFAVORABLE'
      : 'NEUTRAL';
  return {
    amount: roundAmount(variance),
    polarity,
    currency: params.currency,
  };
}

export function calcVolumeVariance(params: {
  actualUnits: Decimal.Value;
  budgetUnits: Decimal.Value;
  standardUnitPriceOrMargin: Decimal.Value;
  currency: CurrencyCode;
}): VarianceResult {
  const diffUnits = d(params.actualUnits).minus(d(params.budgetUnits));
  const variance = diffUnits.times(d(params.standardUnitPriceOrMargin));
  const polarity: VariancePolarity = variance.gt(0)
    ? 'FAVORABLE'
    : variance.lt(0)
      ? 'UNFAVORABLE'
      : 'NEUTRAL';
  return {
    amount: roundAmount(variance),
    polarity,
    currency: params.currency,
  };
}

export function calcFixedOverheadVolumeVariance(params: {
  budgetedFixedOverhead: Decimal.Value;
  standardHoursAllowed: Decimal.Value;
  standardFixedOverheadRate: Decimal.Value;
  currency: CurrencyCode;
}): VarianceResult {
  const budgeted = assertNonNegative(params.budgetedFixedOverhead, 'Budgeted Fixed Overhead');
  const applied = assertNonNegative(params.standardHoursAllowed, 'Standard Hours Allowed').times(
    assertNonNegative(params.standardFixedOverheadRate, 'Standard Fixed Overhead Rate')
  );
  // Applied > Budgeted => over-absorbed (FAVORABLE => negative cost variance by engine convention)
  return buildCostVariance(budgeted.minus(applied), params.currency);
}

export function calcFlexibleBudgetAnalysis(params: {
  budgetedFixedCost: Decimal.Value;
  standardVariableCostPerUnit: Decimal.Value;
  budgetUnits: Decimal.Value;
  actualUnits: Decimal.Value;
  actualTotalCost: Decimal.Value;
  currency: CurrencyCode;
}): {
  staticBudgetCost: string;
  flexibleBudgetCost: string;
  flexibleBudgetVariance: VarianceResult;
  salesVolumeCostVariance: VarianceResult;
  totalStaticVariance: VarianceResult;
  currency: CurrencyCode;
} {
  const fixed = assertNonNegative(params.budgetedFixedCost, 'Budgeted Fixed Cost');
  const vcu = assertNonNegative(params.standardVariableCostPerUnit, 'Standard Variable Cost / Unit');
  const budUnits = assertNonNegative(params.budgetUnits, 'Budget Units');
  const actUnits = assertNonNegative(params.actualUnits, 'Actual Units');
  const actCost = assertNonNegative(params.actualTotalCost, 'Actual Total Cost');

  const staticBudget = fixed.plus(vcu.times(budUnits));
  const flexBudget = fixed.plus(vcu.times(actUnits));
  const flexVariance = actCost.minus(flexBudget);
  const volumeVariance = flexBudget.minus(staticBudget);
  const totalStaticVar = actCost.minus(staticBudget);

  return {
    staticBudgetCost: roundAmount(staticBudget),
    flexibleBudgetCost: roundAmount(flexBudget),
    flexibleBudgetVariance: buildCostVariance(flexVariance, params.currency),
    salesVolumeCostVariance: buildCostVariance(volumeVariance, params.currency),
    totalStaticVariance: buildCostVariance(totalStaticVar, params.currency),
    currency: params.currency,
  };
}

export function calcOperatingLeverage(params: {
  contributionMargin: Decimal.Value;
  operatingProfitEbit: Decimal.Value;
}): {
  feasible: boolean;
  degreeOfOperatingLeverage: string | null;
  warning: string | null;
} {
  const ebit = d(params.operatingProfitEbit);
  if (ebit.lte(0)) {
    return {
      feasible: false,
      degreeOfOperatingLeverage: null,
      warning: 'Operating Profit (EBIT) <= 0; Degree of Operating Leverage is undefined or loss-zone.',
    };
  }
  const dol = d(params.contributionMargin).dividedBy(ebit);
  return {
    feasible: true,
    degreeOfOperatingLeverage: roundAmount(dol),
    warning: null,
  };
}

export function calcBreakEvenAnalysis(params: {
  fixedCost: Decimal.Value;
  sellingPricePerUnit: Decimal.Value;
  variableCostPerUnit: Decimal.Value;
  actualUnits?: Decimal.Value;
  targetProfit?: Decimal.Value;
}): {
  feasible: boolean;
  reason: string | null;
  unitContributionMargin: string;
  contributionMarginRatioPct: string | null;
  breakEvenUnits: string | null;
  breakEvenRevenue: string | null;
  targetProfitUnits: string | null;
  marginOfSafetyUnits: string | null;
  marginOfSafetyRatioPct: string | null;
} {
  const fixed = assertNonNegative(params.fixedCost, 'Fixed Cost');
  const sp = assertNonNegative(params.sellingPricePerUnit, 'Selling Price / Unit');
  const vcu = assertNonNegative(params.variableCostPerUnit, 'Variable Cost / Unit');
  const unitCm = sp.minus(vcu);

  if (sp.lte(0) || unitCm.lte(0)) {
    return {
      feasible: false,
      reason: 'Selling price per unit must exceed variable cost per unit (SP <= VCu) to reach break-even.',
      unitContributionMargin: roundAmount(unitCm),
      contributionMarginRatioPct: sp.gt(0) ? roundPercentage(unitCm.dividedBy(sp).times(100)) : null,
      breakEvenUnits: null,
      breakEvenRevenue: null,
      targetProfitUnits: null,
      marginOfSafetyUnits: null,
      marginOfSafetyRatioPct: null,
    };
  }

  const cmRatio = unitCm.dividedBy(sp);
  const bepUnits = fixed.dividedBy(unitCm);
  const bepRev = fixed.dividedBy(cmRatio);
  const targetUnits =
    params.targetProfit !== undefined
      ? fixed.plus(assertNonNegative(params.targetProfit, 'Target Profit')).dividedBy(unitCm)
      : null;

  let mosUnits: Decimal | null = null;
  let mosPct: Decimal | null = null;
  if (params.actualUnits !== undefined) {
    const actUnits = assertNonNegative(params.actualUnits, 'Actual Units');
    mosUnits = actUnits.minus(bepUnits);
    if (actUnits.gt(0)) {
      mosPct = mosUnits.dividedBy(actUnits).times(100);
    }
  }

  return {
    feasible: true,
    reason: null,
    unitContributionMargin: roundAmount(unitCm),
    contributionMarginRatioPct: roundPercentage(cmRatio.times(100)),
    breakEvenUnits: roundAmount(bepUnits),
    breakEvenRevenue: roundAmount(bepRev),
    targetProfitUnits: targetUnits ? roundAmount(targetUnits) : null,
    marginOfSafetyUnits: mosUnits ? roundAmount(mosUnits) : null,
    marginOfSafetyRatioPct: mosPct ? roundPercentage(mosPct) : null,
  };
}

export function calcVarianceWithPolarity(params: {
  actual: Decimal.Value;
  budget: Decimal.Value;
  accountNature: 'REVENUE' | 'COST';
  currency: CurrencyCode;
}): {
  varianceAmount: string;
  variancePct: string | null;
  pctDisplay: string;
  polarity: VariancePolarity;
  currency: CurrencyCode;
} {
  const actual = d(params.actual);
  const budget = d(params.budget);
  const diff = actual.minus(budget);

  let polarity: VariancePolarity = 'NEUTRAL';
  if (params.accountNature === 'REVENUE') {
    if (diff.gt(0)) polarity = 'FAVORABLE';
    else if (diff.lt(0)) polarity = 'UNFAVORABLE';
  } else {
    if (diff.lt(0)) polarity = 'FAVORABLE';
    else if (diff.gt(0)) polarity = 'UNFAVORABLE';
  }

  if (budget.eq(0)) {
    return {
      varianceAmount: roundAmount(diff),
      variancePct: null,
      pctDisplay: 'N/A',
      polarity,
      currency: params.currency,
    };
  }

  const varPct = diff.dividedBy(budget.abs()).times(100);
  const formattedPct = roundPercentage(varPct);
  return {
    varianceAmount: roundAmount(diff),
    variancePct: formattedPct,
    pctDisplay: `${formattedPct}%`,
    polarity,
    currency: params.currency,
  };
}

export function calcRiskPriorityScore(params: {
  varianceMagnitudeScore: Decimal.Value; // 0..100, weight 30%
  trendAccelerationScore: Decimal.Value; // 0..100, weight 20%
  costPoolImpactScore: Decimal.Value;    // 0..100, weight 20%
  marginImpactScore: Decimal.Value;      // 0..100, weight 15%
  anomalyFrequencyScore: Decimal.Value;  // 0..100, weight 10%
  confidenceScore: Decimal.Value;        // 0..100, weight 5%
}): {
  riskPriorityScore: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
} {
  const clampFactor = (val: Decimal.Value, label: string) => {
    const dec = assertNonNegative(val, label);
    if (dec.gt(100)) {
      throw new Error(`${label} factor score must be <= 100.`);
    }
    return dec;
  };

  const v = clampFactor(params.varianceMagnitudeScore, 'Variance Magnitude');
  const t = clampFactor(params.trendAccelerationScore, 'Trend Acceleration');
  const c = clampFactor(params.costPoolImpactScore, 'Cost Pool Impact');
  const m = clampFactor(params.marginImpactScore, 'Margin Impact');
  const a = clampFactor(params.anomalyFrequencyScore, 'Anomaly Frequency');
  const f = clampFactor(params.confidenceScore, 'Confidence');

  const rps = v
    .times('0.30')
    .plus(t.times('0.20'))
    .plus(c.times('0.20'))
    .plus(m.times('0.15'))
    .plus(a.times('0.10'))
    .plus(f.times('0.05'));

  const severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = rps.gte(75)
    ? 'CRITICAL'
    : rps.gte(50)
      ? 'HIGH'
      : rps.gte(25)
        ? 'MEDIUM'
        : 'LOW';

  return {
    riskPriorityScore: roundPercentage(rps),
    severity,
  };
}

