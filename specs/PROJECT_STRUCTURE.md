# 01_PROJECT_STRUCTURE

## Directory layout

```
mern-project/
├── backend/                     # Node.js + Fastify + MongoDB
│   ├── src/
│   │   ├── config/              # DB connection, env setup
│   │   ├── middlewares/         # Global auth guard, error handler
│   │   ├── modules/             # Feature folders
│   │   │   ├── auth/
│   │   │   │   ├── auth.controller.js
│   │   │   │   ├── auth.routes.js
│   │   │   │   ├── auth.service.js
│   │   │   │   └── auth.validation.js
│   │   │   ├── projects/
│   │   │   │   ├── project.controller.js
│   │   │   │   ├── project.model.js      # Mongoose schema
│   │   │   │   ├── project.routes.js
│   │   │   │   └── project.service.js
│   │   │   ├── budgetGroups/
│   │   │   │   ├── budgetGroup.model.js
│   │   │   │   ├── budgetGroup.routes.js
│   │   │   │   └── budgetGroup.service.js
│   │   │   ├── budgets/
│   │   │   │   ├── budget.model.js
│   │   │   │   ├── budget.routes.js
│   │   │   │   └── budget.service.js
│   │   │   ├── actuals/
│   │   │   │   ├── actual.model.js
│   │   │   │   ├── actual.routes.js
│   │   │   │   └── actual.service.js
│   │   │   ├── transactions/
│   │   │   │   ├── transaction.model.js
│   │   │   │   ├── transaction.routes.js
│   │   │   │   └── transaction.service.js
│   │   │   └── references/
│   │   │       ├── reference.model.js
│   │   │       ├── reference.routes.js
│   │   │       └── reference.service.js
│   │   ├── shared/              # Reusable helpers, custom error classes
│   │   ├── app.js               # Fastify app setup & route mounting
│   │   └── server.js            # Server entry point
│   └── package.json
│
├── frontend/                    # React
│   ├── src/
│   │   ├── app/                 # Router, global store, providers
│   │   ├── features/            # Mirrors backend domains
│   │   │   ├── auth/
│   │   │   │   ├── api/         # Axios/fetch calls to /api/auth
│   │   │   │   ├── components/  # LoginForm, RegisterForm
│   │   │   │   ├── hooks/       # useAuth, useLogin
│   │   │   │   └── index.js     # Public exports
│   │   │   ├── projects/
│   │   │   │   ├── api/         # API calls to /api/projects
│   │   │   │   ├── components/  # ProjectCard, ProjectList
│   │   │   │   ├── pages/       # ProjectsPage, ProjectDetailPage
│   │   │   │   └── index.js
│   │   │   ├── budgetGroups/
│   │   │   │   ├── api/
│   │   │   │   ├── components/
│   │   │   │   ├── pages/
│   │   │   │   └── index.js
│   │   │   ├── budgets/
│   │   │   │   ├── api/
│   │   │   │   ├── components/
│   │   │   │   ├── pages/
│   │   │   │   └── index.js
│   │   │   ├── actuals/
│   │   │   │   ├── api/
│   │   │   │   ├── components/
│   │   │   │   ├── pages/
│   │   │   │   └── index.js
│   │   │   ├── transactions/
│   │   │   │   ├── api/
│   │   │   │   ├── components/
│   │   │   │   ├── pages/
│   │   │   │   └── index.js
│   │   │   └── references/
│   │   │       ├── api/
│   │   │       ├── components/
│   │   │       ├── pages/
│   │   │       └── index.js
│   │   ├── shared/              # Reusable UI (Button, Modal), utils, API client
│   │   └── main.jsx
│   └── package.json
│
└── package.json                 # Optional root scripts (e.g., concurrently)
```

## Key principles

- Each feature is isolated and self-contained
- Features should not directly import from other features
- Features can import from `shared/` and `core/`
- Easy to add, remove, or refactor features independently
- Backend modules mirror frontend feature names for parity

## Feature structure (both backend and frontend)

```
feature/
├── api/          # API service calls (frontend) / routes (backend)
├── components/   # UI components
├── pages/        # Route-level page components (frontend)
├── hooks/        # Custom hooks (frontend)
├── types/        # TypeScript interfaces (frontend)
├── index.js      # Public exports
```

## Backend module details

Each module contains:

| File                   | Purpose                                      |
|------------------------|----------------------------------------------|
| `{feature}.model.js`   | Mongoose schema definition                   |
| `{feature}.routes.js`  | Fastify routes, validation, error handling   |
| `{feature}.service.js` | Business logic, data access, validation      |
| `{feature}.controller.js` | Request handler, response formatting    |
| `{feature}.validation.js` | Input validation schemas               |

## Frontend feature details

Each feature provides:

| Directory | Purpose                                      |
|-----------|----------------------------------------------|
| `api/`    | Typed API clients (axios/fetch)              |
| `components/` | Reusable components for this feature     |
| `pages/`  | Route-level pages (one per route)            |
| `hooks/`  | Custom hooks encapsulating feature logic     |
| `index.js`| Barrel exports for clean imports            |

## Shared code

| Location         | Purpose                                      |
|------------------|----------------------------------------------|
| `shared/`        | Cross-feature reusable code                  |
| `core/` (frontend) | Global layouts, theme, third-party wrappers |
| `shared/types/`  | Shared TypeScript interfaces                 |