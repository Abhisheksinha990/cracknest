// Company routes: check a company is real, and build an AI prep roadmap for it.
// Roadmaps are cached in MongoDB for 30 days per (company, role).
const express = require('express');
const auth = require('../middleware/auth');
const Company = require('../models/Company');
const { generateGrounded, parseJsonLoose } = require('../services/gemini');
const { askAI } = require('../services/ai'); // Groq first, Gemini as backup
const { verifyLinks, checkUrl, hostOf } = require('../utils/verifyLinks');

const router = express.Router();

// Case-insensitive exact-match regex, with special characters escaped
function safeRegex(str) {
  return new RegExp(`^${str.trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i');
}

// POST /api/companies/validate { company } -> is this a real company?
router.post('/validate', auth, async (req, res) => {
  const { company } = req.body;
  if (!company || !company.trim()) return res.status(400).json({ message: 'Company name required' });
  const q = company.trim();

  const regex = safeRegex(q);
  const cached = await Company.findOne({ $or: [{ name: regex }, { aliases: regex }] });
  if (cached) return res.json({ status: 'verified', matchedName: cached.name, confidence: 1.0, isReal: true });

  const prompt = `Is "${q}" a real legitimate operating company? Return JSON ONLY:\n{ "isReal": true/false, "officialName": "...", "reason": "..." }`;

  try {
    const parsed = parseJsonLoose(await askAI(prompt, { temperature: 0.2, responseMimeType: 'application/json' }));

    if (parsed.isReal) {
      res.json({ status: 'verified', matchedName: parsed.officialName || q, confidence: 0.95, isReal: true });
    } else {
      res.json({ status: 'unverified', isReal: false, reason: parsed.reason || `"${q}" is not recognized as a real company.` });
    }
  } catch (err) {
    res.status(503).json({ message: 'AI error: ' + err.message });
  }
});

const CACHE_DAYS = 30;
// "Software Engineer!" -> "software engineer", used as the cache key per role
const roleKeyOf = role => String(role || 'software engineer').toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').trim();

// Reliable, free prep resources that exist for every company/role; links are verified at generation time.
function baseResources(company, role) {
  const slug = company.toLowerCase()
    .replace(/\b(limited|ltd|inc|incorporated|pvt|private|llc|llp|corp|corporation|co|plc|group|holdings)\b\.?/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const isData = /data|analyst|ml|machine|scien/i.test(role);
  return [
    { title: `${company} interview experiences (AmbitionBox)`, url: `https://www.ambitionbox.com/interviews/${slug}-interview-questions` },
    { title: `${company} interview experiences (GeeksforGeeks)`, url: `https://www.geeksforgeeks.org/tag/${slug}/` },
    isData
      ? { title: 'SQL practice (LeetCode SQL 50)', url: 'https://leetcode.com/studyplan/top-sql-50/' }
      : { title: "Striver's A2Z DSA Sheet", url: 'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2' },
    { title: 'NeetCode 150 (pattern-wise DSA practice)', url: 'https://neetcode.io/practice' },
    { title: 'Aptitude practice (IndiaBIX)', url: 'https://www.indiabix.com/aptitude/questions-and-answers/' },
  ];
}

// Careers sites often block bots (403); accept those only when the domain carries the company's name
async function verifyCareersUrl(url, company) {
  if (!url) return '';
  const r = await checkUrl(url);
  if (r.ok) return r.finalUrl || url;
  const host = hostOf(url);
  const tokens = company.toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length >= 3 && !['ltd', 'limited', 'inc', 'pvt', 'private', 'technologies', 'the', 'and', 'corp', 'corporation', 'company', 'group', 'services'].includes(t));
  if (/^HTTP (401|403|429)$/.test(r.reason || '') && tokens.some(t => host.includes(t))) return url;
  return '';
}

// grounded = true lets Gemini use Google Search for up-to-date info
function roadmapPrompt(company, role, grounded) {
  return `You are a campus placement advisor in India preparing a student for ${company} (${role} role, fresher / early-career hiring).
${grounded ? 'Use Google Search to find the CURRENT hiring process (prefer the official careers site, then recent interview experiences from 2024-2026).' : 'Answer from your knowledge of this company\'s publicly reported hiring process.'}

ACCURACY RULES (very important):
- Only state facts you are confident are publicly reported. If a detail (CGPA cut-off, backlog policy, package, number of rounds, OA platform) is not reliably known, write exactly "Not publicly disclosed" or "Varies by drive". Never guess a number.
- Name real hiring programs only if they exist (e.g. TCS NQT, Infosys HackWithInfy, Wipro Elite NTH, Amazon SDE OA). Do not invent program names.
- Questions in frequentlyAskedTechnical must be ones commonly reported for this company/role, phrased as an interviewer would ask them.
- preparationRoadmap must be specific to this company's actual rounds (e.g. weight aptitude for service companies, DSA + system design for product companies).
- officialCareersUrl: only the company's real careers domain if you know it, else "".
- Set confidence to "low" for small/lesser-known companies where little is published.

Return JSON ONLY with this exact shape:
{
  "isReal": true,
  "reason": "only if not real",
  "officialName": "...",
  "industry": "...",
  "headquarters": "...",
  "companyType": "Product | Service / IT Consulting | Startup | Bank / Fintech | Other",
  "difficulty": "Easy | Medium | Hard | Very Hard",
  "companyOverview": "3-4 sentences: what they do and what they look for in ${role} hires",
  "hiringChannels": ["e.g. On-campus drives", "named off-campus programs/tests"],
  "eligibility": { "minCgpa": "...", "backlogsAllowed": "...", "degree": "...", "graduationYear": "...", "branchEligibility": "..." },
  "selectionProcess": [ { "round": "Round 1", "title": "...", "details": "what happens, duration, what is tested" } ],
  "onlineAssessment": { "platform": "...", "sections": "...", "coding": "...", "timeLimit": "..." },
  "codingQuestions": { "difficulty": "...", "languagesAllowed": ["..."], "expectedTopics": ["..."] },
  "frequentlyAskedTechnical": [ { "question": "...", "topic": "..." } ],
  "keySkills": ["..."],
  "topicsToStudyInOrder": ["..."],
  "technicalInterview": { "coreTopics": "...", "csFundamentals": "...", "systemDesign": "..." },
  "hrInterview": ["5 HR/behavioural questions this company is known to ask"],
  "compensation": { "fresherRange": "e.g. '3.6 - 4.5 LPA (reported)' or 'Not publicly disclosed'", "note": "..." },
  "preparationRoadmap": [ { "week": 1, "focus": "...", "tasks": ["3-5 concrete tasks"] }, { "week": 2, ... }, { "week": 3, ... }, { "week": 4, ... } ],
  "latestHiringTips": ["4-6 specific, current tips"],
  "importantResources": [ { "title": "...", "url": "only real, well-known URLs you are sure exist (official pages, LeetCode, GeeksforGeeks, InterviewBit); otherwise omit" } ],
  "officialCareersUrl": "",
  "confidence": "high | medium | low",
  "confidenceNote": "one line on how reliable / current this information is"
}`;
}

// Older cached entries stored preparationRoadmap as {week1: "..."}; normalise to the array form
function normalizeRoadmap(d) {
  const out = { ...d };
  if (out.preparationRoadmap && !Array.isArray(out.preparationRoadmap)) {
    out.preparationRoadmap = Object.entries(out.preparationRoadmap).map(([, v], i) => ({ week: i + 1, focus: typeof v === 'string' ? v : '', tasks: [] }));
  }
  out.importantResources = (out.importantResources || []).map(r => typeof r === 'string' ? { title: r } : r);
  return out;
}

// POST /api/companies/roadmap { company, role, refresh } -> full prep roadmap
router.post('/roadmap', auth, async (req, res) => {
  const { company, role, refresh } = req.body;
  if (!company || !String(company).trim()) return res.status(400).json({ message: 'Company name required' });
  const q = String(company).trim().slice(0, 100);
  const targetRole = String(role || '').trim().slice(0, 100) || 'Software Engineer';
  const roleKey = roleKeyOf(targetRole);

  const regex = safeRegex(q);
  // A company can match several docs (e.g. seeded "Infosys" and generated "Infosys Limited"):
  // prefer the one that already holds this role's roadmap.
  const matches = await Company.find({ $or: [{ name: regex }, { aliases: regex }] }).sort({ createdAt: 1 });
  const cached = matches.find(d => (d.roadmaps || []).some(r => r.roleKey === roleKey)) || matches[0] || null;
  const entry = cached && (cached.roadmaps || []).find(r => r.roleKey === roleKey);
  const fresh = entry && (Date.now() - new Date(entry.generatedAt).getTime()) < CACHE_DAYS * 864e5;
  // 1) Serve from cache if we generated it recently
  if (fresh && !refresh) {
    return res.json({ status: 'SUCCESS', company: cached.name, officialName: cached.name, role: entry.role, ...normalizeRoadmap(entry.data), sources: entry.sources || [], grounded: !!entry.grounded, generatedAt: entry.generatedAt, cached: true });
  }

  // 2) Ask the AI: Gemini with Google Search first (up-to-date facts + source links).
  //    If search isn't available, askAI() uses Groq, then Gemini without search.
  let aiRes = null;
  let grounded = false;
  try {
    aiRes = await generateGrounded(roadmapPrompt(q, targetRole, true), { temperature: 0.1 });
    grounded = true;
  } catch {
    try {
      const text = await askAI(roadmapPrompt(q, targetRole, false), { temperature: 0.1, responseMimeType: 'application/json', maxTokens: 6000 });
      aiRes = { text }; // same shape as a Gemini response (no search sources)
    } catch {
      // AI down: serve whatever we have (stale role entry, or the legacy company-level roadmap) rather than nothing
      const stale = entry ? { data: entry.data, sources: entry.sources, generatedAt: entry.generatedAt, grounded: entry.grounded } : (cached && cached.roadmap ? { data: cached.roadmap, sources: cached.sources, generatedAt: cached.savedAt } : null);
      if (stale) {
        return res.json({ status: 'SUCCESS', company: cached.name, officialName: cached.name, role: entry ? entry.role : targetRole, ...normalizeRoadmap(stale.data), sources: stale.sources || [], grounded: !!stale.grounded, generatedAt: stale.generatedAt, cached: true, stale: true });
      }
      return res.status(503).json({ message: 'The AI service is busy right now. Please try again in a minute.' });
    }
  }

  // 3) Parse and clean up the AI answer
  let result;
  try {
    result = parseJsonLoose(aiRes.text);
  } catch {
    return res.status(502).json({ message: 'The AI returned an incomplete roadmap. Please try again.' });
  }
  if (result.isReal === false) {
    return res.json({ status: 'unverified', isReal: false, reason: result.reason || `"${q}" is not recognized as a real company.` });
  }

  const officialName = String(result.officialName || q).slice(0, 120);

  // Sources: real grounding citations only (never fabricated search links)
  let sources = [];
  const chunks = aiRes.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set();
  for (const c of chunks) {
    if (c.web?.uri && !seen.has(c.web.uri)) { seen.add(c.web.uri); sources.push({ title: c.web.title || c.web.uri, url: c.web.uri }); }
  }
  sources = sources.slice(0, 8);

  // Resources & careers link: keep only URLs that actually resolve
  const aiResources = (Array.isArray(result.importantResources) ? result.importantResources : [])
    .map(r => typeof r === 'string' ? { title: r } : { title: r.title, url: r.url })
    .filter(r => r.title);
  const [checked, careersUrl] = await Promise.all([
    verifyLinks([...baseResources(officialName, targetRole), ...aiResources], { keepWithoutUrl: false }),
    verifyCareersUrl(result.officialCareersUrl, officialName),
  ]);
  result.officialCareersUrl = careersUrl;
  result.importantResources = checked;

  result.preparationRoadmap = (Array.isArray(result.preparationRoadmap) ? result.preparationRoadmap : [])
    .map((w, i) => ({ week: Number(w.week) || i + 1, focus: String(w.focus || ''), tasks: (Array.isArray(w.tasks) ? w.tasks : []).map(String).slice(0, 6) }))
    .slice(0, 6);

  // 4) Save to cache (keep at most 12 roles per company)
  const generatedAt = new Date();
  const newEntry = { roleKey, role: targetRole, data: result, sources, grounded, generatedAt };
  // Save into the doc the lookup found, so the next request hits the cache
  const doc = cached || await Company.findOneAndUpdate(
    { $or: [{ name: safeRegex(officialName) }, { aliases: safeRegex(q) }] },
    { $set: { name: officialName, savedAt: generatedAt } },
    { upsert: true, new: true }
  );
  doc.aliases = [...new Set([...(doc.aliases || []), q, officialName].filter(a => a.toLowerCase() !== doc.name.toLowerCase()))];
  doc.savedAt = generatedAt;
  doc.roadmaps = [...(doc.roadmaps || []).filter(r => r.roleKey !== roleKey), newEntry].slice(-12);
  doc.markModified('roadmaps');
  await doc.save();

  res.json({ status: 'SUCCESS', company: officialName, officialName, role: targetRole, ...normalizeRoadmap(result), sources, grounded, generatedAt, cached: false });
});

module.exports = router;
