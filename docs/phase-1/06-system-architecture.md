# 06 — Final System Architecture

## 1. Architectural Principles
1. **Modular Domain Boundaries**: Clear separation between Presentation, Application Services, Pure Domain Logic, Data Access, and External Integrations.
2. **Multi-Tenant Data Isolation**: Every tenant entity carries `organization_id` protected by PostgreSQL RLS (`is_org_member`, `has_org_permission`).
3. **Decimal-Safe Financial Integrity**: Zero IEEE-754 floating-point math for money; strict ISO 4217 currency separation.
4. **Versioned & Reproducible Calculations**: All cost allocations and forecasts link inputs, formula version, assumption version, and FX version.
5. **Offline-Aware & Idempotent**: Outbox mutations use `idempotencyKey` and `baseVersion` (no blind Last-Write-Wins).

## 2. Logical Architecture Diagram
```mermaid
flowchart TB
  subgraph Presentation["Presentation Layer (React 19 + Tailwind v4)"]
    Shell["TerminalShell & Navigation"]
    UI["Design System UI Primitives"]
    Modules["Domain Views (Overview, IAM, Admin, Planned)"]
  end

  subgraph Application["Application Layer"]
    SessionCtx["AppSessionContext & RBAC Guard"]
    ErrorLog["AppError Mapper & Redacting Logger"]
  end

  subgraph Domain["Domain Layer (Pure TypeScript)"]
    Decimal["Decimal.js Monetary & FX Engine"]
    RBAC["10-Role / 16-Permission Policy Matrix"]
    Types["Strict Domain & DB Contracts"]
  end

  subgraph Integration["Integration & Offline Layer"]
    ApiClient["ApiClient (Timeout, Retry, Validation)"]
    Outbox["OfflineOutboxEntry Contract"]
    ServerProxy["Server Proxy / Edge Functions (Phase 2+)"]
  end

  subgraph Data["Data Layer (Supabase)"]
    SupaAuth["Supabase Auth"]
    SupaPG["Supabase PostgreSQL + RLS"]
    SupaStorage["Supabase Storage"]
  end

  Presentation --> Application
  Application --> Domain
  Application --> Integration
  Application --> SupaAuth
  Integration --> ServerProxy
  ServerProxy --> SupaPG
  Application --> SupaPG
```

## 3. Authentication & Authorization Flow
```mermaid
sequenceDiagram
  actor User
  participant UI as SettingsAuthView / Shell
  participant SupaAuth as Supabase Auth
  participant PG as PostgreSQL (RLS)

  User->>UI: Submit credentials
  UI->>SupaAuth: signInWithPassword()
  SupaAuth-->>UI: JWT Session (access_token)
  UI->>PG: Query tenant table with JWT
  PG->>PG: Evaluate is_org_member() & has_org_permission()
  alt Authorized
    PG-->>UI: Scoped tenant rows
  else Unauthorized / Cross-Tenant
    PG-->>UI: Empty set / 403 RLS denial
  end
```

## 4. Module Boundaries (14 Core Domains)
1. **Core Platform** (`src/app/`, `src/lib/`): Env config, errors, logging, decimal precision.
2. **Organization Management** (`organizations`, `branches`, `departments`).
3. **Identity & Access Management** (`user_profiles`, `roles`, `permissions`, `organization_members`, `src/lib/rbac.ts`).
4. **Master Data** (`cost_centers`, Phase 2 `chart_of_accounts`).
5. **Financial Data** (Phase 2: Revenue, Expenses, Transactions, FX Ledger).
6. **Cost Accounting** (Phase 2: Cost Structure, Allocation Rules, Unit Economics).
7. **Calculation Engine** (Phase 2: Versioned deterministic allocation & margin engine).
8. **Financial Reporting** (Phase 2: Management P&L, Variance statements).
9. **Planning & Forecasting** (Phase 2–3: Budgets, Rolling Forecasts, Scenarios).
10. **Business Intelligence** (Phase 3: Cross-dimensional analytics & benchmarks).
11. **AI Intelligence** (Phase 3: Server-side `@google/genai` adapter).
12. **External Data Integration** (`src/services/integrations/adapter.ts`).
13. **Offline Synchronization** (`OfflineOutboxEntry` + Phase 2–3 IndexedDB Sync Worker).
14. **Audit & Governance** (`audit_logs`, `src/lib/logger.ts`).
