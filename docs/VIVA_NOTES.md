# CSE494: Intelligent NoSQL Databases - Viva & Exam Guide

A concise, high-scoring revision guide based directly on the **CSE494 Units I, II, and III** lecture slides.

---

## 1. What is NoSQL? (Not Only SQL)

**NoSQL** refers to non-relational database management systems designed to handle large volumes of unstructured, semi-structured, and rapidly changing data with high horizontal scalability and flexibility.

### SQL (Relational) vs. NoSQL Comparison Table

| Feature | SQL Databases (RDBMS) | NoSQL Databases |
|---|---|---|
| **Data Model** | Relational tables (rigid rows and columns) | Flexible documents, key-values, columns, or graphs |
| **Schema** | Rigid, predefined schema | Dynamic, schema-less (flexible per document) |
| **Scaling** | Vertical scaling (Scale-up: bigger CPU, RAM) | Horizontal scaling (Scale-out: distributed commodity nodes) |
| **Transactions** | Strict ACID (Atomicity, Consistency, Isolation, Durability) | BASE (Basically Available, Soft-state, Eventual consistency) |
| **Query Language** | Structured Query Language (SQL) | JSON-based / API / Object-oriented queries |
| **Best For** | Banking, ERP, complex joins | Big Data, real-time web apps, content management, AI |

---

## 2. The Four NoSQL Data Models

| NoSQL Model | How It Stores Data | Real-World Example | Primary Use Case |
|---|---|---|---|
| **Key-Value Store** | Simple hash table of key-value pairs | **Redis**, Amazon DynamoDB | Session caches, shopping carts, leaderboards |
| **Document Store** | Semi-structured BSON/JSON hierarchical documents | **MongoDB**, CouchDB | Content management, user profiles, AI platforms |
| **Column-Family** | Rows with dynamic, sparse columns grouped into families | **Apache Cassandra**, HBase | Time-series data, analytics, IoT sensor logs |
| **Graph Database** | Nodes (entities) and Edges (relationships) | **Neo4j**, Amazon Neptune | Social networks, fraud detection, recommendation engines |

---

## 3. MongoDB Architecture & Core Terminology

### Hierarchy
$$\text{Client} \longrightarrow \text{MongoDB Server (mongod)} \longrightarrow \text{Database} \longrightarrow \text{Collection} \longrightarrow \text{Document} \longrightarrow \text{Field}$$

### SQL to MongoDB Terminology Mapping

| SQL Terminology | MongoDB Terminology | Meaning |
|---|---|---|
| **Database** | **Database** | Container holding physical collection files |
| **Table** | **Collection** | Group of MongoDB documents |
| **Row / Record** | **Document** | Individual BSON data record |
| **Column** | **Field** | Key-value pair within a document |
| **Primary Key** | **`_id` (ObjectId)** | Unique 12-byte identifier for each document |
| **Foreign Key Join** | **`$lookup` / Embedding** | Linking or embedding related data |

### Core Architectural Components
1. **WiredTiger Storage Engine**: MongoDB's default storage engine providing document-level concurrency control, checkpointing, and Snappy compression.
2. **Query Engine**: Parses JSON query predicates and optimizes execution paths using index scans (IXSCAN) or collection scans (COLLSCAN).
3. **Replication (Replica Sets)**: A primary node with multiple secondary nodes providing high availability and automatic failover.
4. **Sharding**: Distributes chunks of data across multiple server nodes using a shard key for horizontal write and read scalability.

---

## 4. The CAP Theorem & MongoDB

The **CAP Theorem** states that any distributed data system can only guarantee at most **two out of three** properties simultaneously:
* **C (Consistency)**: Every read receives the most recent write or an error.
* **A (Availability)**: Every non-failing node returns a non-error response without guarantee it is the most recent.
* **P (Partition Tolerance)**: The system continues to operate despite arbitrary network message loss or network partition.

> **MongoDB is a CP System by default**:
> When a network partition occurs, MongoDB maintains data consistency by electing a single primary in the majority partition and rejecting writes in the minority partition until the partition resolves.

---

## 5. mongosh, Compass & Atlas: The Car Analogy

* **`mongosh` (Manual Steering Wheel & Gearbox)**: The raw command-line interface. Gives developers direct, granular, scriptable control over database commands and admin tasks.
* **MongoDB Compass (Dashboard Touchscreen GUI)**: The visual desktop application. Allows you to view documents, analyze schemas, build aggregations visually, and view index performance with charts.
* **MongoDB Atlas (The Self-Driving Cloud Taxi)**: The fully managed database-as-a-service (DBaaS) in the cloud (AWS/GCP/Azure). Automates backups, auto-scaling, clustering, and security patches without manual server management.

---

## 6. "Schema-less" is NOT "Schema-free"

* **Schema-less** means the database engine does not enforce a uniform global table structure at the storage layer; individual documents can contain different fields.
* **Schema-less is NOT schema-free**: Every production application requires structured data. Without validation, typos (e.g. `emial` instead of `email`) or invalid types will corrupt your application.
* **Why `$jsonSchema` Validation Matters**: MongoDB allows enforcing validation rules directly on the collection using `$jsonSchema` with `required`, `bsonType`, numeric ranges (`minimum`, `maximum`), and regex patterns (`pattern: "^.+@.+$"`).

---

## 7. Data Modeling: Embedding vs. Referencing

| Factor | Embedding (Denormalization) | Referencing (Normalization) |
|---|---|---|
| **Relationship** | One-to-One, One-to-Few (Bounded 1:N) | One-to-Many (Unbounded 1:N), Many-to-Many (M:N) |
| **Data Growth** | Data size is fixed or small (< 16MB) | Data grows indefinitely over time |
| **Read Pattern** | Child data is always read together with parent | Child data is queried independently |
| **Performance** | Fast single-document read (zero joins) | Requires `$lookup` or multiple application queries |
| **Write Impact** | Updating sub-document rewrites parent doc | Updating child document touches only child record |

---

## 8. Advantages & Limitations of MongoDB

### Advantages
1. **Dynamic Schema**: Adapts instantly to evolving application requirements without costly database migrations.
2. **High Performance**: In-memory caching and embedded sub-documents eliminate expensive multi-table joins.
3. **Native Horizontal Scaling**: Built-in sharding allows linear scaling across commodity hardware.
4. **Rich Aggregation Framework**: Powerful multi-stage data processing pipelines directly inside the database.

### Limitations
1. **Document Size Limit**: Maximum BSON document size is strictly **16 MB**.
2. **High Memory Overhead**: Relies on RAM to keep active working sets and indexes hot.
3. **No Distributed Multi-Table ACID Joins by Default**: While `$lookup` exists, complex relational joins are slower than in tuned RDBMS engines.

---

## 9. Top 8 Most Likely Viva Questions & Crisp Answers

**Q1: What is the difference between `find()` and `findOne()`?**  
> `find()` returns a cursor pointing to all matching documents, whereas `findOne()` returns the single first matching document directly as a JSON/BSON object.

**Q2: What is the purpose of the `_id` field in MongoDB?**  
> `_id` is the mandatory primary key for every MongoDB document; by default it is a 12-byte BSON `ObjectId` containing a 4-byte timestamp, 5-byte random value, and 3-byte incrementing counter.

**Q3: What does the `$unwind` aggregation stage do?**  
> `$unwind` deconstructs an array field from the input document to output one document for each element in that array.

**Q4: What is the difference between `$set` and `$inc` in an update query?**  
> `$set` replaces or adds the value of a specific field, while `$inc` increments or decrements a numeric field by a specified value.

**Q5: When should you embed documents instead of referencing them?**  
> Embed documents when there is a "contains" relationship, the sub-data count is small and bounded, and the parent and child are always retrieved together in one read.

**Q6: What is a Covered Query in MongoDB?**  
> A query is covered when all fields in the query predicate and projection exist in an index; MongoDB satisfies the request entirely from index RAM with `totalDocsExamined: 0`.

**Q7: What does a TTL index do?**  
> A Time-To-Live (TTL) index automatically deletes documents from a collection after a specified number of seconds based on a Date field, without requiring external cron jobs.

**Q8: What are the differences between `validationLevel: "strict"` and `"moderate"`?**  
> `"strict"` applies schema validation rules to all inserts and all updates; `"moderate"` applies rules to inserts and only updates to documents that already meet validation criteria.

---

## 10. Where Each Concept Lives in CrackNest

| Concept | Location in CrackNest | Exact Implementation File |
|---|---|---|
| **Bounded Embedding** | Questions array inside interview session | `backend/models/Interview.js` (`questions: [questionSchema]`) |
| **Referencing (Foreign Keys)** | Candidate ID stored in interviews & resumes | `backend/models/Interview.js` & `Resume.js` (`user: ObjectId`) |
| **Unique Index** | Email uniqueness constraint | `backend/models/User.js` (`{ email: 1 }, { unique: true }`) |
| **Compound Index** | History lookups sorted by date | `backend/models/Interview.js` (`{ user: 1, createdAt: -1 }`) |
| **TTL Expiration Index** | Auto-purging activity audit logs | `backend/models/Activity.js` (`{ createdAt: 1 }, { expireAfterSeconds: 2592000 }`) |
| **Multi-Stage Aggregation** | Cockpit statistics with `$facet` & `$group` | `backend/routes/analytics.js` (`router.get('/progress')`) |
| **Array Deconstruction (`$unwind`)**| Question-level diagnostic analysis | `backend/routes/analytics.js` (`router.get('/weak-spots')`) |
| **Relational Join (`$lookup`)** | Joining interview scores with candidate names | `backend/routes/analytics.js` (`router.get('/leaderboard')`) |
| **Document Validation** | Strict type & regex schema enforcement | `database/scripts/05_validation.js` & `backend/models/User.js` |
