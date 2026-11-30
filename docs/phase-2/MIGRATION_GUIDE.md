# MIGRATION_GUIDE.md

## Applying Migrations Sequentially
Apply migrations in strict lexicographical order against your Supabase PostgreSQL instance (`supabase db push` or `psql`):

1. `202611290001_phase1_tenant_iam_foundation.sql`
2. `202611290002_core_extensions_and_app_private.sql`
3. `202611290003_organization_and_access_extensions.sql`
4. `202611290004_financial_master_data.sql`
5. `202611290005_business_master_data.sql`
6. `202611290006_transaction_management.sql`
7. `202611290007_cost_accounting.sql`
8. `202611290008_budget_and_forecast.sql`
9. `202611290009_formula_and_calculation.sql`
10. `202611290010_integration_and_sync.sql`
11. `202611290011_rls_policies_phase2.sql`
12. `202611290012_seed_reference_data.sql`

## Non-Destructive Rules
- Never run `DROP TABLE` or reset production databases.
- `202611290004_financial_master_data.sql` upgrades `public.fx_rates.fx_rate` to `NUMERIC(24,10)` in-place without data loss.
- Seed scripts use `ON CONFLICT DO NOTHING` for safe idempotent re-runs.
