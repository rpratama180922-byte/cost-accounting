-- =============================================================================
-- Cost Intelligence OS — Phase 2 Migration 009
-- File: 202611290009_formula_and_calculation.sql
-- Scope: Formula Registry, Versioning, Parameters, Calculation Runs,
--        Inputs, Results, Reconciliations, Immutable Snapshots
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.formula_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  formula_code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'REVENUE_SALES',
      'COST_PROFITABILITY',
      'BREAK_EVEN',
      'WORKING_CAPITAL',
      'COST_VARIANCE',
      'PRODUCTIVITY_OPERATIONS',
      'MULTI_CURRENCY',
      'COST_ALLOCATION'
    )
  ),
  output_unit TEXT NOT NULL,
  currency_behavior TEXT NOT NULL CHECK (
    currency_behavior IN ('MONETARY', 'RATIO_PCT', 'UNIT_RATE', 'COUNT', 'DAYS', 'NONE')
  ),
  is_system_formula BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_formula_definitions_scope
  ON public.formula_definitions (COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), formula_code);

CREATE TABLE IF NOT EXISTS public.formula_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  formula_definition_id UUID NOT NULL REFERENCES public.formula_definitions(id) ON DELETE CASCADE,
  version_tag TEXT NOT NULL,
  expression TEXT NOT NULL,
  effective_date DATE NOT NULL,
  validation_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'DEPRECATED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (formula_definition_id, version_tag)
);

CREATE TABLE IF NOT EXISTS public.formula_parameters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  formula_version_id UUID NOT NULL REFERENCES public.formula_versions(id) ON DELETE CASCADE,
  parameter_name TEXT NOT NULL,
  data_type TEXT NOT NULL CHECK (data_type IN ('DECIMAL', 'INTEGER', 'CURRENCY', 'STRING', 'ARRAY')),
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  constraints_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (formula_version_id, parameter_name)
);

CREATE TABLE IF NOT EXISTS public.calculation_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  accounting_period_id UUID REFERENCES public.accounting_periods(id) ON DELETE RESTRICT,
  calculation_type TEXT NOT NULL,
  formula_version_id UUID REFERENCES public.formula_versions(id) ON DELETE RESTRICT,
  formula_version_tag TEXT NOT NULL,
  fx_version_ref TEXT,
  assumption_version_ref TEXT,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  executed_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  output_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  reconciliation_passed BOOLEAN,
  error_details TEXT,
  UNIQUE (organization_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_calculation_runs_org_time ON public.calculation_runs (organization_id, started_at DESC);

CREATE TABLE IF NOT EXISTS public.calculation_run_inputs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  calculation_run_id UUID NOT NULL REFERENCES public.calculation_runs(id) ON DELETE CASCADE,
  input_key TEXT NOT NULL,
  input_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.calculation_run_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  calculation_run_id UUID NOT NULL REFERENCES public.calculation_runs(id) ON DELETE CASCADE,
  result_key TEXT NOT NULL,
  numeric_value NUMERIC(24, 6),
  currency_code CHAR(3) REFERENCES public.currencies(code) ON DELETE RESTRICT,
  result_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.calculation_reconciliations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  calculation_run_id UUID NOT NULL REFERENCES public.calculation_runs(id) ON DELETE CASCADE,
  check_code TEXT NOT NULL,
  check_description TEXT NOT NULL,
  expected_value NUMERIC(24, 6) NOT NULL,
  actual_value NUMERIC(24, 6) NOT NULL,
  variance_value NUMERIC(24, 6) NOT NULL,
  passed BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.calculation_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  calculation_run_id UUID NOT NULL UNIQUE REFERENCES public.calculation_runs(id) ON DELETE RESTRICT,
  snapshot_hash TEXT NOT NULL,
  snapshot_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_calculation_snapshots_immutable ON public.calculation_snapshots;
CREATE TRIGGER trg_calculation_snapshots_immutable
  BEFORE UPDATE OR DELETE ON public.calculation_snapshots
  FOR EACH ROW EXECUTE FUNCTION app_private.prevent_append_only_mutation();
