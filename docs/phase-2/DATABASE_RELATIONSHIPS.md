# DATABASE_RELATIONSHIPS.md

```mermaid
erDiagram
  organizations ||--o{ organization_settings : "configures"
  organizations ||--o{ fiscal_years : "defines"
  fiscal_years ||--o{ accounting_periods : "contains"
  organizations ||--o{ chart_of_accounts : "owns"
  account_categories ||--o{ chart_of_accounts : "groups"
  organizations ||--o{ transactions : "records"
  accounting_periods ||--o{ transactions : "scopes"
  transactions ||--o{ transaction_lines : "splits"
  chart_of_accounts ||--o{ transaction_lines : "posts_to"
  cost_centers ||--o{ transaction_lines : "attributes_to"
  transactions ||--o{ transaction_approvals : "requires"
  transactions ||--o{ transaction_status_history : "audits"

  organizations ||--o{ cost_pools : "defines"
  cost_pools ||--o{ cost_pool_accounts : "aggregates"
  cost_pools ||--o{ cost_allocation_rules : "allocates_via"
  cost_drivers ||--o{ cost_allocation_rules : "measures_with"
  cost_allocation_runs ||--o{ cost_allocation_details : "produces"
  cost_objects ||--o{ cost_object_costs : "receives"

  formula_definitions ||--o{ formula_versions : "versions"
  formula_versions ||--o{ calculation_runs : "executes"
  calculation_runs ||--o{ calculation_reconciliations : "verifies"
  calculation_runs ||--|| calculation_snapshots : "freezes"
```
