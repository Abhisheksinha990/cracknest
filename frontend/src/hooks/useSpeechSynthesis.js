// Text-to-speech using the browser's built-in voices (the interviewer's voice).
//
//   const voice = useSpeechSynthesis();
//   voice.speak('Tell me about yourself.', { onEnd: () => startMic() });
//   voice.stop();
//
// Runs entirely in the browser: free, instant, no server work. Voice quality
// depends on the browser; Edge and Chrome have natural-sounding voices.
import { useCallback, useEffect, useRef, useState } from 'react';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

// Most natural English voice available: Indian English "Natural/Online" voices
// first (Edge), then other natural/Google English voices, then any English voice.
function pickVoice(voices) {
  const english = voices.filter(v => /^en(-|_|$)/i.test(v.lang));
  const natural = v => /natural|online|neural|google/i.test(v.name);
  const indian = v => /en[-_]IN/i.test(v.lang);
  return english.find(v => indian(v) && natural(v))
    || english.find(natural)
    || english.find(indian)
    || english.find(v => v.default)
    || english[0]
    || null;
}

// Chrome stops long speech after ~15 seconds, so speak one sentence at a time
function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.?!])\s+/)
    .map(s => s.trim())
    .filter(Boolean);
}

export function useSpeechSynthesis() {
  const [speaking, setSpeaking] = useState(false);
  const [voice, setVoice] = useState(null);
  const runRef = useRef(0); // bumps on every speak/stop, so old callbacks are ignored

  // Voices load asynchronously in most browsers: wait for them
  useEffect(() => {
    if (!synth) return;
    const load = () => setVoice(pickVoice(synth.getVoices()));
    load();
    synth.addEventListener?.('voiceschanged', load);
    return () => synth.removeEventListener?.('voiceschanged', load);
  }, []);

  const stop = useCallback(() => {
    if (!synth) return;
    runRef.current += 1;
    synth.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback((text, { onEnd } = {}) => {
    if (!synth || !text) return;
    synth.cancel();
    const run = ++runRef.current;
    const parts = splitSentences(text);
    setSpeaking(true);

    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = 'en-IN'; }
      u.rate = 0.95;   // calm interviewer pace
      u.pitch = 1;
      if (i === parts.length - 1) {
        u.onend = () => {
          if (run !== runRef.current) return; // stopped or replaced meanwhile
          setSpeaking(false);
          onEnd?.();
        };
      }
      u.onerror = () => {
        if (run !== runRef.current) return;
        setSpeaking(false);
      };
      synth.speak(u);
    });
  }, [voice]);

  // Stop talking when the page closes
  useEffect(() => () => { runRef.current += 1; synth?.cancel(); }, []);

  return { supported: !!synth, speaking, speak, stop, voiceName: voice?.name || '' };
}
