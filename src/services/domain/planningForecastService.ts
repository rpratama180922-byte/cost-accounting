import { z } from 'zod';
import { d, roundAmount, sumDecimals } from '../../core/calculation/precision.ts';
import {
  calcBudgetAllocation,
  calcBudgetVsActual,
  calcDriverBasedBudgetAmount,
  calcForecastAccuracy,
  calcForecastClosingCash,
  calcIncrementalBudgetAmount,
  computeForecastSeries,
  validateBudgetApprovalTransition,
  type BudgetAllocationBasis,
  type BudgetAllocationResult,
  type BudgetMethod,
  type BudgetVsActualResult,
  type ForecastAccuracySummary,
  type ForecastMethod,
} from '../../core/calculation/planning/budgetForecastEngine.ts';
import { calcFlexibleBudgetAnalysis } from '../../core/calculation/formulas/financialFormulas.ts';
import { AppError, toAppError } from '../../lib/errors.ts';
import { getSupabaseClient, isSupabaseConfigured } from '../supabase/client.ts';
import { assertAuthorized, type ServiceContext } from './schemas.ts';
import type { DomainTransactionRecord } from './transactionService.ts';
import type { LedgerMasterCatalog } from './transactionLedgerStore.ts';
import type { CurrencyCode } from '../../types/domain.ts';

export type BudgetTypeCode =
  | 'ANNUAL'
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'DEPARTMENT'
  | 'BRANCH'
  | 'PROJECT'
  | 'PRODUCT'
  | 'COST_CENTER'
  | 'REVENUE'
  | 'OPEX'
  | 'CAPEX'
  | 'LABOR'
  | 'MATERIAL'
  | 'PRODUCTION'
  | 'MARKETING'
  | 'CASH';

export type BudgetWorkflowStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'REVIEWED'
  | 'APPROVED'
  | 'REJECTED'
  | 'REVISED'
  | 'LOCKED';

export type BudgetVersionCategory =
  | 'ORIGINAL'
  | 'REVISED'
  | 'LATEST_APPROVED'
  | 'WORKING'
  | 'FORECAST_LINKED';

export interface BudgetLineItem {
  id: string;
  budgetVersionId: string;
  accountingPeriodId: string;
  periodLabel: string;
  accountId: string;
  accountLabel: string;
  accountNature: 'REVENUE' | 'COST';
  departmentId: string | null;
  costCenterId: string | null;
  planningMethod: BudgetMethod;
  driverSummary: string | null;
  budgetAmount: string;
  currencyCode: CurrencyCode;
  notes: string;
}

export interface BudgetVersionItem {
  id: string;
  budgetId: string;
  versionNumber: number;
  versionLabel: string;
  versionCategory: BudgetVersionCategory;
  planningMethod: BudgetMethod;
  isBaseline: boolean;
  status: 'DRAFT' | 'APPROVED' | 'LOCKED';
  createdBy: string;
  createdAt: string;
}

export interface BudgetApprovalEntry {
  id: string;
  budgetId: string;
  budgetVersionId: string | null;
  actorUserId: string;
  fromStatus: BudgetWorkflowStatus;
  toStatus: BudgetWorkflowStatus;
  comments: string;
  createdAt: string;
}

export interface BudgetAllocationSnapshot {
  id: string;
  budgetVersionId: string;
  sourcePoolName: string;
  basis: BudgetAllocationBasis;
  result: BudgetAllocationResult;
  createdAt: string;
}

export interface BudgetRecord {
  id: string;
  organizationId: string;
  fiscalYearLabel: string;
  code: string;
  name: string;
  budgetType: BudgetTypeCode;
  currencyCode: CurrencyCode;
  status: BudgetWorkflowStatus;
  departmentId: string | null;
  costCenterId: string | null;
  assumptionSummary: string;
  createdBy: string;
  approvedBy: string | null;
  lockedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ForecastLinePoint {
  id: string;
  forecastVersionId: string;
  periodIndex: number;
  periodLabel: string;
  accountId: string;
  accountLabel: string;
  accountNature: 'REVENUE' | 'COST';
  forecastAmount: string;
  currencyCode: CurrencyCode;
}

export interface ForecastVersionRecord {
  id: string;
  organizationId: string;
  name: string;
  versionNumber: number;
  method: ForecastMethod;
  horizonMonths: number;
  rollingWindowMonths: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  currencyCode: CurrencyCode;
  openingCash: string;
  estimatedInflowTotal: string;
  estimatedOutflowTotal: string;
  projectedClosingCash: string;
  modelMetadata: Record<string, string>;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ForecastAccuracyRecord {
  id: string;
  forecastVersionId: string;
  scopeType: 'COMPANY' | 'ACCOUNT' | 'DEPARTMENT' | 'COST_CENTER' | 'METHOD' | 'PERIOD';
  scopeRef: string;
  summary: ForecastAccuracySummary;
  createdAt: string;
}

export interface PlanningBundle {
  budgets: BudgetRecord[];
  versions: BudgetVersionItem[];
  lines: BudgetLineItem[];
  allocations: BudgetAllocationSnapshot[];
  approvals: BudgetApprovalEntry[];
  forecasts: ForecastVersionRecord[];
  forecastLines: ForecastLinePoint[];
  accuracyRecords: ForecastAccuracyRecord[];
}

export interface BudgetVsActualRow {
  lineId: string;
  accountLabel: string;
  periodLabel: string;
  accountNature: 'REVENUE' | 'COST';
  budgetAmount: string;
  actualAmount: string;
  analysis: BudgetVsActualResult;
}

const CreateBudgetSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(3).max(160),
  fiscalYearLabel: z.string().trim().min(4).max(20).default('FY 2026'),
  budgetType: z.enum([
    'ANNUAL', 'MONTHLY', 'QUARTERLY', 'DEPARTMENT', 'BRANCH', 'PROJECT',
    'PRODUCT', 'COST_CENTER', 'REVENUE', 'OPEX', 'CAPEX', 'LABOR',
    'MATERIAL', 'PRODUCTION', 'MARKETING', 'CASH',
  ]),
  planningMethod: z.enum(['INCREMENTAL', 'ZERO_BASED', 'DRIVER_BASED', 'ACTIVITY_BASED', 'FLEXIBLE']),
  versionCategory: z.enum(['ORIGINAL', 'REVISED', 'LATEST_APPROVED', 'WORKING', 'FORECAST_LINKED']).default('ORIGINAL'),
  assumptionSummary: z.string().trim().max(500).default(''),
  currencyCode: z.string().trim().length(3),
});

const memoryPartitions = new Map<string, PlanningBundle>();

function storageKey(_userId: string, orgId: string): string {
  return `cost_os_planning_v1::${orgId}`;
}

function readLocalBundle(userId: string, orgId: string, catalog: LedgerMasterCatalog): PlanningBundle {
  const key = storageKey(userId, orgId);
  if (typeof window !== 'undefined' && window.localStorage) {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      try {
        return JSON.parse(raw) as PlanningBundle;
      } catch {
        // fallback below
      }
    }
  }
  const existing = memoryPartitions.get(key);
  if (existing) return existing;

  const seeded = createStarterPlanningBundle(userId, catalog);
  writeLocalBundle(userId, orgId, seeded);
  return seeded;
}

function writeLocalBundle(userId: string, orgId: string, bundle: PlanningBundle): void {
  const key = storageKey(userId, orgId);
  memoryPartitions.set(key, bundle);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(key, JSON.stringify(bundle));
    } catch {
      // ignore quota error in constrained browser contexts
    }
  }
}

export function clearPlanningMemoryStore(): void {
  memoryPartitions.clear();
}

function createStarterPlanningBundle(userId: string, catalog: LedgerMasterCatalog): PlanningBundle {
  const orgId = catalog.organizationId;
  const currency = catalog.functionalCurrency || 'IDR';
  const period = catalog.periods.find((p) => p.status === 'OPEN') ?? catalog.periods[0];
  const revAcct = catalog.accounts.find((a) => a.code.startsWith('4')) ?? catalog.accounts[0];
  const dmAcct = catalog.accounts.find((a) => a.code === '5100') ?? catalog.accounts[1] ?? catalog.accounts[0];
  const mohAcct = catalog.accounts.find((a) => a.code === '5300') ?? catalog.accounts[2] ?? catalog.accounts[0];
  const opexAcct = catalog.accounts.find((a) => a.code.startsWith('6')) ?? catalog.accounts[catalog.accounts.length - 1];

  const budgetId = 'b1000000-0000-4000-8000-000000000001';
  const versionId = 'bv100000-0000-4000-8000-000000000001';
  const creatorId = userId === '11111111-1111-4111-8111-111111111111'
    ? '11111111-1111-4111-8111-111111111199'
    : userId;

  const forecastId = 'fc100000-0000-4000-8000-000000000001';
  const revForecast = computeForecastSeries({
    historicalActuals: ['410000000', '425000000', '442000000', '460000000', '470000000', '482850000'],
    horizonMonths: 12,
    method: 'LINEAR_TREND',
  });
  const costForecast = computeForecastSeries({
    historicalActuals: ['275000000', '281000000', '292000000', '298000000', '310000000', '322833750'],
    horizonMonths: 12,
    method: 'LINEAR_TREND',
  });

  const revSum = roundAmount(sumDecimals(revForecast.predictions));
  const costSum = roundAmount(sumDecimals(costForecast.predictions));

  const lines: BudgetLineItem[] = [];
  if (period && revAcct) {
    lines.push({
      id: 'bl-01',
      budgetVersionId: versionId,
      accountingPeriodId: period.id,
      periodLabel: period.name,
      accountId: revAcct.id,
      accountLabel: revAcct.name,
      accountNature: 'REVENUE',
      departmentId: catalog.departments[1]?.id ?? null,
      costCenterId: catalog.costCenters[1]?.id ?? null,
      planningMethod: 'DRIVER_BASED',
      driverSummary: '1,400 units × IDR 325,000',
      budgetAmount: '455000000',
      currencyCode: currency,
      notes: 'Q4 target wholesale delivery volume',
    });
  }
  if (period && dmAcct) {
    lines.push({
      id: 'bl-02',
      budgetVersionId: versionId,
      accountingPeriodId: period.id,
      periodLabel: period.name,
      accountId: dmAcct.id,
      accountLabel: dmAcct.name,
      accountNature: 'COST',
      departmentId: catalog.departments[0]?.id ?? null,
      costCenterId: catalog.costCenters[0]?.id ?? null,
      planningMethod: 'DRIVER_BASED',
      driverSummary: '4,800 kg alloy × IDR 42,000/kg',
      budgetAmount: '201600000',
      currencyCode: currency,
      notes: 'Standard bill of materials allowance',
    });
  }
  if (period && mohAcct) {
    lines.push({
      id: 'bl-03',
      budgetVersionId: versionId,
      accountingPeriodId: period.id,
      periodLabel: period.name,
      accountId: mohAcct.id,
      accountLabel: mohAcct.name,
      accountNature: 'COST',
      departmentId: catalog.departments[0]?.id ?? null,
      costCenterId: catalog.costCenters[0]?.id ?? null,
      planningMethod: 'FLEXIBLE',
      driverSummary: 'Base utility + variable kWh',
      budgetAmount: '60000000',
      currencyCode: currency,
      notes: 'Surabaya plant energy & maintenance',
    });
  }
  if (period && opexAcct && opexAcct.id !== dmAcct?.id) {
    lines.push({
      id: 'bl-04',
      budgetVersionId: versionId,
      accountingPeriodId: period.id,
      periodLabel: period.name,
      accountId: opexAcct.id,
      accountLabel: opexAcct.name,
      accountNature: 'COST',
      departmentId: catalog.departments[2]?.id ?? null,
      costCenterId: catalog.costCenters[2]?.id ?? null,
      planningMethod: 'ZERO_BASED',
      driverSummary: 'Zero-based corporate IT & admin',
      budgetAmount: '42000000',
      currencyCode: currency,
      notes: 'Cloud & compliance baseline',
    });
  }

  const forecastLines: ForecastLinePoint[] = [];
  if (revAcct) {
    revForecast.predictions.forEach((amt, idx) => {
      forecastLines.push({
        id: `fl-rev-${idx + 1}`,
        forecastVersionId: forecastId,
        periodIndex: idx + 1,
        periodLabel: `M+${idx + 1}`,
        accountId: revAcct.id,
        accountLabel: revAcct.name,
        accountNature: 'REVENUE',
        forecastAmount: amt,
        currencyCode: currency,
      });
    });
  }
  if (dmAcct) {
    costForecast.predictions.forEach((amt, idx) => {
      forecastLines.push({
        id: `fl-cost-${idx + 1}`,
        forecastVersionId: forecastId,
        periodIndex: idx + 1,
        periodLabel: `M+${idx + 1}`,
        accountId: dmAcct.id,
        accountLabel: dmAcct.name,
        accountNature: 'COST',
        forecastAmount: amt,
        currencyCode: currency,
      });
    });
  }

  return {
    budgets: [
      {
        id: budgetId,
        organizationId: orgId,
        fiscalYearLabel: 'FY 2026',
        code: 'BUD-2026-OP',
        name: 'FY 2026 Operating & Production Master Budget',
        budgetType: 'ANNUAL',
        currencyCode: currency,
        status: 'SUBMITTED',
        departmentId: null,
        costCenterId: null,
        assumptionSummary: 'Driver-based volume baseline with 5% materiality variance guard.',
        createdBy: creatorId,
        approvedBy: null,
        lockedAt: null,
        createdAt: '2026-11-01T08:00:00.000Z',
        updatedAt: '2026-11-02T09:00:00.000Z',
      },
    ],
    versions: [
      {
        id: versionId,
        budgetId,
        versionNumber: 1,
        versionLabel: 'V1 · Original Baseline',
        versionCategory: 'ORIGINAL',
        planningMethod: 'DRIVER_BASED',
        isBaseline: true,
        status: 'DRAFT',
        createdBy: creatorId,
        createdAt: '2026-11-01T08:00:00.000Z',
      },
    ],
    lines,
    allocations: [],
    approvals: [
      {
        id: 'bap-01',
        budgetId,
        budgetVersionId: versionId,
        actorUserId: creatorId,
        fromStatus: 'DRAFT',
        toStatus: 'SUBMITTED',
        comments: 'Submitted FY 2026 operating budget for CFO/Finance Manager review.',
        createdAt: '2026-11-02T09:00:00.000Z',
      },
    ],
    forecasts: [
      {
        id: forecastId,
        organizationId: orgId,
        name: '12-Month Rolling Operating Forecast (Linear Trend)',
        versionNumber: 1,
        method: 'LINEAR_TREND',
        horizonMonths: 12,
        rollingWindowMonths: 6,
        status: 'PUBLISHED',
        currencyCode: currency,
        openingCash: '350000000',
        estimatedInflowTotal: revSum,
        estimatedOutflowTotal: costSum,
        projectedClosingCash: calcForecastClosingCash({
          openingCash: '350000000',
          forecastCashInflow: revSum,
          forecastCashOutflow: costSum,
        }),
        modelMetadata: revForecast.modelMetadata,
        createdBy: creatorId,
        createdAt: '2026-11-10T10:00:00.000Z',
        updatedAt: '2026-11-10T10:00:00.000Z',
      },
    ],
    forecastLines,
    accuracyRecords: [
      {
        id: 'facc-01',
        forecastVersionId: forecastId,
        scopeType: 'COMPANY',
        scopeRef: 'Operating Revenue (6M Backtest)',
        summary: calcForecastAccuracy([
          { actual: '410000000', forecast: '405000000' },
          { actual: '425000000', forecast: '420000000' },
          { actual: '442000000', forecast: '438000000' },
          { actual: '460000000', forecast: '454000000' },
          { actual: '470000000', forecast: '474000000' },
          { actual: '482850000', forecast: '480000000' },
        ]),
        createdAt: '2026-11-10T10:05:00.000Z',
      },
    ],
  };
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Neutralize CSV formula injection (Excel/Sheets =, +, -, @)
  const neutralized = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (neutralized.includes(',') || neutralized.includes('"') || neutralized.includes('\n')) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function serializeToSafeCsv(headers: string[], rows: Array<Array<unknown>>): string {
  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');
}

export const planningForecastService = {
  async loadBundle(ctx: ServiceContext, catalog: LedgerMasterCatalog): Promise<PlanningBundle> {
    assertAuthorized(ctx, 'planning:read');
    return readLocalBundle(ctx.userId, catalog.organizationId, catalog);
  },

  async createBudget(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    input: z.input<typeof CreateBudgetSchema>;
  }): Promise<PlanningBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const parsed = CreateBudgetSchema.safeParse(params.input);
    if (!parsed.success) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_BUDGET_INPUT',
        userMessage: parsed.error.issues.map((i) => i.message).join('; '),
        technicalDetail: 'CreateBudgetSchema validation failed',
      });
    }

    const bundle = readLocalBundle(params.ctx.userId, params.catalog.organizationId, params.catalog);
    if (bundle.budgets.some((b) => b.code.toUpperCase() === parsed.data.code.toUpperCase())) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_BUDGET_DUPLICATE_CODE',
        userMessage: `Kode anggaran "${parsed.data.code}" sudah terdaftar.`,
        technicalDetail: 'Duplicate budget code',
      });
    }

    const now = new Date().toISOString();
    const budgetId = crypto.randomUUID();
    const versionId = crypto.randomUUID();

    const newBudget: BudgetRecord = {
      id: budgetId,
      organizationId: params.catalog.organizationId,
      fiscalYearLabel: parsed.data.fiscalYearLabel,
      code: parsed.data.code.toUpperCase(),
      name: parsed.data.name,
      budgetType: parsed.data.budgetType,
      currencyCode: parsed.data.currencyCode.toUpperCase(),
      status: 'DRAFT',
      departmentId: null,
      costCenterId: null,
      assumptionSummary: parsed.data.assumptionSummary,
      createdBy: params.ctx.userId,
      approvedBy: null,
      lockedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const newVersion: BudgetVersionItem = {
      id: versionId,
      budgetId,
      versionNumber: 1,
      versionLabel: `V1 · ${parsed.data.versionCategory}`,
      versionCategory: parsed.data.versionCategory,
      planningMethod: parsed.data.planningMethod,
      isBaseline: parsed.data.versionCategory === 'ORIGINAL',
      status: 'DRAFT',
      createdBy: params.ctx.userId,
      createdAt: now,
    };

    const next: PlanningBundle = {
      ...bundle,
      budgets: [newBudget, ...bundle.budgets],
      versions: [newVersion, ...bundle.versions],
      approvals: [
        {
          id: crypto.randomUUID(),
          budgetId,
          budgetVersionId: versionId,
          actorUserId: params.ctx.userId,
          fromStatus: 'DRAFT',
          toStatus: 'DRAFT',
          comments: 'Budget initialized in Draft.',
          createdAt: now,
        },
        ...bundle.approvals,
      ],
    };

    writeLocalBundle(params.ctx.userId, params.catalog.organizationId, next);

    if (params.catalog.mode === 'SUPABASE_LIVE' && isSupabaseConfigured()) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const sb = getSupabaseClient() as any;
        await sb.from('budget_approvals').insert({
          organization_id: params.catalog.organizationId,
          budget_id: budgetId,
          actor_user_id: params.ctx.userId,
          from_status: 'DRAFT',
          to_status: 'DRAFT',
          comments: 'Budget initialized in Draft.',
        });
      } catch (err) {
        throw toAppError(err, 'DATABASE');
      }
    }

    return next;
  },

  async createBudgetVersion(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    budgetId: string;
    versionLabel: string;
    versionCategory: BudgetVersionCategory;
    planningMethod: BudgetMethod;
    copyLinesFromVersionId?: string;
  }): Promise<PlanningBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readLocalBundle(params.ctx.userId, params.catalog.organizationId, params.catalog);
    const budget = bundle.budgets.find((b) => b.id === params.budgetId);
    if (!budget) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_BUDGET_NOT_FOUND',
        userMessage: 'Budget tidak ditemukan.',
        technicalDetail: params.budgetId,
      });
    }

    const existingVersions = bundle.versions.filter((v) => v.budgetId === params.budgetId);
    const nextNum = existingVersions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
    const versionId = crypto.randomUUID();
    const now = new Date().toISOString();

    const version: BudgetVersionItem = {
      id: versionId,
      budgetId: params.budgetId,
      versionNumber: nextNum,
      versionLabel: params.versionLabel.trim() || `V${nextNum} · ${params.versionCategory}`,
      versionCategory: params.versionCategory,
      planningMethod: params.planningMethod,
      isBaseline: params.versionCategory === 'ORIGINAL',
      status: 'DRAFT',
      createdBy: params.ctx.userId,
      createdAt: now,
    };

    const copiedLines = params.copyLinesFromVersionId
      ? bundle.lines
          .filter((l) => l.budgetVersionId === params.copyLinesFromVersionId)
          .map((l) => ({
            ...l,
            id: crypto.randomUUID(),
            budgetVersionId: versionId,
          }))
      : [];

    const next: PlanningBundle = {
      ...bundle,
      versions: [version, ...bundle.versions],
      lines: [...copiedLines, ...bundle.lines],
    };
    writeLocalBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async addBudgetLine(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    budgetVersionId: string;
    accountingPeriodId: string;
    accountId: string;
    departmentId: string | null;
    costCenterId: string | null;
    planningMethod: BudgetMethod;
    manualOrZbbAmount?: string;
    incrementalBase?: string;
    incrementalGrowthPct?: string;
    incrementalInflationPct?: string;
    driverType?: 'REVENUE' | 'MATERIAL' | 'LABOR' | 'MARKETING' | 'ENERGY' | 'PAYROLL' | 'CUSTOM';
    driverQty?: string;
    driverRate?: string;
    driverSecondary?: string;
    notes: string;
  }): Promise<PlanningBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readLocalBundle(params.ctx.userId, params.catalog.organizationId, params.catalog);
    const version = bundle.versions.find((v) => v.id === params.budgetVersionId);
    const budget = version ? bundle.budgets.find((b) => b.id === version.budgetId) : null;
    if (!version || !budget) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_VERSION_NOT_FOUND',
        userMessage: 'Versi anggaran tidak ditemukan.',
        technicalDetail: params.budgetVersionId,
      });
    }
    if (budget.status === 'LOCKED') {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_BUDGET_LOCKED',
        userMessage: 'Anggaran sudah berstatus LOCKED dan tidak dapat dimodifikasi.',
        technicalDetail: budget.id,
      });
    }

    let computedAmount = params.manualOrZbbAmount ?? '0';
    let driverSummary: string | null = null;

    if (params.planningMethod === 'INCREMENTAL') {
      computedAmount = calcIncrementalBudgetAmount({
        baseAmount: params.incrementalBase ?? '0',
        growthPct: params.incrementalGrowthPct ?? '0',
        inflationPct: params.incrementalInflationPct ?? '0',
      });
      driverSummary = `Base ${params.incrementalBase ?? 0} (+${params.incrementalGrowthPct ?? 0}% growth, +${params.incrementalInflationPct ?? 0}% inflasi)`;
    } else if (params.planningMethod === 'DRIVER_BASED' || params.planningMethod === 'ACTIVITY_BASED') {
      computedAmount = calcDriverBasedBudgetAmount({
        driverType: params.driverType ?? 'CUSTOM',
        primaryQuantity: params.driverQty ?? '0',
        unitRate: params.driverRate ?? '0',
        secondaryMultiplier: params.driverSecondary || '1',
      });
      driverSummary = `${params.driverType ?? 'DRIVER'}: ${params.driverQty ?? 0} × ${params.driverRate ?? 0}`;
    } else {
      computedAmount = roundAmount(d(params.manualOrZbbAmount ?? '0'));
      driverSummary = `${params.planningMethod} direct line`;
    }

    const period = params.catalog.periods.find((p) => p.id === params.accountingPeriodId);
    const account = params.catalog.accounts.find((a) => a.id === params.accountId);
    if (!period || !account) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_MASTER_MISSING',
        userMessage: 'Periode akuntansi atau akun wajib dipilih.',
        technicalDetail: 'Period or account lookup failed',
      });
    }

    const accountNature: 'REVENUE' | 'COST' = account.code.startsWith('4') ? 'REVENUE' : 'COST';
    const newLine: BudgetLineItem = {
      id: crypto.randomUUID(),
      budgetVersionId: version.id,
      accountingPeriodId: period.id,
      periodLabel: period.name,
      accountId: account.id,
      accountLabel: account.name,
      accountNature,
      departmentId: params.departmentId,
      costCenterId: params.costCenterId,
      planningMethod: params.planningMethod,
      driverSummary,
      budgetAmount: computedAmount,
      currencyCode: budget.currencyCode,
      notes: params.notes,
    };

    const next: PlanningBundle = {
      ...bundle,
      lines: [...bundle.lines, newLine],
    };
    writeLocalBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async runBudgetAllocation(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    budgetVersionId: string;
    sourcePoolName: string;
    poolAmount: string;
    basis: BudgetAllocationBasis;
    targets: Array<{ targetId: string; targetName: string; driverQuantity: string }>;
  }): Promise<{ bundle: PlanningBundle; allocation: BudgetAllocationSnapshot }> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readLocalBundle(params.ctx.userId, params.catalog.organizationId, params.catalog);
    const version = bundle.versions.find((v) => v.id === params.budgetVersionId);
    const budget = version ? bundle.budgets.find((b) => b.id === version.budgetId) : null;
    if (!version || !budget) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_VERSION_NOT_FOUND',
        userMessage: 'Versi anggaran tidak ditemukan.',
        technicalDetail: params.budgetVersionId,
      });
    }

    const result = calcBudgetAllocation({
      poolAmount: params.poolAmount,
      basis: params.basis,
      targets: params.targets,
      currency: budget.currencyCode,
    });

    const snapshot: BudgetAllocationSnapshot = {
      id: crypto.randomUUID(),
      budgetVersionId: version.id,
      sourcePoolName: params.sourcePoolName.trim() || 'Shared Cost Pool',
      basis: params.basis,
      result,
      createdAt: new Date().toISOString(),
    };

    const next: PlanningBundle = {
      ...bundle,
      allocations: [snapshot, ...bundle.allocations],
    };
    writeLocalBundle(params.ctx.userId, params.catalog.organizationId, next);
    return { bundle: next, allocation: snapshot };
  },

  async transitionBudgetWorkflow(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    budgetId: string;
    toStatus: BudgetWorkflowStatus;
    comments: string;
  }): Promise<PlanningBundle> {
    if (params.toStatus === 'APPROVED' || params.toStatus === 'LOCKED' || params.toStatus === 'REJECTED') {
      assertAuthorized(params.ctx, 'financial:approve');
    } else {
      assertAuthorized(params.ctx, 'planning:write');
    }

    const bundle = readLocalBundle(params.ctx.userId, params.catalog.organizationId, params.catalog);
    const budget = bundle.budgets.find((b) => b.id === params.budgetId);
    if (!budget) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_BUDGET_NOT_FOUND',
        userMessage: 'Budget tidak ditemukan.',
        technicalDetail: params.budgetId,
      });
    }

    validateBudgetApprovalTransition({
      fromStatus: budget.status,
      toStatus: params.toStatus,
      createdBy: budget.createdBy,
      actorUserId: params.ctx.userId,
      enforceSegregationOfDuties: params.catalog.enforceSegregationOfDuties,
    });

    const now = new Date().toISOString();
    const updatedBudget: BudgetRecord = {
      ...budget,
      status: params.toStatus,
      approvedBy: params.toStatus === 'APPROVED' ? params.ctx.userId : budget.approvedBy,
      lockedAt: params.toStatus === 'LOCKED' ? now : budget.lockedAt,
      updatedAt: now,
    };

    const approvalEntry: BudgetApprovalEntry = {
      id: crypto.randomUUID(),
      budgetId: budget.id,
      budgetVersionId: bundle.versions.find((v) => v.budgetId === budget.id)?.id ?? null,
      actorUserId: params.ctx.userId,
      fromStatus: budget.status,
      toStatus: params.toStatus,
      comments: params.comments.trim() || `Workflow status changed to ${params.toStatus}.`,
      createdAt: now,
    };

    const next: PlanningBundle = {
      ...bundle,
      budgets: bundle.budgets.map((b) => (b.id === budget.id ? updatedBudget : b)),
      approvals: [approvalEntry, ...bundle.approvals],
    };
    writeLocalBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  computeBudgetVsActualReport(params: {
    budgetVersionId: string;
    lines: BudgetLineItem[];
    transactions: DomainTransactionRecord[];
    materialityThresholdPct: string;
    currency: CurrencyCode;
  }): {
    rows: BudgetVsActualRow[];
    totalBudgetRevenue: string;
    totalActualRevenue: string;
    totalBudgetCost: string;
    totalActualCost: string;
    budgetNetOperatingMargin: string;
    actualNetOperatingMargin: string;
    breachCount: number;
  } {
    const activeLines = params.lines.filter((l) => l.budgetVersionId === params.budgetVersionId);
    // Exclude DRAFT, REJECTED, CANCELLED, VOIDED from actuals
    const validTx = params.transactions.filter(
      (t) => t.status === 'POSTED' || t.status === 'APPROVED' || t.status === 'SUBMITTED'
    );

    const rows: BudgetVsActualRow[] = [];
    let totalBudRev = d(0);
    let totalActRev = d(0);
    let totalBudCost = d(0);
    let totalActCost = d(0);
    let breachCount = 0;

    for (const line of activeLines) {
      let actualSum = d(0);
      for (const tx of validTx) {
        if (tx.accountingPeriodId !== line.accountingPeriodId) continue;
        const matchingLines = (tx.lines ?? []).filter((tl) => tl.accountId === line.accountId);
        for (const ml of matchingLines) {
          actualSum = actualSum.plus(d(ml.functionalLineAmount));
        }
      }

      const bva = calcBudgetVsActual({
        actualAmount: actualSum,
        budgetAmount: line.budgetAmount,
        accountNature: line.accountNature,
        materialityThresholdPct: params.materialityThresholdPct,
        currency: params.currency,
      });

      if (bva.materialBreach) breachCount++;

      if (line.accountNature === 'REVENUE') {
        totalBudRev = totalBudRev.plus(d(line.budgetAmount));
        totalActRev = totalActRev.plus(actualSum);
      } else {
        totalBudCost = totalBudCost.plus(d(line.budgetAmount));
        totalActCost = totalActCost.plus(actualSum);
      }

      rows.push({
        lineId: line.id,
        accountLabel: line.accountLabel,
        periodLabel: line.periodLabel,
        accountNature: line.accountNature,
        budgetAmount: roundAmount(line.budgetAmount),
        actualAmount: roundAmount(actualSum),
        analysis: bva,
      });
    }

    return {
      rows,
      totalBudgetRevenue: roundAmount(totalBudRev),
      totalActualRevenue: roundAmount(totalActRev),
      totalBudgetCost: roundAmount(totalBudCost),
      totalActualCost: roundAmount(totalActCost),
      budgetNetOperatingMargin: roundAmount(totalBudRev.minus(totalBudCost)),
      actualNetOperatingMargin: roundAmount(totalActRev.minus(totalActCost)),
      breachCount,
    };
  },

  computeFlexibleBudgetSnapshot(params: {
    budgetedFixedCost: string;
    standardVariableCostPerUnit: string;
    budgetUnits: string;
    actualUnits: string;
    actualTotalCost: string;
    currency: CurrencyCode;
  }) {
    return calcFlexibleBudgetAnalysis(params);
  },

  async createRollingForecast(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    name: string;
    method: ForecastMethod;
    horizonMonths: number;
    historicalRevenueSeries: string[];
    historicalCostSeries: string[];
    openingCash: string;
    alpha?: string;
    movingAverageWindow?: number;
    weights?: string[];
    seasonalFactors?: string[];
    driverVolumeSeries?: string[];
    driverUnitRate?: string;
    fixedBaseline?: string;
    managementGrowthPct?: string;
  }): Promise<PlanningBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readLocalBundle(params.ctx.userId, params.catalog.organizationId, params.catalog);

    const revRun = computeForecastSeries({
      historicalActuals: params.historicalRevenueSeries,
      horizonMonths: params.horizonMonths,
      method: params.method,
      alpha: params.alpha,
      movingAverageWindow: params.movingAverageWindow,
      weights: params.weights,
      seasonalFactors: params.seasonalFactors,
      driverVolumeSeries: params.driverVolumeSeries,
      driverUnitRate: params.driverUnitRate,
      fixedBaseline: '0',
      managementGrowthPct: params.managementGrowthPct,
    });

    const costRun = computeForecastSeries({
      historicalActuals: params.historicalCostSeries,
      horizonMonths: params.horizonMonths,
      method: params.method,
      alpha: params.alpha,
      movingAverageWindow: params.movingAverageWindow,
      weights: params.weights,
      seasonalFactors: params.seasonalFactors,
      driverVolumeSeries: params.driverVolumeSeries,
      driverUnitRate: params.driverUnitRate ? String(Number(params.driverUnitRate) * 0.65) : undefined,
      fixedBaseline: params.fixedBaseline ?? '0',
      managementGrowthPct: params.managementGrowthPct,
    });

    const forecastId = crypto.randomUUID();
    const currency = params.catalog.functionalCurrency || 'IDR';
    const inflowTotal = roundAmount(sumDecimals(revRun.predictions));
    const outflowTotal = roundAmount(sumDecimals(costRun.predictions));
    const closingCash = calcForecastClosingCash({
      openingCash: params.openingCash || '0',
      forecastCashInflow: inflowTotal,
      forecastCashOutflow: outflowTotal,
    });

    const revAcct = params.catalog.accounts.find((a) => a.code.startsWith('4')) ?? params.catalog.accounts[0];
    const costAcct = params.catalog.accounts.find((a) => !a.code.startsWith('4')) ?? params.catalog.accounts[0];
    const now = new Date().toISOString();

    const versionNumber = bundle.forecasts.reduce((m, f) => Math.max(m, f.versionNumber), 0) + 1;

    const forecastRecord: ForecastVersionRecord = {
      id: forecastId,
      organizationId: params.catalog.organizationId,
      name: params.name.trim() || `${params.horizonMonths}M Rolling Forecast (${params.method})`,
      versionNumber,
      method: params.method,
      horizonMonths: params.horizonMonths,
      rollingWindowMonths: params.historicalRevenueSeries.length,
      status: 'PUBLISHED',
      currencyCode: currency,
      openingCash: roundAmount(params.openingCash || '0'),
      estimatedInflowTotal: inflowTotal,
      estimatedOutflowTotal: outflowTotal,
      projectedClosingCash: closingCash,
      modelMetadata: revRun.modelMetadata,
      createdBy: params.ctx.userId,
      createdAt: now,
      updatedAt: now,
    };

    const newLines: ForecastLinePoint[] = [];
    if (revAcct) {
      revRun.predictions.forEach((p, idx) => {
        newLines.push({
          id: crypto.randomUUID(),
          forecastVersionId: forecastId,
          periodIndex: idx + 1,
          periodLabel: `M+${idx + 1}`,
          accountId: revAcct.id,
          accountLabel: revAcct.name,
          accountNature: 'REVENUE',
          forecastAmount: p,
          currencyCode: currency,
        });
      });
    }
    if (costAcct) {
      costRun.predictions.forEach((p, idx) => {
        newLines.push({
          id: crypto.randomUUID(),
          forecastVersionId: forecastId,
          periodIndex: idx + 1,
          periodLabel: `M+${idx + 1}`,
          accountId: costAcct.id,
          accountLabel: costAcct.name,
          accountNature: 'COST',
          forecastAmount: p,
          currencyCode: currency,
        });
      });
    }

    const next: PlanningBundle = {
      ...bundle,
      forecasts: [forecastRecord, ...bundle.forecasts],
      forecastLines: [...newLines, ...bundle.forecastLines],
    };
    writeLocalBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  async evaluateAndSaveAccuracy(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    forecastVersionId: string;
    scopeType: ForecastAccuracyRecord['scopeType'];
    scopeRef: string;
    pairs: Array<{ actual: string; forecast: string }>;
  }): Promise<PlanningBundle> {
    assertAuthorized(params.ctx, 'planning:write');
    const bundle = readLocalBundle(params.ctx.userId, params.catalog.organizationId, params.catalog);
    const summary = calcForecastAccuracy(params.pairs);
    const rec: ForecastAccuracyRecord = {
      id: crypto.randomUUID(),
      forecastVersionId: params.forecastVersionId,
      scopeType: params.scopeType,
      scopeRef: params.scopeRef.trim() || 'Custom Backtest',
      summary,
      createdAt: new Date().toISOString(),
    };
    const next: PlanningBundle = {
      ...bundle,
      accuracyRecords: [rec, ...bundle.accuracyRecords],
    };
    writeLocalBundle(params.ctx.userId, params.catalog.organizationId, next);
    return next;
  },

  exportBudgetVsActualCsv(rows: BudgetVsActualRow[], currency: CurrencyCode): string {
    return serializeToSafeCsv(
      ['Period', 'Account', 'Nature', `Budget (${currency})`, `Actual (${currency})`, `Variance (${currency})`, 'Variance %', 'Achievement %', 'Status', 'Material Breach'],
      rows.map((r) => [
        r.periodLabel,
        r.accountLabel,
        r.accountNature,
        r.budgetAmount,
        r.actualAmount,
        r.analysis.varianceAmount,
        r.analysis.variancePctDisplay,
        r.analysis.achievementPctDisplay,
        r.analysis.classification,
        r.analysis.materialBreach ? 'YES' : 'NO',
      ])
    );
  },

  exportForecastCsv(forecast: ForecastVersionRecord, lines: ForecastLinePoint[]): string {
    return serializeToSafeCsv(
      ['Forecast Version', 'Method', 'Period', 'Account', 'Nature', `Forecast Amount (${forecast.currencyCode})`],
      lines
        .filter((l) => l.forecastVersionId === forecast.id)
        .map((l) => [forecast.name, forecast.method, l.periodLabel, l.accountLabel, l.accountNature, l.forecastAmount])
    );
  },
};
