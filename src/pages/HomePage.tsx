import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, Film, Globe, Search, Sparkles, Tv } from 'lucide-react';
import { sampleWithoutReplacement } from '../algorithms/sampling';
import { PosterImage } from '../components/common/PosterImage';
import { useCatalog } from '../context/CatalogContext';
import { useWatchlist } from '../context/WatchlistContext';
import type { CatalogEngine } from '../engine/catalogEngine';
import type { CompactCardShow, Show } from '../types/show';

type HomeCardItem = Show | CompactCardShow;

interface HomeShowcaseSelection {
  heroMosaic: HomeCardItem[];
  curatedLatest: HomeCardItem[];
  curatedGlobal: HomeCardItem[];
  curatedClassics: HomeCardItem[];
  pickedIds: string[];
  previousIds: string[];
}

const RECENT_HOME_STORAGE_KEY = 'cineindex_recent_home_ids_v1';
const MAX_RECENT_HOME_IDS = 45;

function readRecentHomeIds(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_HOME_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function persistRecentHomeIds(pickedIds: string[], previousIds: string[]): void {
  try {
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const id of [...pickedIds, ...previousIds]) {
      if (!seen.has(id)) {
        seen.add(id);
        merged.push(id);
        if (merged.length >= MAX_RECENT_HOME_IDS) break;
      }
    }
    window.localStorage.setItem(RECENT_HOME_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function pickRandomHomeShowcase(engine: CatalogEngine): HomeShowcaseSelection {
  const previousIds = readRecentHomeIds();
  const exclude = new Set<string>(previousIds);

  const heroMosaic = engine.sampleShowsWithPosters(6, { excludeIds: exclude });
  heroMosaic.forEach((s) => exclude.add(s.show_id));

  const curatedLatest = engine.sampleShowsWithPosters(3, {
    predicate: (s) => s.release_year >= 2020,
    excludeIds: exclude,
  });
  curatedLatest.forEach((s) => exclude.add(s.show_id));

  const curatedGlobal = engine.sampleShowsWithPosters(3, {
    predicate: (s) => s.genres.includes('International Movies') && s.countries.length > 0,
    excludeIds: exclude,
    distinctBy: (s) => s.countries[0],
  });
  curatedGlobal.forEach((s) => exclude.add(s.show_id));

  const curatedClassics = engine.sampleShowsWithPosters(3, {
    predicate: (s) => s.release_year > 0 && s.release_year <= 1995,
    excludeIds: exclude,
  });

  const pickedIds = [
    ...heroMosaic,
    ...curatedLatest,
    ...curatedGlobal,
    ...curatedClassics,
  ].map((s) => s.show_id);

  return {
    heroMosaic,
    curatedLatest,
    curatedGlobal,
    curatedClassics,
    pickedIds,
    previousIds,
  };
}

const QUICK_GENRES = [
  'International Movies',
  'Dramas',
  'Comedies',
  'International TV Shows',
  'Documentaries',
  'Action & Adventure',
  'TV Dramas',
  'Independent Movies',
  'Children & Family Movies',
  'Romantic Movies',
  'Crime TV Shows',
  'Thrillers',
];

export const HomePage: React.FC = () => {
  const { summary, engine, loadingCatalog, openShow, openShowById } = useCatalog();
  const { isSaved, toggle } = useWatchlist();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Randomized Hero Mosaic (6) & Curated Archive (3x3) refreshed on every mount / reload / re-entry
  const [showcase, setShowcase] = useState<HomeShowcaseSelection | null>(() =>
    engine ? pickRandomHomeShowcase(engine) : null,
  );

  useEffect(() => {
    if (!engine) return;
    setShowcase((current) => current ?? pickRandomHomeShowcase(engine));
  }, [engine]);

  useEffect(() => {
    if (showcase && showcase.pickedIds.length > 0) {
      persistRecentHomeIds(showcase.pickedIds, showcase.previousIds);
    }
  }, [showcase]);

  // Real-time Trie Autocomplete O(L + k)
  const suggestions = useMemo(() => {
    if (!engine || query.trim().length < 1) return [];
    return engine.autocompleteTitles(query, 6);
  }, [engine, query]);

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setDropdownOpen(false);
    if (trimmed) {
      navigate(`/catalog?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/catalog');
    }
  };

  const totals = summary?.totals;
  const featured = summary?.featured;

  // Fallback to shuffled static summary picks only if full catalog failed to load
  const fallbackShowcase = useMemo(() => {
    if (showcase || loadingCatalog || !featured) return null;
    return {
      heroMosaic: sampleWithoutReplacement(featured.heroMosaic, 6),
      curatedLatest: sampleWithoutReplacement(featured.curatedLatest, 3),
      curatedGlobal: sampleWithoutReplacement(featured.curatedGlobal, 3),
      curatedClassics: sampleWithoutReplacement(featured.curatedClassics, 3),
    };
  }, [showcase, loadingCatalog, featured]);

  const activeHeroMosaic = showcase?.heroMosaic ?? fallbackShowcase?.heroMosaic ?? [];
  const showHeroSkeletons = activeHeroMosaic.length === 0;

  const curatedCollections = [
    {
      index: '01',
      title: 'LATEST RELEASES',
      subtitle: '2020–2021 CINEMA',
      to: '/catalog?yearMin=2020&sortBy=release_year&sortOrder=desc',
      posters: showcase?.curatedLatest ?? fallbackShowcase?.curatedLatest ?? [],
    },
    {
      index: '02',
      title: 'GLOBAL CINEMA',
      subtitle: `${totals?.uniqueCountries ?? 122} COUNTRIES`,
      to: '/catalog?genre=International%20Movies',
      posters: showcase?.curatedGlobal ?? fallbackShowcase?.curatedGlobal ?? [],
    },
    {
      index: '03',
      title: 'TIMELESS CLASSICS',
      subtitle: '1925–1995 ARCHIVE',
      to: '/catalog?yearMax=1995&sortBy=release_year&sortOrder=asc',
      posters: showcase?.curatedClassics ?? fallbackShowcase?.curatedClassics ?? [],
    },
  ];

  return (
    <div className="bg-black text-white">
      {/* =====================================================================
          01 // HERO SECTION — Crimson Red (#DF2531) Editorial Blocking (referen2.jpg)
      ====================================================================== */}
      <section className="relative z-20 bg-[#DF2531] text-black">
        {/* Bold black geometric Swiss motif clipped inside its own layer so autocomplete dropdown is never cut off */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <svg
            viewBox="0 0 600 600"
            className="absolute -right-24 -top-16 hidden h-[560px] w-[560px] text-black/15 lg:block"
          >
            <path
              d="M 120 150 A 130 130 0 1 1 380 150 C 380 280 160 280 160 410 A 120 120 0 1 0 400 410"
              fill="none"
              stroke="currentColor"
              strokeWidth="76"
              strokeLinecap="butt"
            />
          </svg>
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pb-20 lg:pt-16">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Left Editorial Typography & Trie Search */}
            <div className="lg:col-span-7">
              <div className="mb-4 inline-flex items-center gap-2 border border-black/30 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {totals ? `${totals.all.toLocaleString()} TITLES • ${totals.posterCoveragePct}% POSTERS` : 'NETFLIX CATALOG ARCHIVE'}
                </span>
              </div>

              <h1 className="font-display text-6xl uppercase leading-[0.88] tracking-tight sm:text-7xl lg:text-[96px]">
                DISCOVER
                <br />
                DIFFERENT.
              </h1>

              <p className="mt-6 max-w-xl text-base font-semibold leading-relaxed text-black/85 sm:text-lg">
                An editorial archive of{' '}
                <span className="font-extrabold text-black tabular-nums">
                  {totals ? totals.all.toLocaleString() : '8,793'}
                </span>{' '}
                Netflix movies and TV series spanning{' '}
                <span className="font-extrabold tabular-nums">1925–2021</span>. Search instantly across
                titles, directors, actors, and synopses.
              </p>

              {/* Hero Quick Search powered by Trie Autocomplete + w92 thumbnails */}
              <div className="relative mt-8 max-w-xl">
                <form onSubmit={handleHeroSubmit} className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-4 h-5 w-5 text-white/60" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setDropdownOpen(true);
                    }}
                    onFocus={() => setDropdownOpen(true)}
                    onBlur={() => setTimeout(() => setDropdownOpen(false), 180)}
                    placeholder="Search title, director, actor, or keyword..."
                    className="w-full rounded-full border-2 border-black bg-black py-3.5 pl-12 pr-32 text-sm font-medium text-white placeholder:text-white/50 focus:border-white focus:outline-none"
                    aria-label="Quick catalog search"
                  />
                  <button
                    type="submit"
                    className="absolute right-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#DF2531] px-5 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-white transition-colors hover:bg-white hover:text-black"
                  >
                    <span>Search</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </form>

                {/* Live Trie Autocomplete Dropdown */}
                {dropdownOpen && suggestions.length > 0 && (
                  <div
                    onMouseDown={(e) => e.preventDefault()}
                    className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-[#DF2531]/65 bg-black text-white shadow-2xl"
                  >
                    <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/50">
                      <span>Instant Title Matches</span>
                      <span className="text-[#DF2531]">Trie Index</span>
                    </div>
                    <ul className="max-h-[420px] divide-y divide-white/10 overflow-y-auto">
                      {suggestions.map((item) => (
                        <li key={item.show_id}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setDropdownOpen(false);
                              openShow(item);
                            }}
                            className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#DF2531]/20"
                          >
                            <div className="w-8 shrink-0 overflow-hidden rounded-sm border border-white/15">
                              <PosterImage
                                posterPath={item.poster_path}
                                title={item.title}
                                showId={item.show_id}
                                showIdNum={item.show_id_num}
                                size="w92"
                                compact
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-white">{item.title}</p>
                              <p className="truncate text-xs text-white/60">
                                {item.release_year} • {item.duration} • {item.country}
                              </p>
                            </div>
                            <span className="shrink-0 rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/80">
                              {item.type}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Signature Pill CTAs (referen2.jpg) */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/catalog"
                  className="group inline-flex items-center gap-3 rounded-full bg-black px-6 py-3 text-xs font-extrabold uppercase tracking-[0.16em] text-white transition-all hover:bg-neutral-900"
                >
                  <span>Explore Catalog</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/insights"
                  className="group inline-flex items-center gap-3 rounded-full border-2 border-black bg-transparent px-6 py-3 text-xs font-extrabold uppercase tracking-[0.16em] text-black transition-all hover:bg-black hover:text-white"
                >
                  <span>View Insights</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>

            {/* Right Editorial Poster Mosaic */}
            <div className="lg:col-span-5">
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                {showHeroSkeletons
                  ? Array.from({ length: 6 }).map((_, idx) => (
                      <div
                        key={`hero-skel-${idx}`}
                        className={`overflow-hidden border-2 border-black bg-black shadow-xl ${
                          idx % 3 === 1 ? 'translate-y-4' : ''
                        }`}
                      >
                        <div className="poster-skeleton aspect-[2/3] w-full" aria-hidden="true" />
                      </div>
                    ))
                  : activeHeroMosaic.slice(0, 6).map((item, idx) => (
                      <button
                        key={item.show_id}
                        type="button"
                        onClick={() => openShowById(item.show_id)}
                        className={`group relative overflow-hidden border-2 border-black bg-black text-left shadow-xl transition-transform duration-300 hover:-translate-y-1.5 ${
                          idx % 3 === 1 ? 'translate-y-4' : ''
                        }`}
                      >
                        <PosterImage
                          posterPath={item.poster_path}
                          title={item.title}
                          showId={item.show_id}
                          showIdNum={item.show_id_num}
                          type={item.type}
                          releaseYear={item.release_year}
                          size="w342"
                          retinaSize="w500"
                          eager
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                          <div className="absolute bottom-2 left-2 right-2">
                            <p className="truncate text-[11px] font-bold text-white">{item.title}</p>
                            <p className="text-[10px] font-semibold text-[#DF2531] tabular-nums">
                              {item.release_year} • {item.rating}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          02 // CURATED ARCHIVE STRIP — Pure Black (#000000) 01 / 02 / 03 (referen2.jpg)
      ====================================================================== */}
      <section className="relative z-10 bg-black py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-center justify-between border-b border-white/15 pb-4">
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
              CURATED ARCHIVE
            </span>
            <Link
              to="/catalog"
              className="group inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#DF2531] transition-colors hover:text-white"
            >
              <span>View All {totals ? totals.all.toLocaleString() : '8,793'} Titles</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {curatedCollections.map((col) => (
              <Link
                key={col.index}
                to={col.to}
                className="group block border border-white/10 bg-[#080808] p-4 transition-all duration-300 hover:border-[#DF2531]"
              >
                {/* Triptych Poster Frame framed in Crimson Red */}
                <div className="relative overflow-hidden bg-[#DF2531] p-3">
                  <div className="grid grid-cols-3 gap-2">
                    {col.posters.length === 0
                      ? Array.from({ length: 3 }).map((_, skIdx) => (
                          <div
                            key={`${col.index}-skel-${skIdx}`}
                            className="overflow-hidden border border-black bg-black shadow-md"
                          >
                            <div className="poster-skeleton aspect-[2/3] w-full" aria-hidden="true" />
                          </div>
                        ))
                      : col.posters.map((p) => (
                          <div
                            key={p.show_id}
                            className="overflow-hidden border border-black bg-black shadow-md transition-transform duration-300 group-hover:scale-[1.03]"
                          >
                            <PosterImage
                              posterPath={p.poster_path}
                              title={p.title}
                              showId={p.show_id}
                              showIdNum={p.show_id_num}
                              type={p.type}
                              releaseYear={p.release_year}
                              size="w342"
                            />
                          </div>
                        ))}
                  </div>
                </div>

                {/* Editorial Footer echoing referen2.jpg: Title left, 01/02/03 right */}
                <div className="mt-4 flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-sans text-sm font-extrabold uppercase tracking-[0.14em] text-white group-hover:text-[#DF2531] transition-colors">
                      {col.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#DF2531]/80">
                      {col.subtitle}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#DF2531] tabular-nums">
                    {col.index}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          03 // FRESHLY ADDED POSTER RAIL — Latest Date Added Showcase
      ====================================================================== */}
      <section className="border-t border-white/10 bg-[#080808] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
                RECENT ADDITIONS
              </p>
              <h2 className="mt-1 font-display text-3xl uppercase tracking-tight text-white sm:text-4xl">
                FRESHLY ADDED TO CATALOG
              </h2>
            </div>
            <Link
              to="/catalog?sortBy=date_added&sortOrder=desc"
              className="group inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.16em] text-white/75 hover:text-[#DF2531]"
            >
              <span>Sort All by Date Added</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="no-scrollbar flex gap-4 overflow-x-auto pb-3">
            {(featured?.freshlyAdded ?? []).map((item) => {
              const saved = isSaved(item.show_id);
              return (
                <div
                  key={item.show_id}
                  className="group relative w-40 shrink-0 sm:w-44"
                >
                  <button
                    type="button"
                    onClick={() => openShowById(item.show_id)}
                    className="block w-full overflow-hidden border border-white/15 bg-black text-left transition-all duration-200 group-hover:border-[#DF2531] group-hover:shadow-crimson"
                  >
                    <div className="relative">
                      <PosterImage
                        posterPath={item.poster_path}
                        title={item.title}
                        showId={item.show_id}
                        showIdNum={item.show_id_num}
                        type={item.type}
                        releaseYear={item.release_year}
                        size="w342"
                        retinaSize="w500"
                      />
                      <span className="absolute left-2 top-2 bg-black/85 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                        {item.type}
                      </span>
                      <span className="absolute right-2 top-2 bg-[#DF2531] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                        {item.rating}
                      </span>
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-xs font-bold text-white group-hover:text-[#DF2531] transition-colors">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/55 tabular-nums">
                        {item.release_year} • {item.duration}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggle(item.show_id)}
                    aria-label={saved ? 'Remove from watchlist' : 'Save to watchlist'}
                    className={`absolute bottom-[68px] right-2 flex h-7 w-7 items-center justify-center rounded-full border transition-all ${
                      saved
                        ? 'border-[#DF2531] bg-[#DF2531] text-white'
                        : 'border-white/30 bg-black/80 text-white/80 opacity-0 group-hover:opacity-100 hover:border-[#DF2531] hover:bg-[#DF2531]'
                    }`}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          04 // ARCHIVE IN MOTION — Crimson Editorial Statement + Quick Genre Jump
      ====================================================================== */}
      <section className="bg-[#DF2531] py-16 text-black sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 border-b border-black/25 pb-14 lg:grid-cols-12">
            {/* Left column */}
            <div className="lg:col-span-4">
              <p className="border-b border-black/30 pb-2 text-xs font-extrabold uppercase tracking-[0.2em]">
                THE ARCHIVE IN NUMBERS
              </p>
              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="border border-black/25 p-3">
                  <Film className="h-4 w-4" />
                  <p className="mt-2 font-display text-3xl tabular-nums">
                    {totals ? totals.movies.toLocaleString() : '6,128'}
                  </p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-black/75">
                    Movies ({totals?.moviePct ?? 69.7}%)
                  </p>
                </div>
                <div className="border border-black/25 p-3">
                  <Tv className="h-4 w-4" />
                  <p className="mt-2 font-display text-3xl tabular-nums">
                    {totals ? totals.tvShows.toLocaleString() : '2,665'}
                  </p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-black/75">
                    TV Shows ({totals?.tvPct ?? 30.3}%)
                  </p>
                </div>
                <div className="border border-black/25 p-3">
                  <Globe className="h-4 w-4" />
                  <p className="mt-2 font-display text-3xl tabular-nums">
                    {totals?.uniqueCountries ?? 122}
                  </p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-black/75">
                    Countries
                  </p>
                </div>
                <div className="border border-black/25 p-3">
                  <Sparkles className="h-4 w-4" />
                  <p className="mt-2 font-display text-3xl tabular-nums">
                    {totals?.uniqueGenres ?? 42}
                  </p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-black/75">
                    Curated Genres
                  </p>
                </div>
              </div>

              <Link
                to="/insights"
                className="group mt-6 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black text-white transition-transform hover:scale-105"
                aria-label="Open Insights Dashboard"
              >
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>

            {/* Right column: Big Display + Genre Pills */}
            <div className="lg:col-span-8">
              <h2 className="font-display text-5xl uppercase leading-[0.9] tracking-tight sm:text-6xl lg:text-7xl">
                CINEMA
                <br />
                IN MOTION.
              </h2>

              <p className="mt-5 max-w-xl text-sm font-semibold leading-relaxed text-black/80 sm:text-base">
                Jump straight into any genre across 96 years of global cinema and television.
                Every filter and search combines multi-genre sets instantaneously.
              </p>

              <div className="mt-7 flex flex-wrap gap-2.5">
                {QUICK_GENRES.map((genre) => (
                  <Link
                    key={genre}
                    to={`/catalog?genre=${encodeURIComponent(genre)}`}
                    className="rounded-full border border-black bg-black px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white transition-all hover:bg-white hover:text-black"
                  >
                    {genre}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
