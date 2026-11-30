import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { verifySupabaseConnection, isSupabaseConfigured } from '../src/services/supabase/client.ts';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  TX_ATTACHMENTS_BUCKET,
  buildTransactionAttachmentPath,
  sanitizeStorageFileName,
  validateAttachmentFile,
} from '../src/services/supabase/storageService.ts';
import { transactionLedgerStore } from '../src/services/domain/transactionLedgerStore.ts';
import { ROLE_DEFINITIONS } from '../src/lib/rbac.ts';
import type { RoleCode } from '../src/types/domain.ts';

test('verifySupabaseConnection safely reports unconfigured state without crashing or leaking secrets', async () => {
  if (!isSupabaseConfigured()) {
    const diag = await verifySupabaseConnection();
    assert.equal(diag.configured, false);
    assert.equal(diag.urlValid, false);
    assert.equal(diag.authReachable, false);
    assert.equal(diag.databaseReachable, false);
    assert.equal(diag.storageReachable, null);
    assert.ok(diag.issues.length >= 1);
    assert.match(diag.issues[0] ?? '', /VITE_SUPABASE_URL/);
  }
});

test('Storage attachment sanitizer, path isolation, and MIME/size validator enforce security constraints', () => {
  assert.equal(TX_ATTACHMENTS_BUCKET, 'transaction-attachments');
  assert.equal(MAX_ATTACHMENT_BYTES, 10 * 1024 * 1024);

  const traversed = sanitizeStorageFileName('../../etc/passwd invoice (2026)!!.pdf');
  assert.equal(traversed, 'passwd_invoice__2026___.pdf');

  const sanitized = sanitizeStorageFileName('  Invoice #104 / Nov (2026).pdf  ');
  assert.ok(!sanitized.includes('/'));
  assert.ok(!sanitized.includes('..'));
  assert.ok(sanitized.endsWith('.pdf'));

  const orgId = '22222222-2222-4222-8222-222222222222';
  const txId = '77777777-7777-4777-8777-777777777777';
  const storagePath = buildTransactionAttachmentPath(orgId, txId, '../secret/receipt.png');
  assert.ok(storagePath.startsWith(`${orgId}/transactions/${txId}/`));
  assert.ok(!storagePath.includes('..'));

  // Reject empty file
  const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' });
  assert.throws(() => validateAttachmentFile(emptyFile), /Zero-byte|empty/i);

  // Reject oversized file (> 10 MB)
  const bigFile = {
    name: 'huge.pdf',
    size: MAX_ATTACHMENT_BYTES + 1,
    type: 'application/pdf',
  } as unknown as File;
  assert.throws(() => validateAttachmentFile(bigFile), /File size .* > 10485760|10 MB/i);

  // Reject disallowed executable MIME
  const exeFile = {
    name: 'payload.exe',
    size: 512,
    type: 'application/x-msdownload',
  } as unknown as File;
  assert.throws(() => validateAttachmentFile(exeFile), /Rejected MIME|Unsupported attachment/i);

  // Accept allowed MIME types
  assert.ok(ALLOWED_ATTACHMENT_MIME_TYPES.includes('application/pdf'));
  const validPdf = new File(['%PDF-1.4'], 'receipt.pdf', { type: 'application/pdf' });
  assert.doesNotThrow(() => validateAttachmentFile(validPdf));
});

test('Migration 0015 enforces private bucket, auth profile trigger, atomic onboarding RPC, and all 12 RBAC roles', () => {
  const migrationPath = path.resolve(
    process.cwd(),
    'supabase/migrations/202611290015_supabase_auth_storage_and_onboarding.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');

  // Auto-profile creation trigger
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.handle_new_auth_user\(\)/);
  assert.match(sql, /SECURITY DEFINER/);
  assert.match(sql, /CREATE TRIGGER on_auth_user_created/);
  assert.match(sql, /AFTER INSERT ON auth\.users/);

  // Atomic organization bootstrap RPC restricted strictly to authenticated users
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.bootstrap_tenant_organization\(/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.bootstrap_tenant_organization\(TEXT, TEXT, CHAR, TEXT\) FROM PUBLIC;/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.bootstrap_tenant_organization\(TEXT, TEXT, CHAR, TEXT\) TO authenticated;/);

  // Private storage bucket + tenant RLS policies
  assert.match(sql, /'transaction-attachments'/);
  assert.match(sql, /public\s*=\s*EXCLUDED\.public|FALSE/);
  assert.match(sql, /tx_attachments_storage_select/);
  assert.match(sql, /tx_attachments_storage_insert/);
  assert.match(sql, /tx_attachments_storage_delete/);
  assert.match(sql, /app_private\.has_org_permission/);

  // Every role code defined in src/lib/rbac.ts must be seeded in SQL 0015
  const allRoles = Object.keys(ROLE_DEFINITIONS) as RoleCode[];
  assert.equal(allRoles.length, 12);
  for (const role of allRoles) {
    assert.ok(sql.includes(`'${role}'`), `Missing DB role_permissions seed for ${role}`);
  }
});

test('Offline outbox sync gracefully skips when Supabase env is not configured', async () => {
  if (!isSupabaseConfigured()) {
    const res = await transactionLedgerStore.syncOfflineOutboxToSupabase({
      ctx: {
        userId: '11111111-1111-4111-8111-111111111111',
        organizationId: '22222222-2222-4222-8222-222222222222',
        roleCode: 'FINANCE_MANAGER',
      },
      catalog: {
        mode: 'LOCAL_SANDBOX',
        organizationId: '22222222-2222-4222-8222-222222222222',
        functionalCurrency: 'IDR',
        enforceSegregationOfDuties: true,
        periods: [],
        accounts: [],
        branches: [],
        departments: [],
        costCenters: [],
        projects: [],
        customers: [],
        vendors: [],
        fxRatesToFunctional: { IDR: '1' },
        classifications: [],
      },
    });
    assert.equal(res.synced, 0);
    assert.equal(res.conflicts, 0);
    assert.equal(res.skipped, 0);
  }
});
