# 07 — Architecture Decision Records (ADRs)

## ADR-001: Frontend Architecture
- **Context**: Repository arrived with React 19, Vite 8, Tailwind CSS v4, and TypeScript.
- **Decision**: Retain React 19 + Vite 8 + Tailwind CSS v4; organize code into `app/`, `modules/`, `components/ui/`, `services/`, `contexts/`, `lib/`, and `types/`.
- **Trade-offs**: Avoids costly framework rewrite; defers URL router adoption until Phase 2 multi-view deep linking.
- **Status**: Accepted.

## ADR-002: Database Architecture
- **Context**: Enterprise multi-tenant cost accounting requires relational integrity, acid transactions, and fine-grained tenant isolation.
- **Decision**: Standardize on Supabase PostgreSQL with controlled SQL migrations in `supabase/migrations/`.
- **Trade-offs**: Requires strict migration discipline and live Supabase provisioning before Phase 2 ledger persistence.
- **Status**: Accepted.

## ADR-003: Multi-Tenant Strategy
- **Context**: Platform must serve both SME and Enterprise clients with strict isolation.
- **Decision**: Shared-schema multi-tenancy keyed by `organization_id` with mandatory PostgreSQL RLS (`is_org_member`, `has_org_permission`).
- **Risks**: Missing an `organization_id` filter or RLS policy leaks tenant data. Mitigated via mandatory RLS on all tenant tables and Phase 2 multi-account isolation tests.
- **Status**: Accepted.

## ADR-004: Authentication & Authorization
- **Context**: Role names alone cannot govern granular financial approvals vs read-only audit access.
- **Decision**: Use Supabase Auth for identity and a 10-role / 16-permission RBAC matrix enforced both in UI (`src/lib/rbac.ts`) and PostgreSQL RLS (`public.has_org_permission`).
- **Status**: Accepted.

## ADR-005: Financial Decimal Strategy
- **Context**: IEEE-754 binary floating-point introduces rounding errors (`0.1 + 0.2 !== 0.3`).
- **Decision**: Enforce `decimal.js` (28-digit precision, `ROUND_HALF_UP`) in TypeScript (`src/lib/decimal.ts`) and `NUMERIC(20, 8)` / `NUMERIC` in PostgreSQL, storing amounts with explicit ISO 4217 currency codes.
- **Status**: Accepted.

## ADR-006: API Integration Strategy
- **Context**: External ERP, accounting, and economic APIs require secrets protection and resilient transport.
- **Decision**: Implement `ExternalIntegrationAdapter` and `apiRequest` with timeouts, bounded retries, request IDs, and server-side proxy enforcement for private API keys.
- **Status**: Accepted.

## ADR-007: Offline Synchronization
- **Context**: Hybrid offline support is required, but financial transactions must never suffer silent overwrites.
- **Decision**: Use an IndexedDB outbox queue (`OfflineOutboxEntry`) with `idempotencyKey`, `baseVersion`, and `SERVER_VALIDATION_REJECT_ON_STALE` conflict resolution—explicitly banning blind Last-Write-Wins (LWW).
- **Status**: Accepted (Contract implemented in Phase 1; worker in Phase 2–3).

## ADR-008: AI Provider Abstraction
- **Context**: `@google/genai` is present for Integrated AI, and `GEMINI_API_KEY` must remain strictly server-side.
- **Decision**: Isolate AI calls behind a server-side adapter interface in Phase 3 so the browser never handles API secrets and outputs remain grounded in versioned calculation runs.
- **Status**: Accepted.

## ADR-009: Deployment Strategy
- **Context**: Hosting must remain flexible across Cloud Run / container / Node+Vite environments.
- **Decision**: Standardize static Vite production build (`npm run build`) with optional Express server entry (`server.ts`) on port 3000 when backend proxy routes are added in Phase 2.
- **Status**: Accepted.

## ADR-010: Testing Strategy
- **Context**: Vite 8 is installed; heavy overlapping test frameworks introduce peer dependency churn.
- **Decision**: Use Node 22 native `node:test` + `tsx --test` for fast unit/domain testing in Phase 1, adding Supabase RLS integration tests and Playwright E2E in Phase 2.
- **Status**: Accepted.
