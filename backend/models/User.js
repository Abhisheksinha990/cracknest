// An app user. The password is stored as a bcrypt hash, never in plain text.
// Users who sign in with LinkedIn may have no password at all.
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  // Required only for email/password accounts
  password: { type: String, required() { return !this.linkedinId; } },
  // LinkedIn's id for this person ("sub"), set when they sign in with LinkedIn
  linkedinId: { type: String, unique: true, sparse: true },
  avatar: { type: String, default: '' }, // profile picture URL from LinkedIn
  // Optional profile details (edited on the Profile page)
  college: { type: String, default: '', trim: true },
  graduationYear: { type: Number },
  targetRole: { type: String, default: '', trim: true },
  // Forgot password: we store a hash of the emailed token (never the token itself)
  resetPasswordHash: { type: String },
  resetPasswordExpires: { type: Date },
  resetRequestedAt: { type: Date },
  streak: { type: Number, default: 1, min: 0 }, // days in a row the user logged in
  lastLogin: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', userSchema);
