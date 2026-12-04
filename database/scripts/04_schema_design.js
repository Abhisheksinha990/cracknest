db = db.getSiblingDB("cracknest");

var u = db.users.insertOne({ name: "Design User", email: "design" + Date.now() + "@college.edu" });

var iv = db.interviews.insertOne({
  user: u.insertedId,
  company: "Microsoft",
  role: "SDE",
  score: 8.0,
  questions: [
    { question: "Explain B-Trees in MongoDB.", score: 8, answer: "Balanced tree indexing structure." }
  ]
});

db.interviews.updateOne(
  { _id: iv.insertedId },
  { $push: { questions: { question: "What is sharding?", score: 9, answer: "Horizontal scaling." } } }
);

db.interviews.find({ questions: { $elemMatch: { score: { $gte: 8 } } } });

db.interviews.aggregate([
  { $match: { _id: iv.insertedId } },
  { $lookup: { from: "users", localField: "user", foreignField: "_id", as: "userProfile" } } // join
]);

db.interviews.deleteOne({ _id: iv.insertedId });
db.users.deleteOne({ _id: u.insertedId });
