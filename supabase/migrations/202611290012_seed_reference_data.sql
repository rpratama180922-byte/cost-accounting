-- =============================================================================
-- Cost Intelligence OS — Phase 2 Migration 012
-- File: 202611290012_seed_reference_data.sql
-- Scope: Idempotent seed for Currencies, Costing Methods, Standard Cost Drivers,
--        and System Formula Registry definitions + v1.0.0 versions
-- =============================================================================

INSERT INTO public.currencies (code, name, symbol, decimal_digits) VALUES
  ('IDR', 'Indonesian Rupiah', 'Rp', 0),
  ('USD', 'US Dollar', '$', 2),
  ('EUR', 'Euro', '€', 2),
  ('SGD', 'Singapore Dollar', 'S$', 2),
  ('JPY', 'Japanese Yen', '¥', 0),
  ('GBP', 'British Pound', '£', 2),
  ('AUD', 'Australian Dollar', 'A$', 2)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.costing_methods (code, name, description) VALUES
  ('ACTUAL', 'Actual Costing', 'Accumulates actual direct materials, actual direct labor, and actual overhead'),
  ('STANDARD', 'Standard Costing', 'Applies predetermined standard quantities and prices for variance control'),
  ('ABC', 'Activity-Based Costing', 'Assigns overhead via activity cost pools and operational activity drivers'),
  ('JOB', 'Job Order Costing', 'Tracks costs per discrete order, project, or batch'),
  ('PROCESS', 'Process Costing', 'Accumulates costs by continuous process department using equivalent units')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.cost_drivers (organization_id, code, name, driver_category, is_system_default) VALUES
  (NULL, 'DRV_MACHINE_HOURS', 'Machine Hours', 'MACHINE_HOURS', TRUE),
  (NULL, 'DRV_LABOR_HOURS', 'Direct Labor Hours', 'LABOR_HOURS', TRUE),
  (NULL, 'DRV_SETUPS', 'Number of Production Setups', 'SETUPS', TRUE),
  (NULL, 'DRV_PURCHASE_ORDERS', 'Number of Purchase Orders', 'PURCHASE_ORDERS', TRUE),
  (NULL, 'DRV_INSPECTIONS', 'Number of Quality Inspections', 'INSPECTIONS', TRUE),
  (NULL, 'DRV_DELIVERIES', 'Number of Deliveries', 'DELIVERIES', TRUE),
  (NULL, 'DRV_TRANSACTIONS', 'Number of Transactions', 'TRANSACTIONS', TRUE),
  (NULL, 'DRV_SERVICE_ORDERS', 'Number of Service Orders', 'SERVICE_ORDERS', TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO public.formula_definitions (organization_id, formula_code, name, description, category, output_unit, currency_behavior, is_system_formula) VALUES
  (NULL, 'NET_REVENUE', 'Net Revenue', 'Gross revenue less discounts, returns, and sales allowances', 'REVENUE_SALES', 'CURRENCY', 'MONETARY', TRUE),
  (NULL, 'GROSS_PROFIT', 'Gross Profit', 'Net revenue less cost of goods sold', 'COST_PROFITABILITY', 'CURRENCY', 'MONETARY', TRUE),
  (NULL, 'GROSS_MARGIN_PCT', 'Gross Margin Percentage', 'Gross profit divided by net revenue as percentage', 'COST_PROFITABILITY', 'PERCENT', 'RATIO_PCT', TRUE),
  (NULL, 'CONTRIBUTION_MARGIN', 'Contribution Margin', 'Revenue less total variable costs', 'COST_PROFITABILITY', 'CURRENCY', 'MONETARY', TRUE),
  (NULL, 'OPERATING_PROFIT', 'Operating Profit (EBIT)', 'Gross profit less operating expenses', 'COST_PROFITABILITY', 'CURRENCY', 'MONETARY', TRUE),
  (NULL, 'BEP_UNITS', 'Break-Even Point (Units)', 'Fixed cost divided by unit contribution margin', 'BREAK_EVEN', 'UNITS', 'COUNT', TRUE),
  (NULL, 'CASH_CONVERSION_CYCLE', 'Cash Conversion Cycle', 'DSO + DIO - DPO', 'WORKING_CAPITAL', 'DAYS', 'DAYS', TRUE),
  (NULL, 'OEE_PCT', 'Overall Equipment Effectiveness', 'Availability * Performance * Quality', 'PRODUCTIVITY_OPERATIONS', 'PERCENT', 'RATIO_PCT', TRUE)
ON CONFLICT DO NOTHING;
