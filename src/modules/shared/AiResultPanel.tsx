import { SurfacePanel } from '../../components/ui/Card.tsx';
import type { AiStructuredResponse } from '../../services/domain/biIntelligenceService.ts';

export function AiResultPanel({
  result,
  modelName,
  question,
}: {
  result: AiStructuredResponse;
  modelName?: string;
  question?: string;
}) {
  return (
    <SurfacePanel
      title={question ? `Analisis AI: "${question}"` : 'Hasil Analisis AI Terstruktur'}
      subtitle={`Model: ${modelName ?? result.model_name ?? 'gemini-4-hydrogen'} · Periode Data: ${result.data_period} · Confidence: ${result.confidence} · Read-Only Advisory`}
    >
      <div className="space-y-4 text-xs">
        <div className="rounded-md border border-subtle bg-elevated/40 p-3.5">
          <p className="font-semibold text-ink-primary mb-1">Ringkasan Eksekutif</p>
          <p className="text-ink-secondary leading-relaxed">{result.summary}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-md border border-subtle p-3.5 space-y-2">
            <p className="font-semibold text-ink-primary">Temuan & Klasifikasi Epistemik</p>
            {result.findings.length === 0 ? (
              <p className="text-ink-muted">Tidak ada temuan tambahan.</p>
            ) : (
              <ul className="space-y-2">
                {result.findings.map((f, idx) => (
                  <li key={idx} className="border-b border-subtle/60 pb-2 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink-primary">{f.title}</span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-elevated text-accent">
                        {f.evidenceType}
                      </span>
                    </div>
                    <p className="text-ink-secondary mt-0.5">{f.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-md border border-subtle p-3.5 space-y-2">
            <p className="font-semibold text-ink-primary">Bukti Terukur & Dampak Finansial</p>
            <p className="text-ink-primary font-mono bg-canvas border border-subtle rounded px-2.5 py-2">
              {result.financial_impact}
            </p>
            <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
              {result.evidence.map((ev, idx) => (
                <li key={idx}>{ev}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-md border border-subtle p-3.5">
            <p className="font-semibold text-ink-primary mb-1.5">Akar Masalah (Root Causes)</p>
            <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
              {result.root_causes.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-md border border-subtle p-3.5">
            <p className="font-semibold text-ink-primary mb-1.5">Risiko Teridentifikasi</p>
            <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
              {result.risks.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-md border border-subtle p-3.5">
            <p className="font-semibold text-ink-primary mb-1.5">Rekomendasi Strategis</p>
            <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
              {result.recommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        </div>

        {result.action_plan.length > 0 && (
          <div className="rounded-md border border-subtle p-3.5">
            <p className="font-semibold text-ink-primary mb-2">Rencana Tindak Lanjut (Action Plan)</p>
            <div className="divide-y divide-subtle">
              {result.action_plan.map((act, idx) => (
                <div key={idx} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-ink-primary">{act.action}</span>
                  <div className="flex items-center gap-3 font-mono text-[11px] text-ink-secondary">
                    <span>PIC: {act.ownerRole}</span>
                    <span className="text-warning">{act.priority}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {result.limitations.length > 0 && (
          <div className="rounded-md border border-warning/30 bg-warning/5 p-3">
            <p className="font-semibold text-warning mb-1">Batasan & Celah Data (Limitations)</p>
            <ul className="list-disc pl-4 space-y-0.5 text-ink-secondary">
              {result.limitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SurfacePanel>
  );
}
