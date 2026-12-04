// Login page: email + password -> POST /auth/login -> save the token via onLogin().
import React, { useState } from 'react';
import { Link, useNavigate, Navigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';
import api from '../services/api';
import AuthLayout, { authInputClass, authButtonClass, ButtonSpinner, LinkedInButton } from '../components/AuthLayout';

export default function Login({ onLogin, user }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  // A failed LinkedIn sign-in comes back as /login?error=...
  const [error, setError] = useState(() => searchParams.get('error') || '');

  // Already logged in? Go home.
  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email || !password) { setError('Please enter email and password'); return; }
    setLoading(true);
    setError('');
    try {
      const data = await api.post('/auth/login', { email, password });
      onLogin(data.user, data.token);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Log in"
      subtitle="Good to have you back."
      bottomText="Don't have an account?" bottomLinkText="Sign Up" bottomLinkHref="/signup"
    >
      <LinkedInButton />
      <form onSubmit={handleSubmit} className="w-full space-y-4">
        {error && <p className="text-red-400 text-sm">{error}</p>}

        <div className="relative">
          <Mail size={16} className="absolute left-4 top-3.5 text-zinc-400" />
          <input type="email" placeholder="Email address" value={email} onChange={e => setEmail(e.target.value)}
            className={authInputClass} required autoFocus />
        </div>

        <div className="relative">
          <Lock size={16} className="absolute left-4 top-3.5 text-zinc-400" />
          <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)}
            className={authInputClass} required />
        </div>

        <button type="submit" disabled={loading} className={authButtonClass}>
          {loading ? <ButtonSpinner text="Signing In..." /> : 'Sign In'}
        </button>
      </form>

      <div className="flex items-center justify-between text-xs text-zinc-400 px-1 mt-1">
        <Link to="/forgot-password" className="text-[#33bb9a] hover:underline font-medium">Forgot password?</Link>
        <Link to="/signup" className="text-[#33bb9a] hover:underline font-medium">Create an account</Link>
      </div>
    </AuthLayout>
  );
}
