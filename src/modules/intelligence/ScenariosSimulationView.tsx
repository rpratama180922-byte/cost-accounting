import { useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable } from '../../components/ui/DataTable.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert, ErrorState, TableSkeleton } from '../../components/ui/Feedback.tsx';
import { formatTabularNumber } from '../../lib/decimal.ts';
import { biIntelligenceService, type ScenarioRecord } from '../../services/domain/biIntelligenceService.ts';
import { runDeterministicScenario, type ScenarioType } from '../../core/calculation/intelligence/biIntelligenceEngine.ts';
import { useWorkspaceBundles } from '../shared/useWorkspaceBundles.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';

export function ScenariosSimulationView() {
  const { canAccess } = useAppSession();
  const { catalog, transactions, bi, setBi, loading, error, reload, serviceContext } = useWorkspaceBundles();

  const [selectedScenarioId, setSelectedScenarioId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // New scenario inputs
  const [code, setCode] = useState('SCN-CUSTOM-01');
  const [name, setName] = useState('Skenario Efisiensi Energi & Ekspansi Volume');
  const [scType, setScType] = useState<ScenarioType>('CUSTOM');
  const [volDelta, setVolDelta] = useState('8');
  const [priceDelta, setPriceDelta] = useState('2');
  const [matDelta, setMatDelta] = useState('-3');
  const [opexDelta, setOpexDelta] = useState('1');
  const [fxDelta, setFxDelta] = useState('4');

  // Monte Carlo params
  const [mcSeed, setMcSeed] = useState('202611');
  const [mcIterations, setMcIterations] = useState('1000');
  const [demandMin, setDemandMin] = useState('-15');
  const [demandMode, setDemandMode] = useState('5');
  const [demandMax, setDemandMax] = useState('20');
  const [matStd, setMatStd] = useState('6');
  const [fxStd, setFxStd] = useState('4');

  const activeScenario = useMemo(() => {
    if (!bi || bi.scenarios.length === 0) return null;
    return bi.scenarios.find((s) => s.id === selectedScenarioId) ?? bi.scenarios[0];
  }, [bi, selectedScenarioId]);

  const currency = catalog?.functionalCurrency ?? 'IDR';
  const scale = currency === 'IDR' ? 0 : 2;

  const livePreview = useMemo(() => {
    const base = activeScenario?.inputs;
    if (!base) return null;
    try {
      return runDeterministicScenario({
        ...base,
        volumeChangePct: volDelta || '0',
        priceChangePct: priceDelta || '0',
        materialCostChangePct: matDelta || '0',
        opexChangePct: opexDelta || '0',
        fxShockPct: fxDelta || '0',
      });
    } catch {
      return null;
    }
  }, [activeScenario, volDelta, priceDelta, matDelta, opexDelta, fxDelta]);

  if (loading) {
    return (
      <SurfacePanel title="Scenario Planning & Monte Carlo Simulation" subtitle="Memuat model skenario...">
        <TableSkeleton rows={4} columns={5} />
      </SurfacePanel>
    );
  }

  if (error || !catalog || !bi || !serviceContext) {
    return <ErrorState title="Gagal memuat Scenarios" message={error ?? 'Context tidak tersedia.'} onRetry={reload} />;
  }

  const handleSaveScenario = async () => {
    if (!activeScenario) return;
    setActionError(null);
    setNotice(null);
    try {
      const updated = await biIntelligenceService.saveScenario({
        ctx: serviceContext,
        catalog,
        transactions,
        code,
        name,
        scenarioType: scType,
        description: `Vol ${volDelta}%, Price ${priceDelta}%, Material ${matDelta}%, OPEX ${opexDelta}%, FX ${fxDelta}%`,
        inputs: {
          ...activeScenario.inputs,
          volumeChangePct: volDelta || '0',
          priceChangePct: priceDelta || '0',
          materialCostChangePct: matDelta || '0',
          opexChangePct: opexDelta || '0',
          fxShockPct: fxDelta || '0',
        },
      });
      setBi(updated);
      setSelectedScenarioId(updated.scenarios[0]?.id ?? '');
      setNotice(`Skenario "${code}" tersimpan sebagai DRAFT.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menyimpan skenario.');
    }
  };

  const handleLifecycleAction = async (scenarioId: string, action: 'DUPLICATE' | 'APPROVE' | 'ARCHIVE') => {
    setActionError(null);
    try {
      const updated = await biIntelligenceService.updateScenarioStatus({
        ctx: serviceContext,
        catalog,
        transactions,
        scenarioId,
        action,
      });
      setBi(updated);
      setNotice(`Aksi skenario (${action}) berhasil dijalankan.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Aksi skenario ditolak.');
    }
  };

  const handleRunMonteCarlo = async () => {
    if (!activeScenario) return;
    setActionError(null);
    try {
      const updated = await biIntelligenceService.runAndStoreMonteCarlo({
        ctx: serviceContext,
        catalog,
        transactions,
        scenarioId: activeScenario.id,
        seed: Number(mcSeed) || 202611,
        iterations: Number(mcIterations) || 1000,
        demandGrowthTriangular: {
          minPct: Number(demandMin) || -15,
          modePct: Number(demandMode) || 5,
          maxPct: Number(demandMax) || 20,
        },
        materialCostNormal: { meanPct: Number(matDelta) || 0, stdDevPct: Number(matStd) || 6 },
        fxShockNormal: { meanPct: Number(fxDelta) || 0, stdDevPct: Number(fxStd) || 4 },
      });
      setBi(updated);
      setNotice(`Simulasi Monte Carlo (${mcIterations} iterasi, seed=${mcSeed}) selesai dan tersimpan.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menjalankan simulasi Monte Carlo.');
    }
  };

  return (
    <div className="space-y-6">
      <SurfacePanel
        title="Scenario Modeling, Stress Testing & Monte Carlo Risk Simulation"
        subtitle="Simulasi deterministik What-If (Volume, Harga, Material, OPEX, FX) dan probabilistik Monte Carlo reproduksibel berbasis explicit seed."
        action={
          <SelectInput
            aria-label="Pilih Skenario Aktif"
            value={activeScenario?.id ?? ''}
            onChange={(e) => setSelectedScenarioId(e.target.value)}
            options={bi.scenarios.map((s) => ({
              value: s.id,
              label: `${s.code} · ${s.name} (${s.status})`,
            }))}
          />
        }
      >
        {notice && (
          <div className="mb-4">
            <Alert tone="positive" title="Simulasi Diperbarui">{notice}</Alert>
          </div>
        )}
        {actionError && (
          <div className="mb-4">
            <Alert tone="negative" title="Gagal Memproses Skenario">{actionError}</Alert>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <SurfacePanel title="What-If Driver Modifiers & Save Scenario" subtitle="Ubah shock driver untuk memproyeksikan Revenue, COGS, EBITDA, Net Profit, Cash Flow, dan BEP.">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <TextInput label="Kode Skenario" value={code} onChange={(e) => setCode(e.target.value)} />
              <TextInput label="Nama Skenario" value={name} onChange={(e) => setName(e.target.value)} />
              <SelectInput
                label="Tipe Skenario"
                value={scType}
                onChange={(e) => setScType(e.target.value as ScenarioType)}
                options={[
                  { value: 'BASE', label: 'Base Case' },
                  { value: 'OPTIMISTIC', label: 'Optimistic' },
                  { value: 'PESSIMISTIC', label: 'Pessimistic' },
                  { value: 'STRESS_TEST', label: 'Stress Test' },
                  { value: 'BREAK_EVEN', label: 'Break-Even' },
                  { value: 'MANAGEMENT_INTERVENTION', label: 'Management Intervention' },
                  { value: 'CUSTOM', label: 'Custom What-If' },
                ]}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4">
              <TextInput label="Volume (%)" value={volDelta} onChange={(e) => setVolDelta(e.target.value)} />
              <TextInput label="Harga (%)" value={priceDelta} onChange={(e) => setPriceDelta(e.target.value)} />
              <TextInput label="Material (%)" value={matDelta} onChange={(e) => setMatDelta(e.target.value)} />
              <TextInput label="OPEX (%)" value={opexDelta} onChange={(e) => setOpexDelta(e.target.value)} />
              <TextInput label="FX Shock (%)" value={fxDelta} onChange={(e) => setFxDelta(e.target.value)} />
            </div>
            {livePreview && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 text-xs">
                <div className="rounded border border-subtle p-2.5">
                  <p className="text-ink-muted">Proyeksi Revenue</p>
                  <p className="font-mono font-semibold text-ink-primary">{formatTabularNumber(livePreview.revenue, scale)}</p>
                </div>
                <div className="rounded border border-subtle p-2.5">
                  <p className="text-ink-muted">EBITDA</p>
                  <p className="font-mono font-semibold text-positive">{formatTabularNumber(livePreview.ebitda, scale)}</p>
                </div>
                <div className="rounded border border-subtle p-2.5">
                  <p className="text-ink-muted">Net Profit</p>
                  <p className={`font-mono font-semibold ${Number(livePreview.netProfit) >= 0 ? 'text-positive' : 'text-negative'}`}>
                    {formatTabularNumber(livePreview.netProfit, scale)}
                  </p>
                </div>
                <div className="rounded border border-subtle p-2.5">
                  <p className="text-ink-muted">Closing Cash</p>
                  <p className="font-mono font-semibold text-ink-primary">{formatTabularNumber(livePreview.closingCash, scale)}</p>
                </div>
              </div>
            )}
            {canAccess('planning:write') && (
              <Button size="sm" onClick={handleSaveScenario}>Simpan Skenario Baru</Button>
            )}
          </SurfacePanel>

          <SurfacePanel
            title="Seeded Monte Carlo Risk Simulation"
            subtitle={`Skenario aktif: ${activeScenario?.name ?? '-'} · Distribusi Triangular (Demand) & Normal (Material/FX).`}
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
              <TextInput label="Deterministic Seed" value={mcSeed} onChange={(e) => setMcSeed(e.target.value)} />
              <TextInput label="Iterasi (100..10000)" value={mcIterations} onChange={(e) => setMcIterations(e.target.value)} />
              <TextInput label="StdDev Material (%)" value={matStd} onChange={(e) => setMatStd(e.target.value)} />
              <TextInput label="StdDev FX (%)" value={fxStd} onChange={(e) => setFxStd(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-3 mb-4">
              <TextInput label="Demand Min (%)" value={demandMin} onChange={(e) => setDemandMin(e.target.value)} />
              <TextInput label="Demand Mode (%)" value={demandMode} onChange={(e) => setDemandMode(e.target.value)} />
              <TextInput label="Demand Max (%)" value={demandMax} onChange={(e) => setDemandMax(e.target.value)} />
            </div>
            {canAccess('planning:write') && (
              <Button size="sm" onClick={handleRunMonteCarlo}>Jalankan Simulasi Monte Carlo</Button>
            )}
            {activeScenario?.monteCarlo && (
              <div className="mt-4 space-y-2 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="rounded border border-subtle p-2.5">
                    <p className="text-ink-muted">EBITDA P10 / P50 / P90</p>
                    <p className="font-mono text-ink-primary mt-0.5">
                      {formatTabularNumber(activeScenario.monteCarlo.ebitdaP10, scale)} /{' '}
                      {formatTabularNumber(activeScenario.monteCarlo.ebitdaP50, scale)} /{' '}
                      {formatTabularNumber(activeScenario.monteCarlo.ebitdaP90, scale)}
                    </p>
                  </div>
                  <div className="rounded border border-subtle p-2.5">
                    <p className="text-ink-muted">Prob. Laba Negatif</p>
                    <p className="font-mono font-semibold text-warning mt-0.5">
                      {activeScenario.monteCarlo.probabilityNegativeProfitPct}%
                    </p>
                  </div>
                  <div className="rounded border border-subtle p-2.5">
                    <p className="text-ink-muted">Prob. Cash Shortfall</p>
                    <p className="font-mono font-semibold text-negative mt-0.5">
                      {activeScenario.monteCarlo.probabilityCashShortfallPct}%
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-ink-muted">{activeScenario.monteCarlo.disclaimer}</p>
              </div>
            )}
          </SurfacePanel>
        </div>

        <DataTable<ScenarioRecord>
          columns={[
            { key: 'code', header: 'Kode', render: (s) => <span className="font-mono">{s.code}</span> },
            { key: 'name', header: 'Skenario', render: (s) => <span className="font-medium">{s.name}</span> },
            { key: 'type', header: 'Tipe', render: (s) => <span className="font-mono text-[11px]">{s.scenarioType}</span> },
            { key: 'rev', header: `Revenue (${currency})`, align: 'right', render: (s) => formatTabularNumber(s.projection.revenue, scale) },
            { key: 'ebitda', header: `EBITDA (${currency})`, align: 'right', render: (s) => formatTabularNumber(s.projection.ebitda, scale) },
            { key: 'net', header: `Net Profit (${currency})`, align: 'right', render: (s) => formatTabularNumber(s.projection.netProfit, scale) },
            { key: 'cash', header: `Closing Cash (${currency})`, align: 'right', render: (s) => formatTabularNumber(s.projection.closingCash, scale) },
            { key: 'status', header: 'Status', render: (s) => <span className="font-mono text-[11px]">{s.status}</span> },
            {
              key: 'actions',
              header: 'Aksi',
              render: (s) => (
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => handleLifecycleAction(s.id, 'DUPLICATE')}>Duplicate</Button>
                  {canAccess('financial:approve') && s.status !== 'APPROVED' && (
                    <Button size="sm" variant="primary" onClick={() => handleLifecycleAction(s.id, 'APPROVE')}>Approve</Button>
                  )}
                  {s.status !== 'ARCHIVED' && (
                    <Button size="sm" variant="secondary" onClick={() => handleLifecycleAction(s.id, 'ARCHIVE')}>Archive</Button>
                  )}
                </div>
              ),
            },
          ]}
          rows={bi.scenarios}
          getRowKey={(s) => s.id}
          emptyTitle="Belum ada skenario tersimpan"
        />
      </SurfacePanel>
    </div>
  );
}
