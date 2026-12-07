// Cards on the right side of the home page.
//   ProgressCard     -> logged-in users: their real scores and what to do next
//   SampleReportCard -> visitors: an example of a resume report (clearly labelled)
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AlertTriangle, CheckCircle2, Flame } from 'lucide-react';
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

// Score ring in the corner of the sample resume
function ScoreRing({ score }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <div className="relative w-16 h-16 shrink-0" role="img" aria-label={`Example ATS score: ${score} out of 100`}>
      <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="5" className="stroke-zinc-800" />
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="5" strokeLinecap="round" stroke="#00B386" strokeDasharray={`${(c * score) / 100} ${c}`} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-white tabular">{score}</span>
    </div>
  );
}

function SampleSection({ title, children }) {
  return (
    <section className="mt-5">
      <h3 className="text-xs font-semibold text-white border-b border-zinc-700 pb-1 mb-2">{title}</h3>
      {children}
    </section>
  );
}

// A made-up resume with the kind of mark-up the resume check gives
export function SampleReportCard() {
  return (
    <figure className="w-full">
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 shadow-xl shadow-zinc-500/10 px-6 sm:px-7 pt-6 pb-24">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xl font-bold text-white">Ananya Rao</p>
            <p className="text-xs text-zinc-400 mt-1">Software Engineer, Pune</p>
            <p className="text-xs text-zinc-500 mt-0.5">ananya@example.com</p>
          </div>
          <div className="flex flex-col items-center gap-1">
            <ScoreRing score={72} />
            <span className="text-xs text-zinc-400">ATS score</span>
          </div>
        </div>

        <SampleSection title="Skills">
          <p className="text-xs text-zinc-400 leading-relaxed">
            Java, React, Node.js, MongoDB, Git
            <span className="ml-2 whitespace-nowrap rounded border border-dashed border-amber-500 px-1.5 py-0.5 text-amber-500">+ Docker</span>
          </p>
        </SampleSection>

        <SampleSection title="Projects">
          <p className="text-xs font-medium text-zinc-300">Campus Event Portal</p>
          <ul className="mt-1.5 space-y-2 text-xs text-zinc-400 leading-relaxed">
            <li className="flex gap-2">
              <CheckCircle2 size={14} className="shrink-0 mt-0.5 text-[#00B386]" />
              Cut page load time by 40% with image caching
            </li>
            <li className="flex gap-2 -mx-2 px-2 py-1.5 rounded bg-amber-500/15 text-zinc-200">
              <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-500" />
              Worked on the login and registration module
            </li>
          </ul>
        </SampleSection>
      </div>

      {/* The suggested fix, overlapping the bottom of the page like a sticky comment */}
      <div className="relative -mt-20 ml-6 sm:ml-12 rounded-lg border border-zinc-700 bg-zinc-900 shadow-lg p-4">
        <p className="text-xs font-semibold text-[#00B386]">Suggested rewrite</p>
        <p className="mt-1.5 text-sm text-white leading-relaxed">
          Built login and registration with JWT, used by <span className="whitespace-nowrap rounded bg-[#00B386]/15 px-1 text-[#00B386] font-medium">[N students]</span>
        </p>
        <p className="mt-2 text-xs text-zinc-500">Says what you did, how, and the result.</p>
      </div>
      <figcaption className="mt-3 text-xs text-zinc-500 text-right">Example resume check</figcaption>
    </figure>
  );
}
