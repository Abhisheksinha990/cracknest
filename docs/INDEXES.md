# CrackNest — Intelligent NoSQL Indexing Strategy

## 1. Overview of Created Indexes

Indexes are declared in the Mongoose schemas in [`backend/models/`](../backend/models/) (e.g. `interviewSchema.index(...)`), and Mongoose creates them when the server starts.

```python
await init_indexes(db_manager.db)
```

---

## 2. Comprehensive Index Registry

| Collection | Index Name | Key Pattern | Type | Target Query / Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **`users`** | `idx_users_email_unique` | `{"email": 1}` | **Unique B-Tree** | Serves `POST /api/auth/login` and `POST /api/auth/signup`. Guarantees zero duplicate accounts and enforces O(1) user credential lookup. |
| **`interviews`** | `idx_interviews_user_created` | `{"user_id": 1, "created_at": -1}` | **Compound B-Tree** | Serves `GET /api/interviews/history` and chronological score progress timeline. Covers equality on `user_id` followed by reverse-chronological range scan on `created_at` without requiring in-memory sort (`SORT_KEY_GENERATOR`). |
| **`interviews`** | `idx_interviews_company_score` | `{"company": 1, "overall_score": -1}` | **Compound B-Tree** | Optimizes company-specific performance leaderboards and target score ranking. |
| **`resumes`** | `idx_resumes_user_created` | `{"user_id": 1, "created_at": -1}` | **Compound B-Tree** | Serves `GET /api/resumes/diff` and `GET /api/resumes/history`. Instantly identifies candidate's earliest and latest resume versions. |
| **`activities`** | `idx_activities_user_created` | `{"user_id": 1, "created_at": -1}` | **Compound B-Tree** | Serves user activity feeds (limit 20) with pre-sorted index traversal. |
| **`activities`** | `idx_activities_ttl_180d` | `{"created_at": 1}` | **TTL (Time-To-Live)** | Expire after `15,552,000` seconds (180 days). MongoDB background thread purges stale telemetry documents automatically without application cron jobs. |
| **`companies`** | `idx_companies_text_search` | `{"name": "text", "question_bank.question": "text"}` | **Text Index** | Full-text search across company names and embedded question banks. Serves keyword matching and prep question discovery. |
| **`companies`** | `idx_companies_aliases_multikey` | `{"aliases": 1}` | **Multikey Index** | Serves company validation when users input informal or acronym names (e.g. "fb" ➔ Meta, "msft" ➔ Microsoft, "alphabet" ➔ Google). |
| **`badges`** | `idx_badges_user_badge_unique` | `{"user_id": 1, "badge": 1}` | **Compound Unique** | Idempotency guard: prevents awarding the same achievement badge multiple times. |

---

## 3. Query Optimization: Indexed vs. Unindexed Proof (`explain("executionStats")`)

You can inspect live query execution statistics from the **Admin Dashboard ➔ DB Insights** tab (`GET /api/admin/db-insights`).

### Test 1: Unique Email Lookup (`users.email`)
- **Query**: `db.users.find({"email": "admin@cracknest.com"})`
- **Plan**: `EXPRESS_IXSCAN` / `IXSCAN` using `idx_users_email_unique`
- **Execution Time**: `<= 1ms`
- **Total Keys Examined**: `1`
- **Total Docs Examined**: `1`
- **Docs Returned**: `1`
- **Ratio (Docs Examined / Returned)**: `1.0` (Perfect index selectivity)

### Test 2: Unindexed Filter (`preferences.theme`)
- **Query**: `db.users.find({"preferences.theme": "dark"})`
- **Plan**: `COLLSCAN` (Full collection table scan)
- **Index Used**: `NONE (COLLSCAN)`
- **Total Keys Examined**: `0`
- **Total Docs Examined**: `N` (Scans every single document in the collection)
- **Inefficiency**: As the user base grows to 100k+, execution time scales linearly $O(N)$ with heavy CPU and disk I/O penalties.

### Test 3: Compound Index Timeline (`interviews`)
- **Query**: `db.interviews.find({"user_id": uid}).sort({"created_at": -1})`
- **Plan**: `FETCH` ➔ `IXSCAN` using `idx_interviews_user_created`
- **In-Memory Sort**: `None`. MongoDB traverses the B-Tree in reverse order, satisfying both the filter and the sort order directly in the storage engine.
