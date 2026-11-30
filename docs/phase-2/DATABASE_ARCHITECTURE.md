# DATABASE_ARCHITECTURE.md

## 1. PostgreSQL Source-of-Truth Principles
- **Multi-Tenant Isolation**: Shared-schema relational model anchored by `organization_id` across all tenant-scoped entities, enforced by PostgreSQL Row Level Security (`app_private` helpers).
- **Zero Duplicate Tables**: Reuses Phase 1 tables (`organizations`, `user_profiles`, `roles`, `permissions`, `role_permissions`, `organization_members`, `branches`, `departments`, `cost_centers`, `fx_rates`, `audit_logs`). Note: Phase 1 `fx_rates` fulfills the blueprint `exchange_rates` role and was upgraded via `ALTER COLUMN fx_rate TYPE NUMERIC(24,10)`.
- **Decimal Precision**: Monetary values use `NUMERIC(24,6)`, FX rates use `NUMERIC(24,10)`, and percentages/weights use `NUMERIC(12,6)`. `REAL`/`DOUBLE PRECISION` are prohibited.
- **Immutability & Auditability**: `audit_logs`, `transaction_status_history`, and `calculation_snapshots` are protected by `app_private.prevent_append_only_mutation()`. `POSTED` transactions cannot be altered or deleted directly (`app_private.validate_transaction_integrity()`).
- **JSONB Discipline**: Relational foreign keys govern all core links; `JSONB` is reserved strictly for extensible industry metadata, API mappings, and immutable calculation snapshots.
