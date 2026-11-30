-- =============================================================================
-- Cost Intelligence OS — Phase 2 Migration 007
-- File: 202611290007_cost_accounting.sql
-- Scope: 12-dimension Cost Classification, Cost Pools, Drivers, Allocation Rules
--        & Runs, Cost Objects, Job & Process Costing, Standard & Actual Costing
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.costing_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Section 7: 12-Dimension Industry-Agnostic Cost Classification
CREATE TABLE IF NOT EXISTS public.cost_classifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.chart_of_accounts(id) ON DELETE CASCADE,
  cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  rule_name TEXT NOT NULL,
  cost_category TEXT NOT NULL,
  directness TEXT NOT NULL CHECK (directness IN ('DIRECT', 'INDIRECT')),
  cost_behavior TEXT NOT NULL CHECK (cost_behavior IN ('FIXED', 'VARIABLE', 'SEMI_VARIABLE')),
  controllability TEXT NOT NULL CHECK (controllability IN ('CONTROLLABLE', 'UNCONTROLLABLE')),
  product_period_type TEXT NOT NULL CHECK (product_period_type IN ('PRODUCT', 'PERIOD')),
  operating_scope TEXT NOT NULL CHECK (operating_scope IN ('OPERATING', 'NON_OPERATING')),
  recurrence TEXT NOT NULL CHECK (recurrence IN ('RECURRING', 'NON_RECURRING')),
  cash_nature TEXT NOT NULL CHECK (cash_nature IN ('CASH', 'NON_CASH')),
  expenditure_nature TEXT NOT NULL CHECK (expenditure_nature IN ('CAPITAL', 'REVENUE')),
  industry_classification TEXT NOT NULL DEFAULT 'GENERAL',
  fixed_component_ratio NUMERIC(12, 6) CHECK (
    fixed_component_ratio IS NULL OR (fixed_component_ratio >= 0 AND fixed_component_ratio <= 1)
  ),
  priority_order INTEGER NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cost_pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  pool_type TEXT NOT NULL CHECK (pool_type IN ('SERVICE', 'PRODUCTION', 'ACTIVITY', 'OVERHEAD', 'SHARED')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code)
);

CREATE TABLE IF NOT EXISTS public.cost_pool_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cost_pool_id UUID NOT NULL REFERENCES public.cost_pools(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.chart_of_accounts(id) ON DELETE CASCADE,
  weight_percentage NUMERIC(12, 6) NOT NULL DEFAULT 100 CHECK (weight_percentage > 0 AND weight_percentage <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cost_pool_id, account_id)
);

CREATE TABLE IF NOT EXISTS public.cost_drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  uom_id UUID REFERENCES public.units_of_measure(id) ON DELETE SET NULL,
  driver_category TEXT NOT NULL CHECK (
    driver_category IN ('MACHINE_HOURS', 'LABOR_HOURS', 'SETUPS', 'PURCHASE_ORDERS', 'INSPECTIONS', 'DELIVERIES', 'TRANSACTIONS', 'SERVICE_ORDERS', 'CUSTOM')
  ),
  is_system_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cost_drivers_scope
  ON public.cost_drivers (COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), code);

CREATE TABLE IF NOT EXISTS public.cost_objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  object_type TEXT NOT NULL CHECK (
    object_type IN ('PRODUCT', 'SERVICE', 'PROJECT', 'CUSTOMER', 'ORDER', 'PRODUCTION_BATCH', 'DEPARTMENT', 'BUSINESS_UNIT')
  ),
  reference_id UUID,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, object_type, code)
);

CREATE TABLE IF NOT EXISTS public.cost_driver_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  accounting_period_id UUID NOT NULL REFERENCES public.accounting_periods(id) ON DELETE CASCADE,
  cost_driver_id UUID NOT NULL REFERENCES public.cost_drivers(id) ON DELETE RESTRICT,
  cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  cost_object_id UUID REFERENCES public.cost_objects(id) ON DELETE SET NULL,
  driver_quantity NUMERIC(24, 6) NOT NULL CHECK (driver_quantity >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cost_allocation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cost_pool_id UUID NOT NULL REFERENCES public.cost_pools(id) ON DELETE CASCADE,
  cost_driver_id UUID NOT NULL REFERENCES public.cost_drivers(id) ON DELETE RESTRICT,
  allocation_method TEXT NOT NULL CHECK (allocation_method IN ('DIRECT', 'STEP_DOWN', 'RECIPROCAL', 'ABC')),
  step_sequence INTEGER CHECK (step_sequence IS NULL OR step_sequence > 0),
  target_cost_center_ids UUID[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cost_allocation_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  accounting_period_id UUID NOT NULL REFERENCES public.accounting_periods(id) ON DELETE RESTRICT,
  allocation_method TEXT NOT NULL CHECK (allocation_method IN ('DIRECT', 'STEP_DOWN', 'RECIPROCAL', 'ABC')),
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  total_pool_amount NUMERIC(24, 6) NOT NULL CHECK (total_pool_amount >= 0),
  total_allocated_amount NUMERIC(24, 6) NOT NULL CHECK (total_allocated_amount >= 0),
  reconciliation_variance NUMERIC(24, 6) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  executed_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cost_allocation_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  allocation_run_id UUID NOT NULL REFERENCES public.cost_allocation_runs(id) ON DELETE CASCADE,
  source_cost_pool_id UUID NOT NULL REFERENCES public.cost_pools(id) ON DELETE RESTRICT,
  target_cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE RESTRICT,
  target_cost_object_id UUID REFERENCES public.cost_objects(id) ON DELETE RESTRICT,
  driver_quantity NUMERIC(24, 6) NOT NULL CHECK (driver_quantity >= 0),
  allocation_rate NUMERIC(24, 10) NOT NULL CHECK (allocation_rate >= 0),
  allocated_amount NUMERIC(24, 6) NOT NULL CHECK (allocated_amount >= 0),
  step_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cost_object_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  accounting_period_id UUID NOT NULL REFERENCES public.accounting_periods(id) ON DELETE RESTRICT,
  cost_object_id UUID NOT NULL REFERENCES public.cost_objects(id) ON DELETE CASCADE,
  direct_material NUMERIC(24, 6) NOT NULL DEFAULT 0,
  direct_labor NUMERIC(24, 6) NOT NULL DEFAULT 0,
  direct_expenses NUMERIC(24, 6) NOT NULL DEFAULT 0,
  allocated_overhead NUMERIC(24, 6) NOT NULL DEFAULT 0,
  total_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,
  output_units NUMERIC(24, 6) NOT NULL DEFAULT 0 CHECK (output_units >= 0),
  unit_cost NUMERIC(24, 6),
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.standard_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cost_object_id UUID NOT NULL REFERENCES public.cost_objects(id) ON DELETE CASCADE,
  effective_from DATE NOT NULL,
  effective_to DATE,
  version_number INTEGER NOT NULL DEFAULT 1 CHECK (version_number >= 1),
  standard_material_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,
  standard_labor_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,
  standard_overhead_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,
  standard_unit_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, cost_object_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.actual_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  accounting_period_id UUID NOT NULL REFERENCES public.accounting_periods(id) ON DELETE RESTRICT,
  cost_object_id UUID NOT NULL REFERENCES public.cost_objects(id) ON DELETE CASCADE,
  actual_material_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,
  actual_labor_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,
  actual_overhead_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,
  actual_output_units NUMERIC(24, 6) NOT NULL DEFAULT 0 CHECK (actual_output_units >= 0),
  actual_unit_cost NUMERIC(24, 6),
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cost_variances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  accounting_period_id UUID NOT NULL REFERENCES public.accounting_periods(id) ON DELETE RESTRICT,
  cost_object_id UUID NOT NULL REFERENCES public.cost_objects(id) ON DELETE CASCADE,
  variance_type TEXT NOT NULL CHECK (
    variance_type IN (
      'MATERIAL_PRICE',
      'MATERIAL_USAGE',
      'LABOR_RATE',
      'LABOR_EFFICIENCY',
      'VARIABLE_OH_SPENDING',
      'FIXED_OH_SPENDING'
    )
  ),
  variance_amount NUMERIC(24, 6) NOT NULL,
  polarity TEXT NOT NULL CHECK (polarity IN ('FAVORABLE', 'UNFAVORABLE', 'NEUTRAL')),
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.overhead_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cost_pool_id UUID NOT NULL REFERENCES public.cost_pools(id) ON DELETE CASCADE,
  cost_driver_id UUID NOT NULL REFERENCES public.cost_drivers(id) ON DELETE RESTRICT,
  accounting_period_id UUID NOT NULL REFERENCES public.accounting_periods(id) ON DELETE RESTRICT,
  rate_type TEXT NOT NULL CHECK (rate_type IN ('PREDETERMINED', 'ACTUAL')),
  rate_amount NUMERIC(24, 10) NOT NULL CHECK (rate_amount >= 0),
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.production_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE RESTRICT,
  production_line_id UUID REFERENCES public.production_lines(id) ON DELETE SET NULL,
  cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  order_number TEXT NOT NULL,
  costing_method TEXT NOT NULL CHECK (costing_method IN ('JOB', 'PROCESS')),
  process_valuation_method TEXT CHECK (
    process_valuation_method IS NULL OR process_valuation_method IN ('WEIGHTED_AVERAGE', 'FIFO')
  ),
  planned_quantity NUMERIC(24, 6) NOT NULL CHECK (planned_quantity > 0),
  completed_quantity NUMERIC(24, 6) NOT NULL DEFAULT 0 CHECK (completed_quantity >= 0),
  wip_quantity NUMERIC(24, 6) NOT NULL DEFAULT 0 CHECK (wip_quantity >= 0),
  normal_loss_quantity NUMERIC(24, 6) NOT NULL DEFAULT 0 CHECK (normal_loss_quantity >= 0),
  abnormal_loss_quantity NUMERIC(24, 6) NOT NULL DEFAULT 0 CHECK (abnormal_loss_quantity >= 0),
  status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, order_number)
);

CREATE TABLE IF NOT EXISTS public.production_order_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  production_order_id UUID NOT NULL REFERENCES public.production_orders(id) ON DELETE CASCADE,
  inventory_item_id UUID REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
  required_quantity NUMERIC(24, 6) NOT NULL CHECK (required_quantity >= 0),
  issued_quantity NUMERIC(24, 6) NOT NULL DEFAULT 0 CHECK (issued_quantity >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.work_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  production_order_id UUID REFERENCES public.production_orders(id) ON DELETE SET NULL,
  cost_object_id UUID REFERENCES public.cost_objects(id) ON DELETE SET NULL,
  work_order_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, work_order_number)
);

CREATE TABLE IF NOT EXISTS public.material_consumption (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  production_order_id UUID REFERENCES public.production_orders(id) ON DELETE CASCADE,
  work_order_id UUID REFERENCES public.work_orders(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
  quantity NUMERIC(24, 6) NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(24, 6) NOT NULL CHECK (unit_cost >= 0),
  total_cost NUMERIC(24, 6) NOT NULL CHECK (total_cost >= 0),
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  consumed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.labor_consumption (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  production_order_id UUID REFERENCES public.production_orders(id) ON DELETE CASCADE,
  work_order_id UUID REFERENCES public.work_orders(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  hours_worked NUMERIC(24, 6) NOT NULL CHECK (hours_worked > 0),
  hourly_rate NUMERIC(24, 6) NOT NULL CHECK (hourly_rate >= 0),
  total_cost NUMERIC(24, 6) NOT NULL CHECK (total_cost >= 0),
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.machine_consumption (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  production_order_id UUID REFERENCES public.production_orders(id) ON DELETE CASCADE,
  work_order_id UUID REFERENCES public.work_orders(id) ON DELETE CASCADE,
  machine_id UUID NOT NULL REFERENCES public.machines(id) ON DELETE RESTRICT,
  machine_hours NUMERIC(24, 6) NOT NULL CHECK (machine_hours > 0),
  hourly_rate NUMERIC(24, 6) NOT NULL CHECK (hourly_rate >= 0),
  total_cost NUMERIC(24, 6) NOT NULL CHECK (total_cost >= 0),
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
