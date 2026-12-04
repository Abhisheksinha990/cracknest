# MongoDB CRUD, Aggregation & Operations Map (CSE494 Aligned)

This document maps each topic from the **CSE494: Intelligent NoSQL Databases** lecture slides directly to the corresponding `mongosh` script command and the real full-stack project code in CrackNest.

---

## 1. CRUD & Query Operations

| Slide topic | mongosh command (database/scripts file) | Project code (file + function) |
|---|---|---|
| **Create Operation - Insert One** | `db.users.insertOne({ ... })`<br>*(02_crud.js)* | `backend/routes/auth.js`<br>`router.post('/signup')` -> `User.create(...)` |
| **Create Operation - Insert One (Embedded Questions)** | `db.interviews.insertOne({ ..., questions: [...] })`<br>*(02_crud.js)* | `backend/routes/interviews.js`<br>`router.post('/save')` -> `Interview.create(...)` |
| **Create Operation - Insert One (Resume Record)** | `db.resumes.insertOne({ ... })`<br>*(02_crud.js)* | `backend/routes/resumes.js`<br>`router.post('/analyze')` -> `Resume.create(...)` |
| **Create Operation - Insert Many** | `db.interviews.insertMany([ {...}, {...} ])`<br>*(02_crud.js)* | `database/seed.js`<br>`Model.insertMany(...)` |
| **Read Operation - Find All** | `db.users.find()`<br>*(02_crud.js)* | `backend/routes/interviews.js`<br>`router.get('/history')` -> `Interview.find(...)` |
| **Read Operation - Filtered Query** | `db.users.findOne({ email: ... })`<br>*(02_crud.js)* | `backend/routes/auth.js`<br>`router.post('/login')` -> `User.findOne(...)` |
| **Projection (Select Specific Fields)** | `db.users.find({ filter }, { name: 1, email: 1, _id: 0 })`<br>*(02_crud.js)* | `backend/routes/auth.js`<br>`router.get('/me')` -> `User.findById(...).select('-password')` |
| **Comparison Operators (`$gt`, `$gte`, `$lt`, `$lte`)** | `db.interviews.find({ score: { $gte: 8.0 } })`<br>*(03_bson_types.js)* | `backend/routes/analytics.js`<br>`router.get('/progress')` -> `$match: { score: { $gte: 0 } }` |
| **Logical Operator - `$and` (ALL true)** | `db.interviews.find({ $and: [{ company: 'Google' }, { score: { $gte: 8 } }] })`<br>*(03_bson_types.js)* | `backend/routes/analytics.js`<br>`$and` expressions inside aggregation pipelines |
| **Logical Operator - `$or` (ANY ONE true)** | `db.interviews.find({ $or: [{ company: 'Google' }, { company: 'Amazon' }] })`<br>*(03_bson_types.js)* | `backend/routes/companies.js`<br>`router.post('/validate')` -> `Company.findOne({ $or: [...] })` |
| **Logical Operator - `$nor` (NONE true)** | `db.interviews.find({ $nor: [{ score: { $lt: 7 } }, { company: 'TCS' }] })`<br>*(03_bson_types.js)* | `database/scripts/03_bson_types.js`<br>`db.interviews.find({ $nor: [...] })` |
| **Logical Operator - `$not` (Negation)** | `db.interviews.find({ score: { $not: { $lt: 8 } } })`<br>*(03_bson_types.js)* | `database/scripts/03_bson_types.js`<br>`db.interviews.find({ score: { $not: [...] } })` |
| **Array Field Query** | `db.resumes.find({ missingSkills: 'Kafka' })`<br>*(03_bson_types.js)* | `backend/routes/resumes.js`<br>`router.get('/diff')` -> query missingSkills array |
| **Date Filter (`ISODate`)** | `db.interviews.find({ createdAt: { $gte: ISODate(...) } })`<br>*(03_bson_types.js)* | `backend/routes/analytics.js`<br>`router.get('/leaderboard')` -> `createdAt: { $gte: thirtyDaysAgo }` |
| **Update Operation - `updateOne` with `$set`** | `db.users.updateOne({ filter }, { $set: { ... } })`<br>*(02_crud.js)* | `backend/routes/auth.js`<br>`router.post('/login')` -> `User.updateOne(...)` |
| **Update Operation - `updateOne` with `$inc`** | `db.users.updateOne({ filter }, { $inc: { streak: 1 } })`<br>*(02_crud.js)* | `backend/routes/auth.js`<br>`router.post('/login')` -> update streak count |
| **Update Operation - Array `$push`** | `db.interviews.updateOne({ filter }, { $push: { questions: { ... } } })`<br>*(04_schema_design.js)* | `backend/routes/companies.js`<br>`Company.findOneAndUpdate(..., { $addToSet: { aliases: q } })` |
| **Update Operation - `updateMany`** | `db.interviews.updateMany({ filter }, { $set: { ... } })`<br>*(02_crud.js)* | `database/scripts/02_crud.js`<br>`db.interviews.updateMany(...)` |
| **Delete Operation - `deleteOne`** | `db.interviews.deleteOne({ _id: id, user: userId })`<br>*(02_crud.js)* | `backend/routes/interviews.js`<br>`router.delete('/:id')` -> `Interview.deleteOne(...)` |
| **Delete Operation - `deleteMany`** | `db.activities.deleteMany({ filter })`<br>*(02_crud.js)* | `database/scripts/02_crud.js`<br>`db.activities.deleteMany(...)` |

---

## 2. Data Modeling: Embedding vs. Referencing

| Slide topic | mongosh command (database/scripts file) | Project code (file + function) |
|---|---|---|
| **One-to-Many Bounded Embedding** | Embedded array of questions inside single document<br>*(04_schema_design.js)* | `backend/models/Interview.js`<br>`questions: [questionSchema]` |
| **Embedded Array `$elemMatch`** | `db.interviews.find({ questions: { $elemMatch: { score: { $gte: 8 } } } })`<br>*(04_schema_design.js)* | `database/scripts/04_schema_design.js` |
| **One-to-Many Unbounded Referencing** | User ID stored as ObjectId reference in child documents<br>*(04_schema_design.js)* | `backend/models/Interview.js`, `Resume.js`<br>`user: { type: ObjectId, ref: 'User' }` |
| **Referencing Join with `$lookup`** | `db.interviews.aggregate([{ $lookup: { from: 'users', ... } }])`<br>*(04_schema_design.js)* | `backend/routes/analytics.js`<br>`router.get('/leaderboard')` -> `$lookup` |

---

## 3. Schema Validation (`$jsonSchema`)

| Slide topic | mongosh command (database/scripts file) | Project code (file + function) |
|---|---|---|
| **`$jsonSchema` Validation** | `db.createCollection('name', { validator: { $jsonSchema: { ... } } })`<br>*(05_validation.js)* | `database/scripts/05_validation.js` |
| **Validation Modification (`collMod`)** | `db.runCommand({ collMod: 'users', validator: { ... }, validationLevel: 'strict', validationAction: 'error' })`<br>*(05_validation.js)* | `database/scripts/05_validation.js` |
| **Mongoose Schema Rules Mirroring** | Required, min, max, pattern match<br>*(05_validation.js)* | `backend/models/User.js` (`match: /^.+@.+$/`)<br>`backend/models/Interview.js` (`min: 0, max: 10`) |

---

## 4. Indexing & Query Optimization

| Slide topic | mongosh command (database/scripts file) | Project code (file + function) |
|---|---|---|
| **Unique Index** | `db.users.createIndex({ email: 1 }, { unique: true })`<br>*(06_indexes.js)* | `backend/models/User.js`<br>`userSchema.index({ email: 1 }, { unique: true })` |
| **Compound Index** | `db.interviews.createIndex({ user: 1, createdAt: -1 })`<br>*(06_indexes.js)* | `backend/models/Interview.js`<br>`interviewSchema.index({ user: 1, createdAt: -1 })` |
| **Multikey Index** | `db.companies.createIndex({ aliases: 1 })`<br>*(06_indexes.js)* | `backend/models/Company.js`<br>`companySchema.index({ aliases: 1 })` |
| **Text Index** | `db.companies.createIndex({ name: 'text', aliases: 'text' })`<br>*(06_indexes.js)* | `backend/models/Company.js`<br>`companySchema.index({ name: 'text', aliases: 'text' })` |
| **TTL Index** | `db.activities.createIndex({ createdAt: 1 }, { expireAfterSeconds: 2592000 })`<br>*(06_indexes.js)* | `backend/models/Activity.js`<br>`createdAt: { type: Date, expires: 2592000 }` |
| **Query Plan (`explain`)** | `db.users.find({ email: '...' }).explain('executionStats')`<br>*(07_explain_performance.js)* | `database/scripts/07_explain_performance.js`<br>`showPlan(...)` |
| **Covered Query** | Project only indexed fields (`docsExamined: 0`)<br>*(07_explain_performance.js)* | `database/scripts/07_explain_performance.js`<br>`PROJECTION_COVERED` |

---

## 5. Aggregation Framework Stages

| Slide topic | mongosh command (database/scripts file) | Project code (file + function) |
|---|---|---|
| **`$match`** | Filter completed sessions by score or date<br>*(08_aggregation.js)* | `backend/routes/analytics.js`<br>`router.get('/progress')` |
| **`$group`** | Compute averages, sums, and max score by company<br>*(08_aggregation.js)* | `backend/routes/analytics.js`<br>`router.get('/progress')` |
| **`$unwind`** | Deconstruct embedded array into individual documents<br>*(08_aggregation.js)* | `backend/routes/analytics.js`<br>`router.get('/weak-spots')` |
| **`$sort`** | Sort by score descending or date ascending<br>*(08_aggregation.js)* | `backend/routes/analytics.js`<br>`router.get('/progress')` |
| **`$limit`** | Limit results to top candidates or companies<br>*(08_aggregation.js)* | `backend/routes/analytics.js`<br>`router.get('/leaderboard')` |
| **`$facet`** | Multi-faceted parallel aggregation sub-pipelines<br>*(08_aggregation.js)* | `backend/routes/analytics.js`<br>`router.get('/progress')` |
| **`$bucket`** | Categorize values into discrete numerical buckets<br>*(08_aggregation.js)* | `database/scripts/08_aggregation.js`<br>`Pipeline 5` |
