import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { NAV_ITEMS, type NavItemConfig } from '../../app/config/navigation.ts';
import { clientEnv } from '../../app/config/env.ts';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import {
  calcContributionMargin,
  calcContributionMarginRatioPct,
  calcGrossMarginPct,
  calcGrossProfit,
  calcNetRevenue,
  calcOperatingProfit,
} from '../../core/calculation/formulas/financialFormulas.ts';
import { d, roundAmount, sumDecimals } from '../../core/calculation/precision.ts';
import {
  convertCurrencyWithFx,
  createMonetaryAmount,
  formatMoney,
  formatTabularNumber,
} from '../../lib/decimal.ts';
import {
  transactionLedgerStore,
  type LedgerMasterCatalog,
  type SandboxOutboxItem,
} from '../../services/domain/transactionLedgerStore.ts';
import type { DomainTransactionRecord } from '../../services/domain/transactionService.ts';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { CurrencyInput, SearchInput, SelectInput } from '../../components/ui/Input.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Alert } from '../../components/ui/Feedback.tsx';
import type { CurrencyCode, RouteId } from '../../types/domain.ts';

const CURRENCY_OPTIONS: { value: CurrencyCode; label: string }[] = [
  { value: 'IDR', label: 'IDR — Indonesian Rupiah' },
  { value: 'USD', label: 'USD — US Dollar' },
  { value: 'EUR', label: 'EUR — Euro' },
  { value: 'SGD', label: 'SGD — Singapore Dollar' },
  { value: 'JPY', label: 'JPY — Japanese Yen' },
];

export function ExecutiveFoundationView({
  onNavigate,
}: {
  onNavigate: (routeId: RouteId) => void;
}) {
  const { supabaseConfigured, session, activeMembership, effectiveRole, canAccess } = useAppSession();

  const [catalog, setCatalog] = useState<LedgerMasterCatalog | null>(null);
  const [transactions, setTransactions] = useState<DomainTransactionRecord[]>([]);
  const [outbox, setOutbox] = useState<SandboxOutboxItem[]>([]);
  const [scope, setScope] = useState<'POSTED_ONLY' | 'INCLUDE_PENDING'>('INCLUDE_PENDING');

  // Interactive Decimal.js & FX verification widget
  const [sourceAmount, setSourceAmount] = useState('125000000');
  const [sourceCurrency, setSourceCurrency] = useState<CurrencyCode>('IDR');
  const [targetCurrency, setTargetCurrency] = useState<CurrencyCode>('USD');
  const [fxRate, setFxRate] = useState('0.0000625');

  // Module readiness filter
  const [searchQuery, setSearchQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<'ALL' | 'Phase 1' | 'Phase 2' | 'Phase 3'>('ALL');

  useEffect(() => {
    let active = true;
    transactionLedgerStore
      .loadLedgerBundle(session?.user?.id, activeMembership?.organizationId)
      .then((bundle) => {
        if (!active) return;
        setCatalog(bundle.catalog);
        setTransactions(bundle.transactions);
        setOutbox(bundle.outbox);
      })
      .catch(() => {
        // Silent resilience if initial storage unavailable
      });
    return () => {
      active = false;
    };
  }, [session?.user?.id, activeMembership?.organizationId]);

  const executiveSummary = useMemo(() => {
    const activeRows = transactions.filter((t) => {
      if (t.status === 'VOIDED' || t.status === 'CANCELLED' || t.status === 'REVERSED') return false;
      if (scope === 'POSTED_ONLY') return t.status === 'POSTED';
      return true;
    });

    const grossRev = sumDecimals(
      activeRows
        .filter((t) => t.classificationCode === 'REVENUE' || t.classificationCode === 'OTHER_INCOME')
        .map((t) => t.functionalAmount)
    );
    const discountsReturns = sumDecimals(
      activeRows
        .filter((t) => t.classificationCode === 'DISCOUNT' || t.classificationCode === 'SALES_RETURN')
        .map((t) => t.functionalAmount)
    );
    const netRevenue = calcNetRevenue({
      grossRevenue: grossRev,
      discounts: discountsReturns,
    });

    const cogs = sumDecimals(
      activeRows
        .filter((t) =>
          ['DIRECT_MATERIAL_COST', 'DIRECT_LABOR_COST', 'MANUFACTURING_OVERHEAD', 'INVENTORY_PURCHASE'].includes(
            t.classificationCode
          )
        )
        .map((t) => t.functionalAmount)
    );
    const grossProfit = calcGrossProfit(netRevenue, cogs);
    const grossMarginPct = d(netRevenue).gt(0) ? calcGrossMarginPct(grossProfit, netRevenue) : null;

    const opex = sumDecimals(
      activeRows
        .filter((t) =>
          [
            'OPERATING_EXPENSE',
            'ADMINISTRATIVE_EXPENSE',
            'MARKETING_EXPENSE',
            'SELLING_EXPENSE',
            'GENERAL_EXPENSE',
          ].includes(t.classificationCode)
        )
        .map((t) => t.functionalAmount)
    );
    const ebit = calcOperatingProfit(grossProfit, opex);

    const variableCosts = sumDecimals(
      activeRows.flatMap((t) =>
        (t.lines ?? []).length > 0
          ? (t.lines ?? [])
              .filter((l) => l.costBehaviorOverride === 'VARIABLE')
              .map((l) => l.functionalLineAmount)
          : t.classificationCode === 'DIRECT_MATERIAL_COST' ||
              t.classificationCode === 'DIRECT_LABOR_COST'
            ? [t.functionalAmount]
            : []
      )
    );
    const contributionMargin = calcContributionMargin(netRevenue, variableCosts);
    const cmRatioPct = d(netRevenue).gt(0)
      ? calcContributionMarginRatioPct(contributionMargin, netRevenue)
      : null;

    const postedCount = transactions.filter((t) => t.status === 'POSTED').length;
    const unpostedCount = transactions.filter(
      (t) => t.status === 'DRAFT' || t.status === 'SUBMITTED' || t.status === 'APPROVED'
    ).length;

    return {
      netRevenue: roundAmount(netRevenue),
      cogs: roundAmount(cogs),
      grossProfit,
      grossMarginPct,
      opex: roundAmount(opex),
      ebit,
      contributionMargin,
      cmRatioPct,
      postedCount,
      unpostedCount,
      includedCount: activeRows.length,
    };
  }, [transactions, scope]);

  const conversionResult = useMemo(() => {
    try {
      const src = createMonetaryAmount(sourceAmount || '0', sourceCurrency);
      const converted = convertCurrencyWithFx(src, targetCurrency, fxRate || '1');
      return {
        ok: true as const,
        sourceFormatted: formatMoney(src, sourceCurrency === 'IDR' ? 'id-ID' : 'en-US'),
        targetFormatted: formatMoney(converted, targetCurrency === 'IDR' ? 'id-ID' : 'en-US'),
        rawTarget: converted.amount,
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Invalid numeric input',
      };
    }
  }, [sourceAmount, sourceCurrency, targetCurrency, fxRate]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return NAV_ITEMS.filter((item) => {
      if (phaseFilter !== 'ALL' && item.phaseTarget !== phaseFilter) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.groupLabel.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, phaseFilter]);

  const funcCurrency = catalog?.functionalCurrency ?? 'IDR';
  const funcScale = funcCurrency === 'IDR' || funcCurrency === 'JPY' ? 0 : 2;
  const pendingOutboxCount = outbox.filter((o) => o.syncStatus === 'PENDING_SYNC').length;

  const columns: DataColumn<NavItemConfig>[] = [
    {
      key: 'module',
      header: 'Module',
      render: (row) => (
        <button
          type="button"
          onClick={() => onNavigate(row.id)}
          className="text-left font-medium text-ink-primary hover:text-accent transition-colors"
        >
          {row.label}
        </button>
      ),
    },
    {
      key: 'domain',
      header: 'Domain Group',
      render: (row) => <span className="text-ink-secondary">{row.groupLabel}</span>,
    },
    {
      key: 'permission',
      header: 'Required Permission',
      render: (row) => (
        <span className="font-mono text-xs text-ink-secondary">
          {row.requiredPermission}
          <span className="mx-1.5 text-ink-muted">/</span>
          <span className={canAccess(row.requiredPermission) ? 'text-positive' : 'text-warning'}>
            {canAccess(row.requiredPermission) ? 'Allowed' : 'Restricted'}
          </span>
        </span>
      ),
    },
    {
      key: 'phase',
      header: 'Phase & Readiness',
      align: 'right',
      render: (row) => (
        <span className="text-ink-secondary">
          {row.phaseTarget} ·{' '}
          <span
            className={
              row.readiness === 'FOUNDATION_ACTIVE' ? 'text-positive font-medium' : 'text-ink-muted'
            }
          >
            {row.readiness === 'FOUNDATION_ACTIVE' ? 'Active' : 'Planned'}
          </span>
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
            Executive Cost &amp; Financial Overview
          </h1>
          <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
            Live P&amp;L KPIs, contribution economics, decimal-safe currency verification, and RBAC module readiness across Cost Intelligence OS.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-56">
            <SelectInput
              aria-label="Ledger inclusion scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as 'POSTED_ONLY' | 'INCLUDE_PENDING')}
              options={[
                { value: 'INCLUDE_PENDING', label: 'Scope: Posted + Draft/Submitted' },
                { value: 'POSTED_ONLY', label: 'Scope: Posted Ledger Only' },
              ]}
            />
          </div>
          <Button size="sm" variant="secondary" onClick={() => onNavigate('financial-reports')}>
            Management P&amp;L
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Live Financial KPI Strip (strictly computed via decimal.js formulas) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg bg-surface border border-subtle p-4">
          <p className="text-xs text-ink-secondary">Net Revenue ({funcCurrency})</p>
          <p className="text-lg font-semibold text-ink-primary mt-1 font-mono tabular-nums">
            {formatTabularNumber(executiveSummary.netRevenue, funcScale)}
          </p>
          <p className="text-xs text-ink-muted mt-1">
            {executiveSummary.includedCount} active transactions · NET_REVENUE@1.0.0
          </p>
        </div>

        <div className="rounded-lg bg-surface border border-subtle p-4">
          <p className="text-xs text-ink-secondary">Gross Profit &amp; Margin</p>
          <p className="text-lg font-semibold text-positive mt-1 font-mono tabular-nums">
            {formatTabularNumber(executiveSummary.grossProfit, funcScale)}
            {executiveSummary.grossMarginPct ? ` · ${executiveSummary.grossMarginPct}%` : ''}
          </p>
          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
            COGS: {formatTabularNumber(executiveSummary.cogs, funcScale)} {funcCurrency}
          </p>
        </div>

        <div className="rounded-lg bg-surface border border-subtle p-4">
          <p className="text-xs text-ink-secondary">Operating Profit (EBIT)</p>
          <p
            className={`text-lg font-semibold mt-1 font-mono tabular-nums ${
              d(executiveSummary.ebit).gte(0) ? 'text-ink-primary' : 'text-negative'
            }`}
          >
            {formatTabularNumber(executiveSummary.ebit, funcScale)}
          </p>
          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
            Contribution: {formatTabularNumber(executiveSummary.contributionMargin, funcScale)}
            {executiveSummary.cmRatioPct ? ` (${executiveSummary.cmRatioPct}%)` : ''}
          </p>
        </div>

        <div className="rounded-lg bg-surface border border-subtle p-4">
          <p className="text-xs text-ink-secondary">Ledger Completeness &amp; Mode</p>
          <p
            className={`text-lg font-semibold mt-1 font-display ${
              supabaseConfigured ? 'text-positive' : 'text-accent'
            }`}
          >
            {catalog?.mode === 'SUPABASE_LIVE' ? 'Supabase Live' : 'IndexedDB Sandbox'}
          </p>
          <p className="text-xs text-ink-muted mt-1">
            {executiveSummary.postedCount} posted · {executiveSummary.unpostedCount} unposted ·{' '}
            {pendingOutboxCount} outbox
          </p>
        </div>
      </div>

      {!supabaseConfigured && (
        <Alert tone="warning" title="Running on Partitioned IndexedDB Offline Ledger">
          <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> are standby in
          this preview. Financial figures above reflect the real validated ledger in your browser
          IndexedDB partition ({effectiveRole} view · {clientEnv.appMode} mode).
        </Alert>
      )}

      {/* Quick Executive Workflows */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Button variant="secondary" onClick={() => onNavigate('transactions')}>
          Transactions Ledger
        </Button>
        <Button variant="secondary" onClick={() => onNavigate('cost-structure')}>
          11-Axis Cost Structure
        </Button>
        <Button variant="secondary" onClick={() => onNavigate('cost-allocation')}>
          Cost Allocation Engine
        </Button>
        <Button variant="secondary" onClick={() => onNavigate('unit-economics')}>
          Unit Economics &amp; BEP
        </Button>
      </div>

      {/* Interactive Monetary & FX Precision Verifier */}
      <SurfacePanel
        title="Decimal-Safe Monetary & FX Conversion Verifier"
        subtitle="Verifies 28-digit decimal.js precision and ISO 4217 currency separation rules across transactions and allocations."
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <CurrencyInput
            id="fx-source-amount"
            label="Source Amount"
            currency={sourceCurrency}
            value={sourceAmount}
            onChange={(e) => setSourceAmount(e.target.value)}
          />
          <SelectInput
            id="fx-source-currency"
            label="Source Currency"
            value={sourceCurrency}
            options={CURRENCY_OPTIONS}
            onChange={(e) => setSourceCurrency(e.target.value as CurrencyCode)}
          />
          <SelectInput
            id="fx-target-currency"
            label="Target Currency"
            value={targetCurrency}
            options={CURRENCY_OPTIONS}
            onChange={(e) => setTargetCurrency(e.target.value as CurrencyCode)}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="fx-rate-input" className="text-xs font-medium text-ink-secondary">
              FX Multiplier Rate
            </label>
            <input
              id="fx-rate-input"
              type="text"
              inputMode="decimal"
              value={fxRate}
              onChange={(e) => setFxRate(e.target.value)}
              className="w-full h-10 rounded-md bg-canvas border border-subtle px-3 text-right font-mono tabular-nums text-sm text-ink-primary focus-visible:outline-none focus-visible:border-accent focus-visible:ring-1 focus-visible:ring-accent"
            />
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-subtle flex flex-wrap items-center justify-between gap-4">
          {conversionResult.ok ? (
            <>
              <div className="text-xs text-ink-secondary">
                Input:{' '}
                <span className="font-mono tabular-nums text-ink-primary">
                  {conversionResult.sourceFormatted}
                </span>
                <span className="mx-2 text-ink-muted">·</span>
                Raw Decimal Output:{' '}
                <span className="font-mono tabular-nums text-ink-primary">
                  {conversionResult.rawTarget} {targetCurrency}
                </span>
              </div>
              <div className="text-sm font-mono tabular-nums font-semibold text-accent">
                {conversionResult.targetFormatted}
              </div>
            </>
          ) : (
            <p className="text-xs text-negative">{conversionResult.error}</p>
          )}
        </div>
      </SurfacePanel>

      {/* Module Boundary & Phase Readiness Inventory */}
      <SurfacePanel
        title="Platform Module Readiness Inventory"
        subtitle="Complete Cost Intelligence OS navigation architecture mapped to implementation phases and RBAC permissions."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-elevated rounded-md border border-subtle">
              {(['ALL', 'Phase 1', 'Phase 2', 'Phase 3'] as const).map((phase) => (
                <button
                  key={phase}
                  type="button"
                  onClick={() => setPhaseFilter(phase)}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                    phaseFilter === phase
                      ? 'bg-surface text-ink-primary border border-subtle'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {phase}
                </button>
              ))}
            </div>
            <SearchInput
              aria-label="Filter modules"
              placeholder="Filter modules..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-48"
            />
          </div>
        }
      >
        <DataTable
          columns={columns}
          rows={filteredModules}
          getRowKey={(row) => row.id}
          emptyTitle="No matching modules"
          emptyDescription="Adjust your search query or phase filter to view platform modules."
        />
      </SurfacePanel>
    </div>
  );
}
