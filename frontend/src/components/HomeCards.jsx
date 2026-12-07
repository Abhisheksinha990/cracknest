// Cards on the right side of the home page.
//   ProgressCard     -> logged-in users: their real scores and what to do next
//   ScoringCard      -> visitors: how a resume is scored (the real weights)
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flame, LayoutTemplate, ListChecks, Search, TrendingUp } from 'lucide-react';
import api from '../services/api';

const cardClass = 'w-full rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-sm';

// Label, value and a thin bar. value is null when there is no data yet.
function Meter({ label, value, max, empty }) {
  const has = value != null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-zinc-400">{label}</span>
        {has
          ? <span className="text-lg font-semibold text-white tabular">{value}<span className="text-sm font-normal text-zinc-500">/{max}</span></span>
          : <span className="text-sm text-zinc-500">{empty}</span>}
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-zinc-800 overflow-hidden" aria-hidden>
        <div className="h-full rounded-full bg-[#00B386]" style={{ width: `${has ? Math.min(100, (value / max) * 100) : 0}%` }} />
      </div>
    </div>
  );
}

// The single most useful next step, based on what the user has done so far
function nextStep({ resumes, latestAts, interviews, avgScore }) {
  if (!resumes) return { text: 'Upload your resume to get your first ATS score.', cta: 'Check my resume', to: '/resume' };
  if (latestAts < 75) return { text: `Your latest resume scored ${latestAts}. Fix the top issues and check it again.`, cta: 'Improve my resume', to: '/resume' };
  if (!interviews) return { text: 'Your resume is in good shape. Try your first mock interview.', cta: 'Start a mock', to: '/interviews' };
  if (avgScore < 7) return { text: `You average ${avgScore}/10 in interviews. See which topics cost you marks.`, cta: 'See weak spots', to: '/analytics' };
  return { text: 'Strong scores so far. Prepare for a specific company next.', cta: 'Pick a company', to: '/companies' };
}

export function ProgressCard() {
  const [data, setData] = useState(null);
  const [trend, setTrend] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api.get('/profile').then(setData).catch(() => setFailed(true));
    api.get('/analytics/progress').then(r => setTrend((r.score_trend || []).slice(-8))).catch(() => {});
  }, []);

  if (failed) {
    return (
      <aside className={cardClass}>
        <h2 className="font-semibold text-white">Your progress</h2>
        <p className="mt-2 text-sm text-zinc-400">We couldn't load your scores just now. Refresh the page to try again.</p>
      </aside>
    );
  }
  if (!data) return <aside className={`${cardClass} min-h-[340px] animate-pulse`} aria-label="Loading your progress" />;

  const { stats, user } = data;
  const step = nextStep(stats);
  return (
    <aside className={cardClass}>
      <div className="flex items-center justify-between gap-3 mb-6">
        <h2 className="font-semibold text-white">Your progress</h2>
        <span className="flex items-center gap-1.5 text-sm text-zinc-400">
          <Flame size={15} className="text-amber-500" /> {user.streak}-day streak
        </span>
      </div>

      <div className="space-y-5">
        <Meter label="Latest resume score" value={stats.resumes ? stats.latestAts : null} max={100} empty="No resume yet" />
        <Meter label="Average interview score" value={stats.interviews ? stats.avgScore : null} max={10} empty="No interviews yet" />
      </div>

      {trend.length > 1 && (
        <div className="mt-6">
          <p className="text-sm text-zinc-400 mb-2">Last {trend.length} interviews</p>
          <div className="flex items-end gap-1.5 h-14" role="img" aria-label={`Interview scores, oldest to newest: ${trend.map(t => t.score).join(', ')} out of 10`}>
            {trend.map((t, i) => (
              <div key={i} title={`${t.score}/10`} className={`flex-1 max-w-10 rounded-t ${i === trend.length - 1 ? 'bg-[#00B386]' : 'bg-zinc-700'}`} style={{ height: `${Math.max(6, Math.min(100, t.score * 10))}%` }} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 pt-5 border-t border-zinc-800">
        <p className="text-xs font-medium text-zinc-500">Next step</p>
        <p className="mt-1 text-sm text-zinc-300 leading-relaxed">{step.text}</p>
        <Link to={step.to} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#00B386] hover:underline underline-offset-4">
          {step.cta} <ArrowRight size={15} />
        </Link>
      </div>
    </aside>
  );
}

// The real scoring weights (keep in step with backend/services/ats/scorer.js)
const SCORE_PARTS = [
  { icon: Search, label: 'Keywords', points: 30, desc: 'Skills the role or job description asks for' },
  { icon: TrendingUp, label: 'Impact', points: 30, desc: 'Numbers, results and strong action verbs' },
  { icon: LayoutTemplate, label: 'Format and layout', points: 28, desc: 'Fonts, alignment, margins and columns' },
  { icon: ListChecks, label: 'Sections and contact', points: 12, desc: 'Education, projects, email and links' },
];

// Visitors: how a resume is scored
export function ScoringCard() {
  return (
    <aside className="w-full rounded-xl border border-zinc-800 bg-zinc-900 shadow-xl shadow-zinc-500/10 overflow-hidden">
      <div className="flex items-end justify-between gap-4 px-6 sm:px-7 py-6 bg-[#00664d]">
        <div>
          <h2 className="text-lg font-semibold text-[#fff]">How your resume is scored</h2>
          <p className="mt-1 text-sm text-[#d5f2e8]">Same resume, same score, every time</p>
        </div>
        <p className="shrink-0 text-right leading-none text-[#fff]">
          <span className="block text-4xl font-bold tabular">100</span>
          <span className="block mt-1 text-xs text-[#d5f2e8]">points</span>
        </p>
      </div>
      <ul className="px-6 sm:px-7 py-6 space-y-5">
        {SCORE_PARTS.map(({ icon: Icon, label, points, desc }) => (
          <li key={label} className="flex gap-4">
            <span className="shrink-0 w-10 h-10 rounded-lg bg-[#00B386]/10 text-[#00B386] flex items-center justify-center" aria-hidden><Icon size={19} /></span>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-semibold text-white">{label}</h3>
                <span className="text-sm font-semibold text-white tabular">{points}</span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">{desc}</p>
              <div className="mt-2 h-1.5 rounded-full bg-zinc-800" aria-hidden>
                <div className="h-full rounded-full bg-[#00B386]" style={{ width: `${points}%` }} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
