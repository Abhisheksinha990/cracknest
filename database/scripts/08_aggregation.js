db = db.getSiblingDB("cracknest");

db.interviews.aggregate([
  { $match: { score: { $gte: 6.0 } } },
  { $group: { _id: "$company", avgScore: { $avg: "$score" }, total: { $sum: 1 } } },
  { $sort: { avgScore: -1 } }
]);

db.interviews.aggregate([
  { $unwind: "$questions" },
  { $group: { _id: "$company", avgQuestionScore: { $avg: "$questions.score" } } }
]);

db.interviews.aggregate([
  { $lookup: { from: "users", localField: "user", foreignField: "_id", as: "candidate" } }, // join
  { $unwind: "$candidate" },
  { $project: { company: 1, score: 1, "candidate.name": 1, "candidate.email": 1 } }
]);

db.interviews.aggregate([
  { $facet: {
    topScorers: [{ $sort: { score: -1 } }, { $limit: 3 }],
    summary: [{ $group: { _id: null, total: { $sum: 1 }, avgScore: { $avg: "$score" } } }]
  }}
]);

db.interviews.aggregate([
  { $bucket: { groupBy: "$score", boundaries: [0, 5, 8, 10.1], default: "Other", output: { count: { $sum: 1 } } } }
]);
