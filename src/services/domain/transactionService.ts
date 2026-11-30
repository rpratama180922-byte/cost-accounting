import { AppError } from '../../lib/errors.ts';
import { logEvent } from '../../lib/logger.ts';
import { d, roundAmount } from '../../core/calculation/precision.ts';
import { reconcileLinesToTransaction } from '../../core/calculation/reconciliation/reconciler.ts';
import {
  assertAuthorized,
  CreateTransactionInputSchema,
  validateInput,
  type ServiceContext,
} from './schemas.ts';
import {
  findTransactionClassification,
  inferClassificationFromBaseType,
  type BaseTransactionType,
  type TransactionClassification,
} from './transactionClassifications.ts';

export type TransactionStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'POSTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'VOIDED'
  | 'REVERSED';

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE';
export type ApprovalStatus = 'NOT_REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface DomainTransactionLineRecord {
  id?: string;
  lineNumber: number;
  accountId: string;
  accountLabel?: string;
  costCenterId?: string | null;
  costCenterLabel?: string | null;
  projectId?: string | null;
  productId?: string | null;
  serviceId?: string | null;
  taxCodeId?: string | null;
  unitOfMeasure?: string | null;
  quantity: string;
  unitPrice: string;
  discountAmount: string;
  taxAmount: string;
  originalLineAmount: string;
  functionalLineAmount: string;
  costBehaviorOverride?: 'FIXED' | 'VARIABLE' | 'SEMI_VARIABLE' | null;
  directnessOverride?: 'DIRECT' | 'INDIRECT' | null;
  description?: string;
}

export interface DomainTransactionRecord {
  id: string;
  organizationId: string;
  accountingPeriodId: string;
  branchId?: string | null;
  departmentId?: string | null;
  costCenterId?: string | null;
  projectId?: string | null;
  customerId?: string | null;
  vendorId?: string | null;
  importBatchId?: string | null;
  reversedTransactionId?: string | null;
  reversalReason?: string | null;
  transactionNumber: string;
  transactionType: BaseTransactionType;
  classificationCode: string;
  transactionDate: string;
  postingDate?: string | null;
  currencyCode: string;
  functionalCurrencyCode: string;
  grossAmount: string;
  discountAmount: string;
  taxAmount: string;
  netAmount: string;
  originalAmount: string;
  exchangeRate: string;
  functionalAmount: string;
  paymentStatus: PaymentStatus;
  approvalStatus: ApprovalStatus;
  description: string;
  sourceChannel: 'MANUAL' | 'CSV' | 'EXCEL' | 'EXTERNAL_API' | 'INTERNAL_API' | 'OFFLINE_SYNC';
  status: TransactionStatus;
  version: number;
  idempotencyKey?: string;
  createdBy?: string;
  approvedBy?: string | null;
  postedBy?: string | null;
  postedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  attachments?: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    bucketId?: string;
    storagePath?: string;
  }>;
  lines?: DomainTransactionLineRecord[];
}

export interface TransitionStatusOptions {
  enforceSegregationOfDuties?: boolean;
  reason?: string;
  postingDate?: string;
}

export interface CsvImportMapping {
  transactionNumber: string;
  transactionDate: string;
  classificationCode: string;
  description: string;
  currencyCode: string;
  exchangeRate: string;
  grossAmount: string;
  discountAmount: string;
  taxAmount: string;
  costCenterCode: string;
  accountCode: string;
  paymentStatus: string;
}

export interface CsvImportRowError {
  rowNumber: number;
  transactionNumber: string;
  errorCode: string;
  errorMessage: string;
  rawRow: Record<string, string>;
}

export interface CsvImportValidationResult {
  batchId: string;
  idempotencyKey: string;
  totalRows: number;
  validRowsCount: number;
  errorRowsCount: number;
  validTransactions: ReturnType<typeof transactionService.prepareValidatedTransaction>[];
  errors: CsvImportRowError[];
}

const VALID_TRANSITIONS: Record<TransactionStatus, readonly TransactionStatus[]> = {
  DRAFT: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['POSTED', 'REJECTED', 'CANCELLED'],
  POSTED: ['VOIDED', 'REVERSED'], // Posted transactions are immutable; only void/reversal link permitted
  REJECTED: ['DRAFT', 'CANCELLED'],
  CANCELLED: [],
  VOIDED: [],
  REVERSED: [],
};

export function computeGrossNetTotals(params: {
  grossAmount?: string;
  discountAmount?: string;
  taxAmount?: string;
  originalAmount: string;
}): {
  grossAmount: string;
  discountAmount: string;
  taxAmount: string;
  netAmount: string;
} {
  const discount = d(params.discountAmount ?? '0');
  const tax = d(params.taxAmount ?? '0');
  const gross = params.grossAmount
    ? d(params.grossAmount)
    : d(params.originalAmount).plus(discount).minus(tax);

  if (gross.lt(0)) {
    throw new AppError({
      category: 'VALIDATION',
      code: 'VAL_NEGATIVE_GROSS',
      userMessage: 'Computed gross amount cannot be negative.',
      technicalDetail: `gross=${gross.toString()}, discount=${discount.toString()}, tax=${tax.toString()}`,
    });
  }

  const net = gross.minus(discount).plus(tax);
  if (net.lt(0)) {
    throw new AppError({
      category: 'VALIDATION',
      code: 'VAL_DISCOUNT_EXCEEDS_GROSS',
      userMessage: 'Discount cannot cause net transaction amount to become negative.',
      technicalDetail: `gross=${gross.toString()}, discount=${discount.toString()}, tax=${tax.toString()}, net=${net.toString()}`,
    });
  }

  const diff = net.minus(d(params.originalAmount)).abs();
  if (diff.gt('0.01')) {
    throw new AppError({
      category: 'VALIDATION',
      code: 'VAL_NET_AMOUNT_MISMATCH',
      userMessage: `Net amount (${roundAmount(net)}) must equal gross - discount + tax (${roundAmount(params.originalAmount)}).`,
      technicalDetail: `Expected net ${roundAmount(net)} vs originalAmount ${params.originalAmount}`,
    });
  }

  return {
    grossAmount: roundAmount(gross),
    discountAmount: roundAmount(discount),
    taxAmount: roundAmount(tax),
    netAmount: roundAmount(net),
  };
}

/**
 * RFC-4180 compliant CSV parser supporting quoted fields, commas inside quotes, and escaped double quotes.
 */
export function parseCsvMatrix(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const normalized = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const records: string[][] = [];
  let currentField = '';
  let currentRow: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        records.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      records.push(currentRow);
    }
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = records[0].map((h, idx) => h || `column_${idx + 1}`);
  const rows = records.slice(1).map((cols) => {
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = cols[idx] ?? '';
    });
    return record;
  });

  return { headers, rows };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportTransactionsToCsv(rows: readonly DomainTransactionRecord[]): string {
  const headers = [
    'Transaction Number',
    'Transaction Date',
    'Posting Date',
    'Classification',
    'Base Type',
    'Description',
    'Currency',
    'Gross Amount',
    'Discount Amount',
    'Tax Amount',
    'Net Amount',
    'FX Rate',
    'Functional Currency',
    'Functional Amount',
    'Payment Status',
    'Approval Status',
    'Status',
    'Source Channel',
    'Reversed Transaction ID',
  ];

  const lines = rows.map((tx) =>
    [
      tx.transactionNumber,
      tx.transactionDate,
      tx.postingDate ?? '',
      tx.classificationCode,
      tx.transactionType,
      tx.description,
      tx.currencyCode,
      tx.grossAmount,
      tx.discountAmount,
      tx.taxAmount,
      tx.netAmount,
      tx.exchangeRate,
      tx.functionalCurrencyCode,
      tx.functionalAmount,
      tx.paymentStatus,
      tx.approvalStatus,
      tx.status,
      tx.sourceChannel,
      tx.reversedTransactionId ?? '',
    ]
      .map((cell) => escapeCsvCell(String(cell)))
      .join(',')
  );

  return [headers.join(','), ...lines].join('\n');
}

export const transactionService = {
  /**
   * Validates transaction creation payload, verifies classification metadata, computes exact
   * gross/discount/tax/net & functional currency amounts, reconciles lines, and checks period status.
   */
  prepareValidatedTransaction(
    ctx: ServiceContext,
    rawInput: unknown,
    periodState: { status: 'OPEN' | 'SOFT_CLOSED' | 'CLOSED'; startDate: string; endDate: string },
    customClassifications: readonly TransactionClassification[] = []
  ) {
    assertAuthorized(ctx, 'financial:write');
    const input = validateInput(CreateTransactionInputSchema, rawInput);

    if (input.organizationId !== ctx.organizationId) {
      throw new AppError({
        category: 'AUTHORIZATION',
        code: 'AUTHZ_ORG_MISMATCH',
        userMessage: 'Cross-organization transaction submission is prohibited.',
        technicalDetail: `Context org ${ctx.organizationId} != payload org ${input.organizationId}`,
      });
    }

    if (periodState.status === 'CLOSED') {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_PERIOD_CLOSED',
        userMessage: 'Cannot record transactions in a CLOSED accounting period.',
        technicalDetail: `Period ${input.accountingPeriodId} is CLOSED.`,
      });
    }

    if (input.transactionDate < periodState.startDate || input.transactionDate > periodState.endDate) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_DATE_OUT_OF_PERIOD',
        userMessage: 'Transaction date falls outside the selected accounting period.',
        technicalDetail: `${input.transactionDate} not in [${periodState.startDate}, ${periodState.endDate}]`,
      });
    }

    const resolvedClassCode =
      input.classificationCode?.trim().toUpperCase() ||
      inferClassificationFromBaseType(input.transactionType);
    const classificationMeta = findTransactionClassification(resolvedClassCode, customClassifications);

    const totals = computeGrossNetTotals({
      grossAmount: input.grossAmount,
      discountAmount: input.discountAmount,
      taxAmount: input.taxAmount,
      originalAmount: input.originalAmount,
    });

    const lineRecon = reconcileLinesToTransaction(
      totals.netAmount,
      input.lines.map((l) => l.originalLineAmount)
    );
    if (!lineRecon.passed) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_LINES_UNBALANCED',
        userMessage: `Transaction lines (${lineRecon.actualValue}) do not equal net header amount (${lineRecon.expectedValue}).`,
        technicalDetail: `Line reconciliation variance ${lineRecon.varianceValue}`,
      });
    }

    const rate = d(input.exchangeRate);
    const functionalAmount = roundAmount(d(totals.netAmount).times(rate));

    const lines = input.lines.map((l) => ({
      ...l,
      discountAmount: roundAmount(l.discountAmount ?? '0'),
      taxAmount: roundAmount(l.taxAmount ?? '0'),
      originalLineAmount: roundAmount(l.originalLineAmount),
      functionalLineAmount: roundAmount(d(l.originalLineAmount).times(rate)),
      costBehaviorOverride:
        l.costBehaviorOverride ??
        (classificationMeta?.defaultCostBehavior === 'STEP'
          ? 'SEMI_VARIABLE'
          : classificationMeta?.defaultCostBehavior ?? null),
      directnessOverride: l.directnessOverride ?? classificationMeta?.defaultDirectness ?? null,
    }));

    return {
      organizationId: ctx.organizationId,
      accountingPeriodId: input.accountingPeriodId,
      branchId: input.branchId ?? null,
      departmentId: input.departmentId ?? null,
      costCenterId: input.costCenterId ?? null,
      projectId: input.projectId ?? null,
      customerId: input.customerId ?? null,
      vendorId: input.vendorId ?? null,
      reversedTransactionId: input.reversedTransactionId ?? null,
      reversalReason: input.reversalReason ?? null,
      transactionNumber: input.transactionNumber,
      transactionType: input.transactionType,
      classificationCode: resolvedClassCode,
      transactionDate: input.transactionDate,
      postingDate: input.postingDate ?? null,
      currencyCode: input.currencyCode,
      functionalCurrencyCode: input.functionalCurrencyCode,
      grossAmount: totals.grossAmount,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      netAmount: totals.netAmount,
      originalAmount: totals.netAmount,
      exchangeRate: input.exchangeRate,
      functionalAmount,
      paymentStatus: input.paymentStatus,
      approvalStatus: input.approvalStatus,
      description: input.description,
      sourceChannel: input.sourceChannel,
      idempotencyKey: input.idempotencyKey,
      status: 'DRAFT' as const,
      version: 1,
      createdBy: ctx.userId,
      lines,
    };
  },

  transitionStatus(
    ctx: ServiceContext,
    tx: DomainTransactionRecord,
    nextStatus: TransactionStatus,
    periodStatus: 'OPEN' | 'SOFT_CLOSED' | 'CLOSED',
    options?: TransitionStatusOptions
  ): DomainTransactionRecord {
    if (tx.organizationId !== ctx.organizationId) {
      throw new AppError({
        category: 'AUTHORIZATION',
        code: 'AUTHZ_ORG_MISMATCH',
        userMessage: 'Cannot transition transaction belonging to another organization.',
        technicalDetail: 'Organization mismatch on status transition.',
      });
    }

    if (tx.status === 'POSTED' && nextStatus !== 'VOIDED' && nextStatus !== 'REVERSED') {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_POSTED_IMMUTABLE',
        userMessage: 'Posted transactions are immutable. Create a reversal or adjustment entry instead.',
        technicalDetail: `Attempted transition POSTED -> ${nextStatus} on ${tx.transactionNumber}`,
      });
    }

    if (
      nextStatus === 'APPROVED' ||
      nextStatus === 'POSTED' ||
      nextStatus === 'VOIDED' ||
      nextStatus === 'REVERSED'
    ) {
      assertAuthorized(ctx, 'financial:approve');
    } else {
      assertAuthorized(ctx, 'financial:write');
    }

    if (
      nextStatus === 'APPROVED' &&
      options?.enforceSegregationOfDuties &&
      tx.createdBy &&
      tx.createdBy === ctx.userId
    ) {
      throw new AppError({
        category: 'AUTHORIZATION',
        code: 'AUTHZ_SOD_VIOLATION',
        userMessage:
          'Segregation of duties policy prohibits approving a transaction you created.',
        technicalDetail: `User ${ctx.userId} attempted self-approval of ${tx.transactionNumber}`,
      });
    }

    if (nextStatus === 'POSTED' && periodStatus === 'CLOSED') {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_PERIOD_CLOSED',
        userMessage: 'Cannot post transaction into a CLOSED accounting period.',
        technicalDetail: `Period ${tx.accountingPeriodId} is CLOSED.`,
      });
    }

    const allowed = VALID_TRANSITIONS[tx.status];
    if (!allowed.includes(nextStatus)) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_INVALID_STATUS_TRANSITION',
        userMessage: `Invalid status transition from ${tx.status} to ${nextStatus}.`,
        technicalDetail: `Allowed from ${tx.status}: ${allowed.join(', ')}`,
      });
    }

    logEvent({
      userId: ctx.userId,
      organizationId: ctx.organizationId,
      module: 'financial',
      action: `transaction.transition.${tx.status}_TO_${nextStatus}`,
      resultStatus: 'SUCCESS',
      metadata: {
        transactionId: tx.id,
        transactionNumber: tx.transactionNumber,
        reason: options?.reason ?? null,
      },
    });

    const nextApprovalStatus: ApprovalStatus =
      nextStatus === 'APPROVED' || nextStatus === 'POSTED'
        ? 'APPROVED'
        : nextStatus === 'REJECTED'
          ? 'REJECTED'
          : nextStatus === 'SUBMITTED'
            ? 'PENDING'
            : tx.approvalStatus;

    return {
      ...tx,
      status: nextStatus,
      approvalStatus: nextApprovalStatus,
      approvedBy: nextStatus === 'APPROVED' ? ctx.userId : tx.approvedBy,
      postedBy: nextStatus === 'POSTED' ? ctx.userId : tx.postedBy,
      postedAt: nextStatus === 'POSTED' ? new Date().toISOString() : tx.postedAt,
      postingDate:
        nextStatus === 'POSTED'
          ? options?.postingDate ?? tx.postingDate ?? tx.transactionDate
          : tx.postingDate,
      reversalReason:
        nextStatus === 'REVERSED' ? options?.reason ?? tx.reversalReason ?? null : tx.reversalReason,
      version: tx.version + 1,
      updatedAt: new Date().toISOString(),
    };
  },

  /**
   * Builds a linked Reversal / Adjustment transaction referencing an immutable POSTED transaction.
   */
  createReversalTransaction(
    ctx: ServiceContext,
    postedTx: DomainTransactionRecord,
    params: {
      reversalNumber: string;
      reversalDate: string;
      reason: string;
      periodState: { status: 'OPEN' | 'SOFT_CLOSED' | 'CLOSED'; startDate: string; endDate: string };
      accountingPeriodId?: string;
      adjustmentAmount?: string;
      defaultAccountId: string;
    }
  ) {
    assertAuthorized(ctx, 'financial:approve');

    if (postedTx.organizationId !== ctx.organizationId) {
      throw new AppError({
        category: 'AUTHORIZATION',
        code: 'AUTHZ_ORG_MISMATCH',
        userMessage: 'Cannot reverse a transaction outside the active organization.',
        technicalDetail: `Org mismatch reversing ${postedTx.id}`,
      });
    }

    if (postedTx.status !== 'POSTED') {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_REVERSAL_REQUIRES_POSTED',
        userMessage: 'Only POSTED transactions can have reversal or adjustment entries generated.',
        technicalDetail: `Transaction ${postedTx.transactionNumber} has status ${postedTx.status}`,
      });
    }

    if (!params.reason.trim()) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_REVERSAL_REASON_REQUIRED',
        userMessage: 'An audit reason is required to create a reversal transaction.',
        technicalDetail: 'Empty reversal reason.',
      });
    }

    const amountToUse = params.adjustmentAmount
      ? roundAmount(params.adjustmentAmount)
      : postedTx.netAmount;

    const sourceLines =
      postedTx.lines && postedTx.lines.length > 0 && !params.adjustmentAmount
        ? postedTx.lines.map((l, idx) => ({
            lineNumber: idx + 1,
            accountId: l.accountId,
            costCenterId: l.costCenterId ?? null,
            projectId: l.projectId ?? null,
            unitOfMeasure: l.unitOfMeasure ?? null,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            discountAmount: l.discountAmount,
            taxAmount: l.taxAmount,
            originalLineAmount: l.originalLineAmount,
            description: `Reversal of ${postedTx.transactionNumber}: ${l.description ?? ''}`.trim(),
          }))
        : [
            {
              lineNumber: 1,
              accountId: params.defaultAccountId,
              costCenterId: postedTx.costCenterId ?? null,
              quantity: '1',
              unitPrice: amountToUse,
              discountAmount: '0',
              taxAmount: '0',
              originalLineAmount: amountToUse,
              description: `Adjustment / reversal against ${postedTx.transactionNumber}`,
            },
          ];

    return this.prepareValidatedTransaction(
      ctx,
      {
        organizationId: ctx.organizationId,
        accountingPeriodId: params.accountingPeriodId ?? postedTx.accountingPeriodId,
        branchId: postedTx.branchId ?? null,
        departmentId: postedTx.departmentId ?? null,
        costCenterId: postedTx.costCenterId ?? null,
        projectId: postedTx.projectId ?? null,
        customerId: postedTx.customerId ?? null,
        vendorId: postedTx.vendorId ?? null,
        reversedTransactionId: postedTx.id,
        reversalReason: params.reason.trim(),
        transactionNumber: params.reversalNumber,
        transactionType: 'COST_ADJUSTMENT',
        classificationCode: postedTx.classificationCode,
        transactionDate: params.reversalDate,
        currencyCode: postedTx.currencyCode,
        functionalCurrencyCode: postedTx.functionalCurrencyCode,
        grossAmount: amountToUse,
        discountAmount: '0',
        taxAmount: '0',
        netAmount: amountToUse,
        originalAmount: amountToUse,
        exchangeRate: postedTx.exchangeRate,
        paymentStatus: postedTx.paymentStatus,
        approvalStatus: 'PENDING',
        description: `Reversal/Adjustment for ${postedTx.transactionNumber}: ${params.reason.trim()}`,
        sourceChannel: 'MANUAL',
        idempotencyKey: `rev-${postedTx.id}-${params.reversalNumber}`,
        lines: sourceLines,
      },
      params.periodState
    );
  },

  /**
   * Validates mapped CSV rows row-by-row with duplicate detection & batch traceability.
   */
  validateCsvImportRows(params: {
    ctx: ServiceContext;
    rows: Record<string, string>[];
    mapping: CsvImportMapping;
    periodState: { id: string; status: 'OPEN' | 'SOFT_CLOSED' | 'CLOSED'; startDate: string; endDate: string };
    functionalCurrencyCode: string;
    existingTransactionNumbers: ReadonlySet<string>;
    costCenterCodeMap: ReadonlyMap<string, string>;
    accountCodeMap: ReadonlyMap<string, string>;
    defaultAccountId: string;
    batchId?: string;
    customClassifications?: readonly TransactionClassification[];
  }): CsvImportValidationResult {
    assertAuthorized(params.ctx, 'financial:write');
    const batchId = params.batchId ?? `BATCH-${Date.now()}`;
    const idempotencyKey = `csv-batch-${params.ctx.organizationId}-${batchId}`;

    const seenInBatch = new Set<string>();
    const validTransactions: ReturnType<typeof transactionService.prepareValidatedTransaction>[] = [];
    const errors: CsvImportRowError[] = [];

    params.rows.forEach((rawRow, idx) => {
      const rowNumber = idx + 1;
      const txNum = (rawRow[params.mapping.transactionNumber] ?? '').trim();
      const txDate = (rawRow[params.mapping.transactionDate] ?? '').trim();
      const classRaw = (rawRow[params.mapping.classificationCode] ?? 'OPERATING_EXPENSE').trim();
      const description = (rawRow[params.mapping.description] ?? '').trim();
      const currency = (rawRow[params.mapping.currencyCode] || params.functionalCurrencyCode).trim().toUpperCase();
      const fxRate = (rawRow[params.mapping.exchangeRate] || '1').trim();
      const gross = (rawRow[params.mapping.grossAmount] ?? '').trim();
      const discount = (rawRow[params.mapping.discountAmount] || '0').trim();
      const tax = (rawRow[params.mapping.taxAmount] || '0').trim();
      const ccCode = (rawRow[params.mapping.costCenterCode] ?? '').trim();
      const acctCode = (rawRow[params.mapping.accountCode] ?? '').trim();
      const paymentStatusRaw = (rawRow[params.mapping.paymentStatus] || 'UNPAID').trim().toUpperCase();

      if (!txNum) {
        errors.push({
          rowNumber,
          transactionNumber: '(missing)',
          errorCode: 'VAL_MISSING_TX_NUMBER',
          errorMessage: 'Transaction number is required.',
          rawRow,
        });
        return;
      }

      const normalizedTxNum = txNum.toUpperCase();
      if (params.existingTransactionNumbers.has(normalizedTxNum)) {
        errors.push({
          rowNumber,
          transactionNumber: txNum,
          errorCode: 'VAL_DUPLICATE_LEDGER',
          errorMessage: `Transaction number "${txNum}" already exists in ledger.`,
          rawRow,
        });
        return;
      }

      if (seenInBatch.has(normalizedTxNum)) {
        errors.push({
          rowNumber,
          transactionNumber: txNum,
          errorCode: 'VAL_DUPLICATE_IN_FILE',
          errorMessage: `Duplicate transaction number "${txNum}" detected within CSV batch.`,
          rawRow,
        });
        return;
      }

      if (ccCode && !params.costCenterCodeMap.has(ccCode.toUpperCase())) {
        errors.push({
          rowNumber,
          transactionNumber: txNum,
          errorCode: 'VAL_UNKNOWN_COST_CENTER',
          errorMessage: `Cost center code "${ccCode}" does not exist in organization master data.`,
          rawRow,
        });
        return;
      }

      if (acctCode && !params.accountCodeMap.has(acctCode.toUpperCase())) {
        errors.push({
          rowNumber,
          transactionNumber: txNum,
          errorCode: 'VAL_UNKNOWN_ACCOUNT',
          errorMessage: `Account/COA code "${acctCode}" does not exist in chart of accounts.`,
          rawRow,
        });
        return;
      }

      try {
        const classMeta =
          findTransactionClassification(classRaw, params.customClassifications) ??
          findTransactionClassification(
            classRaw.replace(/\s+/g, '_').toUpperCase(),
            params.customClassifications
          );

        if (!classMeta) {
          throw new AppError({
            category: 'VALIDATION',
            code: 'VAL_UNKNOWN_CLASSIFICATION',
            userMessage: `Unknown transaction classification "${classRaw}".`,
            technicalDetail: `Classification ${classRaw} not found`,
          });
        }

        const netCalc = d(gross).minus(d(discount)).plus(d(tax));
        if (netCalc.lt(0)) {
          throw new AppError({
            category: 'VALIDATION',
            code: 'VAL_NEGATIVE_NET',
            userMessage: 'Discount exceeds gross amount.',
            technicalDetail: `Row ${rowNumber} negative net`,
          });
        }
        const netStr = roundAmount(netCalc);
        const costCenterId = ccCode ? params.costCenterCodeMap.get(ccCode.toUpperCase()) ?? null : null;
        const accountId = acctCode
          ? params.accountCodeMap.get(acctCode.toUpperCase()) ?? params.defaultAccountId
          : params.defaultAccountId;

        const prepared = this.prepareValidatedTransaction(
          params.ctx,
          {
            organizationId: params.ctx.organizationId,
            accountingPeriodId: params.periodState.id,
            costCenterId,
            transactionNumber: txNum,
            transactionType: classMeta.baseTransactionType,
            classificationCode: classMeta.code,
            transactionDate: txDate,
            currencyCode: currency,
            functionalCurrencyCode: params.functionalCurrencyCode,
            grossAmount: gross,
            discountAmount: discount,
            taxAmount: tax,
            netAmount: netStr,
            originalAmount: netStr,
            exchangeRate: fxRate,
            paymentStatus: ['UNPAID', 'PARTIAL', 'PAID', 'OVERDUE'].includes(paymentStatusRaw)
              ? paymentStatusRaw
              : 'UNPAID',
            approvalStatus: 'PENDING',
            description: description || `${classMeta.name} (${txNum})`,
            sourceChannel: 'CSV',
            idempotencyKey: `${batchId}:${txNum}`,
            lines: [
              {
                lineNumber: 1,
                accountId,
                costCenterId,
                quantity: '1',
                unitPrice: gross,
                discountAmount: discount,
                taxAmount: tax,
                originalLineAmount: netStr,
                description: description || classMeta.name,
              },
            ],
          },
          params.periodState,
          params.customClassifications
        );

        seenInBatch.add(normalizedTxNum);
        validTransactions.push(prepared);
      } catch (err) {
        const appErr = err instanceof AppError ? err : null;
        errors.push({
          rowNumber,
          transactionNumber: txNum,
          errorCode: appErr?.code ?? 'VAL_ROW_INVALID',
          errorMessage: appErr?.userMessage ?? (err instanceof Error ? err.message : 'Row validation failed'),
          rawRow,
        });
      }
    });

    return {
      batchId,
      idempotencyKey,
      totalRows: params.rows.length,
      validRowsCount: validTransactions.length,
      errorRowsCount: errors.length,
      validTransactions,
      errors,
    };
  },
};
