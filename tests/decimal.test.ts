import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMoney,
  convertCurrencyWithFx,
  createMonetaryAmount,
  divideMoney,
  multiplyMoney,
  subtractMoney,
} from '../src/lib/decimal.ts';

test('avoids IEEE-754 floating-point drift on decimal addition', () => {
  const a = createMonetaryAmount('0.1', 'USD');
  const b = createMonetaryAmount('0.2', 'USD');
  const sum = addMoney(a, b);
  assert.equal(sum.amount, '0.30');
  assert.equal(sum.currency, 'USD');
});

test('prevents combining distinct currencies without FX conversion', () => {
  const idr = createMonetaryAmount('1000000', 'IDR');
  const usd = createMonetaryAmount('100', 'USD');
  assert.throws(() => addMoney(idr, usd), /Currency mismatch/);
  assert.throws(() => subtractMoney(idr, usd), /Currency mismatch/);
});

test('handles IDR zero-decimal rounding and multi-currency FX conversion', () => {
  const idr = createMonetaryAmount('160000000', 'IDR');
  const usd = convertCurrencyWithFx(idr, 'USD', '0.0000625');
  assert.equal(usd.currency, 'USD');
  assert.equal(usd.amount, '10000.00');

  const backToIdr = convertCurrencyWithFx(usd, 'IDR', '16000');
  assert.equal(backToIdr.currency, 'IDR');
  assert.equal(backToIdr.amount, '160000000');
});

test('rejects division by zero and non-positive FX rates', () => {
  const idr = createMonetaryAmount('500000', 'IDR');
  assert.throws(() => divideMoney(idr, '0'), /Division by zero/);
  assert.throws(() => convertCurrencyWithFx(idr, 'USD', '0'), /strictly greater than zero/);
  assert.throws(() => convertCurrencyWithFx(idr, 'USD', '-1'), /strictly greater than zero/);
});

test('performs precise multiplication and subtraction', () => {
  const unitCost = createMonetaryAmount('125.55', 'USD');
  const total = multiplyMoney(unitCost, '12');
  assert.equal(total.amount, '1506.60');
  const remaining = subtractMoney(total, createMonetaryAmount('506.60', 'USD'));
  assert.equal(remaining.amount, '1000.00');
});
