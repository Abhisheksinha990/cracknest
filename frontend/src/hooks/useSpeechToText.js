// Speech-to-text using the browser's built-in speech recognition
// (Chrome, Edge and Safari; Firefox doesn't support it, so the button is disabled there).
//
//   const speech = useSpeechToText();
//   speech.start(currentText, newText => setInput(newText));  // spoken words are added after currentText
//   speech.stop();
//
// Needs HTTPS (or localhost) and the user's permission to use the microphone.
import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition = typeof window !== 'undefined'
  ? window.SpeechRecognition || window.webkitSpeechRecognition
  : undefined;

const ERRORS = {
  'not-allowed': 'Microphone access is blocked. Click the lock icon in the address bar, allow the microphone, then try again.',
  'service-not-allowed': 'Microphone access is blocked. Click the lock icon in the address bar, allow the microphone, then try again.',
  'audio-capture': 'No microphone was found. Plug one in or check your sound settings.',
  'network': 'Voice input needs an internet connection. Check your connection and try again.',
};

export function useSpeechToText(lang = 'en-IN') {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const wantRef = useRef(false); // true while the user wants to keep talking

  const stop = useCallback(() => {
    wantRef.current = false;
    recRef.current?.stop();
    setListening(false);
  }, []);

  const start = useCallback((baseText, onUpdate) => {
    if (!Recognition || wantRef.current) return;
    setError('');

    // Words already in the box stay; speech is added after them
    let committed = baseText.trim() ? baseText.trimEnd() + ' ' : '';

    const rec = new Recognition();
    rec.lang = lang;
    rec.continuous = true;      // keep listening through pauses
    rec.interimResults = true;  // show words while they are being spoken

    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (e.results[i].isFinal) committed += text.trim() + ' ';
        else interim += text;
      }
      onUpdate(committed + interim);
    };

    rec.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') return; // silence, or we stopped it
      wantRef.current = false;
      setError(ERRORS[e.error] || 'Voice input stopped. Please try again.');
    };

    // Browsers end the session after a long pause; carry on if the user hasn't pressed Stop
    rec.onend = () => {
      if (wantRef.current) {
        try { rec.start(); return; } catch { /* fall through and stop */ }
      }
      wantRef.current = false;
      setListening(false);
    };

    recRef.current = rec;
    wantRef.current = true;
    try {
      rec.start();
      setListening(true);
    } catch {
      wantRef.current = false;
      setError('Could not start voice input. Please try again.');
    }
  }, [lang]);

  // Stop the microphone when the page closes
  useEffect(() => () => {
    wantRef.current = false;
    recRef.current?.abort();
  }, []);

  return { supported: !!Recognition, listening, error, start, stop, clearError: () => setError('') };
}
