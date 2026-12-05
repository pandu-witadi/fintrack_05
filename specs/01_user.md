# 01_USER

## Current Phase Status

### What exists
- Backend Fastify scaffold with health endpoint at `/api/health`
- MongoDB connection using Mongoose
- User schema with the following fields:
  - `email` (unique, lowercase, trimmed)
  - `password` (optional, excluded from select by default)
  - `name` (default: "", trimmed)
  - `fullname` (default: "", trimmed)
  - `role` (enum: "user", "admin", "finance", "vendor", "guest", "government", default: "user")
  - `type` (enum: "individual", "corporate", "government", "other", default: "individual")
  - `bankInfo` (array of bank entries with bank, accountNo, name)
  - `deposit` (object with total and detail array)
  - `createdAt` (default: Date.now)

### What is missing
- User CRUD routes (register, login, list, get, update, delete)
- User service layer with business logic
- Input validation schemas
- Password hashing with bcrypt
- JWT authentication
- Frontend user management pages
- Admin setup script for initial user creation

## Domain Model

### User Entity

| Field      | Type                    | Constraints                                                           |
|------------|-------------------------|-----------------------------------------------------------------------|
| email      | string                  | unique, lowercase, required, trimmed                                  |
| password   | string                  | optional, select: false                                               |
| name       | string                  | default: "", trimmed                                                  |
| fullname   | string                  | default: "", trimmed                                                  |
| role       | enum                    | "user" \| "admin" \| "finance" \| "vendor" \| "guest" \| "government" |
| type       | enum                    | "individual" \| "corporate" \| "government" \| "other"                |
| bankInfo   | array of objects        | bank (string), accountNo (string), name (string)                      |
| deposit    | object                  | total (number), detail (array of transactions)                        |
| createdAt  | date                    | default: Date.now                                                     |

### Bank Entry Schema

| Field      | Type    | Constraints          |
|------------|---------|----------------------|
| bank       | string  | trimmed, default: "" |
| accountNo  | string  | trimmed, default: "" |
| name       | string  | trimmed, default: "" |

### Deposit Entry Schema

| Field      | Type    | Constraints                              |
|------------|---------|------------------------------------------|
| sign       | string  | enum: "+" \| "-", default: "+"           |
| amount     | number  | default: 0                               |
| note       | string  | default: ""                              |
| date       | date    | default: Date.now                        |

## Phase 01: User Domain CRUD

### Objective
Implement full CRUD operations for the User domain entity with authentication support.

### Deliverables

1. **Backend Feature Structure**
   ```
   backend/src/features/user/
   ├── user.model.js      # Mongoose schema (from spec)
   ├── user.routes.js     # Fastify routes
   ├── user.service.js    # Business logic
   ├── user.controller.js # Request handlers
   └── user.validation.js # Zod validation schemas
   ```

2. **Service Layer**
   - User registration with email validation
   - Password hashing with bcrypt
   - User authentication with JWT
   - Password verification
   - Access token generation

3. **Validation Schemas**
   - Register: email, password, name, fullname, role, type
   - Login: email, password
   - Update: partial user fields
   - Response: sanitized user object

4. **API Endpoints**

   | Method | Endpoint           | Description              | Auth    |
   |--------|--------------------|--------------------------|---------|
   | POST   | /api/users/register| Register new user        | None    |
   | POST   | /api/users/login   | Login user               | None    |
   | GET    | /api/users/me      | Get current user         | Required|
   | PUT    | /api/users/me      | Update current user      | Required|
   | DELETE | /api/users/me      | Delete current user      | Required|
   | GET    | /api/users         | List all users           | Admin   |
   | GET    | /api/users/:id     | Get user by ID           | Admin   |
   | PUT    | /api/users/:id     | Update user by ID        | Admin   |
   | DELETE | /api/users/:id     | Delete user by ID        | Admin   |

5. **Security**
   - Password hashing with bcrypt (cost: 10-12)
   - JWT access tokens (3 day expiry)
   - Password excluded from default queries
   - Role-based access control

6. **Frontend Integration**
   - Auth context/provider
   - Login page with email/password form
   - Protected dashboard with floating sidebar navigation (sidebar-04 pattern)
   - Route protection wrapper
   - User profile management

7. **Admin Setup**
   - Insert admin script at `backend_fastify/src/script/insert-admin.ts`
   - Script creates initial admin user with email `admin@mail.com`
   - Script outputs JWT token for initial authentication
   - Script excluded from build, runs via `tsx`
   - Package.json script: `npm run insert-admin`

8. **Database Optimization**
   - Use `.lean()` for read-only queries to skip Mongoose document overhead
   - Use `.select()` to project only needed fields
   - Typical 3-5x performance improvement with reduced memory usage
   - Only use full documents when `.save()`, virtuals, or methods are needed

### Implementation Steps

1. Create `user.model.js` with the provided schema
2. Create `user.validation.js` with Zod schemas
3. Create `user.service.js` with auth logic
4. Create `user.controller.js` with request handlers
5. Create `user.routes.js` with Fastify routes
6. Register the module in `app.js`
7. Test endpoints with `supertest`
8. Install shadcn/ui dependencies and configure sidebar component
9. Create frontend auth context
10. Create login page
11. Create dashboard page with sidebar (sidebar-04 pattern)
12. Add protected routes
13. Create `insert-admin.ts` script
14. Add `insert-admin` script to `package.json`
15. Exclude script from build via `tsconfig.json`
16. Use `.lean()` for read queries in user service layer
17. Use `.select()` to project only required fields

### Blocking Items

- [ ] Create user model with all required indexes
- [ ] Create validation schemas with Zod
- [ ] Implement password hashing with bcrypt
- [ ] Implement JWT token generation
- [ ] Create auth routes (register, login)
- [ ] Create protected routes (me, update, delete)
- [ ] Implement admin routes (list, get, update, delete by ID)
- [ ] Test all endpoints
- [ ] Install shadcn/ui dependencies and configure sidebar component
- [ ] Create auth context in frontend
- [ ] Create login page
- [ ] Create dashboard page with sidebar (sidebar-04 pattern)
- [ ] Implement protected routes
- [ ] Create `insert-admin.ts` script
- [ ] Add `insert-admin` script to `package.json`
- [ ] Exclude script from build via `tsconfig.json`
- [ ] Use `.lean()` for read queries in user service layer
- [ ] Use `.select()` to project only required fields

### Out of Scope for Phase 01

- Email verification flow
- Password reset flow
- Two-factor authentication
- Social login
- User profile picture upload
- Advanced user management features
- Register page (simple email/password auth, login only)
- Collapsible sidebar sections
- Sidebar with icons-only mode

## Verification

- All user endpoints return 200/400/400/401/403/404 as expected
- Password is never included in API responses
- JWT tokens are valid and expire correctly
- User list only returns sanitized user objects
- Admin roles can access all endpoints
- Non-admin users can only access their own profile
- Login page renders correctly
- Dashboard page renders with sidebar navigation
- Protected routes redirect unauthenticated users to login
- Admin script creates user successfully
- Admin script outputs valid JWT token
- Database queries use `.lean()` for read operations
- Database queries use `.select()` to project only required fields