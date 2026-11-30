import type { ReactNode } from 'react';

export interface SurfacePanelProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Single-elevation structural surface with hairline border (no nested card shadows or left accent bars).
 */
export function SurfacePanel({
  title,
  subtitle,
  action,
  children,
  className = '',
}: SurfacePanelProps) {
  return (
    <section
      className={`rounded-lg bg-surface border border-subtle ${className}`}
    >
      {(title || subtitle || action) && (
        <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4 border-b border-subtle">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-ink-primary tracking-tight">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-ink-secondary mt-0.5">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
