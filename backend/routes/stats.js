// Public site-wide numbers for the home page, counted live from the database.
// No login needed, and it only returns totals (no personal data).
const express = require('express');
const User = require('../models/User');
const Resume = require('../models/Resume');
const Interview = require('../models/Interview');
const Company = require('../models/Company');

const router = express.Router();

// GET /api/stats -> { users, resumes, interviews, companies, roadmaps }
router.get('/', async (req, res) => {
  const [users, resumes, interviews, companies, roadmapAgg] = await Promise.all([
    User.countDocuments(),
    Resume.countDocuments(),
    Interview.countDocuments(),
    Company.countDocuments(),
    // Each company stores one roadmap per role, so add up the array sizes
    Company.aggregate([{ $group: { _id: null, total: { $sum: { $size: { $ifNull: ['$roadmaps', []] } } } } }]),
  ]);
  res.json({ users, resumes, interviews, companies, roadmaps: roadmapAgg[0]?.total || 0 });
});

module.exports = router;
