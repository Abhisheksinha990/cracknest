// Analytics page with three tabs:
//   overview    -> stats, score trend, company readiness
//   weakspots   -> weak areas and a 7-day study plan
//   leaderboard -> top users this month and earned badges
import React, { useState, useEffect } from 'react';
import { useKeptState } from '../hooks/useKeptState';
import {
  TrendingUp, Award, Target, Flame, Brain, Shield, Clock,
  AlertTriangle, BarChart3, Users, Zap, RefreshCw
} from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import ActivityCalendar from '../components/ActivityCalendar';

export default function Analytics() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [weakSpots, setWeakSpots] = useState(null);
  const [leaderboardData, setLeaderboardData] = useState(null);
  const [activeTab, setActiveTab] = useKeptState('analytics.activeTab', 'overview');
  const [error, setError] = useState('');
  // Which weak-spot company card is selected (its 7-day plan is shown below the cards)
  const [selectedSpot, setSelectedSpot] = useKeptState('analytics.selectedSpot', 0);

  async function fetchAnalytics() {
    setLoading(true);
    setError('');
    // Load each section independently so one failure doesn't blank the whole page
    const [progressRes, weakRes, leaderRes] = await Promise.allSettled([
      api.get('/analytics/progress'),
      api.get('/analytics/weak-spots'),
      api.get('/analytics/leaderboard')
    ]);
    if (progressRes.status === 'fulfilled') setData(progressRes.value);
    if (weakRes.status === 'fulfilled') setWeakSpots(weakRes.value);
    if (leaderRes.status === 'fulfilled') setLeaderboardData(leaderRes.value);
    const failed = [progressRes, weakRes, leaderRes].find(r => r.status === 'rejected');
    if (failed) setError(failed.reason?.message || 'Some analytics could not be loaded.');
    setLoading(false);
  }

  useEffect(() => { fetchAnalytics(); }, []);

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16 px-4 flex items-center justify-center text-zinc-400">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#00B386]" />
          <p className="text-sm">Loading performance analytics...</p>
        </div>
      </div>
    );
  }

  const summary = data?.summary || {};
  const scoreTrend = data?.score_trend || [];
  const companyPerformance = data?.company_performance || [];
  const readinessScores = data?.readiness_scores || [];

  // Weak spots: the selected company card (falls back to the first one)
  const spots = weakSpots?.detected_weak_spots || [];
  const spotIndex = selectedSpot < spots.length ? selectedSpot : 0;
  const selected = spots[spotIndex];

  // /interviews?company=...&role=...&focus=intro,design (up to 3 weakest question types)
  function practiceLink(spot) {
    const focus = (spot.weak_categories || []).map(c => c.category).filter(c => c !== 'general').slice(0, 3);
    const params = new URLSearchParams({ company: spot.topic, role: spot.role || 'Software Engineer' });
    if (focus.length) params.set('focus', focus.join(','));
    return `/interviews?${params}`;
  }

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 max-w-6xl mx-auto text-white">
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold">Your progress</h1>
          <p className="text-zinc-400 text-sm mt-1">
            Built from your mock interviews, resume checks and practice days.
          </p>
        </div>

        
        <div className="flex flex-wrap bg-zinc-900/80 border border-zinc-800 p-1 rounded-xl text-xs font-semibold" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer ${activeTab === 'overview' ? 'bg-[#00B386] text-white shadow-md' : 'text-zinc-400 hover:text-white'}`}
          >
            Overview &amp; Trends
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'weakspots'}
            onClick={() => setActiveTab('weakspots')}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer ${activeTab === 'weakspots' ? 'bg-[#00B386] text-white shadow-md' : 'text-zinc-400 hover:text-white'}`}
          >
            Weak-Spot Detector
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'leaderboard'}
            onClick={() => setActiveTab('leaderboard')}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer ${activeTab === 'leaderboard' ? 'bg-[#00B386] text-white shadow-md' : 'text-zinc-400 hover:text-white'}`}
          >
            Leaderboard &amp; Badges
          </button>
        </div>
      </div>

      
      {error && (
        <div role="alert" className="mb-6 p-4 bg-red-950/40 border border-red-500/40 rounded-xl text-red-300 text-sm flex items-center justify-between gap-3">
          <span className="flex items-center gap-2"><AlertTriangle size={16} /> {error}</span>
          <button onClick={fetchAnalytics} className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/40 hover:bg-red-500/10 text-xs font-semibold cursor-pointer">
            <RefreshCw size={12} /> Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 mb-2 text-xs font-medium">
            <span>Interviews Done</span>
            <Target size={16} className="text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white">{summary.total_interviews || 0}</div>
          <p className="text-xs text-zinc-500 mt-1">Completed so far</p>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 mb-2 text-xs font-medium">
            <span>Average Score</span>
            <Award size={16} className="text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white">{summary.average_score || 0} <span className="text-sm font-normal text-zinc-500">/ 10</span></div>
          <p className="text-xs text-zinc-500 mt-1">High: {summary.highest_score || 0}/10</p>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 mb-2 text-xs font-medium">
            <span>Active Streak</span>
            <Flame size={16} className="text-orange-400" />
          </div>
          <div className="text-2xl font-bold text-white">{summary.streak || 1} <span className="text-sm font-normal text-zinc-500">days</span></div>
          <p className="text-xs text-zinc-500 mt-1">Updated on daily login</p>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 mb-2 text-xs font-medium">
            <span>Latest ATS Score</span>
            <Zap size={16} className="text-[#00B386]" />
          </div>
          <div className="text-2xl font-bold text-white">{summary.ats_score || 0}%</div>
          <p className="text-xs text-zinc-500 mt-1">From your latest resume scan</p>
        </div>
      </div>

      
      {/* ===== Overview tab ===== */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* LeetCode-style daily practice heatmap */}
          <ActivityCalendar />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <TrendingUp size={16} className="text-[#00B386]" /> Score Trend Over Time
                </h3>
                <span className="text-xs text-zinc-500">Last 10 interviews</span>
              </div>
              <div className="h-64 w-full flex items-center justify-center">
                {scoreTrend.length > 0 ? (
                  <div className="w-full h-full flex flex-col justify-end">
                    <svg viewBox="0 0 400 160" className="w-full h-48 overflow-visible">
                      <defs>
                        <linearGradient id="scoreArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#00B386" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="#00B386" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>
                      
                      <line x1="0" y1="40" x2="400" y2="40" stroke="#27272a" strokeDasharray="3 3" />
                      <line x1="0" y1="80" x2="400" y2="80" stroke="#27272a" strokeDasharray="3 3" />
                      <line x1="0" y1="120" x2="400" y2="120" stroke="#27272a" strokeDasharray="3 3" />

                      
                      {(() => {
                        const pts = scoreTrend.map((pt, i) => {
                          const x = (i / Math.max(1, scoreTrend.length - 1)) * 360 + 20;
                          const y = 140 - (pt.score / 10) * 110;
                          return `${x},${y}`;
                        });
                        const polylinePoints = pts.join(' ');
                        const firstX = 20;
                        const lastX = pts.length > 1 ? (360 + 20) : 20;
                        const areaPath = `M ${pts[0]} L ${pts.join(' L ')} L ${lastX},140 L ${firstX},140 Z`;
                        return (
                          <>
                            <path d={areaPath} fill="url(#scoreArea)" />
                            <polyline points={polylinePoints} fill="none" stroke="#00B386" strokeWidth="3" />
                            {pts.map((p, idx) => {
                              const [cx, cy] = p.split(',');
                              return (
                                <circle key={idx} cx={cx} cy={cy} r="4" fill="#00B386" stroke="#fff" strokeWidth="2">
                                  <title>{`${scoreTrend[idx].date}: ${scoreTrend[idx].score}/10`}</title>
                                </circle>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>
                    <div className="flex justify-between text-[11px] text-zinc-500 px-1 mt-2">
                      <span>{scoreTrend[0].date}</span>
                      {scoreTrend.length > 2 && <span>{scoreTrend[Math.floor((scoreTrend.length - 1) / 2)].date}</span>}
                      {scoreTrend.length > 1 && <span>{scoreTrend[scoreTrend.length - 1].date}</span>}
                    </div>
                  </div>
                ) : (
                  <div className="text-zinc-500 text-sm text-center">
                    Complete your first mock interview to see score trajectory.
                    <div className="mt-3"><Link to="/interviews" className="text-[#00B386] font-semibold hover:underline">Start an interview →</Link></div>
                  </div>
                )}
              </div>
            </div>

            
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <BarChart3 size={16} className="text-blue-400" /> Performance by Target Company
                </h3>
                <span className="text-xs text-zinc-500">Average score by company</span>
              </div>
              <div className="h-64 w-full flex flex-col justify-center space-y-4">
                {companyPerformance.length > 0 ? (
                  companyPerformance.map((cp, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-zinc-300">{cp.company}</span>
                        <span className="font-bold text-blue-400">{cp.avg_score} / 10</span>
                      </div>
                      <div className="w-full bg-zinc-800 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-blue-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${(cp.avg_score / 10) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
                    No company performance data recorded yet.
                  </div>
                )}
              </div>
            </div>
          </div>

          
          <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white mb-1 flex items-center gap-2">
              <Shield size={16} className="text-[#33bb9a]" /> Target Company Placement Readiness Score
            </h3>
            <p className="text-xs text-zinc-400 mb-4">
              Composite metric weighting 60% Mock Interview Performance + 40% ATS Resume Alignment against verified company blueprints.
            </p>
            {readinessScores.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {readinessScores.map((c) => (
                  <div key={c.company} className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl">
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-bold text-white">{c.company}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        c.readiness_score >= 80 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                        c.readiness_score >= 65 ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' :
                        'bg-red-500/10 text-red-400 border border-red-500/30'
                      }`}>
                        {c.status}
                      </span>
                    </div>
                    <div className="text-2xl font-black text-[#00B386]">{c.readiness_score}%</div>
                    <div className="w-full bg-zinc-800 h-1.5 rounded-full mt-2 overflow-hidden">
                      <div
                        className="bg-[#00B386] h-full"
                        style={{ width: `${c.readiness_score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-zinc-500 text-sm border border-dashed border-zinc-800 rounded-xl">
                Take interviews for Google, Microsoft, Amazon, or TCS to unlock your readiness scores.
              </div>
            )}
          </div>
        </div>
      )}

      
      {/* ===== Weak spots tab ===== */}
      {activeTab === 'weakspots' && (
        <div className="space-y-6">
          <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <Brain size={20} className="text-purple-400" />
              <h2 className="text-lg font-bold text-white">Weak-Spot Diagnosis</h2>
            </div>
            <p className="text-xs text-zinc-400 mb-6">
              Questions you scored under 7/10, grouped by company. Click a company to see its own 7-day plan.
            </p>
            {!spots.length && (
              <div className="p-6 text-center text-zinc-500 text-sm border border-dashed border-zinc-800 rounded-xl">
                No weak spots detected yet. Questions you score under 7/10 will show up here.
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {spots.map((ws, idx) => {
                const isSelected = idx === spotIndex;
                return (
                  <button
                    key={ws.topic}
                    type="button"
                    onClick={() => setSelectedSpot(idx)}
                    aria-pressed={isSelected}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#00B386]/10 border-[#00B386] ring-1 ring-[#00B386]'
                        : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-bold text-zinc-200 capitalize">{ws.topic}</span>
                      <span className="text-xs text-red-400 font-semibold bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20">
                        Avg {ws.avg_score}/10
                      </span>
                    </div>

                    {/* Weakest question types at this company */}
                    {ws.weak_categories?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {ws.weak_categories.map(c => (
                          <span key={c.category} className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                            {c.label} · {c.avg_score}/10
                          </span>
                        ))}
                      </div>
                    )}

                    {ws.sample_questions?.length > 0 && (
                      <div className="mt-2 text-xs text-zinc-400">
                        <p className="text-zinc-500 mb-1 font-medium">Lowest-scored question:</p>
                        <p className="italic bg-zinc-900 p-2 rounded text-zinc-300 line-clamp-3">"{ws.sample_questions[0]}"</p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7-day plan for the selected company */}
          <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-6">
              <div>
                <h3 className="text-base font-bold text-white mb-1 flex items-center gap-2">
                  <Clock size={16} className="text-[#00B386]" />
                  7-Day Plan{selected ? <> for <span className="capitalize text-[#33bb9a]">{selected.topic}</span></> : ''}
                </h3>
                <p className="text-xs text-zinc-400">
                  {selected?.weak_categories?.length
                    ? `Built from your weakest areas here: ${selected.weak_categories.map(c => c.label).join(', ')}.`
                    : weakSpots?.recommendation}
                </p>
              </div>
              {/* Opens a mock interview for this company that only asks the weak question types */}
              {selected && (
                <Link
                  to={practiceLink(selected)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00B386] hover:bg-[#009973] text-white text-xs font-bold transition-colors"
                >
                  <Target size={14} /> Practice this weak spot
                </Link>
              )}
            </div>
            <div className="space-y-3">
              {(selected?.seven_day_plan || weakSpots?.seven_day_plan || []).map((day) => (
                <div key={day.day} className="flex items-start gap-4 p-3.5 bg-zinc-950/50 border border-zinc-800/60 rounded-xl hover:border-zinc-700 transition-colors">
                  <div className="w-10 h-10 rounded-lg bg-[#00B386]/10 text-[#00B386] font-bold text-sm flex items-center justify-center shrink-0">
                    D{day.day}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-white">{day.topic} — {day.focus}</span>
                      <span className="text-xs text-zinc-500 font-mono">{day.hours} hrs</span>
                    </div>
                    <p className="text-xs text-zinc-400">{day.action}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      
      {/* ===== Leaderboard tab ===== */}
      {activeTab === 'leaderboard' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white mb-1 flex items-center gap-2">
              <Users size={16} className="text-amber-400" /> Placement Leaderboard (Top 10, last 30 days)
            </h3>
            <p className="text-xs text-zinc-400 mb-4">
              Ranked dynamically based on 30-day interview score averages.
            </p>
            <div className="divide-y divide-zinc-800/60">
              {!(leaderboardData?.leaderboard?.length) && (
                <div className="p-6 text-center text-zinc-500 text-sm">No interviews completed in the last 30 days yet.</div>
              )}
              {leaderboardData?.leaderboard?.map((entry) => (
                <div
                  key={entry.rank}
                  className={`py-3 px-3 flex items-center justify-between rounded-xl transition-colors ${
                    entry.is_current_user ? 'bg-[#00B386]/10 border border-[#00B386]/30' : 'hover:bg-zinc-800/30'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-6 text-center text-xs font-bold ${
                      entry.rank === 1 ? 'text-amber-400' : entry.rank === 2 ? 'text-zinc-300' : entry.rank === 3 ? 'text-amber-600' : 'text-zinc-500'
                    }`}>
                      #{entry.rank}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-white flex items-center gap-2">
                        {entry.name}
                        {entry.is_current_user && (
                          <span className="text-[10px] bg-[#00B386] text-black font-bold px-1.5 py-0.5 rounded-full">YOU</span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-500">
                        {entry.interviews_count} interviews
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-[#00B386]">{entry.avg_rating}</span>
                    <span className="text-xs text-zinc-500 font-normal"> / 10</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          
          <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white mb-1 flex items-center gap-2">
              <Award size={16} className="text-emerald-400" /> Earned Badges
            </h3>
            <p className="text-xs text-zinc-400 mb-4">Achievements earned through your practice</p>
            <div className="space-y-3">
              {leaderboardData?.my_badges?.length > 0 ? (
                leaderboardData.my_badges.map((b) => (
                  <div key={b.id} className="p-3 bg-zinc-950/70 border border-zinc-800 rounded-xl flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 text-lg" aria-hidden>
                      {b.icon || <Award size={18} />}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">{b.title}</h4>
                      <p className="text-[11px] text-zinc-400">{b.description}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-zinc-500 text-xs border border-dashed border-zinc-800 rounded-xl">
                  Complete your first interview or score 80+ on ATS resume to unlock badges.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

