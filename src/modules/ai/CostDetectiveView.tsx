import { useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert, ErrorState, Modal, TableSkeleton } from '../../components/ui/Feedback.tsx';
import { formatTabularNumber } from '../../lib/decimal.ts';
import {
  biIntelligenceService,
  type CostDetectionRecord,
  type CostSavingsRecord,
} from '../../services/domain/biIntelligenceService.ts';
import { downloadCsvFile, useWorkspaceBundles } from '../shared/useWorkspaceBundles.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';

export function CostDetectiveView() {
  const { canAccess } = useAppSession();
  const { catalog, transactions, planning, bi, setBi, loading, error, reload, serviceContext } = useWorkspaceBundles();

  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [thresholdPct, setThresholdPct] = useState('5');
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Investigation Modal
  const [selectedDetection, setSelectedDetection] = useState<CostDetectionRecord | null>(null);
  const [invStatus, setInvStatus] = useState<CostDetectionRecord['status']>('INVESTIGATING');
  const [invOwner, setInvOwner] = useState('Cost Accountant');
  const [invNotes, setInvNotes] = useState('');

  // Verified Savings Entry
  const [savStage, setSavStage] = useState<CostSavingsRecord['savingsStage']>('POTENTIAL');
  const [savAmount, setSavAmount] = useState('12500000');
  const [savBaseline, setSavBaseline] = useState('Harga beli historis IDR 42,000/kg');
  const [savPeriod, setSavPeriod] = useState('2026-11 vs 2026-12');
  const [savMethod, setSavMethod] = useState('Selisih tarif PO baru terhadap harga referensi kontrak sebelumnya.');
  const [savEvidence, setSavEvidence] = useState('PO Renegosiasi & Nota Kredit Pemasok');

  const filteredDetections = useMemo(() => {
    if (!bi) return [];
    if (severityFilter === 'ALL') return bi.detections;
    return bi.detections.filter((dItem) => dItem.severity === severityFilter);
  }, [bi, severityFilter]);

  if (loading) {
    return (
      <SurfacePanel title="Cost Detective & Savings Verification" subtitle="Memuat mesin deteksi anomali biaya...">
        <TableSkeleton rows={4} columns={5} />
      </SurfacePanel>
    );
  }

  if (error || !catalog || !planning || !bi || !serviceContext) {
    return <ErrorState title="Gagal memuat Cost Detective" message={error ?? 'Context tidak tersedia.'} onRetry={reload} />;
  }

  const currency = catalog.functionalCurrency || 'IDR';
  const scale = currency === 'IDR' ? 0 : 2;

  const handleRunScan = async () => {
    setActionError(null);
    setNotice(null);
    try {
      const updated = await biIntelligenceService.runCostDetectiveScan({
        ctx: serviceContext,
        catalog,
        transactions,
        planning,
        costThresholdPct: Number(thresholdPct) || 5,
      });
      setBi(updated);
      setNotice(`Pemindaian Cost Detective selesai: ${updated.detections.length} temuan teridentifikasi dari ledger & anggaran.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memindai anomali biaya.');
    }
  };

  const handleSaveInvestigation = async () => {
    if (!selectedDetection) return;
    setActionError(null);
    try {
      const updated = await biIntelligenceService.updateDetectionStatus({
        ctx: serviceContext,
        catalog,
        transactions,
        detectionId: selectedDetection.id,
        status: invStatus,
        assignedOwner: invOwner,
        resolutionNotes: invNotes,
      });
      setBi(updated);
      setSelectedDetection(null);
      setNotice(`Investigasi temuan "${selectedDetection.detectionType}" diperbarui ke status ${invStatus}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memperbarui status investigasi.');
    }
  };

  const handleAddSavings = async () => {
    const refDetection = bi.detections[0];
    if (!refDetection) {
      setActionError('Jalankan pemindaian Cost Detective terlebih dahulu sebelum mencatat savings terverifikasi.');
      return;
    }
    setActionError(null);
    try {
      const updated = await biIntelligenceService.recordVerifiedSavings({
        ctx: serviceContext,
        catalog,
        transactions,
        detectionId: refDetection.id,
        savingsStage: savStage,
        amount: savAmount,
        baselineReference: savBaseline,
        comparisonPeriod: savPeriod,
        measurementMethodology: savMethod,
        verificationEvidence: savEvidence,
      });
      setBi(updated);
      setNotice(`Penghematan tahap ${savStage} sebesar ${formatTabularNumber(savAmount, scale)} ${currency} tercatat.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mencatat verified savings.');
    }
  };

  const detectionCols: DataColumn<CostDetectionRecord>[] = [
    {
      key: 'type',
      header: 'Temuan & Kategori',
      render: (dItem) => (
        <div>
          <p className="font-medium text-ink-primary">{dItem.detectionType}</p>
          <p className="text-[11px] font-mono text-ink-muted">{dItem.detectionCategory} · {dItem.detectionMethod}</p>
        </div>
      ),
    },
    { key: 'acct', header: 'Akun / Objek', render: (dItem) => dItem.affectedAccountCode },
    { key: 'actual', header: `Aktual (${currency})`, align: 'right', render: (dItem) => formatTabularNumber(dItem.actualValue, scale) },
    { key: 'impact', header: `Est. Dampak (${currency})`, align: 'right', render: (dItem) => formatTabularNumber(dItem.estimatedFinancialImpact, scale) },
    {
      key: 'sev',
      header: 'Severity',
      render: (dItem) => (
        <span className={`font-mono text-[11px] font-semibold ${dItem.severity === 'CRITICAL' ? 'text-negative' : dItem.severity === 'HIGH' ? 'text-warning' : 'text-ink-primary'}`}>
          {dItem.severity}
        </span>
      ),
    },
    { key: 'status', header: 'Status', render: (dItem) => <span className="font-mono text-[11px]">{dItem.status}</span> },
    { key: 'ev', header: 'Bukti Terukur', render: (dItem) => <span className="text-[11px] text-ink-secondary">{dItem.evidenceSummary}</span> },
    {
      key: 'act',
      header: 'Tindak Lanjut',
      render: (dItem) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setSelectedDetection(dItem);
            setInvStatus(dItem.status);
            setInvOwner(dItem.assignedOwner);
            setInvNotes(dItem.resolutionNotes);
          }}
        >
          Investigasi
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <SurfacePanel
        title="Cost Detective — Anomaly, Inefficiency & Leakage Scanner"
        subtitle="Deteksi otomatis berbasis aturan (Threshold, Budget Variance, Duplicate, Unmapped Cost Center) dan statistik (Z-Score & IQR dengan penjaga minimum sampel)."
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={bi.detections.length === 0}
              onClick={() =>
                downloadCsvFile('cost-detective-findings.csv', biIntelligenceService.exportDetectionsCsv(bi.detections))
              }
            >
              Export CSV
            </Button>
            <Button size="sm" disabled={!canAccess('ai:query')} onClick={handleRunScan}>
              Jalankan Pemindaian Cost Detective
            </Button>
          </div>
        }
      >
        {notice && <div className="mb-4"><Alert tone="positive" title="Cost Detective">{notice}</Alert></div>}
        {actionError && <div className="mb-4"><Alert tone="negative" title="Validasi Gagal">{actionError}</Alert></div>}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
          <TextInput label="Threshold Varians Budget (%)" value={thresholdPct} onChange={(e) => setThresholdPct(e.target.value)} />
          <SelectInput
            label="Filter Severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Semua Severity' },
              { value: 'CRITICAL', label: 'CRITICAL' },
              { value: 'HIGH', label: 'HIGH' },
              { value: 'MEDIUM', label: 'MEDIUM' },
              { value: 'LOW', label: 'LOW' },
            ]}
          />
          <div className="rounded-md border border-subtle bg-canvas p-3">
            <p className="text-xs text-ink-secondary">Total Temuan Terbuka</p>
            <p className="text-lg font-mono font-semibold text-ink-primary">{bi.detections.filter((d) => d.status !== 'RESOLVED' && d.status !== 'DISMISSED').length}</p>
          </div>
          <div className="rounded-md border border-subtle bg-canvas p-3">
            <p className="text-xs text-ink-secondary">Savings Tercatat</p>
            <p className="text-lg font-mono font-semibold text-positive">{bi.savings.length} Catatan</p>
          </div>
        </div>

        <DataTable
          columns={detectionCols}
          rows={filteredDetections}
          getRowKey={(dItem) => dItem.id}
          emptyTitle="Belum ada temuan anomali atau belum dipindai"
          emptyDescription="Klik 'Jalankan Pemindaian Cost Detective' untuk mengaudit transaksi ledger, budget vs actual, dan duplikasi biaya."
        />

        <div className="mt-6">
          <SurfacePanel
            title="Verified Cost Savings Tracking (Potential → Approved → Implemented → Realized)"
            subtitle="Mengukur penghematan biaya nyata dengan baseline historis, periode perbandingan, dan bukti verifikasi."
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <SelectInput
                label="Tahap Savings"
                value={savStage}
                onChange={(e) => setSavStage(e.target.value as CostSavingsRecord['savingsStage'])}
                options={[
                  { value: 'POTENTIAL', label: 'POTENTIAL' },
                  { value: 'APPROVED', label: 'APPROVED (Membutuhkan Izin Approve)' },
                  { value: 'IMPLEMENTED', label: 'IMPLEMENTED' },
                  { value: 'REALIZED', label: 'REALIZED (Terverifikasi Keuangan)' },
                ]}
              />
              <TextInput label={`Nominal Penghematan (${currency})`} value={savAmount} onChange={(e) => setSavAmount(e.target.value)} />
              <TextInput label="Periode Pembanding" value={savPeriod} onChange={(e) => setSavPeriod(e.target.value)} />
              <TextInput label="Referensi Baseline" value={savBaseline} onChange={(e) => setSavBaseline(e.target.value)} />
              <TextInput label="Metodologi Pengukuran" value={savMethod} onChange={(e) => setSavMethod(e.target.value)} />
              <TextInput label="Bukti Verifikasi" value={savEvidence} onChange={(e) => setSavEvidence(e.target.value)} />
            </div>
            {canAccess('planning:write') && (
              <Button size="sm" onClick={handleAddSavings}>Catat Verified Cost Savings</Button>
            )}

            <div className="mt-4">
              <DataTable<CostSavingsRecord>
                columns={[
                  { key: 'stage', header: 'Tahap', render: (s) => <span className="font-mono font-semibold">{s.savingsStage}</span> },
                  { key: 'amt', header: `Jumlah (${currency})`, align: 'right', render: (s) => formatTabularNumber(s.amount, scale) },
                  { key: 'base', header: 'Baseline', render: (s) => s.baselineReference },
                  { key: 'period', header: 'Periode', render: (s) => s.comparisonPeriod },
                  { key: 'ev', header: 'Bukti', render: (s) => s.verificationEvidence },
                ]}
                rows={bi.savings}
                getRowKey={(s) => s.id}
                emptyTitle="Belum ada catatan cost savings"
              />
            </div>
          </SurfacePanel>
        </div>
      </SurfacePanel>

      <Modal
        isOpen={Boolean(selectedDetection)}
        title={selectedDetection ? `Investigasi: ${selectedDetection.detectionType}` : 'Investigasi'}
        onClose={() => setSelectedDetection(null)}
      >
        {selectedDetection && (
          <div className="space-y-3 text-xs">
            <p className="text-ink-secondary">{selectedDetection.evidenceSummary}</p>
            <p className="text-ink-muted">Rekomendasi: {selectedDetection.recommendation}</p>
            <SelectInput
              label="Status Investigasi"
              value={invStatus}
              onChange={(e) => setInvStatus(e.target.value as CostDetectionRecord['status'])}
              options={['OPEN', 'INVESTIGATING', 'ACTION_ASSIGNED', 'RESOLVED', 'DISMISSED'].map((s) => ({ value: s, label: s }))}
            />
            <TextInput label="Penanggung Jawab (Owner)" value={invOwner} onChange={(e) => setInvOwner(e.target.value)} />
            <TextInput label="Catatan Resolusi / Tindak Lanjut" value={invNotes} onChange={(e) => setInvNotes(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button size="sm" variant="secondary" onClick={() => setSelectedDetection(null)}>Batal</Button>
              <Button size="sm" onClick={handleSaveInvestigation}>Simpan Investigasi</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
