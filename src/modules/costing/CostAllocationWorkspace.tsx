import { useCallback, useEffect, useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert } from '../../components/ui/Feedback.tsx';
import { d, roundAmount, roundPercentage, sumDecimals } from '../../core/calculation/precision.ts';
import { reconcileAllocationToPool } from '../../core/calculation/reconciliation/reconciler.ts';
import { formatTabularNumber } from '../../lib/decimal.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import { allocationService } from '../../services/domain/costingAllocationService.ts';
import { auditService } from '../../services/domain/syncAuditService.ts';
import { getSupabaseClient, isSupabaseConfigured } from '../../services/supabase/client.ts';
import { toAppError } from '../../lib/errors.ts';
import type { ServiceContext } from '../../services/domain/schemas.ts';
import {
  transactionLedgerStore,
  type LedgerMasterCatalog,
} from '../../services/domain/transactionLedgerStore.ts';
import type { DomainTransactionRecord } from '../../services/domain/transactionService.ts';
import type { AllocationDetailLine, AllocationRunOutput } from '../../core/calculation/types.ts';

interface CostCenterSummaryRow {
  id: string;
  code: string;
  name: string;
  txCount: number;
  directAmount: string;
  indirectAmount: string;
  totalAmount: string;
}

export function CostAllocationWorkspace({
  initialTab = 'allocation',
}: {
  initialTab?: 'centers' | 'allocation';
}) {
  const { session, activeMembership, effectiveRole, canAccess } = useAppSession();
  const [activeTab, setActiveTab] = useState<'centers' | 'allocation'>(initialTab);
  const [catalog, setCatalog] = useState<LedgerMasterCatalog | null>(null);
  const [transactions, setTransactions] = useState<DomainTransactionRecord[]>([]);

  // Allocation Engine State (Direct, Step-Down, Reciprocal, ABC)
  const [method, setMethod] = useState<'DIRECT' | 'STEP_DOWN' | 'RECIPROCAL' | 'ABC'>('DIRECT');
  const [poolAmount, setPoolAmount] = useState('100140000');
  const [driverUnitLabel, setDriverUnitLabel] = useState('Machine Hours');
  const [driverPlantA, setDriverPlantA] = useState('450');
  const [driverCommercial, setDriverCommercial] = useState('150');
  const [driverCorp, setDriverCorp] = useState('100');
  const [runError, setRunError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [persistingRun, setPersistingRun] = useState(false);
  const [runOutput, setRunOutput] = useState<AllocationRunOutput | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const userId = session?.user?.id ?? '11111111-1111-4111-8111-111111111111';

  const loadData = useCallback(async () => {
    const bundle = await transactionLedgerStore.loadLedgerBundle(
      userId,
      activeMembership?.organizationId
    );
    setCatalog(bundle.catalog);
    setTransactions(bundle.transactions);
  }, [userId, activeMembership?.organizationId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const serviceCtx: ServiceContext = useMemo(
    () => ({
      userId,
      organizationId: catalog?.organizationId ?? '22222222-2222-4222-8222-222222222222',
      roleCode: effectiveRole,
    }),
    [userId, catalog?.organizationId, effectiveRole]
  );

  const costCenterRows = useMemo<CostCenterSummaryRow[]>(() => {
    const centers = catalog?.costCenters ?? [];
    return centers.map((cc) => {
      const matching = transactions.filter(
        (t) =>
          t.costCenterId === cc.id &&
          t.status !== 'VOIDED' &&
          t.status !== 'CANCELLED' &&
          t.status !== 'REVERSED' &&
          t.classificationCode !== 'REVENUE' &&
          t.classificationCode !== 'OTHER_INCOME'
      );
      let direct = d(0);
      let indirect = d(0);
      for (const tx of matching) {
        const lines = tx.lines ?? [];
        if (lines.length > 0) {
          for (const l of lines) {
            if (l.directnessOverride === 'DIRECT') direct = direct.plus(l.functionalLineAmount);
            else indirect = indirect.plus(l.functionalLineAmount);
          }
        } else {
          indirect = indirect.plus(tx.functionalAmount);
        }
      }
      return {
        id: cc.id,
        code: cc.code,
        name: cc.name,
        txCount: matching.length,
        directAmount: roundAmount(direct),
        indirectAmount: roundAmount(indirect),
        totalAmount: roundAmount(sumDecimals([direct, indirect])),
      };
    });
  }, [catalog?.costCenters, transactions]);

  const ledgerIndirectPoolTotal = useMemo(() => {
    const sum = sumDecimals(costCenterRows.map((c) => c.indirectAmount));
    return roundAmount(sum);
  }, [costCenterRows]);

  const executeAllocationPreview = () => {
    setRunError(null);
    const funcCurr = catalog?.functionalCurrency ?? 'IDR';
    const openPeriodId =
      catalog?.periods.find((p) => p.status === 'OPEN')?.id ??
      '44444444-4444-4444-8444-444444444444';

    try {
      let result: AllocationRunOutput;
      const d1 = d(driverPlantA || '0');
      const d2 = d(driverCommercial || '0');
      const d3 = d(driverCorp || '0');
      const pool = d(poolAmount || '0');

      if (method === 'DIRECT') {
        const run = allocationService.runDirectAllocation(serviceCtx, {
          periodId: openPeriodId,
          poolId: 'POOL-SHARED-OVERHEAD',
          poolAmount: roundAmount(pool),
          currency: funcCurr,
          idempotencyKey: `preview-direct-${Date.now()}`,
          receivers: [
            { receiverId: 'CC-MFG-01 · Assembly Line A', driverQuantity: d1.toString() },
            { receiverId: 'CC-COM-02 · Regional Growth', driverQuantity: d2.toString() },
            { receiverId: 'CC-ADM-01 · Shared Corporate', driverQuantity: d3.toString() },
          ],
        });
        result = run.outputSummary as unknown as AllocationRunOutput;
      } else if (method === 'STEP_DOWN') {
        const half1 = roundAmount(pool.times('0.60'));
        const half2 = roundAmount(pool.minus(half1));
        result = allocationService.runStepDownAllocation(serviceCtx, {
          currency: funcCurr,
          servicePools: [
            {
              poolId: 'CC-ADM-01 (Facilities)',
              poolAmount: half1,
              sequence: 1,
              receivers: [
                { receiverId: 'CC-IT-SVC (IT Support)', driverQuantity: d3.toString() },
                { receiverId: 'CC-MFG-01 · Assembly Line A', driverQuantity: d1.toString() },
                { receiverId: 'CC-COM-02 · Regional Growth', driverQuantity: d2.toString() },
              ],
            },
            {
              poolId: 'CC-IT-SVC (IT Support)',
              poolAmount: half2,
              sequence: 2,
              receivers: [
                { receiverId: 'CC-MFG-01 · Assembly Line A', driverQuantity: d1.toString() },
                { receiverId: 'CC-COM-02 · Regional Growth', driverQuantity: d2.toString() },
              ],
            },
          ],
        });
      } else if (method === 'RECIPROCAL') {
        const half1 = roundAmount(pool.times('0.55'));
        const half2 = roundAmount(pool.minus(half1));
        result = allocationService.runReciprocalAllocation(serviceCtx, {
          currency: funcCurr,
          serviceDepartments: [
            {
              departmentId: 'CC-ADM-01 (Shared Admin)',
              directPoolAmount: half1,
              allocations: [
                { receiverId: 'CC-IT-SVC (IT Ops)', driverQuantity: '20' },
                { receiverId: 'CC-MFG-01 · Assembly Line A', driverQuantity: '50' },
                { receiverId: 'CC-COM-02 · Regional Growth', driverQuantity: '30' },
              ],
            },
            {
              departmentId: 'CC-IT-SVC (IT Ops)',
              directPoolAmount: half2,
              allocations: [
                { receiverId: 'CC-ADM-01 (Shared Admin)', driverQuantity: '15' },
                { receiverId: 'CC-MFG-01 · Assembly Line A', driverQuantity: '55' },
                { receiverId: 'CC-COM-02 · Regional Growth', driverQuantity: '30' },
              ],
            },
          ],
        });
      } else {
        const half1 = roundAmount(pool.times('0.65'));
        const half2 = roundAmount(pool.minus(half1));
        result = allocationService.runActivityBasedCosting(serviceCtx, {
          currency: funcCurr,
          activities: [
            {
              activityId: 'ACT-MACHINE-SETUP',
              poolAmount: half1,
              driverName: driverUnitLabel,
              consumptions: [
                { receiverId: 'SKU-IND-01 · Alloy Assembly', driverQuantity: d1.toString() },
                { receiverId: 'SKU-COM-02 · Modular Unit', driverQuantity: d2.toString() },
              ],
            },
            {
              activityId: 'ACT-QUALITY-INSPECT',
              poolAmount: half2,
              driverName: 'Inspections',
              consumptions: [
                { receiverId: 'SKU-IND-01 · Alloy Assembly', driverQuantity: d2.toString() },
                { receiverId: 'SKU-COM-02 · Modular Unit', driverQuantity: d3.toString() },
              ],
            },
          ],
        });
      }

      setRunOutput(result);
      setSaveNotice(null);
      auditService.recordAuditEvent(serviceCtx, {
        module: 'costing',
        action: `costing.allocation.preview_${method.toLowerCase()}`,
        entityType: 'allocations',
        resultStatus: 'SUCCESS',
        metadata: {
          method,
          totalPoolAmount: result.totalPoolAmount,
          totalAllocatedAmount: result.totalAllocatedAmount,
          reconciliationVariance: result.reconciliationVariance,
        },
      });
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Allocation calculation failed');
    }
  };

  const persistAllocationToSupabase = async () => {
    if (!runOutput || !catalog || catalog.mode !== 'SUPABASE_LIVE' || !isSupabaseConfigured()) {
      return;
    }
    const openPeriod =
      catalog.periods.find((p) => p.status === 'OPEN') ?? catalog.periods[0];
    if (!openPeriod) {
      setRunError('No accounting period found for allocation run persistence.');
      return;
    }

    setPersistingRun(true);
    setRunError(null);
    setSaveNotice(null);
    try {
      const client = getSupabaseClient();

      // Ensure at least one overhead pool exists for foreign key linkage
      let { data: pools } = await client
        .from('cost_pools')
        .select('id')
        .eq('organization_id', catalog.organizationId)
        .limit(1);

      let poolId = pools?.[0]?.id;
      if (!poolId) {
        const { data: createdPool, error: poolErr } = await client
          .from('cost_pools')
          .insert({
            organization_id: catalog.organizationId,
            cost_center_id: catalog.costCenters[0]?.id ?? null,
            code: 'POOL-SHARED-OH',
            name: 'Shared Overhead Allocation Pool',
            pool_type: 'OVERHEAD',
          })
          .select('id')
          .single();
        if (poolErr || !createdPool) throw toAppError(poolErr ?? new Error('Pool create failed'), 'DATABASE');
        poolId = createdPool.id;
      }

      const { data: runRow, error: runErr } = await client
        .from('cost_allocation_runs')
        .insert({
          organization_id: catalog.organizationId,
          accounting_period_id: openPeriod.id,
          allocation_method: runOutput.method,
          currency_code: catalog.functionalCurrency,
          total_pool_amount: runOutput.totalPoolAmount,
          total_allocated_amount: runOutput.totalAllocatedAmount,
          reconciliation_variance: runOutput.reconciliationVariance,
          status: 'COMPLETED',
          executed_by: session?.user?.id ?? null,
        })
        .select('id')
        .single();

      if (runErr || !runRow) throw toAppError(runErr ?? new Error('Run save failed'), 'DATABASE');

      if (runOutput.details.length > 0) {
        const { error: detErr } = await client.from('cost_allocation_details').insert(
          runOutput.details.map((dLine, idx) => ({
            organization_id: catalog.organizationId,
            allocation_run_id: runRow.id,
            source_cost_pool_id: poolId,
            target_cost_center_id: catalog.costCenters[idx % Math.max(catalog.costCenters.length, 1)]?.id ?? null,
            driver_quantity: dLine.driverQuantity,
            allocation_rate: dLine.allocationRate,
            allocated_amount: dLine.allocatedAmount,
            step_order: dLine.stepOrder,
          }))
        );
        if (detErr) throw toAppError(detErr, 'DATABASE');
      }

      setSaveNotice(`Persisted ${runOutput.method} allocation run (${runRow.id.slice(0, 8)}) to PostgreSQL.`);
    } catch (err) {
      setRunError(toAppError(err, 'DATABASE').userMessage);
    } finally {
      setPersistingRun(false);
    }
  };

  const funcCurrency = catalog?.functionalCurrency ?? 'IDR';
  const scale = funcCurrency === 'IDR' || funcCurrency === 'JPY' ? 0 : 2;
  const canCalculate = canAccess('costing:calculate');

  const poolRecon = useMemo(() => {
    if (!runOutput) return null;
    return reconcileAllocationToPool(
      runOutput.totalPoolAmount,
      runOutput.details.map((l) => l.allocatedAmount)
    );
  }, [runOutput]);

  const ccColumns: DataColumn<CostCenterSummaryRow>[] = [
    { key: 'code', header: 'Code', render: (c) => <span className="font-mono text-accent">{c.code}</span> },
    { key: 'name', header: 'Cost Center', render: (c) => c.name },
    {
      key: 'txCount',
      header: 'Tx Count',
      align: 'right',
      render: (c) => <span className="font-mono tabular-nums">{c.txCount}</span>,
    },
    {
      key: 'direct',
      header: `Direct (${funcCurrency})`,
      align: 'right',
      render: (c) => formatTabularNumber(c.directAmount, scale),
    },
    {
      key: 'indirect',
      header: `Indirect Pool (${funcCurrency})`,
      align: 'right',
      render: (c) => formatTabularNumber(c.indirectAmount, scale),
    },
    {
      key: 'total',
      header: `Total Accumulated (${funcCurrency})`,
      align: 'right',
      render: (c) => (
        <span className="font-semibold text-ink-primary">
          {formatTabularNumber(c.totalAmount, scale)}
        </span>
      ),
    },
  ];

  const detailColumns: DataColumn<AllocationDetailLine>[] = [
    { key: 'step', header: 'Step', render: (l) => <span className="font-mono">#{l.stepOrder}</span> },
    { key: 'source', header: 'Source Pool', render: (l) => <span className="font-mono">{l.sourcePoolId}</span> },
    { key: 'receiver', header: 'Target Receiver', render: (l) => l.receiverId },
    {
      key: 'driver',
      header: 'Driver Qty',
      align: 'right',
      render: (l) => formatTabularNumber(l.driverQuantity, 2),
    },
    {
      key: 'rate',
      header: 'Rate / Driver Unit',
      align: 'right',
      render: (l) => formatTabularNumber(l.allocationRate, 4),
    },
    {
      key: 'allocated',
      header: `Allocated (${funcCurrency})`,
      align: 'right',
      render: (l) => (
        <span className="font-semibold text-positive">
          {formatTabularNumber(l.allocatedAmount, scale)}
        </span>
      ),
    },
    {
      key: 'share',
      header: 'Share %',
      align: 'right',
      render: (l) =>
        runOutput && d(runOutput.totalPoolAmount).gt(0)
          ? `${roundPercentage(d(l.allocatedAmount).dividedBy(runOutput.totalPoolAmount).times(100))}%`
          : '0.0000%',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
            Cost Centers &amp; Cost Allocation Engine
          </h1>
          <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
            Departmental cost accumulation and deterministic Direct, Step-Down, Reciprocal, and Activity-Based Costing (ABC) allocation with zero-residual pool reconciliation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={activeTab === 'centers' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('centers')}
          >
            Cost Centers ({costCenterRows.length})
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'allocation' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('allocation')}
          >
            Allocation Engine
          </Button>
        </div>
      </div>

      {activeTab === 'centers' && (
        <SurfacePanel
          title="Cost Center Accumulation Ledger"
          subtitle={`Aggregated Direct vs Indirect costs from active transactions (${funcCurrency}).`}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setPoolAmount(ledgerIndirectPoolTotal);
                setActiveTab('allocation');
              }}
            >
              Load Indirect Pool ({formatTabularNumber(ledgerIndirectPoolTotal, scale)}) into Engine
            </Button>
          }
        >
          <DataTable columns={ccColumns} rows={costCenterRows} getRowKey={(c) => c.id} />
        </SurfacePanel>
      )}

      {activeTab === 'allocation' && (
        <div className="space-y-6">
          <SurfacePanel
            title="Allocation Rule & Driver Setup"
            subtitle="Configure overhead pool, driver quantities, and execute a zero-drift decimal allocation preview."
            action={
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPoolAmount(ledgerIndirectPoolTotal)}
                >
                  Sync Indirect Pool from Ledger
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={!canCalculate}
                  onClick={executeAllocationPreview}
                >
                  Run Allocation Preview
                </Button>
              </div>
            }
          >
            {runError && (
              <div className="mb-4">
                <Alert tone="negative" title="Allocation Validation Error">
                  {runError}
                </Alert>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <SelectInput
                label="Allocation Method"
                value={method}
                onChange={(e) =>
                  setMethod(e.target.value as 'DIRECT' | 'STEP_DOWN' | 'RECIPROCAL' | 'ABC')
                }
                options={[
                  { value: 'DIRECT', label: 'Direct Method' },
                  { value: 'STEP_DOWN', label: 'Step-Down (Sequential)' },
                  { value: 'RECIPROCAL', label: 'Reciprocal (Linear Solver)' },
                  { value: 'ABC', label: 'Activity-Based Costing (ABC)' },
                ]}
              />
              <TextInput
                label={`Cost Pool Amount (${funcCurrency})`}
                value={poolAmount}
                onChange={(e) => setPoolAmount(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`CC-MFG-01 (${driverUnitLabel})`}
                value={driverPlantA}
                onChange={(e) => setDriverPlantA(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`CC-COM-02 (${driverUnitLabel})`}
                value={driverCommercial}
                onChange={(e) => setDriverCommercial(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <TextInput
                label={`CC-ADM-01 / Other (${driverUnitLabel})`}
                value={driverCorp}
                onChange={(e) => setDriverCorp(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="w-64">
                <TextInput
                  label="Cost Driver Label"
                  value={driverUnitLabel}
                  onChange={(e) => setDriverUnitLabel(e.target.value)}
                />
              </div>
            </div>
          </SurfacePanel>

          {runOutput && (
            <SurfacePanel
              title={`Allocation Preview · ${runOutput.method}`}
              subtitle={`Expected Pool: ${formatTabularNumber(runOutput.totalPoolAmount, scale)} ${funcCurrency} · Allocated Total: ${formatTabularNumber(runOutput.totalAllocatedAmount, scale)} ${funcCurrency} · Unallocated Residual: ${formatTabularNumber(runOutput.reconciliationVariance, 6)}`}
              action={
                catalog?.mode === 'SUPABASE_LIVE' ? (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!canCalculate || persistingRun}
                    onClick={() => void persistAllocationToSupabase()}
                  >
                    {persistingRun ? 'Persisting...' : 'Persist Allocation Run'}
                  </Button>
                ) : undefined
              }
            >
              {saveNotice && (
                <div className="mb-4">
                  <Alert tone="positive" title="Allocation Persisted">
                    {saveNotice}
                  </Alert>
                </div>
              )}
              {poolRecon && (
                <div className="mb-4">
                  <Alert
                    tone={poolRecon.passed ? 'positive' : 'negative'}
                    title={
                      poolRecon.passed
                        ? 'Pool Reconciliation Passed (Zero Unallocated Balance)'
                        : 'Pool Reconciliation Mismatch'
                    }
                  >
                    {poolRecon.description} (Expected: {poolRecon.expectedValue} · Actual:{' '}
                    {poolRecon.actualValue} · Variance: {poolRecon.varianceValue})
                  </Alert>
                </div>
              )}

              <DataTable
                columns={detailColumns}
                rows={runOutput.details}
                getRowKey={(l) => `${l.sourcePoolId}-${l.receiverId}-${l.stepOrder}-${l.driverQuantity}`}
              />
            </SurfacePanel>
          )}
        </div>
      )}
    </div>
  );
}
