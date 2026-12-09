import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, Download, Trash2 } from 'lucide-react';
import { ShowCard } from '../components/catalog/ShowCard';
import { useCatalog } from '../context/CatalogContext';
import { useWatchlist } from '../context/WatchlistContext';
import type { Show, ShowType, SortField, SortOrder } from '../types/show';

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const WatchlistPage: React.FC = () => {
  const { engine, openShow } = useCatalog();
  const { ids, clear } = useWatchlist();

  const [typeFilter, setTypeFilter] = useState<'All' | ShowType>('All');
  const [sortBy, setSortBy] = useState<SortField>('release_year');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const savedShows = useMemo(() => {
    if (!engine) return [];
    const resolved: Show[] = [];
    for (const id of ids) {
      const s = engine.getById(id);
      if (s && (typeFilter === 'All' || s.type === typeFilter)) {
        resolved.push(s);
      }
    }
    return engine.sortWatchlist(resolved, sortBy, sortOrder);
  }, [engine, ids, typeFilter, sortBy, sortOrder]);

  const exportJson = () => {
    downloadFile(
      'cineindex-watchlist.json',
      JSON.stringify(
        savedShows.map((s) => ({
          show_id: s.show_id,
          type: s.type,
          title: s.title,
          release_year: s.release_year,
          rating: s.rating,
          duration: s.duration,
          country: s.country,
          listed_in: s.listed_in,
        })),
        null,
        2,
      ),
      'application/json',
    );
  };

  const exportCsv = () => {
    const header = 'show_id,type,title,release_year,rating,duration,country,listed_in';
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = savedShows.map((s) =>
      [s.show_id, s.type, s.title, s.release_year, s.rating, s.duration, s.country, s.listed_in]
        .map(esc)
        .join(','),
    );
    downloadFile('cineindex-watchlist.csv', [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header Band */}
      <section className="border-b border-white/15 bg-[#0A0A0A]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
                04 // WATCHLIST
              </p>
              <h1 className="mt-1 font-display text-4xl uppercase tracking-tight sm:text-5xl">
                SAVED POSTER WALL
              </h1>
              <p className="mt-2 text-xs font-semibold text-white/60 tabular-nums">
                {ids.length} {ids.length === 1 ? 'title' : 'titles'} saved locally in your browser
              </p>
            </div>

            {ids.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={exportJson}
                  className="inline-flex items-center gap-1.5 border border-white/20 bg-black px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:border-[#DF2531]"
                >
                  <Download className="h-3.5 w-3.5 text-[#DF2531]" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="inline-flex items-center gap-1.5 border border-white/20 bg-black px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:border-[#DF2531]"
                >
                  <Download className="h-3.5 w-3.5 text-[#DF2531]" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={clear}
                  className="inline-flex items-center gap-1.5 border border-[#DF2531]/60 bg-[#DF2531]/15 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#DF2531] hover:bg-[#DF2531] hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear All</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {ids.length === 0 ? (
          <div className="border border-white/15 bg-[#080808] px-6 py-20 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#DF2531]/60 bg-[#DF2531]/15 text-[#DF2531]">
              <Bookmark className="h-6 w-6" />
            </div>
            <h2 className="mt-5 font-display text-3xl uppercase tracking-tight">
              YOUR WATCHLIST IS EMPTY
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-white/60">
              Bookmark movies and TV shows anywhere across CINEINDEX to build your personal poster
              collection.
            </p>
            <Link
              to="/catalog"
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#DF2531] px-6 py-3 text-xs font-extrabold uppercase tracking-[0.16em] text-white transition-colors hover:bg-white hover:text-black"
            >
              <span>Browse Catalog</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            {/* Quick Controls */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
              <div className="inline-flex border border-white/20 bg-[#0A0A0A] p-1">
                {(['All', 'Movie', 'TV Show'] as ('All' | ShowType)[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider ${
                      typeFilter === t ? 'bg-[#DF2531] text-white' : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortField)}
                  className="border border-white/20 bg-[#0A0A0A] px-3 py-1.5 text-xs font-bold text-white focus:border-[#DF2531] focus:outline-none"
                >
                  <option value="release_year" className="bg-black">
                    Sort: Release Year
                  </option>
                  <option value="title" className="bg-black">
                    Sort: Title
                  </option>
                  <option value="date_added" className="bg-black">
                    Sort: Date Added
                  </option>
                  <option value="duration_value" className="bg-black">
                    Sort: Duration
                  </option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                  className="border border-white/20 bg-[#0A0A0A] px-3 py-1.5 text-xs font-bold uppercase text-white hover:border-[#DF2531]"
                >
                  {sortOrder}
                </button>
              </div>
            </div>

            {savedShows.length === 0 ? (
              <p className="py-12 text-center text-sm text-white/60">
                No saved {typeFilter} titles in your watchlist yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {savedShows.map((show) => (
                  <ShowCard key={show.show_id} show={show} onSelect={(s) => openShow(s)} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
