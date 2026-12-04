db = db.getSiblingDB("cracknest");

var u = db.users.findOne() || { _id: ObjectId() };

db.interviews.find({ user: u._id }).sort({ createdAt: -1 }).explain("executionStats");
db.interviews.find({ user: u._id }).hint({ $natural: 1 }).explain("executionStats");
db.interviews.find({ user: u._id, createdAt: { $gte: new Date(0) } }, { user: 1, createdAt: 1, _id: 0 }).explain("executionStats");
