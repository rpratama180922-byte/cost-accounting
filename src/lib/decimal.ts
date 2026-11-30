import Decimal from 'decimal.js';
import type { CurrencyCode, MonetaryAmount } from '../types/domain.ts';

// Configure high precision for financial & cost allocation arithmetic
Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

const ZERO_DECIMAL_CURRENCIES = new Set<string>(['IDR', 'JPY', 'KRW', 'VND']);

export function parseDecimal(value: Decimal.Value): Decimal {
  try {
    const d = new Decimal(value);
    if (!d.isFinite()) {
      throw new Error('Monetary value must be finite.');
    }
    return d;
  } catch {
    throw new Error(`Invalid decimal monetary value: "${String(value)}"`);
  }
}

export function getCurrencyScale(currency: CurrencyCode): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase()) ? 0 : 2;
}

export function createMonetaryAmount(value: Decimal.Value, currency: CurrencyCode): MonetaryAmount {
  const normalizedCurrency = currency.trim().toUpperCase();
  if (normalizedCurrency.length !== 3) {
    throw new Error(`Invalid ISO 4217 currency code: "${currency}"`);
  }
  const d = parseDecimal(value);
  return {
    amount: d.toFixed(getCurrencyScale(normalizedCurrency)),
    currency: normalizedCurrency,
  };
}

function assertSameCurrency(a: MonetaryAmount, b: MonetaryAmount): string {
  const curA = a.currency.toUpperCase();
  const curB = b.currency.toUpperCase();
  if (curA !== curB) {
    throw new Error(
      `Currency mismatch: cannot combine ${curA} and ${curB} without documented FX conversion.`
    );
  }
  return curA;
}

export function addMoney(a: MonetaryAmount, b: MonetaryAmount): MonetaryAmount {
  const currency = assertSameCurrency(a, b);
  const sum = parseDecimal(a.amount).plus(parseDecimal(b.amount));
  return {
    amount: sum.toFixed(getCurrencyScale(currency)),
    currency,
  };
}

export function subtractMoney(a: MonetaryAmount, b: MonetaryAmount): MonetaryAmount {
  const currency = assertSameCurrency(a, b);
  const diff = parseDecimal(a.amount).minus(parseDecimal(b.amount));
  return {
    amount: diff.toFixed(getCurrencyScale(currency)),
    currency,
  };
}

export function multiplyMoney(a: MonetaryAmount, factor: Decimal.Value): MonetaryAmount {
  const product = parseDecimal(a.amount).times(parseDecimal(factor));
  return {
    amount: product.toFixed(getCurrencyScale(a.currency)),
    currency: a.currency.toUpperCase(),
  };
}

export function divideMoney(a: MonetaryAmount, divisor: Decimal.Value): MonetaryAmount {
  const div = parseDecimal(divisor);
  if (div.isZero()) {
    throw new Error('Division by zero is not permitted in financial calculations.');
  }
  const quotient = parseDecimal(a.amount).dividedBy(div);
  return {
    amount: quotient.toFixed(getCurrencyScale(a.currency)),
    currency: a.currency.toUpperCase(),
  };
}

export function convertCurrencyWithFx(
  source: MonetaryAmount,
  targetCurrency: CurrencyCode,
  fxRate: Decimal.Value
): MonetaryAmount {
  const rate = parseDecimal(fxRate);
  if (rate.lte(0)) {
    throw new Error('FX rate must be strictly greater than zero.');
  }
  const target = targetCurrency.trim().toUpperCase();
  if (target.length !== 3) {
    throw new Error(`Invalid target ISO 4217 currency code: "${targetCurrency}"`);
  }
  if (source.currency.toUpperCase() === target) {
    return createMonetaryAmount(source.amount, target);
  }
  const converted = parseDecimal(source.amount).times(rate);
  return {
    amount: converted.toFixed(getCurrencyScale(target)),
    currency: target,
  };
}

export function formatMoney(
  money: MonetaryAmount,
  locale: string = 'id-ID'
): string {
  const numeric = Number(money.amount);
  const scale = getCurrencyScale(money.currency);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: money.currency,
    minimumFractionDigits: scale,
    maximumFractionDigits: scale,
  }).format(numeric);
}

export function formatTabularNumber(
  value: Decimal.Value,
  decimals: number = 2,
  locale: string = 'en-US'
): string {
  const d = parseDecimal(value);
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(d.toFixed(decimals)));
}
