// Mock Interview page. Three phases:
//   setup     -> pick company, role, level and type
//   interview -> chat: AI asks 5 questions, each answer is scored right away
//   results   -> final report, saved to the user's history
// All AI work happens on the backend (see backend/routes/interviews.js).
import React, { useState, useEffect, useRef } from 'react';
import { useKeptState } from '../hooks/useKeptState';
import { useSpeechToText } from '../hooks/useSpeechToText';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { useSearchParams } from 'react-router-dom';
import {
  Building2, Briefcase, Play, Send, CheckCircle, ShieldAlert,
  History, RotateCcw, AlertTriangle, MessageSquare,
  ChevronDown, ChevronUp, X, Trash2, Loader2, SkipForward, RefreshCw, Lightbulb,
  Download, Timer, Target, Mic, Square, Volume2, VolumeX
} from 'lucide-react';
import api from '../services/api';
import { printReport } from '../utils/printReport';

const EXPERIENCE_LEVELS = ['Fresher', '1-3 yrs', '3+ yrs'];
const INTERVIEW_TYPES = ['Mixed', 'Technical', 'HR/Behavioral'];
const TOTAL_QUESTIONS = 5;
const ANSWER_TARGET_SECONDS = 120; // real interviewers expect answers in about 1-2 minutes

// Question types the backend understands, for focused practice from the Weak Spots page
const FOCUS_LABELS = {
  intro: 'Introduction', project: 'Project Deep-Dive', fundamentals: 'Core Concepts', problem: 'Problem Solving',
  design: 'Design', scenario: 'Real-World Scenario', behavioral: 'Behavioural', company: 'Company Fit',
};

// 95 -> "1:35"
const formatTime = secs => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

// Live "time on this answer" pill. Turns amber after the 2-minute target.
function AnswerTimer({ startedAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const secs = Math.max(0, Math.floor((now - startedAt) / 1000));
  const over = secs > ANSWER_TARGET_SECONDS;
  return (
    <span
      className={`flex items-center gap-1 font-mono font-semibold ${over ? 'text-amber-400' : 'text-zinc-400'}`}
      title={over ? 'Over 2 minutes: real interviewers expect answers in 1-2 minutes. Wrap up with your result.' : 'Aim to answer within 2 minutes'}
    >
      <Timer size={13} /> {formatTime(secs)} / {formatTime(ANSWER_TARGET_SECONDS)}
      {over && <span className="font-sans font-medium hidden sm:inline">· wrap up</span>}
    </span>
  );
}

const RUBRIC_LABELS = { relevance: 'Relevance', depth: 'Depth', structure: 'Structure', evidence: 'Evidence' };

// Green for good scores, amber for OK, red for weak
function scoreColor(score) {
  return score >= 7 ? 'text-[#00B386]' : score >= 5 ? 'text-amber-400' : 'text-red-400';
}

// Four small bars: relevance, depth, structure, evidence (each out of 10)
function RubricBars({ rubric }) {
  if (!rubric) return null;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" aria-label="Rubric scores">
      {Object.entries(RUBRIC_LABELS).map(([k, label]) => {
        const v = Number(rubric[k]) || 0;
        return (
          <div key={k}>
            <div className="flex justify-between text-[10px] text-zinc-400 mb-1"><span>{label}</span><span className="font-bold">{v}/10</span></div>
            <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
              <div className={`h-full rounded-full ${v >= 7 ? 'bg-[#00B386]' : v >= 5 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${v * 10}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Collapsible "what a strong answer looks like"
function ModelAnswer({ text }) {
  if (!text) return null;
  return (
    <details className="bg-zinc-900/60 border border-zinc-800 rounded-lg">
      <summary className="cursor-pointer select-none px-3 py-2 text-[11px] font-semibold text-[#33bb9a]">
        <Lightbulb size={12} className="inline mr-1 -mt-0.5" /> Show a strong sample answer
      </summary>
      <p className="px-3 pb-3 text-zinc-300 whitespace-pre-wrap leading-relaxed">{text}</p>
    </details>
  );
}

// Circular progress ring showing a score
function ScoreRing({ score, max = 10, size = 96, color = '#00B386' }) {
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(1, Math.max(0, score / max));
  const dash = circ * pct;
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#27272a" strokeWidth={8} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={color} strokeWidth={8}
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 1s ease' }}
      />
    </svg>
  );
}

// An on/off setting remembered in this browser (localStorage)
function useStoredToggle(key, defaultValue) {
  const [value, setValue] = useState(() => {
    const saved = localStorage.getItem(key);
    return saved === null ? defaultValue : saved === 'true';
  });
  const set = v => { setValue(v); localStorage.setItem(key, String(v)); };
  return [value, set];
}

export default function MockInterview() {
  const [phase, setPhase] = useKeptState('interview.phase', 'setup');
  const [showHistory, setShowHistory] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [adaptiveConfig, setAdaptiveConfig] = useState(null);

  // Setup form (company/role can come from the URL, e.g. from the Roadmap page)
  const [searchParams] = useSearchParams();
  const [company, setCompany] = useKeptState('interview.company', () => searchParams.get('company') || '');
  const [role, setRole] = useKeptState('interview.role', () => searchParams.get('role') || '');
  const [experienceLevel, setExperienceLevel] = useKeptState('interview.experienceLevel', 'Fresher');
  const [interviewType, setInterviewType] = useKeptState('interview.interviewType', 'Mixed');
  const [isStressMode, setIsStressMode] = useKeptState('interview.isStressMode', false);
  // Focused practice: ?focus=intro,design from the Weak Spots page -> only these question types
  const [focusAreas, setFocusAreas] = useKeptState('interview.focusAreas', () =>
    (searchParams.get('focus') || '').split(',').filter(c => FOCUS_LABELS[c]));
  // A link like /interviews?company=X (from Roadmap or Weak Spots) starts a new setup
  // with those values, but never interrupts an interview that is already running.
  useEffect(() => {
    if (phase !== 'setup') return;
    const qCompany = searchParams.get('company');
    const qRole = searchParams.get('role');
    const qFocus = searchParams.get('focus');
    if (qCompany) setCompany(qCompany);
    if (qRole) setRole(qRole);
    if (qFocus !== null) setFocusAreas(qFocus.split(',').filter(c => FOCUS_LABELS[c]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const [resumeText, setResumeText] = useState('');
  const [resumeFilename, setResumeFilename] = useState('');
  const [errorMsg, setErrorMsg] = useKeptState('interview.errorMsg', '');

  // Live interview state
  const [messages, setMessages] = useKeptState('interview.messages', []); // chat bubbles
  const [input, setInput] = useKeptState('interview.input', '');
  const [loading, setLoading] = useKeptState('interview.loading', false);
  const [loadingText, setLoadingText] = useKeptState('interview.loadingText', '');
  const [currentQuestion, setCurrentQuestion] = useKeptState('interview.currentQuestion', '');
  const [currentMeta, setCurrentMeta] = useKeptState('interview.currentMeta', null); // { category, categoryLabel, focus }
  const [questionStartedAt, setQuestionStartedAt] = useKeptState('interview.questionStartedAt', null); // for the answer timer
  const [sessionQA, setSessionQA] = useKeptState('interview.sessionQA', []); // answered questions with scores
  const [finalReport, setFinalReport] = useKeptState('interview.finalReport', null);
  const [saveStatus, setSaveStatus] = useKeptState('interview.saveStatus', 'idle'); // idle | saving | saved | error
  // What to retry if the last AI call failed: { type: 'question' } or { type: 'finish', qa }
  const [pendingRetry, setPendingRetry] = useKeptState('interview.pendingRetry', null);

  const messagesEndRef = useRef(null);

  // ---- Voice ----
  // speech: the candidate answers by speaking (speech -> text in the answer box)
  // voice:  the interviewer reads each question aloud (text -> speech)
  // They take turns: the mic is never on while the interviewer is talking.
  const speech = useSpeechToText();
  const voice = useSpeechSynthesis();
  const [voiceOn, setVoiceOn] = useStoredToggle('cn.interviewerVoice', true);
  const [autoMic, setAutoMic] = useStoredToggle('cn.autoMic', true);
  // Last question read aloud, so coming back to this page doesn't repeat it
  const [spokenQuestion, setSpokenQuestion] = useKeptState('interview.spokenQuestion', '');
  const inputRef = useRef(input);
  inputRef.current = input;

  function startListening() {
    voice.stop(); // pressing Speak interrupts the interviewer
    speech.start(inputRef.current, setInput);
  }

  function toggleSpeech() {
    if (speech.listening) speech.stop();
    else startListening();
  }

  // Read a question aloud; in auto-mic mode, start listening when it finishes
  function askAloud(text, { thenListen = autoMic } = {}) {
    speech.stop();
    voice.speak(text, {
      onEnd: () => { if (thenListen && speech.supported) speech.start(inputRef.current, setInput); },
    });
  }

  // Each new question: read it out. When answered or skipped: stop voice and mic.
  useEffect(() => {
    if (!currentQuestion) {
      speech.stop();
      voice.stop();
      return;
    }
    if (voiceOn && voice.supported && currentQuestion !== spokenQuestion) {
      setSpokenQuestion(currentQuestion);
      askAloud(currentQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion]);

  function toggleVoice() {
    if (voiceOn) voice.stop();
    setVoiceOn(!voiceOn);
  }

  // Keep the chat scrolled to the newest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // On load: get suggested difficulty, and the latest resume so questions can mention its projects
  useEffect(() => {
    api.get('/interviews/adaptive-config')
      .then(res => setAdaptiveConfig(res))
      .catch(() => {});

    api.get('/resumes/latest')
      .then(res => {
        if (res.resume) {
          setResumeText(res.resume.parsedText || '');
          setResumeFilename(res.resume.filename || '');
        }
      })
      .catch(() => {});
  }, []);

  // ---- Past interviews panel ----
  async function loadHistory() {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const res = await api.get('/interviews/history');
      setHistoryList(res.interviews || []);
    } catch (err) {
      setHistoryError(err.message || 'Could not load interview history.');
    } finally {
      setHistoryLoading(false);
    }
  }

  function handleOpenHistory() {
    setShowHistory(true);
    loadHistory();
  }

  async function handleDeleteInterview(id) {
    if (!window.confirm('Delete this interview record? This cannot be undone.')) return;
    try {
      await api.delete(`/interviews/${id}`);
      setHistoryList(prev => prev.filter(item => item.id !== id));
    } catch (err) {
      setHistoryError(err.message || 'Could not delete interview.');
    }
  }

  // ---- Interview flow ----

  // Settings sent with every request in this session
  const sessionConfig = () => ({
    company: company.trim(),
    role: role.trim(),
    experienceLevel,
    interviewType,
    isStressMode,
    focus: focusAreas
  });

  // Ask the backend for the next question (history = answers so far)
  async function fetchNextQuestion(history) {
    setLoading(true);
    setLoadingText(history.length ? 'Preparing next question...' : 'Preparing your first question...');
    setErrorMsg('');
    try {
      const res = await api.post('/interviews/question', { ...sessionConfig(), resumeText, history });
      const meta = { category: res.category || '', categoryLabel: res.categoryLabel || '', focus: res.focus || '' };
      setCurrentQuestion(res.question);
      setCurrentMeta(meta);
      setQuestionStartedAt(Date.now());
      setMessages(prev => [...prev, { role: 'model', text: res.question, ...meta }]);
      setPendingRetry(null);
    } catch (err) {
      setErrorMsg(err.message || 'AI service unavailable');
      setPendingRetry({ type: 'question' });
    } finally {
      setLoading(false);
    }
  }

  // After the last answer: get the final report, show it, then save the interview
  async function finishInterview(qaList) {
    setLoading(true);
    setLoadingText('Generating your evaluation report...');
    setErrorMsg('');
    let reportRes;
    try {
      reportRes = await api.post('/interviews/evaluate-interview', { ...sessionConfig(), sessionQA: qaList });
    } catch (err) {
      setErrorMsg(err.message || 'Could not generate the report');
      setPendingRetry({ type: 'finish', qa: qaList });
      setLoading(false);
      return;
    }
    setPendingRetry(null);

    const report = {
      overallRating: reportRes.overallRating,
      hiringRecommendation: reportRes.hiringRecommendation,
      estimatedLevel: reportRes.estimatedLevel,
      strengths: reportRes.strengths || [],
      areasToImprove: reportRes.areasToImprove || [],
      recommendedNextSteps: reportRes.recommendedNextSteps || [],
      estimated: !!reportRes.estimated,
      questionBreakdown: qaList.map((qa, i) => ({
        questionNumber: i + 1,
        question: qa.question,
        skipped: qa.skipped,
        answerSummary: qa.skipped ? 'Skipped' : qa.answer.slice(0, 140) + (qa.answer.length > 140 ? '...' : ''),
        score: qa.score,
        feedback: qa.feedback,
        improvement: qa.improvement,
        categoryLabel: qa.categoryLabel,
        rubric: qa.rubric,
        modelAnswer: qa.modelAnswer,
        timeTaken: qa.timeTaken || 0
      }))
    };

    setFinalReport(report);
    setPhase('results');
    setLoading(false);

    // Save in the background; the report is already on screen
    setSaveStatus('saving');
    try {
      await api.post('/interviews/save', {
        ...sessionConfig(),
        score: report.overallRating,
        feedback: (report.recommendedNextSteps || []).join(' '),
        recommendation: report.hiringRecommendation,
        strengths: report.strengths,
        weaknesses: report.areasToImprove,
        nextSteps: report.recommendedNextSteps,
        questions: qaList.map(q => ({
          question: q.question,
          answer: q.answer,
          score: q.score,
          feedback: q.feedback,
          improvement: q.improvement,
          skipped: !!q.skipped,
          category: q.category || '',
          modelAnswer: q.modelAnswer || '',
          rubric: q.rubric || undefined,
          timeTaken: q.timeTaken || 0
        }))
      });
      setSaveStatus('saved');
      api.get('/interviews/adaptive-config').then(setAdaptiveConfig).catch(() => {});
    } catch {
      setSaveStatus('error');
    }
  }

  // Record an answer, then either ask the next question or finish
  async function advance(qaItem) {
    const updatedQA = [...sessionQA, qaItem];
    setSessionQA(updatedQA);
    if (updatedQA.length >= TOTAL_QUESTIONS) {
      await finishInterview(updatedQA);
    } else {
      await fetchNextQuestion(updatedQA);
    }
  }

  async function startInterview() {
    if (!company.trim() || !role.trim()) return;
    setErrorMsg('');
    setPhase('interview');
    setMessages([]);
    setCurrentQuestion('');
    setCurrentMeta(null);
    setSessionQA([]);
    setFinalReport(null);
    setSaveStatus('idle');
    setPendingRetry(null);
    setInput('');
    await fetchNextQuestion([]);
  }

  // User sends an answer: get it scored, show feedback, move on
  async function handleSend(e) {
    if (e) e.preventDefault();
    const userText = input.trim();
    if (!userText || loading || !currentQuestion) return;
    speech.stop();
    const timeTaken = questionStartedAt ? Math.round((Date.now() - questionStartedAt) / 1000) : 0;
    setErrorMsg('');
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    setLoading(true);
    setLoadingText('Evaluating your answer...');

    let evalRes;
    try {
      evalRes = await api.post('/interviews/evaluate-answer', {
        question: currentQuestion,
        answer: userText,
        company,
        role,
        experienceLevel,
        category: currentMeta?.category
      });
    } catch (err) {
      // Keep the answer so the user can resend it; remove the optimistic bubble
      setMessages(prev => prev.slice(0, -1));
      setErrorMsg(err.message || 'AI service unavailable. Please try again.');
      setLoading(false);
      return;
    }

    setInput('');
    const question = currentQuestion;
    const meta = currentMeta || {};
    setCurrentQuestion('');
    setMessages(prev => [...prev, { role: 'feedback', score: evalRes.score, text: evalRes.feedback, estimated: !!evalRes.estimated }]);
    await advance({
      question,
      answer: userText,
      score: evalRes.score,
      feedback: evalRes.feedback,
      improvement: evalRes.improvement,
      rubric: evalRes.rubric || null,
      modelAnswer: evalRes.modelAnswer || '',
      category: meta.category,
      categoryLabel: meta.categoryLabel,
      timeTaken,
      skipped: false
    });
  }

  // Skipped questions score 0
  async function handleSkip() {
    if (loading || !currentQuestion) return;
    const question = currentQuestion;
    const meta = currentMeta || {};
    setCurrentQuestion('');
    setMessages(prev => [...prev, { role: 'user', text: '(Skipped this question)', skipped: true }]);
    await advance({ question, answer: '', score: 0, feedback: 'Question was skipped.', improvement: '', skipped: true, category: meta.category, categoryLabel: meta.categoryLabel });
  }

  // Retry whichever AI call failed last
  function handleRetry() {
    if (!pendingRetry) return;
    if (pendingRetry.type === 'finish') finishInterview(pendingRetry.qa);
    else fetchNextQuestion(sessionQA);
  }

  // Enter sends, Shift+Enter adds a new line
  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const questionNumber = Math.min(sessionQA.length + 1, TOTAL_QUESTIONS);

  return (
    <div className="w-full min-h-screen bg-zinc-950 flex flex-col pt-20 text-zinc-100 relative font-sans">
      
      <div className="h-16 border-b border-zinc-800/80 bg-zinc-950/90 px-4 md:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <h1 className="text-lg md:text-xl font-semibold text-white">Mock interview</h1>
          {isStressMode && (
            <span className="px-2 py-0.5 bg-red-500/10 text-red-400 text-[10px] font-bold uppercase rounded-full border border-red-500/20 flex items-center gap-1">
              <ShieldAlert size={11} /> Stress
            </span>
          )}
          {adaptiveConfig?.difficulty && (
            <span className="px-2 py-0.5 bg-[#00B386]/10 text-[#00B386] text-[10px] font-bold uppercase rounded-full border border-[#00B386]/20">
              Adaptive: {adaptiveConfig.difficulty}
            </span>
          )}
        </div>

        <button
          onClick={handleOpenHistory}
          className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800/60 hover:bg-zinc-700/60 border border-zinc-700/50 rounded-lg text-xs text-zinc-300 hover:text-white transition-all cursor-pointer"
        >
          <History size={14} /> <span>History</span>
        </button>
      </div>

      
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 flex flex-col">
        {/* ===== Phase 1: setup form ===== */}
        {phase === 'setup' && (
          <div className="my-auto bg-zinc-900 border border-zinc-800 rounded-xl p-6 md:p-8 space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Set up your interview</h2>
              <p className="text-zinc-400 text-sm max-w-md">
                Tell us the company, role and level. Questions are written for that combination.
              </p>
              {resumeFilename && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 text-xs">
                  <CheckCircle size={12} />
                  <span>Resume Attached: {resumeFilename}</span>
                </div>
              )}
              {errorMsg && (
                <div className="p-3 bg-red-950/40 border border-red-500/40 rounded-xl text-red-300 text-xs">
                  {errorMsg}
                </div>
              )}
              {focusAreas.length > 0 && (
                <div className="flex items-center justify-center gap-2 flex-wrap text-xs">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400">
                    <Target size={12} /> Focused practice: {focusAreas.map(f => FOCUS_LABELS[f]).join(', ')}
                  </span>
                  <button type="button" onClick={() => setFocusAreas([])} className="text-zinc-500 hover:text-white underline cursor-pointer">
                    Use a normal interview
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">Target Company *</label>
                <div className="relative flex items-center">
                  <Building2 size={18} className="absolute left-3.5 text-zinc-500 pointer-events-none" />
                  <input
                    type="text"
                    value={company}
                    onChange={e => setCompany(e.target.value)}
                    placeholder="Enter company"
                    className="w-full pl-10 pr-3 py-3 bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#00B386]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">Target Role *</label>
                <div className="relative flex items-center">
                  <Briefcase size={18} className="absolute left-3.5 text-zinc-500 pointer-events-none" />
                  <input
                    type="text"
                    value={role}
                    onChange={e => setRole(e.target.value)}
                    placeholder="Enter job role"
                    className="w-full pl-10 pr-3 py-3 bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#00B386]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">Experience Level</label>
                <div className="grid grid-cols-3 gap-2">
                  {EXPERIENCE_LEVELS.map(lvl => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setExperienceLevel(lvl)}
                      className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                        experienceLevel === lvl
                          ? 'bg-[#00B386] border-[#00B386] text-white shadow-md'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">Interview Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {INTERVIEW_TYPES.map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setInterviewType(type)}
                      className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                        interviewType === type
                          ? 'bg-[#00B386] border-[#00B386] text-white shadow-md'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            
            <div className="pt-2 flex items-center justify-between p-4 bg-zinc-950/70 border border-zinc-800 rounded-2xl">
              <div>
                <span className="text-sm font-bold text-white flex items-center gap-1.5">
                  <ShieldAlert size={16} className="text-red-400" /> FAANG Stress Mode
                </span>
                <p className="text-xs text-zinc-400 mt-0.5">High-intensity grilling, tighter time bounds, demanding edge-case queries.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsStressMode(!isStressMode)}
                className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                  isStressMode ? 'bg-red-500' : 'bg-zinc-800'
                }`}
              >
                <div className={`toggle-knob bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  isStressMode ? 'translate-x-6' : 'translate-x-0'
                }`} />
              </button>
            </div>

            <button
              onClick={startInterview}
              disabled={!company.trim() || !role.trim()}
              className="w-full py-4 bg-[#00B386] hover:bg-[#009973] text-white font-semibold rounded-lg text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
            >
              <Play size={16} /> Start interview
            </button>
          </div>
        )}

        {/* ===== Phase 2: interview chat ===== */}
        {phase === 'interview' && (
          <div className="flex-1 flex flex-col bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden min-h-[500px]">

            <div className="p-3.5 bg-zinc-950 border-b border-zinc-800 flex justify-between items-center gap-3 text-xs text-zinc-400">
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate">{company} · {role}</span>
                {voice.supported && (
                  <button
                    type="button"
                    onClick={toggleVoice}
                    aria-pressed={voiceOn}
                    title={voiceOn ? 'Interviewer reads questions aloud. Click to mute.' : 'Turn on to hear each question read aloud'}
                    className={`shrink-0 flex items-center gap-1 px-2 py-1 rounded-md border cursor-pointer transition-colors ${voiceOn ? 'border-[#00B386]/40 text-[#00B386] bg-[#00B386]/10' : 'border-zinc-800 text-zinc-500 hover:text-zinc-300'}`}
                  >
                    {voiceOn ? <Volume2 size={13} /> : <VolumeX size={13} />} Voice
                  </button>
                )}
                {voice.supported && speech.supported && voiceOn && (
                  <button
                    type="button"
                    onClick={() => setAutoMic(!autoMic)}
                    aria-pressed={autoMic}
                    title={autoMic ? 'The mic turns on by itself after each question. Click to turn off.' : 'Turn on to start the mic automatically after each question'}
                    className={`shrink-0 hidden sm:flex items-center gap-1 px-2 py-1 rounded-md border cursor-pointer transition-colors ${autoMic ? 'border-[#00B386]/40 text-[#00B386] bg-[#00B386]/10' : 'border-zinc-800 text-zinc-500 hover:text-zinc-300'}`}
                  >
                    <Mic size={12} /> Auto-mic
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {currentQuestion && !loading && questionStartedAt && <AnswerTimer key={questionStartedAt} startedAt={questionStartedAt} />}
                <span className="font-semibold text-[#00B386]">Question {questionNumber} of {TOTAL_QUESTIONS}</span>
                <div className="hidden sm:flex gap-1" aria-hidden>
                  {Array.from({ length: TOTAL_QUESTIONS }).map((_, i) => (
                    <span key={i} className={`w-5 h-1.5 rounded-full ${i < sessionQA.length ? 'bg-[#00B386]' : i === sessionQA.length ? 'bg-[#00B386]/40' : 'bg-zinc-800'}`} />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {messages.map((m, i) => m.role === 'feedback' ? (
                <div key={i} className="flex justify-start">
                  <div className="max-w-[80%] rounded-xl px-3.5 py-2.5 text-[11px] leading-relaxed bg-zinc-950/70 border border-zinc-800 text-zinc-400">
                    <span className={`font-bold mr-1.5 ${scoreColor(m.score)}`}>{m.score}/10{m.estimated ? ' (est.)' : ''}</span>
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl p-4 text-xs md:text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? m.skipped
                        ? 'bg-zinc-800/60 border border-zinc-700 text-zinc-400 italic rounded-br-none'
                        : 'bg-[#00B386]/20 border border-[#00B386]/40 text-white rounded-br-none'
                      : 'bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-bl-none'
                  }`}>
                    {m.role === 'model' && m.categoryLabel && (
                      <span className="block mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#33bb9a]">{m.categoryLabel}</span>
                    )}
                    {m.text}
                    {m.role === 'model' && voice.supported && (
                      <button
                        type="button"
                        onClick={() => askAloud(m.text, { thenListen: false })}
                        className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500 hover:text-[#00B386] cursor-pointer"
                        title="Hear this question again"
                      >
                        <Volume2 size={12} /> Listen again
                      </button>
                    )}
                    {m.role === 'model' && m.focus && i === messages.length - 1 && currentQuestion && (
                      <span className="block mt-2 pt-2 border-t border-zinc-800 text-[11px] text-zinc-500">
                        <Lightbulb size={11} className="inline mr-1 -mt-0.5 text-amber-400" />A strong answer shows: {m.focus}
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-xs text-zinc-400 flex items-center gap-2">
                    <Loader2 size={16} className="animate-spin text-[#00B386]" /> {loadingText}
                  </div>
                </div>
              )}
              {errorMsg && !loading && (
                <div role="alert" className="p-3 bg-red-950/40 border border-red-500/40 rounded-xl text-red-300 text-xs flex items-center justify-between gap-3">
                  <span>{errorMsg}</span>
                  {pendingRetry && (
                    <button onClick={handleRetry} className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/40 hover:bg-red-500/10 font-semibold cursor-pointer">
                      <RefreshCw size={12} /> Retry
                    </button>
                  )}
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {voice.speaking && !speech.listening && !speech.error && (
              <div className="px-4 py-2 border-t border-zinc-800 text-xs text-zinc-300 flex items-center gap-2" role="status">
                <Volume2 size={13} className="text-[#00B386] shrink-0" />
                <span className="flex-1">Interviewer is speaking…{autoMic && speech.supported ? ' the mic turns on when they finish.' : ''}</span>
                <button type="button" onClick={voice.stop} className="text-zinc-400 hover:text-white cursor-pointer">Stop voice</button>
              </div>
            )}
            {(speech.listening || speech.error) && (
              <div className={`px-4 py-2 border-t border-zinc-800 text-xs flex items-center gap-2 ${speech.error ? 'text-red-400' : 'text-zinc-300'}`} role="status">
                {speech.error ? (
                  <>
                    <AlertTriangle size={13} className="shrink-0" />
                    <span className="flex-1">{speech.error}</span>
                    <button type="button" onClick={speech.clearError} aria-label="Dismiss" className="cursor-pointer hover:text-white"><X size={14} /></button>
                  </>
                ) : (
                  <>
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
                    </span>
                    Listening… speak your answer, then press Stop or Send. You can edit the text before sending.
                  </>
                )}
              </div>
            )}

            <form onSubmit={handleSend} className="p-3 bg-zinc-950 border-t border-zinc-800 flex gap-2 items-end">
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={!currentQuestion ? 'Waiting for the next question...' : speech.listening ? 'Start speaking…' : 'Type or press Speak to answer out loud (Enter to send, Shift+Enter for new line)'}
                disabled={loading || !currentQuestion}
                rows={3}
                aria-label="Your answer"
                className="flex-1 resize-none bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs md:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00B386] disabled:opacity-60"
              />
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={toggleSpeech}
                  disabled={!speech.supported || loading || !currentQuestion}
                  aria-pressed={speech.listening}
                  title={!speech.supported ? 'Voice input works in Chrome, Edge and Safari' : speech.listening ? 'Stop voice input' : 'Answer by speaking'}
                  className={`px-5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed border ${
                    speech.listening
                      ? 'bg-red-500/15 border-red-500/50 text-red-400 hover:bg-red-500/25'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  {speech.listening ? <><Square size={13} /> Stop</> : <><Mic size={14} /> Speak</>}
                </button>
                <button
                  type="submit"
                  disabled={loading || !input.trim() || !currentQuestion}
                  className="px-5 py-2.5 bg-[#00B386] hover:bg-[#009b74] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Send size={14} /> Send
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={loading || !currentQuestion}
                  title="Skip this question (scores 0)"
                  className="px-5 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <SkipForward size={14} /> Skip
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ===== Phase 3: final report ===== */}
        {phase === 'results' && finalReport && (
          <div className="space-y-6 print-area">
            <div className="space-y-2">
              <div className="w-14 h-14 bg-[#00B386]/20 text-[#33bb9a] rounded-full flex items-center justify-center mx-auto border border-[#00B386]/30">
                <CheckCircle size={28} />
              </div>
              <h2 className="text-2xl font-serif text-white">Your results</h2>
              <p className="text-xs text-zinc-400">{company} · {role} · {interviewType} · {experienceLevel}</p>
              {finalReport.estimated && (
                <p className="text-xs text-amber-400">The AI evaluator was unavailable, so parts of this report are estimated.</p>
              )}
              <p className="text-[11px] text-zinc-500 no-print" aria-live="polite">
                {saveStatus === 'saving' && 'Saving to your history...'}
                {saveStatus === 'saved' && '✓ Saved to your interview history'}
                {saveStatus === 'error' && <span className="text-red-400">Could not save this interview to your history.</span>}
              </p>
            </div>

            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 flex flex-col items-center justify-center gap-2">
                <div className="relative">
                  <ScoreRing score={finalReport.overallRating} size={96} color="#00B386" />
                  <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-white">
                    {finalReport.overallRating}
                  </span>
                </div>
                <span className="text-[10px] text-zinc-400 font-bold uppercase">Overall Score / 10</span>
              </div>

              <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 flex flex-col items-center justify-center gap-1">
                <span className={`text-xl font-bold text-center ${
                  /strong no/i.test(finalReport.hiringRecommendation || '') ? 'text-red-400'
                    : /hire/i.test(finalReport.hiringRecommendation || '') ? 'text-[#00B386]' : 'text-amber-400'
                }`}>{finalReport.hiringRecommendation}</span>
                <span className="text-[10px] text-zinc-400 font-bold uppercase">Recommendation</span>
              </div>

              <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 flex flex-col items-center justify-center gap-1">
                <span className="text-sm font-bold text-white text-center">{finalReport.estimatedLevel}</span>
                <span className="text-[10px] text-zinc-400 font-bold uppercase">Estimated Level</span>
              </div>
            </div>

            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-green-950/20 border border-green-900/30 rounded-2xl p-5">
                <h4 className="text-xs font-bold text-green-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <CheckCircle size={14} /> Strengths
                </h4>
                <ul className="space-y-2 text-xs text-zinc-300">
                  {finalReport.strengths.length === 0 && <li className="text-zinc-500">No clear strengths identified this time.</li>}
                  {finalReport.strengths.map((s, i) => (
                    <li key={i} className="flex gap-2"><span className="text-green-500">✓</span><span>{s}</span></li>
                  ))}
                </ul>
              </div>
              <div className="bg-red-950/20 border border-red-900/30 rounded-2xl p-5">
                <h4 className="text-xs font-bold text-red-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <AlertTriangle size={14} /> Areas to Improve
                </h4>
                <ul className="space-y-2 text-xs text-zinc-300">
                  {finalReport.areasToImprove.length === 0 && <li className="text-zinc-500">Nothing major flagged.</li>}
                  {finalReport.areasToImprove.map((a, i) => (
                    <li key={i} className="flex gap-2"><span className="text-red-400">⚠</span><span>{a}</span></li>
                  ))}
                </ul>
              </div>
            </div>

            
            {finalReport.recommendedNextSteps.length > 0 && (
              <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Lightbulb size={14} className="text-[#33bb9a]" /> What to work on next
                </h4>
                <ol className="space-y-2 text-xs text-zinc-300 list-decimal list-inside">
                  {finalReport.recommendedNextSteps.map((step, i) => <li key={i}>{step}</li>)}
                </ol>
              </div>
            )}

            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <MessageSquare size={14} className="text-[#33bb9a]" /> Question Breakdown
              </h4>
              {finalReport.questionBreakdown.map((q, i) => (
                <div key={i} className="p-3.5 bg-zinc-950 rounded-xl border border-zinc-800 text-xs space-y-2">
                  <div className="flex justify-between gap-2 font-semibold text-zinc-200">
                    <span className="pr-2">
                      {q.categoryLabel && <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">{q.categoryLabel}</span>}
                      Q{q.questionNumber}: {q.question}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={`font-bold block ${scoreColor(q.score)}`}>{q.score}/10</span>
                      {!q.skipped && q.timeTaken > 0 && (
                        <span className={`text-[10px] font-normal ${q.timeTaken > ANSWER_TARGET_SECONDS ? 'text-amber-400' : 'text-zinc-500'}`}>
                          {formatTime(q.timeTaken)}
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="text-zinc-400 italic bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/60">{q.skipped ? 'Skipped' : `"${q.answerSummary}"`}</p>
                  <p className="text-zinc-300"><span className="text-zinc-500 font-semibold">Feedback: </span>{q.feedback}</p>
                  {q.improvement && (
                    <p className="text-[#33bb9a] pt-0.5"><span className="text-emerald-400 font-semibold">Improvement: </span>{q.improvement}</p>
                  )}
                  {!q.skipped && <RubricBars rubric={q.rubric} />}
                  <ModelAnswer text={q.modelAnswer} />
                </div>
              ))}
            </div>

            <div className="flex justify-center gap-3 pt-2 no-print">
              <button
                onClick={() => printReport(`CrackNest Interview Report - ${company} - ${new Date().toLocaleDateString()}`)}
                className="inline-flex items-center gap-2 py-3.5 px-6 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white rounded-xl font-bold transition-all text-sm cursor-pointer"
              >
                <Download size={16} /> Download PDF
              </button>
              <button
                onClick={() => setPhase('setup')}
                className="inline-flex items-center gap-2 py-3.5 px-8 bg-[#00B386] hover:bg-[#009973] text-white rounded-xl font-bold transition-all shadow-lg text-sm cursor-pointer"
              >
                <RotateCcw size={16} /> Start New Interview
              </button>
            </div>
          </div>
        )}
      </div>

      
      {showHistory && (
        <div className="fixed inset-y-0 right-0 w-full md:w-[480px] bg-zinc-950 border-l border-zinc-800 z-[150] flex flex-col shadow-2xl">
          <div className="flex items-center justify-between p-5 border-b border-zinc-800">
            <h3 className="text-lg font-serif text-white flex items-center gap-2">
              <History size={20} className="text-[#33bb9a]" /> Past Interviews
            </h3>
            <button onClick={() => setShowHistory(false)} className="text-zinc-400 hover:text-white p-1 cursor-pointer">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {historyLoading && (
              <div className="flex items-center justify-center h-32">
                <Loader2 size={24} className="animate-spin text-[#33bb9a]" />
              </div>
            )}
            {historyError && (
              <div role="alert" className="p-3 bg-red-950/40 border border-red-500/40 rounded-xl text-red-300 text-xs">{historyError}</div>
            )}
            {!historyLoading && !historyError && historyList.length === 0 && (
              <div className="text-center text-zinc-500 text-sm py-12">No past interviews yet.</div>
            )}
            {!historyLoading && historyList.map(iv => {
              const open = expandedId === iv.id;
              return (
                <div key={iv.id} className="bg-zinc-900/80 border border-zinc-800 rounded-xl">
                  <div className="p-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedId(open ? null : iv.id)}
                      aria-expanded={open}
                      className="flex-1 text-left cursor-pointer min-w-0"
                    >
                      <p className="text-sm font-semibold text-white truncate">{iv.company} · {iv.role}</p>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-zinc-500 mt-1">
                        <span>{iv.interviewType || 'Mixed'}</span>
                        <span>•</span>
                        <span className="text-[#00B386] font-semibold">Score: {iv.score}/10</span>
                        <span>•</span>
                        <span>{new Date(iv.createdAt).toLocaleDateString()}</span>
                        {iv.recommendation && (<><span>•</span><span>{iv.recommendation}</span></>)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedId(open ? null : iv.id)}
                      aria-label={open ? 'Hide details' : 'Show details'}
                      className="p-2 text-zinc-400 hover:text-white rounded-lg cursor-pointer"
                    >
                      {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                    <button
                      onClick={() => handleDeleteInterview(iv.id)}
                      title="Delete interview record"
                      aria-label="Delete interview record"
                      className="p-2 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {open && (
                    <div className="px-4 pb-4 space-y-2 border-t border-zinc-800 pt-3">
                      {(iv.questions || []).length === 0 && <p className="text-xs text-zinc-500">No question details saved.</p>}
                      {(iv.questions || []).map((q, i) => (
                        <div key={i} className="p-3 bg-zinc-950 rounded-lg border border-zinc-800 text-xs space-y-1.5">
                          <div className="flex justify-between gap-2 font-semibold text-zinc-200">
                            <span>Q{i + 1}: {q.question}</span>
                            <span className="text-[#00B386] shrink-0">{q.skipped ? 'Skipped' : `${q.score}/10`}</span>
                          </div>
                          {!q.skipped && q.answer && <p className="text-zinc-400 italic">"{q.answer}"</p>}
                          {q.feedback && <p className="text-zinc-300"><span className="text-zinc-500 font-semibold">Feedback: </span>{q.feedback}</p>}
                          {q.improvement && <p className="text-[#33bb9a]"><span className="font-semibold">Improvement: </span>{q.improvement}</p>}
                          <ModelAnswer text={q.modelAnswer} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

