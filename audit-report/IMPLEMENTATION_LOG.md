# Flow V1 — Implementation log

Started 2026-12-03. Nothing here is committed to git, deployed, or written to the live Atlas database.
Backup taken before any change: `C:\Users\ASUS\flow-backup-2026-12-03\` (checksums verified, `git fsck` OK on both repos).

## How to run it locally

| What | Command (in `FlowBackend/`) | Database |
|---|---|---|
| Dev server | `npm run dev` | local `flow_dev` (from `.env.local`) |
| Tests | `npm test` | a throwaway local `flow_test_<random>` per file, dropped afterwards |
| Old behaviour, live data | `npm run dev:atlas` | **live Atlas** — needs approval D6 before use, see below |

Tests refuse to start if MongoDB or the eSewa URLs are not local. eSewa is replaced by a local mock in tests.

## Verification status

| Check | Result |
|---|---|
| Backend `tsc --noEmit` | pass |
| Backend `npm test` (integration over real HTTP + local MongoDB, plus unit tests) | **45 / 45 pass** |
| Frontend `tsc --noEmit`, `eslint` | pass (2 pre-existing warnings) |
| Frontend `npm run build` | pass, 21 static pages |
| Dev server boot on `flow_dev`, unauthenticated/forged token probes | 401 as expected |
| `npm audit` backend / frontend | 0 / 0 |
| Browser click-through (headless Chrome driven over DevTools protocol, no packages installed) | 2026-12-03: student, Premium and admin flows pass; see below |
| **Real eSewa sandbox payment** | **not done** — needs you in a browser with the test login |

## Phase summaries

1. **Security and foundation** — `.gitignore` covers every `.env*`; dependency fixes (mongoose 9.13.2 etc.) validated in a scratch copy first; nodemon removed (Node `--watch`); HS256 pinned on sign and verify; production refuses a JWT secret under 32 chars; local dev/test database split. JWT rotation prepared but **not applied** (approval D2).
2. **Academic workspace** — subjects with semester and description, Free limit enforced on the server; assignments with description and filters; lab reports with unlimited questions and progress. 
3. **Money** — income and expense; legacy records count as expenses without migration; Free monthly report; Premium weekly and category reports enforced on the server.
4. **Fitness** — notes, weekly goals and progress, optional weight log.
5. **Subscriptions and admin** — account suspend/activate (takes effect on the next request, not at token expiry); role now read from the database each request; plan settings (price, duration, Free subject limit) editable by admin and audited; Premium grant/revoke with history; activity log; aggregate stats only; user search. The old "set plan directly" admin call is removed.
6. **Payments** — price and duration stored on the payment when it starts; cancel and failure returns are checked with eSewa server-side; COMPLETE/PENDING/CANCELED/FAILED handled; repeats and replays never grant twice; tampered, wrong-amount and other users' callbacks rejected. Existing six PENDING payments are untouched (only their owner's own check could ever settle them).
7. **Palette** — #F5F7FA / #243B53 / teal. #16A085 is used for fills only; accent text uses #0E7C66 because #16A085 fails AA as text. All text pairs measured ≥ 4.5:1.

## Live database impact when the new code first runs against Atlas (approval D6)

- No existing document is rewritten by the code. New fields (`status`, `planExpiresAt`, `durationDays`, `providerStatus`) are read with defaults.
- Mongoose will **create collections and indexes on connect** for the new models (`subscriptions`, `plansettings`, `auditlogs`, `labreports`, `fitnessgoals`, `weightentries`). That is an index change on the live database — do not run `dev:atlas` until approved.

## Not verified

- eSewa's official developer page could not be loaded (requires JavaScript). The status values handled (COMPLETE, PENDING, AMBIGUOUS, NOT_FOUND, CANCELED, FULL_REFUND, PARTIAL_REFUND) and the status-check URL come from search snippets and two independent guides.
- How NOT_FOUND behaves for a checkout the user abandoned on eSewa's page is an assumption (treated as CANCELED from the failure page, FAILED after a signed success callback).

## Browser verification — 2026-12-03

Both dev servers running locally (backend `npm run dev` on :4000 → `flow_dev`; frontend `npm run dev` on :3000).
Driven with the already-installed Google Chrome in headless mode via its DevTools protocol (throwaway profile in the session scratchpad). Test accounts were newly registered in local `flow_dev`; one was promoted with `npm run make-admin` (confirmed connected to `127.0.0.1/flow_dev`).

Passed in the browser: redirect when logged out; register (Free plan, role user shown as Student); wrong-password error; logout/login; subjects create/edit/delete with the Free 5-subject limit (button disabled and server 403); assignments create/edit/complete; lab reports create/edit; questions add/edit/complete/delete with progress; income and expense create/edit/delete with correct monthly totals; Premium reports locked on Free (UI + 403); fitness workout create/edit, weekly goal and progress, weight log; student blocked from admin console (redirect + 403); admin overview (counts only); user search; suspend (student's existing token and login both refused immediately) and reactivate; no self-suspend; Premium grant (unlocks weekly reports, category analytics, 6th subject) and revoke; plan price change applied to checkout price; subscription history; activity log entries; payments page; upgrade page shows server price and sandbox label; no page overflow at 390px; no browser console errors.

Fixes from this pass:
- Work due today was shown as Overdue (deadline stored as UTC midnight). Now overdue only after the due day ends (`utils/academic.ts` `overdueBefore`, assignment + lab report models, analytics count) + regression test.
- Mongoose `{ new: true }` is deprecated in 9.x: replaced with `{ returnDocument: "after" }` everywhere.
- Lab reports table and admin Plans page were wider than the screen at 1366px: narrowed columns, Plans page stacks below 1536px.

Not tested: a real eSewa sandbox checkout (needs the eSewa test login in a visible browser), file upload / Notes / AI (not built), Safari/Firefox, a physical phone.

## Academic restructure, Premium calories, design pass, Nepal dates — 2026-12-03

**Academic structure.** One Assignments section per subject holds both kinds of work: regular assignments and labs (a lab is a parent item with its own practical questions). The separate Lab reports page and nav item are gone; `/lab-reports` redirects to `/assignments`.
- No data migration. Labs were already stored as their own records with embedded questions and a subject link; only the UI was split. Labs gained an optional `description` (topic) field, defaulting to empty.
- A lab's status now follows its questions (all done = completed, some = in progress, none = pending). It is computed when the lab is returned and stored whenever a question changes; existing stored values are not rewritten.
- Verified: the pre-existing lab (3 questions, 2 done) and assignment are byte-identical in `flow_dev` before and after.

**Premium calories.** `GET /workouts/calories?days=N` (Premium only, 403 for Free) — MET × 3.5 × body kg ÷ 200 per minute, MET per workout type from the Compendium of Physical Activities, weight from the weight log (latest on or before the workout day, else the earliest). No weight logged → no numbers, the user is asked to log one. Shown as estimates.

**Dates.** `APP_TIME_ZONE` (default `Asia/Kathmandu`) defines "today". Overdue = unfinished and due before the local calendar day; also used for the dashboard's today/this week, the current month and weeks in money reports, and fitness weeks. Frontend formats stored calendar dates in UTC so the day never shifts.

**Design.** Subject rail grouped by semester; subject header with open / overdue / lab-question totals; segmented filters (All · Assignments · Labs, Open · Completed · Everything); assignment rows with a completion checkbox and labs with a progress ring, inline expandable question list and inline add; plain-language deadlines ("Due today", "Overdue by 2 days"); icon empty states; tabular figures in the main typeface (dropped the unused monospace font). Screenshots in `audit-report/screenshots/`.

Browser-verified (headless Chrome): see the final report of this session. Not verified: a real phone, Safari/Firefox.

## Wording, look and UX pass — 2026-12-05

- "Lab" is "Lab report" everywhere; the flask icon is gone. Each lab report gets a tag "Lab report 1, 2, 3…" numbered per subject in the order added (`labNumbers` in `lib/academic.ts`; numbers close up if one is deleted).
- Removed explanatory subtitles and hints that repeated the obvious (all page subtitles except where they carry a warning, sidebar sub-labels, payments idempotency-key column).
- Look: soft card shadow token, stat cards with icons that link to their page, navy dashboard header with quick-add links, coloured left edge on work items (navy assignment, teal lab report, red overdue, grey done).
- UX: `?new` on Assignments/Money/Fitness opens the add form (dashboard quick actions); admin Premium grant uses a dialog instead of a browser prompt; account search runs as you type; status filters are segmented buttons; overview cards link to the filtered pages.
- Checked: frontend `tsc` and `eslint` clean (2 old warnings); headless Chrome run as student and admin, no console errors, no overflow at 390px. Production build not re-run.

## eSewa check, Premium benefits, BMI, fitness form — 2026-12-05

- eSewa: Flow's signed request is accepted by the sandbox (302 to checkout, NPR 100.00 shown). eSewa's login page shows a Google notice "This site is exceeding reCAPTCHA Enterprise free quota"; the "service isn't available" message is eSewa's own page, not Flow. Not fixable from Flow; no payment completed.
- Upgrade page: Free vs Premium table by module; notes, PDF upload and AI summaries listed as "Coming soon" (not built, nothing charged for them).
- BMI card (all plans): optional `heightCm` on the account via `PATCH /auth/me` (strict schema: only height; role/plan refused) + latest weight log entry; shows BMI, WHO band and kg to gain/lose to reach 18.5–24.9. Test added (backend 46/46).
- Fitness: weekly-goal and calorie sections removed from the page; workout form shows only fields for the chosen exercise (distance for running/walking/cycling/swimming, weight/sets/reps for gym, none for yoga/sports); hidden details are cleared on save. Premium sees "Calories (est.)" as a table column (server still refuses Free).
- BMI reworked into a calculator (height + weight → BMI = kg ÷ m², WHO category highlighted among the four, kg to gain/lose, healthy range). Separate weight log section removed; the weight entered is saved as today's entry (one per day) so Premium calorie estimates still use it. Verified at 170 cm: 50 kg → 17.3 Underweight (+3.5 kg), 70 → 24.2 Healthy, 80 → 27.7 Overweight (−8.0 kg), 95 → 32.9 Obese (−23.0 kg).

## Brand palette change — 2026-12-05

Forest Green #1C2925 (primary), Mocha #795548 (secondary), Champagne Gold #D6B982 (accent), on warm off-white #F8F6F1. Supersedes the navy/teal palette.
- Tokens in `app/globals.css` (`side`, `gold`, `gold-hover`, `mocha`, `mocha-soft`, `focus`, `accent`, `accent-fill`, `accent-soft`, neutrals). Components use tokens only; the hardcoded eSewa green button was removed.
- Roles: forest for sidebar, dashboard header, icon tiles, body text; gold for primary buttons (forest text, 8.0:1), brand mark, active-nav marker, Premium/Admin badge, icons on forest; mocha for selected filters, selected subject, completed checks and focus rings (6.6:1); deep gold #7A5A1F for links/labels on light (5.9:1) because #D6B982 is 1.75:1 there. Bars/progress use #B8955A.
- Checked: tsc/eslint clean; headless Chrome on login, dashboard, assignments, fitness, money, upgrade, admin overview, users — no console errors, no overflow at 390px.

## Goals of any kind; eSewa duplicate-transaction fix — 2026-12-05

- **eSewa root cause (Flow bug):** the checkout id (= eSewa `transaction_uuid`) was kept per browser tab and reused on every retry; eSewa answers a reused id with `400 {"error_message":"Duplicate transaction UUID."}`, so every attempt after the first failed. Verified live against the sandbox (new id → 302 to checkout; same id again → 400). Fix: a fresh id per checkout (`lib/payment.ts`). Server idempotency on a single key is unchanged.
- New checkouts first ask eSewa about the user's earlier pending payments and settle any that eSewa reports COMPLETE (Premium from that payment, no second charge); eSewa being unreachable never blocks a checkout. Pending rows on the upgrade page have "Check status".
- eSewa's own sign-in page still shows Google's "exceeding reCAPTCHA Enterprise free quota" notice; if their login fails after the captcha, that part is on eSewa's side.
- Goals: `category` (savings, study, skill, fitness, reading, other; old goals read as other). New page: pick a goal type first; type-aware fields (Rs for savings, unit suggestions otherwise); cards with progress, days left, pace needed ("About Rs 1,750 a week to finish on time"); add progress with quick amounts; reaching the target completes it; filters by type and active/finished.
- Tests: backend 49/49 (new: settle-earlier-paid checkout, checkout continues when eSewa is down, goal categories). Browser: goal create/progress/complete/filter, two consecutive eSewa checkouts with different ids both reaching eSewa sign-in.

## eSewa hardening (audit steps 1–4); skill and reading goals — 2026-12-05

- Docs: developer.esewa.com.np/pages/Epay read via headless Chrome (the page needs JavaScript). URLs, fields, statuses and test credentials match the code. eSewa's own two example signatures do not reproduce with the documented HMAC; the live sandbox accepting Flow's forms is the evidence relied on, and `sign()` is now pinned to a known value in a unit test.
- 1 Crash safety: unique index on `Subscription.payment` (partial, payment grants only); `grantForPayment` grants once and repairs a COMPLETE payment left without Premium (on verify, check and a new checkout). Revoked grants are never restored.
- 2 `ESEWA_ENVIRONMENT=sandbox|production` (`esewaConfig` in esewa.ts). Production needs explicit product code and secret, refuses eSewa's public test values and rc/non-eSewa URLs; a production server must set ESEWA_ENVIRONMENT. Startup log names the mode.
- 3 eSewa's status reply must match the payment's transaction, product and amount (a COMPLETE reply must carry all three). Callbacks must sign status, total_amount, transaction_uuid and product_code.
- 4 POST /payments/* limited to 30 per user per 15 minutes.
- Goals: target is optional (null for skill and reading). Skill = goal + finish by + "Mark as learned". Reading = book name + pages read so far + finish by, "Add pages", "Mark as finished". Percent for these is 0 until completed, 100 after.
- Tests: backend 58/58 (new: pinned signature, signed-field rule, env separation, two crash-repair cases incl. a race, checkout repair, mismatched status replies, rate limit, target-less goals). Browser: both goal types created, pages added, skill completed. No real sandbox payment yet (needs a person past eSewa's captcha).
