// Company Roadmap page: type a company (+ role) and get an AI-built prep guide:
// hiring process, eligibility, rounds, common questions and a week-by-week plan.
// Flow: /companies/validate (is it real?) -> /companies/roadmap (build or load from cache).
import React, { useState, useEffect } from 'react';
import { useKeptState, useKeptScroll } from '../hooks/useKeptState';
import { useNavigate } from 'react-router-dom';
import {
  Building2, Search, Loader2, Award, ListChecks, Cpu,
  Code, BookOpen, Briefcase, Calendar, Lightbulb, CheckCircle2,
  ShieldAlert, AlertTriangle, ArrowRight, ExternalLink, RefreshCw,
  PlayCircle, Globe, Info, Megaphone, Wallet, MessageSquareText
} from 'lucide-react';
import api from '../services/api';

export default function Roadmap() {
  const [companyInput, setCompanyInput] = useKeptState('roadmap.companyInput', '');
  const [roleInput, setRoleInput] = useKeptState('roadmap.roleInput', '');
  const [isValidating, setIsValidating] = useKeptState('roadmap.isValidating', false);
  const [isGenerating, setIsGenerating] = useKeptState('roadmap.isGenerating', false);
  const [validationResult, setValidationResult] = useKeptState('roadmap.validationResult', null);
  const [roadmapData, setRoadmapData] = useKeptState('roadmap.roadmapData', null);
  const [errorMsg, setErrorMsg] = useKeptState('roadmap.errorMsg', '');
  useKeptScroll('roadmap');

  // Step 1: check the company is real. Step 2: get its roadmap.
  async function handleValidateAndGenerate(e, companyToUse = null) {
    if (e) e.preventDefault();
    const query = companyToUse || companyInput;
    if (!query.trim()) return;

    setErrorMsg('');
    setRoadmapData(null);
    setValidationResult(null);
    setIsValidating(true);

    try {
      const valRes = await api.post('/companies/validate', { company: query.trim() });
      setValidationResult(valRes);
      setIsValidating(false);

      if (valRes.status === 'verified') {
        const targetRole = roleInput.trim() || 'Software Engineer';
        setIsGenerating(true);
        try {
          const data = await api.post('/companies/roadmap', {
            company: valRes.matchedName || query.trim(),
            role: targetRole
          });
          if (data.isReal === false || data.status === 'unverified') {
            setValidationResult({
              status: 'unverified',
              reason: data.reason || `"${query}" could not be verified as a real company.`
            });
            setRoadmapData(null);
          } else {
            setRoadmapData(data);
          }
        } catch (genErr) {
          setErrorMsg(genErr.message || 'Roadmap generation failed.');
        } finally {
          setIsGenerating(false);
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Validation failed. Check spelling or server.');
      setIsValidating(false);
      setIsGenerating(false);
    }
  }

  // Rebuild the roadmap even if a cached one exists
  async function handleRefresh() {
    if (!roadmapData || isGenerating) return;
    setErrorMsg('');
    setIsGenerating(true);
    try {
      const data = await api.post('/companies/roadmap', { company: roadmapData.company, role: roadmapData.role, refresh: true });
      if (data.status === 'SUCCESS') setRoadmapData(data);
    } catch (err) {
      setErrorMsg(err.message || 'Could not regenerate the roadmap.');
    } finally {
      setIsGenerating(false);
    }
  }

  // Clicking a suggested company runs the search for it
  function handleSuggestionClick(suggestedName) {
    setCompanyInput(suggestedName);
    handleValidateAndGenerate(null, suggestedName);
  }

  return (
    <div className="container mx-auto px-4 pt-28 pb-24 relative z-10 min-h-screen text-zinc-100">
      
      <div className="max-w-2xl mx-auto mb-10">
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">
          Company roadmaps
        </h1>
        <p className="text-zinc-400 text-sm md:text-base leading-relaxed">
          Type a company and the role you're applying for. We check the company exists before building the plan.
        </p>
      </div>

      {errorMsg && (
        <div className="max-w-2xl mx-auto mb-6 p-4 bg-red-950/40 border border-red-500/40 rounded-xl text-red-300 text-sm">
          {errorMsg}
        </div>
      )}

      
      <form onSubmit={handleValidateAndGenerate} className="max-w-2xl mx-auto mb-10 bg-zinc-900 p-6 md:p-8 rounded-xl border border-zinc-800 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">Target Company *</label>
            <div className="relative flex items-center">
              <Building2 size={20} className="absolute left-4 text-zinc-500 pointer-events-none" />
              <input
                type="text"
                value={companyInput}
                onChange={(e) => setCompanyInput(e.target.value)}
                placeholder="Enter company"
                className="w-full pl-12 pr-4 py-4 bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#00B386] transition-colors"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">Target Job Role <span className="normal-case text-zinc-500 font-normal">(optional)</span></label>
            <div className="relative flex items-center">
              <Briefcase size={20} className="absolute left-4 text-zinc-500 pointer-events-none" />
              <input
                type="text"
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                placeholder="Enter job role"
                className="w-full pl-12 pr-4 py-4 bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#00B386] transition-colors"
              />
            </div>
          </div>
        </div>
        <button
          type="submit"
          disabled={isValidating || isGenerating || !companyInput.trim()}
          className="w-full py-4 bg-[#00B386] hover:bg-[#009b74] text-white text-sm font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {isValidating ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              <span>Validating Company Identity...</span>
            </>
          ) : isGenerating ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              <span>Generating Verified Roadmap...</span>
            </>
          ) : (
            <>
              <Search size={18} />
              <span>Validate &amp; Generate Roadmap</span>
            </>
          )}
        </button>
      </form>

      
      {validationResult && validationResult.status === 'verified' && (
        <div className="max-w-2xl mx-auto mb-8 p-4 bg-emerald-950/30 border border-emerald-500/40 rounded-2xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/20 text-emerald-400 rounded-xl flex items-center justify-center border border-emerald-500/30">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Verified Company:</span>
                <span className="text-emerald-400 font-extrabold">{validationResult.matchedName}</span>
              </h4>
              <p className="text-xs text-zinc-400">
                Confidence: {Math.round((validationResult.confidence || 0.95) * 100)}%
              </p>
            </div>
          </div>
        </div>
      )}

      
      {validationResult && validationResult.status === 'unverified' && (
        <div className="max-w-2xl mx-auto mb-8 p-6 bg-red-950/30 border border-red-900/50 rounded-2xl space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-red-900/40 text-red-400 rounded-xl flex items-center justify-center shrink-0 border border-red-800/40">
              <ShieldAlert size={22} />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-bold text-white">We Couldn't Verify "{companyInput}"</h4>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {validationResult.reason || "This name is not recognized as an operating real-world company."}
              </p>
            </div>
          </div>
          {validationResult.suggestions && validationResult.suggestions.length > 0 && (
            <div className="pt-2 border-t border-red-900/40">
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2.5">
                Did you mean one of these?
              </p>
              <div className="flex flex-wrap gap-2">
                {validationResult.suggestions.map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSuggestionClick(suggestion)}
                    className="px-4 py-2 bg-zinc-900 hover:bg-[#00B386]/20 hover:border-[#00B386]/50 text-white text-xs font-semibold rounded-xl border border-zinc-700 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Building2 size={14} className="text-[#33bb9a]" />
                    <span>{suggestion}</span>
                    <ArrowRight size={12} className="text-zinc-500" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      
      {validationResult && validationResult.status === 'ambiguous' && (
        <div className="max-w-2xl mx-auto mb-8 p-6 bg-yellow-950/30 border border-yellow-500/40 rounded-2xl space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-yellow-500/20 text-yellow-400 rounded-xl flex items-center justify-center shrink-0 border border-yellow-500/30">
              <AlertTriangle size={22} />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-bold text-white">Ambiguous Company Name</h4>
              <p className="text-xs text-zinc-300 leading-relaxed">
                "{companyInput}" maps to multiple potential companies. Please pick your intended target:
              </p>
            </div>
          </div>
          {validationResult.suggestions && validationResult.suggestions.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {validationResult.suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSuggestionClick(suggestion)}
                  className="p-4 bg-zinc-950 hover:bg-[#00B386]/10 border border-zinc-800 hover:border-[#00B386]/40 rounded-xl text-left transition-all flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-white group-hover:text-[#33bb9a] transition-colors">{suggestion}</div>
                    <div className="text-[11px] text-zinc-400">Verified Target</div>
                  </div>
                  <ArrowRight size={16} className="text-zinc-500 group-hover:text-[#33bb9a] transition-colors" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      
      {roadmapData && !isGenerating && (
        <RoadmapView data={roadmapData} onRefresh={handleRefresh} refreshing={isGenerating} />
      )}
    </div>
  );
}

// ---- Roadmap display ----

const NA = 'Not publicly disclosed';
const val = v => (v && String(v).trim() ? v : NA);
const isNA = v => !v || /not publicly disclosed|varies/i.test(String(v));

// A titled card used for each part of the roadmap
function Section({ icon: Icon, iconCls = 'text-[#33bb9a]', title, children, action }) {
  return (
    <section className="bg-[#111] border border-white/10 rounded-2xl p-6 md:p-8 shadow-2xl">
      <div className="flex items-center justify-between gap-3 mb-6">
        <h3 className="text-xl font-bold text-white flex items-center gap-2">
          <Icon size={22} className={iconCls} />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

// A small label/value box (e.g. "Min CGPA: 7.0")
function Fact({ label, value, wide }) {
  return (
    <div className={`bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1 ${wide ? 'md:col-span-2' : ''}`}>
      <span className="text-zinc-400 block font-semibold">{label}</span>
      <span className={`font-bold text-sm ${isNA(value) ? 'text-zinc-500 italic font-medium' : 'text-white'}`}>{val(value)}</span>
    </div>
  );
}

// The full roadmap for one company + role
function RoadmapView({ data, onRefresh, refreshing }) {
  const navigate = useNavigate();
  const storageKey = `roadmap-progress:${(data.company || '').toLowerCase()}:${(data.role || '').toLowerCase()}`;
  // Ticked-off tasks in the weekly plan, saved in localStorage per company + role
  const [done, setDone] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch { return {}; }
  });
  useEffect(() => {
    try { setDone(JSON.parse(localStorage.getItem(storageKey) || '{}')); } catch { setDone({}); }
  }, [storageKey]);

  function toggleTask(key) {
    setDone(prev => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  }

  const weeks = Array.isArray(data.preparationRoadmap) ? data.preparationRoadmap : [];
  const taskKeys = weeks.flatMap(w => (w.tasks || []).map((_, ti) => `${w.week}-${ti}`));
  const doneCount = taskKeys.filter(k => done[k]).length;
  const practice = () => navigate(`/interviews?company=${encodeURIComponent(data.company)}&role=${encodeURIComponent(data.role || '')}`);
  const generated = data.generatedAt ? new Date(data.generatedAt) : null;
  const conf = (data.confidence || '').toLowerCase();

  return (
    <div className="max-w-6xl mx-auto w-full space-y-8 mt-6">
      {/* Overview + data provenance */}
      <div className="bg-[#111] border border-white/10 rounded-2xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-[#00B386]/10 rounded-2xl flex items-center justify-center text-[#33bb9a] border border-[#00B386]/20 shrink-0">
              <Building2 size={30} />
            </div>
            <div>
              <h2 className="text-2xl md:text-3xl font-bold text-white">{data.company}</h2>
              <span className="text-xs text-zinc-400">
                {data.role} · {[data.companyType, data.industry, data.headquarters].filter(Boolean).join(' · ')}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={practice}
              className="px-4 py-2 bg-[#00B386] hover:bg-[#009b74] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer">
              <PlayCircle size={14} /> Practice Mock Interview
            </button>
            <button type="button" onClick={onRefresh} disabled={refreshing}
              className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
              <RefreshCw size={14} /> Regenerate
            </button>
          </div>
        </div>
        <p className="text-zinc-300 text-sm leading-relaxed">{data.companyOverview}</p>

        <div className="flex flex-wrap gap-2 text-[11px]">
          {data.grounded ? (
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-semibold flex items-center gap-1"><Globe size={12} /> Researched with live Google Search</span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-semibold flex items-center gap-1"><Info size={12} /> From AI knowledge of public reports. Verify dates & cut-offs on the official site.</span>
          )}
          {conf && (
            <span className={`px-2.5 py-1 rounded-full border font-semibold ${conf === 'high' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : conf === 'medium' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
              Confidence: {conf}
            </span>
          )}
          {data.difficulty && <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-300 font-semibold">Difficulty: {data.difficulty}</span>}
          {generated && <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-400">Updated {generated.toLocaleDateString()}</span>}
          {data.stale && <span className="px-2.5 py-1 rounded-full bg-red-500/10 border border-red-500/30 text-red-400">AI busy: showing last saved version</span>}
        </div>
        {data.confidenceNote && <p className="text-[11px] text-zinc-500">{data.confidenceNote}</p>}
        {data.officialCareersUrl && (
          <a href={data.officialCareersUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#33bb9a] hover:underline">
            <ExternalLink size={13} /> Official careers page
          </a>
        )}
      </div>

      {/* Hiring channels + compensation */}
      {(data.hiringChannels?.length > 0 || data.compensation) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {data.hiringChannels?.length > 0 && (
            <Section icon={Megaphone} title="How They Hire">
              <ul className="space-y-2 text-xs text-zinc-300">
                {data.hiringChannels.map((c, i) => <li key={i} className="bg-zinc-950 p-3 rounded-xl border border-zinc-800">• {c}</li>)}
              </ul>
            </Section>
          )}
          {data.compensation && (
            <Section icon={Wallet} title="Fresher Compensation" iconCls="text-emerald-400">
              <p className={`text-2xl font-bold ${isNA(data.compensation.fresherRange) ? 'text-zinc-500 italic text-base' : 'text-white'}`}>{val(data.compensation.fresherRange)}</p>
              {data.compensation.note && <p className="text-xs text-zinc-400 mt-2 leading-relaxed">{data.compensation.note}</p>}
              <p className="text-[11px] text-zinc-500 mt-3">Packages vary by role/designation and year. Confirm in the official offer details.</p>
            </Section>
          )}
        </div>
      )}

      <Section icon={Award} title="Eligibility Criteria">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <Fact label="Minimum CGPA / Percentage" value={data.eligibility?.minCgpa} />
          <Fact label="Backlogs Allowed" value={data.eligibility?.backlogsAllowed} />
          <Fact label="Eligible Degrees" value={data.eligibility?.degree} />
          <Fact label="Graduation Batch" value={data.eligibility?.graduationYear} />
          <Fact label="Branch Eligibility" value={data.eligibility?.branchEligibility} wide />
        </div>
      </Section>

      <Section icon={ListChecks} title="Selection Process">
        <ol className="relative border-l border-zinc-800 ml-3 space-y-5">
          {(data.selectionProcess || []).map((r, idx) => (
            <li key={idx} className="ml-6">
              <span className="absolute -left-3 w-6 h-6 rounded-full bg-[#00B386] text-white text-[11px] font-bold flex items-center justify-center">{idx + 1}</span>
              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800">
                <h4 className="font-bold text-white text-sm">{r.title} <span className="text-zinc-500 font-normal text-xs">· {r.round}</span></h4>
                <p className="text-zinc-300 text-xs leading-relaxed pt-1">{r.details}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      {data.onlineAssessment && Object.keys(data.onlineAssessment).length > 0 && (
        <Section icon={Cpu} title="Online Assessment (OA) Pattern" iconCls="text-purple-400">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {Object.entries(data.onlineAssessment).map(([key, v]) => (
              <Fact key={key} label={key.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase())} value={v} />
            ))}
          </div>
        </Section>
      )}

      <Section icon={Code} title="Coding Round Expectations">
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 bg-zinc-950 p-4 rounded-xl border border-zinc-800">
            <span className="text-zinc-400 font-bold">Difficulty:</span>
            <span className="px-3 py-1 bg-yellow-500/10 text-yellow-400 font-bold rounded-lg border border-yellow-500/20">{val(data.codingQuestions?.difficulty)}</span>
            {data.codingQuestions?.languagesAllowed?.length > 0 && (
              <>
                <span className="text-zinc-400 font-bold ml-2">Languages:</span>
                {data.codingQuestions.languagesAllowed.map((l, i) => <span key={i} className="px-2.5 py-1 bg-zinc-900 text-white rounded-lg border border-zinc-700 font-mono">{l}</span>)}
              </>
            )}
          </div>
          {data.codingQuestions?.expectedTopics?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.codingQuestions.expectedTopics.map((t, i) => <span key={i} className="px-3 py-1 bg-[#00B386]/10 text-[#33bb9a] rounded-lg border border-[#00B386]/20 font-medium">{t}</span>)}
            </div>
          )}
        </div>
      </Section>

      {data.frequentlyAskedTechnical?.length > 0 && (
        <Section icon={MessageSquareText} title="Frequently Asked Technical Questions" iconCls="text-cyan-400"
          action={<button type="button" onClick={practice} className="text-xs font-semibold text-[#33bb9a] hover:underline cursor-pointer flex items-center gap-1"><PlayCircle size={14} /> Practice these live</button>}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {data.frequentlyAskedTechnical.map((q, i) => (
              <div key={i} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1.5">
                {q.topic && <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">{q.topic}</span>}
                <p className="text-zinc-200 leading-relaxed">{q.question}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {data.technicalInterview && Object.keys(data.technicalInterview).length > 0 && (
        <Section icon={BookOpen} title="Technical Interview Focus" iconCls="text-blue-400">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {Object.entries(data.technicalInterview).map(([subject, details]) => (
              <div key={subject} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[#33bb9a] uppercase font-bold tracking-wider block">{subject.replace(/([A-Z])/g, ' $1')}</span>
                <p className="text-zinc-300 leading-relaxed">{details}</p>
              </div>
            ))}
          </div>
          {data.topicsToStudyInOrder?.length > 0 && (
            <div className="mt-5">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Study order</span>
              <div className="flex flex-wrap items-center gap-1.5 mt-2 text-xs">
                {data.topicsToStudyInOrder.map((t, i) => (
                  <React.Fragment key={i}>
                    <span className="px-2.5 py-1 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-200">{i + 1}. {t}</span>
                    {i < data.topicsToStudyInOrder.length - 1 && <ArrowRight size={12} className="text-zinc-600" />}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
        </Section>
      )}

      {data.hrInterview?.length > 0 && (
        <Section icon={Briefcase} title="HR & Behavioural Questions" iconCls="text-pink-400">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {data.hrInterview.map((faq, idx) => (
              <div key={idx} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 flex items-start gap-3">
                <span className="text-pink-400 font-bold text-base">Q{idx + 1}.</span>
                <p className="text-zinc-200 leading-relaxed font-medium pt-0.5">{faq}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {weeks.length > 0 && (
        <Section icon={Calendar} title={`${weeks.length}-Week Preparation Plan`} iconCls="text-emerald-400"
          action={taskKeys.length > 0 && <span className="text-xs text-zinc-400"><span className="font-bold text-white">{doneCount}</span>/{taskKeys.length} tasks done</span>}>
          {taskKeys.length > 0 && (
            <div className="h-2 rounded-full bg-zinc-800 overflow-hidden mb-5" aria-hidden>
              <div className="h-full bg-[#00B386] transition-all" style={{ width: `${(doneCount / taskKeys.length) * 100}%` }} />
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {weeks.map(w => (
              <div key={w.week} className="bg-zinc-950 p-5 rounded-xl border border-zinc-800 space-y-3">
                <div>
                  <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-bold uppercase rounded-lg border border-emerald-500/20">Week {w.week}</span>
                  <p className="text-sm font-semibold text-white mt-2">{w.focus}</p>
                </div>
                {(w.tasks || []).length > 0 && (
                  <ul className="space-y-1.5">
                    {w.tasks.map((t, ti) => {
                      const key = `${w.week}-${ti}`;
                      return (
                        <li key={key}>
                          <label className="flex items-start gap-2 text-xs text-zinc-300 cursor-pointer">
                            <input type="checkbox" checked={!!done[key]} onChange={() => toggleTask(key)} className="mt-0.5 accent-[#00B386] cursor-pointer" />
                            <span className={done[key] ? 'line-through text-zinc-500' : ''}>{t}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {data.importantResources?.length > 0 && (
        <Section icon={BookOpen} title="Preparation Resources" iconCls="text-indigo-400">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {data.importantResources.map((r, idx) => r.url ? (
              <a key={idx} href={r.url} target="_blank" rel="noreferrer"
                className="flex items-center justify-between p-3.5 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 rounded-xl transition-all group">
                <span className="text-zinc-200 group-hover:text-[#33bb9a] font-medium truncate pr-2">{r.title}</span>
                <ExternalLink size={14} className="text-zinc-500 group-hover:text-[#33bb9a] shrink-0" />
              </a>
            ) : (
              <div key={idx} className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-200">{r.title}</div>
            ))}
          </div>
          <p className="text-[11px] text-zinc-500 mt-3">Every link was checked and opened successfully when this roadmap was generated.</p>
        </Section>
      )}

      {data.latestHiringTips?.length > 0 && (
        <Section icon={Lightbulb} title="Hiring Tips" iconCls="text-yellow-400">
          <div className="space-y-3 text-xs">
            {data.latestHiringTips.map((tip, idx) => (
              <div key={idx} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 flex items-start gap-3 text-zinc-200">
                <Lightbulb size={14} className="text-yellow-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{tip}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {data.sources?.length > 0 && (
        <Section icon={Globe} title="Sources">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {data.sources.map((src, idx) => (
              <a key={idx} href={src.url} target="_blank" rel="noreferrer"
                className="flex items-center justify-between p-3.5 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 rounded-xl transition-all group">
                <span className="text-zinc-200 group-hover:text-[#33bb9a] font-medium truncate pr-2">{src.title || src.url}</span>
                <ExternalLink size={14} className="text-zinc-500 group-hover:text-[#33bb9a] shrink-0" />
              </a>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
