import { useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert, ErrorState, TableSkeleton } from '../../components/ui/Feedback.tsx';
import { formatTabularNumber } from '../../lib/decimal.ts';
import {
  planningForecastService,
  type BudgetAllocationSnapshot,
  type BudgetLineItem,
  type BudgetTypeCode,
  type BudgetVersionCategory,
  type BudgetVsActualRow,
  type BudgetWorkflowStatus,
} from '../../services/domain/planningForecastService.ts';
import {
  biIntelligenceService,
  type AiStructuredResponse,
} from '../../services/domain/biIntelligenceService.ts';
import type { BudgetAllocationBasis, BudgetMethod } from '../../core/calculation/planning/budgetForecastEngine.ts';
import { downloadCsvFile, useWorkspaceBundles } from '../shared/useWorkspaceBundles.ts';
import { AiResultPanel } from '../shared/AiResultPanel.tsx';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';

type BudgetTab = 'overview-bva' | 'planner' | 'allocation' | 'workflow' | 'ai-assistant';

const BUDGET_TYPES: BudgetTypeCode[] = [
  'ANNUAL', 'MONTHLY', 'QUARTERLY', 'DEPARTMENT', 'BRANCH', 'PROJECT', 'PRODUCT',
  'COST_CENTER', 'REVENUE', 'OPEX', 'CAPEX', 'LABOR', 'MATERIAL', 'PRODUCTION', 'MARKETING', 'CASH',
];

const ALLOCATION_BASES: BudgetAllocationBasis[] = [
  'DIRECT', 'PERCENTAGE', 'HEADCOUNT', 'REVENUE_CONTRIBUTION', 'PRODUCTION_VOLUME',
  'MACHINE_HOURS', 'LABOR_HOURS', 'FLOOR_AREA', 'ACTIVITY_DRIVER', 'CUSTOM_DRIVER',
];

export function BudgetManagementView() {
  const { canAccess } = useAppSession();
  const { catalog, transactions, planning, setPlanning, loading, error, reload, serviceContext } =
    useWorkspaceBundles();

  const [tab, setTab] = useState<BudgetTab>('overview-bva');
  const [selectedBudgetId, setSelectedBudgetId] = useState<string>('');
  const [selectedVersionId, setSelectedVersionId] = useState<string>('');
  const [materialityPct, setMaterialityPct] = useState('5');
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create Budget form
  const [newCode, setNewCode] = useState('BUD-2026-Q4');
  const [newName, setNewName] = useState('Budget Operasional Q4 2026');
  const [newType, setNewType] = useState<BudgetTypeCode>('OPEX');
  const [newMethod, setNewMethod] = useState<BudgetMethod>('DRIVER_BASED');
  const [newVersionCat, setNewVersionCat] = useState<BudgetVersionCategory>('ORIGINAL');
  const [newAssumption, setNewAssumption] = useState('Driver volume berbasis order aktual & kontrak pemasok.');

  // Add Budget Line form
  const [linePeriodId, setLinePeriodId] = useState('');
  const [lineAccountId, setLineAccountId] = useState('');
  const [lineMethod, setLineMethod] = useState<BudgetMethod>('DRIVER_BASED');
  const [lineManualAmt, setLineManualAmt] = useState('50000000');
  const [incBase, setIncBase] = useState('40000000');
  const [incGrowth, setIncGrowth] = useState('5');
  const [incInflation, setIncInflation] = useState('3');
  const [drvType, setDrvType] = useState<'REVENUE' | 'MATERIAL' | 'LABOR' | 'MARKETING' | 'ENERGY' | 'PAYROLL' | 'CUSTOM'>('MATERIAL');
  const [drvQty, setDrvQty] = useState('1500');
  const [drvRate, setDrvRate] = useState('42000');
  const [drvSec, setDrvSec] = useState('1');
  const [lineNotes, setLineNotes] = useState('');

  // Allocation Pool form
  const [poolName, setPoolName] = useState('Shared Corporate & Plant Overhead');
  const [poolAmount, setPoolAmount] = useState('90000000');
  const [allocBasis, setAllocBasis] = useState<BudgetAllocationBasis>('HEADCOUNT');
  const [targetDrivers, setTargetDrivers] = useState<Record<string, string>>({});

  // Workflow comment
  const [wfComments, setWfComments] = useState('');

  // Flexible Budget Probe
  const [flexFixed, setFlexFixed] = useState('60000000');
  const [flexVarPerUnit, setFlexVarPerUnit] = useState('135000');
  const [flexBudUnits, setFlexBudUnits] = useState('1400');
  const [flexActUnits, setFlexActUnits] = useState('1500');
  const [flexActCost, setFlexActCost] = useState('286893750');

  // AI Budget Assistant
  const [aiQuestion, setAiQuestion] = useState(
    'Analisis line anggaran dengan deviasi terbesar terhadap realisasi transaksi dan jelaskan risiko pengendalian biayanya.'
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiStructuredResponse | null>(null);

  const activeBudget = useMemo(() => {
    if (!planning || planning.budgets.length === 0) return null;
    return planning.budgets.find((b) => b.id === selectedBudgetId) ?? planning.budgets[0];
  }, [planning, selectedBudgetId]);

  const budgetVersions = useMemo(() => {
    if (!planning || !activeBudget) return [];
    return planning.versions.filter((v) => v.budgetId === activeBudget.id);
  }, [planning, activeBudget]);

  const activeVersion = useMemo(() => {
    if (budgetVersions.length === 0) return null;
    return budgetVersions.find((v) => v.id === selectedVersionId) ?? budgetVersions[0];
  }, [budgetVersions, selectedVersionId]);

  const activeLines = useMemo(() => {
    if (!planning || !activeVersion) return [];
    return planning.lines.filter((l) => l.budgetVersionId === activeVersion.id);
  }, [planning, activeVersion]);

  const currency = activeBudget?.currencyCode ?? catalog?.functionalCurrency ?? 'IDR';
  const scale = currency === 'IDR' ? 0 : 2;

  const bvaReport = useMemo(() => {
    if (!activeVersion || !planning) return null;
    return planningForecastService.computeBudgetVsActualReport({
      budgetVersionId: activeVersion.id,
      lines: planning.lines,
      transactions,
      materialityThresholdPct: materialityPct || '5',
      currency,
    });
  }, [activeVersion, planning, transactions, materialityPct, currency]);

  const flexibleSnapshot = useMemo(() => {
    try {
      return planningForecastService.computeFlexibleBudgetSnapshot({
        budgetedFixedCost: flexFixed || '0',
        standardVariableCostPerUnit: flexVarPerUnit || '0',
        budgetUnits: flexBudUnits || '0',
        actualUnits: flexActUnits || '0',
        actualTotalCost: flexActCost || '0',
        currency,
      });
    } catch {
      return null;
    }
  }, [flexFixed, flexVarPerUnit, flexBudUnits, flexActUnits, flexActCost, currency]);

  if (loading) {
    return (
      <SurfacePanel title="Budget Management & Planning" subtitle="Memuat data anggaran dan transaksi aktual...">
        <TableSkeleton rows={5} columns={5} />
      </SurfacePanel>
    );
  }

  if (error || !catalog || !planning || !serviceContext) {
    return <ErrorState title="Gagal memuat modul Budget" message={error ?? 'Context tidak tersedia.'} onRetry={reload} />;
  }

  const effectivePeriodId = linePeriodId || catalog.periods[0]?.id || '';
  const effectiveAccountId = lineAccountId || catalog.accounts[0]?.id || '';

  const handleCreateBudget = async () => {
    setActionError(null);
    setNotice(null);
    try {
      const updated = await planningForecastService.createBudget({
        ctx: serviceContext,
        catalog,
        input: {
          code: newCode,
          name: newName,
          fiscalYearLabel: 'FY 2026',
          budgetType: newType,
          planningMethod: newMethod,
          versionCategory: newVersionCat,
          assumptionSummary: newAssumption,
          currencyCode: catalog.functionalCurrency,
        },
      });
      setPlanning(updated);
      setSelectedBudgetId(updated.budgets[0]?.id ?? '');
      setSelectedVersionId(updated.versions[0]?.id ?? '');
      setNotice(`Budget "${newCode}" berhasil dibuat dalam status DRAFT.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal membuat budget.');
    }
  };

  const handleCreateRevision = async () => {
    if (!activeBudget || !activeVersion) return;
    setActionError(null);
    try {
      const updated = await planningForecastService.createBudgetVersion({
        ctx: serviceContext,
        catalog,
        budgetId: activeBudget.id,
        versionLabel: `V${budgetVersions.length + 1} · Revised Working`,
        versionCategory: 'REVISED',
        planningMethod: activeVersion.planningMethod,
        copyLinesFromVersionId: activeVersion.id,
      });
      setPlanning(updated);
      setSelectedVersionId(updated.versions[0]?.id ?? '');
      setNotice('Versi revisi baru berhasil dibuat beserta salinan line anggaran.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal membuat versi baru.');
    }
  };

  const handleAddLine = async () => {
    if (!activeVersion) return;
    setActionError(null);
    setNotice(null);
    try {
      const updated = await planningForecastService.addBudgetLine({
        ctx: serviceContext,
        catalog,
        budgetVersionId: activeVersion.id,
        accountingPeriodId: effectivePeriodId,
        accountId: effectiveAccountId,
        departmentId: catalog.departments[0]?.id ?? null,
        costCenterId: catalog.costCenters[0]?.id ?? null,
        planningMethod: lineMethod,
        manualOrZbbAmount: lineManualAmt,
        incrementalBase: incBase,
        incrementalGrowthPct: incGrowth,
        incrementalInflationPct: incInflation,
        driverType: drvType,
        driverQty: drvQty,
        driverRate: drvRate,
        driverSecondary: drvSec,
        notes: lineNotes,
      });
      setPlanning(updated);
      setLineNotes('');
      setNotice('Baris anggaran berhasil dihitung dengan presisi desimal dan disimpan.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menambahkan baris anggaran.');
    }
  };

  const handleRunAllocation = async () => {
    if (!activeVersion) return;
    setActionError(null);
    try {
      const targets = catalog.costCenters.map((cc, idx) => ({
        targetId: cc.id,
        targetName: cc.name,
        driverQuantity: targetDrivers[cc.id] ?? String((idx + 1) * 15),
      }));
      const res = await planningForecastService.runBudgetAllocation({
        ctx: serviceContext,
        catalog,
        budgetVersionId: activeVersion.id,
        sourcePoolName: poolName,
        poolAmount,
        basis: allocBasis,
        targets,
      });
      setPlanning(res.bundle);
      setNotice(
        `Alokasi "${poolName}" selesai. Variance rekonsiliasi: ${res.allocation.result.reconciliationVariance} ${currency}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menjalankan alokasi budget.');
    }
  };

  const handleWorkflowTransition = async (toStatus: BudgetWorkflowStatus) => {
    if (!activeBudget) return;
    setActionError(null);
    setNotice(null);
    try {
      const updated = await planningForecastService.transitionBudgetWorkflow({
        ctx: serviceContext,
        catalog,
        budgetId: activeBudget.id,
        toStatus,
        comments: wfComments || `Transisi ke ${toStatus}`,
      });
      setPlanning(updated);
      setWfComments('');
      setNotice(`Status workflow budget diperbarui menjadi ${toStatus}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Transisi workflow ditolak.');
    }
  };

  const handleRunAiBudgetAssistant = async () => {
    if (!bvaReport || !activeBudget || !activeVersion) return;
    setActionError(null);
    setAiLoading(true);
    try {
      const { run } = await biIntelligenceService.requestAiAnalysis({
        ctx: serviceContext,
        catalog,
        transactions,
        module: 'BUDGET_ASSISTANT',
        question: aiQuestion,
        dataPeriod: activeBudget.fiscalYearLabel,
        contextPayload: {
          budgetCode: activeBudget.code,
          budgetName: activeBudget.name,
          versionLabel: activeVersion.versionLabel,
          currency,
          totals: {
            budgetRevenue: bvaReport.totalBudgetRevenue,
            actualRevenue: bvaReport.totalActualRevenue,
            budgetCost: bvaReport.totalBudgetCost,
            actualCost: bvaReport.totalActualCost,
            breachCount: bvaReport.breachCount,
          },
          lines: bvaReport.rows.map((r) => ({
            period: r.periodLabel,
            account: r.accountLabel,
            nature: r.accountNature,
            budget: r.budgetAmount,
            actual: r.actualAmount,
            variance: r.analysis.varianceAmount,
            variancePct: r.analysis.variancePctDisplay,
            status: r.analysis.classification,
            materialBreach: r.analysis.materialBreach,
          })),
        },
      });
      setAiResult(run.response);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'AI Budget Assistant gagal memproses permintaan.');
    } finally {
      setAiLoading(false);
    }
  };

  const bvaCols: DataColumn<BudgetVsActualRow>[] = [
    { key: 'period', header: 'Periode', render: (r) => <span className="font-mono">{r.periodLabel}</span> },
    { key: 'account', header: 'Akun', render: (r) => <span className="font-medium">{r.accountLabel}</span> },
    { key: 'nature', header: 'Sifat', render: (r) => <span className="font-mono text-[11px]">{r.accountNature}</span> },
    { key: 'budget', header: `Budget (${currency})`, align: 'right', render: (r) => formatTabularNumber(r.budgetAmount, scale) },
    { key: 'actual', header: `Aktual (${currency})`, align: 'right', render: (r) => formatTabularNumber(r.actualAmount, scale) },
    { key: 'var', header: `Varians (${currency})`, align: 'right', render: (r) => formatTabularNumber(r.analysis.varianceAmount, scale) },
    { key: 'varPct', header: 'Var %', align: 'right', render: (r) => r.analysis.variancePctDisplay },
    { key: 'achPct', header: 'Realisasi %', align: 'right', render: (r) => r.analysis.achievementPctDisplay },
    {
      key: 'status',
      header: 'Status & Materialitas',
      render: (r) => (
        <span
          className={`font-mono text-[11px] ${
            r.analysis.polarity === 'FAVORABLE'
              ? 'text-positive'
              : r.analysis.polarity === 'UNFAVORABLE'
                ? 'text-negative'
                : 'text-ink-muted'
          }`}
        >
          {r.analysis.classification}
          {r.analysis.materialBreach ? ' · MATERIAL' : ''}
        </span>
      ),
    },
  ];

  const lineCols: DataColumn<BudgetLineItem>[] = [
    { key: 'period', header: 'Periode', render: (l) => <span className="font-mono">{l.periodLabel}</span> },
    { key: 'account', header: 'Akun', render: (l) => l.accountLabel },
    { key: 'method', header: 'Metode', render: (l) => <span className="font-mono text-[11px]">{l.planningMethod}</span> },
    { key: 'driver', header: 'Basis / Driver', render: (l) => <span className="text-ink-secondary">{l.driverSummary ?? '-'}</span> },
    { key: 'amount', header: `Nilai Budget (${currency})`, align: 'right', render: (l) => formatTabularNumber(l.budgetAmount, scale) },
    { key: 'notes', header: 'Catatan', render: (l) => <span className="text-ink-muted">{l.notes}</span> },
  ];

  const allocCols: DataColumn<BudgetAllocationSnapshot>[] = [
    { key: 'pool', header: 'Pool Sumber', render: (a) => <span className="font-medium">{a.sourcePoolName}</span> },
    { key: 'basis', header: 'Basis Alokasi', render: (a) => <span className="font-mono text-[11px]">{a.basis}</span> },
    { key: 'poolAmt', header: 'Total Pool', align: 'right', render: (a) => formatTabularNumber(a.result.poolAmount, scale) },
    { key: 'allocAmt', header: 'Teralokasi', align: 'right', render: (a) => formatTabularNumber(a.result.totalAllocated, scale) },
    {
      key: 'recon',
      header: 'Rekonsiliasi',
      render: (a) => (
        <span className={a.result.reconciliationPassed ? 'text-positive font-mono' : 'text-negative font-mono'}>
          {a.result.reconciliationPassed ? 'MATCHED' : `MISMATCH (${a.result.reconciliationVariance})`}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <SurfacePanel
        title="Budget Management, Planning & Budget vs Actual"
        subtitle="Penyusunan anggaran multi-metode (Driver/ZBB/Incremental/ABC/Flexible), alokasi pool, kontrol workflow SoD, dan evaluasi varians realisasi ledger."
        action={
          <div className="flex flex-wrap gap-2">
            <SelectInput
              aria-label="Pilih Budget"
              value={activeBudget?.id ?? ''}
              onChange={(e) => {
                setSelectedBudgetId(e.target.value);
                setSelectedVersionId('');
              }}
              options={planning.budgets.map((b) => ({
                value: b.id,
                label: `${b.code} · ${b.name} (${b.status})`,
              }))}
            />
            <SelectInput
              aria-label="Pilih Versi Budget"
              value={activeVersion?.id ?? ''}
              onChange={(e) => setSelectedVersionId(e.target.value)}
              options={budgetVersions.map((v) => ({
                value: v.id,
                label: `${v.versionLabel} (${v.versionCategory})`,
              }))}
            />
          </div>
        }
      >
        <div className="flex flex-wrap gap-2 border-b border-subtle pb-4 mb-4">
          {[
            { id: 'overview-bva', label: 'Budget vs Actual & Dashboard' },
            { id: 'planner', label: 'Budget Planner & Versi' },
            { id: 'allocation', label: 'Alokasi & Rekonsiliasi' },
            { id: 'workflow', label: 'Approval Workflow & Audit' },
            { id: 'ai-assistant', label: 'AI Budget Assistant' },
          ].map((t) => (
            <Button
              key={t.id}
              size="sm"
              variant={tab === t.id ? 'primary' : 'secondary'}
              onClick={() => setTab(t.id as BudgetTab)}
            >
              {t.label}
            </Button>
          ))}
        </div>

        {notice && (
          <div className="mb-4">
            <Alert tone="positive" title="Operasi Berhasil">
              {notice}
            </Alert>
          </div>
        )}
        {actionError && (
          <div className="mb-4">
            <Alert tone="negative" title="Validasi / Kontrol Gagal">
              {actionError}
            </Alert>
          </div>
        )}

        {tab === 'overview-bva' && bvaReport && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-md border border-subtle bg-canvas p-4">
                <p className="text-xs text-ink-secondary">Budget vs Aktual Pendapatan</p>
                <p className="text-base font-mono font-semibold text-ink-primary mt-1">
                  {formatTabularNumber(bvaReport.totalActualRevenue, scale)} / {formatTabularNumber(bvaReport.totalBudgetRevenue, scale)}
                </p>
              </div>
              <div className="rounded-md border border-subtle bg-canvas p-4">
                <p className="text-xs text-ink-secondary">Budget vs Aktual Biaya</p>
                <p className="text-base font-mono font-semibold text-ink-primary mt-1">
                  {formatTabularNumber(bvaReport.totalActualCost, scale)} / {formatTabularNumber(bvaReport.totalBudgetCost, scale)}
                </p>
              </div>
              <div className="rounded-md border border-subtle bg-canvas p-4">
                <p className="text-xs text-ink-secondary">Net Operating Margin (Aktual)</p>
                <p className="text-base font-mono font-semibold text-positive mt-1">
                  {formatTabularNumber(bvaReport.actualNetOperatingMargin, scale)} {currency}
                </p>
              </div>
              <div className="rounded-md border border-subtle bg-canvas p-4">
                <p className="text-xs text-ink-secondary">Pelanggaran Materialitas (&ge; {materialityPct}%)</p>
                <p className={`text-base font-mono font-semibold mt-1 ${bvaReport.breachCount > 0 ? 'text-warning' : 'text-positive'}`}>
                  {bvaReport.breachCount} Akun
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="w-48">
                <TextInput
                  label="Ambang Materialitas (%)"
                  value={materialityPct}
                  onChange={(e) => setMaterialityPct(e.target.value)}
                />
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  downloadCsvFile(
                    `budget-vs-actual-${activeBudget?.code ?? 'export'}.csv`,
                    planningForecastService.exportBudgetVsActualCsv(bvaReport.rows, currency)
                  )
                }
              >
                Export BvA CSV
              </Button>
            </div>

            <DataTable
              columns={bvaCols}
              rows={bvaReport.rows}
              getRowKey={(r) => r.lineId}
              emptyTitle="Belum ada baris anggaran pada versi ini"
              emptyDescription="Tambahkan baris anggaran pada tab Budget Planner & Versi untuk membandingkan terhadap transaksi aktual."
            />

            <SurfacePanel
              title="Flexible Budget & Static Volume Variance Calculator"
              subtitle="Menyesuaikan budget variabel secara otomatis terhadap volume produksi/penjualan aktual."
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
                <TextInput label="Budget Fixed Cost" value={flexFixed} onChange={(e) => setFlexFixed(e.target.value)} />
                <TextInput label="Std Variable Cost/Unit" value={flexVarPerUnit} onChange={(e) => setFlexVarPerUnit(e.target.value)} />
                <TextInput label="Budget Units" value={flexBudUnits} onChange={(e) => setFlexBudUnits(e.target.value)} />
                <TextInput label="Actual Units" value={flexActUnits} onChange={(e) => setFlexActUnits(e.target.value)} />
                <TextInput label="Actual Total Cost" value={flexActCost} onChange={(e) => setFlexActCost(e.target.value)} />
              </div>
              {flexibleSnapshot && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                  <div className="rounded border border-subtle p-3">
                    <p className="text-ink-secondary">Static Budget Cost</p>
                    <p className="font-mono font-semibold text-ink-primary mt-1">
                      {formatTabularNumber(flexibleSnapshot.staticBudgetCost, scale)} {currency}
                    </p>
                  </div>
                  <div className="rounded border border-subtle p-3">
                    <p className="text-ink-secondary">Flexible Budget (at Actual Units)</p>
                    <p className="font-mono font-semibold text-ink-primary mt-1">
                      {formatTabularNumber(flexibleSnapshot.flexibleBudgetCost, scale)} {currency}
                    </p>
                  </div>
                  <div className="rounded border border-subtle p-3">
                    <p className="text-ink-secondary">Flexible Budget Variance</p>
                    <p className={`font-mono font-semibold mt-1 ${flexibleSnapshot.flexibleBudgetVariance.polarity === 'FAVORABLE' ? 'text-positive' : 'text-negative'}`}>
                      {formatTabularNumber(flexibleSnapshot.flexibleBudgetVariance.amount, scale)} ({flexibleSnapshot.flexibleBudgetVariance.polarity})
                    </p>
                  </div>
                  <div className="rounded border border-subtle p-3">
                    <p className="text-ink-secondary">Volume Cost Variance</p>
                    <p className="font-mono font-semibold text-ink-primary mt-1">
                      {formatTabularNumber(flexibleSnapshot.salesVolumeCostVariance.amount, scale)} ({flexibleSnapshot.salesVolumeCostVariance.polarity})
                    </p>
                  </div>
                </div>
              )}
            </SurfacePanel>
          </div>
        )}

        {tab === 'planner' && (
          <div className="space-y-6">
            {canAccess('planning:write') && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SurfacePanel title="Buat Master Budget Baru" subtitle="Mendukung 16 tipe anggaran dan kontrol versi.">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextInput label="Kode Budget" value={newCode} onChange={(e) => setNewCode(e.target.value)} />
                    <TextInput label="Nama Budget" value={newName} onChange={(e) => setNewName(e.target.value)} />
                    <SelectInput
                      label="Tipe Budget"
                      value={newType}
                      onChange={(e) => setNewType(e.target.value as BudgetTypeCode)}
                      options={BUDGET_TYPES.map((t) => ({ value: t, label: t }))}
                    />
                    <SelectInput
                      label="Metode Planning"
                      value={newMethod}
                      onChange={(e) => setNewMethod(e.target.value as BudgetMethod)}
                      options={[
                        { value: 'DRIVER_BASED', label: 'Driver-Based' },
                        { value: 'ZERO_BASED', label: 'Zero-Based (ZBB)' },
                        { value: 'INCREMENTAL', label: 'Incremental' },
                        { value: 'ACTIVITY_BASED', label: 'Activity-Based (ABC)' },
                        { value: 'FLEXIBLE', label: 'Flexible Budget' },
                      ]}
                    />
                    <SelectInput
                      label="Kategori Versi"
                      value={newVersionCat}
                      onChange={(e) => setNewVersionCat(e.target.value as BudgetVersionCategory)}
                      options={[
                        { value: 'ORIGINAL', label: 'Original Budget' },
                        { value: 'REVISED', label: 'Revised Budget' },
                        { value: 'LATEST_APPROVED', label: 'Latest Approved' },
                        { value: 'WORKING', label: 'Working Version' },
                        { value: 'FORECAST_LINKED', label: 'Forecast-Linked' },
                      ]}
                    />
                    <TextInput label="Asumsi Dasar" value={newAssumption} onChange={(e) => setNewAssumption(e.target.value)} />
                  </div>
                  <div className="flex flex-wrap gap-2 mt-4">
                    <Button size="sm" onClick={handleCreateBudget}>Buat Budget Baru</Button>
                    <Button size="sm" variant="secondary" onClick={handleCreateRevision}>
                      Buat Versi Revisi (Salin Line Aktif)
                    </Button>
                  </div>
                </SurfacePanel>

                <SurfacePanel title="Tambah Baris Anggaran (Planning Calculator)" subtitle={`Versi aktif: ${activeVersion?.versionLabel ?? '-'}`}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <SelectInput
                      label="Periode"
                      value={effectivePeriodId}
                      onChange={(e) => setLinePeriodId(e.target.value)}
                      options={catalog.periods.map((p) => ({ value: p.id, label: p.name }))}
                    />
                    <SelectInput
                      label="Akun"
                      value={effectiveAccountId}
                      onChange={(e) => setLineAccountId(e.target.value)}
                      options={catalog.accounts.map((a) => ({ value: a.id, label: a.name }))}
                    />
                    <SelectInput
                      label="Metode Perhitungan"
                      value={lineMethod}
                      onChange={(e) => setLineMethod(e.target.value as BudgetMethod)}
                      options={[
                        { value: 'DRIVER_BASED', label: 'Driver-Based (Qty × Rate)' },
                        { value: 'INCREMENTAL', label: 'Incremental (+Growth & Inflasi)' },
                        { value: 'ZERO_BASED', label: 'Zero-Based (Justifikasi Nol)' },
                        { value: 'ACTIVITY_BASED', label: 'Activity-Based' },
                        { value: 'FLEXIBLE', label: 'Flexible Fixed Baseline' },
                      ]}
                    />
                    <TextInput label="Catatan / Justifikasi" value={lineNotes} onChange={(e) => setLineNotes(e.target.value)} placeholder="Contoh: Kontrak bahan baku Q4" />
                  </div>

                  {lineMethod === 'INCREMENTAL' ? (
                    <div className="grid grid-cols-3 gap-3 mt-3">
                      <TextInput label="Basis Historis" value={incBase} onChange={(e) => setIncBase(e.target.value)} />
                      <TextInput label="Growth (%)" value={incGrowth} onChange={(e) => setIncGrowth(e.target.value)} />
                      <TextInput label="Inflasi (%)" value={incInflation} onChange={(e) => setIncInflation(e.target.value)} />
                    </div>
                  ) : lineMethod === 'DRIVER_BASED' || lineMethod === 'ACTIVITY_BASED' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                      <SelectInput
                        label="Tipe Driver"
                        value={drvType}
                        onChange={(e) => setDrvType(e.target.value as typeof drvType)}
                        options={['REVENUE', 'MATERIAL', 'LABOR', 'MARKETING', 'ENERGY', 'PAYROLL', 'CUSTOM'].map((d) => ({ value: d, label: d }))}
                      />
                      <TextInput label="Kuantitas Driver" value={drvQty} onChange={(e) => setDrvQty(e.target.value)} />
                      <TextInput label="Tarif / Unit" value={drvRate} onChange={(e) => setDrvRate(e.target.value)} />
                      <TextInput label="Pengali Sekunder" value={drvSec} onChange={(e) => setDrvSec(e.target.value)} />
                    </div>
                  ) : (
                    <div className="mt-3">
                      <TextInput label={`Nominal ZBB / Flexible (${currency})`} value={lineManualAmt} onChange={(e) => setLineManualAmt(e.target.value)} />
                    </div>
                  )}

                  <div className="mt-4">
                    <Button size="sm" onClick={handleAddLine}>Hitung &amp; Tambah Baris Anggaran</Button>
                  </div>
                </SurfacePanel>
              </div>
            )}

            <DataTable
              columns={lineCols}
              rows={activeLines}
              getRowKey={(l) => l.id}
              emptyTitle="Belum ada baris anggaran"
            />
          </div>
        )}

        {tab === 'allocation' && (
          <div className="space-y-6">
            {canAccess('planning:write') && (
              <SurfacePanel
                title="Budget Allocation & Pool Reconciliation"
                subtitle="Alokasikan shared budget pool ke Cost Center berdasarkan driver dengan validasi total alokasi === total pool."
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                  <TextInput label="Nama Budget Pool" value={poolName} onChange={(e) => setPoolName(e.target.value)} />
                  <TextInput label={`Total Pool (${currency})`} value={poolAmount} onChange={(e) => setPoolAmount(e.target.value)} />
                  <SelectInput
                    label="Basis Alokasi (10 Standar)"
                    value={allocBasis}
                    onChange={(e) => setAllocBasis(e.target.value as BudgetAllocationBasis)}
                    options={ALLOCATION_BASES.map((b) => ({ value: b, label: b }))}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                  {catalog.costCenters.map((cc, idx) => (
                    <TextInput
                      key={cc.id}
                      label={`Driver ${cc.name}`}
                      value={targetDrivers[cc.id] ?? String((idx + 1) * 15)}
                      onChange={(e) =>
                        setTargetDrivers((prev) => ({ ...prev, [cc.id]: e.target.value }))
                      }
                    />
                  ))}
                </div>
                <Button size="sm" onClick={handleRunAllocation}>Jalankan Alokasi &amp; Rekonsiliasi</Button>
              </SurfacePanel>
            )}

            <DataTable
              columns={allocCols}
              rows={planning.allocations}
              getRowKey={(a) => a.id}
              emptyTitle="Belum ada riwayat alokasi pool budget"
              emptyDescription="Jalankan alokasi pool di atas untuk membagikan shared overhead budget ke setiap cost center."
            />
          </div>
        )}

        {tab === 'workflow' && activeBudget && (
          <div className="space-y-6">
            <SurfacePanel
              title={`Approval Workflow: ${activeBudget.code} (${activeBudget.status})`}
              subtitle="Siklus kontrol: Draft → Submitted → Reviewed → Approved / Rejected → Revised → Locked. Segregation of Duties aktif (pembuat budget tidak dapat menyetujui/mengunci sendiri)."
            >
              <div className="space-y-4">
                <TextInput
                  label="Catatan Review / Persetujuan"
                  value={wfComments}
                  onChange={(e) => setWfComments(e.target.value)}
                  placeholder="Catatan audit atau justifikasi revisi..."
                />
                <div className="flex flex-wrap gap-2">
                  {(['SUBMITTED', 'REVIEWED', 'APPROVED', 'REJECTED', 'REVISED', 'LOCKED'] as BudgetWorkflowStatus[]).map(
                    (status) => (
                      <Button
                        key={status}
                        size="sm"
                        variant={status === 'APPROVED' || status === 'LOCKED' ? 'primary' : status === 'REJECTED' ? 'danger' : 'secondary'}
                        onClick={() => handleWorkflowTransition(status)}
                      >
                        Transisi → {status}
                      </Button>
                    )
                  )}
                </div>
              </div>
            </SurfacePanel>

            <DataTable
              columns={[
                { key: 'time', header: 'Waktu', render: (a) => <span className="font-mono text-[11px]">{a.createdAt.slice(0, 19).replace('T', ' ')}</span> },
                { key: 'from', header: 'Dari', render: (a) => <span className="font-mono">{a.fromStatus}</span> },
                { key: 'to', header: 'Menjadi', render: (a) => <span className="font-mono font-semibold">{a.toStatus}</span> },
                { key: 'actor', header: 'Aktor User ID', render: (a) => <span className="font-mono text-[11px]">{a.actorUserId}</span> },
                { key: 'note', header: 'Komentar Audit', render: (a) => a.comments },
              ]}
              rows={planning.approvals.filter((a) => a.budgetId === activeBudget.id)}
              getRowKey={(a) => a.id}
              emptyTitle="Belum ada riwayat persetujuan"
            />
          </div>
        )}

        {tab === 'ai-assistant' && (
          <div className="space-y-4">
            <SurfacePanel
              title="AI-Assisted Budget Analysis (Read-Only Advisory)"
              subtitle="Mengirim ringkasan BvA tervalidasi ke server-side Gemini AI analyst. AI dilarang mengubah angka anggaran atau transaksi."
            >
              <div className="space-y-3">
                <TextInput
                  label="Pertanyaan Analisis Budget"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                />
                <Button
                  size="sm"
                  disabled={!canAccess('ai:query') || aiLoading}
                  onClick={handleRunAiBudgetAssistant}
                >
                  {aiLoading ? 'Menganalisis via Server AI...' : 'Analisis Anggaran dengan AI'}
                </Button>
              </div>
            </SurfacePanel>
            {aiResult && <AiResultPanel result={aiResult} question={aiQuestion} />}
          </div>
        )}
      </SurfacePanel>
    </div>
  );
}
