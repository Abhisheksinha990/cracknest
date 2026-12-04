db = db.getSiblingDB("cracknest");

try { db.users.createIndex({ email: 1 }, { unique: true }); } catch (e) {} // unique
try { db.interviews.createIndex({ user: 1, createdAt: -1 }); } catch (e) {}
try { db.interviews.createIndex({ company: 1, score: -1 }); } catch (e) {}
try { db.companies.createIndex({ aliases: 1 }); } catch (e) {}
try { db.companies.createIndex({ name: "text", aliases: "text" }); } catch (e) {}
try { db.activities.createIndex({ createdAt: 1 }, { expireAfterSeconds: 2592000 }); } catch (e) {}

db.interviews.getIndexes();
