import { useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { TextInput } from '../../components/ui/Input.tsx';
import { ErrorState, TableSkeleton } from '../../components/ui/Feedback.tsx';
import { biIntelligenceService, type ComputedKpiCard, type WorkingCapitalInputs } from '../../services/domain/biIntelligenceService.ts';
import type { CentralKpiDefinition } from '../../core/calculation/intelligence/biIntelligenceEngine.ts';
import { useWorkspaceBundles } from '../shared/useWorkspaceBundles.ts';
import type { RouteId } from '../../types/domain.ts';

type DomainFilter = 'ALL' | CentralKpiDefinition['domainGroup'];

export function BusinessAnalyticsView({
  onNavigate,
}: {
  onNavigate?: (id: RouteId) => void;
}) {
  const { catalog, transactions, bi, loading, error, reload } = useWorkspaceBundles();
  const [domain, setDomain] = useState<DomainFilter>('ALL');
  const [wcOverrides, setWcOverrides] = useState<WorkingCapitalInputs | null>(null);

  const effectiveWc = wcOverrides ?? bi?.workingCapital ?? {
    averageAccountsReceivable: '185000000',
    averageInventory: '140000000',
    averageAccountsPayable: '110000000',
    periodDays: '30',
  };

  const kpis = useMemo(() => {
    if (!catalog) return [];
    return biIntelligenceService.computeCentralKpis({
      transactions,
      workingCapital: effectiveWc,
      catalog,
    });
  }, [catalog, transactions, effectiveWc]);

  const filteredKpis = useMemo(() => {
    if (domain === 'ALL') return kpis;
    return kpis.filter((k) => k.definition.domainGroup === domain);
  }, [kpis, domain]);

  if (loading) {
    return (
      <SurfacePanel title="Advanced Business Analytics & Central KPI Dictionary" subtitle="Menghitung KPI terpusat dari ledger transaksi...">
        <TableSkeleton rows={5} columns={5} />
      </SurfacePanel>
    );
  }

  if (error || !catalog || !bi) {
    return <ErrorState title="Gagal memuat Business Analytics" message={error ?? 'Context tidak tersedia.'} onRetry={reload} />;
  }

  const columns: DataColumn<ComputedKpiCard>[] = [
    {
      key: 'code',
      header: 'Kode KPI',
      render: (k) => (
        <div>
          <p className="font-mono font-semibold text-ink-primary">{k.definition.kpiCode}</p>
          <p className="text-[11px] text-ink-muted">{k.definition.domainGroup}</p>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Nama & Definisi Bisnis',
      render: (k) => (
        <div>
          <p className="font-medium text-ink-primary">{k.definition.kpiName}</p>
          <p className="text-[11px] text-ink-secondary">{k.definition.businessDefinition}</p>
        </div>
      ),
    },
    {
      key: 'formula',
      header: 'Formula & Sumber Data',
      render: (k) => (
        <div className="font-mono text-[11px]">
          <p className="text-ink-primary">{k.definition.formulaExpression}</p>
          <p className="text-ink-muted">Source: {k.definition.dataSource}</p>
        </div>
      ),
    },
    {
      key: 'value',
      header: 'Nilai Aktual',
      align: 'right',
      render: (k) => (
        <div>
          <p className="font-mono font-semibold text-ink-primary">{k.displayValue}</p>
          <p className="text-[10px] text-ink-muted">{k.dataBasisNote}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Ambang & Status',
      render: (k) => (
        <span
          className={`font-mono text-[11px] font-semibold ${
            k.statusFlag === 'FAVORABLE'
              ? 'text-positive'
              : k.statusFlag === 'CRITICAL'
                ? 'text-negative'
                : k.statusFlag === 'WARNING'
                  ? 'text-warning'
                  : 'text-ink-muted'
          }`}
        >
          {k.statusFlag}
        </span>
      ),
    },
    {
      key: 'drill',
      header: 'Drill-Down',
      render: (k) =>
        onNavigate ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onNavigate(k.definition.drilldownRoute as RouteId)}
          >
            Buka {k.definition.drilldownRoute}
          </Button>
        ) : (
          <span className="font-mono text-[11px]">{k.definition.drilldownRoute}</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <SurfacePanel
        title="Advanced Business Analytics & Single-Source KPI Dictionary"
        subtitle="Seluruh KPI dihitung langsung oleh mesin kalkulasi terpusat dari transaksi aktual tanpa angka dummy."
      >
        <div className="flex flex-wrap gap-2 border-b border-subtle pb-4 mb-4">
          {(
            ['ALL', 'REVENUE', 'COST', 'PROFITABILITY', 'OPERATIONAL', 'WORKING_CAPITAL', 'FINANCIAL_PERFORMANCE'] as DomainFilter[]
          ).map((g) => (
            <Button
              key={g}
              size="sm"
              variant={domain === g ? 'primary' : 'secondary'}
              onClick={() => setDomain(g)}
            >
              {g.replace(/_/g, ' ')}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {filteredKpis.slice(0, 4).map((k) => (
            <div key={k.definition.kpiCode} className="rounded-md border border-subtle bg-canvas p-4">
              <p className="text-[11px] font-mono text-ink-muted">{k.definition.domainGroup}</p>
              <p className="text-xs font-medium text-ink-secondary mt-0.5">{k.definition.kpiName}</p>
              <p className="text-lg font-mono font-semibold text-ink-primary mt-1">{k.displayValue}</p>
              <p className="text-[11px] text-ink-muted mt-1">{k.dataBasisNote}</p>
            </div>
          ))}
        </div>

        <SurfacePanel
          title="Working Capital Parameter Probe (DSO, DIO, DPO, Cash Conversion Cycle)"
          subtitle="Sesuaikan saldo rata-rata AR/Inventory/AP dan jumlah hari periode (misal 30/90/365) untuk menghitung CCC secara presisi."
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-2">
            <TextInput
              label="Avg Accounts Receivable"
              value={effectiveWc.averageAccountsReceivable}
              onChange={(e) => setWcOverrides({ ...effectiveWc, averageAccountsReceivable: e.target.value })}
            />
            <TextInput
              label="Avg Inventory"
              value={effectiveWc.averageInventory}
              onChange={(e) => setWcOverrides({ ...effectiveWc, averageInventory: e.target.value })}
            />
            <TextInput
              label="Avg Accounts Payable"
              value={effectiveWc.averageAccountsPayable}
              onChange={(e) => setWcOverrides({ ...effectiveWc, averageAccountsPayable: e.target.value })}
            />
            <TextInput
              label="Period Days"
              value={effectiveWc.periodDays}
              onChange={(e) => setWcOverrides({ ...effectiveWc, periodDays: e.target.value })}
            />
          </div>
        </SurfacePanel>

        <div className="mt-6">
          <DataTable
            columns={columns}
            rows={filteredKpis}
            getRowKey={(k) => k.definition.kpiCode}
            emptyTitle="Tidak ada KPI pada domain ini"
          />
        </div>
      </SurfacePanel>
    </div>
  );
}
