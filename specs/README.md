# fintrack 05

## Mandatory first steps

1. **Read `PROJECT_STRUCTURE.md`** — Understand the directory layout before writing code.

## Impact

**End user** — Multi-project managers, freelancers, small teams tracking expenses and revenue across several ventures. Fast page loads and responsive interactions reduce friction in daily logging.

**Maintainer** — Single-codebase foundation for future phases (reports, exports, team sharing). Minimal bundle size and optimized DB queries scale to 10× more users without architecture change.

## Scope

**In-scope**
- Multi-tenant project space (per-project budgets, expenses, income)
- Fastify REST API with JWT auth
- Mongoose models with compound indexes and lean queries
- React SPA with Vite, React Router, Zustand
- Tailwind CSS + shadcn/ui components
- Database optimization: indexes, pagination, query projection

**Out-of-scope**
- Real-time collaboration
- Payment gateway integration
- Mobile app
- Advanced reporting/exports

## Data shape

**Domain model**
- `User` — email (unique), hashedPassword, name, defaultProjectId
- `Project` — name, code, tags, note, one flag, done flag, active flag
- `BudgetGroup` — name, tags, note, done flag, array of budgetIds, type (income | expense), projectId
- `Budget` — amount, tags, type (income | expense), array of actualIds, done flag, projectId
- `Actual` — amount, tags, done flag, date, projectId, budgetId, transactionId
- `Transaction` — amount, amountPaid, type (income | expense), done flag, date, note, projectId, array of actualIds
- `Reference` — name, type, value, associatedId, projectId

**Structuring organization**
- Feature-based directory structure per `features/`
- Shared `types/` package for cross-boundary interfaces

## Main tech

| Layer     | Tech                      | Notes                                           |
|-----------|---------------------------|-------------------------------------------------|
| Runtime   | Node.js 20+               | ESM, TypeScript strict                          |
| Backend   | Fastify                   | Plugins for auth, validation, serialization     |
| DB        | MongoDB + Mongoose        | Schema-level validation, virtuals, indexes      |
| Frontend  | React 18                  | Vite, React Router v6, Zustand for state        |
| Styling   | Tailwind CSS + shadcn/ui  | Utility-first, accessible components            |
| Build     | Vite                      | Code-splitting, dynamic imports                 |
| Auth      | JWT                       | Short-lived access, refresh in HTTP-only cookie |

## Throughput checkpoint

- **Blocking first steps** — Initialize monorepo structure, Fastify scaffold, MongoDB connection, React Vite setup, shadcn install
- **Independent workstreams** — Backend modules/models, frontend features, shared types, auth flow
- **Shared mutable state** — No shared mutable DB state; each request creates isolated session
- **Smallest safe decomposition** — Single owner for backend, single owner for frontend; shared types package

## Verification

- **Backend** — Fastify test harness with `supertest`, expect 200/400/401 responses
- **Frontend** — React Testing Library for components, Vitest for stores
- **Integration** — End-to-end: login → create project → add budget group → add budget → log actual/transaction → verify totals
- **Bundle size** — `vite-bundle-visualizer`, target < 150 KB gzipped JS initial load
- **DB speed** — Mongoose `explain('executionStats')` on critical queries, p95 < 50 ms

## Open decisions

| Decision                                  | Tradeoff                                                  |
|-------------------------------------------|-----------------------------------------------------------|
| Zustand vs Context                        | Zustand simpler for cross-cutting state, better devtools  |
| monorepo vs separate repos                | Monorepo eases shared types, heavier tooling              |
| JWT vs session cookies                    | JWT stateless, easier horizontal scaling                  |
| Tailwind + shadcn vs custom design system | Fast shipping, accessibility built-in                     |
| Feature-based backend (modules/) vs REST  | Aligns with frontend features, clearer domain ownership   |