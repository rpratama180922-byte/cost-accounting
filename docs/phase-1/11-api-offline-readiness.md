# 11 — API Integration & Offline Synchronization Readiness

## 1. API Client & Adapter Pattern (`src/services/integrations/adapter.ts`)
- `apiRequest<TResponse>` standardizes `X-Request-ID` tracing, configurable timeouts (`15000ms` default), bounded retries on transient `NETWORK` errors, response validation callbacks, and `AppError` mapping.
- `ExternalIntegrationAdapter<TInput, TOutput>` marks `requiresServerProxy` explicitly so external credentials never enter browser bundles.

## 2. Hybrid Offline Architecture Policy
- **Permitted Offline Cache**: Reference master data (COA, cost centers, FX snapshots) and draft local outbox entries scoped to the active authenticated organization.
- **Online-Only Mandatory**: Period close, ledger approvals, multi-org RBAC changes, and AI queries.
- **Conflict Resolution Policy**: Blind **Last-Write-Wins (LWW) is prohibited** for financial data. Every `OfflineOutboxEntry` enforces `idempotencyKey`, `baseVersion`, and `conflictStrategy: 'SERVER_VALIDATION_REJECT_ON_STALE'` so stale writes surface explicit reconciliation conflicts in Phase 2–3.

## 3. Phase 2–3 Sync Pipeline Blueprint
```mermaid
flowchart LR
  UI["User Mutation (Offline)"] --> Outbox["IndexedDB Outbox Queue"]
  Outbox -->|Online Detected| Worker["Background Sync Worker"]
  Worker -->|idempotencyKey + baseVersion| API["Supabase Edge / Express API"]
  API -->|Version Match| Ack["Server Ack -> Clear Outbox"]
  API -->|Stale Version| Conflict["Mark CONFLICT -> User Reconciliation"]
```
