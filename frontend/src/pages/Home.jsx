// Landing page: short intro, live numbers, the three tools, and a footer.
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { ProgressCard, SampleReportCard } from '../components/HomeCards';
import { ArrowRight, FileText, Map as MapIcon, MessageSquare } from 'lucide-react';

// [key in /api/stats response, label]
const STAT_TILES = [
  ['users', 'students signed up'],
  ['resumes', 'resumes checked'],
  ['interviews', 'mock interviews'],
  ['companies', 'companies covered'],
];

const TOOLS = [
  {
    icon: FileText,
    title: 'Resume check',
    desc: 'Upload a PDF and get a 0–100 score from the same kind of checks an ATS runs: keywords, sections, formatting, numbers in your bullet points. Paste a job description to see which words you are missing.',
    link: '/resume',
    cta: 'Check my resume',
  },
  {
    icon: MapIcon,
    title: 'Company roadmaps',
    desc: 'Type a company and the role you want. You get the interview rounds, the topics each round tends to cover, and a week-by-week study plan.',
    link: '/companies',
    cta: 'Pick a company',
  },
  {
    icon: MessageSquare,
    title: 'Mock interviews',
    desc: 'Five questions, one at a time, for the company and level you choose. Answer in your own words and get a score with notes on what to fix.',
    link: '/interviews',
    cta: 'Start a mock',
  },
];

function Footer() {
  return (
    <footer className="border-t border-zinc-800 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between text-sm text-zinc-500">
        <p>
          <span className="text-white font-semibold">Crack<span className="text-[#00B386]">Nest</span></span>
          {' '}· placement prep for students · {new Date().getFullYear()}
        </p>
        <nav className="flex flex-wrap gap-x-5 gap-y-2">
          <Link to="/resume" className="hover:text-white transition-colors">Resume check</Link>
          <Link to="/companies" className="hover:text-white transition-colors">Roadmaps</Link>
          <Link to="/interviews" className="hover:text-white transition-colors">Mock interviews</Link>
          <Link to="/analytics" className="hover:text-white transition-colors">Analytics</Link>
        </nav>
      </div>
    </footer>
  );
}

export default function Home({ user }) {
  const [stats, setStats] = useState(null);

  // Load the real counts once when the page opens
  useEffect(() => {
    api.get('/stats').then(setStats).catch(() => {});
  }, []);

  const firstName = user?.name?.split(' ')[0];

  return (
    <div className="flex flex-col min-h-screen w-full">
      {/* Intro */}
      <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-32 pb-16">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_400px] gap-12 xl:gap-20 items-center">
        <div>
        <p className="text-sm font-medium text-[#00B386] mb-4">
          {user ? `Hi ${firstName}, good to see you again.` : 'From resume to offer letter'}
        </p>
        <h1 className="text-4xl sm:text-5xl xl:text-6xl font-bold text-white leading-[1.1] max-w-3xl text-balance">
          {user
            ? 'Pick up where you left off.'
            : 'Get ready for placement interviews, one step at a time.'}
        </h1>
        <p className="mt-6 max-w-2xl text-zinc-400 text-lg leading-relaxed">
          {user
            ? 'Your resume scores, roadmaps and past interviews are saved to your account. Check Analytics to see what to work on next.'
            : 'Check your resume against what recruiters\' software looks for, see how a specific company interviews, and practise answering out loud before the real thing.'}
        </p>

        <div className="mt-10 flex flex-wrap gap-3">
          {user ? (
            <>
              <Link to="/interviews" className="inline-flex items-center gap-2 px-6 py-3 bg-[#00B386] hover:bg-[#009973] text-white rounded-lg font-semibold transition-colors">
                Continue practising <ArrowRight size={18} />
              </Link>
              <Link to="/analytics" className="px-6 py-3 border border-zinc-700 hover:border-zinc-500 text-white rounded-lg font-semibold transition-colors">
                See my progress
              </Link>
            </>
          ) : (
            <>
              <Link to="/signup" className="inline-flex items-center gap-2 px-6 py-3 bg-[#00B386] hover:bg-[#009973] text-white rounded-lg font-semibold transition-colors">
                Create a free account <ArrowRight size={18} />
              </Link>
              <Link to="/login" className="px-6 py-3 border border-zinc-700 hover:border-zinc-500 text-white rounded-lg font-semibold transition-colors">
                Log in
              </Link>
            </>
          )}
        </div>

        </div>

        {/* Right side: the user's own numbers, or an example report for visitors */}
        {user ? <ProgressCard /> : <SampleReportCard />}
        </div>

        {/* Live numbers from the database ("–" while loading or if the server is down) */}
        <dl className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-y-6 border-t border-zinc-800 pt-8">
          {STAT_TILES.map(([key, label]) => (
            <div key={key}>
              <dt className="sr-only">{label}</dt>
              <dd className="text-3xl font-bold text-white tabular">
                {stats ? Number(stats[key] || 0).toLocaleString('en-IN') : '–'}
              </dd>
              <dd className="text-sm text-zinc-500 mt-1">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* The three tools */}
      <section className="border-t border-zinc-800 bg-zinc-900/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">What's inside</h2>
          <p className="text-zinc-400 mb-12 max-w-xl">Three tools. Use them in any order, though most people start with the resume.</p>

          <div className="grid md:grid-cols-3 gap-px bg-zinc-800 border border-zinc-800 rounded-xl overflow-hidden">
            {TOOLS.map(({ icon: Icon, title, desc, link, cta }) => (
              <div key={title} className="bg-zinc-950 p-7 flex flex-col">
                <Icon size={22} className="text-[#00B386] mb-5" />
                <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed mb-6 flex-1">{desc}</p>
                <Link to={link} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00B386] hover:underline underline-offset-4">
                  {cta} <ArrowRight size={15} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Suggested order */}
      <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-20">
        <h2 className="text-2xl md:text-3xl font-bold text-white mb-10">A sensible order to do things in</h2>
        <ol className="grid md:grid-cols-3 gap-10">
          {[
            ['Fix the resume first', 'If an ATS filters you out, nobody reads it. Get the score up and the obvious gaps closed.'],
            ['Study for one company', 'Choose the company you care most about and follow its roadmap for a couple of weeks.'],
            ['Practise, then review', 'Do a mock interview, read the feedback, and do another. Analytics shows which topics keep costing you marks.'],
          ].map(([t, d], i) => (
            <li key={t} className="border-l-2 border-zinc-800 pl-5">
              <span className="text-sm font-semibold text-zinc-500 tabular">Step {i + 1}</span>
              <h3 className="text-lg font-semibold text-white mt-1 mb-2">{t}</h3>
              <p className="text-zinc-400 text-sm leading-relaxed">{d}</p>
            </li>
          ))}
        </ol>

        {!user && (
          <div className="mt-20 border border-zinc-800 rounded-xl p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <h2 className="text-xl font-bold text-white">It's free to use.</h2>
              <p className="text-zinc-400 mt-1">Sign up with an email address and your progress is saved.</p>
            </div>
            <Link to="/signup" className="inline-flex items-center gap-2 px-6 py-3 bg-[#00B386] hover:bg-[#009973] text-white rounded-lg font-semibold transition-colors self-start md:self-auto">
              Sign up <ArrowRight size={18} />
            </Link>
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
