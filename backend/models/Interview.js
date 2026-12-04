// One finished mock interview, with every question, answer and score.
const mongoose = require('mongoose');

// A single question inside an interview (stored embedded, not as its own collection)
const questionSchema = new mongoose.Schema({
  question: { type: String, required: true },
  answer: { type: String, default: '' },
  score: { type: Number, default: 0 },
  feedback: { type: String, default: '' },
  improvement: { type: String, default: '' },
  skipped: { type: Boolean, default: false },
  category: { type: String, default: '' },
  modelAnswer: { type: String, default: '' },
  timeTaken: { type: Number, default: 0 }, // seconds the user spent on the answer
  rubric: { type: mongoose.Schema.Types.Mixed }
}, { _id: false });

const interviewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  company: { type: String, required: true },
  role: { type: String, required: true },
  experienceLevel: { type: String, default: 'Fresher' },
  interviewType: { type: String, default: 'Mixed' },
  isStressMode: { type: Boolean, default: false },
  score: { type: Number, default: 0 },
  feedback: { type: String, default: '' },
  recommendation: { type: String, default: '' },
  strengths: [String],
  weaknesses: [String],
  nextSteps: [String],
  questions: [questionSchema],
  createdAt: { type: Date, default: Date.now }
});

// Speeds up "this user's interviews, newest first"
interviewSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Interview', interviewSchema);
