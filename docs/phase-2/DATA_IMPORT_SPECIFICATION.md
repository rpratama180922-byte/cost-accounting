# DATA_IMPORT_SPECIFICATION.md

## Pipeline: Source Data -> Validation -> Mapping -> Normalization -> Classification -> Persistence -> Calculation
- **Supported Channels**: `MANUAL`, `CSV`, `EXCEL`, `EXTERNAL_API`, `INTERNAL_API`, `OFFLINE_SYNC`.
- **Staging Tables**: `public.transaction_import_batches` + `public.transaction_import_errors`.
- **Idempotency**: Every import batch enforces `UNIQUE (organization_id, idempotency_key)` to prevent duplicate batch ingestion.
- **Validation Rules**:
  - No direct posting of unvalidated imports (imported transactions enter as `DRAFT` or `SUBMITTED`).
  - Line totals must reconcile to transaction header (`reconcileLinesToTransaction`).
  - Currency must be a registered ISO 4217 code; FX rate must be `> 0`.
  - Transaction date must fall within an `OPEN` or `SOFT_CLOSED` accounting period (`CLOSED` periods rejected).
- **External API Secrets**: `integration_connections` stores `secret_ref` aliases only; actual API credentials are resolved strictly server-side (`process.env` / Vault).
