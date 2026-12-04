// Forgot password: enter your email -> we email you a reset link.
import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Mail, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import AuthLayout, { authInputClass, authButtonClass, ButtonSpinner } from '../components/AuthLayout';

export default function ForgotPassword({ user }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');

  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      setSentMessage(res.message);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your account email and we'll send you a link to reset it"
      bottomText="Remembered it?" bottomLinkText="Back to Log In" bottomLinkHref="/login"
    >
      {sentMessage ? (
        <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-left flex gap-3">
          <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-sm text-zinc-200">{sentMessage}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="w-full space-y-4">
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="relative">
            <Mail size={16} className="absolute left-4 top-3.5 text-zinc-400" />
            <input type="email" placeholder="Email address" value={email} onChange={e => setEmail(e.target.value)}
              className={authInputClass} required autoFocus />
          </div>
          <button type="submit" disabled={loading} className={authButtonClass}>
            {loading ? <ButtonSpinner text="Sending..." /> : 'Send Reset Link'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
