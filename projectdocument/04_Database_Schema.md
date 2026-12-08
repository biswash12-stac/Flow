# Flow — Database Schema Design (MongoDB / Mongoose)
**Version:** 0.1

---

## Design Rules
- Every collection (except `users`) has an `owner: ObjectId (ref: User)` field — required, indexed.
- Every collection has `createdAt` / `updatedAt` (Mongoose `timestamps: true`).
- All list queries filter by `owner` first — this is the per-user isolation boundary.
- Compound index of `{ owner: 1, date: -1 }` (or equivalent) on time-series-like collections for fast per-user, recent-first queries.

---

## 1. User
```js
{
  _id: ObjectId,
  name: String,
  email: String,          // unique, indexed
  password: String,       // bcrypt hash, never returned in API responses
  createdAt: Date,
  updatedAt: Date
}
```

## 2. Expense
```js
{
  _id: ObjectId,
  owner: ObjectId,        // ref: User, indexed
  amount: Number,         // required, > 0
  category: String,       // enum: food, transport, rent, entertainment, other...
  note: String,
  date: Date,              // required, indexed with owner
  createdAt: Date,
  updatedAt: Date
}
```
Index: `{ owner: 1, date: -1 }`, `{ owner: 1, category: 1 }`

## 3. Workout (Fitness)
```js
{
  _id: ObjectId,
  owner: ObjectId,
  type: String,            // e.g. running, gym, yoga
  duration: Number,        // minutes
  metrics: {                // flexible sub-doc for type-specific data
    distanceKm: Number,
    reps: Number,
    sets: Number,
    weightKg: Number
  },
  date: Date,
  createdAt: Date,
  updatedAt: Date
}
```
Index: `{ owner: 1, date: -1 }`

## 4. Assignment
```js
{
  _id: ObjectId,
  owner: ObjectId,
  title: String,
  subject: String,
  dueDate: Date,
  status: String,           // enum: pending, in-progress, done
  createdAt: Date,
  updatedAt: Date
}
```
Index: `{ owner: 1, dueDate: 1 }`, `{ owner: 1, status: 1 }`

## 5. Goal
```js
{
  _id: ObjectId,
  owner: ObjectId,
  title: String,
  targetValue: Number,
  currentValue: Number,     // default 0
  unit: String,              // e.g. "kg", "pages", "days"
  deadline: Date,
  status: String,             // enum: active, completed, abandoned
  createdAt: Date,
  updatedAt: Date
}
```
Index: `{ owner: 1, status: 1 }`

## 6. (Derived, not stored) Analytics
Analytics endpoints compute aggregates on read using MongoDB aggregation pipelines against the above collections (grouped by `owner` + date range). No separate analytics collection at MVP — revisit if computation cost becomes an issue, at which point a scheduled aggregation job could pre-compute and cache results.

---

## Relationships Diagram (conceptual)

```
User (1) ───< Expense
User (1) ───< Workout
User (1) ───< Assignment
User (1) ───< Goal
```
All one-to-many, all keyed on `owner`. No cross-collection relationships needed at MVP — Dashboard/Analytics join data at the query layer, not via DB relations.

---
*Related documents: PRD, SRS, System Architecture Document, API Specification, Development Roadmap.*
