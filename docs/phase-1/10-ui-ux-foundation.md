# 10 — UI/UX & Design System Foundation

## 1. Design Concept: Enterprise Financial Intelligence Terminal
- **Default Theme**: Dark Mode (`#060b16` deep navy canvas, `#0c1424` surface, `#131e33` elevated, `#06b6d4` cyan/teal primary accent).
- **Light Mode Alternative**: Full semantic token parity (`#f8fafc` canvas, `#ffffff` surface, `#0284c7` accent) wired via `@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css`.
- **Typography**: `Plus Jakarta Sans` (display/headings), `DM Sans` (body prose), `JetBrains Mono` with `tabular-nums` (financial metrics, rates, timestamps).

## 2. Core Component Standardization (`src/components/ui/`)
- `Button`: Primary, secondary, ghost, danger variants; single-line labels (`whitespace-nowrap shrink-0`).
- `TextInput`, `SearchInput`, `CurrencyInput`, `SelectInput`: Accessible labels, ISO 4217 prefix on `CurrencyInput`, right-aligned tabular numbers.
- `SurfacePanel`: Single-elevation hairline container (`border-subtle`), zero nested card shadows or left accent stripes.
- `DataTable`: Compact row density, tabular-nums numeric alignment, built-in `TableSkeleton`, `EmptyState`, `ErrorState`, and pagination.
- `Feedback`: `Alert` (explicit semantic label + icon, never hue-only), `Modal`, `EmptyState`, `ErrorState`.

## 3. Navigation Architecture (`src/app/config/navigation.ts`)
- 7 groups: **Overview**, **Financial Management**, **Cost Management**, **Planning & Control**, **Business Intelligence**, **AI Intelligence**, **Administration**.
- Responsive `TerminalShell` with persistent 260px sidebar on desktop and slide-over drawer on tablet/mobile.
