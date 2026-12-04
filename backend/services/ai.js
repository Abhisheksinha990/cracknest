// One entry point for AI text answers, pairing two providers:
//   1. Groq (Llama)  -> first choice: fast and strong at interview/resume reasoning
//   2. Gemini        -> backup if Groq has no key, is rate-limited or fails
// Routes call askAI() and don't need to know which provider answered.
//
// Company roadmaps call Gemini directly first, because only Gemini can use Google Search.
const { askGroq, groqAvailable } = require('./groq');
const { askGemini } = require('./gemini');

async function askAI(prompt, config = {}) {
  if (groqAvailable()) {
    try {
      return await askGroq(prompt, config);
    } catch (err) {
      console.warn(`[ai] Groq failed, using Gemini instead: ${err.message}`);
    }
  }
  return askGemini(prompt, config);
}

module.exports = { askAI };
