import { useCallback, useEffect, useMemo, useState } from 'react';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert } from '../../components/ui/Feedback.tsx';
import type { CostClassificationAttributes } from '../../core/calculation/types.ts';
import { d, roundAmount, roundPercentage, sumDecimals } from '../../core/calculation/precision.ts';
import { formatTabularNumber } from '../../lib/decimal.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import { costingService } from '../../services/domain/costingAllocationService.ts';
import { indexedDbStore } from '../../services/offline/indexedDbStore.ts';
import { auditService } from '../../services/domain/syncAuditService.ts';
import { getSupabaseClient, isSupabaseConfigured } from '../../services/supabase/client.ts';
import { toAppError } from '../../lib/errors.ts';
import type { ServiceContext } from '../../services/domain/schemas.ts';
import {
  transactionLedgerStore,
  type LedgerMasterCatalog,
} from '../../services/domain/transactionLedgerStore.ts';
import type { DomainTransactionRecord } from '../../services/domain/transactionService.ts';

interface SavedCostClassificationRule extends CostClassificationAttributes {
  id: string;
  ruleName: string;
}

const DEFAULT_RULES: SavedCostClassificationRule[] = [
  {
    id: 'cc-rule-dm',
    ruleName: 'Raw Alloy Steel Coil Feedstock',
    costCategory: 'DIRECT_MATERIAL_COST',
    directness: 'DIRECT',
    costBehavior: 'VARIABLE',
    productPeriodType: 'PRODUCT',
    controllability: 'CONTROLLABLE',
    decisionRelevance: 'RELEVANT',
    cashNature: 'CASH',
    recurrence: 'RECURRING',
    functionalScope: 'MANUFACTURING',
    measurementBasis: 'ACTUAL',
    traceabilityType: 'TRACEABLE',
    expenditureNature: 'REVENUE',
    operatingScope: 'OPERATING',
    costCenterCode: 'CC-MFG-01',
    costObjectCode: 'SKU-IND-01',
    industryClassification: 'MANUFACTURING',
  },
  {
    id: 'cc-rule-moh',
    ruleName: 'Surabaya Plant Industrial Power',
    costCategory: 'MANUFACTURING_OVERHEAD',
    directness: 'INDIRECT',
    costBehavior: 'SEMI_VARIABLE',
    productPeriodType: 'PRODUCT',
    controllability: 'CONTROLLABLE',
    decisionRelevance: 'RELEVANT',
    cashNature: 'CASH',
    recurrence: 'RECURRING',
    functionalScope: 'MANUFACTURING',
    measurementBasis: 'ACTUAL',
    traceabilityType: 'ALLOCATED',
    expenditureNature: 'REVENUE',
    operatingScope: 'OPERATING',
    costCenterCode: 'CC-MFG-01',
    costObjectCode: 'POOL-PLANT-OH',
    industryClassification: 'MANUFACTURING',
    fixedComponentRatio: '0.35',
  },
  {
    id: 'cc-rule-adm',
    ruleName: 'Enterprise ERP & Telemetry License',
    costCategory: 'ADMINISTRATIVE_EXPENSE',
    directness: 'INDIRECT',
    costBehavior: 'FIXED',
    productPeriodType: 'PERIOD',
    controllability: 'UNCONTROLLABLE',
    decisionRelevance: 'IRRELEVANT',
    cashNature: 'CASH',
    recurrence: 'RECURRING',
    functionalScope: 'NON_MANUFACTURING',
    measurementBasis: 'STANDARD',
    traceabilityType: 'ALLOCATED',
    expenditureNature: 'REVENUE',
    operatingScope: 'OPERATING',
    costCenterCode: 'CC-ADM-01',
    costObjectCode: 'SHARED-CORP',
    industryClassification: 'SAAS',
  },
];

export function CostStructureView() {
  const { session, activeMembership, effectiveRole, canAccess } = useAppSession();
  const [catalog, setCatalog] = useState<LedgerMasterCatalog | null>(null);
  const [transactions, setTransactions] = useState<DomainTransactionRecord[]>([]);
  const [rules, setRules] = useState<SavedCostClassificationRule[]>(DEFAULT_RULES);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // All 11 simultaneous PRD Section 5.6 classification axes (never a single dropdown)
  const [ruleName, setRuleName] = useState('Line 2 Automation Step-Supervision');
  const [costCategory, setCostCategory] = useState('MANUFACTURING_OVERHEAD');
  const [directness, setDirectness] = useState<'DIRECT' | 'INDIRECT'>('INDIRECT');
  const [costBehavior, setCostBehavior] = useState<'FIXED' | 'VARIABLE' | 'SEMI_VARIABLE' | 'STEP'>('STEP');
  const [productPeriodType, setProductPeriodType] = useState<'PRODUCT' | 'PERIOD'>('PRODUCT');
  const [controllability, setControllability] = useState<'CONTROLLABLE' | 'UNCONTROLLABLE'>('CONTROLLABLE');
  const [decisionRelevance, setDecisionRelevance] = useState<'RELEVANT' | 'IRRELEVANT'>('RELEVANT');
  const [cashNature, setCashNature] = useState<'CASH' | 'NON_CASH'>('CASH');
  const [recurrence, setRecurrence] = useState<'RECURRING' | 'NON_RECURRING'>('RECURRING');
  const [functionalScope, setFunctionalScope] = useState<'MANUFACTURING' | 'NON_MANUFACTURING'>('MANUFACTURING');
  const [measurementBasis, setMeasurementBasis] = useState<'STANDARD' | 'ACTUAL'>('STANDARD');
  const [traceabilityType, setTraceabilityType] = useState<'TRACEABLE' | 'ALLOCATED'>('ALLOCATED');
  const [expenditureNature, setExpenditureNature] = useState<'REVENUE' | 'CAPITAL'>('REVENUE');
  const [fixedComponentRatio, setFixedComponentRatio] = useState('0.40');
  const [costCenterCode, setCostCenterCode] = useState('CC-MFG-01');
  const [costObjectCode, setCostObjectCode] = useState('SKU-IND-01');

  const userId = session?.user?.id ?? '11111111-1111-4111-8111-111111111111';

  const loadData = useCallback(async () => {
    const bundle = await transactionLedgerStore.loadLedgerBundle(
      userId,
      activeMembership?.organizationId
    );
    setCatalog(bundle.catalog);
    setTransactions(bundle.transactions);

    if (bundle.catalog.mode === 'SUPABASE_LIVE' && isSupabaseConfigured()) {
      const client = getSupabaseClient();
      const { data, error } = await client
        .from('cost_classifications')
        .select('*')
        .eq('organization_id', bundle.catalog.organizationId)
        .eq('is_active', true)
        .order('priority_order', { ascending: true });

      if (!error && data && data.length > 0) {
        setRules(
          data.map((row) => ({
            id: row.id,
            ruleName: row.rule_name,
            costCategory: row.cost_category,
            directness: row.directness,
            costBehavior: row.cost_behavior,
            controllability: row.controllability,
            productPeriodType: row.product_period_type,
            operatingScope: row.operating_scope,
            recurrence: row.recurrence,
            cashNature: row.cash_nature,
            expenditureNature: row.expenditure_nature,
            functionalScope: row.functional_scope,
            measurementBasis: row.measurement_basis,
            traceabilityType: row.traceability_type,
            decisionRelevance: row.decision_relevance,
            costCenterCode:
              bundle.catalog.costCenters.find((cc) => cc.id === row.cost_center_id)?.code ??
              'CC-ALL',
            costObjectCode: 'GLOBAL',
            industryClassification: row.industry_classification,
            fixedComponentRatio: row.fixed_component_ratio ?? undefined,
          }))
        );
        return;
      }
    }

    const cachedRules = await indexedDbStore.getClassificationMatrix<SavedCostClassificationRule>(
      userId,
      bundle.catalog.organizationId
    );
    if (cachedRules && cachedRules.length > 0) {
      setRules(cachedRules);
    }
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

  const ledgerBreakdown = useMemo(() => {
    const outflows = transactions.filter(
      (t) =>
        t.status !== 'VOIDED' &&
        t.status !== 'CANCELLED' &&
        t.status !== 'REVERSED' &&
        t.classificationCode !== 'REVENUE' &&
        t.classificationCode !== 'OTHER_INCOME' &&
        t.classificationCode !== 'DISCOUNT' &&
        t.classificationCode !== 'SALES_RETURN'
    );

    let direct = d(0);
    let indirect = d(0);
    let fixed = d(0);
    let variable = d(0);
    let semiVariable = d(0);

    for (const tx of outflows) {
      const txLines = tx.lines ?? [];
      if (txLines.length > 0) {
        for (const l of txLines) {
          const amt = d(l.functionalLineAmount);
          if (l.directnessOverride === 'DIRECT') direct = direct.plus(amt);
          else indirect = indirect.plus(amt);

          if (l.costBehaviorOverride === 'FIXED') fixed = fixed.plus(amt);
          else if (l.costBehaviorOverride === 'VARIABLE') variable = variable.plus(amt);
          else semiVariable = semiVariable.plus(amt);
        }
      } else {
        const amt = d(tx.functionalAmount);
        indirect = indirect.plus(amt);
        fixed = fixed.plus(amt);
      }
    }

    const total = sumDecimals([direct, indirect]);
    return {
      total: roundAmount(total),
      direct: roundAmount(direct),
      indirect: roundAmount(indirect),
      fixed: roundAmount(fixed),
      variable: roundAmount(variable),
      semiVariable: roundAmount(semiVariable),
      directPct: total.gt(0) ? roundPercentage(direct.dividedBy(total).times(100)) : '0.0000',
      indirectPct: total.gt(0) ? roundPercentage(indirect.dividedBy(total).times(100)) : '0.0000',
    };
  }, [transactions]);

  const handleSaveRule = async () => {
    setValidationError(null);
    setSavedBanner(null);
    try {
      const candidate: CostClassificationAttributes = {
        costCategory,
        directness,
        costBehavior,
        controllability,
        productPeriodType,
        operatingScope: 'OPERATING',
        recurrence,
        cashNature,
        expenditureNature,
        functionalScope,
        measurementBasis,
        traceabilityType,
        decisionRelevance,
        costCenterCode,
        costObjectCode,
        industryClassification: 'MULTI_INDUSTRY',
        fixedComponentRatio: costBehavior === 'SEMI_VARIABLE' ? fixedComponentRatio : undefined,
      };
      costingService.validateClassification(serviceCtx, candidate);
      const nextRule: SavedCostClassificationRule = {
        ...candidate,
        id: crypto.randomUUID(),
        ruleName: ruleName.trim() || costCategory,
      };

      if (catalog?.mode === 'SUPABASE_LIVE' && isSupabaseConfigured()) {
        const client = getSupabaseClient();
        const matchedCc = catalog.costCenters.find(
          (cc) => cc.code.toUpperCase() === costCenterCode.trim().toUpperCase()
        );
        const { error: dbErr } = await client.from('cost_classifications').insert({
          id: nextRule.id,
          organization_id: serviceCtx.organizationId,
          cost_center_id: matchedCc?.id ?? null,
          rule_name: nextRule.ruleName,
          cost_category: candidate.costCategory,
          directness: candidate.directness,
          cost_behavior: candidate.costBehavior,
          controllability: candidate.controllability,
          product_period_type: candidate.productPeriodType,
          operating_scope: candidate.operatingScope,
          recurrence: candidate.recurrence,
          cash_nature: candidate.cashNature,
          expenditure_nature: candidate.expenditureNature,
          functional_scope: candidate.functionalScope ?? 'MANUFACTURING',
          measurement_basis: candidate.measurementBasis ?? 'ACTUAL',
          traceability_type: candidate.traceabilityType ?? 'TRACEABLE',
          decision_relevance: candidate.decisionRelevance ?? 'RELEVANT',
          industry_classification: candidate.industryClassification ?? 'GENERAL',
          fixed_component_ratio: candidate.fixedComponentRatio ?? null,
        });
        if (dbErr) throw toAppError(dbErr, 'DATABASE');
      }

      const updated = [nextRule, ...rules];
      setRules(updated);
      await indexedDbStore.saveClassificationMatrix(
        serviceCtx.userId,
        serviceCtx.organizationId,
        updated
      );
      auditService.recordAuditEvent(serviceCtx, {
        module: 'costing',
        action: 'costing.classification.save_11_axis',
        entityType: 'cost_classifications',
        entityId: nextRule.id,
        resultStatus: 'SUCCESS',
        metadata: {
          ruleName: nextRule.ruleName,
          directness,
          costBehavior,
          traceabilityType,
        },
      });
      setSavedBanner(
        catalog?.mode === 'SUPABASE_LIVE'
          ? `Saved 11-axis rule "${nextRule.ruleName}" into PostgreSQL cost_classifications.`
          : `Saved 11-axis rule "${nextRule.ruleName}" into IndexedDB classification matrix.`
      );
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Validation failed');
    }
  };

  const funcCurrency = catalog?.functionalCurrency ?? 'IDR';
  const scale = funcCurrency === 'IDR' || funcCurrency === 'JPY' ? 0 : 2;
  const canCalculate = canAccess('costing:calculate');

  const columns: DataColumn<SavedCostClassificationRule>[] = [
    {
      key: 'ruleName',
      header: 'Rule / Cost Account',
      render: (r) => <span className="font-medium text-ink-primary">{r.ruleName}</span>,
    },
    {
      key: 'directness',
      header: 'Directness · Traceability',
      render: (r) => (
        <span className="font-mono text-xs text-ink-secondary">
          {r.directness} · {r.traceabilityType ?? 'TRACEABLE'}
        </span>
      ),
    },
    {
      key: 'behavior',
      header: 'Behavior · Product/Period',
      render: (r) => (
        <span className="font-mono text-xs text-accent">
          {r.costBehavior} · {r.productPeriodType}
        </span>
      ),
    },
    {
      key: 'control',
      header: 'Control · Relevance · Cash',
      render: (r) => (
        <span className="text-xs text-ink-secondary">
          {r.controllability} · {r.decisionRelevance ?? 'RELEVANT'} · {r.cashNature}
        </span>
      ),
    },
    {
      key: 'scope',
      header: 'Scope · Basis · Cap/Op',
      render: (r) => (
        <span className="text-xs text-ink-muted">
          {r.functionalScope ?? 'MANUFACTURING'} · {r.measurementBasis ?? 'ACTUAL'} ·{' '}
          {r.expenditureNature}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
          Multidimensional Cost Structure (11-Axis Matrix)
        </h1>
        <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
          Cross-industry cost taxonomy separating Direct vs Indirect, Fixed/Variable/Semi-Variable/Step, Product vs Period, Controllability, Relevance, Cash, Recurrence, Manufacturing Scope, Standard vs Actual, Traceability, and CapEx vs OpEx simultaneously.
        </p>
      </div>

      {/* Live Ledger Cost Taxonomy Aggregation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SurfacePanel>
          <p className="text-xs text-ink-secondary">Total Classified Outflows ({funcCurrency})</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-ink-primary mt-1">
            {formatTabularNumber(ledgerBreakdown.total, scale)}
          </p>
          <p className="text-xs text-ink-muted mt-1">Direct + Indirect reconciled total</p>
        </SurfacePanel>
        <SurfacePanel>
          <p className="text-xs text-ink-secondary">Direct Traceable Costs</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-positive mt-1">
            {formatTabularNumber(ledgerBreakdown.direct, scale)}
          </p>
          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
            {ledgerBreakdown.directPct}% of outflow structure
          </p>
        </SurfacePanel>
        <SurfacePanel>
          <p className="text-xs text-ink-secondary">Indirect / Overhead Pool</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-warning mt-1">
            {formatTabularNumber(ledgerBreakdown.indirect, scale)}
          </p>
          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
            {ledgerBreakdown.indirectPct}% requires driver allocation
          </p>
        </SurfacePanel>
        <SurfacePanel>
          <p className="text-xs text-ink-secondary">Cost Behavior Mix</p>
          <p className="text-sm font-semibold font-mono tabular-nums text-ink-primary mt-1">
            Var {formatTabularNumber(ledgerBreakdown.variable, scale)}
          </p>
          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
            Fixed {formatTabularNumber(ledgerBreakdown.fixed, scale)} · Semi{' '}
            {formatTabularNumber(ledgerBreakdown.semiVariable, scale)}
          </p>
        </SurfacePanel>
      </div>

      {/* 11-Axis Rule Authoring Workbench */}
      <SurfacePanel
        title="Configure 11-Axis Cost Classification Rule"
        subtitle="Classifications bind simultaneously across all 11 management accounting axes (PRD Section 5.6)."
        action={
          <Button size="sm" variant="primary" disabled={!canCalculate} onClick={handleSaveRule}>
            Validate &amp; Save 11-Axis Rule
          </Button>
        }
      >
        {validationError && (
          <div className="mb-4">
            <Alert tone="negative" title="Validation Error">
              {validationError}
            </Alert>
          </div>
        )}
        {savedBanner && (
          <div className="mb-4">
            <Alert tone="positive" title="Classification Stored">
              {savedBanner}
            </Alert>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <TextInput label="Rule Name" value={ruleName} onChange={(e) => setRuleName(e.target.value)} />
          <TextInput
            label="Cost Category Code"
            value={costCategory}
            onChange={(e) => setCostCategory(e.target.value)}
          />
          <SelectInput
            label="Axis 1 · Directness"
            value={directness}
            onChange={(e) => setDirectness(e.target.value as 'DIRECT' | 'INDIRECT')}
            options={[
              { value: 'DIRECT', label: 'Direct Cost' },
              { value: 'INDIRECT', label: 'Indirect Cost' },
            ]}
          />
          <SelectInput
            label="Axis 2 · Cost Behavior"
            value={costBehavior}
            onChange={(e) =>
              setCostBehavior(e.target.value as 'FIXED' | 'VARIABLE' | 'SEMI_VARIABLE' | 'STEP')
            }
            options={[
              { value: 'FIXED', label: 'Fixed' },
              { value: 'VARIABLE', label: 'Variable' },
              { value: 'SEMI_VARIABLE', label: 'Semi-Variable' },
              { value: 'STEP', label: 'Step Cost' },
            ]}
          />

          <SelectInput
            label="Axis 3 · Product vs Period"
            value={productPeriodType}
            onChange={(e) => setProductPeriodType(e.target.value as 'PRODUCT' | 'PERIOD')}
            options={[
              { value: 'PRODUCT', label: 'Product Cost (Inventoriable)' },
              { value: 'PERIOD', label: 'Period Cost (Expensed)' },
            ]}
          />
          <SelectInput
            label="Axis 4 · Controllability"
            value={controllability}
            onChange={(e) =>
              setControllability(e.target.value as 'CONTROLLABLE' | 'UNCONTROLLABLE')
            }
            options={[
              { value: 'CONTROLLABLE', label: 'Controllable' },
              { value: 'UNCONTROLLABLE', label: 'Uncontrollable' },
            ]}
          />
          <SelectInput
            label="Axis 5 · Decision Relevance"
            value={decisionRelevance}
            onChange={(e) => setDecisionRelevance(e.target.value as 'RELEVANT' | 'IRRELEVANT')}
            options={[
              { value: 'RELEVANT', label: 'Relevant (Differential)' },
              { value: 'IRRELEVANT', label: 'Irrelevant / Sunk' },
            ]}
          />
          <SelectInput
            label="Axis 6 · Cash Nature"
            value={cashNature}
            onChange={(e) => setCashNature(e.target.value as 'CASH' | 'NON_CASH')}
            options={[
              { value: 'CASH', label: 'Cash Outflow' },
              { value: 'NON_CASH', label: 'Non-Cash (Dep/Amort)' },
            ]}
          />

          <SelectInput
            label="Axis 7 · Recurrence"
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value as 'RECURRING' | 'NON_RECURRING')}
            options={[
              { value: 'RECURRING', label: 'Recurring' },
              { value: 'NON_RECURRING', label: 'Non-Recurring / One-Off' },
            ]}
          />
          <SelectInput
            label="Axis 8 · Value Chain Scope"
            value={functionalScope}
            onChange={(e) =>
              setFunctionalScope(e.target.value as 'MANUFACTURING' | 'NON_MANUFACTURING')
            }
            options={[
              { value: 'MANUFACTURING', label: 'Manufacturing / Production' },
              { value: 'NON_MANUFACTURING', label: 'Non-Manufacturing (G&A/Sales)' },
            ]}
          />
          <SelectInput
            label="Axis 9 · Measurement Basis"
            value={measurementBasis}
            onChange={(e) => setMeasurementBasis(e.target.value as 'STANDARD' | 'ACTUAL')}
            options={[
              { value: 'ACTUAL', label: 'Actual Costing' },
              { value: 'STANDARD', label: 'Standard Costing' },
            ]}
          />
          <SelectInput
            label="Axis 10 · Traceability"
            value={traceabilityType}
            onChange={(e) => setTraceabilityType(e.target.value as 'TRACEABLE' | 'ALLOCATED')}
            options={[
              { value: 'TRACEABLE', label: 'Directly Traceable' },
              { value: 'ALLOCATED', label: 'Allocated via Driver' },
            ]}
          />

          <SelectInput
            label="Axis 11 · Expenditure Nature"
            value={expenditureNature}
            onChange={(e) => setExpenditureNature(e.target.value as 'REVENUE' | 'CAPITAL')}
            options={[
              { value: 'REVENUE', label: 'Operating Expenditure (OpEx)' },
              { value: 'CAPITAL', label: 'Capital Expenditure (CapEx)' },
            ]}
          />
          <TextInput
            label="Cost Center Code"
            value={costCenterCode}
            onChange={(e) => setCostCenterCode(e.target.value)}
          />
          <TextInput
            label="Cost Object Code"
            value={costObjectCode}
            onChange={(e) => setCostObjectCode(e.target.value)}
          />
          {costBehavior === 'SEMI_VARIABLE' && (
            <TextInput
              label="Fixed Component Ratio (0..1)"
              value={fixedComponentRatio}
              onChange={(e) => setFixedComponentRatio(e.target.value)}
              className="font-mono tabular-nums"
            />
          )}
        </div>
      </SurfacePanel>

      <SurfacePanel
        title="Active Multidimensional Cost Rules"
        subtitle={`${rules.length} active classification rules persisted per tenant partition.`}
      >
        <DataTable columns={columns} rows={rules} getRowKey={(r) => r.id} />
      </SurfacePanel>
    </div>
  );
}
