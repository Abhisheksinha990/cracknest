// Groq AI (very fast open models), called through its OpenAI-compatible REST API.
// Needs GROQ_API_KEY in backend/.env. GROQ_MODEL is optional.
//
//   askGroq(prompt, config) -> reply text
//   groqAvailable()         -> true if a key is set
//   groqModel()             -> the model currently in use

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// Tried in order. Groq retires models from time to time, so if one is gone we move to the next.
// GROQ_MODEL in .env (if set) is always tried first.
const MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];

let workingModel = null; // remembered after the first successful call

const groqAvailable = () => !!(process.env.GROQ_API_KEY || '').trim();

function modelList() {
  const preferred = (process.env.GROQ_MODEL || '').trim();
  const list = preferred ? [preferred, ...MODELS.filter(m => m !== preferred)] : MODELS;
  return workingModel ? [workingModel, ...list.filter(m => m !== workingModel)] : list;
}
const groqModel = () => modelList()[0];

// "model not found / retired" -> try the next model; any other error -> give up (ai.js falls back to Gemini)
const isModelGone = (status, text) => status === 404 || /model_not_found|decommissioned|does not exist/i.test(text);

async function callModel(model, prompt, config) {
  const body = {
    model,
    messages: [{ role: 'user', content: String(prompt) }],
    temperature: config.temperature ?? 0.5,
    max_tokens: config.maxTokens || 4096,
  };
  // JSON mode: Groq guarantees the reply is valid JSON (the prompt must mention "JSON")
  if (config.responseMimeType === 'application/json') body.response_format = { type: 'json_object' };
  // gpt-oss models "think" before answering; low effort keeps replies fast
  if (model.startsWith('openai/gpt-oss')) body.reasoning_effort = 'low';

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY.trim()}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000), // don't let a slow request hang the interview
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw Object.assign(new Error(`Groq error ${res.status} (${model}): ${detail.slice(0, 200)}`), { status: res.status, modelGone: isModelGone(res.status, detail) });
  }
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error(`Groq returned an empty reply (${model})`);
  return text;
}

// config uses the same shape as the Gemini calls:
//   { temperature, responseMimeType: 'application/json', maxTokens }
async function askGroq(prompt, config = {}) {
  if (!groqAvailable()) throw new Error('GROQ_API_KEY is missing');
  let lastErr = null;
  for (const model of modelList()) {
    try {
      const text = await callModel(model, prompt, config);
      workingModel = model;
      return text;
    } catch (err) {
      lastErr = err;
      if (!err.modelGone) break; // rate limit, bad key, network... -> let Gemini take over
      console.warn(`[groq] ${model} is not available, trying the next model`);
    }
  }
  throw lastErr;
}

module.exports = { askGroq, groqAvailable, groqModel };
