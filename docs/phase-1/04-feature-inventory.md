# 04 — Existing Feature Inventory

| Feature | File Location | Related Components / Services | DB / API Dependency | Status | Issues / Notes | Recommended Action |
| --- | --- | --- | --- | --- | --- | --- |
| Application Shell & Sidebar Navigation | `src/app/layouts/TerminalShell.tsx`, `src/app/config/navigation.ts` | `App.tsx`, `ThemeContext` | None | Implemented (Phase 1) | Uses state-based routing rather than URL history | Add URL deep-linking in Phase 2 |
| Dual Theme System (Dark Default + Light) | `src/contexts/ThemeContext.tsx`, `src/index.css` | `TerminalShell` | `localStorage` | Implemented | None | Retain |
| Decimal-Safe Monetary & FX Engine | `src/lib/decimal.ts` | `ExecutiveFoundationView` | `decimal.js` | Implemented | Static FX rates in verifier until live `fx_rates` table connected | Connect to `fx_rates` service in Phase 2 |
| Granular RBAC Policy Engine | `src/lib/rbac.ts` | `UsersRolesView`, `AppSessionContext` | `roles`, `permissions` SQL | Implemented (Policy) | Inspected via role selector until live Supabase tenant membership exists | Bind to `organization_members` in Phase 2 |
| Supabase Auth & Client Wrapper | `src/services/supabase/client.ts`, `src/modules/administration/SettingsAuthView.tsx` | `AppSessionContext` | `@supabase/supabase-js` | Partial | Requires `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` in environment | Configure Supabase credentials & test live login |
| Multi-Tenant SQL & RLS Foundation | `supabase/migrations/202611290001_phase1_tenant_iam_foundation.sql` | `OrganizationFoundationView` | PostgreSQL / Supabase | Partial (Migration authored) | Not yet pushed to a remote Supabase project | Apply migration to target Supabase DB |
| Error Classification & Structured Logger | `src/lib/errors.ts`, `src/lib/logger.ts` | `AuditLogsView` | Client memory stream | Implemented | Client-only stream in Phase 1 | Persist to `audit_logs` via server/Edge Function in Phase 2 |
| API & Offline Outbox Contract | `src/services/integrations/adapter.ts` | `IntegrationsReadinessView` | `fetch` | Partial (Contract) | No IndexedDB worker yet | Implement IndexedDB queue & sync worker in Phase 2–3 |
| Core Financial & Cost Accounting Modules | `src/modules/core/PlannedModuleView.tsx` | Navigation placeholders | Planned Phase 2 tables | Missing (Intentionally deferred) | Scoped to Phase 2–3 per Master Prompt 1 | Implement per Phase 2 Backlog |
