import { useState, useEffect, useCallback } from 'react';

export const PLAY_DECK_MODE_STORAGE_KEY = 'tcg_play_deck_mode';
export const PLAY_DECK_MODE_CHANGE_EVENT = 'tcg:play-deck-mode-change';

function normalizePlayDeckMode(value) {
  return value === 'physical' ? 'physical' : 'digital';
}

export function getPlayDeckMode() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'digital';
    }
    return normalizePlayDeckMode(window.localStorage.getItem(PLAY_DECK_MODE_STORAGE_KEY));
  } catch {
    return 'digital';
  }
}

export function setPlayDeckMode(mode) {
  const nextMode = normalizePlayDeckMode(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PLAY_DECK_MODE_STORAGE_KEY, nextMode);
    }
  } catch {
    // Ignore storage errors (private browsing / restricted storage)
  }
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(PLAY_DECK_MODE_CHANGE_EVENT, { detail: nextMode }));
    }
  } catch {
    // Ignore event dispatch errors in non-DOM test contexts
  }
  return nextMode;
}

export function usePlayDeckMode() {
  const [playDeckMode, setModeState] = useState(() => getPlayDeckMode());

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleCustomChange = (event) => {
      setModeState(normalizePlayDeckMode(event?.detail ?? getPlayDeckMode()));
    };
    const handleStorage = (event) => {
      if (event?.key === PLAY_DECK_MODE_STORAGE_KEY || event?.key === null) {
        setModeState(getPlayDeckMode());
      }
    };

    window.addEventListener(PLAY_DECK_MODE_CHANGE_EVENT, handleCustomChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PLAY_DECK_MODE_CHANGE_EVENT, handleCustomChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const updateMode = useCallback((mode) => {
    const nextMode = setPlayDeckMode(mode);
    setModeState(nextMode);
    return nextMode;
  }, []);

  return [playDeckMode, updateMode];
}
