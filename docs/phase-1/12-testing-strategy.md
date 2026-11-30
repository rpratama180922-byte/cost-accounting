# 12 — Testing Strategy & Quality Gates

## 1. Testing Pyramid
1. **Unit Testing (`npm test` -> `tsx --test tests/**/*.test.ts`)**: Pure domain logic — `decimal.ts` precision & FX conversion, `rbac.ts` permission matrix, `errors.ts` mapping, `logger.ts` redaction, and `adapter.ts` outbox contract.
2. **Component Testing (Phase 2)**: Form validation, `DataTable` states, responsive navigation drawer.
3. **Integration Testing (Phase 2)**: Live Supabase PostgreSQL queries, RLS cross-tenant isolation across multiple test accounts, Auth token refresh.
4. **End-to-End Testing (Phase 2–3)**: Login/logout, protected route guards, organization switching, cost allocation workflows.

## 2. Phase 1 Executed Verification Results
| Gate | Command | Result |
| --- | --- | --- |
| Type Checking | `npm run lint` (`tsc --noEmit` with `strict: true`) | **Passed** (0 errors) |
| Production Build | `npm run build` (`vite build`) | **Passed** (`dist/` compiled) |
| Unit Tests | `npm test` (`tsx --test tests/**/*.test.ts`) | **Passed** (11/11 tests passed, 0 failed) |
| Live Supabase RLS Test | N/A | **Not Executed** (Requires live Supabase URL & anon key) |
| ESLint / Prettier | N/A | **Not Configured** (No ESLint config in starter repo) |
