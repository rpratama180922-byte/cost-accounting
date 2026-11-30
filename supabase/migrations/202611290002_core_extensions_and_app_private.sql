-- =============================================================================
-- Cost Intelligence OS — Phase 2 Migration 002
-- File: 202611290002_core_extensions_and_app_private.sql
-- Scope: Private security schema (app_private), tenant & cost-center RLS helpers,
--        immutable audit/posted-transaction trigger guards
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS app_private;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO authenticated;

-- -----------------------------------------------------------------------------
-- 1. Membership & Permission Helpers (Scoped SECURITY DEFINER)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_private.is_org_member(target_org_id UUID)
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

CREATE OR REPLACE FUNCTION app_private.has_org_permission(target_org_id UUID, perm_code TEXT)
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

CREATE OR REPLACE FUNCTION app_private.can_access_cost_center(target_cost_center_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.cost_centers cc
    JOIN public.organization_members om ON om.organization_id = cc.organization_id
    WHERE cc.id = target_cost_center_id
      AND cc.deleted_at IS NULL
      AND om.user_id = auth.uid()
      AND om.status = 'ACTIVE'
  );
$$;

REVOKE ALL ON FUNCTION app_private.is_org_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_private.is_org_member(UUID) TO authenticated;

REVOKE ALL ON FUNCTION app_private.has_org_permission(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_private.has_org_permission(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION app_private.can_access_cost_center(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_private.can_access_cost_center(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Immutability Guards for Audit Logs & Posted Transactions
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_private.prevent_append_only_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Records in % are immutable and cannot be updated or deleted.', TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable_update ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable_update
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION app_private.prevent_append_only_mutation();
