// Shared page layout for Login and Signup:
// branding on the left (large screens only), the form on the right.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { BASE } from '../services/api';

// "Continue with LinkedIn" + an "or" divider.
// Only shown when the backend has LinkedIn keys set up (GET /auth/providers).
export function LinkedInButton() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    api.get('/auth/providers').then(p => setEnabled(!!p.linkedin)).catch(() => {});
  }, []);

  if (!enabled) return null;
  return (
    <div className="space-y-4">
      {/* A full page navigation (not fetch): the browser goes to LinkedIn and comes back */}
      <a
        href={`${BASE}/auth/linkedin`}
        className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-white text-sm font-semibold transition-colors"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
        </svg>
        Continue with LinkedIn
      </a>
      <div className="flex items-center gap-3 text-xs text-zinc-500">
        <span className="flex-1 h-px bg-zinc-800" />
        or use email
        <span className="flex-1 h-px bg-zinc-800" />
      </div>
    </div>
  );
}

// Same look for every text input on the auth pages
export const authInputClass =
  'w-full pl-11 pr-4 py-3 rounded-lg bg-zinc-900 border border-zinc-700 text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#00B386] focus:ring-1 focus:ring-[#00B386] transition-colors';

export const authButtonClass =
  'w-full py-3 bg-[#00B386] hover:bg-[#009973] text-white font-semibold rounded-lg text-sm transition-colors cursor-pointer disabled:opacity-50 mt-2';

// Small spinner + text, shown inside the submit button while waiting
export function ButtonSpinner({ text }) {
  return (
    <span className="flex items-center justify-center gap-2">
      <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
      {text}
    </span>
  );
}

// compact = slightly smaller heading (the signup form is taller)
export default function AuthLayout({ title, subtitle, children, bottomText, bottomLinkText, bottomLinkHref, compact = false }) {
  return (
    <div className="flex w-full min-h-screen">
      {/* Left: a plain panel saying what the account gets you (large screens only) */}
      <aside className="hidden lg:flex w-[42%] max-w-xl flex-col justify-between border-r border-zinc-800 bg-zinc-900/50 px-12 pt-32 pb-12">
        <div>
          <h2 className="text-3xl font-bold text-white leading-snug">
            Your account keeps<br />everything in one place.
          </h2>
          <ul className="mt-8 space-y-5 text-zinc-400">
            <li className="flex gap-3"><span className="text-[#00B386] font-semibold tabular">01</span><span>Every resume you upload, with its score, so you can see it improve.</span></li>
            <li className="flex gap-3"><span className="text-[#00B386] font-semibold tabular">02</span><span>Roadmaps for the companies you're targeting.</span></li>
            <li className="flex gap-3"><span className="text-[#00B386] font-semibold tabular">03</span><span>Transcripts and feedback from your mock interviews.</span></li>
          </ul>
        </div>
        <p className="text-sm text-zinc-500">Free for students. No card needed.</p>
      </aside>

      {/* Right: the form */}
      <div className="flex-1 flex flex-col justify-center items-center px-4 pb-12">
        <div className={`w-full ${compact ? 'mt-24' : 'mt-28'} max-w-sm space-y-6`}>
          <div className="space-y-1.5">
            <h1 className={`${compact ? 'text-2xl' : 'text-3xl'} font-bold tracking-tight text-white`}>{title}</h1>
            <p className="text-zinc-400">{subtitle}</p>
          </div>
          <div className="space-y-4 w-full">{children}</div>
          {bottomText && (
            <p className="pt-2 text-sm text-zinc-500">
              {bottomText}{' '}
              <Link to={bottomLinkHref} className="text-[#00B386] hover:underline underline-offset-4 font-medium">{bottomLinkText}</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
