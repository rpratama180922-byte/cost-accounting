import { z } from 'zod';
import { AppError } from '../../lib/errors.ts';
import { hasPermission } from '../../lib/rbac.ts';
import type { PermissionCode, RoleCode } from '../../types/domain.ts';

export interface ServiceContext {
  userId: string;
  organizationId: string;
  roleCode: RoleCode;
}

export function assertAuthorized(ctx: ServiceContext, permission: PermissionCode): void {
  if (!ctx.userId || !ctx.organizationId) {
    throw new AppError({
      category: 'AUTHENTICATION',
      code: 'AUTH_CONTEXT_MISSING',
      userMessage: 'Authenticated user and organization context are required.',
      technicalDetail: 'Missing userId or organizationId in ServiceContext.',
    });
  }
  if (!hasPermission(ctx.roleCode, permission)) {
    throw new AppError({
      category: 'AUTHORIZATION',
      code: 'AUTHZ_PERMISSION_DENIED',
      userMessage: `Permission "${permission}" is required for this operation.`,
      technicalDetail: `Role ${ctx.roleCode} lacks ${permission} in org ${ctx.organizationId}.`,
    });
  }
}

export function validateInput<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new AppError({
      category: 'VALIDATION',
      code: 'VAL_SCHEMA_ERROR',
      userMessage: `Input validation failed: ${details}`,
      technicalDetail: details,
    });
  }
  return result.data;
}

export const DecimalStringSchema = z
  .string()
  .trim()
  .regex(/^-?\d+(\.\d+)?$/, 'Must be a valid decimal numeric string');

export const PositiveDecimalStringSchema = DecimalStringSchema.refine(
  (v) => Number(v) > 0,
  'Value must be strictly greater than zero'
);

export const NonNegativeDecimalStringSchema = DecimalStringSchema.refine(
  (v) => Number(v) >= 0,
  'Value cannot be negative'
);

export const CurrencyCodeSchema = z
  .string()
  .trim()
  .length(3, 'Currency must be a 3-letter ISO 4217 code')
  .transform((s) => s.toUpperCase());

export const TransactionStatusSchema = z.enum([
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'POSTED',
  'REJECTED',
  'CANCELLED',
  'VOIDED',
  'REVERSED',
]);

export const PaymentStatusSchema = z.enum(['UNPAID', 'PARTIAL', 'PAID', 'OVERDUE']);
export const ApprovalStatusSchema = z.enum(['NOT_REQUIRED', 'PENDING', 'APPROVED', 'REJECTED']);

export const TransactionLineInputSchema = z.object({
  lineNumber: z.number().int().positive(),
  accountId: z.string().uuid(),
  costCenterId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  productId: z.string().uuid().nullable().optional(),
  serviceId: z.string().uuid().nullable().optional(),
  taxCodeId: z.string().uuid().nullable().optional(),
  unitOfMeasure: z.string().trim().max(32).nullable().optional(),
  quantity: NonNegativeDecimalStringSchema.default('1'),
  unitPrice: NonNegativeDecimalStringSchema.default('0'),
  discountAmount: NonNegativeDecimalStringSchema.default('0'),
  taxAmount: NonNegativeDecimalStringSchema.default('0'),
  originalLineAmount: NonNegativeDecimalStringSchema,
  costBehaviorOverride: z.enum(['FIXED', 'VARIABLE', 'SEMI_VARIABLE']).nullable().optional(),
  directnessOverride: z.enum(['DIRECT', 'INDIRECT']).nullable().optional(),
  description: z.string().max(500).optional(),
});

export const CreateTransactionInputSchema = z.object({
  organizationId: z.string().uuid(),
  accountingPeriodId: z.string().uuid(),
  branchId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  costCenterId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  customerId: z.string().uuid().nullable().optional(),
  vendorId: z.string().uuid().nullable().optional(),
  transactionNumber: z.string().trim().min(1).max(64),
  transactionType: z.enum([
    'REVENUE',
    'PURCHASE',
    'EXPENSE',
    'PAYROLL',
    'INVENTORY',
    'PRODUCTION',
    'ASSET_ACQUISITION',
    'COST_ADJUSTMENT',
    'JOURNAL_IMPORT',
    'MANUAL_ADJUSTMENT',
  ]),
  classificationCode: z.string().trim().min(2).max(64).optional(),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  postingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  currencyCode: CurrencyCodeSchema,
  functionalCurrencyCode: CurrencyCodeSchema,
  grossAmount: NonNegativeDecimalStringSchema.optional(),
  discountAmount: NonNegativeDecimalStringSchema.default('0'),
  taxAmount: NonNegativeDecimalStringSchema.default('0'),
  netAmount: NonNegativeDecimalStringSchema.optional(),
  originalAmount: NonNegativeDecimalStringSchema,
  exchangeRate: PositiveDecimalStringSchema.default('1'),
  paymentStatus: PaymentStatusSchema.default('UNPAID'),
  approvalStatus: ApprovalStatusSchema.default('PENDING'),
  description: z.string().trim().min(1).max(1000),
  sourceChannel: z
    .enum(['MANUAL', 'CSV', 'EXCEL', 'EXTERNAL_API', 'INTERNAL_API', 'OFFLINE_SYNC'])
    .default('MANUAL'),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
  reversedTransactionId: z.string().uuid().nullable().optional(),
  reversalReason: z.string().trim().max(500).nullable().optional(),
  lines: z.array(TransactionLineInputSchema).min(1),
});

export const SyncOperationInputSchema = z.object({
  operationId: z.string().uuid(),
  organizationId: z.string().uuid(),
  userId: z.string().uuid(),
  entityType: z.string().min(1),
  entityId: z.string().uuid().nullable(),
  operationType: z.enum(['CREATE', 'UPDATE', 'DELETE']),
  baseVersion: z.number().int().positive(),
  payload: z.record(z.string(), z.unknown()),
  clientTimestamp: z.string().datetime(),
  idempotencyKey: z.string().min(1).max(128),
});
