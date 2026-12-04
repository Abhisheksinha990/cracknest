// Reset password: opened from the emailed link (/reset-password?token=...).
// Choose a new password -> you're logged in straight away.
import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import AuthLayout, { authInputClass, authButtonClass, ButtonSpinner } from '../components/AuthLayout';

export default function ResetPassword({ onLogin, user }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(token ? '' : 'This reset link is broken. Please request a new one.');

  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }
    setLoading(true);
    setError('');
    try {
      const data = await api.post('/auth/reset-password', { token, password });
      onLogin(data.user, data.token);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not reset your password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="You'll be logged in as soon as it's saved"
      bottomText="Link expired?" bottomLinkText="Request a new one" bottomLinkHref="/forgot-password"
    >
      <form onSubmit={handleSubmit} className="w-full space-y-4">
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <div className="relative">
          <Lock size={16} className="absolute left-4 top-3.5 text-zinc-400" />
          <input type="password" placeholder="New password (min. 6 characters)" value={password} onChange={e => setPassword(e.target.value)}
            className={authInputClass} required autoFocus disabled={!token} />
        </div>
        <div className="relative">
          <ShieldCheck size={16} className="absolute left-4 top-3.5 text-zinc-400" />
          <input type="password" placeholder="Confirm new password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
            className={authInputClass} required disabled={!token} />
        </div>
        <button type="submit" disabled={loading || !token} className={authButtonClass}>
          {loading ? <ButtonSpinner text="Saving..." /> : 'Save New Password'}
        </button>
      </form>
      {!token && (
        <Link to="/forgot-password" className="block text-sm text-[#33bb9a] hover:underline">Request a new reset link</Link>
      )}
    </AuthLayout>
  );
}
