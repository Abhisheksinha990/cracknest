# CrackNest2 — AI-Powered Placement & Interview Preparation Platform

CrackNest is an end-to-end full-stack MERN platform designed to help students and job seekers prepare for campus placements and technical interviews — taking them *"From Resume to Offer Letter"*.

---

## 📌 About the Project

### The Problem
During placement season, students struggle with fragmented preparation tools:
- One website for resume formatting with generic templates.
- Another site for standard coding questions without company-specific context.
- Unstructured mock interviews without objective scoring or immediate feedback.
- Scattered blogs for company selection processes and syllabus outlines.

### The Solution: CrackNest
CrackNest unifies the entire preparation journey into a single platform:
1. **Resume ATS Analyzer**: Upload resumes in PDF format, calculate an instant ATS score (0–100), identify missing skills, and track progress across multiple versions.
2. **Company Hiring Roadmaps**: Search target companies (Google, TCS, Amazon, etc.) to get verified selection rounds, online assessment formats, core topics, and a 4-week preparation plan.
3. **Adaptive Mock Interviews**: Practice dynamic, 5-question technical interviews. An AI panelist adapts question difficulty based on the candidate's previous answers and scores each answer against a strict 0–10 rubric.
4. **Analytics & Weak-Spot Detection**: MongoDB aggregation pipelines analyze historical scores, uncover weak topics, generate a customized 7-day study plan, and rank candidates on a placement leaderboard.

---

## 🏗️ Project Architecture & How It Works

```
[ Frontend: React 18 + Vite ]
           │ (HTTP / JSON + JWT)
           ▼
[ Backend: Node.js + Express ]
       │                │
       │ (Mongoose/BSON) │ (@google/genai SDK)
       ▼                ▼
[ MongoDB Database ]   [ Google Gemini AI Engine ]
- users                - gemini-3.5-flash-lite
- interviews           - gemini-3.5-flash
- resumes              - gemini-flash-lite-latest
- companies
- activities
- badges
```

### Layer Explanation
1. **Frontend (`frontend/src/`)**:
   - Built with React 18, Vite, Tailwind CSS, and Lucide Icons.
   - Manages user sessions via JWT stored in `localStorage`.
   - Communicates with backend endpoints through a centralized API client (`services/api.js`).

2. **Backend (`backend/`)**:
   - Built with Node.js and Express.js.
   - Implements RESTful routes for auth, interviews, resumes, companies, and analytics.
   - Uses `multer` and `pdf-parse` for in-memory resume processing.
   - Integrates Google Gemini with a multi-model fallback pool (`gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-flash-lite-latest`) and exponential backoff to ensure 100% uptime even during AI demand spikes.

3. **Database (`database/` & `backend/models/`)**:
   - Powered by MongoDB with Mongoose ODM.
   - Stores 6 structured collections:
     - **`users`**: Profiles, hashed passwords (bcrypt), and daily streak counts.
     - **`interviews`**: Saved sessions with **bounded embedded** question/answer pairs.
     - **`resumes`**: ATS analysis results and extracted keyword sets.
     - **`companies`**: Cached hiring roadmaps with text index searching.
     - **`activities`**: Audit logs with TTL auto-expiration (30 days).
     - **`badges`**: Earned achievements (`First Interview`, `ATS Champion`).

4. **Analytics Pipelines (`backend/routes/analytics.js`)**:
   - Uses `$facet` to calculate score trends and company readiness in a single pass.
   - Uses `$unwind` on embedded question arrays to isolate low-scoring areas.
   - Uses `$lookup` to join candidate scores with user profiles for the 30-day leaderboard.

---

## 📁 Project Structure

```text
cracknest/
├── backend/                    Node + Express API (port 5000)
│   ├── server.js               Entry point: sets up Express and mounts all routes
│   ├── .env.example            Copy to .env and fill in your keys
│   ├── config/
│   │   └── db.js               MongoDB connection
│   ├── routes/                 One file per API area (/api/...)
│   │   ├── auth.js             Signup, login, current user, daily streak
│   │   ├── interviews.js       Mock interview: questions, grading, history
│   │   ├── resumes.js          Resume upload + ATS analysis
│   │   ├── companies.js        Company check + AI prep roadmaps
│   │   ├── analytics.js        Progress, weak spots, leaderboard
│   │   └── stats.js            Public totals shown on the home page
│   ├── services/               Business logic (no HTTP code)
│   │   ├── gemini.js           The only place that calls the Gemini AI
│   │   ├── ats/                Rule-based ATS resume scorer + skill lists
│   │   └── interview/          Interview plan, company styles, fallback questions
│   ├── models/                 Mongoose schemas (one per collection)
│   ├── middleware/             Login check (auth.js) + async error handling
│   └── utils/                  Small helpers (link checker)
│
├── frontend/                   React + Vite app (port 5173)
│   └── src/
│       ├── main.jsx            Entry point
│       ├── App.jsx             Routes + logged-in user
│       ├── index.css           Global styles (dark + light theme)
│       ├── pages/              One file per page (Home, Login, ResumeAnalyzer...)
│       ├── components/         Shared UI (Navbar, AuthLayout)
│       ├── services/api.js     All calls to the backend go through here
│       └── hooks/useTheme.js   Dark / light mode
│
├── database/                   MongoDB practice scripts, sample data, seed.js
├── docs/                       Project docs (deployment, schema, indexes, viva notes)
├── scripts/                    Helper scripts (PUSH_NOW.bat)
└── netlify.toml, render.yaml, vercel.json   Deploy configs (must stay in the root)
```

---

## 🚀 How to Run the Project

### Prerequisites
- Node.js (v18+)
- MongoDB running locally on `mongodb://127.0.0.1:27017`

### Step 1: Start Backend
```bash
cd backend
npm install
npm start
```
*Backend will run on `http://localhost:5000` (`db connected`).*

### Step 2: Start Frontend
```bash
cd frontend
npm install
npm run dev
```
*Frontend will run on `http://localhost:5173`.*

### Step 3: (Optional) Seed Sample Data
```bash
node database/seed.js
```

### Step 4: Run MongoDB Practical Scripts
To execute all slide-aligned MongoDB practical scripts in `mongosh`:
```bash
mongosh "mongodb://127.0.0.1:27017/cracknest" database/scripts/run_all.js
```
