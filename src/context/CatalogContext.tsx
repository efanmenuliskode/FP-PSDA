import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CatalogEngine, hydrateShows } from '../engine/catalogEngine';
import type { SearchMatchSpan, Show, ShowsPayload, SummaryPayload } from '../types/show';

interface CatalogContextValue {
  summary: SummaryPayload | null;
  engine: CatalogEngine | null;
  loadingSummary: boolean;
  loadingCatalog: boolean;
  error: string | null;
  selectedShow: Show | null;
  selectedHighlights: SearchMatchSpan[];
  openShowById: (showId: string, highlights?: SearchMatchSpan[]) => void;
  openShow: (show: Show, highlights?: SearchMatchSpan[]) => void;
  closeShow: () => void;
}

const CatalogContext = createContext<CatalogContextValue | undefined>(undefined);

export const CatalogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [engine, setEngine] = useState<CatalogEngine | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedShow, setSelectedShow] = useState<Show | null>(null);
  const [selectedHighlights, setSelectedHighlights] = useState<SearchMatchSpan[]>([]);
  const [pendingShowId, setPendingShowId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetch('/data/summary.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load summary (${res.status})`);
        return res.json() as Promise<SummaryPayload>;
      })
      .then((data) => {
        if (active) {
          setSummary(data);
          setLoadingSummary(false);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setError(err.message);
          setLoadingSummary(false);
        }
      });

    fetch('/data/shows.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load catalog (${res.status})`);
        return res.json() as Promise<ShowsPayload>;
      })
      .then((payload) => {
        if (!active) return;
        const shows = hydrateShows(payload);
        const builtEngine = new CatalogEngine(shows);
        setEngine(builtEngine);
        setLoadingCatalog(false);
      })
      .catch((err: Error) => {
        if (active) {
          setError(err.message);
          setLoadingCatalog(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Resolve any show click that occurred before full catalog finished hydrating
  useEffect(() => {
    if (engine && pendingShowId) {
      const found = engine.getById(pendingShowId);
      if (found) setSelectedShow(found);
      setPendingShowId(null);
    }
  }, [engine, pendingShowId]);

  const openShow = useCallback((show: Show, highlights: SearchMatchSpan[] = []) => {
    setSelectedShow(show);
    setSelectedHighlights(highlights);
  }, []);

  const openShowById = useCallback(
    (showId: string, highlights: SearchMatchSpan[] = []) => {
      setSelectedHighlights(highlights);
      if (engine) {
        const found = engine.getById(showId);
        if (found) {
          setSelectedShow(found);
          return;
        }
      }
      setPendingShowId(showId);
    },
    [engine],
  );

  const closeShow = useCallback(() => {
    setSelectedShow(null);
    setSelectedHighlights([]);
  }, []);

  return (
    <CatalogContext.Provider
      value={{
        summary,
        engine,
        loadingSummary,
        loadingCatalog,
        error,
        selectedShow,
        selectedHighlights,
        openShowById,
        openShow,
        closeShow,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
};

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
