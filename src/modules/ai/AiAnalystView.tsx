import { useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { TextInput } from '../../components/ui/Input.tsx';
import { Alert, ErrorState, TableSkeleton } from '../../components/ui/Feedback.tsx';
import { biIntelligenceService } from '../../services/domain/biIntelligenceService.ts';
import { AiResultPanel } from '../shared/AiResultPanel.tsx';
import { useWorkspaceBundles } from '../shared/useWorkspaceBundles.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';

const SUGGESTED_QUESTIONS = [
  'Mengapa gross margin dan operating margin berada pada level saat ini berdasarkan transaksi aktual?',
  'Biaya atau cost center mana yang paling berpotensi membengkak dibanding anggaran dan apa langkah mitigasinya?',
  'Apa dampak perubahan kurs USD/IDR dan tarif listrik terhadap proyeksi kas dan skenario stres?',
  'Rekomendasikan 3 prioritas tindakan cepat untuk memperbaiki efisiensi biaya produksi bulan ini.',
];

export function AiAnalystView() {
  const { canAccess, effectiveRole } = useAppSession();
  const { catalog, transactions, planning, bi, setBi, loading, error, reload, serviceContext } = useWorkspaceBundles();

  const [question, setQuestion] = useState(SUGGESTED_QUESTIONS[0]);
  const [aiLoading, setAiLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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
      <SurfacePanel title="Integrated AI Financial Analyst" subtitle="Menyiapkan konteks kalkulasi terpusat...">
        <TableSkeleton rows={4} columns={4} />
      </SurfacePanel>
    );
  }

  if (error || !catalog || !bi || !serviceContext) {
    return <ErrorState title="Gagal memuat AI Analyst" message={error ?? 'Context tidak tersedia.'} onRetry={reload} />;
  }

  const hasAiPerm = canAccess('ai:query');

  const handleAnalyze = async (promptOverride?: string) => {
    const q = (promptOverride ?? question).trim();
    if (!q) return;
    setActionError(null);
    setAiLoading(true);
    try {
      const econ = biIntelligenceService.computeEconomicAssessments(bi);
      const { bundle } = await biIntelligenceService.requestAiAnalysis({
        ctx: serviceContext,
        catalog,
        transactions,
        module: 'AI_ANALYST',
        question: q,
        dataPeriod: catalog.periods[0]?.name ?? 'FY 2026',
        contextPayload: {
          functionalCurrency: catalog.functionalCurrency,
          transactionCount: transactions.length,
          kpis: kpis.map((k) => ({
            code: k.definition.kpiCode,
            name: k.definition.kpiName,
            value: k.displayValue,
            status: k.statusFlag,
            basis: k.dataBasisNote,
          })),
          budgets: (planning?.budgets ?? []).map((b) => ({
            code: b.code,
            name: b.name,
            status: b.status,
            type: b.budgetType,
          })),
          activeDetectionsCount: bi.detections.length,
          topEconomicRisks: econ.assessments.map((a) => ({
            indicator: a.indicator.indicatorName,
            exposure: a.exposure.businessExposure,
            netImpact: a.netFinancialImpact,
            rps: a.rpsNormalized100,
          })),
        },
      });
      setBi(bundle);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghubungi server AI Analyst.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <SurfacePanel
        title="Integrated AI Financial & Cost Analyst (Server-Side Read-Only)"
        subtitle={`Model: gemini-4-hydrogen · Role Aktif: ${effectiveRole} (${hasAiPerm ? 'Izin ai:query Aktif' : 'Izin ai:query Ditolak'}). AI hanya membaca data tervalidasi dan tidak pernah mengubah ledger atau membuat angka fiktif.`}
      >
        {!hasAiPerm && (
          <div className="mb-4">
            <Alert tone="warning" title="Akses Terbatas (RBAC)">
              Role Anda ({effectiveRole}) tidak memiliki izin <code>ai:query</code>. Silakan beralih ke role Finance Manager / CFO / Analyst di Users &amp; Roles atau login ulang dengan PIN yang berwenang.
            </Alert>
          </div>
        )}
        {actionError && (
          <div className="mb-4">
            <Alert tone="negative" title="Server AI Response Error">
              {actionError}
            </Alert>
          </div>
        )}

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((sq, i) => (
              <Button
                key={i}
                size="sm"
                variant="secondary"
                onClick={() => setQuestion(sq)}
              >
                Pertanyaan #{i + 1}
              </Button>
            ))}
          </div>

          <TextInput
            label="Pertanyaan Eksekutif untuk AI Analyst"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />

          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-ink-muted">
              Konteks terlampir otomatis: {transactions.length} transaksi, {kpis.length} KPI terpusat, {bi.detections.length} temuan anomali, dan ringkasan eksposur makro.
            </p>
            <Button
              size="sm"
              disabled={!hasAiPerm || aiLoading}
              onClick={() => handleAnalyze()}
            >
              {aiLoading ? 'Memproses Analisis AI...' : 'Jalankan AI Analyst'}
            </Button>
          </div>
        </div>
      </SurfacePanel>

      {bi.aiRuns.length > 0 && (
        <div className="space-y-4">
          {bi.aiRuns.map((run) => (
            <AiResultPanel
              key={run.id}
              result={run.response}
              modelName={run.modelName}
              question={run.question}
            />
          ))}
        </div>
      )}
    </div>
  );
}
