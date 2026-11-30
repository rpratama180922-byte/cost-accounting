import type { NavItemConfig } from '../../app/config/navigation.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Alert } from '../../components/ui/Feedback.tsx';

export function PlannedModuleView({ item }: { item: NavItemConfig }) {
  const { effectiveRole, canAccess } = useAppSession();
  const hasRolePermission = canAccess(item.requiredPermission);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <p className="text-xs text-ink-secondary">
          {item.groupLabel} · {item.phaseTarget} Roadmap
        </p>
        <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
          {item.label}
        </h1>
        <p className="text-sm text-ink-secondary max-w-3xl mt-0.5">
          {item.summary}
        </p>
      </div>

      <Alert tone="info" title={`${item.phaseTarget} Development Status`}>
        This module is intentionally scoped for <strong>{item.phaseTarget}</strong>. Per Phase 1 engineering governance, no synthetic financial figures or unbacked ledger tables are rendered prior to backend schema and calculation validation.
      </Alert>

      <SurfacePanel
        title="Module Architecture Contract"
        subtitle="Defined boundaries, access control, and database dependencies prepared in Phase 1."
      >
        <dl className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <dt className="text-ink-muted font-medium">Required RBAC Permission</dt>
            <dd className="mt-1 font-mono text-ink-primary">
              {item.requiredPermission}
              <span className="mx-1.5 text-ink-muted">·</span>
              <span className={hasRolePermission ? 'text-positive' : 'text-warning'}>
                {hasRolePermission ? `Granted to ${effectiveRole}` : `Restricted for ${effectiveRole}`}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted font-medium">Planned Data Dependencies</dt>
            <dd className="mt-1 font-mono text-ink-primary">
              {item.dataDependencies.join(', ')}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted font-medium">Financial Integrity Standard</dt>
            <dd className="mt-1 text-ink-secondary">
              Decimal-safe arithmetic · ISO 4217 currency · Multi-tenant RLS
            </dd>
          </div>
        </dl>
      </SurfacePanel>
    </div>
  );
}
