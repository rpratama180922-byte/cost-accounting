import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert } from '../../components/ui/Feedback.tsx';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import { getSupabaseClient, isSupabaseConfigured } from '../../services/supabase/client.ts';
import { costCenterService } from '../../services/domain/organizationService.ts';
import { toAppError } from '../../lib/errors.ts';
import {
  transactionLedgerStore,
  type LedgerMasterCatalog,
} from '../../services/domain/transactionLedgerStore.ts';

interface FoundationTableSpec {
  tableName: string;
  domain: string;
  tenantScope: string;
  rlsStatus: string;
}

const FOUNDATION_TABLES: FoundationTableSpec[] = [
  {
    tableName: 'organizations',
    domain: 'Tenant Root',
    tenantScope: 'id (Primary Tenant Key)',
    rlsStatus: 'is_org_member + org:manage',
  },
  {
    tableName: 'user_profiles',
    domain: 'Identity',
    tenantScope: 'auth.users 1:1',
    rlsStatus: 'Self or active coworker visibility',
  },
  {
    tableName: 'roles / permissions / role_permissions',
    domain: 'RBAC Catalog',
    tenantScope: 'System-wide catalog',
    rlsStatus: 'Read-only to authenticated',
  },
  {
    tableName: 'organization_members',
    domain: 'Tenant IAM',
    tenantScope: 'organization_id',
    rlsStatus: 'is_org_member + iam:manage',
  },
  {
    tableName: 'branches',
    domain: 'Org Hierarchy',
    tenantScope: 'organization_id',
    rlsStatus: 'master_data:read / write',
  },
  {
    tableName: 'departments',
    domain: 'Org Hierarchy',
    tenantScope: 'organization_id',
    rlsStatus: 'master_data:read / write',
  },
  {
    tableName: 'cost_centers',
    domain: 'Cost Accounting Base',
    tenantScope: 'organization_id',
    rlsStatus: 'master_data:read / write',
  },
  {
    tableName: 'fx_rates',
    domain: 'Multi-Currency FX',
    tenantScope: 'organization_id (nullable global)',
    rlsStatus: 'Member read + financial:write',
  },
  {
    tableName: 'audit_logs',
    domain: 'Governance',
    tenantScope: 'organization_id',
    rlsStatus: 'Append-only + audit:read',
  },
];

const COLUMNS: DataColumn<FoundationTableSpec>[] = [
  {
    key: 'tableName',
    header: 'Table Name',
    render: (r) => <span className="font-mono text-ink-primary">{r.tableName}</span>,
  },
  {
    key: 'domain',
    header: 'Domain',
    render: (r) => <span className="text-ink-secondary">{r.domain}</span>,
  },
  {
    key: 'tenantScope',
    header: 'Tenant Key',
    render: (r) => <span className="font-mono text-xs text-ink-secondary">{r.tenantScope}</span>,
  },
  {
    key: 'rlsStatus',
    header: 'RLS Policy Enforcement',
    align: 'right',
    render: (r) => <span className="text-positive font-medium">{r.rlsStatus}</span>,
  },
];

export function OrganizationFoundationView() {
  const { session, activeUserId, activeMembership, effectiveRole, canAccess } = useAppSession();
  const [catalog, setCatalog] = useState<LedgerMasterCatalog | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [ccCode, setCcCode] = useState('');
  const [ccName, setCcName] = useState('');
  const [ccType, setCcType] = useState<
    'PRODUCTION' | 'SERVICE' | 'ADMINISTRATIVE' | 'COMMERCIAL' | 'SHARED'
  >('PRODUCTION');

  const [fxSource, setFxSource] = useState('USD');
  const [fxRate, setFxRate] = useState('16050');

  const loadMasterCatalog = useCallback(async () => {
    const bundle = await transactionLedgerStore.loadLedgerBundle(
      session?.user?.id,
      activeMembership?.organizationId
    );
    setCatalog(bundle.catalog);
  }, [session?.user?.id, activeMembership?.organizationId]);

  useEffect(() => {
    void loadMasterCatalog();
  }, [loadMasterCatalog]);

  const canWriteMaster = canAccess('master_data:write');
  const canWriteFinance = canAccess('financial:write');
  const isLive = catalog?.mode === 'SUPABASE_LIVE' && isSupabaseConfigured() && Boolean(session);

  const masterSummaryRows = useMemo(() => {
    if (!catalog) return [];
    return [
      ...catalog.branches.map((b) => ({ id: b.id, entity: 'Branch', code: b.code, name: b.name })),
      ...catalog.departments.map((dept) => ({
        id: dept.id,
        entity: 'Department',
        code: dept.code,
        name: dept.name,
      })),
      ...catalog.costCenters.map((cc) => ({
        id: cc.id,
        entity: 'Cost Center',
        code: cc.code,
        name: cc.name,
      })),
    ];
  }, [catalog]);

  const handleCreateCostCenter = async (e: FormEvent) => {
    e.preventDefault();
    if (!catalog || !ccCode.trim() || !ccName.trim()) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setSaving(true);
    try {
      const payload = costCenterService.buildCostCenterPayload(
        {
          userId: activeUserId,
          organizationId: catalog.organizationId,
          roleCode: effectiveRole,
        },
        {
          code: ccCode.trim(),
          name: ccName.trim(),
          costCenterType: ccType,
          departmentId: catalog.departments[0]?.id ?? null,
        }
      );

      if (!isLive) {
        setStatusMsg(
          `Validated cost center "${payload.code}" (${payload.name}). Connect Supabase & sign in to persist to PostgreSQL.`
        );
      } else {
        const client = getSupabaseClient();
        const { error } = await client.from('cost_centers').insert(payload);
        if (error) throw toAppError(error, 'DATABASE');
        setCcCode('');
        setCcName('');
        setStatusMsg(`Cost Center "${payload.code}" created in PostgreSQL.`);
        await loadMasterCatalog();
      }
    } catch (err) {
      setErrorMsg(toAppError(err, 'DATABASE').userMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateFxRate = async (e: FormEvent) => {
    e.preventDefault();
    if (!catalog || !fxSource.trim() || !fxRate.trim()) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setSaving(true);
    try {
      if (!isLive) {
        setStatusMsg(
          `FX Rate preview (${fxSource}/${catalog.functionalCurrency} = ${fxRate}). Sign in with live Supabase credentials to insert into public.fx_rates.`
        );
      } else {
        const client = getSupabaseClient();
        const today = new Date().toISOString().slice(0, 10);
        const { error } = await client.from('fx_rates').insert({
          organization_id: catalog.organizationId,
          source_currency: fxSource.toUpperCase(),
          target_currency: catalog.functionalCurrency,
          fx_rate: fxRate.trim(),
          rate_date: today,
          rate_source: 'MANUAL_TREASURY',
          rate_type: 'SPOT',
          effective_from: today,
          created_by: session?.user?.id ?? null,
        });
        if (error) throw toAppError(error, 'DATABASE');
        setStatusMsg(
          `Saved FX rate 1 ${fxSource.toUpperCase()} = ${fxRate} ${catalog.functionalCurrency} in PostgreSQL.`
        );
        await loadMasterCatalog();
      }
    } catch (err) {
      setErrorMsg(toAppError(err, 'DATABASE').userMessage);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
          Organization &amp; Multi-Tenant Database Foundation
        </h1>
        <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
          Manage active tenant hierarchy (branches, departments, cost centers, FX rates) backed by multi-tenant PostgreSQL RLS policies.
        </p>
      </div>

      {errorMsg && (
        <Alert tone="negative" title="Operation Failed">
          {errorMsg}
        </Alert>
      )}
      {statusMsg && (
        <Alert tone="positive" title="Master Data Updated">
          {statusMsg}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfacePanel
          title="Add Cost Center"
          subtitle={
            isLive
              ? `Live PostgreSQL mode · Org ${activeMembership?.organizationName ?? catalog?.organizationId}`
              : 'Local sandbox preview · Sign in with live Supabase session to persist.'
          }
        >
          <form onSubmit={handleCreateCostCenter} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <TextInput
                label="Code"
                placeholder="CC-MFG-02"
                value={ccCode}
                onChange={(e) => setCcCode(e.target.value)}
                required
              />
              <TextInput
                label="Name"
                placeholder="Packaging Line B"
                value={ccName}
                onChange={(e) => setCcName(e.target.value)}
                required
              />
              <SelectInput
                label="Type"
                value={ccType}
                onChange={(e) =>
                  setCcType(
                    e.target.value as
                      | 'PRODUCTION'
                      | 'SERVICE'
                      | 'ADMINISTRATIVE'
                      | 'COMMERCIAL'
                      | 'SHARED'
                  )
                }
                options={[
                  { value: 'PRODUCTION', label: 'Production' },
                  { value: 'SERVICE', label: 'Service' },
                  { value: 'ADMINISTRATIVE', label: 'Administrative' },
                  { value: 'COMMERCIAL', label: 'Commercial' },
                  { value: 'SHARED', label: 'Shared' },
                ]}
              />
            </div>
            <Button type="submit" size="sm" disabled={!canWriteMaster || saving}>
              {saving ? 'Saving...' : 'Save Cost Center'}
            </Button>
          </form>
        </SurfacePanel>

        <SurfacePanel
          title="Publish Organization FX Rate"
          subtitle={`Records spot FX rate into public.fx_rates targeting functional currency ${catalog?.functionalCurrency ?? 'IDR'}.`}
        >
          <form onSubmit={handleCreateFxRate} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SelectInput
                label="Source Currency"
                value={fxSource}
                onChange={(e) => setFxSource(e.target.value)}
                options={['USD', 'SGD', 'EUR', 'JPY', 'GBP', 'AUD'].map((c) => ({
                  value: c,
                  label: c,
                }))}
              />
              <TextInput
                label={`Rate to ${catalog?.functionalCurrency ?? 'IDR'}`}
                value={fxRate}
                onChange={(e) => setFxRate(e.target.value)}
                className="text-right font-mono tabular-nums"
                required
              />
            </div>
            <Button type="submit" size="sm" variant="secondary" disabled={!canWriteFinance || saving}>
              {saving ? 'Saving...' : 'Publish Spot FX Rate'}
            </Button>
          </form>
        </SurfacePanel>
      </div>

      <SurfacePanel
        title="Active Tenant Hierarchy Catalog"
        subtitle={`${masterSummaryRows.length} active branches, departments, and cost centers loaded from ${catalog?.mode === 'SUPABASE_LIVE' ? 'PostgreSQL RLS' : 'IndexedDB sandbox'}.`}
      >
        <DataTable
          columns={[
            {
              key: 'entity',
              header: 'Dimension',
              render: (r) => <span className="text-ink-secondary">{r.entity}</span>,
            },
            {
              key: 'code',
              header: 'Code',
              render: (r) => <span className="font-mono text-accent">{r.code}</span>,
            },
            {
              key: 'name',
              header: 'Name',
              render: (r) => <span className="text-ink-primary">{r.name}</span>,
            },
          ]}
          rows={masterSummaryRows}
          getRowKey={(r) => `${r.entity}-${r.id}`}
        />
      </SurfacePanel>

      <SurfacePanel
        title="Phase 1 Foundation Schema & RLS Registry"
        subtitle="Every tenant-scoped table enforces organization_id isolation, ISO 4217 currency codes, and soft-deletion preservation."
      >
        <DataTable
          columns={COLUMNS}
          rows={FOUNDATION_TABLES}
          getRowKey={(r) => r.tableName}
        />
      </SurfacePanel>
    </div>
  );
}
