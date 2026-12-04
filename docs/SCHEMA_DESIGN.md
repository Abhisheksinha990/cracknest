# CrackNest — Intelligent NoSQL Schema Design

## 1. Overview & Architectural Philosophy
CrackNest is an AI-powered interview preparation platform built on **MongoDB** and **Motor** (asynchronous Python driver for FastAPI). In relational database systems (RDBMS), data is normalized into strict tables with foreign keys and expensive `JOIN` operations. In a document-oriented NoSQL model, schema design is driven by **access patterns**, **read/write ratios**, and **data lifecycle boundaries**.

---

## 2. Embedding vs. Referencing Decision Matrix

| Collection | Relationship | Pattern Chosen | Core Engineering Rationale |
| :--- | :--- | :--- | :--- |
| **`interviews` ➔ `questions`** | 1-to-Few (4–8 questions) | **EMBEDDED** (Array of Subdocuments) | Questions, user answers, per-question scores, and recruiter feedback are **always retrieved together** with the interview report. Embedding provides atomic single-document reads without joins. |
| **`users` ➔ `interviews`** | 1-to-Many (Unbounded) | **REFERENCED** (`user_id`) | Over months of prep, candidates conduct dozens or hundreds of interviews. Embedding unbounded interviews inside a single user document risks exceeding MongoDB's 16MB document limit and causes massive document growth/memory churn. |
| **`users` ➔ `resumes`** | 1-to-Many (Versioned) | **REFERENCED** (`user_id`) | Resumes contain raw parsed text (several kilobytes). Keeping resumes in an independent collection enables chronological versioning, score diffing, and fast user profile reads without pulling large resume blobs. |
| **`companies` ➔ `question_bank`** | 1-to-Few / Bounded | **EMBEDDED** (Tagged Question Array) | Question banks and blueprints are read in bulk when candidates open a target company track. Embedded structures simplify caching and multikey index queries. |
| **`activities`** | 1-to-Many Event Stream | **REFERENCED** + **TTL Indexed** | Event logs have a distinct operational lifecycle. They are written frequently, read in small pages (limit 20), and auto-expire after 180 days via a MongoDB TTL index. |
| **`badges`** | 1-to-Few | **REFERENCED** (Compound Unique) | Unique compound index on `{ user_id: 1, badge: 1 }` guarantees idempotent award operations. |

---

## 3. Entity-Relationship (ER) Diagram (Mermaid)

```mermaid
erDiagram
    USERS ||--o{ INTERVIEWS : conducts
    USERS ||--o{ RESUMES : uploads
    USERS ||--o{ ACTIVITIES : logs
    USERS ||--o{ BADGES : earns
    USERS ||--o{ JD_MATCHES : evaluates

    USERS {
        string _id PK
        string email UK "Unique indexed"
        string password_hash
        string name
        string role "USER | PRO | ADMIN"
        string plan "FREE | PRO"
        int streak
        string target_role
        string experience_level
        datetime created_at
        datetime last_login
    }

    INTERVIEWS {
        string _id PK
        string user_id FK "Ref users._id"
        string company
        string role
        string level
        string type "Technical | HR | Mixed"
        string status
        float overall_score
        string feedback
        string weakest_area
        array improvements
        array questions "EMBEDDED Subdocuments"
        string transcript
        datetime created_at "Compound indexed"
    }

    RESUMES {
        string _id PK
        string user_id FK "Ref users._id"
        string filename
        string parsed_text
        float ats_score
        array keyword_matches
        array missing_skills
        array suggestions
        string target_role
        datetime created_at "Compound indexed"
    }

    COMPANIES {
        string _id PK
        string name "Text indexed"
        array aliases "Multikey indexed"
        string difficulty
        array rounds
        object roadmap
        array question_bank "Text indexed"
        array tips
    }

    ACTIVITIES {
        string _id PK
        string user_id FK "Ref users._id"
        string type
        object meta
        datetime created_at "TTL 180 days"
    }

    BADGES {
        string _id PK
        string user_id FK "Ref users._id"
        string badge UK "Compound Unique"
        string title
        datetime earned_at
    }
```

---

## 4. Collection Schemas in Detail

### 1. `users` Collection
Stores authenticated user accounts, persistent preferences, and subscription tier.
```json
{
  "_id": "7f69f10d-01cc-4796-819b-e86aa63376b3",
  "name": "CrackNest Admin",
  "email": "admin@cracknest.com",
  "password_hash": "$2b$10$...",
  "role": "ADMIN",
  "plan": "PRO",
  "streak": 5,
  "target_role": "Staff Engineer",
  "experience_level": "3+ yrs",
  "preferences": { "theme": "dark" },
  "created_at": "2026-10-25T10:51:25.538Z",
  "last_login": "2026-10-25T11:00:00.000Z"
}
```

### 2. `interviews` Collection (with Embedded Questions)
```json
{
  "_id": "b18b45dc-4c8d-4e92-95f0-6c9fa1a349bc",
  "user_id": "7f69f10d-01cc-4796-819b-e86aa63376b3",
  "company": "Google",
  "role": "Software Engineer",
  "level": "Fresher",
  "type": "Technical",
  "status": "COMPLETED",
  "overall_score": 8.5,
  "feedback": "Strong algorithmic optimization, clean topological sort walkthrough.",
  "weakest_area": "Graphs",
  "improvements": ["Edge case testing with disconnected components"],
  "questions": [
    {
      "question": "How do you detect cycles in a directed graph?",
      "answer": "Using DFS with 3-color vertex marking or Kahn's algorithm.",
      "score": 8.5,
      "feedback": "Optimal O(V+E) time complexity identified.",
      "improvement_points": ["State space complexity O(V) clearly"],
      "time_taken": 45
    }
  ],
  "created_at": "2026-10-25T11:05:00.000Z"
}
```

### 3. `resumes` Collection (Versioned Revisions)
```json
{
  "_id": "c3e98b71-19a4-4df1-bc29-4d6423985112",
  "user_id": "7f69f10d-01cc-4796-819b-e86aa63376b3",
  "filename": "Abhishek_Sinha_Resume_v2.pdf",
  "parsed_text": "...",
  "ats_score": 84.0,
  "keyword_matches": ["FastAPI", "MongoDB", "Python", "React", "Docker"],
  "missing_skills": ["Kubernetes", "GraphQL"],
  "suggestions": ["Add metrics for throughput latency in project description."],
  "target_role": "Backend Engineer",
  "created_at": "2026-10-25T11:15:00.000Z"
}
```

### 4. `companies` Collection (Verified Roadmaps & Question Bank)
```json
{
  "_id": "google_ent_01",
  "name": "Google",
  "aliases": ["alphabet", "goog", "google llc", "g-corp"],
  "difficulty": "Hard",
  "rounds": [...],
  "roadmap": { "tier": "Tier-1 Product Giant", "weeks_needed": 12 },
  "question_bank": [
    {
      "topic": "Graphs",
      "difficulty": "Hard",
      "question": "Given a directed graph, how would you detect all cycles?",
      "suggested_answer": "Use Kahn's Algorithm or DFS with 3-color vertex marking."
    }
  ],
  "tips": ["Always state Time and Space complexity upfront."]
}
```
