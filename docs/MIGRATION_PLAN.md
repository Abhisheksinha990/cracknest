# CrackNest — Architecture Audit & MongoDB Migration Plan

## 1. Executive Summary
CrackNest is transitioning from an initial relational architecture (SQLAlchemy + SQLite/PostgreSQL) to an enterprise-grade document database architecture powered by **MongoDB** and **Motor** (asynchronous Python driver for MongoDB). This transition also modernizes authentication (eliminating transient guest accounts and third-party dependencies in favor of a secure, persistent email/password JWT flow) and adds intelligent MongoDB features (Aggregations, Change Timelines, Weak-Spot Detector, Adaptive Difficulty, Explain Execution Stats).

---

## 2. Backend Audit (SQLAlchemy & Relational State)

### Models & Relationships (`backend/models.py`)
1. **`User`**
   - Fields: `id` (UUID string PK), `email` (unique index), `password` (hashed string), `name`, `role` (`"USER"` | `"PRO"` | `"ADMIN"`), `created_at`, `updated_at`.
   - Relationships:
     - `interviews` (1-to-many with `InterviewResult`, cascade delete)
     - `activities` (1-to-many with `Activity`, cascade delete)
2. **`InterviewResult`**
   - Fields: `id` (UUID PK), `user_id` (FK to `users.id`), `company`, `role`, `interview_type`, `experience_level`, `rating` (float), `feedback` (text), `improvements` (JSON string), `weakest_area` (string), `transcript` (text, nullable), `created_at`.
   - Relationships: `user` (many-to-one with `User`).
3. **`Activity`**
   - Fields: `id` (UUID PK), `user_id` (FK to `users.id`), `action` (string), `details` (JSON string), `created_at`.
   - Relationships: `user` (many-to-one with `User`).

### Queries by Router
- **`routers/auth.py`**:
  - `db.query(models.User).filter(models.User.email == user.email).first()` (check duplicate email)
  - `db.add(new_user); db.commit(); db.refresh(new_user)` (user registration)
  - `db.query(models.User).filter(models.User.email == guest_email).first()` (guest login auto-create)
  - `current_user.role = "PRO"; db.commit()` (upgrade user)
- **`routers/interviews.py`**:
  - `db.add(db_result); db.add(db_activity); db.commit(); db.refresh(db_result)` (persist interview & activity)
  - `db.query(models.InterviewResult).filter(user_id == current_user.id).order_by(created_at.desc()).all()`
  - `db.query(models.Activity).filter(user_id == current_user.id).order_by(created_at.desc()).limit(20).all()`
- **`routers/admin.py`**:
  - `db.query(models.User).all()` (fetch all users)
  - In loop: `db.query(models.InterviewResult).filter(user_id == user.id).all()`
  - In loop: `db.query(models.Activity).filter(user_id == user.id).order_by(created_at.desc()).limit(5).all()`
  - *(Note: N+1 query problem present in the SQL version; will be eliminated with MongoDB `$lookup` / single-pass aggregation).*
- **`dependencies.py`**:
  - `db.query(User).filter(User.id == user_id).first()` (token validation)
  - `db.query(User).filter(User.email == guest_email).first()` (demo token fallback)

---

## 3. Frontend Audit (Auth, Guest Mode & Storage)

### Guest Mode & Google Login Locations
1. **`frontend/src/context/AuthContext.jsx`**:
   - `guestLogin`: calls `POST /auth/guest`, sets `token` and `user_data` in localStorage.
   - `googleLogin`: calls `POST /auth/google` with Google OAuth credential.
   - `isTokenValid`: checks demo/guest tokens.
2. **`frontend/src/pages/Login.jsx`**:
   - Google Sign-in button with `window.google.accounts.id`.
   - "Continue as Guest" button with `handleGuestLogin`.
3. **`frontend/src/pages/Register.jsx`**:
   - Google Sign-in button with `window.google.accounts.id`.
   - "Continue as Guest" button with `handleGuestLogin`.
4. **`frontend/src/pages/Landing.jsx`**:
   - `displayName = user?.name || "Public Guest User";`
   - Hero header welcomes `"Welcome Back, {displayName}"` even when unauthenticated.
   - Call to action: "Go to Tools" vs "Start for Free".
5. **`frontend/src/App.jsx`**:
   - Protected routes (`/resume`, `/companies`, `/interviews`, `/admin`) using `ProtectedRoute`.
   - Public routes (`/`, `/pricing`, `/login`, `/register`).
6. **`frontend/src/pages/dashboard/ResumeAnalyzer.jsx`**:
   - Runs client-side only; does not currently persist analyses to any database.
7. **`localStorage` Usage**:
   - Auth tokens (`token`, `user_data`, `theme`).
   - Mock interview snapshots (`cracknest_interview_snap_v1`).
   - Custom Gemini key (`user_gemini_api_key`).
   - Company validation cache (`company_validation_cache_v1`).

---

## 4. Phase-by-Phase Execution Plan

### Phase 1: Replace SQL with MongoDB
- [x] Verify local MongoDB service (Running on `localhost:27017`).
- [ ] Update `backend/requirements.txt`: Remove SQLAlchemy, psycopg2-binary; Add `motor`, `pymongo`, `bcrypt`, `pyjwt`, `pydantic[email]`.
- [ ] Build `backend/database.py` with `motor.motor_asyncio.AsyncIOMotorClient`, startup index creation, and graceful shutdown.
- [ ] Create `backend/.env.example` and `backend/.env`.
- [ ] Design Pydantic v2 schemas for all collections: `users`, `interviews` (embedded questions), `resumes` (versioned), `companies`, `activities` (TTL index), `badges`.
- [ ] Rewrite `backend/routers/auth.py`, `backend/routers/interviews.py`, `backend/routers/admin.py`, and add `backend/routers/resumes.py` and `backend/routers/analytics.py`.
- [ ] Implement `seed.py` and SQLite-to-MongoDB data migration utility.
- [ ] Implement DB Insights endpoint (`/api/admin/db-insights`) showing `.explain("executionStats")` comparing indexed vs unindexed query execution.
- [ ] Verify Phase 1: Run backend and test all core endpoints.

### Phase 2: Clean Authentication Flow
- [ ] Redesign `/register` as the primary sign-up page (Name, Email, Password, Confirm Password, Strength meter, inline validation).
- [ ] Clean `/login` to email + password only.
- [ ] Remove all traces of Guest Login and Google OAuth in frontend and backend.
- [ ] Update `Landing.jsx` greeting logic: Show user's name when authenticated; show generic inspiring copy when unauthenticated.
- [ ] Enforce JWT access token + refresh token architecture with route protections.
- [ ] Ensure all user data (interviews, resumes, activities) is loaded from MongoDB based on authenticated `user._id`.
- [ ] Verify Phase 2: Sign up, log out, log in, test token refresh and route guards.

### Phase 3: Advanced Academic NoSQL Features
- [ ] **1. Progress Analytics Dashboard**: MongoDB Aggregation pipelines (`$match`, `$group`, `$unwind`, `$lookup`, `$bucket`, `$facet`) with charts.
- [ ] **2. Resume Version History**: Save full parsed resume history; diff missing skills resolved over time.
- [ ] **3. Weak-Spot Detector**: Aggregate low-scoring interview questions by topic across history + Gemini practice plan.
- [ ] **4. Adaptive Mock Interviews**: Adjust question difficulty dynamically based on historical weakness and prior question score.
- [ ] **5. Interview Replay & Export**: Detailed transcript replay with feedback and client-side PDF export.
- [ ] **6. Company Roadmaps with Fuzzy Validation**: Fuzzy search MongoDB company collection and aliases before AI generation.
- [ ] **7. Leaderboard & Achievements**: Aggregated weekly leaderboard and automatic badge awards (First Interview, 7-day Streak, ATS 80+).
- [ ] **8. Job-Description Matcher**: Match JD against latest MongoDB resume text with keyword analytics.
- [ ] **9. Admin Panel Upgrade**: Search, pagination, role management, and live DB Insights with `executionStats`.
- [ ] Documentation: `docs/SCHEMA_DESIGN.md`, `docs/INDEXES.md`, `docs/AGGREGATIONS.md`, and test suite.
