// ===========================================================
// model.js  – Mongoose Schema & Model definitions
// CrackNest – CSE494 Intelligent NoSQL Databases (2026-27)
// Topic: Unit V  Mongoose Schema, Models, Virtuals
// CO5: Define Mongoose schemas for CrackNest collections
// ===========================================================

const mongoose = require("mongoose");

// CO5 Mongoose: embedded sub-schema for interview questions
const QuestionSchema = new mongoose.Schema({
  // CO5: each question is embedded inside the interview document
  question:           { type: String, required: true },
  answer:             { type: String, default: "" },
  score:              { type: Number, default: 0, min: 0, max: 10 },
  feedback:           { type: String, default: "" },
  improvement_points: [String],
  time_taken:         { type: Number, default: 0 }  // seconds
}, { _id: false }); // no separate _id for embedded docs

// CO5 Mongoose: User schema – mirrors the MongoDB users collection
const UserSchema = new mongoose.Schema({
  _id:              { type: String, required: true },
  name:             { type: String, required: true, minlength: 2 },
  email:            { type: String, required: true, lowercase: true, trim: true },
  password_hash:    { type: String, required: true },
  role:             { type: String, enum: ["USER", "PRO", "ADMIN"], default: "USER" },
  plan:             { type: String, enum: ["FREE", "PRO"], default: "FREE" },
  streak:           { type: Number, default: 1 },
  target_role:      { type: String, default: "Software Engineer" },
  experience_level: { type: String, default: "Fresher" },
  preferences:      { type: mongoose.Schema.Types.Mixed, default: {} },
  created_at:       { type: Date, default: Date.now },
  last_login:       { type: Date, default: null }
});

// CO5 Mongoose: Interview schema with embedded questions array
const InterviewSchema = new mongoose.Schema({
  _id:           { type: String, required: true },
  user_id:       { type: String, required: true, ref: "User" },  // reference
  company:       { type: String, required: true },
  role:          { type: String, required: true },
  level:         { type: String, enum: ["Fresher", "1-3 yrs", "3+ yrs"], default: "Fresher" },
  type:          { type: String, enum: ["Technical", "Behavioral", "HR", "Mixed"], default: "Mixed" },
  status:        { type: String, enum: ["COMPLETED", "IN_PROGRESS"], default: "COMPLETED" },
  overall_score: { type: Number, required: true, min: 0, max: 10 },
  feedback:      { type: String, default: "" },
  weakest_area:  { type: String, default: "General" },
  improvements:  [String],
  questions:     [QuestionSchema],  // embedded sub-documents
  transcript:    { type: String, default: null },
  created_at:    { type: Date, default: Date.now }
});

// CO5 Mongoose: virtual field – grade letter derived from overall_score
InterviewSchema.virtual("grade").get(function() {
  var s = this.overall_score;
  if (s >= 9.0) return "A+";
  if (s >= 8.0) return "A";
  if (s >= 7.0) return "B";
  if (s >= 6.0) return "C";
  return "D";
});

// CO5 Mongoose: Resume schema
const ResumeSchema = new mongoose.Schema({
  _id:              { type: String, required: true },
  user_id:          { type: String, required: true, ref: "User" },
  filename:         { type: String, required: true },
  parsed_text:      { type: String, required: true },
  ats_score:        { type: Number, required: true, min: 0, max: 100 },
  keyword_matches:  [String],
  missing_skills:   [String],
  suggestions:      [String],
  target_role:      { type: String, default: null },
  target_company:   { type: String, default: null },
  created_at:       { type: Date, default: Date.now }
});

// CO5 Mongoose: export models (collection name is pluralised automatically)
const User      = mongoose.model("User",      UserSchema);
const Interview = mongoose.model("Interview", InterviewSchema);
const Resume    = mongoose.model("Resume",    ResumeSchema);

module.exports = { User, Interview, Resume };
