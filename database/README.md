# CrackNest – MongoDB Academic Portfolio
## Course: CSE494 – Intelligent NoSQL Databases (Session 2026-27)

---

## How to Run

**Prerequisites:** MongoDB running on `localhost:27017`  
**Seed data first:**

```bash
# From the project root
cd backend
python scripts/seed.py
```

**Run a single script:**

```bash
mongosh "mongodb://127.0.0.1:27017/cracknest" --file scripts/01_connect_setup.js
```

**Run all 9 scripts in order:**

```bash
mongosh "mongodb://127.0.0.1:27017/cracknest" --file scripts/run_all.js
```

**Node.js practical (Mongoose):**

```bash
cd database/nodejs && npm install
node connect.js   # connect + ping
node crud.js      # full CRUD via Mongoose
```

**PyMongo practical:**

```bash
cd backend
python scripts/pymongo_connect.py
```

---

## Script → Syllabus Mapping

| # | File | Syllabus Topic | CO |
|---|------|---------------|----|
| 1 | `01_connect_setup.js` | Unit I–II: Install, connect, create collections | CO1 |
| 2 | `02_crud.js` | CO2: insertOne/Many, find, sort/limit, updateOne/Many ($set/$inc/$push), deleteOne/Many | CO2 |
| 3 | `03_bson_types.js` | Unit II: BSON types – String, Number, Boolean, Date, Array, Embedded doc, ObjectId | CO2 |
| 4 | `04_schema_design.js` | CO3: Embedding vs Referencing – interviews (embedded questions), $lookup join | CO3 |
| 5 | `05_validation.js` | Unit III: $jsonSchema validators for users, interviews, resumes; valid + failing inserts | CO3 |
| 6 | `06_indexes.js` | Unit IV: Single, compound, text, unique, TTL, multikey indexes | CO4 |
| 7 | `07_explain_performance.js` | CO4: explain("executionStats") – IXSCAN vs COLLSCAN, covered query, index stats | CO4 |
| 8 | `08_aggregation.js` | CO4: $match/$group/$sort/$project/$unwind/$lookup/$bucket – company stats, leaderboard, ATS buckets | CO4 |
| 9 | `09_ai_readiness.js` | Unit V: AI predictive labelling (Ready / Almost Ready / Needs Work) from aggregation | CO5 |

---

## Collections

| Collection | Purpose | Key Index |
|------------|---------|-----------|
| `users` | User profiles | `email` (unique) |
| `interviews` | Sessions + embedded questions | `{user_id,created_at}` compound |
| `resumes` | Versioned ATS analyses | `{user_id,created_at}` compound |
| `companies` | Question bank + roadmaps | text + multikey on aliases |
| `activities` | Activity log (auto-expires) | TTL 180 days |
| `badges` | Earned achievements | `{user_id,badge}` unique |

---

## Integration

| File | Purpose |
|------|---------|
| `database/nodejs/connect.js` | Mongoose connect + ping |
| `database/nodejs/model.js` | Mongoose schema definitions |
| `database/nodejs/crud.js` | CRUD via Mongoose ODM |
