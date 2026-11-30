# Phase 3 Implementation Plan — Cost Intelligence OS

## 1. Phase 1 & Phase 2 Repository & Migration Verification

Inspection of the codebase confirms the following verified baseline prior to Phase 3 implementation:

- **Framework & Toolchain**: React 19, Vite 8, TypeScript (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`), Tailwind CSS v4, `@supabase/supabase-js`, `decimal.js`, `zod`, `lucide-react`, and Node 22 native test runner (`tsx --test`).
- **Existing SQL Migrations (`supabase/migrations/`)**:
  - `0001_phase1_tenant_iam_foundation.sql`: Multi-tenant IAM, organizations, user profiles, 10 roles, 16 permissions, branches, departments, cost centers, FX rates, immutable `audit_logs`.
  - `0002_core_extensions_and_app_private.sql`: `app_private` security helpers (`is_org_member`, `has_org_permission`, `can_access_cost_center`, `prevent_append_only_mutation`).
  - `0003`–`0010`: Organization settings, financial/business master data (`currencies`, `accounting_periods`, `chart_of_accounts`, `customers`, `vendors`, `products`, `services`, `projects`), transaction management (`transactions`, `transaction_lines`, `transaction_import_batches`, `transaction_import_errors`, `transaction_attachments`, `transaction_approvals`, `transaction_status_history`, `payment_records`), cost accounting, budgets/forecasts, formula registry/calculation runs, and offline sync queue/conflicts.
  - `0011_rls_policies_phase2.sql` & `0012_seed_reference_data.sql`: Row-Level Security across all Phase 2 tables and reference seeds.
- **Existing Calculation & Domain Services (`src/core/calculation/`, `src/services/domain/`)**:
  - `precision.ts`, `reconciler.ts`, `financialFormulas.ts`, `costEngine.ts`, `calculationRunner.ts`, `schemas.ts`, `transactionService.ts`, `syncAuditService.ts`, `organizationService.ts`, `costingAllocationService.ts`.
- **Reusable UI Components (`src/components/ui/`, `src/app/layouts/`)**:
  - `TerminalShell.tsx`, `SurfacePanel`, `Button`, `TextInput`, `SearchInput`, `CurrencyInput`, `SelectInput`, `DataTable`, `Alert`, `TableSkeleton`, `EmptyState`, `ErrorState`, `Modal`.

---

## 2. Schema Compatibility & Non-Destructive Alignment

Master Prompt 03 Section 13 specifies logical table names (`financial_transactions`, `financial_transaction_lines`, `import_batches`, `import_batch_rows`, `approval_logs`, `period_locks`) and additional transaction attributes (`gross_amount`, `discount_amount`, `tax_amount`, `net_amount`, `payment_status`, `approval_status`, `reversal_reason`, `REVERSED` lifecycle state, and 18 configurable transaction classifications).

**Compatibility Decision (Zero Duplicate Tables, Zero Breaking Renames)**:
1. Reuse existing Phase 2 tables `public.transactions`, `public.transaction_lines`, `public.transaction_import_batches`, `public.transaction_import_errors`, `public.transaction_approvals`, `public.transaction_status_history`, and `public.accounting_periods` (`status IN ('OPEN', 'SOFT_CLOSED', 'CLOSED')`).
2. Add sequential non-destructive migration `202611290013_sprint1_transaction_extensions.sql` to:
   - Introduce `public.transaction_classifications` seeded with all 18 standard classifications from Section 4.1 (extensible per `organization_id`).
   - Add missing financial columns (`classification_code`, `gross_amount`, `discount_amount`, `tax_amount`, `net_amount`, `payment_status`, `approval_status`, `reversal_reason`) to `public.transactions` and line-level tax/discount/UoM columns to `public.transaction_lines`.
   - Extend `public.transactions.status` and `app_private.validate_transaction_integrity()` to support `'REVERSED'` alongside `'VOIDED'`, while keeping `POSTED` transactions strictly immutable.
   - Add `enforce_segregation_of_duties` to `public.organization_settings` and enforce non-self-approval when enabled.
   - Apply complete `SELECT`, `INSERT`, `UPDATE`, `DELETE` RLS policies for `transaction_classifications` and update `tx_update_non_posted` to support `'REVERSED'`.

---

## 3. Sprint Roadmap (Phase 3 — Sprints 1 to 8)

| Sprint | Scope | Key Modules & Deliverables |
| --- | --- | --- |
| **Sprint 1 (Active)** | Financial Transaction Foundation | `202611290013` migration + RLS, 18 transaction classifications, Decimal-exact Transaction model & service, CSV Import validator/batching, Reversal/Adjustment workflow, SoD enforcement, `TransactionsPage`, `TransactionEntryDrawer`, `TransactionImportModal`, `TransactionDetailModal`, `tests/sprint1-transactions.test.ts` |
| **Sprint 2** | Cost Classification & Cost Center | Multidimensional cost classification service & UI, Cost center hierarchy & performance KPIs |
| **Sprint 3** | Cost Pool & Cost Driver | Cost pool accounts, flexible driver registry, driver measurement ingestion & history |
| **Sprint 4** | Cost Allocation Engine | Direct, Step-Down, and Reciprocal allocation runners + pool-to-allocated reconciliation workspace |
| **Sprint 5** | Costing Engine | Direct, Absorption (normal capacity), Job Order, Process (Weighted Avg & FIFO), ABC UI & persistence |
| **Sprint 6** | Formula Registry & Calculation Engine | Safe AST/whitelisted formula evaluator, versioning, calculation runs, snapshots, idempotency, stale marking |
| **Sprint 7** | Variance & Multi-Currency | Standard vs Actual variances (material, labor, variable/fixed OH), realized vs unrealized FX gain/loss |
| **Sprint 8** | UI Integration & QA | Cost Analysis Dashboard, calculation drill-down, offline sync reconciliation UI, regression suite |

---

## 4. Sprint 1 File Plan

### Files to Create
- `docs/phase-3/PHASE_3_IMPLEMENTATION_PLAN.md`
- `supabase/migrations/202611290013_sprint1_transaction_extensions.sql`
- `src/services/domain/transactionClassifications.ts`
- `src/services/domain/transactionLedgerStore.ts` (Supabase repository + local sandbox/offline outbox store + CSV parser/exporter)
- `src/modules/financial/TransactionsPage.tsx`
- `src/modules/financial/TransactionEntryDrawer.tsx`
- `src/modules/financial/TransactionImportModal.tsx`
- `src/modules/financial/TransactionDetailModal.tsx`
- `tests/sprint1-transactions.test.ts`

### Files to Modify
- `src/services/domain/schemas.ts` (extend transaction schemas with classification, gross/discount/tax/net, payment/approval status, reversal reason, `'REVERSED'`)
- `src/services/domain/transactionService.ts` (add Decimal gross/discount/tax/net computation, `'REVERSED'` transition, `createReversalTransaction`, Segregation of Duties check, CSV batch validation/duplicate detection)
- `src/components/ui/DataTable.tsx` (add optional sorting & row click callbacks while remaining 100% backwards-compatible)
- `src/app/config/navigation.ts` (mark `transactions` active with Phase 3 Sprint 1 metadata)
- `src/App.tsx` (wire `'transactions'` route to `<TransactionsPage />`)
- `tests/services-validation.test.ts` (update RLS migration verification test to check all migrations `0002`–`0013` across RLS policy files `0011` + `0013`)

---

## 5. Identified Integration Risks & Mitigations

1. **Unconfigured Supabase Runtime Environment**: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are empty in the current preview environment.
   - *Mitigation*: `transactionLedgerStore` executes live Supabase calls when configured and authenticated, and falls back to an explicitly labeled **Offline / Local Sandbox Store** (`localStorage` + `OfflineOutboxEntry` queue) when unconfigured so UI workflows, validation, CSV import, and reversals can be thoroughly exercised without fabricating remote DB responses.
2. **Existing Phase 2 Test Compatibility**: `tests/services-validation.test.ts` expects `transitionStatus` with `financeManagerCtx` alone to transition `SUBMITTED -> APPROVED` when no SoD option is supplied.
   - *Mitigation*: Enforce Segregation of Duties (`createdBy !== approverId`) whenever `enforceSegregationOfDuties` is `true` (defaulting `true` in UI/organization policy and tested explicitly in `tests/sprint1-transactions.test.ts` and database triggers) while preserving default compatibility for existing Phase 2 unit assertions.
3. **Decimal Precision & Currency Rounding**: Standard JS `number` arithmetic introduces binary rounding drift (`0.1 + 0.2 !== 0.3`).
   - *Mitigation*: All line subtotals, discounts, taxes, net amounts, FX conversions, and CSV totals execute via `decimal.js` (`src/core/calculation/precision.ts`) and reconcile via `reconcileLinesToTransaction`.
4. **Posted Transaction Immutability**: Posted records must never be overwritten by edits or offline sync.
   - *Mitigation*: Blocked in UI actions, `transactionService.transitionStatus`, `syncService.evaluateSyncOperation`, PostgreSQL trigger `app_private.validate_transaction_integrity()`, and PostgreSQL RLS `tx_update_non_posted` / `tx_delete_draft_only`.
