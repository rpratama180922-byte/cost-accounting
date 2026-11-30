-- =============================================================================
-- Cost Intelligence OS — Phase 2 Migration 004
-- File: 202611290004_financial_master_data.sql
-- Scope: Currencies, FX precision alignment, Fiscal Years, Accounting Periods,
--        Chart of Accounts, Account Categories & Mappings, Tax Codes, UoM
-- Note: Reuses Phase 1 public.fx_rates as single source of truth for FX rates.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.currencies (
  code CHAR(3) PRIMARY KEY CHECK (char_length(code) = 3 AND code = UPPER(code)),
  name TEXT NOT NULL,
  symbol TEXT NOT NULL,
  decimal_digits SMALLINT NOT NULL DEFAULT 2 CHECK (decimal_digits BETWEEN 0 AND 6),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Align Phase 1 fx_rates precision to NUMERIC(24,10) safely without dropping data
ALTER TABLE public.fx_rates
  ALTER COLUMN fx_rate TYPE NUMERIC(24, 10);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_fx_rates_effective_window'
  ) THEN
    ALTER TABLE public.fx_rates
      ADD CONSTRAINT chk_fx_rates_effective_window
      CHECK (effective_to IS NULL OR effective_to >= effective_from);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.fiscal_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED', 'LOCKED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code),
  CHECK (end_date >= start_date)
);

DROP TRIGGER IF EXISTS trg_fiscal_years_updated_at ON public.fiscal_years;
CREATE TRIGGER trg_fiscal_years_updated_at
  BEFORE UPDATE ON public.fiscal_years
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.accounting_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  fiscal_year_id UUID NOT NULL REFERENCES public.fiscal_years(id) ON DELETE CASCADE,
  period_number SMALLINT NOT NULL CHECK (period_number BETWEEN 1 AND 13),
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'SOFT_CLOSED', 'CLOSED')),
  closed_at TIMESTAMPTZ,
  closed_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (fiscal_year_id, period_number),
  CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_accounting_periods_lookup
  ON public.accounting_periods (organization_id, start_date, end_date, status);

DROP TRIGGER IF EXISTS trg_accounting_periods_updated_at ON public.accounting_periods;
CREATE TRIGGER trg_accounting_periods_updated_at
  BEFORE UPDATE ON public.accounting_periods
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.account_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  account_class TEXT NOT NULL CHECK (
    account_class IN (
      'ASSET',
      'LIABILITY',
      'EQUITY',
      'REVENUE',
      'COST_OF_SALES',
      'DIRECT_COST',
      'INDIRECT_COST',
      'OPERATING_EXPENSE',
      'OTHER_INCOME',
      'OTHER_EXPENSE'
    )
  ),
  normal_balance TEXT NOT NULL CHECK (normal_balance IN ('DEBIT', 'CREDIT')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code)
);

DROP TRIGGER IF EXISTS trg_account_categories_updated_at ON public.account_categories;
CREATE TRIGGER trg_account_categories_updated_at
  BEFORE UPDATE ON public.account_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.chart_of_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.account_categories(id) ON DELETE RESTRICT,
  parent_account_id UUID REFERENCES public.chart_of_accounts(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  account_class TEXT NOT NULL CHECK (
    account_class IN (
      'ASSET',
      'LIABILITY',
      'EQUITY',
      'REVENUE',
      'COST_OF_SALES',
      'DIRECT_COST',
      'INDIRECT_COST',
      'OPERATING_EXPENSE',
      'OTHER_INCOME',
      'OTHER_EXPENSE'
    )
  ),
  currency_code CHAR(3) REFERENCES public.currencies(code) ON DELETE RESTRICT,
  is_postable BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  industry_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_coa_org_class ON public.chart_of_accounts (organization_id, account_class) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_chart_of_accounts_updated_at ON public.chart_of_accounts;
CREATE TRIGGER trg_chart_of_accounts_updated_at
  BEFORE UPDATE ON public.chart_of_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.account_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.chart_of_accounts(id) ON DELETE CASCADE,
  mapping_type TEXT NOT NULL CHECK (
    mapping_type IN ('COST_POOL', 'MANAGEMENT_PNL', 'TAX', 'EXTERNAL_ERP')
  ),
  target_key TEXT NOT NULL,
  mapping_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, account_id, mapping_type, target_key)
);

DROP TRIGGER IF EXISTS trg_account_mappings_updated_at ON public.account_mappings;
CREATE TRIGGER trg_account_mappings_updated_at
  BEFORE UPDATE ON public.account_mappings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  method_type TEXT NOT NULL CHECK (method_type IN ('CASH', 'BANK_TRANSFER', 'CARD', 'VIRTUAL_ACCOUNT', 'OTHER')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code)
);

CREATE TABLE IF NOT EXISTS public.tax_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  rate_percentage NUMERIC(12, 6) NOT NULL CHECK (rate_percentage >= 0),
  tax_type TEXT NOT NULL CHECK (tax_type IN ('VAT', 'WITHHOLDING', 'SALES_TAX', 'EXCISE', 'OTHER')),
  is_recoverable BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code)
);

CREATE TABLE IF NOT EXISTS public.units_of_measure (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('QUANTITY', 'WEIGHT', 'VOLUME', 'TIME', 'LENGTH', 'AREA', 'SERVICE')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_uom_unique_scope
  ON public.units_of_measure (COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), code);
