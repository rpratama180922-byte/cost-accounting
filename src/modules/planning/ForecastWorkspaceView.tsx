import { useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert, ErrorState, TableSkeleton } from '../../components/ui/Feedback.tsx';
import { formatTabularNumber } from '../../lib/decimal.ts';
import {
  planningForecastService,
  type ForecastAccuracyRecord,
  type ForecastLinePoint,
} from '../../services/domain/planningForecastService.ts';
import type { ForecastMethod } from '../../core/calculation/planning/budgetForecastEngine.ts';
import { downloadCsvFile, useWorkspaceBundles } from '../shared/useWorkspaceBundles.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';

const FORECAST_METHODS: Array<{ value: ForecastMethod; label: string }> = [
  { value: 'HISTORICAL_AVERAGE', label: '1. Historical Average' },
  { value: 'MOVING_AVERAGE', label: '2. Moving Average' },
  { value: 'WEIGHTED_MOVING_AVERAGE', label: '3. Weighted Moving Average' },
  { value: 'EXPONENTIAL_SMOOTHING', label: '4. Exponential Smoothing' },
  { value: 'LINEAR_TREND', label: '5. Linear Trend / Regression' },
  { value: 'SEASONAL', label: '6. Seasonal Forecast' },
  { value: 'DRIVER_BASED', label: '7. Driver-Based Forecast' },
  { value: 'MANAGEMENT_ASSUMPTION', label: '8. Management Assumption' },
  { value: 'SCENARIO_BASED', label: '9. Scenario-Based Forecast' },
];

export function ForecastWorkspaceView() {
  const { canAccess } = useAppSession();
  const { catalog, planning, setPlanning, loading, error, reload, serviceContext } =
    useWorkspaceBundles();

  const [tab, setTab] = useState<'builder' | 'comparison' | 'accuracy'>('builder');
  const [selectedForecastId, setSelectedForecastId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Builder state
  const [fcName, setFcName] = useState('Rolling Forecast 12M · Q4 Baseline');
  const [fcMethod, setFcMethod] = useState<ForecastMethod>('EXPONENTIAL_SMOOTHING');
  const [horizonMonths, setHorizonMonths] = useState('12');
  const [histRev, setHistRev] = useState('410000000,425000000,442000000,460000000,470000000,482850000');
  const [histCost, setHistCost] = useState('275000000,281000000,292000000,298000000,310000000,322833750');
  const [openingCash, setOpeningCash] = useState('350000000');
  const [alpha, setAlpha] = useState('0.35');
  const [maWindow, setMaWindow] = useState('3');
  const [mgmtGrowth, setMgmtGrowth] = useState('2.5');
  const [driverVol, setDriverVol] = useState('1550,1600,1650,1700,1720,1750');
  const [driverRate, setDriverRate] = useState('300000');

  // Accuracy probe
  const [accScopeRef, setAccScopeRef] = useState('Evaluasi Backtest Penjualan Q3–Q4');
  const [accPairsCsv, setAccPairsCsv] = useState(
    '410000000:405000000,425000000:428000000,442000000:439000000,460000000:455000000'
  );

  const activeForecast = useMemo(() => {
    if (!planning || planning.forecasts.length === 0) return null;
    return planning.forecasts.find((f) => f.id === selectedForecastId) ?? planning.forecasts[0];
  }, [planning, selectedForecastId]);

  const activeLines = useMemo(() => {
    if (!planning || !activeForecast) return [];
    return planning.forecastLines.filter((l) => l.forecastVersionId === activeForecast.id);
  }, [planning, activeForecast]);

  if (loading) {
    return (
      <SurfacePanel title="Rolling Forecast & Accuracy Engine" subtitle="Memuat proyeksi rolling forecast...">
        <TableSkeleton rows={5} columns={5} />
      </SurfacePanel>
    );
  }

  if (error || !catalog || !planning || !serviceContext) {
    return <ErrorState title="Gagal memuat modul Forecast" message={error ?? 'Context tidak tersedia.'} onRetry={reload} />;
  }

  const currency = activeForecast?.currencyCode ?? catalog.functionalCurrency ?? 'IDR';
  const scale = currency === 'IDR' ? 0 : 2;

  const parseSeries = (raw: string) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleGenerateForecast = async () => {
    setActionError(null);
    setNotice(null);
    try {
      const updated = await planningForecastService.createRollingForecast({
        ctx: serviceContext,
        catalog,
        name: fcName,
        method: fcMethod,
        horizonMonths: Number(horizonMonths) || 12,
        historicalRevenueSeries: parseSeries(histRev),
        historicalCostSeries: parseSeries(histCost),
        openingCash,
        alpha,
        movingAverageWindow: Number(maWindow) || 3,
        managementGrowthPct: mgmtGrowth,
        driverVolumeSeries: parseSeries(driverVol),
        driverUnitRate: driverRate,
      });
      setPlanning(updated);
      setSelectedForecastId(updated.forecasts[0]?.id ?? '');
      setNotice(`Rolling forecast "${fcName}" berhasil dihitung untuk ${horizonMonths} bulan menggunakan metode ${fcMethod}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal membuat rolling forecast.');
    }
  };

  const handleRunAccuracy = async () => {
    if (!activeForecast) return;
    setActionError(null);
    try {
      const pairs = accPairsCsv
        .split(',')
        .map((token) => token.trim())
        .filter(Boolean)
        .map((pair) => {
          const [actual, forecast] = pair.split(':').map((x) => x.trim());
          return { actual: actual ?? '0', forecast: forecast ?? '0' };
        });
      const updated = await planningForecastService.evaluateAndSaveAccuracy({
        ctx: serviceContext,
        catalog,
        forecastVersionId: activeForecast.id,
        scopeType: 'COMPANY',
        scopeRef: accScopeRef,
        pairs,
      });
      setPlanning(updated);
      setNotice('Metrik akurasi MAE, MAPE, WAPE, dan Bias berhasil dihitung & dicatat.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghitung akurasi forecast.');
    }
  };

  const lineCols: DataColumn<ForecastLinePoint>[] = [
    { key: 'period', header: 'Periode Proyeksi', render: (l) => <span className="font-mono">{l.periodLabel}</span> },
    { key: 'account', header: 'Akun', render: (l) => l.accountLabel },
    { key: 'nature', header: 'Sifat', render: (l) => <span className="font-mono text-[11px]">{l.accountNature}</span> },
    {
      key: 'amount',
      header: `Nilai Forecast (${currency})`,
      align: 'right',
      render: (l) => formatTabularNumber(l.forecastAmount, scale),
    },
  ];

  const accuracyCols: DataColumn<ForecastAccuracyRecord>[] = [
    { key: 'scope', header: 'Lingkup Evaluasi', render: (a) => <span className="font-medium">{a.scopeRef}</span> },
    { key: 'samples', header: 'Sampel', align: 'right', render: (a) => String(a.summary.sampleCount) },
    { key: 'mae', header: `MAE (${currency})`, align: 'right', render: (a) => formatTabularNumber(a.summary.mae, scale) },
    { key: 'mape', header: 'MAPE', align: 'right', render: (a) => a.summary.mapeDisplay },
    { key: 'wape', header: 'WAPE', align: 'right', render: (a) => a.summary.wapeDisplay },
    { key: 'bias', header: 'Bias', align: 'right', render: (a) => `${formatTabularNumber(a.summary.bias, scale)} (${a.summary.biasDirection})` },
  ];

  return (
    <div className="space-y-6">
      <SurfacePanel
        title="Rolling Forecast & Cashflow Projection Engine"
        subtitle="Proyeksi multi-metode (9 model statistik & driver-based) terpisah tegas dari data Aktual dengan pelacakan MAE, MAPE, WAPE, dan Bias."
        action={
          <div className="flex flex-wrap gap-2">
            <SelectInput
              aria-label="Pilih Versi Forecast"
              value={activeForecast?.id ?? ''}
              onChange={(e) => setSelectedForecastId(e.target.value)}
              options={planning.forecasts.map((f) => ({
                value: f.id,
                label: `V${f.versionNumber} · ${f.name}`,
              }))}
            />
            {activeForecast && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  downloadCsvFile(
                    `forecast-${activeForecast.versionNumber}.csv`,
                    planningForecastService.exportForecastCsv(activeForecast, planning.forecastLines)
                  )
                }
              >
                Export CSV
              </Button>
            )}
          </div>
        }
      >
        <div className="flex flex-wrap gap-2 border-b border-subtle pb-4 mb-4">
          <Button size="sm" variant={tab === 'builder' ? 'primary' : 'secondary'} onClick={() => setTab('builder')}>
            Rolling Forecast Builder (9 Metode)
          </Button>
          <Button size="sm" variant={tab === 'comparison' ? 'primary' : 'secondary'} onClick={() => setTab('comparison')}>
            Perbandingan Versi Forecast &amp; Cashflow
          </Button>
          <Button size="sm" variant={tab === 'accuracy' ? 'primary' : 'secondary'} onClick={() => setTab('accuracy')}>
            Forecast Accuracy (MAE / MAPE / WAPE / Bias)
          </Button>
        </div>

        {notice && (
          <div className="mb-4">
            <Alert tone="positive" title="Forecast Diperbarui">
              {notice}
            </Alert>
          </div>
        )}
        {actionError && (
          <div className="mb-4">
            <Alert tone="negative" title="Gagal Memproses Forecast">
              {actionError}
            </Alert>
          </div>
        )}

        {activeForecast && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="rounded-md border border-subtle bg-canvas p-4">
              <p className="text-xs text-ink-secondary">Metode &amp; Horizon</p>
              <p className="text-sm font-mono font-semibold text-ink-primary mt-1">
                {activeForecast.method} · {activeForecast.horizonMonths} Bulan
              </p>
            </div>
            <div className="rounded-md border border-subtle bg-canvas p-4">
              <p className="text-xs text-ink-secondary">Proyeksi Inflow Total</p>
              <p className="text-base font-mono font-semibold text-positive mt-1">
                {formatTabularNumber(activeForecast.estimatedInflowTotal, scale)} {currency}
              </p>
            </div>
            <div className="rounded-md border border-subtle bg-canvas p-4">
              <p className="text-xs text-ink-secondary">Proyeksi Outflow Total</p>
              <p className="text-base font-mono font-semibold text-warning mt-1">
                {formatTabularNumber(activeForecast.estimatedOutflowTotal, scale)} {currency}
              </p>
            </div>
            <div className="rounded-md border border-subtle bg-canvas p-4">
              <p className="text-xs text-ink-secondary">Estimasi Kas Akhir (Closing Cash)</p>
              <p className="text-base font-mono font-semibold text-ink-primary mt-1">
                {formatTabularNumber(activeForecast.projectedClosingCash, scale)} {currency}
              </p>
            </div>
          </div>
        )}

        {tab === 'builder' && (
          <div className="space-y-6">
            {canAccess('planning:write') && (
              <SurfacePanel
                title="Generate Rolling Forecast Baru"
                subtitle="Mendukung horizon 12, 18, hingga 24 bulan tanpa mencampurkan angka prediksi dengan transaksi aktual."
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                  <TextInput label="Nama Versi Forecast" value={fcName} onChange={(e) => setFcName(e.target.value)} />
                  <SelectInput
                    label="Metode Forecast (9 Standar)"
                    value={fcMethod}
                    onChange={(e) => setFcMethod(e.target.value as ForecastMethod)}
                    options={FORECAST_METHODS}
                  />
                  <SelectInput
                    label="Horizon Rolling Forecast"
                    value={horizonMonths}
                    onChange={(e) => setHorizonMonths(e.target.value)}
                    options={[
                      { value: '12', label: '12 Bulan (Rolling 1Y)' },
                      { value: '18', label: '18 Bulan (Rolling 1.5Y)' },
                      { value: '24', label: '24 Bulan (Rolling 2Y)' },
                    ]}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                  <TextInput label="Seri Aktual Historis Pendapatan (dipisah koma)" value={histRev} onChange={(e) => setHistRev(e.target.value)} />
                  <TextInput label="Seri Aktual Historis Biaya (dipisah koma)" value={histCost} onChange={(e) => setHistCost(e.target.value)} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
                  <TextInput label={`Opening Cash (${currency})`} value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} />
                  <TextInput label="Alpha Exp Smoothing (0..1)" value={alpha} onChange={(e) => setAlpha(e.target.value)} />
                  <TextInput label="Window Moving Avg" value={maWindow} onChange={(e) => setMaWindow(e.target.value)} />
                  <TextInput label="Pertumbuhan / Bulan (%)" value={mgmtGrowth} onChange={(e) => setMgmtGrowth(e.target.value)} />
                  <TextInput label="Driver Unit Rate" value={driverRate} onChange={(e) => setDriverRate(e.target.value)} />
                </div>
                {fcMethod === 'DRIVER_BASED' && (
                  <div className="mb-4">
                    <TextInput label="Seri Volume Driver (dipisah koma)" value={driverVol} onChange={(e) => setDriverVol(e.target.value)} />
                  </div>
                )}
                <Button size="sm" onClick={handleGenerateForecast}>Hitung &amp; Terbitkan Rolling Forecast</Button>
              </SurfacePanel>
            )}

            <DataTable
              columns={lineCols}
              rows={activeLines}
              getRowKey={(l) => l.id}
              emptyTitle="Belum ada titik periode forecast"
            />
          </div>
        )}

        {tab === 'comparison' && (
          <DataTable
            columns={[
              { key: 'ver', header: 'Versi', render: (f) => <span className="font-mono">V{f.versionNumber}</span> },
              { key: 'name', header: 'Nama Forecast', render: (f) => <span className="font-medium">{f.name}</span> },
              { key: 'method', header: 'Metode', render: (f) => <span className="font-mono text-[11px]">{f.method}</span> },
              { key: 'horizon', header: 'Horizon', align: 'right', render: (f) => `${f.horizonMonths}M` },
              { key: 'inflow', header: 'Inflow Estimasi', align: 'right', render: (f) => formatTabularNumber(f.estimatedInflowTotal, scale) },
              { key: 'outflow', header: 'Outflow Estimasi', align: 'right', render: (f) => formatTabularNumber(f.estimatedOutflowTotal, scale) },
              { key: 'cash', header: 'Closing Cash Proyeksi', align: 'right', render: (f) => formatTabularNumber(f.projectedClosingCash, scale) },
            ]}
            rows={planning.forecasts}
            getRowKey={(f) => f.id}
            emptyTitle="Belum ada versi forecast tersimpan"
          />
        )}

        {tab === 'accuracy' && (
          <div className="space-y-6">
            {canAccess('planning:write') && (
              <SurfacePanel
                title="Evaluasi Akurasi Forecast (Zero-Actual Safe MAPE)"
                subtitle="Format pasangan Actual:Forecast dipisah koma. Jika terdapat Actual = 0, MAPE ditampilkan N/A agar tidak terjadi pembagian nol palsu."
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                  <TextInput label="Label Lingkup Evaluasi" value={accScopeRef} onChange={(e) => setAccScopeRef(e.target.value)} />
                  <TextInput label="Pasangan Observasi (Actual:Forecast,...)" value={accPairsCsv} onChange={(e) => setAccPairsCsv(e.target.value)} />
                </div>
                <Button size="sm" onClick={handleRunAccuracy}>Hitung &amp; Simpan Akurasi</Button>
              </SurfacePanel>
            )}

            <DataTable
              columns={accuracyCols}
              rows={planning.accuracyRecords}
              getRowKey={(a) => a.id}
              emptyTitle="Belum ada evaluasi akurasi forecast"
            />
          </div>
        )}
      </SurfacePanel>
    </div>
  );
}
