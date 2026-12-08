# Flow — API Specification
**Version:** 0.1
**Base URL:** `/api`
**Auth:** `Authorization: Bearer <JWT>` required on all routes except register/login.

---

## Conventions
- All responses JSON.
- Success shape: `{ data: ... }` (list endpoints: `{ data: [...], pagination: { page, limit, total } }`)
- Error shape: `{ error: { message, code } }`
- Pagination query params on all list endpoints: `?page=1&limit=20`
- Dates: ISO 8601 strings.

---

## Auth
| Method | Route | Description | Auth |
|---|---|---|---|
| POST | `/auth/register` | Create user account | No |
| POST | `/auth/login` | Log in, returns JWT | No |
| GET | `/auth/me` | Get current user profile | Yes |

## Expenses
| Method | Route | Description |
|---|---|---|
| GET | `/expenses` | List expenses (paginated, filterable by `startDate`, `endDate`, `category`) |
| POST | `/expenses` | Create expense |
| GET | `/expenses/:id` | Get single expense (owner-only) |
| PUT | `/expenses/:id` | Update expense (owner-only) |
| DELETE | `/expenses/:id` | Delete expense (owner-only) |
| GET | `/expenses/summary` | Total spend for a period, grouped by category |

## Fitness
| Method | Route | Description |
|---|---|---|
| GET | `/workouts` | List workouts (paginated, filterable by date range/type) |
| POST | `/workouts` | Create workout |
| GET | `/workouts/:id` | Get single workout |
| PUT | `/workouts/:id` | Update workout |
| DELETE | `/workouts/:id` | Delete workout |

## Assignments
| Method | Route | Description |
|---|---|---|
| GET | `/assignments` | List assignments (filter by `status`, `dueBefore`/`dueAfter`) |
| POST | `/assignments` | Create assignment |
| GET | `/assignments/:id` | Get single assignment |
| PUT | `/assignments/:id` | Update assignment |
| DELETE | `/assignments/:id` | Delete assignment |

## Goals
| Method | Route | Description |
|---|---|---|
| GET | `/goals` | List goals (filter by `status`) |
| POST | `/goals` | Create goal |
| GET | `/goals/:id` | Get single goal |
| PUT | `/goals/:id` | Update goal (including progress) |
| DELETE | `/goals/:id` | Delete goal |

## Dashboard
| Method | Route | Description |
|---|---|---|
| GET | `/dashboard` | Aggregated snapshot: today's expenses, this week's workouts, upcoming assignments, active goal progress |

## Analytics
| Method | Route | Description |
|---|---|---|
| GET | `/analytics/expenses` | Spend trend by period/category |
| GET | `/analytics/fitness` | Workout frequency/consistency over time |
| GET | `/analytics/assignments` | Completion rate over time |
| GET | `/analytics/goals` | Progress overview across active goals |

---

## Example: Create Expense

**Request**
```
POST /api/expenses
Authorization: Bearer <token>
Content-Type: application/json

{
  "amount": 450,
  "category": "food",
  "note": "Groceries",
  "date": "2026-07-01"
}
```

**Response — 201**
```json
{
  "data": {
    "id": "665f1a...",
    "amount": 450,
    "category": "food",
    "note": "Groceries",
    "date": "2026-07-01T00:00:00.000Z",
    "owner": "665e02..."
  }
}
```

**Response — 400 (validation)**
```json
{
  "error": { "message": "amount must be a positive number", "code": "VALIDATION_ERROR" }
}
```

---

## Status Codes
| Code | Meaning |
|---|---|
| 200 | Success (read/update) |
| 201 | Resource created |
| 204 | Deleted, no content |
| 400 | Validation error |
| 401 | Missing/invalid token |
| 403 | Valid token, but not resource owner |
| 404 | Resource not found |
| 429 | Rate limited (auth routes) |
| 500 | Unhandled server error |

---
*Related documents: PRD, SRS, System Architecture Document, Database Schema Design, Development Roadmap.*
