import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  STANDARD_TRANSACTION_CLASSIFICATIONS,
  findTransactionClassification,
} from '../src/services/domain/transactionClassifications.ts';
import {
  exportTransactionsToCsv,
  parseCsvMatrix,
  transactionService,
} from '../src/services/domain/transactionService.ts';
import type { ServiceContext } from '../src/services/domain/schemas.ts';

const creatorCtx: ServiceContext = {
  userId: '11111111-1111-4111-8111-111111111101',
  organizationId: '22222222-2222-4222-8222-222222222222',
  roleCode: 'FINANCE_MANAGER',
};

const approverCtx: ServiceContext = {
  userId: '11111111-1111-4111-8111-111111111102',
  organizationId: '22222222-2222-4222-8222-222222222222',
  roleCode: 'FINANCE_MANAGER',
};

const openPeriod = {
  id: '44444444-4444-4444-8444-444444444444',
  status: 'OPEN' as const,
  startDate: '2026-11-01',
  endDate: '2026-11-30',
};

const accountId = '55555555-5555-4555-8555-555555555501';
const ccId = '88888888-8888-4888-8888-888888888801';

test('Sprint 1 provides all 18 extensible Section 4.1 transaction classifications', () => {
  assert.equal(STANDARD_TRANSACTION_CLASSIFICATIONS.length, 18);
  const expectedCodes = [
    'REVENUE',
    'SALES_RETURN',
    'DISCOUNT',
    'DIRECT_MATERIAL_COST',
    'DIRECT_LABOR_COST',
    'MANUFACTURING_OVERHEAD',
    'OPERATING_EXPENSE',
    'ADMINISTRATIVE_EXPENSE',
    'MARKETING_EXPENSE',
    'SELLING_EXPENSE',
    'GENERAL_EXPENSE',
    'FINANCIAL_EXPENSE',
    'TAX',
    'CAPITAL_EXPENDITURE',
    'INVENTORY_PURCHASE',
    'INVENTORY_ADJUSTMENT',
    'OTHER_INCOME',
    'OTHER_EXPENSE',
  ];
  for (const code of expectedCodes) {
    assert.ok(
      findTransactionClassification(code),
      `Missing standard classification ${code}`
    );
  }
});

test('Sprint 1 computes gross - discount + tax = net and FX conversion with decimal precision', () => {
  const prepared = transactionService.prepareValidatedTransaction(
    creatorCtx,
    {
      organizationId: creatorCtx.organizationId,
      accountingPeriodId: openPeriod.id,
      costCenterId: ccId,
      transactionNumber: 'TRX-SP1-001',
      transactionType: 'PURCHASE',
      classificationCode: 'DIRECT_MATERIAL_COST',
      transactionDate: '2026-11-12',
      currencyCode: 'USD',
      functionalCurrencyCode: 'IDR',
      grossAmount: '1000.10',
      discountAmount: '50.05',
      taxAmount: '104.50',
      netAmount: '1054.55',
      originalAmount: '1054.55',
      exchangeRate: '16050.25',
      paymentStatus: 'PARTIAL',
      approvalStatus: 'PENDING',
      description: 'Precision material purchase',
      lines: [
        {
          lineNumber: 1,
          accountId,
          costCenterId: ccId,
          quantity: '10',
          unitPrice: '100.01',
          discountAmount: '50.05',
          taxAmount: '104.50',
          originalLineAmount: '1054.55',
        },
      ],
    },
    openPeriod
  );

  assert.equal(prepared.grossAmount, '1000.100000');
  assert.equal(prepared.discountAmount, '50.050000');
  assert.equal(prepared.taxAmount, '104.500000');
  assert.equal(prepared.netAmount, '1054.550000');
  // 1054.55 * 16050.25 = 16925791.1375
  assert.equal(prepared.functionalAmount, '16925791.137500');
});

test('Sprint 1 enforces Segregation of Duties and creates linked REVERSED entries for POSTED rows', () => {
  const draft = transactionService.prepareValidatedTransaction(
    creatorCtx,
    {
      organizationId: creatorCtx.organizationId,
      accountingPeriodId: openPeriod.id,
      costCenterId: ccId,
      transactionNumber: 'TRX-SP1-002',
      transactionType: 'EXPENSE',
      classificationCode: 'OPERATING_EXPENSE',
      transactionDate: '2026-11-15',
      currencyCode: 'IDR',
      functionalCurrencyCode: 'IDR',
      grossAmount: '5000000',
      discountAmount: '0',
      taxAmount: '0',
      originalAmount: '5000000',
      exchangeRate: '1',
      description: 'Utility invoice',
      lines: [
        {
          lineNumber: 1,
          accountId,
          originalLineAmount: '5000000',
        },
      ],
    },
    openPeriod
  );

  const submitted = transactionService.transitionStatus(
    creatorCtx,
    { ...draft, id: '10000000-0000-4000-8000-000000000099' },
    'SUBMITTED',
    'OPEN'
  );

  // Creator cannot self-approve when enforceSegregationOfDuties is true
  assert.throws(
    () =>
      transactionService.transitionStatus(creatorCtx, submitted, 'APPROVED', 'OPEN', {
        enforceSegregationOfDuties: true,
      }),
    /self-approval/
  );

  // Second authorized approver succeeds and posts
  const approved = transactionService.transitionStatus(approverCtx, submitted, 'APPROVED', 'OPEN', {
    enforceSegregationOfDuties: true,
  });
  const posted = transactionService.transitionStatus(approverCtx, approved, 'POSTED', 'OPEN');
  assert.equal(posted.status, 'POSTED');

  // Reversal creates a linked adjustment draft and marks original POSTED -> REVERSED
  const reversal = transactionService.createReversalTransaction(approverCtx, posted, {
    reversalNumber: 'REV-SP1-002',
    reversalDate: '2026-11-20',
    reason: 'Duplicate vendor billing correction',
    periodState: openPeriod,
    defaultAccountId: accountId,
  });
  assert.equal(reversal.reversedTransactionId, posted.id);
  assert.equal(reversal.status, 'DRAFT');

  const reversedOriginal = transactionService.transitionStatus(approverCtx, posted, 'REVERSED', 'OPEN', {
    reason: 'Reversed via REV-SP1-002',
  });
  assert.equal(reversedOriginal.status, 'REVERSED');
});

test('Sprint 1 CSV parser & batch validator detect duplicates, invalid accounts, and export CSV safely', () => {
  const csvSample = [
    'tx_no,tx_date,type,desc,ccy,fx,gross,disc,tax,cc,acct,pay',
    'TRX-CSV-1,2026-11-10,DIRECT_MATERIAL_COST,"Steel coil, grade A",IDR,1,2000000,100000,209000,CC-MFG-01,5100,UNPAID',
    'TRX-CSV-1,2026-11-11,OPERATING_EXPENSE,Duplicate in batch,IDR,1,500000,0,0,CC-MFG-01,5100,UNPAID',
    'TRX-CSV-2,2026-11-11,OPERATING_EXPENSE,Already in ledger,IDR,1,500000,0,0,CC-MFG-01,5100,UNPAID',
    'TRX-CSV-3,2026-11-11,OPERATING_EXPENSE,Bad CC,IDR,1,500000,0,0,CC-MISSING,5100,UNPAID',
  ].join('\n');

  const parsed = parseCsvMatrix(csvSample);
  assert.equal(parsed.rows.length, 4);
  assert.equal(parsed.rows[0].desc, 'Steel coil, grade A');

  const validation = transactionService.validateCsvImportRows({
    ctx: creatorCtx,
    rows: parsed.rows,
    mapping: {
      transactionNumber: 'tx_no',
      transactionDate: 'tx_date',
      classificationCode: 'type',
      description: 'desc',
      currencyCode: 'ccy',
      exchangeRate: 'fx',
      grossAmount: 'gross',
      discountAmount: 'disc',
      taxAmount: 'tax',
      costCenterCode: 'cc',
      accountCode: 'acct',
      paymentStatus: 'pay',
    },
    periodState: openPeriod,
    functionalCurrencyCode: 'IDR',
    existingTransactionNumbers: new Set(['TRX-CSV-2']),
    costCenterCodeMap: new Map([['CC-MFG-01', ccId]]),
    accountCodeMap: new Map([['5100', accountId]]),
    defaultAccountId: accountId,
    batchId: 'BATCH-TEST-01',
  });

  assert.equal(validation.validRowsCount, 1);
  assert.equal(validation.errorRowsCount, 3);
  assert.equal(validation.errors[0].errorCode, 'VAL_DUPLICATE_IN_FILE');
  assert.equal(validation.errors[1].errorCode, 'VAL_DUPLICATE_LEDGER');
  assert.equal(validation.errors[2].errorCode, 'VAL_UNKNOWN_COST_CENTER');

  const exportedCsv = exportTransactionsToCsv(
    validation.validTransactions.map((t, idx) => ({ ...t, id: `id-${idx}` }))
  );
  assert.ok(exportedCsv.includes('TRX-CSV-1'));
  assert.ok(exportedCsv.includes('"Steel coil, grade A"'));
});

test('Migration 013 defines REVERSED status, SoD check, and granular RLS policies', () => {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/202611290013_sprint1_transaction_extensions.sql'),
    'utf8'
  );
  assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.transaction_classifications'));
  assert.ok(sql.includes('ALTER TABLE public.transaction_classifications ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes("status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'POSTED', 'REJECTED', 'CANCELLED', 'VOIDED', 'REVERSED')"));
  assert.ok(sql.includes('Segregation of duties violation'));
});
