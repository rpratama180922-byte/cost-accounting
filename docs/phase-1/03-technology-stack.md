# 03 — Technology Stack Assessment

| Category | Current Technology | Version | Status | Recommendation |
| --- | --- | --- | --- | --- |
| Frontend | React | ^19.0.1 | Active | Keep — modern concurrent UI foundation |
| Framework | Vite | ^8.3.0 | Active | Keep — fast bundling & clean static/SSR flexibility |
| Language | TypeScript | ^7.0.2 | Active | Keep — `"strict": true` enabled in Phase 1 |
| UI Library | Custom Design System (`src/components/ui`) + Lucide | ^0.546.0 | Active | Standardize — high-density tabular terminal primitives |
| Styling | Tailwind CSS v4 | ^4.3.3 | Reconfigured | Keep — `@custom-variant dark` + semantic CSS variables added |
| State Management | React Context (`ThemeContext`, `AppSessionContext`) | React 19 | Active | Keep for Phase 1; evaluate TanStack Query in Phase 2 for server cache |
| Routing | Typed `RouteId` state shell | Phase 1 | Baseline | Keep lightweight for Phase 1; adopt URL router (`react-router`) in Phase 2 |
| Financial Math | `decimal.js` | Installed | Active | Keep — mandatory 28-digit `ROUND_HALF_UP` decimal precision |
| Database | Supabase PostgreSQL | SQL Migration | Prepared | Provision Supabase project & apply `supabase/migrations/` |
| Authentication | `@supabase/supabase-js` | Installed | Prepared | Keep — guards unconfigured envs safely |
| Backend | Express (`server.ts` pattern) / Supabase Edge Functions | ^4.21.2 | Ready | Use server-side proxy for AI/external keys in Phase 2–3 |
| API | Typed Fetch `apiRequest` + Adapter contract | Phase 1 | Baseline | Extend with Zod schema validation in Phase 2 |
| Testing | Node 22 `node:test` via `tsx --test` | ^4.21.0 | Active | Keep — zero peer-dependency conflicts with Vite 8; add Playwright in Phase 2 |
| Hosting | Cloud Run / Static + Node Server | Flexible | Ready | `npm run build` verified |
| PWA / Offline | Outbox Contract (`OfflineOutboxEntry`) | Phase 1 Spec | Planned | Add Service Worker + IndexedDB + Sync Worker in Phase 2–3 |
