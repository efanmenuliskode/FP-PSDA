import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { FilterPanel } from '../components/catalog/FilterPanel';
import { ShowCard } from '../components/catalog/ShowCard';
import { ShowTable } from '../components/catalog/ShowTable';
import { PosterImage } from '../components/common/PosterImage';
import { useCatalog } from '../context/CatalogContext';
import type { CatalogQuery, SearchScope, ShowType, SortField, SortOrder } from '../types/show';

const DEFAULT_QUERY: CatalogQuery = {
  q: '',
  scope: 'all',
  type: 'All',
  genres: [],
  genreMode: 'or',
  countries: [],
  ratings: [],
  director: '',
  cast: '',
  yearMin: 1925,
  yearMax: 2021,
  durationMin: null,
  durationMax: null,
  sortBy: 'show_id_num',
  sortOrder: 'asc',
};

const SCOPE_OPTIONS: { value: SearchScope; label: string }[] = [
  { value: 'all', label: 'All Fields' },
  { value: 'title', label: 'Title' },
  { value: 'director', label: 'Director' },
  { value: 'cast', label: 'Cast' },
  { value: 'description', label: 'Synopsis' },
  { value: 'show_id', label: 'Show ID' },
];

const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: 'show_id_num', label: 'Catalog ID' },
  { value: 'title', label: 'Title (A–Z)' },
  { value: 'release_year', label: 'Release Year' },
  { value: 'date_added', label: 'Date Added' },
  { value: 'duration_value', label: 'Duration' },
];

function parseQueryFromParams(params: URLSearchParams): CatalogQuery {
  const typeParam = params.get('type');
  const type: 'All' | ShowType =
    typeParam === 'Movie' || typeParam === 'TV Show' ? typeParam : 'All';

  const scopeParam = params.get('scope') as SearchScope | null;
  const scope: SearchScope =
    scopeParam && SCOPE_OPTIONS.some((o) => o.value === scopeParam) ? scopeParam : 'all';

  const sortByParam = params.get('sortBy') as SortField | null;
  const sortBy: SortField =
    sortByParam && SORT_OPTIONS.some((o) => o.value === sortByParam) ? sortByParam : 'show_id_num';

  const sortOrder: SortOrder = params.get('sortOrder') === 'desc' ? 'desc' : 'asc';
  const genreMode = params.get('genreMode') === 'and' ? 'and' : 'or';

  const genres = params.getAll('genre').filter(Boolean);
  const countries = params.getAll('country').filter(Boolean);
  const ratings = params.getAll('rating').filter(Boolean);

  const yearMin = Number(params.get('yearMin')) || 1925;
  const yearMax = Number(params.get('yearMax')) || 2021;

  return {
    q: params.get('q') ?? '',
    scope,
    type,
    genres,
    genreMode,
    countries,
    ratings,
    director: params.get('director') ?? '',
    cast: params.get('cast') ?? '',
    yearMin: Math.max(1925, Math.min(2021, yearMin)),
    yearMax: Math.max(1925, Math.min(2021, yearMax)),
    durationMin: params.get('durMin') ? Number(params.get('durMin')) : null,
    durationMax: params.get('durMax') ? Number(params.get('durMax')) : null,
    sortBy,
    sortOrder,
  };
}

export const CatalogPage: React.FC = () => {
  const { engine, summary, loadingCatalog, openShow } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState<CatalogQuery>(() => parseQueryFromParams(searchParams));
  const [searchInput, setSearchInput] = useState(query.q);
  const [autoOpen, setAutoOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Sync incoming URL changes (e.g., clicking a genre/director/country chip from DetailDrawer or Insights)
  useEffect(() => {
    const parsed = parseQueryFromParams(searchParams);
    setQuery(parsed);
    setSearchInput(parsed.q);
    setPage(1);
  }, [searchParams]);

  // Debounce text input into query.q
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (searchInput !== query.q) {
        updateQuery({ q: searchInput });
      }
    }, 150);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const updateQuery = (patch: Partial<CatalogQuery>) => {
    setQuery((prev) => {
      const next = { ...prev, ...patch };
      const params = new URLSearchParams();
      if (next.q.trim()) params.set('q', next.q.trim());
      if (next.scope !== 'all') params.set('scope', next.scope);
      if (next.type !== 'All') params.set('type', next.type);
      next.genres.forEach((g) => params.append('genre', g));
      if (next.genreMode !== 'or') params.set('genreMode', next.genreMode);
      next.countries.forEach((c) => params.append('country', c));
      next.ratings.forEach((r) => params.append('rating', r));
      if (next.director) params.set('director', next.director);
      if (next.cast) params.set('cast', next.cast);
      if (next.yearMin !== 1925) params.set('yearMin', String(next.yearMin));
      if (next.yearMax !== 2021) params.set('yearMax', String(next.yearMax));
      if (next.durationMin !== null) params.set('durMin', String(next.durationMin));
      if (next.durationMax !== null) params.set('durMax', String(next.durationMax));
      if (next.sortBy !== 'show_id_num') params.set('sortBy', next.sortBy);
      if (next.sortOrder !== 'asc') params.set('sortOrder', next.sortOrder);
      setSearchParams(params, { replace: true });
      return next;
    });
    setPage(1);
  };

  const resetAll = () => {
    setSearchInput('');
    setQuery(DEFAULT_QUERY);
    setSearchParams({}, { replace: true });
    setPage(1);
  };

  // Trie autocomplete suggestions for title / all search
  const autocompleteItems = useMemo(() => {
    if (!engine || searchInput.trim().length < 2) return [];
    if (query.scope !== 'all' && query.scope !== 'title') return [];
    return engine.autocompleteTitles(searchInput, 6);
  }, [engine, searchInput, query.scope]);

  // Execute custom PSDA search + filter + sort query
  const result = useMemo(() => {
    if (!engine) return null;
    return engine.query(query);
  }, [engine, query]);

  const totalItems = result?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  const pageShows = useMemo(() => {
    if (!result) return [];
    const start = (safePage - 1) * pageSize;
    return result.items.slice(start, start + pageSize);
  }, [result, safePage, pageSize]);

  const activeFilterCount =
    (query.type !== 'All' ? 1 : 0) +
    query.genres.length +
    query.countries.length +
    query.ratings.length +
    (query.director ? 1 : 0) +
    (query.cast ? 1 : 0) +
    (query.yearMin !== 1925 || query.yearMax !== 2021 ? 1 : 0) +
    (query.durationMin !== null || query.durationMax !== null ? 1 : 0);

  const handleSortHeader = (field: SortField) => {
    if (query.sortBy === field) {
      updateQuery({ sortOrder: query.sortOrder === 'asc' ? 'desc' : 'asc' });
    } else {
      updateQuery({ sortBy: field, sortOrder: field === 'release_year' || field === 'date_added' ? 'desc' : 'asc' });
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Editorial Header Band */}
      <section className="border-b border-white/15 bg-[#0A0A0A]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
                02 // CATALOG EXPLORER
              </p>
              <h1 className="mt-1 font-display text-4xl uppercase tracking-tight text-white sm:text-5xl">
                NETFLIX ARCHIVE
              </h1>
            </div>

            {/* Smart Search Bar with Scope & Trie Autocomplete */}
            <div className="relative w-full max-w-2xl">
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={query.scope}
                  onChange={(e) => updateQuery({ scope: e.target.value as SearchScope })}
                  aria-label="Search field scope"
                  className="border border-white/20 bg-black px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-white focus:border-[#DF2531] focus:outline-none sm:w-36"
                >
                  {SCOPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-white/45" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      setAutoOpen(true);
                    }}
                    onFocus={() => setAutoOpen(true)}
                    onBlur={() => setTimeout(() => setAutoOpen(false), 180)}
                    placeholder={
                      query.scope === 'show_id'
                        ? 'Enter Show ID (e.g. s1, s240, 1024)...'
                        : query.scope === 'description'
                          ? 'Search keywords inside 8,793 synopses...'
                          : 'Search titles, directors, cast, keywords...'
                    }
                    className="w-full border border-white/20 bg-black py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-white/40 focus:border-[#DF2531] focus:outline-none"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        updateQuery({ q: '' });
                      }}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-2.5 rounded p-0.5 text-white/50 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}

                  {/* Trie Autocomplete Dropdown */}
                  {autoOpen && autocompleteItems.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1 border border-[#DF2531]/65 bg-[#080808] shadow-2xl">
                      <ul className="divide-y divide-white/10">
                        {autocompleteItems.map((item) => (
                          <li key={item.show_id}>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setAutoOpen(false);
                                openShow(item);
                              }}
                              className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[#DF2531]/20"
                            >
                              <div className="w-8 shrink-0 overflow-hidden border border-white/15">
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
                                <p className="truncate text-xs font-bold text-white">{item.title}</p>
                                <p className="truncate text-[11px] text-white/55 tabular-nums">
                                  {item.release_year} • {item.duration} • {item.rating}
                                </p>
                              </div>
                              <span className="shrink-0 text-[10px] font-bold uppercase text-[#DF2531]">
                                {item.type}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Grid: Sticky Sidebar + Results */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row">
          {/* Desktop Sidebar */}
          <aside className="hidden w-64 shrink-0 lg:block">
            <div className="sticky top-24 border border-white/15 bg-[#080808] p-4">
              <FilterPanel
                query={query}
                genresFacet={summary?.facets.genres ?? []}
                countriesFacet={summary?.facets.countries ?? []}
                ratingsFacet={summary?.facets.ratings ?? []}
                onChange={updateQuery}
                onReset={resetAll}
              />
            </div>
          </aside>

          {/* Results Area */}
          <div className="min-w-0 flex-1">
            {/* Sort & View Controls Bar */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex items-center gap-2 border border-white/20 bg-[#0A0A0A] px-3 py-2 text-xs font-bold uppercase tracking-wider text-white hover:border-[#DF2531] lg:hidden"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#DF2531]" />
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="rounded-full bg-[#DF2531] px-1.5 text-[10px] font-extrabold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                <p className="text-xs font-semibold text-white/70 tabular-nums">
                  {loadingCatalog ? (
                    'Loading catalog...'
                  ) : (
                    <>
                      Showing{' '}
                      <span className="font-extrabold text-white">
                        {totalItems.toLocaleString()}
                      </span>{' '}
                      titles
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Sort Selector */}
                <div className="flex items-center border border-white/20 bg-[#0A0A0A]">
                  <select
                    value={query.sortBy}
                    onChange={(e) => updateQuery({ sortBy: e.target.value as SortField })}
                    aria-label="Sort field"
                    className="bg-transparent px-3 py-1.5 text-xs font-bold text-white focus:outline-none"
                  >
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value} className="bg-black text-white">
                        Sort: {o.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuery({ sortOrder: query.sortOrder === 'asc' ? 'desc' : 'asc' })
                    }
                    aria-label="Toggle sort direction"
                    className="border-l border-white/15 px-2.5 py-1.5 text-white/80 hover:bg-[#DF2531] hover:text-white"
                    title={query.sortOrder === 'asc' ? 'Ascending' : 'Descending'}
                  >
                    {query.sortOrder === 'asc' ? (
                      <ArrowUpNarrowWide className="h-4 w-4" />
                    ) : (
                      <ArrowDownWideNarrow className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {/* Page Size */}
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Items per page"
                  className="border border-white/20 bg-[#0A0A0A] px-2.5 py-1.5 text-xs font-bold text-white focus:border-[#DF2531] focus:outline-none"
                >
                  <option value={24} className="bg-black">
                    24 / page
                  </option>
                  <option value={48} className="bg-black">
                    48 / page
                  </option>
                </select>

                {/* Grid / Table Toggle */}
                <div className="inline-flex border border-white/20 bg-[#0A0A0A]">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Poster grid view"
                    className={`p-2 ${
                      viewMode === 'grid' ? 'bg-[#DF2531] text-white' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    aria-label="Compact table view"
                    className={`p-2 ${
                      viewMode === 'table' ? 'bg-[#DF2531] text-white' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Active Filter Pills Strip */}
            {(activeFilterCount > 0 || query.q.trim()) && (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                {query.q.trim() && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DF2531]/65 bg-[#DF2531]/20 px-3 py-1 text-xs font-semibold">
                    Search ({query.scope}): &ldquo;{query.q.trim()}&rdquo;
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        updateQuery({ q: '' });
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {query.type !== 'All' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold">
                    Format: {query.type}
                    <button type="button" onClick={() => updateQuery({ type: 'All' })}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {query.director && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DF2531]/65 bg-[#DF2531]/20 px-3 py-1 text-xs font-semibold">
                    Director: {query.director}
                    <button type="button" onClick={() => updateQuery({ director: '' })}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {query.cast && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DF2531]/65 bg-[#DF2531]/20 px-3 py-1 text-xs font-semibold">
                    Cast: {query.cast}
                    <button type="button" onClick={() => updateQuery({ cast: '' })}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {query.genres.map((g) => (
                  <span
                    key={g}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold"
                  >
                    {g}
                    <button
                      type="button"
                      onClick={() => updateQuery({ genres: query.genres.filter((x) => x !== g) })}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {query.countries.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold"
                  >
                    {c}
                    <button
                      type="button"
                      onClick={() =>
                        updateQuery({ countries: query.countries.filter((x) => x !== c) })
                      }
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {query.ratings.map((r) => (
                  <span
                    key={r}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold"
                  >
                    Rating: {r}
                    <button
                      type="button"
                      onClick={() => updateQuery({ ratings: query.ratings.filter((x) => x !== r) })}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {(query.yearMin !== 1925 || query.yearMax !== 2021) && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold tabular-nums">
                    Year: {query.yearMin}–{query.yearMax}
                    <button type="button" onClick={() => updateQuery({ yearMin: 1925, yearMax: 2021 })}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-xs font-bold uppercase tracking-wider text-[#DF2531] hover:underline"
                >
                  Clear All
                </button>
              </div>
            )}

            {/* Loading Skeletons */}
            {loadingCatalog ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div key={idx} className="border border-white/10 bg-[#0A0A0A]">
                    <div className="poster-skeleton aspect-[2/3] w-full" />
                    <div className="space-y-2 p-3">
                      <div className="h-3.5 w-3/4 bg-white/10" />
                      <div className="h-2.5 w-1/2 bg-white/5" />
                    </div>
                  </div>
                ))}
              </div>
            ) : pageShows.length === 0 ? (
              /* Empty State */
              <div className="border border-white/15 bg-[#080808] px-6 py-16 text-center">
                <p className="font-display text-3xl uppercase text-white">NO TITLES FOUND</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-white/60">
                  No movies or TV shows match the current combination of search query and filters.
                </p>
                <button
                  type="button"
                  onClick={resetAll}
                  className="mt-6 rounded-full bg-[#DF2531] px-6 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] text-white hover:bg-white hover:text-black"
                >
                  Reset All Filters
                </button>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {pageShows.map((show) => (
                  <ShowCard
                    key={show.show_id}
                    show={show}
                    onSelect={(s) =>
                      openShow(s, result?.descriptionHighlights.get(s.show_id) ?? [])
                    }
                  />
                ))}
              </div>
            ) : (
              <ShowTable
                shows={pageShows}
                sortBy={query.sortBy}
                sortOrder={query.sortOrder}
                onSortHeader={handleSortHeader}
                onSelect={(s) => openShow(s, result?.descriptionHighlights.get(s.show_id) ?? [])}
              />
            )}

            {/* Pagination */}
            {!loadingCatalog && totalPages > 1 && (
              <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-white/15 pt-6 sm:flex-row">
                <p className="text-xs font-semibold text-white/60 tabular-nums">
                  Page <span className="font-bold text-white">{safePage}</span> of{' '}
                  <span className="font-bold text-white">{totalPages}</span>
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => {
                      setPage(safePage - 1);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 border border-white/20 bg-[#0A0A0A] px-3 py-2 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-35 hover:border-[#DF2531]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Prev</span>
                  </button>

                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pNum = i + 1;
                    if (totalPages > 5) {
                      if (safePage <= 3) pNum = i + 1;
                      else if (safePage >= totalPages - 2) pNum = totalPages - 4 + i;
                      else pNum = safePage - 2 + i;
                    }
                    return (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => {
                          setPage(pNum);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`h-9 min-w-[36px] border px-2 font-mono text-xs font-bold tabular-nums transition-colors ${
                          pNum === safePage
                            ? 'border-[#DF2531] bg-[#DF2531] text-white'
                            : 'border-white/15 bg-[#0A0A0A] text-white/75 hover:border-[#DF2531]'
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      setPage(safePage + 1);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 border border-white/20 bg-[#0A0A0A] px-3 py-2 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-35 hover:border-[#DF2531]"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/80 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="h-full w-80 max-w-[88vw] overflow-y-auto border-r border-[#DF2531]/45 bg-[#080808] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <FilterPanel
              query={query}
              genresFacet={summary?.facets.genres ?? []}
              countriesFacet={summary?.facets.countries ?? []}
              ratingsFacet={summary?.facets.ratings ?? []}
              onChange={updateQuery}
              onReset={resetAll}
              onCloseMobile={() => setMobileFiltersOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
