// Analytics routes for the Analytics page: progress stats, weak spots, leaderboard and badges.
// Most of these use MongoDB aggregation pipelines.
const express = require('express');
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const Interview = require('../models/Interview');
const Resume = require('../models/Resume');
const User = require('../models/User');
const Badge = require('../models/Badge');

const router = express.Router();

// Aggregation $match needs a real ObjectId, not the string from the token
function toObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : id;
}

// GET /api/analytics/progress -> totals, score trend, best companies, readiness
router.get('/progress', auth, async (req, res) => {
  const uid = toObjectId(req.user.id);
  const data = await Interview.aggregate([
    { $match: { user: uid } },
    // $facet runs three groupings over the same interviews in one query
    { $facet: {
      summary: [{ $group: { _id: null, total: { $sum: 1 }, avgScore: { $avg: '$score' }, highest: { $max: '$score' } } }],
      scoreTrend: [
        { $sort: { createdAt: -1 } },
        { $limit: 10 },
        { $sort: { createdAt: 1 } },
        { $project: { date: { $dateToString: { format: '%d %b', date: '$createdAt' } }, score: '$score' } }
      ],
      companyPerf: [
        { $group: { _id: '$company', avg_score: { $avg: '$score' } } },
        { $sort: { avg_score: -1 } },
        { $limit: 5 }
      ]
    }}
  ]);

  const resObj = data[0] || {};
  const summary = (resObj.summary && resObj.summary[0]) || { total: 0, avgScore: 0, highest: 0 };
  const scoreTrend = resObj.scoreTrend || [];
  const companyPerf = resObj.companyPerf || [];

  const resume = await Resume.findOne({ user: uid }).sort({ createdAt: -1 });
  const user = await User.findById(uid).lean();
  const ats = (resume && resume.atsScore) || 0;

  // Readiness = 60% interview average (scaled to 100) + 40% ATS score
  const readiness = companyPerf.map(c => {
    const score = Math.round(c.avg_score * 6 + ats * 0.4);
    return {
      company: c._id,
      readiness_score: Math.min(100, score),
      status: score >= 80 ? 'Ready' : score >= 65 ? 'Almost Ready' : 'Needs Work'
    };
  });

  res.json({
    summary: {
      total_interviews: summary.total || 0,
      average_score: Math.round((summary.avgScore || 0) * 10) / 10,
      highest_score: summary.highest || 0,
      streak: (user && user.streak) || 1,
      ats_score: ats
    },
    score_trend: scoreTrend.map(s => ({ date: s.date, score: s.score })),
    company_performance: companyPerf.map(c => ({ company: c._id, avg_score: Math.round(c.avg_score * 10) / 10 })),
    readiness_scores: readiness
  });
});

// Two study tasks per question category: [learn it, then practise it]
const CATEGORY_TASKS = {
  intro: ['Write a 90-second self-introduction: background, top 2 skills, why this role.', 'Record yourself giving the intro 3 times and cut filler words.'],
  project: ['Write down your main project: problem, your role, tech stack, one hard decision and its result.', 'Practise explaining the project out loud and answer "what would you change?" and "how would it scale?".'],
  fundamentals: ['Revise core CS: OOP pillars, DBMS (joins, normalisation, indexes), OS (process vs thread), networking basics.', 'Answer 10 rapid-fire theory questions on the topics you missed, without notes.'],
  problem: ['Revise patterns: two pointers, hashing, sliding window, recursion. Solve 3 easy problems.', 'Solve 3 medium problems and say the approach + time/space complexity out loud.'],
  design: ['Study one classic design (URL shortener or rate limiter): API, data model, scaling.', 'Design a small system end to end in 30 minutes and list the trade-offs.'],
  scenario: ['Learn a debugging framework: reproduce, isolate, fix, prevent. Apply it to one past bug.', 'Practise 3 "what would you do if..." scenarios with a clear step-by-step answer.'],
  behavioral: ['Prepare 4 STAR stories: conflict, failure, ownership, tight deadline.', 'Say each STAR story in under 2 minutes, ending with a measurable result.'],
  company: ['Research the company: products, values, recent news, and its hiring process (see the Company Roadmap page).', 'Prepare answers to "Why us?" and "Where do you see yourself in 3 years?".'],
  general: ['Review the questions you scored low on and write a better answer for each.', 'Practise answering out loud with structure: point, example, result.'],
};
const CATEGORY_LABELS = {
  intro: 'Introduction', project: 'Project Deep-Dive', fundamentals: 'Core Concepts', problem: 'Problem Solving',
  design: 'Design', scenario: 'Real-World Scenario', behavioral: 'Behavioural', company: 'Company Fit', general: 'General',
};

// 7-day plan for one company: days 1-6 cycle through its weak categories
// (weakest first; learn on the first pass, practise on the next), day 7 is a full mock interview.
// Older interviews were saved without a question category: guess it from the wording.
// Checked in order, so "introduce yourself and your project" counts as an introduction.
function guessCategory(question, company) {
  const q = String(question || '').toLowerCase();
  const name = String(company || '').toLowerCase().trim();
  if (/introduc|about yourself|your background/.test(q)) return 'intro';
  if (/tell me about a time|describe a (time|situation)|conflict|disagree|failure|mistake/.test(q)) return 'behavioral';
  if ((name && q.includes('why ' + name)) || /why do you want|why should we hire|where do you see yourself/.test(q)) return 'company';
  if (/\bdesign (a|an|the)\b|system design|architecture/.test(q)) return 'design';
  if (/project/.test(q)) return 'project';
  if (/algorithm|complexity|array|string|linked list|tree|graph|sort|binary search|dynamic programming/.test(q)) return 'problem';
  if (/troubleshoot|debug|in production|what would you do|how would you (handle|approach|investigate)/.test(q)) return 'scenario';
  if (/sql|database|dbms|oop|operating system|network|explain|difference between|what is/.test(q)) return 'fundamentals';
  return 'general';
}

// If there are fewer than 3 weak areas, the plan is topped up with core prep in this order
const CORE_PREP = ['fundamentals', 'problem', 'project', 'behavioral'];

function buildPlan(company, weakCategories) {
  // Pick 3 different areas: weakest first, then core prep
  const cats = weakCategories.map(c => c.category).filter(c => c !== 'general').slice(0, 3);
  for (const c of CORE_PREP) if (cats.length < 3 && !cats.includes(c)) cats.push(c);

  // Days 1-6: each area gets a "Learn" day followed by a "Practice" day
  const plan = [];
  cats.forEach((cat, i) => {
    const isWeak = weakCategories.some(w => w.category === cat);
    const topic = CATEGORY_LABELS[cat] + (isWeak ? '' : ' (core prep)');
    plan.push({ day: i * 2 + 1, topic, focus: 'Learn', hours: 2, action: CATEGORY_TASKS[cat][0] });
    plan.push({ day: i * 2 + 2, topic, focus: 'Practice', hours: 2, action: CATEGORY_TASKS[cat][1] });
  });
  plan.push({
    day: 7, topic: 'Mock Interview', focus: 'Test yourself', hours: 1,
    action: `Take a full mock interview for ${company} and compare your score with your current average.`,
  });
  return plan;
}

// GET /api/analytics/weak-spots -> each company where the user scored below 7,
// with its weakest question categories and its own 7-day plan
router.get('/weak-spots', auth, async (req, res) => {
  const uid = toObjectId(req.user.id);
  // Every weak answer (score under 7, not skipped), with its interview's company
  const rows = await Interview.aggregate([
    { $match: { user: uid } },
    { $sort: { createdAt: -1 } }, // newest first, so each company keeps its latest role
    { $unwind: '$questions' },
    { $match: { 'questions.score': { $lt: 7 }, 'questions.skipped': false } },
    { $project: { _id: 0, company: 1, role: 1, question: '$questions.question', category: '$questions.category', score: '$questions.score' } },
  ]);

  // Group per company (ignoring upper/lower case), then per question category
  const byCompany = new Map();
  for (const r of rows) {
    const key = String(r.company || '').trim().toLowerCase();
    if (!byCompany.has(key)) byCompany.set(key, { topic: r.company, role: r.role, total: 0, count: 0, categories: new Map(), questions: [] });
    const c = byCompany.get(key);
    const category = CATEGORY_TASKS[r.category] ? r.category : guessCategory(r.question, r.company);
    c.total += r.score;
    c.count += 1;
    c.questions.push({ q: r.question, s: r.score });
    const cat = c.categories.get(category) || { category, total: 0, count: 0 };
    cat.total += r.score;
    cat.count += 1;
    c.categories.set(category, cat);
  }

  const detected = [...byCompany.values()]
    .map(c => {
      const weakCategories = [...c.categories.values()]
        .map(x => ({ category: x.category, label: CATEGORY_LABELS[x.category], avg_score: Math.round((x.total / x.count) * 10) / 10, count: x.count }))
        .sort((a, b) => a.avg_score - b.avg_score);
      return {
        topic: c.topic,
        role: c.role || '', // used by the "Practice" button
        avg_score: Math.round((c.total / c.count) * 10) / 10,
        weak_question_count: c.count,
        weak_categories: weakCategories,
        // Lowest-scoring questions first
        sample_questions: c.questions.sort((a, b) => a.s - b.s).slice(0, 3).map(x => x.q),
        seven_day_plan: buildPlan(c.topic, weakCategories),
      };
    })
    .sort((a, b) => a.avg_score - b.avg_score)
    .slice(0, 6);

  res.json({
    detected_weak_spots: detected,
    recommendation: detected.length ? `Focus on ${detected.map(d => d.topic).join(', ')}.` : 'No critical weak spots detected.',
    seven_day_plan: detected[0]?.seven_day_plan || buildPlan('your target company', [])
  });
});

// ---------------------------------------------------------------------------
// Activity calendar (LeetCode-style heatmap)
// GET /api/analytics/calendar?year=current|2025
//   -> { days: { '2026-02-14': { interviews, resumes } }, range, total, activeDays,
//        currentStreak, maxStreak, years, today }
// One "activity" = one mock interview or one resume analysis. Days are in Indian time.
// ---------------------------------------------------------------------------
const CALENDAR_TZ = 'Asia/Kolkata';
const ymd = date => new Date(date).toLocaleDateString('en-CA', { timeZone: CALENDAR_TZ }); // "2026-02-14"
const addDays = (dayStr, n) => new Date(Date.parse(dayStr) + n * 86400000).toISOString().slice(0, 10);

// Count documents per day for this user: [{ _id: '2026-02-14', count: 3 }]
const perDay = (Model, uid) => Model.aggregate([
  { $match: { user: uid } },
  { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: CALENDAR_TZ } }, count: { $sum: 1 } } },
]);

router.get('/calendar', auth, async (req, res) => {
  const uid = toObjectId(req.user.id);
  const [interviewDays, resumeDays] = await Promise.all([perDay(Interview, uid), perDay(Resume, uid)]);

  // Merge both lists into { day: { interviews, resumes } }
  const all = {};
  for (const d of interviewDays) all[d._id] = { interviews: d.count, resumes: 0 };
  for (const d of resumeDays) all[d._id] = { interviews: all[d._id]?.interviews || 0, resumes: d.count };

  // Which dates to show: the last 12 months ("current"), or one calendar year
  const today = ymd(Date.now());
  const year = /^\d{4}$/.test(String(req.query.year)) ? String(req.query.year) : 'current';
  const range = year === 'current'
    ? { start: addDays(today, -364), end: today }
    : { start: `${year}-01-01`, end: `${year}-12-31` < today ? `${year}-12-31` : today };

  const days = {};
  let total = 0;
  for (const [day, v] of Object.entries(all)) {
    if (day >= range.start && day <= range.end) {
      days[day] = v;
      total += v.interviews + v.resumes;
    }
  }

  // Streaks use every active day ever (like LeetCode's "all-time max streak")
  const active = new Set(Object.keys(all));
  let maxStreak = 0;
  for (const day of active) {
    if (active.has(addDays(day, -1))) continue; // not the first day of a run
    let length = 1;
    while (active.has(addDays(day, length))) length++;
    maxStreak = Math.max(maxStreak, length);
  }
  // Current streak: counts back from today (or yesterday, so it isn't 0 before you practise today)
  let cursor = active.has(today) ? today : addDays(today, -1);
  let currentStreak = 0;
  while (active.has(cursor)) { currentStreak++; cursor = addDays(cursor, -1); }

  const thisYear = Number(today.slice(0, 4));
  const firstYear = Math.min(thisYear, ...[...active].map(d => Number(d.slice(0, 4))));
  const years = [];
  for (let y = thisYear; y >= firstYear; y--) years.push(y);

  res.json({ days, range, total, activeDays: Object.keys(days).length, currentStreak, maxStreak, years, today, year });
});

// GET /api/analytics/leaderboard -> top 10 users of the last 30 days, and awards any new badges
router.get('/leaderboard', auth, async (req, res) => {
  const uid = toObjectId(req.user.id);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);

  const leaders = await Interview.aggregate([
    { $match: { createdAt: { $gte: thirtyDaysAgo } } },
    { $group: { _id: '$user', avg_rating: { $avg: '$score' }, total: { $sum: 1 } } },
    { $sort: { avg_rating: -1 } },
    { $limit: 10 },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'userInfo' } }, // join with users to get names
    { $unwind: { path: '$userInfo', preserveNullAndEmptyArrays: true } }
  ]);

  const leaderboard = leaders.map((item, idx) => ({
    rank: idx + 1,
    name: (item.userInfo && item.userInfo.name) || 'Candidate',
    avg_rating: Math.round((item.avg_rating || 0) * 10) / 10,
    interviews_count: item.total || 0,
    streak: (item.userInfo && item.userInfo.streak) || 0,
    is_current_user: item._id && item._id.toString() === req.user.id
  }));

  // Award badges the user has earned but doesn't have yet
  const count = await Interview.countDocuments({ user: uid });
  if (count >= 1 && !(await Badge.findOne({ user: uid, title: 'First Interview' }))) {
    await Badge.create({ user: uid, title: 'First Interview', description: 'Completed first mock interview!', icon: '🎯' });
  }
  if (count >= 5 && !(await Badge.findOne({ user: uid, title: 'Interview Pro' }))) {
    await Badge.create({ user: uid, title: 'Interview Pro', description: 'Completed 5 mock interviews!', icon: '🏆' });
  }
  const resume = await Resume.findOne({ user: uid }).sort({ createdAt: -1 });
  if (resume && resume.atsScore >= 80 && !(await Badge.findOne({ user: uid, title: 'ATS Champion' }))) {
    await Badge.create({ user: uid, title: 'ATS Champion', description: 'Scored 80+ on ATS resume analysis!', icon: '📄' });
  }

  const badges = await Badge.find({ user: uid }).lean();
  res.json({ leaderboard, my_badges: badges.map(b => ({ id: b._id, title: b.title, description: b.description, icon: b.icon })) });
});

module.exports = router;
