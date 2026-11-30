import Decimal from 'decimal.js';
import { getCurrencyScale, parseDecimal } from '../../lib/decimal.ts';
import type { CurrencyCode } from '../../types/domain.ts';

// Keep 28 significant digits internally and never round intermediate steps prematurely
Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export const INTERNAL_RATE_SCALE = 10;
export const INTERNAL_AMOUNT_SCALE = 6;
export const PERCENTAGE_SCALE = 4;

export function d(value: Decimal.Value): Decimal {
  return parseDecimal(value);
}

export function assertNonNegative(value: Decimal.Value, label: string): Decimal {
  const dec = d(value);
  if (dec.lt(0)) {
    throw new Error(`${label} cannot be negative (received ${dec.toString()}).`);
  }
  return dec;
}

export function assertPositive(value: Decimal.Value, label: string): Decimal {
  const dec = d(value);
  if (dec.lte(0)) {
    throw new Error(`${label} must be strictly greater than zero (received ${dec.toString()}).`);
  }
  return dec;
}

export function sumDecimals(values: readonly Decimal.Value[]): Decimal {
  return values.reduce<Decimal>((acc, val) => acc.plus(d(val)), new Decimal(0));
}

export function safeDivide(
  numerator: Decimal.Value,
  denominator: Decimal.Value,
  denominatorLabel: string = 'Denominator'
): Decimal {
  const den = d(denominator);
  if (den.isZero()) {
    throw new Error(`${denominatorLabel} cannot be zero.`);
  }
  return d(numerator).dividedBy(den);
}

export function roundAmount(value: Decimal.Value, scale: number = INTERNAL_AMOUNT_SCALE): string {
  return d(value).toFixed(scale);
}

export function roundForCurrencyDisplay(value: Decimal.Value, currency: CurrencyCode): string {
  return d(value).toFixed(getCurrencyScale(currency));
}

export function roundPercentage(value: Decimal.Value, scale: number = PERCENTAGE_SCALE): string {
  return d(value).toFixed(scale);
}

export function roundRate(value: Decimal.Value, scale: number = INTERNAL_RATE_SCALE): string {
  return d(value).toFixed(scale);
}
