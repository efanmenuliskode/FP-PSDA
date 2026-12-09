import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, Calendar, Clock, Film, Globe, Tag, Tv, User, Users, X } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { useWatchlist } from '../../context/WatchlistContext';
import type { SearchMatchSpan } from '../../types/show';
import { getPosterUrl } from '../../utils/poster';
import { PosterImage } from '../common/PosterImage';

function renderHighlightedText(text: string, spans: SearchMatchSpan[]): React.ReactNode {
  if (!spans || spans.length === 0) return text;

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (let i = 0; i < spans.length; i++) {
    const { start, end } = spans[i];
    if (start < cursor) continue;
    if (start > cursor) {
      nodes.push(<React.Fragment key={`t-${i}`}>{text.slice(cursor, start)}</React.Fragment>);
    }
    nodes.push(
      <mark key={`m-${i}`} className="rounded-sm bg-[#DF2531] px-1 py-0.5 font-semibold text-white">
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  }

  if (cursor < text.length) {
    nodes.push(<React.Fragment key="t-end">{text.slice(cursor)}</React.Fragment>);
  }
  return nodes;
}

export const DetailDrawer: React.FC = () => {
  const { selectedShow, selectedHighlights, closeShow, openShow, engine } = useCatalog();
  const { isSaved, toggle } = useWatchlist();
  const navigate = useNavigate();
  const [showAllCast, setShowAllCast] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShowAllCast(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [selectedShow?.show_id]);

  useEffect(() => {
    if (!selectedShow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeShow();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedShow, closeShow]);

  const similarShows = useMemo(() => {
    if (!selectedShow || !engine) return [];
    return engine.getSimilar(selectedShow, 6);
  }, [selectedShow, engine]);

  if (!selectedShow) return null;

  const saved = isSaved(selectedShow.show_id);
  const backdropUrl = getPosterUrl(selectedShow.poster_path, 'w780');
  const visibleCast = showAllCast ? selectedShow.actors : selectedShow.actors.slice(0, 8);

  const jumpFilter = (param: string, value: string) => {
    closeShow();
    navigate(`/catalog?${param}=${encodeURIComponent(value)}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-6 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={`${selectedShow.title} details`}
      onClick={closeShow}
    >
      <div
        className="modal-enter relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#DF2531]/45 bg-[#0A0A0A] text-white shadow-[0_28px_90px_rgba(0,0,0,0.92)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Floating Close Button */}
        <button
          type="button"
          onClick={closeShow}
          aria-label="Close detail modal"
          className="absolute right-4 top-4 z-30 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/75 text-white backdrop-blur-sm transition-colors hover:border-[#DF2531] hover:bg-[#DF2531]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Scrollable Modal Content */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto">
          {/* Cinematic Landscape Hero Banner */}
          <div className="relative overflow-hidden border-b border-white/10">
            {backdropUrl ? (
              <div
                className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-40 blur-2xl"
                style={{ backgroundImage: `url(${backdropUrl})` }}
                aria-hidden="true"
              />
            ) : (
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#DF2531]/40 via-[#0A0A0A] to-black"
                aria-hidden="true"
              />
            )}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/70 to-[#DF2531]/20"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0A0A0A]/80 via-transparent to-[#0A0A0A]/50"
              aria-hidden="true"
            />

            {/* Landscape Poster + Title Header */}
            <div className="relative z-10 flex flex-col gap-6 px-5 pb-7 pt-7 sm:flex-row sm:items-end sm:gap-8 sm:px-8 sm:pb-8 sm:pt-8 md:px-10">
              <div className="w-36 shrink-0 self-start overflow-hidden border-2 border-[#DF2531]/75 bg-black shadow-2xl sm:w-44 md:w-48">
                <PosterImage
                  key={selectedShow.show_id}
                  posterPath={selectedShow.poster_path}
                  title={selectedShow.title}
                  showId={selectedShow.show_id}
                  showIdNum={selectedShow.show_id_num}
                  type={selectedShow.type}
                  releaseYear={selectedShow.release_year}
                  size="w500"
                  eager
                />
              </div>

              <div className="min-w-0 flex-1 pr-0 sm:pr-10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#DF2531]">
                    #{selectedShow.show_id.toUpperCase()}
                  </span>
                  <span className="text-white/30">•</span>
                  <span className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-white">
                    {selectedShow.type === 'Movie' ? (
                      <Film className="h-3 w-3" />
                    ) : (
                      <Tv className="h-3 w-3" />
                    )}
                    {selectedShow.type}
                  </span>
                </div>

                <h2 className="mt-2.5 font-display text-3xl uppercase leading-[0.95] tracking-tight text-white sm:text-4xl md:text-5xl">
                  {selectedShow.title}
                </h2>

                <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="bg-[#DF2531] px-2.5 py-0.5 uppercase tracking-wider text-white">
                    {selectedShow.rating}
                  </span>
                  <span className="inline-flex items-center gap-1 border border-white/20 bg-black/65 px-2.5 py-0.5 tabular-nums text-white/90">
                    <Calendar className="h-3 w-3 text-[#DF2531]" />
                    {selectedShow.release_year}
                  </span>
                  <span className="inline-flex items-center gap-1 border border-white/20 bg-black/65 px-2.5 py-0.5 tabular-nums text-white/90">
                    <Clock className="h-3 w-3 text-[#DF2531]" />
                    {selectedShow.duration}
                  </span>
                </div>

                <div className="mt-3 text-xs text-white/65 tabular-nums">
                  Added to Netflix:{' '}
                  <span className="font-semibold text-white/90">{selectedShow.date_added}</span>
                  <span className="mx-2 text-white/30">|</span>
                  Catalog Index:{' '}
                  <span className="font-mono text-white/90">#{selectedShow.show_id_num}</span>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggle(selectedShow.show_id)}
                    className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] transition-all ${
                      saved
                        ? 'bg-[#DF2531] text-white hover:bg-[#b71d27]'
                        : 'border border-white/30 bg-white text-black hover:border-[#DF2531] hover:bg-[#DF2531] hover:text-white'
                    }`}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
                    <span>{saved ? 'Saved in Watchlist' : 'Add to Watchlist'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Landscape 2-Column Metadata Body (Netflix-style split) */}
          <div className="grid grid-cols-1 gap-8 px-5 py-6 sm:px-8 md:px-10 lg:grid-cols-12">
            {/* Left Primary Column: Synopsis & Genres */}
            <div className="space-y-6 lg:col-span-7">
              <div>
                <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
                  Synopsis
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-white/90 sm:text-[15px]">
                  {renderHighlightedText(selectedShow.description, selectedHighlights)}
                </p>
              </div>

              <div>
                <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
                  <Tag className="h-3.5 w-3.5" />
                  <span>Genres ({selectedShow.genres.length})</span>
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {selectedShow.genres.map((genre) => (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => jumpFilter('genre', genre)}
                      className="rounded-full border border-[#DF2531]/55 bg-[#DF2531]/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#DF2531]"
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Credits Column: Director, Country, Cast */}
            <div className="space-y-5 lg:col-span-5 lg:border-l lg:border-white/10 lg:pl-7">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
                    <User className="h-3.5 w-3.5" />
                    <span>Director</span>
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedShow.directors.length > 0 ? (
                      selectedShow.directors.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => jumpFilter('director', d)}
                          className="rounded border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/90 transition-colors hover:border-[#DF2531] hover:bg-[#DF2531]/20"
                        >
                          {d}
                        </button>
                      ))
                    ) : (
                      <span className="text-xs text-white/50">Unknown</span>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
                    <Globe className="h-3.5 w-3.5" />
                    <span>Country</span>
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedShow.countries.length > 0 ? (
                      selectedShow.countries.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => jumpFilter('country', c)}
                          className="rounded border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/90 transition-colors hover:border-[#DF2531] hover:bg-[#DF2531]/20"
                        >
                          {c}
                        </button>
                      ))
                    ) : (
                      <span className="text-xs text-white/50">Unknown</span>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
                  <Users className="h-3.5 w-3.5" />
                  <span>
                    Cast {selectedShow.actors.length > 0 ? `(${selectedShow.actors.length})` : ''}
                  </span>
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selectedShow.actors.length > 0 ? (
                    <>
                      {visibleCast.map((actor) => (
                        <button
                          key={actor}
                          type="button"
                          onClick={() => jumpFilter('cast', actor)}
                          className="rounded border border-white/15 bg-black px-2.5 py-1 text-xs font-medium text-white/85 transition-colors hover:border-[#DF2531] hover:bg-[#DF2531]/20 hover:text-white"
                        >
                          {actor}
                        </button>
                      ))}
                      {selectedShow.actors.length > 8 && (
                        <button
                          type="button"
                          onClick={() => setShowAllCast((v) => !v)}
                          className="rounded border border-[#DF2531]/50 px-2.5 py-1 text-xs font-bold text-[#DF2531] hover:bg-[#DF2531] hover:text-white"
                        >
                          {showAllCast ? 'Show Less' : `+${selectedShow.actors.length - 8} More`}
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-white/50">Unknown</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width Landscape Row: Similar Titles ("You Might Also Like") */}
          {similarShows.length > 0 && (
            <div className="border-t border-white/10 bg-[#070707] px-5 py-6 sm:px-8 md:px-10">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
                  You Might Also Like
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/45">
                  Top 6 Similar Titles
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {similarShows.map((sim) => (
                  <button
                    key={sim.show_id}
                    type="button"
                    onClick={() => openShow(sim)}
                    className="group overflow-hidden border border-white/15 bg-black text-left transition-all hover:-translate-y-0.5 hover:border-[#DF2531]"
                  >
                    <PosterImage
                      posterPath={sim.poster_path}
                      title={sim.title}
                      showId={sim.show_id}
                      showIdNum={sim.show_id_num}
                      type={sim.type}
                      releaseYear={sim.release_year}
                      size="w342"
                    />
                    <div className="p-2">
                      <p className="truncate text-xs font-bold text-white group-hover:text-[#DF2531]">
                        {sim.title}
                      </p>
                      <p className="mt-0.5 text-[10px] text-white/55 tabular-nums">
                        {sim.release_year} • {sim.duration}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
