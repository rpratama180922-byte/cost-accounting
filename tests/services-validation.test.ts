import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { transactionService } from '../src/services/domain/transactionService.ts';
import { syncService } from '../src/services/domain/syncAuditService.ts';
import { costCenterService } from '../src/services/domain/organizationService.ts';
import type { ServiceContext } from '../src/services/domain/schemas.ts';

const financeManagerCtx: ServiceContext = {
  userId: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  roleCode: 'FINANCE_MANAGER',
};

const viewerCtx: ServiceContext = {
  userId: '33333333-3333-4333-8333-333333333333',
  organizationId: '22222222-2222-4222-8222-222222222222',
  roleCode: 'VIEWER',
};

test('Transaction workflow enforces validation, RBAC, period checks, and posted immutability', () => {
  const draft = transactionService.prepareValidatedTransaction(
    financeManagerCtx,
    {
      organizationId: financeManagerCtx.organizationId,
      accountingPeriodId: '44444444-4444-4444-8444-444444444444',
      transactionNumber: 'TRX-2026-0001',
      transactionType: 'EXPENSE',
      transactionDate: '2026-11-15',
      currencyCode: 'USD',
      functionalCurrencyCode: 'IDR',
      originalAmount: '100',
      exchangeRate: '16000',
      description: 'Cloud infrastructure allocation',
      lines: [
        {
          lineNumber: 1,
          accountId: '55555555-5555-4555-8555-555555555555',
          originalLineAmount: '100',
        },
      ],
    },
    { status: 'OPEN', startDate: '2026-11-01', endDate: '2026-11-30' }
  );

  assert.equal(draft.functionalAmount, '1600000.000000');
  assert.equal(draft.status, 'DRAFT');

  // Viewer cannot submit or approve
  assert.throws(
    () =>
      transactionService.transitionStatus(
        viewerCtx,
        { ...draft, id: 'tx-1' },
        'SUBMITTED',
        'OPEN'
      ),
    /lacks financial:write/
  );

  // Valid workflow: DRAFT -> SUBMITTED -> APPROVED -> POSTED
  const submitted = transactionService.transitionStatus(financeManagerCtx, { ...draft, id: 'tx-1' }, 'SUBMITTED', 'OPEN');
  const approved = transactionService.transitionStatus(financeManagerCtx, submitted, 'APPROVED', 'OPEN');
  const posted = transactionService.transitionStatus(financeManagerCtx, approved, 'POSTED', 'OPEN');
  assert.equal(posted.status, 'POSTED');

  // Posted transaction cannot transition back to DRAFT
  assert.throws(
    () => transactionService.transitionStatus(financeManagerCtx, posted, 'DRAFT', 'OPEN'),
    /POSTED -> DRAFT/
  );

  // Closed period blocks draft creation
  assert.throws(
    () =>
      transactionService.prepareValidatedTransaction(
        financeManagerCtx,
        {
          organizationId: financeManagerCtx.organizationId,
          accountingPeriodId: '44444444-4444-4444-8444-444444444444',
          transactionNumber: 'TRX-2026-0002',
          transactionType: 'EXPENSE',
          transactionDate: '2026-11-15',
          currencyCode: 'IDR',
          functionalCurrencyCode: 'IDR',
          originalAmount: '1000',
          exchangeRate: '1',
          description: 'Closed period test',
          lines: [{ lineNumber: 1, accountId: '55555555-5555-4555-8555-555555555555', originalLineAmount: '1000' }],
        },
        { status: 'CLOSED', startDate: '2026-11-01', endDate: '2026-11-30' }
      ),
    /is CLOSED/
  );
});

test('Offline Sync Service rejects stale versions, posted overwrites, closed periods, and deduplicates idempotency', () => {
  const seen = new Set<string>();
  const opPayload = {
    operationId: '66666666-6666-4666-8666-666666666666',
    organizationId: financeManagerCtx.organizationId,
    userId: financeManagerCtx.userId,
    entityType: 'transactions',
    entityId: '77777777-7777-4777-8777-777777777777',
    operationType: 'UPDATE' as const,
    baseVersion: 1,
    payload: { description: 'Offline edit' },
    clientTimestamp: '2026-11-29T10:00:00.000Z',
    idempotencyKey: 'sync-idem-1',
  };

  // Posted immutable conflict
  const postedConflict = syncService.evaluateSyncOperation(
    financeManagerCtx,
    opPayload,
    { entityId: opPayload.entityId, version: 1, status: 'POSTED', periodStatus: 'OPEN' },
    seen
  );
  assert.equal(postedConflict.syncStatus, 'CONFLICT');
  assert.equal(postedConflict.conflictStatus, 'POSTED_IMMUTABLE');

  // Closed period rejection
  const closedReject = syncService.evaluateSyncOperation(
    financeManagerCtx,
    opPayload,
    { entityId: opPayload.entityId, version: 1, status: 'DRAFT', periodStatus: 'CLOSED' },
    seen
  );
  assert.equal(closedReject.syncStatus, 'REJECTED');
  assert.equal(closedReject.conflictStatus, 'CLOSED_PERIOD');

  // Stale version conflict (never LWW)
  const staleConflict = syncService.evaluateSyncOperation(
    financeManagerCtx,
    opPayload,
    { entityId: opPayload.entityId, version: 3, status: 'DRAFT', periodStatus: 'OPEN' },
    seen
  );
  assert.equal(staleConflict.syncStatus, 'CONFLICT');
  assert.equal(staleConflict.conflictStatus, 'STALE_VERSION');

  // Valid ack + idempotent duplicate replay
  const ack = syncService.evaluateSyncOperation(
    financeManagerCtx,
    opPayload,
    { entityId: opPayload.entityId, version: 1, status: 'DRAFT', periodStatus: 'OPEN' },
    seen
  );
  assert.equal(ack.syncStatus, 'ACKED');
  const dup = syncService.evaluateSyncOperation(financeManagerCtx, opPayload, null, seen);
  assert.equal(dup.syncStatus, 'ACKED');

  assert.throws(() => costCenterService.buildCostCenterPayload(viewerCtx, { code: 'CC1', name: 'X', costCenterType: 'PRODUCTION' }), /lacks master_data:write/);
});

test('Every Phase 2 and Phase 3 SQL table has RLS enabled', () => {
  const migrationsDir = path.resolve(process.cwd(), 'supabase/migrations');
  const files = fs.readdirSync(migrationsDir).sort();
  assert.ok(files.length >= 13, 'Expected at least 13 sequential migrations');

  const combinedRlsSql = files
    .filter((f) => f.includes('0011') || Number(f.slice(8, 12)) >= 13)
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
    .join('\n');

  const createdTables: string[] = [];
  for (const file of files) {
    if (file.includes('0001') || file.includes('0011') || file.includes('0012')) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const matches = sql.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/g);
    for (const m of matches) {
      createdTables.push(m[1]);
    }
  }

  assert.ok(createdTables.length > 50, `Expected >50 tables, found ${createdTables.length}`);
  for (const tbl of createdTables) {
    assert.ok(
      combinedRlsSql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`),
      `Missing RLS enablement for table public.${tbl}`
    );
  }
});
