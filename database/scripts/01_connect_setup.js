db = db.getSiblingDB("cracknest");

db.getMongo().getDBNames();
db.getCollectionNames();

["users", "interviews", "resumes", "companies", "activities", "badges"].forEach(c => {
  if (!db.getCollectionNames().includes(c)) db.createCollection(c);
});

db.users.countDocuments();
db.users.findOne({}, { name: 1, email: 1, _id: 0 });
