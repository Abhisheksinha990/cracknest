// Root component: keeps the logged-in user, the theme, and the page routes.
import React, { useState, useEffect, useLayoutEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import LinkedInCallback from './pages/LinkedInCallback';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import ResumeAnalyzer from './pages/ResumeAnalyzer';
import Roadmap from './pages/Roadmap';
import MockInterview from './pages/MockInterview';
import Analytics from './pages/Analytics';
import Profile from './pages/Profile';
import api from './services/api';
import { useTheme } from './hooks/useTheme';
import { clearKeptState } from './hooks/useKeptState';

// Wrap pages that need login: sends guests to /login
function Private({ user, children }) {
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Open each page at the top. Resume and Roadmap then jump back to where the
  // user had scrolled (see useKeptScroll), one frame later.
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  // On first load: if a token is saved, ask the backend who it belongs to
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { setLoading(false); return; }
    api.get('/auth/me')
      .then(u => setUser(u))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  // api.js fires this when a request comes back 401 (token expired/invalid)
  useEffect(() => {
    function onExpired() {
      clearKeptState();
      setUser(null);
      navigate('/login', { replace: true });
    }
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [navigate]);

  function handleLogin(userData, token) {
    localStorage.setItem('token', token);
    setUser(userData);
  }

  function handleLogout() {
    api.post('/auth/logout').catch(() => {});
    localStorage.removeItem('token');
    clearKeptState(); // don't leave this user's resume or interview for the next person
    setUser(null);
    navigate('/', { replace: true });
  }

  // Spinner while we check the saved token
  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#00B386]" />
      </div>
    );
  }

  return (
    <>
      <div className="shader-bg" aria-hidden />
      <Navbar user={user} onLogout={handleLogout} theme={theme} onToggleTheme={toggleTheme} />
      <Routes>
        <Route path="/" element={<Home user={user} />} />
        <Route path="/login" element={<Login onLogin={handleLogin} user={user} />} />
        <Route path="/signup" element={<Signup onLogin={handleLogin} user={user} />} />
        <Route path="/register" element={<Signup onLogin={handleLogin} user={user} />} />
        <Route path="/auth/linkedin" element={<LinkedInCallback onLogin={handleLogin} />} />
        <Route path="/forgot-password" element={<ForgotPassword user={user} />} />
        <Route path="/reset-password" element={<ResetPassword onLogin={handleLogin} user={user} />} />
        <Route path="/resume" element={<Private user={user}><ResumeAnalyzer /></Private>} />
        <Route path="/companies" element={<Private user={user}><Roadmap /></Private>} />
        <Route path="/interviews" element={<Private user={user}><MockInterview /></Private>} />
        <Route path="/analytics" element={<Private user={user}><Analytics /></Private>} />
        <Route path="/profile" element={<Private user={user}><Profile onUserChange={u => setUser(prev => ({ ...prev, ...u }))} /></Private>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
