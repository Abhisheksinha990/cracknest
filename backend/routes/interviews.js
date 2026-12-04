// Mock interview routes.
// Flow: the frontend asks for one question at a time (/question), sends each answer
// for grading (/evaluate-answer), asks for a final report (/evaluate-interview),
// then stores the whole session (/save).
// Every AI call has a non-AI fallback, so the interview keeps working if Gemini is down.
const express = require('express');
const auth = require('../middleware/auth');
const Interview = require('../models/Interview');
const { parseJsonLoose } = require('../services/gemini');
const { askAI } = require('../services/ai'); // Groq first, Gemini as backup
const { CATEGORIES, PLANS, DIFFICULTY, BEHAVIORAL_THEMES, companyStyle, categoryFor, fallbackQuestion, pickRoleBank } = require('../services/interview/plan');

const router = express.Router();

// Skipped questions count as 0 so skipping cannot inflate the overall score
function averageScore(list) {
  if (!list || !list.length) return 0;
  const total = list.reduce((s, q) => s + (q.skipped ? 0 : (Number(q.score) || 0)), 0);
  return Math.round((total / list.length) * 10) / 10;
}

// POST /api/interviews/question -> the next question for this session
router.post('/question', auth, async (req, res) => {
  const { company, role, experienceLevel, interviewType, isStressMode, resumeText, history, focus } = req.body;
  if (!company || !role) return res.status(400).json({ message: 'Company and role are required' });
  const past = Array.isArray(history) ? history.slice(0, 10) : [];
  const num = past.length + 1;
  const level = DIFFICULTY[experienceLevel] ? experienceLevel : 'Fresher';
  const type = PLANS[interviewType] ? interviewType : 'Mixed';
  let category = categoryFor(type, num); // e.g. intro, technical, behavioral...
  // Focused practice (from the Weak Spots page): only ask the chosen question types, in turn
  const focusList = (Array.isArray(focus) ? focus : []).filter(c => CATEGORIES[c]);
  if (focusList.length) category = focusList[(num - 1) % focusList.length];
  const bank = pickRoleBank(role);

  // Adapt difficulty to how the previous answer went
  const last = past[past.length - 1];
  let adapt = '';
  if (last && !last.skipped && Number(last.score) <= 4) adapt = 'The candidate struggled on the previous question. Ask a slightly easier question in this category, or a pointed follow-up that gives them a chance to recover.';
  else if (last && !last.skipped && Number(last.score) >= 8) adapt = 'The candidate answered the previous question very well. Raise the difficulty a notch.';
  else if (last && last.skipped) adapt = 'The candidate skipped the previous question. Keep this one approachable.';

  // Rotate behavioral themes so we don't ask "tell me about a time..." on the same topic twice
  const behavioralUsed = past.filter(h => /time you|tell me about a time/i.test(h.question || '')).length;
  const theme = category === 'behavioral' ? BEHAVIORAL_THEMES[(behavioralUsed + num) % BEHAVIORAL_THEMES.length] : null;

  const prompt = `You are a ${isStressMode ? 'tough, skeptical' : 'professional, friendly'} senior interviewer at ${company}, interviewing a candidate for "${role}" (${level}).
Company interview style: ${companyStyle(company)}
Difficulty: ${DIFFICULTY[level]}
Core skills for this role: ${bank.core.join(', ')}.
${resumeText ? `Candidate resume (use real project/company names from it when relevant):\n${String(resumeText).slice(0, 2500)}\n` : 'No resume provided: ask the candidate to pick a project if needed.\n'}
This is question ${num} of 5. Category for this question: ${CATEGORIES[category].label}. ${theme ? `Theme: ${theme}.` : ''}
${past.length ? 'Conversation so far:\n' + past.map((h, i) => `Q${i + 1}: ${h.question}\nA: ${h.skipped ? '(skipped)' : String(h.answer || '').slice(0, 600)}${h.skipped ? '' : ` [scored ${h.score}/10]`}`).join('\n') : ''}
${adapt}
${isStressMode ? 'Stress mode: be direct and challenge assumptions, but stay professional.' : ''}

Rules:
- Ask exactly ONE question a real interviewer at ${company} would ask for this category. No multi-part lists of 3+ sub-questions.
- Must be answerable verbally in 1-3 minutes (for coding: ask for the approach and complexity, not full code).
- Do not repeat or rephrase any earlier question. Do not include the answer or hints.
- Under 60 words.
Return JSON ONLY: { "question": "..." }`;

  try {
    const raw = await askAI(prompt, { temperature: 0.7, responseMimeType: 'application/json' });
    const q = String(parseJsonLoose(raw).question || '').trim();
    if (q.length < 10) throw new Error('empty question');
    res.json({ question: q, category, categoryLabel: CATEGORIES[category].label, focus: CATEGORIES[category].focus });
  } catch {
    // AI failed: use a pre-written question instead
    if (category === 'project' && !resumeText && num === 1) category = 'intro';
    res.json({
      question: fallbackQuestion({ company, role, category, num, asked: past.map(h => h.question) }),
      category, categoryLabel: CATEGORIES[category].label, focus: CATEGORIES[category].focus, fallback: true,
    });
  }
});

// Answers this short cannot be strong, whatever the AI says
function lengthCap(answer) {
  const wc = String(answer || '').trim().split(/\s+/).filter(Boolean).length;
  if (wc < 8) return 2;
  if (wc < 20) return 5;
  return 10;
}

// POST /api/interviews/evaluate-answer -> score (0-10), rubric and feedback for one answer
router.post('/evaluate-answer', auth, async (req, res) => {
  const { question, answer, company, role, experienceLevel, category } = req.body;
  if (!question || !answer || !String(answer).trim()) return res.status(400).json({ message: 'Question and answer are required' });
  const cat = CATEGORIES[category] ? category : null;
  const level = DIFFICULTY[experienceLevel] ? experienceLevel : 'Fresher';
  const prompt = `You are a strict but fair interviewer at ${company || 'a top company'} grading a "${role || 'Software Engineer'}" candidate (${level}).
Question${cat ? ` (${CATEGORIES[cat].label})` : ''}: "${String(question).slice(0, 600)}"
${cat ? `What a good answer shows: ${CATEGORIES[cat].focus}` : ''}
Candidate's answer: "${String(answer).slice(0, 3000)}"

Grade on four dimensions, each 0-10:
- relevance: does it answer what was asked?
- depth: technical accuracy and depth (or insight for behavioural questions)
- structure: clear, logical, concise (STAR for behavioural)
- evidence: concrete examples, numbers, specifics from their own experience
Calibration for the overall score (0-10): 0-2 blank/off-topic/wrong; 3-4 vague or generic, major gaps; 5-6 acceptable but shallow; 7-8 strong and specific with minor gaps; 9-10 exceptional, would clearly pass this round. Judge for a ${level} candidate. Do not reward length alone.
Return JSON ONLY:
{ "score": <0-10 integer>, "rubric": { "relevance": n, "depth": n, "structure": n, "evidence": n }, "feedback": "2-3 sentences quoting what they said: what worked and what was missing", "improvement": "the single most valuable change to their answer", "modelAnswer": "a concise strong answer outline (3-5 bullet-style sentences) for this question at ${level} level" }`;

  try {
    const raw = await askAI(prompt, { temperature: 0.1, responseMimeType: 'application/json' });
    const data = parseJsonLoose(raw);
    const clamp = n => Math.max(0, Math.min(10, Math.round(Number(n) || 0)));
    const rubric = data.rubric && typeof data.rubric === 'object'
      ? { relevance: clamp(data.rubric.relevance), depth: clamp(data.rubric.depth), structure: clamp(data.rubric.structure), evidence: clamp(data.rubric.evidence) }
      : null;
    const score = Math.min(clamp(data.score), lengthCap(answer)); // a 5-word answer can't get 9/10
    res.json({ score, rubric, feedback: String(data.feedback || ''), improvement: String(data.improvement || ''), modelAnswer: String(data.modelAnswer || '') });
  } catch {
    // AI failed: give a rough estimate from length, numbers, reasoning words and topic overlap
    const text = String(answer).trim();
    const words = text.split(/\s+/).filter(Boolean).length;
    const qWords = new Set(String(question).toLowerCase().match(/[a-z]{5,}/g) || []);
    const overlap = (text.toLowerCase().match(/[a-z]{5,}/g) || []).filter(w => qWords.has(w)).length;
    let est = words >= 60 ? 6 : words >= 30 ? 5 : words >= 12 ? 4 : 2;
    if (/\d/.test(text)) est += 1;               // concrete numbers
    if (/because|so that|therefore|trade-?off|instead/i.test(text)) est += 1; // reasoning
    if (overlap === 0 && words > 10) est -= 2;    // likely off-topic
    res.json({
      score: Math.max(0, Math.min(lengthCap(answer), est, 8)),
      rubric: null,
      feedback: 'The AI evaluator is temporarily unavailable, so this is an estimate based on length, specifics and reasoning in your answer.',
      improvement: 'Structure your answer (situation/approach, what you did, result) and back it with concrete examples and numbers.',
      modelAnswer: '',
      estimated: true
    });
  }
});

// POST /api/interviews/evaluate-interview -> final report for the whole session
router.post('/evaluate-interview', auth, async (req, res) => {
  const { company, role, experienceLevel, sessionQA } = req.body;
  if (!sessionQA || !sessionQA.length) return res.status(400).json({ message: 'Session data required' });

  const answered = sessionQA.filter(q => !q.skipped);
  const avg = averageScore(sessionQA);
  // The verdict follows the scores, so the AI cannot say "Hire" for a 4/10 interview
  const verdict = avg >= 8 ? 'Strong Hire' : avg >= 6.5 ? 'Hire' : avg >= 4.5 ? 'Needs Practice' : 'Strong No Hire';
  const qa = sessionQA.map((q, i) => q.skipped
    ? `Q${i + 1}: ${q.question}\nA: (skipped, 0/10)`
    : `Q${i + 1}${q.category && CATEGORIES[q.category] ? ` [${CATEGORIES[q.category].label}]` : ''}: ${q.question}\nA: ${String(q.answer).slice(0, 800)} (${q.score}/10)`).join('\n');
  const prompt = `Lead panel chair at ${company} evaluating ${role} (${experienceLevel || 'Fresher'}).\nAverage score: ${avg}/10.\nTranscript:\n${qa}\nVerdict already decided from the scores: ${verdict}. Every strength/area must cite a specific question or answer. Next steps must be concrete (exact topics, practice type, resources), not generic.\nReturn JSON ONLY:\n{ "estimatedLevel": "L3 / Junior SDE"|"L4 / Mid-level SDE", "strengths": ["2-4 items"], "areasToImprove": ["2-4 items"], "recommendedNextSteps": ["3-5 items"] }`;

  try {
    const raw = await askAI(prompt, { temperature: 0.2, responseMimeType: 'application/json' });
    const data = parseJsonLoose(raw);
    const list = v => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string' && x.trim()).slice(0, 6);
    res.json({
      overallRating: avg,
      hiringRecommendation: verdict,
      estimatedLevel: data.estimatedLevel || (avg >= 8 ? 'L4 / Mid-level SDE' : 'L3 / Junior SDE'),
      strengths: list(data.strengths),
      areasToImprove: list(data.areasToImprove),
      recommendedNextSteps: list(data.recommendedNextSteps)
    });
  } catch {
    // AI failed: build the report from the per-question scores
    res.json({
      overallRating: avg,
      hiringRecommendation: verdict,
      estimatedLevel: avg >= 8 ? 'L4 / Mid-level SDE' : 'L3 / Junior SDE',
      strengths: answered.filter(q => Number(q.score) >= 7).map(q => `Solid answer: "${String(q.question).slice(0, 80)}"`),
      areasToImprove: answered.filter(q => Number(q.score) < 7).map(q => `Revisit: "${String(q.question).slice(0, 80)}"`),
      recommendedNextSteps: ['Review the per-question feedback below', 'Retake the interview once the AI evaluator is available for a detailed report'],
      estimated: true
    });
  }
});

// POST /api/interviews/save -> store a finished interview
router.post('/save', auth, async (req, res) => {
  if (!req.body.company || !req.body.role) return res.status(400).json({ message: 'Company and role are required' });
  const { company, role, experienceLevel, interviewType, isStressMode, score, feedback, recommendation, strengths, weaknesses, nextSteps, questions } = req.body;
  // Recompute the score on the server instead of trusting the one the browser sent
  const finalScore = (questions && questions.length) ? averageScore(questions) : (Number(score) || 0);

  const interview = await Interview.create({
    user: req.user.id,
    company, role,
    experienceLevel: experienceLevel || 'Fresher',
    interviewType: interviewType || 'Mixed',
    isStressMode: !!isStressMode,
    score: finalScore,
    feedback: feedback || '',
    recommendation: recommendation || '',
    strengths: strengths || [],
    weaknesses: weaknesses || [],
    nextSteps: nextSteps || [],
    questions: (questions || []).map(q => ({
      question: q.question || '',
      answer: q.answer || '',
      score: q.score || 0,
      feedback: q.feedback || '',
      improvement: q.improvement || '',
      skipped: !!q.skipped,
      category: String(q.category || '').slice(0, 30),
      modelAnswer: String(q.modelAnswer || '').slice(0, 2000),
      rubric: q.rubric && typeof q.rubric === 'object' ? q.rubric : undefined,
      timeTaken: Math.max(0, Math.min(Number(q.timeTaken) || 0, 3600)) // seconds spent answering
    }))
  });

  res.json({ id: interview._id, success: true });
});

// GET /api/interviews/history -> the user's last 50 interviews
router.get('/history', auth, async (req, res) => {
  const list = await Interview.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({
    interviews: list.map(item => ({
      id: item._id,
      company: item.company,
      role: item.role,
      experienceLevel: item.experienceLevel,
      interviewType: item.interviewType,
      isStressMode: item.isStressMode,
      score: item.score,
      feedback: item.feedback,
      recommendation: item.recommendation,
      strengths: item.strengths,
      weaknesses: item.weaknesses,
      nextSteps: item.nextSteps,
      questions: item.questions,
      createdAt: item.createdAt
    }))
  });
});

// GET /api/interviews/adaptive-config -> suggested difficulty from the last 5 interviews
router.get('/adaptive-config', auth, async (req, res) => {
  const list = await Interview.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(5).lean();
  if (!list.length) return res.json({ difficulty: 'medium', avgScore: null });
  const avg = list.reduce((s, iv) => s + (iv.score || 0), 0) / list.length;
  res.json({ difficulty: avg >= 8 ? 'hard' : avg >= 5 ? 'medium' : 'easy', avgScore: Math.round(avg * 10) / 10 });
});

// DELETE /api/interviews/:id
router.delete('/:id', auth, async (req, res) => {
  const result = await Interview.deleteOne({ _id: req.params.id, user: req.user.id });
  if (!result.deletedCount) return res.status(404).json({ message: 'Interview not found' });
  res.json({ success: true });
});

module.exports = router;
