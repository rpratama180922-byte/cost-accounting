-- =============================================================================
-- Cost Intelligence OS — Phase 3 Sprint 1 Migration 013
-- File: 202611290013_sprint1_transaction_extensions.sql
-- Scope: Configurable 18 transaction classifications, gross/discount/tax/net
--        fields, payment & approval status, REVERSED lifecycle support,
--        Segregation of Duties setting & trigger guard, and RLS policies.
-- =============================================================================

-- 1. Configurable Transaction Classifications (18 Standard Types + Org Custom)
CREATE TABLE IF NOT EXISTS public.transaction_classifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  base_transaction_type TEXT NOT NULL CHECK (
    base_transaction_type IN (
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
  impact_direction TEXT NOT NULL CHECK (impact_direction IN ('INFLOW', 'OUTFLOW', 'ADJUSTMENT')),
  default_cost_behavior TEXT CHECK (
    default_cost_behavior IS NULL OR default_cost_behavior IN ('FIXED', 'VARIABLE', 'SEMI_VARIABLE', 'STEP')
  ),
  default_directness TEXT CHECK (
    default_directness IS NULL OR default_directness IN ('DIRECT', 'INDIRECT')
  ),
  required_dimensions JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tx_classifications_system_code
  ON public.transaction_classifications (code)
  WHERE organization_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tx_classifications_org_code
  ON public.transaction_classifications (organization_id, code)
  WHERE organization_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_tx_classifications_updated_at ON public.transaction_classifications;
CREATE TRIGGER trg_tx_classifications_updated_at
  BEFORE UPDATE ON public.transaction_classifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed the 18 standard cross-industry transaction classifications (Section 4.1)
INSERT INTO public.transaction_classifications (
  organization_id, code, name, base_transaction_type, impact_direction,
  default_cost_behavior, default_directness, required_dimensions, description, is_system
)
VALUES
  (NULL, 'REVENUE', 'Revenue', 'REVENUE', 'INFLOW', 'VARIABLE', 'DIRECT', '["customer_id","product_or_service"]'::jsonb, 'Primary operating revenue from goods or services', TRUE),
  (NULL, 'SALES_RETURN', 'Sales Return', 'REVENUE', 'ADJUSTMENT', 'VARIABLE', 'DIRECT', '["customer_id"]'::jsonb, 'Customer returns and credit memo reductions', TRUE),
  (NULL, 'DISCOUNT', 'Discount', 'REVENUE', 'ADJUSTMENT', 'VARIABLE', 'DIRECT', '["customer_id"]'::jsonb, 'Commercial trade and settlement discounts', TRUE),
  (NULL, 'DIRECT_MATERIAL_COST', 'Direct Material Cost', 'PURCHASE', 'OUTFLOW', 'VARIABLE', 'DIRECT', '["cost_center_id","vendor_id","product_or_service"]'::jsonb, 'Raw materials and components traceable to output', TRUE),
  (NULL, 'DIRECT_LABOR_COST', 'Direct Labor Cost', 'PAYROLL', 'OUTFLOW', 'VARIABLE', 'DIRECT', '["cost_center_id","department_id"]'::jsonb, 'Direct production or billable service labor', TRUE),
  (NULL, 'MANUFACTURING_OVERHEAD', 'Manufacturing Overhead', 'PRODUCTION', 'OUTFLOW', 'SEMI_VARIABLE', 'INDIRECT', '["cost_center_id"]'::jsonb, 'Factory utilities, supervision, depreciation, and indirect plant spend', TRUE),
  (NULL, 'OPERATING_EXPENSE', 'Operating Expense', 'EXPENSE', 'OUTFLOW', 'FIXED', 'INDIRECT', '["cost_center_id","department_id"]'::jsonb, 'Core operating expenses supporting daily operations', TRUE),
  (NULL, 'ADMINISTRATIVE_EXPENSE', 'Administrative Expense', 'EXPENSE', 'OUTFLOW', 'FIXED', 'INDIRECT', '["cost_center_id","department_id"]'::jsonb, 'Corporate governance, finance, HR, and back-office administration', TRUE),
  (NULL, 'MARKETING_EXPENSE', 'Marketing Expense', 'EXPENSE', 'OUTFLOW', 'VARIABLE', 'INDIRECT', '["cost_center_id"]'::jsonb, 'Demand generation, campaigns, and brand spend', TRUE),
  (NULL, 'SELLING_EXPENSE', 'Selling Expense', 'EXPENSE', 'OUTFLOW', 'VARIABLE', 'DIRECT', '["cost_center_id","branch_id"]'::jsonb, 'Sales commissions, distribution, and fulfillment', TRUE),
  (NULL, 'GENERAL_EXPENSE', 'General Expense', 'EXPENSE', 'OUTFLOW', 'FIXED', 'INDIRECT', '["cost_center_id"]'::jsonb, 'Shared facility, office, and general corporate costs', TRUE),
  (NULL, 'FINANCIAL_EXPENSE', 'Financial Expense', 'EXPENSE', 'OUTFLOW', 'FIXED', 'INDIRECT', '["branch_id"]'::jsonb, 'Interest charges, bank fees, and financing costs', TRUE),
  (NULL, 'TAX', 'Tax', 'EXPENSE', 'OUTFLOW', 'VARIABLE', 'INDIRECT', '[]'::jsonb, 'VAT, withholding, and corporate tax obligations', TRUE),
  (NULL, 'CAPITAL_EXPENDITURE', 'Capital Expenditure', 'ASSET_ACQUISITION', 'OUTFLOW', 'FIXED', 'DIRECT', '["cost_center_id","project_id"]'::jsonb, 'Long-lived fixed asset acquisitions and capital projects', TRUE),
  (NULL, 'INVENTORY_PURCHASE', 'Inventory Purchase', 'INVENTORY', 'OUTFLOW', 'VARIABLE', 'DIRECT', '["vendor_id","warehouse_or_cc"]'::jsonb, 'Merchandise and stock replenishment purchases', TRUE),
  (NULL, 'INVENTORY_ADJUSTMENT', 'Inventory Adjustment', 'INVENTORY', 'ADJUSTMENT', 'VARIABLE', 'DIRECT', '["cost_center_id"]'::jsonb, 'Shrinkage, stock count variance, and valuation adjustments', TRUE),
  (NULL, 'OTHER_INCOME', 'Other Income', 'REVENUE', 'INFLOW', 'FIXED', 'INDIRECT', '[]'::jsonb, 'Non-operating income, rebates, and ancillary receipts', TRUE),
  (NULL, 'OTHER_EXPENSE', 'Other Expense', 'EXPENSE', 'OUTFLOW', 'FIXED', 'INDIRECT', '[]'::jsonb, 'Non-operating losses and miscellaneous charges', TRUE)
ON CONFLICT DO NOTHING;

-- 2. Extend organization_settings with Segregation of Duties toggle
ALTER TABLE public.organization_settings
  ADD COLUMN IF NOT EXISTS enforce_segregation_of_duties BOOLEAN NOT NULL DEFAULT TRUE;

-- 3. Non-destructive Extensions to public.transactions & public.transaction_lines
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS classification_code TEXT NOT NULL DEFAULT 'OPERATING_EXPENSE',
  ADD COLUMN IF NOT EXISTS gross_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'UNPAID',
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
  ADD COLUMN IF NOT EXISTS reversal_reason TEXT;

-- Backfill net/gross amount cleanly for any existing rows
UPDATE public.transactions
SET
  gross_amount = CASE WHEN gross_amount = 0 AND original_amount > 0 THEN original_amount ELSE gross_amount END,
  net_amount = CASE WHEN net_amount = 0 AND original_amount > 0 THEN original_amount ELSE net_amount END;

ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_status_check;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_status_check CHECK (
    status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'POSTED', 'REJECTED', 'CANCELLED', 'VOIDED', 'REVERSED')
  );

ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_payment_status_check;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_payment_status_check CHECK (
    payment_status IN ('UNPAID', 'PARTIAL', 'PAID', 'OVERDUE')
  );

ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_approval_status_check;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_approval_status_check CHECK (
    approval_status IN ('NOT_REQUIRED', 'PENDING', 'APPROVED', 'REJECTED')
  );

ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_amounts_non_negative_check;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_amounts_non_negative_check CHECK (
    gross_amount >= 0 AND discount_amount >= 0 AND tax_amount >= 0 AND net_amount >= 0
  );

CREATE INDEX IF NOT EXISTS idx_transactions_org_classification
  ON public.transactions (organization_id, classification_code, transaction_date DESC);

ALTER TABLE public.transaction_lines
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS unit_of_measure TEXT;

ALTER TABLE public.transaction_lines
  DROP CONSTRAINT IF EXISTS transaction_lines_discount_tax_check;

ALTER TABLE public.transaction_lines
  ADD CONSTRAINT transaction_lines_discount_tax_check CHECK (
    discount_amount >= 0 AND tax_amount >= 0
  );

-- 4. Upgrade Transaction Integrity Trigger (REVERSED support + SoD + Reversal validation)
CREATE OR REPLACE FUNCTION app_private.validate_transaction_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_period RECORD;
  v_cc_org UUID;
  v_rev_tx RECORD;
  v_enforce_sod BOOLEAN := TRUE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'POSTED' OR OLD.status = 'REVERSED' THEN
      RAISE EXCEPTION 'Posted or reversed transaction % cannot be deleted.', OLD.transaction_number
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status IN ('POSTED', 'REVERSED') THEN
    IF NOT (OLD.status = 'POSTED' AND NEW.status IN ('POSTED', 'VOIDED', 'REVERSED'))
       OR NEW.original_amount IS DISTINCT FROM OLD.original_amount
       OR NEW.functional_amount IS DISTINCT FROM OLD.functional_amount
       OR NEW.gross_amount IS DISTINCT FROM OLD.gross_amount
       OR NEW.discount_amount IS DISTINCT FROM OLD.discount_amount
       OR NEW.tax_amount IS DISTINCT FROM OLD.tax_amount
       OR NEW.net_amount IS DISTINCT FROM OLD.net_amount
       OR NEW.currency_code IS DISTINCT FROM OLD.currency_code
       OR NEW.exchange_rate IS DISTINCT FROM OLD.exchange_rate
       OR NEW.transaction_date IS DISTINCT FROM OLD.transaction_date
       OR NEW.accounting_period_id IS DISTINCT FROM OLD.accounting_period_id
       OR NEW.classification_code IS DISTINCT FROM OLD.classification_code THEN
      RAISE EXCEPTION 'Posted transaction % is immutable. Create a reversal or adjustment transaction instead.', OLD.transaction_number
        USING ERRCODE = '42501';
    END IF;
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

  IF NEW.reversed_transaction_id IS NOT NULL THEN
    SELECT id, organization_id, status INTO v_rev_tx
    FROM public.transactions
    WHERE id = NEW.reversed_transaction_id;

    IF NOT FOUND OR v_rev_tx.organization_id <> NEW.organization_id THEN
      RAISE EXCEPTION 'Reversed transaction reference is invalid or crosses organization boundary.'
        USING ERRCODE = '23514';
    END IF;

    IF v_rev_tx.status NOT IN ('POSTED', 'REVERSED') THEN
      RAISE EXCEPTION 'Only POSTED transactions can be referenced by a reversal transaction.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.approved_by IS NOT NULL AND NEW.approved_by = NEW.created_by THEN
    SELECT COALESCE(os.enforce_segregation_of_duties, TRUE)
    INTO v_enforce_sod
    FROM public.organization_settings os
    WHERE os.organization_id = NEW.organization_id;

    IF COALESCE(v_enforce_sod, TRUE) THEN
      RAISE EXCEPTION 'Segregation of duties violation: creator cannot self-approve transaction %.', NEW.transaction_number
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 5. RLS Enablement & Granular Policies for Transaction Classifications & Reversed Status
ALTER TABLE public.transaction_classifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tx_classifications_select" ON public.transaction_classifications;
CREATE POLICY "tx_classifications_select" ON public.transaction_classifications
  FOR SELECT TO authenticated
  USING (organization_id IS NULL OR app_private.is_org_member(organization_id));

DROP POLICY IF EXISTS "tx_classifications_insert" ON public.transaction_classifications;
CREATE POLICY "tx_classifications_insert" ON public.transaction_classifications
  FOR INSERT TO authenticated
  WITH CHECK (
    organization_id IS NOT NULL
    AND app_private.has_org_permission(organization_id, 'master_data:write')
  );

DROP POLICY IF EXISTS "tx_classifications_update" ON public.transaction_classifications;
CREATE POLICY "tx_classifications_update" ON public.transaction_classifications
  FOR UPDATE TO authenticated
  USING (
    organization_id IS NOT NULL
    AND app_private.has_org_permission(organization_id, 'master_data:write')
  )
  WITH CHECK (
    organization_id IS NOT NULL
    AND app_private.has_org_permission(organization_id, 'master_data:write')
  );

DROP POLICY IF EXISTS "tx_classifications_delete" ON public.transaction_classifications;
CREATE POLICY "tx_classifications_delete" ON public.transaction_classifications
  FOR DELETE TO authenticated
  USING (
    organization_id IS NOT NULL
    AND is_system = FALSE
    AND app_private.has_org_permission(organization_id, 'master_data:write')
  );

-- Update tx_update_non_posted to allow POSTED -> REVERSED via financial:approve
DROP POLICY IF EXISTS "tx_update_non_posted" ON public.transactions;
CREATE POLICY "tx_update_non_posted" ON public.transactions
  FOR UPDATE TO authenticated
  USING (
    status NOT IN ('VOIDED', 'REVERSED', 'CANCELLED')
    AND (
      (status <> 'POSTED' AND app_private.has_org_permission(organization_id, 'financial:write'))
      OR app_private.has_org_permission(organization_id, 'financial:approve')
    )
  )
  WITH CHECK (
    (status IN ('DRAFT', 'SUBMITTED', 'CANCELLED') AND app_private.has_org_permission(organization_id, 'financial:write'))
    OR (status IN ('APPROVED', 'POSTED', 'REJECTED', 'VOIDED', 'REVERSED') AND app_private.has_org_permission(organization_id, 'financial:approve'))
  );
