db = db.getSiblingDB("cracknest");

db.interviews.aggregate([
  { $group: { _id: "$user", avgScore: { $avg: "$score" }, total: { $sum: 1 } } },
  { $project: {
    avgScore: 1,
    total: 1,
    readiness: {
      $switch: {
        branches: [
          { case: { $gte: ["$avgScore", 8.0] }, then: "Ready" },
          { case: { $gte: ["$avgScore", 6.5] }, then: "Almost Ready" }
        ],
        default: "Needs Work"
      }
    }
  }},
  { $sort: { avgScore: -1 } }
]);
