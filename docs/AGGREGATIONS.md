# CrackNest — MongoDB Aggregation Pipelines

CrackNest utilizes sophisticated MongoDB aggregation pipelines to transform raw document streams into real-time performance analytics, weakness diagnosis, and cross-collection joins.

---

## 1. Master Performance Cockpit Pipeline (`$facet`)

**Location**: `GET /api/analytics/progress` in [`backend/routes/analytics.js`](../backend/routes/analytics.js)

### Architectural Problem Solved
Traditional systems execute 4 separate database round-trips to compute (1) score trajectory, (2) topic struggle breakdown, (3) company performance, and (4) summary metrics.
Using MongoDB's `$facet` stage, CrackNest executes **all 4 analytical sub-pipelines in a single database pass**!

### Aggregation Pipeline
```javascript
[
  { "$match": { "user_id": "<CURRENT_USER_ID>" } },
  {
    "$facet": {
      // Branch 1: Chronological score trajectory for Recharts Area chart
      "score_trend": [
        { "$sort": { "created_at": 1 } },
        {
          "$project": {
            "date": { "$dateToString": { "format": "%Y-%m-%d", "date": "$created_at" } },
            "score": "$overall_score",
            "company": "$company",
            "role": "$role"
          }
        }
      ],
      // Branch 2: Weakest topics grouped with average rating
      "weakest_topics": [
        { "$match": { "weakest_area": { "$exists": true, "$ne": "" } } },
        {
          "$group": {
            "_id": "$weakest_area",
            "count": { "$sum": 1 },
            "avg_score": { "$avg": "$overall_score" }
          }
        },
        { "$sort": { "count": -1 } },
        {
          "$project": {
            "topic": "$_id",
            "count": 1,
            "avg_score": { "$round": ["$avg_score", 1] }
          }
        }
      ],
      // Branch 3: Average score per target company for Bar chart
      "company_performance": [
        {
          "$group": {
            "_id": "$company",
            "interviews_count": { "$sum": 1 },
            "avg_score": { "$avg": "$overall_score" },
            "highest_score": { "$max": "$overall_score" }
          }
        },
        { "$sort": { "avg_score": -1 } },
        {
          "$project": {
            "company": "$_id",
            "interviews_count": 1,
            "avg_score": { "$round": ["$avg_score", 1] },
            "highest_score": { "$round": ["$highest_score", 1] }
          }
        }
      ],
      // Branch 4: High-level session summary
      "summary": [
        {
          "$group": {
            "_id": null,
            "total_interviews": { "$sum": 1 },
            "overall_avg": { "$avg": "$overall_score" },
            "highest_score": { "$max": "$overall_score" },
            "lowest_score": { "$min": "$overall_score" }
          }
        }
      ]
    }
  }
]
```

---

## 2. Weak-Spot Detector Pipeline (`$unwind`)

**Location**: `GET /api/analytics/weak-spots` in [`backend/routes/analytics.js`](../backend/routes/analytics.js)

### Purpose
Extracts per-question performance embedded inside interview documents, filters for questions where the candidate scored `< 7.0 / 10`, groups them by weak area, and extracts sample failed questions to feed into an automated 7-day recovery plan.

### Pipeline
```javascript
[
  { "$match": { "user_id": "<CURRENT_USER_ID>" } },
  // Unwind the embedded questions array into separate document streams
  { "$unwind": "$questions" },
  // Filter for low-scoring responses
  { "$match": { "questions.score": { "$lt": 7.0 } } },
  // Group by topic
  {
    "$group": {
      "_id": "$weakest_area",
      "sample_questions": { "$push": "$questions.question" },
      "avg_score": { "$avg": "$questions.score" },
      "count": { "$sum": 1 }
    }
  },
  { "$sort": { "count": -1 } },
  { "$limit": 5 }
]
```

---

## 3. Weekly Placement Leaderboard (`$lookup` & `$group`)

**Location**: `GET /api/analytics/leaderboard` in [`backend/routes/analytics.js`](../backend/routes/analytics.js)

### Purpose
Aggregates candidate performance over the trailing 30 days and joins with the `users` collection to compute global rank.

### Pipeline
```javascript
[
  { "$match": { "created_at": { "$gte": "<30_DAYS_AGO>" } } },
  {
    "$group": {
      "_id": "$user_id",
      "interviews_count": { "$sum": 1 },
      "avg_rating": { "$avg": "$overall_score" },
      "best_rating": { "$max": "$overall_score" }
    }
  },
  { "$match": { "interviews_count": { "$gte": 1 } } },
  { "$sort": { "avg_rating": -1, "interviews_count": -1 } },
  { "$limit": 10 },
  // Cross-collection join with users
  {
    "$lookup": {
      "from": "users",
      "localField": "_id",
      "foreignField": "_id",
      "as": "user_doc"
    }
  },
  { "$unwind": "$user_doc" },
  {
    "$project": {
      "user_id": "$_id",
      "name": "$user_doc.name",
      "streak": "$user_doc.streak",
      "interviews_count": 1,
      "avg_rating": { "$round": ["$avg_rating", 1] },
      "best_rating": { "$round": ["$best_rating", 1] }
    }
  }
]
```

---

## 4. Admin Users Management (`$lookup` & Anti-N+1)

**Location**: `GET /api/admin/users` (only in the old Python backend, which has been removed)

### Elimination of Relational N+1
In relational ORMs (SQLAlchemy), fetching users with their interview counts and recent activities results in executing $1 + 2N$ queries.
In MongoDB, a single aggregation with `$lookup` and `$project` processes pagination, interview metrics, and sliced recent activities on the database engine directly.

```javascript
[
  { "$match": { /* optional regex search */ } },
  { "$sort": { "created_at": -1 } },
  { "$skip": 0 },
  { "$limit": 50 },
  {
    "$lookup": {
      "from": "interviews",
      "localField": "_id",
      "foreignField": "user_id",
      "as": "user_interviews"
    }
  },
  {
    "$lookup": {
      "from": "activities",
      "localField": "_id",
      "foreignField": "user_id",
      "as": "user_activities"
    }
  },
  {
    "$project": {
      "_id": 1,
      "email": 1,
      "name": 1,
      "role": 1,
      "plan": 1,
      "created_at": 1,
      "last_login": 1,
      "interviews_completed": { "$size": "$user_interviews" },
      "average_rating": {
        "$cond": {
          "if": { "$gt": [{ "$size": "$user_interviews" }, 0] },
          "then": { "$round": [{ "$avg": "$user_interviews.overall_score" }, 1] },
          "else": 0.0
        }
      },
      "recent_activities": { "$slice": ["$user_activities", 5] }
    }
  }
]
```
