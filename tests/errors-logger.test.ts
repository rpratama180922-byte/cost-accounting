import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidSupabaseUrl } from '../src/app/config/env.ts';
import { AppError, toAppError } from '../src/lib/errors.ts';
import { logEvent, redactSensitiveFields } from '../src/lib/logger.ts';
import { createOutboxEntry } from '../src/services/integrations/adapter.ts';

test('validates Supabase URL strictly as HTTP/HTTPS and rejects placeholders', () => {
  assert.equal(isValidSupabaseUrl(''), false);
  assert.equal(isValidSupabaseUrl('MY_SUPABASE_URL'), false);
  assert.equal(isValidSupabaseUrl('ftp://example.supabase.co'), false);
  assert.equal(isValidSupabaseUrl('https://xyzcompany.supabase.co'), true);
});

test('maps network and authorization errors into user-safe AppError categories', () => {
  const netErr = toAppError(new Error('Network fetch timeout'), 'UNEXPECTED', 'req-1');
  assert.equal(netErr.category, 'NETWORK');
  assert.equal(netErr.requestId, 'req-1');

  const rlsErr = toAppError(new Error('new row violates row-level security policy'), 'DATABASE', 'req-2');
  assert.equal(rlsErr.category, 'AUTHORIZATION');
  assert.equal(rlsErr.code, 'AUTHZ_ACCESS_DENIED');

  const explicit = new AppError({
    category: 'VALIDATION',
    code: 'VAL_NEGATIVE_QTY',
    userMessage: 'Quantity must be positive.',
    technicalDetail: 'qty < 0',
  });
  assert.equal(toAppError(explicit), explicit);
});

test('redacts sensitive credentials and secrets in structured log records', () => {
  const sanitized = redactSensitiveFields({
    userId: 'u1',
    password: 'secret-password',
    nested: {
      accessToken: 'jwt-token',
      serviceRoleKey: 'sr-key',
      safeField: 'visible',
    },
  }) as Record<string, unknown>;

  assert.equal(sanitized.password, '[REDACTED]');
  const nested = sanitized.nested as Record<string, unknown>;
  assert.equal(nested.accessToken, '[REDACTED]');
  assert.equal(nested.serviceRoleKey, '[REDACTED]');
  assert.equal(nested.safeField, 'visible');

  const record = logEvent({
    module: 'identity',
    action: 'login.attempt',
    resultStatus: 'DENIED',
    metadata: { token: 'raw-jwt', attempt: 1 },
  });
  assert.equal(record.level, 'WARN');
  assert.equal(record.metadata?.token, '[REDACTED]');
  assert.equal(record.metadata?.attempt, 1);
});

test('creates offline outbox entries with idempotency key and strict conflict strategy', () => {
  const entry = createOutboxEntry({
    organizationId: 'org-1',
    entityType: 'expense_entry',
    operation: 'CREATE',
    baseVersion: 1,
    payload: { amount: '100000', currency: 'IDR' },
  });

  assert.ok(entry.idempotencyKey.length > 0);
  assert.equal(entry.conflictStrategy, 'SERVER_VALIDATION_REJECT_ON_STALE');
  assert.equal(entry.status, 'PENDING');
  assert.equal(entry.baseVersion, 1);
});
