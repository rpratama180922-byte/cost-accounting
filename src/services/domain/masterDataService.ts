import { z } from 'zod';
import { convertCurrencyWithFx, createMonetaryAmount } from '../../lib/decimal.ts';
import { calcFunctionalCurrencyAmount } from '../../core/calculation/formulas/financialFormulas.ts';
import {
  assertAuthorized,
  CurrencyCodeSchema,
  NonNegativeDecimalStringSchema,
  PositiveDecimalStringSchema,
  validateInput,
  type ServiceContext,
} from './schemas.ts';

const CoaAccountSchema = z.object({
  categoryId: z.string().uuid(),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(160),
  accountClass: z.enum([
    'ASSET',
    'LIABILITY',
    'EQUITY',
    'REVENUE',
    'COST_OF_SALES',
    'DIRECT_COST',
    'INDIRECT_COST',
    'OPERATING_EXPENSE',
    'OTHER_INCOME',
    'OTHER_EXPENSE',
  ]),
  currencyCode: CurrencyCodeSchema.optional(),
  isPostable: z.boolean().default(true),
});

const FxRateInputSchema = z.object({
  sourceCurrency: CurrencyCodeSchema,
  targetCurrency: CurrencyCodeSchema,
  fxRate: PositiveDecimalStringSchema,
  rateDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rateSource: z.string().trim().min(1).max(80),
  rateType: z.enum(['SPOT', 'AVERAGE', 'CLOSING', 'BUDGET']).default('SPOT'),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const masterDataService = {
  prepareChartOfAccountRecord(ctx: ServiceContext, rawInput: unknown) {
    assertAuthorized(ctx, 'master_data:write');
    const validated = validateInput(CoaAccountSchema, rawInput);
    return {
      organization_id: ctx.organizationId,
      category_id: validated.categoryId,
      code: validated.code,
      name: validated.name,
      account_class: validated.accountClass,
      currency_code: validated.currencyCode ?? null,
      is_postable: validated.isPostable,
      is_active: true,
    };
  },
};

export const currencyService = {
  prepareFxRateRecord(ctx: ServiceContext, rawInput: unknown) {
    assertAuthorized(ctx, 'financial:write');
    const validated = validateInput(FxRateInputSchema, rawInput);
    if (validated.effectiveTo && validated.effectiveTo < validated.effectiveFrom) {
      throw new Error('FX effectiveTo date cannot precede effectiveFrom date.');
    }
    return {
      organization_id: ctx.organizationId,
      source_currency: validated.sourceCurrency,
      target_currency: validated.targetCurrency,
      fx_rate: validated.fxRate,
      rate_date: validated.rateDate,
      rate_source: validated.rateSource,
      rate_type: validated.rateType,
      effective_from: validated.effectiveFrom,
      effective_to: validated.effectiveTo ?? null,
      created_by: ctx.userId,
    };
  },

  convertAmount(
    ctx: ServiceContext,
    rawInput: {
      amount: string;
      sourceCurrency: string;
      targetCurrency: string;
      fxRate: string;
    }
  ) {
    assertAuthorized(ctx, 'financial:read');
    const validated = validateInput(
      z.object({
        amount: NonNegativeDecimalStringSchema,
        sourceCurrency: CurrencyCodeSchema,
        targetCurrency: CurrencyCodeSchema,
        fxRate: PositiveDecimalStringSchema,
      }),
      rawInput
    );

    const src = createMonetaryAmount(validated.amount, validated.sourceCurrency);
    const converted = convertCurrencyWithFx(src, validated.targetCurrency, validated.fxRate);
    const functional = calcFunctionalCurrencyAmount({
      originalAmount: validated.amount,
      originalCurrency: validated.sourceCurrency,
      fxRate: validated.fxRate,
      functionalCurrency: validated.targetCurrency,
    });
    return { converted, functional };
  },
};
