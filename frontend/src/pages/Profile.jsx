// Profile page (opened by clicking your name in the navbar).
// Shows your details, stats, badges and activity calendar,
// lets you edit your info and change (or set) your password.
// Data: GET/PUT /profile, POST /profile/password
import React, { useEffect, useState } from 'react';
import { Pencil, Save, X, KeyRound, Mail, CalendarDays, GraduationCap, Briefcase, Flame, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import ActivityCalendar from '../components/ActivityCalendar';

const inputClass =
  'w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00B386]';
const cardClass = 'bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6';

// LinkedIn logo (lucide no longer ships brand icons)
const LinkedinIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
  </svg>
);

// First letters of the first two words, e.g. "Abhishek Sinha" -> "AS"
const initials = name => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');

function Avatar({ user }) {
  const [broken, setBroken] = useState(false);
  if (user.avatar && !broken) {
    return <img src={user.avatar} alt="" onError={() => setBroken(true)} className="w-20 h-20 rounded-full object-cover border border-zinc-700" />;
  }
  return (
    <div className="w-20 h-20 rounded-full bg-[#00B386]/15 border border-[#00B386]/40 flex items-center justify-center text-2xl font-bold text-[#00B386]">
      {initials(user.name)}
    </div>
  );
}

function StatCard({ label, value, hint }) {
  return (
    <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-xl p-4">
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="text-2xl font-bold text-white mt-1">{value}</p>
      {hint && <p className="text-[11px] text-zinc-500 mt-0.5">{hint}</p>}
    </div>
  );
}

// Edit form for name, college, graduation year, target role
function EditDetails({ user, onSaved, onCancel }) {
  const [form, setForm] = useState({
    name: user.name,
    college: user.college,
    graduationYear: user.graduationYear ?? '',
    targetRole: user.targetRole,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = field => e => setForm(f => ({ ...f, [field]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { user: updated } = await api.put('/profile', form);
      onSaved(updated);
    } catch (err) {
      setError(err.message || 'Could not save your profile');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid sm:grid-cols-2 gap-4 mt-6">
      <label className="text-xs text-zinc-400 space-y-1">
        <span>Full name</span>
        <input className={inputClass} value={form.name} onChange={set('name')} required minLength={2} maxLength={100} />
      </label>
      <label className="text-xs text-zinc-400 space-y-1">
        <span>College</span>
        <input className={inputClass} value={form.college} onChange={set('college')} placeholder="Enter college" maxLength={150} />
      </label>
      <label className="text-xs text-zinc-400 space-y-1">
        <span>Graduation year</span>
        <input className={inputClass} type="number" min="1980" max="2040" value={form.graduationYear} onChange={set('graduationYear')} placeholder="Enter graduation year" />
      </label>
      <label className="text-xs text-zinc-400 space-y-1">
        <span>Target role</span>
        <input className={inputClass} value={form.targetRole} onChange={set('targetRole')} placeholder="Enter job role" maxLength={100} />
      </label>
      {error && <p className="sm:col-span-2 text-sm text-red-400">{error}</p>}
      <div className="sm:col-span-2 flex gap-2">
        <button type="submit" disabled={saving} className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#00B386] hover:bg-[#009973] disabled:opacity-60 cursor-pointer">
          <Save size={14} /> {saving ? 'Saving…' : 'Save changes'}
        </button>
        <button type="button" onClick={onCancel} className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-zinc-300 border border-zinc-700 hover:bg-zinc-800 cursor-pointer">
          <X size={14} /> Cancel
        </button>
      </div>
    </form>
  );
}

// Change password (or set one, for accounts created with LinkedIn)
function PasswordForm({ hasPassword, onDone }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (next !== confirm) return setStatus({ type: 'error', text: 'The new passwords do not match' });
    setSaving(true);
    setStatus({ type: '', text: '' });
    try {
      const res = await api.post('/profile/password', { currentPassword: current, newPassword: next });
      setStatus({ type: 'ok', text: res.message });
      setCurrent(''); setNext(''); setConfirm('');
      onDone();
    } catch (err) {
      setStatus({ type: 'error', text: err.message || 'Could not change your password' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <h3 className="text-base font-semibold text-white flex items-center gap-2">
        <KeyRound size={16} className="text-[#00B386]" /> {hasPassword ? 'Change password' : 'Set a password'}
      </h3>
      {!hasPassword && <p className="text-xs text-zinc-400">You signed up with LinkedIn. Set a password to also log in with your email.</p>}
      {hasPassword && (
        <input className={inputClass} type="password" value={current} onChange={e => setCurrent(e.target.value)} placeholder="Current password" required autoComplete="current-password" />
      )}
      <input className={inputClass} type="password" value={next} onChange={e => setNext(e.target.value)} placeholder="New password (min 6 characters)" required minLength={6} autoComplete="new-password" />
      <input className={inputClass} type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Confirm new password" required minLength={6} autoComplete="new-password" />
      {status.text && <p className={`text-sm ${status.type === 'ok' ? 'text-[#00B386]' : 'text-red-400'}`}>{status.text}</p>}
      <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#00B386] hover:bg-[#009973] disabled:opacity-60 cursor-pointer">
        {saving ? 'Saving…' : hasPassword ? 'Update password' : 'Set password'}
      </button>
    </form>
  );
}

export default function Profile({ onUserChange }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  const load = () => api.get('/profile').then(setData).catch(err => setError(err.message || 'Could not load your profile'));
  useEffect(() => { load(); }, []);

  if (error) return <div className="min-h-screen pt-28 px-4 text-center text-red-400">{error}</div>;
  if (!data) {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#00B386]" />
      </div>
    );
  }

  const { user, stats, badges } = data;
  const memberSince = new Date(user.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  function handleSaved(updated) {
    setData(d => ({ ...d, user: updated }));
    setEditing(false);
    onUserChange?.({ name: updated.name, avatar: updated.avatar }); // keeps the navbar name in sync
  }

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 max-w-5xl mx-auto text-white space-y-6">
      {/* Header card: avatar, name, details */}
      <section className={cardClass}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <Avatar user={user} />
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold truncate">{user.name}</h1>
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-sm text-zinc-400">
              <span className="flex items-center gap-1.5"><Mail size={14} /> {user.email}</span>
              <span className="flex items-center gap-1.5"><CalendarDays size={14} /> Member since {memberSince}</span>
              <span className="flex items-center gap-1.5"><Flame size={14} className="text-orange-400" /> {user.streak}-day login streak</span>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-1 text-sm text-zinc-400">
              <span className="flex items-center gap-1.5"><GraduationCap size={14} /> {user.college || 'College not added'}{user.graduationYear ? ` · Class of ${user.graduationYear}` : ''}</span>
              <span className="flex items-center gap-1.5"><Briefcase size={14} /> {user.targetRole || 'Target role not added'}</span>
            </div>
          </div>
          {!editing && (
            <button onClick={() => setEditing(true)} className="self-start flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-zinc-200 border border-zinc-700 hover:bg-zinc-800 cursor-pointer">
              <Pencil size={14} /> Edit profile
            </button>
          )}
        </div>
        {editing && <EditDetails user={user} onSaved={handleSaved} onCancel={() => setEditing(false)} />}
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Mock interviews" value={stats.interviews} />
        <StatCard label="Average interview score" value={stats.interviews ? `${stats.avgScore}/10` : '–'} hint={stats.interviews ? `Best: ${stats.bestScore}/10` : 'No interviews yet'} />
        <StatCard label="Resume analyses" value={stats.resumes} />
        <StatCard label="Best ATS score" value={stats.resumes ? `${stats.bestAts}/100` : '–'} hint={stats.resumes ? `Latest: ${stats.latestAts}/100` : 'No resumes yet'} />
        <StatCard label="Login streak" value={`${user.streak} ${user.streak === 1 ? 'day' : 'days'}`} />
        <StatCard label="Badges earned" value={badges.length} />
      </section>

      {/* Activity heatmap */}
      <ActivityCalendar />

      {/* Badges */}
      <section className={cardClass}>
        <h3 className="text-base font-semibold mb-4">Badges</h3>
        {badges.length ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {badges.map(b => (
              <div key={b.id} className="flex items-start gap-3 p-3 rounded-xl bg-zinc-950/60 border border-zinc-800">
                <span className="text-2xl leading-none">{b.icon}</span>
                <div>
                  <p className="text-sm font-semibold">{b.title}</p>
                  {b.description && <p className="text-xs text-zinc-400 mt-0.5">{b.description}</p>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-zinc-400">No badges yet. Finish mock interviews and resume analyses to earn them.</p>
        )}
      </section>

      {/* Security */}
      <section className="grid md:grid-cols-2 gap-6">
        <div className={cardClass}>
          <PasswordForm hasPassword={user.hasPassword} onDone={load} />
        </div>
        <div className={cardClass}>
          <h3 className="text-base font-semibold mb-4">Sign-in methods</h3>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-zinc-300"><Mail size={15} /> Email & password</span>
              {user.hasPassword
                ? <span className="flex items-center gap-1 text-[#00B386]"><CheckCircle2 size={14} /> Active</span>
                : <span className="text-zinc-500">Not set</span>}
            </li>
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-zinc-300"><LinkedinIcon /> LinkedIn</span>
              {user.linkedinConnected
                ? <span className="flex items-center gap-1 text-[#00B386]"><CheckCircle2 size={14} /> Connected</span>
                : <span className="text-zinc-500">Not connected</span>}
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
