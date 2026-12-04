// Google Gemini AI. Used as the backup for Groq (see ai.js), and first for company
// roadmaps because it can search Google. Needs GEMINI_API_KEY in backend/.env.
//
//   askGemini(prompt)          -> reply text
//   generateGrounded(prompt)   -> full response, Gemini may use Google Search
//   parseJsonLoose(text)       -> JSON from a reply, even if wrapped in ``` fences
const { GoogleGenAI } = require('@google/genai');

// Tried in order: if one model is overloaded or rate-limited, the next one is used
const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-lite-latest'
];
const MODEL_NAME = MODELS[0];
let client = null;

// Create the Gemini client once and reuse it
function getClient() {
  const key = process.env.GEMINI_API_KEY;
  if (!key || !key.trim()) throw new Error('GEMINI_API_KEY is missing');
  if (!client) client = new GoogleGenAI({ apiKey: key.trim() });
  return client;
}

// Errors worth retrying: overload (503), rate limit (429) and network hiccups
function isRetryable(err) {
  const msg = (err?.message || '').toLowerCase();
  const status = err?.status || err?.code;
  const causeCode = err?.cause?.code || err?.cause?.cause?.code;
  return status === 503 || status === 429 || msg.includes('503') || msg.includes('demand') || msg.includes('unavailable') || msg.includes('rate limit') || msg.includes('quota') || msg.includes('fetch failed') || [
    'ECONNRESET',
    'ETIMEDOUT',
    'EAI_AGAIN',
    'ENOTFOUND',
    'UND_ERR_CONNECT_TIMEOUT'
  ].includes(causeCode);
}

// Try each model up to 2 times, with a short wait between attempts
async function generateContent(contents, config) {
  const ai = getClient();
  let lastErr = null;

  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContent({ model, contents, config });
      } catch (err) {
        lastErr = err;
        if (!isRetryable(err)) break;
        await new Promise(r => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }

  throw lastErr;
}

// config is shared with Groq (see ai.js): rename maxTokens to Gemini's own name
async function askGemini(contents, config = {}) {
  const { maxTokens, ...geminiConfig } = config;
  if (maxTokens) geminiConfig.maxOutputTokens = maxTokens;
  const res = await generateContent(contents, geminiConfig);
  return res.text;
}

// Google Search grounding needs a key with search quota. Try it once; if the key has no
// quota (429/403/400), stop trying for a while instead of retrying on every request.
let searchDisabledUntil = 0;
function searchAvailable() {
  return process.env.GEMINI_DISABLE_SEARCH !== 'true' && Date.now() > searchDisabledUntil;
}

async function generateGrounded(contents, config = {}) {
  if (!searchAvailable()) throw Object.assign(new Error('Search grounding unavailable'), { searchUnavailable: true });
  const ai = getClient();
  try {
    return await ai.models.generateContent({ model: MODELS[0], contents, config: { ...config, tools: [{ googleSearch: {} }] } });
  } catch (err) {
    const status = err?.status || err?.code;
    const msg = String(err?.message || '');
    if ([400, 403, 429].includes(status) || /quota|RESOURCE_EXHAUSTED|PERMISSION_DENIED|not supported/i.test(msg)) {
      searchDisabledUntil = Date.now() + 6 * 60 * 60 * 1000;
    }
    throw err;
  }
}

// Parse JSON from a model reply that may wrap it in prose or code fences
function parseJsonLoose(text) {
  const clean = String(text || '').replace(/```json|```/gi, '').trim();
  try { return JSON.parse(clean); } catch {}
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start >= 0 && end > start) return JSON.parse(clean.slice(start, end + 1));
  throw new Error('AI returned invalid JSON');
}

module.exports = { MODEL_NAME, askGemini, generateGrounded, searchAvailable, parseJsonLoose };
