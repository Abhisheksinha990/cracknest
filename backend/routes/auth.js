// Auth routes: sign up, log in, get the current user, log out.
// Login returns a JWT that the frontend sends with every later request.
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { sendEmail } = require('../services/email');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Activity = require('../models/Activity');
const auth = require('../middleware/auth');

const router = express.Router();
const secret = process.env.JWT_SECRET || 'secret';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Token is valid for 7 days
function signToken(user) {
  return jwt.sign({ id: user._id.toString(), name: user.name, email: user.email }, secret, { expiresIn: '7d' });
}

// Streak days are counted in Indian time, so "a new day" starts at midnight IST
const STREAK_TIMEZONE = 'Asia/Kolkata';

// Calendar day as a number (days since 1970) in STREAK_TIMEZONE
function dayNumber(date) {
  const ymd = new Date(date).toLocaleDateString('en-CA', { timeZone: STREAK_TIMEZONE }); // "2026-12-04"
  return Math.floor(Date.parse(ymd) / 86400000);
}

// Daily streak, by calendar day:
//   same day as last visit -> unchanged
//   the next day           -> +1
//   missed a day or more   -> back to 1
async function updateStreak(user) {
  const now = new Date();
  let streak = user.streak || 1;
  if (user.lastLogin) {
    const gap = dayNumber(now) - dayNumber(user.lastLogin);
    if (gap === 0) return streak; // already counted today, nothing to save
    streak = gap === 1 ? streak + 1 : 1;
  }
  await User.updateOne({ _id: user._id }, { $set: { lastLogin: now, streak } });
  return streak;
}

// POST /api/auth/signup  { name, email, password }
router.post('/signup', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ message: 'All fields required' });
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
    return res.status(400).json({ message: 'Name must be 2-100 characters' });
  }
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
    return res.status(400).json({ message: 'Please enter a valid email address' });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(400).json({ message: 'Email already registered' });

  const hash = await bcrypt.hash(password, 10);
  const user = await User.create({ name: name.trim(), email: email.toLowerCase().trim(), password: hash });
  await Activity.create({ user: user._id, type: 'ACCOUNT_CREATED', meta: { name: user.name } }).catch(() => {});

  const token = signToken(user);
  res.json({ token, user: { id: user._id.toString(), name: user.name, email: user.email, streak: user.streak } });
});

// POST /api/auth/login  { email, password }
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Email and password required' });
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) return res.status(400).json({ message: 'Invalid credentials' });

  // Account created with LinkedIn and never given a password
  if (!user.password) return res.status(400).json({ message: 'This account uses LinkedIn. Please click "Continue with LinkedIn".' });

  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(400).json({ message: 'Invalid credentials' });

  const streak = await updateStreak(user);
  await Activity.create({ user: user._id, type: 'LOGIN', meta: {} }).catch(() => {});

  const token = signToken(user);
  res.json({ token, user: { id: user._id.toString(), name: user.name, email: user.email, streak } });
});

// GET /api/auth/me  -> the logged-in user (used on page load to restore the session)
router.get('/me', auth, async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');
  if (!user) return res.status(404).json({ message: 'User not found' });
  // Opening the app while still logged in also counts as a visit for the streak
  const streak = await updateStreak(user);
  res.json({ id: user._id.toString(), name: user.name, email: user.email, avatar: user.avatar || '', streak });
});

// JWTs are stateless, so logout just means the frontend deletes its token
router.post('/logout', auth, (req, res) => {
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Sign in with LinkedIn (OpenID Connect)
//   1. GET /api/auth/linkedin          -> redirect the browser to LinkedIn's approval page
//   2. LinkedIn redirects back to       GET /api/auth/linkedin/callback?code=...&state=...
//   3. We swap the code for the person's name + email, find or create the user,
//      and send the browser to the frontend at /auth/linkedin#token=<our JWT>
// Needs LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in backend/.env.
// ---------------------------------------------------------------------------
const linkedin = {
  clientId: () => (process.env.LINKEDIN_CLIENT_ID || '').trim(),
  clientSecret: () => (process.env.LINKEDIN_CLIENT_SECRET || '').trim(),
  redirectUri: () => (process.env.LINKEDIN_REDIRECT_URI || `http://localhost:${process.env.PORT || 5000}/api/auth/linkedin/callback`).trim(),
  enabled() { return !!(this.clientId() && this.clientSecret()); },
};
const frontendUrl = () => (process.env.FRONTEND_URL || 'http://localhost:5173').trim().replace(/\/+$/, '');

// Send the browser back to the login page with an error message
const loginError = (res, message) => res.redirect(`${frontendUrl()}/login?error=${encodeURIComponent(message)}`);

// ---------------------------------------------------------------------------
// Forgot password
//   1. POST /api/auth/forgot-password { email } -> emails a link with a random token (valid 30 min)
//   2. POST /api/auth/reset-password { token, password } -> sets the new password and logs in
// ---------------------------------------------------------------------------
const RESET_VALID_MINUTES = 30;
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

router.post('/forgot-password', async (req, res) => {
  const email = String(req.body.email || '').toLowerCase().trim();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ message: 'Please enter a valid email address' });

  // Same answer whether or not the account exists, so nobody can use this to check emails
  const reply = { message: 'If an account exists for this email, a reset link has been sent. Check your inbox and spam folder.' };

  const user = await User.findOne({ email });
  if (!user) return res.json(reply);

  // At most one email per minute per account
  if (user.resetRequestedAt && Date.now() - user.resetRequestedAt.getTime() < 60 * 1000) return res.json(reply);

  const token = crypto.randomBytes(32).toString('hex');
  user.resetPasswordHash = sha256(token);
  user.resetPasswordExpires = new Date(Date.now() + RESET_VALID_MINUTES * 60 * 1000);
  user.resetRequestedAt = new Date();
  await user.save();

  const link = `${frontendUrl()}/reset-password?token=${token}`;
  try {
    await sendEmail({
      to: user.email,
      subject: 'Reset your CrackNest password',
      text: `Hi ${user.name},\n\nClick this link to choose a new password (valid for ${RESET_VALID_MINUTES} minutes):\n${link}\n\nIf you didn't ask for this, you can ignore this email.\n\nCrackNest`,
      html: `<p>Hi ${user.name.replace(/[<>&]/g, '')},</p>
        <p>Click the button below to choose a new password. The link is valid for ${RESET_VALID_MINUTES} minutes.</p>
        <p><a href="${link}" style="display:inline-block;padding:10px 18px;background:#00B386;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">Reset password</a></p>
        <p style="color:#666;font-size:13px">If you didn't ask for this, you can ignore this email.</p>
        <p>CrackNest</p>`,
    });
  } catch (err) {
    console.error('Could not send reset email:', err.message);
    return res.status(500).json({ message: 'We could not send the email right now. Please try again later.' });
  }
  res.json(reply);
});

router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body;
  if (!token || typeof token !== 'string') return res.status(400).json({ message: 'Reset link is missing or broken' });
  if (typeof password !== 'string' || password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

  const user = await User.findOne({ resetPasswordHash: sha256(token), resetPasswordExpires: { $gt: new Date() } });
  if (!user) return res.status(400).json({ message: 'This reset link is invalid or has expired. Please request a new one.' });

  user.password = await bcrypt.hash(password, 10);
  user.resetPasswordHash = undefined; // the link works only once
  user.resetPasswordExpires = undefined;
  await user.save();

  const streak = await updateStreak(user);
  await Activity.create({ user: user._id, type: 'PASSWORD_RESET', meta: {} }).catch(() => {});
  res.json({ token: signToken(user), user: { id: user._id.toString(), name: user.name, email: user.email, streak } });
});

// GET /api/auth/providers -> which sign-in buttons the frontend should show
router.get('/providers', (req, res) => {
  res.json({ linkedin: linkedin.enabled() });
});

// GET /api/auth/linkedin -> step 1: off to LinkedIn
router.get('/linkedin', (req, res) => {
  if (!linkedin.enabled()) return loginError(res, 'LinkedIn sign-in is not set up yet.');
  // "state" protects against forged callbacks: we sign it now and check it in step 2
  const state = jwt.sign({ purpose: 'linkedin' }, secret, { expiresIn: '10m' });
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: linkedin.clientId(),
    redirect_uri: linkedin.redirectUri(),
    scope: 'openid profile email',
    state,
  });
  res.redirect(`https://www.linkedin.com/oauth/v2/authorization?${params}`);
});

// GET /api/auth/linkedin/callback -> steps 2 and 3
router.get('/linkedin/callback', async (req, res) => {
  const { code, state, error, error_description: errorDescription } = req.query;
  if (error) return loginError(res, error === 'user_cancelled_login' || error === 'user_cancelled_authorize' ? 'LinkedIn sign-in was cancelled.' : (errorDescription || 'LinkedIn sign-in failed.'));
  if (!code || !state) return loginError(res, 'LinkedIn sign-in failed. Please try again.');

  try {
    const decoded = jwt.verify(String(state), secret);
    if (decoded.purpose !== 'linkedin') throw new Error('bad state');
  } catch {
    return loginError(res, 'Your LinkedIn sign-in link expired. Please try again.');
  }

  try {
    // Swap the one-time code for an access token
    const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: String(code),
        redirect_uri: linkedin.redirectUri(),
        client_id: linkedin.clientId(),
        client_secret: linkedin.clientSecret(),
      }),
      signal: AbortSignal.timeout(10000),
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) throw new Error(tokenData.error_description || `token exchange failed (${tokenRes.status})`);

    // Ask LinkedIn who this is: { sub, name, given_name, family_name, email, email_verified, picture }
    const infoRes = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10000),
    });
    const info = await infoRes.json().catch(() => ({}));
    if (!infoRes.ok || !info.sub) throw new Error(`userinfo failed (${infoRes.status})`);
    if (!info.email) return loginError(res, 'Your LinkedIn account did not share an email address, so we cannot sign you in.');

    const email = String(info.email).toLowerCase().trim();
    const name = (info.name || [info.given_name, info.family_name].filter(Boolean).join(' ') || email.split('@')[0]).trim().slice(0, 100);

    // Find the user: by LinkedIn id first, then by email (links an existing email/password account)
    let user = await User.findOne({ linkedinId: info.sub });
    let isNew = false;
    if (!user) {
      user = await User.findOne({ email });
      if (user) {
        // Only link to an existing account if LinkedIn has verified the email belongs to this person
        if (info.email_verified === false) return loginError(res, 'An account with this email already exists. Please log in with your password.');
        user.linkedinId = info.sub;
        if (!user.avatar && info.picture) user.avatar = info.picture;
        await user.save();
      } else {
        user = await User.create({ name, email, linkedinId: info.sub, avatar: info.picture || '' });
        isNew = true;
      }
    }

    await updateStreak(user);
    await Activity.create({ user: user._id, type: isNew ? 'ACCOUNT_CREATED' : 'LOGIN', meta: { via: 'linkedin' } }).catch(() => {});

    // The token goes in the URL "#hash", which browsers never send to any server
    res.redirect(`${frontendUrl()}/auth/linkedin#token=${encodeURIComponent(signToken(user))}`);
  } catch (err) {
    console.error('LinkedIn sign-in failed:', err.message);
    loginError(res, 'LinkedIn sign-in failed. Please try again.');
  }
});

module.exports = router;
