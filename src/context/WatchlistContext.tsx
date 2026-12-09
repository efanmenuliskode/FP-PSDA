import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'cineindex_watchlist_v1';

interface WatchlistContextValue {
  ids: string[];
  count: number;
  isSaved: (showId: string) => boolean;
  toggle: (showId: string) => void;
  remove: (showId: string) => void;
  clear: () => void;
}

const WatchlistContext = createContext<WatchlistContextValue | undefined>(undefined);

function readStoredIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const WatchlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ids, setIds] = useState<string[]>(readStoredIds);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // Ignore storage quota issues in private browsing
    }
  }, [ids]);

  const isSaved = useCallback((showId: string) => ids.includes(showId), [ids]);

  const toggle = useCallback((showId: string) => {
    setIds((prev) => (prev.includes(showId) ? prev.filter((id) => id !== showId) : [showId, ...prev]));
  }, []);

  const remove = useCallback((showId: string) => {
    setIds((prev) => prev.filter((id) => id !== showId));
  }, []);

  const clear = useCallback(() => {
    setIds([]);
  }, []);

  return (
    <WatchlistContext.Provider value={{ ids, count: ids.length, isSaved, toggle, remove, clear }}>
      {children}
    </WatchlistContext.Provider>
  );
};

export function useWatchlist(): WatchlistContextValue {
  const ctx = useContext(WatchlistContext);
  if (!ctx) throw new Error('useWatchlist must be used inside WatchlistProvider');
  return ctx;
}
