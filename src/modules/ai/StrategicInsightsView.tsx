import { useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert, ErrorState, TableSkeleton } from '../../components/ui/Feedback.tsx';
import {
  biIntelligenceService,
  type StrategicActionRecord,
  type StrategicInsightRecord,
} from '../../services/domain/biIntelligenceService.ts';
import { useWorkspaceBundles } from '../shared/useWorkspaceBundles.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';

export function StrategicInsightsView() {
  const { canAccess } = useAppSession();
  const { catalog, transactions, planning, bi, setBi, loading, error, reload, serviceContext } = useWorkspaceBundles();

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Custom Insight form
  const [title, setTitle] = useState('Optimasi Kapasitas & Efisiensi Energi Assembly Line A');
  const [framework, setFramework] = useState<StrategicInsightRecord['framework']>('VALUE_CHAIN');
  const [observedIssue, setObservedIssue] = useState('Beban utilitas pabrik mencapai IDR 64.2 juta pada periode berjalan.');
  const [strategy, setStrategy] = useState('Penjadwalan batch produksi di luar jam beban puncak dan audit motor penggerak.');
  const [impactNum, setImpactNum] = useState('4');
  const [urgencyNum, setUrgencyNum] = useState('4');
  const [alignNum, setAlignNum] = useState('5');
  const [feasNum, setFeasNum] = useState('4');

  const kpis = useMemo(() => {
    if (!catalog || !bi) return [];
    return biIntelligenceService.computeCentralKpis({
      transactions,
      workingCapital: bi.workingCapital,
      catalog,
    });
  }, [catalog, transactions, bi]);

  if (loading) {
    return (
      <SurfacePanel title="Strategic Insights Engine & Action Tracker" subtitle="Menyiapkan sintesis strategis lintas modul...">
        <TableSkeleton rows={4} columns={5} />
      </SurfacePanel>
    );
  }

  if (error || !catalog || !planning || !bi || !serviceContext) {
    return <ErrorState title="Gagal memuat Strategic Insights" message={error ?? 'Context tidak tersedia.'} onRetry={reload} />;
  }

  const handleSynthesize = async () => {
    setActionError(null);
    setNotice(null);
    try {
      const updated = await biIntelligenceService.synthesizeStrategicInsights({
        ctx: serviceContext,
        catalog,
        transactions,
        kpis,
        planning,
      });
      setBi(updated);
      setNotice(`Sintesis lintas modul selesai (${updated.insights.length} insight & ${updated.actions.length} rencana aksi).`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mensintesis insight strategis.');
    }
  };

  const handleCreateCustom = async () => {
    setActionError(null);
    try {
      const updated = await biIntelligenceService.createCustomInsightAndAction({
        ctx: serviceContext,
        catalog,
        transactions,
        insight: {
          title,
          category: 'Operational Strategy',
          framework,
          businessContext: 'Inisiatif perbaikan biaya internal & margin produk.',
          observedIssue,
          supportingEvidence: 'Data transaksi aktual & laporan KPI periode berjalan.',
          rootCause: 'Konsumsi energi & idle time belum teroptimasi.',
          financialImpact: 'Target efisiensi 8%–12% pada overhead pabrik',
          strategicImplication: 'Menurunkan biaya per unit serta memperkuat daya saing harga.',
          recommendedStrategy: strategy,
          complexity: 'MEDIUM',
          expectedBenefit: 'Peningkatan Operating Margin 1.5–2.0 poin persentase',
          riskSummary: 'Memerlukan koordinasi jadwal shift produksi.',
          kpiTarget: 'COGS Ratio turun >= 1.5%',
          responsibleOwner: 'Operations & Finance Manager',
          reviewDate: '2026-12-20',
        },
        scores: {
          financialImpact1to5: Number(impactNum) || 4,
          urgency1to5: Number(urgencyNum) || 4,
          strategicAlignment1to5: Number(alignNum) || 4,
          feasibility1to5: Number(feasNum) || 4,
        },
        initialActionTitle: strategy,
      });
      setBi(updated);
      setNotice(`Insight "${title}" & Action Plan terkait berhasil ditambahkan.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal membuat strategic insight.');
    }
  };

  const handleActionStep = async (action: StrategicActionRecord, status: StrategicActionRecord['status'], progress: number) => {
    setActionError(null);
    try {
      const updated = await biIntelligenceService.updateStrategicAction({
        ctx: serviceContext,
        catalog,
        transactions,
        actionId: action.id,
        status,
        progressPct: progress,
      });
      setBi(updated);
      setNotice(`Action plan "${action.actionTitle}" diperbarui menjadi ${status} (${progress}%).`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memperbarui status action plan.');
    }
  };

  const insightCols: DataColumn<StrategicInsightRecord>[] = [
    {
      key: 'title',
      header: 'Insight & Framework',
      render: (i) => (
        <div>
          <p className="font-medium text-ink-primary">{i.title}</p>
          <p className="text-[11px] font-mono text-ink-muted">{i.framework} · {i.category}</p>
        </div>
      ),
    },
    { key: 'issue', header: 'Isu & Bukti', render: (i) => <span className="text-ink-secondary">{i.observedIssue}</span> },
    { key: 'strat', header: 'Strategi Rekomendasi', render: (i) => i.recommendedStrategy },
    { key: 'score', header: 'Priority (35/25/20/20)', align: 'right', render: (i) => <span className="font-mono font-semibold">{i.priorityScore}/5 ({i.priorityNormalized100}%)</span> },
    { key: 'horizon', header: 'Horizon', render: (i) => <span className="font-mono text-[11px]">{i.horizon}</span> },
    { key: 'owner', header: 'Owner', render: (i) => i.responsibleOwner },
  ];

  const actionCols: DataColumn<StrategicActionRecord>[] = [
    { key: 'title', header: 'Rencana Tindak Lanjut', render: (a) => <span className="font-medium">{a.actionTitle}</span> },
    { key: 'owner', header: 'Owner', render: (a) => a.ownerName },
    { key: 'due', header: 'Tenggat', render: (a) => <span className="font-mono">{a.dueDate}</span> },
    { key: 'status', header: 'Status', render: (a) => <span className="font-mono text-[11px]">{a.status} ({a.progressPct}%)</span> },
    {
      key: 'ops',
      header: 'Kontrol Progres',
      render: (a) => (
        <div className="flex flex-wrap gap-1">
          {canAccess('financial:approve') && a.status === 'PROPOSED' && (
            <Button size="sm" variant="primary" onClick={() => handleActionStep(a, 'APPROVED', 25)}>Approve</Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => handleActionStep(a, 'IN_PROGRESS', 60)}>In Progress (60%)</Button>
          <Button size="sm" variant="secondary" onClick={() => handleActionStep(a, 'COMPLETED', 100)}>Complete (100%)</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <SurfacePanel
        title="Strategic Insight Engine & Decision Action Tracker"
        subtitle="Sintesis lintas modul (KPI, Budget, Cost Detective, Economic Intelligence) dengan pembobotan prioritas 35% Dampak + 25% Urgensi + 20% Keselarasan + 20% Kelayakan."
        action={
          <Button size="sm" disabled={!canAccess('ai:query')} onClick={handleSynthesize}>
            Sintesis Insight Lintas Modul
          </Button>
        }
      >
        {notice && <div className="mb-4"><Alert tone="positive" title="Strategic Engine">{notice}</Alert></div>}
        {actionError && <div className="mb-4"><Alert tone="negative" title="Validasi Gagal">{actionError}</Alert></div>}

        <div className="mb-6">
          <DataTable
            columns={insightCols}
            rows={bi.insights}
            getRowKey={(i) => i.id}
            emptyTitle="Belum ada Strategic Insight"
            emptyDescription="Klik 'Sintesis Insight Lintas Modul' untuk menarik sinyal dari KPI aktual, Cost Detective, dan Risiko Makro."
          />
        </div>

        {canAccess('planning:write') && (
          <SurfacePanel
            title="Tambah Inisiatif Strategis Kustom"
            subtitle="Mendukung kerangka analisis SWOT, PESTEL, Five Forces, Value Chain, dan Unit Economics."
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
              <TextInput label="Judul Insight Strategis" value={title} onChange={(e) => setTitle(e.target.value)} />
              <SelectInput
                label="Kerangka Kerja (Framework)"
                value={framework}
                onChange={(e) => setFramework(e.target.value as StrategicInsightRecord['framework'])}
                options={['SWOT', 'PESTEL', 'FIVE_FORCES', 'VALUE_CHAIN', 'UNIT_ECONOMICS'].map((f) => ({ value: f, label: f }))}
              />
              <TextInput label="Isu Teramati" value={observedIssue} onChange={(e) => setObservedIssue(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-4">
              <div className="md:col-span-1">
                <TextInput label="Impact (1–5)" value={impactNum} onChange={(e) => setImpactNum(e.target.value)} />
              </div>
              <TextInput label="Urgency (1–5)" value={urgencyNum} onChange={(e) => setUrgencyNum(e.target.value)} />
              <TextInput label="Alignment (1–5)" value={alignNum} onChange={(e) => setAlignNum(e.target.value)} />
              <TextInput label="Feasibility (1–5)" value={feasNum} onChange={(e) => setFeasNum(e.target.value)} />
              <TextInput label="Strategi Utama" value={strategy} onChange={(e) => setStrategy(e.target.value)} />
            </div>
            <Button size="sm" onClick={handleCreateCustom}>Simpan Insight &amp; Action Plan</Button>
          </SurfacePanel>
        )}

        <div className="mt-6">
          <SurfacePanel title="Action Plan Implementation Tracker" subtitle="Pelacakan persetujuan dan kemajuan eksekusi rekomendasi strategis.">
            <DataTable
              columns={actionCols}
              rows={bi.actions}
              getRowKey={(a) => a.id}
              emptyTitle="Belum ada action plan"
            />
          </SurfacePanel>
        </div>
      </SurfacePanel>
    </div>
  );
}
