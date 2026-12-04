// One resume analysis: the ATS score, its breakdown and the AI feedback.
const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  filename: { type: String, required: true },
  parsedText: { type: String, default: '' },
  atsScore: { type: Number, default: 0 },
  targetRole: { type: String, default: 'Software Engineer' },
  targetCompany: { type: String, default: '' },
  missingSkills: [String],
  suggestions: [String],
  strengths: [String],
  weaknesses: [String],
  verdict: { type: String, default: '' },
  jobDescription: { type: String, default: '' },
  breakdown: { type: mongoose.Schema.Types.Mixed }, // full ATS report (categories, checks, keywords)
  aiFeedback: { type: Boolean, default: false }, // false if Gemini was unavailable
  createdAt: { type: Date, default: Date.now }
});

resumeSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Resume', resumeSchema);
