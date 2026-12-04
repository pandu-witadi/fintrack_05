# 00_SKELETON

## Current Phase Status

### What exists
- Backend Fastify scaffold with health endpoint at `/api/health`
- MongoDB connection using Mongoose
- Static file serving configured for frontend and uploads
- Frontend Vite React skeleton with Tailwind CSS
- Environment configuration with Zod validation
- Basic monorepo layout aligning with specs

### What is missing
- User authentication (login, register, JWT handling)
- All domain models (User, Project, BudgetGroup, Budget, Actual, Transaction, Reference)
- Frontend routing and navigation
- Feature-based component structure
- Type synchronization between frontend and backend


## Domain Model

### Entities

| Entity       | Key Fields                                                               | Relationships                  |
|--------------|--------------------------------------------------------------------------|--------------------------------|
| User         | email (unique), hashedPassword, name, defaultProjectId                   | One-to-many Projects           |
| Project      | name, code, tags, note, isFlagged, isDone, isActive                      | One-to-many BudgetGroups       |
| BudgetGroup  | name, tags, note, isDone, budgetIds, type (income|expense), projectId    | One-to-many Budgets            |
| Budget       | amount, tags, type, actualIds, isDone, projectId                         | One-to-many Actuals            |
| Actual       | amount, tags, isDone, date, projectId, budgetId, transactionId           | Belongs to Budget, Transaction |
| Transaction  | amount, amountPaid, type, isDone, date, note, projectId, actualIds       | Has many Actuals               |
| Reference    | name, type, value, associatedId, projectId                               | References any entity          |

### Data Flow

```
User → Projects → BudgetGroups → Budgets → Actuals/Transactions
```


## Phase 00: Foundation

### Objective
Establish the core scaffolding and model layer to enable feature development.


### Deliverables

1. **Shared Types Package**
   - `shared/types/` with TypeScript interfaces
   - Type synchronization between backend and frontend
   - API request/response type definitions

2. **Backend Feature Modules**
   - `features/` directory with feature folders
   - Each feature contains: model, routes, service, controller
   - Mongoose schemas with compound indexes
   - Zod validation schemas

3. **Frontend Feature Structure**
   - `features/` directory mirroring backend
   - `api/` for typed clients
   - `components/` for reusable UI
   - `pages/` for route-level components
   - `hooks/` for custom hooks

4. **Authentication System**
   - User registration with email verification
   - Login with JWT access token + refresh token cookie
   - Protected routes with auth guard
   - Password hashing with bcrypt
   - User session management

5. **Database Configuration**
   - Connection pooling
   - Connection lifecycle management
   - Indexes on frequently queried fields
   - Population strategy for references


### Blocking Items

- [ ] Create shared types package with all domain interfaces
- [ ] Set up MongoDB connection with proper error handling
- [ ] Implement User model with validation and indexes
- [ ] Implement Project model with validation and indexes
- [ ] Implement BudgetGroup model with validation and indexes
- [ ] Implement Budget model with validation and indexes
- [ ] Implement Actual model with validation and indexes
- [ ] Implement Transaction model with validation and indexes
- [ ] Implement Reference model with validation and indexes
- [ ] Implement auth routes (register, login, refresh, logout)
- [ ] Implement auth service with JWT generation
- [ ] Add JWT middleware for protected routes
- [ ] Implement user routes (me, update)
- [ ] Set up React Router with routes for each feature
- [ ] Implement auth context/provider
- [ ] Create login and register pages
- [ ] Set up protected route wrapper


### Out of Scope for Phase 00

- File upload functionality (Reference.type: file)
- Real-time updates
- Advanced filtering/sorting
- Export/import features
- Reporting dashboard
- Team sharing features



## Verification

- All models compile without errors
- Auth endpoints return 200/400/401 as expected
- Database indexes are created on startup
- Frontend builds successfully to `backend_fastify/dist/public`
- Static file serving works for frontend and uploads



## Next Phase

Phase 01: CRUD operations for user domain entity with full list/create/update/delete endpoints.