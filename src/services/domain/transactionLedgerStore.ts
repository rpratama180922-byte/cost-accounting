import { isSupabaseConfigured, getSupabaseClient } from '../supabase/client.ts';
import { d, roundAmount } from '../../core/calculation/precision.ts';
import { AppError, toAppError } from '../../lib/errors.ts';
import type { ServiceContext } from './schemas.ts';
import {
  transactionService,
  type CsvImportValidationResult,
  type DomainTransactionLineRecord,
  type DomainTransactionRecord,
  type TransactionStatus,
} from './transactionService.ts';
import {
  STANDARD_TRANSACTION_CLASSIFICATIONS,
  type TransactionClassification,
} from './transactionClassifications.ts';
import { getOfflineDeviceId, indexedDbStore } from '../offline/indexedDbStore.ts';
import { storageService, validateAttachmentFile } from '../supabase/storageService.ts';
import { syncService } from './syncAuditService.ts';

export interface PeriodOption {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'OPEN' | 'SOFT_CLOSED' | 'CLOSED';
}

export interface MasterOption {
  id: string;
  code: string;
  name: string;
}

export interface LedgerMasterCatalog {
  mode: 'SUPABASE_LIVE' | 'LOCAL_SANDBOX';
  organizationId: string;
  functionalCurrency: string;
  enforceSegregationOfDuties: boolean;
  periods: PeriodOption[];
  accounts: MasterOption[];
  branches: MasterOption[];
  departments: MasterOption[];
  costCenters: MasterOption[];
  projects: MasterOption[];
  customers: MasterOption[];
  vendors: MasterOption[];
  fxRatesToFunctional: Record<string, string>;
  classifications: TransactionClassification[];
}

export interface TransactionStatusHistoryItem {
  id: string;
  transactionId: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy: string;
  reason: string | null;
  changedAt: string;
}

export interface ImportBatchSummary {
  id: string;
  fileName: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  status: 'STAGED' | 'VALIDATED' | 'COMMITTED' | 'FAILED';
  createdAt: string;
}

export interface SandboxOutboxItem {
  operationId: string;
  idempotencyKey: string;
  transactionNumber: string;
  entityType?: string;
  entityId?: string;
  operation?: 'CREATE' | 'UPDATE' | 'SUBMIT' | 'VOID';
  operationType: 'CREATE' | 'STATUS_TRANSITION' | 'IMPORT_BATCH';
  baseVersion?: number;
  deviceId?: string;
  syncStatus: 'PENDING_SYNC' | 'SYNCED' | 'FAILED';
  retryCount: number;
  lastError?: string;
  queuedAt: string;
}

const DEFAULT_SANDBOX_USER_ID = '11111111-1111-4111-8111-111111111111';
const DEFAULT_ORG_ID = '22222222-2222-4222-8222-222222222222';
const PERIOD_OPEN_ID = '44444444-4444-4444-8444-444444444444';
const PERIOD_CLOSED_ID = '44444444-4444-4444-8444-444444444445';

const ACCT_REV_ID = '55555555-5555-4555-8555-555555555501';
const ACCT_DM_ID = '55555555-5555-4555-8555-555555555502';
const ACCT_DL_ID = '55555555-5555-4555-8555-555555555503';
const ACCT_MOH_ID = '55555555-5555-4555-8555-555555555504';
const ACCT_OPEX_ID = '55555555-5555-4555-8555-555555555505';

const BRANCH_JKT_ID = '66666666-6666-4666-8666-666666666601';
const BRANCH_SBY_ID = '66666666-6666-4666-8666-666666666602';

const DEPT_PROD_ID = '77777777-7777-4777-8777-777777777701';
const DEPT_COMM_ID = '77777777-7777-4777-8777-777777777702';
const DEPT_FIN_ID = '77777777-7777-4777-8777-777777777703';

const CC_PLANT_ID = '88888888-8888-4888-8888-888888888801';
const CC_MKT_ID = '88888888-8888-4888-8888-888888888802';
const CC_CORP_ID = '88888888-8888-4888-8888-888888888803';

const PROJECT_LINE2_ID = '99999999-9999-4999-8999-999999999901';
const CUST_RETAIL_ID = 'aaaa1111-1111-4111-8111-111111111101';
const VENDOR_STEEL_ID = 'bbbb1111-1111-4111-8111-111111111101';

const CREATOR_ANALYST_ID = '11111111-1111-4111-8111-111111111199';

function createInitialSandboxData(): {
  catalog: LedgerMasterCatalog;
  transactions: DomainTransactionRecord[];
  history: TransactionStatusHistoryItem[];
  batches: ImportBatchSummary[];
  outbox: SandboxOutboxItem[];
} {
  const catalog: LedgerMasterCatalog = {
    mode: 'LOCAL_SANDBOX',
    organizationId: DEFAULT_ORG_ID,
    functionalCurrency: 'IDR',
    enforceSegregationOfDuties: true,
    periods: [
      {
        id: PERIOD_OPEN_ID,
        name: '2026-11 (Open)',
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        status: 'OPEN',
      },
      {
        id: PERIOD_CLOSED_ID,
        name: '2026-10 (Closed)',
        startDate: '2026-10-01',
        endDate: '2026-10-31',
        status: 'CLOSED',
      },
    ],
    accounts: [
      { id: ACCT_REV_ID, code: '4100', name: '4100 · Product & Service Revenue' },
      { id: ACCT_DM_ID, code: '5100', name: '5100 · Direct Material Consumption' },
      { id: ACCT_DL_ID, code: '5200', name: '5200 · Direct Production Labor' },
      { id: ACCT_MOH_ID, code: '5300', name: '5300 · Manufacturing Overhead Pool' },
      { id: ACCT_OPEX_ID, code: '6100', name: '6100 · Operating & Administrative Expense' },
    ],
    branches: [
      { id: BRANCH_JKT_ID, code: 'JKT-HQ', name: 'Jakarta HQ & Assembly' },
      { id: BRANCH_SBY_ID, code: 'SBY-PLANT', name: 'Surabaya Manufacturing Plant' },
    ],
    departments: [
      { id: DEPT_PROD_ID, code: 'OPS-MFG', name: 'Manufacturing Operations' },
      { id: DEPT_COMM_ID, code: 'COM-SLS', name: 'Commercial & Marketing' },
      { id: DEPT_FIN_ID, code: 'FIN-ADM', name: 'Finance & Corporate Admin' },
    ],
    costCenters: [
      { id: CC_PLANT_ID, code: 'CC-MFG-01', name: 'CC-MFG-01 · Assembly Line A' },
      { id: CC_MKT_ID, code: 'CC-COM-02', name: 'CC-COM-02 · Regional Growth' },
      { id: CC_CORP_ID, code: 'CC-ADM-01', name: 'CC-ADM-01 · Shared Corporate' },
    ],
    projects: [{ id: PROJECT_LINE2_ID, code: 'PRJ-EXP-02', name: 'PRJ-EXP-02 · Line 2 Automation' }],
    customers: [{ id: CUST_RETAIL_ID, code: 'CUST-001', name: 'PT Nusantara Retail Group' }],
    vendors: [{ id: VENDOR_STEEL_ID, code: 'VEND-001', name: 'PT Baja Industri Utama' }],
    fxRatesToFunctional: {
      IDR: '1',
      USD: '16050.0000000000',
      SGD: '11980.0000000000',
      EUR: '17250.0000000000',
      JPY: '105.5000000000',
    },
    classifications: [...STANDARD_TRANSACTION_CLASSIFICATIONS],
  };

  const transactions: DomainTransactionRecord[] = [
    {
      id: '10000000-0000-4000-8000-000000000001',
      organizationId: DEFAULT_ORG_ID,
      accountingPeriodId: PERIOD_OPEN_ID,
      branchId: BRANCH_JKT_ID,
      departmentId: DEPT_COMM_ID,
      costCenterId: CC_MKT_ID,
      customerId: CUST_RETAIL_ID,
      transactionNumber: 'TRX-202611-0001',
      transactionType: 'REVENUE',
      classificationCode: 'REVENUE',
      transactionDate: '2026-11-05',
      postingDate: '2026-11-05',
      currencyCode: 'IDR',
      functionalCurrencyCode: 'IDR',
      grossAmount: '450000000.000000',
      discountAmount: '15000000.000000',
      taxAmount: '47850000.000000',
      netAmount: '482850000.000000',
      originalAmount: '482850000.000000',
      exchangeRate: '1',
      functionalAmount: '482850000.000000',
      paymentStatus: 'PAID',
      approvalStatus: 'APPROVED',
      description: 'Enterprise Q4 wholesale contract batch #18',
      sourceChannel: 'MANUAL',
      status: 'POSTED',
      version: 4,
      createdBy: CREATOR_ANALYST_ID,
      approvedBy: '11111111-1111-4111-8111-111111111111',
      postedBy: '11111111-1111-4111-8111-111111111111',
      postedAt: '2026-11-05T11:20:00.000Z',
      createdAt: '2026-11-05T08:15:00.000Z',
      updatedAt: '2026-11-05T11:20:00.000Z',
      lines: [
        {
          lineNumber: 1,
          accountId: ACCT_REV_ID,
          accountLabel: '4100 · Product & Service Revenue',
          costCenterId: CC_MKT_ID,
          costCenterLabel: 'CC-COM-02 · Regional Growth',
          unitOfMeasure: 'UNIT',
          quantity: '1500',
          unitPrice: '300000.000000',
          discountAmount: '15000000.000000',
          taxAmount: '47850000.000000',
          originalLineAmount: '482850000.000000',
          functionalLineAmount: '482850000.000000',
          costBehaviorOverride: 'VARIABLE',
          directnessOverride: 'DIRECT',
          description: 'Wholesale industrial hardware shipment',
        },
      ],
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      organizationId: DEFAULT_ORG_ID,
      accountingPeriodId: PERIOD_OPEN_ID,
      branchId: BRANCH_SBY_ID,
      departmentId: DEPT_PROD_ID,
      costCenterId: CC_PLANT_ID,
      vendorId: VENDOR_STEEL_ID,
      transactionNumber: 'TRX-202611-0002',
      transactionType: 'PURCHASE',
      classificationCode: 'DIRECT_MATERIAL_COST',
      transactionDate: '2026-11-08',
      postingDate: '2026-11-09',
      currencyCode: 'USD',
      functionalCurrencyCode: 'IDR',
      grossAmount: '12500.000000',
      discountAmount: '0.000000',
      taxAmount: '1375.000000',
      netAmount: '13875.000000',
      originalAmount: '13875.000000',
      exchangeRate: '16050.0000000000',
      functionalAmount: '222693750.000000',
      paymentStatus: 'PARTIAL',
      approvalStatus: 'APPROVED',
      description: 'Imported specialty alloy coil feedstock',
      sourceChannel: 'CSV',
      status: 'POSTED',
      version: 4,
      createdBy: CREATOR_ANALYST_ID,
      approvedBy: '11111111-1111-4111-8111-111111111111',
      postedBy: '11111111-1111-4111-8111-111111111111',
      postedAt: '2026-11-09T09:40:00.000Z',
      createdAt: '2026-11-08T10:00:00.000Z',
      updatedAt: '2026-11-09T09:40:00.000Z',
      lines: [
        {
          lineNumber: 1,
          accountId: ACCT_DM_ID,
          accountLabel: '5100 · Direct Material Consumption',
          costCenterId: CC_PLANT_ID,
          costCenterLabel: 'CC-MFG-01 · Assembly Line A',
          unitOfMeasure: 'KG',
          quantity: '5000',
          unitPrice: '2.500000',
          discountAmount: '0.000000',
          taxAmount: '1375.000000',
          originalLineAmount: '13875.000000',
          functionalLineAmount: '222693750.000000',
          costBehaviorOverride: 'VARIABLE',
          directnessOverride: 'DIRECT',
          description: 'Alloy steel coils + import VAT',
        },
      ],
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      organizationId: DEFAULT_ORG_ID,
      accountingPeriodId: PERIOD_OPEN_ID,
      branchId: BRANCH_SBY_ID,
      departmentId: DEPT_PROD_ID,
      costCenterId: CC_PLANT_ID,
      transactionNumber: 'TRX-202611-0003',
      transactionType: 'PRODUCTION',
      classificationCode: 'MANUFACTURING_OVERHEAD',
      transactionDate: '2026-11-14',
      currencyCode: 'IDR',
      functionalCurrencyCode: 'IDR',
      grossAmount: '64200000.000000',
      discountAmount: '0.000000',
      taxAmount: '0.000000',
      netAmount: '64200000.000000',
      originalAmount: '64200000.000000',
      exchangeRate: '1',
      functionalAmount: '64200000.000000',
      paymentStatus: 'UNPAID',
      approvalStatus: 'PENDING',
      description: 'Plant power utility and preventative maintenance accrual',
      sourceChannel: 'MANUAL',
      status: 'SUBMITTED',
      version: 2,
      createdBy: CREATOR_ANALYST_ID,
      createdAt: '2026-11-14T14:20:00.000Z',
      updatedAt: '2026-11-14T15:00:00.000Z',
      lines: [
        {
          lineNumber: 1,
          accountId: ACCT_MOH_ID,
          accountLabel: '5300 · Manufacturing Overhead Pool',
          costCenterId: CC_PLANT_ID,
          costCenterLabel: 'CC-MFG-01 · Assembly Line A',
          unitOfMeasure: 'KWH',
          quantity: '42000',
          unitPrice: '1528.571429',
          discountAmount: '0.000000',
          taxAmount: '0.000000',
          originalLineAmount: '64200000.000000',
          functionalLineAmount: '64200000.000000',
          costBehaviorOverride: 'SEMI_VARIABLE',
          directnessOverride: 'INDIRECT',
          description: 'Surabaya plant industrial electricity bill',
        },
      ],
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      organizationId: DEFAULT_ORG_ID,
      accountingPeriodId: PERIOD_OPEN_ID,
      branchId: BRANCH_JKT_ID,
      departmentId: DEPT_FIN_ID,
      costCenterId: CC_CORP_ID,
      transactionNumber: 'TRX-202611-0004',
      transactionType: 'EXPENSE',
      classificationCode: 'ADMINISTRATIVE_EXPENSE',
      transactionDate: '2026-11-18',
      currencyCode: 'SGD',
      functionalCurrencyCode: 'IDR',
      grossAmount: '3200.000000',
      discountAmount: '200.000000',
      taxAmount: '0.000000',
      netAmount: '3000.000000',
      originalAmount: '3000.000000',
      exchangeRate: '11980.0000000000',
      functionalAmount: '35940000.000000',
      paymentStatus: 'UNPAID',
      approvalStatus: 'PENDING',
      description: 'Cloud telemetry & ERP infrastructure subscription',
      sourceChannel: 'OFFLINE_SYNC',
      status: 'DRAFT',
      version: 1,
      createdBy: '11111111-1111-4111-8111-111111111111',
      createdAt: '2026-11-18T09:10:00.000Z',
      updatedAt: '2026-11-18T09:10:00.000Z',
      lines: [
        {
          lineNumber: 1,
          accountId: ACCT_OPEX_ID,
          accountLabel: '6100 · Operating & Administrative Expense',
          costCenterId: CC_CORP_ID,
          costCenterLabel: 'CC-ADM-01 · Shared Corporate',
          unitOfMeasure: 'SEAT',
          quantity: '1',
          unitPrice: '3200.000000',
          discountAmount: '200.000000',
          taxAmount: '0.000000',
          originalLineAmount: '3000.000000',
          functionalLineAmount: '35940000.000000',
          costBehaviorOverride: 'FIXED',
          directnessOverride: 'INDIRECT',
          description: 'Annual enterprise platform tier (monthly installment)',
        },
      ],
    },
  ];

  const history: TransactionStatusHistoryItem[] = [
    {
      id: 'h-1',
      transactionId: '10000000-0000-4000-8000-000000000001',
      fromStatus: null,
      toStatus: 'DRAFT',
      changedBy: CREATOR_ANALYST_ID,
      reason: 'Created revenue entry',
      changedAt: '2026-11-05T08:15:00.000Z',
    },
    {
      id: 'h-2',
      transactionId: '10000000-0000-4000-8000-000000000001',
      fromStatus: 'DRAFT',
      toStatus: 'SUBMITTED',
      changedBy: CREATOR_ANALYST_ID,
      reason: 'Submitted for financial controller approval',
      changedAt: '2026-11-05T09:00:00.000Z',
    },
    {
      id: 'h-3',
      transactionId: '10000000-0000-4000-8000-000000000001',
      fromStatus: 'SUBMITTED',
      toStatus: 'APPROVED',
      changedBy: '11111111-1111-4111-8111-111111111111',
      reason: 'Verified against signed delivery order',
      changedAt: '2026-11-05T10:30:00.000Z',
    },
    {
      id: 'h-4',
      transactionId: '10000000-0000-4000-8000-000000000001',
      fromStatus: 'APPROVED',
      toStatus: 'POSTED',
      changedBy: '11111111-1111-4111-8111-111111111111',
      reason: 'Posted to November 2026 general ledger',
      changedAt: '2026-11-05T11:20:00.000Z',
    },
  ];

  return {
    catalog,
    transactions,
    history,
    batches: [],
    outbox: [
      {
        operationId: 'op-offline-0004',
        idempotencyKey: 'offline-TRX-202611-0004',
        transactionNumber: 'TRX-202611-0004',
        operationType: 'CREATE',
        syncStatus: 'PENDING_SYNC',
        retryCount: 0,
        queuedAt: '2026-11-18T09:10:00.000Z',
      },
    ],
  };
}

type SandboxState = ReturnType<typeof createInitialSandboxData>;

async function readSandboxState(
  userId: string = DEFAULT_SANDBOX_USER_ID,
  organizationId: string = DEFAULT_ORG_ID
): Promise<SandboxState> {
  const existing = await indexedDbStore.getBundle<SandboxState>(userId, organizationId);
  if (existing?.bundle) {
    return existing.bundle;
  }
  const init = createInitialSandboxData();
  await indexedDbStore.saveBundle(userId, organizationId, init);
  return init;
}

async function writeSandboxState(
  state: SandboxState,
  userId: string = DEFAULT_SANDBOX_USER_ID,
  organizationId: string = DEFAULT_ORG_ID
): Promise<void> {
  await indexedDbStore.saveBundle(userId, organizationId, state);
}

function mapDbRowToTransaction(row: Record<string, unknown>, lines: DomainTransactionLineRecord[]): DomainTransactionRecord {
  const original = String(row.original_amount ?? row.net_amount ?? '0');
  const rate = String(row.exchange_rate ?? '1');
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    accountingPeriodId: String(row.accounting_period_id),
    branchId: row.branch_id ? String(row.branch_id) : null,
    departmentId: row.department_id ? String(row.department_id) : null,
    costCenterId: row.cost_center_id ? String(row.cost_center_id) : null,
    projectId: row.project_id ? String(row.project_id) : null,
    customerId: row.customer_id ? String(row.customer_id) : null,
    vendorId: row.vendor_id ? String(row.vendor_id) : null,
    importBatchId: row.import_batch_id ? String(row.import_batch_id) : null,
    reversedTransactionId: row.reversed_transaction_id ? String(row.reversed_transaction_id) : null,
    reversalReason: row.reversal_reason ? String(row.reversal_reason) : null,
    transactionNumber: String(row.transaction_number),
    transactionType: row.transaction_type as DomainTransactionRecord['transactionType'],
    classificationCode: String(row.classification_code ?? 'OPERATING_EXPENSE'),
    transactionDate: String(row.transaction_date),
    postingDate: row.posting_date ? String(row.posting_date) : null,
    currencyCode: String(row.currency_code),
    functionalCurrencyCode: String(row.functional_currency_code),
    grossAmount: String(row.gross_amount ?? original),
    discountAmount: String(row.discount_amount ?? '0'),
    taxAmount: String(row.tax_amount ?? '0'),
    netAmount: String(row.net_amount ?? original),
    originalAmount: original,
    exchangeRate: rate,
    functionalAmount: String(row.functional_amount ?? roundAmount(d(original).times(d(rate)))),
    paymentStatus: (row.payment_status as DomainTransactionRecord['paymentStatus']) ?? 'UNPAID',
    approvalStatus: (row.approval_status as DomainTransactionRecord['approvalStatus']) ?? 'PENDING',
    description: String(row.description),
    sourceChannel: row.source_channel as DomainTransactionRecord['sourceChannel'],
    status: row.status as TransactionStatus,
    version: Number(row.version ?? 1),
    idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : undefined,
    createdBy: row.created_by ? String(row.created_by) : undefined,
    approvedBy: row.approved_by ? String(row.approved_by) : null,
    postedBy: row.posted_by ? String(row.posted_by) : null,
    postedAt: row.posted_at ? String(row.posted_at) : null,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    lines,
  };
}

export const transactionLedgerStore = {
  async loadLedgerBundle(
    userId: string = DEFAULT_SANDBOX_USER_ID,
    preferredOrganizationId?: string | null
  ): Promise<{
    catalog: LedgerMasterCatalog;
    transactions: DomainTransactionRecord[];
    history: TransactionStatusHistoryItem[];
    batches: ImportBatchSummary[];
    outbox: SandboxOutboxItem[];
  }> {
    if (!isSupabaseConfigured()) {
      return readSandboxState(userId, DEFAULT_ORG_ID);
    }

    try {
      const client = getSupabaseClient();
      const { data: sessionData } = await client.auth.getSession();
      if (!sessionData.session) {
        return readSandboxState(userId, DEFAULT_ORG_ID);
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sb = client as any;

      let orgQuery = sb
        .from('organizations')
        .select('id, base_currency')
        .eq('is_active', true)
        .is('deleted_at', null);

      if (preferredOrganizationId) {
        orgQuery = orgQuery.eq('id', preferredOrganizationId);
      }

      const { data: orgs, error: orgErr } = (await orgQuery.limit(1)) as {
        data: Array<{ id: string; base_currency: string }> | null;
        error: unknown;
      };

      if (orgErr || !orgs || orgs.length === 0) {
        return readSandboxState(userId, DEFAULT_ORG_ID);
      }

      const org = orgs[0];

      const [
        periodsRes,
        accountsRes,
        branchesRes,
        deptsRes,
        ccRes,
        projectsRes,
        customersRes,
        vendorsRes,
        fxRes,
        settingsRes,
        classRes,
        txRes,
        txLinesRes,
        txAttachmentsRes,
        histRes,
        batchRes,
      ] = await Promise.all([
        sb.from('accounting_periods').select('id, name, start_date, end_date, status').eq('organization_id', org.id).order('start_date', { ascending: false }),
        sb.from('chart_of_accounts').select('id, code, name').eq('organization_id', org.id).eq('is_active', true).is('deleted_at', null),
        sb.from('branches').select('id, code, name').eq('organization_id', org.id).is('deleted_at', null),
        sb.from('departments').select('id, code, name').eq('organization_id', org.id).is('deleted_at', null),
        sb.from('cost_centers').select('id, code, name').eq('organization_id', org.id).is('deleted_at', null),
        sb.from('projects').select('id, code, name').eq('organization_id', org.id).is('deleted_at', null),
        sb.from('customers').select('id, code, name').eq('organization_id', org.id).eq('is_active', true),
        sb.from('vendors').select('id, code, name').eq('organization_id', org.id).eq('is_active', true),
        sb.from('fx_rates').select('source_currency, target_currency, fx_rate, effective_from').or(`organization_id.eq.${org.id},organization_id.is.null`).order('effective_from', { ascending: false }),
        sb.from('organization_settings').select('enforce_segregation_of_duties').eq('organization_id', org.id).maybeSingle(),
        sb.from('transaction_classifications').select('*').eq('is_active', true),
        sb.from('transactions').select('*').eq('organization_id', org.id).order('transaction_date', { ascending: false }).limit(250),
        sb.from('transaction_lines').select('*').eq('organization_id', org.id),
        sb.from('transaction_attachments').select('id, transaction_id, bucket_id, storage_path, file_name, mime_type, size_bytes').eq('organization_id', org.id),
        sb.from('transaction_status_history').select('*').eq('organization_id', org.id).order('changed_at', { ascending: false }).limit(500),
        sb.from('transaction_import_batches').select('*').eq('organization_id', org.id).order('created_at', { ascending: false }).limit(25),
      ]);

      const linesByTx = new Map<string, DomainTransactionLineRecord[]>();
      for (const line of txLinesRes.data ?? []) {
        const list = linesByTx.get(line.transaction_id) ?? [];
        list.push({
          id: line.id,
          lineNumber: line.line_number,
          accountId: line.account_id,
          costCenterId: line.cost_center_id,
          projectId: line.project_id,
          unitOfMeasure: line.unit_of_measure,
          quantity: String(line.quantity),
          unitPrice: String(line.unit_price),
          discountAmount: String(line.discount_amount ?? '0'),
          taxAmount: String(line.tax_amount ?? '0'),
          originalLineAmount: String(line.original_line_amount),
          functionalLineAmount: String(line.functional_line_amount),
          costBehaviorOverride: line.cost_behavior_override,
          directnessOverride: line.directness_override,
          description: line.description ?? '',
        });
        linesByTx.set(line.transaction_id, list);
      }

      const dbClassifications: TransactionClassification[] =
        (classRes.data ?? []).length > 0
          ? (classRes.data as Record<string, unknown>[]).map((c) => ({
              code: String(c.code),
              name: String(c.name),
              baseTransactionType: c.base_transaction_type as TransactionClassification['baseTransactionType'],
              impactDirection: c.impact_direction as TransactionClassification['impactDirection'],
              defaultCostBehavior: (c.default_cost_behavior as TransactionClassification['defaultCostBehavior']) ?? 'FIXED',
              defaultDirectness: (c.default_directness as TransactionClassification['defaultDirectness']) ?? 'INDIRECT',
              recommendedDimensions: Array.isArray(c.required_dimensions) ? (c.required_dimensions as string[]) : [],
              description: String(c.description ?? ''),
              isSystem: Boolean(c.is_system),
              isActive: Boolean(c.is_active),
            }))
          : [...STANDARD_TRANSACTION_CLASSIFICATIONS];

      const attachmentsByTx = new Map<string, NonNullable<DomainTransactionRecord['attachments']>>();
      for (const att of txAttachmentsRes.data ?? []) {
        const list = attachmentsByTx.get(att.transaction_id) ?? [];
        list.push({
          id: String(att.id),
          bucketId: att.bucket_id ? String(att.bucket_id) : 'transaction-attachments',
          storagePath: String(att.storage_path),
          fileName: String(att.file_name),
          mimeType: String(att.mime_type),
          sizeBytes: Number(att.size_bytes ?? 0),
        });
        attachmentsByTx.set(att.transaction_id, list);
      }

      const funcCurr = org.base_currency ?? 'IDR';
      const liveFxRates: Record<string, string> = {
        [funcCurr]: '1',
      };
      for (const r of (fxRes.data ?? []) as Array<{
        source_currency: string;
        target_currency: string;
        fx_rate: string | number;
      }>) {
        if (r.target_currency === funcCurr && !liveFxRates[r.source_currency]) {
          liveFxRates[r.source_currency] = String(r.fx_rate);
        }
      }
      if (!liveFxRates.USD) liveFxRates.USD = funcCurr === 'IDR' ? '16050.0000000000' : '1';
      if (!liveFxRates.SGD) liveFxRates.SGD = funcCurr === 'IDR' ? '11980.0000000000' : '1';
      if (!liveFxRates.EUR) liveFxRates.EUR = funcCurr === 'IDR' ? '17250.0000000000' : '1';
      if (!liveFxRates.JPY) liveFxRates.JPY = funcCurr === 'IDR' ? '105.5000000000' : '1';

      const pendingLocalOutbox = await indexedDbStore.listOutboxOperations(userId, org.id);

      return {
        catalog: {
          mode: 'SUPABASE_LIVE',
          organizationId: org.id,
          functionalCurrency: funcCurr,
          enforceSegregationOfDuties: settingsRes.data?.enforce_segregation_of_duties ?? true,
          periods: (periodsRes.data ?? []).map((p: Record<string, unknown>) => ({
            id: String(p.id),
            name: String(p.name),
            startDate: String(p.start_date),
            endDate: String(p.end_date),
            status: p.status as PeriodOption['status'],
          })),
          accounts: (accountsRes.data ?? []).map((a: Record<string, unknown>) => ({
            id: String(a.id),
            code: String(a.code),
            name: `${String(a.code)} · ${String(a.name)}`,
          })),
          branches: (branchesRes.data ?? []).map((b: Record<string, unknown>) => ({
            id: String(b.id),
            code: String(b.code),
            name: String(b.name),
          })),
          departments: (deptsRes.data ?? []).map((dRow: Record<string, unknown>) => ({
            id: String(dRow.id),
            code: String(dRow.code),
            name: String(dRow.name),
          })),
          costCenters: (ccRes.data ?? []).map((c: Record<string, unknown>) => ({
            id: String(c.id),
            code: String(c.code),
            name: `${String(c.code)} · ${String(c.name)}`,
          })),
          projects: (projectsRes.data ?? []).map((p: Record<string, unknown>) => ({
            id: String(p.id),
            code: String(p.code),
            name: String(p.name),
          })),
          customers: (customersRes.data ?? []).map((c: Record<string, unknown>) => ({
            id: String(c.id),
            code: String(c.code),
            name: String(c.name),
          })),
          vendors: (vendorsRes.data ?? []).map((v: Record<string, unknown>) => ({
            id: String(v.id),
            code: String(v.code),
            name: String(v.name),
          })),
          fxRatesToFunctional: liveFxRates,
          classifications: dbClassifications,
        },
        transactions: (txRes.data ?? []).map((r: Record<string, unknown>) => ({
          ...mapDbRowToTransaction(r, linesByTx.get(String(r.id)) ?? []),
          attachments: attachmentsByTx.get(String(r.id)) ?? [],
        })),
        history: (histRes.data ?? []).map((h: Record<string, unknown>) => ({
          id: String(h.id),
          transactionId: String(h.transaction_id),
          fromStatus: h.from_status ? String(h.from_status) : null,
          toStatus: String(h.to_status),
          changedBy: String(h.changed_by),
          reason: h.reason ? String(h.reason) : null,
          changedAt: String(h.changed_at),
        })),
        batches: (batchRes.data ?? []).map((b: Record<string, unknown>) => ({
          id: String(b.id),
          fileName: String(b.file_name ?? 'import.csv'),
          totalRows: Number(b.total_rows ?? 0),
          validRows: Number(b.valid_rows ?? 0),
          errorRows: Number(b.error_rows ?? 0),
          status: (b.status as ImportBatchSummary['status']) ?? 'COMMITTED',
          createdAt: String(b.created_at),
        })),
        outbox: pendingLocalOutbox.map((o) => ({
          operationId: o.operationId,
          idempotencyKey: o.idempotencyKey,
          transactionNumber: o.transactionNumber,
          entityType: o.entityType,
          entityId: o.entityId,
          operation: o.operation,
          operationType: 'CREATE',
          baseVersion: o.baseVersion,
          deviceId: o.deviceId,
          syncStatus: o.syncStatus === 'SYNCED' ? 'SYNCED' : o.syncStatus === 'FAILED' ? 'FAILED' : 'PENDING_SYNC',
          retryCount: o.retryCount,
          lastError: o.lastError,
          queuedAt: o.createdAt,
        })),
      };
    } catch {
      return readSandboxState(userId, DEFAULT_ORG_ID);
    }
  },

  async createTransaction(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    rawInput: unknown;
    submitImmediately?: boolean;
    attachments?: Array<{ fileName: string; mimeType: string; sizeBytes: number }>;
    attachmentFiles?: File[];
  }): Promise<DomainTransactionRecord> {
    const period = params.catalog.periods.find(
      (p) => p.id === (params.rawInput as { accountingPeriodId?: string }).accountingPeriodId
    );
    if (!period) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_PERIOD_NOT_FOUND',
        userMessage: 'Selected accounting period was not found.',
        technicalDetail: 'Accounting period lookup returned undefined.',
      });
    }

    const prepared = transactionService.prepareValidatedTransaction(
      params.ctx,
      params.rawInput,
      period,
      params.catalog.classifications
    );

    const txId = crypto.randomUUID();
    const now = new Date().toISOString();
    const accountMap = new Map(params.catalog.accounts.map((a) => [a.id, a.name]));
    const ccMap = new Map(params.catalog.costCenters.map((c) => [c.id, c.name]));

    let createdRecord: DomainTransactionRecord = {
      ...prepared,
      id: txId,
      createdAt: now,
      updatedAt: now,
      attachments: (params.attachments ?? []).map((a, idx) => ({
        id: `att-${txId}-${idx + 1}`,
        ...a,
      })),
      lines: prepared.lines.map((l) => ({
        ...l,
        accountLabel: accountMap.get(l.accountId),
        costCenterLabel: l.costCenterId ? ccMap.get(l.costCenterId) : undefined,
      })),
    };

    if (params.submitImmediately) {
      createdRecord = transactionService.transitionStatus(
        params.ctx,
        createdRecord,
        'SUBMITTED',
        period.status,
        { reason: 'Submitted upon creation' }
      );
    }

    if (params.catalog.mode === 'SUPABASE_LIVE' && isSupabaseConfigured()) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const sb = getSupabaseClient() as any;
        const { error: txErr } = await sb.from('transactions').insert({
          id: createdRecord.id,
          organization_id: createdRecord.organizationId,
          accounting_period_id: createdRecord.accountingPeriodId,
          branch_id: createdRecord.branchId,
          department_id: createdRecord.departmentId,
          cost_center_id: createdRecord.costCenterId,
          project_id: createdRecord.projectId,
          customer_id: createdRecord.customerId,
          vendor_id: createdRecord.vendorId,
          reversed_transaction_id: createdRecord.reversedTransactionId,
          reversal_reason: createdRecord.reversalReason,
          transaction_number: createdRecord.transactionNumber,
          transaction_type: createdRecord.transactionType,
          classification_code: createdRecord.classificationCode,
          transaction_date: createdRecord.transactionDate,
          currency_code: createdRecord.currencyCode,
          functional_currency_code: createdRecord.functionalCurrencyCode,
          gross_amount: createdRecord.grossAmount,
          discount_amount: createdRecord.discountAmount,
          tax_amount: createdRecord.taxAmount,
          net_amount: createdRecord.netAmount,
          original_amount: createdRecord.originalAmount,
          exchange_rate: createdRecord.exchangeRate,
          functional_amount: createdRecord.functionalAmount,
          payment_status: createdRecord.paymentStatus,
          approval_status: createdRecord.approvalStatus,
          description: createdRecord.description,
          source_channel: createdRecord.sourceChannel,
          idempotency_key: createdRecord.idempotencyKey ?? null,
          status: createdRecord.status,
          created_by: params.ctx.userId,
        });
        if (txErr) throw toAppError(txErr, 'DATABASE');

        const { error: linesErr } = await sb.from('transaction_lines').insert(
          (createdRecord.lines ?? []).map((l) => ({
            organization_id: createdRecord.organizationId,
            transaction_id: createdRecord.id,
            line_number: l.lineNumber,
            account_id: l.accountId,
            cost_center_id: l.costCenterId ?? null,
            project_id: l.projectId ?? null,
            unit_of_measure: l.unitOfMeasure ?? null,
            quantity: l.quantity,
            unit_price: l.unitPrice,
            discount_amount: l.discountAmount,
            tax_amount: l.taxAmount,
            original_line_amount: l.originalLineAmount,
            functional_line_amount: l.functionalLineAmount,
            cost_behavior_override: l.costBehaviorOverride ?? null,
            directness_override: l.directnessOverride ?? null,
            description: l.description ?? null,
          }))
        );
        if (linesErr) throw toAppError(linesErr, 'DATABASE');

        await sb.from('transaction_status_history').insert({
          organization_id: createdRecord.organizationId,
          transaction_id: createdRecord.id,
          from_status: null,
          to_status: createdRecord.status,
          changed_by: params.ctx.userId,
          reason: params.submitImmediately ? 'Created and submitted' : 'Created draft',
        });

        if (params.attachmentFiles && params.attachmentFiles.length > 0) {
          for (const file of params.attachmentFiles) {
            validateAttachmentFile(file);
          }
          const uploaded: NonNullable<DomainTransactionRecord['attachments']> = [];
          for (const file of params.attachmentFiles) {
            const savedAtt = await storageService.uploadTransactionAttachment({
              organizationId: createdRecord.organizationId,
              transactionId: createdRecord.id,
              userId: params.ctx.userId,
              file,
            });
            uploaded.push({
              id: savedAtt.id,
              bucketId: savedAtt.bucketId,
              storagePath: savedAtt.storagePath,
              fileName: savedAtt.fileName,
              mimeType: savedAtt.mimeType,
              sizeBytes: savedAtt.sizeBytes,
            });
          }
          createdRecord.attachments = uploaded;
        }

        return createdRecord;
      } catch (err) {
        throw toAppError(err, 'DATABASE');
      }
    }

    const state = await readSandboxState(params.ctx.userId, params.catalog.organizationId);
    if (
      state.transactions.some(
        (t) => t.transactionNumber.toUpperCase() === createdRecord.transactionNumber.toUpperCase()
      )
    ) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_DUPLICATE_TX_NUMBER',
        userMessage: `Transaction number "${createdRecord.transactionNumber}" already exists.`,
        technicalDetail: 'Duplicate transactionNumber in IndexedDB offline store.',
      });
    }

    state.transactions.unshift(createdRecord);
    state.history.unshift({
      id: `h-${Date.now()}`,
      transactionId: createdRecord.id,
      fromStatus: null,
      toStatus: createdRecord.status,
      changedBy: params.ctx.userId,
      reason: params.submitImmediately ? 'Created and submitted' : 'Created draft',
      changedAt: now,
    });
    if (createdRecord.sourceChannel === 'OFFLINE_SYNC') {
      const opId = `op-${txId.slice(0, 8)}`;
      const deviceId = getOfflineDeviceId();
      const idempotencyKey = createdRecord.idempotencyKey ?? `idem-${txId}`;
      state.outbox.unshift({
        operationId: opId,
        idempotencyKey,
        transactionNumber: createdRecord.transactionNumber,
        entityType: 'transactions',
        entityId: createdRecord.id,
        operation: 'CREATE',
        operationType: 'CREATE',
        baseVersion: 0,
        deviceId,
        syncStatus: 'PENDING_SYNC',
        retryCount: 0,
        queuedAt: now,
      });
      await indexedDbStore.enqueueOutboxOperation({
        operationId: opId,
        userId: params.ctx.userId,
        organizationId: params.catalog.organizationId,
        entityType: 'transactions',
        entityId: createdRecord.id,
        operation: 'CREATE',
        baseVersion: 0,
        idempotencyKey,
        transactionNumber: createdRecord.transactionNumber,
        payload: {
          status: createdRecord.status,
          functionalAmount: createdRecord.functionalAmount,
        },
        createdAt: now,
        deviceId,
        syncStatus: 'PENDING_SYNC',
        retryCount: 0,
      });
    }
    await writeSandboxState(state, params.ctx.userId, params.catalog.organizationId);
    return createdRecord;
  },

  async transitionTransactionStatus(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    tx: DomainTransactionRecord;
    nextStatus: TransactionStatus;
    reason?: string;
  }): Promise<DomainTransactionRecord> {
    const period = params.catalog.periods.find((p) => p.id === params.tx.accountingPeriodId);
    const periodStatus = period?.status ?? 'OPEN';

    const updated = transactionService.transitionStatus(
      params.ctx,
      params.tx,
      params.nextStatus,
      periodStatus,
      {
        enforceSegregationOfDuties: params.catalog.enforceSegregationOfDuties,
        reason: params.reason,
      }
    );

    if (params.catalog.mode === 'SUPABASE_LIVE' && isSupabaseConfigured()) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sb = getSupabaseClient() as any;
      const { error } = await sb
        .from('transactions')
        .update({
          status: updated.status,
          approval_status: updated.approvalStatus,
          approved_by: updated.approvedBy ?? null,
          posted_by: updated.postedBy ?? null,
          posted_at: updated.postedAt ?? null,
          posting_date: updated.postingDate ?? null,
          reversal_reason: updated.reversalReason ?? null,
          version: updated.version,
        })
        .eq('id', updated.id);

      if (error) throw toAppError(error, 'DATABASE');

      await sb.from('transaction_status_history').insert({
        organization_id: updated.organizationId,
        transaction_id: updated.id,
        from_status: params.tx.status,
        to_status: updated.status,
        changed_by: params.ctx.userId,
        reason: params.reason ?? null,
      });

      return updated;
    }

    const state = await readSandboxState(params.ctx.userId, params.catalog.organizationId);
    state.transactions = state.transactions.map((t) => (t.id === updated.id ? updated : t));
    state.history.unshift({
      id: `h-${Date.now()}`,
      transactionId: updated.id,
      fromStatus: params.tx.status,
      toStatus: updated.status,
      changedBy: params.ctx.userId,
      reason: params.reason ?? null,
      changedAt: new Date().toISOString(),
    });
    await writeSandboxState(state, params.ctx.userId, params.catalog.organizationId);
    return updated;
  },

  async commitReversalTransaction(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    postedTx: DomainTransactionRecord;
    reversalNumber: string;
    reversalDate: string;
    reason: string;
    adjustmentAmount?: string;
  }): Promise<{ originalUpdated: DomainTransactionRecord; reversalTx: DomainTransactionRecord }> {
    const openPeriod =
      params.catalog.periods.find((p) => p.status === 'OPEN') ?? params.catalog.periods[0];
    if (!openPeriod) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_NO_OPEN_PERIOD',
        userMessage: 'No open accounting period available for reversal.',
        technicalDetail: 'Missing period in catalog.',
      });
    }

    const defaultAccountId = params.catalog.accounts[0]?.id;
    const preparedRev = transactionService.createReversalTransaction(params.ctx, params.postedTx, {
      reversalNumber: params.reversalNumber,
      reversalDate: reversalDateOrDefault(params.reversalDate, openPeriod.startDate),
      reason: params.reason,
      periodState: openPeriod,
      accountingPeriodId: openPeriod.id,
      adjustmentAmount: params.adjustmentAmount,
      defaultAccountId,
    });

    const reversalTx: DomainTransactionRecord = {
      ...preparedRev,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lines: preparedRev.lines,
    };

    const originalUpdated = await this.transitionTransactionStatus({
      ctx: params.ctx,
      catalog: params.catalog,
      tx: params.postedTx,
      nextStatus: 'REVERSED',
      reason: `Reversed via ${reversalTx.transactionNumber}: ${params.reason}`,
    });

    if (params.catalog.mode === 'SUPABASE_LIVE' && isSupabaseConfigured()) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sb = getSupabaseClient() as any;
      const { error } = await sb.from('transactions').insert({
        id: reversalTx.id,
        organization_id: reversalTx.organizationId,
        accounting_period_id: reversalTx.accountingPeriodId,
        cost_center_id: reversalTx.costCenterId,
        reversed_transaction_id: reversalTx.reversedTransactionId,
        reversal_reason: reversalTx.reversalReason,
        transaction_number: reversalTx.transactionNumber,
        transaction_type: reversalTx.transactionType,
        classification_code: reversalTx.classificationCode,
        transaction_date: reversalTx.transactionDate,
        currency_code: reversalTx.currencyCode,
        functional_currency_code: reversalTx.functionalCurrencyCode,
        gross_amount: reversalTx.grossAmount,
        discount_amount: reversalTx.discountAmount,
        tax_amount: reversalTx.taxAmount,
        net_amount: reversalTx.netAmount,
        original_amount: reversalTx.originalAmount,
        exchange_rate: reversalTx.exchangeRate,
        functional_amount: reversalTx.functionalAmount,
        payment_status: reversalTx.paymentStatus,
        approval_status: reversalTx.approvalStatus,
        description: reversalTx.description,
        source_channel: reversalTx.sourceChannel,
        idempotency_key: reversalTx.idempotencyKey ?? null,
        status: reversalTx.status,
        created_by: params.ctx.userId,
      });
      if (error) throw toAppError(error, 'DATABASE');

      if ((reversalTx.lines ?? []).length > 0) {
        const { error: revLinesErr } = await sb.from('transaction_lines').insert(
          (reversalTx.lines ?? []).map((l) => ({
            organization_id: reversalTx.organizationId,
            transaction_id: reversalTx.id,
            line_number: l.lineNumber,
            account_id: l.accountId,
            cost_center_id: l.costCenterId ?? null,
            project_id: l.projectId ?? null,
            unit_of_measure: l.unitOfMeasure ?? null,
            quantity: l.quantity,
            unit_price: l.unitPrice,
            discount_amount: l.discountAmount,
            tax_amount: l.taxAmount,
            original_line_amount: l.originalLineAmount,
            functional_line_amount: l.functionalLineAmount,
            cost_behavior_override: l.costBehaviorOverride ?? null,
            directness_override: l.directnessOverride ?? null,
            description: l.description ?? null,
          }))
        );
        if (revLinesErr) throw toAppError(revLinesErr, 'DATABASE');
      }

      await sb.from('transaction_status_history').insert({
        organization_id: reversalTx.organizationId,
        transaction_id: reversalTx.id,
        from_status: null,
        to_status: reversalTx.status,
        changed_by: params.ctx.userId,
        reason: `Linked reversal of ${params.postedTx.transactionNumber}`,
      });

      return { originalUpdated, reversalTx };
    }

    const state = await readSandboxState(params.ctx.userId, params.catalog.organizationId);
    state.transactions.unshift(reversalTx);
    state.history.unshift({
      id: `h-${Date.now()}-rev`,
      transactionId: reversalTx.id,
      fromStatus: null,
      toStatus: 'DRAFT',
      changedBy: params.ctx.userId,
      reason: `Linked reversal of ${params.postedTx.transactionNumber}`,
      changedAt: new Date().toISOString(),
    });
    await writeSandboxState(state, params.ctx.userId, params.catalog.organizationId);
    return { originalUpdated, reversalTx };
  },

  async commitCsvImportBatch(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
    fileName: string;
    validation: CsvImportValidationResult;
  }): Promise<{ batch: ImportBatchSummary; insertedCount: number }> {
    const batch: ImportBatchSummary = {
      id: params.validation.batchId,
      fileName: params.fileName || 'import.csv',
      totalRows: params.validation.totalRows,
      validRows: params.validation.validRowsCount,
      errorRows: params.validation.errorRowsCount,
      status: params.validation.validRowsCount > 0 ? 'COMMITTED' : 'FAILED',
      createdAt: new Date().toISOString(),
    };

    const recordsToSave: DomainTransactionRecord[] = params.validation.validTransactions.map((prep) => ({
      ...prep,
      id: crypto.randomUUID(),
      importBatchId: batch.id,
      createdAt: batch.createdAt,
      updatedAt: batch.createdAt,
    }));

    if (params.catalog.mode === 'SUPABASE_LIVE' && isSupabaseConfigured()) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sb = getSupabaseClient() as any;
      const { data: batchRow, error: batchErr } = await sb
        .from('transaction_import_batches')
        .insert({
          organization_id: params.ctx.organizationId,
          source_type: 'CSV',
          file_name: batch.fileName,
          idempotency_key: params.validation.idempotencyKey,
          total_rows: batch.totalRows,
          valid_rows: batch.validRows,
          error_rows: batch.errorRows,
          status: batch.status,
          uploaded_by: params.ctx.userId,
        })
        .select('id')
        .single();

      if (batchErr) throw toAppError(batchErr, 'DATABASE');

      if (recordsToSave.length > 0) {
        const { error: txErr } = await sb.from('transactions').insert(
          recordsToSave.map((t) => ({
            id: t.id,
            organization_id: t.organizationId,
            accounting_period_id: t.accountingPeriodId,
            cost_center_id: t.costCenterId,
            import_batch_id: batchRow.id,
            transaction_number: t.transactionNumber,
            transaction_type: t.transactionType,
            classification_code: t.classificationCode,
            transaction_date: t.transactionDate,
            currency_code: t.currencyCode,
            functional_currency_code: t.functionalCurrencyCode,
            gross_amount: t.grossAmount,
            discount_amount: t.discountAmount,
            tax_amount: t.taxAmount,
            net_amount: t.netAmount,
            original_amount: t.originalAmount,
            exchange_rate: t.exchangeRate,
            functional_amount: t.functionalAmount,
            payment_status: t.paymentStatus,
            approval_status: t.approvalStatus,
            description: t.description,
            source_channel: 'CSV',
            idempotency_key: t.idempotencyKey ?? null,
            status: t.status,
            created_by: params.ctx.userId,
          }))
        );
        if (txErr) throw toAppError(txErr, 'DATABASE');

        const lineInserts = recordsToSave.flatMap((t) =>
          (t.lines ?? []).map((l) => ({
            organization_id: t.organizationId,
            transaction_id: t.id,
            line_number: l.lineNumber,
            account_id: l.accountId,
            cost_center_id: l.costCenterId ?? null,
            project_id: l.projectId ?? null,
            unit_of_measure: l.unitOfMeasure ?? null,
            quantity: l.quantity,
            unit_price: l.unitPrice,
            discount_amount: l.discountAmount,
            tax_amount: l.taxAmount,
            original_line_amount: l.originalLineAmount,
            functional_line_amount: l.functionalLineAmount,
            cost_behavior_override: l.costBehaviorOverride ?? null,
            directness_override: l.directnessOverride ?? null,
            description: l.description ?? null,
          }))
        );
        if (lineInserts.length > 0) {
          const { error: linesErr } = await sb.from('transaction_lines').insert(lineInserts);
          if (linesErr) throw toAppError(linesErr, 'DATABASE');
        }

        await sb.from('transaction_status_history').insert(
          recordsToSave.map((t) => ({
            organization_id: t.organizationId,
            transaction_id: t.id,
            from_status: null,
            to_status: t.status,
            changed_by: params.ctx.userId,
            reason: `CSV batch import (${batch.fileName})`,
          }))
        );
      }

      return { batch: { ...batch, id: String(batchRow.id) }, insertedCount: recordsToSave.length };
    }

    const state = await readSandboxState(params.ctx.userId, params.catalog.organizationId);
    state.batches.unshift(batch);
    state.transactions = [...recordsToSave, ...state.transactions];
    await writeSandboxState(state, params.ctx.userId, params.catalog.organizationId);
    return { batch, insertedCount: recordsToSave.length };
  },

  async syncOfflineOutboxToSupabase(params: {
    ctx: ServiceContext;
    catalog: LedgerMasterCatalog;
  }): Promise<{ synced: number; conflicts: number; skipped: number }> {
    if (params.catalog.mode !== 'SUPABASE_LIVE' || !isSupabaseConfigured()) {
      return { synced: 0, conflicts: 0, skipped: 0 };
    }

    const ops = await indexedDbStore.listOutboxOperations(
      params.ctx.userId,
      params.catalog.organizationId
    );
    const pending = ops.filter((o) => o.syncStatus === 'PENDING_SYNC');
    if (pending.length === 0) return { synced: 0, conflicts: 0, skipped: 0 };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sb = getSupabaseClient() as any;
    const seenKeys = new Set<string>();
    let synced = 0;
    let conflicts = 0;
    let skipped = 0;

    for (const op of pending) {
      const result = syncService.evaluateSyncOperation(
        params.ctx,
        {
          operationId: crypto.randomUUID(),
          organizationId: params.catalog.organizationId,
          userId: params.ctx.userId,
          entityType: op.entityType,
          entityId: op.entityId,
          operationType: 'CREATE',
          baseVersion: Math.max(op.baseVersion, 1),
          payload: op.payload,
          clientTimestamp: op.createdAt,
          idempotencyKey: op.idempotencyKey,
        },
        null,
        seenKeys
      );

      await sb.from('sync_operations').upsert(
        {
          organization_id: params.catalog.organizationId,
          user_id: params.ctx.userId,
          entity_type: op.entityType,
          entity_id: op.entityId,
          operation_type: 'CREATE',
          base_version: Math.max(op.baseVersion, 1),
          payload: op.payload,
          client_timestamp: op.createdAt,
          idempotency_key: op.idempotencyKey,
          sync_status: result.syncStatus,
          conflict_status: result.conflictStatus,
          error_message: result.message,
        },
        { onConflict: 'organization_id,idempotency_key' }
      );

      if (result.syncStatus === 'ACKED') {
        await indexedDbStore.enqueueOutboxOperation({
          ...op,
          syncStatus: 'SYNCED',
        });
        synced++;
      } else if (result.syncStatus === 'CONFLICT') {
        await indexedDbStore.enqueueOutboxOperation({
          ...op,
          syncStatus: 'CONFLICT',
          lastError: result.message,
        });
        conflicts++;
      } else {
        skipped++;
      }
    }

    return { synced, conflicts, skipped };
  },

  async resetLocalSandbox(userId: string = DEFAULT_SANDBOX_USER_ID): Promise<void> {
    await indexedDbStore.clearSensitiveOfflineData(userId);
    const fresh = createInitialSandboxData();
    await writeSandboxState(fresh, userId, DEFAULT_ORG_ID);
  },
};

function reversalDateOrDefault(dateStr: string, fallback: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : fallback;
}
