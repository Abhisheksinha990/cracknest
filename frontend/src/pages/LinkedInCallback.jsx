// Landing page after "Continue with LinkedIn".
// The backend sends the browser here as /auth/linkedin#token=<JWT>.
// We save the token, load the user, and go to the home page.
import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

export default function LinkedInCallback({ onLogin }) {
  const navigate = useNavigate();
  const done = useRef(false); // React may run effects twice in development

  useEffect(() => {
    if (done.current) return;
    done.current = true;

    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    // Remove the token from the address bar right away
    window.history.replaceState(null, '', window.location.pathname);

    if (!token) {
      navigate('/login?error=' + encodeURIComponent('LinkedIn sign-in failed. Please try again.'), { replace: true });
      return;
    }

    localStorage.setItem('token', token); // api.js sends it with the next request
    api.get('/auth/me')
      .then(user => {
        onLogin(user, token);
        navigate('/', { replace: true });
      })
      .catch(() => {
        localStorage.removeItem('token');
        navigate('/login?error=' + encodeURIComponent('LinkedIn sign-in failed. Please try again.'), { replace: true });
      });
  }, [navigate, onLogin]);

  return (
    <div className="min-h-screen flex items-center justify-center text-zinc-400 text-sm gap-3">
      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#00B386]" />
      Signing you in with LinkedIn...
    </div>
  );
}
