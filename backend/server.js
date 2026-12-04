// CrackNest backend entry point (Node + Express + MongoDB).
// Run with: npm start   (listens on PORT, default 5000)
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('./middleware/asyncErrors'); // must load before routes
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const app = express();

// CORS: allow localhost during development, plus any sites listed in ALLOWED_ORIGINS
const extraOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',').map(o => o.trim()).filter(Boolean);

// The website on Vercel (main branch and preview links of the "cracknest" project)
const VERCEL_SITE = /^https:\/\/cracknest(-[a-z0-9-]+)?-sinhagang\.vercel\.app$/;

app.use(cors({
  origin(origin, cb) {
    // Allow same-origin/non-browser requests, any localhost port (Vite may pick 5174+), and configured origins
    if (!origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || extraOrigins.includes(origin) || VERCEL_SITE.test(origin)) {
      return cb(null, true);
    }
    cb(null, false);
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));

// API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/interviews', require('./routes/interviews'));
app.use('/api/resumes', require('./routes/resumes'));
app.use('/api/companies', require('./routes/companies'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/profile', require('./routes/profile'));

// Health checks (handy after deploying)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'CrackNest2 MERN Backend' });
});

app.get('/api/health/gemini', async (req, res) => {
  try {
    const { askGemini, MODEL_NAME } = require('./services/gemini');
    const reply = await askGemini('Respond with "OK" if you can hear me.');
    res.json({ status: 'ok', model: MODEL_NAME, response: (reply || '').trim() });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

app.get('/api/health/groq', async (req, res) => {
  const { askGroq, groqAvailable, groqModel } = require('./services/groq');
  if (!groqAvailable()) return res.status(500).json({ status: 'error', error: 'GROQ_API_KEY is not set (Gemini is being used instead)' });
  try {
    const reply = await askGroq('Respond with "OK" if you can hear me.', { temperature: 0 });
    res.json({ status: 'ok', model: groqModel(), response: (reply || '').trim() });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// Unknown /api/... path
app.use('/api', (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// In production the built website (frontend/dist) is served from this same server,
// so the whole app lives at one address. Any non-API path gets index.html and
// React Router takes it from there.
const siteDir = process.env.FRONTEND_DIST || path.join(__dirname, '..', 'frontend', 'dist');
if (require('fs').existsSync(path.join(siteDir, 'index.html'))) {
  app.use(express.static(siteDir, { maxAge: '1h', index: false }));
  app.get('*', (req, res) => res.sendFile(path.join(siteDir, 'index.html')));
}

// Central error handler: always answer with JSON instead of crashing or sending HTML
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id' });
  if (err.name === 'ValidationError') return res.status(400).json({ message: err.message });
  if (err.code === 11000) return res.status(400).json({ message: 'Email already registered' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON body' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request body too large' });
  if (err.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File too large. Maximum size is 5MB.' : err.message;
    return res.status(400).json({ message: msg });
  }
  if (err.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
});

// Connect to MongoDB first, then start listening
connectDB().then(() => {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log('server running on port ' + port));
}).catch(err => {
  console.error('Failed to connect to MongoDB:', err.message);
  process.exit(1);
});
