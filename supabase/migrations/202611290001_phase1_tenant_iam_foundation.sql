-- =============================================================================
-- Cost Intelligence OS — Phase 1 Foundation Migration
-- Migration: 202611290001_phase1_tenant_iam_foundation.sql
-- Scope: Multi-tenant IAM, Organization hierarchy, FX rate foundation, Audit Log
-- Policy: Non-destructive, idempotent seeding, strict RLS with scoped SECURITY DEFINER
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Core Timestamp Trigger Helper
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Organizations (Tenant Root)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  base_currency CHAR(3) NOT NULL DEFAULT 'IDR' CHECK (char_length(base_currency) = 3),
  industry TEXT NOT NULL DEFAULT 'GENERAL',
  scale_tier TEXT NOT NULL DEFAULT 'SME' CHECK (scale_tier IN ('SME', 'ENTERPRISE')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_organizations_active ON public.organizations (is_active) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_organizations_updated_at ON public.organizations;
CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. User Profiles (Linked 1:1 with auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  default_organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  locale TEXT NOT NULL DEFAULT 'id-ID',
  theme_preference TEXT NOT NULL DEFAULT 'dark' CHECK (theme_preference IN ('dark', 'light')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_user_profiles_updated_at ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. RBAC Catalog: Roles, Permissions, Role Permissions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  is_system_role BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

-- -----------------------------------------------------------------------------
-- 5. Organization Members (Tenant Membership + Role Assignment)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organization_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INVITED', 'SUSPENDED')),
  invited_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members (user_id, status);
CREATE INDEX IF NOT EXISTS idx_org_members_org ON public.organization_members (organization_id, status);

DROP TRIGGER IF EXISTS trg_organization_members_updated_at ON public.organization_members;
CREATE TRIGGER trg_organization_members_updated_at
  BEFORE UPDATE ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Organizational Structure: Branches, Departments, Cost Centers
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  currency_code CHAR(3) NOT NULL DEFAULT 'IDR' CHECK (char_length(currency_code) = 3),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_branches_org ON public.branches (organization_id) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_branches_updated_at ON public.branches;
CREATE TRIGGER trg_branches_updated_at
  BEFORE UPDATE ON public.branches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_departments_org ON public.departments (organization_id) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_departments_updated_at ON public.departments;
CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cost_centers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  parent_cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  cost_center_type TEXT NOT NULL DEFAULT 'PRODUCTION' CHECK (
    cost_center_type IN ('PRODUCTION', 'SERVICE', 'ADMINISTRATIVE', 'COMMERCIAL', 'SHARED')
  ),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_cost_centers_org ON public.cost_centers (organization_id) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_cost_centers_updated_at ON public.cost_centers;
CREATE TRIGGER trg_cost_centers_updated_at
  BEFORE UPDATE ON public.cost_centers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. Multi-Currency & FX Rate Governance Foundation
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fx_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  source_currency CHAR(3) NOT NULL CHECK (char_length(source_currency) = 3),
  target_currency CHAR(3) NOT NULL CHECK (char_length(target_currency) = 3),
  fx_rate NUMERIC(20, 8) NOT NULL CHECK (fx_rate > 0),
  rate_date DATE NOT NULL,
  rate_source TEXT NOT NULL,
  rate_type TEXT NOT NULL DEFAULT 'SPOT' CHECK (rate_type IN ('SPOT', 'AVERAGE', 'CLOSING', 'BUDGET')),
  effective_from DATE NOT NULL,
  effective_to DATE,
  created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fx_rates_lookup
  ON public.fx_rates (organization_id, source_currency, target_currency, rate_type, effective_from DESC);

-- -----------------------------------------------------------------------------
-- 8. Immutable Audit Logs
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  request_id TEXT NOT NULL,
  result_status TEXT NOT NULL CHECK (result_status IN ('SUCCESS', 'DENIED', 'FAILED')),
  error_code TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_org_time ON public.audit_logs (organization_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 9. Secure RLS Helper Functions (Scoped SECURITY DEFINER)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_org_permission(target_org_id UUID, perm_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    JOIN public.role_permissions rp ON rp.role_id = om.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'ACTIVE'
      AND p.code = perm_code
  );
$$;

REVOKE ALL ON FUNCTION public.is_org_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_org_member(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.has_org_permission(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_org_permission(UUID, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 10. Row Level Security Policies
-- -----------------------------------------------------------------------------
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fx_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Organizations
CREATE POLICY "org_select_member" ON public.organizations
  FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND public.is_org_member(id));

CREATE POLICY "org_update_admin" ON public.organizations
  FOR UPDATE TO authenticated
  USING (public.has_org_permission(id, 'org:manage'))
  WITH CHECK (public.has_org_permission(id, 'org:manage'));

-- User Profiles
CREATE POLICY "profile_select_self_or_coworker" ON public.user_profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.organization_members om_self
      JOIN public.organization_members om_other ON om_other.organization_id = om_self.organization_id
      WHERE om_self.user_id = auth.uid()
        AND om_self.status = 'ACTIVE'
        AND om_other.user_id = public.user_profiles.id
    )
  );

CREATE POLICY "profile_update_self" ON public.user_profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- RBAC Catalogs (Read-only to authenticated users)
CREATE POLICY "roles_select_auth" ON public.roles FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "permissions_select_auth" ON public.permissions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "role_permissions_select_auth" ON public.role_permissions FOR SELECT TO authenticated USING (TRUE);

-- Organization Members
CREATE POLICY "org_members_select" ON public.organization_members
  FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id));

CREATE POLICY "org_members_insert_iam" ON public.organization_members
  FOR INSERT TO authenticated
  WITH CHECK (public.has_org_permission(organization_id, 'iam:manage'));

CREATE POLICY "org_members_update_iam" ON public.organization_members
  FOR UPDATE TO authenticated
  USING (public.has_org_permission(organization_id, 'iam:manage'))
  WITH CHECK (public.has_org_permission(organization_id, 'iam:manage'));

-- Branches / Departments / Cost Centers
CREATE POLICY "branches_select" ON public.branches
  FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND public.has_org_permission(organization_id, 'master_data:read'));

CREATE POLICY "branches_write" ON public.branches
  FOR ALL TO authenticated
  USING (public.has_org_permission(organization_id, 'master_data:write'))
  WITH CHECK (public.has_org_permission(organization_id, 'master_data:write'));

CREATE POLICY "departments_select" ON public.departments
  FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND public.has_org_permission(organization_id, 'master_data:read'));

CREATE POLICY "departments_write" ON public.departments
  FOR ALL TO authenticated
  USING (public.has_org_permission(organization_id, 'master_data:write'))
  WITH CHECK (public.has_org_permission(organization_id, 'master_data:write'));

CREATE POLICY "cost_centers_select" ON public.cost_centers
  FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND public.has_org_permission(organization_id, 'master_data:read'));

CREATE POLICY "cost_centers_write" ON public.cost_centers
  FOR ALL TO authenticated
  USING (public.has_org_permission(organization_id, 'master_data:write'))
  WITH CHECK (public.has_org_permission(organization_id, 'master_data:write'));

-- FX Rates
CREATE POLICY "fx_rates_select" ON public.fx_rates
  FOR SELECT TO authenticated
  USING (organization_id IS NULL OR public.is_org_member(organization_id));

CREATE POLICY "fx_rates_insert" ON public.fx_rates
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IS NOT NULL AND public.has_org_permission(organization_id, 'financial:write'));

-- Audit Logs (Append-only for authorized actors; read restricted to audit:read)
CREATE POLICY "audit_logs_select" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (organization_id IS NOT NULL AND public.has_org_permission(organization_id, 'audit:read'));

CREATE POLICY "audit_logs_insert_member" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_user_id = auth.uid()
    AND (organization_id IS NULL OR public.is_org_member(organization_id))
  );

-- -----------------------------------------------------------------------------
-- 11. Idempotent Seed: System Roles & Granular Permissions
-- -----------------------------------------------------------------------------
INSERT INTO public.roles (code, name, description, is_system_role) VALUES
  ('SUPER_ADMIN', 'Super Admin', 'Platform-wide governance administrator', TRUE),
  ('ORGANIZATION_OWNER', 'Organization Owner', 'Ultimate tenant owner with full governance and financial authority', TRUE),
  ('ORGANIZATION_ADMIN', 'Organization Admin', 'Tenant administration for users, roles, and integrations', TRUE),
  ('FINANCE_MANAGER', 'Finance Manager', 'Financial control, approvals, and management reporting', TRUE),
  ('COST_ACCOUNTANT', 'Cost Accountant', 'Cost center modeling, allocation rules, and unit economics', TRUE),
  ('FINANCIAL_ANALYST', 'Financial Analyst', 'Forecasting, variance analysis, and BI exploration', TRUE),
  ('DEPARTMENT_MANAGER', 'Department Manager', 'Department-scoped budget and expense oversight', TRUE),
  ('OPERATIONAL_MANAGER', 'Operational Manager', 'Operational cost tracking and resource efficiency', TRUE),
  ('AUDITOR', 'Auditor', 'Read-only access to financial ledgers and immutable audit logs', TRUE),
  ('VIEWER', 'Viewer', 'Read-only executive dashboard visibility', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, module, action, description) VALUES
  ('org:read', 'organization', 'read', 'View organization profile and hierarchy'),
  ('org:manage', 'organization', 'manage', 'Modify organization settings, branches, and policies'),
  ('iam:manage', 'identity', 'manage', 'Invite members and assign RBAC roles'),
  ('master_data:read', 'master_data', 'read', 'View COA, departments, and cost centers'),
  ('master_data:write', 'master_data', 'write', 'Create and update COA, departments, and cost centers'),
  ('financial:read', 'financial', 'read', 'View transactions, revenue, expenses, and reports'),
  ('financial:write', 'financial', 'write', 'Create and edit financial entries and FX rates'),
  ('financial:approve', 'financial', 'approve', 'Approve journal entries, budgets, and period close'),
  ('costing:read', 'costing', 'read', 'View cost structures, allocations, and unit economics'),
  ('costing:calculate', 'costing', 'calculate', 'Execute allocation runs and cost models'),
  ('planning:read', 'planning', 'read', 'View budgets, forecasts, and variance scenarios'),
  ('planning:write', 'planning', 'write', 'Author and adjust budgets and forecasts'),
  ('intelligence:read', 'intelligence', 'read', 'View business and economic intelligence dashboards'),
  ('ai:query', 'ai', 'query', 'Invoke AI analyst and cost detective insights'),
  ('integrations:manage', 'administration', 'integrations', 'Configure API connectors and sync schedules'),
  ('audit:read', 'administration', 'audit', 'Inspect immutable audit logs and calculation lineage')
ON CONFLICT (code) DO NOTHING;
