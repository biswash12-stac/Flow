# Flow — Developer Documentation

**Flow — Student Life & Productivity Management System** (sixth-semester college project, V1)

This document explains where the code of every feature lives, how it works, and how a request travels
through the system. Paths are relative to the project folder `Flowproject/`.

Last updated: 5 December 2026.

---

## Contents

1. [The big picture](#1-the-big-picture)
2. [Running the project](#2-running-the-project)
3. [Folder layout](#3-folder-layout)
4. [How one request travels through the system](#4-how-one-request-travels-through-the-system)
5. [Shared building blocks](#5-shared-building-blocks)
6. [Feature by feature](#6-feature-by-feature)
   - 6.1 Accounts, login and roles
   - 6.2 Academic workspace (semesters, subjects, assignments, lab reports)
   - 6.3 Money (income, expenses, reports)
   - 6.4 Fitness (workouts, BMI, calorie estimates)
   - 6.5 Goals
   - 6.6 Dashboard and analytics
   - 6.7 Free and Premium plans
   - 6.8 eSewa payments
   - 6.9 Admin console
7. [Database collections](#7-database-collections)
8. [API reference](#8-api-reference)
9. [Security summary](#9-security-summary)
10. [Tests](#10-tests)
11. [The eSewa "service not available" problem](#11-the-esewa-service-not-available-problem)
12. [Known limits and what is not built](#12-known-limits-and-what-is-not-built)
13. [Glossary](#13-glossary)

---

## 1. The big picture

```
 Browser (student or admin)
        │
        ▼
 frontend/   Next.js 16 + React 19 + Tailwind 4        http://localhost:3000
        │   fetch() with  Authorization: Bearer <JWT>
        ▼
 FlowBackend/   Express 5 + TypeScript + Mongoose 9      http://localhost:4000/api/v1
        │
        ├──► MongoDB  (local "flow_dev" for development; Atlas only with npm run dev:atlas)
        │
        └──► eSewa ePay v2 sandbox  (checkout form + server-to-server status check)
```

- **Two separate apps.** The frontend only draws screens and calls the API. Every rule
  (who may see what, plan limits, prices, totals, payment verification) is decided by the backend.
  Hiding a button in the UI is only for convenience; the backend refuses the request anyway.
- **One database per environment.** Development uses the local MongoDB database `flow_dev`.
  Tests create a throw-away database per test file and delete it afterwards.
- **Authentication** is a signed JSON Web Token (JWT) kept in the browser's `localStorage`
  and sent on every request.

---

## 2. Running the project

Two terminals:

```bash
# Terminal 1 — backend (uses FlowBackend/.env.local → local MongoDB flow_dev)
cd FlowBackend
npm run dev            # http://localhost:4000, health check at /health

# Terminal 2 — frontend
cd frontend
npm run dev            # http://localhost:3000
```

Never run `npm run dev:atlas` unless you mean to use the live Atlas database.

### Useful scripts (FlowBackend)

| Command | What it does |
|---|---|
| `npm run dev` | Start the API with auto-restart, local `flow_dev` |
| `npm test` | Run all backend tests (unit + real HTTP integration tests) |
| `npm run make-admin -- someone@example.com` | Give an existing account the admin role |
| `npm run reset-password -- someone@example.com NewPass123` | Set a new password for an account |
| `npm run build` / `npm start` | Compile to `dist/` and run the compiled server |

Frontend: `npm run dev`, `npm run build`, `npx tsc --noEmit` (typecheck), `npx eslint src` (lint).

### Settings (environment variables, `FlowBackend/.env.local`)

| Variable | Meaning |
|---|---|
| `PORT` | API port (4000) |
| `MONGODB_URI` | Database address (`mongodb://127.0.0.1:27017/flow_dev` locally) |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing secret and lifetime. Production refuses a secret under 32 characters |
| `CLIENT_URL` | Frontend address; used for CORS and for eSewa's return pages |
| `ESEWA_ENVIRONMENT` | `sandbox` (default) or `production`; see §6.8 |
| `ESEWA_PRODUCT_CODE`, `ESEWA_SECRET_KEY`, `ESEWA_FORM_URL`, `ESEWA_STATUS_URL` | eSewa settings; sandbox falls back to eSewa's public test values |
| `PRO_PRICE`, `PRO_DURATION_DAYS`, `FREE_MAX_SUBJECTS` | Default plan settings (an admin can change them at runtime) |
| `APP_TIME_ZONE` | Whose calendar "today" is (default `Asia/Kathmandu`) |

All settings are read and checked once at start-up in `FlowBackend/src/config/env.ts`.
`.env*` files are git-ignored; `FlowBackend/.env.example` lists them without secrets.

### Local test accounts (flow_dev only)

| Role | Email | Password |
|---|---|---|
| Admin | `admin.mx7o6bn4@flow.test` | `AdminPass123` |
| Student (Free) | `student.mx7o1of9@flow.test` | `Student123` |
| Student (Free, used for the semester test) | `qa.semester@flow.test` | `QaSemester1` |

---

## 3. Folder layout

### Backend — `FlowBackend/src/`

```
server.ts                 start-up: connect to MongoDB, then listen
app.ts                    Express app: JSON body limit, CORS, mounts every router under /api/v1
config/env.ts             reads + validates all settings (fails fast on bad config)
config/database.ts        MongoDB connect / disconnect
middleware/
  authMiddleware.ts       authMiddleware (JWT + live account check), requireAdmin
  errorHandler.ts         one place that turns errors into JSON responses
moduels/<feature>/        one folder per feature: *.model.ts (Mongoose schema), *.route.ts (endpoints)
  auth/                   register, login, /me, height (PATCH /me)
  subject/  assignment/  labReport/      academic workspace
  expense/                income + expense transactions and reports
  fitness/                workouts, weekly goal, weight log, calorie estimates
  goal/                   goals of any kind
  dashboard/  analytics/  summaries
  payment/                eSewa: esewa.ts (signing, config), payment.route.ts, payment.model.ts
  subscription/           history of Premium grants
  settings/               admin-editable plan settings (price, duration, free subject limit)
  admin/                  admin console endpoints
  audit/                  activity log
  test/                   development-only sample error routes
utils/
  crud.ts                 crudRouter(): owner-scoped list/create/read/update/delete used by most features
  entitlements.ts         Free vs Premium: planFeatures, requireFeature, grantPremium, grantForPayment
  dates.ts                "today" in APP_TIME_ZONE, week starts, date ranges
  academic.ts             overdue rule, subject ownership checks, link validation
  calories.ts             MET table and calorie formula
  validate.ts             parse(schema, body) with Zod
  error.ts                AppError classes (400/401/403/404/409/422)
scripts/                  makeAdmin.ts, resetPassword.ts
test/                     integration tests + harness.ts (throw-away DB, fake eSewa)
```

(The folder is spelled `moduels` in the code; it is kept that way so no imports break.)

### Frontend — `frontend/src/`

```
app/
  layout.tsx              root HTML, fonts, toast container
  page.tsx                "/" → sends you to /dashboard or /login
  (auth)/login, (auth)/register          sign-in pages (AuthForm)
  (app)/layout.tsx        logged-in shell (sidebar) + redirect to /login if no token
  (app)/dashboard         "Today" page
  (app)/assignments       academic workspace
  (app)/lab-reports       old address, redirects to /assignments
  (app)/expenses          Money
  (app)/fitness           Fitness + BMI
  (app)/goals             Goals
  (app)/analytics         Analytics
  (app)/upgrade           Premium plan + Pay with eSewa
  payment/success, payment/failure       where eSewa sends the browser back
  admin/…                 admin console (overview, users, plans, payments, activity)
components/
  ui.tsx                  design-system pieces: Button, Card, Dialog, Field, Input, Select, Badge, Progress, Segmented, Stat …
  Shell.tsx               sidebar + top layout
  ResourcePage.tsx        config-driven list + add/edit form (used by Money, Fitness)
  academic/               SubjectRail (subject list + subject dialog), WorkItems (cards), WorkDialogs (forms)
  BmiCard.tsx             BMI calculator and report
  MoneyReports.tsx        monthly / weekly / category reports
  PremiumLock.tsx         "Premium feature" placeholder
  AuthForm.tsx            login/register form with show-password toggle
  admin.tsx               admin tables
lib/
  api.ts                  api(): fetch wrapper (base URL, token, error messages)
  auth.tsx                login state (useAuth), token storage, refresh()
  useApi.ts               useApi(path): load data with loading/error/reload
  useArrival.ts           runs an action once for ?new / ?status links
  format.ts               money, dates, todayISO
  academic.ts             lab report numbering, semLabel ("6" → "Sem: 6")
  goals.ts                goal types, units, pace hint
  payment.ts              payWithEsewa(): start checkout and post the form to eSewa
  types.ts                TypeScript shapes of API data
app/globals.css           colour tokens (Forest #1C2925, Mocha #795548, Gold #D6B982 …)
```

---

## 4. How one request travels through the system

Example: a student adds an assignment.

```
1. assignments/page.tsx  → user fills AssignmentDialog (components/academic/WorkDialogs.tsx)
2. lib/api.ts            → POST http://localhost:4000/api/v1/assignments
                            headers: Authorization: Bearer <token>, body: JSON
3. app.ts                → express.json (100 kb limit), CORS check, router for /assignments
4. authMiddleware        → verifies the JWT, loads the user, refuses suspended/deleted accounts (401/403)
5. crudRouter (utils/crud.ts)
     parse(schema, body)   Zod validation → 400 with a readable message if wrong
     beforeWrite(...)      feature rules, e.g. "the subject belongs to you"
     Model.create({...body, owner: req.userId})   owner always comes from the token, never the body
6. Response              → 201 { data: {...} }
7. Frontend              → toast "Assignment added", list reloads (useApi → reload())
```

Errors anywhere are thrown as `AppError` subclasses and turned into
`{ error: { message, code } }` by `middleware/errorHandler.ts`. The frontend shows
`error.message` in a toast.

---

## 5. Shared building blocks

### `crudRouter` — `FlowBackend/src/utils/crud.ts`
Most features (subjects, assignments, lab reports, expenses, workouts, weights, goals) get their
list/create/read/update/delete endpoints from this one function. Its rules:
- every query includes `owner: req.userId`, so you can never read or change someone else's record
  (another user's id simply answers 404);
- create validates with the full Zod schema, update with `schema.partial()`;
- optional `beforeWrite` hook for feature rules; optional `filter`, `sort`, pagination (`?page=&limit=`).

### `entitlements.ts` — Free vs Premium in one place
`planFeatures(plan)` returns what a plan may do:

| Feature flag | Free | Premium |
|---|---|---|
| `maxSubjects` | admin setting (default 5) | unlimited |
| `multipleSemesters` | no (one semester workspace) | yes |
| `weeklyReports` | no | yes |
| `categoryAnalytics` | no | yes |
| `calories` | no | yes |

`effectivePlan(user)` says "pro" only while `planExpiresAt` is in the future, so Premium ends by
itself. `requireFeature("calories")` is middleware that answers **403** to Free users, so Premium data
cannot be fetched by calling the API directly.

### Dates — `utils/dates.ts`
Dates such as deadlines are stored as midnight UTC of the chosen calendar day. "Today" is computed in
`APP_TIME_ZONE` (Nepal, UTC+05:45). Work is overdue only after its due day has ended in Nepal.
Tests cover the 23:59 / 00:00 boundary.

### Frontend helpers
- `useApi(path)` loads data and gives `{ data, error, loading, reload }`.
- `api(path, options)` adds the token, parses JSON and throws an error with the server's message.
- `ResourcePage` builds a list + add/edit dialog from a field list; fields can be hidden per value
  (`showIf`), which is how the workout form shows only relevant fields.

---

## 6. Feature by feature

### 6.1 Accounts, login and roles

| Part | File |
|---|---|
| User schema | `FlowBackend/src/moduels/auth/auth.model.ts` |
| Register / login / me logic | `auth.service.ts`, `auth.controller.ts`, `auth.validation.ts`, `auth.route.ts` |
| Token check on every request | `FlowBackend/src/middleware/authMiddleware.ts` |
| Login and register pages | `frontend/src/app/(auth)/…`, `frontend/src/components/AuthForm.tsx` |
| Login state in the browser | `frontend/src/lib/auth.tsx` |

**How it works**
1. Register: Zod checks name, email and a strong password (8+ characters, upper, lower, number).
   The password is hashed with **bcrypt**; the plain password is never stored. New accounts are
   always `role: "user"` (shown as "Student") and `plan: "free"`. The client cannot choose its role.
2. Login: bcrypt compares the password; on success the server signs a JWT (HS256, `JWT_EXPIRES_IN`).
   Login and register are rate-limited (20 tries / 15 minutes per IP).
3. Every protected request passes `authMiddleware`: verify the token, **then load the account from the
   database**. A suspended or deleted account is refused immediately, even if its token is still valid.
4. Logout removes the token from `localStorage`.
5. The password field has an eye button to show or hide what you typed.
6. `PATCH /auth/me` lets a user change only their own height (used by BMI); role and plan cannot be
   changed this way (extra fields are rejected).

Roles: `user` (student) and `admin`. `requireAdmin` guards every `/admin` endpoint on the server.

### 6.2 Academic workspace

| Part | File |
|---|---|
| Subject schema + rules | `FlowBackend/src/moduels/subject/subject.model.ts`, `subject.route.ts` |
| Assignment schema + routes | `moduels/assignment/assignment.model.ts`, `assignment.route.ts` |
| Lab report schema + question routes | `moduels/labReport/labReport.model.ts`, `labReport.route.ts` |
| Overdue rule, ownership checks | `FlowBackend/src/utils/academic.ts` |
| Page | `frontend/src/app/(app)/assignments/page.tsx` |
| Subject list + subject form | `frontend/src/components/academic/SubjectRail.tsx` |
| Assignment and lab report cards | `components/academic/WorkItems.tsx` |
| Assignment and lab report forms | `components/academic/WorkDialogs.tsx` |
| Lab numbering, "Sem: 6" label | `frontend/src/lib/academic.ts` |

**Semesters and subjects**
- Adding a subject asks for the **semester first** (Semester 1–10), then the subject name.
- A semester stored as a plain number is shown as **"Sem: 6"** (`semLabel`).
- **Free plan: one semester workspace with up to 5 subjects.** After the first subject, the semester
  picker is fixed to that semester and explains that Premium adds more. The server enforces it too:
  `subject.route.ts → beforeWrite` refuses a subject in a different semester with 403.
  "6", "Sem 6" and "Semester 6" count as the same semester (`semesterKey`).
- **Premium: unlimited semesters and subjects.**
- Subject names are unique per student, ignoring upper/lower case.
- A subject that still has assignments or lab reports cannot be deleted (409), so nothing is orphaned.

**Assignments (regular work)** — title, description/topic, optional reference link (must be http/https),
deadline, status (pending / done). Unlimited on both plans.

**Lab reports** — a parent item with many practical questions:
- topic, description, optional link, deadline;
- each question has text, optional notes and link, and a done tick;
- progress = done questions ÷ all questions; the lab report's status follows its questions
  (none done = pending, some = in progress, all = done; adding a question reopens it);
- shown as **"Lab report 1, 2, 3…"** per subject, numbered in the order they were created.

**One page for both** — the Assignments page lists regular assignments and lab reports together,
filtered by subject (left rail grouped by semester), kind (All / Assignments / Lab reports) and
state (Open / Completed / Everything). Each card has a coloured edge: navy-forest for assignments,
gold for lab reports, red when overdue, grey when done.

### 6.3 Money

| Part | File |
|---|---|
| Transaction schema + reports | `FlowBackend/src/moduels/expense/expense.model.ts`, `expense.route.ts` |
| Page | `frontend/src/app/(app)/expenses/page.tsx` |
| Reports UI | `frontend/src/components/MoneyReports.tsx` |

- Each transaction: type (income / expense), amount, category, description, date. Full CRUD.
- Older expenses saved before "type" existed are counted as expenses at query time (no migration).
- **Free:** monthly income, expenses and balance (`/expenses/reports/monthly`, `/expenses/summary`).
- **Premium:** weekly report and category breakdown (`/reports/weekly`, `/reports/categories`),
  protected by `requireFeature`. Free users see a Premium placeholder; the API answers 403.
- Weeks and months follow Nepal's calendar (`utils/dates.ts`).

### 6.4 Fitness

| Part | File |
|---|---|
| Workout, weekly goal, weight schemas + routes | `FlowBackend/src/moduels/fitness/fitness.model.ts`, `fitness.route.ts` |
| Calorie formula | `FlowBackend/src/utils/calories.ts` |
| Page | `frontend/src/app/(app)/fitness/page.tsx` |
| BMI calculator and report | `frontend/src/components/BmiCard.tsx` |

**Workouts** — type, duration, date, notes, plus only the details that fit the exercise:

| Exercise | Extra fields |
|---|---|
| Running, walking, cycling, swimming | Distance (km) |
| Gym | Weight lifted, sets, reps |
| Yoga, sports | none |
| Other | all of them |

Changing the exercise type removes details that no longer apply.

**BMI** (all users)
1. Enter height (cm) and weight (kg), press **Calculate BMI**. Height is saved on the account
   (`PATCH /auth/me`); weight is saved as today's entry in the weight log (one per day).
2. The boxes are emptied after calculating.
3. The result stays folded away until you open **BMI report**. It shows
   BMI = kg ÷ m², the WHO category (Underweight < 18.5, Healthy 18.5–24.9, Overweight 25–29.9,
   Obese ≥ 30), how many kg to gain or lose to reach a healthy weight, the healthy weight range for
   your height, a coloured scale and the four category boxes with yours highlighted.
   Labelled as a general guide for adults, not medical advice.

**Calorie estimates (Premium)** — `calories = MET × 3.5 × weight(kg) ÷ 200 × minutes`.
MET values per activity come from the Compendium of Physical Activities (running 8.0 …).
The weight used is the latest weight entry on or before the workout date; with no weight on record
the user is asked to enter one instead of guessing. `GET /workouts/calories` is Premium-only (403
for Free) and normal workout lists never include calorie numbers. Shown as a "Calories (est.)" column.

### 6.5 Goals

| Part | File |
|---|---|
| Goal schema (+ percent formula) | `FlowBackend/src/moduels/goal/goal.model.ts` |
| Goal routes | `moduels/goal/goal.route.ts` |
| Goal types, units, pace hint | `frontend/src/lib/goals.ts` |
| Page | `frontend/src/app/(app)/goals/page.tsx` |

A new goal starts with **"What is this goal about?"** and the form then asks only what that type needs:

| Type | Fields | How progress works |
|---|---|---|
| Savings | Goal · Amount to save (Rs) · Saved so far · Finish by | bar + "About Rs 1,750 a week to finish on time" |
| Study | Goal · Chapters to cover · Covered so far · Finish by | bar + pace |
| Skill | Goal · Finish by | **Mark as learned** button |
| Fitness | Goal · Target · Done so far · Measured in (km / workouts / minutes / kg) · Finish by | bar + pace |
| Reading | Book name · Pages read so far · Finish by | "65 pages read", **Add pages**, **Mark as finished** |
| Other | Goal · Target · Done so far · Measured in · Finish by | bar + pace |

- Goals with a target complete automatically when the target is reached.
- Skill and reading goals have no target (`targetValue: null`); their percent is 0 until finished, then 100.
- Filters: by type and Active / Finished / All. Old goals without a type show as "Other".

### 6.6 Dashboard and analytics

| Part | File |
|---|---|
| Dashboard data | `FlowBackend/src/moduels/dashboard/dashboard.route.ts` |
| Analytics data | `FlowBackend/src/moduels/analytics/analytics.route.ts` |
| Pages | `frontend/src/app/(app)/dashboard/page.tsx`, `(app)/analytics/page.tsx` |

The dashboard ("Today") has a header with the date and quick-add buttons
(`/assignments?new`, `/expenses?new`, `/fitness?new` open the add form directly), clickable summary
cards, and "Coming up" (assignments and lab reports together). Analytics shows assignment, fitness
and goal summaries; category spending analytics is Premium.

### 6.7 Free and Premium plans

| Part | File |
|---|---|
| Feature table and checks | `FlowBackend/src/utils/entitlements.ts` |
| Admin-editable settings | `FlowBackend/src/moduels/settings/settings.model.ts` |
| Grant history | `FlowBackend/src/moduels/subscription/subscription.model.ts` |
| Upgrade page | `frontend/src/app/(app)/upgrade/page.tsx` |

- New accounts are Free. Premium lasts `proDurationDays` (default 30) from the moment it is granted,
  or from the current end date if still active. It ends by itself (`effectivePlan` checks the date).
- Price, duration and the Free subject limit are **settings an admin can change** (Admin → Plans);
  the env values are only defaults. The price is copied onto each payment when checkout starts.
- Upgrade page: the Premium card (price, Pay with eSewa, sandbox note with the official test login)
  and a **See Premium plan in detail** button that opens three cards — Academics, Money, Fitness —
  listing what Premium adds and what stays free.

### 6.8 eSewa payments

| Part | File |
|---|---|
| Signing, callback decoding, sandbox/production config | `FlowBackend/src/moduels/payment/esewa.ts` |
| Payment endpoints | `FlowBackend/src/moduels/payment/payment.route.ts` |
| Payment record | `FlowBackend/src/moduels/payment/payment.model.ts` |
| Start checkout in the browser | `frontend/src/lib/payment.ts` |
| Return pages | `frontend/src/app/payment/success/page.tsx`, `payment/failure/page.tsx` |

Integration standard: **eSewa ePay v2** (developer.esewa.com.np/pages/Epay).

**Payment flow**

```
Student                Flow frontend              Flow backend                  eSewa
  │ Pay with eSewa ──────►│                          │                            │
  │                       │ POST /payments/initiate ►│ price+days from settings   │
  │                       │  (new UUID per click)    │ save PENDING payment       │
  │                       │◄─ signed form fields ────│ HMAC-SHA256 signature      │
  │                       │ auto-submit form ───────────────────────────────────►│ checkout + login
  │                                                                               │
  │◄──────────── redirect to /payment/success?data=<base64>  (or /payment/failure)│
  │                       │ POST /payments/verify ──►│ 1 check eSewa's signature  │
  │                       │                          │ 2 product + amount match   │
  │                       │                          │ 3 ask eSewa status API ───►│
  │                       │                          │◄── COMPLETE / PENDING / … ─│
  │                       │                          │ 4 PENDING→COMPLETE (once)  │
  │                       │                          │ 5 grant Premium (once)     │
  │                       │◄── payment + new plan ───│                            │
```

**Rules that keep it safe**
- The secret key stays on the server; the browser only receives the finished signature.
- The amount and duration come from the server's plan settings, never from the browser.
- Signature: base64(HMAC-SHA256(`total_amount=…,transaction_uuid=…,product_code=…`)).
- Every Pay click uses a **new transaction UUID** (eSewa rejects reused ones with
  "Duplicate transaction UUID").
- The success redirect alone is never trusted: Premium is granted only when eSewa's **status API**
  says `COMPLETE` and its reply names the same transaction, product and amount.
- eSewa's callback must sign at least status, amount, transaction and product.
- Only the request that moves a payment out of PENDING grants Premium, so repeated callbacks or a
  double-click never extend Premium twice. A unique index on `Subscription.payment` guarantees one
  grant per payment.
- **Crash repair:** if the server stopped after marking a payment COMPLETE but before granting Premium,
  the next verify / check / Pay click grants it (once).
- Before starting a new checkout, earlier pending payments are asked about; one that eSewa says was
  paid is settled instead of charging again.
- Status mapping: COMPLETE → Premium; PENDING / AMBIGUOUS → stay pending; CANCELED, or NOT_FOUND
  after the failure page → cancelled; refunds / unknown → failed.
- Payment actions are limited to 30 per user per 15 minutes.
- **Sandbox vs production:** `ESEWA_ENVIRONMENT=sandbox` uses eSewa's public test values.
  `production` refuses to start without real credentials, refuses the public test key or product code,
  and only accepts eSewa's live https addresses.

**Sandbox test login** (from eSewa's docs): eSewa ID `9711111111` (or …112 / …113),
password `Test@123`, MPIN `1122`, token `123456`.

Students no longer see a payment history; admins see every payment under Admin → Payments.

### 6.9 Admin console

| Part | File |
|---|---|
| Endpoints | `FlowBackend/src/moduels/admin/admin.route.ts` |
| Activity log | `FlowBackend/src/moduels/audit/audit.model.ts` |
| Pages | `frontend/src/app/admin/…`, tables in `frontend/src/components/admin.tsx` |

- **Overview:** counts only — users, admins, suspended, Premium, new this week, total subjects /
  assignments / lab reports / transactions / workouts / goals, payments by status, revenue (test money).
  Cards link to the matching filtered list.
- **Accounts:** live search, filter by status, suspend / reactivate (effective on the student's next
  request), grant Premium for 7–365 days, end Premium, subscription history. Admins cannot suspend or
  demote themselves.
- **Plans:** change Premium price, duration and the Free subject limit.
- **Payments:** every payment with status filter (sandbox badge).
- **Activity:** audit log of admin actions and payment results.
- **Privacy:** admins see counts and account data only. There is no endpoint that lets an admin read a
  student's assignments, money, fitness or goals (a test checks this).

---

## 7. Database collections

| Collection | Key fields | Notes |
|---|---|---|
| `users` | name, email, password (bcrypt hash), role, status, plan, planExpiresAt, heightCm | email unique |
| `subjects` | owner, semester, name, description (legacy) | unique (owner, name) ignoring case |
| `assignments` | owner, subject, title, description, link, dueDate, status | |
| `labreports` | owner, subject, title, description, link, dueDate, status, questions[] | questions: text, notes, link, done |
| `expenses` | owner, type (income/expense), amount, category, note, date | missing type = expense |
| `workouts` | owner, type, duration, date, notes, metrics | |
| `fitnessgoals` | owner, weekly target | |
| `weights` | owner, weightKg, date | one per day from the BMI card |
| `goals` | owner, title, category, targetValue (nullable), currentValue, unit, deadline, status | percent is computed |
| `payments` | owner, idempotencyKey (= eSewa transaction_uuid), amount, durationDays, status, refId, providerStatus | key unique |
| `subscriptions` | user, plan, startsAt, expiresAt, source (payment/admin), payment, grantedBy, revokedAt | unique per payment |
| `plansettings` | proPrice, proDurationDays, freeMaxSubjects | one document |
| `auditlogs` | actor, action, target, details, time | |

Every student-owned document has `owner`, and every query filters by it.

---

## 8. API reference

Base URL `http://localhost:4000/api/v1`. All routes except register/login/health need
`Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PATCH /auth/me` |
| Subjects | `GET/POST /subjects`, `GET/PUT/DELETE /subjects/:id`, `GET /subjects/usage` |
| Assignments | `GET/POST /assignments`, `GET/PUT/DELETE /assignments/:id` |
| Lab reports | `GET/POST /lab-reports`, `GET/PUT/DELETE /lab-reports/:id`, `POST /lab-reports/:id/questions`, `PUT/DELETE /lab-reports/:id/questions/:qid` |
| Money | CRUD `/expenses`, `GET /expenses/summary`, `/expenses/reports/monthly`, `/reports/weekly` (Premium), `/reports/categories` (Premium) |
| Fitness | CRUD `/workouts`, `GET/PUT /workouts/goal`, `GET /workouts/weekly`, `GET /workouts/calories` (Premium), CRUD `/weights` |
| Goals | CRUD `/goals` (`?status=`, `?category=`) |
| Dashboard / analytics | `GET /dashboard`, `GET /analytics/expenses` (Premium), `/analytics/fitness`, `/analytics/assignments`, `/analytics/goals` |
| Payments | `GET /payments/plan`, `POST /payments/initiate` (header `Idempotency-Key`), `POST /payments/verify`, `POST /payments/check`, `GET /payments` |
| Admin | `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/:id`, `POST/DELETE /admin/users/:id/premium`, `GET /admin/subscriptions`, `GET/PUT /admin/settings/plans`, `GET /admin/payments`, `GET /admin/audit-logs` |
| Health | `GET /health` |

Common answers: 400 invalid input, 401 not logged in, 403 not allowed (suspended, not admin, Premium
feature, plan limit), 404 not found or not yours, 409 conflict (duplicate, still in use),
429 too many requests.

---

## 9. Security summary

| Protection | Where |
|---|---|
| bcrypt password hashing; strong-password rule | `auth.service.ts`, `auth.validation.ts` |
| JWT HS256 with fixed algorithm; account re-checked on every request | `authMiddleware.ts` |
| Rate limits on login/register and payments | `auth.route.ts`, `payment.route.ts` |
| Every record scoped to its owner | `utils/crud.ts` and each route |
| Admin endpoints server-guarded; no access to students' private records | `requireAdmin`, `admin.route.ts` |
| Premium features enforced on the server | `requireFeature`, subject `beforeWrite` |
| Input validated with Zod; links must be http(s); 100 kb JSON limit | routes, `utils/academic.ts`, `app.ts` |
| CORS limited to `CLIENT_URL` | `app.ts` |
| Payment verification server-to-server; one grant per payment | `payment.route.ts`, `entitlements.ts` |
| Production refuses weak JWT secret and eSewa test credentials | `config/env.ts`, `esewa.ts` |
| Tests refuse to run against non-local databases or a real eSewa | `config/env.ts`, `test/harness.ts` |

Open item from the audit: the JWT secret used locally is weak and should be replaced before any
deployment (all users would need to log in again).

---

## 10. Tests

```bash
cd FlowBackend && npm test        # 59 tests, all passing (5 Dec 2026)
```

- **Integration tests** (`src/test/*.int.test.ts`) start the real app on a random port, use a
  throw-away local database per file and a fake eSewa server (`harness.ts`), and call the API over HTTP.
  They cover accounts, suspension, admin privacy, plan limits (5 subjects, one semester), assignments,
  lab reports, overdue dates in Nepal, money reports, fitness, calories, goals, and every payment case
  (verify once, tampered or wrong-amount callbacks, cancelled, crash repair, rate limit).
- **Unit tests** (`calories.test.ts`, `dates.test.ts`, `moduels/payment/esewa.test.ts`): calorie formula,
  date boundaries, signing (pinned value), callback rules, sandbox/production config.
- **Frontend:** `npx tsc --noEmit`, `npx eslint src`, `npm run build`. Screens were checked by driving
  Chrome headless at desktop and phone widths (no automated frontend test suite).

---

## 11. The eSewa "service not available" problem

**Short answer: Flow's part works; the failure happens inside eSewa's own sandbox login page, which
Flow cannot change.**

What was checked on 5 December 2026:

| Step | Result |
|---|---|
| Flow signs and sends the checkout form | ✅ eSewa accepts it (HTTP 302 to its checkout) and shows *EPAYTEST — NPR 100.00* |
| eSewa's status API (server-to-server) | ✅ answers normally (e.g. `PENDING` for a new checkout) |
| Reusing a transaction id | Fixed in Flow (was the original bug: "Duplicate transaction UUID") |
| eSewa's sign-in step | ❌ eSewa's page shows a Google notice under the "I'm not a robot" box: **"This site is exceeding reCAPTCHA Enterprise free quota."** The LOGIN button stays disabled until the captcha is ticked |

eSewa's sign-in is protected by Google reCAPTCHA, and eSewa's own reCAPTCHA account has run out of
its free quota. When that happens Google stops confirming the captcha, so eSewa's server rejects the
login and shows its "service not available" message. This is most likely what you are seeing: it
appears on eSewa's page, after the captcha/login step, not in Flow. (Flow never shows that sentence;
Flow's own message when eSewa is unreachable is "Could not reach eSewa to confirm the payment, try again".)

The captcha cannot be solved automatically (that would be bypassing eSewa's protection), so a complete
test payment needs a person, and it will only work once eSewa's quota problem clears.

**What to do**
1. Try again later (quota problems usually reset), or in another browser / incognito window.
2. Use the official test login: `9711111111` / `Test@123`, MPIN `1122`, token `123456`.
3. If it still fails, it can be reported to eSewa (developer support) — it is on their side.
4. **For the demo:** show the checkout reaching eSewa's page with the correct amount, then use
   Admin → Accounts → **Grant Premium** to show Premium features. This is recorded in the activity log
   as an admin grant, so nothing is faked as a payment.

---

## 12. Known limits and what is not built

- **Not built:** notes workspace, PDF upload and AI summaries (listed under Premium on the upgrade page).
- No complete eSewa sandbox payment yet (see §11).
- One time zone for everyone (`APP_TIME_ZONE`).
- BMI uses adult categories only.
- Semesters "6" and "Semester 6" are grouped separately in the subject list (but count as one for the
  Free rule).
- Abandoned pending payments stay "PENDING"; refunds after a completed payment are not detected.
- Early renewal is not possible while Premium is active.
- The new one-grant-per-payment index exists only in the local database; Atlas needs approval.
- Not committed to git, not deployed.

---

## 13. Glossary

| Term | Meaning |
|---|---|
| JWT | Signed token proving who you are; sent with every request |
| bcrypt | Slow one-way hashing for passwords |
| Zod | Library that validates request bodies |
| Mongoose | Library that maps MongoDB documents to schemas |
| Owner scoping | Every query includes the logged-in user's id |
| Entitlement | What a plan allows (Free / Premium) |
| HMAC-SHA256 | Signature that proves a message came from someone holding the secret key |
| transaction_uuid | eSewa's id for one checkout; must be new every time |
| Idempotent | Safe to repeat: doing it twice has the same effect as once |
| MET | "Metabolic equivalent", how hard an activity is; used for calorie estimates |
| BMI | Body Mass Index = weight (kg) ÷ height (m)² |
| Sandbox / UAT | eSewa's test environment with test money |
