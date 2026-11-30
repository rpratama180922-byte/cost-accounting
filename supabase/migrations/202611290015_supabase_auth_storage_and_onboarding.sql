-- =============================================================================
-- Cost Intelligence OS — Phase 3 Migration 015
-- File: 202611290015_supabase_auth_storage_and_onboarding.sql
-- Scope:
--   1. Complete idempotent RBAC role_permissions matrix for all 12 PRD roles
--   2. Auth -> user_profiles automatic trigger on signup + self-insert policy
--   3. Atomic tenant onboarding RPC (bootstrap_tenant_organization)
--   4. Private Supabase Storage bucket 'transaction-attachments' + strict RLS
--   5. transaction_attachments bucket_id & checksum metadata columns
-- =============================================================================

-- 1. Seed full role_permissions matrix for all 12 roles (mirrors src/lib/rbac.ts)
WITH matrix(role_code, perm_code) AS (
  VALUES
    -- SUPER_ADMIN & ORGANIZATION_OWNER: all 16 permissions
    ('SUPER_ADMIN', 'org:read'), ('SUPER_ADMIN', 'org:manage'), ('SUPER_ADMIN', 'iam:manage'),
    ('SUPER_ADMIN', 'master_data:read'), ('SUPER_ADMIN', 'master_data:write'),
    ('SUPER_ADMIN', 'financial:read'), ('SUPER_ADMIN', 'financial:write'), ('SUPER_ADMIN', 'financial:approve'),
    ('SUPER_ADMIN', 'costing:read'), ('SUPER_ADMIN', 'costing:calculate'),
    ('SUPER_ADMIN', 'planning:read'), ('SUPER_ADMIN', 'planning:write'),
    ('SUPER_ADMIN', 'intelligence:read'), ('SUPER_ADMIN', 'ai:query'),
    ('SUPER_ADMIN', 'integrations:manage'), ('SUPER_ADMIN', 'audit:read'),

    ('ORGANIZATION_OWNER', 'org:read'), ('ORGANIZATION_OWNER', 'org:manage'), ('ORGANIZATION_OWNER', 'iam:manage'),
    ('ORGANIZATION_OWNER', 'master_data:read'), ('ORGANIZATION_OWNER', 'master_data:write'),
    ('ORGANIZATION_OWNER', 'financial:read'), ('ORGANIZATION_OWNER', 'financial:write'), ('ORGANIZATION_OWNER', 'financial:approve'),
    ('ORGANIZATION_OWNER', 'costing:read'), ('ORGANIZATION_OWNER', 'costing:calculate'),
    ('ORGANIZATION_OWNER', 'planning:read'), ('ORGANIZATION_OWNER', 'planning:write'),
    ('ORGANIZATION_OWNER', 'intelligence:read'), ('ORGANIZATION_OWNER', 'ai:query'),
    ('ORGANIZATION_OWNER', 'integrations:manage'), ('ORGANIZATION_OWNER', 'audit:read'),

    -- ORGANIZATION_ADMIN
    ('ORGANIZATION_ADMIN', 'org:read'), ('ORGANIZATION_ADMIN', 'org:manage'), ('ORGANIZATION_ADMIN', 'iam:manage'),
    ('ORGANIZATION_ADMIN', 'master_data:read'), ('ORGANIZATION_ADMIN', 'master_data:write'),
    ('ORGANIZATION_ADMIN', 'integrations:manage'), ('ORGANIZATION_ADMIN', 'audit:read'),

    -- FINANCE_MANAGER
    ('FINANCE_MANAGER', 'org:read'), ('FINANCE_MANAGER', 'master_data:read'), ('FINANCE_MANAGER', 'master_data:write'),
    ('FINANCE_MANAGER', 'financial:read'), ('FINANCE_MANAGER', 'financial:write'), ('FINANCE_MANAGER', 'financial:approve'),
    ('FINANCE_MANAGER', 'costing:read'), ('FINANCE_MANAGER', 'costing:calculate'),
    ('FINANCE_MANAGER', 'planning:read'), ('FINANCE_MANAGER', 'planning:write'),
    ('FINANCE_MANAGER', 'intelligence:read'), ('FINANCE_MANAGER', 'ai:query'), ('FINANCE_MANAGER', 'audit:read'),

    -- COST_ACCOUNTANT
    ('COST_ACCOUNTANT', 'org:read'), ('COST_ACCOUNTANT', 'master_data:read'), ('COST_ACCOUNTANT', 'master_data:write'),
    ('COST_ACCOUNTANT', 'financial:read'), ('COST_ACCOUNTANT', 'financial:write'),
    ('COST_ACCOUNTANT', 'costing:read'), ('COST_ACCOUNTANT', 'costing:calculate'),
    ('COST_ACCOUNTANT', 'planning:read'), ('COST_ACCOUNTANT', 'intelligence:read'), ('COST_ACCOUNTANT', 'ai:query'),

    -- FINANCIAL_ANALYST
    ('FINANCIAL_ANALYST', 'org:read'), ('FINANCIAL_ANALYST', 'master_data:read'),
    ('FINANCIAL_ANALYST', 'financial:read'), ('FINANCIAL_ANALYST', 'costing:read'),
    ('FINANCIAL_ANALYST', 'planning:read'), ('FINANCIAL_ANALYST', 'planning:write'),
    ('FINANCIAL_ANALYST', 'intelligence:read'), ('FINANCIAL_ANALYST', 'ai:query'),

    -- DEPARTMENT_MANAGER
    ('DEPARTMENT_MANAGER', 'org:read'), ('DEPARTMENT_MANAGER', 'master_data:read'),
    ('DEPARTMENT_MANAGER', 'financial:read'), ('DEPARTMENT_MANAGER', 'financial:approve'),
    ('DEPARTMENT_MANAGER', 'costing:read'), ('DEPARTMENT_MANAGER', 'planning:read'),

    -- OPERATIONAL_MANAGER
    ('OPERATIONAL_MANAGER', 'org:read'), ('OPERATIONAL_MANAGER', 'master_data:read'),
    ('OPERATIONAL_MANAGER', 'costing:read'), ('OPERATIONAL_MANAGER', 'intelligence:read'),

    -- CFO_FINANCE_DIRECTOR
    ('CFO_FINANCE_DIRECTOR', 'org:read'), ('CFO_FINANCE_DIRECTOR', 'org:manage'), ('CFO_FINANCE_DIRECTOR', 'master_data:read'),
    ('CFO_FINANCE_DIRECTOR', 'financial:read'), ('CFO_FINANCE_DIRECTOR', 'financial:approve'),
    ('CFO_FINANCE_DIRECTOR', 'costing:read'), ('CFO_FINANCE_DIRECTOR', 'costing:calculate'),
    ('CFO_FINANCE_DIRECTOR', 'planning:read'), ('CFO_FINANCE_DIRECTOR', 'planning:write'),
    ('CFO_FINANCE_DIRECTOR', 'intelligence:read'), ('CFO_FINANCE_DIRECTOR', 'ai:query'), ('CFO_FINANCE_DIRECTOR', 'audit:read'),

    -- DATA_API_MANAGER
    ('DATA_API_MANAGER', 'org:read'), ('DATA_API_MANAGER', 'master_data:read'), ('DATA_API_MANAGER', 'master_data:write'),
    ('DATA_API_MANAGER', 'financial:read'), ('DATA_API_MANAGER', 'financial:write'),
    ('DATA_API_MANAGER', 'integrations:manage'), ('DATA_API_MANAGER', 'audit:read'),

    -- AUDITOR
    ('AUDITOR', 'org:read'), ('AUDITOR', 'master_data:read'), ('AUDITOR', 'financial:read'),
    ('AUDITOR', 'costing:read'), ('AUDITOR', 'planning:read'),
    ('AUDITOR', 'intelligence:read'), ('AUDITOR', 'audit:read'),

    -- VIEWER
    ('VIEWER', 'org:read'), ('VIEWER', 'intelligence:read')
)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM matrix m
JOIN public.roles r ON r.code = m.role_code
JOIN public.permissions p ON p.code = m.perm_code
ON CONFLICT DO NOTHING;

-- 2. Auto-sync auth.users -> public.user_profiles on user registration
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_full_name TEXT;
  v_email TEXT;
BEGIN
  v_email := COALESCE(NEW.email, '');
  v_full_name := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), '');
  IF v_full_name IS NULL THEN
    v_full_name := COALESCE(NULLIF(split_part(v_email, '@', 1), ''), 'Workspace User');
  END IF;

  INSERT INTO public.user_profiles (id, full_name, email, locale, theme_preference, is_active)
  VALUES (NEW.id, v_full_name, v_email, 'id-ID', 'dark', TRUE)
  ON CONFLICT (id) DO UPDATE
  SET
    email = EXCLUDED.email,
    full_name = COALESCE(NULLIF(public.user_profiles.full_name, ''), EXCLUDED.full_name),
    updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Backfill profiles for any pre-existing auth.users rows
INSERT INTO public.user_profiles (id, full_name, email, locale, theme_preference, is_active)
SELECT
  au.id,
  COALESCE(NULLIF(TRIM(au.raw_user_meta_data->>'full_name'), ''), NULLIF(split_part(COALESCE(au.email, ''), '@', 1), ''), 'Workspace User'),
  COALESCE(au.email, ''),
  'id-ID',
  'dark',
  TRUE
FROM auth.users au
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "profile_insert_self" ON public.user_profiles;
CREATE POLICY "profile_insert_self" ON public.user_profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

-- 3. Atomic Tenant Onboarding RPC (creates org, owner membership, settings, periods, COA, starter hierarchy)
CREATE OR REPLACE FUNCTION public.bootstrap_tenant_organization(
  p_org_name TEXT,
  p_slug TEXT DEFAULT NULL,
  p_base_currency CHAR(3) DEFAULT 'IDR',
  p_industry TEXT DEFAULT 'GENERAL'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT;
  v_full_name TEXT;
  v_org_id UUID;
  v_owner_role_id UUID;
  v_fy_id UUID;
  v_period_id UUID;
  v_branch_id UUID;
  v_dept_fin_id UUID;
  v_dept_ops_id UUID;
  v_cat_rev_id UUID;
  v_cat_direct_id UUID;
  v_cat_indirect_id UUID;
  v_cat_opex_id UUID;
  v_slug TEXT;
  v_currency CHAR(3);
  v_month_start DATE := date_trunc('month', CURRENT_DATE)::date;
  v_month_end DATE := (date_trunc('month', CURRENT_DATE) + INTERVAL '1 month - 1 day')::date;
  v_year_start DATE := date_trunc('year', CURRENT_DATE)::date;
  v_year_end DATE := (date_trunc('year', CURRENT_DATE) + INTERVAL '1 year - 1 day')::date;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to initialize an organization.'
      USING ERRCODE = '42501';
  END IF;

  IF p_org_name IS NULL OR char_length(TRIM(p_org_name)) < 2 THEN
    RAISE EXCEPTION 'Organization name must be at least 2 characters.'
      USING ERRCODE = '22023';
  END IF;

  v_currency := UPPER(COALESCE(NULLIF(TRIM(p_base_currency), ''), 'IDR'))::char(3);

  -- Ensure user_profile exists
  SELECT email, COALESCE(NULLIF(TRIM(raw_user_meta_data->>'full_name'), ''), split_part(email, '@', 1))
  INTO v_email, v_full_name
  FROM auth.users
  WHERE id = v_user_id;

  INSERT INTO public.user_profiles (id, full_name, email, locale, theme_preference, is_active)
  VALUES (v_user_id, COALESCE(v_full_name, 'Organization Owner'), COALESCE(v_email, ''), 'id-ID', 'dark', TRUE)
  ON CONFLICT (id) DO NOTHING;

  -- Generate clean unique slug
  v_slug := LOWER(regexp_replace(COALESCE(NULLIF(TRIM(p_slug), ''), TRIM(p_org_name)), '[^a-zA-Z0-9]+', '-', 'g'));
  v_slug := TRIM(BOTH '-' FROM v_slug);
  IF v_slug = '' THEN
    v_slug := 'org';
  END IF;
  IF EXISTS (SELECT 1 FROM public.organizations WHERE slug = v_slug) THEN
    v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 6);
  END IF;

  INSERT INTO public.organizations (name, slug, base_currency, industry, scale_tier, is_active)
  VALUES (TRIM(p_org_name), v_slug, v_currency, UPPER(COALESCE(NULLIF(TRIM(p_industry), ''), 'GENERAL')), 'ENTERPRISE', TRUE)
  RETURNING id INTO v_org_id;

  SELECT id INTO v_owner_role_id FROM public.roles WHERE code = 'ORGANIZATION_OWNER' LIMIT 1;
  IF v_owner_role_id IS NULL THEN
    RAISE EXCEPTION 'System role ORGANIZATION_OWNER missing.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.organization_members (organization_id, user_id, role_id, status, invited_by, joined_at)
  VALUES (v_org_id, v_user_id, v_owner_role_id, 'ACTIVE', v_user_id, NOW());

  UPDATE public.user_profiles
  SET default_organization_id = COALESCE(default_organization_id, v_org_id)
  WHERE id = v_user_id;

  INSERT INTO public.organization_settings (
    organization_id, fiscal_year_start_month, default_costing_method,
    default_fx_rate_type, allow_offline_draft_entry, require_approval_before_post,
    enforce_segregation_of_duties
  )
  VALUES (v_org_id, 1, 'ACTUAL', 'SPOT', TRUE, TRUE, TRUE)
  ON CONFLICT (organization_id) DO NOTHING;

  -- Fiscal Year & Open Current Period
  INSERT INTO public.fiscal_years (organization_id, code, name, start_date, end_date, status)
  VALUES (
    v_org_id,
    'FY-' || EXTRACT(YEAR FROM CURRENT_DATE)::text,
    'Fiscal Year ' || EXTRACT(YEAR FROM CURRENT_DATE)::text,
    v_year_start,
    v_year_end,
    'OPEN'
  )
  RETURNING id INTO v_fy_id;

  INSERT INTO public.accounting_periods (
    organization_id, fiscal_year_id, period_number, name, start_date, end_date, status
  )
  VALUES (
    v_org_id,
    v_fy_id,
    EXTRACT(MONTH FROM CURRENT_DATE)::smallint,
    to_char(CURRENT_DATE, 'YYYY-MM') || ' (Open)',
    v_month_start,
    v_month_end,
    'OPEN'
  )
  RETURNING id INTO v_period_id;

  -- Starter Hierarchy: Branch, Departments, Cost Centers
  INSERT INTO public.branches (organization_id, code, name, currency_code)
  VALUES (v_org_id, 'HQ-01', 'Headquarters', v_currency)
  RETURNING id INTO v_branch_id;

  INSERT INTO public.departments (organization_id, branch_id, code, name)
  VALUES (v_org_id, v_branch_id, 'FIN-ADM', 'Finance & Administration')
  RETURNING id INTO v_dept_fin_id;

  INSERT INTO public.departments (organization_id, branch_id, code, name)
  VALUES (v_org_id, v_branch_id, 'OPS-CORE', 'Core Operations')
  RETURNING id INTO v_dept_ops_id;

  INSERT INTO public.cost_centers (organization_id, department_id, code, name, cost_center_type)
  VALUES
    (v_org_id, v_dept_ops_id, 'CC-OPS-01', 'Core Operations Center', 'PRODUCTION'),
    (v_org_id, v_dept_fin_id, 'CC-ADM-01', 'Shared Corporate & Admin', 'ADMINISTRATIVE');

  -- Starter Account Categories & Chart of Accounts
  INSERT INTO public.account_categories (organization_id, code, name, account_class, normal_balance)
  VALUES (v_org_id, 'CAT-REV', 'Operating Revenue', 'REVENUE', 'CREDIT')
  RETURNING id INTO v_cat_rev_id;

  INSERT INTO public.account_categories (organization_id, code, name, account_class, normal_balance)
  VALUES (v_org_id, 'CAT-DIRECT', 'Direct Production Costs', 'DIRECT_COST', 'DEBIT')
  RETURNING id INTO v_cat_direct_id;

  INSERT INTO public.account_categories (organization_id, code, name, account_class, normal_balance)
  VALUES (v_org_id, 'CAT-INDIRECT', 'Indirect & Overhead Costs', 'INDIRECT_COST', 'DEBIT')
  RETURNING id INTO v_cat_indirect_id;

  INSERT INTO public.account_categories (organization_id, code, name, account_class, normal_balance)
  VALUES (v_org_id, 'CAT-OPEX', 'Operating Expenses', 'OPERATING_EXPENSE', 'DEBIT')
  RETURNING id INTO v_cat_opex_id;

  INSERT INTO public.chart_of_accounts (organization_id, category_id, code, name, account_class, currency_code)
  VALUES
    (v_org_id, v_cat_rev_id, '4100', 'Product & Service Revenue', 'REVENUE', v_currency),
    (v_org_id, v_cat_direct_id, '5100', 'Direct Material Consumption', 'DIRECT_COST', v_currency),
    (v_org_id, v_cat_direct_id, '5200', 'Direct Production Labor', 'DIRECT_COST', v_currency),
    (v_org_id, v_cat_indirect_id, '5300', 'Manufacturing & Service Overhead Pool', 'INDIRECT_COST', v_currency),
    (v_org_id, v_cat_opex_id, '6100', 'Operating & Administrative Expense', 'OPERATING_EXPENSE', v_currency);

  -- Starter FX Rate for USD -> base currency
  IF v_currency <> 'USD' THEN
    INSERT INTO public.fx_rates (
      organization_id, source_currency, target_currency, fx_rate,
      rate_date, rate_source, rate_type, effective_from, created_by
    )
    VALUES (
      v_org_id, 'USD', v_currency,
      CASE WHEN v_currency = 'IDR' THEN 16050.0 WHEN v_currency = 'SGD' THEN 1.34 ELSE 1.0 END,
      CURRENT_DATE, 'BOOTSTRAP_DEFAULT', 'SPOT', v_month_start, v_user_id
    );
  END IF;

  -- Audit log
  INSERT INTO public.audit_logs (
    organization_id, actor_user_id, module, action, entity_type, entity_id,
    request_id, result_status, metadata
  )
  VALUES (
    v_org_id, v_user_id, 'organization', 'organization.bootstrap', 'organizations', v_org_id::text,
    'rpc-' || gen_random_uuid()::text, 'SUCCESS',
    jsonb_build_object('slug', v_slug, 'base_currency', v_currency, 'open_period_id', v_period_id)
  );

  RETURN jsonb_build_object(
    'organization_id', v_org_id,
    'name', TRIM(p_org_name),
    'slug', v_slug,
    'base_currency', v_currency,
    'role_code', 'ORGANIZATION_OWNER',
    'open_period_id', v_period_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_tenant_organization(TEXT, TEXT, CHAR, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bootstrap_tenant_organization(TEXT, TEXT, CHAR, TEXT) TO authenticated;

-- 4. Extend transaction_attachments metadata safely
ALTER TABLE public.transaction_attachments
  ADD COLUMN IF NOT EXISTS bucket_id TEXT NOT NULL DEFAULT 'transaction-attachments',
  ADD COLUMN IF NOT EXISTS checksum_sha256 TEXT;

-- 5. Private Storage Bucket & Strict Tenant-Scoped RLS on storage.objects
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'transaction-attachments',
  'transaction-attachments',
  FALSE,
  10485760,
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 10485760,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "tx_attachments_storage_select" ON storage.objects;
CREATE POLICY "tx_attachments_storage_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'transaction-attachments'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND app_private.has_org_permission(((storage.foldername(name))[1])::uuid, 'financial:read')
  );

DROP POLICY IF EXISTS "tx_attachments_storage_insert" ON storage.objects;
CREATE POLICY "tx_attachments_storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'transaction-attachments'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND app_private.has_org_permission(((storage.foldername(name))[1])::uuid, 'financial:write')
    AND owner = auth.uid()
  );

DROP POLICY IF EXISTS "tx_attachments_storage_delete" ON storage.objects;
CREATE POLICY "tx_attachments_storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'transaction-attachments'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND app_private.has_org_permission(((storage.foldername(name))[1])::uuid, 'financial:write')
  );
