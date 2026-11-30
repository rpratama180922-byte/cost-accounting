# 05 — Gap Analysis Against Cost Intelligence OS Blueprint

## 1. Product Capability Mapping
| Product Domain | Required Capability | Existing Status (Post-Phase 1) | Gap | Priority |
| --- | --- | --- | --- | --- |
| Organization | Multi-organization | Foundation SQL & RLS ready | No live CRUD UI or org switcher backed by DB | P0 |
| User Management | RBAC (10 Roles, 16 Permissions) | Policy engine + SQL tables ready | Live invitation & role assignment workflow pending | P0 |
| Master Data | COA / Cost Center | `branches`, `departments`, `cost_centers` SQL ready | Chart of Accounts (`chart_of_accounts`) & UI CRUD pending | P0 |
| Transaction | Manual Input | Not implemented (Phase 2) | Transaction ledger schema & decimal form validation | P0 |
| Data Integration | API / CSV / Excel | Adapter interface ready | CSV/Excel parser & external API connectors pending | P1 |
| Cost Accounting | Cost Classification | Planned | Cost behavior (fixed/variable/direct/indirect) schema | P0 |
| Cost Allocation | Allocation Engine | Planned | Step-down / ABC allocation engine & `calculation_runs` | P0 |
| Financial Reporting | Management P&L | Planned | Multi-currency Management P&L & drill-down reports | P1 |
| Budget | Budget Planning | Planned | Versioned budget lines & approval workflow | P1 |
| Forecast | Forecast Engine | Planned | Rolling forecast & driver assumptions | P2 |
| Business Intelligence | Analytics & Benchmarks | Planned | Dimensional analytics & benchmark ingestion | P2 |
| AI Intelligence | AI Analyst / Cost Detective | Planned (`@google/genai` present) | Server-side `/api/ai/*` grounded query adapter | P2 |
| Offline | Hybrid Synchronization | Outbox contract (`OfflineOutboxEntry`) ready | IndexedDB persistence, Service Worker, server ack endpoint | P1 |
| Security | RLS / Audit Trail | Migration RLS & logger ready | Live RLS multi-tenant integration tests & server audit sink | P0 |
| Multi-Currency | FX Management | `decimal.js` engine & `fx_rates` SQL ready | Live FX rate management UI & period locking | P0 |

## 2. Technical Gap Analysis
- **G-01 (P0) — Live Supabase Project Provisioning**: Migration SQL and client wrapper exist, but `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are unset. *Impact*: Auth and RLS cannot execute live. *Action*: Provision Supabase project and run `202611290001_phase1_tenant_iam_foundation.sql`.
- **G-02 (P0) — Core Accounting & Cost Ledger Schema**: Phase 1 intentionally omitted `chart_of_accounts`, `financial_transactions`, and `calculation_runs`. *Action*: Deliver in Phase 2 Epic 1–2.
- **G-03 (P1) — Server-Side Express Entry Point (`server.ts`)**: `express` is installed but no `server.ts` route exists yet for `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or external ERP connectors. *Action*: Introduce `server.ts` in Phase 2 when server-side endpoints are needed.
- **G-04 (P1) — URL Routing & Deep Linking**: State-based navigation works cleanly in Phase 1; Phase 2 requires URL routing for bookmarkable reports and OAuth callbacks.
- **G-05 (P1) — ESLint & E2E Automation**: `tsc --noEmit` and `tsx --test` run cleanly, but ESLint and Playwright E2E tests are not yet configured.
