# 14 — Known Issues & Open Risks

1. **KI-01 (High) — Supabase Project Not Yet Provisioned / Linked**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are blank placeholders in `.env.example`. Live authentication, session refresh, and PostgreSQL RLS multi-tenant tests cannot execute until connected to a live Supabase project.
2. **KI-02 (Medium) — No ESLint Configuration**: `npm run lint` executes `tsc --noEmit` only. Adding ESLint with `eslint-plugin-react-hooks` and security rules is recommended at the start of Phase 2.
3. **KI-03 (Medium) — No `package-lock.json` Lockfile**: `npm audit` could not be executed cleanly without a committed lockfile. Generate lockfile before production CI/CD.
4. **KI-04 (Low) — Client-Side State Routing**: Navigation currently uses `RouteId` React state (`src/App.tsx`). URL-based routing (`react-router-dom`) should be introduced in Phase 2 to support deep-linked financial reports and OAuth redirects.
5. **KI-05 (Low) — Client-Only Audit Stream**: `src/lib/logger.ts` streams structured logs in memory during Phase 1; Phase 2 must persist audit records to `public.audit_logs` via authenticated server/Edge Function calls.
