# FORMULA_DICTIONARY.md

Implemented in `src/core/calculation/formulas/financialFormulas.ts` and registered in `src/core/calculation/formulas/registry.ts` (version `1.0.0`):

- **A. Revenue & Sales**: `calcGrossRevenue`, `calcNetRevenue`, `calcRevenueGrowthPct`, `calcAverageSellingPrice`, `calcRevenuePerCustomer`, `calcSalesMixPct`, `calcBudgetAchievementPct`.
- **B. Cost & Profitability**: `calcTotalCost`, `calcCostRatioPct`, `calcGrossProfit`, `calcGrossMarginPct`, `calcContributionMargin`, `calcContributionMarginRatioPct`, `calcEbitda`, `calcOperatingProfit`, `calcNetProfit`, `calcNetProfitMarginPct`, `calcCostPerUnit`, `calcCostPerOrder`, `calcCostPerCustomer`.
- **C. Break-Even Analysis**: `calcBepUnits`, `calcBepRevenue`, `calcTargetProfitUnits`, `calcMarginOfSafety`, `calcMarginOfSafetyRatioPct` (requires positive unit contribution margin & non-zero CM ratio).
- **D. Working Capital**: `calcCurrentRatio`, `calcQuickRatio`, `calcNetWorkingCapital`, `calcDso`, `calcDio`, `calcDpo`, `calcCashConversionCycle` (explicit `periodDays` parameter, never hardcoded 365).
- **E. Cost Variance**: `calcMaterialPriceVariance`, `calcMaterialUsageVariance`, `calcLaborRateVariance`, `calcLaborEfficiencyVariance`, `calcVariableOverheadSpendingVariance`, `calcFixedOverheadSpendingVariance`. **Polarity convention**: `Actual - Standard` (`< 0` = `FAVORABLE`, `> 0` = `UNFAVORABLE`).
- **F. Productivity & Operations**: `calcLaborProductivity`, `calcMachineProductivity`, `calcCapacityUtilizationPct`, `calcYieldPct`, `calcScrapRatePct`, `calcDefectRatePct`, `calcWasteRatePct`, `calcOeePct`.
- **G. Multi-Currency**: `calcFunctionalCurrencyAmount`, `calcRealizedFxGainLoss`, `calcUnrealizedFxGainLoss`.
