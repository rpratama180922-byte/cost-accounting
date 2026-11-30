import { useEffect, useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert } from '../../components/ui/Feedback.tsx';
import {
  calcBreakEvenAnalysis,
  calcCostPerUnit,
  calcFixedOverheadVolumeVariance,
  calcFlexibleBudgetAnalysis,
  calcLaborEfficiencyVariance,
  calcLaborRateVariance,
  calcMaterialPriceVariance,
  calcMaterialUsageVariance,
  calcOperatingLeverage,
  calcPriceVariance,
  calcRiskPriorityScore,
  calcVariableOverheadSpendingVariance,
  calcVarianceWithPolarity,
  calcVolumeVariance,
} from '../../core/calculation/formulas/financialFormulas.ts';
import { formatTabularNumber } from '../../lib/decimal.ts';

interface VarianceRow {
  id: string;
  varianceName: string;
  formulaNote: string;
  amount: string;
  pctDisplay: string;
  polarity: 'FAVORABLE' | 'UNFAVORABLE' | 'NEUTRAL';
}

export function UnitEconomicsVarianceView({
  initialTab = 'unit-economics',
}: {
  initialTab?: 'unit-economics' | 'variance';
}) {
  const [activeTab, setActiveTab] = useState<'unit-economics' | 'variance'>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [currency] = useState<'IDR' | 'USD'>('IDR');
  const scale = currency === 'IDR' ? 0 : 2;

  // Unit Economics & BEP Inputs
  const [fixedCost, setFixedCost] = useState('120000000');
  const [sellingPrice, setSellingPrice] = useState('300000');
  const [variableCostUnit, setVariableCostUnit] = useState('180000');
  const [actualUnits, setActualUnits] = useState('1500');
  const [targetProfit, setTargetProfit] = useState('90000000');

  // Standard Costing & Flexible Budget Inputs
  const [budgetUnits, setBudgetUnits] = useState('1400');
  const [actualCostTotal, setActualCostTotal] = useState('386000000');
  const [actualMatQty, setActualMatQty] = useState('5000');
  const [stdMatQty, setStdMatQty] = useState('4800');
  const [actualMatPrice, setActualMatPrice] = useState('40125');
  const [stdMatPrice, setStdMatPrice] = useState('42000');
  const [actualHours, setActualHours] = useState('1180');
  const [stdHours, setStdHours] = useState('1250');
  const [actualRate, setActualRate] = useState('55000');
  const [stdRate, setStdRate] = useState('52000');
  const [actualVoh, setActualVoh] = useState('34200000');
  const [stdVohRate, setStdVohRate] = useState('28000');
  const [actualFoh, setActualFoh] = useState('30000000');
  const [budgetFoh, setBudgetFoh] = useState('32000000');
  const [stdFohRate, setStdFohRate] = useState('24000');
  const [zeroBudgetProbeActual, setZeroBudgetProbeActual] = useState('4500000');
  const [zeroBudgetNature, setZeroBudgetNature] = useState<'COST' | 'REVENUE'>('COST');

  const bep = useMemo(() => {
    try {
      return calcBreakEvenAnalysis({
        fixedCost: fixedCost || '0',
        sellingPricePerUnit: sellingPrice || '0',
        variableCostPerUnit: variableCostUnit || '0',
        actualUnits: actualUnits || '0',
        targetProfit: targetProfit || '0',
      });
    } catch {
      return null;
    }
  }, [fixedCost, sellingPrice, variableCostUnit, actualUnits, targetProfit]);

  const unitEconomicsMetrics = useMemo(() => {
    try {
      const units = Number(actualUnits || '0');
      const totalCost =
        Number(fixedCost || '0') + Number(variableCostUnit || '0') * units;
      const totalRev = Number(sellingPrice || '0') * units;
      const cm = totalRev - Number(variableCostUnit || '0') * units;
      const ebit = cm - Number(fixedCost || '0');
      const unitCost = units > 0 ? calcCostPerUnit(String(totalCost), actualUnits) : null;
      const dol = calcOperatingLeverage({
        contributionMargin: String(cm),
        operatingProfitEbit: String(ebit),
      });
      return { totalCost: String(totalCost), ebit: String(ebit), unitCost, dol };
    } catch {
      return null;
    }
  }, [fixedCost, sellingPrice, variableCostUnit, actualUnits]);

  const varianceSummary = useMemo(() => {
    try {
      const flex = calcFlexibleBudgetAnalysis({
        budgetedFixedCost: fixedCost || '0',
        standardVariableCostPerUnit: variableCostUnit || '0',
        budgetUnits: budgetUnits || '0',
        actualUnits: actualUnits || '0',
        actualTotalCost: actualCostTotal || '0',
        currency,
      });

      const mpv = calcMaterialPriceVariance({
        actualQuantity: actualMatQty || '0',
        actualPrice: actualMatPrice || '0',
        standardPrice: stdMatPrice || '0',
        currency,
      });
      const muv = calcMaterialUsageVariance({
        standardPrice: stdMatPrice || '0',
        actualQuantity: actualMatQty || '0',
        standardQuantity: stdMatQty || '0',
        currency,
      });
      const lrv = calcLaborRateVariance({
        actualHours: actualHours || '0',
        actualRate: actualRate || '0',
        standardRate: stdRate || '0',
        currency,
      });
      const lev = calcLaborEfficiencyVariance({
        standardRate: stdRate || '0',
        actualHours: actualHours || '0',
        standardHours: stdHours || '0',
        currency,
      });
      const voh = calcVariableOverheadSpendingVariance({
        actualVariableOverhead: actualVoh || '0',
        actualHours: actualHours || '0',
        standardVariableOverheadRate: stdVohRate || '0',
        currency,
      });
      const revPriceVar = calcPriceVariance({
        actualUnits: actualUnits || '0',
        actualPrice: sellingPrice || '0',
        standardOrBudgetPrice: sellingPrice || '0',
        currency,
      });
      const revVolVar = calcVolumeVariance({
        actualUnits: actualUnits || '0',
        budgetUnits: budgetUnits || '0',
        standardUnitPriceOrMargin: sellingPrice || '0',
        currency,
      });
      const fohVol = calcFixedOverheadVolumeVariance({
        budgetedFixedOverhead: budgetFoh || '0',
        standardHoursAllowed: stdHours || '0',
        standardFixedOverheadRate: stdFohRate || '0',
        currency,
      });
      const fohSpend = calcVarianceWithPolarity({
        actual: actualFoh || '0',
        budget: budgetFoh || '0',
        accountNature: 'COST',
        currency,
      });
      const zeroBudgetCheck = calcVarianceWithPolarity({
        actual: zeroBudgetProbeActual || '0',
        budget: '0',
        accountNature: zeroBudgetNature,
        currency,
      });
      const rps = calcRiskPriorityScore({
        varianceMagnitudeScore: flex.flexibleBudgetVariance.polarity === 'UNFAVORABLE' ? '68' : '22',
        trendAccelerationScore: '40',
        costPoolImpactScore: '55',
        marginImpactScore: '45',
        anomalyFrequencyScore: '20',
        confidenceScore: '85',
      });

      const rows: VarianceRow[] = [
        {
          id: 'flex',
          varianceName: 'Flexible Budget Cost Variance',
          formulaNote: 'Actual Cost - (Fixed + Std VCu × Actual Units)',
          amount: flex.flexibleBudgetVariance.amount,
          pctDisplay: calcVarianceWithPolarity({
            actual: actualCostTotal || '0',
            budget: flex.flexibleBudgetCost,
            accountNature: 'COST',
            currency,
          }).pctDisplay,
          polarity: flex.flexibleBudgetVariance.polarity,
        },
        {
          id: 'rev-price',
          varianceName: 'Selling Price Variance',
          formulaNote: 'Actual Units × (Actual Price - Std Price)',
          amount: revPriceVar.amount,
          pctDisplay: '0.0000%',
          polarity: revPriceVar.polarity,
        },
        {
          id: 'rev-vol',
          varianceName: 'Sales Volume Variance',
          formulaNote: '(Actual Units - Budget Units) × Std Selling Price',
          amount: revVolVar.amount,
          pctDisplay: calcVarianceWithPolarity({
            actual: actualUnits || '0',
            budget: budgetUnits || '0',
            accountNature: 'REVENUE',
            currency,
          }).pctDisplay,
          polarity: revVolVar.polarity,
        },
        {
          id: 'mpv',
          varianceName: 'Material Price Variance (MPV)',
          formulaNote: 'AQ × (Actual Price - Standard Price)',
          amount: mpv.amount,
          pctDisplay: calcVarianceWithPolarity({
            actual: actualMatPrice || '0',
            budget: stdMatPrice || '0',
            accountNature: 'COST',
            currency,
          }).pctDisplay,
          polarity: mpv.polarity,
        },
        {
          id: 'muv',
          varianceName: 'Material Usage Variance (MUV)',
          formulaNote: 'Standard Price × (AQ - SQ)',
          amount: muv.amount,
          pctDisplay: calcVarianceWithPolarity({
            actual: actualMatQty || '0',
            budget: stdMatQty || '0',
            accountNature: 'COST',
            currency,
          }).pctDisplay,
          polarity: muv.polarity,
        },
        {
          id: 'lrv',
          varianceName: 'Labor Rate Variance (LRV)',
          formulaNote: 'Actual Hours × (AR - SR)',
          amount: lrv.amount,
          pctDisplay: calcVarianceWithPolarity({
            actual: actualRate || '0',
            budget: stdRate || '0',
            accountNature: 'COST',
            currency,
          }).pctDisplay,
          polarity: lrv.polarity,
        },
        {
          id: 'lev',
          varianceName: 'Labor Efficiency Variance (LEV)',
          formulaNote: 'Standard Rate × (AH - SH)',
          amount: lev.amount,
          pctDisplay: calcVarianceWithPolarity({
            actual: actualHours || '0',
            budget: stdHours || '0',
            accountNature: 'COST',
            currency,
          }).pctDisplay,
          polarity: lev.polarity,
        },
        {
          id: 'voh',
          varianceName: 'Variable Overhead Spending Variance',
          formulaNote: 'Actual VOH - (AH × Std VOH Rate)',
          amount: voh.amount,
          pctDisplay: '—',
          polarity: voh.polarity,
        },
        {
          id: 'foh-spend',
          varianceName: 'Fixed Overhead Spending Variance',
          formulaNote: 'Actual FOH - Budgeted FOH',
          amount: fohSpend.varianceAmount,
          pctDisplay: fohSpend.pctDisplay,
          polarity: fohSpend.polarity,
        },
        {
          id: 'foh-vol',
          varianceName: 'Fixed Overhead Volume Variance',
          formulaNote: 'Budgeted FOH - (SH Allowed × Std FOH Rate)',
          amount: fohVol.amount,
          pctDisplay: '—',
          polarity: fohVol.polarity,
        },
        {
          id: 'zero-budget',
          varianceName: 'Unbudgeted Line Safety Check (Budget = 0)',
          formulaNote: 'Variance % = N/A when Budget = 0 (PRD 8.11)',
          amount: zeroBudgetCheck.varianceAmount,
          pctDisplay: zeroBudgetCheck.pctDisplay,
          polarity: zeroBudgetCheck.polarity,
        },
      ];

      return { flex, rows, rps };
    } catch {
      return null;
    }
  }, [
    fixedCost,
    variableCostUnit,
    budgetUnits,
    actualUnits,
    actualCostTotal,
    currency,
    actualMatQty,
    stdMatQty,
    actualMatPrice,
    stdMatPrice,
    actualHours,
    stdHours,
    actualRate,
    stdRate,
    actualVoh,
    stdVohRate,
    actualFoh,
    budgetFoh,
    stdFohRate,
    sellingPrice,
    zeroBudgetProbeActual,
    zeroBudgetNature,
  ]);

  const varianceColumns: DataColumn<VarianceRow>[] = [
    { key: 'name', header: 'Variance Component', render: (r) => r.varianceName },
    { key: 'formula', header: 'Formula Rule', render: (r) => <span className="font-mono text-xs text-ink-muted">{r.formulaNote}</span> },
    {
      key: 'amount',
      header: `Amount (${currency})`,
      align: 'right',
      render: (r) => formatTabularNumber(r.amount, scale),
    },
    { key: 'pct', header: 'Variance %', align: 'right', render: (r) => r.pctDisplay },
    {
      key: 'polarity',
      header: 'Polarity',
      align: 'right',
      render: (r) => (
        <span
          className={
            r.polarity === 'FAVORABLE'
              ? 'text-positive font-semibold'
              : r.polarity === 'UNFAVORABLE'
                ? 'text-negative font-semibold'
                : 'text-ink-muted'
          }
        >
          {r.polarity}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
            Unit Economics, Break-Even &amp; Variance Analysis
          </h1>
          <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
            CVP break-even feasibility, Margin of Safety, Operating Leverage, Flexible Budget bridge, and 6-variance standard cost decomposition.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={activeTab === 'unit-economics' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('unit-economics')}
          >
            Unit Economics &amp; BEP
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'variance' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('variance')}
          >
            Flexible Budget &amp; Variances
          </Button>
        </div>
      </div>

      {activeTab === 'unit-economics' && (
        <div className="space-y-6">
          <SurfacePanel
            title="Cost-Volume-Profit (CVP) Model Inputs"
            subtitle="Test unit pricing, fixed cost coverage, and target profit thresholds with decimal precision."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <TextInput
                label={`Fixed Cost (${currency})`}
                value={fixedCost}
                onChange={(e) => setFixedCost(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Selling Price / Unit (${currency})`}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Variable Cost / Unit (${currency})`}
                value={variableCostUnit}
                onChange={(e) => setVariableCostUnit(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label="Actual / Planned Units"
                value={actualUnits}
                onChange={(e) => setActualUnits(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Target Profit (${currency})`}
                value={targetProfit}
                onChange={(e) => setTargetProfit(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
            </div>
          </SurfacePanel>

          {bep && !bep.feasible && (
            <Alert tone="negative" title="Infeasible Break-Even Volume">
              {bep.reason} Unit Contribution Margin is currently{' '}
              <span className="font-mono font-semibold">
                {formatTabularNumber(bep.unitContributionMargin, scale)} {currency}
              </span>
              .
            </Alert>
          )}

          {bep && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <SurfacePanel>
                <p className="text-xs text-ink-secondary">Unit Contribution Margin</p>
                <p
                  className={`text-lg font-semibold font-mono tabular-nums mt-1 ${
                    bep.feasible ? 'text-positive' : 'text-negative'
                  }`}
                >
                  {formatTabularNumber(bep.unitContributionMargin, scale)} {currency}
                </p>
                <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                  CM Ratio: {bep.contributionMarginRatioPct ?? 'N/A'}%
                </p>
              </SurfacePanel>

              <SurfacePanel>
                <p className="text-xs text-ink-secondary">Break-Even Volume</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-ink-primary mt-1">
                  {bep.breakEvenUnits ? `${formatTabularNumber(bep.breakEvenUnits, 2)} units` : 'Infeasible'}
                </p>
                <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                  BEP Sales: {bep.breakEvenRevenue ? `${formatTabularNumber(bep.breakEvenRevenue, scale)} ${currency}` : 'N/A'}
                </p>
              </SurfacePanel>

              <SurfacePanel>
                <p className="text-xs text-ink-secondary">Margin of Safety &amp; Target</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-accent mt-1">
                  {bep.marginOfSafetyRatioPct ? `${bep.marginOfSafetyRatioPct}%` : 'N/A'}
                </p>
                <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                  Target Units: {bep.targetProfitUnits ? formatTabularNumber(bep.targetProfitUnits, 2) : 'N/A'}
                </p>
              </SurfacePanel>

              <SurfacePanel>
                <p className="text-xs text-ink-secondary">Full Cost / Unit &amp; DOL</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-ink-primary mt-1">
                  {unitEconomicsMetrics?.unitCost
                    ? `${formatTabularNumber(unitEconomicsMetrics.unitCost, scale)} ${currency}`
                    : 'N/A'}
                </p>
                <p className="text-xs text-ink-muted mt-1">
                  {unitEconomicsMetrics?.dol.feasible
                    ? `DOL: ${unitEconomicsMetrics.dol.degreeOfOperatingLeverage}x`
                    : unitEconomicsMetrics?.dol.warning ?? 'N/A'}
                </p>
              </SurfacePanel>
            </div>
          )}
        </div>
      )}

      {activeTab === 'variance' && (
        <div className="space-y-6">
          <SurfacePanel
            title="Flexible Budget & Standard Cost Parameters"
            subtitle="Budgeted vs Actual drivers across Materials, Labor, Variable OH, Fixed OH, and unbudgeted lines."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <TextInput
                label="Budget Volume (Units)"
                value={budgetUnits}
                onChange={(e) => setBudgetUnits(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label="Actual Volume (Units)"
                value={actualUnits}
                onChange={(e) => setActualUnits(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Actual Total Cost (${currency})`}
                value={actualCostTotal}
                onChange={(e) => setActualCostTotal(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label="Actual Mat Qty / Price"
                value={actualMatQty}
                onChange={(e) => setActualMatQty(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Actual Mat Unit Price (${currency})`}
                value={actualMatPrice}
                onChange={(e) => setActualMatPrice(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label="Std Mat Qty"
                value={stdMatQty}
                onChange={(e) => setStdMatQty(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Std Mat Price (${currency})`}
                value={stdMatPrice}
                onChange={(e) => setStdMatPrice(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label="Actual Labor Hours"
                value={actualHours}
                onChange={(e) => setActualHours(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label="Std Labor Hours"
                value={stdHours}
                onChange={(e) => setStdHours(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Actual / Std Labor Rate`}
                value={actualRate}
                onChange={(e) => setActualRate(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Std Labor Rate (${currency})`}
                value={stdRate}
                onChange={(e) => setStdRate(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Actual Variable OH (${currency})`}
                value={actualVoh}
                onChange={(e) => setActualVoh(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Std VOH Rate / Hr (${currency})`}
                value={stdVohRate}
                onChange={(e) => setStdVohRate(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Actual / Budget Fixed OH`}
                value={actualFoh}
                onChange={(e) => setActualFoh(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Budget Fixed OH (${currency})`}
                value={budgetFoh}
                onChange={(e) => setBudgetFoh(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Std FOH Rate / Hr`}
                value={stdFohRate}
                onChange={(e) => setStdFohRate(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`Unbudgeted Actual (Budget=0)`}
                value={zeroBudgetProbeActual}
                onChange={(e) => setZeroBudgetProbeActual(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <SelectInput
                label="Unbudgeted Polarity Type"
                value={zeroBudgetNature}
                onChange={(e) => setZeroBudgetNature(e.target.value as 'COST' | 'REVENUE')}
                options={[
                  { value: 'COST', label: 'COST (Higher = Unfavorable)' },
                  { value: 'REVENUE', label: 'REVENUE (Higher = Favorable)' },
                ]}
              />
            </div>
          </SurfacePanel>

          {varianceSummary && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <SurfacePanel>
                  <p className="text-xs text-ink-secondary">Static Budget Cost</p>
                  <p className="text-lg font-semibold font-mono tabular-nums text-ink-primary mt-1">
                    {formatTabularNumber(varianceSummary.flex.staticBudgetCost, scale)} {currency}
                  </p>
                </SurfacePanel>
                <SurfacePanel>
                  <p className="text-xs text-ink-secondary">Flexible Budget Allowance</p>
                  <p className="text-lg font-semibold font-mono tabular-nums text-accent mt-1">
                    {formatTabularNumber(varianceSummary.flex.flexibleBudgetCost, scale)} {currency}
                  </p>
                </SurfacePanel>
                <SurfacePanel>
                  <p className="text-xs text-ink-secondary">Risk Priority Score (6-Factor)</p>
                  <p className="text-lg font-semibold font-mono tabular-nums text-warning mt-1">
                    {varianceSummary.rps.riskPriorityScore} · {varianceSummary.rps.severity}
                  </p>
                </SurfacePanel>
              </div>

              <SurfacePanel
                title="Standard Cost & Flexible Budget Variance Table"
                subtitle="Consistent polarity disclosure (FAVORABLE / UNFAVORABLE / NEUTRAL) and explicit N/A when budget = 0."
              >
                <DataTable
                  columns={varianceColumns}
                  rows={varianceSummary.rows}
                  getRowKey={(r) => r.id}
                />
              </SurfacePanel>
            </>
          )}
        </div>
      )}
    </div>
  );
}
