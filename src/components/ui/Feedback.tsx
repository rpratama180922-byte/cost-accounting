import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { Button } from './Button.tsx';

export type AlertTone = 'info' | 'positive' | 'warning' | 'negative';

const TONE_MAP: Record<
  AlertTone,
  { container: string; icon: typeof Info; label: string }
> = {
  info: {
    container: 'border-accent/30 bg-accent/10 text-ink-primary',
    icon: Info,
    label: 'Notice',
  },
  positive: {
    container: 'border-positive/30 bg-positive/10 text-ink-primary',
    icon: CheckCircle2,
    label: 'Verified',
  },
  warning: {
    container: 'border-warning/30 bg-warning/10 text-ink-primary',
    icon: AlertTriangle,
    label: 'Attention',
  },
  negative: {
    container: 'border-negative/30 bg-negative/10 text-ink-primary',
    icon: XCircle,
    label: 'Error',
  },
};

export function Alert({
  tone = 'info',
  title,
  children,
}: {
  tone?: AlertTone;
  title: string;
  children: ReactNode;
}) {
  const config = TONE_MAP[tone];
  const Icon = config.icon;
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-md border px-4 py-3 text-xs ${config.container}`}
    >
      <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        <p className="font-semibold text-ink-primary">
          {config.label} · {title}
        </p>
        <div className="text-ink-secondary leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

export function TableSkeleton({
  rows = 4,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="border border-subtle rounded-md overflow-hidden" aria-busy="true">
      <div className="bg-elevated/60 px-3.5 py-2.5 border-b border-subtle flex gap-4">
        {Array.from({ length: columns }).map((_, idx) => (
          <div key={idx} className="h-3.5 flex-1 rounded bg-subtle animate-pulse" />
        ))}
      </div>
      <div className="divide-y divide-subtle">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="px-3.5 py-3 flex gap-4">
            {Array.from({ length: columns }).map((__, cIdx) => (
              <div key={cIdx} className="h-3.5 flex-1 rounded bg-elevated animate-pulse" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="border border-subtle rounded-md py-10 px-6 text-center bg-canvas/50">
      <p className="text-sm font-semibold text-ink-primary">{title}</p>
      <p className="text-xs text-ink-secondary max-w-md mx-auto mt-1.5 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Operation could not be completed',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="border border-negative/30 bg-negative/5 rounded-md py-8 px-6 text-center">
      <p className="text-sm font-semibold text-negative">{title}</p>
      <p className="text-xs text-ink-secondary max-w-md mx-auto mt-1.5 leading-relaxed">
        {message}
      </p>
      {onRetry && (
        <div className="mt-4 flex justify-center">
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}

export function Modal({
  isOpen,
  title,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="w-full max-w-lg rounded-lg bg-surface border border-subtle overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-subtle">
          <h3 id="modal-title" className="text-sm font-semibold text-ink-primary">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="h-9 w-9 inline-flex items-center justify-center rounded-md text-ink-secondary hover:text-ink-primary hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
