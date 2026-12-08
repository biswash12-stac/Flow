# Flow: Project Audit, Security Review and Submission Plan

**Project:** Flow, a student life and productivity management system (sixth-semester project)
**Audit date:** Thursday 3 December 2026
**Submission:** Monday 7 December 2026 (about 3.5 working days away)
**Status of this document:** Audit only. No source code was changed. Implementation waits for your approval.

> **REVISED 3 Dec 2026, see `AUDIT_REPORT_v2_REVISION.md`.** Sections 10 (plan numbers), 12, 13 and 14 are superseded. The Free limit is **5** subjects, not 6. Rs 100 / 30 days was only a suggestion, and price and duration stay configurable. There is no expense data migration. The scope is now V1 only.

---

## 0. Summary

Flow is much further along than "auth only". The working tree holds a usable full-stack app: register and login, expenses, workouts, subjects, assignments, goals, a dashboard, analytics, an admin console, and an eSewa sandbox upgrade flow. The backend typechecks, the frontend production build passes, and the code quality is good: Zod validation at every input, owner-scoped queries everywhere, and admin rights read from the database.

The biggest risks are not missing features:

1. **About 80% of the code is uncommitted.** Git holds only auth and error handling (backend) and the create-next-app starter (frontend). Everything else exists only in a OneDrive folder.
2. **The JWT signing secret is weak.** It is 11 characters and looks like a placeholder, so anyone who guesses it can forge a login for any account.
3. **The eSewa flow has never completed.** All 6 payments in the database are `PENDING` and none is `COMPLETE`.
4. **Mongoose 9.7.3 has critical advisories.** A patch-level update fixes them.

Against the new requirements, about 60% already exists. The real gaps are:

- subscriptions with expiry, plans and limits
- income transactions and balance reports
- semester, description and notes fields in the academic workspace
- account suspension, profile editing and the audit log
- fitness weekly goals and notes
- the new palette

All of these fit the existing architecture as additive changes. No rewrite or stack change is needed.

**Verdict:** a complete, demonstrable P0 scope is achievable by Monday if the work follows the build order in section 13 and P1/P2 items stay deferred.

---

## 1. Method and evidence

| Check | Result |
|---|---|
| Read every source file (backend `src/`, frontend `src/`) and every doc (`projectdocument/*`, `FlowBackend/*.md`, `README.md`) | Done |
| Backend typecheck `npx tsc --noEmit` | Pass (exit 0) |
| Backend tests `npm test` | 2/2 pass (eSewa signature helpers only) |
| Frontend typecheck and `eslint src` | Pass; 2 lint warnings (`window.location.href` navigation) |
| Frontend `next build` | Pass; 16 routes prerendered |
| `npm audit --omit=dev` | Frontend: 0. Backend: 4 (2 critical, 1 high, 1 moderate) |
| No-write API smoke test (server started on port 4100, then stopped) | `/health` 200; protected routes 401 without a token; forged token 401; NoSQL-operator login payload rejected 400; CORS allows only `http://localhost:3000` |
| Read-only database inspection (counts only, no personal data read) | MongoDB Atlas: 6 users, 7 subjects, 7 assignments, 3 expenses, 2 workouts, 2 goals, 6 payments |
| Git state of both repositories | See section 2 |
| eSewa official docs (developer.esewa.com.np) | **Not verified.** The site renders with JavaScript and the fetch returned an empty page shell. See section 10. |

Secrets were never printed. The JWT secret was checked only for length and placeholder shape.

---

## 2. Repository and Git state

There is no repository at the project root. There are two independent repositories:

| Repo | Branch | Committed | Uncommitted |
|---|---|---|---|
| `FlowBackend/` (remote `github.com/biswash12-stac/Flow.git`) | `main` | 9 commits: user model, DB connection, register/login, auth routes, error handling | **15 modified + 12 untracked paths**: every module except auth (expense, fitness, subject, assignment, goal, dashboard, analytics, payment, admin), `utils/crud.ts`, `utils/validate.ts`, scripts, rate limiting, Zod validation |
| `frontend/` (no remote) | `master` | 1 commit: "Initial commit from Create Next App" | **The whole app**: every page, component and lib file |

Other observations:

- The backend has a stale worktree, `FlowBackend.worktrees/neural-logic-project-progress` (branch `agents/neural-logic-project-progress` at `fc1e3f8`), marked *prunable*.
- `FlowBackend/dist/` is stale. It contains only the auth module, so `npm start` would run an old build without any of the other modules. Run `npm run build` before any production-style start.
- `.env` is gitignored in both repos, and no `.env` file appears anywhere in the git history (checked with `git log --all -- .env`).
- A stray `package-lock.json` in `C:\Users\ASUS\OneDrive\` triggers a Next.js workspace-root warning.

**Action before any other work (P0, 15 minutes):** commit both working trees on a feature branch, and decide whether to push (see section 14).

---

## 3. Inventory: what exists, by requirement module

Legend: **Done** = implemented and wired end to end · **Partial** = exists but misses required behaviour · **Missing** = not present · **Broken** = present but wrong

### Module 1: Profiles and authentication

| Feature | State | Evidence |
|---|---|---|
| Registration and login | Done | `auth.service.ts`, `auth.controller.ts`, `AuthForm.tsx` |
| Password hashing | Done | bcrypt cost 12 in a pre-save hook (`auth.model.ts:52-62`), 72-byte cap, strength rules and a common-password blocklist (`auth.validation.ts`) |
| JWT authentication | Done (weak secret, see S1) | `auth.service.ts:7-10`, `authMiddleware.ts` |
| Auth middleware | Partial | Verifies the signature only; never checks that the user still exists or is active (`authMiddleware.ts:11-20`) |
| Roles | Partial | `user` and `admin` exist; `requireAdmin` reads the role from the database (good). No "student" label. |
| Profile management | Missing | Only `GET /auth/me`. No name edit, no password change in the UI. A password-reset CLI script exists. |
| Logout and token handling | Partial | Logout only clears localStorage (`auth.tsx:43-47`); the token stays valid for 1 day |
| Rate limiting | Done | 20 requests per 15 minutes on login and register (`auth.route.ts:9-15`) |

### Module 2: Academic workspace and assignments

| Feature | State | Evidence |
|---|---|---|
| Subject create, update, delete | Done | `subject.route.ts`; names unique per user, case-insensitive; delete is blocked while assignments exist |
| Organise subjects by semester (semester label) | **Missing** | `subject.model.ts` has only `name` |
| Subject description | **Missing** | |
| Assignment create, update, delete; change deadline | Done | `assignment.route.ts` through `crudRouter` |
| Title | Done | |
| Description | **Missing** | |
| Optional reference URL | Done | `link`, validated as http/https only (protects against `javascript:` links) |
| Plain-text topic notes | **Missing** | |
| Status | Done (different words) | `pending`, `in-progress`, `done`. Keep the stored values and display `done` as "Completed". |
| View by subject | Done | `?subject=` filter |
| View by semester | **Missing** | Depends on the semester field |
| Sort and filter by deadline and status | Partial | Filters `status`, `dueBefore`, `dueAfter`; sort is fixed to deadline ascending |
| Overdue flag | Done | Computed virtual |

### Module 3: Expense tracker

| Feature | State | Evidence |
|---|---|---|
| Expense create, edit, delete | Done | `expense.route.ts` |
| **Income transactions** | **Missing** | No `type` field; `amount` is always spending |
| Categories, description (`note`), date, amount | Done | 8 expense categories |
| Weekly and monthly reports | Partial | `/analytics/expenses?period=week\|month` shows spending only |
| Total income, remaining balance | **Missing** | |
| Total expenses, category breakdown | Done | `/expenses/summary`, analytics bars |
| Charts | Partial | Hand-built CSS bar and column charts (`ui.tsx` `BarList`, `Columns`). Adequate, no chart library needed. |
| Bank integrations | Not present, and should stay that way | The docs never claimed them |

### Module 4: Fitness

| Feature | State | Evidence |
|---|---|---|
| Log activities (type, duration, date) | Done | `fitness.model.ts` with optional metrics (distance, sets, reps, weight) |
| Notes | **Missing** | |
| Activity history | Done | Paginated list with filters |
| Weekly progress summary | Partial | Sessions and minutes per week over 12 weeks on Analytics; nothing on the Fitness page |
| Weekly activity goal | **Missing** | The generic Goals module is not a weekly goal |
| Weight tracking | Partial | `metrics.weightKg` is the weight lifted per workout, not body weight |

### Module 5: Administrator dashboard

| Feature | State | Evidence |
|---|---|---|
| View registered students | Done | `GET /admin/users`, paginated |
| Search accounts | **Missing** | |
| Activate or suspend accounts | **Missing** | No status field |
| Total users and aggregate statistics | Done | `GET /admin/stats` returns counts only (privacy-respecting) |
| Manage subscription plans | **Missing** | Price is an environment variable; there is no plan entity |
| Review payment records | Done | `GET /admin/payments` |
| Audit logs | **Missing** | Nothing is logged except stdout request lines |
| Privacy (admins cannot read private records) | Done | No admin route returns expense, assignment, workout or goal contents; verified by reading every admin handler |
| Backend-enforced admin rights | Done | `router.use(authMiddleware, requireAdmin)` |

### Module 6: Subscriptions

| Feature | State | Evidence |
|---|---|---|
| Plans (Free, Premium) | Partial | `plan: free\|pro` on User; no plan definitions |
| Start and expiry dates | **Missing** | Pro is permanent (`payment.route.ts:103`) |
| Upgrade | Partial | Only through eSewa; an admin can also flip the plan directly |
| Downgrade | Partial | Admin only, no history |
| Subscription history | **Missing** | Payments exist, subscriptions do not |
| Feature limits, configurable | **Missing** | Pro unlocks nothing (the upgrade page says "Everything in Flow stays available either way") |

### Module 7: eSewa UAT

| Feature | State | Evidence |
|---|---|---|
| Initiation with HMAC-SHA256 signed form | Done | `payment.route.ts:21-63`, `esewa.ts` |
| Idempotency (double click, retry) | Done | Unique `idempotencyKey` used as `transaction_uuid`; duplicate-key race handled |
| Server-side verification | Done | Callback signature (timing-safe), amount and product code, then a server-to-server status API call |
| Duplicate and repeated callbacks | Done | Atomic `PENDING → final` update; only the winning request upgrades the user |
| Price set by the server | Done | |
| Failed and cancelled handling | Partial | The failure page clears the key, but the payment stays `PENDING` forever |
| End-to-end proof | **Unproven** | 6 of 6 stored payments are `PENDING`, 0 `COMPLETE` |
| Sandbox only | Done | Defaults are the published `EPAYTEST` credentials; the UI labels it "Sandbox mode" |

### Extras outside the new scope (keep them; they work)

The Goals module, the Dashboard ("Today" page) and the Analytics page.

---

## 4. Architecture assessment

**Backend** (Express 5.2, TypeScript 6, Mongoose 9.7, Zod 4, ESM)

- `src/moduels/<module>/` (note the misspelling; renaming it isn't worth the churn this week). Auth follows route → controller → service → model. Every other module is a route file that calls a shared `crudRouter` (`utils/crud.ts`).
- `crudRouter` is the best asset in the codebase. It gives five resources paginated, owner-scoped, Zod-validated CRUD with an optional `beforeWrite` hook. **Reuse it for every new resource.**
- Express 5 forwards async errors to `globalErrorHandler`, which returns a consistent `{ error: { message, code, details? } }`.
- Analytics are aggregation pipelines computed on read, which is appropriate for about 100 users.
- **Deviation from SRS NFR-6:** there is no service layer outside auth, so business rules live in route files. Acceptable at this size; new business logic (entitlements) should be a plain function module so it can be unit-tested.

**Frontend** (Next.js 16.5, React 19.3, Tailwind 4.3, sonner, lucide-react)

- All pages are client components that call the API through `lib/api.ts` (fetch wrapper) and `lib/useApi.ts`.
- `ResourcePage.tsx` is a config-driven list, filter, form and dialog page used by expenses, fitness, assignments and goals. Reuse it.
- `ui.tsx` holds a small design system: Button, Field, Card, Stat, Badge, Progress, Dialog (native `<dialog>`), Pagination, BarList and Columns. Accessibility is above average: labels, `aria-invalid`, `role=progressbar`, reduced-motion support.
- Theme tokens live in one place (`globals.css` `@theme`), so the palette change is mostly a token edit.
- Route guards are client-side only (`Shell.tsx`), which is fine because the backend enforces every rule.

**Verdict:** keep the stack and the structure. No microservices, queues, cron jobs or new infrastructure.

---

## 5. Database and API completeness

Collections in use: `users, subjects, assignments, expenses, workouts, goals, payments`. Every resource has `owner` with compound indexes on `owner + date/status/subject`.

Data-shape findings from the live database (counts only):

- 1 user document predates the `role` and `plan` fields. Mongoose defaults fill them on read, but raw aggregations see `null`. Any new aggregation on `plan` must treat a missing value as `free`.
- All 7 assignments are `pending`; every assignment `subject` is an ObjectId (no legacy string subjects).
- 2 admins exist; 0 Pro users exist, so subscription changes need no migration of paid users.

**Migration rule for this project:** every schema change is an optional field with a default. The only data migration needed is a one-time, idempotent `type: "expense"` backfill on the 3 expense documents, because aggregation pipelines do not apply Mongoose defaults.

API: the root `README.md` matches the code. `projectdocument/05_API_Specification.md` does not (see section 8).

---

## 6. Tests and tooling

- **Automated tests:** 2 unit tests (`esewa.test.ts`) covering signature order, tampering and amount parsing. **No API, integration or frontend tests.** Effective coverage of business logic is close to zero.
- Lint: clean apart from 2 warnings.
- Recommendation within the deadline:
  - Unit-test the new pure logic: entitlements and limits, subscription period maths, and report totals (income, expense, balance), using Node's built-in `node:test`. No new dependency.
  - Keep a written manual end-to-end checklist for the demo.
  - Integration tests over HTTP are P1, and only with a separate test database (see section 14).

---

## 7. Security assessment

Severity reflects real exploitability in this deployment, which is a small private app with about 100 trusted users.

| ID | Severity | Finding | Evidence | Fix |
|---|---|---|---|---|
| S1 | **High** | **Weak JWT signing secret.** The secret is 11 characters and looks like a placeholder. Anyone holding one issued token can brute-force it offline, then sign a token for any user ID, which means full account takeover, including admins. | `FlowBackend/.env` (value not reproduced); `env.ts:13` accepts any non-empty value | Generate 32+ random bytes; have `env.ts` refuse secrets shorter than 32 characters. Rotating signs everyone out once. |
| S2 | **High** | **Vulnerable dependencies.** `mongoose@9.7.3` is a direct dependency with critical advisories (filter sanitisation bypass, prototype pollution). Transitive `proxy-addr` (critical), `body-parser` (high) and `qs` (moderate) come through Express. Exploitability here is reduced because every body passes Zod and query values are cast with `String()`, but this is a free fix. | `npm audit --omit=dev` | `npm audit fix` (stays within semver), then re-run the typecheck and tests |
| S3 | **High (project risk)** | **Most of the code is uncommitted** and stored only in a synced folder. One bad sync or accidental overwrite loses the project. | Section 2 | Commit now; push the backend to its remote if you agree |
| S4 | Medium | **Tokens cannot be revoked; suspension is impossible.** The middleware trusts any valid token for 24 hours. Deleted, demoted-to-suspended or logged-out sessions keep working until expiry. | `authMiddleware.ts:11-20`, `auth.tsx:43-47` | Load `status` (and `tokenVersion`, if logout-everywhere is wanted) per request. One indexed lookup is cheap at this scale. |
| S5 | Medium | **No audit trail** for admin role and plan changes, suspensions or payment outcomes. | `admin.route.ts:45-51` | `AuditLog` collection written by admin actions, payment state changes and failed logins |
| S6 | Medium | **Rate limiter is not proxy-aware.** Without `app.set("trust proxy", 1)` on a hosting platform, every user shares the proxy's IP, so one user's typos lock everyone out of login. Only auth routes are limited. | `app.ts` (no `trust proxy`), `auth.route.ts:9-15` | Set `trust proxy` when deployed; add a light limiter on `/payments/*` |
| S7 | Low (accepted) | **JWT in localStorage**: any XSS could read it. Mitigated because React escapes output, there is no `dangerouslySetInnerHTML`, and links are restricted to http/https. | `frontend/src/lib/api.ts:11-13` | Accept for this scope; httpOnly cookies are P2 |
| S8 | Low | Development mode returns stack traces and mounts `/api/v1/test/*`. Currently off, because `.env` does not set `NODE_ENV`, but `.env.example` sets `development`. | `errorHandler.ts:167`, `app.ts:41` | Use `production` in the deployed environment and document it |
| S9 | Low | `jwt.verify` has no explicit algorithm list. Safe with jsonwebtoken v9 defaults, but explicit is better. | `authMiddleware.ts:15` | `{ algorithms: ["HS256"] }` |
| S10 | Low | Register reveals whether an email exists (409). Login correctly does not. | `auth.service.ts:16` | Accept; it is rate-limited |
| S11 | Low | A cast error echoes the user's input value in its message. | `errorHandler.ts:118` | Drop the value from the message |
| S12 | Low | Dead and misleading code: base64 `hashString` and `compareHashedString` named like hashing helpers. | `utils/helpers.ts:78-87` | Delete them, plus the unused response helpers and types |
| S13 | Info | The eSewa sandbox secret is a hardcoded default. It is eSewa's publicly published UAT key, not a real secret. The risk is silently running sandbox in production, which is acceptable because production is out of scope. | `env.ts:19` | Document; never set production credentials |
| S14 | Info | Stale `PENDING` payments are never cleaned up. | Database: 6 PENDING | "Check status" action, plus mark `FAILED` or `CANCELLED` from the failure page through the status API |
| S15 | Info | No security headers (helmet). JSON-only API, so the impact is low. | `app.ts` | P2 |

**Controls that are already good:**

- bcrypt cost 12 and a password policy
- Zod on every write; unknown keys are stripped, so mass assignment is impossible
- Owner scoping in every query (another user's ID returns 404)
- An assignment's subject must belong to the caller
- The admin role is read from the database, not the token
- CORS limited to one origin; 100 kB body limit
- http/https-only links
- Payments: price set by the server, idempotency key, timing-safe signature compare, server-to-server status check, atomic state transition

---

## 8. Documentation inconsistencies

| Document | Problem |
|---|---|
| `FlowBackend/PROJECT_PROGRESS.md` (22 Aug) | Says expense, dashboard, fitness and assignment are scaffolds (they are implemented). Lists `error.Middleware.ts`, `src/lib`, `src/models` and `src/shared`, none of which exist. Describes regex validation helpers that were replaced by Zod. **Stale.** |
| `projectdocument/04_Database_Schema.md` | `Assignment.subject` is a String (actually an ObjectId ref to Subject). Missing: Subject, Payment, `User.role`, `User.plan`, `Assignment.link` |
| `projectdocument/05_API_Specification.md` | Base `/api` (actual `/api/v1`). Error `code` shown as `"VALIDATION_ERROR"` (actually the numeric HTTP status). Says 403 for non-owners (actually 404, which is better). Missing subjects, payments and admin routes. |
| `projectdocument/03_System_Architecture.md` | Shows `.js` files and a controller and service per module (actual: TypeScript, `crudRouter`, no service layer outside auth). Folder is `modules` (actual `moduels`). |
| `projectdocument/01_PRD.md` | Single-user scope, no admin, subscription or payments. Stray `fy` on line 1. Must be revised for the new direction. |
| `FlowBackend/docs/Projectcore1.md` | Lists Goals and Analytics as future work (both are implemented) |
| `FlowBackend/SETUP.md` | Endpoint list predates goals, subjects, analytics, payments and admin |
| `frontend/README.md` | Unmodified create-next-app boilerplate (mentions the Geist font; the app uses Fira) |
| `README.md` (root) | Accurate for the code, but describes the old teal/orange and indigo/violet palette |

Plan: leave the originals untouched. Add `projectdocument/06_Revision_v2.md` (the new scope) and update `README.md`, the schema doc and the API doc during the docs slot (section 13).

---

## 9. UI and design assessment

- The current UI is clean and consistent, with no gradients, glows or decorative blobs. It uses two themes: user (teal `#0f3b3a` + orange `#c2410c`) and admin (indigo + violet). The new rule asks for **one** visual language, so the admin theme should go; admin is distinguished by its navigation and label instead.
- **Your palette, measured** (WCAG 2.x):

| Pair | Ratio | Use |
|---|---|---|
| `#243B53` text on `#F5F7FA` | 10.72 | Body and heading text, sidebar. Pass. |
| White on `#243B53` | 11.50 | Primary buttons, sidebar text. Pass. |
| `#16A085` on `#F5F7FA` | **3.06** | Passes only for large text and non-text marks (bars, progress, active indicator, focus ring). **Fails for links and small text.** |
| White on `#16A085` | **3.28** | **Fails** for button text. Do not use teal-filled buttons with white labels. |
| `#0E7C66` (same hue, darker) on `#F5F7FA` | 4.78 | Use for accent text and links. Pass. |

- Recommendation:
  - 60%: `#F5F7FA` surfaces (with `#FFFFFF` cards)
  - 30%: `#243B53` sidebar, primary buttons and headings
  - 10%: `#16A085` for chart bars, progress and the active marker, with `#0E7C66` wherever the accent is text
  - Keep red, amber and green only as status colours
- Hallmark and UI/UX Pro Max are installed and will be used in the palette and consistency slot. The diagrams in this report already use this palette.

---

## 10. eSewa assessment

The implementation matches the ePay v2 flow as it is commonly documented:

- **Form POST:** `https://rc-epay.esewa.com.np/api/epay/main/v2/form`
- **Signature:** base64 HMAC-SHA256 over `total_amount,transaction_uuid,product_code` as `k=v` pairs
- **Callback:** base64 JSON in `?data=`, signed over its own `signed_field_names`
- **Status check:** `https://rc.esewa.com.np/api/epay/transaction/status/` with `product_code`, `total_amount` and `transaction_uuid`
- **Test values:** product code `EPAYTEST`; test login 9806800001 / Nepal@123 / token 123456

**I could not re-verify these against the live official page today**, because developer.esewa.com.np renders with JavaScript and returned an empty shell. A code comment says a live signature check against the sandbox succeeded on 2026-12-03; I did not reproduce it.

Before Monday you need to run one real sandbox payment in a browser. I cannot complete eSewa's login and OTP myself.

Known gaps to close:

1. Payment success must create a time-boxed subscription instead of setting `plan = pro` permanently.
2. Failure and cancel returns should resolve the payment through the status API (`NOT_FOUND` or `CANCELED` becomes `FAILED` or `CANCELLED`).
3. The price must come from the Plan record, not `PRO_PRICE`.
4. A retried checkout reuses the same `transaction_uuid` while the payment is still `PENDING`. If eSewa rejects a reused UUID, the fix is to mint a new key per eSewa visit and keep idempotency only for double clicks. **Confirm this in the UAT run.**

**Fallback if the UAT run fails on Sunday:** keep the subscription system working through the admin "grant Premium" action (audited) and show the eSewa button as "Sandbox, not verified". Never mark a payment `COMPLETE` without eSewa's status API saying so.

---

## 11. Revised architecture proposal

See `diagrams/02-proposed-architecture.html`. In summary:

1. **Same stack, same deployables.** One Express API, one Next.js app, one MongoDB Atlas database.
2. **Roles:** keep the stored enum `user | admin`; display `user` as **Student**. This avoids migrating live data.
3. **Account status:** `User.status: active | suspended` (default `active`). `authMiddleware` loads `{ status, role }` per request and rejects suspended accounts (401). Admins cannot suspend themselves.
4. **Plans and entitlements:**
   - New `Plan` collection, seeded with `free` and `premium` and editable by admins: `code, name, priceNpr, durationDays, limits { maxSubjects }, features { advancedReports, fullFitnessHistory }, active`.
   - One module, `entitlements.ts`, has `getEntitlements(user)`. It returns the Premium entitlements when `plan === "pro" && planExpiresAt > now`, and Free otherwise. Expiry is computed on read, so no cron job is needed.
   - All limit checks call this one function. That is the "configurable, not scattered" requirement.
5. **Subscriptions:** a new `Subscription` history record: `owner, plan, startsAt, endsAt, status, source: esewa | admin, payment?`.
   - Upgrade extends from `max(now, current expiry)`.
   - Downgrade by the user means "cancel at period end".
   - An admin downgrade takes effect immediately and is audited.
6. **Payments:** the existing flow is kept. Verification creates the Subscription inside the same atomic `PENDING → COMPLETE` winner path.
7. **Transactions:** add `type: income | expense` to the existing `expenses` collection, with per-type category lists. The UI calls it "Transactions". Every spending aggregation filters `type: "expense"`.
8. **Academic:** `Subject.semester` (free-text label such as "Semester 6") and `Subject.description`; `Assignment.description` and `Assignment.notes`; a `?semester=` filter on assignments; a sort-direction parameter.
9. **Fitness:** `Workout.notes`; `User.weeklyActivityGoal { sessions, minutes }`; a "this week vs goal" card.
10. **Admin:**
    - `GET /admin/users?q=` (name and email search, with regex input escaped)
    - `PATCH /admin/users/:id` gains `status`
    - Plan management endpoints
    - `AuditLog` collection with a read-only admin page
11. **Feature gates (enforced in the backend):**
    - Free: up to *N* subjects (N is configurable)
    - Premium: unlimited subjects, weekly and category analytics, 12 months of fitness trend
    - Free users can always read their own records. Limits never hide existing data.

---

## 12. Feature implementation matrix

Effort is in focused hours with an AI pair. Priority: **P0** = needed for a working submission, **P1** = important if time allows, **P2** = optional.

| # | Feature | Existing | Required changes | Dependencies | Effort | Risk | Priority |
|---|---|---|---|---|---|---|---|
| 0 | Commit work, rotate JWT secret, `npm audit fix`, rebuild `dist` | n/a | Housekeeping | none | 0.5 | Rotation signs everyone out | **P0** |
| 1.1 | Account status and suspension enforcement | none | `User.status`; middleware DB check; 401 for suspended | 0 | 1.5 | One extra query per request (fine) | **P0** |
| 1.2 | Profile page (edit name, change password) | `GET /me` | `PATCH /auth/me`, `POST /auth/password` (current password required), page | 1.1 | 2 | Low | **P0** |
| 1.3 | Student label for the `user` role | `user` enum | UI wording only | none | 0.25 | none | **P0** |
| 1.4 | Logout everywhere (`tokenVersion`) | none | Version in JWT plus DB check | 1.1 | 1 | Low | P1 |
| 2.1 | Subject semester and description | name only | 2 optional fields, Zod, form fields | none | 1 | none | **P0** |
| 2.2 | Assignment description and notes | none | 2 optional fields, textarea control in `ResourcePage` | none | 1.5 | Textarea is new to `ResourcePage` | **P0** |
| 2.3 | Workspace view: semester, then subjects, then assignments; semester filter; sort direction | flat list plus subject chips | `?semester=` (subject lookup then `$in`), `?sort=`, a semester-grouped page | 2.1 | 3 | UI time | **P0** |
| 2.4 | Subject limit by plan | none | `beforeWrite` calls the entitlements check | 4.1 | 0.5 | Low | **P0** |
| 2.5 | Delete a subject together with its assignments | blocked with 409 | Optional confirmed cascade | none | 1 | Data loss if careless | P1 |
| 3.1 | Income and expense type | expense only | `type` field, per-type categories, migration script, form toggle | 0 | 2 | **Forgetting a `type` filter double-counts money** | **P0** |
| 3.2 | Summary: income, expense, balance, by category | spending summary | Extend `/expenses/summary`; fix dashboard, analytics and admin to filter `type` | 3.1 | 1.5 | Same as above | **P0** |
| 3.3 | Weekly and monthly report page with charts | analytics spending by period | Income-versus-spending per period; reuse `Columns` and `BarList` | 3.2 | 2 | Low | **P0** |
| 3.4 | Advanced reports gated to Premium | none | Entitlement check on the advanced endpoints | 4.1 | 0.5 | Low | **P0** |
| 4.1 | Plans and entitlements module | `plan` field, env price | `Plan` model and seed, `entitlements.ts` and its unit tests, `planExpiresAt` | 0 | 3 | Central dependency | **P0** |
| 4.2 | Subscription history, upgrade and downgrade | none | `Subscription` model, period maths and tests, "My plan" page, cancel at period end | 4.1 | 3 | Date edge cases (tested) | **P0** |
| 5.1 | Payment verification creates a subscription; price from Plan | sets `plan = pro` | Change the winner path; plan code on Payment | 4.2 | 1.5 | Must stay atomic | **P0** |
| 5.2 | Failure and cancel resolution; "check status" | stays PENDING | Status API on the failure page and on demand; `CANCELLED` state | 5.1 | 1.5 | Unknown sandbox behaviour | **P0** |
| 5.3 | **UAT end-to-end run** (you, in a browser) | never completed | Manual test with test credentials; record evidence | 5.1 | 1 | **eSewa sandbox availability** | **P0** |
| 6.1 | Admin user search plus suspend and activate | list and role/plan only | `?q=`, `status` in PATCH, UI | 1.1 | 2 | Regex injection (escape the input) | **P0** |
| 6.2 | Audit log | none | `AuditLog` model, `audit()` helper at admin, payment and auth points, admin page | none | 2.5 | Low | **P0** |
| 6.3 | Admin plan management | none | Plan list and edit (price, limits, active) | 4.1 | 2 | Low | **P0** |
| 6.4 | Admin grant and revoke Premium (audited) | direct plan flip | Goes through Subscription with `source: admin` | 4.2, 6.2 | 1 | Low | **P0** |
| 7.1 | Workout notes and weekly goal with a progress card | none | `notes`; `User.weeklyActivityGoal`; this-week aggregate; card on the Fitness page | none | 2 | Low | **P0** |
| 7.2 | Body-weight log and trend | none | `WeightEntry` resource through `crudRouter`, a small chart | none | 2 | Low | P1 |
| 8.1 | Palette and single theme | two themes | `globals.css` tokens, remove the admin theme, check contrast | none | 1.5 | Low | **P0** |
| 8.2 | Docs: revision doc, README, schema and API docs | stale | Write | all | 2 | none | **P0** |
| 8.3 | Demo seed data and demo script | none | Script with a demo student and admin; rehearsal checklist | all | 1 | none | **P0** |
| 9.1 | Pure-logic unit tests (entitlements, periods, totals) | 2 tests | `node:test` | 4.x, 3.x | included above | none | **P0** |
| 9.2 | HTTP integration tests | none | Needs a separate test database | test DB | 3 | Writes to a database | P1 |
| 9.3 | `trust proxy`, payment rate limiter, explicit HS256, remove dead code | none | Small hardening | none | 0.75 | none | P1 |
| 9.4 | httpOnly cookie sessions, refresh tokens | none | Auth redesign | none | 6+ | High churn | P2 |
| 9.5 | Deployment (Render + Vercel + Atlas) | none | Environment, CORS, `NODE_ENV=production` | all | 2 | Free-tier cold starts | P2 (demo can run locally) |

**P0 total ≈ 44 hours** on paper. With an AI pair, the existing `crudRouter` and `ResourcePage` cut that to roughly **28 to 32 hours of real work**, which fits Thursday afternoon through Sunday with a Monday-morning buffer. **There is no slack for P1 unless something lands early.**

---

## 13. Deadline plan

See `diagrams/08-roadmap.html`. Strictly in this order, each slot ending with a typecheck, tests and a click-through:

| Slot | Work |
|---|---|
| **Thu PM** | #0 safety; then #4.1 plans and entitlements (critical path) |
| **Fri AM** | #4.2 subscriptions; #2.1 to #2.4 academic workspace |
| **Fri PM** | Finish academic; start #3.1 and #3.2 transactions (fix every `type` filter) |
| **Sat AM** | #3.3 and #3.4 reports; #1.1 to #1.3 status and profile |
| **Sat PM** | #7.1 fitness; #6.1, #6.2 and #6.4 admin plus audit |
| **Sun AM** | #6.3 plan management; #5.1 and #5.2 payment changes; **#5.3 your UAT browser run** |
| **Sun PM** | #8.1 palette and UI pass (Hallmark / UI-UX Pro Max); #8.2 docs; #8.3 demo data |
| **Mon AM** | Rehearse the demo; buffer only, no new features |

**Cut line if behind** (drop in this order):

1. 7.1 progress card (keep the notes field)
2. 6.3 plan editing UI (keep the seeded plans)
3. 3.3 extra charts (keep the totals)
4. 1.2 password change (keep the name edit)

Never cut: #0, 4.x, 5.1, 6.2, 3.1 and 3.2.

---

## 14. Decisions I need from you

1. **Commit and push:** may I commit both working trees now on a branch, for example `feature/semester-revision`? Should I push the backend to `github.com/biswash12-stac/Flow`, and do you want a remote for the frontend? *(Recommended: commit both now and push the backend.)*
2. **JWT secret rotation:** OK to replace it? Everyone, including the 6 existing accounts, will need to log in again.
3. **Plan numbers:** Premium price and length, and the Free subject limit. *(Suggested: Rs 100 for 30 days; Free = 6 subjects; Premium = unlimited.)*
4. **Role wording:** keep `user` internally and show "Student"? *(Recommended: yes.)*
5. **Test database:** will you provide a separate Atlas database URI for integration tests, or should those stay P1 and skipped? *(Recommended: skip; unit-test the pure logic.)*
6. **eSewa UAT run:** can you do the browser payment with the test credentials on Sunday morning?
7. **Goals module:** keep it in the navigation as an extra, or hide it to keep the demo focused? *(Recommended: keep; it works.)*

---

## 15. Diagrams

All diagrams are in `audit-report/diagrams/` as self-contained HTML. Open them in a browser; they need internet access for the fonts. The generator is in `diagrams/_source/gen.mjs` (`node gen.mjs <outDir>`).

| File | Shows | Existing or proposed |
|---|---|---|
| `01-existing-architecture.html` | As-built system | Existing only |
| `02-proposed-architecture.html` | Target system | CHANGE tags, NEW dashed |
| `03-auth-flow.html` | Login and protected-request sequence | Status check marked (NEW) |
| `04-academic-model.html` | User, Subject, Assignment model | `+` fields are proposed |
| `05-transactions-flow.html` | Income and expense pipeline and reports | Changed and new nodes marked |
| `06-subscription-payment.html` | eSewa sandbox upgrade sequence | Subscription step marked (NEW); loop unproven |
| `07-admin-permissions.html` | Student and admin permission matrix | NEW cells marked |
| `08-roadmap.html` | Half-day Gantt to Monday | Plan |

---

## 16. What this audit did not verify

- eSewa's current official documentation (the page did not render) and a live sandbox payment
- Any write path against the database. The smoke test was read-only, so create, update and delete were verified by reading code, not by running them.
- Browser behaviour of the frontend (the build passes; no pages were clicked through)
- Performance under load. At about 100 users this is not a concern for this design.
