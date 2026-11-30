-- =============================================================================
-- Cost Intelligence OS — Phase 2 & Phase 3 Migration 016
-- File: 202611290016_phase2_phase3_planning_bi_ai.sql
-- Scope:
--   Phase 2: Budget extensions, allocations, approvals, forecast runs & accuracy
--   Phase 3: Scenario runs/results, KPI dictionary/results, Industry Benchmarks,
--            Economic Intelligence, Cost Detective & Savings Tracking,
--            Strategic Insights & Actions, Audited AI Analysis Runs
--   All new public tables have strict RLS + tenant permission policies.
-- =============================================================================

-- 1. Non-destructive additive extensions to existing 0008 tables
ALTER TABLE public.budgets
  ADD COLUMN IF NOT EXISTS budget_type TEXT NOT NULL DEFAULT 'OPEX'
    CHECK (budget_type IN (
      'ANNUAL', 'MONTHLY', 'QUARTERLY', 'DEPARTMENT', 'BRANCH', 'PROJECT',
      'PRODUCT', 'COST_CENTER', 'REVENUE', 'OPEX', 'CAPEX', 'LABOR',
      'MATERIAL', 'PRODUCTION', 'MARKETING', 'CASH'
    )),
  ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS assumption_summary TEXT;

ALTER TABLE public.budgets DROP CONSTRAINT IF EXISTS budgets_status_check;
ALTER TABLE public.budgets
  ADD CONSTRAINT budgets_status_check
  CHECK (status IN ('DRAFT', 'SUBMITTED', 'REVIEWED', 'APPROVED', 'REJECTED', 'REVISED', 'LOCKED', 'ARCHIVED'));

ALTER TABLE public.budget_versions
  ADD COLUMN IF NOT EXISTS version_category TEXT NOT NULL DEFAULT 'WORKING'
    CHECK (version_category IN ('ORIGINAL', 'REVISED', 'LATEST_APPROVED', 'WORKING', 'FORECAST_LINKED')),
  ADD COLUMN IF NOT EXISTS planning_method TEXT NOT NULL DEFAULT 'DRIVER_BASED'
    CHECK (planning_method IN ('INCREMENTAL', 'ZERO_BASED', 'DRIVER_BASED', 'ACTIVITY_BASED', 'FLEXIBLE'));

ALTER TABLE public.forecast_versions
  ADD COLUMN IF NOT EXISTS forecast_method TEXT NOT NULL DEFAULT 'DRIVER_BASED'
    CHECK (forecast_method IN (
      'HISTORICAL_AVERAGE', 'MOVING_AVERAGE', 'WEIGHTED_MOVING_AVERAGE',
      'EXPONENTIAL_SMOOTHING', 'LINEAR_TREND', 'SEASONAL',
      'DRIVER_BASED', 'MANAGEMENT_ASSUMPTION', 'SCENARIO_BASED'
    )),
  ADD COLUMN IF NOT EXISTS horizon_months INTEGER NOT NULL DEFAULT 12 CHECK (horizon_months BETWEEN 1 AND 36),
  ADD COLUMN IF NOT EXISTS rolling_window_months INTEGER NOT NULL DEFAULT 12 CHECK (rolling_window_months BETWEEN 3 AND 24),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.scenarios
  ADD COLUMN IF NOT EXISTS base_forecast_version_id UUID REFERENCES public.forecast_versions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'ACTIVE', 'APPROVED', 'ARCHIVED')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.scenarios DROP CONSTRAINT IF EXISTS scenarios_scenario_type_check;
ALTER TABLE public.scenarios
  ADD CONSTRAINT scenarios_scenario_type_check
  CHECK (scenario_type IN ('BASE', 'OPTIMISTIC', 'CONSERVATIVE', 'PESSIMISTIC', 'CUSTOM', 'STRESS_TEST', 'BREAK_EVEN', 'MANAGEMENT_INTERVENTION'));

-- 2. Phase 2: Budget Allocations & Immutable Approvals
CREATE TABLE IF NOT EXISTS public.budget_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  budget_version_id UUID NOT NULL REFERENCES public.budget_versions(id) ON DELETE CASCADE,
  source_pool_name TEXT NOT NULL,
  allocation_basis TEXT NOT NULL CHECK (
    allocation_basis IN (
      'DIRECT', 'PERCENTAGE', 'HEADCOUNT', 'REVENUE_CONTRIBUTION',
      'PRODUCTION_VOLUME', 'MACHINE_HOURS', 'LABOR_HOURS', 'FLOOR_AREA',
      'ACTIVITY_DRIVER', 'CUSTOM_DRIVER'
    )
  ),
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  driver_quantity NUMERIC(24, 6) NOT NULL DEFAULT 0,
  allocation_rate NUMERIC(24, 10) NOT NULL DEFAULT 0,
  allocated_amount NUMERIC(24, 6) NOT NULL,
  pool_total_amount NUMERIC(24, 6) NOT NULL,
  reconciliation_passed BOOLEAN NOT NULL DEFAULT TRUE,
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_budget_allocations_org_ver
  ON public.budget_allocations (organization_id, budget_version_id);

CREATE TABLE IF NOT EXISTS public.budget_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  budget_id UUID NOT NULL REFERENCES public.budgets(id) ON DELETE CASCADE,
  budget_version_id UUID REFERENCES public.budget_versions(id) ON DELETE SET NULL,
  actor_user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL CHECK (
    to_status IN ('DRAFT', 'SUBMITTED', 'REVIEWED', 'APPROVED', 'REJECTED', 'REVISED', 'LOCKED')
  ),
  comments TEXT,
  delegated_from_user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_budget_approvals_immutable ON public.budget_approvals;
CREATE TRIGGER trg_budget_approvals_immutable
  BEFORE UPDATE OR DELETE ON public.budget_approvals
  FOR EACH ROW EXECUTE FUNCTION app_private.prevent_append_only_mutation();

CREATE TABLE IF NOT EXISTS public.forecast_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  forecast_version_id UUID NOT NULL REFERENCES public.forecast_versions(id) ON DELETE CASCADE,
  forecast_method TEXT NOT NULL,
  parameters_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  executed_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('RUNNING', 'COMPLETED', 'FAILED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.forecast_accuracy_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  forecast_version_id UUID NOT NULL REFERENCES public.forecast_versions(id) ON DELETE CASCADE,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('COMPANY', 'ACCOUNT', 'DEPARTMENT', 'COST_CENTER', 'METHOD', 'PERIOD')),
  scope_ref TEXT NOT NULL,
  mae NUMERIC(24, 6) NOT NULL,
  mape NUMERIC(14, 6),
  wape NUMERIC(14, 6),
  bias NUMERIC(24, 6) NOT NULL,
  sample_count INTEGER NOT NULL CHECK (sample_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Phase 3: Scenarios & Simulation Runs
CREATE TABLE IF NOT EXISTS public.scenario_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  scenario_id UUID NOT NULL REFERENCES public.scenarios(id) ON DELETE CASCADE,
  run_mode TEXT NOT NULL DEFAULT 'DETERMINISTIC' CHECK (run_mode IN ('DETERMINISTIC', 'MONTE_CARLO', 'SENSITIVITY')),
  simulation_seed INTEGER,
  iterations INTEGER CHECK (iterations IS NULL OR iterations BETWEEN 100 AND 50000),
  model_version TEXT NOT NULL DEFAULT '1.0.0',
  executed_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.scenario_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  scenario_run_id UUID NOT NULL REFERENCES public.scenario_runs(id) ON DELETE CASCADE,
  metric_code TEXT NOT NULL,
  baseline_value NUMERIC(24, 6) NOT NULL,
  scenario_value NUMERIC(24, 6) NOT NULL,
  impact_delta NUMERIC(24, 6) NOT NULL,
  p10_value NUMERIC(24, 6),
  p50_value NUMERIC(24, 6),
  p90_value NUMERIC(24, 6),
  currency_code CHAR(3) REFERENCES public.currencies(code) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Phase 3: Central KPI Dictionary & Snapshot Results
CREATE TABLE IF NOT EXISTS public.kpi_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  kpi_code TEXT NOT NULL,
  kpi_name TEXT NOT NULL,
  domain_group TEXT NOT NULL CHECK (domain_group IN ('REVENUE', 'COST', 'PROFITABILITY', 'OPERATIONAL', 'WORKING_CAPITAL', 'FINANCIAL_PERFORMANCE')),
  business_definition TEXT NOT NULL,
  formula_expression TEXT NOT NULL,
  data_source TEXT NOT NULL,
  calculation_frequency TEXT NOT NULL DEFAULT 'MONTHLY',
  unit TEXT NOT NULL,
  directionality TEXT NOT NULL CHECK (directionality IN ('HIGHER_IS_BETTER', 'LOWER_IS_BETTER', 'TARGET_BAND')),
  threshold_warning NUMERIC(24, 6),
  threshold_critical NUMERIC(24, 6),
  owner_role TEXT NOT NULL,
  drilldown_route TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_kpi_definitions_scope
  ON public.kpi_definitions (COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), kpi_code);

CREATE TABLE IF NOT EXISTS public.kpi_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  kpi_code TEXT NOT NULL,
  period_label TEXT NOT NULL,
  numeric_value NUMERIC(24, 6),
  unit TEXT NOT NULL,
  status_flag TEXT NOT NULL DEFAULT 'NORMAL' CHECK (status_flag IN ('FAVORABLE', 'NORMAL', 'WARNING', 'CRITICAL', 'UNAVAILABLE')),
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Phase 3: Industry Benchmarks (Strict Metadata & Source Attribution)
CREATE TABLE IF NOT EXISTS public.industry_benchmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  industry TEXT NOT NULL,
  sub_industry TEXT,
  geography TEXT NOT NULL DEFAULT 'Indonesia',
  company_size TEXT NOT NULL DEFAULT 'ALL',
  reporting_period TEXT NOT NULL,
  currency_code CHAR(3) REFERENCES public.currencies(code) ON DELETE RESTRICT,
  metric_code TEXT NOT NULL,
  metric_name TEXT NOT NULL,
  benchmark_value NUMERIC(24, 6) NOT NULL,
  unit TEXT NOT NULL,
  directionality TEXT NOT NULL CHECK (directionality IN ('HIGHER_IS_BETTER', 'LOWER_IS_BETTER')),
  source_name TEXT NOT NULL,
  source_url TEXT,
  publication_date DATE NOT NULL,
  data_quality TEXT NOT NULL CHECK (data_quality IN ('OFFICIAL', 'AUDITED_FILING', 'ASSOCIATION', 'RESEARCH', 'INTERNAL_ANONYMIZED')),
  methodology TEXT NOT NULL,
  sample_size INTEGER,
  limitations TEXT,
  is_internal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Phase 3: Economic Intelligence & Risk Scoring
CREATE TABLE IF NOT EXISTS public.economic_indicators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (
    category IN (
      'INFLATION', 'INTEREST_RATE', 'EXCHANGE_RATE', 'GDP_GROWTH',
      'CONSUMER_SPENDING', 'COMMODITY_PRICE', 'ENERGY_PRICE', 'MINIMUM_WAGE',
      'UNEMPLOYMENT', 'FREIGHT_COST', 'INDUSTRIAL_PRODUCTION', 'TRADE_EXPORT',
      'IMPORT_DATA', 'GOVERNMENT_POLICY', 'TAX_REGULATION', 'INDUSTRY_DEMAND'
    )
  ),
  indicator_code TEXT NOT NULL,
  indicator_name TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Indonesia',
  period_label TEXT NOT NULL,
  current_value NUMERIC(24, 6) NOT NULL,
  previous_value NUMERIC(24, 6) NOT NULL,
  change_rate_pct NUMERIC(14, 6) NOT NULL,
  unit TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_url TEXT,
  published_at DATE NOT NULL,
  limitations TEXT,
  ingestion_mode TEXT NOT NULL DEFAULT 'MANUAL' CHECK (ingestion_mode IN ('API', 'MANUAL', 'CSV')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.company_exposures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  indicator_category TEXT NOT NULL,
  business_exposure TEXT NOT NULL,
  impact_target TEXT NOT NULL CHECK (impact_target IN ('REVENUE', 'MATERIAL_COST', 'LABOR_COST', 'ENERGY_COST', 'LOGISTICS_COST', 'OPEX', 'FINANCE_COST', 'COGS')),
  exposure_amount NUMERIC(24, 6) NOT NULL,
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  sensitivity_factor NUMERIC(14, 6) NOT NULL,
  financial_exposure_score NUMERIC(6, 2) NOT NULL CHECK (financial_exposure_score BETWEEN 1 AND 5),
  operational_dependency_score NUMERIC(6, 2) NOT NULL CHECK (operational_dependency_score BETWEEN 1 AND 5),
  business_sensitivity_score NUMERIC(6, 2) NOT NULL CHECK (business_sensitivity_score BETWEEN 1 AND 5),
  probability_score NUMERIC(6, 2) NOT NULL CHECK (probability_score BETWEEN 1 AND 5),
  duration_score NUMERIC(6, 2) NOT NULL CHECK (duration_score BETWEEN 1 AND 5),
  uncontrollability_score NUMERIC(6, 2) NOT NULL CHECK (uncontrollability_score BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.economic_impact_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  indicator_id UUID NOT NULL REFERENCES public.economic_indicators(id) ON DELETE CASCADE,
  exposure_id UUID NOT NULL REFERENCES public.company_exposures(id) ON DELETE CASCADE,
  estimated_cost_impact NUMERIC(24, 6) NOT NULL,
  estimated_revenue_impact NUMERIC(24, 6) NOT NULL,
  net_financial_impact NUMERIC(24, 6) NOT NULL,
  risk_priority_score NUMERIC(8, 2) NOT NULL,
  impact_horizon TEXT NOT NULL DEFAULT 'FUTURE_ESTIMATE' CHECK (impact_horizon IN ('REALIZED_PAST', 'FUTURE_ESTIMATE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.economic_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  severity TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  source_attribution TEXT NOT NULL,
  is_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Phase 3: Cost Detective & Verified Savings Tracking
CREATE TABLE IF NOT EXISTS public.cost_detections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  detection_category TEXT NOT NULL CHECK (detection_category IN ('COST_ANOMALY', 'COST_INEFFICIENCY', 'COST_LEAKAGE', 'PROFITABILITY_LEAKAGE')),
  detection_type TEXT NOT NULL,
  affected_account_code TEXT,
  cost_center_code TEXT,
  department_name TEXT,
  vendor_or_product TEXT,
  period_label TEXT NOT NULL,
  actual_value NUMERIC(24, 6) NOT NULL,
  reference_value NUMERIC(24, 6) NOT NULL,
  variance_value NUMERIC(24, 6) NOT NULL,
  estimated_financial_impact NUMERIC(24, 6) NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL')),
  detection_method TEXT NOT NULL CHECK (detection_method IN ('THRESHOLD', 'PERIOD_OVER_PERIOD', 'BUDGET_VARIANCE', 'Z_SCORE', 'IQR', 'DUPLICATE_RULE', 'UNIT_ECONOMICS')),
  evidence_summary TEXT NOT NULL,
  possible_root_cause TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'INVESTIGATING', 'ACTION_ASSIGNED', 'RESOLVED', 'DISMISSED')),
  assigned_owner TEXT,
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cost_savings_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  detection_id UUID NOT NULL REFERENCES public.cost_detections(id) ON DELETE CASCADE,
  savings_stage TEXT NOT NULL CHECK (savings_stage IN ('POTENTIAL', 'APPROVED', 'IMPLEMENTED', 'REALIZED')),
  amount NUMERIC(24, 6) NOT NULL,
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  baseline_reference TEXT NOT NULL,
  comparison_period TEXT NOT NULL,
  measurement_methodology TEXT NOT NULL,
  verification_evidence TEXT,
  verified_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Phase 3: Strategic Insights & Action Tracker
CREATE TABLE IF NOT EXISTS public.strategic_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  framework TEXT NOT NULL,
  business_context TEXT NOT NULL,
  observed_issue TEXT NOT NULL,
  supporting_evidence TEXT NOT NULL,
  root_cause TEXT NOT NULL,
  financial_impact NUMERIC(24, 6) NOT NULL,
  strategic_implication TEXT NOT NULL,
  recommended_strategy TEXT NOT NULL,
  priority_score NUMERIC(6, 2) NOT NULL,
  horizon TEXT NOT NULL CHECK (horizon IN ('IMMEDIATE', 'SHORT_TERM', 'MEDIUM_TERM', 'LONG_TERM')),
  complexity TEXT NOT NULL CHECK (complexity IN ('LOW', 'MEDIUM', 'HIGH')),
  expected_benefit TEXT NOT NULL,
  risk_summary TEXT NOT NULL,
  kpi_target TEXT NOT NULL,
  responsible_owner TEXT NOT NULL,
  review_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.strategic_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  insight_id UUID NOT NULL REFERENCES public.strategic_insights(id) ON DELETE CASCADE,
  action_title TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK (
    status IN ('PROPOSED', 'UNDER_REVIEW', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'ON_HOLD')
  ),
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  approved_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Phase 3: Audited Server-Side AI Analysis Runs
CREATE TABLE IF NOT EXISTS public.ai_analysis_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  analysis_module TEXT NOT NULL CHECK (analysis_module IN ('BUDGET_ASSISTANT', 'AI_ANALYST', 'COST_DETECTIVE', 'STRATEGIC_INSIGHT')),
  user_question TEXT NOT NULL,
  model_name TEXT NOT NULL,
  response_json JSONB NOT NULL,
  data_period TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Enable RLS & Enforce Strict Tenant + RBAC Policies on ALL New Tables
ALTER TABLE public.budget_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forecast_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forecast_accuracy_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenario_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenario_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kpi_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_exposures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.economic_impact_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.economic_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_savings_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strategic_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strategic_actions ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
  plan_tables TEXT[] := ARRAY[
    'budget_allocations', 'budget_approvals', 'forecast_runs', 'forecast_accuracy_results',
    'scenario_runs', 'scenario_results'
  ];
  bi_tables TEXT[] := ARRAY[
    'kpi_results', 'company_exposures', 'economic_impact_assessments', 'economic_alerts',
    'cost_detections', 'cost_savings_tracking', 'strategic_insights', 'strategic_actions'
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

  FOREACH tbl IN ARRAY bi_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, ''intelligence:read''))',
      tbl || '_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (app_private.has_org_permission(organization_id, ''planning:write'') OR app_private.has_org_permission(organization_id, ''costing:calculate'')) WITH CHECK (app_private.has_org_permission(organization_id, ''planning:write'') OR app_private.has_org_permission(organization_id, ''costing:calculate''))',
      tbl || '_write', tbl
    );
  END LOOP;
END $$;

ALTER TABLE public.kpi_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "kpi_defs_select" ON public.kpi_definitions
  FOR SELECT TO authenticated USING (organization_id IS NULL OR app_private.is_org_member(organization_id));
CREATE POLICY "kpi_defs_write" ON public.kpi_definitions
  FOR ALL TO authenticated
  USING (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'org:manage'))
  WITH CHECK (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'org:manage'));

ALTER TABLE public.industry_benchmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "benchmarks_select" ON public.industry_benchmarks
  FOR SELECT TO authenticated USING (organization_id IS NULL OR app_private.has_org_permission(organization_id, 'intelligence:read'));
CREATE POLICY "benchmarks_write" ON public.industry_benchmarks
  FOR ALL TO authenticated
  USING (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'master_data:write'))
  WITH CHECK (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'master_data:write'));

ALTER TABLE public.economic_indicators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "econ_indicators_select" ON public.economic_indicators
  FOR SELECT TO authenticated USING (organization_id IS NULL OR app_private.has_org_permission(organization_id, 'intelligence:read'));
CREATE POLICY "econ_indicators_write" ON public.economic_indicators
  FOR ALL TO authenticated
  USING (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'master_data:write'))
  WITH CHECK (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'master_data:write'));

ALTER TABLE public.ai_analysis_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_runs_select" ON public.ai_analysis_runs
  FOR SELECT TO authenticated USING (app_private.has_org_permission(organization_id, 'ai:query'));
CREATE POLICY "ai_runs_insert" ON public.ai_analysis_runs
  FOR INSERT TO authenticated WITH CHECK (app_private.has_org_permission(organization_id, 'ai:query'));
