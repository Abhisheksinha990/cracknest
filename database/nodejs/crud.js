// ===========================================================
// crud.js  – Mongoose CRUD practical
// CrackNest – CSE494 Intelligent NoSQL Databases (2026-27)
// Topic: Unit V  CRUD operations via Mongoose ODM
// CO5: Perform Create, Read, Update, Delete using Mongoose models
// Run: node database/nodejs/crud.js
// ===========================================================

const mongoose = require("mongoose");
const { User, Interview } = require("./model");

const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cracknest";

async function main() {
  // CO5 Mongoose: connect
  await mongoose.connect(URI, { serverSelectionTimeoutMS: 5000 });
  console.log("Connected via Mongoose");

  // ── CREATE ────────────────────────────────────────────────
  // CO5 Mongoose: create() inserts a new document
  var u = await User.create({
    _id: "user-mongoose-demo",
    name: "Mongoose Demo",
    email: "mongoose@cracknest.dev",
    password_hash: "$2b$12$mongoosehash",
    role: "USER",
    plan: "FREE",
    streak: 1,
    created_at: new Date()
  });
  console.log("\nCREATE:", u.name, u.email);

  // CO5 Mongoose: create an interview linked to this user
  var i = await Interview.create({
    _id: "int-mongoose-demo",
    user_id: "user-mongoose-demo",
    company: "Wipro",
    role: "Developer",
    level: "Fresher",
    type: "HR",
    overall_score: 7.0,
    weakest_area: "Communication",
    improvements: ["Speak more clearly", "Use STAR method"],
    questions: []
  });
  console.log("CREATE interview:", i.company, i.overall_score, "| grade:", i.grade);

  // ── READ ──────────────────────────────────────────────────
  // CO5 Mongoose: find() returns an array of matching documents
  var users = await User.find({}, "name email role").lean();
  console.log("\nREAD all users:");
  users.forEach(function(usr) { console.log(" -", usr.name, "|", usr.email); });

  // CO5 Mongoose: findOne() returns one document
  var found = await User.findOne({ email: "mongoose@cracknest.dev" }).lean();
  console.log("READ by email:", found.name, found.role);

  // CO5 Mongoose: find with filter and sort
  var interviews = await Interview.find(
    { user_id: "user-mongoose-demo" },
    "company overall_score"
  ).sort({ overall_score: -1 }).lean();
  console.log("\nREAD interviews for user-mongoose-demo:");
  interviews.forEach(function(iv) {
    console.log(" -", iv.company, "score:", iv.overall_score);
  });

  // ── UPDATE ────────────────────────────────────────────────
  // CO5 Mongoose: updateOne() with $set
  await User.updateOne(
    { _id: "user-mongoose-demo" },
    { $set: { streak: 5, plan: "PRO" } }
  );
  var updated = await User.findOne({ _id: "user-mongoose-demo" }, "streak plan").lean();
  console.log("\nUPDATE streak:", updated.streak, "| plan:", updated.plan);

  // CO5 Mongoose: $push to add to an array
  await Interview.updateOne(
    { _id: "int-mongoose-demo" },
    { $push: { improvements: "Revise aptitude" } }
  );
  var updatedI = await Interview.findOne({ _id: "int-mongoose-demo" }, "improvements").lean();
  console.log("UPDATE improvements:", updatedI.improvements);

  // ── AGGREGATE ─────────────────────────────────────────────
  // CO5 Mongoose: aggregate() for pipeline execution
  var stats = await Interview.aggregate([
    { $match: { user_id: "user-mongoose-demo" } },
    { $group: { _id: "$user_id", avg: { $avg: "$overall_score" }, count: { $sum: 1 } } }
  ]);
  console.log("\nAGGREGATE stats:", stats);

  // ── DELETE ────────────────────────────────────────────────
  // CO5 Mongoose: deleteOne()
  await Interview.deleteOne({ _id: "int-mongoose-demo" });
  await User.deleteOne({ _id: "user-mongoose-demo" });
  console.log("\nDELETE: demo user and interview removed");

  // CO5 Mongoose: disconnect cleanly
  await mongoose.disconnect();
  console.log("Disconnected.");
}

main().catch(function(err) {
  console.error("Error:", err.message);
  process.exit(1);
});
