# 09 — Security Baseline & Governance

## 1. Authentication & Session Controls
- Implemented `src/services/supabase/client.ts` with `signInWithEmailPassword`, `signOutSession`, `requestPasswordReset`, `getCurrentSession`, and `subscribeAuthChanges`.
- Unconfigured environments fail safely with an explicit `AppError` (`SUPABASE_NOT_CONFIGURED`) rather than silently bypassing auth or exposing mock sessions.

## 2. Granular RBAC Matrix
- 10 enterprise roles (`SUPER_ADMIN`, `ORGANIZATION_OWNER`, `ORGANIZATION_ADMIN`, `FINANCE_MANAGER`, `COST_ACCOUNTANT`, `FINANCIAL_ANALYST`, `DEPARTMENT_MANAGER`, `OPERATIONAL_MANAGER`, `AUDITOR`, `VIEWER`) mapped to 16 explicit permissions in `src/lib/rbac.ts` and seeded into PostgreSQL (`roles`, `permissions`).
- UI checks (`canAccess`) are paired with server-side PostgreSQL RLS (`has_org_permission`) so hiding a route never acts as a security boundary.

## 3. Security Checklist & Open Risks
| Control | Status | Notes / Open Risks |
| --- | --- | --- |
| Secret Management | Verified | `.env.example` keeps `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` server-only (non-`VITE_` prefix). |
| PostgreSQL RLS | Authored in SQL | Pending live multi-tenant integration tests once Supabase instance is linked. |
| SQL Injection | Mitigated | Supabase SDK parameterized queries + strict schema typing; no raw string SQL concatenation. |
| XSS Protection | Mitigated | React safe text bindings; zero `dangerouslySetInnerHTML` usage. |
| Log Redaction | Verified | `src/lib/logger.ts` automatically redacts keys matching `password`, `token`, `secret`, `key`, `authorization`, `cookie`, `credential`. |
| Error Leakage | Verified | `src/lib/errors.ts` hides stack traces from `userMessage`. |
| Server-Side Rate Limiting | Open (Phase 2) | Requires Express / Edge Function middleware before public API exposure. |
| Dependency Audit (`npm audit`) | Not Run | No `package-lock.json` present in repository; run after lockfile generation. |
