db = db.getSiblingDB("cracknest");

var doc = db.users.insertOne({
  name: "BSON Student",
  email: "bson" + Date.now() + "@college.edu",
  streak: NumberInt(1),
  rating: 8.75,
  isActive: true,
  admissionDate: ISODate("2026-08-01"),
  skills: ["DSA", "DBMS", "MongoDB"],
  profile: { roll: "21CS01", city: "Delhi" }
});

db.users.find({ rating: { $gt: 8.0 } });
db.users.find({ rating: { $gte: 8.75 } });
db.users.find({ streak: { $lt: 5 } });
db.users.find({ streak: { $lte: 1 } });
db.users.find({ isActive: { $eq: true } });
db.users.find({ name: { $ne: "Raj" } });

db.users.find({ $and: [{ isActive: true }, { rating: { $gte: 8.0 } }] });
db.users.find({ $or: [{ rating: { $gte: 9.0 } }, { streak: { $gt: 0 } }] });
db.users.find({ $nor: [{ streak: { $gt: 10 } }, { isActive: false }] });
db.users.find({ streak: { $not: { $gt: 5 } } });

db.users.find({ skills: "MongoDB" });
db.users.find({ admissionDate: { $gte: ISODate("2026-01-01") } });

db.users.deleteOne({ _id: doc.insertedId });
