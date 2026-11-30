-- =============================================================================
-- Cost Intelligence OS — Phase 3 PRD Governance Alignment Migration 014
-- File: 202611290014_prd_alignment_roles_and_governance.sql
-- Scope:
--   1. Seed CFO_FINANCE_DIRECTOR & DATA_API_MANAGER (12 PRD Section 4.1 roles)
--   2. Map role_permissions cleanly across all 12 roles
--   3. Extend public.cost_classifications with full 11 PRD Section 5.6 axes
--      and allow STEP cost behavior
--   4. Add public.cost_pool_members & public.kpi_definitions with full RLS
-- =============================================================================

-- 1. Seed missing PRD Section 4.1 roles
INSERT INTO public.roles (code, name, description, is_system_role) VALUES
  ('CFO_FINANCE_DIRECTOR', 'CFO / Finance Director', 'Executive finance leadership with approval, reporting, and planning authority', TRUE),
  ('DATA_API_MANAGER', 'Data / API Integration Manager', 'Manages external connectors, CSV imports, sync pipelines, and telemetry', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Grant baseline role_permissions for new roles (idempotent)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'org:read',
  'master_data:read',
  'master_data:write',
  'financial:read',
  'financial:write',
  'financial:approve',
  'costing:read',
  'costing:calculate',
  'planning:read',
  'planning:write',
  'intelligence:read',
  'ai:query',
  'audit:read'
)
WHERE r.code = 'CFO_FINANCE_DIRECTOR'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'org:read',
  'master_data:read',
  'master_data:write',
  'financial:read',
  'financial:write',
  'costing:read',
  'planning:read',
  'integrations:manage',
  'audit:read'
)
WHERE r.code = 'DATA_API_MANAGER'
ON CONFLICT DO NOTHING;

-- 2. Extend public.cost_classifications to full 11 PRD Section 5.6 axes
ALTER TABLE public.cost_classifications
  DROP CONSTRAINT IF EXISTS cost_classifications_cost_behavior_check;

ALTER TABLE public.cost_classifications
  ADD CONSTRAINT cost_classifications_cost_behavior_check
  CHECK (cost_behavior IN ('FIXED', 'VARIABLE', 'SEMI_VARIABLE', 'STEP'));

ALTER TABLE public.cost_classifications
  ADD COLUMN IF NOT EXISTS functional_scope TEXT NOT NULL DEFAULT 'MANUFACTURING'
    CHECK (functional_scope IN ('MANUFACTURING', 'NON_MANUFACTURING')),
  ADD COLUMN IF NOT EXISTS measurement_basis TEXT NOT NULL DEFAULT 'ACTUAL'
    CHECK (measurement_basis IN ('STANDARD', 'ACTUAL')),
  ADD COLUMN IF NOT EXISTS traceability_type TEXT NOT NULL DEFAULT 'TRACEABLE'
    CHECK (traceability_type IN ('TRACEABLE', 'ALLOCATED')),
  ADD COLUMN IF NOT EXISTS decision_relevance TEXT NOT NULL DEFAULT 'RELEVANT'
    CHECK (decision_relevance IN ('RELEVANT', 'IRRELEVANT'));

-- 3. Add public.cost_pool_members (PRD Section 18.2 Cost Pool Member Registry)
CREATE TABLE IF NOT EXISTS public.cost_pool_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cost_pool_id UUID NOT NULL REFERENCES public.cost_pools(id) ON DELETE CASCADE,
  cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.chart_of_accounts(id) ON DELETE CASCADE,
  share_percentage NUMERIC(12, 6) NOT NULL DEFAULT 100 CHECK (share_percentage > 0 AND share_percentage <= 100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cost_pool_members_pool
  ON public.cost_pool_members (organization_id, cost_pool_id);

DROP TRIGGER IF EXISTS trg_cost_pool_members_updated_at ON public.cost_pool_members;
CREATE TRIGGER trg_cost_pool_members_updated_at
  BEFORE UPDATE ON public.cost_pool_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Add public.kpi_definitions (PRD Section 18.2 KPI Dictionary & Polarity Governance)
CREATE TABLE IF NOT EXISTS public.kpi_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  kpi_code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('PROFITABILITY', 'COST_EFFICIENCY', 'LIQUIDITY', 'OPERATIONS', 'GROWTH', 'RISK')
  ),
  formula_code TEXT NOT NULL,
  polarity TEXT NOT NULL CHECK (polarity IN ('HIGHER_BETTER', 'LOWER_BETTER', 'TARGET_RANGE')),
  unit_label TEXT NOT NULL,
  target_value NUMERIC(24, 6),
  warning_threshold NUMERIC(24, 6),
  critical_threshold NUMERIC(24, 6),
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_kpi_definitions_scope
  ON public.kpi_definitions (COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), kpi_code);

DROP TRIGGER IF EXISTS trg_kpi_definitions_updated_at ON public.kpi_definitions;
CREATE TRIGGER trg_kpi_definitions_updated_at
  BEFORE UPDATE ON public.kpi_definitions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Enable RLS & define policies for new tables (Mandatory for Security & Test Suite)
ALTER TABLE public.cost_pool_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kpi_definitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cost_pool_members_select" ON public.cost_pool_members;
CREATE POLICY "cost_pool_members_select" ON public.cost_pool_members
  FOR SELECT TO authenticated
  USING (app_private.has_org_permission(organization_id, 'costing:read'));

DROP POLICY IF EXISTS "cost_pool_members_write" ON public.cost_pool_members;
CREATE POLICY "cost_pool_members_write" ON public.cost_pool_members
  FOR ALL TO authenticated
  USING (app_private.has_org_permission(organization_id, 'costing:calculate'))
  WITH CHECK (app_private.has_org_permission(organization_id, 'costing:calculate'));

DROP POLICY IF EXISTS "kpi_definitions_select" ON public.kpi_definitions;
CREATE POLICY "kpi_definitions_select" ON public.kpi_definitions
  FOR SELECT TO authenticated
  USING (organization_id IS NULL OR app_private.is_org_member(organization_id));

DROP POLICY IF EXISTS "kpi_definitions_write" ON public.kpi_definitions;
CREATE POLICY "kpi_definitions_write" ON public.kpi_definitions
  FOR ALL TO authenticated
  USING (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'org:manage'))
  WITH CHECK (organization_id IS NOT NULL AND app_private.has_org_permission(organization_id, 'org:manage'));

-- Seed baseline PRD KPI definitions
INSERT INTO public.kpi_definitions (organization_id, kpi_code, name, category, formula_code, polarity, unit_label, is_system) VALUES
  (NULL, 'KPI_GROSS_MARGIN_PCT', 'Gross Margin %', 'PROFITABILITY', 'GROSS_MARGIN_PCT', 'HIGHER_BETTER', '%', TRUE),
  (NULL, 'KPI_CONTRIBUTION_MARGIN_PCT', 'Contribution Margin %', 'PROFITABILITY', 'CONTRIBUTION_MARGIN', 'HIGHER_BETTER', '%', TRUE),
  (NULL, 'KPI_COST_RATIO_PCT', 'Total Cost Ratio %', 'COST_EFFICIENCY', 'COST_RATIO_PCT', 'LOWER_BETTER', '%', TRUE),
  (NULL, 'KPI_CCC_DAYS', 'Cash Conversion Cycle', 'LIQUIDITY', 'CASH_CONVERSION_CYCLE', 'LOWER_BETTER', 'DAYS', TRUE),
  (NULL, 'KPI_OEE_PCT', 'Overall Equipment Effectiveness', 'OPERATIONS', 'OEE_PCT', 'HIGHER_BETTER', '%', TRUE),
  (NULL, 'KPI_RISK_PRIORITY_SCORE', 'Financial Risk Priority Score', 'RISK', 'RISK_PRIORITY_SCORE', 'LOWER_BETTER', 'SCORE', TRUE)
ON CONFLICT DO NOTHING;
