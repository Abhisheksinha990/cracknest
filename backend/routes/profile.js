// Profile page routes: view your details + stats, edit them, change your password.
//   GET  /api/profile           -> details, sign-in methods, stats, badges
//   PUT  /api/profile           -> { name, college, graduationYear, targetRole }
//   POST /api/profile/password  -> { currentPassword, newPassword }
const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const User = require('../models/User');
const Interview = require('../models/Interview');
const Resume = require('../models/Resume');
const Badge = require('../models/Badge');

const router = express.Router();

// Only the fields the frontend needs (never the password or reset tokens)
function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar || '',
    college: user.college || '',
    graduationYear: user.graduationYear || null,
    targetRole: user.targetRole || '',
    streak: user.streak || 1,
    createdAt: user.createdAt,
    hasPassword: !!user.password,
    linkedinConnected: !!user.linkedinId,
  };
}

router.get('/', auth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const uid = new mongoose.Types.ObjectId(req.user.id);

  // Interview and resume numbers in one query each
  const [[iv], [rs], badges] = await Promise.all([
    Interview.aggregate([{ $match: { user: uid } }, { $group: { _id: null, count: { $sum: 1 }, avg: { $avg: '$score' }, best: { $max: '$score' } } }]),
    Resume.aggregate([
      { $match: { user: uid } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: null, count: { $sum: 1 }, best: { $max: '$atsScore' }, latest: { $first: '$atsScore' } } },
    ]),
    Badge.find({ user: uid }).sort({ createdAt: 1 }).lean(),
  ]);

  const round1 = n => Math.round((n || 0) * 10) / 10;
  res.json({
    user: publicUser(user),
    stats: {
      interviews: iv?.count || 0,
      avgScore: round1(iv?.avg),
      bestScore: round1(iv?.best),
      resumes: rs?.count || 0,
      bestAts: rs?.best || 0,
      latestAts: rs?.latest || 0,
    },
    badges: badges.map(b => ({ id: b._id, title: b.title, description: b.description, icon: b.icon })),
  });
});

router.put('/', auth, async (req, res) => {
  const { name, college, graduationYear, targetRole } = req.body;
  const update = {};

  if (name !== undefined) {
    const n = String(name).trim();
    if (n.length < 2 || n.length > 100) return res.status(400).json({ message: 'Name must be 2-100 characters' });
    update.name = n;
  }
  if (college !== undefined) update.college = String(college).trim().slice(0, 150);
  if (targetRole !== undefined) update.targetRole = String(targetRole).trim().slice(0, 100);
  if (graduationYear !== undefined) {
    if (graduationYear === '' || graduationYear === null) {
      update.graduationYear = null;
    } else {
      const y = Number(graduationYear);
      if (!Number.isInteger(y) || y < 1980 || y > 2040) return res.status(400).json({ message: 'Please enter a valid graduation year' });
      update.graduationYear = y;
    }
  }

  const user = await User.findByIdAndUpdate(req.user.id, { $set: update }, { new: true });
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ user: publicUser(user) });
});

router.post('/password', auth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' });
  }
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found' });

  // LinkedIn-only accounts have no password yet, so they can set one without the old one
  if (user.password) {
    const ok = typeof currentPassword === 'string' && await bcrypt.compare(currentPassword, user.password);
    if (!ok) return res.status(400).json({ message: 'Your current password is incorrect' });
  }

  const hadPassword = !!user.password;
  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();
  res.json({ success: true, message: hadPassword ? 'Password updated' : 'Password set' });
});

module.exports = router;
