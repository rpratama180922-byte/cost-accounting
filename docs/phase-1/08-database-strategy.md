# 08 — Database & Supabase Strategy

## 1. Supabase Readiness Audit Findings
- **Environment Configuration**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` placeholders added to `.env.example`. Live values are not yet configured in the preview environment.
- **Client SDK**: `@supabase/supabase-js` installed and wrapped safely in `src/services/supabase/client.ts` with typed `Database` schema (`src/types/database.ts`).
- **Existing Schema & Migrations**: None existed initially. Phase 1 introduces `supabase/migrations/202611290001_phase1_tenant_iam_foundation.sql`.

## 2. Naming & Modeling Conventions
- Tables: `snake_case`, plural (`organizations`, `organization_members`, `cost_centers`).
- Primary keys: `UUID DEFAULT gen_random_uuid()`.
- Foreign keys: `<entity>_id`.
- Tenant reference: `organization_id` on all tenant-owned tables.
- Timestamps: `created_at`, `updated_at` (via `public.set_updated_at()` trigger), and `deleted_at` for soft deletion.
- Monetary & FX fields: `NUMERIC(20, 8)` for FX rates; ISO 4217 `CHAR(3)` for currency codes.

## 3. Phase 1 Foundation Entity Relationship Diagram
```mermaid
erDiagram
  organizations ||--o{ organization_members : "has"
  user_profiles ||--o{ organization_members : "joins"
  roles ||--o{ organization_members : "assigned"
  roles ||--o{ role_permissions : "grants"
  permissions ||--o{ role_permissions : "mapped"
  organizations ||--o{ branches : "owns"
  branches ||--o{ departments : "contains"
  departments ||--o{ cost_centers : "groups"
  organizations ||--o{ fx_rates : "configures"
  organizations ||--o{ audit_logs : "records"
```

## 4. Row Level Security (RLS) Policy Strategy
- RLS is enabled on all 11 Phase 1 tables.
- Helper functions `public.is_org_member(UUID)` and `public.has_org_permission(UUID, TEXT)` use `SECURITY DEFINER` with `SET search_path = public, pg_temp` and `REVOKE ALL FROM PUBLIC`.
- `audit_logs` permits `INSERT` for authenticated members and `SELECT` only for `audit:read` permission holders; `UPDATE` and `DELETE` are omitted to enforce immutability.

## 5. Financial Data Integrity Policy
- No IEEE-754 floating-point math (`src/lib/decimal.ts` enforces `Decimal.js`).
- No cross-currency arithmetic without explicit `convertCurrencyWithFx()`.
- FX governance stores `source_currency`, `target_currency`, `fx_rate`, `rate_date`, `rate_source`, `rate_type`, `effective_from`, and `effective_to`.
