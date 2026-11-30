# DATABASE_SCHEMA.md

## Migration Inventory (Sequential)
1. `202611290001_phase1_tenant_iam_foundation.sql` (Phase 1): `organizations`, `user_profiles`, `roles`, `permissions`, `role_permissions`, `organization_members`, `branches`, `departments`, `cost_centers`, `fx_rates`, `audit_logs`.
2. `202611290002_core_extensions_and_app_private.sql`: `app_private` schema, `is_org_member`, `has_org_permission`, `can_access_cost_center`, `prevent_append_only_mutation`.
3. `202611290003_organization_and_access_extensions.sql`: `organization_settings`, `organization_invitations`, `projects`.
4. `202611290004_financial_master_data.sql`: `currencies`, `fiscal_years`, `accounting_periods`, `account_categories`, `chart_of_accounts`, `account_mappings`, `payment_methods`, `tax_codes`, `units_of_measure`.
5. `202611290005_business_master_data.sql`: `customers`, `vendors`, `employees`, `product_categories`, `service_categories`, `products`, `services`, `warehouses`, `inventory_items`, `production_lines`, `machines`, `activities`.
6. `202611290006_transaction_management.sql`: `transaction_import_batches`, `transaction_import_errors`, `transactions`, `transaction_lines`, `transaction_attachments`, `transaction_tags`, `transaction_approvals`, `transaction_status_history`, `payment_records`.
7. `202611290007_cost_accounting.sql`: `costing_methods`, `cost_classifications`, `cost_pools`, `cost_pool_accounts`, `cost_drivers`, `cost_objects`, `cost_driver_measurements`, `cost_allocation_rules`, `cost_allocation_runs`, `cost_allocation_details`, `cost_object_costs`, `standard_costs`, `actual_costs`, `cost_variances`, `overhead_rates`, `production_orders`, `production_order_lines`, `work_orders`, `material_consumption`, `labor_consumption`, `machine_consumption`.
8. `202611290008_budget_and_forecast.sql`: `budgets`, `budget_versions`, `budget_lines`, `budget_assumptions`, `forecast_versions`, `forecast_lines`, `scenarios`, `scenario_assumptions`.
9. `202611290009_formula_and_calculation.sql`: `formula_definitions`, `formula_versions`, `formula_parameters`, `calculation_runs`, `calculation_run_inputs`, `calculation_run_results`, `calculation_reconciliations`, `calculation_snapshots`.
10. `202611290010_integration_and_sync.sql`: `external_data_sources`, `integration_connections`, `integration_field_mappings`, `integration_sync_runs`, `integration_sync_logs`, `sync_operations`, `sync_conflicts`.
11. `202611290011_rls_policies_phase2.sql`: Enables RLS and binds operation-specific policies on all Phase 2 tables.
12. `202611290012_seed_reference_data.sql`: Idempotent seeds for `currencies`, `costing_methods`, `cost_drivers`, and `formula_definitions`.
