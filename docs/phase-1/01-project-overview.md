# 01 — Project Overview: Cost Intelligence OS (Phase 1)

## 1. Product Vision & Strategic Scope
**Cost Intelligence OS** is an enterprise platform for cost accounting, management accounting, financial intelligence, budgeting/forecasting, external data integration, and AI-assisted decision support designed for both **SME** and **Enterprise** organizations across all industries.

## 2. Product Decisions Baseline
| Parameter | Decision |
| --- | --- |
| Product | Cost Intelligence OS |
| Target User | Both: SME and Enterprise |
| Accounting Depth | Cost Accounting (Fixed/Variable, Direct/Indirect, ABC, Unit Economics) |
| Industry | All Industries |
| AI | Integrated AI (Server-side provider abstraction) |
| Data Source | Manual + API + CSV/Excel |
| Offline | Hybrid (Outbox + Optimistic Concurrency — No blind LWW) |
| Currency | IDR + Multi-Currency (ISO 4217 + FX Governance) |
| Scope | Enterprise |
| Database | Supabase PostgreSQL with Row Level Security (RLS) |
| Authentication | Supabase Auth |
| Storage | Supabase Storage |
| Backend | Supabase Edge Functions / Express server-side proxy routes |
| Frontend | React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (retained from repository) |

## 3. Phase 1 Mandate
Phase 1 covers **Repository Audit, System Analysis, Architecture Finalization, Database & Security Foundation, Design System & Shell Standardization, Testing Baseline, and Technical Documentation**. Full business domain ledgers, cost allocation execution, and AI analysts are scoped to Phase 2 and Phase 3.
