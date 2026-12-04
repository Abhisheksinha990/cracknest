// Top navigation bar: logo with a down arrow beside it. The arrow drops down a
// panel with the page links; theme switch and account stay in the bar.
import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { User as UserIcon, LogOut, Sun, Moon, ChevronDown, Home, FileText, Map as MapIcon, MessageSquare, BarChart3 } from 'lucide-react';

// The "CN" logo mark + name
function Logo({ size = 'md' }) {
  const sizes = { sm: 'w-8 h-8 text-lg', md: 'w-10 h-10 text-xl', lg: 'w-14 h-14 text-2xl' };
  return (
    <div className="flex items-center gap-3 cursor-pointer select-none">
      <div className={`${sizes[size]} logo-mark relative flex items-center justify-center rounded-xl bg-white text-black font-black shadow-lg`}>
        <span className="absolute text-2xl font-extrabold">C</span>
        <span className="absolute text-[#00B386] font-black translate-x-2 translate-y-1">N</span>
      </div>
      <div className="leading-tight text-left">
        <h1 className="text-white font-bold tracking-tight text-2xl">Crack<span className="text-[#00B386]">Nest</span></h1>
        <p className="text-gray-400 text-[10px] tracking-widest uppercase mt-1 whitespace-nowrap hidden sm:block lg:hidden xl:block">From Resume to Offer Letter</p>
      </div>
    </div>
  );
}

// Sun/moon switch for dark and light mode
function ThemeToggle({ theme, onToggle, className = '' }) {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Dark mode on. Switch to light mode' : 'Dark mode off. Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`theme-toggle relative flex items-center w-14 h-7 rounded-full border border-zinc-700 bg-zinc-900 p-0.5 transition-colors cursor-pointer shrink-0 ${className}`}
    >
      <Sun size={13} className="absolute left-1.5 text-amber-400" aria-hidden />
      <Moon size={13} className="absolute right-1.5 text-zinc-400" aria-hidden />
      <span
        className={`relative z-10 w-6 h-6 rounded-full shadow-md transition-transform duration-300 flex items-center justify-center ${
          isDark ? 'translate-x-7 bg-zinc-700' : 'translate-x-0 toggle-knob'
        }`}
      >
        {isDark ? <Moon size={13} className="text-white" aria-hidden /> : <Sun size={13} className="text-amber-500" aria-hidden />}
      </span>
    </button>
  );
}

// LinkedIn photo if we have one, otherwise a plain user icon
function UserAvatar({ user }) {
  const [broken, setBroken] = useState(false);
  if (user.avatar && !broken) {
    return <img src={user.avatar} alt="" onError={() => setBroken(true)} className="w-5 h-5 rounded-full object-cover" />;
  }
  return <UserIcon size={14} className="text-[#33bb9a]" />;
}

const navLinks = [
  { name: 'Home', path: '/', icon: Home },
  { name: 'Resume Analyzer', path: '/resume', icon: FileText },
  { name: 'Company Roadmap', path: '/companies', icon: MapIcon },
  { name: 'Mock Interviews', path: '/interviews', icon: MessageSquare },
  { name: 'Analytics', path: '/analytics', icon: BarChart3 }
];

export default function Navbar({ user, onLogout, theme, onToggleTheme }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const location = useLocation();

  // Give the bar a solid background once the page is scrolled
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close the panel whenever the route changes
  useEffect(() => { setOpen(false); }, [location.pathname]);

  // While open: Escape closes it, and the page behind doesn't scroll
  useEffect(() => {
    if (!open) return;
    const onKey = e => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  return (
    <>
      {/* Top bar: logo with a down arrow right beside it that drops the menu open */}
      <nav className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-300 ${
        scrolled || open ? 'nav-solid bg-zinc-950/95 backdrop-blur-xl border-b border-zinc-800/80 py-3 shadow-2xl shadow-black/50' : 'bg-transparent py-5'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
          <Link to="/" className="flex items-center">
            <Logo size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="nav-panel"
            title={open ? 'Close menu' : 'Menu'}
            className={`flex items-center justify-center w-9 h-9 rounded-full border transition-all cursor-pointer ${
              open ? 'bg-[#00B386]/15 border-[#00B386]/50 text-[#00B386]' : 'bg-zinc-900/80 border-zinc-800 text-zinc-300 hover:text-white hover:border-[#00B386]/60'
            }`}
          >
            <ChevronDown size={20} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
          </button>
          </div>

          {/* Right side: theme switch + account, always visible */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            {user ? (
              <>
                <Link
                  to="/profile"
                  title="View your profile"
                  aria-current={location.pathname === '/profile' ? 'page' : undefined}
                  className={`flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border rounded-full text-xs sm:text-sm transition-colors hover:border-[#00B386]/60 ${
                    location.pathname === '/profile' ? 'border-[#00B386]/60' : 'border-zinc-800'
                  }`}
                >
                  <UserAvatar user={user} />
                  <span className="hidden sm:inline max-w-[140px] truncate text-white font-semibold">{user.name}</span>
                </Link>
                <button
                  onClick={() => { setOpen(false); onLogout(); }}
                  title="Sign Out"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold text-zinc-400 hover:text-white hover:bg-zinc-900 border border-zinc-800 transition-colors cursor-pointer"
                >
                  <LogOut size={14} /> <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="hidden sm:block px-4 py-2 rounded-full text-xs font-semibold text-zinc-300 hover:text-white border border-zinc-700 transition-colors">Log In</Link>
                <Link to="/signup" className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white bg-[#00B386] hover:bg-[#009973] transition-colors">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Dimmed backdrop: click to close */}
      <div
        onClick={() => setOpen(false)}
        aria-hidden
        className={`fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Drop-down panel (slides down from under the bar) with everything: pages, theme, account */}
      <div
        id="nav-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        inert={open ? undefined : ''}
        className={`fixed top-0 left-0 right-0 z-[90] max-h-screen overflow-y-auto pt-[68px] bg-zinc-950 border-b border-zinc-800 shadow-2xl shadow-black/60 transition-transform duration-300 ease-out ${
          open ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="max-w-7xl mx-auto">
        <div className="px-3 sm:px-5 py-4 grid gap-1 sm:grid-cols-2 lg:grid-cols-5 lg:gap-2">
          {navLinks.map(({ name, path, icon: Icon }) => {
            const isActive = location.pathname === path;
            return (
              <Link
                key={name}
                to={path}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
                  isActive ? 'bg-[#00B386]/15 text-[#00B386] border border-[#00B386]/30' : 'text-zinc-300 border border-transparent hover:text-white hover:bg-zinc-800/60'
                }`}
              >
                <Icon size={18} />
                {name}
              </Link>
            );
          })}
        </div>

        </div>
      </div>
    </>
  );
}
