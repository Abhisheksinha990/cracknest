# How CrackNest2 Works

## Architecture Diagram

```
Browser (React page) -> api.js -> Express route -> Mongoose model -> MongoDB
                                       |-> gemini.js -> Gemini
```

---

## Complete End-to-End Walkthrough: User Finishes a Mock Interview

1. **Trigger in Frontend**:
   In `frontend/src/pages/MockInterview.jsx`, the candidate completes question 5 and submits their final response.
2. **API Call**:
   `MockInterview.jsx` calls `api.post('/interviews/save', payload)` through `frontend/src/services/api.js`.
3. **Route Handling**:
   The Express server in `backend/routes/interviews.js` receives the authenticated request on `POST /api/interviews/save`.
4. **Database Insertion (Mongoose + MongoDB)**:
   The route executes `Interview.create({ ... })` using the Mongoose model in `backend/models/Interview.js`. The questions are embedded directly into the interview document inside MongoDB (`mongodb://127.0.0.1:27017/cracknest2`).
5. **Aggregation & Visualization**:
   Later, when the user visits the Analytics dashboard (`frontend/src/pages/Analytics.jsx`), it triggers a `GET` request to `/api/analytics/progress`.
6. **Data Aggregation**:
   `backend/routes/analytics.js` runs a multi-stage `$facet` and `$unwind` aggregation on the `interviews` collection and returns summary metrics, score trajectories, and company breakdowns.
7. **Render**:
   `Analytics.jsx` renders the Candidate Performance Cockpit with live score curves and target readiness ratings.

---

## Route & Collection Mapping Table

| Page | API Route | Collection | MongoDB Operation |
|---|---|---|---|
| `Signup.jsx` | `POST /api/auth/signup` | `users`, `activities` | `insertOne` (user + activity) |
| `Login.jsx` | `POST /api/auth/login` | `users`, `activities` | `findOne` + `updateOne ($set, $inc)` |
| `Navbar.jsx` / `App.jsx` | `GET /api/auth/me` | `users` | `findById` (`findOne`) |
| `ResumeAnalyzer.jsx` | `POST /api/resumes/analyze` | `resumes` | `insertOne` |
| `ResumeAnalyzer.jsx` | `GET /api/resumes/diff` | `resumes` | `find` + sort |
| `Roadmap.jsx` | `POST /api/companies/validate` | `companies` | `findOne ($text search)` |
| `Roadmap.jsx` | `POST /api/companies/roadmap` | *(calls Gemini)* | Generates structured syllabus |
| `MockInterview.jsx` | `POST /api/interviews/save` | `interviews` | `insertOne` (embedded questions) |
| `MockInterview.jsx` | `GET /api/interviews/history` | `interviews` | `find` + sort + limit |
| `MockInterview.jsx` | `DELETE /api/interviews/:id` | `interviews` | `deleteOne` |
| `Analytics.jsx` | `GET /api/analytics/progress` | `interviews`, `resumes` | `aggregate ($match, $facet, $group, $sort)` |
| `Analytics.jsx` | `GET /api/analytics/weak-spots`| `interviews` | `aggregate ($unwind, $match, $group)` |
| `Analytics.jsx` | `GET /api/analytics/leaderboard`| `interviews`, `users`, `badges`| `aggregate ($lookup, $group, $sort)` |

---

## Login Explained in 6 Lines

1. **Sign Up**: The user enters name, email, and password in `Signup.jsx`.
2. **Bcrypt Hash**: The backend hashes the password with 10 salt rounds before storing it in MongoDB.
3. **Log In**: `Login.jsx` sends the email and plaintext password to `POST /api/auth/login`.
4. **JWT Creation**: The server checks the password using `bcrypt.compare` and issues a signed JSON Web Token (JWT).
5. **LocalStorage**: The frontend receives the JWT and stores it inside `localStorage.getItem('token')`.
6. **Authorization Header**: `api.js` attaches `Authorization: Bearer <token>` to every subsequent request, validated by `middleware/auth.js`.

