// State that survives moving between pages.
//
// useKeptState works like useState, but the value lives in a module-level store
// instead of inside the component. So when the user leaves the Resume page and
// comes back, the file, form and results are still there. A request that was
// still running when they left keeps going and its result is stored, so it shows
// up when they return.
//
// The store is in memory only: a full page reload starts fresh. Call
// clearKeptState() on logout so the next user doesn't see someone else's work.
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

const store = new Map();      // key -> current value
const listeners = new Map();  // key -> Set of re-render callbacks

function notify(key) {
  listeners.get(key)?.forEach(fn => fn());
}

export function useKeptState(key, initial) {
  if (!store.has(key)) {
    store.set(key, typeof initial === 'function' ? initial() : initial);
  }
  const [, rerender] = useState(0);

  useEffect(() => {
    const fn = () => rerender(n => n + 1);
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(fn);
    return () => listeners.get(key).delete(fn);
  }, [key]);

  // Same contract as React's setter: accepts a value or an updater function.
  // Works after the page has unmounted (the store is updated either way).
  const setValue = useCallback(next => {
    const prev = store.get(key);
    const value = typeof next === 'function' ? next(prev) : next;
    if (Object.is(value, prev)) return;
    store.set(key, value);
    notify(key);
  }, [key]);

  return [store.get(key), setValue];
}

// Remember how far down the page the user had scrolled, and go back there
// when they return to it.
const scrollPositions = new Map();

export function useKeptScroll(key) {
  useLayoutEffect(() => {
    // Wait a frame so the restored content has its full height
    const y = scrollPositions.get(key) || 0;
    const frame = requestAnimationFrame(() => window.scrollTo(0, y));
    const onScroll = () => scrollPositions.set(key, window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [key]);
}

export function clearKeptState() {
  const keys = [...store.keys()];
  store.clear();
  scrollPositions.clear();
  keys.forEach(notify);
}
