import { useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable } from '../../components/ui/DataTable.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert, ErrorState, TableSkeleton } from '../../components/ui/Feedback.tsx';
import { formatTabularNumber } from '../../lib/decimal.ts';
import {
  biIntelligenceService,
  type CompanyExposureRecord,
  type EconomicAssessmentRow,
  type EconomicCategory,
  type EconomicIndicatorRecord,
} from '../../services/domain/biIntelligenceService.ts';
import { useWorkspaceBundles } from '../shared/useWorkspaceBundles.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';

const ECON_CATEGORIES: EconomicCategory[] = [
  'INFLATION', 'INTEREST_RATE', 'EXCHANGE_RATE', 'GDP_GROWTH', 'CONSUMER_SPENDING',
  'COMMODITY_PRICE', 'ENERGY_PRICE', 'MINIMUM_WAGE', 'UNEMPLOYMENT', 'FREIGHT_COST',
  'INDUSTRIAL_PRODUCTION', 'TRADE_EXPORT', 'IMPORT_DATA', 'GOVERNMENT_POLICY',
  'TAX_REGULATION', 'INDUSTRY_DEMAND',
];

export function EconomicIntelligenceView() {
  const { canAccess } = useAppSession();
  const { catalog, transactions, bi, setBi, loading, error, reload, serviceContext } = useWorkspaceBundles();

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Add Indicator
  const [indCat, setIndCat] = useState<EconomicCategory>('INFLATION');
  const [indCode, setIndCode] = useState('ID_CPI_YOY');
  const [indName, setIndName] = useState('Inflasi Umum Tahunan (CPI YoY)');
  const [indCurr, setIndCurr] = useState('2.85');
  const [indPrev, setIndPrev] = useState('2.60');
  const [indUnit, setIndUnit] = useState('%');
  const [indSource, setIndSource] = useState('BPS / Bank Indonesia');
  const [indDate, setIndDate] = useState('2026-11-01');
  const [indLimit, setIndLimit] = useState('Data nasional CPI; komponen bahan baku manufaktur dapat berbeda.');

  // Add Exposure
  const [expCat, setExpCat] = useState<EconomicCategory>('INFLATION');
  const [expDesc, setExpDesc] = useState('Biaya Logistik & Distribusi Darat');
  const [expTarget, setExpTarget] = useState<CompanyExposureRecord['impactTarget']>('LOGISTICS_COST');
  const [expAmt, setExpAmt] = useState('85000000');
  const [expSens, setExpSens] = useState('0.90');

  // Configurable RPS Weights
  const [weightsDraft, setWeightsDraft] = useState<{
    financialExposure: string;
    operationalDependency: string;
    businessSensitivity: string;
    probability: string;
    duration: string;
    lackOfControllability: string;
  } | null>(null);

  const effectiveWeights = weightsDraft ?? (bi
    ? {
        financialExposure: String(bi.rpsWeights.financialExposure),
        operationalDependency: String(bi.rpsWeights.operationalDependency),
        businessSensitivity: String(bi.rpsWeights.businessSensitivity),
        probability: String(bi.rpsWeights.probability),
        duration: String(bi.rpsWeights.duration),
        lackOfControllability: String(bi.rpsWeights.lackOfControllability),
      }
    : null);

  const assessmentSummary = useMemo(() => {
    if (!bi) return { assessments: [], alerts: [] };
    return biIntelligenceService.computeEconomicAssessments(bi);
  }, [bi]);

  if (loading) {
    return (
      <SurfacePanel title="Economic Intelligence & Macro Risk Scoring" subtitle="Memuat indikator ekonomi & eksposur...">
        <TableSkeleton rows={4} columns={5} />
      </SurfacePanel>
    );
  }

  if (error || !catalog || !bi || !serviceContext || !effectiveWeights) {
    return <ErrorState title="Gagal memuat Economic Intelligence" message={error ?? 'Context tidak tersedia.'} onRetry={reload} />;
  }

  const currency = catalog.functionalCurrency || 'IDR';
  const scale = currency === 'IDR' ? 0 : 2;

  const handleAddIndicator = async () => {
    setActionError(null);
    setNotice(null);
    try {
      const updated = await biIntelligenceService.addEconomicIndicator({
        ctx: serviceContext,
        catalog,
        transactions,
        indicator: {
          category: indCat,
          indicatorCode: indCode,
          indicatorName: indName,
          region: 'Indonesia',
          periodLabel: '2026-11',
          currentValue: indCurr,
          previousValue: indPrev,
          unit: indUnit,
          sourceName: indSource,
          publishedAt: indDate,
          limitations: indLimit,
          ingestionMode: 'MANUAL',
        },
      });
      setBi(updated);
      setNotice(`Indikator "${indName}" berhasil disimpan dengan sumber terverifikasi.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menambah indikator.');
    }
  };

  const handleAddExposure = async () => {
    setActionError(null);
    setNotice(null);
    try {
      const updated = await biIntelligenceService.addCompanyExposure({
        ctx: serviceContext,
        catalog,
        transactions,
        exposure: {
          indicatorCategory: expCat,
          businessExposure: expDesc,
          impactTarget: expTarget,
          exposureAmount: expAmt,
          currencyCode: currency,
          sensitivityFactor: expSens,
          scores1to5: {
            financialExposure: 4,
            operationalDependency: 3,
            businessSensitivity: 4,
            probability: 4,
            duration: 3,
            lackOfControllability: 4,
          },
        },
      });
      setBi(updated);
      setNotice(`Eksposur perusahaan "${expDesc}" dipetakan ke kategori ${expCat}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menambah eksposur.');
    }
  };

  const handleSaveWeights = async () => {
    setActionError(null);
    setNotice(null);
    try {
      const updated = await biIntelligenceService.updateRpsWeights({
        ctx: serviceContext,
        catalog,
        transactions,
        weights: {
          financialExposure: Number(effectiveWeights.financialExposure),
          operationalDependency: Number(effectiveWeights.operationalDependency),
          businessSensitivity: Number(effectiveWeights.businessSensitivity),
          probability: Number(effectiveWeights.probability),
          duration: Number(effectiveWeights.duration),
          lackOfControllability: Number(effectiveWeights.lackOfControllability),
        },
      });
      setBi(updated);
      setWeightsDraft(null);
      setNotice('Bobot 6-faktor Risk Priority Score (100%) berhasil diperbarui.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Bobot RPS tidak valid.');
    }
  };

  return (
    <div className="space-y-6">
      <SurfacePanel
        title="Economic Intelligence & 6-Factor Risk Priority Scoring (RPS)"
        subtitle="Pemantauan indikator makro (16 kategori), pemetaan eksposur internal, kalkulasi estimasi dampak biaya/pendapatan masa depan, dan RPS berbobot."
      >
        {notice && (
          <div className="mb-4"><Alert tone="positive" title="Economic Intelligence Diperbarui">{notice}</Alert></div>
        )}
        {actionError && (
          <div className="mb-4"><Alert tone="negative" title="Validasi Gagal">{actionError}</Alert></div>
        )}

        {assessmentSummary.alerts.filter((a) => !a.isAcknowledged).length > 0 && (
          <div className="space-y-2 mb-6">
            {assessmentSummary.alerts
              .filter((a) => !a.isAcknowledged)
              .map((al) => (
                <Alert key={al.id} tone={al.severity === 'CRITICAL' ? 'negative' : 'warning'} title={`[${al.severity}] ${al.title}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{al.summary} · Sumber: {al.sourceAttribution}</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        const updated = await biIntelligenceService.acknowledgeAlert({
                          ctx: serviceContext,
                          catalog,
                          transactions,
                          alert: al,
                        });
                        setBi(updated);
                      }}
                    >
                      Acknowledge
                    </Button>
                  </div>
                </Alert>
              ))}
          </div>
        )}

        <SurfacePanel
          title="Dampak Finansial Makro & Risk Priority Score (Future Estimate — Terpisah dari Aktual)"
          subtitle="Formula: Dampak = Eksposur × % Perubahan Indikator × Faktor Sensitivitas."
        >
          <DataTable<EconomicAssessmentRow>
            columns={[
              { key: 'ind', header: 'Indikator Makro', render: (a) => <span>{a.indicator.indicatorName} ({a.indicator.changeRatePct}%)</span> },
              { key: 'exp', header: 'Eksposur Perusahaan', render: (a) => <span>{a.exposure.businessExposure}</span> },
              { key: 'cost', header: `Est. Dampak Biaya (${currency})`, align: 'right', render: (a) => formatTabularNumber(a.estimatedCostImpact, scale) },
              { key: 'net', header: `Net Impact (${currency})`, align: 'right', render: (a) => formatTabularNumber(a.netFinancialImpact, scale) },
              { key: 'rps', header: 'RPS (0–100)', align: 'right', render: (a) => `${a.rpsNormalized100} (${a.severity})` },
              { key: 'src', header: 'Sumber & Batasan', render: (a) => <span className="text-[11px] text-ink-secondary">{a.indicator.sourceName} ({a.indicator.publishedAt})</span> },
            ]}
            rows={assessmentSummary.assessments}
            getRowKey={(a) => a.id}
            emptyTitle="Belum ada pasangan Indikator & Eksposur yang terhubung"
          />
        </SurfacePanel>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          {canAccess('master_data:write') && (
            <SurfacePanel title="Tambah Indikator Ekonomi (Manual / Sumber Resmi)" subtitle="Wajib mencantumkan sumber, tanggal rilis, dan keterbatasan data.">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <SelectInput
                  label="Kategori (16 Standar)"
                  value={indCat}
                  onChange={(e) => setIndCat(e.target.value as EconomicCategory)}
                  options={ECON_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
                <TextInput label="Kode Indikator" value={indCode} onChange={(e) => setIndCode(e.target.value)} />
                <TextInput label="Nama Indikator" value={indName} onChange={(e) => setIndName(e.target.value)} />
                <TextInput label="Sumber Resmi (Wajib)" value={indSource} onChange={(e) => setIndSource(e.target.value)} />
                <TextInput label="Nilai Periode Ini" value={indCurr} onChange={(e) => setIndCurr(e.target.value)} />
                <TextInput label="Nilai Periode Sebelumnya" value={indPrev} onChange={(e) => setIndPrev(e.target.value)} />
                <TextInput label="Satuan" value={indUnit} onChange={(e) => setIndUnit(e.target.value)} />
                <TextInput label="Tanggal Rilis" value={indDate} onChange={(e) => setIndDate(e.target.value)} />
              </div>
              <TextInput label="Keterbatasan Data" value={indLimit} onChange={(e) => setIndLimit(e.target.value)} />
              <div className="mt-3">
                <Button size="sm" onClick={handleAddIndicator}>Simpan Indikator</Button>
              </div>
            </SurfacePanel>
          )}

          {canAccess('planning:write') && (
            <SurfacePanel title="Petakan Eksposur & Konfigurasi Bobot 6-Faktor RPS" subtitle="Total 6 bobot wajib tepat 100% (Default: 30 / 20 / 20 / 15 / 10 / 5).">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <SelectInput
                  label="Kategori Indikator"
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value as EconomicCategory)}
                  options={ECON_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
                <SelectInput
                  label="Target Dampak Akun"
                  value={expTarget}
                  onChange={(e) => setExpTarget(e.target.value as CompanyExposureRecord['impactTarget'])}
                  options={['MATERIAL_COST', 'ENERGY_COST', 'LOGISTICS_COST', 'LABOR_COST', 'OPEX', 'REVENUE', 'COGS', 'FINANCE_COST'].map((t) => ({ value: t, label: t }))}
                />
                <TextInput label="Deskripsi Eksposur" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
                <TextInput label={`Nominal Eksposur (${currency})`} value={expAmt} onChange={(e) => setExpAmt(e.target.value)} />
                <TextInput label="Faktor Sensitivitas" value={expSens} onChange={(e) => setExpSens(e.target.value)} />
              </div>
              <Button size="sm" onClick={handleAddExposure}>Tambah Eksposur</Button>

              <div className="border-t border-subtle mt-4 pt-4">
                <p className="text-xs font-semibold text-ink-primary mb-2">Bobot Risk Priority Score (Total = 100%)</p>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  <TextInput label="Exposure %" value={effectiveWeights.financialExposure} onChange={(e) => setWeightsDraft({ ...effectiveWeights, financialExposure: e.target.value })} />
                  <TextInput label="Dependency %" value={effectiveWeights.operationalDependency} onChange={(e) => setWeightsDraft({ ...effectiveWeights, operationalDependency: e.target.value })} />
                  <TextInput label="Sensitivity %" value={effectiveWeights.businessSensitivity} onChange={(e) => setWeightsDraft({ ...effectiveWeights, businessSensitivity: e.target.value })} />
                  <TextInput label="Probability %" value={effectiveWeights.probability} onChange={(e) => setWeightsDraft({ ...effectiveWeights, probability: e.target.value })} />
                  <TextInput label="Duration %" value={effectiveWeights.duration} onChange={(e) => setWeightsDraft({ ...effectiveWeights, duration: e.target.value })} />
                  <TextInput label="Uncontrol %" value={effectiveWeights.lackOfControllability} onChange={(e) => setWeightsDraft({ ...effectiveWeights, lackOfControllability: e.target.value })} />
                </div>
                <Button size="sm" variant="secondary" onClick={handleSaveWeights}>Simpan Bobot RPS</Button>
              </div>
            </SurfacePanel>
          )}
        </div>

        <div className="mt-6">
          <DataTable<EconomicIndicatorRecord>
            columns={[
              { key: 'cat', header: 'Kategori', render: (i) => <span className="font-mono text-[11px]">{i.category}</span> },
              { key: 'name', header: 'Indikator', render: (i) => <span className="font-medium">{i.indicatorName}</span> },
              { key: 'curr', header: 'Aktual', align: 'right', render: (i) => `${i.currentValue} ${i.unit}` },
              { key: 'chg', header: 'Perubahan %', align: 'right', render: (i) => `${i.changeRatePct}%` },
              { key: 'src', header: 'Sumber & Tanggal', render: (i) => `${i.sourceName} (${i.publishedAt})` },
              { key: 'lim', header: 'Batasan', render: (i) => <span className="text-[11px] text-ink-muted">{i.limitations}</span> },
            ]}
            rows={bi.indicators}
            getRowKey={(i) => i.id}
            emptyTitle="Belum ada indikator ekonomi"
          />
        </div>
      </SurfacePanel>
    </div>
  );
}
