# Flow — System Architecture Document
**Version:** 0.1

---

## 1. High-Level Architecture

```
┌─────────────────┐        HTTPS/JSON        ┌──────────────────┐
│   Next.js UI     │ ───────────────────────► │   Express API     │
│  (Tailwind CSS)  │ ◄─────────────────────── │   (Node.js)       │
└─────────────────┘        JWT in header      └────────┬─────────┘
                                                          │ Mongoose
                                                          ▼
                                                ┌──────────────────┐
                                                │    MongoDB        │
                                                └──────────────────┘
```

- **Frontend and backend are separate deployables** (Next.js app, Express API), communicating over REST/JSON.
- **Auth model:** stateless — JWT issued at login, sent as `Authorization: Bearer <token>` on every protected request. No server-side session store.

## 2. Backend Folder Structure (Express)

```
/server
  /src
    /config          → db connection, env loading
    /middleware       → auth.js, errorHandler.js, validate.js, rateLimiter.js
    /modules
      /auth
        auth.routes.js
        auth.controller.js
        auth.service.js
        user.model.js
      /expenses
        expense.routes.js
        expense.controller.js
        expense.service.js
        expense.model.js
      /fitness
        ...
      /assignments
        ...
      /goals
        ...
      /analytics
        analytics.routes.js
        analytics.controller.js
        analytics.service.js
    /utils            → jwt.js, hash.js, pagination.js
    app.js             → express app + middleware wiring
    server.js           → entrypoint, starts the app
  .env
  package.json
```

**Why this shape:** each module is self-contained (routes → controller → service → model), matching the "modular design" principle. The `service` layer holds business logic and is unit-testable independent of HTTP, satisfying NFR-6.

## 3. Request Flow (example: create expense)

1. `POST /api/expenses` hits Express router.
2. `auth.middleware` verifies JWT, attaches `req.user`.
3. `validate.middleware` checks request body against a schema (e.g. Zod/Joi).
4. `expense.controller` calls `expense.service.createExpense(userId, data)`.
5. Service applies business rules, calls `expense.model` (Mongoose) to persist, setting `owner: userId`.
6. Controller returns JSON response; errors bubble to a centralized `errorHandler` middleware.

## 4. Frontend Structure (Next.js, high level)

```
/app or /pages
  /dashboard
  /expenses
  /fitness
  /assignments
  /goals
  /analytics
  /auth (login, register)
/lib
  apiClient.js       → wraps fetch, attaches JWT, handles refresh/401
/components
  /ui                → shared Tailwind components
  /charts             → analytics visualizations
```

## 5. Cross-Cutting Concerns
- **Error handling:** single centralized Express error-handling middleware; consistent JSON error shape `{ error: { message, code } }`.
- **Validation:** schema-based validation per route (reject early, before touching the DB).
- **Pagination:** shared utility (`?page=&limit=`) applied to every list endpoint.
- **Logging:** basic request logging middleware (method, path, status, latency) for local debugging; can swap for a structured logger later.
- **Config:** all environment-specific values (`PORT`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRY`) via `.env`, never hardcoded.

## 6. Deployment (MVP-level)
- Backend: any Node-friendly host (Render/Railway/Fly.io) — stateless, so horizontally scalable later.
- Database: MongoDB Atlas free tier initially.
- Frontend: Vercel (native Next.js support).
- CORS locked to the deployed frontend origin.

## 7. Build Order (maps to PRD's "one feature at a time")
1. Project scaffolding + DB connection + error/validation middleware skeleton.
2. Auth module (already in progress — register/login/JWT-protected route done).
3. Expense module (CRUD + pagination) — next practice target (Todo API is the training exercise for this pattern).
4. Fitness module.
5. Assignment module.
6. Goal module.
7. Dashboard (aggregates the above).
8. Analytics (depends on all data modules existing).

## 8. Future Architecture Notes
- Multi-user support requires no structural change — `owner` field + JWT-derived `req.user.id` already isolate data per user; scaling further would mean adding indexes, rate limits per user, and possibly moving analytics to scheduled aggregation jobs instead of on-demand queries.
- Notifications/Recommendation/Decision Engine (future roadmap) would likely need a background job runner (e.g. node-cron or a queue) — not needed at MVP.

---
*Related documents: PRD, SRS, Database Schema Design, API Specification, Development Roadmap.*
