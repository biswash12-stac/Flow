# Flow: Audit Revision 2 (V1 scope, corrections and completed verification)

**Date:** Thursday 3 December 2026
**Submission:** Monday 7 December 2026
**Supersedes:** sections 10 (plan numbers), 12, 13 and 14 of `AUDIT_REPORT.md`. Everything else in that report still stands unless marked **CORRECTION** here.
**Status:** Audit only. No source code, dependencies, database data, git state or deployments were changed. Implementation waits for your approval.

Markers used in this document:

- **CORRECTION**: replaces something the first report said.
- **NEW**: a finding from this revision's verification.
- **V1 SCOPE**: decided by your revised requirements.

---

## 1. Revised audit summary

- **V1 SCOPE.** Flow is a sixth-semester project for about 100 users. There is no V2 work, no SaaS expansion and no future architecture in this plan. The first report's roadmap diagram (`diagrams/08-roadmap.html`) is a schedule only and is superseded by section 7 below.
- **CORRECTION.** The Free plan allows **5 subjects**, not 6. Premium price and duration will come from configuration that an admin can edit. **Rs 100 / 30 days is not final.** It appears only as a placeholder default until you choose the numbers.
- **CORRECTION.** The "4 vulnerabilities" in the first report counted production dependencies only. The full picture (section 3.1) is 4 production packages, all fixed by a non-breaking `npm audit fix`, plus 3 dev-only packages.
- **CORRECTION.** I no longer propose a data migration for expenses. The 3 existing expenses without `type` can be read as expenses at query time (`type != "income"`), so no existing record needs to change.
- **NEW.** There are no Premium users today: 5 users have `plan: free` and 1 has no `plan` field. No subscription data needs converting.
- **NEW.** No student has more than 5 subjects (the per-owner counts are 3, 2 and 2), so enforcing the 5-subject limit affects no existing user.
- **NEW.** The V1 requirements add lab reports, a Premium notes workspace, PDF upload and AI summaries. These were not in the first plan. Together with everything else, the honest P0 estimate is now **about 38 hours** against roughly 30 to 36 usable hours before Monday. That leaves no slack, so section 7 has an explicit cut order. Notes, PDF upload and AI are **P1/P2**, not P0 (reasons in section 2).

Current state, unchanged from the first report and re-confirmed:

- A working full-stack app exists in the working trees: auth, expenses, workouts, subjects, assignments, goals, dashboard, analytics, an admin console and an eSewa sandbox upgrade flow.
- Most of this code is **not committed** to git (section 4).

---

## 2. Corrected V1 feature matrix

Effort means focused implementation plus checking, in hours. The status values are:

- **Done (code)**: the code exists and was read.
- **Done (run)**: the code also ran in an HTTP check.
- **Partial**: some of the required behaviour exists.
- **Missing**: nothing exists yet.

Browser workflows are unverified everywhere (section 6).

### Module 1: Auth and profile

| # | Feature | Status | Evidence | Remaining work | Depends on | Security notes | Testing | Effort | Priority |
|---|---|---|---|---|---|---|---|---|---|
| 1.1 | Register / login, bcrypt, JWT | Done (run) | `auth.service.ts`; bcrypt cost 12; HS256 tokens valid for 1 day; the HTTP check returned 401 without a token and rejected a forged one | Pin `algorithms: ["HS256"]`; require `JWT_SECRET` of at least 32 characters in `env.ts` | Rotation approval (section 3.2) | Removes the weak-secret risk | Integration: register, login, wrong password, duplicate email | 0.5 | P0 |
| 1.2 | Account status (active / suspended) | Missing | No `status` field on any user (0 of 6) | Optional `status` field, default `active`; login refuses suspended accounts; `authMiddleware` looks up the user on each request and rejects suspended or deleted ones | 1.1 | Without it, a suspended user keeps access until the token expires | Integration: a suspended user gets 403 on login and on an existing token | 1.5 | P0 |
| 1.3 | Profile view / edit | Partial | `GET /auth/me` exists; no update route | `PATCH /auth/me` (name); `POST /auth/password` (current password required); profile page | 1.1 | Zod allow-list so `role`, `plan` and `status` cannot be set | Integration: a user cannot raise their own role | 2 | P0 (password change: P1) |
| 1.4 | Roles: student / admin | Done (code) | Enum `user\|admin`; `requireAdmin` reads the role from the database | Display `user` as "Student" in the UI only | none | none | Integration: a student gets 403 on `/admin/*` | 0.25 | P0 |
| 1.5 | Logout | Done (code) | Client clears the localStorage token | Document as stateless; 1.2 covers revocation | 1.2 | Acceptable for this scope | Browser | 0 | P0 |

### Module 2: Academic workspace

| # | Feature | Status | Evidence | Remaining work | Depends on | Security notes | Testing | Effort | Priority |
|---|---|---|---|---|---|---|---|---|---|
| 2.1 | Subjects CRUD | Done (code) | `subject.route.ts` via owner-scoped `crudRouter`; unique on `{owner, name}`; delete blocked while the subject has assignments | none | none | Owner scoping protects against reading other users' subjects by ID (verified by reading the code, not by a test) | Integration: user B cannot read or edit user A's subject | 0 | P0 |
| 2.2 | Semester label + description | Missing | No `semester` field | Optional `semester` (string, e.g. "Semester 6") and `description`; group and filter by semester in the UI | 2.1 | Zod length caps | Unit / integration | 2 | P0 |
| 2.3 | Free plan: 5-subject limit | Missing | No limit anywhere | Limit check in the subject `beforeWrite` hook, read from plan config (4.1); returns 403 with an upgrade message; existing subjects are never deleted | 4.1 | Backend-enforced | Integration: the 6th create fails for Free and succeeds for Premium | 1 | P0 |
| 2.4 | Regular assignments: title, description, notes, optional URL, deadline editable, status | Partial | Title, deadline, `link` (http/https only) and status `pending\|in-progress\|done` exist; no description or notes | Add optional `description` and `notes`; `link` stays optional; show `done` as "Completed" | 2.1 | `link` validation already rejects `javascript:` URLs (keep it) | Integration: create without URL; text-only topic | 1.5 | P0 |
| 2.5 | Lab reports, separate, with unlimited questions | Missing | none | `kind: "assignment" \| "lab"` (default `assignment`, so existing records stay valid) plus `questions: [{ text, done }]`; separate "Lab reports" tab; add/edit/remove questions | 2.4 | "Unlimited" in the product, but a technical cap (e.g. 500 questions, 2,000 characters each) against oversized documents | Integration: lab with 0, 1 and many questions | 4 | P0 |
| 2.6 | View / sort / filter by subject, semester, deadline, status | Partial | List page with sorting; no semester filter | Query parameters `subject`, `semester`, `status`, `kind`, sort by deadline | 2.2, 2.5 | Allow-list the sort fields | Integration | 1.5 | P0 |

### Module 3: Expense tracker

| # | Feature | Status | Evidence | Remaining work | Depends on | Security notes | Testing | Effort | Priority |
|---|---|---|---|---|---|---|---|---|---|
| 3.1 | Manual income and expense transactions | Partial | Expenses only; 3 records, none with `type` | Optional `type: "income" \| "expense"`; queries use `type != "income"` for expenses, so **no data migration**; categories per type | none | Amounts must be positive and bounded | Integration: an old record without `type` counts as an expense | 2.5 | P0 |
| 3.2 | Monthly report (Free): income, expense, balance | Partial | `analytics` route aggregates expenses | Monthly totals and balance endpoint, plus a page | 3.1 | Owner-scoped aggregation (`$match: { owner }` first) | Integration: totals match a known fixture | 2 | P0 |
| 3.3 | Weekly reports + category analytics (Premium) | Partial | Category aggregation exists, not gated | Weekly series plus category breakdown; `requirePremium` on these endpoints; locked state in the UI | 3.1, 4.3 | Enforced on the backend, not just hidden in the UI | Integration: Free gets 403, Premium gets 200 | 2 | P0 |

### Module 4: Fitness

| # | Feature | Status | Evidence | Remaining work | Depends on | Security notes | Testing | Effort | Priority |
|---|---|---|---|---|---|---|---|---|---|
| 4.F1 | Activity log (type, duration, date) | Done (code) | `fitness.route.ts`; 2 records | Add optional `notes` | none | none | Integration | 0.5 | P0 |
| 4.F2 | Weekly summary / weekly goal | Partial | The goals module exists (generic) | Weekly minutes-versus-target card | 4.F1 | none | Unit | 1.5 | P1 |
| 4.F3 | Weight tracking | Missing | none | Optional | none | none | none | 1.5 | P2 |

### Module 5: Subscription and eSewa

| # | Feature | Status | Evidence | Remaining work | Depends on | Security notes | Testing | Effort | Priority |
|---|---|---|---|---|---|---|---|---|---|
| 4.1 | Configurable plans (price, duration, limits) | Missing | `PRO_PRICE` comes from env only | `plans` collection holding `code`, `price`, `durationDays`, `limits`; code defaults are used until an admin saves one (**no seeding of the live database**) | none | Admin-only writes; price never taken from the client | Unit: limit lookup | 2 | P0 |
| 4.2 | User subscription: start, expiry, history | Missing | `payment.route.ts:103` sets `plan: "pro"` permanently | `subscriptions` collection (`user`, `plan`, `startsAt`, `expiresAt`, `source: payment\|admin`, `paymentId`); the effective plan is Premium only while a subscription is active; registration gives Free (already the default) | 4.1 | Expiry checked on the server for every gated call | Unit: an expired subscription gives Free | 2 | P0 |
| 4.3 | Backend feature gating | Missing | none | `requirePremium` middleware plus the limit check (2.3), from one config | 4.2 | Single source of truth, no limits scattered in code | Integration | 1 | P0 |
| 4.4 | Upgrade / downgrade | Partial | Upgrade only, permanent | Upgrade = verified payment then a new subscription (extending from the current expiry if one is active); downgrade = expiry or admin action; over-limit data becomes read-only and is **never deleted** | 4.2, 5.x | No data loss on downgrade | Integration | 1.5 | P0 |
| 5.1 | eSewa initiation + server-side verification | Done (code), never completed end to end | `esewa.ts` (HMAC-SHA256 signature, base64 callback decode), `payment.route.ts`; 2 unit tests pass; all 6 payments `PENDING` | On verified `COMPLETE`, create the subscription in the same flow; mark `FAILED` or `CANCELED` from the failure callback and status check; new `transaction_uuid` per attempt; amount from plan config | 4.1, 4.2 | Atomic `PENDING`→`COMPLETE` update guards against duplicate or replayed callbacks (keep it); compare amount and product code with the stored record | Integration with a mocked status API: success, failure, replay, amount mismatch | 3 | P0 |
| 5.2 | Sandbox end-to-end run | Not run | Needs you in a browser | Section 3.4 | 5.1 | Test credentials only | Manual browser test | 1.5 | P0 |

### Module 6: Admin

| # | Feature | Status | Evidence | Remaining work | Depends on | Security notes | Testing | Effort | Priority |
|---|---|---|---|---|---|---|---|---|---|
| 6.1 | View / search students | Done (code) | `admin.route.ts`, `/admin/users` page | Add name/email search if it is missing in the UI | none | Admin responses must never include passwords (`publicUser`) | Integration: a student gets 403 | 0.5 | P0 |
| 6.2 | Activate / suspend | Missing | none | `PATCH /admin/users/:id/status`; an admin cannot suspend themselves | 1.2 | Backend-enforced | Integration | 1 | P0 |
| 6.3 | Aggregate stats | Partial | Counts only | Users by plan and status, active subscriptions, payments by status, revenue from verified sandbox payments | 4.2 | Aggregates only, no private records | Integration | 1 | P0 |
| 6.4 | Plan management | Missing | none | Admin page to edit price, duration and limits | 4.1 | Audit-logged | Integration | 1.5 | P0 |
| 6.5 | Payment records | Done (code) | `/admin/payments` page | Show status and failure reason; read-only | 5.1 | Read-only | Browser | 0.5 | P0 |
| 6.6 | System activity / audit log | Missing | `PATCH /users/:id` changes role and plan with no record | `audit_logs` collection: admin actions, payment status changes, suspensions; admin view | none | Records who changed what | Integration | 2 | P1 (cut 1) |
| 6.7 | Privacy: admin cannot read private data | Done (code) | No admin route reads subjects, assignments, expenses, workouts or notes; resource routes are owner-scoped | Keep it that way; add a test | none | This is a stated requirement | Integration: an admin listing another user's expenses gets an empty or forbidden result | 0.5 | P0 |

### Module 7: Premium notes and AI

| # | Feature | Status | Evidence | Remaining work | Depends on | Security notes | Testing | Effort | Priority |
|---|---|---|---|---|---|---|---|---|---|
| 7.1 | Notes workspace per subject (text) | Missing | none | `notes` collection (owner, subject, title, body); Premium-gated | 4.3 | Owner-scoped; body size cap | Integration | 3 | P1 |
| 7.2 | PDF upload | Missing | No multer, busboy or GridFS in either project | One upload library (needs approval) plus MongoDB GridFS; 10 MB cap; PDF magic-byte check; served only to the owner | 7.1 | File-type and size validation; no public URLs. Atlas free tier holds 512 MB in total | Integration | 4 | P1 |
| 7.3 | AI summary + important topics | Missing | No AI SDK in either project | `@anthropic-ai/sdk` (needs approval); send the PDF as a `document` block; store the result so each PDF is billed once; per-user daily cap. **If no API key is provided, the button shows "AI not configured" and nothing is faked** | 7.2, your API key | The key stays in backend env only; PDFs go to a third party (tell users) | Manual, plus one mocked integration test | 3 | P2 |

Why notes, PDF and AI are not P0:

- They are the largest new surface: an upload pipeline, storage, a paid external API and a new dependency.
- They depend on 4.3 gating.
- Every P0 item above is needed for the core workflows (study, money, fitness, subscription, admin) to work end to end.
- With 7.1 as the first P1 item, a text notes workspace is likely by Sunday. PDF and AI are realistic only if P0 lands early.

AI facts, from the Claude API reference loaded this session:

- **Recommended model:** Claude Opus 5.5 (`claude-opus-5-5`), at $4 per million input tokens and $20 per million output tokens.
- **PDF input:** a base64 `document` block, or a Files API `file_id`. Limits are 32 MB per request and 600 pages.
- **Estimated cost:** a 20-page PDF uses roughly 30k–60k input tokens plus about 2k output tokens, which is about **$0.15–$0.30 per summary** on Opus 5.5. This is an estimate and has not been measured.
- Cheaper models exist (Sonnet 5.5, Haiku 5.5). Choosing one is your call.

### Cross-cutting

| # | Item | Status | Effort | Priority |
|---|---|---|---|---|
| X1 | Git safety snapshot + backup copy (section 4) | not done | 0.5 | P0, first |
| X2 | `npm audit fix`, JWT rotation, `.gitignore`, test routes off in production, CastError echo | not done | 1.5 | P0 |
| X3 | Palette: CSS tokens swapped to `#F5F7FA` / `#243B53` / `#0E7C66` (text) / `#16A085` (fills), one theme | not done | 1.5 | P0 (full polish: P1) |
| X4 | Integration tests (supertest + `node:test`) against a **separate test database**, never the live one | none exist | 4 | P0 (needs decision D5) |
| X5 | Browser click-through of every workflow, then fixes | never done | 3 | P0 |
| X6 | Deployment (section 5) | not done | 3–4 | P1 (a local demo is the safe default) |
| X7 | README / setup / demo script | stale | 1 | P0 |

**P0 total ≈ 38 hours.**

---

## 3. Security findings and remediation

Severity is my judgement for this deployment: about 100 known users and a private repository.

| ID | Severity | Finding | Evidence | Remediation |
|---|---|---|---|---|
| S1 | **High** | Weak JWT signing secret: 11 lowercase letters, placeholder-like | `FlowBackend/.env` (value not reproduced) | Rotate (section 3.2); enforce a minimum length in `env.ts` |
| S2 | **High** | That secret is also written in a tracked, pushed file | `FlowBackend/PROJECT_PROGRESS.md:416`, commit `5d3d714`, on private `origin/main` | After rotation the leaked value is worthless; redact the line in a normal commit. History rewrite is not needed while the repo stays private and the secret is rotated |
| S3 | **High** (production) | mongoose 9.7.3 critical advisories; proxy-addr, body-parser and qs advisories | Section 3.1 | `npm audit fix` (non-breaking; `package.json` ranges unchanged), then typecheck and tests |
| S4 | Medium | Suspended or deleted users keep access until their token expires (no user lookup in `authMiddleware`) | `authMiddleware.ts:15` | Item 1.2 |
| S5 | Medium | Admin role and plan changes are not recorded | `admin.route.ts:48` | Item 6.6 |
| S6 | Medium | Premium is permanent and not tied to verified expiry | `payment.route.ts:103` | Items 4.2 and 5.1 |
| S7 | Low | `jwt.verify` has no `algorithms` option (jsonwebtoken 9 already rejects `none`) | `authMiddleware.ts:15` | Add `algorithms: ["HS256"]` |
| S8 | Low | CastError response echoes the user's input | `errorHandler.ts:118` | Use a generic message |
| S9 | Low | `express.urlencoded({ extended: true })` pulls in qs for a JSON-only API | `app.ts:20` | Remove, or set `extended: false` |
| S10 | Low | `.gitignore` covers only `.env`, not `.env.local` and other variants | `FlowBackend/.gitignore` | Add `.env*` and `!.env.example` |
| S11 | Low | Token in localStorage can be read by any XSS on the page | `frontend/src/lib/api.ts:11-13` | Accepted for scope; React escapes output; keep `dangerouslySetInnerHTML` out of the code |
| S12 | Info | Rate limiter keys by IP; behind a hosting proxy every request shares one IP unless `trust proxy` is set, and setting it makes proxy-addr reachable | `app.ts` | At deployment: `app.set("trust proxy", 1)` **after** S3 is fixed |
| S13 | Info | Dev-only advisories in nodemon, minimatch and brace-expansion | `npm audit` (full) | Replace nodemon with `tsx watch` (already installed). They are not shipped to production |

Verified as correct:

- bcrypt cost 12, and passwords are excluded from queries (`select: false`).
- `publicUser` strips sensitive fields from responses.
- Registration cannot set `role` (Zod strips unknown keys).
- `requireAdmin` reads the role from the database, not from the token.
- Resource routes are owner-scoped through `crudRouter`.
- Auth is rate-limited to 20 requests per 15 minutes.
- CORS is limited to `CLIENT_URL`.
- Stack traces appear in development only.

All of these were verified by reading the code. Only the 401, forged-token and CORS behaviour was also checked over HTTP.

### 3.1 Vulnerable dependencies (exact)

| Package | Installed | Direct? | Severity | Advisories | Fixed in | Reachable in Flow? |
|---|---|---|---|---|---|---|
| mongoose | 9.7.3 | **direct** | critical | GHSA-pcrw-h46h-c93h, -gg4r, -wr5m, -8332, -6972 | 9.13.2 | Low: `sanitizeFilter` and discriminators are unused, and Zod strips unknown keys. Upgrade anyway |
| proxy-addr | 2.0.7 | transitive (express) | critical | GHSA-jqcg-44mw-7w3h | 2.0.8 | Not today; yes once `trust proxy` is set at deployment |
| body-parser | 2.3.0 | transitive (express) | high | GHSA-27r3-jxmh-p828 | 2.4.0 | Yes, through compressed JSON request bodies |
| qs | 6.15.3 | transitive | moderate | 3 advisories | 6.17.1 | Yes, through `urlencoded({ extended: true })` |
| nodemon | 3.1.14 | direct, **dev** | (transitive) | through minimatch and brace-expansion | Replace with `tsx watch` | Development only |

**Fix:** `npm audit fix` resolves all 4 production packages without a major upgrade. A dry run on a scratch copy confirmed this. The frontend has 0 vulnerabilities, dev dependencies included.

### 3.2 JWT secret: why rotate, and how (not approved yet)

- **Why.** HS256 tokens can be attacked offline. Anyone holding one issued token (any logged-in user, or a leaked log) can try guesses until the signature matches. An 11-letter word-like secret is within reach of a dictionary attack. A recovered secret lets an attacker mint a token for any user ID, **including an admin**.
- **Exposed?** Yes, in a limited way: the value sits in `PROJECT_PROGRESS.md` in the private GitHub repo. Anyone who can see the repo now or later, including through a fork, a collaborator, or the repo being made public, has it.
- **Stored securely?** The working copy in `.env` is gitignored and has never been committed, which is good. The folder is synced to OneDrive, which is acceptable for a personal project.
- **What happens on rotation.** Every existing token becomes invalid, so all 6 accounts must log in again. Passwords and data are untouched.
- **Procedure:**
  1. Generate 64 random bytes locally (`node -e "console.log(require('crypto').randomBytes(64).toString('base64url'))"`). You can run this yourself and paste the result into `FlowBackend/.env`, so the value never appears in chat.
  2. Restart the backend.
  3. Add the minimum-length check and `algorithms` (items 1.1 and S7).
  4. Redact `PROJECT_PROGRESS.md:416` in a commit.
  5. When deploying, use a **different** secret in the host's env settings.

### 3.3 Roles: investigated, keep `user` (no change needed)

- **Model.** `role: enum ["user", "admin"]`, default `user` (`auth.model.ts`).
- **Registration** never sets a role, so the default always applies.
- **Tokens** carry only `userId`. `requireAdmin` loads the user and checks `role === "admin"`, which happens on the server and cannot be spoofed.
- **Other places that use the role:**
  - `admin.route.ts` Zod schema
  - `publicUser`
  - `scripts/makeAdmin.ts`
  - frontend `Shell.tsx`, `lib/auth.tsx` and `admin/users`
- **Data:** 3 `user`, 2 `admin`, and 1 account (U1) with **no role field**. Mongoose applies the default when the document is read, so U1 is treated as a student. Raw aggregations must use `$ifNull` (already noted for 6.3).
- **Recommendation:** keep `user` internally and show "Student" in the UI. Renaming the enum would touch 7 places and need a data migration, for no functional gain. No user records are modified.

### 3.4 eSewa: is it correct, and what testing needs

- **Implementation matches ePay v2 as corroborated:**
  - Form POST to `rc-epay.esewa.com.np/api/epay/main/v2/form`.
  - HMAC-SHA256 base64 signature over `total_amount,transaction_uuid,product_code` with product code `EPAYTEST`.
  - Success callback carries base64 JSON in `?data=`, and the signature is re-verified.
  - The server then confirms through the status API (`rc.esewa.com.np/api/epay/transaction/status/`) before it trusts the payment.
  - Caveat: the official page renders with JavaScript and could not be read directly. These details are corroborated by the eSewa developer site's search snippets and two independent integration guides.
- **Gaps to fix (5.1):**
  - No expiry or subscription is created on success.
  - Failures leave the payment `PENDING`.
  - A retry may reuse the `transaction_uuid`.
  - The amount should come from plan config.
- **What testing needs:**
  1. Backend and frontend running locally with sandbox env values (no production keys exist in the project).
  2. You, in a browser: log in to Flow, click Upgrade, get redirected to eSewa's test page, and sign in with the **public eSewa test account** from eSewa's developer docs (test ID, password and OTP).
  3. eSewa redirects back to `/payment/success`, and the backend calls the status API (needs outbound internet).
  4. One run of each: success, cancel or failure, and a reload of the success URL (replay must not double-grant).
  - **No real money moves, and I will not start any payment.**
- **Risk:** the sandbox is sometimes down. If it is down on Sunday, the payment page shows "eSewa sandbox unavailable" and the subscription is not granted. **No success is faked.** An admin can grant Premium manually, recorded as `source: admin` and clearly labelled.

### 3.5 The six pending payments

- **What they hold:**
  - All 6 are `PENDING` with amount 100, plan `pro` and an empty `refId`.
  - They were never updated after creation.
  - They were created on 2026-12-03 between 01:14 and 01:58, the same window in which 4 of the users were created.
  - 5 belong to one admin account and 1 to a student account.
  - The first has a 23-character non-UUID key, which suggests a manual API test.
- **What `PENDING` means:** an initiation record was written, and no verified callback ever completed it.
- **Classification:** most likely development test initiations that were abandoned before or at the eSewa page. Certainty would need a read-only eSewa status query for each one, which is an external call and needs your approval.
- **Action:** none. They stay as they are. After 5.1, the admin list will show them as stale `PENDING`. They will be marked expired only if you approve.

---

## 4. Git and backup recommendations (nothing executed)

**Current state (verified):**

| | FlowBackend | frontend |
|---|---|---|
| Branch | `main` @ `e7bd1f4`, tracking `origin/main` | `master` @ `fd0947d` |
| Remote | `github.com/biswash12-stac/Flow` (**private**), last push 2026-09-22 | **none** |
| Staged | nothing | nothing |
| Modified | 15 files (`.env.example`, `package.json`, `package-lock.json`, `app.ts`, `env.ts`, `authMiddleware.ts`, 6 auth files, `assignment`, `dashboard`, `expense` and `fitness` routes): +307 / −368 lines | 7 files (`.gitignore`, `next.config.ts`, `package.json`, `package-lock.json`, `globals.css`, `layout.tsx`, `page.tsx`) |
| Deleted | none | 5 starter SVGs in `public/` |
| Untracked | 18 files (admin, analytics, payment, subject, goal and model files, `crud.ts`, `validate.ts`, 2 scripts, `esewa.test.ts`) | 29 files (all pages, components, lib, `.env.example`) |
| Ignored | `.env`, `dist/`, `node_modules/` | `.env.local`, `.next/`, `node_modules/`, `next-env.d.ts`, `tsconfig.tsbuildinfo` |
| Stash | none | none |
| Other | Stale branch `agents/neural-logic-project-progress` (already merged; its worktree folder is missing and the worktree is prunable) | none |

Sensitive-file check across every commit candidate:

- Only `FlowBackend/.env.example` matched a secret pattern, and it holds a placeholder plus eSewa's public sandbox key.
- No real secrets would be committed.
- The one real exposure is already in history (S2).

Not in any repository, so there is no backup at all:

- `projectdocument/`
- `audit-report/`
- the root `README.md`
- `.claude/` and `.agents/`

Strategy, in order:

1. **Plain backup copy first.** Copy `Flowproject/` minus `node_modules` and `.next` to a folder outside OneDrive, for example `C:\Users\ASUS\flow-backup-2026-12-03\`. This covers the docs that git does not track.
2. **Backend:**
   - Tighten `.gitignore` to `.env*` plus `!.env.example`.
   - `git switch -c feature/v1-submission`.
   - Stage the files listed above by name and review `git diff --cached --stat`.
   - Commit "snapshot: working tree before V1 changes".
   - Push the **branch** only.
   - `main` stays untouched until the demo build works, then merge with your approval.
3. **Frontend:**
   - Same branch name.
   - Snapshot commit.
   - Create a **private** GitHub repo, or keep it local-only. That is your call (D1).
4. **During implementation:** one commit per completed matrix item, so any item can be reverted alone.
5. **Later and optional:** prune the stale worktree record (`git worktree prune`), and decide whether `projectdocument/` and `audit-report/` move into the backend repo under `docs/`.

---

## 5. Deployment feasibility (nothing deployed)

| Part | Verdict | Notes |
|---|---|---|
| **Frontend → Vercel** | Suitable | Next.js 16.5; all 16 routes prerender as static, and data loads client-side. Needs one env var for the API base URL. The build warning about `C:\Users\ASUS\OneDrive\package-lock.json` is local-only |
| **Express backend → Vercel** | Possible, with caveats | Vercel runs Express as a Node function (Fluid Compute, 300 s limit on Hobby). Caveats: `server.ts` calls `app.listen`, so it must export the app; request bodies are **capped at 4.5 MB** (this blocks PDF uploads above that); the in-memory rate limiter is per instance; Atlas must allow connections from anywhere (`0.0.0.0/0`, protected by credentials) |
| **Express backend → a long-running Node host (e.g. Render web service)** | **Recommended** | Runs the existing `server.ts` unchanged; no 4.5 MB cap; one process, so the rate limiter works. Free tiers usually sleep when idle (cold start of tens of seconds), so open it before the demo. I have not checked current free-tier terms |
| **Database** | Existing Atlas cluster | About 0.25 MB used. Free tier is 512 MB, which is plenty unless many PDFs are stored. Use a **separate database name** for tests |
| **Env vars (backend)** | | `MONGODB_URI`, `JWT_SECRET` (new, different from local), `JWT_EXPIRES_IN`, `CLIENT_URL` (the Vercel production URL), eSewa sandbox values, `NODE_ENV=production`, optional `ANTHROPIC_API_KEY` |
| **CORS** | | Exact production origin only. Vercel preview URLs change per deploy, so do not add wildcards |
| **Cookies** | Not applicable | Auth uses a bearer token in a header, so there are no SameSite or third-party cookie issues |
| **eSewa URLs** | | `success_url` and `failure_url` must point at the deployed frontend |
| **Proxy** | | `app.set("trust proxy", 1)` on either host, only after S3 is fixed |

**Recommendation:** demo from localhost as the guaranteed path. Deploy (Vercel + Render) as P1 on Sunday afternoon if P0 is done. That takes about 3–4 hours including env setup and a smoke test.

---

## 6. Tests and verification: what has actually run

| Kind | Command | Result | Scope |
|---|---|---|---|
| Unit | `cd FlowBackend && npm test` → `node --import tsx --test "src/**/*.test.ts"` | **2 / 2 pass** | eSewa signature and callback decoding only |
| Typecheck | `cd FlowBackend && npx tsc --noEmit` | pass | backend |
| Build | `cd frontend && npm run build` | **exit 0**; 16 app routes plus `_not-found`, all static | compiles and typechecks; **not** behaviour |
| Ad-hoc HTTP check | started the backend and sent requests by hand | 401 without a token; forged token rejected; CORS limited to `CLIENT_URL` | read-only; not a repeatable test |
| Integration tests | none exist | none | none |
| Browser / E2E tests | none exist | none | none |
| Coverage | not measured | none | none |

**Unverified in a browser:** register, login, logout, every CRUD page (subjects, assignments, expenses, fitness, goals), dashboard, analytics, upgrade → eSewa → success/failure, and admin users/payments. A successful build proves only that the pages compile.

---

## 7. Realistic deadline-based implementation order

This assumes about 30–36 usable hours, Thursday evening to Monday morning. Every slot ends with a typecheck, tests and a short click-through, then a commit.

| Slot | Work | Items |
|---|---|---|
| **Thu evening** | Safety first, then the critical path | X1 backup + snapshot commits; X2 audit fix, JWT rotation, gitignore; 1.1; 4.1 plans config; 4.2 subscriptions |
| **Fri** | Gating, payments, accounts, academic backend | 4.3, 4.4, 5.1; 1.2, 6.2; 2.2, 2.3, 2.4, 2.5 backend; 2.6 |
| **Sat** | Frontend for academic + money + admin | Lab reports UI and filters; 3.1, 3.2, 3.3; 4.F1; 1.3, 1.4; 6.1, 6.3, 6.4, 6.5; X3 palette |
| **Sun morning** | Proof | **5.2 your eSewa sandbox run**; X4 integration tests; X5 full browser click-through and fixes |
| **Sun afternoon** | P1, only if P0 is green | 7.1 notes, 6.6 audit log, 4.F2, X6 deploy |
| **Mon morning** | Freeze | X7 README and demo script; rehearse; final commit. No new features |

**Cut order if behind.** Each cut keeps the rest working.

1. P2 and P1 items (7.x, 6.6, 4.F2, X6) are already outside P0.
2. Password change (keep the name edit).
3. 6.4 plan editing UI (plans stay configurable through config defaults; you approve the values).
4. 3.3 weekly chart (keep the weekly totals table and the Premium gate).
5. Reduce X4 to the security-critical tests: ownership, admin privacy, gating, payment replay.

**Never cut:** X1, X2, 1.2, 2.3, 2.5, 3.1, 4.1–4.3, 5.1, 6.2, 6.7, X5.

---

## 8. Skills and tools (nothing installed; nothing new proposed)

Already installed and useful:

| Area | Skill | Use here |
|---|---|---|
| UI/UX | `hallmark`, `ui-ux-pro-max`, `unslop-ui`, `break-ui`, `fix-layout-shift` | Palette pass, worst-case data check on lists, final copy cleanup |
| Diagrams | `diagram-design` (used for the 8 diagrams), `archify` | Updating diagrams for V1 |
| Security | `security-review`, `ponytail-review` / `ponytail-audit`, `code-review` | Review each slot's diff before committing |
| Security (needs explicit authorization) | `penetration-testing-with-strix` | Optional, local instance only; not planned |
| Testing | `mattpocock-skills:tdd`, `run`, `built-in-browser` / `chrome-browser` | Integration tests; driving the click-through |
| Deployment | `vercel:deploy`, `vercel:vercel-functions`, `vercel:env`, `vercel:verification` | Frontend deploy (P1) |
| AI | `claude-api` | Model and PDF facts for 7.3 |

**No installations are needed.** New npm dependencies would need your approval at implementation time:

- `supertest` (dev) for X4.
- An upload parser (`multer`) for 7.2, only if it is reached.
- `@anthropic-ai/sdk` for 7.3, only if it is reached and you provide a key.

---

## 9. Decisions that need your approval

| # | Decision | My recommendation |
|---|---|---|
| D1 | Git: run the backup copy and snapshot commits on `feature/v1-submission`; push the backend branch; frontend: new private GitHub repo or local-only? | Approve all; create a private frontend repo |
| D2 | Rotate the JWT secret (all 6 accounts log in again) | Approve; you paste the generated value yourself |
| D3 | Run `npm audit fix` in FlowBackend | Approve |
| D4 | Premium price and duration (configurable, editable later) | Your numbers; until then the default is labelled "placeholder" |
| D5 | Integration tests need a database: a separate database name on the same Atlas cluster (e.g. `flow_test`), which tests create and wipe | Approve; the live database is never touched |
| D6 | Writes to the live database that implementation implies: new optional fields on new/updated records, new `plans`, `subscriptions` and `audit_logs` collections, and new indexes. **No existing record is rewritten, no reset, no seeding** | Approve |
| D7 | Scope: notes (P1), PDF upload (P1), AI summaries (P2, needs your Anthropic API key) | Approve the priorities; tell me whether a key will be available |
| D8 | Sunday-morning eSewa sandbox run by you in the browser | Confirm a time |
| D9 | The 6 stale `PENDING` payments: leave as they are (default), or allow a read-only eSewa status query to classify them | Leave as they are |
| D10 | Deployment: local demo as primary; Vercel + Render as P1 | Approve |

**Diagrams.** `diagrams/02`, `04`, `06`, `07` and `08` were drawn for the first-pass plan. They do not show lab reports, notes, the 5-subject limit or this schedule. I will redraw 02, 04 and 08 for V1 once you approve the scope, so the diagrams match what is actually built.
