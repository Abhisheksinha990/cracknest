db = db.getSiblingDB("cracknest");

var user = db.users.insertOne({
  name: "Raj Sharma",
  email: "raj" + Date.now() + "@gmail.com",
  password: "password123",
  streak: 1,
  createdAt: new Date()
});

db.interviews.insertMany([
  { user: user.insertedId, company: "Google", role: "SDE-1", score: 8.5, questions: [], createdAt: new Date() },
  { user: user.insertedId, company: "Amazon", role: "SDE-1", score: 7.0, questions: [], createdAt: new Date() }
]);

db.users.find();
db.users.findOne({ _id: user.insertedId });
db.users.find({ _id: user.insertedId }, { name: 1, email: 1, _id: 0 });

db.users.updateOne({ _id: user.insertedId }, { $set: { streak: 2 } }); // streak
db.users.updateOne({ _id: user.insertedId }, { $inc: { streak: 1 } });
db.interviews.updateMany({ user: user.insertedId }, { $set: { feedback: "verified" } });

db.interviews.deleteMany({ user: user.insertedId });
db.users.deleteOne({ _id: user.insertedId });
