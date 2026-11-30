-- =============================================================================
-- Cost Intelligence OS — Phase 2 Migration 003
-- File: 202611290003_organization_and_access_extensions.sql
-- Scope: Organization settings, invitations, and projects (extending Phase 1 IAM)
-- Note: Reuses Phase 1 tables: organizations, user_profiles, roles, permissions,
--       role_permissions, organization_members, branches, departments, cost_centers
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.organization_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL UNIQUE REFERENCES public.organizations(id) ON DELETE CASCADE,
  fiscal_year_start_month SMALLINT NOT NULL DEFAULT 1 CHECK (fiscal_year_start_month BETWEEN 1 AND 12),
  default_costing_method TEXT NOT NULL DEFAULT 'ACTUAL' CHECK (
    default_costing_method IN ('ACTUAL', 'STANDARD', 'ABC', 'JOB', 'PROCESS')
  ),
  default_fx_rate_type TEXT NOT NULL DEFAULT 'SPOT' CHECK (
    default_fx_rate_type IN ('SPOT', 'AVERAGE', 'CLOSING', 'BUDGET')
  ),
  allow_offline_draft_entry BOOLEAN NOT NULL DEFAULT TRUE,
  require_approval_before_post BOOLEAN NOT NULL DEFAULT TRUE,
  decimal_display_precision SMALLINT NOT NULL DEFAULT 2 CHECK (decimal_display_precision BETWEEN 0 AND 6),
  industry_template_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_organization_settings_updated_at ON public.organization_settings;
CREATE TRIGGER trg_organization_settings_updated_at
  BEFORE UPDATE ON public.organization_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.organization_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED')),
  invited_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, email, status)
);

CREATE INDEX IF NOT EXISTS idx_org_invitations_org ON public.organization_invitations (organization_id, status);

DROP TRIGGER IF EXISTS trg_organization_invitations_updated_at ON public.organization_invitations;
CREATE TRIGGER trg_organization_invitations_updated_at
  BEFORE UPDATE ON public.organization_invitations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  project_type TEXT NOT NULL DEFAULT 'INTERNAL' CHECK (
    project_type IN ('INTERNAL', 'CLIENT', 'CAPEX', 'R_AND_D')
  ),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED')),
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (organization_id, code),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_projects_org ON public.projects (organization_id) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
