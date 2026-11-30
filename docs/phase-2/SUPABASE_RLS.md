# SUPABASE_RLS.md

## 1. Security Helper Functions (`app_private`)
- `app_private.is_org_member(target_org_id UUID)`: Evaluates active membership in `public.organization_members` for `auth.uid()`.
- `app_private.has_org_permission(target_org_id UUID, perm_code TEXT)`: Joins `organization_members` -> `role_permissions` -> `permissions` for `auth.uid()`.
- `app_private.can_access_cost_center(target_cost_center_id UUID)`: Verifies cost center belongs to an active membership org.
- All helpers use `SECURITY DEFINER`, `SET search_path = public, pg_temp`, and `REVOKE ALL FROM PUBLIC; GRANT EXECUTE ... TO authenticated`.

## 2. Operation-Specific Policy Matrix
- **Transactions (`public.transactions`)**:
  - `SELECT`: `financial:read`.
  - `INSERT`: `financial:write` AND `created_by = auth.uid()` AND initial status in `('DRAFT', 'SUBMITTED')`.
  - `UPDATE`: Blocked on `POSTED` rows (`status <> 'POSTED'`). Approval/Posting transitions require `financial:approve`.
  - `DELETE`: Restricted strictly to `DRAFT` status + `financial:write`.
- **Immutable Audit Tables**: `audit_logs`, `transaction_status_history`, and `calculation_snapshots` block `UPDATE` and `DELETE` via `BEFORE UPDATE OR DELETE` database triggers.
- **Integrations**: `integration_connections` stores `secret_ref` aliases only; actual API credentials are never stored in readable database tables.
