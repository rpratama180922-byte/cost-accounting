-- =============================================================================
-- Cost Intelligence OS — Phase 2 Migration 011
-- File: 202611290011_rls_policies_phase2.sql
-- Scope: Enable RLS and enforce strict tenant & permission isolation across
--        all Phase 2 tables using app_private security helpers.
-- =============================================================================

-- 1. Enable RLS on all Phase 2 tables
ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fiscal_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounting_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chart_of_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units_of_measure ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_import_errors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.costing_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_classifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_pools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_pool_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_driver_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_allocation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_allocation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_allocation_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_object_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.standard_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actual_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_variances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.overhead_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_consumption ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.labor_consumption ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.machine_consumption ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_assumptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forecast_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forecast_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenario_assumptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formula_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formula_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formula_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calculation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calculation_run_inputs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calculation_run_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calculation_reconciliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calculation_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_field_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_conflicts ENABLE ROW LEVEL SECURITY;

-- 2. System Reference Catalogs (Read-only to authenticated users)
CREATE POLICY "currencies_select_auth" ON public.currencies FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "costing_methods_select_auth" ON public.costing_methods FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "external_data_sources_select_auth" ON public.external_data_sources FOR SELECT TO authenticated USING (TRUE);

-- 3. Organization Settings & Invitations & Projects
CREATE POLICY "org_settings_select" ON public.organization_settings
  FOR SELECT TO authenticated USING (app_private.is_org_member(organization_id));
CREATE POLICY "org_settings_manage" ON public.organization_settings
  FOR ALL TO authenticated
  USING (app_private.has_org_permission(organization_id, 'org:manage'))
  WITH CHECK (app_private.has_org_permission(organization_id, 'org:manage'));

CREATE POLICY "org_invitations_select" ON public.organization_invitations
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'iam:manage'));
CREATE POLICY "org_invitations_manage" ON public.organization_invitations
  FOR ALL TO authenticated
  USING (app_private.has_org_permission(organization_id, 'iam:manage'))
  WITH CHECK (app_private.has_org_permission(organization_id, 'iam:manage'));

CREATE POLICY "projects_select" ON public.projects
  FOR SELECT TO authenticated USING (deleted_at IS NULL AND app_private.has_org_permission(organization_id, 'master_data:read'));
CREATE POLICY "projects_write" ON public.projects
  FOR ALL TO authenticated
  USING (app_private.has_org_permission(organization_id, 'master_data:write'))
  WITH CHECK (app_private.has_org_permission(organization_id, 'master_data:write'));

-- 4. Financial & Business Master Data (Helper loop via explicit policies)
DO $$
DECLARE
  tbl TEXT;
  master_tables TEXT[] := ARRAY[
    'fiscal_years', 'accounting_periods', 'account_categories', 'chart_of_accounts',
    'account_mappings', 'payment_methods', 'tax_codes',
    'customers', 'vendors', 'employees', 'product_categories', 'service_categories',
    'products', 'services', 'warehouses', 'inventory_items', 'production_lines',
    'machines', 'activities'
  ];
BEGIN
  FOREACH tbl IN ARRAY master_tables LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, ''master_data:read''))',
      tbl || '_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (app_private.has_org_permission(organization_id, ''master_data:write''))',
      tbl || '_insert', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (app_private.has_org_permission(organization_id, ''master_data:write'')) WITH CHECK (app_private.has_org_permission(organization_id, ''master_data:write''))',
      tbl || '_update', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (app_private.has_org_permission(organization_id, ''master_data:write''))',
      tbl || '_delete', tbl
    );
  END LOOP;
END $$;

-- Shared-or-tenant tables (units_of_measure, cost_drivers)
CREATE POLICY "uom_select" ON public.units_of_measure
  FOR SELECT TO authenticated USING (organization_id IS NULL OR app_private.is_org_member(organization_id));
CREATE POLICY "uom_write" ON public.units_of_measure
  FOR ALL TO authenticated
  USING (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'master_data:write'))
  WITH CHECK (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'master_data:write'));

CREATE POLICY "cost_drivers_select" ON public.cost_drivers
  FOR SELECT TO authenticated USING (organization_id IS NULL OR app_private.is_org_member(organization_id));
CREATE POLICY "cost_drivers_write" ON public.cost_drivers
  FOR ALL TO authenticated
  USING (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'costing:calculate'))
  WITH CHECK (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'costing:calculate'));

-- 5. Transactions, Approvals & Status History (Strict Posted Protection)
CREATE POLICY "tx_select" ON public.transactions
  FOR SELECT TO authenticated
  USING (app_private.has_org_permission(organization_id, 'financial:read'));

CREATE POLICY "tx_insert_draft" ON public.transactions
  FOR INSERT TO authenticated
  WITH CHECK (
    app_private.has_org_permission(organization_id, 'financial:write')
    AND status IN ('DRAFT', 'SUBMITTED')
    AND created_by = auth.uid()
  );

CREATE POLICY "tx_update_non_posted" ON public.transactions
  FOR UPDATE TO authenticated
  USING (
    status <> 'POSTED'
    AND (
      app_private.has_org_permission(organization_id, 'financial:write')
      OR app_private.has_org_permission(organization_id, 'financial:approve')
    )
  )
  WITH CHECK (
    (status IN ('DRAFT', 'SUBMITTED', 'CANCELLED') AND app_private.has_org_permission(organization_id, 'financial:write'))
    OR (status IN ('APPROVED', 'POSTED', 'REJECTED', 'VOIDED') AND app_private.has_org_permission(organization_id, 'financial:approve'))
  );

CREATE POLICY "tx_delete_draft_only" ON public.transactions
  FOR DELETE TO authenticated
  USING (status = 'DRAFT' AND app_private.has_org_permission(organization_id, 'financial:write'));

CREATE POLICY "tx_lines_select" ON public.transaction_lines
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'financial:read'));
CREATE POLICY "tx_lines_write" ON public.transaction_lines
  FOR ALL TO authenticated
  USING (app_private.has_org_permission(organization_id, 'financial:write'))
  WITH CHECK (app_private.has_org_permission(organization_id, 'financial:write'));

CREATE POLICY "tx_approvals_select" ON public.transaction_approvals
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'financial:read'));
CREATE POLICY "tx_approvals_insert" ON public.transaction_approvals
  FOR INSERT TO authenticated
  WITH CHECK (approver_user_id = auth.uid() AND app_private.has_org_permission(organization_id, 'financial:approve'));

CREATE POLICY "tx_status_history_select" ON public.transaction_status_history
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'financial:read'));
CREATE POLICY "tx_status_history_insert" ON public.transaction_status_history
  FOR INSERT TO authenticated
  WITH CHECK (changed_by = auth.uid() AND app_private.has_org_permission(organization_id, 'financial:write'));

DO $$
DECLARE
  tbl TEXT;
  fin_tables TEXT[] := ARRAY[
    'transaction_import_batches', 'transaction_import_errors',
    'transaction_attachments', 'transaction_tags', 'payment_records'
  ];
BEGIN
  FOREACH tbl IN ARRAY fin_tables LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, ''financial:read''))',
      tbl || '_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (app_private.has_org_permission(organization_id, ''financial:write'')) WITH CHECK (app_private.has_org_permission(organization_id, ''financial:write''))',
      tbl || '_write', tbl
    );
  END LOOP;
END $$;

-- 6. Cost Accounting Tables
DO $$
DECLARE
  tbl TEXT;
  cost_tables TEXT[] := ARRAY[
    'cost_classifications', 'cost_pools', 'cost_pool_accounts', 'cost_objects',
    'cost_driver_measurements', 'cost_allocation_rules', 'cost_allocation_runs',
    'cost_allocation_details', 'cost_object_costs', 'standard_costs', 'actual_costs',
    'cost_variances', 'overhead_rates', 'production_orders', 'production_order_lines',
    'work_orders', 'material_consumption', 'labor_consumption', 'machine_consumption'
  ];
BEGIN
  FOREACH tbl IN ARRAY cost_tables LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, ''costing:read''))',
      tbl || '_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (app_private.has_org_permission(organization_id, ''costing:calculate'')) WITH CHECK (app_private.has_org_permission(organization_id, ''costing:calculate''))',
      tbl || '_write', tbl
    );
  END LOOP;
END $$;

-- 7. Planning & Budget Tables
DO $$
DECLARE
  tbl TEXT;
  plan_tables TEXT[] := ARRAY[
    'budgets', 'budget_versions', 'budget_lines', 'budget_assumptions',
    'forecast_versions', 'forecast_lines', 'scenarios', 'scenario_assumptions'
  ];
BEGIN
  FOREACH tbl IN ARRAY plan_tables LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, ''planning:read''))',
      tbl || '_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (app_private.has_org_permission(organization_id, ''planning:write'')) WITH CHECK (app_private.has_org_permission(organization_id, ''planning:write''))',
      tbl || '_write', tbl
    );
  END LOOP;
END $$;

-- 8. Formula Registry & Calculation Runs
CREATE POLICY "formula_defs_select" ON public.formula_definitions
  FOR SELECT TO authenticated USING (organization_id IS NULL OR app_private.is_org_member(organization_id));
CREATE POLICY "formula_defs_write" ON public.formula_definitions
  FOR ALL TO authenticated
  USING (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'costing:calculate'))
  WITH CHECK (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'costing:calculate'));

CREATE POLICY "formula_versions_select" ON public.formula_versions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "formula_params_select" ON public.formula_parameters FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "calc_runs_select" ON public.calculation_runs
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'costing:read'));
CREATE POLICY "calc_runs_insert" ON public.calculation_runs
  FOR INSERT TO authenticated WITH CHECK (app_private.has_org_permission(organization_id, 'costing:calculate'));

CREATE POLICY "calc_inputs_select" ON public.calculation_run_inputs
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'costing:read'));
CREATE POLICY "calc_inputs_insert" ON public.calculation_run_inputs
  FOR INSERT TO authenticated WITH CHECK (app_private.has_org_permission(organization_id, 'costing:calculate'));

CREATE POLICY "calc_results_select" ON public.calculation_run_results
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'costing:read'));
CREATE POLICY "calc_results_insert" ON public.calculation_run_results
  FOR INSERT TO authenticated WITH CHECK (app_private.has_org_permission(organization_id, 'costing:calculate'));

CREATE POLICY "calc_recon_select" ON public.calculation_reconciliations
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'costing:read'));
CREATE POLICY "calc_recon_insert" ON public.calculation_reconciliations
  FOR INSERT TO authenticated WITH CHECK (app_private.has_org_permission(organization_id, 'costing:calculate'));

CREATE POLICY "calc_snapshots_select" ON public.calculation_snapshots
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'audit:read') OR app_private.has_org_permission(organization_id, 'costing:read'));
CREATE POLICY "calc_snapshots_insert" ON public.calculation_snapshots
  FOR INSERT TO authenticated WITH CHECK (app_private.has_org_permission(organization_id, 'costing:calculate'));

-- 9. Integrations & Offline Sync
DO $$
DECLARE
  tbl TEXT;
  integ_tables TEXT[] := ARRAY[
    'integration_connections', 'integration_field_mappings',
    'integration_sync_runs', 'integration_sync_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY integ_tables LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, ''integrations:manage''))',
      tbl || '_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (app_private.has_org_permission(organization_id, ''integrations:manage'')) WITH CHECK (app_private.has_org_permission(organization_id, ''integrations:manage''))',
      tbl || '_write', tbl
    );
  END LOOP;
END $$;

CREATE POLICY "sync_ops_select" ON public.sync_operations
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR app_private.has_org_permission(organization_id, 'audit:read'));
CREATE POLICY "sync_ops_insert" ON public.sync_operations
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND app_private.is_org_member(organization_id));

CREATE POLICY "sync_conflicts_select" ON public.sync_conflicts
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'financial:write'));
CREATE POLICY "sync_conflicts_update" ON public.sync_conflicts
  FOR UPDATE TO authenticated
  USING (app_private.has_org_permission(organization_id, 'financial:write'))
  WITH CHECK (app_private.has_org_permission(organization_id, 'financial:write'));
