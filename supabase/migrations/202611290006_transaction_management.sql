-- =============================================================================
-- Cost Intelligence OS — Phase 2 Migration 006
-- File: 202611290006_transaction_management.sql
-- Scope: Import batches, Transactions, Lines, Attachments, Tags, Approvals,
--        Status History, Payments, Posted Immutability & Period Validation
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.transaction_import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK (source_type IN ('CSV', 'EXCEL', 'EXTERNAL_API', 'INTERNAL_API')),
  file_name TEXT,
  idempotency_key TEXT NOT NULL,
  total_rows INTEGER NOT NULL DEFAULT 0 CHECK (total_rows >= 0),
  valid_rows INTEGER NOT NULL DEFAULT 0 CHECK (valid_rows >= 0),
  error_rows INTEGER NOT NULL DEFAULT 0 CHECK (error_rows >= 0),
  status TEXT NOT NULL DEFAULT 'STAGED' CHECK (status IN ('STAGED', 'VALIDATED', 'COMMITTED', 'FAILED', 'ROLLED_BACK')),
  uploaded_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.transaction_import_errors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  batch_id UUID NOT NULL REFERENCES public.transaction_import_batches(id) ON DELETE CASCADE,
  row_number INTEGER NOT NULL CHECK (row_number > 0),
  error_code TEXT NOT NULL,
  error_message TEXT NOT NULL,
  raw_row_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE RESTRICT,
  department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT,
  cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE RESTRICT,
  project_id UUID REFERENCES public.projects(id) ON DELETE RESTRICT,
  accounting_period_id UUID NOT NULL REFERENCES public.accounting_periods(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES public.customers(id) ON DELETE RESTRICT,
  vendor_id UUID REFERENCES public.vendors(id) ON DELETE RESTRICT,
  import_batch_id UUID REFERENCES public.transaction_import_batches(id) ON DELETE SET NULL,
  reversed_transaction_id UUID REFERENCES public.transactions(id) ON DELETE RESTRICT,
  transaction_number TEXT NOT NULL,
  transaction_type TEXT NOT NULL CHECK (
    transaction_type IN (
      'REVENUE',
      'PURCHASE',
      'EXPENSE',
      'PAYROLL',
      'INVENTORY',
      'PRODUCTION',
      'ASSET_ACQUISITION',
      'COST_ADJUSTMENT',
      'JOURNAL_IMPORT',
      'MANUAL_ADJUSTMENT'
    )
  ),
  transaction_date DATE NOT NULL,
  posting_date DATE,
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  functional_currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  original_amount NUMERIC(24, 6) NOT NULL CHECK (original_amount >= 0),
  exchange_rate NUMERIC(24, 10) NOT NULL DEFAULT 1 CHECK (exchange_rate > 0),
  functional_amount NUMERIC(24, 6) NOT NULL CHECK (functional_amount >= 0),
  description TEXT NOT NULL,
  source_channel TEXT NOT NULL DEFAULT 'MANUAL' CHECK (
    source_channel IN ('MANUAL', 'CSV', 'EXCEL', 'EXTERNAL_API', 'INTERNAL_API', 'OFFLINE_SYNC')
  ),
  idempotency_key TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (
    status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'POSTED', 'REJECTED', 'CANCELLED', 'VOIDED')
  ),
  created_by UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  approved_by UUID REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  posted_by UUID REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  posted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, transaction_number)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_idempotency
  ON public.transactions (organization_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_org_period_status
  ON public.transactions (organization_id, accounting_period_id, status, transaction_date DESC);

DROP TRIGGER IF EXISTS trg_transactions_updated_at ON public.transactions;
CREATE TRIGGER trg_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Immutability & Period Validation Triggers for Transactions
CREATE OR REPLACE FUNCTION app_private.validate_transaction_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_period RECORD;
  v_cc_org UUID;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status = 'POSTED' THEN
    IF NEW.status NOT IN ('POSTED', 'VOIDED')
       OR NEW.original_amount IS DISTINCT FROM OLD.original_amount
       OR NEW.functional_amount IS DISTINCT FROM OLD.functional_amount
       OR NEW.currency_code IS DISTINCT FROM OLD.currency_code
       OR NEW.exchange_rate IS DISTINCT FROM OLD.exchange_rate
       OR NEW.transaction_date IS DISTINCT FROM OLD.transaction_date
       OR NEW.accounting_period_id IS DISTINCT FROM OLD.accounting_period_id THEN
      RAISE EXCEPTION 'Posted transaction % cannot be modified directly. Create a reversal or adjustment transaction instead.', OLD.transaction_number
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' AND OLD.status = 'POSTED' THEN
    RAISE EXCEPTION 'Posted transaction % cannot be deleted.', OLD.transaction_number
      USING ERRCODE = '42501';
  END IF;

  SELECT id, organization_id, start_date, end_date, status
  INTO v_period
  FROM public.accounting_periods
  WHERE id = NEW.accounting_period_id;

  IF NOT FOUND OR v_period.organization_id <> NEW.organization_id THEN
    RAISE EXCEPTION 'Accounting period does not belong to transaction organization.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.transaction_date < v_period.start_date OR NEW.transaction_date > v_period.end_date THEN
    RAISE EXCEPTION 'Transaction date % is outside accounting period window (% to %).',
      NEW.transaction_date, v_period.start_date, v_period.end_date
      USING ERRCODE = '23514';
  END IF;

  IF (TG_OP = 'INSERT' OR NEW.status = 'POSTED') AND v_period.status = 'CLOSED' THEN
    RAISE EXCEPTION 'Cannot record or post transaction into a CLOSED accounting period.'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.cost_center_id IS NOT NULL THEN
    SELECT organization_id INTO v_cc_org FROM public.cost_centers WHERE id = NEW.cost_center_id;
    IF v_cc_org IS DISTINCT FROM NEW.organization_id THEN
      RAISE EXCEPTION 'Cost center must belong to the same organization.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_transactions_integrity ON public.transactions;
CREATE TRIGGER trg_transactions_integrity
  BEFORE INSERT OR UPDATE OR DELETE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION app_private.validate_transaction_integrity();

CREATE TABLE IF NOT EXISTS public.transaction_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  line_number INTEGER NOT NULL CHECK (line_number > 0),
  account_id UUID NOT NULL REFERENCES public.chart_of_accounts(id) ON DELETE RESTRICT,
  cost_center_id UUID REFERENCES public.cost_centers(id) ON DELETE RESTRICT,
  project_id UUID REFERENCES public.projects(id) ON DELETE RESTRICT,
  product_id UUID REFERENCES public.products(id) ON DELETE RESTRICT,
  service_id UUID REFERENCES public.services(id) ON DELETE RESTRICT,
  tax_code_id UUID REFERENCES public.tax_codes(id) ON DELETE RESTRICT,
  quantity NUMERIC(24, 6) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit_price NUMERIC(24, 6) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  original_line_amount NUMERIC(24, 6) NOT NULL CHECK (original_line_amount >= 0),
  functional_line_amount NUMERIC(24, 6) NOT NULL CHECK (functional_line_amount >= 0),
  cost_behavior_override TEXT CHECK (
    cost_behavior_override IS NULL OR cost_behavior_override IN ('FIXED', 'VARIABLE', 'SEMI_VARIABLE')
  ),
  directness_override TEXT CHECK (
    directness_override IS NULL OR directness_override IN ('DIRECT', 'INDIRECT')
  ),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (transaction_id, line_number)
);

CREATE INDEX IF NOT EXISTS idx_transaction_lines_tx ON public.transaction_lines (transaction_id);
CREATE INDEX IF NOT EXISTS idx_transaction_lines_org_cc ON public.transaction_lines (organization_id, cost_center_id);

CREATE TABLE IF NOT EXISTS public.transaction_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  uploaded_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.transaction_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  tag_key TEXT NOT NULL,
  tag_value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (transaction_id, tag_key, tag_value)
);

CREATE TABLE IF NOT EXISTS public.transaction_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  approver_user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
  notes TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.transaction_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  changed_by UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  reason TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_tx_status_history_immutable ON public.transaction_status_history;
CREATE TRIGGER trg_tx_status_history_immutable
  BEFORE UPDATE OR DELETE ON public.transaction_status_history
  FOR EACH ROW EXECUTE FUNCTION app_private.prevent_append_only_mutation();

CREATE TABLE IF NOT EXISTS public.payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  payment_method_id UUID NOT NULL REFERENCES public.payment_methods(id) ON DELETE RESTRICT,
  payment_date DATE NOT NULL,
  currency_code CHAR(3) NOT NULL REFERENCES public.currencies(code) ON DELETE RESTRICT,
  paid_amount NUMERIC(24, 6) NOT NULL CHECK (paid_amount > 0),
  settlement_exchange_rate NUMERIC(24, 10) NOT NULL DEFAULT 1 CHECK (settlement_exchange_rate > 0),
  settlement_functional_amount NUMERIC(24, 6) NOT NULL CHECK (settlement_functional_amount > 0),
  reference_number TEXT,
  created_by UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
