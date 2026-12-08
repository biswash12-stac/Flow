# Flow

Daily-life dashboard: expenses, fitness, assignments, goals, dashboard and analytics (see `projectdocument/`),
plus an admin panel and a Pro upgrade paid through the eSewa sandbox.

- `FlowBackend/` Express 5 + MongoDB (Mongoose) API, port 4000
- `frontend/` Next.js + Tailwind, port 3000. Colors follow a 60-30-10 split (see `src/app/globals.css`):
  the user app is deep teal with an orange accent, the admin console is night indigo with a violet accent.

## Run

```bash
cd FlowBackend && npm install && npm run dev      # needs FlowBackend/.env (see .env.example)
cd frontend && npm install && npm run dev         # uses frontend/.env.local (see .env.example)
```

Open http://localhost:3000 and register.

Make yourself admin (after registering): `cd FlowBackend && npm run make-admin -- you@example.com`, then refresh the page.
The admin console is at http://localhost:3000/admin.

Forgot a password: `cd FlowBackend && npm run reset-password -- you@example.com NewPassword1`

Backend tests: `cd FlowBackend && npm test`

## API (`/api/v1`, Bearer JWT except register/login)

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Expenses | CRUD `/expenses`, `GET /expenses/summary` (filters: `startDate`, `endDate`, `category`) |
| Fitness | CRUD `/workouts` (filters: `startDate`, `endDate`, `type`) |
| Subjects | CRUD `/subjects` (names unique per user, ignoring case; a subject with assignments can't be deleted) |
| Assignments | CRUD `/assignments` (filters: `subject`, `status`, `dueAfter`, `dueBefore`); `subject` is one of your subjects, `link` is an optional http(s) URL, `overdue` is computed |
| Goals | CRUD `/goals` (filter: `status`); `percent` and `nearingDeadline` are computed |
| Dashboard | `GET /dashboard` |
| Analytics | `GET /analytics/expenses?period=month\|week`, `/analytics/fitness`, `/analytics/assignments`, `/analytics/goals` |
| Payments | `POST /payments/initiate` (header `Idempotency-Key`), `POST /payments/verify`, `GET /payments` |
| Admin | `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/:id`, `GET /admin/payments` |

Lists take `?page=&limit=` and return `{ data, pagination }`. Errors are `{ error: { message, code, details? } }`.

## eSewa payment flow

1. The browser makes one `Idempotency-Key` (UUID) per checkout attempt and keeps it in sessionStorage.
2. `POST /payments/initiate` stores a PENDING payment under that unique key (price set by the server) and
   returns the HMAC-SHA256-signed eSewa form. Repeating the request with the same key (double click, retry)
   returns the same payment instead of creating a new one.
3. The browser posts the form to eSewa. eSewa redirects back to `/payment/success?data=...`.
4. `POST /payments/verify` checks the callback signature, amount and product code, then asks eSewa's status
   API directly. Only the request that atomically flips PENDING to COMPLETE upgrades the user, so verifying
   twice never upgrades twice.

Sandbox test account: eSewa ID `9806800001`, password `Nepal@123`, token `123456`.
