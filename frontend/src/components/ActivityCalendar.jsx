// LeetCode-style activity heatmap: one square per day, darker green = more practice.
// One activity = one mock interview or one resume analysis.
// Data comes from GET /analytics/calendar?year=current|2025
import React, { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import api from '../services/api';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CELL = 11; // square size in px
const GAP = 3;   // space between squares

// Square colour for a number of activities (0 = empty grey square)
function cellColor(count) {
  if (!count) return null;
  const alpha = count >= 5 ? 1 : count >= 3 ? 0.8 : count === 2 ? 0.55 : 0.35;
  return `rgba(0, 179, 134, ${alpha})`;
}

// Dates are handled as "YYYY-MM-DD" strings in UTC, so time zones can't shift a day
const toKey = date => date.toISOString().slice(0, 10);
const fromKey = key => new Date(`${key}T00:00:00Z`);
const prettyDate = key => fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Split the date range into months; each month is a list of week columns,
// each column has 7 slots (Sun..Sat) holding a date key or null.
function buildMonths(start, end) {
  const months = [];
  const first = fromKey(start);
  const last = fromKey(end);
  for (let m = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1)); m <= last; m.setUTCMonth(m.getUTCMonth() + 1)) {
    const year = m.getUTCFullYear();
    const month = m.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const offset = new Date(Date.UTC(year, month, 1)).getUTCDay(); // weekday of the 1st
    const columns = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const key = toKey(new Date(Date.UTC(year, month, day)));
      if (key < start || key > end) continue; // outside the range shown
      const col = Math.floor((day - 1 + offset) / 7);
      if (!columns[col]) columns[col] = Array(7).fill(null);
      columns[col][(day - 1 + offset) % 7] = key;
    }
    months.push({ label: MONTHS[month], columns: columns.filter(Boolean) });
  }
  return months;
}

export default function ActivityCalendar() {
  const [year, setYear] = useState('current');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    api.get(`/analytics/calendar?year=${year}`)
      .then(setData)
      .catch(err => setError(err.message || 'Could not load your activity calendar.'));
  }, [year]);

  const months = data ? buildMonths(data.range.start, data.range.end) : [];

  return (
    <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6">
      {/* Header: total + year picker */}
      <div className="flex items-start justify-between gap-4 mb-3">
        <h3 className="text-base text-zinc-300 flex items-center gap-2 flex-wrap">
          <span className="text-2xl font-bold text-white">{data ? data.total : '–'}</span>
          {year === 'current' ? 'activities in the past one year' : `activities in ${year}`}
          <span title="One activity = one mock interview or one resume analysis" className="text-zinc-500 cursor-help">
            <Info size={14} />
          </span>
        </h3>
        <select
          value={year}
          onChange={e => setYear(e.target.value)}
          aria-label="Choose year"
          className="bg-zinc-800 border border-zinc-700 text-zinc-200 text-sm rounded-lg px-3 py-1.5 cursor-pointer focus:outline-none focus:border-[#00B386]"
        >
          <option value="current">Current</option>
          {(data?.years || []).map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Stats row */}
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-400 mb-5">
        <span>Total active days: <b className="text-white">{data?.activeDays ?? '–'}</b></span>
        <span>Current streak: <b className="text-white">{data?.currentStreak ?? '–'}</b></span>
        <span>All-time max streak: <b className="text-white">{data?.maxStreak ?? '–'}</b></span>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {/* The grid: months side by side, each made of week columns */}
      {data && (
        <div className="overflow-x-auto pb-1">
          <div className="flex gap-3 w-max">
            {months.map((month, mi) => (
              <div key={mi} className="flex flex-col items-center gap-2">
                <div className="flex" style={{ gap: GAP }}>
                  {month.columns.map((week, wi) => (
                    <div key={wi} className="flex flex-col" style={{ gap: GAP }}>
                      {week.map((key, di) => {
                        if (!key) return <span key={di} style={{ width: CELL, height: CELL }} />;
                        const day = data.days[key];
                        const count = day ? day.interviews + day.resumes : 0;
                        const detail = day
                          ? `${count} ${count === 1 ? 'activity' : 'activities'} on ${prettyDate(key)}: ${[
                              day.interviews && `${day.interviews} interview${day.interviews > 1 ? 's' : ''}`,
                              day.resumes && `${day.resumes} resume analys${day.resumes > 1 ? 'es' : 'is'}`,
                            ].filter(Boolean).join(', ')}`
                          : `No activity on ${prettyDate(key)}`;
                        const color = cellColor(count);
                        return (
                          <span
                            key={di}
                            title={detail}
                            aria-label={detail}
                            className={`rounded-[3px] ${color ? '' : 'bg-zinc-800'} ${key === data.today ? 'ring-1 ring-zinc-400' : ''}`}
                            style={{ width: CELL, height: CELL, backgroundColor: color || undefined }}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
                <span className="text-xs text-zinc-500">{month.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center justify-end gap-1.5 mt-3 text-[11px] text-zinc-500">
        Less
        {[0, 1, 2, 3, 5].map(n => (
          <span key={n} className={`rounded-[3px] ${n ? '' : 'bg-zinc-800'}`}
            style={{ width: CELL, height: CELL, backgroundColor: cellColor(n) || undefined }} />
        ))}
        More
      </div>
    </div>
  );
}
