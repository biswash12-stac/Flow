# Flow — Software Requirements Specification (SRS)
**Version:** 0.1
**Status:** Draft
**Standard reference:** Loosely follows IEEE 830 structure, trimmed for a solo/portfolio project

---

## 1. Introduction

### 1.1 Purpose
Defines functional and non-functional requirements for Flow's MVP so implementation has a fixed contract to build against.

### 1.2 Scope
Covers Authentication, Dashboard, Expense Tracker, Fitness Tracker, Assignment Manager, Goal Tracker, and Basic Analytics — as defined in the PRD.

### 1.3 Definitions
- **User** — an authenticated account in the system.
- **Resource** — any data object owned by a user (expense, workout, assignment, goal).
- **Owner isolation** — a resource is only readable/writable by the user who created it.

---

## 2. Functional Requirements

### FR-1 Authentication
- FR-1.1 Users can register with email + password (password hashed, never stored plaintext).
- FR-1.2 Users can log in and receive a JWT access token.
- FR-1.3 Protected routes reject requests without a valid, unexpired token.
- FR-1.4 Passwords must meet a minimum strength policy (min length, not on a common-password blocklist).
- FR-1.5 (Future) Refresh tokens for session renewal without re-login.

### FR-2 Expense Tracker
- FR-2.1 User can create, read, update, delete (CRUD) an expense entry (amount, category, date, note).
- FR-2.2 User can filter/list expenses by date range and category.
- FR-2.3 User can retrieve a total spend summary for a given period.
- FR-2.4 All expense endpoints are scoped to the authenticated user only.

### FR-3 Fitness Tracker
- FR-3.1 User can CRUD a workout/activity entry (type, duration, date, metrics e.g. reps/distance).
- FR-3.2 User can view activity history over time (for trend charts).
- FR-3.3 All fitness endpoints are scoped to the authenticated user only.

### FR-4 Assignment Manager
- FR-4.1 User can CRUD an assignment (title, subject, due date, status: pending/in-progress/done).
- FR-4.2 User can filter assignments by status and due date.
- FR-4.3 System flags overdue assignments (computed, not stored).

### FR-5 Goal Tracker
- FR-5.1 User can CRUD a goal (title, target, deadline, progress value).
- FR-5.2 User can update progress incrementally.
- FR-5.3 System computes percent-complete and flags goals nearing deadline.

### FR-6 Dashboard
- FR-6.1 Dashboard aggregates today's data across all modules in a single API response (or a small set of parallel calls).
- FR-6.2 Dashboard shows: today's expenses, today's/this-week's workouts, upcoming assignments, active goal progress.

### FR-7 Basic Analytics
- FR-7.1 Expense trend over time (weekly/monthly totals by category).
- FR-7.2 Fitness consistency (sessions per week/month).
- FR-7.3 Assignment completion rate.
- FR-7.4 Goal progress overview.

---

## 3. Non-Functional Requirements

### NFR-1 Security
- All secrets (JWT signing key, DB URI) in environment variables, never committed.
- Passwords hashed with bcrypt (or equivalent), salted.
- Input validation on every write endpoint (reject malformed/oversized payloads).
- Rate limiting on auth endpoints to slow brute-force attempts.
- CORS restricted to known frontend origin(s).

### NFR-2 Data Integrity
- Every resource document stores an `owner` (user ID) field; every query is filtered by it.
- Mongoose schema-level validation for required fields and types.

### NFR-3 Performance
- List endpoints must support pagination (avoid unbounded result sets).
- Common queries (by owner + date range) should be indexed.

### NFR-4 Maintainability
- Modular folder structure: one module = one set of routes/controller/model/service.
- Consistent error-handling middleware across all routes.
- Environment-based config (dev/test/prod) via `.env` files, not hardcoded values.

### NFR-5 Scalability
- Stateless API (JWT, no server-side session) so it can horizontally scale later.
- Database queries designed for per-user scale first, multi-tenant scale second.

### NFR-6 Testability
- Business logic separated from route handlers (service layer) so it's unit-testable without spinning up HTTP.

---

## 4. External Interface Requirements
- **API:** REST/JSON over HTTPS, documented in `03_API_Specification.md`.
- **Frontend ↔ Backend:** Next.js frontend consumes the Express API via `fetch`/an API client, using stored JWT in requests.

## 5. Constraints
- Solo developer; requirements are intentionally scoped to what one person can build and maintain feature-by-feature.
- MongoDB is the only supported data store for v1 (no SQL migration path required at MVP).

## 6. Acceptance Criteria (MVP Definition of Done)
- [ ] User can register, log in, and access protected routes with a JWT.
- [ ] All 5 core modules (Expense, Fitness, Assignment, Goal, Dashboard) support full CRUD where applicable, scoped per-user.
- [ ] Basic Analytics returns at least one meaningful aggregate per module.
- [ ] All list endpoints paginated.
- [ ] All write endpoints validate input and return consistent error shapes.
- [ ] No secrets committed to the repository.

---
*Related documents: PRD, System Architecture Document, Database Schema Design, API Specification, Development Roadmap.*
