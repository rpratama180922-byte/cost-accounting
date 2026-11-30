import { useCallback, useEffect, useState } from 'react';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import {
  ALL_PERMISSIONS,
  ROLE_DEFINITIONS,
  hasPermission,
  hasResourceActionPermission,
} from '../../lib/rbac.ts';
import type { PrdActionCode, PrdResourceCode, RoleCode } from '../../types/domain.ts';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { SelectInput } from '../../components/ui/Input.tsx';
import { Alert } from '../../components/ui/Feedback.tsx';
import { DataTable } from '../../components/ui/DataTable.tsx';
import {
  authProfileService,
  type LiveOrganizationMemberRow,
} from '../../services/supabase/authProfileService.ts';
import { toAppError } from '../../lib/errors.ts';

const ROLE_CODES = Object.keys(ROLE_DEFINITIONS) as RoleCode[];

const PRD_RESOURCES: readonly PrdResourceCode[] = [
  'transactions',
  'budgets',
  'forecasts',
  'cost_pools',
  'allocations',
  'formulas',
  'reports',
  'integrations',
  'users',
  'organization_settings',
  'audit_logs',
];

const PRD_ACTIONS: readonly PrdActionCode[] = [
  'view',
  'create',
  'update',
  'delete_draft',
  'submit',
  'approve',
  'reject',
  'post',
  'void',
  'export',
];

export function UsersRolesView() {
  const {
    supabaseConfigured,
    session,
    activeMembership,
    effectiveRole,
    previewRole,
    setPreviewRole,
    canAccess,
    refreshIdentityContext,
  } = useAppSession();

  const [members, setMembers] = useState<LiveOrganizationMemberRow[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [memberNotice, setMemberNotice] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    if (!supabaseConfigured || !session || !activeMembership) {
      setMembers([]);
      return;
    }
    setMembersLoading(true);
    setMemberError(null);
    try {
      const list = await authProfileService.listOrganizationMembers(
        activeMembership.organizationId
      );
      setMembers(list);
    } catch (err) {
      setMemberError(toAppError(err, 'DATABASE').userMessage);
    } finally {
      setMembersLoading(false);
    }
  }, [supabaseConfigured, session, activeMembership]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const handleRoleChange = async (memberId: string, nextRole: RoleCode) => {
    if (!activeMembership) return;
    setMemberError(null);
    setMemberNotice(null);
    try {
      await authProfileService.updateMemberRole({
        organizationId: activeMembership.organizationId,
        memberId,
        roleCode: nextRole,
      });
      setMemberNotice(`Updated member RBAC role to ${nextRole}.`);
      await loadMembers();
      await refreshIdentityContext();
    } catch (err) {
      setMemberError(toAppError(err, 'AUTHORIZATION').userMessage);
    }
  };

  const canManageIam = canAccess('iam:manage');
  const activeDef = ROLE_DEFINITIONS[previewRole];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
          Users, Roles &amp; RBAC Permission Policy
        </h1>
        <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
          12 enterprise baseline roles and resource-action matrix backed by PostgreSQL Row Level Security helper functions (<code>public.has_org_permission</code>).
          {session && activeMembership && (
            <>
              {' '}
              Your active session role in <strong>{activeMembership.organizationName}</strong> is{' '}
              <span className="font-mono text-accent">{effectiveRole}</span>.
            </>
          )}
        </p>
      </div>

      {session && activeMembership && (
        <SurfacePanel
          title={`Organization Members (${activeMembership.organizationName})`}
          subtitle="Live organization_members table protected by Row-Level Security (iam:manage required for role changes)."
        >
          <div className="space-y-3">
            {memberError && (
              <Alert tone="negative" title="IAM Update Failed">
                {memberError}
              </Alert>
            )}
            {memberNotice && (
              <Alert tone="positive" title="IAM Role Updated">
                {memberNotice}
              </Alert>
            )}
            <DataTable
              isLoading={membersLoading}
              rows={members}
              getRowKey={(m) => m.memberId}
              emptyTitle="No organization members returned"
              emptyDescription="Sign in as an active member of an organization to view directory memberships."
              columns={[
                {
                  key: 'fullName',
                  header: 'Member Name',
                  render: (m) => <span className="font-medium text-ink-primary">{m.fullName}</span>,
                },
                {
                  key: 'email',
                  header: 'Email',
                  render: (m) => <span className="font-mono text-xs text-ink-secondary">{m.email}</span>,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (m) => <span className="font-mono text-xs text-positive">{m.status}</span>,
                },
                {
                  key: 'role',
                  header: 'Assigned Role',
                  render: (m) =>
                    canManageIam ? (
                      <div className="w-56">
                        <SelectInput
                          aria-label={`Role for ${m.email}`}
                          value={m.roleCode}
                          options={ROLE_CODES.map((code) => ({
                            value: code,
                            label: ROLE_DEFINITIONS[code].label,
                          }))}
                          onChange={(e) => void handleRoleChange(m.memberId, e.target.value as RoleCode)}
                        />
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-accent">{m.roleCode}</span>
                    ),
                },
              ]}
            />
          </div>
        </SurfacePanel>
      )}

      <SurfacePanel
        title="Active Role & Capability Inspector (12 Baseline Roles)"
        subtitle="Select an enterprise role to evaluate module navigation, coarse permission capabilities, and Resource × Action enforcement."
        action={
          <div className="w-64">
            <SelectInput
              aria-label="Inspect RBAC Role"
              value={previewRole}
              options={ROLE_CODES.map((code) => ({
                value: code,
                label: ROLE_DEFINITIONS[code].label,
              }))}
              onChange={(e) => setPreviewRole(e.target.value as RoleCode)}
            />
          </div>
        }
      >
        <div className="text-xs text-ink-secondary mb-4">
          <span className="font-semibold text-ink-primary">{activeDef.label}</span>
          <span className="mx-2 text-ink-muted">·</span>
          <span>{activeDef.description}</span>
          <span className="mx-2 text-ink-muted">·</span>
          <span className="font-mono tabular-nums text-accent">
            {activeDef.permissions.length} / {ALL_PERMISSIONS.length} permissions granted
          </span>
        </div>

        <div className="w-full overflow-x-auto border border-subtle rounded-md">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-subtle bg-elevated/60">
                <th className="py-2.5 px-3.5 text-xs font-medium text-ink-secondary">
                  Permission Code
                </th>
                <th className="py-2.5 px-3.5 text-xs font-medium text-ink-secondary">
                  Selected Role Access
                </th>
                <th className="py-2.5 px-3.5 text-xs font-medium text-ink-secondary text-right">
                  Roles Granted
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {ALL_PERMISSIONS.map((perm) => {
                const allowed = hasPermission(previewRole, perm);
                const roleCount = ROLE_CODES.filter((r) => hasPermission(r, perm)).length;
                return (
                  <tr key={perm} className="hover:bg-elevated/40">
                    <td className="py-2.5 px-3.5 text-xs font-mono text-ink-primary">
                      {perm}
                    </td>
                    <td className="py-2.5 px-3.5 text-xs">
                      <span className={allowed ? 'text-positive font-medium' : 'text-ink-muted'}>
                        {allowed ? 'Granted' : 'Denied'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-xs text-right font-mono tabular-nums text-ink-secondary">
                      {roleCount} / {ROLE_CODES.length}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SurfacePanel>

      <SurfacePanel
        title="PRD Section 4.2 Resource × Action Governance Matrix"
        subtitle={`Live enforcement evaluation for ${activeDef.label} (Auditor strictly limited to view and export).`}
      >
        <div className="w-full overflow-x-auto border border-subtle rounded-md">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-subtle bg-elevated/60">
                <th className="py-2.5 px-3 text-xs font-medium text-ink-secondary">Resource</th>
                {PRD_ACTIONS.map((action) => (
                  <th
                    key={action}
                    className="py-2.5 px-2.5 text-xs font-medium text-ink-secondary text-center font-mono"
                  >
                    {action}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {PRD_RESOURCES.map((resource) => (
                <tr key={resource} className="hover:bg-elevated/40">
                  <td className="py-2 px-3 text-xs font-mono font-medium text-ink-primary">
                    {resource}
                  </td>
                  {PRD_ACTIONS.map((action) => {
                    const allowed = hasResourceActionPermission(previewRole, resource, action);
                    return (
                      <td key={action} className="py-2 px-2.5 text-center text-xs font-mono">
                        <span className={allowed ? 'text-positive font-semibold' : 'text-ink-muted'}>
                          {allowed ? 'Allow' : '—'}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfacePanel>
    </div>
  );
}
