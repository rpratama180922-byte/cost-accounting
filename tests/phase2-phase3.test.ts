import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calcBudgetAllocation,
  calcBudgetVsActual,
  calcDriverBasedBudgetAmount,
  calcForecastAccuracy,
  calcForecastClosingCash,
  calcIncrementalBudgetAmount,
  computeForecastSeries,
  validateBudgetApprovalTransition,
  type ForecastMethod,
} from '../src/core/calculation/planning/budgetForecastEngine.ts';
import {
  CENTRAL_KPI_DICTIONARY,
  SUPPORTED_INDUSTRIES,
  calcEconomicImpactAndRps,
  calcStrategicPriorityScore,
  compareCompanyVsBenchmark,
  detectStatisticalCostOutliers,
  runDeterministicScenario,
  runMonteCarloSimulation,
} from '../src/core/calculation/intelligence/biIntelligenceEngine.ts';
import { transactionLedgerStore } from '../src/services/domain/transactionLedgerStore.ts';
import {
  clearPlanningMemoryStore,
  planningForecastService,
  serializeToSafeCsv,
} from '../src/services/domain/planningForecastService.ts';
import {
  biIntelligenceService,
  clearBiMemoryStore,
} from '../src/services/domain/biIntelligenceService.ts';
import type { ServiceContext } from '../src/services/domain/schemas.ts';

test('Phase 2: Driver-based, Incremental, Allocation & Reconciliation formulas maintain Decimal precision', () => {
  const driverAmt = calcDriverBasedBudgetAmount({
    driverType: 'MATERIAL',
    primaryQuantity: '1500',
    unitRate: '42000.50',
    secondaryMultiplier: '1.05',
  });
  // 1500 * 42000.50 * 1.05 = 66150787.500000
  assert.equal(driverAmt, '66150787.500000');

  const incAmt = calcIncrementalBudgetAmount({
    baseAmount: '100000000',
    growthPct: '10',
    inflationPct: '5',
  });
  // 100M * 1.10 * 1.05 = 115500000.000000
  assert.equal(incAmt, '115500000.000000');

  const alloc = calcBudgetAllocation({
    poolAmount: '90000000',
    basis: 'HEADCOUNT',
    currency: 'IDR',
    targets: [
      { targetId: 'd1', targetName: 'Operations', driverQuantity: '30' },
      { targetId: 'd2', targetName: 'Commercial', driverQuantity: '20' },
      { targetId: 'd3', targetName: 'Finance', driverQuantity: '10' },
    ],
  });
  assert.equal(alloc.reconciliationPassed, true);
  assert.equal(alloc.totalAllocated, '90000000.000000');
  assert.equal(alloc.rows[0].allocatedAmount, '45000000.000000');
  assert.equal(alloc.rows[1].allocatedAmount, '30000000.000000');
  assert.equal(alloc.rows[2].allocatedAmount, '15000000.000000');
});

test('Phase 2: Budget vs Actual handles zero-budget N/A safely and enforces account polarity', () => {
  const zeroBud = calcBudgetVsActual({
    actualAmount: '5000000',
    budgetAmount: '0',
    accountNature: 'COST',
    currency: 'IDR',
  });
  assert.equal(zeroBud.variancePct, null);
  assert.equal(zeroBud.variancePctDisplay, 'N/A');
  assert.equal(zeroBud.classification, 'NO_BUDGET');
  assert.equal(zeroBud.materialBreach, true);

  const costOver = calcBudgetVsActual({
    actualAmount: '110000000',
    budgetAmount: '100000000',
    accountNature: 'COST',
    materialityThresholdPct: '5',
    currency: 'IDR',
  });
  assert.equal(costOver.polarity, 'UNFAVORABLE');
  assert.equal(costOver.classification, 'OVER_BUDGET');
  assert.equal(costOver.materialBreach, true);

  const revBeat = calcBudgetVsActual({
    actualAmount: '550000000',
    budgetAmount: '500000000',
    accountNature: 'REVENUE',
    materialityThresholdPct: '5',
    currency: 'IDR',
  });
  assert.equal(revBeat.polarity, 'FAVORABLE');
  assert.equal(revBeat.achievementPct, '110.0000');
});

test('Phase 2: Approval Workflow enforces Segregation of Duties (SoD) & state transitions', () => {
  assert.throws(
    () =>
      validateBudgetApprovalTransition({
        fromStatus: 'SUBMITTED',
        toStatus: 'APPROVED',
        createdBy: 'user-a',
        actorUserId: 'user-a',
      }),
    /Segregation of Duties/
  );

  assert.doesNotThrow(() =>
    validateBudgetApprovalTransition({
      fromStatus: 'SUBMITTED',
      toStatus: 'APPROVED',
      createdBy: 'user-a',
      actorUserId: 'user-b',
    })
  );

  assert.throws(
    () =>
      validateBudgetApprovalTransition({
        fromStatus: 'LOCKED',
        toStatus: 'DRAFT',
        createdBy: 'user-a',
        actorUserId: 'user-b',
      }),
    /Invalid budget workflow transition/
  );
});

test('Phase 2: All 9 Forecast methods, Cash closing, and Zero-safe Forecast Accuracy work accurately', () => {
  const methods: ForecastMethod[] = [
    'HISTORICAL_AVERAGE',
    'MOVING_AVERAGE',
    'WEIGHTED_MOVING_AVERAGE',
    'EXPONENTIAL_SMOOTHING',
    'LINEAR_TREND',
    'SEASONAL',
    'DRIVER_BASED',
    'MANAGEMENT_ASSUMPTION',
    'SCENARIO_BASED',
  ];

  for (const method of methods) {
    const out = computeForecastSeries({
      historicalActuals: ['100', '110', '120', '130'],
      horizonMonths: 12,
      method,
      driverVolumeSeries: ['10', '12', '14'],
      driverUnitRate: '15',
      fixedBaseline: '50',
      managementGrowthPct: '5',
    });
    assert.equal(out.predictions.length, 12, `Expected 12 horizon points for ${method}`);
  }

  const accZeroSafe = calcForecastAccuracy([
    { actual: '0', forecast: '100' },
    { actual: '200', forecast: '180' },
  ]);
  assert.equal(accZeroSafe.mape, null);
  assert.equal(accZeroSafe.zeroActualCount, 1);
  assert.equal(accZeroSafe.mae, '60.000000');

  const closing = calcForecastClosingCash({
    openingCash: '100000000',
    forecastCashInflow: '450000000',
    forecastCashOutflow: '320000000',
  });
  assert.equal(closing, '230000000.000000');
});

test('Phase 3: Deterministic Scenario + Reproducible Seeded Monte Carlo simulation', () => {
  const baseInput = {
    baselineVolume: '1000',
    baselinePrice: '200000',
    baselineVariableCostPerUnit: '110000',
    baselineFixedCost: '30000000',
    baselineOpex: '20000000',
    baselineDepreciationAmortization: '5000000',
    baselineInterestExpense: '2000000',
    taxRatePct: '22',
    openingCash: '150000000',
    capex: '10000000',
    workingCapitalDelta: '5000000',
    volumeChangePct: '10',
    priceChangePct: '0',
    materialCostChangePct: '0',
    opexChangePct: '0',
    fxShockPct: '0',
    currency: 'IDR' as const,
  };

  const proj = runDeterministicScenario(baseInput);
  // 1100 units * 200,000 = 220,000,000 revenue
  assert.equal(proj.revenue, '220000000.000000');
  // COGS = 1100 * 110,000 + 30M = 151,000,000
  assert.equal(proj.cogs, '151000000.000000');
  // EBIT = 69M - 20M = 49M; EBITDA = 54M
  assert.equal(proj.ebitda, '54000000.000000');

  const mc1 = runMonteCarloSimulation({
    baseInput,
    seed: 987654,
    iterations: 500,
    demandGrowthTriangular: { minPct: -20, modePct: 5, maxPct: 25 },
    materialCostNormal: { meanPct: 2, stdDevPct: 8 },
    fxShockNormal: { meanPct: 0, stdDevPct: 5 },
  });
  const mc2 = runMonteCarloSimulation({
    baseInput,
    seed: 987654,
    iterations: 500,
    demandGrowthTriangular: { minPct: -20, modePct: 5, maxPct: 25 },
    materialCostNormal: { meanPct: 2, stdDevPct: 8 },
    fxShockNormal: { meanPct: 0, stdDevPct: 5 },
  });

  // Same explicit seed must produce byte-identical percentile & probability metrics
  assert.equal(mc1.ebitdaP50, mc2.ebitdaP50);
  assert.equal(mc1.cashP10, mc2.cashP10);
  assert.equal(mc1.probabilityCashShortfallPct, mc2.probabilityCashShortfallPct);
});

test('Phase 3: Benchmark unavailable guard, 20 industries, Economic 6-factor RPS 100% check, Cost Detective Outlier & Strategic Score', () => {
  assert.equal(SUPPORTED_INDUSTRIES.length, 20);
  assert.equal(CENTRAL_KPI_DICTIONARY.length >= 10, true);

  const unavailable = compareCompanyVsBenchmark({ companyKpiValue: '35', benchmark: null });
  assert.equal(unavailable.standing, 'DATA_INSUFFICIENT');
  assert.equal(unavailable.sourceAttribution, 'Benchmark Data Unavailable');

  const cogsBench = compareCompanyVsBenchmark({
    companyKpiValue: '58.00',
    benchmark: {
      id: 'b1',
      industry: 'Manufacturing',
      geography: 'Indonesia',
      companySize: 'Medium',
      reportingPeriod: 'FY 2025',
      currency: 'IDR',
      metricCode: 'COGS_RATIO_PCT',
      metricName: 'COGS Ratio %',
      benchmarkValue: '65.00',
      unit: 'PERCENT',
      directionality: 'LOWER_IS_BETTER',
      sourceName: 'IDX Audited Filings',
      publicationDate: '2026-03-01',
      dataQuality: 'AUDITED_FILING',
      methodology: 'Median ratio',
      limitations: 'Public issuers only',
      isInternal: false,
    },
  });
  assert.equal(cogsBench.standing, 'ABOVE_INDUSTRY'); // lower COGS ratio is better

  assert.throws(
    () =>
      calcEconomicImpactAndRps({
        costExposureAmount: '1000000',
        revenueExposureAmount: '0',
        indicatorChangeRatePct: '5',
        costSensitivityFactor: '1',
        revenueSensitivityFactor: '0',
        scores1to5: {
          financialExposure: 4,
          operationalDependency: 3,
          businessSensitivity: 4,
          probability: 4,
          duration: 3,
          lackOfControllability: 4,
        },
        weights: {
          financialExposure: 40,
          operationalDependency: 20,
          businessSensitivity: 20,
          probability: 10,
          duration: 5,
          lackOfControllability: 10, // Sums to 105% -> must throw
        },
      }),
    /100%/
  );

  // Small sample (< 4) must NOT fabricate false statistical outliers
  const tooSmall = detectStatisticalCostOutliers([
    { id: '1', label: 'A', value: '100' },
    { id: '2', label: 'B', value: '1000' },
  ]);
  assert.equal(tooSmall.sufficientSample, false);
  assert.equal(tooSmall.outliers.length, 0);

  // Larger sample catches Z-Score / IQR outlier accurately
  const outliers = detectStatisticalCostOutliers([
    { id: '1', label: 'Norm 1', value: '100' },
    { id: '2', label: 'Norm 2', value: '102' },
    { id: '3', label: 'Norm 3', value: '98' },
    { id: '4', label: 'Norm 4', value: '101' },
    { id: '5', label: 'Norm 5', value: '99' },
    { id: '6', label: 'Norm 6', value: '100' },
    { id: '7', label: 'Spike', value: '500' },
  ]);
  assert.equal(outliers.sufficientSample, true);
  assert.equal(outliers.outliers.some((o) => o.id === '7'), true);

  const strat = calcStrategicPriorityScore({
    financialImpact1to5: 5,
    urgency1to5: 4,
    strategicAlignment1to5: 5,
    feasibility1to5: 4,
  });
  // 5*0.35 + 4*0.25 + 5*0.20 + 4*0.20 = 1.75 + 1.00 + 1.00 + 0.80 = 4.55
  assert.equal(strat.priorityScore, '4.5500');
  assert.equal(strat.horizon, 'IMMEDIATE');
});

test('E2E Workflow Simulation: Budget -> SoD Approval -> BvA -> Forecast -> Scenario/MC -> KPI -> Benchmark -> Economic -> Cost Detective -> Strategic Action & CSV Safety', async () => {
  clearPlanningMemoryStore();
  clearBiMemoryStore();

  const analystCtx: ServiceContext = {
    userId: '11111111-1111-4111-8111-111111111199',
    organizationId: '22222222-2222-4222-8222-222222222222',
    roleCode: 'FINANCIAL_ANALYST',
  };
  const approverCtx: ServiceContext = {
    userId: '11111111-1111-4111-8111-111111111111',
    organizationId: '22222222-2222-4222-8222-222222222222',
    roleCode: 'FINANCE_MANAGER',
  };
  const viewerCtx: ServiceContext = {
    userId: '99999999-9999-4999-8999-999999999999',
    organizationId: '22222222-2222-4222-8222-222222222222',
    roleCode: 'VIEWER',
  };

  const ledger = await transactionLedgerStore.loadLedgerBundle(approverCtx.userId);
  const { catalog, transactions } = ledger;

  // RBAC: Viewer denied planning:write and ai:query
  await assert.rejects(
    () =>
      planningForecastService.createBudget({
        ctx: viewerCtx,
        catalog,
        input: {
          code: 'DENY-01',
          name: 'Blocked Budget',
          fiscalYearLabel: 'FY 2026',
          budgetType: 'OPEX',
          planningMethod: 'ZERO_BASED',
          versionCategory: 'ORIGINAL',
          assumptionSummary: '',
          currencyCode: 'IDR',
        },
      }),
    /lacks planning:write/
  );

  // 1. Analyst creates Budget & adds line
  let plan = await planningForecastService.createBudget({
    ctx: analystCtx,
    catalog,
    input: {
      code: 'BUD-E2E-01',
      name: 'E2E Material Control Budget',
      fiscalYearLabel: 'FY 2026',
      budgetType: 'MATERIAL',
      planningMethod: 'DRIVER_BASED',
      versionCategory: 'ORIGINAL',
      assumptionSummary: 'E2E driver test',
      currencyCode: 'IDR',
    },
  });
  const newBudgetId = plan.budgets[0].id;
  const newVerId = plan.versions[0].id;

  plan = await planningForecastService.addBudgetLine({
    ctx: analystCtx,
    catalog,
    budgetVersionId: newVerId,
    accountingPeriodId: catalog.periods[0].id,
    accountId: catalog.accounts[1].id,
    departmentId: catalog.departments[0].id,
    costCenterId: catalog.costCenters[0].id,
    planningMethod: 'DRIVER_BASED',
    driverType: 'MATERIAL',
    driverQty: '5000',
    driverRate: '38000',
    notes: 'Target alloy feedstock',
  });

  // 2. Submit by analyst; creator cannot approve their own budget (SoD), approved by Finance Manager
  plan = await planningForecastService.transitionBudgetWorkflow({
    ctx: analystCtx,
    catalog,
    budgetId: newBudgetId,
    toStatus: 'SUBMITTED',
    comments: 'Ready for review',
  });
  // Even if a Finance Manager created a budget, they cannot self-approve it
  const selfCreatorBudgetPlan = await planningForecastService.createBudget({
    ctx: approverCtx,
    catalog,
    input: {
      code: 'BUD-SOD-CHECK',
      name: 'SoD Self-Approval Guard Test',
      fiscalYearLabel: 'FY 2026',
      budgetType: 'OPEX',
      planningMethod: 'ZERO_BASED',
      versionCategory: 'ORIGINAL',
      assumptionSummary: 'SoD test',
      currencyCode: 'IDR',
    },
  });
  const sodBudgetId = selfCreatorBudgetPlan.budgets[0].id;
  await planningForecastService.transitionBudgetWorkflow({
    ctx: approverCtx,
    catalog,
    budgetId: sodBudgetId,
    toStatus: 'SUBMITTED',
    comments: 'Submitted by creator',
  });
  await assert.rejects(
    () =>
      planningForecastService.transitionBudgetWorkflow({
        ctx: approverCtx,
        catalog,
        budgetId: sodBudgetId,
        toStatus: 'APPROVED',
        comments: 'Attempted self-approval',
      }),
    /Segregation of Duties/
  );

  plan = await planningForecastService.transitionBudgetWorkflow({
    ctx: approverCtx,
    catalog,
    budgetId: newBudgetId,
    toStatus: 'APPROVED',
    comments: 'Approved by Finance Manager',
  });
  assert.equal(plan.budgets.find((b) => b.id === newBudgetId)?.status, 'APPROVED');

  // 3. Budget vs Actual & Safe CSV Export (neutralizes formula injection)
  const bva = planningForecastService.computeBudgetVsActualReport({
    budgetVersionId: newVerId,
    lines: plan.lines,
    transactions,
    materialityThresholdPct: '5',
    currency: 'IDR',
  });
  assert.equal(bva.rows.length, 1);
  const csv = serializeToSafeCsv(['Note'], [['=CMD("calc")']]);
  assert.equal(csv.includes("'=CMD"), true);

  // 4. Rolling Forecast 18M
  plan = await planningForecastService.createRollingForecast({
    ctx: analystCtx,
    catalog,
    name: 'E2E 18M Forecast',
    method: 'EXPONENTIAL_SMOOTHING',
    horizonMonths: 18,
    historicalRevenueSeries: ['400000000', '420000000', '450000000', '482850000'],
    historicalCostSeries: ['260000000', '275000000', '290000000', '322833750'],
    openingCash: '350000000',
    alpha: '0.4',
  });
  assert.equal(plan.forecasts[0].horizonMonths, 18);

  // 5. Phase 3 BI Workflow
  let bi = await biIntelligenceService.loadBundle(approverCtx, catalog, transactions);
  const kpis = biIntelligenceService.computeCentralKpis({
    transactions,
    workingCapital: bi.workingCapital,
    catalog,
  });
  assert.equal(kpis.some((k) => k.definition.kpiCode === 'GROSS_MARGIN_PCT' && k.numericValue !== null), true);

  bi = await biIntelligenceService.runAndStoreMonteCarlo({
    ctx: approverCtx,
    catalog,
    transactions,
    scenarioId: bi.scenarios[0].id,
    seed: 1010,
    iterations: 250,
    demandGrowthTriangular: { minPct: -10, modePct: 5, maxPct: 15 },
    materialCostNormal: { meanPct: 3, stdDevPct: 5 },
    fxShockNormal: { meanPct: 2, stdDevPct: 4 },
  });
  assert.ok(bi.scenarios[0].monteCarlo);

  bi = await biIntelligenceService.runCostDetectiveScan({
    ctx: approverCtx,
    catalog,
    transactions,
    planning: plan,
    costThresholdPct: 5,
  });
  assert.equal(bi.detections.length > 0, true);

  bi = await biIntelligenceService.recordVerifiedSavings({
    ctx: approverCtx,
    catalog,
    transactions,
    detectionId: bi.detections[0].id,
    savingsStage: 'REALIZED',
    amount: '15000000',
    baselineReference: 'Q3 Unit Price',
    comparisonPeriod: '2026-11',
    measurementMethodology: 'Contract variance comparison',
    verificationEvidence: 'PO #2026-119',
  });
  assert.equal(bi.savings[0].savingsStage, 'REALIZED');

  bi = await biIntelligenceService.synthesizeStrategicInsights({
    ctx: approverCtx,
    catalog,
    transactions,
    kpis,
    planning: plan,
  });
  assert.equal(bi.insights.length > 0, true);
  assert.equal(bi.actions.length > 0, true);

  bi = await biIntelligenceService.updateStrategicAction({
    ctx: approverCtx,
    catalog,
    transactions,
    actionId: bi.actions[0].id,
    status: 'APPROVED',
    progressPct: 30,
  });
  assert.equal(bi.actions[0].status, 'APPROVED');
});

test('Migration 0016 RLS coverage and Server-side AI Security Check', () => {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/202611290016_phase2_phase3_planning_bi_ai.sql'),
    'utf8'
  );
  const newTables = [
    'budget_allocations',
    'budget_approvals',
    'forecast_runs',
    'forecast_accuracy_results',
    'scenario_runs',
    'scenario_results',
    'kpi_definitions',
    'kpi_results',
    'industry_benchmarks',
    'economic_indicators',
    'company_exposures',
    'economic_impact_assessments',
    'economic_alerts',
    'cost_detections',
    'cost_savings_tracking',
    'strategic_insights',
    'strategic_actions',
    'ai_analysis_runs',
  ];

  for (const tbl of newTables) {
    assert.equal(
      sql.includes(`CREATE TABLE IF NOT EXISTS public.${tbl}`),
      true,
      `Missing table ${tbl} in 0016`
    );
  }
  assert.equal(sql.includes('ENABLE ROW LEVEL SECURITY'), true);
  assert.equal(sql.includes('trg_budget_approvals_immutable'), true);

  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.equal(serverSrc.includes("const GEMINI_MODELS = ['gemini-4-hydrogen'"), true);
  assert.equal(serverSrc.includes("hasPermission(roleCode as RoleCode, 'ai:query')"), true);
});
