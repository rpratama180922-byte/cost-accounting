import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcAverageSellingPrice,
  calcBepRevenue,
  calcBepUnits,
  calcBudgetAchievementPct,
  calcCapacityUtilizationPct,
  calcCashConversionCycle,
  calcContributionMargin,
  calcContributionMarginRatioPct,
  calcCostPerCustomer,
  calcCostPerOrder,
  calcCostPerUnit,
  calcCostRatioPct,
  calcCurrentRatio,
  calcDefectRatePct,
  calcDio,
  calcDpo,
  calcDso,
  calcEbitda,
  calcFixedOverheadSpendingVariance,
  calcFunctionalCurrencyAmount,
  calcGrossMarginPct,
  calcGrossProfit,
  calcGrossRevenue,
  calcLaborEfficiencyVariance,
  calcLaborProductivity,
  calcLaborRateVariance,
  calcMachineProductivity,
  calcMarginOfSafety,
  calcMarginOfSafetyRatioPct,
  calcMaterialPriceVariance,
  calcMaterialUsageVariance,
  calcNetProfit,
  calcNetProfitMarginPct,
  calcNetRevenue,
  calcNetWorkingCapital,
  calcOeePct,
  calcOperatingProfit,
  calcQuickRatio,
  calcRealizedFxGainLoss,
  calcRevenueGrowthPct,
  calcRevenuePerCustomer,
  calcSalesMixPct,
  calcScrapRatePct,
  calcTargetProfitUnits,
  calcTotalCost,
  calcUnrealizedFxGainLoss,
  calcVariableOverheadSpendingVariance,
  calcWasteRatePct,
  calcYieldPct,
} from '../src/core/calculation/formulas/financialFormulas.ts';

test('Section 15.4 labeled dummy financial case: Rp100.000.000 manufacturing & operating P&L', () => {
  // Labeled dummy test case per Master Prompt 2 Section 15.4
  const revenue = '100000000';
  const directMaterial = '25000000';
  const directLabor = '15000000';
  const indirectProductionCost = '10000000';
  const variableOperatingCost = '8000000';
  const fixedOperatingCost = '12000000';

  const directCost = Number(directMaterial) + Number(directLabor); // 40,000,000
  const totalProductionCost = calcTotalCost(String(directCost), indirectProductionCost);
  assert.equal(totalProductionCost, '50000000.000000');

  const grossProfit = calcGrossProfit(revenue, totalProductionCost);
  assert.equal(grossProfit, '50000000.000000');

  const grossMargin = calcGrossMarginPct(grossProfit, revenue);
  assert.equal(grossMargin, '50.0000');

  // Variable costs = Direct Material + Direct Labor + Variable Operating (or variable portion = 40M + 8M = 48M -> CM = 52M)
  const totalVariableCost = String(directCost + Number(variableOperatingCost)); // 48,000,000
  const contributionMargin = calcContributionMargin(revenue, totalVariableCost);
  assert.equal(contributionMargin, '52000000.000000');

  const totalOperatingExpenses = String(Number(variableOperatingCost) + Number(fixedOperatingCost)); // 20,000,000
  const operatingProfit = calcOperatingProfit(grossProfit, totalOperatingExpenses);
  assert.equal(operatingProfit, '30000000.000000');
});

test('Revenue & Sales formulas (Category A)', () => {
  const gross = calcGrossRevenue(['500000', '300000', '200000']);
  assert.equal(gross, '1000000.000000');
  const net = calcNetRevenue({ grossRevenue: gross, discounts: '50000', returns: '25000', allowances: '25000' });
  assert.equal(net, '900000.000000');
  assert.equal(calcRevenueGrowthPct('1200', '1000'), '20.0000');
  assert.equal(calcAverageSellingPrice(net, '900'), '1000.000000');
  assert.equal(calcRevenuePerCustomer(net, '30'), '30000.000000');
  assert.equal(calcSalesMixPct('300000', '1200000'), '25.0000');
  assert.equal(calcBudgetAchievementPct('950', '1000'), '95.0000');
});

test('Profitability, Break-Even & Working Capital formulas (Categories B, C, D)', () => {
  assert.equal(calcCostRatioPct('600', '1000'), '60.0000');
  assert.equal(calcContributionMarginRatioPct('400', '1000'), '40.0000');
  assert.equal(calcEbitda({ ebit: '500', depreciation: '100', amortization: '50' }), '650.000000');
  assert.equal(calcNetProfit('1000', '820'), '180.000000');
  assert.equal(calcNetProfitMarginPct('180', '1000'), '18.0000');
  assert.equal(calcCostPerUnit('5000', '250'), '20.000000');
  assert.equal(calcCostPerOrder('5000', '50'), '100.000000');
  assert.equal(calcCostPerCustomer('5000', '10'), '500.000000');

  assert.equal(calcBepUnits({ fixedCost: '100000', sellingPricePerUnit: '500', variableCostPerUnit: '300' }), '500.000000');
  assert.equal(calcBepRevenue({ fixedCost: '100000', contributionMarginRatioDecimal: '0.4' }), '250000.000000');
  assert.equal(calcTargetProfitUnits({ fixedCost: '100000', targetProfit: '40000', sellingPricePerUnit: '500', variableCostPerUnit: '300' }), '700.000000');
  assert.equal(calcMarginOfSafety('350000', '250000'), '100000.000000');
  assert.equal(calcMarginOfSafetyRatioPct('400000', '250000'), '37.5000');

  assert.equal(calcCurrentRatio('200', '100'), '2.000000');
  assert.equal(calcQuickRatio({ currentAssets: '200', inventory: '50', prepaidExpenses: '10', currentLiabilities: '100' }), '1.400000');
  assert.equal(calcNetWorkingCapital('200', '100'), '100.000000');

  const dso = calcDso({ averageAccountsReceivable: '100', netCreditSales: '1000', periodDays: '360' });
  const dio = calcDio({ averageInventory: '150', cogs: '900', periodDays: '360' });
  const dpo = calcDpo({ averageAccountsPayable: '80', creditPurchases: '960', periodDays: '360' });
  assert.equal(dso, '36.000000');
  assert.equal(dio, '60.000000');
  assert.equal(dpo, '30.000000');
  assert.equal(calcCashConversionCycle(dso, dio, dpo), '66.000000');
});

test('Cost Variances, Productivity & Multi-Currency FX (Categories E, F, G)', () => {
  const mpv = calcMaterialPriceVariance({ actualQuantity: '100', actualPrice: '9', standardPrice: '10', currency: 'USD' });
  assert.equal(mpv.amount, '-100.000000');
  assert.equal(mpv.polarity, 'FAVORABLE');

  const muv = calcMaterialUsageVariance({ standardPrice: '10', actualQuantity: '110', standardQuantity: '100', currency: 'USD' });
  assert.equal(muv.amount, '100.000000');
  assert.equal(muv.polarity, 'UNFAVORABLE');

  assert.equal(calcLaborRateVariance({ actualHours: '50', actualRate: '22', standardRate: '20', currency: 'USD' }).polarity, 'UNFAVORABLE');
  assert.equal(calcLaborEfficiencyVariance({ standardRate: '20', actualHours: '45', standardHours: '50', currency: 'USD' }).polarity, 'FAVORABLE');
  assert.equal(calcVariableOverheadSpendingVariance({ actualVariableOverhead: '500', actualHours: '50', standardVariableOverheadRate: '10', currency: 'USD' }).polarity, 'NEUTRAL');
  assert.equal(calcFixedOverheadSpendingVariance({ actualFixedOverhead: '1200', budgetedFixedOverhead: '1000', currency: 'USD' }).amount, '200.000000');

  assert.equal(calcLaborProductivity('1000', '50'), '20.000000');
  assert.equal(calcMachineProductivity('1000', '40'), '25.000000');
  assert.equal(calcCapacityUtilizationPct('800', '1000'), '80.0000');
  assert.equal(calcYieldPct('950', '1000'), '95.0000');
  assert.equal(calcScrapRatePct('30', '1000'), '3.0000');
  assert.equal(calcDefectRatePct('20', '1000'), '2.0000');
  assert.equal(calcWasteRatePct('50', '1000'), '5.0000');
  assert.equal(calcOeePct({ availabilityRatio: '0.9', performanceRatio: '0.95', qualityRatio: '0.98' }), '83.7900');

  const fxConv = calcFunctionalCurrencyAmount({
    originalAmount: '1000',
    originalCurrency: 'USD',
    fxRate: '16250',
    functionalCurrency: 'IDR',
  });
  assert.equal(fxConv.originalAmount, '1000.000000');
  assert.equal(fxConv.functionalDisplayAmount, '16250000');
  assert.equal(calcRealizedFxGainLoss({ settlementFunctionalAmount: '16500000', initialRecognitionFunctionalAmount: '16250000', functionalCurrency: 'IDR' }).gainLossAmount, '250000.000000');
  assert.equal(calcUnrealizedFxGainLoss({ closingFunctionalAmount: '16000000', carryingFunctionalAmount: '16250000', functionalCurrency: 'IDR' }).isGain, false);
});

test('Edge cases: zero denominators and negative unit contribution margin throw explicit errors', () => {
  assert.throws(() => calcGrossMarginPct('100', '0'), /cannot be zero|greater than zero/);
  assert.throws(() => calcCostPerUnit('1000', '0'), /greater than zero/);
  assert.throws(() => calcBepUnits({ fixedCost: '1000', sellingPricePerUnit: '10', variableCostPerUnit: '15' }), /strictly positive/);
  assert.throws(() => calcBepRevenue({ fixedCost: '1000', contributionMarginRatioDecimal: '0' }), /greater than zero/);
  assert.throws(() => calcOeePct({ availabilityRatio: '1.2', performanceRatio: '0.9', qualityRatio: '0.9' }), /<= 1.0/);
});
