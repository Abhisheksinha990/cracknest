// Signup page: name, email, password (+ confirm) -> POST /auth/signup -> logged in.
import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { Lock, Mail, User, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';
import AuthLayout, { authInputClass, authButtonClass, ButtonSpinner, LinkedInButton } from '../components/AuthLayout';

// Rough password strength: 1 point each for length 6+, length 10+, uppercase, digit, symbol
function calcStrength(pass) {
  if (!pass) return { score: 0, label: 'Empty', color: 'bg-zinc-700' };
  let points = 0;
  if (pass.length >= 6) points++;
  if (pass.length >= 10) points++;
  if (/[A-Z]/.test(pass)) points++;
  if (/[0-9]/.test(pass)) points++;
  if (/[^A-Za-z0-9]/.test(pass)) points++;
  if (points <= 2) return { score: 25, label: 'Weak', color: 'bg-red-500' };
  if (points === 3) return { score: 50, label: 'Fair', color: 'bg-amber-500' };
  if (points === 4) return { score: 75, label: 'Good', color: 'bg-blue-500' };
  return { score: 100, label: 'Strong', color: 'bg-emerald-500' };
}

export default function Signup({ onLogin, user }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Already logged in? Go home.
  if (user) return <Navigate to="/" replace />;

  const strength = calcStrength(password);
  const passwordsMatch = password.length > 0 && confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) { setError('Please enter your full name'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }
    setLoading(true);
    setError('');
    try {
      const data = await api.post('/auth/signup', { name: name.trim(), email: email.trim(), password });
      onLogin(data.user, data.token);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  const strengthTextColor =
    strength.score <= 25 ? 'text-red-400' : strength.score <= 50 ? 'text-amber-400' : strength.score <= 75 ? 'text-blue-400' : 'text-emerald-400';
  const confirmBorder =
    passwordsMismatch ? 'border-red-500' : passwordsMatch ? 'border-emerald-500' : 'border-zinc-700 focus:border-[#00B386]';

  return (
    <AuthLayout
      compact
      title="Create an account"
      subtitle="Takes about a minute. Your progress is saved from day one."
      bottomText="Already have an account?" bottomLinkText="Log In" bottomLinkHref="/login"
    >
      <LinkedInButton />
      <form onSubmit={handleSubmit} className="w-full space-y-3.5">
        {error && <p className="text-red-400 text-sm">{error}</p>}

        <div className="relative">
          <User size={16} className="absolute left-4 top-3.5 text-zinc-400" />
          <input type="text" placeholder="Full Name" value={name} onChange={e => setName(e.target.value)}
            className={authInputClass} required autoFocus />
        </div>

        <div className="relative">
          <Mail size={16} className="absolute left-4 top-3.5 text-zinc-400" />
          <input type="email" placeholder="Email address" value={email} onChange={e => setEmail(e.target.value)}
            className={authInputClass} required />
        </div>

        <div className="relative">
          <Lock size={16} className="absolute left-4 top-3.5 text-zinc-400" />
          <input type="password" placeholder="Password (min. 6 characters)" value={password} onChange={e => setPassword(e.target.value)}
            className={authInputClass} required />
        </div>

        {/* Password strength bar */}
        {password.length > 0 && (
          <div className="space-y-1 px-1">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-400">Security:</span>
              <span className={`font-semibold ${strengthTextColor}`}>{strength.label}</span>
            </div>
            <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
              <div className={`h-full transition-all duration-300 ${strength.color}`} style={{ width: `${strength.score}%` }} />
            </div>
          </div>
        )}

        {/* Confirm password: border turns green/red as you type */}
        <div className="relative">
          <ShieldCheck size={16} className="absolute left-4 top-3.5 text-zinc-400" />
          <input type="password" placeholder="Confirm Password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
            className={`w-full pl-11 pr-10 py-3 rounded-lg bg-zinc-900 border text-white placeholder-zinc-500 text-sm focus:outline-none transition-all ${confirmBorder}`}
            required />
          {passwordsMatch && <CheckCircle2 size={16} className="absolute right-3.5 top-3.5 text-emerald-400" />}
          {passwordsMismatch && <AlertCircle size={16} className="absolute right-3.5 top-3.5 text-red-400" />}
        </div>
        {passwordsMismatch && <p className="text-xs text-red-400 px-1">Passwords do not match.</p>}

        <button type="submit" disabled={loading || passwordsMismatch} className={authButtonClass}>
          {loading ? <ButtonSpinner text="Creating account…" /> : 'Create account'}
        </button>
      </form>

      <div className="text-xs text-zinc-500 mt-2">
        We only use your email to log you in and to send password reset links.
      </div>
    </AuthLayout>
  );
}
