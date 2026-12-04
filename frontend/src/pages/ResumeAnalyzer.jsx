// Resume Analyzer page: upload a PDF (+ optional target role, company, job description)
// and get an ATS score with a breakdown, keyword match and AI feedback.
// Also shows version history so users can see their score improve.
// The analysis itself runs on the backend (see backend/routes/resumes.js).
import React, { useState, useEffect } from 'react';
import { useKeptState, useKeptScroll } from '../hooks/useKeptState';
import {
  UploadCloud, FileText, CheckCircle2, AlertCircle, Building2, Briefcase,
  Search, Loader2, FileX, TrendingUp, GitCompare, X, Trash2, XCircle,
  AlertTriangle, Target, Wand2, ClipboardList, Eye, Info, Download
} from 'lucide-react';
import api from '../services/api';
import { printReport } from '../utils/printReport';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB upload limit (same as the backend)

// Icon and colour for each check result
const STATUS_STYLE = {
  pass: { icon: CheckCircle2, cls: 'text-emerald-400', label: 'Pass' },
  warn: { icon: AlertTriangle, cls: 'text-amber-400', label: 'Improve' },
  fail: { icon: XCircle, cls: 'text-red-400', label: 'Fix' },
};

// Colour for a score out of 100
const scoreTone = s => (s >= 80 ? '#00B386' : s >= 65 ? '#22c55e' : s >= 50 ? '#eab308' : '#ef4444');
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// One expandable score category (Keywords, Impact...) with its individual checks
// Measured layout facts (from backend/services/ats/layout.js), each with a good / check verdict
function LayoutGlance({ layout: L }) {
  const inch = n => (n == null ? '–' : `${n}"`);
  const body = L.fonts?.[0];
  const minMargin = Math.min(...[L.margins?.left, L.margins?.right, L.margins?.top].filter(v => v != null));
  const items = [
    { label: 'Font', value: L.fonts?.length ? L.fonts.map(f => f.family).join(', ') : '–',
      ok: L.fonts?.length <= 2 && !L.fonts.some(f => f.kind === 'decorative') },
    { label: 'Body size', value: L.bodySize ? `${L.bodySize}pt` : '–', ok: L.bodySize >= 10 && L.bodySize <= 12 },
    { label: 'Margins', value: `${inch(L.margins?.left)} · ${inch(L.margins?.right)} · ${inch(L.margins?.top)}`,
      ok: minMargin >= 0.5 && Math.max(L.margins?.left, L.margins?.right) <= 1.25 },
    { label: 'Columns', value: L.twoColumn ? 'Two columns' : 'Single column', ok: !L.twoColumn },
    { label: 'Alignment', value: `${Math.round((L.alignedShare || 0) * 100)}% consistent`, ok: L.alignedShare >= 0.9 },
    { label: 'Images', value: L.images ? `${L.images} found` : 'None', ok: !L.images },
  ];
  return (
    <div className="bg-[#111] border border-white/10 rounded-2xl p-6 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-bold text-white">Layout at a glance</h3>
        <span className="text-[11px] text-zinc-500">Measured from your PDF{body ? `, mostly ${body.family}` : ''}</span>
      </div>
      <dl className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {items.map(it => (
          <div key={it.label} className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2.5">
            <dt className="text-[11px] text-zinc-500 flex items-center gap-1.5">
              {it.ok ? <CheckCircle2 size={12} className="text-emerald-400" /> : <AlertTriangle size={12} className="text-amber-400" />}
              {it.label}
            </dt>
            <dd className="text-sm text-white mt-0.5 truncate" title={it.value}>{it.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function CategoryCard({ cat, open, onToggle }) {
  const p = pct(cat.score, cat.max);
  const issues = cat.checks.filter(c => c.status !== 'pass').length;
  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-xl">
      <button type="button" onClick={onToggle} aria-expanded={open}
        className="w-full p-4 text-left cursor-pointer">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-bold text-white">{cat.label}</span>
          <span className="text-zinc-400"><span className="font-bold text-white">{cat.score}</span>/{cat.max}</span>
        </div>
        <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${p}%`, background: scoreTone(p) }} />
        </div>
        <span className="block mt-2 text-[11px] text-zinc-500">{issues ? `${issues} issue${issues > 1 ? 's' : ''} found · ${open ? 'hide' : 'show'} checks` : `All checks passed · ${open ? 'hide' : 'show'} checks`}</span>
      </button>
      {open && (
        <ul className="border-t border-zinc-800 divide-y divide-zinc-800/70">
          {cat.checks.map(ch => {
            const st = STATUS_STYLE[ch.status] || STATUS_STYLE.warn;
            const Icon = st.icon;
            return (
              <li key={ch.id} className="p-3.5 flex gap-3 text-xs">
                <Icon size={16} className={`${st.cls} shrink-0 mt-0.5`} aria-label={st.label} />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-zinc-200">{ch.label}</span>
                    {ch.max > 0 && <span className="text-zinc-500 shrink-0">{ch.points}/{ch.max}</span>}
                  </div>
                  <p className="text-zinc-400 leading-relaxed">{ch.detail}</p>
                  {ch.fix && <p className="text-[#33bb9a] leading-relaxed">→ {ch.fix}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function ResumeAnalyzer() {
  const [file,          setFile]          = useKeptState('resume.file', null);
  const [targetCompany, setTargetCompany] = useKeptState('resume.targetCompany', '');
  const [jobRole,       setJobRole]       = useKeptState('resume.jobRole', '');
  const [jobDescription, setJobDescription] = useKeptState('resume.jobDescription', '');
  const [isUploading,   setIsUploading]   = useKeptState('resume.isUploading', false);
  const [results,       setResults]       = useKeptState('resume.results', null);
  const [extractionError,setExtractionError] = useKeptState('resume.extractionError', null);
  const [loadingStep,   setLoadingStep]   = useState(0);
  const [isDiffOpen,    setIsDiffOpen]    = useState(false);
  const [diffData,      setDiffData]      = useState(null);
  const [diffLoading,   setDiffLoading]   = useState(false);
  const [error,         setError]         = useKeptState('resume.error', '');
  const [isDragging,    setIsDragging]    = useState(false);
  const [openCat,       setOpenCat]       = useKeptState('resume.openCat', null);
  useKeptScroll('resume');
  const [expandAll,     setExpandAll]     = useState(false); // true while printing the PDF

  const score = Math.round(Number(results?.overallAtsScore) || 0);
  const jdWords = jobDescription.trim() ? jobDescription.trim().split(/\s+/).length : 0;

  // Messages shown one after another while the analysis runs
  const loadingSteps = [
    'Extracting text exactly as an ATS parser would...',
    'Detecting sections, contact details and dates...',
    jdWords >= 25 ? 'Matching keywords against your job description...' : `Matching keywords for typical ${jobRole || 'Software Engineer'} postings...`,
    'Measuring impact: metrics, action verbs, weak phrases...',
    'Writing recruiter feedback and bullet rewrites...'
  ];

  // Step through the loading messages (cosmetic only; the real work is one request)
  useEffect(() => {
    let interval;
    if (isUploading) {
      setLoadingStep(0);
      interval = setInterval(() => setLoadingStep(p => p < 4 ? p + 1 : p), 900);
    }
    return () => clearInterval(interval);
  }, [isUploading]);

  // Close the version history popup with the Esc key
  useEffect(() => {
    if (!isDiffOpen) return;
    const onKey = e => { if (e.key === 'Escape') setIsDiffOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDiffOpen]);

  // Check the chosen file is a PDF under 5 MB
  function selectFile(f) {
    if (!f) return;
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (!isPdf) { setError('Please upload PDF format only.'); return; }
    if (f.size > MAX_BYTES) { setError('File is too large. Maximum size is 5MB.'); return; }
    setFile(f); setError(''); setResults(null); setExtractionError(null);
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    selectFile(e.dataTransfer.files?.[0]);
  }

  function showResults(data) {
    setResults(data);
    // Open the weakest category first so the user sees what to fix
    const worst = [...(data.categories || [])].sort((a, b) => pct(a.score, a.max) - pct(b.score, b.max))[0];
    setOpenCat(worst ? worst.id : null);
  }

  // ---- Version history ----
  async function handleDeleteVersion(id) {
    if (!window.confirm('Delete this resume version?')) return;
    try {
      await api.delete(`/resumes/${id}`);
      setDiffData(await api.get('/resumes/diff'));
    } catch (err) {
      setError(err.message || 'Could not delete resume version.');
    }
  }

  async function handleViewVersion(id) {
    try {
      const data = await api.get(`/resumes/${id}`);
      if (!data.categories?.length) { setError('This older report was created before the detailed ATS breakdown. Re-upload the file to get the full report.'); return; }
      showResults(data);
      setIsDiffOpen(false);
    } catch (err) {
      setError(err.message || 'Could not open this report.');
    }
  }

  // Send the PDF and target info to the backend for analysis
  async function handleUpload() {
    if (!file) { setError('Please select a resume PDF file first'); return; }
    setIsUploading(true); setError(''); setResults(null); setExtractionError(null);
    try {
      const form = new FormData();
      form.append('resume', file);
      if (targetCompany.trim()) form.append('targetCompany', targetCompany.trim());
      if (jobRole.trim())       form.append('targetRole',    jobRole.trim());
      if (jobDescription.trim()) form.append('jobDescription', jobDescription.trim());
      showResults(await api.upload('/resumes/analyze', form));
    } catch (err) {
      const msg = err.message || 'Failed to analyze resume.';
      if (/readable text|pdf has no/i.test(msg)) setExtractionError(msg);
      else setError(msg);
    } finally {
      setIsUploading(false);
    }
  }

  async function handleOpenDiff() {
    setIsDiffOpen(true); setDiffLoading(true);
    try {
      setDiffData(await api.get('/resumes/diff'));
    } catch (err) { setDiffData(null); setError(err.message || 'Failed to load version history.'); setIsDiffOpen(false); }
    finally { setDiffLoading(false); }
  }

  const kw = results?.keywords;

  return (
    <div className="w-full min-h-screen flex flex-col bg-zinc-950 pt-24 px-4 md:px-8 pb-16 text-zinc-100">

      <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Resume check</h1>
          <p className="text-zinc-400 mt-1 text-sm max-w-2xl">
            Checks keywords, sections, formatting and impact the way applicant tracking systems do.
            The same file always gets the same score. Paste a job description to match against a specific role.
          </p>
        </div>
        <button onClick={handleOpenDiff} className="self-start md:self-auto flex items-center gap-2 px-4 py-2.5 bg-[#00B386]/10 hover:bg-[#00B386]/20 text-[#33bb9a] rounded-xl border border-[#00B386]/30 text-xs font-semibold transition-all cursor-pointer">
          <GitCompare size={15} /><span>History</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="mb-4 p-3 bg-red-950/40 border border-red-500/40 rounded-xl text-red-300 text-sm flex items-center justify-between gap-3">
          <span>{error}</span>
          <button onClick={() => setError('')} aria-label="Dismiss" className="cursor-pointer hover:text-white"><X size={16} /></button>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row gap-8">

        {/* ── Input panel ── */}
        <div className="w-full lg:w-[380px] xl:w-[420px] flex flex-col gap-6 flex-shrink-0">
          <div className="bg-[#111] border border-white/10 rounded-2xl p-6 shadow-2xl space-y-6 lg:sticky lg:top-24">
            <div>
              <label className="block text-zinc-200 text-sm font-bold mb-2 flex items-center justify-between">
                <span>Upload Resume PDF <span className="text-red-400">*</span></span>
                <span className="text-xs text-zinc-500 font-normal">Text PDF up to 5MB</span>
              </label>
              <div
                onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center transition-all hover:border-[#00B386] ${isDragging ? 'border-[#00B386] bg-[#00B386]/10' : 'border-zinc-700/80 bg-zinc-900/50'}`}>
                <div className="w-12 h-12 bg-[#00B386]/10 rounded-full flex items-center justify-center mb-3 text-[#33bb9a]">
                  <UploadCloud size={24} />
                </div>
                <input type="file" accept=".pdf,application/pdf" onClick={e => { e.target.value = null; }} onChange={e => selectFile(e.target.files[0])} className="hidden" id="resume-upload" />
                <label htmlFor="resume-upload" className="px-4 py-2 bg-[#00B386] hover:bg-[#009b74] text-white text-xs font-bold rounded-lg cursor-pointer transition-colors shadow-lg">
                  Choose PDF File
                </label>
                {file ? (
                  <div className="mt-3 flex items-center gap-2 text-xs text-zinc-300 bg-zinc-950 px-3 py-1.5 rounded-md border border-zinc-800">
                    <FileText size={14} className="text-[#33bb9a]" /><span className="truncate max-w-[180px]">{file.name}</span>
                    <span className="text-zinc-500">({(file.size / 1024).toFixed(0)} KB)</span>
                    <button type="button" onClick={() => { setFile(null); setResults(null); }} aria-label="Remove file" className="text-zinc-500 hover:text-red-400 cursor-pointer"><X size={12} /></button>
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500 mt-2 text-center">or drag &amp; drop here. Must be a text-selectable PDF.</p>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-800/80 space-y-4">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Target Job</span>
              <div>
                <label htmlFor="ra-role" className="block text-xs font-semibold text-zinc-300 mb-1">Job Title</label>
                <div className="relative flex items-center">
                  <Briefcase size={16} className="absolute left-3 text-zinc-500" />
                  <input id="ra-role" type="text" value={jobRole} onChange={e => setJobRole(e.target.value)}
                    placeholder="Enter job role"
                    className="w-full pl-9 pr-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 text-xs focus:outline-none focus:border-[#00B386]" />
                </div>
              </div>
              <div>
                <label htmlFor="ra-company" className="block text-xs font-semibold text-zinc-300 mb-1">Company <span className="text-zinc-500 font-normal">(optional)</span></label>
                <div className="relative flex items-center">
                  <Building2 size={16} className="absolute left-3 text-zinc-500" />
                  <input id="ra-company" type="text" value={targetCompany} onChange={e => setTargetCompany(e.target.value)}
                    placeholder="Enter company"
                    className="w-full pl-9 pr-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 text-xs focus:outline-none focus:border-[#00B386]" />
                </div>
              </div>
              <div>
                <label htmlFor="ra-jd" className="block text-xs font-semibold text-zinc-300 mb-1 flex justify-between">
                  <span>Job Description <span className="text-zinc-500 font-normal">(recommended)</span></span>
                  <span className={`font-normal ${jdWords >= 25 ? 'text-[#33bb9a]' : 'text-zinc-500'}`}>{jdWords} words</span>
                </label>
                <textarea id="ra-jd" value={jobDescription} onChange={e => setJobDescription(e.target.value)} rows={6}
                  placeholder="Paste the full job posting here. Your keyword match is then measured against this exact job, like Jobscan does."
                  className="w-full px-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 text-xs focus:outline-none focus:border-[#00B386] resize-y" />
                {jdWords > 0 && jdWords < 25 && <p className="text-[11px] text-amber-400 mt-1">Paste at least 25 words for a job-specific match.</p>}
              </div>
            </div>

            <button onClick={handleUpload} disabled={isUploading || !file}
              className="w-full py-4 bg-[#00B386] hover:bg-[#009973] text-white font-semibold rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer text-sm">
              {isUploading ? (<><Loader2 size={18} className="animate-spin" />Checking…</>) : (<><FileText size={18} />Check resume</>)}
            </button>
          </div>
        </div>

        {/* ── Results ── */}
        <div className="flex-1 min-w-0">
          {extractionError && (
            <div className="p-6 bg-red-950/30 border border-red-900/60 rounded-2xl space-y-3 mb-8">
              <div className="flex items-center gap-3 text-red-400 font-bold text-base"><FileX size={24} /><span>PDF Text Extraction Failed</span></div>
              <p className="text-xs text-zinc-300 leading-relaxed">{extractionError}</p>
              <div className="p-3 bg-zinc-900/60 rounded-xl text-[11px] text-zinc-400 space-y-1">
                <span className="font-semibold text-zinc-300 block">Why does this matter?</span>
                <p>• Real ATS software cannot read it either. A scanned or image-only resume is often auto-rejected.</p>
                <p>• Export your resume from Google Docs, Word or Overleaf as a text-selectable PDF.</p>
              </div>
            </div>
          )}

          {!results && !isUploading && !extractionError && (
            <div className="h-full min-h-[450px] flex flex-col items-center justify-center border-2 border-dashed border-zinc-800 rounded-2xl bg-zinc-900/20 p-8 text-center">
              <div className="w-16 h-16 bg-zinc-800/80 rounded-2xl flex items-center justify-center mb-4 text-zinc-400 border border-zinc-700/50"><Search size={28} /></div>
              <h3 className="text-xl font-bold text-white mb-2">Ready to Scan</h3>
              <p className="text-zinc-400 max-w-md text-sm leading-relaxed">You get a 0–100 ATS score with 20+ itemised checks, your keyword match rate, and specific fixes, plus AI-rewritten bullet points.</p>
            </div>
          )}

          {isUploading && (
            <div className="h-full min-h-[450px] flex flex-col items-center justify-center border border-zinc-800 rounded-2xl bg-[#111] p-8">
              <div className="w-16 h-16 bg-[#00B386]/10 rounded-full flex items-center justify-center mb-6 border border-[#00B386]/30 text-[#33bb9a]">
                <Loader2 size={32} className="animate-spin" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-6 text-center">Scanning Resume...</h3>
              <div className="w-full max-w-md space-y-4">
                {loadingSteps.map((step, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-6 h-6 flex-shrink-0 rounded-full flex items-center justify-center text-xs">
                      {loadingStep > idx ? (
                        <div className="w-full h-full bg-green-500/20 text-green-400 rounded-full flex items-center justify-center"><CheckCircle2 size={16} /></div>
                      ) : loadingStep === idx ? (
                        <Loader2 size={16} className="text-[#33bb9a] animate-spin" />
                      ) : (
                        <div className="w-full h-full border border-zinc-800 rounded-full bg-zinc-900" />
                      )}
                    </div>
                    <span className={`text-xs md:text-sm font-medium ${loadingStep > idx ? 'text-zinc-400' : loadingStep === idx ? 'text-white' : 'text-zinc-600'}`}>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {results && (
            <div className="space-y-6 print-area">
              {/* Score header */}
              <div className="bg-[#111] border border-white/10 rounded-2xl p-6 shadow-2xl grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="flex items-center gap-5 md:border-r border-zinc-800 pr-4">
                  <div className="relative w-24 h-24 flex items-center justify-center flex-shrink-0">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" fill="none" stroke="#222" strokeWidth="10" />
                      <circle cx="50" cy="50" r="42" fill="none" stroke={scoreTone(score)} strokeWidth="10"
                        strokeLinecap="round" strokeDasharray={`${(score / 100) * 264} 264`} />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-bold text-white">{score}</span>
                      <span className="text-[10px] text-zinc-500 font-bold uppercase">ATS Score</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-zinc-400 font-semibold block uppercase">Grade</span>
                    <span className="text-lg font-bold" style={{ color: scoreTone(score) }}>{results.grade || (score >= 65 ? 'Good' : 'Needs Work')}</span>
                    <span className="block text-[11px] text-zinc-500 mt-0.5">80+ is shortlist-ready</span>
                  </div>
                </div>
                <div className="flex flex-col justify-center md:border-r border-zinc-800 px-2">
                  <span className="text-xs text-zinc-400 font-semibold uppercase mb-1 flex items-center gap-1.5"><Target size={13} /> Keyword Match</span>
                  <span className="text-2xl font-bold text-white">{kw ? `${kw.matchRate}%` : '—'}</span>
                  <span className="text-[11px] text-zinc-500">
                    {kw ? (kw.mode === 'jd' ? 'against your job description' : `vs typical ${kw.roleLabel} postings`) : ''}
                  </span>
                </div>
                <div className="flex flex-col justify-center items-start px-2">
                  <span className="text-xs text-zinc-400 font-semibold uppercase mb-1">Analyzed For</span>
                  <span className="text-xs text-zinc-300 leading-relaxed">{results.targetRole || jobRole || 'Software Engineer'}{results.targetCompany ? ` at ${results.targetCompany}` : ''}</span>
                  {results.stats && <span className="text-[11px] text-zinc-500 mt-1">{results.stats.words} words · {results.stats.pages || '?'} page(s) · {results.stats.bullets} bullets</span>}
                </div>
              </div>

              {kw && kw.mode !== 'jd' && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 text-[11px] text-zinc-400">
                  <Info size={14} className="shrink-0 mt-0.5 text-[#33bb9a]" />
                  <span>No job description was given, so keywords were matched against skills common in {kw.roleLabel} postings. Paste the actual job description to see your real match for a specific job.</span>
                </div>
              )}

              {/* Measured layout: facts read from the PDF file */}
              {results.layout && <LayoutGlance layout={results.layout} />}

              {/* Category breakdown */}
              {results.categories?.length > 0 && (
                <div className="bg-[#111] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2"><ClipboardList size={20} className="text-[#33bb9a]" />Score Breakdown</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                    {results.categories.map(cat => (
                      <CategoryCard key={cat.id} cat={cat} open={expandAll || openCat === cat.id} onToggle={() => setOpenCat(openCat === cat.id ? null : cat.id)} />
                    ))}
                  </div>
                </div>
              )}

              {/* Keywords */}
              {kw && (
                <div className="bg-[#111] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2"><Target size={20} className="text-amber-400" />Keyword Analysis</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Found ({kw.matched.length})</span>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {kw.matched.length === 0 && <span className="text-xs text-zinc-500">None</span>}
                        {kw.matched.map(m => (
                          <span key={m.name} title={m.inContext ? 'Also used in a project/experience bullet' : 'Only listed in the skills section'}
                            className={`px-2 py-0.5 text-xs rounded-full border ${m.inContext ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-zinc-900 border-zinc-700 text-zinc-300'}`}>
                            ✓ {m.name}{m.count > 1 ? ` ×${m.count}` : ''}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-2">Green = backed by a project or experience bullet. Grey = only listed in Skills.</p>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-red-400 uppercase tracking-wider">Missing ({kw.missing.length})</span>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {kw.missing.length === 0 && <span className="text-xs text-zinc-500">Nothing important missing</span>}
                        {kw.missing.map(m => (
                          <span key={m.name} className={`px-2 py-0.5 text-xs rounded-full border bg-red-500/10 border-red-500/20 text-red-300 ${m.weight >= 2 ? 'font-bold' : ''}`}>
                            {m.name}{m.weight >= 2 ? ' ★' : ''}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-2">★ = must-have (repeated or marked required). Only add skills you actually have.</p>
                    </div>
                  </div>
                  {kw.softMissing?.length > 0 && (
                    <p className="text-xs text-zinc-400">Soft skills to demonstrate: <span className="text-amber-400">{kw.softMissing.join(', ')}</span></p>
                  )}
                </div>
              )}

              {/* Bullet rewrites */}
              {results.bulletRewrites?.length > 0 && (
                <div className="bg-[#111] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2"><Wand2 size={20} className="text-purple-400" />Bullet Point Rewrites</h3>
                  {results.bulletRewrites.map((b, i) => (
                    <div key={i} className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 bg-zinc-950 border border-red-900/40 rounded-xl">
                        <span className="text-[10px] font-bold uppercase text-red-400 block mb-1">Before</span>
                        <p className="text-zinc-400 leading-relaxed">{b.original}</p>
                      </div>
                      <div className="p-3 bg-zinc-950 border border-emerald-500/30 rounded-xl">
                        <span className="text-[10px] font-bold uppercase text-emerald-400 block mb-1">After</span>
                        <p className="text-zinc-200 leading-relaxed">{b.improved}</p>
                      </div>
                    </div>
                  ))}
                  <p className="text-[11px] text-zinc-500">Replace placeholders like [X%] with your real numbers. Never add metrics you can't back up in an interview.</p>
                </div>
              )}

              {/* Strengths / weaknesses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-[#111] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2"><CheckCircle2 size={20} className="text-emerald-400" />Strengths</h3>
                  <ul className="space-y-2.5 text-xs text-zinc-300">
                    {(results.strengths || []).length === 0 && <li className="text-zinc-500">No clear strengths detected yet.</li>}
                    {(results.strengths || []).map((item, idx) => (
                      <li key={idx} className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 flex items-start gap-2.5">
                        <span className="text-emerald-400 font-bold">✓</span><span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="bg-[#111] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2"><AlertCircle size={20} className="text-red-400" />Areas to Improve</h3>
                  <ul className="space-y-2.5 text-xs text-zinc-300">
                    {(results.weaknesses || []).length === 0 && <li className="text-zinc-500">Nothing major flagged.</li>}
                    {(results.weaknesses || []).map((item, idx) => (
                      <li key={idx} className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 flex items-start gap-2.5">
                        <span className="text-red-400 font-bold">✗</span><span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="bg-[#111] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2"><TrendingUp size={20} className="text-cyan-400" />Recommended Action Plan</h3>
                <ol className="space-y-2 text-xs text-zinc-300">
                  {(results.suggestions || []).map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2 bg-zinc-950 p-3 rounded-xl border border-zinc-800">
                      <span className="text-cyan-400 font-bold">{idx + 1}.</span><span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {results.verdict && (
                <div className="bg-[#00B386]/10 border border-[#00B386]/30 rounded-2xl p-6 text-xs text-zinc-200 space-y-2">
                  <span className="text-[#33bb9a] font-bold uppercase tracking-wider block">Recruiter Verdict</span>
                  <p className="leading-relaxed text-sm font-medium text-white">{results.verdict}</p>
                </div>
              )}
              <div className="flex justify-center no-print">
                <button
                  onClick={() => printReport(
                    `CrackNest Resume Report - ${results.targetRole || jobRole || 'Resume'} - ${new Date().toLocaleDateString()}`,
                    { before: () => setExpandAll(true), after: () => setExpandAll(false) } // show every category in the PDF
                  )}
                  className="inline-flex items-center gap-2 py-3 px-6 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white rounded-xl font-bold transition-all text-sm cursor-pointer"
                >
                  <Download size={16} /> Download PDF
                </button>
              </div>
              <p className="text-[11px] text-zinc-500 text-center">
                Score from CrackNest's rule-based ATS engine. {results.aiFeedback ? 'Written feedback by AI recruiter review.' : 'AI review was unavailable, so feedback is generated from the checks above.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Version history popup ── */}
      {isDiffOpen && (
        // z-[150] keeps the popup above the navbar (z-[100]); clicking the dark backdrop closes it
        <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={e => { if (e.target === e.currentTarget) setIsDiffOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-label="Resume version history" className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-2xl w-full p-6 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2">
                <GitCompare className="text-[#00B386]" size={20} />
                <h3 className="text-lg font-bold text-white">Resume Version History &amp; Skills Diff</h3>
              </div>
              <button onClick={() => setIsDiffOpen(false)} aria-label="Close" className="text-zinc-400 hover:text-white cursor-pointer"><X size={20} /></button>
            </div>
            {diffLoading ? (
              <div className="py-12 flex justify-center text-zinc-400 text-sm"><Loader2 className="animate-spin mr-2" size={18} /> Loading...</div>
            ) : diffData?.timeline?.length > 0 ? (
              <div className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  {[['Earliest Score', diffData.earliest_score, 'text-zinc-300'], ['Latest Score', diffData.latest_score, 'text-[#00B386]'], ['Net Change', (diffData.score_delta >= 0 ? '+' : '') + diffData.score_delta, diffData.score_delta >= 0 ? 'text-emerald-400' : 'text-red-400']].map(([l, v, c]) => (
                    <div key={l} className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl">
                      <span className="text-xs text-zinc-500 block">{l}</span>
                      <span className={`text-2xl font-bold ${c}`}>{v}</span>
                    </div>
                  ))}
                </div>
                {diffData.resolved_skills?.length > 0 && (
                  <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl space-y-2">
                    <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5"><CheckCircle2 size={14} /> Skills Resolved</h4>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {diffData.resolved_skills.map((s, i) => (
                        <span key={i} className="text-xs bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">✓ {s}</span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Revisions ({diffData.versions_count})</h4>
                  <div className="divide-y divide-zinc-800 bg-zinc-950 border border-zinc-800 rounded-xl p-2">
                    {[...diffData.timeline].reverse().map(v => (
                      <div key={v.id} className="py-2.5 px-3 flex items-center justify-between text-xs">
                        <div className="min-w-0">
                          <span className="text-white font-medium block truncate max-w-[260px]">{v.filename}</span>
                          <span className="text-zinc-500 text-[10px]">{new Date(v.created_at).toLocaleDateString()} • {v.target_role || 'General'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-[#00B386] mr-1">{v.ats_score}</span>
                          <button onClick={() => handleViewVersion(v.id)} aria-label={`View report for ${v.filename}`} title="View report" className="p-1.5 text-zinc-500 hover:text-[#33bb9a] hover:bg-[#00B386]/10 rounded-md cursor-pointer"><Eye size={14} /></button>
                          <button onClick={() => handleDeleteVersion(v.id)} aria-label={`Delete ${v.filename}`} title="Delete version" className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-md cursor-pointer"><Trash2 size={14} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-zinc-500 text-sm">No previous resume versions found. Upload your first resume to start tracking.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
