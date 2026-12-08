fy# Flow — Product Requirements Document (PRD)
**Version:** 0.1
**Status:** Draft
**Owner:** Biswash
**Last Updated:** July 2026

---

## 1. Purpose
This document defines *what* Flow is, *who* it's for, and *what problems it solves*. It is the source of truth for scope decisions during development.

## 2. Problem Statement
People track expenses, workouts, assignments, and goals across separate apps (notes, spreadsheets, fitness apps, to-do lists). This fragmentation makes it hard to see the full picture of a day or a habit trend, and none of these tools connect data into insights.

## 3. Vision & Mission
- **Vision:** Become the single application a user opens every morning to understand their day and improve their habits.
- **Mission:** Build a real-world, scalable full-stack application that emphasizes backend architecture, clean code, and software engineering practice over flashy UI.

## 4. Target Users
- **Primary (v0.1):** Biswash — single user, personal daily use.
- **Future:** Multi-user architecture from day one (auth, per-user data isolation) so the product can scale to other users without a rewrite.

## 5. Goals & Success Metrics
| Goal | Metric |
|---|---|
| Daily usability | Used by the primary user at least once a day for 30 consecutive days post-MVP |
| Engineering quality | Clean modular codebase — passable as an interview portfolio project |
| Data value | Analytics dashboard surfaces at least 3 meaningful trends (spending, fitness, task completion) |
| Scalability | Backend supports multi-user without architecture rewrite |

## 6. Core Principles (non-negotiable)
1. Logic first — solve the data/logic problem before UI polish.
2. Modular design — features are independently pluggable modules.
3. Scalable architecture — schema and API design assume >1 user from day one.
4. Documentation before implementation — no feature is built without a short spec.
5. One feature at a time — no parallel half-finished modules.

## 7. MVP Scope (v1.0)
| Feature | Description |
|---|---|
| Authentication | Register/login, JWT-based sessions, protected routes |
| Dashboard | Aggregated daily view pulling from all modules |
| Expense Tracker | Log, categorize, and review expenses |
| Fitness Tracker | Log workouts/activity, track progress over time |
| Assignment Manager | Track academic assignments, due dates, status |
| Goal Tracker | Set goals, track progress toward completion |
| Basic Analytics | Summary charts/insights across the above modules |

**Explicitly out of scope for MVP:** Study Tracker, Reading Tracker, Habit Tracker, Journal, Calendar, Notifications, Recommendation Engine, Decision Engine — deferred to the Future Roadmap (Section 8).

## 8. Future Roadmap (post-MVP)
Study Tracker, Reading Tracker, Habit Tracker, Journal, Calendar, Notifications, Recommendation Engine, Decision Engine.

## 9. Tech Stack
- **Frontend:** Next.js, Tailwind CSS
- **Backend:** Express.js
- **Database:** MongoDB + Mongoose
- **Auth:** JWT
- **Tooling:** Git/GitHub

## 10. Assumptions & Constraints
- Single developer, learning-while-building — timeline is feature-driven, not date-driven.
- No dedicated design resources — UI should be clean/functional, not a differentiator at MVP stage.
- Must remain deployable on free/low-cost infrastructure during development.

## 11. Risks
| Risk | Mitigation |
|---|---|
| Scope creep across 6 MVP modules | Strict one-feature-at-a-time build order (see roadmap doc) |
| Analytics requiring cross-module data before modules are stable | Build analytics last, after all data-producing modules exist |
| Auth/security shortcuts under time pressure | Security requirements locked in SRS §5 before coding begins |

## 12. Open Questions
- Will Flow eventually need a mobile client, or web-first indefinitely?
- Should analytics be computed on-demand or via scheduled aggregation jobs?
- What's the multi-user rollout trigger — invite-only beta, or public signup?

---
*Related documents: Software Requirements Specification (SRS), System Architecture Document, Database Schema Design, API Specification, Development Roadmap.*
