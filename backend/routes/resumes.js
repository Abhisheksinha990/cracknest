// Resume routes.
// Analysis happens in three steps:
//   1. ats/layout.js measures the PDF's layout: fonts, sizes, alignment, columns, margins
//   2. ats/scorer.js gives a rule-based ATS score from the text + layout (no AI, so it is repeatable)
//   3. The AI writes recruiter-style feedback on top (falls back to rule-based tips)
const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const auth = require('../middleware/auth');
const Resume = require('../models/Resume');
const { parseJsonLoose } = require('../services/gemini');
const { askAI } = require('../services/ai'); // Groq first, Gemini as backup
const { analyzeResume, normalizeText } = require('../services/ats/scorer');
const { analyzeLayout } = require('../services/ats/layout');

// Layout reading must never break an upload: give up after 10 s or on any error
function readLayout(buffer) {
  return Promise.race([
    analyzeLayout(buffer),
    new Promise(resolve => setTimeout(() => resolve(null), 10000)),
  ]).catch(() => null);
}

const router = express.Router();
// Keep uploads in memory (we only need the text), max 5 MB, PDF only
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const isPdf = file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname || '');
    if (!isPdf) return cb(Object.assign(new Error('Only PDF files are supported'), { status: 400 }));
    cb(null, true);
  }
});

// Very rough text extraction for PDFs that pdf-parse cannot read
function parsePdfFallback(buf) {
  const str = buf.toString('latin1');
  const matches = str.match(/\(([^)]+)\)\s*(?:Tj|'|")/g) || [];
  const text = matches.map(m => m.replace(/^[\s(]+|[)\s]+$/g, '')).join(' ');
  return text || (str.match(/[a-zA-Z0-9.,;:+\-_/ ]{5,}/g) || []).join(' ');
}

// GET /api/resumes/latest -> most recent resume (the mock interview uses its text)
router.get('/latest', auth, async (req, res) => {
  const resume = await Resume.findOne({ user: req.user.id }).sort({ createdAt: -1 }).lean();
  if (!resume) return res.json({ resume: null });
  res.json({
    resume: {
      id: resume._id,
      filename: resume.filename,
      parsedText: resume.parsedText,
      targetRole: resume.targetRole,
      targetCompany: resume.targetCompany
    }
  });
});

// Rule-based feedback used when the AI is unavailable, so the report is never empty.
function fallbackFeedback(report) {
  const allChecks = report.categories.flatMap(c => c.checks);
  const passed = allChecks.filter(c => c.status === 'pass' && c.max > 0);
  const failing = allChecks.filter(c => c.status !== 'pass' && c.fix)
    .sort((a, b) => (b.max - b.points) - (a.max - a.points));
  const top = report.keywords.matched.slice(0, 5).map(m => m.name);
  return {
    strengths: [
      ...passed.slice(0, 4).map(c => `${c.label}: ${c.detail}`),
      ...(top.length ? [`Relevant skills present: ${top.join(', ')}.`] : []),
    ],
    weaknesses: failing.slice(0, 5).map(c => `${c.label}: ${c.detail}`),
    suggestions: failing.slice(0, 6).map(c => c.fix),
    bulletRewrites: [],
    verdict: `${report.grade} (${report.score}/100). ${failing.length ? `Fixing "${failing[0].label}" will lift your score the most.` : 'Your resume clears every automated check.'}`,
  };
}

// Ask Gemini for strengths, weaknesses, suggestions and bullet rewrites.
// The ATS score is already fixed; the AI only explains it.
async function aiFeedback({ text, report, targetRole, targetCompany, jobDescription }) {
  const failing = report.categories.flatMap(c => c.checks).filter(c => c.status !== 'pass').map(c => `- ${c.label}: ${c.detail}`).join('\n');
  const L = report.layout;
  const layoutFacts = L
    ? `Measured layout (facts from the PDF file, not guesses): fonts ${L.fonts.map(f => `${f.family} ${f.share}%`).join(', ')}; body text ${L.bodySize}pt; sizes used ${L.sizesUsed.join('/')}pt; margins left ${L.margins.left}" right ${L.margins.right}" top ${L.margins.top}"; ${L.twoColumn ? 'TWO-COLUMN layout' : 'single column'}; ${Math.round(L.alignedShare * 100)}% of lines start on a consistent left edge; ${L.images} image(s).`
    : 'Layout could not be measured.';
  const prompt = `You are a senior technical recruiter reviewing a resume for "${targetRole}"${targetCompany ? ` at ${targetCompany}` : ''}.
An ATS engine already scored it ${report.score}/100 (keyword match ${report.keywords.matchRate}%). Do NOT produce a score.
Automated findings:
${failing || '- none'}
${layoutFacts}
Matched keywords: ${report.keywords.matched.map(m => m.name).join(', ') || 'none'}
Missing keywords: ${report.keywords.missing.slice(0, 12).map(m => m.name).join(', ') || 'none'}
${jobDescription ? `Job description:\n${jobDescription.slice(0, 3000)}\n` : ''}
Weakest bullet points:
${report.weakestBullets.map((b, i) => `${i + 1}. ${b}`).join('\n') || '(none detected)'}

Resume text:
${text.slice(0, 6000)}

Rules:
- Every point must reference something actually in this resume (quote project/company names). No generic advice.
- For formatting (fonts, alignment, margins, columns), use ONLY the measured layout facts above. Never claim a formatting problem the measurements don't show.
- bulletRewrites: rewrite up to 3 of the weakest bullets with an action verb + what + how + result. NEVER invent numbers; use placeholders like [X%] or [N users] where a metric is needed.
- missingSkills: only skills the job description/role clearly needs that the resume lacks (no duplicates of the missing keywords list above).
Return JSON ONLY:
{ "strengths": ["3-5 specific strengths"], "weaknesses": ["3-5 specific weaknesses"], "suggestions": ["4-6 concrete, prioritized fixes"], "bulletRewrites": [{ "original": "...", "improved": "..." }], "missingSkills": ["..."], "verdict": "2 sentences: shortlist likelihood for this role and the single most important fix" }`;
  const raw = await askAI(prompt, { temperature: 0.2, responseMimeType: 'application/json' });
  const data = parseJsonLoose(raw);

  // Keep only non-empty strings, at most n of them
  const arr = (v, n) => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string' && x.trim()).slice(0, n);
  return {
    strengths: arr(data.strengths, 6),
    weaknesses: arr(data.weaknesses, 6),
    suggestions: arr(data.suggestions, 8),
    bulletRewrites: (Array.isArray(data.bulletRewrites) ? data.bulletRewrites : [])
      .filter(b => b && b.original && b.improved).slice(0, 3)
      .map(b => ({ original: String(b.original), improved: String(b.improved) })),
    missingSkills: arr(data.missingSkills, 8),
    verdict: typeof data.verdict === 'string' ? data.verdict : '',
  };
}

// POST /api/resumes/analyze (multipart: resume PDF + targetRole, targetCompany, jobDescription)
router.post('/analyze', auth, upload.single('resume'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'PDF file required' });

  // Pull the text out of the PDF
  let text = '';
  let pages = null;
  try {
    const data = await pdfParse(req.file.buffer);
    text = data && data.text ? data.text : '';
    pages = data && data.numpages ? data.numpages : null;
  } catch {}

  if (!text || text.trim().length < 50) text = parsePdfFallback(req.file.buffer);
  if (!text || text.trim().length < 50) return res.status(400).json({ message: 'PDF has no readable text. If it is a scanned image, export it again as a text PDF.' });

  const targetCompany = String(req.body.targetCompany || '').trim().slice(0, 100);
  const targetRole = String(req.body.targetRole || '').trim().slice(0, 100) || 'Software Engineer';
  const jobDescription = String(req.body.jobDescription || '').trim().slice(0, 8000);

  // 1) Layout measured from the PDF itself (null if it can't be read)
  const layout = await readLayout(req.file.buffer);

  // 2) Deterministic ATS score: same resume + same target => same score, AI or not
  const report = analyzeResume({ text, pages, layout, jobDescription, targetRole });

  // 3) AI recruiter commentary on top (optional; falls back to rule-based feedback)
  let feedback;
  let aiUsed = false;
  try {
    feedback = await aiFeedback({ text: normalizeText(text), report, targetRole, targetCompany, jobDescription });
    if (!feedback.strengths.length && !feedback.suggestions.length) throw new Error('empty AI feedback');
    aiUsed = true;
  } catch {
    feedback = fallbackFeedback(report);
  }

  // Missing keywords from the ATS first, then extra ones the AI spotted (no duplicates)
  const missingSkills = [
    ...report.keywords.missing.map(m => m.name),
    ...(feedback.missingSkills || []).filter(s => !report.keywords.missing.some(m => m.name.toLowerCase() === s.toLowerCase()) && !report.detectedSkills.some(d => d.toLowerCase() === s.toLowerCase())),
  ].slice(0, 20);

  const result = {
    overallAtsScore: report.score,
    grade: report.grade,
    categories: report.categories,
    keywords: report.keywords,
    stats: report.stats,
    layout: report.layout,
    contact: report.contact,
    sectionsFound: report.sectionsFound,
    detectedSkills: report.detectedSkills,
    strengths: feedback.strengths,
    weaknesses: feedback.weaknesses,
    suggestions: feedback.suggestions,
    bulletRewrites: feedback.bulletRewrites,
    missingSkills,
    verdict: feedback.verdict,
    aiFeedback: aiUsed,
    targetRole,
    targetCompany,
    matchMode: report.keywords.mode,
  };

  // Save it so the user can see their history and progress
  const saved = await Resume.create({
    user: req.user.id,
    filename: req.file.originalname,
    parsedText: text.slice(0, 5000),
    atsScore: report.score,
    targetRole,
    targetCompany,
    jobDescription: jobDescription.slice(0, 4000),
    missingSkills,
    suggestions: result.suggestions,
    strengths: result.strengths,
    weaknesses: result.weaknesses,
    verdict: result.verdict,
    breakdown: { grade: report.grade, categories: report.categories, keywords: report.keywords, stats: report.stats, layout: report.layout, bulletRewrites: result.bulletRewrites, engineVersion: report.engineVersion },
    aiFeedback: aiUsed,
  });

  res.json({ ...result, id: saved._id });
});

// GET /api/resumes/diff -> score progress from the first upload to the latest
router.get('/diff', auth, async (req, res) => {
  const list = await Resume.find({ user: req.user.id }).sort({ createdAt: 1 });
  if (!list.length) return res.json({ timeline: [], versions_count: 0 });

  const first = list[0];
  const last = list[list.length - 1];
  const firstSet = new Set(first.missingSkills || []);
  const lastSet = new Set(last.missingSkills || []);
  const resolved = [...firstSet].filter(s => !lastSet.has(s));

  res.json({
    versions_count: list.length,
    earliest_score: first.atsScore,
    latest_score: last.atsScore,
    score_delta: last.atsScore - first.atsScore,
    resolved_skills: resolved,
    timeline: list.map(r => ({
      id: r._id,
      filename: r.filename,
      ats_score: r.atsScore,
      target_role: r.targetRole,
      created_at: r.createdAt
    }))
  });
});

// GET /api/resumes/:id -> re-open a saved report from version history
router.get('/:id', auth, async (req, res) => {
  const r = await Resume.findOne({ _id: req.params.id, user: req.user.id }).lean();
  if (!r) return res.status(404).json({ message: 'Resume not found' });
  const b = r.breakdown || {};
  res.json({
    id: r._id,
    filename: r.filename,
    createdAt: r.createdAt,
    overallAtsScore: r.atsScore,
    grade: b.grade,
    categories: b.categories || [],
    keywords: b.keywords || null,
    stats: b.stats || null,
    layout: b.layout || null,
    bulletRewrites: b.bulletRewrites || [],
    strengths: r.strengths,
    weaknesses: r.weaknesses,
    suggestions: r.suggestions,
    missingSkills: r.missingSkills,
    verdict: r.verdict,
    aiFeedback: r.aiFeedback,
    targetRole: r.targetRole,
    targetCompany: r.targetCompany,
    matchMode: b.keywords?.mode,
  });
});

// DELETE /api/resumes/:id
router.delete('/:id', auth, async (req, res) => {
  const result = await Resume.deleteOne({ _id: req.params.id, user: req.user.id });
  if (!result.deletedCount) return res.status(404).json({ message: 'Resume not found' });
  res.json({ success: true });
});

module.exports = router;
